# TÀI LIỆU CÔNG NGHỆ & KIẾN TRÚC TRIỂN KHAI (AWS)

## 1. TỔNG QUAN KIẾN TRÚC

```
                         ┌─────────────────────┐
                         │   Route 53 (DNS)     │
                         └──────────┬───────────┘
                                    │
                         ┌──────────▼───────────┐
                         │   CloudFront (CDN)    │
                         └──────────┬───────────┘
                    ┌───────────────┼────────────────┐
                    ▼                                ▼
        ┌───────────────────────┐        ┌─────────────────────────┐
        │  Frontend (Next.js)    │        │   S3 (video/pdf/ảnh)     │
        │  AWS Amplify Hosting   │        │   + CloudFront cache     │
        └───────────┬────────────┘        └─────────────────────────┘
                     │ REST API + WebSocket
                     ▼
        ┌───────────────────────────────────┐
        │  Application Load Balancer (ALB)    │
        │  (sticky session cho Socket.IO)     │
        └───────────────┬─────────────────────┘
                         ▼
        ┌───────────────────────────────────┐
        │   ECS Fargate (NestJS containers)   │◄──── Auto Scaling
        │   - REST API                        │
        │   - Socket.IO gateway               │
        │   - BullMQ worker (job nền)          │
        └──────┬─────────────────┬────────────┘
               ▼                 ▼
   ┌───────────────────┐  ┌──────────────────────┐
   │  RDS PostgreSQL     │  │  ElastiCache Redis     │
   │  (Multi-AZ)         │  │  (cache + BullMQ queue)│
   └───────────────────┘  └──────────────────────┘

   Dịch vụ hỗ trợ khác:
   - SES          : gửi email (reset password, thông báo)
   - Secrets Manager : lưu DB credentials, API key (AI, thanh toán)
   - CloudWatch   : log + metric + alarm
   - SQS (tùy chọn) : hàng đợi thay BullMQ nếu muốn AWS-native hoàn toàn
```

---

## 2. BẢNG CÔNG NGHỆ ĐẦY ĐỦ (kèm dịch vụ AWS tương ứng)

### 2.1 Backend

| Thành phần | Công nghệ | Dịch vụ AWS | Ghi chú |
|---|---|---|---|
| Framework | NestJS (Node.js + TypeScript) | ECS Fargate | Chạy trong container Docker, không quản lý server thủ công |
| ORM | Prisma | — | Migration chạy như 1 bước trong CI/CD trước khi deploy |
| Realtime | Socket.IO | ECS Fargate + ALB (sticky session) | Cần Redis adapter (`@socket.io/redis-adapter`) để hoạt động đúng khi có >1 container |
| Queue / job nền | BullMQ | ElastiCache Redis | Gửi email, tính EXP, kiểm tra membership sắp hết hạn |
| Cron job | `@nestjs/schedule` | chạy trong 1 container ECS riêng (hoặc EventBridge Scheduler gọi API nội bộ) | Tránh chạy cron trùng lặp trên nhiều container cùng lúc |

### 2.2 Database & Cache

| Thành phần | Công nghệ | Dịch vụ AWS | Ghi chú |
|---|---|---|---|
| DB chính | PostgreSQL 16 | **RDS PostgreSQL** (giai đoạn đầu) → **Aurora PostgreSQL** (khi cần scale) | Bật Multi-AZ ngay từ đầu nếu ngân sách cho phép — tự failover khi instance chính lỗi |
| Cache | Redis | ElastiCache for Redis | Dùng chung cho: cache thống kê, session tạm, BullMQ |
| Backup | Automated snapshot | RDS tự động backup hàng ngày, retention 7-30 ngày tùy cấu hình | Bật point-in-time recovery |

### 2.3 Lưu trữ & phân phối nội dung

| Thành phần | Công nghệ | Dịch vụ AWS |
|---|---|---|
| Lưu video/PDF/ảnh | Object storage | S3 (bucket riêng cho từng loại: `mathverse-videos`, `mathverse-uploads`) |
| CDN | — | CloudFront đặt trước S3 + trước ALB |
| Video streaming (nếu cần chống tải trái phép) | — | S3 + CloudFront Signed URL (đủ dùng ở MVP, chưa cần dịch vụ streaming chuyên biệt) |

### 2.4 Frontend

| Thành phần | Công nghệ | Dịch vụ AWS |
|---|---|---|
| Framework | Next.js (React) | **AWS Amplify Hosting** (hỗ trợ SSR sẵn, tự build/deploy từ GitHub) |
| State/data fetching | TanStack Query | — |
| UI | Tailwind CSS + shadcn/ui | — |
| LaTeX | KaTeX | — |
| Rich text editor | Tiptap | — |

### 2.5 Trợ lý AI & Thanh toán

| Thành phần | Công nghệ | Ghi chú |
|---|---|---|
| AI Model | Claude API / GPT-4o-class (có vision) | Backend gọi, **không** để frontend gọi thẳng — kiểm soát giới hạn theo gói thành viên (Module 8/17) |
| Thanh toán | VNPay / PayOS, thêm SDK Momo/ZaloPay nếu cần | Webhook **bắt buộc verify chữ ký** trước khi update `payments.status` |
| Gửi email | AWS SES | Rẻ hơn nhiều so với dịch vụ email thứ 3 khi đã dùng AWS |

### 2.6 Vận hành & bảo mật

| Thành phần | Dịch vụ AWS |
|---|---|
| Secrets (DB password, API key) | **Secrets Manager** (không đặt trong `.env` commit lên git) |
| Log & Alarm | **CloudWatch Logs** + CloudWatch Alarms (báo khi CPU/RAM/DB connection vượt ngưỡng) |
| CI/CD | GitHub Actions → build Docker image → push **ECR** → deploy **ECS** |
| SSL/Domain | **Route 53** + **ACM** (chứng chỉ SSL miễn phí, tự gia hạn) |
| Theo dõi lỗi runtime (khuyến nghị thêm ngoài AWS) | Sentry (free tier đủ dùng cho MVP) |

---

## 3. VÌ SAO CHỌN CÁC DỊCH VỤ NÀY (thay vì lựa chọn AWS-native "thuần" hơn)

- **ECS Fargate thay vì Lambda**: hệ thống có Socket.IO (kết nối lâu dài) — không hợp với mô hình serverless của Lambda (chạy ngắn hạn, không giữ kết nối). Fargate cho container chạy liên tục, phù hợp hơn.
- **BullMQ + Redis thay vì SQS hoàn toàn**: vì đã cần Redis cho cache và Socket.IO adapter rồi, dùng luôn Redis cho queue giúp **giảm 1 dịch vụ cần quản lý** thay vì tách riêng SQS. Khi hệ thống lớn hơn nhiều, có thể tách các job nặng (import Excel hàng nghìn câu hỏi, chấm bài AI hàng loạt) sang SQS riêng.
- **RDS trước, Aurora sau**: RDS PostgreSQL rẻ hơn đáng kể ở giai đoạn ít người dùng; Aurora PostgreSQL tương thích 100% nên chuyển đổi sau này chỉ là thao tác migration dữ liệu, không phải viết lại code.
- **Amplify Hosting cho Next.js**: đỡ phải tự cấu hình ECS + ALB riêng cho frontend, Amplify xử lý sẵn SSR/build/deploy từ GitHub, tốc độ triển khai MVP nhanh hơn.

---

## 4. LỘ TRÌNH SCALE (khi nào đổi gì)

| Giai đoạn | Ngưỡng | Hành động |
|---|---|---|
| MVP | < 5.000 người dùng | 1 RDS instance (Single-AZ), 1-2 task ECS Fargate, Redis 1 node nhỏ |
| Tăng trưởng | 5.000 – 50.000 | Bật Multi-AZ RDS, thêm **read replica** cho các query thống kê nặng (Module 9), tăng số task ECS qua Auto Scaling |
| Mở rộng | 50.000 – 500.000 | Chuyển RDS → **Aurora PostgreSQL** (scale storage tự động, thêm nhiều read replica dễ hơn), tách BullMQ job nặng sang instance/SQS riêng |
| Quy mô lớn | > 500.000 | Cân nhắc tách DB theo domain (vd DB riêng cho Chat/Thông báo — dữ liệu it quan hệ hơn, tách ra giảm tải DB chính), thêm CDN cache tầng API cho các endpoint đọc nhiều (bảng xếp hạng, danh sách bài học công khai) |

**Nguyên tắc chung**: không cần build sẵn cho quy mô "quy mô lớn" ngay từ đầu — kiến trúc ở mục 1 đã đủ để chuyển tiếp dần qua từng giai đoạn mà không phải viết lại code, chỉ đổi cấu hình hạ tầng.

---

## 5. ƯỚC TÍNH CHI PHÍ THAM KHẢO (giai đoạn MVP, khu vực ap-southeast-1 Singapore)

| Dịch vụ | Cấu hình gợi ý | Ước tính/tháng |
|---|---|---|
| RDS PostgreSQL | db.t4g.small, Single-AZ | ~25-35 USD |
| ElastiCache Redis | cache.t4g.micro | ~12-15 USD |
| ECS Fargate | 1-2 task, 0.5 vCPU/1GB mỗi task | ~15-30 USD |
| S3 + CloudFront | tùy dung lượng video | ~10-30 USD (tăng theo lượng truy cập) |
| Amplify Hosting | build + hosting Next.js | ~5-15 USD |
| SES | theo số email gửi | rất rẻ, gần như miễn phí ở lượng nhỏ |
| **Tổng ước tính MVP** | | **~70-130 USD/tháng** |

*Đây là số tham khảo, thực tế phụ thuộc lượng traffic/video — nên bật **AWS Budgets** để cảnh báo sớm nếu chi phí vượt dự kiến.*

---

## 6. TÓM TẮT STACK

```
Backend      : NestJS (TypeScript) + Prisma
Database     : PostgreSQL (RDS -> Aurora khi scale)
Cache/Queue  : Redis (ElastiCache) + BullMQ
Realtime     : Socket.IO (Redis adapter)
Frontend     : Next.js + Tailwind + shadcn/ui + TanStack Query
File storage : S3 + CloudFront
AI           : Claude/GPT API (gọi qua backend, không lộ key ra frontend)
Thanh toán   : VNPay/PayOS + webhook verify signature
Triển khai   : ECS Fargate (backend) + Amplify Hosting (frontend), toàn bộ trên AWS
CI/CD        : GitHub Actions -> ECR -> ECS
```