# V4 renderer benchmark · 2026-12-07

**M0-02 status** PARTIAL. Local comparison is measured. Target device results are pending.

One seeded 480×270 scene uses the same background, texture sources, camera pan, weather particles, 5 player actors, 12 NPCs, 2 effects and HUD across Canvas2D, Phaser 4.2.1 WebGL and PixiJS 8.16.0 WebGL. The stress version increases player actors to 20 and effects to 32. These scenes are renderer fixtures with existing V3.2 media.

Measurements used Linux headless Chromium 141.0.7390.37, DPR 1, 1100×760 viewport and SwiftShader for WebGL. The golden scene used 3 s warmup and three 8 s samples per renderer. The stress smoke used 1 s warmup and one 3 s sample. Frame times come from browser animation timestamps. Submission time covers JavaScript through renderer submission. Pointer time measures a click through the next submission. Heap is Chromium's approximate JS heap at sampling time. Transfer totals are for the Vite development server and include fixture assets.

| Renderer | Golden median FPS | Golden p95 frame per run | Golden p95 submit per run | Golden pointer to submit | JS heap | Dev transfer | Stress p95 frame |
|---|---:|---:|---:|---:|---:|---:|---:|
| Canvas2D | 59.88 | 16.7 ms | 0.2–0.3 ms | 9.6–12.3 ms | 10.0 MB | 1.29 MB | 16.8 ms |
| Phaser | 59.88 | 16.7 ms | 0.4–0.5 ms | 6.5–10.2 ms | 27.6 MB | 6.79 MB | 16.7 ms |
| PixiJS | 59.88 | 16.7–16.8 ms | 0.4–1.1 ms | 4.5–11.8 ms | 10.0 MB | 3.42 MB | 16.7 ms |

The measured FPS sits around the browser refresh limit for this fixture. Integrated-GPU desktop, Android and iPhone Safari measurements, peak memory, GPU texture uploads and the 20-scene-switch leak check remain pending. The production asset and first-playable budgets also require the playable village build.

From the nested client-v4 directory run `npm run benchmark` for the default 30 s warmup and three 60 s samples. Use `SOM_BENCH_STRESS=1` for the stress layout. Each run records browser metadata, frame-time percentiles and three screenshots under `test-results/benchmark`. Use `SOM_BENCH_OUTPUT` to keep stress output in its own directory. For a hardware run, open the benchmark page from Vite with `/benchmark/?engine=canvas`, `?engine=phaser` or `?engine=pixi` in that browser and call `window.runBenchmark(30000, 60000)` per sample.
