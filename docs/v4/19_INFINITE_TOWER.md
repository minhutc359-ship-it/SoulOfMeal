# Tháp Linh Hồn Vô Tận

Ngày 09/12/2026 · Nhánh `feature/soul-of-meal-v4-remake` · Các số liệu gameplay ở trạng thái **PROPOSED**.

## Luồng chơi

**Tháp Linh Hồn** ở màn hình chính mở Hành trình, Hardcore hoặc Tháp hằng ngày. Hành trình lưu mốc sau mỗi boss. Hardcore lưu lượt đang chơi và kết thúc khi gục. Tháp hằng ngày dùng cùng seed theo ngày Việt Nam, có một lượt trên mỗi thiết bị. Luyện tập và đấu lại boss dùng bản sao của build, không ghi điểm và không cấp thưởng.

Game bắt đầu với Hỏa Linh, đánh thường, nhảy và né. Tầng 3 mở lựa chọn hệ chính. Tầng 5 mở chiêu đầu, tầng 10 mở điểm then chốt, tầng 15 thêm nhảy hai lần và lướt trên không, tầng 25 mở hệ phụ, tầng 30 mở tuyệt kỹ. Bảng Linh Ấn có 150 node, 30 chiêu thường, 10 tuyệt kỹ, 15 điểm then chốt và 25 tiến hóa. Có thể thử hoạt ảnh, học chiêu và đổi thanh chiêu trong vùng an toàn. Tháp cấp tinh hoa từ mốc boss và mở thêm Vị Linh trong bộ sưu tập V4 tại các mốc 10–40.

## Phase 0 và nguồn hình

Chạy `node client-v4/tools/tower-audit.mjs` từ thư mục gói Soul of Meal. Cần `ffprobe` để xác định thời lượng âm thanh. Kết quả nằm trong `client-v4/src/tower/manifests/`. Bản kiểm kê ghi nguồn, khóa băm, kích thước và trạng thái giấy phép. Với atlas unit, file kiểm tra chỉ số khung, hướng, pivot, fps và trạng thái loop. Tám unit có đủ bộ khung chiến đấu cơ bản và một atlas chuyên đi map. Những boss đã có rig trong Adventure tiếp tục dùng chính rig của Soul of Meal. Chưa đưa các chân dung thiếu clip vào vai trò bay hoặc chui đất.

Tile cỏ cũ có góc nhìn từ trên xuống. Atlas `client-v4/src/tower/art/terrain.webp` là ảnh bốn dải địa hình nhìn ngang tạo riêng cho Soul of Meal. Yêu cầu tạo ảnh gồm rêu xanh, đá tàn tích, băng và đá núi lửa, với mặt đứng song song và phần đất đá phía dưới. Bốn dải được trích và đóng gói ở kích thước 384×96 mỗi dải. Renderer đọc mép trên của dải, tọa độ va chạm và chân props từ cùng một bề mặt. Lớp lá và đom đóm lấy phần tiền cảnh và cắt bỏ phần đất mẫu của hiệu ứng môi trường. Bảy bộ cảnh đang chạy được dùng để dựng mười vùng theo chu kỳ. Các concept hang pha lê, đô thị cổ, đầm lầy riêng và vùng biến dị chuyên biệt cần thêm bộ cảnh thích hợp.

Renderer sử dụng PixelFX tại phiên bản đã khóa `5294518ce7c72e48b6100a744596e0acf57f2826`, giữ thông báo MIT trong `client-v4/licenses`. Tháp dùng nhạc, gió rừng và SFX có sẵn của dự án, có bốn thanh âm lượng. SFX Băng và Lôi lấy bản gần nhất trong thư viện âm thanh cũ và biến thể theo hành động. Các hiệu ứng tự chọn thời điểm từ sự kiện mô phỏng và tôn trọng giảm chuyển động. Chưa có thư viện thu âm riêng cho từng kỹ năng hoặc bộ tiếng môi trường riêng cho từng vùng.

## Sinh tầng, xử lý trận và lưu

- Generator v1 kết hợp seed lượt, số tầng và phiên bản. Có 12 mẫu cụm gốc và 84 biến thể hình học. Mỗi bản đồ có tuyến chính, các bệ phụ có thể quay về, cổng và spawn. Kiểm tra từng bước nhảy với cùng mô hình trọng lực, biên va chạm và tốc độ dùng trong game. Tầng lỗi sinh lại theo thứ tự cố định rồi chuyển sang mẫu dự phòng.
- Có mười loại tầng. Boss và nghỉ lần lượt tại bội số 10 và tầng kế tiếp. Tầng thăm dò có ấn chìa khóa, kho báu có rương, sinh tồn có ba đợt và thử thách thưởng thêm nếu không bị trúng đòn. Chủng quái và affix dùng ngân sách độ khó. Boss có ngưỡng 70% và 35% với khoảng hộ thuẫn để chuyển pha. Khi kết thúc, engine ngừng xử lý sát thương mới, chờ đoạn hoạt ảnh còn lại và giữ thêm một giây trước khi mở cổng hoặc hiện kết quả.
- Vật phẩm gồm 104 biến thể trang bị thường và 56 biến thể linh vật từ 8 cơ chế. Nguyên liệu dùng để nấu sáu món tại tầng nghỉ và cửa hàng. Trạng thái trong lượt, kỷ lục và thông thạo vĩnh viễn được lưu qua giao dịch lưu trữ V4. Tệp lưu chứa phiên bản, seed, thay đổi của lượt và mốc gần nhất. Bố cục bản đồ được sinh lại khi tải. Lượt mở ở hai tab được bảo vệ bằng số thứ tự ghi.
- TCG, Auto Chess, Adventure và Gacha vẫn truy cập theo lối cũ. Mốc Tháp cập nhật bộ sưu tập V4 trên thiết bị. TCG và Auto Chess vẫn dùng luật và bản lưu khách độc lập.

## Kiểm thử và nghiệm thu

Lệnh `node --test client-v4/test/tower.test.mjs` kiểm tra 10.000 seed tại mỗi mốc mẫu, mô phỏng liên tục từ tầng 1 đến 10.000, rồi kiểm tra hit frame, các pha boss, tương tác nguyên tố, bản lưu và mốc nghỉ. Các bài Playwright trong `client-v4/e2e/tower.spec.mjs` kiểm tra bàn phím, nút cảm ứng, lưu và vào lại, học chiêu và khoảng chờ trước khi lên tầng.

Các mục còn mở cho v1.0 gồm bảng xếp hạng liên thiết bị, liên thông mở khóa với bản lưu khách TCG/Auto Chess, thêm biome và quái có atlas, duyệt quyền âm nhạc cho production, playtest cân bằng ở tầng cao và đo FPS, bộ nhớ, thời gian chuyển tầng trên máy thật.
