# Soul of Meal V4

This client runs separately from the existing V3.2 game. It opens a local V4 profile, imports a V3.2 guest profile when both builds share an origin, and recovers the last valid V4 envelope. V4 records rewards and their receipts in the local save. Its title can be built and previewed without loading the developer tools.

## Run locally

From this directory with Node 24:

```sh
npm ci
npm run dev
```

Open [the V4 title](http://127.0.0.1:4174/) or [FX Studio](http://127.0.0.1:4174/dev/fx-studio/). The studio previews the 244 pinned PixelFX effects, supports layer selection, frame stepping and timeline composition, and exports transparent PNG atlases. Choose **Tải atlas PNG**, then **Tải JSON** to export its frame regions and timings. The studio's actor mask uses an existing Bún Bò pose pending art review.

The V3.2 browser client has its own dev server and keeps the production account and save flow. Browser storage is scoped to protocol, host and port. The V4 dev server can only see saves for that origin.

## Check the prototype

```sh
npm run fx:catalog
npm run typecheck
npm test
npx playwright install chromium
npm run test:e2e
npm run fx:contact-sheets
npm run build
```

The production build contains the title and profile view. Vite serves FX Studio and the renderer benchmark only in development. The pinned license and attribution are available in [licenses](licenses/). See [the live V4 handoff](../../../docs/v4/10_HANDOFF.md) and [benchmark notes](../../../docs/v4/12_RENDERER_BENCHMARK.md) for current acceptance evidence.
