import test from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { change, defaults, initial } from '../src/catalog.ts'
import { storage, transact } from '../server/db.ts'

test('PostgreSQL serializes concurrent orders, preserves retries and rolls back stock failures', async () => {
  assert.equal(storage, 'PostgreSQL')
  const url = new URL(process.env.DATABASE_URL)
  assert.ok(['127.0.0.1', 'localhost'].includes(url.hostname) && url.pathname === '/luxora_ci')
  const key = randomBytes(32).toString('hex')
  const buy = (i, qty = 2) => ({
    action: 'buy',
    id: String(i).padStart(16, '0'),
    lines: [{ ...defaults(), qty }],
    white: false,
  })
  const place = (i, qty) => transact(key, (s) => change(s, buy(i, qty)))
  await Promise.all([place(1), place(1), place(2), place(3)])
  const state = await transact(key)
  assert.equal(state.orders.length, 3)
  assert.equal(state.stock[0], 2)
  assert.deepEqual(await place(1), state)
  await assert.rejects(place(4, 3), /Insufficient/)
  assert.deepEqual(await transact(key), state)
  await transact(key, (s) => change(s, { action: 'cancel', id: buy(2).id }))
  assert.equal((await transact(key)).stock[0], 4)
  assert.deepEqual(await transact(randomBytes(32).toString('hex')), initial())
})
