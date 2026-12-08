# Soul of Meal V4

This client opens a local V4 profile, imports a V3.2 guest profile when both builds share an origin, and recovers the last valid V4 envelope.

- **Phiêu lưu** starts in Làng Khởi Vị. Talk to Lilia, open the chest, follow clues into Rừng Nguyên Liệu and defeat Nấm Vương. Bring the recipe back to the village kitchen and complete the chapter with Diệp Nhi.
- **Luyện tập** opens the action arena. Use WASD, arrow keys or the direction pad to move. J/K attack, Q/E use skills, R uses the ultimate, Space dodges, L parries and 1–4 switches spirits.
- **Lễ hội** offers five-wave village defense and three-ball Pinball Hỏa Linh. Practice is available from a new profile. Rewarded runs open after Chapter I and have a three-per-day cap per game.

- **Sinh hoạt làng** gives access to the garden, five-recipe kitchen, fishing, shared bag and gear. Finish Chapter I to open the restaurant and Suối Diệp. Cooked dishes can fill orders or prepare a boost for the next forest fight.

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

The V4 build contains the title, profile, Adventure, festival games and village activities. Vite serves FX Studio and the renderer benchmark only in development. The pinned license and attribution are available in [licenses](licenses/). See [the live V4 handoff](../../../docs/v4/10_HANDOFF.md) and [benchmark notes](../../../docs/v4/12_RENDERER_BENCHMARK.md) for current acceptance evidence.

## Vercel Preview

The combined Preview opens TCG and Auto Chess from the title and Adventure menu. The strategy screens reuse the V3.2 guest runtime and its deck and match saves on the same browser origin. Cards and units reuse the original catalogs. Strategy results are stored with the guest matches.

To test the deployed layout and flows locally:

```sh
npm --prefix ../client ci --include=dev
npm run build:preview
npm run test:e2e -- --config=playwright.preview.config.mjs
```

The remake branch uses the repository root Vercel configuration to build this client at the preview root. See [the V4 handoff](../../../docs/v4/10_HANDOFF.md) for remaining acceptance gates. The preview is a development build. The production project uses main.
