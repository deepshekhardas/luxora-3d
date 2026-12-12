import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import sharp from 'sharp'
import { blank, fragment, guestFrom, cleanGuest } from '../src/guest.ts'
import { defaults, price } from '../src/catalog.ts'
import { sculpt, separate } from '../src/forms.ts'
import { model } from '../src/raster.ts'
import { arrival, aim, overview, walk, project, spots } from '../src/walk.ts'
import { layout, placement, inflate } from '../src/staging.ts'
const sample = JSON.parse(readFileSync('src/salon-map.json'))

test('client presentations keep the right options, unicode names, colour and bounded logo', () => {
  const logo =
    'data:image/webp;base64,' + readFileSync('public/salon.webp').subarray(0, 192).toString('base64')
  const g = { name: 'Möbel & Co', accent: '#123456', logo }
  const hash = fragment('tour', { ...defaults(), fabric: 1, size: 1 }, g)
  assert.ok(hash.startsWith('#tour/0-1-0-1?for='))
  assert.deepEqual(guestFrom(hash), g)
  assert.deepEqual(guestFrom(fragment('design', defaults(2), g)), g)
  assert.equal(cleanGuest({ ...g, logo: 'https://example.invalid/pic' }).logo, '')
  assert.equal(cleanGuest({ ...g, accent: 'url(x)' }).accent, blank.accent)
  assert.equal(fragment('tour', defaults(), blank), '#tour/0-0-0-0')
})
test('each physical layer separates from its neighbour and the original furniture reassembles', () => {
  for (let i = 0; i < 3; i++) {
    const c = defaults(i),
      parts = sculpt(c, true, true)
    const levels = [...new Set(parts.map((p) => separate(p.layer, 1, i === 2)[1]))].sort(
      (a, b) => a - b,
    )
    assert.equal(levels.length, i === 2 ? 3 : 4)
    const draw = model(c, true)
    assert.notDeepEqual(draw(160, 160, -0.4, 0.2), draw(160, 160, -0.4, 0.2, 1, c.fabric, c.wood, 1))
    for (const p of parts) {
      assert.ok(separate(p.layer, 0, i === 2).every((n) => n === 0))
      p.geo.dispose()
    }
  }
})
test('the arrival crosses the door, ends centered on all three objects and respects walkway limits', () => {
  for (const narrow of [true, false])
    for (let i = 0; i < 3; i++) {
      const a = aim(i, narrow),
        end = arrival(1, a)
      assert.ok(Math.abs(a.z - end.z) < 0.0001)
      const p = spots[i],
        w = narrow ? 360 : 1440,
        pt = project(end, p.x, p.y, p.z, w, 680)
      assert.ok(Math.abs(pt.x - w / 2) < 1 && pt.y > 20 && pt.y < 640)
      for (let k = 0; k <= 100; k++) {
        const v = arrival(k / 100, a)
        if (Math.abs(v.z - 3.79) < 0.2) assert.ok(Math.abs(v.x) < 1.34)
      }
    }
  let v = overview
  for (let k = 0; k < 100; k++) v = walk(v, 0.11, 0)
  assert.ok(v.z > -1.55 && v.z < -1.2)
})
test('room looks correspond to actual purchasable designs and uncertain floor detection falls back', () => {
  const clean = inflate(sample)
  const fit = placement(clean, new Uint8ClampedArray(clean.width * clean.height * 4))
  assert.ok(fit.confident && fit.y > 0.56)
  assert.equal(
    placement(
      { ...clean, mask: new Uint8Array(clean.mask.length) },
      new Uint8ClampedArray(clean.mask.length * 4),
    ).confident,
    false,
  )
  assert.deepEqual(layout(1, defaults(0)), [defaults(0)])
  for (const i of [0, 1, 2]) assert.ok(layout(i, null).every((c) => price(c) > 0))
})
test(
  'the shipped WebAssembly worker segments real image pixels without outbound network access',
  { timeout: 120000 },
  async () => {
    const { width, height } = sample
    const pixels = await sharp('public/salon.webp').resize(width, height).raw().toBuffer()
    let mask
    const sandbox = {
      WorkerGlobalScope: class {},
      location: { href: 'https://luxora.test/vision/scan.js' },
      navigator: { userAgent: 'Mozilla/5.0', hardwareConcurrency: 4 },
      importScripts() {},
      console,
      fetch(url, ...args) {
        assert.ok(String(url).startsWith('blob:'))
        return fetch(url, ...args)
      },
      performance,
      Blob,
      WebAssembly,
      URL,
      Request,
      Response,
      Headers,
      TextDecoder,
      TextEncoder,
      atob,
      btoa,
      setTimeout,
      clearTimeout,
      pix: pixels,
      postMessage(data) {
        assert.equal(data.error, undefined)
        mask = data.mask
      },
    }
    sandbox.self = sandbox
    runInNewContext(readFileSync('public/vision/scan.js', 'utf8'), sandbox)
    await sandbox.onmessage({
      data: { pixels: runInNewContext('new Uint8Array(pix)', sandbox), width, height },
    })
    assert.equal(mask.length, width * height)
    const cached = inflate(sample).mask
    assert.ok(mask.filter((v, i) => v === cached[i]).length > mask.length * 0.91)
    assert.ok(mask.filter((v) => v === 4).length > mask.length * 0.25)
    assert.ok(mask.filter((v) => v === 1).length > mask.length * 0.1)
  },
)
