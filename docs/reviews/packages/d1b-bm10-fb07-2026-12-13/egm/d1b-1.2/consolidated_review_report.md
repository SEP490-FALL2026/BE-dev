# EGM đầy đủ (Stage 5 → 9, chạy liền) — Đợt 1b SPEC/PLAN/PROMPT 1.2 — 13/12/2026

Target `D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/TARGET-d1b-1.2.md`. 10 reviewer Sonnet, Goldfish riêng (Stage 7 chạy lại sau giới hạn 5 giờ). Báo cáo stage cùng thư mục.

**Kết luận: NO-GO cho bản 1.2 ⟹ đã sửa thành SPEC/PLAN/PROMPT 1.3** theo mục dưới + lựa chọn Owner D13-68 → D13-71.

## 🔴 Blocker (đã sửa ở 1.3)

| # | Việc | Nguồn |
| --- | --- | --- |
| C-B1 | Nối nộp/nộp lại chưa đặc tả (hàm kiểm không khóa, `ProposalSendInput.form`, tệp `proposal.service.ts`, `proposal-sender.service.ts`) ⟹ `ProposalFormService.precheck` trong giao dịch đọc ngắn, `form` truyền tới `insert` | S9 readiness B1, codebase M8, S7 design M7 |
| C-B2 | `proposal-form-check.service.ts` gãy `arch:check` (`group-entry-from-capability`) ⟹ `proposal-form.service.ts` | S9 codebase B1 |
| C-B3 | Đọc tệp + CPU: `sizeBytes` tới 1 GB ở DTO, 20 MB giải nén ⟹ `readPrefix` có sẵn + `BM10_MAX_BYTES` 1 MB + giải nén 5 MB; bỏ `readObject` | S7 design B2, B3, S5 zoom M1, S8 |
| C-B4 | Cờ đỏ lệch chặn ở gửi ⟹ một hàm sàn dùng chung, cờ giữ `carriedOver`, sửa mô tả | S7 design B1, S8 |
| C-B5 | Lựa chọn để lại cho coder ("fake/MinIO", "dòng cân nếu làm lệch", "/" ở HeadObject, `LD-n` "gần nhất") | S7 style B1–B4 |

## 🟡 Major (đã sửa ở 1.3)

Danh sách đề xuất đọc JSON trái luật API ⟹ 2 cột (D13-68); `formLines` ở phản hồi POST (D13-69); chỉ tiếng Anh (D13-70); codec JSON + tiền chuỗi; hợp đồng `problems` (thứ tự,
trường theo `kind`, lỗi cấp tệp dừng); `form-check` body `{ amount }`, tệp hỏng trả 200; ánh xạ lỗi kho (NotFound ⟹ `FILE_UNREADABLE`, không dùng được ⟹ 503); helper test ghi
kho thật + ghi đè `OBJECT_STORAGE`; test `budget-baseline-version` đổi kỳ vọng; tệp sinh (`openapi.json`, `docs/generated/routes.md`); tệp controller/README/chữ; gate
`api-collection` (tệp sự kiện mới, quy tắc `LD-n`); VD-33/34/49 đủ đầu vào (MUT-2 nay bị VD-34 giết); VD mới cho NotFound/quá cỡ/`warnings: []`/`NOT_A_FORM`/`seats` 0;
U4 gộp sau đổi DTO; Mốc CI 2 sau U6; danh sách tệp tạo/sửa theo task; prompt: điều kiện bắt đầu (a)/(b), khối Skill, luật mục bỏ, lệnh nightly.

## Không làm (Stage 8 bác, Owner duyệt bộ mặc định D13-71)

Khóa tư vấn Postgres, semaphore, worker thread; VD cho mọi yêu cầu; định nghĩa mọi thuật ngữ; lọc tiêm công thức; tài khoản `@Throttle` thay khóa (đếm theo IP).
