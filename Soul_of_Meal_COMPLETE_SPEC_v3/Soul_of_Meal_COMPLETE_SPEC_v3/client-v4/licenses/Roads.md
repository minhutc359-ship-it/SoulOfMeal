# Soul of Meal V4.7 • Chuyến đò mất bóng

19/12/2026 · Bản thử nghiệm. Trạng thái tài nguyên **pending_review**. Cần duyệt nhận diện và quyền sử dụng trước khi phát hành thương mại.

Năm ảnh PNG gốc do OpenAI Image Generation tạo cho Soul of Meal theo brief của chủ dự án. Hình ảnh nhân vật và thế giới mới dựa trên chủ đề ẩm thực của dự án. Mã, bản đồ, tên và tranh của game tham khảo không được nhập vào dự án.

| Nguồn | WebP trong src/tower/art/roads | Nội dung |
|---|---|---|
| exec-b806e98d-23f3-42e1-a4b1-2a3e85a872f5.png | blade.webp | 16 tư thế Bún Bò Hỏa Linh |
| exec-c219c11d-4dbf-462f-813c-52defe8fcece.png | ridge.webp | Sóc Hạt Dẻ, linh trà, Nanh Lửa, Tam Vĩ |
| exec-c84d3bcb-6ed0-4c0b-bfec-03df47e3168e.png | gate.webp | Vua nấm, hộ vệ đá, cóc sen, linh gạo |
| exec-12c67008-f44e-42eb-a20b-4417c17e4028.png | town.webp, tea.webp | Trấn và đồi trà, 1536 × 510 |
| exec-f99e416b-d74a-4d50-bcb9-5acd670691af.png | chart.webp | Địa đồ 1672 × 941, tên vùng do giao diện hiển thị |

Ba atlas 1040 × 1040, mỗi atlas 16 ô 256 × 256, cách nhau 4 px. Xử lý kênh alpha, cố định chân, thu nhỏ và đóng gói bằng ImageMagick. Các ảnh gốc, khung 512 × 512, mã băm và kết quả kiểm tra nằm trong gói nguồn đồ họa. Lệnh chạy tại client-v4 với ba ảnh đầu tiên trong bảng theo thứ tự.

```sh
node tools/roads-art.mjs "$BLADE" "$RIDGE" "$GATE" "$OUTPUT"
```

Các thế quay trái dùng ảnh lật ngang. Tư thế ngắn, chuyển động mặt và vũ khí cần được họa sĩ soát lại khi xem trên thiết bị. Các Vị Linh khác, NPC cũ, đạo cụ, nền rừng và bến dùng kho tài nguyên sẵn có. Xem thêm River.md, FirstFeast.md và PixelFX-NOTICE.md.
