# V4 village activities and economy

## Playable routes

Choose **Hoạt động** from the V4 home screen. See [V4.3 village and tower](21_VILLAGE_AND_TOWER.md) for parcels, gear and Lilia’s story. Clear Chapter I to unlock the Suối Diệp fishing spot and the restaurant. The first recipe, Canh thảo mộc, is earned during that chapter.

| Activity | Implemented loop |
|---|---|
| Garden | Six plots, five seed types, optional spirit assignment, watering and once-only harvesting |
| Kitchen | Nine recipes, ingredient reservations, preparation timing, heat and seasoning. Three quality tiers and timing assistance |
| Fishing | Two spots, five fish, optional bait, casting, bite timing and line tension. First spot has a free cast. Sell fish directly or use them in recipes |
| Restaurant | Choose up to three dishes. Stocked meals fill three seeded guest orders. Different prep and serving roles alter timers and tips |
| Bag and growth | Shared inventory and overflow inbox, accumulated XP, skills up to rank 5, craft/equip across three slots and separate meals for the next forest encounter and one Tower adventure |

## Save behavior

The envelope keeps schema version 3. The new module uses modes.villageEconomy, and the inventory may contain an overflow inbox. Existing quantities and equipment remain readable. New items stack up to 99. Extras go to the inbox for manual collection.

A cook reservation removes the ingredients and saves the active recipe together. Canceling puts them back. The result and finished meal commit together. A free fishing attempt uses no inventory, and a baited attempt spends one scallion when the cast is prepared. Result settlement spends the active job only once. Both minigames can be reopened from their reserved setup.

The village's logical time uses a wall-clock high-water mark with a maximum eight-hour gap. Watered crops stay ready. The restaurant checks its three orders against stocked dishes. Each paid table consumes one serving and writes the receipt status, gold and XP together. A blocked order can expire without consuming a dish. Each spirit takes one village job at a time. Expedition assignment remains a later milestone.

XP uses thresholds of 50 + 25 × (current level − 1). Existing higher levels survive migration. Equipment, ranks and meal boosts apply to the forest encounter. The loadout and one-meal consumption commit when the attempt opens. Replay rules v2 record that loadout and continue reading the original v1 logs. Playtest values and the level cap are proposed.

## Economy scenarios

Run node tools/simulate-village.mjs from client-v4. Both paths start after Chapter I with 220 gold and 120 XP. A five-minute village cycle plants rice and ginger, harvests and cooks two meals, then serves two of three tables. The mixed path alternates that cycle with a repeat forest-clear fixture. Each path finishes with one equipment craft and one skill upgrade. These are reproducible ledger scenarios using the current runtime, with fixed session pacing and quality assumptions.

| Minutes | Path | Meals served | Forest clears | Restaurant gold | Forest gold | Gold spent | Ending gold | Ending XP | Level |
|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 30 | Village | 12 | 0 | 237 | 0 | 122 | 335 | 312 | 4 |
| 30 | Mixed | 6 | 3 | 119 | 60 | 86 | 313 | 306 | 4 |
| 60 | Village | 24 | 0 | 480 | 0 | 194 | 506 | 504 | 6 |
| 60 | Mixed | 12 | 6 | 240 | 120 | 122 | 458 | 492 | 5 |
| 120 | Village | 48 | 0 | 962 | 0 | 338 | 844 | 888 | 8 |
| 120 | Mixed | 24 | 12 | 480 | 240 | 194 | 746 | 864 | 7 |

Both paths pay for seeds and upgrades from their own earnings. The restaurant route accumulates gold faster under the fixture's meal quality. The first hours of manual play, repeat caps, late-game gold sinks and device playtesting still need tuning.
