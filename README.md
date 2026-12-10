# Let's Hear — Frontend

Ứng dụng React và Vite. Chạy các lệnh từ thư mục chứa `package.json`.

## Chạy local

```powershell
Copy-Item .env.example .env
npm ci
npm run dev
```

Chỉ sao chép `.env.example` khi chưa có `.env`. Biến `VITE_API_BASE_URL` trong ví dụ trỏ tới backend local ở `http://localhost:5000/api`.

## Triển khai lên Vercel

1. Push mã nguồn lên GitHub và import repository vào Vercel. Nếu repository chứa cả `fe` và `be`, đặt **Root Directory** của dự án frontend là `fe`.
2. Dùng preset **Vite**. Build command là `npm run build` và output directory là `dist`.
3. Để frontend dùng API cùng origin, giữ `VITE_API_BASE_URL` trống trên Vercel hoặc đặt thành `/api`. `vercel.json` chuyển tiếp `/api` và `/uploads` đến backend `https://letshearbe.vercel.app`. Rewrite cuối hỗ trợ mở trực tiếp các URL React Router.
4. Khi đã có URL frontend chính thức, đặt `CLIENT_URL` trên dự án Vercel của backend thành origin đó nếu muốn email tài khoản trỏ đúng về frontend, rồi redeploy backend.
