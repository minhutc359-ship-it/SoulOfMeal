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
