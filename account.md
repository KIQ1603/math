# Tài khoản test

Tài khoản thật trong database dev (`apps/api`, tenant_id=1), dùng để đăng nhập vào app thật (`apps/web`) — không phải các file HTML tĩnh trong `templateUI/`.

Đã seed roles + lookup data (`npx ts-node prisma/seed.ts`) và tạo 3 tài khoản dưới đây trực tiếp qua Prisma (mật khẩu hash bằng bcrypt, đúng chuẩn `auth.service.ts`). Đã verify đăng nhập thành công qua `POST /auth/login` (trả về 200 + accessToken/refreshToken).

| Vai trò | Email | Mật khẩu | Ghi chú |
|---|---|---|---|
| Học sinh | `student.test@mathlearn.dev` | `Test1234` | `roleCode: student` |
| Giáo viên | `teacher.test@mathlearn.dev` | `Test1234` | `roleCode: teacher` |
| Quản trị viên | `admin.test@mathlearn.dev` | `Test1234` | `roleCode: admin` — dùng để đăng nhập khu Admin thật (không phải mockRole trong templateUI) |

## Ghi chú

- Cả 3 tài khoản đều `is_active = true`, `email_verified = true` — đăng nhập được ngay, không cần xác thực OTP.
- Đăng nhập qua `POST /auth/login` với `{ "email": "...", "password": "Test1234" }`.
- Tài khoản admin ở đây **khác** với `localStorage.getItem('mockRole')` dùng trong các file tĩnh `templateUI/Manage/Admin/*.html` — mockRole chỉ là giả lập UI phía client, không có backend đứng sau, không liên quan gì tới tài khoản admin thật này.
- Muốn tạo thêm tài khoản: gọi `POST /auth/register` với `roleCode` là `student` hoặc `teacher` (đăng ký công khai chỉ cho 2 vai trò này). Tài khoản `admin` không tạo được qua API công khai — phải tạo trực tiếp qua Prisma (như 3 tài khoản trên) hoặc qua `POST /admin/users` bằng một tài khoản admin đã có sẵn.
