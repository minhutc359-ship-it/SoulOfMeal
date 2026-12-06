# 08 — Implementation backlog

52 tickets. Default dependency is previous ticket; milestone gate in 09 must pass before next milestone. Split large tickets (especially M9) into smaller issues and record in handoff; do not silently skip. Priority P0 initial playable slice, P1 depth, P2 expansion/polish (release gates remain mandatory).

## M0

| ID | Work | Implementation | Acceptance | Depends on |
|---|---|---|---|---|
| M0-01 | Audit and branch | Verify repository, run baseline and create safe branch | Git status/SHA and actual baseline test evidence; V3 untouched | — |
| M0-02 | Renderer benchmark | Compare Canvas Phaser Pixi with identical golden scene | Measured matrix or explicit blocker; provisional choice in ADR | M0-01 |
| M0-03 | V4 scaffold | Create separate V4 client build and typed core contracts | Boot/title scene builds; V3 runnable; no fake mode | M0-02 |
| M0-04 | Save and mode lifecycle | Implement migration, registry, commands and reward service | v2 backup, duplicate receipt, corrupt save tests | M0-03 |
| M0-05 | Decisions and CI | Record proposed ADRs, scripts and regression CI | Document commands, version pins and gate G0 | M0-04 |

## M1

| ID | Work | Implementation | Acceptance | Depends on |
|---|---|---|---|---|
| M1-01 | FX registry and license | Pin upstream, compare 244 IDs, include MIT/NOTICE | Exact set match, excluded font, provenance | M0-05 |
| M1-02 | FX bridge | Implement lifecycle, pooled layers, palette, anchor and culling | Actual effect preview with stop/dispose and layer tests | M1-01 |
| M1-03 | FX Studio | Search all IDs, controls, actual rendering, export recipe | 244 smoke renders, contact sheets, no fake previews | M1-02 |
| M1-04 | Act adapter and atlas | Read upstream timings, export atlas, actor integration | No stock actor leak, sim-authoritative hit test | M1-03 |
| M1-05 | Budget and accessibility | Implement quality caps, reduced motion, flash control | Stress and scene disposal tests, protected telegraphs | M1-04 |

## M2

| ID | Work | Implementation | Acceptance | Depends on |
|---|---|---|---|---|
| M2-01 | Golden character | Produce Bún Bò identity-lock and actual sprite clips | Strict validation and visual review; no placeholder release | M1-05 |
| M2-02 | Action movement | Implement keyboard/touch movement, collision and camera | Input/blur/resize, no wall penetration | M2-01 |
| M2-03 | Combat commands | State machine, buffered combo, heavy, dash/parry | Cooldown/cost/interrupt timing tests | M2-02 |
| M2-04 | Hit and reaction engine | Hitbox/projectile/status/reaction and unique hit IDs | Replay hash, no duplicated damage, bounded reaction | M2-03 |
| M2-05 | Enemy and boss | AI states, telegraph, phase/interrupt and death | Avoidable attacks, phase transition tests | M2-04 |
| M2-06 | Starter roster and arena | Implement five starter skills and party switch; test arena | All identities mapped, reviewed art or explicitly partial | M2-05 |

## M3

| ID | Work | Implementation | Acceptance | Depends on |
|---|---|---|---|---|
| M3-01 | Village and forest maps | Authored tiles/collision/NPCs/lighting/weather | Two reachable maps, no orphan FX, visual walkthrough | M2-06 |
| M3-02 | Story and dialogue | Prologue/chapter I, checkpoints, skip, quest flags | Full new save playthrough, skip doesn't change result | M3-01 |
| M3-03 | Collection and evolution | Recruitment/bond, T1→T2 golden sample | Stable IDs, legacy ownership retained, claim once | M3-02 |
| M3-04 | Hub UX and unlock | Building portals, locked reasons, shortcuts, settings | No fake playable modes; save and reload | M3-03 |

## M4

| ID | Work | Implementation | Acceptance | Depends on |
|---|---|---|---|---|
| M4-01 | Tower Defense | Implement full lane/wave economy/units and reward | Five waves, gate loss, placement cost, mobile | M3-04 |
| M4-02 | Pinball | Implement physics, flippers, score, drain and theme | Three balls, collision/score tests, free practice | M4-01 |
| M4-03 | Shared progression review | Connect two modes and tune rewards | No forced minigame; repeat caps and receipt tests | M4-02 |

## M5

| ID | Work | Implementation | Acceptance | Depends on |
|---|---|---|---|---|
| M5-01 | Inventory and Cooking | Items, recipes, reserve/commit, quality and buff | Five recipes, atomic consumption, cancel test | M4-03 |
| M5-02 | Farming | Plots, growth, assign, harvest, offline cap | Clock rollback, harvest idempotent | M5-01 |
| M5-03 | Fishing | Cast/hook/tension, fish catalog, recipe link | Five fish, accessibility assist, catch once | M5-02 |
| M5-04 | Restaurant | Orders, NPC, settlement and assignments | No negative inventory, offline cap, order receipt | M5-03 |
| M5-05 | Progression and equipment | XP/levels/skills/equipment and economy simulation | 30/60/120-min path analysis and caps | M5-04 |

## M6

| ID | Work | Implementation | Acceptance | Depends on |
|---|---|---|---|---|
| M6-01 | Boss Challenge | Difficulty, scoring, replay and repeat rewards | Win/loss/timeout, phase and reward tests | M5-05 |
| M6-02 | Survival | Spawn waves, XP, upgrade choices and boss | Five minute run, deterministic seed, pooling | M6-01 |
| M6-03 | Elemental Dojo | Restrictions, trial roster, floors | Legal roster, three floors per available element | M6-02 |
| M6-04 | Roguelike | Seeded rooms, buffs, checkpoint and result | Valid DAG, room reward once, replay | M6-03 |

## M7

| ID | Work | Implementation | Acceptance | Depends on |
|---|---|---|---|---|
| M7-01 | TCG rules | Full legal grammar, mulligan, blockers, priority and bots | 100 bot matches; hidden info and stack tests | M6-04 |
| M7-02 | TCG presentation | Deck builder, summon, traps, UI and replay | Complete bot match on mobile/desktop | M7-01 |
| M7-03 | Chess tournament | Pool, economy, pairing, elimination, all bot matches | 100 seeded runs, pool conservation and ties | M7-02 |
| M7-04 | Chess presentation | Timeline and replay, drag/drop, shop and synergy | Full match visible, skip does not alter result | M7-03 |
| M7-05 | Arena | 4v4 formations, normalized stats, bot league | Replay and independent stats | M7-04 |

## M8

| ID | Work | Implementation | Acceptance | Depends on |
|---|---|---|---|---|
| M8-01 | Match3 | Grid, swaps, cascades, specials and objectives | No dead board or infinite cascades | M7-05 |
| M8-02 | Treasure | Clue grid, dig and relic | Seeded placement, reward once | M8-01 |
| M8-03 | Racing | Track, checkpoints, boosts and finish | Checkpoint order, pause and touch | M8-02 |
| M8-04 | Shooter | Waves, projectile pools, mini boss | Complete run, collision dedup and performance | M8-03 |
| M8-05 | Expedition | Assign, clock, cancellation and claim | No duplicate actor/job rewards | M8-04 |
| M8-06 | Soul Care and Village | Bond interactions, decor placement and upgrades | No blocked critical paths, persist layout | M8-05 |

## M9

| ID | Work | Implementation | Acceptance | Depends on |
|---|---|---|---|---|
| M9-01 | Territory War | Bot map conquest, resources and turns | Adjacency, stable conflicts, result | M8-06 |
| M9-02 | Chapters II–VII | Deliver region-specific story/quests/bosses sequentially | Each chapter independently gated; no placeholder | M9-01 |
| M9-03 | Roster and elements | Expand identities, forms, Băng/Lôi/Linh by ADR | Unique skills, approved sprite and balance | M9-02 |

## M10

| ID | Work | Implementation | Acceptance | Depends on |
|---|---|---|---|---|
| M10-01 | Audio and UX polish | Licensed audio buses and all responsive flows | No clipping, autoplay gesture, input/accessibility tests | M9-03 |
| M10-02 | PWA and build | Hashed assets, atomic update, offline and recovery | Offline smoke, rollback, no secrets | M10-01 |
| M10-03 | Performance | Profile devices and scene switching | Actual benchmark vs targets or blocked | M10-02 |
| M10-04 | Asset and FX review | Review each effect mapping, provenance, release art | 244 statuses reviewed; deferred rationale; licenses | M10-03 |
| M10-05 | Full regression | Execute QA matrix, all included mode gates | Evidence, no critical bugs, release report | M10-04 |

## M11

| ID | Work | Implementation | Acceptance | Depends on |
|---|---|---|---|---|
| M11-01 | Stage and release | Staging verification, rollback and docs | Owner release authorization; actual build evidence | M10-05 |
