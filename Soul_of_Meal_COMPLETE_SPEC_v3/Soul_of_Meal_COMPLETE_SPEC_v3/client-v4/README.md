# Soul of Meal V4

## Chơi bản kết hợp trên máy

Dùng Node.js 24. Từ thư mục `client-v4`, cài hai bộ phụ thuộc rồi chạy bản kết hợp.

```sh
npm --prefix ../client ci --include=dev
npm ci --include=dev
npm run play
```

Mở [Soul of Meal](http://127.0.0.1:4174/). Lệnh `play` xây dựng cả hai client và khởi chạy Vite Preview ở máy cục bộ. Lệnh `dev` bên dưới dùng cho riêng phần V4. Nếu chỉ cần tệp tĩnh, chạy `npm run build:preview` và giữ nguyên toàn bộ thư mục `dist`, bao gồm `dist/strategy`.

- **Tháp Linh Hồn** là hành trình chính. Nhấn A/D để đi, Space nhảy, J đánh, K né, E tương tác, B mở Linh Ấn. Mở Thư nhà và chọn đặt bát hoặc treo chuông. Mỗi 10 tầng, một lá thư mới phản hồi lựa chọn đã lưu. Sau lá thư thứ 11 ở tầng 100, hành trình vô tận vẫn tiếp tục.
- **Auto Chess** cho phép kéo quân từ chợ, băng ghế hoặc ô khác. Chọn Chiến đấu hoặc đợi đồng hồ chạy hết. Bàn cờ và các quân đã đặt vẫn ở nguyên khi giao tranh bắt đầu. Tạm dừng, tua 2× hoặc xem lại kết quả đã lưu. Xem lại không cấp thêm vàng hay vật phẩm.
- **Làng Ẩm Thực** mở ngoại truyện và giữ tiến độ cũ. Chọn biển tên để đi tới nhân vật hoặc công trình. Khi ở gần, chạm lại để tương tác.
- **Võ đường** cho phép thử tuyệt kỹ ngay. Bấm 1–4 để đổi thành viên. Nút Tự đánh chỉ đánh thường khi đứng yên và có mục tiêu trong tầm nhìn. Trong trận, kéo nút kỹ năng để ngắm. Dấu ! báo đòn có thể đỡ. Vòng đỏ báo đòn cần né.
- **Âm thanh → RPG cầm tay** bật tám bản nhạc mới, kèm tiếng xác nhận và hiệu ứng nguyên tố. Chọn một cảnh để nghe thử. Đóng cửa sổ để trở lại nhạc sảnh. Nhạc gốc là mặc định.
- **Nhiệm vụ** trong bản kết hợp có chín mốc nhận vàng một lần. Mức thưởng và 100 năng lượng lúc vào Võ đường đang thử nghiệm (PROPOSED).
- **TCG** và **Triệu hồi** có lối vào riêng. Đấu thẻ, cờ và triệu hồi dùng hồ sơ khách của client cũ. Một số mốc chuyển sang V4 dưới dạng nhiệm vụ. Không có đồng bộ tài khoản hoặc PvP trực tuyến trong gói thử.

Tài nguyên mới được ghi trong [TowerCourt.md](licenses/TowerCourt.md) và [Feast.md](licenses/Feast.md). Các bản nhạc đã có sẵn trong `src/music`. Có thể dựng lại bằng `python tools/handheld_score.py` khi có NumPy, SciPy và ffmpeg.

This client opens a local V4 profile, imports a V3.2 guest profile when both builds share an origin, and recovers the last valid V4 envelope.

- **Làng Ẩm Thực** starts in Làng Khởi Vị. Talk to Lilia, open the chest, follow clues into Rừng Nguyên Liệu and defeat Nấm Vương. Bring the recipe back to the village kitchen and complete the chapter with Diệp Nhi.
- **Luyện tập** opens the action arena. Use WASD, arrow keys or the direction pad to move. J/K attack, Q/E use skills, R uses the ultimate, Space dodges, L parries and 1–4 switches spirits.
- **Lễ hội** offers five-wave village defense and three-ball Pinball Hỏa Linh. Practice is available from a new profile. Rewarded runs open after Chapter I and have a three-per-day cap per game.

- **Sinh hoạt làng** gives access to the garden, five-recipe kitchen, fishing, shared bag and gear. Finish Chapter I to open the restaurant and Suối Diệp. Cooked dishes can fill orders or prepare a boost for the next forest fight.

## Run locally

From this directory with Node 24:

```sh
npm ci
npm run dev
```

Open [the V4 title](http://127.0.0.1:4174/) or [FX Studio](http://127.0.0.1:4174/dev/fx-studio/). The studio previews the 244 pinned PixelFX effects, supports layer selection, frame stepping and timeline composition, and exports transparent PNG atlases. Choose **Tải atlas PNG**, then **Tải JSON** to export its frame regions and timings. The studio's actor mask uses an existing Bún Bò pose pending art review.

The V3.2 browser client has its own dev server and keeps the production account and save flow. Browser storage is scoped to protocol, host and port. The V4 dev server can only see saves for that origin.

## Check the prototype

```sh
npm run fx:catalog
npm run typecheck
npm test
npx playwright install chromium
npm run test:e2e
npm run fx:contact-sheets
npm run build
```

The V4 build contains the title, profile, Infinite Tower, the village story, festival games and village activities. Vite serves FX Studio and the renderer benchmark only in development. The pinned license and attribution are available in [licenses](licenses/). See [the live V4 handoff](../../../docs/v4/10_HANDOFF.md) and [benchmark notes](../../../docs/v4/12_RENDERER_BENCHMARK.md) for current acceptance evidence.

## Vercel Preview

The combined Preview opens TCG and Auto Chess from the title. The strategy screens reuse the V3.2 guest runtime and its deck and match saves on the same browser origin. Cards and units reuse the original catalogs. Strategy results are stored with the guest matches.

To test the deployed layout and flows locally:

```sh
npm --prefix ../client ci --include=dev
npm run build:preview
npm run test:e2e -- --config=playwright.preview.config.mjs
```

The remake branch uses the repository root Vercel configuration to build this client at the preview root. See [the V4 handoff](../../../docs/v4/10_HANDOFF.md) for remaining acceptance gates. The preview is a development build. The production project uses main.
