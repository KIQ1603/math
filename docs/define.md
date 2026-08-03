# TÀI LIỆU ĐẶC TẢ HỆ THỐNG WEB HỌC & THI TOÁN (FULL)

> Dùng để code trực tiếp. Mỗi module gồm: bảng chức năng theo role, business rules, luồng xử lý từng bước.
> Quy ước: mọi bảng dữ liệu có `tenant_id` (mặc định = 1). Mọi API check theo thứ tự: **Auth → Tenant → Role → Ownership**.

---

# MỤC LỤC
0. Tổng quan hệ thống
1. Module Tài khoản
2. Module Lớp học
3. Module Ngân hàng câu hỏi
4. Module Chương trình học (SGK + Chuyên đề) & Bài học
5. Module Bài luyện tập
6. Module Bài tập
7. Module Đề thi
8. Module Thống kê
9. Module Quản trị hệ thống
10. Phụ lục: Sơ đồ trạng thái & Danh sách bảng dữ liệu tổng hợp

---

# PHẦN 0. TỔNG QUAN HỆ THỐNG

### 0.1 Ba role chính
| Role | Mô tả |
|---|---|
| `student` | Học bài, luyện tập, làm bài tập/đề thi, tham gia lớp |
| `teacher` | Soạn nội dung, quản lý lớp, giao bài, chấm điểm |
| `admin` | Quản trị toàn hệ thống, danh mục, người dùng |

### 0.2 Quy tắc phân quyền chung
1. **Authentication**: JWT hợp lệ chưa hết hạn.
2. **Tenant check**: `resource.tenant_id == user.tenant_id` → sai thì trả **404** (không trả 403, tránh lộ tồn tại dữ liệu).
3. **Role check**: role user nằm trong whitelist của API.
4. **Ownership check**: với dữ liệu cá nhân (lớp, câu hỏi, đề do ai tạo) → phải là chủ sở hữu hoặc admin.

### 0.3 Quy ước trạng thái dùng chung
`draft` (nháp) → `published` (đã công bố) / `pending` (chờ duyệt) → `approved` | `rejected` → `active` | `closed`

### 0.4 Quy ước mã lỗi HTTP
`400` sai input · `401` chưa đăng nhập · `403` không đủ quyền · `404` không thấy/không thuộc tenant · `409` trùng dữ liệu

---

# PHẦN 1. MODULE TÀI KHOẢN

*(giữ nguyên như bản đã gửi trước — tóm tắt lại để tài liệu liền mạch)*

| Chức năng | Học sinh | Giáo viên | Admin |
|---|---|---|---|
| Đăng ký | ✅ | ✅ | ❌ (được tạo sẵn) |
| Đăng nhập / Quên mật khẩu / Đổi mật khẩu | ✅ | ✅ | ✅ |
| Xem/sửa hồ sơ | ✅ | ✅ | ✅ |
| Khóa/mở tài khoản người khác | ❌ | ❌ | ✅ |

**Rules chính:** email unique theo `tenant_id`; mật khẩu ≥ 8 ký tự có chữ+số; sai đăng nhập 5 lần/15 phút → khóa tạm 15 phút; token reset password dùng 1 lần, hết hạn 15 phút; đổi mật khẩu → invalidate toàn bộ session cũ.

**Luồng chính:** Đăng ký → validate → hash password → tạo user → JWT. Quên mật khẩu → không lộ email có tồn tại hay không → gửi token qua email → verify → update password → logout mọi thiết bị.

*(Chi tiết đầy đủ từng bước xem file `spec_01_taikhoan_lophoc.md` đã gửi trước đó — không lặp lại ở đây để tránh trùng lặp.)*

---

# PHẦN 2. MODULE LỚP HỌC

*(tóm tắt — chi tiết đầy đủ trong file trước)*

| Chức năng | Học sinh | Giáo viên | Admin |
|---|---|---|---|
| Tạo lớp / sinh mã lớp | ❌ | ✅ | ❌ |
| Tham gia lớp bằng mã | ✅ | ❌ | ❌ |
| Duyệt/từ chối học sinh | ❌ | ✅ (chủ lớp) | ❌ |
| Đăng thông báo, upload tài liệu | ❌ | ✅ (chủ lớp) | ✅ |
| Đóng/mở lớp | ❌ | ✅ (chủ lớp) | ✅ |
| Xóa lớp | ❌ | ❌ | ✅ (soft-delete) |

**Rules chính:** mã lớp 6 ký tự unique theo tenant; học sinh join → `pending` → giáo viên duyệt → `approved`; lớp đóng không nhận thành viên mới nhưng không ảnh hưởng thành viên cũ; xóa lớp là soft-delete để giữ lịch sử điểm.

---

# PHẦN 3. MODULE NGÂN HÀNG CÂU HỎI

Đây là module lõi — mọi bài luyện tập, bài tập, đề thi đều lấy câu hỏi từ đây.

> **RULE (todo.md, ưu tiên cao nhất — xem `todo.md` gốc):** câu hỏi có 2 vùng tách biệt qua
> `owner_scope`: `'system'` (chỉ Admin tạo/sửa, ai cũng đọc được) và `'teacher'` (riêng
> `created_by`, KHÔNG BAO GIỜ lộ sang giáo viên khác). Khái niệm "công khai cho tổ bộ môn"
> (`is_public`) đã bị bỏ hẳn.

### 3.1 Bảng chức năng theo role

| # | Chức năng | Học sinh | Giáo viên | Admin | Ghi chú |
|---|---|---|---|---|---|
| 3.1.1 | Xem/tìm kiếm câu hỏi | ✅ (qua bài học, không xem trực tiếp ngân hàng) | ✅ (`owner_scope='system'` HOẶC câu hỏi riêng của chính mình) | ✅ (toàn bộ) | Học sinh không truy cập trực tiếp ngân hàng câu hỏi thô |
| 3.1.2 | Thêm câu hỏi riêng (`owner_scope='teacher'`) | ❌ | ✅ | ✅ | `created_by` luôn = chính người gọi API |
| 3.1.3 | Thêm câu hỏi hệ thống (`owner_scope='system'`) | ❌ | ❌ | ✅ only | Dùng cho bài luyện tập chính thức + kho đề thi hệ thống |
| 3.1.4 | Sửa/Xóa câu hỏi riêng | ❌ | ✅ (chỉ người tạo) | ✅ | Giáo viên không bao giờ sửa được câu hỏi hệ thống hay câu hỏi riêng của giáo viên khác |
| 3.1.5 | Import Excel | ❌ | ✅ (tạo câu hỏi riêng) | ✅ | Theo template chuẩn |
| 3.1.6 | Import Word/PDF | ❌ | ✅ (tạo câu hỏi riêng) | ✅ | Cần parser tách câu hỏi + đáp án |
| 3.1.7 | Upload hình ảnh trong câu hỏi | ❌ | ✅ | ✅ | |
| 3.1.8 | Soạn công thức LaTeX | ❌ | ✅ | ✅ | Dùng KaTeX/MathJax hiển thị |

### 3.2 Cấu trúc dữ liệu câu hỏi (quan trọng nhất module này)

**Loại câu hỏi (`question_type`):**
| Loại | Mô tả | Cách chấm |
|---|---|---|
| `single_choice` | Trắc nghiệm 1 đáp án đúng | Tự động |
| `multiple_choice` | Trắc nghiệm nhiều đáp án đúng | Tự động (đúng hết mới tính điểm, hoặc chấm từng phần — tùy cấu hình) |
| `true_false` | Đúng/Sai từng ý (kiểu đề THPT mới) | Tự động, tính điểm theo số ý đúng |
| `short_answer` | Điền đáp số ngắn | Tự động (so khớp chuỗi/số, có dung sai với số thực) |
| `essay` | Tự luận trình bày lời giải | Chấm tay (giáo viên) hoặc AI hỗ trợ chấm (giai đoạn sau) |

**Mức độ nhận thức (`difficulty_level`)** — theo chuẩn Bộ GD&ĐT:
`nhan_biet` · `thong_hieu` · `van_dung` · `van_dung_cao`

**Cấu trúc bảng `questions` (gợi ý field):**
```
id, tenant_id, created_by (user_id), question_type, difficulty_level,
chapter_id (liên kết chương/chủ đề), content (text, hỗ trợ LaTeX),
image_url (nullable), options (JSON — cho loại trắc nghiệm),
correct_answer (JSON — vì mỗi loại câu hỏi có cấu trúc đáp án khác nhau),
explanation (lời giải chi tiết),
status ('draft' | 'pending' | 'approved' | 'rejected'),
owner_scope ('system' | 'teacher' — 'system': Admin-only write, ai cũng đọc được;
  'teacher': riêng created_by, không giáo viên nào khác đọc được),
created_at, updated_at
```

**Vì sao `options` và `correct_answer` để dạng JSON thay vì tách bảng riêng?**
Vì mỗi loại câu hỏi có cấu trúc khác nhau hoàn toàn (trắc nghiệm cần list đáp án, điền số chỉ cần 1 giá trị, đúng/sai có nhiều ý con). Dùng JSON linh hoạt hơn là tạo 5 bảng riêng cho 5 loại câu hỏi. Nhược điểm: khó query sâu vào nội dung đáp án bằng SQL thuần — chấp nhận được vì logic chấm điểm xử lý ở tầng ứng dụng (code), không cần query DB.

Ví dụ JSON cho `single_choice`:
```json
{
  "options": [
    {"id": "A", "text": "x = 1"},
    {"id": "B", "text": "x = 2"},
    {"id": "C", "text": "x = 3"},
    {"id": "D", "text": "x = 4"}
  ],
  "correct_answer": {"correct_option": "B"}
}
```

Ví dụ JSON cho `true_false` (nhiều ý con):
```json
{
  "options": [
    {"id": "a", "text": "Hàm số đồng biến trên R"},
    {"id": "b", "text": "Hàm số có 1 cực trị"},
    {"id": "c", "text": "Đồ thị cắt trục Ox tại 2 điểm"},
    {"id": "d", "text": "Giá trị nhỏ nhất bằng -1"}
  ],
  "correct_answer": {"a": true, "b": false, "c": true, "d": false}
}
```

### 3.3 Business Rules

**Quyền sở hữu (`owner_scope`) — xem `todo.md` để biết rule đầy đủ:**
- Câu hỏi giáo viên tạo luôn `owner_scope = 'teacher'`, `created_by` = chính họ — không truyền tay được `created_by` khác.
- Câu hỏi `owner_scope = 'teacher'` **KHÔNG BAO GIỜ** hiển thị cho giáo viên khác, kể cả Admin bật/tắt gì cũng không có đường lộ ra — ranh giới cứng ở tầng query: mọi API lấy danh sách/chi tiết câu hỏi phải lọc `owner_scope='system' OR (owner_scope='teacher' AND created_by=current_user)`.
- Câu hỏi `owner_scope = 'system'` chỉ Admin tạo/sửa/xóa được; mọi giáo viên và học sinh đọc được (dùng cho bài luyện tập chính thức + kho đề thi hệ thống).
- Giáo viên được phép **dùng lại** câu hỏi hệ thống khi soạn đề thi/bài tập riêng của mình (chọn từ ngân hàng câu hỏi, không sửa được nội dung gốc) — hoặc tự soạn câu hỏi riêng, hoặc kết hợp cả hai nguồn.
- Đã bỏ hẳn khái niệm "công khai cho tổ bộ môn" (`is_public`) và bước duyệt câu hỏi công khai đi kèm — không còn tồn tại trong hệ thống.

**Import Excel/Word:**
- Excel: quy định sẵn 1 template cột (loại câu, nội dung, đáp án A-D, đáp án đúng, mức độ, chương) — parse theo thứ tự cột cố định.
- Word/PDF: phức tạp hơn nhiều (cần AI/regex tách câu hỏi), khuyến nghị làm **sau** khi Excel import ổn định.
- Toàn bộ câu hỏi import vào đều ở trạng thái `draft` và `owner_scope='teacher'` (riêng người import) — giáo viên phải rà soát và chuyển `approved` thủ công, tránh lỗi parse sai mà không ai kiểm tra.

**LaTeX & hình ảnh:**
- Nội dung câu hỏi lưu dạng text thô có chứa cú pháp LaTeX (vd: `$x^2 + 1$`), frontend dùng KaTeX render.
- Hình ảnh upload lên storage (S3/Cloudinary...), lưu URL, không lưu binary trong DB.

### 3.4 Luồng: Giáo viên thêm câu hỏi thủ công

```
1. Giáo viên chọn: chương/chủ đề, loại câu hỏi, mức độ
2. Nhập nội dung câu hỏi (hỗ trợ chèn LaTeX, hình ảnh)
3. Nhập đáp án theo loại câu hỏi đã chọn (form động theo question_type)
4. Nhập lời giải chi tiết (optional nhưng khuyến khích)
5. Backend validate:
   - correct_answer phải khớp cấu trúc với question_type (vd: single_choice phải có đúng 1 correct_option nằm trong options)
   - Nếu thiếu field bắt buộc theo loại câu hỏi → 400
6. Lưu vào bảng questions với owner_scope='teacher', created_by=giáo viên hiện tại, status='approved' (MVP: duyệt tắt)
```

### 3.5 Luồng: Import câu hỏi từ Excel

```
1. Giáo viên tải template Excel mẫu
2. Điền câu hỏi theo đúng cột quy định, upload file lên
3. Backend:
   a. Đọc file bằng thư viện (vd: SheetJS/openpyxl)
   b. Duyệt từng dòng, validate: đủ cột bắt buộc, đáp án đúng nằm trong các lựa chọn
   c. Dòng lỗi → ghi vào danh sách lỗi (kèm số dòng), KHÔNG chặn toàn bộ file
   d. Dòng hợp lệ → tạo record questions với status = 'draft'
4. Trả về: số câu import thành công + danh sách dòng lỗi kèm lý do
5. Giáo viên vào "Câu hỏi nháp" rà soát, sửa nếu cần, rồi chuyển approved
```

---

# PHẦN 4. MODULE CHƯƠNG TRÌNH HỌC & BÀI HỌC

Gồm 2 nhánh song song: **SGK** (Khối lớp → Bộ sách → Chương → Bài học) và **Chuyên đề** (Chủ đề lớn → Chủ đề nhỏ → Bài học). Cả 2 nhánh dùng chung cấu trúc "Bài học" ở tầng cuối.

> **RULE (todo.md):** toàn bộ Chương trình học (Bộ sách/Khối lớp/Chương/Chuyên đề/Chủ đề)
> và Bài học là nội dung vùng HỆ THỐNG — **chỉ Admin** tạo/sửa được. Giáo viên chỉ
> xem/tham khảo (read-only), không còn được soạn bài học nữa.

### 4.1 Bảng chức năng theo role

| # | Chức năng | Học sinh | Giáo viên | Admin |
|---|---|---|---|---|
| 4.1.1 | Xem chương trình SGK / Chuyên đề | ✅ | ✅ | ✅ |
| 4.1.2 | Tìm kiếm bài học | ✅ | ✅ | ✅ |
| 4.1.3 | Theo dõi tiến độ học | ✅ | ✅ (xem của học sinh) | ✅ |
| 4.1.4 | Đánh dấu bài học yêu thích | ✅ | ❌ | ❌ |
| 4.1.5 | Thêm/sửa Bộ sách, Khối lớp | ❌ | ❌ | ✅ |
| 4.1.6 | Thêm/sửa Chương, Chuyên đề, Chủ đề | ❌ | ❌ | ✅ only |
| 4.1.7 | Soạn Bài học (video, lý thuyết, ví dụ) | ❌ | ❌ | ✅ only |
| 4.1.8 | Upload video/PDF bài học | ❌ | ❌ | ✅ only |
| 4.1.9 | Công bố / Ẩn bài học | ❌ | ❌ | ✅ only |

### 4.2 Cấu trúc dữ liệu (gợi ý bảng)

```
grades (khối lớp): id, tenant_id, name (Lớp 10, 11, 12...)
textbook_sets (bộ sách): id, tenant_id, grade_id, name (Kết nối tri thức...)
chapters (chương - thuộc SGK): id, tenant_id, textbook_set_id, name, order_index

topic_groups (nhóm chuyên đề): id, tenant_id, name (Mất gốc, Ôn thi THPT...)
topics (chủ đề - thuộc Chuyên đề): id, tenant_id, topic_group_id, name, order_index

lessons (bài học - dùng chung cho cả 2 nhánh):
  id, tenant_id, created_by,
  parent_type ENUM('chapter','topic'),   -- bài học thuộc Chương (SGK) hay Chủ đề (Chuyên đề)
  parent_id,                              -- id của chapter hoặc topic tương ứng
  title, video_url, pdf_url, theory_content (LaTeX),
  status ('draft'|'published'),
  order_index, created_at, updated_at

lesson_examples (ví dụ trong bài học): id, lesson_id, content, solution
lesson_progress (tiến độ học sinh): id, tenant_id, student_id, lesson_id, is_completed, last_viewed_at
lesson_bookmarks (đánh dấu yêu thích): id, tenant_id, student_id, lesson_id
```

**Vì sao `lessons` dùng `parent_type` + `parent_id` thay vì 2 cột riêng `chapter_id` và `topic_id`?**
Vì 1 bài học chỉ thuộc **1 trong 2** nhánh (SGK hoặc Chuyên đề), không thuộc cả hai. Dùng `parent_type`/`parent_id` (kiểu polymorphic association) tránh có 1 cột luôn NULL, và dễ mở rộng nếu sau này có thêm nhánh chương trình thứ 3.

### 4.3 Business Rules

- Bài học `draft` chỉ Admin xem được; `published` thì giáo viên/học sinh mới thấy.
- Chỉ Admin sửa/xóa được bài học, chương, chủ đề — giáo viên không có quyền ghi trên module này nữa (kể cả bài học do chính họ "tạo" từ dữ liệu cũ trước khi rule này có hiệu lực).
- `lesson_progress.is_completed` tự động đánh dấu `true` khi: xem hết video (>90% thời lượng) HOẶC làm xong phần "Luyện tập" gắn với bài học đó — tùy bạn chọn tiêu chí, cần quyết định rõ trước khi code để tránh tranh cãi sau.
- Tìm kiếm bài học: full-text search trên `title` (và có thể `theory_content`), lọc theo khối lớp/bộ sách/chương hoặc chuyên đề/chủ đề.

### 4.4 Luồng: Admin soạn bài học mới

```
1. Admin chọn nhánh: SGK hoặc Chuyên đề
2. Chọn Chương (nếu SGK) hoặc Chủ đề (nếu Chuyên đề) làm parent
3. Nhập tiêu đề bài học
4. Upload video (lên storage, backend trả về video_url) — hoặc nhúng link Youtube
5. Upload PDF tài liệu (optional)
6. Soạn phần Lý thuyết (rich text + LaTeX)
7. Thêm các Ví dụ minh họa (câu hỏi + lời giải, không lấy từ ngân hàng câu hỏi — đây là ví dụ minh họa lý thuyết, khác với câu hỏi thi)
8. Gắn "Bài luyện tập" cho bài học này (câu hỏi hệ thống — xem Phần 5)
9. Chọn "Lưu nháp" hoặc "Công bố"
10. Backend lưu, nếu công bố thì status = 'published', giáo viên/học sinh thấy ngay
```

### 4.5 Luồng: Học sinh học 1 bài học

```
1. Học sinh chọn bài học từ danh sách (SGK hoặc Chuyên đề)
2. Backend trả về nội dung bài học + kiểm tra lesson_progress hiện tại (đã học chưa, học tới đâu)
3. Học sinh xem video/đọc lý thuyết
4. Frontend gửi event "video watched X%" định kỳ → backend cập nhật lesson_progress
5. Học sinh làm phần "Luyện tập" cuối bài (xem Phần 5)
6. Khi đạt tiêu chí hoàn thành → lesson_progress.is_completed = true
7. Hệ thống cập nhật % tiến độ tổng của Chương/Chủ đề tương ứng (tính toán ở tầng thống kê, xem Phần 8)
```

---

# PHẦN 5. MODULE BÀI LUYỆN TẬP

Bài luyện tập gắn liền với 1 bài học/chủ đề cụ thể, học sinh tự làm không giới hạn số lần, không có hạn nộp.

### 5.1 Bảng chức năng theo role

| # | Chức năng | Học sinh | Giáo viên | Admin |
|---|---|---|---|---|
| 5.1.1 | Làm bài luyện tập | ✅ | ❌ | ❌ |
| 5.1.2 | Làm lại (không giới hạn) | ✅ | ❌ | ❌ |
| 5.1.3 | Xem lời giải ngay sau khi làm | ✅ | ✅ | ✅ |
| 5.1.4 | Xem lịch sử làm bài | ✅ (của mình) | ✅ (của học sinh) | ✅ |
| 5.1.5 | Tạo bộ luyện tập / gắn câu hỏi vào bài luyện tập | ❌ | ❌ | ✅ only |

> **RULE (todo.md):** `practice_sets.lesson_id` luôn trỏ tới 1 `lessons` (nay Admin-only),
> nên soạn/sửa bài luyện tập cũng chỉ Admin làm được — giáo viên chỉ xem lịch sử làm bài
> của học sinh (5.1.4), không soạn nội dung.

### 5.2 Cấu trúc dữ liệu

```
practice_sets (bộ luyện tập): id, tenant_id, lesson_id, title, created_by
practice_set_questions (câu hỏi trong bộ): id, practice_set_id, question_id, order_index

practice_attempts (lượt làm bài): 
  id, tenant_id, student_id, practice_set_id,
  answers (JSON — lưu câu trả lời từng câu),
  score, total_questions, correct_count,
  started_at, submitted_at
```

### 5.3 Business Rules

- Không giới hạn số lần làm lại → mỗi lần làm tạo 1 record mới trong `practice_attempts` (giữ lại toàn bộ lịch sử, không ghi đè).
- Chấm điểm **tự động ngay lập tức** khi nộp bài (so sánh `answers` với `correct_answer` của từng câu hỏi).
- Xem lời giải: hiển thị ngay sau khi nộp — khác với Đề thi (thường ẩn lời giải cho tới khi giáo viên công bố, xem Phần 7).
- Câu tự luận (`essay`) trong bài luyện tập: **không tự chấm được**, gợi ý MVP không dùng loại câu hỏi essay ở bài luyện tập, chỉ dùng ở Bài tập/Đề thi có giáo viên chấm.

### 5.4 Luồng: Học sinh làm bài luyện tập

```
1. Học sinh chọn "Luyện tập" từ bài học đang xem
2. Backend trả về danh sách câu hỏi (KHÔNG kèm correct_answer, chỉ options)
3. Học sinh làm từng câu, nộp bài (có thể nộp từng câu hoặc nộp cả bộ 1 lần — tùy UX)
4. Backend nhận answers, so sánh với correct_answer đã lưu:
   a. Với single_choice/true_false: so khớp trực tiếp
   b. Với short_answer: so khớp có normalize (bỏ khoảng trắng, dung sai số thực ±0.01 nếu là số)
5. Tính score = (correct_count / total_questions) * 10 (hoặc thang điểm tùy cấu hình)
6. Lưu vào practice_attempts, trả về kết quả + lời giải từng câu cho học sinh xem ngay
```

---

# PHẦN 6. MODULE BÀI TẬP

Khác Bài luyện tập ở chỗ: do giáo viên **giao cho cả lớp**, có **hạn nộp**, giáo viên **chấm điểm** (với câu tự luận).

### 6.1 Bảng chức năng theo role

| # | Chức năng | Học sinh | Giáo viên | Admin |
|---|---|---|---|---|
| 6.1.1 | Tạo bài tập | ❌ | ✅ | ✅ |
| 6.1.2 | Giao bài tập cho lớp | ❌ | ✅ (chủ lớp) | ❌ |
| 6.1.3 | Nhận & làm bài tập | ✅ (thành viên lớp) | ❌ | ❌ |
| 6.1.4 | Nộp bài | ✅ | ❌ | ❌ |
| 6.1.5 | Chấm điểm (câu tự luận) | ❌ | ✅ | ✅ |
| 6.1.6 | Xem điểm | ✅ (của mình) | ✅ | ✅ |

### 6.2 Cấu trúc dữ liệu

```
assignments (bài tập): 
  id, tenant_id, class_id, created_by,
  title, description,
  question_ids (JSON array — danh sách câu hỏi lấy từ ngân hàng),
  due_date, allow_late_submit (BOOLEAN),
  status ('draft'|'published'|'closed'),
  created_at

assignment_submissions (bài nộp):
  id, tenant_id, assignment_id, student_id,
  answers (JSON),
  auto_score (điểm phần tự động chấm được),
  manual_score (điểm phần giáo viên chấm tay, nullable),
  final_score (tổng),
  teacher_feedback (nhận xét),
  submitted_at, graded_at, is_late (BOOLEAN)
```

### 6.3 Business Rules

- Bài tập chỉ giao được cho lớp mà giáo viên là chủ lớp.
- Quá `due_date`: nếu `allow_late_submit = false` → học sinh không nộp được nữa (API trả 400 "Đã quá hạn nộp"); nếu `true` → vẫn nộp được nhưng `is_late = true`, hiển thị nhắc nhở cho giáo viên khi chấm.
- Nộp bài: **chỉ nộp được 1 lần** cho mỗi bài tập (khác Bài luyện tập được làm lại nhiều lần) — vì đây là bài có tính điểm chính thức. Nếu muốn cho sửa lại trước hạn nộp, cần thêm rule "được sửa nếu chưa quá due_date và giáo viên chưa chấm".
- `auto_score`: tính ngay khi nộp cho các câu trắc nghiệm/điền số.
- `manual_score`: null cho tới khi giáo viên chấm câu tự luận; `final_score` chỉ tính đủ khi cả 2 phần đã có (nếu bài không có câu tự luận thì `manual_score = 0` mặc định và final_score = auto_score luôn).
- Học sinh **không thuộc lớp** hoặc chưa được duyệt (`status != approved` trong `class_members`) → không thấy/không làm được bài tập của lớp đó.

### 6.4 Luồng: Giáo viên tạo và giao bài tập

```
1. Giáo viên chọn lớp, tạo bài tập mới: tiêu đề, mô tả, hạn nộp
2. Chọn câu hỏi từ Ngân hàng câu hỏi (tìm theo chương/mức độ) để thêm vào bài tập
3. Chọn "Lưu nháp" hoặc "Giao ngay"
4. Nếu giao ngay: status = 'published', gửi thông báo cho toàn bộ học sinh approved trong lớp
5. Học sinh nhận thông báo, vào làm bài trước hạn nộp
```

### 6.5 Luồng: Học sinh làm & nộp bài tập

```
1. Học sinh vào bài tập được giao, kiểm tra due_date còn hiệu lực không
2. Làm từng câu (trắc nghiệm + tự luận nếu có)
3. Nộp bài:
   a. Backend check due_date: quá hạn + không allow_late_submit → chặn nộp
   b. Chấm tự động phần trắc nghiệm/điền số → auto_score
   c. Lưu answers, submitted_at, is_late (nếu có)
   d. Nếu bài không có câu tự luận → final_score = auto_score luôn, trạng thái "Đã chấm"
   e. Nếu có câu tự luận → trạng thái "Chờ giáo viên chấm"
4. Học sinh xem được auto_score ngay, phần tự luận chờ giáo viên
```

### 6.6 Luồng: Giáo viên chấm bài tự luận

```
1. Giáo viên vào danh sách bài nộp của 1 assignment, lọc theo "Chờ chấm"
2. Xem answers của học sinh (đặc biệt câu tự luận — có thể là ảnh chụp bài làm tay upload lên)
3. Nhập manual_score cho từng câu tự luận + nhận xét (teacher_feedback)
4. Backend: final_score = auto_score + manual_score, graded_at = now()
5. Gửi thông báo học sinh "Bài tập X đã có điểm"
```

---

# PHẦN 7. MODULE ĐỀ THI

Phức tạp nhất hệ thống — nhiều mã đề chống quay cóp, random câu hỏi từ pool của giáo viên.

### 7.1 Bảng chức năng theo role

| # | Chức năng | Học sinh | Giáo viên | Admin |
|---|---|---|---|---|
| 7.1.1 | Tạo đề, import câu hỏi vào đề (từ ngân hàng câu hỏi hoặc soạn mới) | ❌ | ✅ | ✅ |
| 7.1.2 | Bật random: bốc ngẫu nhiên N câu trong pool đã import cho mỗi học sinh | ❌ | ✅ | ✅ |
| 7.1.3 | Công bố / Ẩn đề | ❌ | ✅ (người tạo) | ✅ |
| 7.1.4 | Làm đề | ✅ | ❌ | ❌ |
| 7.1.5 | Xem kết quả | ✅ (của mình) | ✅ | ✅ |
| 7.1.6 | Xem lời giải (sau khi đề đóng/GV công bố) | ✅ | ✅ | ✅ |

### 7.2 Cấu trúc dữ liệu

```
exams (đề thi):
  id, tenant_id, created_by, class_id (nullable — null nghĩa là scope='library',
    chỉ admin được tạo loại này vì nó hiện với MỌI học sinh trong tenant, không
    giới hạn theo lớp; giáo viên chỉ tạo được đề scope='class', luôn có class_id),
  title, description,
  duration_minutes,
  start_time, end_time (khung thời gian được phép làm),
  total_score (thường = 10),
  is_random (BOOLEAN),  -- true: bốc ngẫu nhiên random_question_count câu trong pool cho mỗi học sinh
  random_question_count (nullable INT),  -- null hoặc >= số câu trong pool: học sinh làm cả pool
  shuffle_questions (BOOLEAN), shuffle_options (BOOLEAN),
  show_result_immediately (BOOLEAN),  -- công bố kết quả/lời giải ngay sau khi nộp hay đợi GV bật
  status ('draft'|'published'|'closed'),
  created_at

exam_question_pool (câu hỏi giáo viên đã import vào đề — dùng cho MỌI đề, random hay không):
  id, exam_id, question_id, order_index

exam_codes (mã đề — mỗi học sinh 1 mã đề riêng nếu random):
  id, exam_id, student_id, code_number,
  question_order (JSON — thứ tự câu hỏi đã đảo cho mã đề này),
  option_order (JSON — thứ tự đáp án đã đảo cho từng câu)

exam_submissions (bài làm):
  id, tenant_id, exam_id, student_id, exam_code_id,
  answers (JSON), score,
  started_at, submitted_at,
  time_spent_seconds,
  status ('in_progress'|'submitted'|'auto_submitted')  -- auto_submitted: hết giờ hệ thống tự nộp
```

### 7.3 Business Rules

**Import câu hỏi & random:**
- Giáo viên import câu hỏi vào đề giống hệt bài tập: chọn từ ngân hàng câu hỏi của chính mình (có xem trước) hoặc soạn câu mới — tạo các dòng `exam_question_pool`. Đây là bước bắt buộc cho **mọi** đề, dù random hay không.
- `is_random = false` (mặc định): mỗi học sinh làm đúng toàn bộ pool đã import, cùng một bộ câu hỏi.
- `is_random = true`: giáo viên đặt thêm `random_question_count` = số câu mỗi học sinh phải làm. Nếu số này **nhỏ hơn** số câu trong pool, backend bốc ngẫu nhiên đúng số lượng đó từ pool cho **mỗi học sinh** (tạo 1 `exam_codes` riêng) — không dùng chương/mức độ để random, chỉ random trong đúng tập câu hỏi giáo viên đã chọn. Nếu để trống hoặc `random_question_count >= pool.length`, học sinh vẫn làm cả pool (không có gì để bốc).
- Nếu `shuffle_questions = true`: thứ tự câu hỏi giữa các học sinh khác nhau (dù cùng bộ câu hỏi).
- Nếu `shuffle_options = true`: thứ tự đáp án A/B/C/D bị đảo ngẫu nhiên, **lưu lại thứ tự đã đảo** vào `option_order` để khi chấm biết đáp án nào tương ứng với lựa chọn nào.
- Backend validate trước khi công bố: pool phải có ít nhất 1 câu; nếu `is_random` và `random_question_count` lớn hơn số câu thực có trong pool → báo lỗi, không cho công bố.

**Thời gian làm bài:**
- `start_time`/`end_time`: chỉ trong khung này học sinh mới bắt đầu làm được.
- `duration_minutes`: đếm từ lúc học sinh bấm "Bắt đầu làm bài", không phải từ `start_time` — cho phép học sinh vào muộn hơn nhưng vẫn đủ thời gian làm (tùy chọn thiết kế, cần thống nhất: có cho vào muộn hay bắt buộc đúng giờ — MVP nên **cho vào muộn nhưng vẫn tính hết giờ theo end_time**, đơn giản hơn).
- Hết giờ (`duration_minutes` hoặc `end_time`, cái nào tới trước) → hệ thống **tự động nộp bài** với đáp án hiện có, `status = 'auto_submitted'`.
- 1 học sinh chỉ làm **1 lần duy nhất** cho mỗi đề thi (khác bài luyện tập) — trừ khi giáo viên chủ động "mở lại" cho học sinh cụ thể (case đặc biệt: lỗi mạng, sự cố...).

**Chống gian lận (mức cơ bản cho MVP, nâng cao để sau):**
- Mỗi học sinh 1 mã đề riêng (câu hỏi/đáp án đảo khác nhau) → khó chép bài nhau trực tiếp.
- Ghi lại `time_spent_seconds` để phát hiện bất thường (nộp quá nhanh).
- (Để sau, không làm ở MVP): phát hiện chuyển tab, khóa fullscreen, giám sát camera.

**Công bố kết quả/lời giải:**
- `show_result_immediately = true`: học sinh nộp xong thấy điểm + lời giải ngay.
- `false`: chỉ thấy "Đã nộp bài", điểm/lời giải ẩn cho tới khi giáo viên chủ động bật công bố (tránh học sinh làm ca sau biết đáp án từ học sinh làm ca trước).

### 7.4 Luồng: Giáo viên tạo đề thi

```
1. Giáo viên nhập thông tin đề: tiêu đề, thời gian làm, khung giờ mở đề, lớp áp dụng
   (hoặc để trống nếu đề dùng chung)
2. Import câu hỏi vào đề — cùng 1 màn hình import dùng chung với Bài tập:
   chọn từ ngân hàng câu hỏi của mình (có xem trước) hoặc soạn câu mới,
   thêm dần vào exam_question_pool
3. (Tuỳ chọn) Bật "Bốc ngẫu nhiên cho mỗi học sinh", nhập random_question_count
   (số câu mỗi học sinh phải nhỏ hơn tổng số câu đã import mới có tác dụng random)
4. Chọn shuffle_questions/shuffle_options
5. Lưu draft trước, khi sẵn sàng bấm "Công bố"
   - Backend validate: pool phải có ít nhất 1 câu; nếu random_question_count
     lớn hơn số câu trong pool → báo lỗi, không cho công bố
6. Khi công bố (status = 'published'): học sinh vào làm đề sẽ tự tạo exam_codes
   riêng lúc bắt đầu làm bài (xem 7.5) — không cần pre-generate cho cả lớp
   - Gửi thông báo học sinh
```

### 7.5 Luồng: Học sinh làm đề thi

```
1. Học sinh vào đề thi trong khung start_time - end_time
2. Bấm "Bắt đầu làm bài":
   a. Backend check: chưa có exam_submissions nào cho (exam_id, student_id) — nếu có rồi → chặn, báo "Bạn đã làm đề này"
   b. Lấy exam_codes của học sinh này (câu hỏi + thứ tự đã random sẵn từ lúc công bố)
   c. Tạo exam_submissions với status = 'in_progress', started_at = now()
3. Frontend hiển thị đề + đếm ngược duration_minutes
4. Học sinh làm bài, có thể lưu tạm answers định kỳ (autosave, tránh mất dữ liệu khi mất mạng)
5. Nộp bài (chủ động bấm Nộp, HOẶC hệ thống tự nộp khi hết giờ):
   a. Backend chấm tự động các câu trắc nghiệm/điền số dựa vào exam_codes.question_order
      + option_order để map lại đúng đáp án gốc
   b. Câu essay (nếu có) để trống điểm, chờ giáo viên chấm sau (tương tự Bài tập)
   c. Lưu score, submitted_at, status = 'submitted' hoặc 'auto_submitted'
6. Nếu show_result_immediately = true → trả kết quả + lời giải ngay
   Nếu false → chỉ báo "Nộp bài thành công", chờ giáo viên công bố
```

### 7.6 Luồng: Giáo viên công bố kết quả (trường hợp show_result_immediately = false)

```
1. Sau khi hết hạn thi (qua end_time) hoặc giáo viên chủ động muốn công bố sớm
2. Giáo viên vào đề thi, bấm "Công bố kết quả"
3. Backend cập nhật cờ cho phép học sinh xem điểm + lời giải (có thể thêm field 
   exams.result_published_at thay vì chỉ dùng show_result_immediately tĩnh)
4. Học sinh nhận thông báo, vào xem điểm và lời giải chi tiết từng câu
```

---

# PHẦN 8. MODULE THỐNG KÊ

Chủ yếu là các API tổng hợp (read-only), không có nghiệp vụ ghi phức tạp — nhưng cần tính toán đúng nguồn dữ liệu.

### 8.1 Bảng chức năng theo role

| # | Chức năng | Học sinh | Giáo viên | Admin |
|---|---|---|---|---|
| 8.1.1 | Lịch sử làm bài (luyện tập/bài tập/đề thi) | ✅ (của mình) | ✅ (của lớp mình) | ✅ (toàn hệ thống) |
| 8.1.2 | Tiến độ học theo Chương/Chủ đề | ✅ (của mình) | ✅ (của lớp mình) | ✅ |
| 8.1.3 | Thống kê điểm số theo thời gian | ✅ (của mình) | ✅ (của lớp mình) | ✅ |
| 8.1.4 | Biểu đồ kết quả (theo mức độ, theo chương — điểm mạnh/yếu) | ✅ (của mình) | ✅ (của lớp mình) | ✅ |
| 8.1.5 | Xếp hạng (theo lớp / toàn hệ thống) | ✅ | ✅ | ✅ |

### 8.2 Nguồn dữ liệu tổng hợp (không tạo bảng riêng, tính từ dữ liệu gốc)

Thống kê **không nên** lưu bảng riêng ngay từ đầu (dễ lệch dữ liệu gốc) — tính toán trực tiếp (hoặc cache định kỳ) từ:
- `lesson_progress` → % hoàn thành chương trình học.
- `practice_attempts` + `assignment_submissions` + `exam_submissions` → lịch sử làm bài, điểm số theo thời gian.
- Gộp điểm theo `chapter_id`/`difficulty_level` của từng câu hỏi trong các lượt làm bài → xác định điểm mạnh/yếu theo chương và mức độ.

**Xếp hạng:**
- Tính theo điểm trung bình các `exam_submissions.score` trong phạm vi 1 lớp hoặc toàn tenant, khoảng thời gian có thể lọc (tuần/tháng/học kỳ).
- Nên **cache kết quả xếp hạng** (tính lại theo cron job, vd mỗi giờ) thay vì tính real-time mỗi lần gọi API — tránh nặng DB khi số lượng học sinh lớn.

### 8.3 Rules về quyền xem

- Học sinh chỉ xem thống kê **của chính mình**, không xem được của học sinh khác (trừ bảng xếp hạng — hiển thị tên/điểm công khai trong phạm vi lớp, nhưng không hiển thị chi tiết từng câu làm sai của bạn khác).
- Giáo viên chỉ xem thống kê học sinh **trong lớp mình chủ nhiệm**, không xem được học sinh của giáo viên khác (trừ khi là admin).

---

# PHẦN 9. MODULE QUẢN TRỊ HỆ THỐNG

### 9.1 Bảng chức năng theo role

| # | Chức năng | Giáo viên | Admin |
|---|---|---|---|
| 9.1.1 | Dashboard tổng quan | ✅ (phạm vi lớp mình) | ✅ (toàn hệ thống) |
| 9.1.2 | Quản lý người dùng (tạo/khóa/phân quyền) | ❌ | ✅ |
| 9.1.3 | Quản lý môn học | ❌ | ✅ |
| 9.1.4 | Quản lý khối lớp, bộ sách, nhóm chuyên đề (danh mục gốc) | ❌ | ✅ |
| 9.1.5 | Quản lý thông báo hệ thống (khác thông báo lớp) | ❌ | ✅ |
| 9.1.6 | Cấu hình hệ thống (bật/tắt duyệt câu hỏi, thang điểm mặc định...) | ❌ | ✅ |

### 9.2 Business Rules

- Admin là role **duy nhất** tạo được tài khoản Admin khác (không có form đăng ký công khai cho Admin).
- Quản lý danh mục gốc (khối lớp, bộ sách, nhóm chuyên đề) chỉ Admin — vì đây là dữ liệu ảnh hưởng toàn hệ thống, giáo viên chỉ được thao tác ở tầng con (Chương, Chủ đề, Bài học).
- Cấu hình hệ thống nên lưu dạng key-value (bảng `system_settings: key, value, tenant_id`) để dễ mở rộng thêm setting mới mà không cần sửa schema — vd: `require_question_approval = true/false`, `default_pass_score = 5`.

### 9.3 Luồng: Admin tạo tài khoản giáo viên mới (thay vì tự đăng ký)

```
1. Admin vào "Quản lý người dùng" → "Thêm giáo viên"
2. Nhập họ tên, email, vai trò = teacher
3. Backend tạo user với mật khẩu tạm random, gửi email kèm mật khẩu tạm
   (hoặc gửi link "Thiết lập mật khẩu lần đầu" — an toàn hơn gửi mật khẩu qua email)
4. Giáo viên đăng nhập lần đầu bằng link, tự đặt mật khẩu mới
```

---

# PHẦN 10. PHỤ LỤC

### 10.1 Sơ đồ trạng thái — Bài tập (assignment_submissions)
```
[Học sinh nộp bài]
        ↓
  Có câu tự luận? 
   ├─ Không → status: "Đã chấm" (final_score = auto_score)
   └─ Có → status: "Chờ chấm"
              ↓
        [Giáo viên chấm tay]
              ↓
        status: "Đã chấm" (final_score = auto_score + manual_score)
```

### 10.2 Sơ đồ trạng thái — Lớp học (class_members)
```
[Học sinh nhập mã lớp] → pending
        ↓
[Giáo viên duyệt] ──→ approved (truy cập đầy đủ nội dung lớp)
        └──→ rejected (học sinh có thể xin tham gia lại → quay về pending)
```

### 10.3 Sơ đồ trạng thái — Đề thi (exams)
```
draft (đang soạn, chỉ giáo viên thấy)
   ↓ [giáo viên công bố + hệ thống random đề cho từng học sinh]
published (học sinh làm được trong khung start_time - end_time)
   ↓ [qua end_time hoặc giáo viên chủ động đóng]
closed (không làm được nữa, chỉ xem lại kết quả nếu đã công bố)
```

### 10.4 Danh sách toàn bộ bảng dữ liệu (tổng hợp)

| Nhóm | Bảng |
|---|---|
| Hệ thống | `tenants`, `system_settings` |
| Tài khoản | `users`, `password_reset_tokens` |
| Lớp học | `classes`, `class_members`, `class_announcements` |
| Chương trình học | `grades`, `textbook_sets`, `chapters`, `topic_groups`, `topics` |
| Bài học | `lessons`, `lesson_examples`, `lesson_progress`, `lesson_bookmarks` |
| Ngân hàng câu hỏi | `questions` |
| Bài luyện tập | `practice_sets`, `practice_set_questions`, `practice_attempts` |
| Bài tập | `assignments`, `assignment_submissions` |
| Đề thi | `exams`, `exam_question_pool`, `exam_codes`, `exam_submissions` |

### 10.5 Thứ tự khuyến nghị khi code (dependency giữa các module)

```
1. Tài khoản              (nền tảng, không phụ thuộc gì)
2. Lớp học                 (phụ thuộc Tài khoản)
3. Chương trình học        (Khối lớp/Bộ sách/Chương — độc lập, có thể làm song song với 2)
4. Ngân hàng câu hỏi       (phụ thuộc Chương trình học — cần chapter_id/topic_id)
5. Bài học                 (phụ thuộc 3 + 4 — bài học gắn luyện tập từ ngân hàng câu hỏi)
6. Bài luyện tập           (phụ thuộc 4 + 5)
7. Bài tập                 (phụ thuộc 2 + 4 — cần lớp học + ngân hàng câu hỏi)
8. Đề thi                  (phụ thuộc 2 + 4 — phức tạp nhất, làm sau cùng trong nhóm nghiệp vụ)
9. Thống kê                (phụ thuộc TẤT CẢ — luôn làm sau cùng)
10. Quản trị hệ thống       (làm song song xuyên suốt, ưu tiên thấp cho MVP ban đầu)
```

---

**Ghi chú cuối:** Tài liệu này đủ chi tiết để bắt đầu code toàn bộ backend (schema + API + business logic). Phần frontend (UI/UX từng màn hình) chưa nằm trong tài liệu này — nếu cần, có thể làm tiếp riêng theo từng module.