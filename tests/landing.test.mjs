import test from 'node:test'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { build } from 'esbuild'
import { JSDOM, VirtualConsole } from 'jsdom'
import { fireEvent } from '@testing-library/dom'

test('showroom names its controls and loads the captioned film only on request', async () => {
  const { outputFiles } = await build({
    entryPoints: ['src/offline.tsx'],
    bundle: true,
    write: false,
    format: 'iife',
    loader: { '.css': 'empty' },
    minify: true,
    define: { 'process.env.NODE_ENV': '"production"' },
  })
  const errors = []
  const logs = new VirtualConsole()
  logs.on('jsdomError', (e) => errors.push(e.message))
  const dom = new JSDOM('<!doctype html><meta name="offline"><div id="root"></div>', {
    url: 'https://luxora.test/',
    pretendToBeVisual: true,
    runScripts: 'outside-only',
    virtualConsole: logs,
  })
  const win = dom.window
  const doc = win.document
  win.matchMedia = () => ({ matches: true })
  win.scrollTo = () => {}
  win.HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  win.HTMLDialogElement.prototype.close = function () {
    this.open = false
    this.dispatchEvent(new win.Event('close'))
  }
  async function until(condition) {
    for (let i = 0; i < 95; i++) {
      if (condition()) return
      await delay(40)
    }
    assert.fail('Timed out for ' + condition)
  }
  try {
    win.eval(outputFiles[0].text)
    await until(() => doc.querySelector('.play-film'))
    assert.equal(doc.querySelector('video'), null)
    assert.equal(doc.querySelectorAll('h1').length, 1)
    const menus = [...doc.querySelectorAll('nav')].map((n) => n.getAttribute('aria-label'))
    assert.ok(menus.every(Boolean) && new Set(menus).size === menus.length)
    for (const el of doc.querySelectorAll('button')) {
      assert.ok(el.getAttribute('aria-label') || el.textContent.trim(), el.outerHTML)
    }
    for (const img of doc.querySelectorAll('img')) assert.ok(img.alt)
    fireEvent.click(doc.querySelector('.skip'))
    assert.equal(doc.activeElement.id, 'content')
    fireEvent.click(doc.querySelector('.play-film'))
    await until(() => doc.querySelector('dialog[open]'))
    assert.equal(doc.querySelector('video source').getAttribute('src'), '/Luxora-Film.mp4')
    assert.equal(doc.querySelector('track[kind=captions]').getAttribute('src'), '/film-en.vtt')
    fireEvent.click(doc.querySelector('[aria-label="Close film"]'))
    await until(() => !doc.querySelector('video'))
    assert.deepEqual(errors, [])
  } finally {
    win.close()
  }
})
