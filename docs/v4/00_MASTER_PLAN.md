# 00 — Master plan V4

## Product vision
Soul of Meal — Vạn Vị Chi Giới / Chronicles of the Lost Flavors. Game 2D HD Pixel Art top-down 3/4, desktop/mobile web, PWA sau khi ổn định; Adventure làm xương sống kể chuyện, collection/tiến hóa và làng sống làm tiến trình chung; nhiều mode có luật riêng. Không làm 22 game rời hoặc web dashboard gắn hiệu ứng.

### Pillars
- Ẩm thực Việt, Vị Linh sinh từ ký ức, phục hồi thế giới bằng món ăn; original IP.
- Điều khiển có phản hồi, chiến đấu đọc được, animation có anticipation/contact/recovery; môi trường sống động.
- Nhiều cách chơi nhưng cùng hồ sơ, inventory, unlock và collection; không bắt buộc cày mọi mode hàng ngày.
- Offline/local-first PvE, không monetized gacha, không cược, không PvP thật trước server authority.
- Mọi effect PixelFX được kiểm kê và thử trong studio; đưa vào gameplay theo ngữ cảnh, không bật cùng lúc.

## Audit baseline
Package root `Soul_of_Meal_COMPLETE_SPEC_v3/Soul_of_Meal_COMPLETE_SPEC_v3/`. Runtime `client/` vanilla ES modules, Canvas2D, JSON examples, localStorage. `client/src/main.js` ~656 dòng (audit commit), giữ UI và render nhiều mode; `modes/adventure.js` ultimate gọi applyBattleHit ngay sau cast; auto combat không có vị trí thực; `main.js` drawBattleScene đặt actor tọa độ cố định, boss mapping `boss_thief` khác logic `boss_bep_truong`; `modes/autoChess.js` resolveChessCombat chạy vòng while đồng bộ; `modes/tcg.js` effect grammar còn giới hạn; `render/animationAdapter.js`, `clipPlayer.js`, `actorViewRegistry.js`, `spriteRenderer.js` đã có nền tảng; `core/save.js` SAVE_VERSION=2. Có PNG/manifest, không coi là art approved. Python game_rules là prototype độc lập; không coi nó đồng bộ mặc định với JS.

Giữ source v3, stable character IDs, data contracts, event-first separation, test và save. D-001–017 của v3 đã duyệt baseline prototype; xem 11_DECISIONS.md. Không sửa lịch sử ADR.

## Scope / milestone
| Milestone | Phiên bản | Đầu ra bắt buộc |
|---|---|---|
| M0 | 4.0 | Audit baseline, benchmark, branch, scaffold, ADR, save contract |
| M1 | 4.1 | PixelFX registry 244/244, studio, actor/timing integration, QA |
| M2 | 4.2 | Golden sample Bún Bò, combat arena, 5 Vị Linh cơ bản |
| M3 | 4.3 | Living village, forest, prologue/chapter I, boss, collection, evolution vertical slice |
| M4 | 4.4 | Tower Defense + Pinball + rewards chung |
| M5 | 4.5 | Cooking/Farming/Fishing/Restaurant, inventory/progression |
| M6 | 4.6 | Boss challenge/Survival/Dojo/Roguelike |
| M7 | 4.7 | TCG, Auto Chess, Arena hoàn chỉnh bot |
| M8 | 4.8 | Match3, Racing, Shooter, Treasure, Expedition, Soul Care, Village upgrades |
| M9 | 4.9 | Territory bot, chương II–VII, roster/elements mở rộng |
| M10 | 4.10 | Audio, polish, offline/PWA, performance, accessibility, release QA |
| M11 | 5.0 | Release sau khi gate đạt, rollback, documentation |

MVP có thể phát hành thử nghiệm nội bộ sau M4/M5 (không gọi đủ 22 mode). M9+ có thể chia nhiều đợt; 30+ nhân vật và 4 hình thái là mục tiêu dài hạn, không buộc release đầu. Không ước tính thời gian nếu chưa có năng lực đội và benchmark.

## Reference principles (không clone)
Clash of Critters: collection, evolution, defense, minigames, hub, shared loop. Pokémon: nhận diện và evolution. Sea of Stars/Eastward: pixel environment/story. Hyper Light Drifter: combat feel. Plants vs Zombies: lane defense. Vampire Survivors: run upgrades. Stardew Valley/Dave the Diver: gather-cook-restaurant. Hades: run variety. TFT/LoR: tactics/card readability. Mọi art/audio/level/dialogue phải original hoặc licensed.
