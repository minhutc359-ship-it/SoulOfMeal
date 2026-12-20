# Soul of Meal V4.8 • Làng dưới chân Tháp

Ngày 20/12/2026. Bản thử nghiệm nội bộ, trạng thái **pending_review**. Cần người phụ trách duyệt nhận diện nhân vật và quyền sử dụng trước khi phát hành thương mại.

Năm ảnh PNG gốc do OpenAI Image Generation tạo theo brief của chủ dự án và tài nguyên nhân vật hiện có trong Soul of Meal. Các ảnh minh họa là thiết kế của dự án. Không nhập mã, bản đồ, hình ảnh hay âm thanh của game tham khảo.

| Ảnh nguồn | WebP trong src/tower/art/village | Nội dung |
|---|---|---|
| exec-ba4bc83d-88c2-4d0b-ba89-a6208fc26f1a.png | goicuon.webp | Gỏi Cuốn Diệp Nhi |
| exec-c4f627ad-ae7e-467b-aae1-e70c5d1f6ba4.png | pho.webp | Phở Lam Vũ |
| exec-49c50bcf-3303-472f-ba71-44b26d9a41c5.png | banhbao.webp | Bánh Bao Bạch Ngọc |
| exec-da5bc878-eda8-4daa-8d5b-bc7f9aebc7a5.png | caphe.webp | Cà Phê Dạ Vũ |
| exec-1574d12c-fa6c-436c-850c-9873c86f25ea.png | stove.webp, garden.webp, fishing.webp, restaurant.webp, armory.webp, shrine.webp | Bếp, vườn, bến cá, quán, lò rèn, cổng |

Gói Art chứa ảnh gốc trong source, hình đối chiếu trong ref, ảnh tách 512 × 512, thông số hoạt ảnh, kết quả kiểm tra và bốn atlas 1040 × 1040. Mỗi atlas có 16 tư thế, ô 256 × 256 cách nhau 4 px. Hướng trái dùng ảnh lật ngang. Đạo cụ cầm tay và tiếp đất cần được kiểm tra thủ công. Hỏa Linh, quái, nền đường và địa đồ kế thừa V4.7, xem Roads.md.

Chạy tại client-v4, đặt ART trỏ đến thư mục art48 trong gói nguồn. Dùng Node.js và ImageMagick có lệnh convert. Lệnh tạo lại ảnh trong src/tower/art/village.

```sh
node tools/roads-art.mjs --village "$OUTPUT" "$ART"/source/exec-ba4b*.png "$ART"/source/exec-c4f6*.png "$ART"/source/exec-49c5*.png "$ART"/source/exec-da5b*.png "$ART"/source/exec-1574*.png
```
