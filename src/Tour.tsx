import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Compass,
  Layers3,
  Moon,
  Plus,
  RotateCcw,
  Sun,
} from 'lucide-react'
import { useShop } from './store'
import { defaults, pieces, price, usd } from './catalog'
import { Gallery } from './Gallery'
import { Seal } from './Invitation'
import { foreground } from './guest'
import { aim, arrival, bound, interpolate, overview, project, spots, walk, type View } from './walk'

const keys = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright']
const directions = [
  ['w', 'Move forward', ArrowUp],
  ['a', 'Move left', ArrowLeft],
  ['s', 'Move back', ArrowDown],
  ['d', 'Move right', ArrowRight],
] as const
export function Tour() {
  const { design, guest, go, customize } = useShop()
  const [focus, setFocus] = useState(design.piece),
    [intro, announce] = useState(true),
    [evening, lighting] = useState(false)
  const [view, setView] = useState<View>(overview),
    [size, resize] = useState([1280, 720])
  const stage = useRef<HTMLDivElement>(null),
    camera = useRef(view),
    raf = useRef(0),
    held = useRef(new Set<string>())
  const drag = useRef<{ x: number; y: number; at: View } | null>(null)
  const lineup = useRef([defaults(0), defaults(1), defaults(2)])
  const items = useMemo(
    () => lineup.current.map((c, i) => (i === design.piece ? design : c)),
    [design],
  )
  useEffect(() => {
    lineup.current = items
  }, [items])
  const active = items[focus < 0 ? design.piece : focus]
  const update = useCallback((next: View) => {
    camera.current = next
    setView(next)
  }, [])
  const stop = useCallback(() => {
    cancelAnimationFrame(raf.current)
    announce(false)
  }, [])
  const fly = useCallback(
    (index: number, opening = false, skip = false) => {
      stop()
      held.current.clear()
      setFocus(index)
      const target = aim(index, (stage.current?.clientWidth || 900) < 670)
      const start = camera.current
      if (skip || matchMedia('(prefers-reduced-motion: reduce)').matches) {
        update(target)
        return
      }
      announce(opening)
      let zero = 0
      function tick(now: number) {
        if (!zero) zero = now
        const n = Math.min(1, (now - zero) / (opening ? 5100 : 980))
        update(opening ? arrival(n, target) : interpolate(start, target, n))
        if (n < 1) raf.current = requestAnimationFrame(tick)
        else announce(false)
      }
      raf.current = requestAnimationFrame(tick)
    },
    [stop, update],
  )
  useLayoutEffect(() => {
    const el = stage.current!
    const measure = () => resize([el.clientWidth || 960, el.clientHeight || 590])
    measure()
    window.addEventListener('resize', measure)
    fly(design.piece, true)
    return () => {
      cancelAnimationFrame(raf.current)
      window.removeEventListener('resize', measure)
    }
  }, [])
  function pick(i: number) {
    fly(i)
    if (i >= 0) customize(items[i])
  }
  const move = useCallback(
    (key: string) => {
      if (held.current.has(key)) return
      stop()
      if (camera.current.z > 3.34) update(overview)
      held.current.add(key)
      let last = performance.now() - 18
      function step(now: number) {
        const dt = Math.min(0.055, Math.max(0, (now - last) / 1000))
        last = now
        const press = (k: string) => Number(held.current.has(k))
        const rotate = (press('arrowright') - press('arrowleft')) * dt * 1.54
        const next = walk(
          { ...camera.current, yaw: camera.current.yaw + rotate },
          (press('w') + press('arrowup') - press('s') - press('arrowdown')) * dt * 1.84,
          (press('d') - press('a')) * dt * 1.84,
        )
        update(next)
        if (held.current.size) raf.current = requestAnimationFrame(step)
      }
      step(performance.now())
    },
    [stop, update],
  )
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]')) return
      const key = e.key.toLowerCase()
      if (keys.includes(key)) {
        e.preventDefault()
        move(key)
      }
      if (key === 'escape') fly(-1, false, true)
    }
    const up = (e: KeyboardEvent) => held.current.delete(e.key.toLowerCase())
    const clear = () => held.current.clear()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', clear)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', clear)
      clear()
    }
  }, [move, fly])
  const personalize = guest.name
    ? { backgroundColor: guest.accent, color: foreground(guest.accent) }
    : undefined
  return (
    <section className={'tour' + (intro ? ' arriving' : '')} aria-label="Interactive virtual showroom">
      <div ref={stage} className="walk-stage">
        <Gallery view={view} items={items} evening={evening} />
        <div
          className="walk-glass"
          tabIndex={0}
          role="group"
          aria-label="Drag to look around. Walk with WASD or arrow keys."
          onPointerDown={(e) => {
            if (e.button !== 0 || intro) return
            stop()
            e.currentTarget.setPointerCapture(e.pointerId)
            drag.current = { x: e.clientX, y: e.clientY, at: camera.current }
          }}
          onPointerMove={(e) => {
            const d = drag.current
            if (!d) return
            update({
              ...d.at,
              yaw: d.at.yaw - ((e.clientX - d.x) * 3.3) / size[0],
              pitch: bound(d.at.pitch - ((e.clientY - d.y) * 1.28) / size[1], -0.44, 0.81),
            })
          }}
          onLostPointerCapture={() => (drag.current = null)}
        />
        {!intro &&
          spots.map((s, i) => {
            const p = project(view, s.x, s.y, s.z, size[0], size[1])
            if (p.depth < 0.34 || p.x < 25 || p.y < 60 || p.x > size[0] - 25 || p.y > size[1] - 70)
              return null
            return (
              <button
                key={i}
                className="pin"
                aria-label={'Customize ' + pieces[i].name}
                onClick={() => go('design', items[i])}
                style={{ left: p.x, top: p.y }}
              >
                <Plus />
                <span>{pieces[i].name}</span>
              </button>
            )
          })}
        {intro ? (
          <div className="arrival">
            <div>
              {guest.name && <Seal guest={guest} />}
              <span className="over">{guest.name ? 'A showroom for' : 'The Form Collection'}</span>
              <h1>{guest.name || 'Casa Luxora'}</h1>
            </div>
            <button className="skip-tour" onClick={() => fly(focus, false, true)}>
              Skip entrance <ArrowRight />
            </button>
          </div>
        ) : (
          <>
            <div className="walk-title">
              {guest.name && <Seal guest={guest} />}
              <h1>{guest.name || 'Casa Luxora'}</h1>
            </div>
            <div className="walk-actions">
              <button
                aria-label="Replay entrance"
                title="Replay entrance"
                onClick={() => fly(focus, true)}
              >
                <RotateCcw />
              </button>
              <button
                aria-label={evening ? 'Switch to day' : 'Switch to evening'}
                title="Change lighting"
                onClick={() => lighting(!evening)}
              >
                {evening ? <Sun /> : <Moon />}
              </button>
            </div>
            <div className="walk-pad" aria-label="Walk controls" role="group">
              {directions.map(([key, name, Icon]) => (
                <button
                  key={key}
                  aria-label={name}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId)
                    move(key)
                  }}
                  onLostPointerCapture={() => held.current.delete(key)}
                  onClick={(e) => {
                    if (e.detail === 0) {
                      stop()
                      update(
                        walk(
                          camera.current,
                          key === 'w' ? 0.3 : key === 's' ? -0.3 : 0,
                          key === 'd' ? 0.3 : key === 'a' ? -0.3 : 0,
                        ),
                      )
                    }
                  }}
                >
                  <Icon />
                </button>
              ))}
            </div>
            <div className="walk-points">
              <button aria-label="Room overview" aria-pressed={focus === -1} onClick={() => pick(-1)}>
                <Compass />
              </button>
              {pieces.map((p, i) => (
                <button key={p.name} aria-pressed={focus === i} onClick={() => pick(i)}>
                  {p.name}
                </button>
              ))}
            </div>
            <div className="room-map" aria-hidden="true">
              {spots.map((p, i) => (
                <i key={i} style={{ left: (p.x + 4.1) * 12 + '%', top: (p.z + 3.6) * 14 + '%' }} />
              ))}
              <b
                style={{
                  left: (view.x + 4.1) * 12 + '%',
                  top: (view.z + 3.6) * 14 + '%',
                  transform: 'translate(-50%,-50%) rotate(' + view.yaw + 'rad)',
                }}
              />
            </div>
          </>
        )}
      </div>
      <div className="tour-shop">
        <div>
          <strong>
            {focus < 0 ? 'The apartment' : pieces[active.piece].name + ' · ' + usd(price(active))}
          </strong>
          <p>Drag to look around. Walk with WASD or the arrow controls.</p>
        </div>
        <div className="tour-ctas">
          <button className="rulelink" onClick={() => go('layers', active)}>
            <Layers3 /> Exploded view
          </button>
          <button className="button" style={personalize} onClick={() => go('design', active)}>
            Customize {pieces[active.piece].name}
            <ArrowUpRight />
          </button>
        </div>
      </div>
    </section>
  )
}
