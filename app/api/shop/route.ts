import { NextRequest, NextResponse } from 'next/server'
import { randomBytes, createHash } from 'node:crypto'
import { storage, transact } from '../../../server/db'
import { change, type Store } from '../../../src/catalog'
import { configured, checkout, closePending, origin } from '../../../server/payments'
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const cache = { 'Cache-Control': 'private, no-store' }
const error = (message: string, status = 400) =>
  NextResponse.json({ error: message }, { status, headers: cache })
const token = () => randomBytes(32).toString('hex')
const hash = (t: string) => createHash('sha256').update(t).digest('hex')
async function shop(req: NextRequest) {
  const post = req.method === 'POST'
  const handle = req.cookies.get('luxora')?.value
  const fresh = !handle || !/^[a-f0-9]{64}$/.test(handle)
  if (post && fresh) return error('Refresh to start a new session.', 409)
  let cookie = fresh ? token() : handle!
  let body: Record<string, unknown> = {}
  if (post) {
    if (
      req.headers.get('origin') !== origin ||
      !req.headers.get('content-type')?.startsWith('application/json') ||
      req.headers.get('x-luxora') !== 'studio'
    )
      return error('Open the store to update your order.', 403)
    if (Number(req.headers.get('content-length')) > 12000) return error('Bag too large.', 413)
    const raw = await req.text()
    if (raw.length > 12000) return error('Bag too large.', 413)
    try {
      body = JSON.parse(raw)
    } catch {
      return error('Check the request.')
    }
    if (
      !body ||
      !['buy', 'restock', 'reserve', 'advance', 'cancel', 'abandon', 'reset'].includes(
        String(body.action),
      )
    )
      return error('Unknown action.')
    if (body.action === 'reset') cookie = token()
  }
  const key = hash(cookie)
  let url = ''
  let store: Store
  try {
    if (body.action === 'reserve') {
      if (!configured()) return error('Stripe test is unavailable. Use demo checkout.')
      store = await transact(key, (s) => change(s, body))
      const order = store.orders.find((o) => o.id === body.id)!
      if (order.status === 'Cancelled')
        return error('This reservation was cancelled. Try checkout again.', 409)
      if (order.status === 'Pending') {
        let response
        try {
          response = await checkout(key, order)
        } catch {
          await transact(key, (s) => {
            const live = s.orders.find((o) => o.id === order.id)
            if (live?.status !== 'Pending' || live.checkout) return s
            return change(s, { action: 'settle', id: order.id, expired: true })
          })
          return error('Stripe test is unavailable. Use demo checkout or try again.', 503)
        }
        // A storage failure after session creation must leave the attempt
        // resumable with its existing Stripe idempotency key.
        store = await transact(key, (s) => {
          const live = s.orders.find((o) => o.id === order.id)
          if (live?.status !== 'Pending' || live.checkout) return s
          return {
            ...s,
            version: s.version + 1,
            orders: s.orders.map((o) =>
              o.id === order.id ? { ...o, checkout: response.session } : o,
            ),
          }
        })
        const saved = store.orders.find((o) => o.id === order.id)
        if (saved?.status === 'Cancelled')
          return error('This reservation was cancelled. Try checkout again.', 409)
        if (saved?.status === 'Pending') {
          if (saved.checkout !== response.session)
            return error('Refresh orders to see the current payment status.', 409)
          url = response.url
        }
      }
    } else if (body.action === 'abandon') {
      const current = await transact(key)
      const pending = current.orders.find((o) => o.id === body.id && o.status === 'Pending')
      if (!pending?.checkout) return error('Refresh orders to see the current payment status.', 409)
      await closePending(pending.checkout)
      store = await transact(key, (s) => change(s, { action: 'settle', id: body.id, expired: true }))
    } else {
      store = await transact(key, post && body.action !== 'reset' ? (s) => change(s, body) : undefined)
    }
  } catch (e) {
    const message = (e as Error).message || ''
    if (
      /^(Check your|Choose between|Please check|Insufficient |This reference|Order not found|Stock limit|Your demo|Invalid order|This order)/.test(
        message,
      )
    )
      return error(message, 409)
    return error('The studio could not sync. Please refresh and try again.', 503)
  }
  const response = NextResponse.json(
    {
      store: { ...store, orders: store.orders.map((o) => ({ ...o, checkout: undefined })) },
      url,
      stripe: configured(),
      storage,
    },
    { headers: cache },
  )
  if (fresh || body.action === 'reset')
    response.cookies.set('luxora', cookie, {
      httpOnly: true,
      secure: origin.startsWith('https:'),
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 14,
    })
  return response
}
export const GET = shop
export const POST = shop
