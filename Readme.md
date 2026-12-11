# Simple Fuel

Ứng dụng web tiếng Việt giúp theo dõi dinh dưỡng, cân nặng và mục tiêu vóc dáng cá nhân. Giao diện được thiết kế ưu tiên điện thoại, sử dụng React, Vite, Tailwind CSS, Firebase, Recharts và Lucide.

## Chạy trên máy

1. Cài Node.js 20 trở lên.
2. Sao chép `.env.example` thành `.env` và điền cấu hình Firebase, danh sách email được phép cùng Gemini API key.
3. Trong Firebase Console, bật Google ở mục Authentication và tạo cơ sở dữ liệu Cloud Firestore.
4. Chạy:

   ```sh
   npm install
   npm run dev
   ```

`npm run build` tạo bản triển khai trong thư mục `dist`.

## Triển khai GitHub Pages

Thêm các GitHub Actions Secrets sau trong Settings → Secrets and variables → Actions:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_ALLOWED_EMAILS` (email được phép, phân cách bằng dấu phẩy)
- `VITE_GEMINI_API_KEY`
- `VITE_GEMINI_MODEL` (không bắt buộc; mặc định `gemini-3.5-flash-lite`)

Workflow `.github/workflows/deploy.yml` tự build và triển khai khi có thay đổi trên nhánh `main`. Trong Settings → Pages, chọn GitHub Actions làm nguồn triển khai. Thêm tên miền GitHub Pages vào danh sách miền được phép trong Firebase Authentication.

## Dữ liệu Firestore

- `users/{uid}`: thông tin hồ sơ, mục tiêu và chỉ số dinh dưỡng.
- `users/{uid}/foodLogs/{logId}`: món ăn theo ngày.
- `users/{uid}/savedFoods/{foodId}`: món ăn thường dùng.
- `users/{uid}/weightLogs/{YYYY-MM-DD}`: cân nặng mới nhất trong ngày.

Firebase Web SDK được đóng gói vào ứng dụng trình duyệt; các giá trị cấu hình `VITE_*` không phải bí mật máy chủ. Hãy cấu hình Firestore Security Rules để chỉ tài khoản đã xác thực được đọc/ghi dữ liệu của chính UID đó.

Gemini API key được gọi từ trình duyệt nên sẽ xuất hiện trong bundle đã build; hãy giới hạn key cho Generative Language API, cấu hình quota và theo dõi mức sử dụng trong Google Cloud.
