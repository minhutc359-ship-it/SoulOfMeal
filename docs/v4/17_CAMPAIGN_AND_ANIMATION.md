# Campaign expansion and animation QA · 2026-12-08

Baseline `9b1eb340d66788d8fc9a088296e4109ccee5da41` on the V4 remake branch.

## Adventure

The main route adds 14 interactions that the player reaches on the map and resolves through dialogue and an action. These include 43 dialogue beats. Prologue and epilogue now have four and six pages respectively. The map HUD continues to display a single current objective.

| Chapter | New route before the encounter |
| --- | --- |
| I · Rừng Nguyên Liệu | Follow Diệp Nhi's marks at the dry stream, then open the root dam. |
| II · Hỏa Thành | Borrow a lamp in the old yard, then guide the apprentice out of the coal station. |
| III · Lam Giang | Obtain rope from the market raft, then tie the drifting ferry to the outer stake. |
| IV · Bạch Tuyết Sơn | Collect warm supplies at the shelter, then attach the rescue line by the iced lamp. |
| V · Lôi Vực | Identify the bridge circuit at the wire shop, then insulate the crank and signal the waiting travelers. |
| VI · Dạ Vực | Read the archive receipts, then restore owners' names to the jars. |
| VII · Di Tích Vạn Vị | Read how the archive broke the Chi Tâm, then arrange the volunteered memories at the return cabinet. |

New route steps are saved in order. Existing puzzle, boss, reporting and completed saves keep their checkpoints. Players can revisit the two new landmarks in each cleared chapter without reissuing rewards. Dạ Vũ's choice still changes the Chapter VII opening and the journal replays the prologue and epilogue.

## Animation sources by mode

| V4 experience | Source and binding |
| --- | --- |
| Adventure exploration and cinematics | PixelFX regional ambience, discoveries, help actions, quest completions, the eclipse and the reunion. The original travel atlas animates the player. |
| Adventure fights, training, Boss Challenge and replay | Existing character combat atlases, phase-specific boss cues, parry/dash, party switch, elemental reactions, damage numbers and defeat from the pinned PixelFX library. In-flight projectiles and shield markers use original repository WebP assets. |
| Survival | PixelFX for each of the five active attack skills, level-up, XP pickup, dash, damage and the boss attack. Existing atlas frames and effect icons supply characters, XP items and the slow marker. |
| Tower Defense | Existing creature atlas walk frames and elemental projectile artwork. PixelFX responds to deployment, promotion, impacts, heals and gate damage. |
| Pinball | PixelFX launch, bumper ricochet, combo and ball drain follow the board state. |
| Farm, cooking, fishing and restaurant | PixelFX planting, watering, harvest, cooking steps, cast ripples, bite, reel, catch and sale cues. The activity backgrounds are existing scene illustrations. |
| Thư viện hiệu ứng | Player-accessible modal plays all 244 catalog entries in 21 groups on demand. Effects that require an actor use the existing Hỏa Linh art and its mask. Gameplay uses the appropriate cues from this same catalog. |

Exact aim regions, attack warnings, health, minimap and board collision geometry remain game-state indicators, independently of decorative animation and reduced-motion settings. Animation is presentation-only. Scene exit disposes active FX and pending callbacks. The source remains PixelFX at `5294518ce7c72e48b6100a744596e0acf57f2826` with the existing MIT notices and original Soul of Meal assets.

## Verification

- The Node suite renders all 244 catalog entries, checks bounded effect lifetimes and validates the boss phase mappings without a stock actor. The campaign simulation checks progression through all seven bosses, legacy checkpoints, both persistence paths and reward idempotency.
- Browser tests cover the new forest route, the Hỏa Thành checkpoint after reload, the two Dạ Vũ choices, the epilogue, defense placement/promotion, Pinball controls, Survival, cooking, fishing, farming and restaurant. Gallery, Defense and Fishing assertions sample actual animation pixels.
- On iPhone-sized headless WebKit, the tested paths covered Adventure, the catalog, Defense/Pinball, Survival, Boss Challenge and the village activities. The Defense promotion test uses a touch tap. Farm-to-kitchen was rerun three times per Chromium project with the growth clock advanced to an explicit maturity time.
- The V4 workflow uploads screenshots and all catalog contact sheets in `soul-of-meal-v4-qa`. Layout and performance on physical iOS and Android still need release acceptance. Side quests, additional maps and final art in the full M9-02 brief remain open.
