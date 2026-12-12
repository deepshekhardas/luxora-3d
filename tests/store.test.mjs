import test from 'node:test'
import assert from 'node:assert/strict'
import { initial, change, defaults, price, code, parse, dims } from '../src/catalog.ts'
import { sculpt } from '../src/forms.ts'
import { model } from '../src/raster.ts'
import { advise } from '../src/advisor.ts'
import { mkdtemp } from 'node:fs/promises'
import { transact } from '../server/db.ts'
import { randomBytes } from 'node:crypto'
import Stripe from 'stripe'
import { mkdir } from 'node:fs/promises'
const order = {
  action: 'buy',
  id: 'abcdef1234567890',
  lines: [{ ...defaults(), qty: 2, fee: -7, price: 1 }],
  white: true,
}
test('all 162 combinations round trip and have positive prices and dimensions', () => {
  let count = 0
  for (let piece = 0; piece < 3; piece++)
    for (let fabric = 0; fabric < 6; fabric++)
      for (let wood = 0; wood < 3; wood++)
        for (let size = 0; size < 3; size++) {
          const c = { piece, fabric, wood, size }
          assert.deepEqual(parse(code(c)), c)
          assert.ok(price(c) >= 580 && dims(c).every((x) => x > 0))
          count++
        }
  assert.equal(count, 162)
  assert.equal(parse('0-99-0-3'), null)
})
test('server prices override submitted totals and retries never double-decrement', () => {
  const s = change(initial(), order)
  assert.equal(s.orders[0].amount, 3230)
  assert.equal(s.stock[0], 6)
  assert.equal(s.orders[0].lines[0].price, undefined)
  assert.equal(change(s, order), s)
  assert.throws(() => change(s, { ...order, white: false }), /reference/)
})
test('rejected orders leave all stock untouched', () => {
  const s = initial()
  for (const qty of [0, -2, 9, 0.5, 22])
    assert.throws(() => change(s, { ...order, lines: [{ ...defaults(), qty }] }))
  assert.deepEqual(s, initial())
})
test('retries tolerate reordered JSON keys but cannot switch payment methods', () => {
  const s = change(initial(), order)
  s.orders[0].lines = [{ qty: 2, size: 0, wood: 0, fabric: 0, piece: 0 }]
  assert.equal(change(s, order), s)
  assert.throws(() => change(s, { ...order, action: 'reserve' }), /already in use/)
})
test('cancellation restores inventory once and dispatch is irreversible', () => {
  const s = change(initial(), order)
  const a = change(s, { action: 'cancel', id: order.id })
  assert.equal(a.stock[0], 8)
  assert.throws(() => change(a, { action: 'cancel', id: order.id }))
  let b = s
  for (const state of ['In production', 'Dispatched', 'Delivered']) {
    b = change(b, { action: 'advance', id: order.id })
    assert.equal(b.orders[0].status, state)
  }
  assert.throws(() => change(b, { action: 'cancel', id: order.id }))
  assert.equal(change(b, { action: 'restock', piece: 0 }).stock[0], 7)
})
test('Stripe test reservations require matching settlement and expiry releases stock', () => {
  const s = change(initial(), { ...order, action: 'reserve' })
  const paid = { action: 'settle', id: order.id, paid: true, cents: 323000 }
  assert.throws(() => change(s, { ...paid, cents: 5 }))
  const next = change(s, paid)
  assert.equal(next.orders[0].status, 'Confirmed')
  assert.equal(change(next, paid), next)
  const expired = change(s, { action: 'settle', id: order.id, expired: true })
  assert.deepEqual(expired.stock, initial().stock)
  assert.equal(change(expired, paid), expired)
})
test('Lumi ranks by style and respects numeric constraints', () => {
  const saved = [defaults(0)]
  const a = (q) => advise(q, saved[0], saved).design
  assert.equal(a('A soft reading chair under $1,600').piece, 0)
  assert.equal(a('a green sofa up to $3,000').fabric, 2)
  assert.equal(a('a green sofa up to $3,000').piece, 1)
  assert.equal(a('sofa under 150 cm'), undefined)
  assert.equal(a('ottoman under $200'), undefined)
  assert.equal(a('navy velvet ottoman').fabric, 4)
})
test('3D models produce closed, finite mesh samples, rotation changes projected depth', () => {
  for (let i = 0; i < 3; i++) {
    const c = defaults(i)
    for (const part of sculpt(c)) {
      part.geo.computeBoundingSphere()
      assert.ok(Number.isFinite(part.geo.boundingSphere.radius))
      part.geo.dispose()
    }
    const m = model(c),
      b = m(280, 220, 0, 0.3)
    assert.ok(b.filter((v) => v > 0).length > 12000)
    assert.notDeepEqual(b, m(280, 220, 1, 0.3))
  }
})
test('concurrent storage writes serialize and a signed webhook is replay-safe', async () => {
  await mkdir('.cache', { recursive: true })
  process.env.LUXORA_DATA = await mkdtemp('.cache/test-')
  delete process.env.DATABASE_URL
  delete process.env.BLOB_READ_WRITE_TOKEN
  delete process.env.VERCEL
  const key = randomBytes(32).toString('hex')
  await Promise.all(
    [1, 2, 3].map(() => transact(key, (s) => change(s, { action: 'restock', piece: 1 }))),
  )
  assert.equal((await transact(key)).stock[1], 8)
  process.env.STRIPE_TEST_KEY = ['sk', 'test', 'fixture'].join('_')
  process.env.STRIPE_WEBHOOK_SECRET = randomBytes(24).toString('hex')
  const { verifyEvent, applyEvent } = await import('../server/payments.ts')
  const client = new Stripe(process.env.STRIPE_TEST_KEY)
  await transact(key, (s) => change(s, { ...order, action: 'reserve' }))
  const payload = JSON.stringify({
    type: 'checkout.session.completed',
    livemode: false,
    data: {
      object: {
        currency: 'usd',
        id: 'cs_test_fixture',
        amount_total: 323000,
        metadata: { shop: key, order: order.id },
        client_reference_id: order.id,
        payment_status: 'paid',
      },
    },
  })
  const signature = client.webhooks.generateTestHeaderString({
    payload,
    secret: process.env.STRIPE_WEBHOOK_SECRET,
  })
  assert.throws(() => verifyEvent(payload, 'bad'))
  const evt = verifyEvent(payload, signature)
  await applyEvent(evt)
  await applyEvent(evt)
  const s = await transact(key)
  assert.equal(s.orders[0].status, 'Confirmed')
  assert.equal(s.stock[0], 6)
})
