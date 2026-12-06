# V4 execution baseline reconciliation — 2026-12-06

## Source of truth
The ZIP was authored after static inspection of master c4918c2499429991980698eb5c70b61788db7274. Fresh inspection shows main is 64 commits ahead, 0 behind, and is Vercel production branch. V4 branch is based on main d40d2b253f1b7141b95f701cf696a61132e064a0, not master. This corrects the older snapshot in the imported plan, not the overall game vision. Do not modify or merge main/master. Preserve existing server/auth/cloud behavior and playable content.

| Area | Current main evidence | V4 action |
|---|---|---|
| Build | Phaser 4.2.1, Vite 7.3.8, TS 5.9.3 | Benchmark existing renderer first; no blanket rewrite |
| Adventure | Six chapters, mobile navigation, 5-unit movement, boss mechanics, replay, puzzle | Preserve progression; separate reversible action combat prototype |
| TCG | 24-card decks, 79-card catalog, deck editor, bot strategies | Do not regress to old 36-card placeholder; revisit V4-008 via ADR |
| Auto Chess | Hex board, shared pool, 7 bots, items, combat replay | Extend existing implementation, not old 7x8 prototype |
| Meta | metaProgress, spiritProgress, gacha cinematics, match-three puzzle | Reuse; no new paid gacha |
| Persistence | Local v2 key, cloud save, ASP.NET Core/PostgreSQL, recovery | Maintain compatibility; optional versioned mode state, no destructive migration |
| Audio/PWA | Audio modules, offline pack, immutable web releases | Extend and profile existing pipeline |
| Renderer | animationAdapter, chibi/spirit rig, combatVfx, chessReplay | PixelFX adapter connects to these boundaries, never duplicates simulation |

Evidence: root README.md; nested client/README.md, package.json and current source tree; compare master...main. Existing CI baseline https://github.com/minhutc359-ship-it/SoulOfMeal/actions/runs/43888699969 (head d40d2b253f1b7141b95f701cf696a61132e064a0): verify job success; npm ci, Node/Python tests, typecheck, build and package validation each success. This is existing remote CI, not a newly executed local test or benchmark.

## Next
M0-02: compare existing Canvas/Phaser renderer with Pixi candidate on same golden scene on real desktop/mobile browsers; record p50/p95 frame time, FPS, memory, load, input fidelity and visual evidence. Do not lock engine or mark ticket done without measurements. The current plan permits only reversible prototypes; preserve existing production contracts and revisit old assumptions with explicit ADRs.

## PixelFX and backlog
All 244 planned unique IDs in 21 groups match the pinned upstream tree 5294518ce7c72e48b6100a744596e0acf57f2826 exactly; 52 ticket IDs unique and dependency graph acyclic. Catalog coverage is not runtime integration. MIT notices and proprietary font exclusion apply. No runtime assets installed yet.
