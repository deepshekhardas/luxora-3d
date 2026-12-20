'use client'
import { useEffect, useRef, useState } from 'react'
import { X, ArrowRight, ArrowUpRight, Sparkles } from 'lucide-react'
import { AppContext, useShop, useStudio, type Page } from './store'
import { Campaign, Collection, Header, Logo, Materials, Studio } from './Showroom'
import { Bag, Orders, Checkout } from './Commerce'
import { advise } from './advisor'
import { Preview } from './Scene'
import { Invitation, Seal } from './Invitation'
import { Tour } from './Tour'
import { Makeover } from './Makeover'
import { type Config } from './catalog'
function Guide() {
  const { go, saved, design } = useShop()
  const [chat, log] = useState<{ q: string; answer: string; design?: Config }[]>([])
  const [question, write] = useState('')
  const feed = useRef<HTMLDivElement>(null)
  function ask(q: string) {
    if (!q.trim()) return
    log([...chat.slice(-8), { q, ...advise(q, chat.at(-1)?.design || design, saved) }])
    write('')
  }
  useEffect(() => {
    if (feed.current) feed.current.scrollTop = feed.current.scrollHeight
  }, [chat])
  return (
    <div className="guide">
      <div className="feed" ref={feed}>
        <Sparkles />
        <h3>
          What would suit
          <br />
          <em>your space?</em>
        </h3>
        <p>
          I’m Lumi, your local shopping assistant. Tell me your preferred colour, available width or
          budget.
        </p>
        <div className="prompts">
          {[
            'A soft reading chair under $1,600',
            'A green sofa up to $3,000',
            'How do I clean this fabric?',
          ].map((t) => (
            <button key={t} onClick={() => ask(t)}>
              {t}
              <ArrowUpRight />
            </button>
          ))}
        </div>
        <div aria-live="polite">
          {chat.map(({ q, answer, design: c }, i) => (
            <article key={i}>
              <p>{q}</p>
              <p>{answer}</p>
              {c && (
                <button className="rec" onClick={() => go('design', c)}>
                  <Preview design={c} />
                  <span>
                    Open in 3D <ArrowRight />
                  </span>
                </button>
              )}
            </article>
          ))}
        </div>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          ask(question)
        }}
      >
        <input
          value={question}
          maxLength={200}
          aria-label="Ask about the collection"
          placeholder="Describe your ideal piece…"
          onChange={(e) => write(e.target.value)}
        />
        <button aria-label="Ask" disabled={!question.trim()}>
          <ArrowRight />
        </button>
      </form>
      <small>Matches our catalogue on this device. No messages are sent.</small>
    </div>
  )
}
function Drawer() {
  const { panel, open, go } = useShop()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  if (!panel) return null
  return (
    <dialog
      ref={ref}
      aria-labelledby="drawer-title"
      onCancel={() => open(null)}
      onClick={(e) => {
        if (e.target === ref.current) open(null)
      }}
    >
      <div className="drawer">
        <div className="row drawer-title">
          <h2 id="drawer-title">
            {
              {
                wishlist: 'Saved designs',
                bag: 'Shopping bag',
                menu: 'Explore',
                advisor: 'Ask Lumi',
                info: 'About Luxora',
              }[panel]
            }
          </h2>
          <button onClick={() => open(null)} aria-label="Close">
            <X />
          </button>
        </div>
        {panel === 'advisor' ? (
          <Guide />
        ) : panel === 'menu' ? (
          <div className="menu">
            {(
              [
                ['home', 'Home'],
                ['tour', 'Virtual showroom'],
                ['makeover', 'AI room makeover'],
                ['layers', 'Exploded view'],
                ['invite', 'Client links'],
                ['collection', 'Collection'],
                ['design', 'Customize in 3D'],
                ['room', 'Room studio'],
                ['materials', 'Materials'],
                ['orders', 'Orders & stock'],
              ] as [Page, string][]
            ).map(([id, label]) => (
              <button key={id} onClick={() => go(id)}>
                {label}
                <ArrowUpRight />
              </button>
            ))}
            <button onClick={() => open('advisor')}>
              Ask Lumi <Sparkles />
            </button>
          </div>
        ) : panel === 'info' ? (
          <div className="about">
            <p>
              LUXORA is an interactive furniture concept. Three original shapes, six fabrics and three
              wood finishes make up the first collection.
            </p>
            <p>
              Prices, inventory and orders are for demonstration. No real payments or shipments.
              Campaign imagery is AI-generated. The interactive furniture is modelled in 3D.
            </p>
            <button className="rulelink" onClick={() => go('orders')}>
              Manage demo orders <ArrowRight />
            </button>
          </div>
        ) : (
          <Bag wishlist={panel === 'wishlist'} />
        )}
      </div>
    </dialog>
  )
}
function Footer() {
  const { go, open } = useShop()
  return (
    <footer>
      <Logo />
      <nav aria-label="More from Luxora">
        <button onClick={() => go('invite')}>Client links</button>
        <button onClick={() => go('orders')}>Orders & stock</button>
        <button onClick={() => open('info')}>About</button>
        <button onClick={() => open('advisor')}>Ask Lumi</button>
      </nav>
      <small>Interactive demo · USD</small>
    </footer>
  )
}
export default function Shop() {
  const value = useStudio(),
    { page, panel, notice, guest, go } = value
  useEffect(() => {
    document.title =
      (guest.name ? guest.name + ' × LUXORA — ' : 'LUXORA — ') +
      {
        layers: 'Exploded view',
        tour: 'Virtual showroom',
        invite: 'Create a client link',
        makeover: 'AI room makeover',
        home: 'The Form Collection',
        collection: 'Collection',
        design: '3D Studio',
        materials: 'Materials',
        room: 'Room studio',
        orders: 'Orders',
        checkout: 'Checkout',
      }[page]
  }, [page, guest.name])
  return (
    <AppContext.Provider value={value}>
      <a
        className="skip"
        href="#content"
        onClick={(e) => {
          e.preventDefault()
          document.querySelector('main')?.focus()
        }}
      >
        Skip to content
      </a>
      <Header />
      {guest.name && page !== 'tour' && page !== 'invite' && (
        <div className="client-ribbon">
          <Seal guest={guest} />
          <span>Selected for {guest.name}</span>
          <button onClick={() => go('tour')}>
            Showroom <ArrowUpRight />
          </button>
        </div>
      )}
      <main id="content" key={page} tabIndex={-1}>
        {page === 'invite' ? (
          <Invitation />
        ) : page === 'tour' ? (
          <Tour key={value.tourEntry} />
        ) : page === 'makeover' ? (
          <Makeover />
        ) : page === 'home' ? (
          <Campaign />
        ) : page === 'collection' ? (
          <Collection />
        ) : page === 'materials' ? (
          <Materials />
        ) : page === 'room' || page === 'design' || page === 'layers' ? (
          <Studio room={page === 'room'} layers={page === 'layers'} />
        ) : page === 'checkout' ? (
          <Checkout />
        ) : (
          <Orders />
        )}
      </main>
      <Footer />
      {panel && <Drawer key={panel} />}
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
    </AppContext.Provider>
  )
}
