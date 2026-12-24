# V4.22 · Auto Chess trên điện thoại

## Chơi thử

Vào Auto Chess → Vào Auto Chess. Xoay ngang để dùng cửa hàng một hàng. Thu chợ để xem đội hình đối thủ. Khi chạm quân trên ghế hoặc trên bàn, chợ tự thu để xếp đội. Chạm số quân để xem gợi ý, số vàng để tính lãi. Chọn Hiệp lực hoặc Xếp hạng để xem chi tiết. Chạm linh kiện rồi chọn quân để trang bị. Khi có nhiều linh kiện, nút số trang ở kho chuyển sang cặp tiếp theo.

Màn hình dọc dùng hai hàng thẻ và hai hàng nút dưới 9 ô dự bị. Khi giao tranh, các nút mua bán nhường chỗ cho tạm dừng, đổi tốc độ và bỏ qua. Ở chế độ ngang, sát thương cập nhật theo sự kiện đã phát.

### Thẻ cửa hàng

Mỗi thẻ hiện Hệ và Nghề. Nhãn xanh chỉ hiệp lực đã kích hoạt trên bàn. Huy hiệu 1/3 đếm quân một sao trên sân và ghế. ↑ 2★ báo mua thêm một quân sẽ ghép sao. Nhấn giữ để xem tên kỹ năng, chỉ số một sao và các mốc hiệp lực được bộ luật hỗ trợ.

## Dựng bản

Trong `client-v4`, chạy `npm run play:v422` sau khi cài các phụ thuộc cho cả hai client theo quy trình dự án. Chỉ dựng bản bằng `npm run build:v422`. Quy trình này chạy V4.21 trước. Luồng build mặc định giữ nguyên.

Với thư mục Play V4.21 đã giải nén, sao chép sang thư mục mới và chạy lệnh dưới đây ở gốc repo. Truyền đúng đường dẫn đến thư mục game của bản sao.

```sh
node releases/v4.22/apply.mjs /path/to/copy/game
node scripts/v4/validate-pack.mjs
```

Trình cập nhật kiểm tra mã SHA-256 và điểm gắn của bundle V4.21. Chỉ chạy một lần trên bản sao. Nếu bundle thay đổi cần kiểm tra lại liên kết với hàm renderChess. Phần giao diện nằm ở `chess-ui.js` và `chess-mobile.css`, gọi lại các lệnh và các ô kéo thả có sẵn. Không sửa bộ luật, kết quả chiến đấu, phần thưởng, dữ liệu lưu hay đồ họa gốc. Tệp CSS được giới hạn trong bàn Auto Chess. Không thêm tài nguyên bên ngoài.

## Kiểm thử

Đã chạy bộ cập nhật trên Play V4.21. Đã đối chiếu cache thường và HD, kiểm tra gói ZIP và kết quả của bản vá. Chưa dựng lại toàn bộ dự án từ mã nguồn.

Trong lượt chuẩn bị chưa chọn quân, chạy nội dung `check-layout.js` trong console của trình duyệt. Kiểm tra cả khi chợ mở và đóng. Bài kiểm tra kiểm đếm ô, đo biên và xác nhận điểm giữa của nút có thể nhận thao tác. Không mua bán hay thay đổi lượt.

Đã thử bằng WebKitGTK trong cửa sổ mô phỏng các kích thước sau. Đây là kích thước CSS, chưa phải thử nghiệm trên thiết bị thật.

| Khung nhìn | Vùng đội hình | Kiểm tra |
| --- | --- | --- |
| 568 × 320 | 404 × 234 | Đạt |
| 667 × 375 | 503 × 278 | Đạt |
| 844 × 390 | 636 × 290 | Đạt |
| 914 × 412 | 689 × 309 | Đạt |
| 320 × 568 | 320 × 346 | Đạt |
| 390 × 844 | 390 × 581 | Đạt |
| 414 × 896 | 414 × 618 | Đạt |
| 768 × 1024 | 768 × 729 | Đạt |

Đã kiểm tra kéo từ chợ xuống sân, chọn ghế, đặt và rút quân, ghép 2 sao, khóa và đổi chợ, mua XP, hiệp lực, xếp hạng, tạm dừng, 2×, bỏ qua, nhận linh kiện và chuyển sang 1-2. Kiểm tra trực quan bố cục máy tính ở 1344 × 720. Cần thử thêm thao tác cảm ứng và vùng an toàn trên thiết bị thật.
