import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { JSDOM, VirtualConsole } from 'jsdom'
import { fireEvent } from '@testing-library/dom'
const pause = (ms) => new Promise((done) => setTimeout(done, ms))
test(
  'complete offline shopping, room, shortlist, payment decline, order, stock and assistant journey',
  { timeout: 75000 },
  async () => {
    const errors = [],
      logs = new VirtualConsole()
    logs.on('error', (e) => errors.push(String(e)))
    logs.on('jsdomError', (e) => errors.push(e.message))
    const html = await readFile('dist/Luxora.html', 'utf8')
    const dom = new JSDOM(html, {
      url: 'https://luxora.test/',
      pretendToBeVisual: true,
      runScripts: 'dangerously',
      virtualConsole: logs,
      beforeParse(w) {
        w.matchMedia = () => ({ matches: true })
        w.scrollTo = () => {}
        w.HTMLDialogElement.prototype.showModal = function () {
          this.open = true
        }
        w.HTMLDialogElement.prototype.close = function () {
          this.open = false
        }
        w.HTMLCanvasElement.prototype.getContext = () => null
      },
    })
    const win = dom.window,
      doc = win.document
    const get = (s) => doc.querySelector(s)
    const ready = async (q) => {
      for (let i = 0; i < 130; i++) {
        if (errors.length) assert.deepEqual(errors, [])
        if (q()) return
        await pause(40)
      }
      throw Error(String(q) + ' · ' + get('#root').textContent.slice(0, 330))
    }
    async function click(name) {
      const found = [...doc.querySelectorAll('button')].find(
        (e) => e.getAttribute('aria-label') === name || e.textContent.trim().includes(name),
      )
      assert.ok(found, 'Missing ' + name)
      assert.equal(found.disabled, false, name)
      fireEvent.click(found)
      await pause(120)
    }
    try {
      await ready(() => get('.campaign'))
      await pause(140)
      assert.equal(get('script[src], link[rel=stylesheet], video, .play-film'), null)
      for (const img of doc.querySelectorAll('img')) assert.ok(img.src.startsWith('data:image/'))
      await click('Next piece')
      assert.equal(get('h1').textContent, 'Sera')
      await click('Previous piece')
      await click('Customize in 3D')
      await ready(() => get('.spec'))
      await click('Cognac Velvet · +$120')
      await click('108 cm')
      assert.equal(get('.title strong').textContent, '$1,830')
      await click('Save design')
      await click('View in room')
      await ready(() => get('.room'))
      assert.equal(win.location.hash, '#room/0-1-0-1')
      const before = get('.lite-view').style.transform
      fireEvent.keyDown(get('.grip'), { key: 'ArrowRight' })
      await ready(() => get('.lite-view').style.transform !== before)
      await click('Zoom in')
      await click('Back to 3D view')
      await ready(() => !get('.room'))
      assert.equal(get('.title strong').textContent, '$1,830')
      await click('Add to bag')
      await click('Increase quantity')
      await click('Review & check out')
      await ready(() => get('.checkout'))
      await click('Room of choice')
      assert.equal(get('.grand strong:last-child').textContent, '$3,780')
      await click('Simulate a declined card')
      await click('Place demo order')
      assert.match(get('.alert').textContent, /declined/)
      await click('Demo payment')
      await click('Place demo order')
      await ready(() => get('.order-card'))
      assert.equal(get('.status').textContent, 'Confirmed')
      await click('Cancel demo order')
      assert.equal(get('.status').textContent, 'Cancelled')
      await click('Ask Lumi')
      await click('A green sofa')
      await click('Open in 3D')
      await ready(() => get('.spec'))
      assert.equal(get('.spec h1').textContent, 'Sera')
      await click('Saved designs')
      await ready(() => get('.mini'))
      assert.match(get('.mini').textContent, /Cognac/)
      await click('Close')
      await click('Client links')
      await ready(() => get('.inv-edit'))
      await click('Use sample invitation')
      assert.match(get('.invite-url').value, /for=Aurelia\+Interiors/)
      await click('Open preview')
      await ready(() => get('.walk-points'))
      assert.equal(get('h1').textContent, 'Aurelia Interiors')
      fireEvent.click(doc.querySelectorAll('.walk-points button')[3])
      await ready(() => get('.tour-shop strong').textContent.includes('Mira'))
      assert.match(win.location.hash, /^#tour\/2-2-1-0\?for=Aurelia/)
      await click('Exploded view')
      await ready(() => get('.layer-slider input')?.value === '100')
      await click('Together')
      assert.equal(get('.layer-slider input').value, '0')
      await click('Reassemble')
      await ready(() => get('.spec') && !get('.layer-slider'))
      assert.equal(get('h1').textContent, 'Mira')
      assert.match(get('.client-ribbon').textContent, /Aurelia/)
      assert.deepEqual(errors, [])
    } finally {
      win.close()
    }
  },
)
