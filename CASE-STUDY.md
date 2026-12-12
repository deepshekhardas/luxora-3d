# LUXORA · From a photograph to a priced order

**Role** — Product design, interaction design, 3D graphics, frontend and backend engineering.

**Audience** — Furniture studios and retail teams who need made-to-order options without a photo shoot for each combination.

**Status** — Independent portfolio demonstration with fictional products and test orders. No business conversion or revenue figures are claimed.

[Explore the showroom](https://luxora-atelier-3d.vercel.app/) · [Watch the 60-second film](https://luxora-atelier-3d.vercel.app/Luxora-Film.mp4) · [Try the configured chair](https://luxora-atelier-3d.vercel.app/#design/0-1-0-1)

## What the buyer needs to know

A buyer can like the silhouette and still hesitate about scale, fabric or price. The product page answers those questions in one continuous interaction. Changing upholstery, base or width immediately updates the mesh or finish and recalculates the price. A compact design code in the URL lets another person open the same configuration without signing up.

![Sera sofa](public/sera.webp)

## The modelling approach

The armchair and sofa share a continuous, tapered back with an upholstered section swept along a curved spine. A superellipse shapes the padded seat and plinth. The ottoman uses a rounded cushion and perimeter welt. Positions are in metres. One geometry definition supports a real-time React Three Fiber scene, a depth-buffered software preview and the product film.

A directional light and hemisphere light distinguish silhouettes and surface response. Tiled material maps add weave, grain and bouclé variation. In room mode, the user positions the model in a furnished studio or over a photo selected on their own device. The image is never posted to the application server. A calibrated scale reference would be needed for real fit measurements.

## From configuration to checkout

The immersive edition adds an [apartment walkthrough](https://luxora-atelier-3d.vercel.app/#tour/1-1-0-0?for=Aurelia+Interiors&tone=465645). Camera coordinates, collision bounds, projected product links and furniture positions share the same room coordinates. Each product opens in the configurator with its selected options. An [exploded view](https://luxora-atelier-3d.vercel.app/#layers/0-1-0-1) separates the visible layers and reveals an illustrative support core.

For the [room makeover](https://luxora-atelier-3d.vercel.app/#makeover), the browser runs a quantized semantic segmentation model in a worker. The placement algorithm scores contiguous floor and rug spans, checks support above and below each span, and favours an open area near the centre. Wall and floor colour influence the first palette. A masked wall tint, a rug, shadows and product renders are composited locally. The visitor can override scale and placement, compare the result against the original and save the composition. A crowded room can require manual adjustment.

| Step | Implementation |
| --- | --- |
| Discover | Three campaign images, a product selector, a fabric library and a local catalogue assistant |
| Decide | A shareable design code, favourites, live pricing, colour swatches, measurements and a room preview |
| Order | Server validation, stock checks, delivery selection, card-decline simulation and optional Stripe test checkout |
| Fulfil | Order progress and cancellation with isolated inventory, an HTTP-only guest session and a private storage adapter |

The catalogue defines 3 × 6 × 3 × 3 choices. Each item carries only the four option indices and the quantity. The server recalculates prices from its own catalogue and rejects invalid combinations or insufficient inventory. Repeating the same order reference leaves inventory unchanged.

For example, a 108 cm Luma in Cognac velvet with a smoked walnut base costs $1,480 + $155 + $120 + $75 = $1,830. Two chairs plus room delivery cost $3,780. The automated UI journey checks this exact amount, simulates a decline and follows a successful order through cancellation.

## Implementation choices

- Next.js App Router and React supply the landing page, interactive panels and server routes. Three.js renders geometry only on demand. GSAP controls short editorial transitions and respects reduced motion.
- An in-browser TF-IDF catalogue matcher ranks product terms with hard price, size and material filters. Its answers refer to known catalogue fields. Saved finishes influence suggestions.
- The private Blob adapter uses an ETag for conditional replacement and retries contention. PostgreSQL uses row locks in a transaction. The local single-process adapter serializes writes per guest and replaces files atomically.
- Stock is reserved during Stripe Checkout. Only a verified paid webhook confirms the order. Expired or failed reservations restore inventory. The instant demo method is independent of any payment provider.

![Mira ottoman](public/mira.webp)

## Validation and next steps

The suite covers the entire combination space, malformed selections, duplicate requests, stock accounting, signed event replay, recommendation constraints, geometry, rendering and a packaged UI journey. The offline DOM test stubs the canvas and runs separately from numerical rendering checks. For commercial use, replace the sample catalog with measured assets, add staff identity and role checks, move to shared SKU inventory, implement order retention and tax rules, and validate payment and delivery workflows with the merchant. Physical-device and assistive-technology reviews remain important before a commercial launch.
