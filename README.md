# Live Chat + Thống kê truy cập

## Chạy thử
Cần Node.js 18 trở lên.

    npm install
    npm start

Mở http://localhost:3000, đăng ký tài khoản, vào tab "Cài đặt" để lấy đoạn mã, dán vào website cần theo dõi.

## Triển khai thật
- Thuê VPS (hoặc dùng Render, Railway), cài Node.js, chạy `npm start`, giữ tiến trình bằng pm2.
- Đặt Nginx hoặc Caddy phía trước để có HTTPS. Bắt buộc, vì website dùng HTTPS chỉ nhúng được widget qua HTTPS/WSS.
- Cấu hình proxy truyền header `X-Forwarded-For` và cho phép WebSocket (Upgrade) để lấy đúng IP khách.
- Dữ liệu lưu trong `data.json`. Khi có nhiều người dùng, nên đổi sang SQLite hoặc PostgreSQL.

## Biểu đồ
Tab "Biểu đồ" so sánh lượt truy cập và lượt khách nhắn tin theo: các ngày trong tuần, các ngày trong tháng, các tháng trong năm, các năm. Ngày được tính theo giờ Việt Nam (UTC+7); đổi bằng biến môi trường `TZ_OFFSET`. Dữ liệu chỉ có từ lúc dự án bắt đầu ghi nhận.

## Cấu trúc
- server.js: máy chủ HTTP + WebSocket, đăng ký/đăng nhập, thống kê, chặn IP
- public/index.html: đăng nhập, đăng ký
- public/dashboard.html: bảng điều khiển
- public/widget.js: cửa sổ chat nhúng vào website

## Chưa có
Gọi thoại, gửi tệp, lịch sử chat lưu lâu dài, quên mật khẩu, giới hạn tên miền.
