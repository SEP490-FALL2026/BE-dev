# Prompt cho Neon — EGM gọn: Đợt 1 bản 1.4, Đợt 1b bản 1.1, Đợt 2 bản 0.2

> Điều phối viết 13/12/2026, Owner chọn chạy ở Codex/Antigravity. Neon dán nguyên khối dưới vào công cụ có plugin EGM.

```text
Chạy EGM gọn, mỗi lần một gói, theo thứ tự gói 1 ⟹ 2 ⟹ 3. Trả lời tiếng Việt.

Gói 1: D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/TARGET-d1-1.4.md
       (bản ghép SPEC + PLAN + PROMPT-NEON của Đợt 1, bản 1.4)
       ⟹ ghi báo cáo vào D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/d1-1.4/compact_review_report.md
Gói 2: D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/TARGET-d1b-1.1.md
       (bản ghép SPEC + PLAN + PROMPT-NEON của Đợt 1b, bản 1.1)
       ⟹ ghi báo cáo vào D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/d1b-1.1/compact_review_report.md
Gói 3: D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/TARGET-d2-0.2.md
       (bản ghép SPEC + PLAN + PROMPT-NEON của Đợt 2, bản 0.2 — lần review đầu, không có báo cáo lượt trước)
       ⟹ ghi báo cáo vào D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/d2-0.2/compact_review_report.md

Cách chạy:
- Chỉ 3 reviewer cốt lõi: egm-codebase-details, egm-design, egm-implementation-readiness.
- Chỉ Stage 7 và Stage 9, chế độ Uninterrupted. Bỏ Stage 5, 6, 8.
- Code đối chiếu: D:/FPT/FALL2026/Code/coord-1204 (nội dung = origin/dev f55bef9a2). Chỉ đọc, không đổi nhánh, không sửa tệp nào ở đó.
- Gói 1, 2 là bản đã sửa sau lượt review trước. Báo cáo lượt trước:
  d1-1.3/compact_review_report.md và d1b-1.0/compact_review_report.md (cùng thư mục egm-2026-12-13).
  Kiểm kỹ: (1) mỗi phát hiện của lượt trước đã được sửa đúng chưa; (2) phần mới thêm có mâu thuẫn với code hay với SPEC khác không.
  Phần mới thêm ghi ở mục "Lịch sử" cuối SPEC: Đợt 1 bản 1.4 có D13-33 → D13-39; Đợt 1b bản 1.1 có D13-40 → D13-43.
- Gói 3 dựa trên D13-1 → D13-6 và D13-48 → D13-57. Kiểm kỹ 4 migration (CHECK, enum ADD VALUE tách tệp, ngày theo múi giờ tổ chức), ràng buộc tầng module
  (`scripts/arch/tiers.cjs`), và mọi chỗ đọc `offboardingCaseId` / `leftByAppUserId` khi nhận `null`.
- Quyết định Owner nằm ở D:/FPT/FALL2026/Code/coord-1204/docs/reviews/coordinator/2026-12-13/DECISIONS.md và ../2026-12-12/DECISIONS.md.
  Đó là luật đã chốt: không đề xuất đổi quyết định. Nếu quyết định mâu thuẫn với code, ghi phát hiện và nêu rõ mâu thuẫn.
- Không sửa SPEC/PLAN/PROMPT, không chạy /egm:egm-resolve. Chỉ ghi báo cáo.

Báo cáo mỗi gói gồm:
- Kết luận GO / NO-GO.
- Bảng phát hiện, mỗi dòng có: mức Blocker / Major / Minor, vị trí trong SPEC, căn cứ file:dòng trong code, đề xuất sửa.
- Mục "Đã kiểm, không có lỗi".
Xong ba gói thì nối 1 dòng tổng kết vào D:/FPT/FALL2026/NOTE MD/logs.txt.
```
