# 10 — Handoff / execution log

Initial state: plan authored, no source code changes, no tests or benchmark executed. Baseline audit commit `c4918c2499429991980698eb5c70b61788db7274` (verify HEAD before work). Next ticket M0-01. All backlog entries TODO. Keep append-only session records below; update current status only with evidence.

## Current state
- Branch: feature/soul-of-meal-v4-remake
- Baseline main: d40d2b253f1b7141b95f701cf696a61132e064a0; existing CI 43888699969 passed
- Current preview: Adventure, festival games, and M5 village activities on the remake branch.
- Active acceptance: target-device measurements, art review, and M5 tuning. M6 challenge modes are the next implementation group.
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

## Session 2026-12-07 — M5 village activities

- Start commit 1f67db72394461eb7324dad426489ecadf704cfb. The profile adds Sinh hoạt làng with garden, kitchen, fishing, restaurant and shared bag.
- M5-01: five recipes, repeatable preparation/heat/seasoning, three grades, a saved ingredient reservation and safe cancel/commit. One stack cap with overflow recovery. Story cooking still uses its existing quest flow.
- M5-02: six plots, five crops, seed gold costs, optional exclusive assistant, watering, capped offline growth and once-only harvests.
- M5-03: two fishing spots, five species, free casting, optional bait, bite/tension minigame, assistance, and a saved active attempt. Rare species are in Suối Diệp after Chapter I.
- M5-04: three restaurant tables and guest types, menu selection, cook and server roles, stock checks and atomic offline service. Gold receipts survive reload and repeat sync.
- M5-05: cumulative XP thresholds, three equipment slots, ranks 1–5 and a prepared meal boost feed combat. Replay v2 captures the loadout and reads v1. Economy scenarios at 30/60/120 minutes use actual reward and inventory transactions. See [14_VILLAGE_ECONOMY.md](14_VILLAGE_ECONOMY.md).
- Verification: typecheck, 26 Node tests, 18 Chromium Playwright cases across desktop and mobile emulation, V4 build and the 52-ticket pack. Added evidence covers save failure/retry, clock rollback, duplicate harvest/claims, offline orders and gear/buff replay.
- M5 ticket acceptance stays partial while previous device and asset gates remain open. Final balance and OS/device playtesting are pending. M6–M11 are still open.

## Session 2026-12-07 — Full-screen combat and exploration HUD

- Reworked the title and village hub around the original scene art. Arena and exploration now render directly beneath their HUDs, with a floating movement stick and a separate touch action cluster.
- Arena adds a live field map, party portraits, HP/stamina/energy bars, boss phase and HP, radial cooldowns and pause/result overlays. Hold and drag an attack or skill to preview its range and release to cast. The existing simulation still resolves directional hits, cooldowns and replay events.
- Verification includes independent simultaneous movement and aiming touches, touch cancellation, landscape resizing, mouse and keyboard input, a build smoke test at an emulated iPhone viewport, 20 Playwright cases, 26 Node tests, typecheck, the V4 build and both package validators. Physical-device testing remains open.

## Session 2026-12-07 — M6-01 Boss Challenge Preview

- Start commit 85e271268f372a2108567e767d4cbba83a9ea5a3. The village hub opens Thử thách Boss. Nấm Vương and Tiêu Vương have distinct attacks, three difficulties, three health phases and a one-second phase guard. The arena reuses existing Soul of Meal sprites, effects and controls. The boss switches from a parryable strike to a marked ground attack, then alternates a near-body shockwave and directional strike.
- Practice has no cost, reward or save write. Completing Chapter I opens rewarded runs and local personal bests by boss and difficulty. Score on a clear is base difficulty points + 10 per whole remaining second − 4 per damage taken, with a floor of 1. The first win per boss and difficulty has its own ledger receipt. Repeat gold and XP pay 100%, 50% and 25% for the first three eligible wins per local day across both bosses. The first-clear bonus is independent of that daily cap. Balancing values are PROPOSED.
- Finish, both receipts and updates to the personal best are serialized in one save transaction. Loss, timeout and exit give no rewards. A replay viewer runs from the recorded seed and inputs at 1×, 2× or 4×, checks the final hash, and supports restart and pause. V1/V2 Adventure replay fixtures still pass.
- Verification includes 29 Node tests and 24 Playwright cases on desktop and emulated mobile Chromium. The boss fixtures clear all six combinations and cover guard, replay, loss, timeout, abandoned attempts, duplicate claims and failed saves. The TypeScript check, build and both package validators pass. Reviewed the layout on emulated mobile portrait and landscape. Original art sign-off, physical devices and balance playtesting remain open. Next is M6-02 Survival.

## Session 2026-12-07 — M6-02 Survival Preview

- Reviewed the remainder of V4 from start commit 68dbb4fbdb82f7705288416f67e6711236db4c29. [Completion plan](15_COMPLETION_PLAN.md) records priority and acceptance through M11. Adopt existing V3.2 TCG and Auto Chess content as the M7 starting point under the baseline reconciliation.
- Sinh tồn at the hub opens a five-minute run with one of five Vị Linh, automatic attacks, movement and a dash. Five escalating waves bring elites and Thủ Lĩnh Bào Tử at 4:20 elapsed. Victory requires staying alive and defeating the boss before the timer ends. Experience pickups unlock three seeded choices at a time, with five skills and five passives at up to rank three. The clock stops while the player chooses.
- Enemies, XP pickups and visible combat marks use bounded reusable slots. Combat is separate from rendering. Four existing PixelFX modules add level-up, pickup, meteor and vortex cues. Boss warnings and orb markers are present with reduced motion, using Canvas drawing. Original character, enemy and forest art are reused.
- Practice is free and leaves no attempt. Chapter I completion enables rewarded runs and a local best score. Participation starts at one minute, with a capped gold/XP payout and a clear bonus. Maximum three payouts per local day. The result, record and receipt commit together. Rewards and balance are PROPOSED.
- Verification includes a full 9000-tick win with identical results under two frame batch schedules, two loss paths, XP/pool limits, save retry and duplicate settlement. Checked layouts at 320×568 and 740×390 and the three-choice dialog on emulated touch. Synthetic headless Chromium draw + pixel readback at 480×270 with 112 enemies, 144 pickups and active FX had p50 7.0 ms and p95 9.7 ms (30 warmup frames, 300 samples). Physical-device frame pacing and balance playtesting remain open. Next is M6-03 Elemental Dojo.

## Session 2026-12-07 — Adventure main campaign

- User moved UI, Adventure and story to the front of the release plan. Based on 261cbe9e0e13d26bac7465ce4384230fe6f1c412, the hub prioritizes Hành trình and each map shows the current objective and a single destination shortcut. The location picker folds into Bản đồ. Nhật ký shows seven chapter records, supports travel to unlocked maps and replays the opening or ending.
- Đêm Thất Vị opens through three illustrated panels. Chapter I now persists its forest clue and connects Diệp Nhi's recovered recipe to the next region. Chapters II–VII follow Hỏa Thành, Lam Giang, Bạch Tuyết Sơn, Lôi Vực, Dạ Vực and Di Tích Vạn Vị through guide, clue, puzzle, boss and memory. Dạ Vũ's decision changes dialogue in VII. The seven-chapter main route concludes at Bữa cơm Vạn Vị.
- Story uses additive quest flags and deterministic version-4 combat logs. Battle reward and report checkpoint commit together. The existing Adventure and Challenge rules/replays remain readable. Rewards and chapter combat values are PROPOSED.
- Verified full simulation from Chapter I through VII, all seven boss wins, all six new guarded phase pairs, replay hashes, wrong puzzle sequences, duplicate receipts and retry after failed writes. Chromium checks the compact HUD, mobile/desktop opening, Chapter II puzzle and battle checkpoint, epilogue and journal travel. V4 stays in Preview.
- This work completes the playable main arc. M9-02 remains partial for multiple exploration maps, side quests, more recipes and final regional art. Existing assets are reused. Bếp Trưởng has an atlas and five new bosses use existing still sprites/props with in-game motion and independent threat telegraphs. Physical-device and art acceptance remain open.

## Session 2026-12-08 — Adventure gameplay and story QA

- Compared the playtest at `210a576fedc7f49a388845972adf8218d24cb4a1` with the updated Preview candidate. The boss no longer covers party vitals in the narrow portrait HUD. Van lò keeps keyboard focus within the choices. The campaign heading reflects an existing Chapter I clear.
- Reviewed chapter goals, puzzle clues, resolution dialogue and travel connections across the full main story. Chapter II uses Lilia as the guide. The endings for the river, snow and storm regions now describe what the player accomplished before directing them onward. The two Dạ Vũ choices still select their Chapter VII lines after reload.
- Typecheck, 36 Node tests, 36 Playwright cases across desktop and mobile Chromium, the production build, both package validators, and two WebKit checks passed. See [Adventure QA](16_ADVENTURE_QA.md) for methods, scenarios and screenshot paths. Physical-device play and balance testing remain open with M9-02.

## Session 2026-12-08 — Longer Adventure route and animation pass

- Added 14 saved story interactions over Chapters I–VII, expanded the opening and epilogue, and explained the origins of Thất Vị before the finale. Earlier saves keep their current chapter and rewards. Players can revisit the new scenes in cleared chapters.
- The current V4 modes now draw their animation cues from pinned PixelFX and the original Soul of Meal sprites and effect art. Damage warnings and hit geometry remain presentation of simulation state. The player gallery can preview every one of the 244 catalog entries.
- [Campaign and animation QA](17_CAMPAIGN_AND_ANIMATION.md) lists the new objectives, source and trigger of each mode's effects, and verification evidence. M9-02 and M10-04 remain partial for additional content, final art and physical-device approval.

## Session 2026-12-08 — RPG roster, art and media

- GitHub compare confirms main at `d40d2b2` as the base. V4 builds the original character splash art alongside the remake, plays the original score, and uses main's Gacha rules with local V4 settlement.
- The hub now shows the lead Vị Linh's original art. Điện Vạn Vị houses the collection, bestiary and summons. Twenty-four Vị Linh can enter V4 combat, and five regional bosses have original draft masters with runtime rig motion. The V4 workflow exports transparent sprite frames.
- [RPG roster and playtest](18_RPG_ROSTER_AND_PLAYTEST.md) records the art pipeline, mode coverage, compatibility, and review gates.

## Session 2026-12-08 — Playable village and exploration HUD

- Starting or continuing a save opens the Adventure world. New players can skip the illustrated opening. Returning players keep their chapter checkpoint. The HUD shows the current objective, player position, destination map, movement and contextual interactions in the scene.
- Làng Khởi Vị reconnects the three original buildings and their painted interiors. Hội quán leads to Vị Linh and Triệu hồi, Bếp làng leads to cooking and Quán Vạn Vị, and Tiệm nguyên liệu provides access to the garden and inventory. The village also connects to the fishing pier, festival, training and story travel. Returning from a venue restores the player's position at the entrance or counter.
- Village, forest and dock reuse the original collision and foreground polygons. Individual props can add a foot-level collider. Movement and routed destinations use the same swept collision checks. Painted buildings, furniture, foliage and original sprites render by depth. Regional chapter arenas retain their existing layouts.
- Art and animation come from the existing Soul of Meal assets and PixelFX catalog. The original score, splash art and summon rules remain in use. Review on physical devices and final art approval remain open.

## Session 2026-12-08 — Playtest fixes, landscape and offline pack

- The shared canvas style no longer applies an opaque background or board sizing to PixelFX overlays. Defense cells stay inside their grid on narrow screens. The world map opens with the title and overview in view, and its destination list scrolls independently. The landscape quest tracker expands on request.
- The title, world, Arena and Survival expose a display control. Supported browsers enter fullscreen and can lock a touch device to landscape. The fallback guides manual rotation and supports Home Screen playback. Exiting resets the orientation request.
- Adventure now remembers whether Chapter I was in the forest or village and resumes near the active objective on a safe footprint. Later chapters keep their saved story checkpoint. Device mute persists through reload. Short scene changes are coalesced before music starts and old media requests are released.
- Hỏa Thành reuses the original Caldera terrain collisions and adds visible forge, supply and workshop landmarks. Chuyến than cuối persists and grants 12 gold once. That reward is PROPOSED. All six later regions have authored props, and Bạch Tuyết Sơn has new chapter artwork. The scene image was generated from project-owned style references and encoded to WebP. Snowfall still uses PixelFX from the existing catalog.
- The Preview manifest and optional 28 MB offline pack reuse the existing practice service worker with the V4 asset list and integrity checks. The pack is explicit, includes the local gameplay and artwork, and leaves MP3 streams online. Physical-device testing and formal art acceptance remain open.

## Session 2026-12-08 — Landscape combat and world playtest

- Rừng Nguyên Liệu and Bạch Tuyết Sơn use the foreground particles of their PixelFX ambience with the painted map as the floor. Diệp Nhi appears during the creek quest. Player movement interpolates between simulation steps. Trees, buildings and terrain masks fade where they would cover an actor.
- Arena hides threat geometry and retains a short warning above the boss. Tap attacks acquire an enemy within reach and drag attacks use the drag direction. Directional effects mirror before rotation. In Băng Linh phase II each group of PixelFX spikes rises at a location along the actual strike.
- Survival uses the fighter's own basic attack reach and element. Ranged fighters show an elemental trail and melee fighters show the attack by the actor. The five-minute Dạ Vũ run includes collecting nearby XP between packs. Arena and Survival play the original per-element combat cues, with the bundled MP3 copies used when the browser cannot decode Vorbis. Combat balance is PROPOSED.
- The pinball table and moving parts are generated original images. Rails, bumpers, flippers and the ball use simulation positions. A flipper adds impulse during its upward movement.
- The directional atlas contains 16 new transparent frames for Hỏa Linh, Nấm Lạc Vị, Tiêu Tinh and Băng Linh, with the normalized sole anchor and source hashes in the manifest. The existing East/West and action frames remain the basis of the sets. New art is a Preview draft with identity and rights review pending. Other imported rigs still need authored North/South clips and physical-device playtesting is open.

## Session 2026-12-08 — Campaign battle formations

- New Adventure runs use rules version 5. Chapters I–VII each have three waves and respectively 10, 13, 13, 14, 16, 16 and 18 enemies in total. The final wave includes the regional boss and escorts. The HUD shows the current wave and remaining enemies.
- Melee packs approach from different lanes and spread while pursuing. Ranged enemies animate a windup and release travelling, parryable projectiles that can hit cover. Later chapters raise enemy HP, damage and movement speed. Casts are staggered to leave time for a response. Shot visuals and audio reuse the project’s elemental media. Combat and balance numbers are PROPOSED.
- Chapter gates and reward settlement retain their existing progression. Training, Boss Challenge and existing replay rules continue to use their original formations. V1/V2 forest and V4 story snapshot hashes were compared with the previous branch head.
- A fixed input strategy cleared all seven maps across 20 seeds per map with a starter party and no gear or meal bonuses. This checks winnability, not human difficulty acceptance. Browser QA checks the revised first-wave HUD, controls and the escorted boss layout at 320 px.

## Session 2026-12-08 — Strategy Preview and card presentation

- The combined Vercel build opens TCG and Auto Chess from the V4 title and Adventure menu. The strategy screens mount the existing guest client with its 24-card decks, 79-card catalog, 27-unit chess roster, shared pool, bot matches and recorded combat timeline. Decks and v2 match snapshots remain readable on the same browser origin. The strategy screens settle into that guest save, while V4 Adventure and Gacha continue using the V4 profile.
- In the combined Preview, armed TCG traps automatically select the strongest valid response using the existing deterministic trap policy. The card flips, enters the current reaction stack and follows its regular timing and target validity. Normal reactions still apply. An already-pending trap choice in a saved guest match resumes automatically. Independent V3.2 builds still support manual choice.
- Gacha packet opening and card turns share PixelFX cues with the TCG deal, trap reveal and summons. TCG impacts and Auto Chess replay contacts use the same impact, guard and defeat cues. The gacha draw settles before animation, and the reveal-all action does not reroll or grant again. Reduced motion uses the existing static summaries.
- The combined production preview has browser cases for opening TCG, latching a saved armed trap, actually countering the spell, reloading saves, leaving for Adventure, and buying, placing and replaying an Auto Chess unit. Native V4 tactic screens, shared progression and cloud acceptance are still M7 follow-up.

## Session 2026-12-08 — Landscape strategy and match endings

- TCG and Auto Chess use compact landscape tables in the combined Preview. Entering a strategy game requests landscape on supported mobile browsers. Manual rotation and the fullscreen control remain available. TCG uses the existing Soul of Meal sprites for deployed units with the hand and current action below the board. Auto Chess shows the board, bench and all five shop slots together in landscape and supports purchase, swap and placement with either touch or mouse.
- The strategy presentation uses the original elemental media and pinned PixelFX for card reveals, summons, attacks, guards, defeats and chess merges. Impact anchors follow the affected card, unit or commander, and chess replay anchors account for the canvas being fitted to the display. No rule, deck, shared pool or battle reward data changed.
- Results wait for finishing clips, projectiles and effects, then hold the field for one foreground second. This applies to strategy matches, Adventure and Boss Arena, Survival, Defense, Pinball and Fishing. Skipping a chess replay seeks to the final exchange. Adventure reuses the existing atlases, smooths arena movement and gives nearby NPCs a facing direction. No new sprite frames were produced in this session.
- Preview CI now builds and exercises the combined client. The strategy browser cases cover touch-shop drag, board repositioning, opening and automatic trap reveal, the landscape request, and result timing for a finishing strike and a skipped chess replay. Automatic rotation still depends on browser support, and physical devices remain unverified.

## Session 2026-12-09 — Infinite Tower Preview

- The V4 title opens the Tower before the existing Adventure door. Adventure Tower, Hardcore, Daily and practice use the side-scrolling field, fixed 60 Hz combat, seeded chunk generator and device save transactions. Leaderboard and cross-mode strategy ownership remain follow-up.
- [Infinite Tower](19_INFINITE_TOWER.md) documents the asset inventory, map verification, implemented skills and release gaps. The generated terrain is original project art. PixelFX comes from the previously pinned catalog and its preserved license.

## Session 2026-12-14 — Feast preview, local handoff

Branch `feature/soul-of-meal-v4-remake` at `48098d57553de5db0ddbe66430da859207a2b9df`. Local implementation commits `117fa48`, `3e6f24f` and `8eebb9f`. No push, merge or deployment.

| Area | Evidence | Status |
|---|---|---|
| M2-05, M2-06 | Arena renders at 960×540 in a 480×270 logical world. Enemy shapes use the current tell, aim follows the captured pointer, and elemental rings and cut-ins follow the replay clock. Opt-in stationary basic attacks record ordinary aim and attack commands. No assist in Boss Challenge. | PARTIAL pending human review of the reused art and combat tuning |
| M3-01, M3-04 | Five main doors in the combined build, four shortcuts, clickable signs, trail dots, new quest pins, six milestone claims, persistence and damage recovery. | Local scope DONE. Broader device acceptance PARTIAL |
| M7-02, M7-04 | Restored chess import, navigation and guest save. TCG backgrounds resolve against the HTML entry. Existing decks, units and recorded battles retained. Wide boards show live trait counts. | PARTIAL pending native V4 integration and full tournament acceptance |
| M10-01 | Eight original synthesized tracks, sound previews, cross-scene mix and elemental cues. Classic music remains the default. | PARTIAL pending listening and physical device QA |

**Save and balance.** V4 uses the existing versioned save transactions and `quest.feast_*` flags. Optional chess and TCG stamps live in the local guest profile. There is no server change. Training starts at 100 energy per character with zero stat bonuses, without using food. The training loadout is embedded in the existing replay format. Practice energy, assist and the 20/30/20/20/35/50 gold rewards are PROPOSED. Damage, reaction and encounter timing still come from Combat.

**Checks.** The package validator checked 941 indexed files. The V4 pack validator checked 52 tickets and 244 effects. Strict validation of the eight existing Bún Bò poses passed with rights and identity review warnings. There were 66 Python tests, 219 client tests and 63 client-v4 tests passing. Both typechecks and the V3 and combined builds passed. The 62 V4 browser tests passed on desktop and emulated Pixel 7 Chromium. The final combined build passed 12 browser tests on both layouts including delayed rewards, save failures covered by the unit suite, a won and replayed training battle, guest chess reload, settings and TCG scene URLs. Browser counts are totals across the two layouts. The final launcher was exercised over loopback, including an MP3 byte-range request. Both offline manifests matched their packaged file digests (533 and 630 entries). The local gameplay reel uses actual browser footage with a separate mix of game music and effects.

**Run.** Use Node 24 in the nested `client-v4` directory. Install both clients with `npm --prefix ../client ci --include=dev` and `npm ci --include=dev`, then `npm run play`. Open http://127.0.0.1:4174/ on the same device. Run `npm run test:e2e -- --config=playwright.preview.config.mjs --workers=2` against a freshly built combined preview.

**Remaining.** See `client-v4/licenses/Feast.md` for source records. No new character frame sets were produced. Review the inherited poses and user-provided key art before release. The build still reports large legacy chunks and mixed JSON import attributes. Next, measure frame pacing, audio unlock and touch hit areas on physical iOS and Android devices. Full roster synchronization, online matchmaking, production deployment and backend work are outside this local preview.

## 2026-12-15 · M3-04, M7-04, M10-01 · Tower and court preview

Implementation commit `386689c` on `feature/soul-of-meal-v4-remake` follows the local preview at `2008861`. The last known upstream base in the workspace is `48098d5`.

- The primary door opens Infinite Tower. The village retains the old campaign and saves. One optional promise persists in `quest.towerPromise` and changes eleven letters, unlocked from floor 0 through 100. Three additional one-time gold tasks at 5/10/20 are PROPOSED.
- The V4 Auto Chess lock, motion, results and review reuse a single formation and the deployed character images. Simulation still runs once in the existing combat engine. Presentation consumes recorded events, fits movement to actual staggered cells, shows attack clips, trails, hit feedback, shields, health, mana and cumulative damage. The shop and bench remain on screen and inert. Next round reopens placement. Standalone V3.2 retains its existing renderer.
- Art uses new raster court, moon tower and marks atlas plus existing character sprites and PixelFX. See `client-v4/licenses/TowerCourt.md` for production notes and references. No new character frames. Data bars, text, clipping masks and interface controls remain programmatic.
- Package validation passed for 941 indexed files. Python 66, V3 client 219, V4 client 65 and Chromium 62 development plus 16 combined preview cases passed. Both type checks and builds passed. Browser coverage includes drag from shop, two independent deployed actors, natural clock expiry, pause, rotation, 2×, skip, payout-safe replay and restoring a promise. The final expiry test waits for the real clock, avoiding a race with the pagehide save. Launcher tested on loopback with Node 24. Verified offline manifests for 535 and 639 entries by hash.
- Strict sprite QA passed on 8 existing Hỏa Linh frames. Human identity, license and listening review, balance and physical iOS/Android acceptance remain open. Large bundle warnings remain. No production deployment or merge. No multiplayer or cloud sync added.

## 2026-12-15 · M7-01/02/03/04, M8-01, M10-03/05 · V4.2 preview

See [the Vietnamese mode audit](20_MODE_AUDIT.md) for the 22-mode matrix, simulation controls, local measurements, test commands, asset review and gaps. M7 and M10 remain partial. M8-01 has a playable loop from the activity directory, saves every accepted turn, and grants proposed daily ingredients within the same transaction. No server or production branch changes. New bitmap provenance is recorded in client-v4/licenses/Banquet.md. Next priorities are a hidden-information-safe TCG replay, broader AI balance comparisons and profiling on physical phones.

## 2026-12-15 · M3-04 / M10-01 · V4.3 preview

[Chiếc bát mất tên](21_VILLAGE_AND_TOWER.md) connects the six planting beds, cooking, two fishing sites, inventory, equipment and the Tower adventure. The optional high route offers a choice of blessings, a paired memory and an equipment drop. The in-game map follows the collision surfaces of the loaded floor. Version 1 and 2 active floors remain playable. See client-v4/licenses/Supper.md for the ten new WebP files.

Local checks passed on Node 24 and Chromium. The package validator covered 941 indexed files. Strict sprite validation checked the eight existing Hỏa Linh battle poses. Python passed 66 tests, the existing client 219 and V4 passed 79. Both TypeScript checks passed. Playwright passed 64 development and 26 combined preview tests across desktop and simulated mobile. The six village cases passed again after tuning the pot and bobber effects. The rebuilt offline package verified 550 RPG and 640 strategy entries. Extracted package smoke checks covered 1280 × 720, 375 × 812 and 844 × 390.

Keep balance and art approvals open. Physical devices, Safari, human identity and licensing review remain outstanding. Vite still warns about large strategy chunks. No production deployment, change to server saves, cloud sync or multiplayer.

## 2026-12-16 · M3-04 / M10-01 · V4.4 preview

[Những lối về quán](22_ROUTES_AND_INN.md) adds seeded alternate paths to four floors of every ten in the Tower adventure. Red Lantern Pass uses bridge-local reserves. Moon Fields has a well and an elevated key. The interactive minimap reuses gameplay images. Collected stories persist across runs, and the third distinct page grants cooking ingredients once. Completing Lilia’s delivery also unlocks manual dining alongside existing automatic shifts. The TCG preview now has optional double-speed bot responses and a session-local public board review. The result cover exposes the review before starting another match. See client-v4/licenses/Routes.md for the four new WebP files.

Node 24 checks passed locally. The package index covers 941 files. Strict Hỏa Linh sprite validation checked eight frames, and the effects catalog verified 244 IDs. The Python suite passed 66 tests, the existing client 219 and V4 passed 84. Both TypeScript checks passed. Playwright passed 68 development and 26 combined preview tests on desktop Chromium and simulated mobile. The full duel waits for real player decisions, checks the public replay at the end and compares the saved outcome after replay. The extracted offline package verified 554 RPG and 640 strategy entries. Browser smoke checks resumed a V4.3 active floor on V4.4 with the same run ID, coordinates, seed, plants and gold.

New balance is **PROPOSED**. Character identity, artwork, licensing, physical devices and Safari still require review. Replay is limited to the last 480 public state changes in memory and resets on a page reload. Vite still reports large strategy chunks and inconsistent JSON import attributes. The change stays on the remake branch with production, server saves and multiplayer unchanged.

### 2026-12-16 · M10-01 · Compact-screen follow-up

At 320 × 568 the restaurant header could overlap guest names. Compact tray controls now reserve the speech area. The instruction line carries notices, and expired orders reconcile even when the final serving is late. The Tower menu uses less horizontal space. A touch regression checks guest and navigation clearance on the smallest viewport before completing a manual shift. Six targeted browser cases passed. A separate browser pass checked the restaurant, route choice and Moon Fields controls at eight viewport sizes, pinned the elevated key and resumed the chosen branch. The effect sheet and sprite exporters completed locally with 244 effects in 21 groups and 2,715 frames across 38 existing actors.

## 2026-12-17 · M3-04 / M5-01–04 / M7-01–04 / M10-01 · V4.5 preview

See [Tro bếp còn ấm](23_FIRST_FEAST.md) for the controls and reward path. Chapter I has ten authored objectives, optional timed and clean clears, three combat seals, fork blessings and a staged Nấm Vương finale. New raster backgrounds and their provenance are in client-v4/licenses/FirstFeast.md. The village continues the supper through an invitation, recipe, fishing and a return to the climb. A manual restaurant shift can pause and holds enough portions for pending guests. Training uses the shared TCG resolver on an isolated board. Auto Chess assistance uses lock-in data and recorded hit times on the existing board. Shared client changes are gated by the preview integration. No server or production release changes.

PROPOSED tuning. Node 24 checks include 91 V4 tests, 219 shared client tests, both TypeScript checks, 66 Python tests and package validation (941 indexed files). Strict Hỏa Linh source validation checked eight frames. Exported 2,715 existing frames across 38 actors and verified 244 PixelFX entries on 21 contact sheets. The desktop and emulated touch suites covered 70 development and 28 combined preview cases including targeted reruns after correcting the cooking result assertion and the lesson strike selection. The ten-floor test stages objectives and uses real save, portal and village code. It does not represent an uninterrupted human playthrough. Offline manifests verified 556 RPG and 640 strategy resources. The extracted package resumed a V4.4 save with the same active floor, seed, run ID, position, crops and gold.

Reproduce from client-v4 with node tools/duel-audit.mjs 196 and node tools/chess-audit.mjs. Against a player preferring expensive units the bot won 78/78/83 of 196 per difficulty (Normal, Hard, Extreme). Against a player preferring cheaper units the counts were 89/85/90. The ordering needs human balance review. Greedy Auto Chess buying yielded 8 top-four finishes in 100 games and placement-aware buying with gear yielded 27 in 100 games on the same seeds. Neither policy won a lobby. These are deterministic policy comparisons, not estimates of player win rates.

Before release, check physical iOS and Android, mobile performance, sound and art approvals, playtest boss readability and difficulty. Export saves before upgrading. Older builds cannot load new map version 4. Abrupt closure during unpaused manual service can advance deadlines. No online PvP or cloud sync.

### M10-01 · V4.5 Tower layout follow-up

The seal controls pushed the start action below the fold at 1280 × 720. Reduced title and setup spacing on short desktops and condensed the seal area in landscape. Verified the full start action and zero horizontal overflow at 390 × 844, 844 × 390 and 1280 × 720 in the combined Chromium build.

## 2026-12-18 · M3-02–04 / M5-01–04 / M6-01 / M7-01–04 / M10-01 · V4.6 preview

See [Chiếc cối thề và Bữa cơm mùa lũ](24_RIVER.md) for controls, story and progression. All new balance and economy values are **PROPOSED**. Two original panoramas are recorded in client-v4/licenses/River.md as **pending_review**. The cut-ins, waiter, icons and elemental effects reuse the existing portraits, sprite frames and licensed effects.

Adventure has twenty authored floors above the first chapter, four layouts, multiple objectives per route, three-wave crossings, optional bonuses and timed boss attacks. The engine resolves the same warning positions and ticks after a reload. Generation 5 starts at a new adventure or its next gate. Daily and Hardcore keep version 3. Keep a backup before playing as older clients cannot read generation 5. The five signature effects, no-reward trials, boss rematches, first-clear invitations, permanent farm and bait perks, and assigned waiter connect Tower to the village. The two guest browser tests place the party near a weakened final enemy to isolate the handoff. Full natural progression still needs human playtesting.

The combined preview exposes read-only tactical information and three same-board deployment presets with a manual preparation preference. Improved Hard and Extreme decisions are gated by the V4 strategy flag and table rules version. Existing V3 saves, entry points and server rules remain in place. Auto Chess simulations use the same 100 seeds per policy. Greedy purchases reached top four 8 times, formation with equipment 27, spread 25, left 27, right 26. None won the lobby. Treat this as a difficulty concern for new players. No single preset is recommended as universally stronger.

Checks included generation and objectives across 512 seeds per new floor, both TypeScript checks, 103 V4 and 219 shared client tests, package validation with 941 indexed files, 66 Python tests and strict sprite validation with existing review warnings. PixelFX matched 244 effects on 21 sheets. The local sprite export contained 2,715 frames across 38 actors. The combined build warns about large chunks. The extracted portable package verified all 558 main and 640 strategy manifest entries. A browser profile carried a planted crop, funds, run ID, seed, coordinates and version-4 floor from V4.5 to V4.6. Tower start controls fit at 390 × 844, 844 × 390 and 1280 × 720.

For TCG, run `node tools/duel-audit.mjs 196` and `node tools/duel-audit.mjs 196 20261411` from client-v4. Normal, Hard and Extreme had 167, 170 and 176 bot wins respectively in 392 games per setting against two fixed policies. Fresh seeds yielded 167, 184 and 186. This measures deterministic policies, not the difficulty a player will experience. The two higher settings remain close. Retest with humans before locking the balance.

Final automated browser passes on desktop and touch-emulated Chromium covered 78 development cases and 32 combined preview cases. These include both boss-to-kitchen journeys, a locked hero trial, TCG advice before mulligan, and a manual-start Auto Chess battle that retained the same board element. Before release, check sound, readability, mobile performance, signed art approval and difficulty on real iOS and Android devices. Local preview only. No new online functionality.

## 2026-12-19 • V4.7 • Chuyến đò mất bóng

M3-02, M3-03, M3-04, M5-01, M6-01, M10-01. Playable local preview on feature/soul-of-meal-v4-remake, based on db7b7ef0066a79effb3cf9d2301eee82a29ba9b7. Proposed tuning pending device and player review. See 25_ROADS.md for controls, routes, first-clear rewards, checkpoint rules and limitations.

The new Adventure generator expands traversal while preserving versions 1–5 on their active floor. The current climb remains suspended when the hero enters a district or revisits an earlier floor. Save data tracks one active side scene, cleared foes, pages, dew, errands, shop purchases, time remaining and branching dialogue in the same save transaction. A damaged side snapshot falls back to the recorded climb if the remainder validates. A checkpoint restore retains the earned story upgrades. Daily and Hardcore keep their existing generator. Export the profile before switching builds. Roll back with the pre-upgrade export.

Six areas share a handoff through physical gates or the atlas. Lilia, Diệp Nhi, Lam Vũ, Dạ Vũ and Bạch Ngọc have interactive roles. The encounter at the temple can end with an offering or a duel. The quest provides a signature skill, an early second jump and an air dash. Two districts have bosses with telegraphed attacks. New art includes a 16-pose Hỏa Linh, eight four-pose creatures, two landscapes and a world chart. See client-v4/licenses/Roads.md for attribution and review status. All nine actor manifests passed strict structural checks. Art identity and rights remain pending review.

Checks with exit code 0 included npm run typecheck, npm test (115), npm run build:preview, node scripts/v4/validate-pack.mjs, the shared client suite (219), package validation (941 indexed files), Python tests (66), and the original strict sprite sample. The new tests cover 160 seeds across all six routes, both story outcomes, checkpoint rollback and real movement from the boat to the stove on a cleared bridge. Story tests set up encounters and positions directly. They do not measure the full difficulty curve.

Chromium desktop and mobile emulation covered 32 combined preview tests (exit 0). The development run passed 79/80 (exit 1). The touch garden case timed out waiting for Tưới luống 2. Rerunning e2e/village.spec.mjs:11 with e2e/roads.spec.mjs passed all four cases (exit 0). Replayed both roads cases on the final extracted build (exit 0). Screenshots are emitted by e2e/roads.spec.mjs as arrival.png, talk.png, town.png, atlas.png and grove.png. Portable archive passed ZIP checks and 564 main plus 640 strategy integrity checks. A V4.6 profile retained its active version-5 floor, ID, seed, position, funds and garden in V4.7. No page overflow observed at 390 × 844, 844 × 390 or 1280 × 720.

Next, test movement and gate labels on iOS and Android hardware, replay both endings without fixtures and retest touch gardening. Check the remaining actor poses and sound mix with players. Build warnings remain for mixed JSON imports and chunk size. No network multiplayer or production release in this update.

## 2026-12-20 • V4.8 • Làng dưới chân Tháp

M3-02, M3-04, M5-01, M5-02, M5-03, M5-04, M10-01 • PARTIAL for release. The playable village and Tower integration is complete for this single-player preview. See 26_HOMETOWN.md for route, controls and proposed economy values. The primary journey can start at Lilia's stove. The prior six-chapter campaign remains an optional memory at the title or at the scribe. Daily, Hardcore, trial and strategy modes retain their existing rules.

The journey saves a single ascent, town doorstep, quest flags and village activity progress. The town is traversable on foot. Sign taps use the same movement controller as manual play. The shared inventory can now refit a hero on return from the forge, including a reload while indoors. A second packed meal is reserved for another run. The ferry endings meet the scribe's three-page errand and Lilia's lotus porridge at the hearth. The new reward and payment commit together. Chapter boss invitations lead back through town to the bag. Four new 16-pose atlases and six buildings are recorded in client-v4/licenses/Hometown.md. Each strict sprite check passed. Identity and rights review remain pending.

Local checks passed with exit code 0. V4 npm run typecheck, npm test (119), npm run build:preview, node scripts/v4/validate-pack.mjs, V3 typecheck and 219 tests, package validation (941 indexed files), 66 Python checks and the baseline sprite sample. The walking gate test caught a return to the wrong village entrance and passed after the fix. Chromium development passed 82 cases plus four in e2e/hearth.spec.mjs. Combined preview passed 32. Four more runs of e2e/hometown.spec.mjs and e2e/roads.spec.mjs passed against an extracted portable ZIP. The handoff images include arrival.png, garden.png, stove.png, atlas.png and hearth.png. The hearth test sets up the late quest state directly. Boss fixtures also skip most of the climb.

The portable ZIP passed CRC and integrity checks for 574 main and 640 strategy entries. An actual V4.7 browser profile opened in V4.8 with the same floor version, ID, seed, position, garden and gold. No page overflow at 390 × 844, 844 × 390 or 1280 × 720. Existing large chunk and mixed JSON import warnings remain. Next for M10-01, review touch control comfort, audio and performance on iOS and Android hardware. Test both endings through the full climb with players, review the mirrored poses and confirm balance before release. No production deployment or online services.

## 2026-12-20 · V4.9 · M3-02, M3-04, M5-01, M6-01, M10-01

PROPOSED for the remake preview. See [Chuông cuối phiên](27_PASS.md) and client-v4/licenses/Pass.md. Calibrated the seven village street sections against visible building sills, added six transparent environment assets and removed undersized duplicate shops. The 355 × 768 browser test returns to the quay with 48 pieces and verifies scrolling, fusion, sale, claim and hunt travel. Both mobile and desktop checks passed locally after fixing row overlap. The staged gallery test checks a harvest. The two fixtures prepare saved positions, so they do not measure time to finish the climb.

Adventure generator 7 connects two stairs to an upper crossing and three possible exits. Generator 6 remains readable until the next transition. Existing saves keep their current monsters and layout. Optional road work and patrol counters feed a local calendar board, with sequence checks on payout. Existing primary story kills remain distinct from patrol enemies. Loot, difficulty and prices are tuning proposals. Inventory actions consume spare run gear only. No production changes, backend migration or new service.

Passed local V4 typecheck, 125 unit tests including collision checks across 140 floors, combined preview build, V3 typecheck and 219 tests, package validation and 66 Python tests. Strict checks passed on the three source sheets for chr_bunbo_holinh. The pre-existing combined sprite export reuses poses across actions and reports duplicates if tested as unique frames. Human identity and art review, actual iOS / Android controls, economy tuning and a full player walkthrough are open. CI covers full browser suites. Mixed JSON import and bundle size warnings remain.

### V4.9 · Atlas return check · M3-04, M10-01

The full local runs passed 90 development and 32 preview checks. A separate walk through each street section exposed a return bug at x=1390. Grounded feet spanned the joint while the atlas looked only for a platform under the exact center. The return lookup and legacy terrace recovery now use the horizontal contact test from the movement code. Verified 18 positions across the six joints, 126 unit tests, typecheck and preview build.

### 2026-12-21 · V4.9.1 · Local restart · M0-04, M10-01

Remake preview from a970716, PROPOSED. Title toolbar, device settings and Tower options now offer local save export, game cache cleanup and confirmed replay. See ADR-006 for guest opt-in, cross-tab invalidation and backup handling. The cache action unregisters matching offline workers only. Restart keeps downloaded files while offline. No changes to server saves, production V3.2, art or licenses.

Passed V4 typecheck, 131 unit tests, preview build and focused Chromium checks on desktop and mobile. The tests cover cancellation, export, scope isolation, a busy cache, a second tab with a live TCG match and resuming in the village with 120 gold. Reproduced an offline reset from the extracted package with all 580 core files and the manifest retained, then verified zero registrations and zero game caches after online cleanup. Screenshots are emitted by the restart specs. Existing bundle size and JSON import warnings remain. Next check on physical iOS and Android devices, especially browser storage restrictions and downloads. This version offers export only. Reverting does not restore deleted data.

### 2026-12-21 · Tower combat effects · M1-02, M1-05

PARTIAL on the remake branch from be95070. The timing and surface-response reference was [Eteru Combat](https://github.com/SunneV/Eteru-ThreeJS-VFX/blob/main/docs/COMBAT.md). Independent Canvas implementation using Soul of Meal's own WebP trails, shield and marks atlas. No Eteru source, textures, shader, Three.js dependency or new licenses. Combat emits transient contact metadata for pre-knockback anchors and enemy bolts. Save format, damage and attack timing are unchanged.

The projectile head follows the live simulation. World-space trail length is limited to observed travel. Ground responses follow direct grounded hits after 45 ms. Blocks use a shield. Warning art is drawn above the combat pass. Decorative accents are capped at 26 or 54 trail/spark samples per frame and disabled with reduced motion or limited effects. Only fixed screen weather opts into 30/60 Hz snapshot reuse. These are proposed budgets awaiting device profiling.

Five isolated motion tests passed in the JS sandbox. New tests in strike.test.mjs, fx.test.mjs and strike.spec.mjs cover motion, bounded draws, cache reuse, gameplay state isolation, reduced effects and warning order. The local executor failed to start. Use the checks on this commit for typecheck, build, package validation, Node and Chromium results. Physical device profiling, sprite license approval and human art review remain open. No sprite frames changed.

### 2026-12-22 · V4.9.2 · M1-04, M1-05, M7-02

Remake preview from 8057348. Five signature portraits now follow the Tower cast timeline and the visible portion of the canvas. Skill damage, colors, cooldowns and save formats stay unchanged. Boss phase changes display the live immunity countdown plus distinct seals, with input warnings drawn last. The shared card flight accepts an optional arrival callback. The preview uses it at the authored landing keyframe, rechecks the current match and unit, and attaches the elemental burst to that portrait. Standard V3 keeps its commander presentation. Reused original impact textures, marks and cut-ins. No new sprite sources or license changes.

Passed local V4 and V3 typechecks, 140 V4 and 219 V3 unit tests, 66 Python tests, package validation, strict eight-frame Bún Bò source check and plan validation. Focused Chromium tests covered all five ultimate poses and pause, phase protection, a paused summon flight and the correct destination in desktop and mobile emulation. See legend.spec.mjs and arrival.preview.mjs. Guide for players in the Tower lobby under Luyện tập. Pending physical-device and human art approval. Bundle-size and mixed JSON import warnings remain. Rollback to 8057348 needs no save conversion.

Follow-up to 48b9180. The package check caught stale digests after the final shared client edits. Regenerated FILE_INDEX.json using scripts/update_file_index.py and verified all 941 entries. The extracted offline build also passed launch and training checks at widths 355, 844 and 1280.

### 2026-12-22 · V4.10 · Thư trên mây

From the verified b7d69ba tree. M3-02/03/04 added an optional cloud route with three profiles, timed winds and three deliveries. Generator 8 starts at the next gate and v7 saves keep their active floor. M2-03/05 added three weapon rhythms and high/low boss guard breaks. Reused the existing clips, effects and character art. The new CloudPost panorama requires human review. M7-02 added slot-specific draft completion and undo, reaction details and public replay cue navigation. M7-04 added bench synergy changes via normal placement and the same board at lock. Shared V3 UI is preview-gated, the index was regenerated. Rules, rewards and balance remain PROPOSED.

Baseline typecheck and 140 V4 tests passed. Also ran V3 typecheck, 219 client tests, 66 Python tests, package validation, strict source check on 8 existing Bún Bò frames, preview build and V4 plan validation. Eight new logic tests cover travel, wind timing, milestones, combat, chess and cards. Browser evidence in cloud.spec, coach.preview and strategy.preview covers actual HUD reload at altitude, guest deck and trap controls, replay and formation persistence. Mobile Chromium emulation only. Physical-device profiling, sprite approval and final balancing remain open. Bundle-size and mixed JSON import warnings remain. Export a pre-upgrade save before rollback to b7d69ba since older clients cannot read generator 8. Next M10-01 physical-device tests and M2-01 sprite review.

### 2026-12-23 · V4.11 · Bếp Ngầm

Preview from f737acc. M3-02/04 adds a village cellar, two interchangeable side rooms and a two-seal boss gate. Optional per-run vault state preserves cleared guards, room and three unique gems separately from the active ascent. M2-03/05 adds marked charge and salt attacks, shield breaks and a two-impact final quake. M6-01 adds reversible two-of-three sockets gated on the matching worn slots. See 29_VAULT.md. No changes to daily, hardcore or the generator version. Use a pre-update export to roll back to V4.10.

M2-01 uses five six-pose signature atlases and one new panorama. Original PNG sources, individual frames, atlas manifests, identity data and QA checksums in the separate V4.11 sprite bundle. Runtime WebP sheets and the exporter are in client-v4. Thirty new frames passed technical checks. Identity and production rights remain pending human review. Existing walk, basic attacks and reduced motion clips remain available. Balance is PROPOSED.

M10-01 local evidence includes typecheck, 155 unit tests, combined preview build, plan and package validation, strict eight-frame legacy source check, and Chromium desktop and mobile emulation. Vault tests cover both paths, return doors, partial clear, reload, sockets, dodge timings and release pose selection. The gear test exposed a level-up shield calculation that now uses updated max HP. Remaining work includes physical iPhone testing, art signoff, mixed JSON attributes and large JS chunk warnings.

### 2026-12-24 · V4.20 · Tiên phong and Võ viện Vạn Vị

[Release and instructions](../../releases/v4.20/README.md) based on V4.11 at 08a973f8. This is a compiled preview update with an opt-in client-v4 build:v420 / play:v420 path. The 13 changed files include the intervening Hội Đèn Sen updates. No production configuration, backend or payment changes. Balance remains PROPOSED. No new source sprites or roadmap sign-offs.

Verified against the unpacked V4.11 Play baseline. The standalone upgrade reproduced all 1,561 files in V4.20. The preview overlay also reproduced its game directory and verified 1,313 offline entries. Plan validation passed. The local GitHub connector checkout was partial, so the complete legacy package validator and a clean dependency build still need a full checkout. Next, port the release changes into maintained source modules before changing the pinned V4.11 bundles.
