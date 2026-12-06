# 04 — Detailed mode requirements (22 modes)

Common lifecycle: unlock check → lobby/config → asset load → start attempt (seed/rulesVersion) → gameplay → result → atomic reward receipt → exit/dispose. Pause for local modes; resume only if snapshot valid. Each mode has own stats/rules (no PvE HP scaling into competitive TCG/Chess). MVP counts below are testable minimums, not final content. All modes require tutorial, touch/keyboard, win/loss/exit, deterministic or reproducible seeded test, no duplicate reward. Rewards in 05.

## 01 Adventure (M2–M3)
Input movement/combo/skills/dash/party switch. Village → forest exploration → enemy encounter in-world → boss → gather → cook/recruit. 2 maps, 2 enemy archetypes, 1 boss, 1 full quest chain, checkpoint. Win by boss + quest completion; death retry checkpoint; exit combat defined reset. FX moves/fire/nature/impacts. Acceptance: chapter from new save without softlock, target ranges/dodge valid, loot once, no placeholder in approved slice.

## 02 Tower Defense (M4)
5 lanes × 8 columns prototype; enemies enter right, reach village left. Choose 4–6 units, spend in-match Broth generated over time; placement only free cells, cooldown per unit, upgrade at cost, sell partial refund. Roles blocker/ranged/AoE/healer/slow. 5 waves including elite, 3 enemy patterns, 1 boss; lose if 5 gate HP exhausted, win all waves. Fixed step, lane targeting, projectile contacts, wave countdown. Modes normal/challenge; no account power mandatory. FX projectiles, fire, roots, freeze, health-bar-hit. Tests: insufficient cost/occupied cell, wave spawn count, gate damage once per leak, restart clears state. Reward EXP/ingredients by waves with completion bonus.

## 03 Survival (M6)
One Vị Linh, movement and auto-target attack, survive 5-minute MVP arena. XP orb pick ups, seeded 3 upgrade options per level, pause while choosing, max 5 skills/5 passives. Spawn budget by time, elites and final boss; fail death, partial score reward cap. Pool enemies/FX, no unbounded entity growth. FX xp-orb, level-up, meteor, black-hole. Test deterministic upgrades, expiry and pickup, 100+ enemies load budget or tune down with evidence.

## 04 Boss Challenge (M6)
Reuse action combat, select boss and difficulty, 3 phases with unique mechanics, score based on clear/time/damage taken. Win before timer, loss death/timeout; practice free, repeat reward diminishing; first clear receipt separate. Boss replay from sim log. FX telegraphs + moves. Test phase skips, invulnerability, no reward on abandoned attempt.

## 05 Roguelike Dungeon (M6)
Seeded DAG with 8–12 rooms: combat, elite, shop, heal, treasure, boss. Select next adjacent node, temporary buffs & run currency, no persistent stats inflation. Win final boss; fail death, keep earned meta currency only; resume at room boundary. Validate at least one path, room reward once, deterministic map. FX portal, rune, chest, transitions.

## 06 Elemental Dojo (M6)
3 floors per supported element in MVP, roster restriction displayed before start; each floor different mechanic (interrupt, survive, reaction). Reward essence/skill materials; first-clear bonus. If player lacks legal unit provide trial roster. Test illegal roster blocked, trial stats independent, retries no duplicate. FX elemental/status.

## 07 Auto Chess (M7)
8 competitors including 7 bots; 7×8 board, own 7×4, bench9, shop5, 1–5 tier costs, level2–9, 3 copies same id/star merge up to3. Refresh2, lock, sell, buy XP, placement/swap. Start HP100 gold10. Prepare 30s → lock1s → combat ≤45s → payout → next until one survives (cap rounds config). Income base5 +win1 +interest min(floor(gold/10),5)+configured streak. Finite shared pool proposed; no hidden bot advantages. All opponent matches resolve deterministically with elimination/pairing/odd bye, standings. Unit movement, occupied cells, targeting, energy/status/synergies, replay; simulate chunks or precompute timeline off main thread, play timeline at 1x/2x/skip same result. Draw rule explicit. MVP 12+ units using shared identities and mode-only trial units if art available; don't claim full content without art. Tests pool conservation, odds sum, merge destinations, tie, elimination, replay hash. Reward badges/cosmetics, not account combat power.

## 08 TCG (M7)
Keep 36 cards, max2 copies, 5 unit slots, 2 traps, commander8000, mana cap10, hand cap9, initial4, first draw skip, one mulligan. Round start/draw/action/declare/block/reaction/resolve/end; sequential priority, two passes resolve top LIFO then priority returns; burst immediate legal window. Trap cannot trigger same round unless exception; hide identity until reveal. Effects damage/heal/status/summon/draw/destroy/modify/counter/combo, fizzle invalid targets, max64 chain resolves. Deck builder validation, legal targets highlight, stack UI, manual blockers, bot, surrender, round cap40, replay. Animation card reveal→rune→spawn actor→attack→hit→death; skip visual only. Test simultaneous exchange, hidden info, invalid mana, deckout, stack ordering. 24+ unique card MVP sufficient for legal36 with two copies; content tune. Reward badges/cosmetics.

## 09 Territory War (M9)
Local bot strategy map 12 nodes, 3 resource types, adjacent conquest, turn budget, choose one of attack/defend/gather; battle resolves using normalized squads. Bot same information/resources; end 10 turns or control objective; no offline PvP claim. Test adjacency, ownership, simultaneous conflicts resolved stable order. Reward limited resources/cosmetics. FX scanner, flags, portals, loot.

## 10 Arena (M7)
4v4 formation auto-battle; normalized baseline or clearly labeled progression PvE league, no unit purchasing midmatch. Choose roster, front/back formation, inspect opposing bot, 60s cap, win on wipe/HP ratio, tie draw. Reuse AI and timeline, but independent stats. Test no unfair bot buffs, replay stable; reward badges. FX moves/status.

## 11 Pinball (M4)
Vertical board physics, plunger power, left/right flippers, 3 balls per run, 60Hz+ fixed physics step with swept collision/CCD, bumpers/gates/targets, scoring combo window 2s, seeded board variation, drain and next ball. No wager, free practice, milestones limited reward. Theme Hỏa (fire targets), Lam (water redirect), Dạ (portals) later; M4 one complete board. Controls space/hold launch, arrows or touch buttons; pause preserves state. Score thresholds 1000/3000/6000 proposed. FX ricochet, coin collect, combo-counter, firework. Test tunneling high speed, no scoring repeated during overlap, no trapped ball beyond timeout, replay input stable within supported runtime.

## 12 Fishing (M5)
Select unlocked pond, cast power timing, bite cue (visual+audio), hook within generous window, keep tension zone; fish stamina and tension change by pattern. Fail line break/timeout, bait cost shown; common fish free bait path. 5 fish types, 2 rarity groups, collection, recipe. FX ripples/splash/fish-school. Test no duplicate catch, deterministic fish seed, accessible timing assist.

## 13 Cooking (M5)
Select recipe/ingredients, reserve transaction, cut timing → heat control → seasoning order; 3 quality grades based on accuracy not RNG alone. Cancel before start releases reserve; after commit fail yields basic meal or explicit consume policy. 5 recipes MVP, 3 cooking actions, buffs and story meal. FX fire/bubbles/smoke/achievement; test ingredients atomic, quality bounds, no double consumption; accessibility assisted mode.

## 14 Match-3 (M8)
8×8 ingredient grid, swap adjacent, valid match ≥3, cascades, special tiles at 4/5, 20 moves and target score/objective. Seed, no starting matches, ensure legal move or reshuffle free, resolve cascades before input. FX shatter/lightning/collect; test no dead board, no infinite cascade, score deterministic. Reward recipe ingredients capped.

## 15 Treasure Hunt (M8)
5×5 clue grid or map zone, limited 8 digs, clues proximity/symbol, seeded treasure placement, optional tool upgrades. Win find relic; fail attempts exhausted, clue tutorial. FX dirt explosion, key-glint, loot-beam. Test reveal once, valid placement, no repeated relic reward.

## 16 Racing (M8)
60–90s course, steer/jump/dash, hazards, checkpoints, bot ghost, 3 collectible boost types. Win finish, time-based score, fail timeout; no physics dependency on visual FPS. FX haste/heavy landing/countdown/confetti. Test checkpoint order, no shortcut exploit, pause, touch.

## 17 Arcade Shooter (M8 prototype / M9 story unlock)
Vertical movement, auto fire or hold fire, wave enemy projectile patterns and mini boss; 3 HP, upgrade choices, stage 3–5 min. Clear waves or die; score based on valid hits; cap projectiles and pool. FX projectile/scifi/explosions. Test spawn collision, hit once per projectile, performance, pause. Fantasy linh thạch not real weapon art.

## 18 Farming (M5)
6 plots MVP; seed→water→grow→harvest; growth timestamps with local clock clamp, optional Vị Linh assign (no double assignments), 5 plants. No real-time mandatory chores; crops don't permanently die from absence. Offline cap 8h proposed. FX leaf, bloom, water. Test harvest idempotent, clock rollback no gains, full inventory handling.

## 19 Village Building (M3 hub / M8 upgrades)
Grid placement of unlocked decorative/building objects, rotate if supported, reject overlap/path blockage, upgrade cost visible, undo placement before commit. Critical portals accessible; 5 upgradeable buildings + 10 decor MVP. FX poof/summon-rise/achievement. Test valid path, atomic costs, moving/reload persistence. Cosmetic freedom not monetized.

## 20 Restaurant (M5)
Set 3 dishes, 3 tables, NPC order queue, assign cook/service Vị Linh; consume ingredients per fulfilled order, earn gold, satisfaction based on wait/quality. Local batch settlement on timestamps capped 8h; no production without ingredients. MVP 5 recipes, 3 customer archetypes. FX campfire/bubbles/coin. Test no negative inventory, settlement idempotency, blocked orders visible.

## 21 Soul Care (M3 base / M8 expansion)
Feed/talk/play, bond XP and unlock dialogues/emotes/cosmetics, 5 starter interactions, no punishment for absence. Feeding optional cap per session; no endless bond farming. FX hearts/charmed/halo/confetti. Test bond cap, missing food, unlock once.

## 22 Expedition (M8)
Assign 1–3 idle units to unlocked region, duration and guaranteed base reward + seeded bonus, max2 jobs, claim when complete; no assigning same actor twice, cancellation policy upfront. Offline cap/clock guard, inventory overflow inbox. FX route/loot-beam/portal. Test cancellation/clock/reload/claim once. Never lock primary party by default.
