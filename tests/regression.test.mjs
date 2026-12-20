import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'
import { build } from 'esbuild'
import { fireEvent } from '@testing-library/dom'
import { JSDOM, VirtualConsole } from 'jsdom'
import { advise } from '../src/advisor.ts'
import { change, defaults, price } from '../src/catalog.ts'

const require = createRequire(import.meta.url)
const { NextRequest } = require('next/server')
const base = 'https://luxora.test'
await mkdir('.cache', { recursive: true })
const dir = await mkdtemp('.cache/regression-')
process.env.LUXORA_DATA = resolve(dir)
for (const key of ['VERCEL', 'DATABASE_URL', 'BLOB_READ_WRITE_TOKEN']) delete process.env[key]
const { transact } = await import('../server/db.ts')

// Use the real handler, file store and React UI. Only the external payment service is replaced.
await build({
  entryPoints: ['app/api/shop/route.ts'],
  bundle: true,
  platform: 'node',
  packages: 'external',
  format: 'cjs',
  outfile: dir + '/handler.cjs',
  plugins: [
    {
      name: 'payments',
      setup(b) {
        b.onResolve({ filter: /server\/payments$/ }, () => ({
          namespace: 'fake',
          path: 'payments',
        }))
        b.onLoad({ filter: /.*/, namespace: 'fake' }, () => ({
          contents:
            "export const origin='https://luxora.test', configured=()=>true, closePending=async()=>{}, checkout=(_key, order)=>globalThis.testPayment(order)",
        }))
      },
    },
  ],
})
const route = require(resolve(dir, 'handler.cjs'))
const script = (
  await build({
    entryPoints: ['src/offline.tsx'],
    bundle: true,
    write: false,
    format: 'iife',
    loader: { '.css': 'empty' },
    minify: true,
    define: { 'process.env.NODE_ENV': '"production"' },
  })
).outputFiles[0].text
const luma = '#design/0-0-0-0'

async function shop(t, fragment = luma, reducedMotion = true) {
  let cookie = ''
  const requests = [],
    payments = [],
    errors = []
  const network = { outages: 0 }
  globalThis.testPayment = async (order) => {
    payments.push(order.id)
    if (network.outages > 0) {
      network.outages--
      throw Error('simulated outage')
    }
    return { session: 'cs_test_fixture', url: '#provider' }
  }
  const api = async (body) => {
    const method = body ? 'POST' : 'GET'
    const response = await route[method](
      new NextRequest(base + '/api/shop', {
        method,
        headers: { cookie, origin: base, 'Content-Type': 'application/json', 'x-luxora': 'studio' },
        body: body ? JSON.stringify(body) : undefined,
      }),
    )
    cookie = response.headers.get('set-cookie')?.split(';')[0] || cookie
    return response
  }
  const state = async () => (await (await api()).json()).store
  async function settle(id) {
    const key = createHash('sha256').update(cookie.split('=')[1]).digest('hex')
    await transact(key, (store) =>
      change(store, { action: 'settle', id, paid: true, cents: 155500 }),
    )
  }
  t.after(() => {
    delete globalThis.testPayment
    assert.deepEqual(errors, [])
  })
  async function open(link, previous) {
    const logs = new VirtualConsole()
    logs.on('jsdomError', (e) => errors.push(e.message))
    const { window: w } = new JSDOM('<div id="root"></div>', {
      url: base + '/' + link,
      runScripts: 'outside-only',
      pretendToBeVisual: true,
      virtualConsole: logs,
    })
    t.after(() => w.close())
    if (previous)
      for (const area of ['localStorage', 'sessionStorage']) {
        for (const key of Object.keys(previous[area]))
          w[area].setItem(key, previous[area].getItem(key))
      }
    const sources = [],
      revoked = []
    w.scrollTo = () => {}
    w.matchMedia = () => ({ matches: reducedMotion })
    w.HTMLCanvasElement.prototype.getContext = () => null
    w.HTMLDialogElement.prototype.showModal = function () {
      this.open = true
    }
    w.HTMLDialogElement.prototype.close = function () {
      this.open = false
    }
    w.URL.createObjectURL = () => 'blob:test-room'
    w.URL.revokeObjectURL = (url) => revoked.push(url)
    w.Image = class {
      set src(url) {
        sources.push(url)
      }
      async decode() {
        throw Error('stop after source selection')
      }
    }
    let connected = false
    w.fetch = async (path, options) => {
      assert.equal(path, '/api/shop')
      const body = options.body ? JSON.parse(options.body) : undefined
      if (body) requests.push(body)
      if (body?.action === 'buy' && network.offline) throw Error('offline')
      const response = await api(body)
      connected = true
      if (body?.action === 'buy' && network.onReply) await network.onReply()
      return response
    }
    const get = (s) => w.document.querySelector(s)
    const until = async (check) => {
      for (let i = 0; i < 250; i++) {
        if (check()) return
        await pause(25)
      }
      assert.fail('Timed out waiting for ' + check + ' ' + get('main')?.textContent.slice(0, 130))
    }
    const click = async (label) => {
      const button =
        typeof label === 'string'
          ? [...w.document.querySelectorAll('button')].find(
              (b) => b.getAttribute('aria-label') === label || b.textContent.trim().includes(label),
            )
          : label
      assert.ok(button && !button.disabled, 'Unavailable button ' + label)
      fireEvent.click(button)
      await pause(40)
    }
    const nav = async (hash) => {
      const done = new Promise((r) => w.addEventListener('hashchange', r, { once: true }))
      w.location.hash = hash
      await done
      await pause(40)
    }
    const checkout = async () => {
      await click('Review & check out')
      await until(() => get('.checkout') && !get('.summary .button').disabled)
    }
    const bag = () => JSON.parse(w.localStorage.getItem('lx-bag'))
    w.eval(script)
    await until(() => get('main') && connected)
    await pause(60)
    return {
      w,
      get,
      click,
      nav,
      until,
      checkout,
      bag,
      api,
      state,
      settle,
      network,
      requests,
      payments,
      sources,
      revoked,
      reopen: (link) => open(link, w),
    }
  }
  return open(fragment)
}

test('LX-01 lost order response survives checkout remount and allows a later separate purchase', async (t) => {
  const s = await shop(t)
  await s.click('Add to bag')
  await s.checkout()
  s.network.onReply = () => {
    throw Error('reply lost')
  }
  await s.click('Place demo order')
  await s.until(() => s.get('.alert'))
  assert.equal((await s.state()).stock[0], 7)
  delete s.network.onReply
  await s.nav('#collection')
  await s.click(s.get('.bag-btn'))
  await s.checkout()
  await s.click('Place demo order')
  await s.until(() => s.get('.order-card'))
  assert.equal((await s.state()).orders.length, 1)
  assert.equal((await s.state()).stock[0], 7)
  assert.deepEqual(s.bag(), [])
  await s.nav(luma)
  await s.click('Add to bag')
  await s.checkout()
  await s.click('Place demo order')
  await s.until(() => s.get('.order-card'))
  assert.equal((await s.state()).orders.length, 2)
  assert.equal((await s.state()).stock[0], 6)
})

test('LX-01 reload reconciles a committed checkout even if its last unit is sold out', async (t) => {
  const s = await shop(t)
  await s.click('Add to bag')
  for (let i = 1; i < 8; i++) await s.click('Increase quantity')
  await s.checkout()
  s.network.onReply = () => {
    throw Error('reply lost')
  }
  await s.click('Place demo order')
  await s.until(() => s.get('.alert'))
  const fresh = await s.reopen('#checkout')
  await fresh.until(() => fresh.bag()?.length === 0)
  assert.equal((await s.state()).orders.length, 1)
  assert.equal((await s.state()).stock[0], 0)
})

test('LX-01 an undelivered request reuses the purchase ID and delivery after reload', async (t) => {
  const s = await shop(t)
  await s.click('Add to bag')
  await s.checkout()
  await s.click('Room of choice')
  s.network.offline = true
  await s.click('Place demo order')
  await s.until(() => s.get('.alert'))
  assert.equal((await s.state()).orders.length, 0)
  s.network.offline = false
  const fresh = await s.reopen('#checkout')
  await fresh.click('Place demo order')
  await fresh.until(() => fresh.get('.order-card'))
  assert.equal(s.requests[0].id, s.requests[1].id)
  assert.equal((await s.state()).orders[0].amount, 1675)
})

test('LX-02 delayed reply removes only the units in the accepted order', async (t) => {
  const s = await shop(t)
  await s.click('Add to bag')
  await s.checkout()
  const { promise, resolve } = Promise.withResolvers()
  s.network.onReply = () => promise
  try {
    await s.click('Place demo order')
    await s.click('Edit bag')
    await s.click('Increase quantity')
    await s.click('Continue shopping')
    await s.click('Collection')
    await s.until(() => s.get('[aria-label="Customize Mira"]') || s.get('.collection'))
    await s.click('Customize Mira')
    await s.until(() => s.get('.purchase'))
    await s.click('Add to bag')
    assert.equal(s.bag().length, 2)
  } finally {
    resolve()
  }
  await s.until(() => s.get('.order-card'))
  assert.deepEqual(
    s.bag().map((x) => [x.piece, x.qty]),
    [
      [0, 1],
      [2, 1],
    ],
  )
  assert.equal((await s.state()).orders[0].amount, 1555)
})

test('LX-03 a cancelled Stripe reservation cannot report success and a retry reaches the provider', async (t) => {
  const s = await shop(t)
  s.network.outages = 1
  await s.click('Add to bag')
  await s.checkout()
  await s.click('Stripe sandbox')
  await s.click('Continue to Stripe')
  await s.until(() => s.get('.alert'))
  assert.equal((await s.state()).stock[0], 8)
  assert.equal((await s.api(s.requests[0])).status, 409)
  await s.click('Continue to Stripe')
  await s.until(() => s.payments.length === 2)
  assert.notEqual(s.payments[0], s.payments[1])
  assert.equal((await s.state()).orders[0].status, 'Pending')
  assert.equal((await s.state()).stock[0], 7)
  await s.until(() => s.w.location.hash === '#provider')
})

test('LX-04 room photo follows Makeover and is released on returning to sample', async (t) => {
  const s = await shop(t)
  await s.click('View in room')
  await s.until(() => s.get('.room input[type=file]'))
  fireEvent.change(s.get('.room input[type=file]'), {
    target: { files: [new s.w.File(['fixture'], 'room.webp', { type: 'image/webp' })] },
  })
  await s.until(() => s.get('.own-room'))
  await s.click(s.get('.inspect-links button:nth-child(2)'))
  await s.until(() => s.sources.length)
  assert.equal(s.sources[0], 'blob:test-room')
  assert.deepEqual(s.revoked, [])
  await s.click('Sample room')
  assert.deepEqual(s.revoked, ['blob:test-room'])
  assert.equal(s.sources.at(-1), '/salon.webp')
})

test('LX-05 same-tab client switch changes tour focus, price and Customize destination', async (t) => {
  const s = await shop(t, '#tour/0-0-0-0?for=Client+A')
  await s.until(() => s.get('.walk-title'))
  await s.nav('#tour/1-1-0-0?for=Client+B')
  assert.equal(s.get('.walk-title h1').textContent, 'Client B')
  assert.equal(s.get('.tour-shop strong').textContent, 'Sera · $3,035')
  await s.click(s.get('.tour-ctas .button'))
  await s.until(() => s.get('.spec'))
  assert.equal(s.get('.spec h1').textContent, 'Sera')
  assert.match(s.w.location.hash, /^#design\/1-1-0-0\?for=Client\+B/)
})

test('LX-06 a stock drop blocks increases but permits each step down', async (t) => {
  const s = await shop(t)
  await s.click('Add to bag')
  for (let i = 1; i < 5; i++) await s.click('Increase quantity')
  await s.api({ action: 'buy', id: 'abcabcabcabcabca', lines: [{ ...defaults(), qty: 6 }] })
  fireEvent.focus(s.w)
  await s.until(() => s.get('.hint')?.textContent.includes('2 available'))
  for (const expected of [4, 3, 2]) {
    await s.click('Decrease quantity')
    assert.equal(s.bag()[0].qty, expected)
  }
  await s.click('Increase quantity')
  assert.equal(s.bag()[0].qty, 2)
  await s.checkout()
})

test('LX-07 manual share URL tracks design and client changes when clipboard is unavailable', async (t) => {
  const s = await shop(t, luma + '?for=Studio+A')
  await s.click('Copy design link')
  const field = () => s.get('[aria-label="Design URL"]').value
  assert.match(field(), /0-0-0-0/)
  await s.click('108 cm')
  await s.click('Cognac Velvet · +$120')
  assert.equal(new URL(field()).hash, s.w.location.hash)
  await s.nav('#design/1-1-0-0?for=Studio+B&tone=112233')
  assert.equal(new URL(field()).hash, s.w.location.hash)
})

test('LX-04 switching the presentation clears the previous local photo', async (t) => {
  const s = await shop(t, '#room/0-0-0-0?for=Client+A')
  fireEvent.change(s.get('.room input[type=file]'), {
    target: { files: [new s.w.File(['fixture'], 'room.webp', { type: 'image/webp' })] },
  })
  await s.until(() => s.get('.own-room'))
  await s.nav('#room/1-1-0-0?for=Client+B')
  await s.until(() => !s.get('.own-room'))
  assert.deepEqual(s.revoked, ['blob:test-room'])
  assert.ok(!s.w.location.hash.includes('blob'))
})

test('LX-05 a new tour starts an entrance but a waypoint does not replay it', async (t) => {
  const s = await shop(t, '#tour/0-0-0-0?for=Client+A', false)
  await s.until(() => s.get('.arrival'))
  await s.nav('#tour/1-1-0-0?for=Client+B')
  assert.equal(s.get('.arrival h1').textContent, 'Client B')
  await s.until(() => s.get('.walk-title'))
  assert.equal(s.get('.tour-shop strong').textContent, 'Sera · $3,035')
  await s.click(s.get('.walk-points button:last-child'))
  assert.equal(s.get('.arrival'), null)
  assert.match(s.get('.tour-shop strong').textContent, /Mira/)
})

test('LX-08 the chat opens the quoted size and price in the studio', async (t) => {
  const s = await shop(t)
  await s.click('Ask Lumi')
  const field = s.get('.guide form input')
  fireEvent.change(field, { target: { value: '108 cm Luma in Cognac' } })
  fireEvent.submit(s.get('.guide form'))
  await s.until(() => s.get('.guide .rec'))
  assert.match(s.get('.feed article').textContent, /108 cm.*\$1,830/)
  await s.click('Open in 3D')
  await s.until(() => s.get('.title strong')?.textContent === '$1,830')
  assert.equal(s.w.location.hash, '#design/0-1-0-1')
})

const ask = (q) => advise(q, defaults(), [])
test('LX-08 exact widths affect product configuration, availability and price', () => {
  const chair = ask('108 cm Luma in Cognac')
  assert.equal(chair.design.size, 1)
  assert.equal(price(chair.design), 1830)
  assert.match(chair.answer, /108 cm.*\$1,830/)
  assert.equal(ask('Show me a 232 cm Sera sofa').design.size, 2)
  assert.equal(ask('A chair 118 cm wide under $1,550').design, undefined)
  assert.equal(ask('Luma 101 cm').design, undefined)
  assert.equal(ask('Luma under 101 cm').design.size, 0)
})
test('LX-09 explicit item overrides the previous item for dimensions', () => {
  assert.match(ask('Width of Sera?').answer, /Sera.*178, 206, 232/)
  assert.equal(ask('Width of Sera?').design.piece, 1)
  assert.match(ask('How tall is the Mira ottoman?').answer, /Mira.*40 cm/)
})
test('LX-10 a seating count does not override the explicit budget', () => {
  const result = ask('green sofa for 2 under $3000')
  assert.deepEqual(result.design, ask('green sofa under $3000').design)
  assert.equal(price(result.design), 2915)
  assert.equal(ask('green sofa for 2 under $2000').design, undefined)
  assert.equal(ask('sofa for 2 under 3000').design.piece, 1)
})

for (const outcome of ['cancel', 'paid'])
  test('LX-11 restore only the matching client on ' + outcome + ' return', async (t) => {
    const s = await shop(t, luma + '?for=Studio+QA&tone=123456')
    await s.click('Add to bag')
    await s.checkout()
    await s.click('Stripe sandbox')
    await s.click('Continue to Stripe')
    await s.until(() => s.w.location.hash === '#provider')
    const id = s.payments[0]
    const back = await s.reopen('?' + outcome + '=' + id + '#orders')
    assert.match(back.get('.client-ribbon')?.textContent || '', /Studio QA/)
    assert.equal(back.w.location.hash, '#orders?for=Studio+QA&tone=123456')
    assert.equal((await back.state()).orders[0].status, 'Pending')
    assert.equal(back.bag()[0].qty, 1)
    if (outcome === 'paid') {
      await back.settle(id)
      await back.click('Refresh')
      await back.until(() => back.bag().length === 0)
      assert.equal(back.get('.order-card .status').textContent, 'Confirmed')
    } else {
      await back.click('Release reservation')
      await back.until(() => back.get('.order-card .status').textContent === 'Cancelled')
      assert.equal(back.bag()[0].qty, 1)
    }
    assert.equal(back.w.sessionStorage.getItem('lx-checkout-v1'), null)
    assert.equal(back.w.location.hash, '#orders?for=Studio+QA&tone=123456')
    const other = await s.reopen('?cancel=ffffffffffffffff#orders')
    assert.equal(other.get('.client-ribbon'), null)
  })
