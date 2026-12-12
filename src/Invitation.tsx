import { useState } from 'react'
import { ArrowUpRight, Copy, Check, ImagePlus } from 'lucide-react'
import { useShop } from './store'
import { blank, cleanGuest, foreground, fragment, initials, site, type Guest } from './guest'
import { pieces, defaults } from './catalog'
export const salon = () =>
  (globalThis as typeof globalThis & { luxArt?: string[] }).luxArt?.[3] || '/salon.webp'
export function Seal({ guest: g }: { guest: Guest }) {
  return g.logo ? (
    <img className="insignia" alt={g.name + ' logo'} src={g.logo} />
  ) : (
    <span className="insignia monogram" style={{ background: g.accent, color: foreground(g.accent) }}>
      {initials(g.name)}
    </span>
  )
}
export function Invitation() {
  const { guest, design } = useShop()
  const [name, setName] = useState(guest.name),
    [accent, tone] = useState(guest.accent),
    [logo, setLogo] = useState(guest.logo),
    [piece, select] = useState(design.piece)
  const [copied, setCopied] = useState(''),
    [err, setError] = useState(''),
    [busy, wait] = useState(false)
  const g = cleanGuest({ name, accent, logo }),
    preview = cleanGuest({ name: name.trim() || 'Aurelia Interiors', accent, logo })
  const c = piece === design.piece ? design : defaults(piece)
  const hash = fragment('tour', c, g)
  const url = site + hash
  async function load(file: File) {
    setError('')
    wait(true)
    try {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 4 * 1024 * 1024) throw Error()
      const img = await createImageBitmap(file)
      try {
        for (const max of [112, 84, 56]) {
          const scale = Math.min(1, max / Math.max(img.width, img.height))
          const can = document.createElement('canvas')
          can.width = Math.max(1, Math.round(img.width * scale))
          can.height = Math.max(1, Math.round(img.height * scale))
          can.getContext('2d')!.drawImage(img, 0, 0, can.width, can.height)
          const uri = can.toDataURL('image/webp', 0.78)
          if (uri.startsWith('data:image/webp') && uri.length <= 3400) {
            setLogo(uri)
            return
          }
        }
        throw Error()
      } finally {
        img.close()
      }
    } catch {
      setError('Choose a simpler PNG, JPEG or WebP logo under 4 MB.')
    } finally {
      wait(false)
    }
  }
  return (
    <section className="invitation">
      <div
        className="inv-preview"
        style={{
          backgroundImage: 'linear-gradient(0deg,#20130dda,#21150c28 90%),url("' + salon() + '")',
        }}
      >
        <span className="over">Invitation preview</span>
        <Seal guest={preview} />
        <h2>
          Welcome,
          <br />
          <em>{preview.name || 'Aurelia Interiors'}</em>
        </h2>
        <div className="inv-caption">
          <span style={{ background: accent }} />
          The Form Collection · {pieces[piece].name}
        </div>
      </div>
      <div className="inv-edit">
        <span className="over">Client presentations</span>
        <h1>
          Make it <em>theirs.</em>
        </h1>
        <p>Create a branded entrance and open on a piece chosen for your client.</p>
        <label>
          Client or studio name
          <input
            className="inv-name"
            placeholder="Aurelia Interiors"
            value={name}
            maxLength={36}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <div className="inv-row">
          <label className="colour">
            <input type="color" value={accent} onChange={(e) => tone(e.target.value)} /> Accent ·{' '}
            {accent}
          </label>
          <label className="pick-logo">
            <ImagePlus /> {busy ? 'Preparing…' : logo ? 'Replace logo' : 'Add logo'}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={busy}
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void load(f)
                e.target.value = ''
              }}
            />
          </label>
          {logo && (
            <button className="rulelink" onClick={() => setLogo('')}>
              Remove
            </button>
          )}
        </div>
        {err && (
          <p className="alert" role="alert">
            {err}
          </p>
        )}
        <fieldset>
          <legend>Featured piece</legend>
          <div className="widths">
            {pieces.map((p, i) => (
              <button key={p.name} aria-pressed={i === piece} onClick={() => select(i)}>
                {p.name}
              </button>
            ))}
          </div>
        </fieldset>
        <p className="inv-privacy">
          Anyone with the link can see the name and logo. Use public brand details only. The design
          opens without a login.
        </p>
        <div className="inv-actions">
          <button
            className="button"
            disabled={!g.name || busy}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url)
                setCopied(url)
              } catch {
                const field = document.querySelector<HTMLInputElement>('.invite-url')
                field?.focus()
                field?.select()
                setError('The link is selected. Copy it using your device controls.')
              }
            }}
          >
            {copied === url ? <Check /> : <Copy />}
            {copied === url ? 'Copied' : 'Copy client link'}
          </button>
          <button
            className="rulelink"
            disabled={!g.name || busy}
            onClick={() => (location.hash = hash)}
          >
            Open preview <ArrowUpRight />
          </button>
        </div>
        {g.name ? (
          <input
            className="invite-url"
            aria-label="Client link"
            readOnly
            value={url}
            onFocus={(e) => e.target.select()}
          />
        ) : (
          <button
            className="rulelink"
            onClick={() => {
              setName('Aurelia Interiors')
              tone('#465645')
            }}
          >
            Use sample invitation
          </button>
        )}
        {guest.name && (
          <button
            className="rulelink"
            onClick={() => (location.hash = fragment('home', design, blank))}
          >
            Leave client view
          </button>
        )}
      </div>
    </section>
  )
}
