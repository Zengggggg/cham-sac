# Deploy frontend lên Vercel

> Pipeline production do GitHub Actions điều phối: xem [CI/CD](../docs/cicd/README.md). `git.deploymentEnabled: false` tắt deploy trực tiếp từ Git; sau khi cấu hình Secrets/Variables, merge vào `main` để workflow deploy. Các bước bên dưới dùng để thiết lập project lần đầu.

## 1. Tạo project

1. Import repository vào Vercel.
2. Trong **Build and Deployment > Root Directory**, chọn `frontend`.
3. Chọn **Framework Preset: Vite**.
4. Giữ các giá trị đã khai báo trong `frontend/vercel.json`:
   - Build Command: `npm run build`
   - Output Directory: `dist`

Dự án dùng Node.js `24.x` trên Vercel và Node `24.22.3` trong CI theo `.node-version`; `package.json` có `engines.node: 24.x`. Dependency native `canvas` cũ của MindAR đã được override sang bản tương thích; không hạ project về Node.js 20.

`vercel.json` đã có SPA rewrite về `index.html`, vì vậy mở trực tiếp hoặc tải lại các route như `/ar`, `/login` và `/admin` sẽ không bị 404.

## 2. Biến môi trường Vercel

Thêm trong **Project Settings > Environment Variables** cho Production và Preview nếu cần:

```dotenv
VITE_API_URL=https://your-backend.example.com
VITE_GOOGLE_CLIENT_ID=your_web_client_id.apps.googleusercontent.com
```

`VITE_API_URL` chỉ chứa origin backend, không thêm `/chamsacviet` và không để dấu `/` cuối. Bỏ qua `VITE_GOOGLE_CLIENT_ID` nếu chưa bật Google Login. Sau khi đổi biến môi trường phải redeploy vì Vite nhúng các biến `VITE_*` trong lúc build.

Không đưa secret backend, MongoDB, JWT, Resend, payOS hoặc R2 vào Vercel frontend. Mọi biến `VITE_*` đều có thể đọc được trong trình duyệt.

## 3. Đồng bộ backend và dịch vụ ngoài

- Đặt `FRONTEND_URL=https://<production-domain-vercel>` trên backend rồi redeploy backend để CORS chấp nhận frontend.
- Nếu dùng Preview Deployment, backend hiện chỉ cho phép một `FRONTEND_URL`; preview domain sẽ không gọi API được cho đến khi được allowlist.
- Thêm origin Vercel production vào OAuth 2.0 **Authorized JavaScript origins** nếu dùng Google Login.
- CDN chứa `.glb` và ảnh phải trả CORS cho origin Vercel. Với asset công khai không dùng cookie, có thể cho phép `Access-Control-Allow-Origin: *`.
- Cập nhật `PAYOS_RETURN_URL` và `PAYOS_CANCEL_URL` sang domain Vercel nếu bật thanh toán.

## 4. Kiểm tra sau deploy

1. Mở trang chủ và tải lại trực tiếp `/ar` để kiểm tra SPA rewrite.
2. Mở DevTools > Network, xác nhận `/chamsacviet/ar/experiences` gọi đúng backend và không có lỗi CORS.
3. Trên điện thoại, mở `/ar` bằng HTTPS, cấp quyền camera và quét thẻ Hồ Gươm.
4. Xác nhận model Tháp Rùa tải thành công và không có lỗi CORS từ `assets.chamsacviet.io.vn`.
5. Kiểm tra đăng nhập Google và URL trở về sau thanh toán nếu các tính năng này được bật.

## Google Analytics 4

1. Trong GA4, mở **Admin → Data streams → Web**. Tại luồng của website, tắt **Enhanced measurement** để lượt xem và các thao tác do frontend chọn gửi không bị Google tag đo tự động thêm.
2. Trong Vercel, đặt `VITE_GA_MEASUREMENT_ID=G-RN92K6YJWB` cho **Production**. Đây là mã của luồng `chamsacviet.io.vn`. Bản deploy tiếp theo sẽ lấy biến này khi build. Có thể dùng Measurement ID của luồng thử nghiệm riêng trong `frontend/.env.local` hoặc trên Preview. Vite bật `debug_mode` khi chạy `npm run dev`.
3. Mở website, chọn **Cho phép** và chuyển qua các trang. Dùng **Reports → Realtime** hoặc **Admin → DebugView** khi đang bật chế độ debug để kiểm tra mỗi lần chuyển trang tạo một `page_view`. Lựa chọn đo lường có thể đổi trong **Chính sách bảo mật**. [Hướng dẫn kiểm tra GA4](https://developers.google.com/analytics/devguides/collection/ga4/troubleshoot)

| Sự kiện | Thời điểm ghi nhận |
| --- | --- |
| `page_view` | Mở hoặc chuyển giữa các trang được đo. URL gửi đi chỉ chứa origin và đường dẫn, vì vậy không giữ tham số UTM. |
| `view_item`, `add_to_cart`, `begin_checkout` | Tải thành công chi tiết sản phẩm, thêm sản phẩm thành công, hoặc chọn tiếp tục thanh toán trong giỏ hàng. |
| `purchase` | Trang thanh toán nhận trạng thái `paid` từ backend. `transaction_id` giúp GA4 gộp lần gửi trùng. Giá trị tính bằng VND và phí giao hàng có tham số riêng. Giao dịch hoàn tất khi khách không mở trang xác nhận vẫn được ghi trong hệ thống đơn hàng, nhưng có thể thiếu trong GA4. |
| `ar_scan_start`, `ar_camera_ready`, `ar_camera_error` | Bắt đầu quét, camera đã sẵn sàng, hoặc khởi động thất bại. |
| `ar_target_recognized`, `ar_heritage_open` | Nhận diện lần đầu một địa danh trong phiên camera, hoặc mở chi tiết địa danh từ camera/danh mục. |

Để phân tích WebAR theo địa danh, mã lỗi và nơi mở nội dung trong **Explore**, tạo các custom dimension phạm vi **Event** cho `heritage_id`, `error_code` và `view_source`. [Hướng dẫn tạo custom dimension](https://support.google.com/analytics/answer/14239696)
