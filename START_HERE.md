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

## Execution update — read first
Read `docs/v4/00_BASELINE_RECONCILIATION.md` before starting. Production main has advanced since the original master audit. Work on the isolated remake branch; individual documents and live backlog/handoff govern execution, not the combined snapshot.
