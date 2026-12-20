# V4.9 · Chợ chiều và gác Tháp

Ngày tạo 20.12.2026. Trạng thái quyền và mỹ thuật là **pending_review**. Đây là sáu hình môi trường gốc do OpenAI ImageGen tạo theo brief Soul of Meal. Không sử dụng bản đồ, hình nhân vật hay tài nguyên game tham khảo. Ảnh gốc nền trong suốt nằm trong gói SoulOfMeal-V4.9-Art.zip.

| Tệp nguồn | Kích thước | Hàng đầu, từ trái sang phải | Hàng dưới, từ trái sang phải |
|---|---|---|---|
| exec-16531fd9-b2b5-43e9-80f9-1795aaf1be1e.png | 1536 × 1024 | market, hall, inn | board, wind, bloom |

Mỗi ô 512 × 512 được xuất WebP giữ kênh alpha vào `src/tower/art/pass`. Căn theo chân công trình trong trình vẽ. Bến cá, bếp, vườn, quán và tiệm rèn dùng lại hình ở bản trước.

```bash
i=0
for n in market hall inn board wind bloom
do
  convert exec-16531fd9-b2b5-43e9-80f9-1795aaf1be1e.png -crop 512x512+$((i%3*512))+$((i/3*512)) +repage -resize 352x352 -quality 91 "$n.webp"
  i=$((i+1))
done
```

Cần người phụ trách kiểm tra viền trong suốt, bóng chân, tính nhất quán và quyền sử dụng trước khi phát hành.
