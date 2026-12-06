# 07 — PixelFX integration specification

Upstream pinned 0.3.1 / `5294518ce7c72e48b6100a744596e0acf57f2826`. 244 effects / 21 categories per catalog. The accompanying JSON maps every known effect ID to proposed usage; it is not evidence of runtime integration. Verify actual checkout IDs against JSON, fail CI on mismatch. Review upstream `skills/pixelfx/SKILL.md`, `docs/AUTHORING.md`, `src/core/fx.js`, `act.js`, `rig.js` and exports. Do not ship gallery font PatchPixel-Regular.woff2 (all rights reserved). Keep MIT LICENSE and NOTICE including Hugo Duprez and Hollow Crown attribution. Audit per-effect headers, any newly added assets and third-party font/audio licenses.

## Integration steps
1. Install pinned commit via npm git dependency or vendored minimal code with license; record exact SHA and lockfile. If network unavailable use documented blocker, don't silently download another version.
2. Registry generated from `src/fx/index.js` or actual catalog, typed IDs and category metadata. Load per category/mode via lazy import, not all into initial game bundle. `usage-map` has proposed location for every ID, owner ticket and status planned. CI compare exact set and 244 count for pinned commit. New upstream version via separate ADR.
3. Implement `PixelFxBridge.spawn(effectId, opts)`, update, draw back/front, stop, done/dispose. Upstream `createFx` uses seconds and color/light buffers; verify `composite` transparent blending in chosen engine. Anchor positions world→camera→pixel, flip/angle/palette/seed/light options, scale by logical pixels. Maintain layer separation, test behind/in front of actual sprite, correct premultiply alpha. Do not add actor or target from sample accidentally.
4. Use `act` metadata / `meta.pixelfx.act` for pose, windup/recovery/hits. `createAct` can include stock body/target; omit them where supported, use effect-only export and own character animation. Body-bound effects must be redrawn/masked for Soul of Meal sprites; no dummy pixels in release. Timeline from sim hit markers, upstream times retimed; do not set sim damage from `act.hits`, canvas callback or animation frame.
5. Hybrid: bake high-frequency one-shots/projectiles/impacts to transparent atlas with pivot/frame durations; live procedural for environment, flexible beams/palettes and selected ultimate; profile CPU compositing and texture upload. Separate back/front when necessary; verify exports don't flatten layers incorrectly. Status loops track actor ID, stop on expire/death/scene exit; projectile uses sim trajectory; visual may lag but no hit duplication.
6. Render budget provisional: Low 12 active transient FX + 8 ambient, High 32 + 16; critical telegraphs always protected, cosmetic drops/coalescing first. No full-screen buffer per effect unless profiled. Pool surfaces, cull offscreen, cap dt, prevent spawn storms. Reduced motion replaces shakes/flashes with static markers/fades, no game-state change; avoid repeated high-contrast flashes. Audio cues not included in PixelFX.

## Upstream tools (run from pinned checkout after verify)
```
node tools/check.mjs
node tools/render.mjs ice/frost-nova --sheet
node tools/sheets.mjs
node tools/act.mjs moves/sword-combo --sheet
```
Last command includes character and target; use for reference only unless custom actor validated. `tools/render.mjs --sheet` emits PNG and Aseprite-style JSON; inspect per-effect pivot/loop/fps. Export offline build step, not per player at runtime. Do not assume all effects equal duration (fireball throw >6s; retime for action). Verify CLI args against upstream help.

## FX Studio /dev/fx-studio (dev-only)
Search all 244 IDs, filter category/loop/actor, preview actual library (not fake shapes), frame stepping/scrub/pause, speed 0.25–2x, flip/angle/scale/palette/light/seed, pivot/socket overlay, actor/target toggles, low/high/reduced motion, layer view, composition timeline, FPS/cpu/active count, export recipe JSON and PNG atlas via tool. Show license source and usage status. Test each effect smoke renders finite pixels, one-shot ends, loops stop, no exception on scene disposal; visual review contact sheets and golden sample. Do not claim 244 integrated merely because registry loads.

## Mapping acceptance
100% registered + previewed at M1; usage status `planned|adapted|integrated|verified|deferred` per ID; 100% reviewed by M10, no need to force unsuitable effects into gameplay; deferred requires rationale and owner. Modern/sci-fi/gun-shaped effects re-theme as magical artifacts, not literal firearms; nuke effect rework as stylized magical implosion/finale, avoid screen flash. Separate upstream source, adapted palette and original derivatives with provenance. Keep effect IDs stable across V4 modes.
