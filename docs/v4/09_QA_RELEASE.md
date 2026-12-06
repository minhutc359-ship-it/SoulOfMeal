# 09 — QA, performance and release gates

## Baseline commands (from nested package root)
```
python scripts/validate_package.py .
python -m unittest discover -s tests -v
node --test client/tests/*.test.js
python3 -m http.server 4173 --directory .
```
Open `/client/`; record actual results before change. For V4 add `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:e2e`, `npm run build` or document equivalent commands. No claim pass unless executed. Strict sprite validation per existing skill for available approved frames. Use fixture seeds and screenshot goldens; do not snapshot unstable timestamp.

## Gates
| ID | Gate | Evidence |
|---|---|---|
| G0 | baseline V3 verified or documented blocker, branch safe | git SHA/status, commands/results, ADRs, V3 run |
| G1 | 244 exact FX IDs, actual preview, lifecycle | catalog diff, smoke report, contact sheets, golden overlay |
| G2 | playable combat arena, 5 starter identities with reviewed assets or explicit partial | recorded combo/dash/parry/boss tell, hit dedup and replay tests |
| G3 | prologue + chapter I end-to-end | new save → boss → recipe → recruitment → reload, no softlock |
| G4 | TD + Pinball full loops | win/loss, pause/retry, score/reward receipts and mobile input |
| G5 | cozy progression loops | atomic cook/harvest/catch/order settlement, clock tests |
| G6 | challenge modes | deterministic seeds, partial reward, spawn budget |
| G7 | strategy | 100 bot matches TCG and Chess, no illegal actions, replay hashes |
| G8 | arcade/hub modes | each full loop and unlock path, tests in 04 |
| G9 | expanded campaign/territory | chapter gates, roster/asset review, no broken save |
| G10 | performance/security/licensing/accessibility | measured device matrix, offline/PWA, release build, licenses |
| G11 | release | staged smoke, rollback tested, release notes |

## Benchmark protocol
Compare identical golden scene across Canvas2D, Phaser WebGL, PixiJS WebGL: same resolution, 5 actors, 12 NPCs, 2 complex FX, weather, camera pan, UI; stress 20 actors/32 FX and survival spawn. Run warmup30s + 3×60s per target; record browser/device/OS/build/quality, median FPS, p95 frame time, main-thread script, peak memory, texture uploads, bundle transfer/load. Targets (not measured): High median≥60 or refresh cap, p95≤20ms; Low median≥30 p95≤40ms. Three device classes: low/mid Android, iPhone Safari (e.g. iPhone 14 Pro class), desktop integrated GPU. If unavailable label unmeasured, not pass. Check 20 scene switches memory stabilizes, no listener/FX/audio leaks. Provisional initial compressed assets ≤5MB, first playable village ≤10s on throttled 10Mbps; tune with evidence, lazy regions. Low quality reduces decorative FX not game tells.

## Cross-cutting test matrix
- Determinism: same seed/commands at 30/60/render skip yield same sim hash; replay version mismatch handled. Duplicate event delivery, cast interrupted, dead target, simultaneous deaths, reaction loops bounded.
- Economy: nonnegative balances, caps, concurrent duplicate claim/reload, save quota/failure/rollback, no progression loss on v2 migration, offline clock backwards/forward cap. Recipe reserve/commit/cancel; no random loot from UI.
- UI: keyboard only, touch multi-input, resize/rotate, safe area, focus and readable Vietnamese, reduced motion and flash, mute/autoplay, no pointer trapping, no clipping HUD on small screens. No placeholder in release path.
- Mode tests: individual tests in 04; playthrough start/win/loss/pause/retry/exit, locked mode reason, unlock, no orphan timers, back button. No unsupported mode appears as playable.
- Security: sanitize user text, avoid inline untrusted HTML, no keys/secrets, dependency audit, CSP compatible build, no external asset hotlink, no hidden TCG identity in opponent projection. Local saves not secure against tampering.
- Art/audio: frame identity/pivot/alpha, no jitter, correct front/back, no stock actor, audio cues sync and no clipping; per-asset license/author/attribution recorded, Patch font excluded.

## Definition of done
Ticket DONE only with implemented files, tests executed or documented reason with status PARTIAL/BLOCKED, visual evidence for visual work, acceptance results, no unrelated regressions, docs/ADR/handoff updated. Never report all 22 complete based on scaffold. Release requires every intended included mode gate passed; future modes explicitly disabled/marked coming later. No dates or completion promises without evidence.
