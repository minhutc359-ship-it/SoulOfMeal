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
