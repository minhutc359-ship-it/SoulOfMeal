# Soul of Meal V4 • Đánh giá và kế hoạch hoàn thiện

Đánh giá từ nhánh remake tại `68dbb4f`. Bản Preview đã có vòng chơi Chương I, luyện tập, phòng thủ, pinball, sinh hoạt làng và Thử thách Boss. Hồ sơ lưu theo phiên bản, phần thưởng có biên nhận, HUD đã hỗ trợ joystick và bàn phím. Đây là nền để mở thêm chế độ và kiểm tra tác động lên cùng hồ sơ.

V4 còn thiếu các chế độ từ M6-02 trở đi, các chương tiếp theo và nghiệm thu trên thiết bị thật. Một số mục đã chạy trong Preview vẫn cần duyệt hình ảnh, cân bằng và đối chiếu thiết bị. V3.2 đã có TCG và Auto Chess với danh mục lớn hơn prototype trong bản phác thảo V4. Khi tích hợp M7, lấy logic, nội dung và test hiện hành làm điểm xuất phát, theo đối chiếu baseline.

| Thứ tự | Phạm vi | Điều kiện nghiệm thu |
|---|---|---|
| 1 | M6-02 Sinh tồn | Hoàn thành cả lượt 5 phút, nâng cấp tạm dừng trận, boss cuối, thắng/thua, XP có giới hạn, tải cảnh và điều khiển trên desktop/mobile |
| 2 | M6-03 Võ đường nguyên tố và M6-04 Hầm ngục | Mỗi hệ có ba tầng và đội hình thử hợp lệ. Hầm ngục có sơ đồ phòng theo seed, hồi phục/chợ, boss, checkpoint và thưởng duy nhất |
| 3 | M7 Đấu chiến thuật | Tích hợp TCG và Auto Chess từ bản chơi được V3.2. Kiểm thử bot theo seed, replay, bộ bài và điều khiển di động. Arena 4v4 dùng chỉ số riêng |
| 4 | M8 Hoạt động phụ | Mỗi chế độ Match-3, Kho báu, Đua, Bắn, Viễn chinh và Chăm sóc Vị Linh cần đi được từ vào chơi đến kết quả. Kiểm tra thưởng và tiến độ khi tải lại |
| 5 | M9 Mở rộng thế giới | Thử nghiệm Chiến tranh lãnh thổ. Bàn giao Chương II–VII lần lượt, qua từng cổng nhiệm vụ, boss, phần thưởng, sprite duyệt và tiếp tục hồ sơ cũ |
| 6 | M10–M11 Phát hành | Hoàn tất âm thanh, offline/PWA, truy xuất nguồn tài sản, đo Android/iPhone/desktop và rà soát toàn bộ vòng chơi. Kiểm tra khả năng quay về bản trước và lấy duyệt phát hành |

M6-02 dùng một Vị Linh với bộ chỉ số riêng, đòn tự động, joystick và né chủ động. Người chơi thu XP để chọn một trong ba nâng cấp theo seed. Mỗi lượt có năm nhóm kỹ năng chủ động và năm nội tại, với giới hạn cấp. Trận tăng mật độ theo phút và có Thủ Lĩnh Bào Tử ở cuối. Thời gian, quái và XP do mô phỏng quyết định. Renderer chỉ vẽ kết quả.

Thưởng và cân bằng của Sinh tồn là **PROPOSED**. Luyện miễn phí có ngay. Chơi có thưởng mở sau Chương I. Thử thiết bị thật, đo thời gian khung hình theo QA và duyệt mỹ thuật là các bước nghiệm thu còn mở. Dùng Preview làm nơi duyệt từng mốc.
