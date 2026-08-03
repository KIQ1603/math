# HƯỚNG DẪN XÂY DỰNG PHẦN MỀM — MATHVERSE

> Tài liệu này là "kim chỉ nam" thực thi, nối 3 tài liệu đã có thành 1 lộ trình code thực tế:
> - `spec_full_v2_complete.md` — đặc tả chức năng (18 module, role, business rules, luồng)
> - `schema_full_v5.dbml` — cấu trúc database (44 bảng)
> - `tech_stack_aws.md` — công nghệ & hạ tầng AWS
>
> Nguyên tắc xuyên suốt: **làm đúng thứ tự phụ thuộc, xong module nào chắc module đó mới sang module tiếp theo** — không chạy song song nhiều module core cùng lúc khi đội nhỏ, vì rất dễ phải sửa lại schema giữa chừng.

---

# MỤC LỤC

0. Nguyên tắc thực hiện chung
1. Chuẩn bị dự án (repo, công cụ, môi trường)
2. Cấu trúc thư mục Backend (NestJS)
3. Cấu trúc thư mục Frontend (Next.js)
4. Lộ trình xây dựng theo giai đoạn (Phase 0 → Phase 6)
5. Quy trình chuẩn cho MỖI module (checklist lặp lại)
6. Coding convention & best practices
7. Chiến lược kiểm thử (testing)
8. CI/CD chi tiết
9. Checklist bảo mật
10. Checklist tối ưu hiệu năng
11. Quy trình deploy Production & giám sát sau launch

---

# 0. NGUYÊN TẮC THỰC HIỆN CHUNG

1. **Schema trước, code sau** — mọi module bắt đầu bằng việc chạy Prisma migrate đúng phần schema của module đó, không viết API khi bảng chưa tồn tại.
2. **Module nào cũng đi qua đủ 4 bước**: Migration DB → Service/Logic → API (Controller) → Test nhanh bằng Postman/Swagger — trước khi đụng vào Frontend của module đó.
3. **Không tối ưu sớm** — các bảng cache (`exam_student_stats`), search engine riêng, sharding... đã ghi rõ trong doc là "chưa cần ở MVP". Bám sát điều này, đừng tự ý làm trước.
4. **Một service = một transaction rõ ràng** — các luồng có nhiều bước ghi DB liên quan nhau (vd "nộp bài học → cộng EXP → cập nhật streak") phải nằm trong 1 Prisma transaction (`$transaction`), tránh lệch dữ liệu nếu 1 bước lỗi giữa chừng.
5. **Nhánh Git theo module**: `feature/module-02-lophoc`, `feature/module-04-nganhangcauhoi`... — dễ review, dễ revert nếu 1 module có bug mà không ảnh hưởng module khác.

---

# 1. CHUẨN BỊ DỰ ÁN

### 1.1 Cấu trúc repo

Khuyến nghị **monorepo** (1 repo chứa cả backend + frontend) vì đội nhỏ, dễ đồng bộ version, dễ chia sẻ type giữa BE/FE:

```
mathverse/
├── apps/
│   ├── api/          # NestJS backend
│   └── web/           # Next.js frontend
├── packages/
│   └── shared-types/  # Type dùng chung (vd enum status, DTO interface)
├── docs/
│   ├── spec_full_v2_complete.md
│   ├── schema_full_v5.dbml
│   └── tech_stack_aws.md
├── .github/workflows/
├── package.json        # dùng pnpm workspace hoặc turborepo
└── turbo.json
```

Công cụ quản lý monorepo: **pnpm workspaces + Turborepo** — build/cache nhanh, không cần Nx phức tạp cho quy mô này.

### 1.2 Công cụ khởi tạo

```bash
# Backend
npx @nestjs/cli new apps/api
cd apps/api && pnpm add @prisma/client prisma bullmq ioredis socket.io class-validator class-transformer

# Frontend
npx create-next-app@latest apps/web --typescript --tailwind --app
cd apps/web && pnpm add @tanstack/react-query katex tiptap
```

### 1.3 Môi trường

- **Local dev**: Docker Compose chạy Postgres + Redis local (không cần RDS/ElastiCache thật khi code local) — file `docker-compose.dev.yml` với 2 service `postgres:16` và `redis:7`.
- **3 môi trường**: `local` → `staging` (AWS, dùng để test trước khi lên thật) → `production`. Biến môi trường quản lý qua `.env` (local) và **Secrets Manager** (staging/production), không commit `.env` thật lên git.

---

# 2. CẤU TRÚC THƯ MỤC BACKEND (NestJS)

Chia module trong code **khớp 1:1 với 18 module trong tài liệu đặc tả** — giúp bất kỳ ai đọc doc cũng tìm đúng code tương ứng ngay:

```
apps/api/src/
├── main.ts
├── app.module.ts
├── prisma/
│   ├── schema.prisma
│   └── migrations/
├── common/                    # dùng chung toàn hệ thống
│   ├── guards/                 # JwtAuthGuard, RolesGuard, TenantGuard
│   ├── decorators/              # @CurrentUser(), @Roles()
│   ├── filters/                 # exception filter chuẩn hóa lỗi trả về
│   ├── interceptors/             # logging, transform response
│   └── pipes/                   # validation pipe chung
├── modules/
│   ├── 01-auth/                 # đăng ký/đăng nhập/quên mật khẩu/session
│   ├── 02-users/                 # hồ sơ, presence (heartbeat)
│   ├── 03-classes/               # lớp học, thành viên, thông báo lớp
│   ├── 04-curriculum/            # chương trình học, bài học
│   ├── 05-questions/              # ngân hàng câu hỏi
│   ├── 06-practice/               # bài luyện tập
│   ├── 07-assignments/            # bài tập
│   ├── 08-exams/                  # kiểm tra/đề thi
│   ├── 09-memberships/            # gói thành viên & thanh toán
│   ├── 10-notifications/          # thông báo
│   ├── 11-gamification/           # EXP, huy hiệu, streak
│   ├── 12-schedule/                # lịch học
│   ├── 13-class-chat/              # chat lớp (Socket.IO gateway ở đây)
│   ├── 14-lesson-social/           # đánh giá & bình luận bài học
│   ├── 15-ai-assistant/            # trợ lý AI
│   ├── 16-statistics/              # thống kê (đọc dữ liệu từ các module khác)
│   └── 17-admin/                   # quản trị hệ thống, danh mục lookup
├── queue/                       # BullMQ processors (email, tính EXP async...)
└── config/                      # đọc biến môi trường, cấu hình theo môi trường
```

Mỗi thư mục module con theo khuôn cố định của NestJS:
```
04-curriculum/
├── curriculum.module.ts
├── curriculum.controller.ts
├── curriculum.service.ts
└── dto/
    ├── create-lesson.dto.ts
    └── update-lesson.dto.ts
```

---

# 3. CẤU TRÚC THƯ MỤC FRONTEND (Next.js App Router)

Chia theo **route + role** vì 3 role có giao diện khác biệt rõ (học sinh học, giáo viên soạn bài, admin quản trị):

```
apps/web/src/
├── app/
│   ├── (marketing)/              # landing page công khai
│   │   └── page.tsx
│   ├── (auth)/
│   │   ├── login/
│   │   └── register/
│   ├── (student)/                 # yêu cầu role=student
│   │   ├── dashboard/
│   │   ├── classes/[id]/
│   │   ├── lessons/[id]/
│   │   ├── practice/[setId]/
│   │   ├── exams/[id]/
│   │   └── ai-assistant/
│   ├── (teacher)/                 # yêu cầu role=teacher
│   │   ├── classes/[id]/manage/
│   │   ├── questions/
│   │   ├── exams/create/
│   │   └── assignments/[id]/grade/
│   └── (admin)/                    # yêu cầu role=admin
│       ├── users/
│       ├── settings/
│       └── analytics/
├── components/
│   ├── ui/                        # shadcn/ui components
│   └── shared/                     # component dùng chung nhiều role (MathRenderer, ExamCard...)
├── lib/
│   ├── api-client.ts               # wrapper gọi API backend, tự đính JWT
│   ├── socket-client.ts             # kết nối Socket.IO cho chat/thông báo realtime
│   └── query-keys.ts                 # chuẩn hóa key cho TanStack Query
└── middleware.ts                    # chặn route theo role ngay tại middleware Next.js
```

**Route group `(student)/(teacher)/(admin)`** dùng tính năng Route Groups của Next.js — không ảnh hưởng URL thật, chỉ để tổ chức code + áp `layout.tsx` kiểm tra quyền riêng cho từng nhóm.

---

# 4. LỘ TRÌNH XÂY DỰNG THEO GIAI ĐOẠN

Bám sát đúng "Thứ tự khuyến nghị" đã chốt trong `spec_full_v2_complete.md`, chia thành 6 phase — mỗi phase xong mới sang phase sau, **không nhảy cóc**.

## Phase 0 — Nền móng hạ tầng (làm 1 lần, trước mọi module)
- Khởi tạo repo, Docker Compose local
- Setup Prisma, kết nối Postgres
- Setup ESLint/Prettier chung, cấu hình CI chạy lint+test
- Setup `common/` (guards, filters, decorators) — làm 1 lần dùng cho toàn bộ module sau
- Deploy khung rỗng lên AWS staging (ECS chạy được "Hello World", RDS kết nối được) — **xác nhận pipeline deploy chạy được TRƯỚC khi viết nghiệp vụ**, tránh cuối dự án mới phát hiện lỗi hạ tầng

## Phase 1 — Nhóm nền tảng
- **Module 01 Tài khoản** + **Module 12 Session**: đăng ký/đăng nhập/JWT/refresh token
- **Module 18 Presence**: heartbeat (nhẹ, làm kèm luôn vì chỉ 1 cột + 1 API)
- **Module 02 Lớp học**: tạo lớp, join bằng mã, duyệt thành viên
- Mốc kiểm tra: giáo viên tạo được tài khoản, tạo lớp, học sinh join và được duyệt — luồng end-to-end đầu tiên chạy được

## Phase 2 — Nhóm nội dung học tập
- **Module 03 Chương trình học & Bài học**: khối lớp, bộ sách, chương/chủ đề, soạn bài học
- **Module 04 Ngân hàng câu hỏi**: 6 loại câu hỏi, rich-text editor có LaTeX + ảnh
- **Module 05 Bài luyện tập**: gắn câu hỏi vào bài học, học sinh làm + tự chấm
- Mốc kiểm tra: giáo viên soạn xong 1 bài học có luyện tập, học sinh học và làm luyện tập được điểm ngay

## Phase 3 — Nhóm đánh giá năng lực (phần nghiệp vụ nặng nhất)
- **Module 06 Bài tập**: giao lớp, nộp, chấm tay câu tự luận
- **Module 07 Kiểm tra/Đề thi**: ma trận đề, random câu hỏi, mã đề riêng, kho đề thi (`scope=library`)
- Đây là phase phức tạp nhất — nên **viết unit test kỹ cho phần chấm điểm và random đề** trước khi làm UI, vì sai ở đây ảnh hưởng trực tiếp uy tín sản phẩm (điểm sai)

## Phase 4 — Nhóm giá trị cộng thêm
- **Module 10 Thông báo**
- **Module 11 Gamification** (EXP/huy hiệu/streak)
- **Module 13 Lịch học**
- **Module 14 Chat lớp** (bắt đầu cần Socket.IO thật)
- **Module 15 Đánh giá & bình luận bài học**
- **Module 16 Trợ lý AI**
- Các module này phụ thuộc dữ liệu thật từ Phase 1-3 đã hoạt động ổn định — làm sớm hơn sẽ không có gì để tích hợp/test thật

## Phase 5 — Nhóm vận hành & kinh doanh
- **Module 09 Gói thành viên & Thanh toán** (tích hợp VNPay/PayOS)
- **Module 17 Quản trị hệ thống** (danh mục lookup, dashboard admin)
- **Module 08 Thống kê** (viết sau cùng trong nhóm này vì cần dữ liệu từ TẤT CẢ module trước để có gì mà thống kê)

## Phase 6 — Polish & Production-ready
- Audit bảo mật toàn hệ thống (mục 9)
- Tối ưu hiệu năng, load test (mục 10)
- Viết tài liệu API (Swagger hoàn chỉnh)
- Chuẩn bị dữ liệu seed cho demo/UAT
- Deploy production thật, giám sát 1-2 tuần đầu sát sao

---

# 5. QUY TRÌNH CHUẨN CHO MỖI MODULE (checklist lặp lại)

Áp dụng cho từng module ở Phase 1-5, theo đúng thứ tự — không đảo bước:

```
□ 1. Đọc lại phần module tương ứng trong spec_full_v2_complete.md
     (bảng chức năng theo role + business rules + luồng)
□ 2. Viết/migrate đúng phần Prisma schema của module (đối chiếu schema_full_v5.dbml)
□ 3. Viết Service — xử lý business rules TRƯỚC, chưa quan tâm HTTP
□ 4. Viết DTO + validation (class-validator) khớp với input đã định nghĩa trong luồng
□ 5. Viết Controller — áp đúng Guard theo bảng phân quyền role của module đó
□ 6. Test thủ công qua Swagger/Postman theo ĐÚNG luồng đã viết trong doc (step-by-step)
□ 7. Viết unit test cho các rule dễ sai (vd: validate exam_category khớp program_type)
□ 8. Build Frontend cho module (đúng route group role tương ứng)
□ 9. Test tích hợp FE-BE theo đúng luồng người dùng thật
□ 10. Code review + merge vào nhánh chính
```

**Lý do làm Service trước Controller**: business rules là phần dễ sai và khó sửa nhất — tách riêng để test logic thuần (không cần mock HTTP request) nhanh hơn nhiều.

---

# 6. CODING CONVENTION & BEST PRACTICES

### 6.1 Đặt tên
- Bảng DB: số nhiều, snake_case (`class_members`) — đã chuẩn theo DBML.
- Prisma model: số ít, PascalCase (`ClassMember`) — Prisma tự map.
- API endpoint: số nhiều, kebab-case (`/class-members`, không phải `/classMembers`).
- DTO: `CreateXDto`, `UpdateXDto`, `XResponseDto`.

### 6.2 Xử lý lỗi thống nhất
Toàn bộ lỗi trả về theo 1 format cố định (làm ở `common/filters/`):
```json
{ "statusCode": 400, "message": "Email đã được sử dụng", "error": "Bad Request" }
```
Không để lỗi thô (stack trace) lộ ra ngoài production.

### 6.3 Validate 2 lớp
- **DTO validation** (class-validator): kiểm tra định dạng input (email đúng dạng, string không rỗng...).
- **Business rule validation** (trong Service): kiểm tra logic nghiệp vụ (vd "exam_category phải khớp program_type của lớp") — đây là phần **không** thể validate bằng decorator đơn giản, phải viết tay theo đúng rule đã ghi trong doc.

### 6.4 Transaction cho luồng nhiều bước
Ví dụ chuẩn (module Gamification, luồng 13.4 trong doc):
```typescript
await this.prisma.$transaction(async (tx) => {
  await tx.lessonProgress.update({ where: {...}, data: { isCompleted: true } });
  await tx.userExpLog.create({ data: { userId, amount: 10, reason: 'lesson_completed' } });
  await this.updateStreak(tx, userId);
});
```

### 6.5 Không lộ logic tính điểm ra Frontend
`correct_answer` của câu hỏi **không bao giờ** trả về cho học sinh trước khi nộp bài — API lấy danh sách câu hỏi để làm bài phải lọc bỏ field này ở tầng Service (dùng Prisma `select` tường minh, không `select *`).

---

# 7. CHIẾN LƯỢC KIỂM THỬ

| Loại test | Công cụ | Ưu tiên cho |
|---|---|---|
| Unit test | Jest (có sẵn trong NestJS) | Logic chấm điểm, random đề theo ma trận, tính streak/EXP — mọi rule "dễ sai" đã liệt kê ở mục 5 |
| Integration test | Jest + Supertest | Các luồng API quan trọng: đăng ký→đăng nhập, tạo đề→làm đề→chấm điểm |
| E2E test (tùy chọn, làm sau) | Playwright | Luồng người dùng đầy đủ qua UI thật, chỉ cần cho các luồng tiền bạc (thanh toán) và thi cử (làm đề) |
| Load test | k6 hoặc Artillery | Chạy trước khi launch thật, đặc biệt endpoint làm đề thi (nhiều học sinh cùng vào 1 lúc lúc thi) |

**Ưu tiên**: Với đội nhỏ, không cần coverage 100% — tập trung test kỹ **Module 07 (Đề thi)** và **Module 09 (Thanh toán)** vì đây là 2 nơi lỗi gây hậu quả nghiêm trọng nhất (điểm sai, mất tiền).

---

# 8. CI/CD CHI TIẾT

```
.github/workflows/
├── ci.yml           # chạy khi có PR: lint + test + build thử
└── deploy.yml        # chạy khi merge vào main: build Docker -> push ECR -> deploy ECS
```

**`ci.yml`** (mọi Pull Request):
```
1. Checkout code
2. Cài dependencies (pnpm install, cache theo lockfile)
3. Lint (eslint) toàn bộ apps/api và apps/web
4. Chạy unit test + integration test
5. Build thử (đảm bảo không lỗi compile) - build cả api và web
6. (Chặn merge nếu bước nào fail)
```

**`deploy.yml`** (merge vào `main` → tự deploy staging; tag `v*` → deploy production):
```
1. Build Docker image (backend)
2. Push lên Amazon ECR
3. Chạy Prisma migrate (migrate deploy) nhắm vào RDS đúng môi trường
4. Update ECS service với image mới (rolling deploy, không downtime)
5. Deploy frontend qua Amplify Hosting (tự trigger khi push nhánh liên kết)
6. Gửi thông báo Slack/Discord kết quả deploy
```

Nguyên tắc quan trọng: **migration DB chạy TRƯỚC khi ECS nhận traffic từ container mới** — tránh tình trạng code mới gọi cột/bảng chưa tồn tại.

---

# 9. CHECKLIST BẢO MẬT

```
□ Password hash bằng bcrypt (salt rounds >= 10) - đã ghi trong Module 01
□ JWT access token hạn ngắn (15 phút) + refresh token trong bảng sessions (Module 12)
□ Mọi API check thứ tự: Auth -> Tenant -> Role -> Ownership (nguyên tắc gốc trong spec)
□ Rate limit đăng nhập: 5 lần sai/15 phút (đã ghi trong Module 01)
□ Validate input 2 lớp (mục 6.3) - chặn injection qua DTO
□ correct_answer KHÔNG trả về trước khi nộp bài (mục 6.5)
□ Webhook thanh toán PHẢI verify chữ ký trước khi update payments.status
□ Secrets (DB password, API key AI, key cổng thanh toán) nằm trong AWS Secrets Manager,
  KHÔNG commit vào git, KHÔNG hardcode trong code
□ CORS chỉ cho phép đúng domain frontend, không để '*'
□ Upload file (ảnh, PDF) giới hạn định dạng + dung lượng, scan virus nếu ngân sách cho phép
□ HTTPS bắt buộc toàn bộ (ACM + CloudFront/ALB đã có sẵn trong kiến trúc AWS)
```

---

# 10. CHECKLIST TỐI ƯU HIỆU NĂNG

```
□ Index đúng theo DBML đã thiết kế - đừng bỏ sót khi viết Prisma schema
□ KHÔNG cache sớm (exam_student_stats, thống kê...) - chỉ thêm khi đo được nghẽn thật
□ Dùng Prisma `select` tường minh, tránh load thừa cột (đặc biệt cột `content`/`solution`
  dạng HTML dài trong bảng questions - danh sách rút gọn không cần load full content)
□ Phân trang (pagination) bắt buộc cho mọi API trả danh sách
  (câu hỏi, học sinh, thông báo, lịch sử làm bài...) - không trả hết 1 lần
□ Ảnh/video luôn qua CloudFront, không serve trực tiếp từ S3/backend
□ Redis cache cho dữ liệu đọc nhiều - ít đổi (danh mục lookup: roles, program_types,
  difficulty_levels... - gần như không đổi, cache 1h là hợp lý)
□ Socket.IO dùng Redis adapter ngay từ khi có >1 container ECS (đã ghi trong tech doc)
□ Giới hạn kích thước upload ảnh trong câu hỏi/bài học (nén phía client trước khi upload)
```

---

# 11. QUY TRÌNH DEPLOY PRODUCTION & GIÁM SÁT SAU LAUNCH

### 11.1 Trước khi bấm nút launch
```
□ Chạy hết checklist bảo mật (mục 9) và hiệu năng (mục 10)
□ Backup RDS thủ công 1 lần trước khi migrate production lần đầu
□ Seed dữ liệu lookup bắt buộc (roles, program_types, question_types, exam_categories,
  difficulty_levels, payment_methods, membership_plans) - đã có sẵn ở tài liệu seed data
□ Test luồng thanh toán thật với số tiền nhỏ trước khi mở cho người dùng thật
□ Cấu hình AWS Budgets cảnh báo chi phí (đã đề cập ở tech doc)
```

### 11.2 Giám sát 1-2 tuần đầu sau launch
```
□ Theo dõi CloudWatch: CPU/RAM ECS, connection pool RDS - phát hiện sớm nghẽn
□ Theo dõi Sentry (nếu đã gắn): lỗi runtime xảy ra thật ở production mà test chưa bắt được
□ Theo dõi webhook thanh toán: đối soát payments.status='success' với số tiền
  thực nhận từ cổng thanh toán - làm thủ công vài ngày đầu cho chắc
□ Thu thập feedback người dùng đầu tiên - đặc biệt phần chấm điểm và làm đề thi
  (nơi rủi ro nghiệp vụ cao nhất theo mục 7)
```

---

## TÓM TẮT LỘ TRÌNH (nhìn nhanh)

```
Phase 0: Hạ tầng nền tảng (repo, CI/CD, deploy khung rỗng chạy được)
Phase 1: Tài khoản + Session + Presence + Lớp học
Phase 2: Chương trình học + Ngân hàng câu hỏi + Bài luyện tập
Phase 3: Bài tập + Đề thi (test kỹ nhất)
Phase 4: Thông báo + Gamification + Lịch học + Chat + Đánh giá bài học + AI
Phase 5: Thanh toán + Quản trị + Thống kê
Phase 6: Bảo mật + Hiệu năng + Deploy production + Giám sát
```

Mỗi phase đều đi qua đủ 10 bước ở mục 5 cho từng module con bên trong — không có module nào được "làm tắt" bỏ qua bước test trước khi sang module tiếp theo.