# V4-003 · Renderer for the isolated prototype

**Status** PROPOSED. Owner approval is pending.

V3.2 uses Phaser 4.2.1 for the web stage and Canvas2D for existing gameplay views. V4 opens through a separate Vite client with an accessible DOM title and profile view. Gameplay rules, persistence and the FX compositing interface can run or be tested independently of an engine.

The benchmark compares three renderers using identical seeded actor placement, V3.2 artwork, effects, camera and weather at 480×270. See [benchmark evidence](12_RENDERER_BENCHMARK.md). The local browser used SwiftShader for WebGL. This environment cannot establish a hardware renderer winner or validate battery, memory and thermal performance on target phones.

The provisional prototype uses Canvas2D for compositing in FX Studio. Phaser WebGL is the first candidate for a V4 gameplay scene because production already uses its scene lifecycle. PixiJS remains a candidate for a smaller rendering layer if device measurements justify implementing the missing game lifecycle. The benchmark dependencies are development-only. Changing the renderer leaves the mode and save contracts intact.

Retest on integrated-GPU desktop, Android and iPhone Safari with the same scene and the protocol in [09_QA_RELEASE.md](09_QA_RELEASE.md). Use sustained frame time, memory, input fidelity and transfer size to decide. Until then, use the benchmark for local regressions. Rolling back the prototype uses the existing V3.2 client and its original storage key.
