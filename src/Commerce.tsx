import { useState } from 'react'
import { samePurchase } from './checkout'
import {
  ArrowRight,
  ArrowUpRight,
  ArrowLeft,
  Check,
  Plus,
  Minus,
  Trash2,
  RefreshCw,
  LockKeyhole,
  ShoppingBag,
} from 'lucide-react'
import { useShop } from './store'
import {
  pieces,
  woods,
  fabrics,
  usd,
  price,
  code,
  dims,
  subtotal,
  total,
  nextStage,
  type Config,
  type Line,
  type Order,
} from './catalog'
import { Preview } from './Scene'
export function Mini({
  item,
  edit = false,
  remove = false,
}: {
  item: Config
  edit?: boolean
  remove?: boolean
}) {
  const { go, toggle, quantity } = useShop()
  const q = 'qty' in item ? (item as Line).qty : 1
  return (
    <div className="mini">
      <button aria-label={'View ' + pieces[item.piece].name} onClick={() => go('design', item)}>
        <Preview design={item} />
      </button>
      <div>
        <div className="row">
          <h3>{pieces[item.piece].name}</h3>
          <span>{usd(price(item) * q)}</span>
        </div>
        <p>
          {fabrics[item.fabric].name} {fabrics[item.fabric].type} · {dims(item)[0]} cm
          <br />
          {woods[item.wood].name}
          {!edit && !remove ? ' · Qty ' + q : ''}
        </p>
        {edit && (
          <div className="row">
            <div className="qty">
              <button
                aria-label="Decrease quantity"
                disabled={q <= 1}
                onClick={() => quantity(item, q - 1)}
              >
                <Minus />
              </button>
              {q}
              <button aria-label="Increase quantity" onClick={() => quantity(item, q + 1)}>
                <Plus />
              </button>
            </div>
            <button aria-label="Remove item" onClick={() => quantity(item, 0)}>
              <Trash2 />
            </button>
          </div>
        )}
        {remove && (
          <div className="row">
            <button className="rulelink" onClick={() => go('design', item)}>
              Open design <ArrowRight />
            </button>
            <button aria-label="Remove from saved" onClick={() => toggle(item)}>
              <Trash2 />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
export function Empty({ text }: { text: string }) {
  const { go } = useShop()
  return (
    <div className="empty">
      <ShoppingBag />
      <h3>{text}</h3>
      <button className="button" onClick={() => go('collection')}>
        Explore collection <ArrowRight />
      </button>
    </div>
  )
}
export function Bag({ wishlist = false }: { wishlist?: boolean }) {
  const { bag, saved, go, open } = useShop()
  const items = wishlist ? saved : bag
  if (!items.length)
    return <Empty text={wishlist ? 'Save your favourite designs here.' : 'Your bag is empty.'} />
  return (
    <>
      <div className="bag-lines">
        {items.map((item) => (
          <Mini key={code(item)} item={item} edit={!wishlist} remove={wishlist} />
        ))}
      </div>
      {!wishlist && (
        <div className="bagfoot">
          <div className="row">
            <span>Subtotal</span>
            <strong>{usd(subtotal(bag))}</strong>
          </div>
          <p>Standard delivery included</p>
          <button className="button dark" onClick={() => go('checkout')}>
            Review & check out <ArrowRight />
          </button>
          <button className="rulelink" onClick={() => open(null)}>
            Continue shopping
          </button>
        </div>
      )}
    </>
  )
}
export function Checkout() {
  const {
    go,
    bag,
    store,
    white,
    upgrade,
    open,
    online,
    stripe,
    mutate,
    busy,
    syncError,
    refresh,
    attempt,
  } = useShop()
  const [method, pay] = useState<string>(attempt?.action || 'buy'),
    [declined, show] = useState(false)
  if (!bag.length) return <Empty text="Your bag is empty." />
  const useStripe = method === 'reserve' && stripe
  const held =
    useStripe &&
    attempt &&
    samePurchase(attempt, { action: 'reserve', lines: bag, white }) &&
    store.orders.some((o) => o.id === attempt.id && o.status === 'Pending')
  const missing = held
    ? -1
    : pieces.findIndex(
        (_, i) => bag.filter((l) => l.piece === i).reduce((s, l) => s + l.qty, 0) > store.stock[i],
      )
  return (
    <section className="spread checkout">
      <button className="tiny" onClick={() => open('bag')}>
        <ArrowLeft /> Edit bag
      </button>
      <h1>Checkout</h1>
      <div className="checkout-grid">
        <div>
          <div className="row">
            <h2>Delivery</h2>
            <span>Sample destination</span>
          </div>
          <p>Studio 04 · 12 Gallery Lane, New York, NY</p>
          <div className="options">
            {['Standard delivery', 'Room of choice'].map((x, i) => (
              <button key={x} aria-pressed={white === !!i} onClick={() => upgrade(!!i)}>
                <i />
                {x}
                <strong>{i ? '+$120' : 'Included'}</strong>
              </button>
            ))}
          </div>
          <h2>Payment</h2>
          <p>This is a demo. No money moves and nothing ships. Use test information only.</p>
          <div className="options">
            <button
              aria-pressed={method === 'buy' || (!stripe && method === 'reserve')}
              onClick={() => {
                pay('buy')
                show(false)
              }}
            >
              <i />
              Demo payment<strong>Instant</strong>
            </button>
            {stripe && (
              <button
                aria-pressed={useStripe}
                onClick={() => {
                  pay('reserve')
                  show(false)
                }}
              >
                <i />
                Stripe sandbox <ArrowUpRight />
              </button>
            )}
            <button
              aria-pressed={method === 'decline'}
              onClick={() => {
                pay('decline')
                show(false)
              }}
            >
              <i />
              Simulate a declined card
            </button>
          </div>
          {useStripe && (
            <p className="note">
              Use Stripe test card 4242 4242 4242 4242, a future date and any three-digit CVC. Your
              items will be held for 35 minutes.
            </p>
          )}
          <button className="rulelink" onClick={() => go('collection')}>
            Return to collection
          </button>
        </div>
        <section className="summary">
          <h2>Order summary</h2>
          {bag.map((l) => (
            <Mini item={l} key={code(l)} />
          ))}
          <div className="row">
            <span>Subtotal</span>
            <span>{usd(subtotal(bag))}</span>
          </div>
          <div className="row">
            <span>Delivery</span>
            <span>{white ? '$120' : 'Included'}</span>
          </div>
          <div className="row grand">
            <strong>Total · USD</strong>
            <strong>{usd(total(bag, white))}</strong>
          </div>
          {missing >= 0 && (
            <p className="alert" role="alert">
              Only {store.stock[missing]} {pieces[missing].name} available. Edit your bag to continue.
            </p>
          )}
          {declined && (
            <p className="alert" role="alert">
              The test card was declined. Choose a different payment method. Your bag is unchanged.
            </p>
          )}
          {syncError && (
            <p role="alert" className="alert">
              {syncError}{' '}
              <button className="rulelink" onClick={refresh}>
                Refresh stock
              </button>
            </p>
          )}
          <button
            className="button dark"
            disabled={busy || !online || missing >= 0}
            onClick={() => {
              if (method === 'decline') {
                show(true)
                return
              }
              void mutate({ action: useStripe ? 'reserve' : 'buy' })
            }}
          >
            <LockKeyhole />
            {busy
              ? 'Checking stock…'
              : !online
                ? 'Connecting…'
                : useStripe
                  ? 'Continue to Stripe'
                  : 'Place demo order'}
            <ArrowRight />
          </button>
        </section>
      </div>
    </section>
  )
}
function RecordRow({ order: o }: { order: Order }) {
  const { busy, mutate, receipt } = useShop()
  const state = o.status as keyof typeof nextStage
  return (
    <article className="order-card">
      <div className="row">
        <span className="tiny">
          LX–{o.id.slice(0, 8).toUpperCase()} · {o.method}
        </span>
        <span className="status">{o.status}</span>
      </div>
      {o.id === receipt && o.status === 'Confirmed' && (
        <h3>
          <Check /> Order confirmed
        </h3>
      )}
      {o.status === 'Pending' && (
        <p>
          Waiting for Stripe confirmation. If you cancelled checkout, release your reserved items
          below.
        </p>
      )}
      {o.lines.map((l) => (
        <Mini key={code(l)} item={l} />
      ))}
      <div className="row">
        <span>{o.white ? 'Room of choice' : 'Standard delivery'}</span>
        <strong>{usd(o.amount)}</strong>
      </div>
      <div className="order-actions">
        {Object.hasOwn(nextStage, state) && (
          <button
            className="rulelink"
            disabled={busy}
            onClick={() => mutate({ action: 'advance', id: o.id })}
          >
            Mark {nextStage[state].toLowerCase()} <ArrowRight />
          </button>
        )}
        {o.status === 'Confirmed' && o.method === 'Demo' && (
          <button
            className="tiny"
            disabled={busy}
            onClick={() => mutate({ action: 'cancel', id: o.id })}
          >
            Cancel demo order
          </button>
        )}
        {o.status === 'Pending' && (
          <button
            className="rulelink"
            disabled={busy}
            onClick={() => mutate({ action: 'abandon', id: o.id })}
          >
            Release reservation
          </button>
        )}
      </div>
    </article>
  )
}
export function Orders() {
  const { go, store, refresh, mutate, busy, online, syncError } = useShop()
  const [reset, ask] = useState(false)
  return (
    <section className="spread checkout">
      <div className="over">Private demo session</div>
      <div className="spread-head">
        <h1>Orders & stock</h1>
        <button className="rulelink" onClick={refresh}>
          <RefreshCw />
          Refresh
        </button>
      </div>
      <p>
        Try the fulfilment workflow in your own sample inventory. Only this browser session can manage
        these orders.
      </p>
      {syncError && (
        <p role="alert" className="alert">
          {syncError}
        </p>
      )}
      <div className="checkout-grid">
        <div>
          {store.orders.length ? (
            store.orders.map((o) => <RecordRow key={o.id} order={o} />)
          ) : (
            <Empty text={online ? 'Your orders will appear here.' : 'Checking your orders…'} />
          )}
        </div>
        <div className="summary">
          <h2>Inventory</h2>
          <p>Shared across finishes in each design.</p>
          {pieces.map((p, i) => (
            <div className="row stock" key={i}>
              <button
                onClick={() => go('design', { piece: i, size: 0, fabric: p.fabric, wood: p.wood })}
              >
                {p.name}
              </button>
              <span>{store.stock[i]} in stock</span>
              <button
                className="tiny"
                disabled={!online || busy || store.stock[i] >= 24}
                onClick={() => mutate({ action: 'restock', piece: i })}
              >
                <Plus />
                Restock
              </button>
            </div>
          ))}
          <button className="rulelink" onClick={() => ask(!reset)}>
            {reset ? 'Keep current session' : 'Start a fresh demo'}
          </button>
          {reset && (
            <>
              <p>
                This will disconnect this browser from its current sample orders and restore initial
                stock.
              </p>
              <button
                className="button"
                disabled={busy || store.orders.some((o) => o.status === 'Pending')}
                onClick={() => {
                  ask(false)
                  mutate({ action: 'reset' })
                }}
              >
                Start new session
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  )
}
