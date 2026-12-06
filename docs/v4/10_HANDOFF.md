# 10 — Handoff / execution log

Initial state: plan authored, no source code changes, no tests or benchmark executed. Baseline audit commit `c4918c2499429991980698eb5c70b61788db7274` (verify HEAD before work). Next ticket M0-01. All backlog entries TODO. Keep append-only session records below; update current status only with evidence.

## Current state
- Branch: feature/soul-of-meal-v4-remake
- Baseline main: d40d2b253f1b7141b95f701cf696a61132e064a0; existing CI 43888699969 passed
- Current milestones: M0 foundation and M1 developer FX prototype
- Active acceptance: M0-02 target-device benchmark, M1-04 gameplay binding
- V4 runs from the nested client-v4/ directory. The existing V3.2 client runs from client/.
- Known blockers: Android and iPhone Safari device measurements, game-scene combat integration and owner art review. ADRs remain proposed.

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
