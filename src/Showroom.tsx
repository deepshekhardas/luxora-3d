import { useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  ChevronLeft,
  Box,
  Plus,
  Heart,
  ShoppingBag,
  Menu,
  Sparkles,
  Check,
  Link2,
  LayoutPanelTop,
  Play,
  Layers3,
  WandSparkles,
  Compass,
  Send,
  X,
} from 'lucide-react'
import { gsap } from 'gsap'
import { pieces, woods, fabrics, usd, price, code, dims, defaults, type Config } from './catalog'
import { useShop } from './store'
import { fragment, site } from './guest'
import { Scene, Preview } from './Scene'
import { complement } from './advisor'
export const art = (i: number) =>
  (globalThis as typeof globalThis & { luxArt?: string[] }).luxArt?.[i] ||
  '/' + pieces[i].slug + '.webp'
export function Logo() {
  const { go } = useShop()
  return (
    <button className="logo" aria-label="Luxora home" onClick={() => go('home')}>
      LUXORA
    </button>
  )
}
export function Header() {
  const { go, open, bag, saved, design } = useShop()
  return (
    <header className="mast">
      <nav aria-label="Explore the studio">
        <button className="hamb" onClick={() => open('menu')} aria-label="Menu">
          <Menu />
        </button>
        <button className="desktop" onClick={() => go('collection')}>
          Collection
        </button>
        <button className="desktop" onClick={() => go('tour', design)}>
          Showroom
        </button>
        <button className="desktop" onClick={() => go('makeover', design)}>
          AI makeover
        </button>
      </nav>
      <Logo />
      <nav aria-label="Shopping tools">
        <button className="ask" aria-label="Ask Lumi" onClick={() => open('advisor')}>
          <Sparkles />
          <span>Ask Lumi</span>
        </button>
        <button
          aria-label="Saved designs"
          className={'saved-icon' + (saved.length ? ' has-items' : '')}
          onClick={() => open('wishlist')}
        >
          <Heart />
        </button>
        <button
          className="bag-btn"
          aria-label={'Shopping bag, ' + bag.reduce((n, l) => n + l.qty, 0) + ' items'}
          onClick={() => open('bag')}
        >
          <ShoppingBag />
          <span>{bag.reduce((n, l) => n + l.qty, 0)}</span>
        </button>
      </nav>
    </header>
  )
}
export function Save({ c }: { c: Config }) {
  const { saved, toggle } = useShop(),
    on = saved.some((i) => code(i) === code(c))
  return (
    <button
      className="save"
      aria-label={on ? 'Remove saved design' : 'Save design'}
      aria-pressed={on}
      onClick={() => toggle(c)}
    >
      <Heart fill={on ? 'currentColor' : 'none'} />
    </button>
  )
}
function CollectionFilm() {
  const [playing, setPlaying] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (playing) dialog.current?.showModal()
  }, [playing])
  if ('luxArt' in globalThis) return null
  return (
    <>
      <button
        className="play-film"
        onClick={() => setPlaying(true)}
        aria-haspopup="dialog"
        aria-label="Watch film, one minute"
      >
        <Play fill="currentColor" />
        Watch film <span>01:00</span>
      </button>
      {playing && (
        <dialog
          className="film-player"
          ref={dialog}
          aria-label="The Form Collection film"
          onClose={() => setPlaying(false)}
          onClick={(event) => {
            if (event.target === dialog.current) dialog.current.close()
          }}
          onTouchStart={(event) => event.stopPropagation()}
          onTouchEnd={(event) => event.stopPropagation()}
        >
          <div className="row">
            <span>The Form Collection</span>
            <button onClick={() => dialog.current?.close()} aria-label="Close film">
              <X />
            </button>
          </div>
          <video controls playsInline autoPlay poster="/luma.webp" aria-label="LUXORA product film">
            <source src="/Luxora-Film.mp4" type="video/mp4" />
            <track kind="captions" src="/film-en.vtt" srcLang="en" label="English" />
          </video>
        </dialog>
      )}
    </>
  )
}
export function Campaign() {
  const { feature: i, setFeature, go, customize } = useShop()
  const c = defaults(i),
    p = pieces[i],
    f = fabrics[p.fabric]
  const ref = useRef<HTMLElement>(null)
  const [peek, show] = useState(false)
  const touch = useRef([0, 0])
  function slide(n: number) {
    const k = (i + n + 3) % 3
    show(false)
    setFeature(k)
    customize(defaults(k))
  }
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const ctx = gsap.context(() => {
      gsap.fromTo('.hero-image', { scale: 1.045 }, { scale: 1, duration: 2.1, ease: 'power3.out' })
      gsap.fromTo(
        '.hero-body>*',
        { y: 18, opacity: 0.2 },
        { y: 0, opacity: 1, duration: 0.72, stagger: 0.065, ease: 'power3.out' },
      )
    }, ref)
    return () => ctx.revert()
  }, [i])
  return (
    <>
      <section
        className="campaign"
        ref={ref}
        aria-label="Featured furniture"
        aria-roledescription="carousel"
        onTouchStart={(e) => {
          touch.current = [e.touches[0].clientX, e.touches[0].clientY]
        }}
        onTouchEnd={(e) => {
          const dx = e.changedTouches[0].clientX - touch.current[0],
            dy = e.changedTouches[0].clientY - touch.current[1]
          if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.6) slide(dx > 0 ? -1 : 1)
        }}
      >
        <img
          key={i}
          className={'hero-image art-' + i}
          src={art(i)}
          alt={
            p.name +
            ' ' +
            p.title.toLowerCase() +
            ' in ' +
            f.name.toLowerCase() +
            ' ' +
            f.type.toLowerCase()
          }
          fetchPriority="high"
        />
        <div className="shade" />
        <div className="hero-body" aria-live="polite" key={'body' + i}>
          <span className="over">
            <i />
            The Form Collection
          </span>
          <h1>{p.name}</h1>
          <p>
            {p.title} <i /> From {usd(p.base)}
          </p>
          <div className="hero-actions">
            <button className="button ivory" onClick={() => go('design', c)}>
              <Box />
              Customize in 3D
              <ArrowUpRight />
            </button>
            <button className="rulelink" onClick={() => go('tour', c)}>
              Enter showroom <ArrowUpRight />
            </button>
          </div>
        </div>
        <div className={'hot spot' + i}>
          <button
            aria-label="Explore featured upholstery"
            aria-expanded={peek}
            onClick={() => show(!peek)}
          >
            <Plus />
          </button>
          {peek && (
            <button className="hot-label" onClick={() => go('design', c)}>
              <strong>
                {f.name} {f.type}
              </strong>
              <span>
                Explore finishes <ArrowUpRight />
              </span>
            </button>
          )}
        </div>
        <CollectionFilm />
        <div className="hero-bar">
          <div className="slides">
            <button aria-label="Previous piece" onClick={() => slide(-1)}>
              <ArrowLeft />
            </button>
            <button aria-label="Next piece" onClick={() => slide(1)}>
              <ArrowRight />
            </button>
            <span>0{i + 1}</span>
            <div>
              <b style={{ width: ((i + 1) / 3) * 100 + '%' }} />
            </div>
            <span>03</span>
          </div>
          <button
            className="hero-mat"
            aria-label="Browse fabric library"
            onClick={() => go('materials')}
          >
            <span className={'sample tex' + p.fabric} style={{ backgroundColor: f.tone }} />
            <span>
              {f.name} {f.type}
              <small>{woods[p.wood].name}</small>
            </span>
            <ArrowUpRight />
          </button>
        </div>
      </section>
      <nav className="studio-rail" aria-label="Studio experiences">
        <button onClick={() => go('tour', c)}>
          <Compass />
          Virtual showroom
        </button>
        <button onClick={() => go('makeover', c)}>
          <WandSparkles />
          AI room makeover
        </button>
        <button onClick={() => go('layers', c)}>
          <Layers3 />
          Exploded view
        </button>
        <button onClick={() => go('invite')}>
          <Send />
          Client links
        </button>
      </nav>
      <Collection embedded />
    </>
  )
}
export function Collection({ embedded = false }: { embedded?: boolean }) {
  const { go, open, store } = useShop()
  const Heading = embedded ? 'h2' : 'h1'
  return (
    <section className="spread collection">
      <div className="over">
        <i />
        Edition 01
      </div>
      <div className="spread-head">
        <Heading>
          Soft <em>sculptures.</em>
        </Heading>
        <button className="rulelink" onClick={() => open('advisor')}>
          <Sparkles /> Find my piece
        </button>
      </div>
      <div className="pieces">
        {pieces.map((p, i) => (
          <article key={p.slug}>
            <button
              className="photo"
              aria-label={'Customize ' + p.name}
              onClick={() => go('design', defaults(i))}
            >
              <img loading="lazy" alt={p.title} src={art(i)} />
              <span>
                <ArrowUpRight />
              </span>
            </button>
            <Save c={defaults(i)} />
            <div className="row">
              <h3>{p.name}</h3>
              <span>From {usd(p.base)}</span>
            </div>
            <p>
              {p.title} · {store.stock[i] ? 'Made to order' : 'Out of stock'}
            </p>
          </article>
        ))}
      </div>
      <div className="manifest">
        <span className="over">Inside the atelier</span>
        <h2>
          See it <em>in your space.</em>
        </h2>
        <p>Set the light, move your design or use a photo of your own room.</p>
        <button className="button" onClick={() => go('room')}>
          <LayoutPanelTop /> Open room studio <ArrowUpRight />
        </button>
      </div>
    </section>
  )
}
export function Materials() {
  const { go, design } = useShop()
  return (
    <section className="spread">
      <span className="over">
        <i />
        Fabric library
      </span>
      <h1>
        A question of <em>touch.</em>
      </h1>
      <div className="samples">
        {fabrics.map((f, i) => (
          <button onClick={() => go('design', { ...design, fabric: i })} key={f.name}>
            <span className={'sample tex' + i} style={{ backgroundColor: f.tone }} />
            <h3>
              {f.name} {f.type}
            </h3>
            <p>{f.detail}</p>
            <span className="rulelink">
              Try on {pieces[design.piece].name}
              <ArrowUpRight />
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}
function Choices({ wood = false }: { wood?: boolean }) {
  const { design, customize } = useShop(),
    p = wood ? 'wood' : 'fabric',
    list = wood ? woods : fabrics
  const selected = design[p]
  return (
    <fieldset>
      <legend>
        {wood ? 'Base' : 'Upholstery'}
        <b>
          {list[selected].name} {wood ? '' : fabrics[selected].type}
        </b>
      </legend>
      <div className="swatches">
        {list.map((v, i) => {
          const text =
            v.name +
            (wood ? '' : ' ' + fabrics[i].type) +
            (v.fee ? ' · +' + usd(v.fee) : ' · Included')
          return (
            <button
              aria-label={text}
              title={text}
              key={i}
              aria-pressed={selected === i}
              onClick={() => customize({ ...design, [p]: i })}
            >
              <span
                className={'sample ' + (wood ? 'timber' : 'tex' + i)}
                style={{ backgroundColor: v.tone }}
              >
                {selected === i && <Check />}
              </span>
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
export function Studio({ room = false, layers = false }: { room?: boolean; layers?: boolean }) {
  const { design: c, go, add, customize, store, open, saved, tell, guest } = useShop()
  const [manualCopy, display] = useState(false)
  const url = site + fragment(room ? 'room' : layers ? 'layers' : 'design', c, guest)
  const p = pieces[c.piece],
    match = complement(c, saved)
  async function share() {
    try {
      await navigator.clipboard.writeText(url)
      display(false)
      tell('Design link copied')
    } catch {
      display(true)
    }
  }
  return (
    <>
      <div className="studio-grid">
        <div className="stage">
          <Scene key={room ? 'room' : 'view'} design={c} room={room} layers={layers} />
          <div className="piece-switch">
            {pieces.map((item, i) => (
              <button
                key={i}
                aria-pressed={c.piece === i}
                onClick={() => customize({ ...c, piece: i })}
              >
                {item.name}
              </button>
            ))}
          </div>
        </div>
        <section className="spec">
          <div className="row">
            <button className="tiny" onClick={() => go('collection')}>
              <ChevronLeft /> Collection
            </button>
            <div className="links">
              <button onClick={share} title="Copy design link" aria-label="Copy design link">
                <Link2 />
              </button>
              <Save c={c} />
            </div>
          </div>
          {manualCopy && (
            <input
              aria-label="Design URL"
              readOnly
              onFocus={(e) => e.target.select()}
              value={url}
            />
          )}
          <div className="row title">
            <h1>{p.name}</h1>
            <strong aria-live="polite">{usd(price(c))}</strong>
          </div>
          <p>
            {p.title} · {dims(c).join(' × ')} cm
          </p>
          <div className="inspect-links">
            <button className="rulelink room-toggle" onClick={() => go(room ? 'design' : 'room', c)}>
              {room ? <Box /> : <LayoutPanelTop />}
              {room ? 'Back to 3D view' : 'View in room'}
              <ArrowUpRight />
            </button>
            <button
              className="rulelink room-toggle"
              onClick={() => go(layers ? 'design' : room ? 'makeover' : 'layers', c)}
            >
              {room ? <WandSparkles /> : <Layers3 />}
              {room ? 'AI makeover' : layers ? 'Reassemble' : 'Exploded view'}
            </button>
          </div>
          {layers && (
            <p className="layer-note">
              {c.piece === 2
                ? 'Piped cushion, support core and recessed wood base.'
                : 'Curved back, seat cushion, support core and recessed wood base.'}{' '}
              Illustrative construction.
            </p>
          )}
          {room && (
            <small className="room-tip">
              Move the piece or choose Photo to use your own room. Your image stays on this device.
              Size is approximate.
            </small>
          )}
          <Choices />
          <Choices wood />
          <fieldset>
            <legend>
              Width <b>cm</b>
            </legend>
            <div className="widths">
              {p.widths.map((w, i) => (
                <button
                  key={w}
                  aria-pressed={i === c.size}
                  onClick={() => customize({ ...c, size: i })}
                >
                  {w} cm
                </button>
              ))}
            </div>
          </fieldset>
          <button
            className="button dark purchase"
            disabled={!store.stock[c.piece]}
            onClick={() => add(c)}
          >
            <ShoppingBag />
            {store.stock[c.piece] ? 'Add to bag' : 'Sold out'}
            <span>{usd(price(c))}</span>
          </button>
          <p className="hint">{store.stock[c.piece]} available · Standard delivery included</p>
          <details>
            <summary>Design & dimensions</summary>
            <p>{p.story}</p>
            <p>
              Width, depth and height in cm · {dims(c).join(' × ')}. Seat height · {p.seat} cm.
            </p>
          </details>
          <details>
            <summary>Fabric care</summary>
            <p>{fabrics[c.fabric].detail}</p>
          </details>
          <button className="rulelink" onClick={() => open('advisor')}>
            <Sparkles /> Ask Lumi for advice
          </button>
        </section>
      </div>
      <button className="pair" onClick={() => go('design', match)}>
        <Preview design={match} />
        <span>
          <small className="over">A pairing for you</small>
          <strong>
            {pieces[match.piece].name} in {fabrics[match.fabric].name}
          </strong>
          {usd(price(match))}
        </span>
        <ArrowRight />
      </button>
    </>
  )
}
