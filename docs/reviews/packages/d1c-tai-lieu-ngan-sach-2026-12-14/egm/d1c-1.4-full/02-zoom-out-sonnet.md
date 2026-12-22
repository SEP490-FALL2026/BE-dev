# egm-zoom-out (Sonnet) — D1c 1.4 — 15/12/2026

Chỉ đọc gói + grep vài tên; không đọc DECISIONS, rules, AI-module, migration.

## A. Phạm vi thừa / phức tạp
- **A1 Major** — 3 đường cho BM-12 (mẫu 1 phòng, mẫu chung, đích `CYCLE_FORM`) kéo theo đích thứ 4–5, route tệp kỳ, khóa kỳ 3 chỗ, `IN_USE`, `HAS_ATTACHMENTS`, `form_attachment_id`, `formIsCycleFile` trong `requireExplained` (C-57: phiên bản gửi đi không có tệp `VERSION` nào). Đề xuất hỏi Owner kiểu rẻ hơn (tải mẫu chung, tách sheet nộp theo phòng / ZIP các tệp một phòng). Giữ D14-58 ⟹ ghi chi phí đã biết.
- **A2 Major** — BM-13 (đích `CYCLE`, route, 2 cột kiểm, 4 mã cảnh báo, `ceilingDocument` trên 2 wire) chỉ để đối chiếu 3 số Finance tự gõ; chỉ có ý nghĩa nếu pha 2 làm (có thể bị cắt 22/12). Đề xuất hỏi Owner dời toàn bộ BM-13 sang pha 2.
- **A3 Major** — `form_lines` + `form_warnings` + `form_attachment_id` + `clearForm` gọi nhiều chỗ (MUT-7, MUT-16, C-18, C-49). Đề xuất đọc lại tệp bất biến lúc GET thay cache; giữ thì gộp 1 cột `form_check`.
- **A4 Major** — `checkVersionForm`/`readVersionForm` chép cấu trúc đọc BM-10; §10.1 "tách helper chỉ khi `arch:check` cho phép; không ⟹ viết lại" là chỗ tự chọn. Đề xuất chốt 1 nhánh (helper ở `infrastructure/…`), 2 kiểu `FormProblem` dùng chung hình.
- **A5 Major** — 13 mã chặn + 6 cảnh báo; 4 mã cấu trúc (`NOT_A_FORM`, `MISSING_COLUMN`, `NO_TOTAL_ROW`, `FILE_UNREADABLE`) cùng một hướng xử lý. Hỏi Owner gộp.
- **A6 Nit** — route `form-check` + `suggestedBaseMinor` có thể chưa có người gọi (FE). Hỏi Owner.

## B. Mâu thuẫn nội bộ (người code phải tự chọn)
- **B1 Major** — PLAN P1-6b còn `ceiling-form-template.listener` + `policies`, SPEC §10.5 bỏ; PROMPT-P1-BAO dẫn đọc danh sách PLAN.
- **B2 Major** — = A4: §10.1 rẽ nhánh nhưng prompt cấm tạo tệp ngoài danh sách.
- **B3 Nit** — VD/MUT rải 2 nơi (C-46b, C-50 → C-57, MUT-17 → 20 ở §10.4).
- **B4 Nit** — §3.4b "kể cả giá trị không đổi" bị chặn khi `SENT` không có VD.

## C. Độ cao
- **C1 Nit** — SPEC chi tiết cấp helper; nên hợp nhất §10 vào thân ở bản sau.
- **C2 Nit** — `totalsOfRows` mới chỉ để đọc `rowsOf` một lần; `totalsByGroup(…, tx)` có sẵn.

## D. Tái dùng (đã grep)
`ProposalAttachmentBinder`, `rowsOf`/`totalsByGroup`, `readPrefix`/`isObjectMissing`/`uploadedForm`/`requireVnd` có thật; cân nhắc binder tham số hóa theo đích.
