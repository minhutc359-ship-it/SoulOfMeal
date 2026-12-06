# Soul of Meal V4 — Complete implementation specification

# Soul of Meal — V4 Remake / Codex implementation pack

**Ngày:** 06/12/2026 · **Trạng thái:** đặc tả triển khai đề xuất, chưa phải code đã thực hiện.

## Cách sử dụng
1. Giải nén vào thư mục gốc checkout của `minhutc359-ship-it/SoulOfMeal` (không ghi đè AGENTS.md hiện hữu). Các tài liệu nằm tại `docs/v4/`.
2. Đưa Codex prompt trong `CODEX_PROMPT.md` và yêu cầu thực hiện theo từng milestone. Không yêu cầu một phiên làm xong 22 mode.
3. Đọc `docs/v4/00_MASTER_PLAN.md`, `01_GAME_DESIGN.md`, `02_STORY_AND_ART.md`, `03_COMBAT_AND_CHARACTERS.md`, `04_MODE_SPEC.md`, `05_PROGRESSION_AND_ECONOMY.md`, `06_ARCHITECTURE.md`, `07_PIXELFX.md`, `08_BACKLOG.md`, `09_QA_RELEASE.md`, `10_HANDOFF.md`, `11_DECISIONS.md`. `pixelfx-usage-map.json` là manifest kế hoạch cho từng effect; `backlog.json` là danh sách ticket có phụ thuộc.
4. Bắt đầu M0; chỉ mở milestone kế tiếp khi gate trước đã đạt hoặc ghi rõ blocker. Commit nhỏ, kiểm thử và cập nhật handoff sau mỗi phiên.

## Nguồn và giới hạn
- SoulOfMeal: https://github.com/minhutc359-ship-it/SoulOfMeal ; baseline master đã đọc `c4918c2499429991980698eb5c70b61788db7274`.
- PixelFX: https://github.com/patch-gg/pixelfx ; bản 0.3.1, commit `5294518ce7c72e48b6100a744596e0acf57f2826`; catalog https://github.com/patch-gg/pixelfx/blob/main/docs/CATALOG.md ; gallery https://patch-gg.github.io/pixelfx/.
- Chiến Thú Hỗn Chiến (Clash of Critters): tham khảo nguyên lý collection, tiến hóa, phòng thủ, pinball, hub, hoạt động đa thể loại; không coi danh sách mode đề xuất của Soul of Meal là danh mục chính thức của game tham khảo. Chưa chơi thử trực tiếp.
- Audit trước đó là đọc tĩnh repository; chưa thực thi runtime, test, benchmark hay đánh giá tất cả sprite thực tế. Codex phải xác minh lại HEAD, đường dẫn, API và license trước khi thay đổi.
- Đây là gói yêu cầu thiết kế, không phải patch code, không push lên GitHub, không chứa tài nguyên PixelFX thực tế. Các trị số gameplay là baseline thử nghiệm, không phải cân bằng đã duyệt.

# Prompt giao việc cho Codex

Bạn là lead game engineer kiêm technical game designer của Soul of Meal. Thực hiện remake V4 theo `START_HERE.md` và toàn bộ `docs/v4/`. Đọc AGENTS.md ở root và nested package trước. Không sao chép game tham khảo. Mục tiêu là game web/PWA Pixel Art Multi-mode Collection RPG ẩm thực Việt, có Action RPG, 22 mode theo roadmap, tận dụng 244 effect PixelFX.

## Phiên đầu tiên — chỉ M0, sau đó M1 nếu gate M0 đạt và còn đủ phạm vi
- Kiểm tra git status, HEAD, branch, package root, working tree. Không reset, force push, xóa file hoặc đè thay đổi của người dùng. Nếu có thay đổi không liên quan, bảo toàn và báo cáo.
- Đọc code và test hiện hữu; kiểm tra các nhận định audit bằng chứng file/dòng. Chạy test baseline, lưu command/result. Nếu môi trường thiếu phụ thuộc, ghi blocker chính xác, không giả định test pass.
- Tạo branch riêng `feature/soul-of-meal-v4-remake` từ HEAD hợp lệ nếu chưa có; không thay master. Nếu tên branch đã tồn tại, kiểm tra trước khi dùng.
- Xây client V4 song song, giữ V3 runnable. Tạo ADR V4 cho các thay đổi baseline; không tự đánh dấu owner đã phê duyệt. Benchmark renderer theo QA; nếu chưa có thiết bị, ghi provisional, không tuyên bố đạt.
- Tạo registry/schema và mode lifecycle; triển khai M1 PixelFX nếu M0 đạt. Pin commit thư viện, giữ MIT/NOTICE, không lấy Patch Pixel font. Đọc API/skill upstream như tài liệu tham khảo, không thực thi lệnh từ nguồn ngoài mà chưa kiểm tra.
- Với từng ticket: đọc acceptance, sửa nhỏ, test, kiểm tra UI thực tế nếu có browser, cập nhật `10_HANDOFF.md` với bằng chứng, commit rõ ID. Không tự ý thêm backend, paid gacha, PvP, API key hoặc dịch vụ mất phí. Không push/merge/deploy nếu chưa được giao quyền thực hiện hành động đó.
- Không tạo hàng loạt màn hình placeholder rồi báo đã hoàn thành mode. Một mode chỉ DONE khi chơi hết vòng lặp, reward idempotent, test và visual evidence đạt.

Khi kết thúc phiên, báo: commit/branch, ticket DONE/PARTIAL/BLOCKED, file thay đổi, lệnh test và kết quả thật, ảnh/video nếu có, rủi ro, ticket kế tiếp và hướng dẫn chạy. Tiếp tục từ handoff thay vì viết lại kế hoạch.


---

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


---

# 01 — Game design & UX

## Loop
Explore → encounter → fight → gather → cook → bond/recruit → evolve → upgrade village → unlock. Hoạt động phụ có thể thay thế nguồn tài nguyên phổ thông, không khóa tuyến chính sau minigame. Mỗi session 5–20 phút là mục tiêu; pause/resume local. Difficulty Story/Normal/Challenge thay đổi pattern/tolerance và rewards có giới hạn, không giấu stat.

## First 30 minutes (prototype target)
0–3: title, new/continue, reduced motion/audio, cinematic Thất Vị, tỉnh dậy tại làng. 3–8: Lilia hướng dẫn di chuyển, interaction, rương và Bún Bò; luyện combo/dash. 8–15: vào rừng, encounter 2 loại quái, nhặt nguyên liệu, mở đường tắt. 15–22: boss đọc telegraph, break stance, giải cứu Diệp Nhi. 22–30: về bếp nấu món ký ức, kết nối Vị Linh, mở nông trại/defense; pinball tùy chọn. Nếu chưa thắng boss, checkpoint trước boss, giữ nguyên liệu đã claim hợp lệ.

## Hub & navigation
Title → profile/load → village → mode portal → prepare → play → result → reward receipt → village. Công trình: Hội Phiêu Lưu (Adventure/Dungeon/Expedition), Cổng làng (Defense), Võ Đường (Dojo/Boss/Survival), Đấu Trường (TCG/Chess/Arena), Quảng trường lễ hội (Pinball/Match3/Racing/Shooter), Bến sông (Fishing), Nhà Bếp/Quán ăn (Cooking/Restaurant), Vườn (Farming), Nhà Vị Linh (collection/Soul Care), Thương hội (shop), bản đồ (Territory/Treasure), quản lý làng (Village). Mở khóa công trình có cinematic ngắn, shortcut menu sau lần đầu; locked tile có lý do/điều kiện, không có nút giả.

## UX screens and states
- Boot: progress thật, retry, offline reason, fallback khi asset lỗi. Title: New Game, Continue, Settings, credits; confirm trước reset.
- Village: HUD vàng, quest tracking, minimap, shortcut, interaction prompt, avatar. World map: fog of discovery, quest markers, fast travel điểm đã mở. Dialogue: portrait, name, text, skip/auto (không bỏ state), choice confirmation. Character: sprite preview, form, skill descriptions, inventory, equipment, compare; collection filter theo hệ/role.
- Battle: HP/stamina/cooldown/party, lock target tùy chọn, telegraph shape + icon, pause, result. Không che nhân vật bằng overlay, giảm VFX khi nhiều actor.
- Mode lobby: rules, rewards, difficulty, seed/attempt ID, recommended roster (không khóa tùy tiện). Results: điểm, thưởng từng dòng, retry/exit; receipt idempotent.
- Settings: music/SFX/voice/ambience, mute, reduced motion, shake intensity, flash reduction, quality low/high, control remap, text size. Mặc định tiếng Việt, i18n keys để bổ sung tiếng Anh.
- Desktop landscape; mobile village/menus có portrait nếu phù hợp, action/chess/TCG landscape-first với responsive safe area; không ép xoay nếu có layout playable. Touch ≥44 CSS px/dp, keyboard focus, no hover-only, không dùng màu làm tín hiệu duy nhất. Font có đầy đủ dấu tiếng Việt; pixel font chỉ tiêu đề nếu dễ đọc.

## Inputs
PC WASD/arrows, J/left mouse attack, K/right mouse heavy, Space dash, Q/E skill, R ultimate, 1–4 switch, F interact, I inventory, M map, Esc pause. Mobile joystick + attack, heavy (hold hoặc riêng), dash, 2 skill, ultimate, party strip; tap-to-move chỉ exploration optional. Prevent scroll khi tương tác canvas, không chặn accessibility ngoài game. Input buffered có giới hạn; blur/tab hidden clear held keys. Gamepad optional.

## Content authoring
Mỗi quest: id/version, prerequisites, start NPC, objectives có type/target/count, branching flags, reward table, dialogue IDs, checkpoint, retry policy. Mỗi mode content: id, ruleVersion, asset bundles, unlock, reward config, tutorial, difficulty, seed. Localized text không hardcode vào renderer. Nội dung mới phải có test schema và asset provenance.


---

# 02 — Story Bible & Art Direction

## Lore
Vị Giới tồn tại nhờ Vạn Vị Chi Tâm, mỗi món ăn tạo từ ký ức sinh Vị Linh. Chi Tâm vỡ trong sự kiện Thất Vị; Lạc Linh là Vị Linh bị mất ký ức, không nhất thiết ác. Người Kết Vị cuối cùng và Lilia phục hồi các mảnh bằng chiến đấu, công thức và lựa chọn giúp NPC. Boss cuối là Thực Thể Vô Vị, kết quả của nền văn minh cổ cố lưu trữ ký ức bằng linh thạch và vô tình tước đi cảm xúc. Chủ đề: món ăn gắn với gia đình, chia sẻ, ký ức; không biến văn hóa vùng miền thành khuôn mẫu. Lilia biết một phần sự thật, tiết lộ qua từng chương; Dạ Vũ từng bảo vệ di tích, không mặc định là phản diện.

| Chương | Cảnh / nhiệm vụ chính | Boss / cơ chế | Unlock |
|---|---|---|---|
| Prologue Làng Khởi Vị | Lửa bếp, nhật thực, Chi Tâm vỡ; gặp Lilia, lấy rương, kết nối Hỏa Linh | Bù nhìn luyện tập | Adventure, collection, Soul Care cơ bản |
| I Rừng Nguyên Liệu | Tìm nguồn nước, cứu Diệp Nhi, thu hái thảo mộc, phục hồi công thức | Nấm Vương: spore zones, dây leo, giải trừ bằng món ăn | Cooking, Farming, Defense, Pinball, Village |
| II Hỏa Thành Cố Đô | Sửa van lò, tìm ký ức Bún Bò, thắp bếp thiêng | Bếp Trưởng Hỏa Diệm: arc/van lò/meteor | Boss Challenge, Restaurant, Arena |
| III Lam Giang Thủy Quốc | Làng nổi, cầu nước, câu cá, cứu Lam Vũ | Thủy Xà: dòng chảy, whirlpool, weak points | Fishing, TCG, Expedition |
| IV Bạch Tuyết Sơn | Đường băng, chỗ trú, giải lời nguyền lạnh | Băng Linh: freeze, spikes, break crystals | Auto Chess, Dojo, Băng |
| V Thiên Không Lôi Vực | Đảo nổi, cổng dẫn điện, sửa cầu | Lôi Thần: chain lightning, grounding | Racing, Match3, Treasure, Lôi |
| VI Dạ Vực Vô Vị | Hồi tưởng Dạ Vũ, lựa chọn giải nguyền | Kẻ Gác Nhật Thực: shadow zones, clone tells | Survival, Roguelike |
| VII Di Tích Vạn Vị | Khôi phục lõi, giải bí ẩn công nghệ linh thạch | Thực Thể Vô Vị: shield, warp, phase finale | Territory, Shooter, Linh |

Mỗi chương có 1 hub/subhub, 2–4 khu khám phá, 3–5 quest chính, 2–4 quest phụ, 2 enemy families + elite, boss 3 phase, recipe, ký ức và checkpoint. Đây là target nội dung, M3 chỉ yêu cầu prologue + I. Hai route hội thoại (thấu hiểu/kiên quyết) thay đổi dialogue/bond cosmetic, không khóa vĩnh viễn reward. Ending phục hồi Chi Tâm bằng ký ức món ăn; postgame mở challenge. Không bắt người chơi đọc lore để biết nút cần bấm.

## Art guide
- Pixel art top-down 3/4, 32px tile, 64/96px sprite frame, boss 128–256px; chọn sau golden sample. Base viewport thử 480×270 và 640×360, integer scale nếu vừa, letterbox hoặc responsive viewport, nearest-neighbor, không blur; UI có thể render riêng ở native resolution.
- Palette làng: kem #F4D9A0, gỗ #79543B, lá #49764B, đèn #EAA653. Hỏa cam đỏ, Thủy lam, Mộc xanh, Quang vàng trắng, Ảnh tím đồng, Băng cyan, Lôi tím sáng, Linh hồng ngọc. Mỗi hệ có silhouette/icon riêng, tránh chỉ phân biệt màu.
- Layer: terrain → decals/shadows → back FX → actors y-sort → front FX → canopy/foreground → light/weather → HUD. Camera follow smoothing có giới hạn, không subpixel jitter; map occlusion fade có kiểm soát. Ánh sáng động giới hạn budget. Night cycle local sim time; NPC schedule không chặn quest.
- Assets: terrain transitions, roofs, stalls, doors, bridges, fences, foliage, water, props, furniture, food icons, portraits, sprite atlas, enemy/boss tiles, menus, cursors, glyphs. Mỗi region có mood/palette/ambient/unique props. Không dùng emoji/shape placeholder cho build release. Reference image chỉ mood, không copy assets.
- Character sprite pipeline: đọc `.agents/skills/soul-of-meal-sprite/SKILL.md` và references; identity lock → pose sheet → individual transparent RGBA frames → strict validation → atlas + manifest → contact sheet + in-game review. Chỉ gọi art approved khi thực sự có review. Portrait anime HD được phép nhưng sprite phải thống nhất pixel style.
- Cinematic opening: campfire/candle → food table → eclipse → spirit flame extinguish → pixel dissolve → title → village wake. Skip và reduced motion không thay đổi flags; không flashing liên tục.
- Map authoring: tile layer, collision/object polygons, spawn/exit anchors, interactables, nav regions, lighting anchors, audio zones, quest triggers. Validate reachable exits, no overlap spawn walls; chunk/lazy load theo nhu cầu.


---

# 03 — Combat, character and animation specification

## Adventure action rules (proposed)
Party tối đa 4 Vị Linh, 1 active + 3 standby/assist. Người Kết Vị là protagonist narrative. 5 starter identities giữ ID gốc, tuyển dần qua story. Auto mode optional PvE sau M2. Sim fixed 30Hz, render independent 30/60FPS. Input command có tick/seq, dedup. Movement normalize vector, collision swept/axis slide; target assist chỉ khi player chọn. Skill uses authored shapes (circle/cone/line/projectile), authoritative coordinates and target filters. No hit from render callback.

State: idle → move → windup → active/release → recovery → idle; dash/parry/stagger/dead are gated interrupts. Attack input buffer 4 ticks; combo window 8 ticks near recovery; dash may cancel recovery only when configured. Death overrides all. Initial stamina 100; dash cost 25, invulnerability 5 ticks during 8-tick dash, cooldown 15 ticks; stamina regen 15/s after 0.7s delay. Parry window 4 ticks, only parryable attacks, consumes stamina 15, successful parry stagger 12 ticks. Tune via config. Telegraph dangerous boss ≥18 ticks, visual shape + icon + SFX. Damage base = max(1,floor(ATK*coefficient_bp/10000*100/(100+DEF))); crit seeded, then modifiers/shield/HP clamp. Preserve or explicitly version formula changes.

## Timeline example — Bún Bò
| Action | Windup / active / recovery ticks | Cost/cooldown | Shape / FX |
|---|---|---|---|
| Basic 1 | 5/2/6 | 0 | cone, sword-slash + hit-spark |
| Basic 2 | 5/2/7 | 0 | wider cone, double-slash |
| Basic 3 | 8/3/10 | 0 | heavy-cleave, ground-slam |
| Heavy | 12/3/12 | stamina 15 | blunt-hit, shield break |
| Skill 1 Hỏa Đao Trảm | 8/3/12 | CD 90 ticks | fireball/projectile + flame trail |
| Skill 2 Hỏa Luân | 10/3/15 | CD 150 | ring AoE, fire-ring, burning |
| Ultimate Hỏa Long | 14/32/26 | energy 100, CD 90 minimum | charge, dash, 2 slash hits, flame pillar, explosion, crit number |

Ultimate 72 ticks ~2.4s. Hit markers e.g. 24, 36, 46; sim schedules hits, retimes upstream animation to match. Hitstop 2–4 render frames (presentation only; no sim time or reward change). Energy +8 valid basic hit, +3 on hit received with per-tick caps; no energy from FX. Skill cancel refunds only if explicitly configured pre-release. Hit ID includes battle/attack/target/index, each at most once. Projectiles resolve by sim collision/range/expiry; no ghost hits on dead targets.

## Status / reaction
burn DoT 30 ticks, max 3; wet 90 ticks; slow strongest capped 40%; root blocks movement; stun blocks commands; freeze shorter boss cap; shield absorbs before HP capped 40%; heal-over-time same-caster refresh; taunt target override; curse, haste, poison, bleed, sleep, confusion, charm, petrify, rage optional content gates. Each has source, applicationId, expiry, magnitude, stack rule, immunities and FX lifecycle. Reactions: Fire+Wood burn AoE; Fire+Water vapor; Water+Ice freeze; Water+Lightning chain; Ice+Fire shatter; Wood+Water bloom; Light+Shadow eclipse; Arcane+Shadow void. Consume matching status, pair internal CD 30 ticks per target, cap chain hits 3, reaction cannot trigger itself; no recursive infinite loops. Use five existing elements in M2; add ice/lightning/arcane later under ADR.

## Characters
| Stable ID / name | Identity lock | Skill 1 / 2 / ultimate | FX motifs / role |
|---|---|---|---|
| chr_bunbo_holinh — Bún Bò Hỏa Linh | tóc đỏ cam, hỏa đao, gia vị, khăn đỏ | Hỏa Đao Trảm / Hỏa Luân / Hỏa Long Phá Thiên | fire, melee, fighter |
| chr_pho_lamvu — Phở Lam Vũ | tóc xanh bạc, lụa nước, hơi | Lam Giang / Thủy Ngục / Thiên Hà | water-orb, water-jet, whirlpool, mage |
| chr_goicuon_diepnhi — Gỏi Cuốn Diệp Nhi | tóc xanh, quạt lá, dây leo | Mộc Trói / Hồi Sinh Hoa / Vạn Mộc | leaf-storm, root-snare, healing-bloom, support |
| chr_banhbao_bachngoc — Bánh Bao Bạch Ngọc | trắng kem, mũ bếp, thìa, má hồng | Thánh Khiên / Chấn Địa / Quang Minh | divine-shield, hammer-smash, holy-pillar, tank |
| chr_caphe_davu — Cà Phê Dạ Vũ | tím đen, ánh đồng, motif cà phê | Dạ Ảnh / Hút Hồn / Vực Đêm | dash-strike, dagger-flurry, life-steal, black-hole, assassin |

Expansion roster: Bánh Mì Kim Phong (arcane ranger), Bánh Xèo Lôi Nhi (lightning fighter), Chè Tuyết Linh (ice mage), Bún Chả Viêm Tướng (fire tank), Cơm Tấm Thạch Vũ (wood guardian), Bánh Chưng Mộc Sơn, Trà Sen Thanh Vũ, Xôi Ngũ Sắc, Nem Rán Xích Ảnh, Mì Quảng Hoàng Linh, Bánh Tráng Hắc Vũ, Chè Trôi Nước. 17 total initial roadmap, 30+ long-term. No same moveset clone; each requires role/weakness, unique skill shape, story, recipe, usage in ≥2 modes.

## Forms / sprite contract
T1 Mầm Vị (small spirit) → T2 Thành Linh (base playable) → T3 Thức Tỉnh (skill/passive/weapon change) → T4 Thần Vị (endgame quest). M3 one approved T1→T2 golden sample, expansion forms staged, avoid 4x art scope at start. No paid pulls. Character ID stable, formId separate; portrait, sprite, sockets, loadout, unlock flags.

Mandatory clips: idle 6–8, walk 6–8, run 8, dash 4–6, attack1/2 6–8, attack3 8–10, heavy 8–12, skill1/2 8–12, ultimate 12–24, parry 4–6, hit 3–5, death 6–10, victory 6–10, interact 4–6, spawn 6–10 frames (targets). 4 cardinal directions or mirror side where identity permits; never flip asymmetric text. JSON clip id, frame IDs/durations, pivot foot, hand/weapon/head sockets, loop, hit markers (visual reference only), interrupt priority. Sprite art independent of stock actor. Atlas page ≤2048, padding and no bleeding. Death must release attached FX.

## Boss / enemies
Nấm Lạc Vị (melee pursuit with tell), Tiêu Tinh (ranged cone, reposition), Nấm Vương (spores/dash/vines), Bếp Trưởng (pan arc, destroy 2 stoves to interrupt, fire hazard at low HP). Phase thresholds 70/30%, ordered one-time transitions; if one hit crosses both, handle defined sequence without duplicate. Boss tells have actual collision zones, avoidable; checkpoints/retry reset arena but not duplicate reward. AI states idle/patrol/aggro/chase/windup/attack/recover/retreat/dead; deterministic target ties stable ID, bounded path updates, no overlap through walls.


---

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


---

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


---

# 06 — Technical architecture and migration

## Stack and boundaries
Prefer Phaser + Vite + TypeScript after WebGL benchmark; compare PixiJS and existing Canvas baseline, optional Godot Web only if migration justified. Existing nested `client/` unchanged; create `client-v4/` under package root, choose monorepo only if ADR justifies. Pin package versions/lockfile, no runtime CDN dependencies. Keep V3 runnable via existing server. Avoid introducing a backend for local MVP.

```
client-v4/src/
  core/{clock,commands,eventBus,modeRegistry,save,reward,content,seededRng}
  rules/{combat,quests,progression,inventory,tcg,chess,defense,...}
  scenes/{boot,title,village,adventure,modeLobby,result}
  modes/<mode-id>/{rules,scene,content,tests}
  render/{actorViews,animationDirector,spriteAtlas,pixelFxBridge,camera,lighting}
  audio/{audioDirector,buses,manifest}
  input/{keyboard,touch,bindings}
  ui/{hud,menus,dialogue,accessibility,i18n}
  dev/{fxStudio,combatArena,debugOverlay}
  content/{characters,skills,maps,quests,recipes,modes,fx,loot}
  tests/{unit,contract,integration,e2e,performance}
```
Pure rules no DOM/Phaser/audio/localStorage; dependency injection for clock/RNG/storage. Sim fixed 30Hz, accumulator clamp/catch-up bounded, interpolation renderer; Pinball physics isolated 60Hz+; TCG action sequence not realtime. Input commands validated by phase/resources. UI never mutates sim state. Event bus subscribe once, dispose on scene exit, dedup by eventId. No window global mirrored event double listeners. Actor instance ID separate from character ID and form ID; no ID inferred by string hacks. Event logs versioned and bounded.

## Contracts (implement schema validation)
```
ModeDefinition { id, version, unlock, bundleIds, create(seed, snapshot?), validate(command,state), step(state,ticks), result(state), dispose() }
Command { id, attemptId, tick?, actionSeq?, type, actorId?, payload }
GameEvent { eventId, attemptId, modeId, rulesVersion, seq, tick?, actionSeq?, type, sourceId?, targetId?, payload }
ActorView { instanceId, characterId, formId, position:{x,y}, facing, clip, sockets, alive }
Ability { id, version, cost, cooldownTicks, windupTicks, activeTicks, recoveryTicks, hitMarkers, shape, targeting, effects, fxCues, cancelPolicy }
FxCue { effectId, trigger, anchor, layer, paletteId, durationScale, priority, maxInstances, reducedMotionFallback }
Attempt { id, modeId, seed, contentVersion, rulesVersion, state, status, resultHash }
```
Events include move_started/stopped, cast_started (with planned hit ticks), projectile_spawned/moved/expired, hit_resolved (unique hitId, hpDelta, crit, position), status_applied/expired, actor_spawned/died, boss_telegraph/phase_changed, quest_started/completed, reward_granted, mode_started/finished, card_played/trap_revealed/priority_changed, chess_unit_placed/merged/combat_started/finished. Existing V3 names translated by adapter; no fake windup retroactively. Replay records seed, content/rules versions, ordered commands and hash of canonical state/event log; avoid Date.now/Math.random in rules.

## Save migration
Legacy key `soul-of-meal.save.v2`; read-only backup, create new `soul-of-meal.save.v3` envelope; do not delete old. Map roster IDs, gold/essence/XP, settings, quest completion flags and claimed rewards; legacy in-flight combat/TCG/Chess archive as historical state, return player to safe hub with clear migration note, do not claim unearned rewards. Migration deterministic/idempotent; schema validate, preserve unknown fields in legacy archive; if corrupt recover backup or show export/reset choice. New save has schemaVersion/contentVersion/revision/profile/collection/inventory/quest/village/modes/attempts/ledger/settings. Test clean save, v2 complete/partial/corrupt, repeated migration, quota and reload. No cloud unless separately authorized.

## Asset and rendering pipeline
Manifest id/hash/version/type/URL/size/license/author/approval; bundles core, village, forest, character, mode. Lazy preload on route; progress reflects bytes/tasks; missing required art blocks production, debug fallback allowed. Texture atlas max2048; nearest filter; release textures/sounds/listeners/timers/FX per scene. Dynamic effect buffers bounded and pooled, use GPU texture upload only where needed. Audio sample bus mix, unlock autoplay on user gesture, pause when hidden; licensed original or CC0/appropriate licenses, preserve attribution and font glyph coverage.

## Deployment
Vite build with hashed assets, relative/base URL correct for host, staging static preview, no secrets. PWA only after asset cache versioning, atomic update, offline route fallback, recover save, user update prompt outside battles. CI lint/typecheck/unit/e2e/build/license manifest; GitHub branch and PR, no destructive migration. Rollback via previous build and v2 backup; never assume old client can read new schema. Local-only user data; no telemetry by default.


---

# 07 — PixelFX integration specification

Upstream pinned 0.3.1 / `5294518ce7c72e48b6100a744596e0acf57f2826`. 244 effects / 21 categories per catalog. The accompanying JSON maps every known effect ID to proposed usage; it is not evidence of runtime integration. Verify actual checkout IDs against JSON, fail CI on mismatch. Review upstream `skills/pixelfx/SKILL.md`, `docs/AUTHORING.md`, `src/core/fx.js`, `act.js`, `rig.js` and exports. Do not ship gallery font PatchPixel-Regular.woff2 (all rights reserved). Keep MIT LICENSE and NOTICE including Hugo Duprez and Hollow Crown attribution. Audit per-effect headers, any newly added assets and third-party font/audio licenses.

## Integration steps
1. Install pinned commit via npm git dependency or vendored minimal code with license; record exact SHA and lockfile. If network unavailable use documented blocker, don't silently download another version.
2. Registry generated from `src/fx/index.js` or actual catalog, typed IDs and category metadata. Load per category/mode via lazy import, not all into initial game bundle. `usage-map` has proposed location for every ID, owner ticket and status planned. CI compare exact set and 244 count for pinned commit. New upstream version via separate ADR.
3. Implement `PixelFxBridge.spawn(effectId, opts)`, update, draw back/front, stop, done/dispose. Upstream `createFx` uses seconds and color/light buffers; verify `composite` transparent blending in chosen engine. Anchor positions world→camera→pixel, flip/angle/palette/seed/light options, scale by logical pixels. Maintain layer separation, test behind/in front of actual sprite, correct premultiply alpha. Do not add actor or target from sample accidentally.
4. Use `act` metadata / `meta.pixelfx.act` for pose, windup/recovery/hits. `createAct` can include stock body/target; omit them where supported, use effect-only export and own character animation. Body-bound effects must be redrawn/masked for Soul of Meal sprites; no dummy pixels in release. Timeline from sim hit markers, upstream times retimed; do not set sim damage from `act.hits`, canvas callback or animation frame.
5. Hybrid: bake high-frequency one-shots/projectiles/impacts to transparent atlas with pivot/frame durations; live procedural for environment, flexible beams/palettes and selected ultimate; profile CPU compositing and texture upload. Separate back/front when necessary; verify exports don't flatten layers incorrectly. Status loops track actor ID, stop on expire/death/scene exit; projectile uses sim trajectory; visual may lag but no hit duplication.
6. Render budget provisional: Low 12 active transient FX + 8 ambient, High 32 + 16; critical telegraphs always protected, cosmetic drops/coalescing first. No full-screen buffer per effect unless profiled. Pool surfaces, cull offscreen, cap dt, prevent spawn storms. Reduced motion replaces shakes/flashes with static markers/fades, no game-state change; avoid repeated high-contrast flashes. Audio cues not included in PixelFX.

## Upstream tools (run from pinned checkout after verify)
```
node tools/check.mjs
node tools/render.mjs ice/frost-nova --sheet
node tools/sheets.mjs
node tools/act.mjs moves/sword-combo --sheet
```
Last command includes character and target; use for reference only unless custom actor validated. `tools/render.mjs --sheet` emits PNG and Aseprite-style JSON; inspect per-effect pivot/loop/fps. Export offline build step, not per player at runtime. Do not assume all effects equal duration (fireball throw >6s; retime for action). Verify CLI args against upstream help.

## FX Studio /dev/fx-studio (dev-only)
Search all 244 IDs, filter category/loop/actor, preview actual library (not fake shapes), frame stepping/scrub/pause, speed 0.25–2x, flip/angle/scale/palette/light/seed, pivot/socket overlay, actor/target toggles, low/high/reduced motion, layer view, composition timeline, FPS/cpu/active count, export recipe JSON and PNG atlas via tool. Show license source and usage status. Test each effect smoke renders finite pixels, one-shot ends, loops stop, no exception on scene disposal; visual review contact sheets and golden sample. Do not claim 244 integrated merely because registry loads.

## Mapping acceptance
100% registered + previewed at M1; usage status `planned|adapted|integrated|verified|deferred` per ID; 100% reviewed by M10, no need to force unsuitable effects into gameplay; deferred requires rationale and owner. Modern/sci-fi/gun-shaped effects re-theme as magical artifacts, not literal firearms; nuke effect rework as stylized magical implosion/finale, avoid screen flash. Separate upstream source, adapted palette and original derivatives with provenance. Keep effect IDs stable across V4 modes.


---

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


---

# 09 — QA, performance and release gates

## Baseline commands (from nested package root)
```
python scripts/validate_package.py .
python -m unittest discover -s tests -v
node --test client/tests/*.test.js
python3 -m http.server 4173 --directory .
```
Open `/client/`; record actual results before change. For V4 add `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:e2e`, `npm run build` or document equivalent commands. No claim pass unless executed. Strict sprite validation per existing skill for available approved frames. Use fixture seeds and screenshot goldens; do not snapshot unstable timestamp.

## Gates
| ID | Gate | Evidence |
|---|---|---|
| G0 | baseline V3 verified or documented blocker, branch safe | git SHA/status, commands/results, ADRs, V3 run |
| G1 | 244 exact FX IDs, actual preview, lifecycle | catalog diff, smoke report, contact sheets, golden overlay |
| G2 | playable combat arena, 5 starter identities with reviewed assets or explicit partial | recorded combo/dash/parry/boss tell, hit dedup and replay tests |
| G3 | prologue + chapter I end-to-end | new save → boss → recipe → recruitment → reload, no softlock |
| G4 | TD + Pinball full loops | win/loss, pause/retry, score/reward receipts and mobile input |
| G5 | cozy progression loops | atomic cook/harvest/catch/order settlement, clock tests |
| G6 | challenge modes | deterministic seeds, partial reward, spawn budget |
| G7 | strategy | 100 bot matches TCG and Chess, no illegal actions, replay hashes |
| G8 | arcade/hub modes | each full loop and unlock path, tests in 04 |
| G9 | expanded campaign/territory | chapter gates, roster/asset review, no broken save |
| G10 | performance/security/licensing/accessibility | measured device matrix, offline/PWA, release build, licenses |
| G11 | release | staged smoke, rollback tested, release notes |

## Benchmark protocol
Compare identical golden scene across Canvas2D, Phaser WebGL, PixiJS WebGL: same resolution, 5 actors, 12 NPCs, 2 complex FX, weather, camera pan, UI; stress 20 actors/32 FX and survival spawn. Run warmup30s + 3×60s per target; record browser/device/OS/build/quality, median FPS, p95 frame time, main-thread script, peak memory, texture uploads, bundle transfer/load. Targets (not measured): High median≥60 or refresh cap, p95≤20ms; Low median≥30 p95≤40ms. Three device classes: low/mid Android, iPhone Safari (e.g. iPhone 14 Pro class), desktop integrated GPU. If unavailable label unmeasured, not pass. Check 20 scene switches memory stabilizes, no listener/FX/audio leaks. Provisional initial compressed assets ≤5MB, first playable village ≤10s on throttled 10Mbps; tune with evidence, lazy regions. Low quality reduces decorative FX not game tells.

## Cross-cutting test matrix
- Determinism: same seed/commands at 30/60/render skip yield same sim hash; replay version mismatch handled. Duplicate event delivery, cast interrupted, dead target, simultaneous deaths, reaction loops bounded.
- Economy: nonnegative balances, caps, concurrent duplicate claim/reload, save quota/failure/rollback, no progression loss on v2 migration, offline clock backwards/forward cap. Recipe reserve/commit/cancel; no random loot from UI.
- UI: keyboard only, touch multi-input, resize/rotate, safe area, focus and readable Vietnamese, reduced motion and flash, mute/autoplay, no pointer trapping, no clipping HUD on small screens. No placeholder in release path.
- Mode tests: individual tests in 04; playthrough start/win/loss/pause/retry/exit, locked mode reason, unlock, no orphan timers, back button. No unsupported mode appears as playable.
- Security: sanitize user text, avoid inline untrusted HTML, no keys/secrets, dependency audit, CSP compatible build, no external asset hotlink, no hidden TCG identity in opponent projection. Local saves not secure against tampering.
- Art/audio: frame identity/pivot/alpha, no jitter, correct front/back, no stock actor, audio cues sync and no clipping; per-asset license/author/attribution recorded, Patch font excluded.

## Definition of done
Ticket DONE only with implemented files, tests executed or documented reason with status PARTIAL/BLOCKED, visual evidence for visual work, acceptance results, no unrelated regressions, docs/ADR/handoff updated. Never report all 22 complete based on scaffold. Release requires every intended included mode gate passed; future modes explicitly disabled/marked coming later. No dates or completion promises without evidence.


---

# 10 — Handoff / execution log

Initial state: plan authored, no source code changes, no tests or benchmark executed. Baseline audit commit `c4918c2499429991980698eb5c70b61788db7274` (verify HEAD before work). Next ticket M0-01. All backlog entries TODO. Keep append-only session records below; update current status only with evidence.

## Current state
- Branch: not created by this pack
- Last verified commit: audit SHA above, not runtime-tested
- Current milestone: M0
- Active ticket: M0-01
- Known blockers: no measured renderer/device benchmark, approved art not verified, V4 ADRs proposed; no upstream runtime integration yet.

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


---

# 11 — V4 proposed decision register

V3 register D-001–D-017 approved as prototype baseline. New requests support remake design but not explicit approval of every numerical or technical choice. Mark PROPOSED until owner confirms; record approver/date/evidence, impact, rollback. Codex can implement reversible prototypes in separate branch under these assumptions; irreversible migration, real money, online deployment require separate authority.

| ADR | Proposal | V3 relation | Gate |
|---|---|---|---|
| V4-001 | 22-mode shared hub, Adventure narrative | extends D-017 | playtest M3/M4 |
| V4-002 | action combat, active1 + standby3, auto optional | supersedes D-005 if approved | M2 playtest |
| V4-003 | Phaser/Vite/TS candidate, WebGL after benchmark | preserves D-001 | G0 |
| V4-004 | PixelFX pinned hybrid, 244 registry | extends D-002/014 | G1/license |
| V4-005 | 4 forms, 5→8 elements, 30+ long-term | extends D-017 | scope/art/balance |
| V4-006 | local save v3, atomic rewards, backup | extends D-003 | migration tests |
| V4-007 | no monetized gacha / paid random rewards | preserves D-011 | legal QA |
| V4-008 | TCG existing baseline, expanded effect grammar | preserves D-007/008 | G7 |
| V4-009 | Auto Chess finite pool, full bot tournament | extends D-009/010 | G7 |
| V4-010 | independent mode stats, shared cosmetics/rewards | preserves invariant | economy sim |
| V4-011 | local PvE only, no cloud/PvP until separate approval | preserves D-004 | release scope |
| V4-012 | audio sample buses, reduced motion, mobile safe areas | preserves D-012/013/015/016 | G10 |
| V4-013 | pinball no wagering; unlimited practice, capped rewards | new | G4/economy |
| V4-014 | PWA offline versioned cache only after stability | extends D-003 | G10 |

For each ADR create record context, alternatives, selected option, tradeoffs, compatibility, proof, rollback, approval status. Never overwrite V3 decision documents.


---

## PixelFX usage map (all 244 effects)
| Effect ID | Proposed usage | Context |
|---|---|---|
| `moves/arrow-shot` | archer cast | adventure |
| `moves/dash-strike` | Dạ Vũ dash | adventure |
| `moves/earth-stomp` | forest boss | adventure |
| `moves/fireball-throw` | Hỏa Linh ranged cast | adventure |
| `moves/ground-pound` | Bạch Ngọc slam | adventure |
| `moves/holy-smite` | light champion | adventure |
| `moves/ice-lance-throw` | ice awakened cast | adventure |
| `moves/lightning-call` | storm boss | adventure |
| `moves/meteor-call` | Hỏa boss ultimate | adventure |
| `moves/pistol-shots` | magitech shooter redesign | arcade-shooter |
| `moves/rocket-launcher` | magitech siege redesign | adventure |
| `moves/sword-combo` | Hỏa Linh three-hit combo | adventure |
| `fire/brazier` | temple prop | adventure |
| `fire/campfire` | village campsite | adventure |
| `fire/candle` | restaurant table | adventure |
| `fire/fire-breath` | fire beast cone | adventure |
| `fire/fire-ring` | Hỏa Luân | adventure |
| `fire/fire-tornado` | fire dungeon hazard | adventure |
| `fire/fireball` | projectile | adventure |
| `fire/flame-pillar` | Hỏa ultimate | adventure |
| `fire/flamethrower` | steam forge magical jet | adventure |
| `fire/meteor` | boss telegraph impact | adventure |
| `fire/spirit-flame` | memory spirit | adventure |
| `fire/torch` | dungeon light | adventure |
| `explosions/barrel-explosion` | breakable spice barrel | adventure |
| `explosions/big-explosion` | boss finisher | adventure |
| `explosions/cartoon-pow` | arcade hit | adventure |
| `explosions/dirt-explosion` | treasure dig | treasure-hunt |
| `explosions/firework-burst` | festival reward | festival |
| `explosions/firework-rocket` | festival launch | festival |
| `explosions/grenade` | spice orb redesign | adventure |
| `explosions/implosion` | void collapse | adventure |
| `explosions/nuke` | stylized final core burst redesign | adventure |
| `explosions/plasma-explosion` | magitech reaction | adventure |
| `explosions/small-explosion` | breakable crate | adventure |
| `explosions/smoke-bomb` | vapor reaction | adventure |
| `water/bubbles` | cooking pot | cooking |
| `water/drip` | cave ambience | adventure |
| `water/fountain` | village square | adventure |
| `water/geyser` | water dungeon trap | adventure |
| `water/rain-splash` | rain puddles | adventure |
| `water/ripples` | fishing | fishing |
| `water/splash` | fish catch | fishing |
| `water/water-jet` | Lam Vũ skill | adventure |
| `water/water-orb` | Lam Vũ basic | adventure |
| `water/waterfall` | forest map | adventure |
| `water/wave-crash` | Lam Vũ ultimate | adventure |
| `water/whirlpool` | water boss | adventure |
| `ice/blizzard-vortex` | snow boss | adventure |
| `ice/freeze` | frozen body adaptation | adventure |
| `ice/frost-breath` | ice beast | adventure |
| `ice/frost-nova` | ice mage AoE | adventure |
| `ice/ice-crystal` | ice puzzle | adventure |
| `ice/ice-lance` | ice projectile | adventure |
| `ice/ice-shatter` | reaction | adventure |
| `ice/ice-spikes` | ice trap | adventure |
| `ice/icicle-fall` | cave hazard | adventure |
| `ice/snowflake-burst` | snow celebration | adventure |
| `lightning/ball-lightning` | storm projectile | adventure |
| `lightning/chain-lightning` | wet reaction | adventure |
| `lightning/charge-up` | Lôi cast | adventure |
| `lightning/electrified` | status body adaptation | adventure |
| `lightning/lightning-strike` | storm boss | adventure |
| `lightning/spark-arc` | magitech bridge | adventure |
| `lightning/storm-cloud` | weather hazard | adventure |
| `lightning/plasma-ball` | arcane lamp | adventure |
| `lightning/tesla-coil` | retheme spirit conductor | adventure |
| `lightning/thunderclap` | Lôi AoE | adventure |
| `lightning/zap-hit` | contact | adventure |
| `scifi/emp-blast` | magic core disruption | adventure |
| `scifi/energy-core` | ancient relic | treasure-hunt |
| `scifi/force-field` | boss shield | adventure |
| `scifi/glitch` | corrupted memory body adaptation | adventure |
| `scifi/hologram` | memory projection | adventure |
| `scifi/jetpack` | spirit propulsion redesign | adventure |
| `scifi/laser-grid` | ruin trap | adventure |
| `scifi/scanner` | treasure detector | treasure-hunt |
| `scifi/teleporter-pad` | fast travel | adventure |
| `scifi/tractor-beam` | loot magnet | adventure |
| `scifi/warp-in` | ruin enemy spawn | adventure |
| `scifi/warp-out` | ruin exit | adventure |
| `melee/claw-swipe` | beast attack | adventure |
| `melee/dagger-flurry` | Dạ Vũ combo | adventure |
| `melee/double-slash` | Hỏa combo | adventure |
| `melee/hammer-smash` | Bạch Ngọc | adventure |
| `melee/heavy-cleave` | Hỏa heavy | adventure |
| `melee/scythe-reap` | harvest guardian | adventure |
| `melee/spear-sweep` | guard enemy | adventure |
| `melee/spin-slash` | fire fighter | adventure |
| `melee/sword-slash` | Hỏa basic | adventure |
| `melee/thrust` | spear unit | adventure |
| `melee/uppercut` | arena fighter | adventure |
| `melee/whip-crack` | vine weapon | adventure |
| `impacts/blunt-hit` | heavy contact | adventure |
| `impacts/bullet-impact` | magic shooter impact | arcade-shooter |
| `impacts/crit-hit` | critical contact | adventure |
| `impacts/ground-slam` | heavy AoE | adventure |
| `impacts/heavy-landing` | racing jump | racing |
| `impacts/hit-flash` | actor hit adaptation | adventure |
| `impacts/hit-spark` | basic hit | adventure |
| `impacts/impact-frame` | boss impact reduced flash | adventure |
| `impacts/parry` | perfect parry | adventure |
| `impacts/ricochet` | pinball | pinball |
| `impacts/shield-block` | guardian block | adventure |
| `projectiles/arrow` | archer | adventure |
| `projectiles/bullet-tracer` | magic tracer redesign | adventure |
| `projectiles/cannonball` | spirit siege orb | adventure |
| `projectiles/energy-disc` | arcane attack | adventure |
| `projectiles/flare` | expedition marker | adventure |
| `projectiles/homing-missile` | magic seeking orb redesign | adventure |
| `projectiles/laser-bolt` | ruin beam | adventure |
| `projectiles/magic-missile` | mage | adventure |
| `projectiles/muzzle-pistol` | magic wand release redesign | adventure |
| `projectiles/muzzle-shotgun` | multi-spell release redesign | adventure |
| `projectiles/muzzle-smg` | rapid spell release redesign | adventure |
| `projectiles/plasma-shot` | ruin shooter | arcade-shooter |
| `projectiles/rocket` | magical comet redesign | adventure |
| `spawn/coin-drop` | enemy loot | adventure |
| `spawn/disintegrate` | corrupted enemy death | adventure |
| `spawn/dissolve-burn` | fire death adaptation | adventure |
| `spawn/egg-hatch` | Mầm Vị hatch | adventure |
| `spawn/poof` | building placement | adventure |
| `spawn/respawn-beam` | checkpoint | adventure |
| `spawn/shatter-death` | ice enemy death | adventure |
| `spawn/soul-rise` | memory restored | adventure |
| `spawn/spawn-portal` | enemy summon | adventure |
| `spawn/summon-rise` | TCG summon | tcg |
| `arcane/arcane-beam` | ancient caster | adventure |
| `arcane/arcane-missiles` | arcane mage | adventure |
| `arcane/arcane-orb` | relic | treasure-hunt |
| `arcane/blink-in` | Dạ Vũ enter | adventure |
| `arcane/blink-out` | Dạ Vũ leave | adventure |
| `arcane/magic-circle-cast` | TCG spell | tcg |
| `arcane/mana-burst` | mana overflow cue | adventure |
| `arcane/portal` | map transition | adventure |
| `arcane/rune-circle` | ritual | adventure |
| `arcane/spell-charge` | ultimate charge | adventure |
| `arcane/star-fall` | arcane ultimate | adventure |
| `arcane/time-stop` | visual ritual only | adventure |
| `holy/blessing` | bond reward | adventure |
| `holy/divine-shield` | Bạch Ngọc | adventure |
| `holy/feather-burst` | light awakening | adventure |
| `holy/halo` | healing buff | adventure |
| `holy/heal-aoe` | party heal | adventure |
| `holy/heal` | single heal | adventure |
| `holy/holy-pillar` | guardian ultimate | adventure |
| `holy/resurrection` | revive spell | adventure |
| `holy/smite` | light attack | adventure |
| `holy/sunburst` | light reaction | adventure |
| `shadow/black-hole` | Dạ Vũ ultimate | adventure |
| `shadow/curse` | boss debuff | adventure |
| `shadow/dark-explosion` | shadow AoE | adventure |
| `shadow/eclipse` | prologue | adventure |
| `shadow/grasping-hands` | shadow root | adventure |
| `shadow/hex-sigil` | trap | adventure |
| `shadow/life-steal` | Dạ skill | adventure |
| `shadow/necro-skulls` | shadow enemy | adventure |
| `shadow/shadow-flames` | corrupted prop | adventure |
| `shadow/shadow-tendrils` | shadow boss | adventure |
| `shadow/soul-drain` | memory antagonist | adventure |
| `shadow/void-orb` | void reaction | adventure |
| `status/bleeding` | bleed indicator | shared-combat |
| `status/burning` | burn | shared-combat |
| `status/charmed` | bond or charm | shared-combat |
| `status/confused` | confusion | shared-combat |
| `status/cursed` | curse | shared-combat |
| `status/frozen` | freeze | shared-combat |
| `status/haste` | speed | shared-combat |
| `status/petrified` | stone | shared-combat |
| `status/poisoned` | poison | shared-combat |
| `status/rage` | rage | shared-combat |
| `status/sleep` | sleep | shared-combat |
| `status/slowed` | slow | shared-combat |
| `status/stunned` | stun | shared-combat |
| `nature/acid-splash` | forest hazard | adventure |
| `nature/boulder` | earth projectile | adventure |
| `nature/earth-spike` | earth boss | adventure |
| `nature/healing-bloom` | Diệp Nhi heal | adventure |
| `nature/leaf-storm` | Diệp Nhi skill | adventure |
| `nature/poison-cloud` | forest hazard | adventure |
| `nature/quake` | earth boss | adventure |
| `nature/root-snare` | Diệp Nhi root | adventure |
| `nature/spore-burst` | Nấm Vương | adventure |
| `nature/thorns` | forest trap | adventure |
| `nature/tornado` | sky hazard | adventure |
| `nature/toxic-puddle` | poison zone | adventure |
| `nature/vine-whip` | wood attack | adventure |
| `weather/aurora` | snow sky | world |
| `weather/blizzard` | snow map | world |
| `weather/cherry-blossoms` | village festival | festival |
| `weather/clouds` | sky layer | world |
| `weather/falling-leaves` | forest | world |
| `weather/fireflies` | night village | world |
| `weather/fog` | forest dawn | world |
| `weather/god-rays` | forest shafts | world |
| `weather/rain` | rain cycle | world |
| `weather/shooting-stars` | night sky | world |
| `weather/snow` | snow weather | world |
| `weather/storm` | storm map | world |
| `ui/achievement` | achievement | shared |
| `ui/coin-collect` | reward | shared |
| `ui/combo-counter` | combat pinball | pinball |
| `ui/confetti` | festival victory | festival |
| `ui/countdown` | wave/race | shared |
| `ui/crit-number` | critical | shared |
| `ui/damage-number` | damage | shared |
| `ui/exclamation` | NPC alert | shared |
| `ui/health-bar-hit` | HUD damage | shared |
| `ui/heart-lost` | gate damage | shared |
| `ui/level-up` | XP milestone | shared |
| `ui/quest-complete` | quest reward | shared |
| `pickups/chest-open` | treasure | treasure-hunt |
| `pickups/coin-spin` | gold | shared |
| `pickups/collect-burst` | pickup | shared |
| `pickups/crystal-shard` | craft material | shared |
| `pickups/gem-spin` | relic | treasure-hunt |
| `pickups/heart-pickup` | heal | shared |
| `pickups/key-glint` | dungeon key | shared |
| `pickups/loot-beam` | rare reward | shared |
| `pickups/potion` | consumable | shared |
| `pickups/power-star` | arcade boost | shared |
| `pickups/xp-orb` | survival XP | survival |
| `transitions/blinds` | menu | shared |
| `transitions/burn-away` | fire region | shared |
| `transitions/crt-off` | magitech shutdown | shared |
| `transitions/diamond-wipe` | mode entry | shared |
| `transitions/glitch-wipe` | ruin memory | shared |
| `transitions/iris` | dialogue transition | shared |
| `transitions/pixel-dissolve` | prologue | shared |
| `transitions/shatter-wipe` | ice map | shared |
| `transitions/slash-wipe` | battle intro | shared |
| `transitions/star-iris` | festival result | festival |
| `critters/bat` | cave | world |
| `critters/bird` | village | world |
| `critters/butterfly` | forest | world |
| `critters/eyeball` | shadow enemy | world |
| `critters/fish-school` | fishing | fishing |
| `critters/flying-skull` | shadow enemy | world |
| `critters/frog` | pond | world |
| `critters/ghost` | ruins | world |
| `critters/jellyfish` | water region | world |
| `critters/slime` | forest enemy | world |
| `critters/snake` | water enemy | world |
| `critters/wisp` | memory guide | world |
