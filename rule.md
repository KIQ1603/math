# RULE: XÂY DỰNG UI KHU VỰC ADMIN

> Đường dẫn bắt buộc: `templateUI/Manage/Admin/`
> File này là chỉ dẫn ĐẦY ĐỦ để tạo toàn bộ giao diện Admin — bám đúng tên file người dùng đã liệt kê,
> giữ nguyên vai trò từng file, và tự bổ sung các file còn thiếu theo đúng logic hệ thống đã thiết kế.
> Thiết kế UI phải đồng bộ design system đã dùng ở landing page MathVerse (xem mục 6).

---

## 0. RULE NỀN TẢNG — BẮT BUỘC ĐỌC TRƯỚC KHI LÀM BẤT KỲ FILE NÀO

Toàn bộ khu vực Admin chỉ thao tác trên **vùng nội dung "Hệ thống"** theo đúng `rule_phan_tach_noi_dung.md` đã chốt trước đó:

- Câu hỏi Admin tạo/sửa ở đây → luôn là `questions.owner_scope = 'system'`.
- Đề thi Admin tạo/sửa ở đây → luôn là `exams.scope = 'library'` (Kho đề thi hệ thống).
- Bài học/chương trình Admin tạo/sửa ở đây → `lessons`, `chapters`, `topics` chính thức của SGK/Chuyên đề.
- **KHÔNG BAO GIỜ** hiển thị câu hỏi/đề thi/bài tập riêng của giáo viên (`owner_scope='teacher'`, `exams.scope='class'`) trong bất kỳ trang Admin nào ở đây — trừ khi có trang riêng dạng "kiểm duyệt/hỗ trợ" (không nằm trong phạm vi các file dưới đây).

---

## 1. DANH SÁCH FILE ĐÃ CÓ — MÔ TẢ CHÍNH XÁC TỪNG FILE

### `config.html` — Cấu hình hệ thống
Trang 1 form nhiều tab/section:
- **Thông tin thương hiệu**: tên web, khẩu hiệu (slogan), logo (upload), icon/favicon (upload)
- **Liên hệ**: email hỗ trợ, hotline, địa chỉ trụ sở
- **Thanh toán**: bật/tắt từng `payment_methods` (bank_transfer, momo, zalopay, vnpay...), nhập API key/secret cổng thanh toán
- **Email SMTP**: host, port, username, password, email gửi đi mặc định — có nút "Gửi email test"
- **Bảo mật**: thời hạn access token, thời hạn refresh token, số lần đăng nhập sai tối đa trước khi khóa tạm (mặc định 5 lần/15 phút theo Module 1)
- Nguồn dữ liệu: bảng `system_settings` (key-value) + `payment_methods`

### `createquestion.html` — Tạo câu hỏi hệ thống
- Chọn Chương (SGK) hoặc Chủ đề (Chuyên đề) làm `parent_type`/`parent_id`
- Chọn loại câu hỏi (`question_types`): trắc nghiệm 1 đáp án, nhiều đáp án, đúng/sai nhiều ý, điền tự do, **điền số theo ô** (`fill_blank_number`), tự luận
- Chọn mức độ (`difficulty_levels`)
- Rich-text editor cho `content` (hỗ trợ LaTeX + chèn ảnh)
- Form đáp án **đổi động theo loại câu hỏi đã chọn** (xem cấu trúc JSON `correct_answer` trong DBML)
- Rich-text editor cho `solution` (bắt buộc, không cho lưu nếu trống)
- Nút "Lưu nháp" / "Xuất bản"
- **Dùng chung file này cho cả Tạo mới VÀ Sửa câu hỏi** — nếu URL có `?id=123` thì load dữ liệu câu hỏi đó vào form để sửa, nếu không có `id` thì là form tạo mới. (Đáp ứng yêu cầu "thêm cả sửa câu hỏi của admin" mà không cần tạo file riêng.)

### `curriculumtree.html` — Tạo chương trình học
- Giao diện dạng cây (tree view) 2 nhánh song song:
  - **SGK**: Khối lớp → Bộ sách → Chương → (Bài học nằm trong `managecurriculum.html`, không nằm ở đây)
  - **Chuyên đề**: Nhóm chuyên đề → Chủ đề
- Chức năng: thêm/sửa/xóa/kéo-thả sắp xếp thứ tự (`order_index`) ở từng cấp
- Đây là nơi dựng **khung** chương trình; nội dung bài học chi tiết (video/lý thuyết) thao tác ở `managecurriculum.html`

### `dashboard.html` — Bảng điều khiển Admin
Bố cục dạng lưới widget, gồm:
- Thống kê nhanh: tổng học sinh, tổng giáo viên, tổng lớp học, doanh thu tháng này
- **Biểu đồ lượt truy cập** (xem chi tiết mục 3 — bổ sung mới)
- Danh sách hoạt động gần đây (giao dịch mới, tài khoản mới đăng ký, báo cáo vi phạm nếu có)
- Cảnh báo nhanh: số gói thành viên sắp hết hạn trong 7 ngày, số giao dịch `pending` quá lâu chưa xử lý

### `manageblog.html` — Quản lý bài viết
- CRUD bài viết (tiêu đề, ảnh bìa, nội dung rich-text, trạng thái draft/published)
- Khung chuẩn bị sẵn cho việc đăng chéo sang Facebook/TikTok/Instagram/Threads sau này — hiện tại chỉ cần lưu `social_share_status` dạng JSON để mở rộng, chưa cần tích hợp API thật

### `managecoupon.html` — Quản lý mã giảm giá
CRUD mã giảm giá (xem bảng `coupons` mới ở mục 2 — bổ sung mới), gồm:
- Mã code, loại giảm (% hoặc số tiền cố định), giá trị giảm
- Giới hạn số lượt dùng, ngày bắt đầu/hết hạn
- Áp dụng cho gói thành viên nào (tất cả hoặc chỉ định `membership_plans` cụ thể)
- Bật/tắt hoạt động

### `managecurriculum.html` — Quản lý chương trình học (nội dung bài học)
- **Bắt buộc chia theo Khối lớp**, mỗi khối lớp hiển thị **nhiều bộ chương trình** mà Admin đã tạo ở `curriculumtree.html` (nhiều bộ sách SGK + nhiều nhóm chuyên đề cùng lúc), dạng tab hoặc dropdown chọn bộ chương trình trong khối đó
- Trong mỗi Chương/Chủ đề: danh sách bài học (`lessons`) — thêm/sửa/xóa, upload video, upload PDF, soạn lý thuyết (rich-text + LaTeX)
- Mỗi bài học có thể gắn "Bài luyện tập" (chọn câu hỏi hệ thống từ ngân hàng câu hỏi)
- Nút chuyển trạng thái `draft` ↔ `published`

### `managenotifi.html` — Quản lý thông báo
- Soạn & gửi thông báo broadcast (`notifications.type='system_broadcast'`) — chọn đối tượng nhận: tất cả / chỉ học sinh / chỉ giáo viên / theo khối lớp
- Xem lịch sử các broadcast đã gửi, số người đã đọc/chưa đọc

### `manageplan.html` — Quản lý gói thành viên
- CRUD `membership_plans`: tên gói, giá, thời hạn (ngày), mô tả quyền lợi (`features` dạng bật/tắt: giới hạn hỏi AI/ngày, truy cập kho đề thi, số lớp tối đa nếu là gói giáo viên...)
- Bật/tắt gói đang bán (`is_active`)

### `managesubcription.html` — Quản lý gói gia hạn cho từng tài khoản
- Danh sách `user_memberships` — lọc theo trạng thái (active/expired/cancelled), tìm theo tên/email user
- Admin có thể **gia hạn tay** hoặc **hủy** gói của 1 tài khoản cụ thể (trường hợp hỗ trợ khách hàng, không qua thanh toán bình thường)
- Hiển thị rõ nguồn gốc: gói này tạo ra từ giao dịch nào (link sang `managetransaction.html`)

### `managetransaction.html` — Quản lý giao dịch
- Danh sách `payments` — lọc theo trạng thái (pending/success/failed/refunded), theo phương thức thanh toán, theo khoảng thời gian
- Xem chi tiết: mã giao dịch cổng thanh toán (`provider_transaction_id`), số tiền, **mã giảm giá đã áp dụng nếu có** (xem mục 2)
- Nút "Đối soát thủ công" cho trường hợp webhook lỗi (đổi status tay, có ghi log ai thao tác)

### `manageuser.html` — Quản lý người dùng
- Danh sách toàn bộ user, lọc theo role (student/teacher/admin), tìm theo tên/email
- **Bắt buộc có 2 cột mới**: 
  - **Trạng thái hoạt động**: chấm tròn xanh nếu đang online (theo rule Module 18: `last_active_at >= now() - 10 phút`), xám nếu offline
  - **Hoạt động gần nhất**: hiển thị dạng "3 phút trước" / "2 ngày trước" (tính từ `users.last_active_at`), sort được theo cột này
- Chức năng: khóa/mở tài khoản, xem chi tiết hồ sơ, xem lịch sử gói thành viên của user đó (link nhanh sang `managesubcription.html`)

---

## 2. BỔ SUNG MỚI VÀO SCHEMA — MÃ GIẢM GIÁ (Coupon)

Bảng `coupons` **chưa từng có trong DB trước đó** — cần thêm mới:

```dbml
Table coupons {
  id                  integer [primary key]
  tenant_id           integer [not null, default: 1]
  code                varchar [not null, note: 'mã người dùng nhập, in hoa, vd SUMMER2026']
  discount_type       varchar [not null, note: 'percent | fixed_amount']
  discount_value      decimal [not null, note: 'nếu percent: 0-100; nếu fixed_amount: số tiền VND']
  applicable_plan_id  integer [note: 'NULL = áp dụng mọi gói, hoặc chỉ định 1 membership_plans cụ thể']
  max_uses            integer [note: 'NULL = không giới hạn']
  used_count          integer [default: 0]
  valid_from          timestamp
  valid_to            timestamp
  is_active           boolean [default: true]
  created_at          timestamp

  indexes { (tenant_id, code) [unique] }
}
```

Cập nhật bảng `payments` — thêm 2 cột:
```dbml
// Table payments, thêm:
coupon_id         integer [note: 'FK coupons - NULL nếu không dùng mã giảm giá']
discount_amount   decimal [default: 0, note: 'số tiền đã giảm - lưu lại để đối soát, không tính lại từ coupon vì coupon có thể bị sửa/xóa sau này']
```

**Business rule mới**:
- Khi user nhập mã giảm giá lúc thanh toán: validate `is_active=true`, còn hạn (`valid_from <= now() <= valid_to`), chưa vượt `max_uses`, khớp `applicable_plan_id` (nếu có chỉ định).
- Sau khi thanh toán **thành công** (không phải lúc tạo `payments`): `UPDATE coupons SET used_count = used_count + 1`.
- **Cần bổ sung UI phía User/Học sinh và Giáo viên** (hiện chưa có trong tài liệu UI trước đó) — thêm ô "Nhập mã giảm giá" ở màn hình thanh toán gói thành viên (Module 8, luồng mua gói), hiển thị số tiền trước/sau giảm ngay khi nhập mã hợp lệ.

---

## 3. BỔ SUNG MỚI — THEO DÕI LƯỢT TRUY CẬP (Analytics)

### 3.1 Bảng mới `page_views`

```dbml
Table page_views {
  id            integer [primary key]
  tenant_id     integer [not null, default: 1]
  user_id       integer [note: 'NULL nếu khách chưa đăng nhập']
  path          varchar [not null, note: 'vd /lessons/123, /exams/45']
  referrer      varchar
  device_type   varchar [note: 'desktop | mobile | tablet']
  created_at    timestamp

  indexes {
    (tenant_id, created_at)
    (tenant_id, path)
  }
}

Ref: page_views.user_id > users.id
```

### 3.2 Cách ghi nhận (khác với `users.last_active_at` ở Module 18)
- `page_views`: ghi **mỗi lần chuyển trang**, kể cả khách chưa đăng nhập — mục đích phân tích hành vi/traffic tổng thể.
- `users.last_active_at`: chỉ ghi **mỗi 5 phút/lần**, chỉ cho user đã đăng nhập — mục đích biết ai đang online.
- Hai bảng phục vụ 2 mục đích khác nhau, **không gộp chung**, không thay thế nhau.
- Frontend gọi API nhẹ `POST /analytics/pageview` (không chặn render, gọi ngầm) mỗi khi chuyển route.

### 3.3 Hiển thị trong `dashboard.html`
- Biểu đồ đường: số lượt truy cập theo ngày (30 ngày gần nhất)
- Số liệu nhanh: tổng lượt truy cập hôm nay, khách vãng lai vs đã đăng nhập
- Top 5 trang được xem nhiều nhất (group by `path`)
- Tỷ lệ thiết bị (desktop/mobile/tablet) dạng biểu đồ tròn

### 3.4 File UI bổ sung — `manageanalytics.html` (MỚI, chưa có trong danh sách gốc)
Vì `dashboard.html` chỉ nên hiển thị tóm tắt, cần 1 trang riêng đi sâu phân tích:
- Bộ lọc theo khoảng ngày tùy chọn
- Bảng chi tiết lượt truy cập theo từng trang, có thể export CSV
- Phễu chuyển đổi cơ bản (landing page → đăng ký → mua gói) nếu dữ liệu đủ để tính

---

## 4. CÁC FILE UI KHÁC CÒN THIẾU — CẦN TẠO THÊM

Ngoài `manageanalytics.html` ở trên, dựa theo toàn bộ tài liệu đặc tả + DB đã có, khu vực Admin còn thiếu các trang sau (bạn chỉ đưa danh sách các trang cốt lõi, các trang dưới đây bổ sung cho đủ chức năng Admin đã thiết kế ở Module 4, 7, 17):

| File cần thêm | Chức năng | Vì sao cần |
|---|---|---|
| `managequestion.html` | Danh sách + tìm kiếm + lọc (theo chương/mức độ/loại) + xóa câu hỏi hệ thống | `createquestion.html` chỉ có form tạo/sửa 1 câu — cần trang danh sách riêng để duyệt/quản lý hàng nghìn câu hỏi |
| `manageexam.html` | Danh sách đề thi trong Kho đề thi hệ thống (`scope=library`), lọc theo loại (HSG/Olympic/Tuyển sinh/Tham khảo), khối lớp, trường nguồn | Cần trang quản lý riêng, khác với trang tạo đề |
| `createexam.html` | Tạo đề thi hệ thống — **bắt buộc chọn Khối lớp** (`grade_id`), chọn loại đề (`exam_categories` phù hợp `scope=library`: hsg/olympic/tuyen_sinh_lop_10/de_tham_khao), soạn theo ma trận (`exam_matrix`) hoặc chọn tay từng câu (`exam_question_pool`), bật `is_random` nếu muốn mỗi lượt làm random lại | Đã nhắc "tạo đề thi nữa (nhớ theo khối)" — đây chính là màn hình đó |
| `managelookup.html` | Quản lý các danh mục nhỏ: mức độ câu hỏi (`difficulty_levels`), loại kiểm tra (`exam_categories`), loại câu hỏi (`question_types`) — thêm/sửa/đổi thứ tự hiển thị | Đây là các bảng lookup Admin tự thêm qua UI theo đúng nguyên tắc đã chốt ở DBML, cần 1 nơi thao tác |
| `managereport.html` | Xem báo cáo vi phạm (bình luận bị report ở Module 16, tin nhắn lớp bị report nếu có) | Có `lesson_comments.is_hidden`, `class_messages.is_deleted` trong DB nhưng chưa có nơi Admin thao tác ẩn/duyệt |

**Nguyên tắc khi tạo các file mới này**: giữ đúng phong cách đặt tên đã có (không tiền tố lạ, viết liền không gạch nối, khớp văn phong `manage___.html` / `create___.html` đã dùng trong toàn bộ danh sách gốc).

---

## 5. LƯU Ý QUAN TRỌNG KHI SINH CODE CÁC FILE TRÊN

```
□ Mọi trang đều nằm sau lớp xác thực role=admin (redirect về /login nếu không đúng role)
□ createquestion.html và createexam.html PHẢI validate business rule đã chốt ở
  rule_phan_tach_noi_dung.md (owner_scope='system', scope='library')
□ managecurriculum.html PHẢI cho chọn đúng bộ chương trình trong đúng khối lớp
  (1 khối lớp có thể có nhiều bộ SGK + nhiều nhóm chuyên đề - không giả định chỉ 1 bộ/khối)
□ Toàn bộ bảng danh sách (manageuser, managetransaction, managequestion, manageexam...)
  PHẢI có phân trang - không load hết dữ liệu 1 lần (đã ghi trong checklist hiệu năng)
□ Form tạo/sửa câu hỏi và đề thi PHẢI validate solution/lời giải không được để trống
  trước khi cho lưu (đã là rule bắt buộc ở Module 4)
```

---

## 6. ĐỒNG BỘ DESIGN SYSTEM

Toàn bộ file trong `templateUI/Manage/Admin/` dùng chung 1 bảng màu/typography đã thiết lập ở landing page (`index.html` — MathVerse), để khi ghép chung sản phẩm không bị lệch phong cách:

- Font: `Space Grotesk` (tiêu đề) + `IBM Plex Sans` (nội dung) + `IBM Plex Mono` (số liệu/mã code/mã giao dịch)
- Màu chủ đạo: indigo `#4F46E5` (light) / `#818CF8` (dark) + cyan `#22D3EE`
- Hỗ trợ dark/light mode đồng bộ cơ chế đã dùng ở landing page (CSS variables + localStorage)
- Layout chuẩn admin: sidebar cố định bên trái (menu điều hướng tới toàn bộ các file `.html` trong thư mục này) + topbar có avatar/tên Admin đang đăng nhập + nội dung chính bên phải
- Bảng dữ liệu (danh sách user, giao dịch, câu hỏi...): dùng style card bo góc, hover nhẹ, không viền nặng — theo đúng tinh thần "premium, spacious, clean" đã áp dụng ở landing page

---

## 7. TÓM TẮT DANH SÁCH FILE HOÀN CHỈNH (sau khi bổ sung)

```
templateUI/Manage/Admin/
├── dashboard.html          (đã có - cập nhật thêm phần lượt truy cập)
├── config.html             (đã có)
├── curriculumtree.html     (đã có)
├── managecurriculum.html   (đã có - làm rõ multi bộ sách/khối lớp)
├── createquestion.html     (đã có - dùng chung tạo + sửa)
├── managequestion.html     (MỚI - danh sách/tìm kiếm câu hỏi)
├── createexam.html         (MỚI - tạo đề thi hệ thống theo khối)
├── manageexam.html         (MỚI - danh sách đề thi hệ thống)
├── managelookup.html       (MỚI - danh mục mức độ/loại đề/loại câu hỏi)
├── manageblog.html         (đã có)
├── managecoupon.html       (đã có)
├── managenotifi.html       (đã có)
├── manageplan.html         (đã có)
├── managesubcription.html  (đã có)
├── managetransaction.html  (đã có)
├── manageuser.html         (đã có - thêm cột trạng thái hoạt động)
├── manageanalytics.html    (MỚI - báo cáo lượt truy cập chi tiết)
└── managereport.html       (MỚI - kiểm duyệt báo cáo vi phạm)
```