# 05 — Progression, economy and collection

## Shared vs isolated
Shared: player profile, owned character/form, bond, PvE level/skills/equipment, inventory, recipes, village, story flags, cosmetics, achievements. Isolated: TCG card stats/deck legality, Auto Chess unit stats/economy/shop, Pinball score, run buffs and currencies. Ranked future modes use normalized stats and authoritative server; local save is untrusted for future network. Trial roster prevents locked progression. Collection unlock via story, memory quest, crafting guaranteed recipe; no paid randomized pulls. Duplicate fragments convert at displayed fixed rate.

## Currency proposal
| Resource | Sources | Sinks / constraints |
|---|---|---|
| Gold | Adventure, restaurant, quests | buildings, equipment, seeds; nonnegative integer |
| Character XP | Adventure, defense, survival | level, overflow handled by cap |
| Ingredients | gathering, farm, fish, expedition, pinball | cooking, recruitment, crafting |
| Essence | boss, dojo, quests | skill upgrades, evolution |
| Memory shards | story, character quest | guaranteed recruitment/forms |
| Spirit crystals | dungeon, treasure, territory | crafting, upgrades |
| Vạn Vị balls | quest milestones | optional themed pinball attempts; free practice always |
| Badges | TCG/Chess/Arena | cosmetics, no PvP strength |
| Relics | treasure/dungeon | collection, lore unlock |

Starter illustrative gold120 essence24 from legacy, preserve values on migration unless explicitly convert. PvE level cap20 M3; XP to next = 50+25*(level-1); skill rank1–5 with costs from content. T1→T2 requires level5, story/bond milestone, recipe and 5 essence; T3 level15 + dojo + memory, T4 future. No grind walls: story can be cleared using guaranteed characters. M3 five owned/unlockable identities; initial legacy owned roster not removed. Items have ID, rarity, stackMax, source, useEffect, sellValue, icon; equipment slots weapon/accessory/charm, deterministic modifiers, no random reroll MVP. Inventory cap configurable, overflow inbox, never drop rewards silently.

## Reward transaction
`grantReward({attemptId, rewardTableId, rulesVersion, outcomeHash})` validates attempt and resolves deterministic lines; ledger key `${attemptId}:${rewardTableId}`. Atomic snapshot with inventory/profile/receipt; duplicate request returns existing receipt, not additional reward. No mode writes resources directly. Reward preview separate from authoritative claim. For localStorage persist one versioned save envelope with checksum (corruption detection, not anti-cheat), recovery backup and serialized writes, not multiple independent keys. Save failures show retry and avoid pretending persisted. IndexedDB optional after benchmark/migration.

## Initial reward fixtures (balance proposal)
Adventure chapter I first clear: gold100, XP120, essence5, memory shard Diệp Nhi; repeat forest gold20, XP30, herb2. Defense 5-wave clear gold30 XP50 herb3; partial 5 gold/wave max20. Pinball threshold tiers 1000/3000/6000 → herb1/2/3 (highest tier only per rewarded attempt, max3 rewarded attempts per local day; unlimited practice). Fishing consumes bait if applicable and yields fish; cooking consumes ingredients once and yields meal quality; restaurant pays per fulfilled order, net margin test. TCG/Chess first win badges3, subsequent1 with soft cap; no story gate requiring competitive victories. Dojo first clear essence3, repeats essence1 under cap; boss first clear essence5. Keep configurable, simulate 30/60/120 minute play paths, compare time-to-unlock and gold/resource sources/sinks. No mandatory daily streak, loss aversion or pressure to spend.

## Offline and clock
`lastSeenAt` monotonic max observed wall-clock with elapsed clamp; elapsed negative =0, max8h for farm/restaurant/expedition. Local clock manipulation cannot be fully prevented; no claims of anti-cheat. If clock anomalous, warn, use safe elapsed and keep assets. No passive accumulation for combat or competitive. Job ID, assigned actor, start/end, seed, status, receipt; claim/reload safe. No resource loss while away except clearly disclosed completed orders.
