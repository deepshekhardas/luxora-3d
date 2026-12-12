import Stripe from 'stripe'
import { createHash } from 'node:crypto'
import { change, label, price, type Order } from '../src/catalog.ts'
import { transact } from './db.ts'
const key = process.env.STRIPE_TEST_KEY || ''
const client = /^(?:sk|rk|rkcs)_test_/.test(key)
  ? new Stripe(key, { maxNetworkRetries: 1, timeout: 12000 })
  : null
export const origin = process.env.SHOP_ORIGIN || 'http://127.0.0.1:4388'
export const configured = () =>
  Boolean(
    client &&
    process.env.STRIPE_WEBHOOK_SECRET &&
    (!process.env.STRIPE_TEST_UNTIL || Date.now() < Date.parse(process.env.STRIPE_TEST_UNTIL)),
  )
export async function checkout(key: string, order: Order) {
  if (!configured() || !client || order.status !== 'Pending')
    throw Error('Stripe test checkout unavailable.')
  const id = order.id,
    keyHash = createHash('sha256')
      .update(key + id)
      .digest()
  const suffix = Array.from(keyHash.slice(0, 8), (n) => String.fromCharCode(97 + (n % 26))).join('')
  const lines = order.lines.map((l) => ({
    quantity: l.qty,
    price_data: { unit_amount: price(l) * 100, currency: 'usd', product_data: { name: label(l) } },
  }))
  if (order.white)
    lines.push({
      quantity: 1,
      price_data: {
        unit_amount: 12000,
        currency: 'usd',
        product_data: { name: 'Room of choice delivery' },
      },
    })
  const session = await client.checkout.sessions.create(
    {
      mode: 'payment',
      line_items: lines,
      client_reference_id: id,
      integration_identifier: 'luxora_' + suffix,
      metadata: { shop: key, order: id },
      success_url: origin + '/?paid=' + id + '#orders',
      cancel_url: origin + '/?cancel=' + id + '#orders',
      expires_at: Math.floor(order.created / 1000) + 2100,
      custom_text: {
        submit: {
          message:
            'LUXORA test store. Please use Stripe test data only. No physical goods will be sent.',
        },
      },
    },
    { idempotencyKey: 'lx_' + key + '_' + id },
  )
  if (session.livemode || !session.url || new URL(session.url).hostname !== 'checkout.stripe.com')
    throw Error('Unexpected checkout response.')
  return { url: session.url, session: session.id }
}
export async function closePending(session: string) {
  if (!client || !session.startsWith('cs_test_')) throw Error('Invalid test session.')
  await client.checkout.sessions.expire(session)
}
export function verifyEvent(body: string, signature: string) {
  if (!client || !process.env.STRIPE_WEBHOOK_SECRET) throw Error('Unavailable')
  return client.webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET)
}
export async function applyEvent(event: Stripe.Event) {
  if (event.livemode) throw Error('Test events only')
  if (
    ![
      'checkout.session.completed',
      'checkout.session.async_payment_succeeded',
      'checkout.session.expired',
      'checkout.session.async_payment_failed',
    ].includes(event.type)
  )
    return
  const session = event.data.object as Stripe.Checkout.Session
  const key = session.metadata?.shop,
    id = session.metadata?.order
  if (
    !key ||
    !id ||
    session.client_reference_id !== id ||
    session.currency !== 'usd' ||
    !session.id.startsWith('cs_test_')
  )
    return
  const expired =
    event.type === 'checkout.session.expired' || event.type === 'checkout.session.async_payment_failed'
  if (!expired && session.payment_status !== 'paid') return
  await transact(key, (s) => {
    const order = s.orders.find((o) => o.id === id)
    if (!order || order.method !== 'Stripe test' || (order.checkout && order.checkout !== session.id))
      return s
    return change(s, { action: 'settle', id, paid: !expired, expired, cents: session.amount_total })
  })
}
