# Tháp Linh Hồn Vô Tận

Xem [Chiếc bát mất tên](21_VILLAGE_AND_TOWER.md) để biết thay đổi V4.3 về địa hình phiên bản 3, bản đồ tương tác, phúc lành, trang bị và hành trang Làng.

Ngày 09/12/2026 · Nhánh `feature/soul-of-meal-v4-remake` · Các số liệu gameplay ở trạng thái **PROPOSED**.

## Luồng chơi

**Tháp Linh Hồn** là nút chính trong Remake. Bản chơi thử V4.2 có thêm Đấu thẻ, Auto Chess, Triệu hồi và Làng Ẩm Thực. Chọn Hoạt động để tới Sân lễ hội và các điểm chơi phụ. Xem [ma trận kiểm thử](20_MODE_AUDIT.md). Hồ sơ và mã V3.2 vẫn có thể dùng trên bản độc lập.

Tháp mở Hành trình, Hardcore hoặc Tháp hằng ngày. Hành trình lưu mốc sau mỗi boss. Hardcore lưu lượt đang chơi và kết thúc khi gục. Tháp hằng ngày dùng cùng seed theo ngày Việt Nam, có một lượt trên mỗi thiết bị. Luyện tập và đấu lại boss dùng bản sao của build, không ghi điểm và không cấp thưởng.

Game bắt đầu với Hỏa Linh, đánh thường, nhảy và né. Tầng 3 mở lựa chọn hệ chính. Tầng 5 mở chiêu đầu, tầng 10 mở điểm then chốt, tầng 15 thêm nhảy hai lần và lướt trên không, tầng 25 mở hệ phụ, tầng 30 mở tuyệt kỹ. Bảng Linh Ấn có 150 node, 30 chiêu thường, 10 tuyệt kỹ, 15 điểm then chốt và 25 tiến hóa. Có thể thử hoạt ảnh, học chiêu và đổi thanh chiêu trong vùng an toàn. Tháp cấp tinh hoa từ mốc boss và mở thêm Vị Linh trong bộ sưu tập V4 tại các mốc 10–40.

## Phase 0 và nguồn hình

Chạy `node client-v4/tools/tower-audit.mjs` từ thư mục gói Soul of Meal. Cần `ffprobe` để xác định thời lượng âm thanh. Kết quả nằm trong `client-v4/src/tower/manifests/`. Bản kiểm kê ghi nguồn, khóa băm, kích thước và trạng thái giấy phép. Với atlas unit, file kiểm tra chỉ số khung, hướng, pivot, fps và trạng thái loop. Tám unit có đủ bộ khung chiến đấu cơ bản và một atlas chuyên đi map. Những boss đã có rig trong Adventure tiếp tục dùng chính rig của Soul of Meal. Chưa đưa các chân dung thiếu clip vào vai trò bay hoặc chui đất.

Tile cỏ cũ có góc nhìn từ trên xuống. Atlas `client-v4/src/tower/art/terrain.webp` là ảnh bốn dải địa hình nhìn ngang tạo riêng cho Soul of Meal. Yêu cầu tạo ảnh gồm rêu xanh, đá tàn tích, băng và đá núi lửa, với mặt đứng song song và phần đất đá phía dưới. Bốn dải được trích và đóng gói ở kích thước 384×96 mỗi dải. Renderer đọc mép trên của dải, tọa độ va chạm và chân props từ cùng một bề mặt. Lớp lá và đom đóm lấy phần tiền cảnh và cắt bỏ phần đất mẫu của hiệu ứng môi trường. Mười hai biome có cảnh riêng, gồm tám cảnh mới và bốn cảnh từ trò chơi. Cụm mới gồm đầm sen, hang tinh thể, cổ thành và vùng biến dị với atlas bốn bề mặt. Cổ thành và vùng biến dị có thể xuất hiện sau tầng 100. Mười hai boss có định danh hình ảnh, nhịp ra đòn tầm xa và bộ hiệu ứng theo vùng. Mười chương đầu nối thành truyện Thất Vị. Hai chương hậu truyện mở từ mốc 100 trong Sổ bếp.

Renderer sử dụng PixelFX tại phiên bản đã khóa `5294518ce7c72e48b6100a744596e0acf57f2826`, giữ thông báo MIT trong `client-v4/licenses`. Tháp giữ nhạc nền và SFX của dự án. Chiêu phối âm theo kiểu hành động, nguyên tố và khung va chạm. Có năm bản phối gió môi trường từ gió rừng, mỗi bản có Ogg và MP3. Các hiệu ứng lấy thời điểm từ sự kiện mô phỏng và tôn trọng giảm chuyển động.

## Sinh tầng, xử lý trận và lưu

- Generator v1 kết hợp seed lượt, số tầng và phiên bản. Có 12 mẫu cụm gốc và 84 biến thể hình học. Mỗi bản đồ có tuyến chính, các bệ phụ có thể quay về, cổng và spawn. Kiểm tra từng bước nhảy với cùng mô hình trọng lực, biên va chạm và tốc độ dùng trong game. Tầng lỗi sinh lại theo thứ tự cố định rồi chuyển sang mẫu dự phòng.
- Có mười loại tầng. Boss và nghỉ lần lượt tại bội số 10 và tầng kế tiếp. Tầng thăm dò có ấn chìa khóa, kho báu có rương, sinh tồn có ba đợt và thử thách thưởng thêm nếu không bị trúng đòn. Chủng quái và affix dùng ngân sách độ khó. Boss có ngưỡng 70% và 35% với khoảng hộ thuẫn để chuyển pha. Khi kết thúc, engine ngừng xử lý sát thương mới, chờ đoạn hoạt ảnh còn lại và giữ thêm một giây trước khi mở cổng hoặc hiện kết quả.
- Vật phẩm gồm 104 biến thể trang bị thường và 56 biến thể linh vật từ 8 cơ chế. Nguyên liệu dùng để nấu sáu món tại tầng nghỉ và cửa hàng. Trạng thái trong lượt, kỷ lục và thông thạo vĩnh viễn được lưu qua giao dịch lưu trữ V4. Tệp lưu chứa phiên bản, seed, thay đổi của lượt và mốc gần nhất. Bố cục bản đồ được sinh lại khi tải. Lượt mở ở hai tab được bảo vệ bằng số thứ tự ghi.
- Boss ở mốc kỷ lục mới cấp một vé Gacha trên thiết bị, có mã mốc chống lĩnh lặp. Khi vào TCG hoặc Gacha, Vị Linh mở từ Tháp được thêm theo ID. Bộ bài có bộ lọc Vị Linh đã kết ước và toàn bộ danh mục thẻ vẫn dùng được trong trận. Gacha giữ tỷ lệ và cinematics cũ. Năm Vị Linh có atlas Tháp cũng có thể xuất hiện trong danh sách chọn nhân vật sau khi triệu hồi.
- Điều khiển tiếp nhận nút nhảy ngay khi chạm, lưu lệnh khoảng 150 ms trước khi tiếp đất và cho nhảy thêm khoảng 100 ms sau khi bước qua mép. Hai ngón có thể giữ điều hướng và chạm nhảy. Trượt ngang trong cụm phím để đổi hướng, camera giữ vùng đáp trong tầm nhìn.

## Kiểm thử và nghiệm thu

Lệnh `node --test client-v4/test/tower.test.mjs` kiểm tra 10.000 seed tại mỗi mốc mẫu, mô phỏng liên tục từ tầng 1 đến 10.000, rồi kiểm tra hit frame, các pha boss, tương tác nguyên tố, bản lưu và mốc nghỉ. Các bài Playwright trong `client-v4/e2e/tower.spec.mjs` kiểm tra bàn phím, nút cảm ứng, lưu và vào lại, học chiêu và khoảng chờ trước khi lên tầng.

### Sprite quái và boss mới

Ảnh gốc do công cụ tạo ảnh sinh cho Soul of Meal. Ba brief lần lượt mô tả quái dơi, linh nồi tre, boss tinh thể và oni vạc đồng. Trang tiếp theo mô tả hạc, quái tinh tú, ếch sen và cối đá. Trang thứ ba mô tả sát thủ ớt, pháp sư trà, linh lúa và điểu linh. Mỗi trang sử dụng bốn khung nhìn ngang riêng cho từng nhân vật, nền alpha và điểm chân chung. Art preview đã tách 48 khung PNG RGBA, chuẩn hóa chân, kiểm tra alpha, đóng ba atlas WebP và kiểm tra strict cho từng nhân vật. Danh mục nhận diện, nguồn SHA-256, metadata pose và QA nằm trong `client-v4/src/tower/art/sprites`. Thử nghiệm Remake sử dụng các key pose ngắn. Trang đầu dùng tư thế choáng và VFX tiêu tán khi gục. Nhận diện, hoạt ảnh dài và kiểm duyệt bản quyền cần duyệt mỹ thuật trước khi phát hành chính thức.

### Phạm vi nghiệm thu còn mở

Cân bằng chiến đấu kéo dài ở tầng cao và đo FPS, bộ nhớ, thời gian chuyển tầng trên máy thật chưa có số liệu nghiệm thu. Các thông số gameplay và phối âm hiện hành là PROPOSED. Bảng xếp hạng liên thiết bị nằm ngoài phạm vi theo yêu cầu mới.

### Điều khiển, vật thể và bộ bài Remake

- Vùng điều hướng nhận chạm ở cả hai mũi tên và khoảng phía trên. Vuốt ngang để điều hướng, giữ ngón hiện tại rồi chạm nút hành động bằng ngón khác. Đánh thường giữ tốc độ chạy và ghi hướng đòn khi ra lệnh. Giữ nút đánh để lặp theo hồi chiêu.
- Bấm ảnh Vị Linh để mở Chỉ số và cộng thuộc tính khi rảnh. Điểm thuộc tính chưa dùng đi theo lượt qua tầng mới và mốc lưu. Bảng Linh Ấn có nút riêng trên HUD, các cụm theo mốc và tên kỹ năng cần học trước.
- Tầng đầu có rương trang bị và khóm thảo mộc. Các tầng khác thêm rương tiếp tế, rương linh vật, giếng và bia ký ức theo seed. Rương ghi món, chỉ số và phần thưởng thực nhận. Túi đồ hiển thị phần thưởng gần nhất. Cấu trúc đường đi, seed quái và khóa tương tác cũ được giữ để tải lại lượt.
- Sáu sprite vật thể mới được tạo từ atlas alpha cho game nhập vai nhìn ngang, gồm ba rương, khóm gia vị, giếng đá và bia đá. Khung được tách, cắt biên alpha, đóng WebP và ghi nguồn trong `landmarks.manifest.json`. Quy mô phần thưởng là PROPOSED.
- TCG Remake lấy splash art Vị Linh từ danh mục hiện có và dùng minh họa thẻ tương ứng làm dự phòng. PixelFX đánh dấu triệu hồi, bẫy, đường phép, va chạm, đỡ đòn và hạ quân. Nhịp kết quả vẫn đợi các hiệu ứng cuối và một giây đệm.

### Tuyến leo, Chỉ số và chuỗi đòn

- Generator v2 bổ sung bậc leo, cầu gỗ, hang thấp và gác đá. HUD và bản đồ nhỏ thể hiện cao độ. Cụm bệ phụ chứa túi vàng, linh ấn tạo khiên hoặc món hồi máu. Bẫy gai và khe phun lửa báo hiệu trước khi gây sát thương. Tầng đang chơi từ bản v1 được khôi phục theo seed và tọa độ cũ. Cổng lên tầng và hồi sinh tại mốc lưu sử dụng v2.
- Tháp dùng cây có alpha thay cho ô minh họa `tree_02.png`. Chìa khóa và món hồi máu dùng cutout riêng trên bản đồ. Sáu sprite địa hình và sáu biểu tượng mới nằm trong `art/traversal` và `art/ui`. Kiểm kê xác minh alpha của vật thể, ghi nguồn và tọa độ gốc để renderer khớp bề mặt va chạm.
- Chỉ số hiển thị thanh sinh lực, Mana, EXP, bốn chỉ số chính và các chỉ số bổ sung. Có đường dẫn đến thuộc tính, Linh Ấn và trang bị. Cây Linh Ấn dùng biểu tượng theo vai trò, đường nối theo điều kiện học và các trạng thái khóa, có thể học hoặc đã học. Rê chuột, đặt tiêu điểm hoặc chạm để xem chi tiết. Lệnh Học xác nhận riêng. Nội tại Bản năng tăng 6 Mana.
- Đánh thường có ba nhịp Trảm mở đường, Quét ngang và Chém dứt điểm. Mỗi nhịp có clip atlas và hiệu ứng PixelFX riêng, với âm thanh và sát thương tại khung va chạm. Chuỗi đòn về nhịp đầu khi người chơi ngắt nhịp đủ lâu hoặc bị đánh trúng.
- Kiểm thử tự động chạy 120.000 cặp seed–tầng và mô phỏng mức 1–10.000. Các bài trình duyệt bao gồm đọc Linh Ấn, học và gắn chiêu, xem phần thưởng rương, nhảy lên tuyến cao bằng phím và cảm ứng giả lập. Theo dõi cân bằng và phản hồi điều khiển trên thiết bị thật khi duyệt phát hành.
