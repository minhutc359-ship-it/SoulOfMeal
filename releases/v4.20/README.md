# Soul of Meal V4.20 · Tiên phong và Võ viện Vạn Vị

Bản chơi thử này gồm cả [Hội Đèn Sen](30_HOI_DEN_SEN.md) và [Tiên phong, Chiếc bát thứ bảy](31_TIEN_PHONG.md). Các chỉ số chiến đấu và phần thưởng vẫn đang thử nghiệm (PROPOSED).

## Chơi từ bản sao Git

Dùng Node.js 24. Chạy tại thư mục gốc repo.

```sh
cd Soul_of_Meal_COMPLETE_SPEC_v3/Soul_of_Meal_COMPLETE_SPEC_v3/client-v4
npm --prefix ../client ci --include=dev
npm ci --include=dev
npm run play:v420
```

Mở http://127.0.0.1:4174/ rồi chọn TCG hoặc Hành trình → Vào làng → Võ viện. Để chỉ tạo tệp tĩnh trong thư mục dist, dùng `npm run build:v420`. Các lệnh dev và build:preview cũ vẫn dùng mã nguồn V4.11. Cấu hình triển khai giữ nguyên.

## Chơi từ bản V4.11 đã giải nén

Từ thư mục gốc repo, thay đường dẫn nguồn bằng thư mục có Choi-game.bat và game. Thư mục đích phải chưa tồn tại.

```sh
node releases/v4.20/prepare.mjs ../SoulOfMeal-V4.11 ../SoulOfMeal-V4.20
node ../SoulOfMeal-V4.20/play.cjs
```

Xuất dữ liệu trước khi nâng cấp. Dùng cùng hồ sơ trình duyệt và địa chỉ khi quay lại. Để quay về V4.11, dùng bản lưu trước cập nhật.

## Phạm vi

- Gói cập nhật chứa 13 tệp thay đổi so với bản chơi V4.11. Nhân vật, âm thanh và tài nguyên chung dùng lại từ nền V4.11, giữ nguyên các ghi nhận tác giả và điều kiện sử dụng.
- Phần bổ sung nằm trong bản web đã biên dịch. Chưa chuyển các thay đổi ngược về từng mô-đun TypeScript. Không chép riêng thư mục game ở đây lên máy chủ vì nó chỉ chứa phần thay đổi.
- changes.json lưu SHA-256 của từng tệp trước và sau. prepare.mjs kiểm tra tệp nguồn, tệp thay thế và 1.313 mục ngoại tuyến trước khi ghi. Nếu nhánh phát triển đổi tên tệp hoặc mã nguồn nền thay đổi, hãy dùng bản V4.11 gốc.
- Đã dựng lại gói từ bản chơi V4.11 và đối chiếu từng tệp với bản V4.20. SHA-256 của ZIP V4.20 gốc là `c03d9976d98e3c2ad03e7cb8d6a8fde2893c212edd0ebeba310e916193928e40`.
