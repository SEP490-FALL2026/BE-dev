# Review seed v6 — `fix/seed-demo-v6` @ `fc0485a48` (điều phối, 05/12/2026 ~23:30)

Căn cứ: `PROMPT-NEON-SEED-DEMO.md` (11 `VD-n`, 6 `MUT-n`), log `NOTE MD/logs-seed-v6.txt`, `SEED-RUN-V6.md`. Kiểm bằng: đọc diff + spec, SQL chỉ đọc trên DB local
`seed-v6` (Postgres 55448, đã seed v6), chạy lại 4 đột biến trong worktree tách, render 1 PDF.

## 1. Đạt (đã tự kiểm)

| Mục | Bằng chứng |
| --- | --- |
| Phạm vi diff | 58 file: `src/cli/seed/**`, `docs/reviews/packages/seed-demo-2026-12-05/SEED-RUN-V6.md`, 3 integration `test/integration/installation/*`, `test/support/seed-demo-v5-states.ts`; 0 file `src/modules/**` |
| CI | run `47538156398` trên `fc0485a48`: 8/8 job xanh (1 skipped) |
| Test cũ đổi kỳ vọng | `seed.integration-spec.ts`: năm Y+1 nay có phiên bản (ENG/DES `SENT`, FIN `DRAFT`, ITO `CHANGES_REQUESTED`) — đúng prompt mục 1.6, không phải nới |
| Đột biến chạy lại | MUT-1 (DES Y+1 = 60 tr) 2 test đỏ; MUT-3 (SL INV-01 = 10) đỏ; MUT-4 (font Helvetica) 15 test đỏ; MUT-6 (Claude 1 dòng) đỏ — 4/4 bị bắt |
| VD-6, VD-7, VD-9, VD-11 | SQL: 8 app có thuê bao; Claude 2 dòng 625.000 / 3.125.000; `NO_ASSIGNMENT` OPEN = ENG1, ITA2; 24 nhân sự |
| Trạng thái ≥ 2 | phiếu lệch OPEN/CLOSED 2/2, điều chuyển 2/2, thông báo 2/2/2, hoàn trả 2/2, SaaS 5 trạng thái × 2, tác vụ cấp `CLOSED_FAILED`/`IN_PROGRESS` 2 |
| PDF | render mẫu: đủ người bán giả định + MST, người mua, kỳ, SL, đơn giá, VAT 10 %, tổng; lớp chữ đọc được (VD-4/5 assert trong integration) |

## 2. Phát hiện

| ID | Mức | Nội dung | Bằng chứng |
| --- | --- | --- | --- |
| SV6-1 | **Important** (thấy trên demo MF-4) | Đề xuất Y+1 **không theo ghế đang giữ**: `nextYearBaselineAmount` (`src/cli/seed/steps/budget-targets.ts:154-162`) chỉ cộng `fixture.seats` (ghế baseline lúc cài) và giá gói chính; ghế cấp qua Request trong seed không tính. DB D0: chi phí năm ghế K2 đang giữ ENG 67,2 tr (+ K1 18 tr), DES 52,1 tr, FIN 48,6 tr, ITO 59,2 tr ⟹ seed đề xuất ENG 27,3 tr, DES 27,6 tr, FIN 53,4 tr, ITO 79,0 tr. ENG/DES đề xuất ≈ ½ chi phí thật, ITO cao hơn. Trái quyết định Owner "Y+1 theo ghế + 10 %". | SQL `license_assignments` ⋈ `plans` ⋈ `subscription_lines` theo `owning_department_id`, `valid_until` null/tương lai |
| SV6-2 | Important (test) | VD-2 tự so với chính hàm seed (`nextYearBaselineAmount`) ⟹ không bắt được SV6-1. Phải tính kỳ vọng từ DB. | `seed-rerun.integration-spec.ts:565-583` |
| SV6-3 | Minor (hỏi Owner) | Trần 2026 = 6.000.000.000 trong khi tổng ngân sách 4 phòng ≈ 124,5 tr (2 %) ⟹ Finance thấy "chưa phân bổ" ~5,6 tỷ, không thực tế. Trần 2027 = 800 tr. | `budget_cycles` |
| SV6-4 | Minor | Gia hạn chỉ `OUTCOME_RECORDED` ×2 (API chỉ tạo được trạng thái này — `D-v6-10`); yêu cầu dừng thu thập `OPEN` ×1; khuyến nghị không có quyết định *Giữ*/*Miễn trừ* (demo bấm trực tiếp được). | SQL |
| SV6-5 | Minor | VD-8 chỉ đòi ≥ 1 cho phiên bản Y+1 `DRAFT`/`CHANGES_REQUESTED` (4 phòng không đủ 2×3 trạng thái) — chấp nhận, ghi `D-v6`. | spec |
| SV6-6 | Nit | PDF: dấu tiếng Việt chồng lệch vị trí ở vài chữ ("thuế", "phần") do `ccmp: false`; lớp chữ đúng. Hàng hóa in dạng dòng, không kẻ bảng. | ảnh render |
| SV6-7 | Nit | Log ghi `670/670` test seed; chạy lại `src/cli/seed` được 640 test (69 suite). | jest |
| SV6-8 | Cần kiểm | README fixture còn ghi `COLLECTOR_UNLISTED` 1 (Claude Code); DB `vendor_account_discrepancies` không có dòng nào loại này (có thể tính lúc đọc) — kiểm ở audit G2. | README:190 |

## 3. Kết luận

Chưa mở PR: sửa SV6-1 + SV6-2 trước (prompt `PROMPT-NEON-SEED-V6-FIX1.md`); SV6-3 chờ Owner; SV6-4…8 ghi `backlog/BACKLOG.md` nếu không sửa.
