import { useState, useEffect, useRef, createContext, useContext } from 'react'
import {
  initial,
  change,
  defaults,
  parse,
  code,
  cleanLines,
  type Config,
  type Line,
  type Store,
} from './catalog'
import { blank, guestFrom, fragment, type Page } from './guest'
import {
  readAttempt,
  saveAttempt,
  samePurchase,
  subtractPurchase,
  type Attempt,
  type Purchase,
} from './checkout'
export type { Page } from './guest'
type Panel = 'bag' | 'wishlist' | 'menu' | 'advisor' | 'info' | null
function pageFromURL(): Page {
  const name = location.hash.slice(1).split(/[/?]/)[0]
  return [
    'design',
    'room',
    'collection',
    'materials',
    'orders',
    'checkout',
    'layers',
    'tour',
    'makeover',
    'invite',
  ].includes(name)
    ? (name as Page)
    : 'home'
}
function read(k: string) {
  try {
    return JSON.parse(localStorage.getItem('lx-' + k) || 'null')
  } catch {
    return null
  }
}
function save(k: string, v: unknown) {
  try {
    localStorage.setItem('lx-' + k, JSON.stringify(v))
  } catch {
    /* Restricted storage keeps selections in memory. */
  }
}
export function useStudio() {
  const [guest, setGuest] = useState(blank)
  const [roomPhoto, setRoomPhoto] = useState('')
  const [tourEntry, setTourEntry] = useState(0)
  const [page, pageSet] = useState<Page>('home'),
    [design, setDesign] = useState<Config>(defaults()),
    [feature, setFeature] = useState(0)
  const [panel, open] = useState<Panel>(null),
    [notice, tell] = useState(''),
    [loaded, ready] = useState(false)
  const [bag, setBag] = useState<Line[]>([]),
    [saved, setSaved] = useState<Config[]>([])
  const [store, setStore] = useState<Store>(initial),
    [stripe, enable] = useState(false),
    [online, connect] = useState(false),
    [busy, lock] = useState(false)
  const [syncError, setError] = useState(''),
    [receipt, confirm] = useState(''),
    [white, upgrade] = useState(false)
  const gate = useRef(false),
    current = useRef(store),
    pending = useRef<Attempt | null>(null),
    requests = useRef(0)
  function remember(attempt: Attempt | null) {
    pending.current = attempt
    saveAttempt(attempt)
  }
  function reconcile(state: Store) {
    const attempt = pending.current
    if (!attempt) return
    const order = state.orders.find((o) => o.id === attempt.id)
    if (!order || order.status === 'Pending') return
    remember(null)
    if (order.status === 'Cancelled') return
    confirm(order.id)
    setBag((old) => subtractPurchase(old, order.lines))
    upgrade(false)
    return order
  }
  const offline = () =>
    location.protocol === 'file:' || !!document.querySelector('meta[name=offline]')
  function go(to: Page, c?: Config) {
    open(null)
    if (c) {
      setDesign(c)
      setFeature(c.piece)
    }
    const target = fragment(to, c || design, guest)
    if (location.hash !== target) location.hash = target
    else window.scrollTo(0, 0)
  }
  function customize(c: Config) {
    setDesign(c)
    setFeature(c.piece)
    if (
      page === 'design' ||
      page === 'room' ||
      page === 'layers' ||
      page === 'tour' ||
      page === 'makeover'
    )
      history.replaceState(null, '', fragment(page, c, guest))
  }
  async function sync(body?: Record<string, unknown>) {
    const seq = ++requests.current
    const local = offline()
    let result: { store: Store; stripe: boolean; url?: string }
    if (local) {
      const prev = read('orders-v1') || current.current
      const state = body ? (body.action === 'reset' ? initial() : change(prev, body)) : prev
      if (body) save('orders-v1', state)
      result = { store: state, stripe: false }
    } else {
      const r = await fetch('/api/shop', {
        method: body ? 'POST' : 'GET',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'x-luxora': 'studio' },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(24000),
      })
      const data = await r.json()
      if (!r.ok) throw Error(data.error || 'Please refresh and try again.')
      result = data
    }
    if (seq === requests.current) {
      current.current = result.store
      setStore(result.store)
      enable(result.stripe)
      connect(true)
      setError('')
      if (body?.action !== 'reset') {
        const completed = reconcile(result.store)
        if (completed && !body && !gate.current && pageFromURL() === 'checkout')
          location.hash = fragment('orders', defaults(), guestFrom(location.hash))
      }
    }
    return result
  }
  function refresh() {
    if (!gate.current)
      void sync().catch(() => {
        setError('Could not sync stock. Retry to reconnect.')
        connect(false)
      })
  }
  useEffect(
    () => () => {
      if (roomPhoto) URL.revokeObjectURL(roomPhoto)
    },
    [roomPhoto],
  )
  useEffect(() => {
    let presentation = ''
    function navigate() {
      const to = pageFromURL()
      const nextGuest = guestFrom(location.hash)
      const identity = fragment('orders', defaults(), nextGuest)
      if (presentation && presentation !== identity) setRoomPhoto('')
      presentation = identity
      setGuest(nextGuest)
      // Only navigation starts a new tour. Waypoints update history in place.
      if (to === 'tour') setTourEntry((n) => n + 1)
      const item = parse(location.hash.split('?')[0].split('/')[1] || '')
      if (['design', 'room', 'layers', 'tour', 'makeover'].includes(to) && item) {
        setDesign(item)
        setFeature(item.piece)
      }
      pageSet(to)
      open(null)
      window.scrollTo({ top: 0, behavior: 'instant' })
      requestAnimationFrame(() => document.querySelector('main')?.focus({ preventScroll: true }))
    }
    try {
      setBag(cleanLines(read('bag')))
    } catch {}
    const previous = read('saved')
    if (Array.isArray(previous))
      setSaved(
        previous
          .map((c) => (typeof c === 'string' ? parse(c) : null))
          .filter((x): x is Config => x !== null)
          .slice(0, 30),
      )
    pending.current = readAttempt()
    if (pending.current) upgrade(pending.current.white)
    const params = new URLSearchParams(location.search)
    const id = params.get('paid') || params.get('cancel')
    if (id && /^[a-f0-9]{16}$/.test(id)) {
      confirm(id)
      if (params.has('cancel')) tell('Payment cancelled. Release the reservation from Orders.')
      const attempt = pending.current
      const branding =
        attempt?.action === 'reserve' && attempt.id === id ? guestFrom(attempt.returnTo) : blank
      history.replaceState(null, '', location.pathname + fragment('orders', defaults(), branding))
    }
    navigate()
    ready(true)
    refresh()
    window.addEventListener('hashchange', navigate)
    window.addEventListener('focus', refresh)
    return () => {
      window.removeEventListener('hashchange', navigate)
      window.removeEventListener('focus', refresh)
    }
  }, [])
  useEffect(() => {
    if (loaded) save('bag', bag)
  }, [bag, loaded])
  useEffect(() => {
    if (loaded) save('saved', saved.map(code))
  }, [saved, loaded])
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => tell(''), 3500)
      return () => clearTimeout(t)
    }
  }, [notice])
  const active = store.orders.find((o) => o.id === receipt)
  useEffect(() => {
    if (page !== 'orders' || !active || active.method !== 'Stripe test') return
    if (active.status === 'Pending') {
      let n = 0
      const timer = setInterval(() => {
        if (++n > 8) clearInterval(timer)
        else refresh()
      }, 3500)
      return () => clearInterval(timer)
    }
  }, [page, receipt, active?.method, active?.status])
  async function mutate(body: Record<string, unknown>) {
    if (gate.current) return
    gate.current = true
    lock(true)
    setError('')
    try {
      const { action } = body
      if (action === 'buy' || action === 'reserve') {
        const purchase: Purchase = { action, lines: bag, white }
        const previous = pending.current
        if (previous) {
          // A dropped response can leave an order on the server. Read it
          // before deciding whether to retry, resume or start over.
          const { store: latest } = await sync()
          const prior = latest.orders.find((o) => o.id === previous.id)
          if (prior && prior.status !== 'Cancelled' && prior.status !== 'Pending') {
            go('orders')
            return
          }
          if (prior?.status === 'Pending' && !samePurchase(previous, purchase)) {
            go('orders')
            tell('Release your existing reservation before changing checkout.')
            return
          }
        }
        const attempt = pending.current
        const id =
          attempt && samePurchase(attempt, purchase)
            ? attempt.id
            : crypto.randomUUID().replaceAll('-', '').slice(0, 16)
        remember({ ...purchase, id, returnTo: fragment('orders', design, guest) })
        body = { ...purchase, id }
      }
      const response = await sync(body)
      if (response.url) {
        location.assign(response.url)
        return
      }
      if (action === 'buy' || action === 'reserve') {
        const order = response.store.orders.find((o) => o.id === body.id)
        if (!order || order.status === 'Cancelled' || order.status === 'Pending')
          throw Error('Checkout did not complete. Review your orders and try again.')
        go('orders')
      }
      if (action === 'reset') {
        remember(null)
        setRoomPhoto('')
        confirm('')
        upgrade(false)
      }
    } catch (e) {
      const s = e instanceof Error ? e.message : 'Please retry.'
      setError(s)
      tell(s)
    } finally {
      gate.current = false
      lock(false)
    }
  }
  function toggle(c: Config) {
    const exists = saved.some((x) => code(c) === code(x))
    setSaved(exists ? saved.filter((x) => code(x) !== code(c)) : [c, ...saved].slice(0, 30))
    tell(exists ? 'Design removed' : 'Design saved')
  }
  function quantity(c: Config, qty: number) {
    const remaining = bag.filter((x) => code(x) !== code(c))
    if (qty <= 0) {
      setBag(remaining)
      return
    }
    const previous = bag.find((x) => code(x) === code(c))?.qty || 0
    if (
      qty > previous &&
      (qty > 12 ||
        remaining.filter((x) => c.piece === x.piece).reduce((n, x) => n + x.qty, qty) >
          store.stock[c.piece])
    ) {
      tell('No more units available.')
      return
    }
    if (remaining.length >= 18) {
      tell('Your bag holds up to 18 designs.')
      return
    }
    setBag(
      bag.length === remaining.length
        ? [...bag, { ...c, qty }]
        : bag.map((x) => (code(x) === code(c) ? { ...c, qty } : x)),
    )
  }
  function add(c: Config) {
    quantity(c, (bag.find((x) => code(x) === code(c))?.qty || 0) + 1)
    open('bag')
  }
  return {
    guest,
    roomPhoto,
    setRoomPhoto,
    tourEntry,
    page,
    design,
    feature,
    setFeature,
    go,
    customize,
    panel,
    open,
    notice,
    tell,
    bag,
    saved,
    quantity,
    add,
    toggle,
    store,
    online,
    busy,
    attempt: pending.current,
    stripe,
    syncError,
    refresh,
    mutate,
    receipt,
    white,
    upgrade,
  }
}
export const AppContext = createContext<ReturnType<typeof useStudio>>(null!)
export const useShop = () => useContext(AppContext)
