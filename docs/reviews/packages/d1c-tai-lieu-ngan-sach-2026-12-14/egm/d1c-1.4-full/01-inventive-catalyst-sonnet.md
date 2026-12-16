# egm-inventive-catalyst (Sonnet) — D1c 1.4 — 15/12/2026

Chỉ đọc gói (5 tệp + brief); không đọc DECISIONS, không đối chiếu code.

1. **Major — chuỗi phụ thuộc nối tiếp vs mốc 22/12.** P2-3 → P2-5 chờ cả nhánh Bảo merge; thực chất P2-3 chỉ cần đích tệp kỳ `CYCLE` + route tệp kỳ (P1-6b). Đề xuất tách làn Bảo: PR-A (tệp kỳ `CYCLE`, route khai/gỡ/liệt kê, BM-13, `ceiling-document-check`) ⟹ PR-B (BM-12 P1-2 → P1-5, mẫu chung, sheet `Kho`); cổng P2-3 = PR-A merge. Chi phí: thêm 1 vòng review/CI; `CYCLE_FORM`/`IN_USE` (cần `form_attachment_id`) chỉ kiểm được ở PR-B.
2. **Nit — hai làn cùng sửa 6 tệp `attachment/*`.** Mã đích cứng ở ≥ 9 tệp (ternary `completeVersion`, `assertTargetRole`, `assertCanRead`, repo, mapper, expiry, removal). Đề xuất N2 đổi thành bảng chiến lược theo đích; Bảo chỉ đăng ký `CYCLE`, `CYCLE_FORM`. Chi phí: refactor thêm ở N2; không làm thì ghi nợ cấu trúc.
3. **Nit — 20 MUT tuần tự, mỗi MUT một nhánh CI.** Đề xuất workflow `workflow_dispatch` matrix áp patch; cần Owner cho phép tệp ngoài danh sách.
4. **Nit — eval 15 PDF tự sinh.** Đề xuất thêm 2–3 PDF thật đã che (Owner cung cấp), điều kiện "0 `VERIFIED` sai" trên bộ thật.

Không nêu: mẫu BM-12 là bản chụp (D14-52 đã chấp nhận); cảnh báo phiên bản đóng băng lúc gửi vs cảnh báo Trần lúc đọc (SPEC giải thích).
