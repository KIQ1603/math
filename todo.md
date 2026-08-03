# TODO: XÂY DỰNG UI ADMIN — `templateUI/Manage/Admin/`

> Nguồn tham chiếu bắt buộc đọc trước khi làm bất kỳ mục nào:
> - `rule_ui_admin.md` (mô tả chi tiết từng file + lý do)
> - `rule_phan_tach_noi_dung.md` (Admin chỉ tạo nội dung "Hệ thống")
> - `schema_full_v5.dbml` (cấu trúc DB hiện có)
>
> Làm theo đúng thứ tự từ trên xuống — không nhảy cóc. Đánh dấu `[x]` khi xong, không xóa dòng.

---

## PHASE 0 — Cập nhật schema trước (bắt buộc xong trước khi đụng UI)

- [ ] Thêm bảng `coupons` (mã giảm giá) vào DBML — theo đúng cấu trúc ở mục 2, `rule_ui_admin.md`
- [ ] Thêm 2 cột `coupon_id`, `discount_amount` vào bảng `payments`
- [ ] Thêm bảng `page_views` (lượt truy cập) vào DBML — theo đúng cấu trúc ở mục 3, `rule_ui_admin.md`
- [ ] Cập nhật lại file schema tổng (`schema_full_v6.dbml`) gộp 2 bảng mới này
- [ ] Xác nhận `users.last_active_at` đã tồn tại (đã thêm ở bản v5) — không tạo trùng

---

## PHASE 1 — Khung layout dùng chung (làm 1 lần, mọi file admin đều import)

- [ ] Tạo file `_layout-admin.html` (hoặc component/partial dùng chung) gồm:
  - [ ] Sidebar cố định bên trái — menu trỏ tới đủ 18 file trong danh sách Phase 2-5
  - [ ] Topbar: avatar + tên Admin đang đăng nhập, nút toggle dark/light mode
  - [ ] Vùng nội dung chính bên phải (nơi từng trang nhúng nội dung riêng)
- [ ] Copy design token từ `index.html` (landing page) sang: font (Space Grotesk / IBM Plex Sans / IBM Plex Mono), màu indigo/cyan, CSS variables light/dark
- [ ] Style bảng dữ liệu dùng chung (table list): bo góc, hover nhẹ, phân trang ở cuối — dùng lại cho mọi trang `manage___.html`
- [ ] Kiểm tra: mọi trang admin redirect về `/login` nếu `role != admin`

---

## PHASE 2 — Nhóm Cấu hình & Chương trình học (làm trước vì các module khác phụ thuộc dữ liệu này)

- [ ] `config.html`
  - [ ] Tab Thông tin thương hiệu (tên web, khẩu hiệu, logo, icon)
  - [ ] Tab Liên hệ (email hỗ trợ, hotline, trụ sở)
  - [ ] Tab Thanh toán (bật/tắt từng `payment_methods`, nhập API key)
  - [ ] Tab Email SMTP (host/port/user/pass + nút gửi test)
  - [ ] Tab Bảo mật (hạn access token, refresh token, giới hạn đăng nhập sai)
- [ ] `curriculumtree.html`
  - [ ] Cây SGK: Khối lớp → Bộ sách → Chương (thêm/sửa/xóa/kéo-thả order_index)
  - [ ] Cây Chuyên đề: Nhóm chuyên đề → Chủ đề (thêm/sửa/xóa/kéo-thả order_index)
- [ ] `managecurriculum.html`
  - [ ] Chọn Khối lớp → hiển thị **nhiều bộ chương trình** (nhiều bộ SGK + nhiều nhóm chuyên đề) dạng tab
  - [ ] Danh sách bài học trong Chương/Chủ đề đã chọn — CRUD (video, PDF, lý thuyết rich-text + LaTeX)
  - [ ] Gắn bài luyện tập (chọn câu hỏi hệ thống) cho từng bài học
  - [ ] Toggle trạng thái draft/published
- [ ] `managelookup.html` (MỚI)
  - [ ] Quản lý `difficulty_levels` (CRUD + order_index)
  - [ ] Quản lý `exam_categories` (CRUD + order_index + gắn `program_type_id`/`scope`)
  - [ ] Quản lý `question_types` (chỉ xem — không cho sửa `requires_manual_grading` qua UI, đây là field gắn logic code)

---

## PHASE 3 — Nhóm Ngân hàng câu hỏi & Đề thi hệ thống

- [ ] `createquestion.html`
  - [ ] Form chọn Chương/Chủ đề (`parent_type`/`parent_id`)
  - [ ] Chọn loại câu hỏi (6 loại) — form đáp án đổi động theo loại đã chọn
  - [ ] Rich-text `content` (LaTeX + ảnh)
  - [ ] Rich-text `solution` (bắt buộc, chặn lưu nếu trống)
  - [ ] Xử lý chế độ Sửa khi URL có `?id=` (load dữ liệu cũ vào form)
  - [ ] **Validate cứng**: mọi câu hỏi tạo ở đây `owner_scope='system'`
- [ ] `managequestion.html` (MỚI)
  - [ ] Bảng danh sách câu hỏi hệ thống, có phân trang
  - [ ] Bộ lọc: theo Chương/Chủ đề, mức độ, loại câu hỏi, trạng thái
  - [ ] Tìm kiếm theo nội dung
  - [ ] Nút Sửa (link sang `createquestion.html?id=`) / Xóa
- [ ] `createexam.html` (MỚI)
  - [ ] Bắt buộc chọn Khối lớp (`grade_id`)
  - [ ] Chọn loại đề — chỉ hiện các `exam_categories` có `scope='library'` (hsg/olympic/tuyen_sinh_lop_10/de_tham_khao)
  - [ ] Nếu loại = tuyển sinh lớp 10 → hiện thêm field `source_school`, `school_year`
  - [ ] Chế độ soạn: theo ma trận (`exam_matrix`) HOẶC chọn tay từng câu (`exam_question_pool`)
  - [ ] Toggle `is_random`, `shuffle_questions`, `shuffle_options`, `show_result_immediately`, `allow_multiple_attempts`
  - [ ] **Validate cứng**: mọi đề tạo ở đây `scope='library'`
- [ ] `manageexam.html` (MỚI)
  - [ ] Bảng danh sách đề thi hệ thống, phân trang
  - [ ] Bộ lọc: loại đề, khối lớp, trường nguồn, trạng thái (draft/pending/published/closed)
  - [ ] Nút Sửa / Ẩn / Xóa

---

## PHASE 4 — Nhóm Kinh doanh (Gói thành viên, Mã giảm giá, Giao dịch)

- [ ] `manageplan.html`
  - [ ] CRUD `membership_plans` (tên, giá, thời hạn, mô tả quyền lợi dạng toggle features)
  - [ ] Toggle `is_active`
- [ ] `managecoupon.html`
  - [ ] CRUD `coupons` (mã, loại giảm %/số tiền, giá trị, giới hạn lượt dùng, ngày hiệu lực)
  - [ ] Chọn áp dụng cho gói cụ thể hoặc tất cả gói
  - [ ] Hiển thị `used_count` real-time (không cho sửa tay số này)
- [ ] `managesubcription.html`
  - [ ] Danh sách `user_memberships`, lọc theo trạng thái, tìm theo user
  - [ ] Nút gia hạn tay / hủy gói
  - [ ] Link sang giao dịch gốc tạo ra gói này
- [ ] `managetransaction.html`
  - [ ] Danh sách `payments`, lọc theo trạng thái/phương thức/thời gian
  - [ ] Xem chi tiết: mã giao dịch cổng thanh toán, số tiền, mã giảm giá đã dùng (nếu có)
  - [ ] Nút đối soát thủ công (đổi status tay, có ghi log)

> **Lưu ý phát sinh cần làm ở khu vực User/Teacher (không thuộc Admin, chỉ ghi chú lại)**:
> - [ ] Thêm ô "Nhập mã giảm giá" ở màn hình thanh toán gói thành viên phía học sinh/giáo viên
> - [ ] Hiển thị số tiền trước/sau giảm ngay khi nhập mã hợp lệ

---

## PHASE 5 — Nhóm Vận hành (Người dùng, Thông báo, Blog, Báo cáo vi phạm)

- [ ] `manageuser.html`
  - [ ] Danh sách toàn bộ user, lọc theo role, tìm theo tên/email
  - [ ] **Cột trạng thái hoạt động** (chấm xanh/xám dựa vào `last_active_at >= now() - 10 phút`)
  - [ ] **Cột hoạt động gần nhất** ("3 phút trước"...) — sort được
  - [ ] Nút khóa/mở tài khoản
  - [ ] Link xem lịch sử gói thành viên (sang `managesubcription.html`)
- [ ] `managenotifi.html`
  - [ ] Form soạn thông báo broadcast, chọn đối tượng nhận (tất cả/học sinh/giáo viên/theo khối)
  - [ ] Lịch sử broadcast đã gửi + số đã đọc/chưa đọc
- [ ] `manageblog.html`
  - [ ] CRUD bài viết (tiêu đề, ảnh bìa, nội dung rich-text, draft/published)
  - [ ] Field ẩn chuẩn bị cho tích hợp mạng xã hội sau này (`social_share_status` JSON, chưa cần logic thật)
- [ ] `managereport.html` (MỚI)
  - [ ] Danh sách bình luận bị report (`lesson_comments.is_hidden`)
  - [ ] Danh sách tin nhắn lớp bị report (`class_messages.is_deleted`)
  - [ ] Nút duyệt ẩn / khôi phục

---

## PHASE 6 — Analytics & Dashboard (làm sau cùng vì cần dữ liệu từ mọi phần trên)

- [ ] Backend: tạo API `POST /analytics/pageview` (ghi `page_views`, không chặn render, gọi ngầm từ mọi trang)
- [ ] Backend: tích hợp gọi API này ở toàn bộ route Frontend (không chỉ khu Admin — mọi trang toàn hệ thống)
- [ ] `manageanalytics.html` (MỚI)
  - [ ] Bộ lọc theo khoảng ngày
  - [ ] Bảng chi tiết lượt truy cập theo trang, nút export CSV
  - [ ] Phễu chuyển đổi cơ bản (landing → đăng ký → mua gói) nếu đủ dữ liệu
- [ ] `dashboard.html`
  - [ ] Widget thống kê nhanh: tổng học sinh/giáo viên/lớp học, doanh thu tháng này
  - [ ] Biểu đồ đường lượt truy cập 30 ngày gần nhất
  - [ ] Top 5 trang xem nhiều nhất
  - [ ] Biểu đồ tròn tỷ lệ thiết bị (desktop/mobile/tablet)
  - [ ] Danh sách hoạt động gần đây (giao dịch mới, tài khoản mới, báo cáo vi phạm mới)
  - [ ] Cảnh báo: gói sắp hết hạn trong 7 ngày, giao dịch pending quá lâu

---

## PHASE 7 — Rà soát cuối cùng

- [ ] Đối chiếu đủ 18 file trong danh sách tổng (mục 7, `rule_ui_admin.md`)
- [ ] Kiểm tra mọi form tạo/sửa câu hỏi + đề thi đều chặn `owner_scope`/`scope` đúng rule
- [ ] Kiểm tra mọi bảng danh sách đều có phân trang, không load hết 1 lần
- [ ] Kiểm tra dark/light mode hoạt động đồng bộ trên toàn bộ 18 trang
- [ ] Kiểm tra sidebar có đủ link tới toàn bộ 18 trang, không thiếu trang nào