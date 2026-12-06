# 10 — Handoff / execution log

Initial state: plan authored, no source code changes, no tests or benchmark executed. Baseline audit commit `c4918c2499429991980698eb5c70b61788db7274` (verify HEAD before work). Next ticket M0-01. All backlog entries TODO. Keep append-only session records below; update current status only with evidence.

## Current state
- Branch: feature/soul-of-meal-v4-remake
- Baseline main: d40d2b253f1b7141b95f701cf696a61132e064a0; existing CI 43888699969 passed
- Current preview: V4 Adventure and festival games built from the remake branch.
- Active acceptance: M0-02 hardware measurements, M2–M4 art and full-mode QA.
- V4 runs from the nested client-v4/ directory. The V3.2 client runs from client/.
- Known blockers for full release: target-device measurements, owner review of reused sprite assets, and remaining mode and campaign implementation. ADRs and tuning remain proposed.

## Session template
```
Date / agent:
Branch / start SHA / end SHA:
Ticket(s):
Status: DONE | PARTIAL | BLOCKED
Changed files:
Design decisions / ADR:
Commands run + actual exit codes:
Test counts / failures / reproduction:
Visual evidence paths:
Performance evidence:
Save compatibility / rollback:
License changes:
Remaining issues:
Next ticket + exact starting point:
```
Never overwrite prior session evidence. If user changes direction, record new ADR and superseded requirements, update affected backlog instead of restarting.

## Session 2026-12-06 — repository intake
- M0-01 DONE: imported plan on isolated branch; main/master preserved. Production main is 64 commits ahead of master.
- Read main README, package, client README, agent instructions, current source tree and baseline CI job. CI evidence is existing remote run, not a newly executed test.
- Checked 244 IDs against pinned upstream and 52-ticket acyclic graph. Added standalone validator. See `00_BASELINE_RECONCILIATION.md`.
- No game runtime or production changes. No browser/device benchmark; network DNS blocks local git clone. Next: M0-02; measured device comparison required.

## Session 2026-12-07 — V4 foundation and PixelFX prototype

- Start commit bb64a6e9e5c3d54d35bfeb8e4961c4f9cd1ea85b on feature/soul-of-meal-v4-remake. V3.2 baseline verified locally before adding V4.
- M0-02 PARTIAL. Nine golden runs and three stress runs in Chromium with software WebGL. See [renderer results](12_RENDERER_BENCHMARK.md) and [provisional renderer ADR](ADR-003-RENDERER-PROTOTYPE.md).
- M0-03–05 implemented and verified locally. Separate Vite/TypeScript title and profile, typed commands and mode lifecycle, deterministic clock and RNG, optional device migration, save recovery, reward receipt tests, lockfile and proposed ADRs. The backlog keeps the acceptance statuses PARTIAL while M0-02 remains open.
- M1-01–03 implemented in the developer preview. The pinned install matches all 244 IDs and 21 groups, keeps upstream license and notices, and verifies that all effects draw and terminate. Studio provides grouped search, controls and layer inspection, canvas preview, recipe JSON and layer-aware PNG atlas export. Build output contains the title and profile assets.
- M1-04–05 PARTIAL. Verified custom actor mask, a presentation-only act adapter that preserves simulation hit ticks, capped effects and reduced-motion preview. Gameplay-scene binding, phase-based combat replay, art QA and mobile performance checks remain open. A critical gameplay tell needs an independent scene marker so an exhausted effect pool cannot hide it.
- Art evidence. The strict validator checked all eight frames in the existing Bún Bò original battle clip with no errors. It retains the pending license and identity review flags.
- Save compatibility. V4 reads guest localStorage on the same origin and archives legacy data. The previous V3.2 key, account flows and server contracts remain available through the current V3.2 build. See [save ADR](ADR-006-LOCAL-SAVE.md).
- V3.2 evidence. npm --prefix client ci, npm --prefix client run typecheck, npm --prefix client run build, python scripts/validate_package.py ., 219 Node tests, 66 Python tests and /client/ title smoke in Chromium all passed. Vite reported an existing large Phaser chunk.
- V4 evidence. npm run fx:catalog, npm run typecheck, npm test (11), npm run test:e2e (8, desktop and emulated mobile Chromium), npm run build and node scripts/v4/validate-pack.mjs passed. Upstream tools/check.mjs passed all 244 effects. npm run fx:contact-sheets generated 21 sheets. Playwright captures the profile and studio to client-v4/test-results/. See [the V4 README](../../Soul_of_Meal_COMPLETE_SPEC_v3/Soul_of_Meal_COMPLETE_SPEC_v3/client-v4/README.md).
- CI follow-up. The V4 job uses Ubuntu 24.04 for the pinned Chromium build. The V3 package validator and index generator ignore the sibling V4 client, so adding V4 leaves the 940-entry V3 package manifest valid.
- M2–M11 remain pending. Resume M0-02 against hardware, then close the remaining M1 gameplay acceptance with the M2 golden arena and advance the modes through their gates.

## Session 2026-12-07 — Adventure and festival preview

- Start commit 291b4b8bfd4cb072317521f56ccc38d2819bd28c on the remake branch. The user authorized a Vercel build. The branch now builds client-v4 at the Preview root through the existing Git integration. See [deployment notes](13_PREVIEW_RELEASE.md).
- M1-04/05: combat release, hit, parry and defeat events drive actual PixelFX layers with masks from the five starter sprites. The simulation resolves hits independently of FX. Telegraph shapes are drawn outside the effect pool. Reduced-motion mode suppresses decorative FX. Combat plays existing V3.2 audio cues with a mute button.
- M2: fixed-30 Hz combat supports keyboard/touch movement, solid terrain, five starter identities, party switch, combo buffering, cooldowns, parry, dash, projectile collision, reactions, two enemy types and a three-phase Nấm Vương. Seeded forest fixture clears with ordered phases and a matching replay hash. Reuses prototype clips. Golden sprite review, contact synchronization polish and target-device validation remain open.
- M3: Làng Khởi Vị and Rừng Nguyên Liệu connect through dialogue with Lilia, a chest, a clue and the forest encounter. First-clear rewards and the recipe flag settle atomically. Cooking consumes two herbs once and completing the chapter records Diệp Nhi's bond. The complete prologue cinematic, T1→T2 evolution assets and richer village/map content remain pending.
- M4: five-lane defense has five waves, five roles, upgrades, selling, two difficulties, gate damage and win/loss. Pinball has three balls, a plunger and flippers, seeded bumpers, bounded 60 Hz physics, combos and score milestones. Both allow free practice and reward after Chapter I. Daily receipt cap is proposed at three per mode. Art, audio/FX polish and device acceptance remain open.
- Evidence: 20 V4 Node tests and 12 Playwright tests across desktop and mobile emulation, plus TypeScript and the production V4 build. Browser captures include Adventure, defense and Pinball. The 52-ticket pack validator passes. Replay rewards, migration and starter save compatibility have dedicated fixtures.
- M5–M11 remain pending. The preview is a development checkpoint for testing the implemented loops and branch deployment. It is not full-release sign-off.
