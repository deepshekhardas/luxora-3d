# LUXORA 2.0 · The Immersive Edition

[Enter the Aurelia Interiors demo](https://luxora-atelier-3d.vercel.app/#tour/1-1-0-0?for=Aurelia+Interiors&tone=465645) · [Make over a room](https://luxora-atelier-3d.vercel.app/#makeover) · [Explore the layers](https://luxora-atelier-3d.vercel.app/#layers/0-1-0-1) · [Create a client link](https://luxora-atelier-3d.vercel.app/#invite)

[Open the interactive showroom](https://luxora-atelier-3d.vercel.app/) · [Customize Luma](https://luxora-atelier-3d.vercel.app/#design/0-0-0-0) · [Place a sofa](https://luxora-atelier-3d.vercel.app/#room/1-1-0-0) · [Technical case study](CASE-STUDY.md)

[Watch the one-minute product film](https://luxora-atelier-3d.vercel.app/Luxora-Film.mp4) · [English captions](public/film-en.vtt)

![Luma in ivory bouclé](public/luma.webp)

An independent portfolio project by Deepshekhar Das. Explore three sculptural seating designs, six upholstery finishes, three base woods and three widths per piece. The studio renders all 162 combinations from dimensions and material parameters.

## Try a two-minute walkthrough

Start with **Enter showroom**. The camera travels through the apartment entrance toward the selected piece. Skip or replay the sequence, switch lighting, drag to look around and use WASD, arrows or the on-screen pad to walk. Select a waypoint to glide to the chair, sofa or ottoman. Each plus sign opens that design. The camera switches directly to the destination when reduced motion is enabled.

In **AI room makeover**, use the sample apartment or choose a JPEG, PNG or WebP photo with clear floor space. A local DeepLab model estimates the open area. Compare the before and after views, try three finishes, adjust the position and save a JPEG. The composition uses the same 3D designs you can shop. It keeps existing objects and does not infer measured dimensions. The model runs in a WebAssembly worker built by `scripts/vision.mjs`. Its sample prediction is cached. A manual placement fallback is available if analysis fails.

**Client links** creates a personalized URL with a brand name, accent, featured piece and optional compact WebP logo. The URL fragment carries that information. Anyone with the link can see it. Use public brand details only. The link never includes the room photo, bag, account, inventory or payment information. Aurelia Interiors is an illustrative client.

**Exploded view** animates the upholstered shell, seat, illustrative support core and wood base separately. Drag the separation slider while rotating the piece. The demonstration geometry is illustrative.

1. Open Luma, select Cognac velvet and change the width to 108 cm. With smoked walnut the unit price becomes $1,830.
2. Save the combination. Drag to orbit, use zoom, then open the room studio. In Move mode, drag to place the piece. In Rotate mode, drag to turn it. Select Photo to preview it over a local room image. Placement is illustrative. The image stays on your device.
3. Ask Lumi for a green sofa under $3,000. The local matching model ranks catalog combinations against the request and applies budget and width limits.
4. Add one or more items, change quantities and compare delivery choices. Simulate a declined payment, then switch to the instant demo method. No money changes hands. No delivery is scheduled.
5. Open Orders & stock in the footer. Cancel a confirmed demo order to return inventory, or advance it through production, dispatch and delivery. Stock is private to your guest session.

## Run locally

Use Node 24 and npm. No account or key is needed for the default demo.

```sh
npm ci
npm run dev
```

Visit [the local shop](http://127.0.0.1:4388). The local data adapter persists orders in `.cache/orders` for one Node process. You can override this directory with `LUXORA_DATA`. Use `npm run build` and `npm start` for the optimized build after stopping the development process.

```sh
npm run typecheck
npm run offline
npm test
npm run build
```

The offline build writes `dist/Luxora.html` and supports browser-local selection, orders and inventory without network access. Stripe and the server adapters are disabled there. Running `npm run film` with FFmpeg on PATH renders a 60-second H.264 product film and a synthesized score. `node scripts/film.mjs --proof` renders a contact sheet.

The checkout keeps an unresolved attempt in the current tab so a retry can check order history first. A confirmation removes only the quantities purchased. Client branding is restored locally when the matching payment returns. Room studio and AI makeover share a temporary local photo until you replace or remove it, switch presentations, reset the demo or reload. The bag and saved designs persist in this browser.

Run `node --test tests/regression.test.mjs` to check checkout interruptions, simulated payment returns, inventory changes, photo handling, tour navigation, sharing and Lumi recommendations. These tests use a temporary local order store and a simulated checkout provider.

On the hosted site, select **Watch film** to launch the captioned player. The video loads on demand and is distributed separately from the offline HTML. The generated film is written to `dist/Luxora-Film.mp4`. Replace the copy in `public/` to publish a new cut.

GitHub Actions also runs `node --test tests/postgres.integration.mjs` on a disposable PostgreSQL 17 service. The integration test expects a local `DATABASE_URL` for the dedicated database `luxora_ci`. It checks simultaneous orders, retries after JSONB storage, transaction rollback and separate guest sessions.

## Hosting and test payments

Deploy as a Next.js project using Node 24. Set `SHOP_ORIGIN` to the exact HTTPS origin with no trailing slash. Use a private Vercel Blob store connected to the deployment or set `DATABASE_URL` for PostgreSQL. The PostgreSQL role needs permission to create and update the `luxora_sessions` table. The app selects PostgreSQL first, then private Blob. Vercel deployments reject writes when no durable adapter is configured.

For a [Stripe test environment](https://docs.stripe.com/sandboxes), configure the following server-only environment variables. Never commit them or expose them as public variables.

| Variable | Purpose |
| --- | --- |
| `STRIPE_TEST_KEY` | Test-only Stripe API credential with Checkout Session access |
| `STRIPE_WEBHOOK_SECRET` | Signature secret for the endpoint below |
| `STRIPE_TEST_UNTIL` | Optional UTC expiry for a temporary test environment |

Register a signed endpoint at `/api/stripe` for `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed` and `checkout.session.expired`. The receiver verifies the raw body and reconciles the order ID, session, amount, currency and paid status. The return page polls the stored result. See [Checkout fulfillment](https://docs.stripe.com/checkout/fulfillment). Use fictional checkout information and [test cards](https://docs.stripe.com/testing) only. The default demo payment remains available after a temporary sandbox expires.

## Project boundaries

The site is a sample storefront. Each visitor manages an isolated inventory with an HTTP-only cookie. The bag and shortlist live in browser storage. The shop uses a fixed sample destination and USD pricing. No real commerce, customer accounts, tax calculation, carrier, refund or email service is enabled. The recommendation engine runs locally. It does not call a generative AI service. The room tool does not measure physical dimensions from an image.

## Credits

The room model is TensorFlow DeepLab MobileNet V2 for ADE20K. Its Apache 2.0 license and model provenance are in [public/vision](public/vision/NOTICE.md). The website bundles its WebAssembly and model files during the prebuild step. Run the npm scripts so that the worker is generated.

Product campaign imagery was generated for this project. Custom Three.js geometry, software rendering, motion sequence and soundtrack were built for LUXORA. Cormorant Garamond and Manrope use the SIL Open Font License. Dependencies and their licenses are recorded through npm. See [design notes](DESIGN.md).
