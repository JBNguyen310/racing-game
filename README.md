# Đua Xe 2D

Game đua xe 2D đơn giản viết bằng HTML/CSS/JS thuần, có thể cài như ứng dụng (PWA).

## Cách chơi
- Điều khiển xe vàng ở dưới cùng né các xe đang lao tới.
- **Bàn phím:** phím mũi tên ← / →. Enter hoặc Space để bắt đầu / chơi lại.
- **Cảm ứng:** giữ ngón tay ở nửa trái / phải màn hình (trên máy tính có thể giữ chuột).
- Mỗi xe vượt qua được +1 điểm. Tốc độ và mật độ xe tăng dần theo thời gian.
- Điểm cao nhất được lưu trong trình duyệt (localStorage).

## Chạy thử
Service worker cần chạy qua HTTP(S), không mở trực tiếp file:

```bash
python3 -m http.server 8000
```

Rồi mở http://localhost:8000. Để cài về máy, mở trang qua HTTPS (ví dụ GitHub Pages) và chọn "Cài đặt ứng dụng" / "Thêm vào màn hình chính".

## Cấu trúc
- `index.html`, `style.css`, `game.js` — game
- `manifest.json`, `service-worker.js`, `icons/` — PWA (chơi offline sau lần tải đầu)
