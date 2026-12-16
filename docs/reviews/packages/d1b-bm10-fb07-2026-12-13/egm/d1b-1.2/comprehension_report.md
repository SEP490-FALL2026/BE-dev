# Stage 6 — Comprehension — Đợt 1b SPEC 1.2 (13/12/2026)

Reviewer `egm-comprehension` (Sonnet), chỉ đọc target.

## What this proposes (FeatureRange, lines 1-184)

Nộp/nộp lại đề xuất ngân sách bắt buộc `formAttachmentId` (tệp BM-10). Server đọc tệp: tìm sheet "BM-10", hàng tiêu đề, kiểm từng dòng (seat × giá × tháng = thành tiền),
dòng Tổng, so tổng tệp với số đề nghị; lệch ⟹ một lỗi 422 gom tối đa 50 vấn đề, không ghi gì. Route xem trước `form-check` chạy cùng kiểm, không tạo gì. Dòng đọc được lưu cột
JSON `form_lines`. Gửi phiên bản bị chặn 409 khi base + reserve < carriedOver + pendingCarriedOver; ký ban hành không chặn, chỉ thêm `warnings`. Phiên bản điều chỉnh không bị sàn.

## How the existing system works, per this document

Nộp/nộp lại một giao dịch, gắn tệp đã tải (PROPOSAL, của người gọi), không đọc nội dung; tệp ở `finalObjectKey` do server tạo. `data-import` có bộ đọc xlsx + zip guard,
`budgets` không import được `data-import`. Port lưu trữ chỉ có `readPrefix`. `send` kiểm trần năm trong khóa; `issue` khóa, không kiểm số. Phiên bản điều chỉnh sinh ra đã duyệt.

## Findings (FeatureRange)

1. **Major** — mục bỏ / dừng / lệnh kiểm / MUT chỉ định nghĩa ở tệp ngoài (SPEC Đợt 1 §8, §9).
2. **Major** — `carriedOver`, `pendingCarriedOver`, `reserve`, `base`, `CarriedOverContributions` chưa định nghĩa; VD-47/VD-51 không tự kiểm được.
3. **Major** — thuật ngữ chưa định nghĩa: Cost Center, đầu mối Cost Center, `requireHeadOfAnyUnit`, `RequireRolesOrGrants`, `yearLock`, binder, `PENDING_SPEND`, kỳ/năm mở,
   ký ban hành vs `issueCode`, `finalObjectKey`, `LD-n`, gate `api-collection`.
4. **Major** — mã D12-n, D13-n không có tóm tắt một dòng.
5. **Major** — §3.1.4 luật số: `"375,000"` là phân cách nghìn hay thập phân; ô công thức không `result` tự tính ⟹ `LINE_MISMATCH`/`TOTAL_ROW_MISMATCH` luôn qua — chưa nói hệ quả;
   "minor VND" chưa định nghĩa.
6. **Major** — §3.1.4 không liệt kê cột mẫu (nhãn, kiểu, bắt buộc, thứ tự); "cột 1" là cột nào khi bảng không ở mép trái.
7. **Major** — §3.1.5 `problems[]`: kiểu nào có/không `row`, `column`, `expected`, `actual`; `FILE_UNREADABLE` không có `reason`; 50 mục cắt theo thứ tự nào (VD-39f phải tất định).
8. **Major** — §3.1.6/§3.1.7: khóa trong bộ nhớ không giữ khi nhiều instance (có chấp nhận không); nộp/nộp lại có lấy khóa đó không; lý lẽ "khóa cuối do server tạo" chỉ một câu.
9. **Major** — §4 breaking: trường mới của đề xuất cũ (`formLines`, `formTotalMinor`, `formLineCount`) null; nộp lại đề xuất cũ phải kèm tệp mới không.
10. **Major** — prompt dẫn skill/agent/đường dẫn ngoài; U5 migration kiểm gì trên máy trước CI.
11. **Major** — `test:gates`, `openapi:export` chưa định nghĩa; lệnh nào được chạy trên máy.
12. **Nit** — tách VD-39 thành 3 dòng; ghi chú VD-33.
13. **Nit** — `form-check` 404 vs 403 (VD-40c): nói thứ tự kiểm quyền rồi mới tìm tệp; "mục bỏ nếu không có" ở gate `api-collection` mơ hồ.
14. **Nit** — một quy ước đường dẫn.
15. **Nit** — "dòng cân" chưa định nghĩa; EGM, Neon, Owner, Finance/FIN.
