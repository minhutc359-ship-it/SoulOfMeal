# Soul of Meal V4.1 · Tháp và bàn cờ

Các ảnh PNG được tạo riêng theo brief Soul of Meal bằng OpenAI Image Generation ngày 15/12/2026. Chưa duyệt thủ công cho phát hành thương mại.

| ID | Tệp gốc | Sử dụng |
|---|---|---|
| scene_tower_moon | src/art/moon-tower.png | Sảnh Tháp Linh Hồn, 1672 × 941 |
| scene_chess_court | src/art/court.png | Sân hội ẩm thực xuyên suốt xếp quân và giao tranh, 1672 × 941 |
| fx_marks | src/art/marks.png | 1254 × 1254, 4 hàng × 4 cột. Vòng hệ, cảnh báo, ô lục giác, điểm đến, cánh hoa, ánh sao, mũi tên và biểu tượng sảnh |

Toàn bộ nhân vật dùng tài nguyên raster có sẵn trong dự án. Không thêm bộ khung hình nhân vật. Vùng cắt để che khuất nhân vật sau vật thể, thanh chỉ số, chữ, dữ liệu bản đồ và nút giao diện vẫn được xử lý bằng mã. Gói thử nghiệm chứa cả mã tương thích với trình khách cũ. V3.2 chạy độc lập giữ cách hiển thị cũ.

## Tài liệu kỹ thuật tham khảo

- [PixelFX của patch-gg](https://github.com/patch-gg/pixelfx/blob/main/skills/pixelfx/SKILL.md) hướng dẫn gắn hiệu ứng vào mốc ra đòn. Bản này dùng thư viện đã khóa phiên bản trong dự án. Xem PixelFX-NOTICE.md và PixelFX-LICENSE.txt.
- [Sprite Animation của ProkStudio](https://github.com/ProkStudio/skills/blob/main/skills/game/2d/sprite-animation/SKILL.md) hướng dẫn phân bố thời gian chuẩn bị, chuyển động nhanh và hồi thế. Các đòn dùng lại khung hình, rig và thời gian va chạm của Soul of Meal.
- [Game Narrative Director của NVlabs](https://github.com/NVlabs/Skill2Env/blob/main/SkillHub/skills/game-narrative-director/SKILL.md) gợi ý lưu trạng thái lựa chọn và cho thấy hệ quả về sau. Hai nhánh thư nhà do dự án viết mới, dùng chung mốc boss và không tác động đến hạt giống trận.

Ba tài liệu chỉ dùng để tham khảo. Không tải hay thực thi mã lệnh từ các tệp hướng dẫn. Các mức vàng mới tại tầng 5, 10 và 20 thuộc diện PROPOSED, chờ đánh giá cân bằng. Xem Feast.md để biết nguồn nhạc và các tài nguyên cũ.
