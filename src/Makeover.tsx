import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Download, ImagePlus, RotateCcw, ChevronsLeftRight } from 'lucide-react'
import { salon } from './Invitation'
import { useShop } from './store'
import { pieces, price, usd, fabrics } from './catalog'
import { inflate, layout, palettes } from './staging'
import { processRoom, stage, type Photo } from './room-art'
import sample from './salon-map.json'

export function Makeover() {
  const { go, design } = useShop()
  const [source, setSource] = useState(''),
    [photo, show] = useState<Photo | null>(null),
    [error, warn] = useState(''),
    [busy, setBusy] = useState(true),
    [failed, setFailed] = useState(false)
  const [palette, colour] = useState(0),
    [single, mode] = useState(false),
    [split, compare] = useState(18)
  const [x, horizontal] = useState(0.5),
    [y, vertical] = useState(0.75),
    [scale, resize] = useState(1)
  const image = useRef<HTMLCanvasElement>(null)
  const items = layout(palette, single ? design : null)
  function reset(p: Photo) {
    horizontal(p.position.x)
    vertical(p.position.y)
    resize(1)
    colour(p.position.palette)
    compare(18)
  }
  useEffect(() => {
    const ctl = new AbortController()
    setBusy(true)
    warn('')
    show(null)
    processRoom(source || salon(), source ? null : inflate(sample), ctl.signal)
      .then((result) => {
        if (!ctl.signal.aborted) {
          show(result.photo)
          reset(result.photo)
          setFailed(result.failed)
          setBusy(false)
        }
      })
      .catch(() => {
        if (!ctl.signal.aborted) {
          warn('Choose another clear room photo between 100 px and 40 megapixels.')
          setBusy(false)
        }
      })
    return () => {
      ctl.abort()
      if (source) URL.revokeObjectURL(source)
    }
  }, [source])
  useEffect(() => {
    if (!photo || !image.current) return
    const id = requestAnimationFrame(() => {
      if (image.current)
        stage(image.current, photo, layout(palette, single ? design : null), palette, x, y, scale)
    })
    return () => cancelAnimationFrame(id)
  }, [photo, palette, single, design, x, y, scale])
  function download() {
    image.current?.toBlob(
      (blob) => {
        if (!blob) {
          warn('Could not export this image. Try a smaller photo.')
          return
        }
        const a = document.createElement('a')
        a.href = URL.createObjectURL(blob)
        a.download = 'LUXORA-' + palettes[palette].name.replaceAll(' ', '-') + '.jpg'
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 60000)
      },
      'image/jpeg',
      0.94,
    )
  }
  return (
    <section className="makeover">
      <div className="make-photo">
        {photo ? (
          <div
            className="comparison"
            style={{
              aspectRatio: photo.image.naturalWidth + '/' + photo.image.naturalHeight,
              width:
                'min(100%, ' + (photo.image.naturalWidth / photo.image.naturalHeight) * 69 + 'svh)',
            }}
          >
            <canvas ref={image} aria-label="Furnished room preview" />
            <img
              alt="Original room"
              src={photo.source}
              style={{ clipPath: 'inset(0 ' + (100 - split) + '% 0 0)' }}
            />
            <span className="prior">Before</span>
            <span className="after">After</span>
            <div className="divider" style={{ left: split + '%' }}>
              <ChevronsLeftRight />
            </div>
            <input
              aria-label="Compare before and after"
              type="range"
              min="0"
              max="100"
              value={split}
              onChange={(e) => compare(+e.target.value)}
            />
          </div>
        ) : (
          <div className="pending-photo" role="status">
            {busy ? (
              <>
                <i />
                Finding the floor and walls…<small>Running on this device</small>
              </>
            ) : (
              'Choose another room'
            )}
          </div>
        )}
        <div className="make-tools">
          <label className="pick-logo">
            <ImagePlus />
            {source ? 'Replace photo' : 'Use my room'}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (!f) return
                if (!/^image\/(png|jpeg|webp)$/.test(f.type) || f.size > 15 * 1024 * 1024) {
                  warn('Choose a JPEG, PNG or WebP under 15 MB.')
                  return
                }
                setSource(URL.createObjectURL(f))
              }}
            />
          </label>
          {source && <button onClick={() => setSource('')}>Sample room</button>}
          <button onClick={download} disabled={!photo}>
            <Download /> Save image
          </button>
        </div>
        <p role="status">
          {photo
            ? failed
              ? 'Vision unavailable. Adjust placement manually.'
              : !photo.position.confident
                ? 'No clear floor detected. Adjust the placement manually.'
                : (source ? 'Floor detected on this device' : 'Sample room · AI floor detection') +
                  ' · Drag the divider to compare.'
            : 'Your room photo stays on this device.'}
        </p>
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
      </div>
      <div className="make-side">
        <span className="over">AI room makeover</span>
        <h1>
          A different <em>mood.</em>
        </h1>
        <p>
          Choose a look for the sample apartment or add a room photo. On-device AI finds open floor
          space for a 3D furniture preview. Scale is approximate.
        </p>
        <div className="modes">
          <button onClick={() => mode(false)} aria-pressed={!single}>
            Full room
          </button>
          <button onClick={() => mode(true)} aria-pressed={single}>
            My {pieces[design.piece].name}
          </button>
        </div>
        <div className="palettes">
          {palettes.map((p, i) => (
            <button key={p.name} aria-pressed={i === palette} onClick={() => colour(i)}>
              <i style={{ background: p.swatch }} />
              {p.name}
            </button>
          ))}
        </div>
        <div className="positioners">
          {(
            [
              ['Across', x, horizontal, 22, 78],
              ['Depth', y, vertical, 38, 94],
              ['Scale', scale, resize, 48, 136],
            ] as const
          ).map(([title, v, set, min, max]) => (
            <label key={title}>
              {title}
              <input
                type="range"
                min={min}
                max={max}
                value={Math.round(v * 100)}
                onChange={(e) => set(+e.target.value / 100)}
              />
            </label>
          ))}
          <button className="tiny" onClick={() => photo && reset(photo)} disabled={!photo}>
            <RotateCcw /> Reset composition
          </button>
        </div>
        <div className="line-prices">
          <div className="row">
            <h2>Shop this look</h2>
            <strong>{usd(items.reduce((s, c) => s + price(c), 0))}</strong>
          </div>
          {items.map((c) => (
            <button key={c.piece} onClick={() => go('design', c)}>
              <i style={{ background: fabrics[c.fabric].tone }} />
              {pieces[c.piece].name} · {fabrics[c.fabric].name}
              <span>{usd(price(c))}</span> <ArrowUpRight />
            </button>
          ))}
        </div>
        <p className="fine">
          Prices cover the furniture only. Photos stay on this device. For best results, start with a
          clear floor. Existing objects stay in the photo.
        </p>
      </div>
    </section>
  )
}
