# V4.21 · Ánh lửa Vạn Vị

Bản nâng cấp tùy chọn cho Hành trình, áp dụng lên gói V4.20. Không thay đổi dữ liệu lưu, thông số chiến đấu, TCG, cờ hay máy chủ.

## Chạy thử

Trong thư mục `client-v4`, dùng Node phù hợp với `package.json` và cài các phụ thuộc của dự án. Dùng `npm run play:v421` để dựng bản chơi thử và mở máy chủ preview. Lệnh này chạy quy trình V4.20 trước, sau đó áp dụng và kiểm tra V4.21.

Nếu có sẵn bản Play V4.20, hãy sao chép cả thư mục sang vị trí mới và chạy từ gốc repo với đường dẫn đến thư mục game của bản sao.

```sh
node releases/v4.21/apply.mjs /path/to/copy/game
node releases/v4.21/verify.mjs /path/to/copy/game --list
node scripts/v4/validate-pack.mjs
```

Thao tác đầu thay đổi tại chỗ bản sao đã tạo. Chỉ chạy một lần. Trình cập nhật kiểm tra mã SHA-256 của bản gốc và các điểm nối trước khi ghi. Khi bundle thay đổi cần cập nhật bộ nối. Phần này chưa được chuyển vào luồng TypeScript mặc định. Bản sửa dùng lại PixelFX và hình nhân vật trong bản phát hành, giữ nguyên thư mục credits.

## Cách sử dụng

Hành trình → Vào làng hoặc Tiếp tục → Menu → Sổ hiệu ứng. Chọn nhóm **Có thể trang bị**. Cài từng mục riêng và bấm **Đặt lại tất cả** để xóa lựa chọn trên trình duyệt hiện tại. Hiệu ứng khi hạ quái mặc định dựa theo dấu nguyên tố gần nhất. Chế độ giảm chuyển động hoặc giới hạn hiệu ứng ẩn lớp mới trong trận và dừng phát tự động trong sổ.

* 244 mẫu thuộc 21 nhóm có thể xem. Trong đó 68 mẫu tùy chỉnh gồm 32 kết liễu, 12 cận chiến, 12 sinh vật, 12 thời tiết.
* 125 ID được cấu hình ở lớp mới gồm cả tùy chỉnh. Một ID có thể xuất hiện ở nhiều nơi. Chạy kiểm tra với `--list` để xem theo mã. Các mẫu còn lại có thể đã có ở phần khác của game hoặc chỉ xuất hiện trong sổ. Không chèn cảnh súng đạn, tên lửa hay hiệu ứng chớp toàn màn hình vào trận theo mặc định.
* Lửa trại và vật thể trên bản đồ lấy tọa độ từ nền, tránh cầu và các điểm tương tác. Trừ cùng tọa độ camera đã làm tròn như khi vẽ nhân vật, kể cả giữa hai lần cập nhật hoạt họa. Riêng thời tiết dùng khung nhìn. Ảnh lưu tạm chỉ chứa các điểm ảnh cục bộ.
* Dùng ID thực thể cho hiệu ứng bám người. Vùng phép, nơi bật nhảy, tiếp đất và điểm va chạm giữ tọa độ thế giới. Đạn do mô phỏng điều khiển. Lớp mới không phát lại đường bay và không quyết định sát thương. Giới hạn tám hiệu ứng lặp trong vùng nhìn, dọn khi ra khỏi vùng hoặc đóng cảnh.

## Kiểm tra

`verify.mjs` kiểm tra tài nguyên ngoại tuyến và chạy kiểm thử neo với bộ vẽ mô phỏng. Các bước kiểm tra bổ sung trên WebKit với bản Play đã dựng gồm có

1. Dùng phím di chuyển và nhảy trong Rừng Hạt Dẻ. Vị trí lửa thế giới phải giữ nguyên khi camera dịch hai trục. Thử tắt âm lượng môi trường. Kiểm tra bỏng đi theo người, dừng khi tạm ngưng và hết đúng hạn.
2. Đổi giữa làng, rừng, bến cảng và Võ viện. Kiểm tra vật phẩm, đồng hành, đổi thời tiết, đòn cơ bản, giảm chuyển động và giới hạn hiệu ứng.
3. Mở sổ, đổi mẫu, tạm dừng, lưu, đặt lại và đóng về menu. Kiểm tra cả màn hình hẹp. Chạy lần lượt 244 module ở năm mốc thời gian, kiểm tra có điểm ảnh không trong suốt trên ít nhất một khung của mỗi mẫu.

Chưa đo FPS trên thiết bị di động thật, chưa xác nhận thủ công từng tổ hợp phòng, quái và chiêu thức.
