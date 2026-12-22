# Thư mục review BE — chỉ mục

> Sắp lại 12/12/2026 (Owner chọn gộp theo loại). Mọi link cũ trong BE, repo Docs và memory đã được sửa theo đường dẫn mới.

## Đọc gì trước

1. [`backlog/TONG-HOP-VIEC.md`](backlog/TONG-HOP-VIEC.md) — **mọi việc còn mở** tới buổi bảo vệ lần 2, thứ tự 9 đợt, câu hỏi Owner.
2. [`backlog/BACKLOG.md`](backlog/BACKLOG.md) — sổ nợ sau demo (một dòng mỗi nợ, #1–#99).
3. Thư mục mới nhất trong [`coordinator/`](coordinator/) — handoff của chat điều phối gần nhất.

## Quy ước khi thêm mới

| Loại việc | Đặt ở | Tên |
| --- | --- | --- |
| Handoff, quyết định, prompt của một chat điều phối | `coordinator/` | `<ngày thật>/` (`2026-12-12`, cùng ngày thêm `b`, `c`) |
| Gói code (SPEC/PLAN/prompt/review code) | `packages/` | `<chủ-đề>-<ngày mở>/` |
| Rà soát, audit, ma trận ca, đồng bộ tài liệu | `audits/` | `<chủ-đề>-<ngày>/` |
| Nợ, danh sách việc tổng | `backlog/` | sửa file có sẵn, không tạo thư mục mới |
| `redesign/`, `foundation-oct/` | đóng — chỉ đọc | — |

Không đặt thư mục mới ngay dưới `docs/reviews/`. Ngày trong tên luôn là ngày thật, không đặt ngày tương lai.

## `coordinator/` — Chat điều phối

Mỗi chat điều phối một thư mục theo **ngày thật** chat làm việc (`2026-12-03`, `2026-12-03b`…). File chính: `HANDOFF-CHAT.md`, từ 14/12 là `HANDOFF-CHAT-<n>.md` (số lớn nhất là mới nhất) — trạng thái, việc tiếp theo, prompt mở chat sau. **Đọc thư mục mới nhất trước.**

| Thư mục | Đọc đầu | Số file | Nội dung |
| --- | --- | --- | --- |
| [2026-12-22](coordinator/2026-12-22/) | [HANDOFF-CHAT-24.md](coordinator/2026-12-22/HANDOFF-CHAT-24.md) | 17 | Chat 18–25: làn S vào `dev`, release #299, SPEC/PLAN tài khoản khẩn cấp và Đợt 5A |
| [2026-12-21c](coordinator/2026-12-21c/) | [HANDOFF-CHAT-17b.md](coordinator/2026-12-21c/HANDOFF-CHAT-17b.md) | 2 | Chat 17 (phần cuối) |
| [2026-12-21b](coordinator/2026-12-21b/) | [HANDOFF-CHAT-17.md](coordinator/2026-12-21b/HANDOFF-CHAT-17.md) | 7 | Chat 17 |
| [2026-12-21](coordinator/2026-12-21/) | [HANDOFF-CHAT-16.md](coordinator/2026-12-21/HANDOFF-CHAT-16.md) | 16 | Chat 16 |
| [2026-12-20](coordinator/2026-12-20/) | [HANDOFF-CHAT-15.md](coordinator/2026-12-20/HANDOFF-CHAT-15.md) | 7 | Chat 15 |
| [2026-12-19](coordinator/2026-12-19/) | [HANDOFF-CHAT-14.md](coordinator/2026-12-19/HANDOFF-CHAT-14.md) | 8 | Chat 14 |
| [2026-12-18](coordinator/2026-12-18/) | [HANDOFF-CHAT-13.md](coordinator/2026-12-18/HANDOFF-CHAT-13.md) | 7 | Chat 11–13; runbook deploy Đợt 3 (`RUNBOOK-DEPLOY-DOT3.md`) |
| [2026-12-17](coordinator/2026-12-17/) | [HANDOFF-CHAT-10.md](coordinator/2026-12-17/HANDOFF-CHAT-10.md) | 2 | Chat 9–10 |
| [2026-12-16](coordinator/2026-12-16/) | [HANDOFF-CHAT-8.md](coordinator/2026-12-16/HANDOFF-CHAT-8.md) | 2 | Chat 7–8 |
| [2026-12-15](coordinator/2026-12-15/) | [HANDOFF-CHAT-6.md](coordinator/2026-12-15/HANDOFF-CHAT-6.md) | 2 | Chat 5–6 |
| [2026-12-14](coordinator/2026-12-14/) | [HANDOFF-CHAT-4.md](coordinator/2026-12-14/HANDOFF-CHAT-4.md) | 2 | Chat 3–4 |
| [2026-12-13](coordinator/2026-12-13/) | [HANDOFF-CHAT.md](coordinator/2026-12-13/HANDOFF-CHAT.md) | 3 | HANDOFF 13/12 → chat sau; quyết định D13-1 → D13-43 |
| [2026-12-12](coordinator/2026-12-12/) | [HANDOFF-CHAT.md](coordinator/2026-12-12/HANDOFF-CHAT.md) | 2 | HANDOFF — chat điều phối 12/12/2026 → chat sau; quyết định D12-1 → D12-38 |
| [2026-12-08](coordinator/2026-12-08/) | [HANDOFF-CHAT.md](coordinator/2026-12-08/HANDOFF-CHAT.md) | 1 | HANDOFF — chat điều phối 07–08/12/2026 → chat điều phối sau |
| [2026-12-06b](coordinator/2026-12-06b/) | [HANDOFF-CHAT.md](coordinator/2026-12-06b/HANDOFF-CHAT.md) | 1 | HANDOFF — chat điều phối 06/12/2026 (lượt 9) → chat điều phối sau |
| [2026-12-06](coordinator/2026-12-06/) | [HANDOFF-CHAT.md](coordinator/2026-12-06/HANDOFF-CHAT.md) | 3 | HANDOFF — chat điều phối 06/12/2026 (lượt 8) → chat điều phối sau |
| [2026-12-05b](coordinator/2026-12-05b/) | [HANDOFF-CHAT.md](coordinator/2026-12-05b/HANDOFF-CHAT.md) | 1 | HANDOFF — chat điều phối 05/12/2026 (lượt 7) → chat điều phối sau |
| [2026-12-05](coordinator/2026-12-05/) | [HANDOFF-CHAT.md](coordinator/2026-12-05/HANDOFF-CHAT.md) | 11 | HANDOFF — chat điều phối 04–05/12/2026 (lượt 6) → chat điều phối sau |
| [2026-12-04b](coordinator/2026-12-04b/) | [HANDOFF-CHAT.md](coordinator/2026-12-04b/HANDOFF-CHAT.md) | 4 | HANDOFF — chat điều phối 04/12/2026 (lượt 5) → chat điều phối sau |
| [2026-12-04](coordinator/2026-12-04/) | [HANDOFF-CHAT.md](coordinator/2026-12-04/HANDOFF-CHAT.md) | 1 | HANDOFF — chat điều phối 03–04/12/2026 (lượt 4) → chat điều phối sau |
| [2026-12-03d](coordinator/2026-12-03d/) | [DECISIONS.md](coordinator/2026-12-03d/DECISIONS.md) | 5 | Quyết định điều phối 03/12/2026 (lượt 4) |
| [2026-12-03c](coordinator/2026-12-03c/) | [HANDOFF-CHAT.md](coordinator/2026-12-03c/HANDOFF-CHAT.md) | 4 | HANDOFF — chat điều phối 03/12/2026 (lượt 3) → chat điều phối sau |
| [2026-12-03b](coordinator/2026-12-03b/) | [HANDOFF-CHAT.md](coordinator/2026-12-03b/HANDOFF-CHAT.md) | 10 | HANDOFF — chat điều phối 03/12/2026 (lượt 2) → chat điều phối sau |
| [2026-12-03](coordinator/2026-12-03/) | [HANDOFF-CHAT.md](coordinator/2026-12-03/HANDOFF-CHAT.md) | 11 | HANDOFF — chat điều phối 02–03/12/2026 → chat điều phối sau |
| [2026-12-02](coordinator/2026-12-02/) | [HANDOFF-CHAT.md](coordinator/2026-12-02/HANDOFF-CHAT.md) | 12 | HANDOFF — chat điều phối 01–02/12/2026 → chat điều phối sau |
| [2026-12-01](coordinator/2026-12-01/) | [HANDOFF-CHAT.md](coordinator/2026-12-01/HANDOFF-CHAT.md) | 1 | HANDOFF — chat điều phối 30/11–01/12/2026 → chat điều phối sau |
| [2026-11-30](coordinator/2026-11-30/) | [HANDOFF-CHAT.md](coordinator/2026-11-30/HANDOFF-CHAT.md) | 2 | HANDOFF — chat điều phối 29–30/11/2026 → chat điều phối sau |
| [2026-11-29](coordinator/2026-11-29/) | [HANDOFF-CHAT.md](coordinator/2026-11-29/HANDOFF-CHAT.md) | 1 | HANDOFF — chat điều phối 28–29/11/2026 → chat điều phối sau |
| [2026-11-28](coordinator/2026-11-28/) | [HANDOFF-CHAT.md](coordinator/2026-11-28/HANDOFF-CHAT.md) | 1 | HANDOFF — chat điều phối 27–28/11/2026 → chat điều phối sau |
| [2026-11-27](coordinator/2026-11-27/) | [HANDOFF-CHAT.md](coordinator/2026-11-27/HANDOFF-CHAT.md) | 1 | HANDOFF — chat điều phối 25–27/11/2026 → chat điều phối mới |
| [2026-11-25](coordinator/2026-11-25/) | [HANDOFF-CHAT.md](coordinator/2026-11-25/HANDOFF-CHAT.md) | 1 | HANDOFF — chat điều phối 24–25/11/2026 → chat điều phối mới |
| [2026-11-24](coordinator/2026-11-24/) | [HANDOFF-CHAT.md](coordinator/2026-11-24/HANDOFF-CHAT.md) | 1 | HANDOFF — chat điều phối 23–24/11/2026 → chat điều phối mới |
| [2026-11-23](coordinator/2026-11-23/) | [HANDOFF-CHAT.md](coordinator/2026-11-23/HANDOFF-CHAT.md) | 1 | HANDOFF — chat điều phối 22–23/11/2026 → chat điều phối mới |
| [2026-11-22](coordinator/2026-11-22/) | [HANDOFF-CHAT.md](coordinator/2026-11-22/HANDOFF-CHAT.md) | 1 | HANDOFF — chat điều phối 20–22/11/2026 → chat điều phối mới |
| [2026-11-20](coordinator/2026-11-20/) | [HANDOFF-CHAT.md](coordinator/2026-11-20/HANDOFF-CHAT.md) | 1 | HANDOFF — chat điều phối 19–20/11/2026 → chat điều phối mới |

## `redesign/` — Đợt thiết kế lại W1–W8 (22/11 → 01/12/2026)

SPEC/PLAN, review, quyết định của các đợt thiết kế lại sau buổi review 2. `w5-ai-2026-11-29/contract-v2/` là fixture hợp đồng AI mà test BE đọc — **không dời, không sửa tay**.

| Thư mục | Đọc đầu | Số file | Nội dung |
| --- | --- | --- | --- |
| [w1-2026-11-22](redesign/w1-2026-11-22/) | [SPEC.md](redesign/w1-2026-11-22/SPEC.md) | 14 | SPEC — Đợt 1 thiết kế lại: lỗi ưu tiên cao, transaction, code trái luật đã chốt (22/11/2026) |
| [w2-2026-11-22](redesign/w2-2026-11-22/) | [SPEC.md](redesign/w2-2026-11-22/SPEC.md) | 23 | SPEC — Đợt 2 thiết kế lại: sổ máy, mã tài sản, vòng đời máy, việc thu máy, khóa theo máy, phân việc IT theo phòng (22/11 |
| [w3-2026-11-22](redesign/w3-2026-11-22/) | [SPEC.md](redesign/w3-2026-11-22/SPEC.md) | 28 | SPEC — Đợt 3 thiết kế lại: kho B1 → B2 → B3 (22/11/2026, bản 2.4, 25/11/2026) |
| [w4-2026-11-25](redesign/w4-2026-11-25/) | [SPEC.md](redesign/w4-2026-11-25/SPEC.md) | 20 | SPEC — Đợt 4 thiết kế lại: phiếu nhiều mục (27/11/2026, bản 3.1) |
| [w5-ai-2026-11-29](redesign/w5-ai-2026-11-29/) | [SPEC.md](redesign/w5-ai-2026-11-29/SPEC.md) | 17 | SPEC — Đợt 5 phần 2: AI hỗ trợ duyệt (thẻ đánh giá, đối chiếu chính sách, F4, F5) (29/11/2026, bản 2.0) |
| [w5-redis-2026-11-27](redesign/w5-redis-2026-11-27/) | [SPEC.md](redesign/w5-redis-2026-11-27/SPEC.md) | 7 | SPEC — Đợt 5 phần 1: Redis, BullMQ qua outbox relay, rate-limit Redis (27/11/2026, bản 2.4) |
| [w6-2026-11-29](redesign/w6-2026-11-29/) | [SPEC.md](redesign/w6-2026-11-29/SPEC.md) | 9 | SPEC — Đợt 6 rút gọn: danh mục audit, lý do đổi tham số, tải chính sách, `KPI-2`, bỏ `K3` ở đầu vào, thông điệp vi/en (2 |
| [w8-2026-12-01](redesign/w8-2026-12-01/) | [SPEC.md](redesign/w8-2026-12-01/SPEC.md) | 20 | SPEC — Đợt 8: sửa test theo nguyên nhân chung, sửa lỗi AI backend, seed demo gọn, tài liệu chạy local (01/12/2026, bản 1 |

## `packages/` — Gói code theo chủ đề

Mỗi gói: SPEC/PLAN, review SPEC, prompt cho coder, log/quyết định qua đêm, review code. Tên = chủ đề + ngày mở gói.

| Thư mục | Đọc đầu | Số file | Nội dung |
| --- | --- | --- | --- |
| [seed-vps-timing-2026-12-22](packages/seed-vps-timing-2026-12-22/) | [PROMPT-NEON.md](packages/seed-vps-timing-2026-12-22/PROMPT-NEON.md) | 1 | Seed demo không phụ thuộc giờ chạy của job nền |
| [deps-dependabot-2026-12-22](packages/deps-dependabot-2026-12-22/) | [PROMPT-NEON.md](packages/deps-dependabot-2026-12-22/PROMPT-NEON.md) | 1 | Dọn cảnh báo Dependabot |
| [deps-mysql2-2026-12-22](packages/deps-mysql2-2026-12-22/) | [PROMPT-NEON.md](packages/deps-mysql2-2026-12-22/PROMPT-NEON.md) | 2 | Gỡ `mysql2` khỏi cây phụ thuộc |
| [d5-tool-2026-12-21](packages/d5-tool-2026-12-21/) | [SPEC-5A.md](packages/d5-tool-2026-12-21/SPEC-5A.md) | 23 | Đợt 5A: Tool gửi số lần dùng AI theo máy |
| [emergency-seat-2026-12-21](packages/emergency-seat-2026-12-21/) | [SPEC.md](packages/emergency-seat-2026-12-21/SPEC.md) | 24 | Tài khoản quản trị khẩn cấp chiếm seat |
| [seat-admin-2026-12-21](packages/seat-admin-2026-12-21/) | [SPEC.md](packages/seat-admin-2026-12-21/SPEC.md) | 19 | Seat của admin workspace đi qua Request |
| [ai-fix-2026-12-18](packages/ai-fix-2026-12-18/) | [PLAN.md](packages/ai-fix-2026-12-18/PLAN.md) | 50 | Sửa AI theo kết quả kiểm định, chia gói G1–G4 |
| [ai-audit-2026-12-17](packages/ai-audit-2026-12-17/) | [PROMPT-NEON.md](packages/ai-audit-2026-12-17/PROMPT-NEON.md) | 6 | Kiểm định AI toàn phần |
| [d4-chu-va-doi-goi-2026-12-17](packages/d4-chu-va-doi-goi-2026-12-17/) | [PLAN.md](packages/d4-chu-va-doi-goi-2026-12-17/PLAN.md) | 56 | Đợt 4: sửa chữ hiển thị (làn T), đổi gói tại chỗ (làn S) |
| [d3b-quyen-theo-vai-2026-12-16](packages/d3b-quyen-theo-vai-2026-12-16/) | [PLAN.md](packages/d3b-quyen-theo-vai-2026-12-16/PLAN.md) | 43 | Đợt 3b: quyền theo vai |
| [d3-luat-request-2026-12-16](packages/d3-luat-request-2026-12-16/) | [PLAN.md](packages/d3-luat-request-2026-12-16/PLAN.md) | 44 | Đợt 3: luật Request |
| [d1c-tai-lieu-ngan-sach-2026-12-14](packages/d1c-tai-lieu-ngan-sach-2026-12-14/) | [PLAN.md](packages/d1c-tai-lieu-ngan-sach-2026-12-14/PLAN.md) | 55 | Đợt 1c: tài liệu ngân sách |
| [ci-do-2026-12-13](packages/ci-do-2026-12-13/) | [REVIEW.md](packages/ci-do-2026-12-13/REVIEW.md) | 6 | Sửa CI đỏ 13/12 |
| [ai-postcheck-2026-12-03](packages/ai-postcheck-2026-12-03/) | [CHANGES.md](packages/ai-postcheck-2026-12-03/CHANGES.md) | 1 | Hậu kiểm phân tích Request: fact `DEPT_HAS_EQUIVALENT` cùng ứng dụng với phần mềm đang xin |
| [ai-upgrade-2026-12-01](packages/ai-upgrade-2026-12-01/) | [SPEC.md](packages/ai-upgrade-2026-12-01/SPEC.md) | 3 | SPEC — Nhánh AI eval + nâng cấp (song song đợt 8) (01/12/2026, bản 1.2) |
| [be-bugfix-2026-11-12](packages/be-bugfix-2026-11-12/) | [SPEC.md](packages/be-bugfix-2026-11-12/SPEC.md) | 4 | SPEC v1.2 — sửa bug BE trước đợt MF-2/MF-3 (12–13/11/2026) |
| [budget-lite-2026-12-03](packages/budget-lite-2026-12-03/) | [SPEC.md](packages/budget-lite-2026-12-03/SPEC.md) | 13 | SPEC 1.1 — Gói ngân sách gọn (budget-lite): dự phòng nhập số, trần 20 % dự phòng/Request, Manager rà tháng + đề nghị điề |
| [budget-next-year-r3-2026-12-02](packages/budget-next-year-r3-2026-12-02/) | [DECISIONS-CODER.md](packages/budget-next-year-r3-2026-12-02/DECISIONS-CODER.md) | 1 | Quyết định của coder: sửa R-1/R-2/R-3 (budget next-year, redesign W8 B1-R1 R3) |
| [budget-pool-2026-12-05](packages/budget-pool-2026-12-05/) | [SPEC.md](packages/budget-pool-2026-12-05/SPEC.md) | 3 | SPEC — Dự phòng kho dùng chung: sửa sau khóa kỳ, Chuyển hai chiều phòng ↔ kho, ngưỡng % (05/12/2026) |
| [d1-so-lieu-2026-12-12](packages/d1-so-lieu-2026-12-12/) | [SPEC.md](packages/d1-so-lieu-2026-12-12/SPEC.md) | 3 | SPEC 1.4 — Đợt 1: số liệu khớp (A tiền trả về, B chuyển năm một nguồn, C hạn 31/12, E trần 30 %, F trạng thái cấp) sau EGM của Neon |
| [d1b-bm10-fb07-2026-12-13](packages/d1b-bm10-fb07-2026-12-13/) | [SPEC.md](packages/d1b-bm10-fb07-2026-12-13/SPEC.md) | 3 | SPEC 1.1 — Đợt 1b: đọc tệp BM-10 (một mã lỗi + problems[], formAttachmentId, form-check) và sàn đệm khi gửi (ký ban hành chỉ cảnh báo) |
| [d2-thu-hoi-2026-12-13](packages/d2-thu-hoi-2026-12-13/) | [SPEC.md](packages/d2-thu-hoi-2026-12-13/SPEC.md) | 2 | SPEC 0.1 — Đợt Đ2: thu hồi khi nghỉ việc/điều chuyển (hạn + nhắc 4 nguồn, ứng viên kế nhiệm, tự chuyển đã nghỉ việc, thu máy PC) — nháp chờ EGM |
| [don-code-2026-12-12](packages/don-code-2026-12-12/) | [SPEC.md](packages/don-code-2026-12-12/SPEC.md) | 3 | SPEC 3.0 — Dọn code thừa sau kiểm định EGM: A1 code (không migration) · A2 xóa 14 bảng + giá trị enum · pha B xóa 30 cột; phụ lục DDL |
| [budget-review-v2-2026-12-03](packages/budget-review-v2-2026-12-03/) | [SPEC.md](packages/budget-review-v2-2026-12-03/SPEC.md) | 9 | SPEC 1.1 — Rà soát ngân sách v2 (`budget-review-v2`): chỉ rà soát quý, chỉ _Chuyển_, Finance ký bằng OTP, ban hành phiên |
| [dec-date-tests-2026-12-02](packages/dec-date-tests-2026-12-02/) | [FIX-TEST.md](packages/dec-date-tests-2026-12-02/FIX-TEST.md) | 1 | FIX-TEST — test phụ thuộc ngày lịch (từ 02/12/2026) |
| [f1-boundary-month-2026-12-03](packages/f1-boundary-month-2026-12-03/) | [SPEC.md](packages/f1-boundary-month-2026-12-03/SPEC.md) | 9 | SPEC 2.1 — F-1: tháng ranh giới giữa quyền cũ và Request tiếp tục chỉ tính một lần (B1 có điều kiện) |
| [fe-feedback-2026-11-11](packages/fe-feedback-2026-11-11/) | [HANDOFF-CHAT.md](packages/fe-feedback-2026-11-11/HANDOFF-CHAT.md) | 54 | Bàn giao chat điều phối (Opus) — bản 4, 16/11/2026 tối: PROMPT 3 XONG |
| [fix-g3-2026-11-23](packages/fix-g3-2026-11-23/) | [SPEC.md](packages/fix-g3-2026-11-23/SPEC.md) | 2 | SPEC — fix G3: dòng "có tên, ngày trống" của nguồn có *ngày hoạt động cuối* (V-Q14) |
| [g7-usage-design-2026-11-05](packages/g7-usage-design-2026-11-05/) | [ALIGNMENT-2026-11-05.md](packages/g7-usage-design-2026-11-05/ALIGNMENT-2026-11-05.md) | 3 | Đồng bộ chéo S1a · S1b · S2a · T1 (05/11/2026) |
| [grant-sla-followup-2026-12-03](packages/grant-sla-followup-2026-12-03/) | [OVERNIGHT-DECISIONS.md](packages/grant-sla-followup-2026-12-03/OVERNIGHT-DECISIONS.md) | 1 | Overnight Decisions — PR #134 Grant SLA Follow-up (2026-12-03) |
| [invoice-one-touch-2026-12-03](packages/invoice-one-touch-2026-12-03/) | [SPEC.md](packages/invoice-one-touch-2026-12-03/SPEC.md) | 7 | SPEC 2.4 — gói "Hóa đơn một chạm + Finance ký có cam kết (OTP email) + nhắc Finance" (invoice-one-touch) |
| [invoice-period-2026-12-04](packages/invoice-period-2026-12-04/) | [SPEC.md](packages/invoice-period-2026-12-04/SPEC.md) | 30 | SPEC 1.3 — Hóa đơn từng kỳ: tác vụ nộp hóa đơn (K2 · K1 · K4), sửa cờ kỳ, luật K1, ba sửa tiền, PDF chính sách, seed |
| [it-evidence-file-2026-12-03](packages/it-evidence-file-2026-12-03/) | [SPEC.md](packages/it-evidence-file-2026-12-03/SPEC.md) | 9 | SPEC 2.3 — Bằng chứng của IT Admin: tệp bắt buộc, chữ không bắt buộc (it-evidence-file) |
| [mf2-mf3-2026-11-10](packages/mf2-mf3-2026-11-10/) | [HANDOFF-CHAT.md](packages/mf2-mf3-2026-11-10/HANDOFF-CHAT.md) | 30 | Bàn giao chat — đợt MF-2/MF-3, dọn tài liệu, kho dùng chung (10–12/11/2026) |
| [no-tax-zero-2026-12-03](packages/no-tax-zero-2026-12-03/) | [CHANGES.md](packages/no-tax-zero-2026-12-03/CHANGES.md) | 2 | NO_PROFILE trả 0 thay cho null (Owner 03/12/2026) |
| [notify-clarity-2026-12-02](packages/notify-clarity-2026-12-02/) | [SPEC.md](packages/notify-clarity-2026-12-02/SPEC.md) | 9 | SPEC — Gói "notifications clarity": thông báo cấp/thu hồi và gia hạn nói rõ "cho ai, phòng nào, ai làm gì" (bản 1.1, 02/ |
| [otp-redis-2026-12-08](packages/otp-redis-2026-12-08/) | [SPEC.md](packages/otp-redis-2026-12-08/SPEC.md) | 9 | SPEC 1.2 — Mã xác nhận qua email (OTP) chuyển sang Redis, DB giữ dấu vết và chốt chặn |
| [p5-2026-11-17](packages/p5-2026-11-17/) | [AI-DEPLOY-GUIDE.md](packages/p5-2026-11-17/AI-DEPLOY-GUIDE.md) | 11 | Hướng dẫn deploy AI service (Modal) rồi nối BE |
| [plan-switch-2026-12-03](packages/plan-switch-2026-12-03/) | [SPEC.md](packages/plan-switch-2026-12-03/SPEC.md) | 13 | SPEC 2.2 — Đổi gói của một người: Request cấp mới "thay cho gói đang giữ" + tự mở thu hồi gói cũ (plan-switch) |
| [provisioning-evidence-2026-11-28](packages/provisioning-evidence-2026-11-28/) | [SPEC.md](packages/provisioning-evidence-2026-11-28/SPEC.md) | 11 | SPEC — File bằng chứng khi cấp/thu hồi (28/11/2026, bản 1.4) |
| [qd113-2026-11-18](packages/qd113-2026-11-18/) | [HANDOFF-CHAT.md](packages/qd113-2026-11-18/HANDOFF-CHAT.md) | 7 | HANDOFF — chat điều phối QĐ-113 (18/11/2026, tối) |
| [seed-demo-2026-12-02](packages/seed-demo-2026-12-02/) | [SPEC.md](packages/seed-demo-2026-12-02/SPEC.md) | 7 | SPEC — seed `shared-demo-v5`: SA không phòng, MF-2/MF-3 demo trong ngày D0 |
| [seed-demo-2026-12-05](packages/seed-demo-2026-12-05/) | [PROMPT-NEON-SEED-DEMO.md](packages/seed-demo-2026-12-05/PROMPT-NEON-SEED-DEMO.md) | 5 | PROMPT chat Neon — làm lại seed demo `shared-demo-v5` cho buổi hội đồng 07/12 (05/12/2026, bản 1) |
| [seed-expansion-2026-11-17](packages/seed-expansion-2026-11-17/) | [SPEC.md](packages/seed-expansion-2026-11-17/SPEC.md) | 8 | SPEC — mở rộng seed demo `shared-demo-v4` (17/11/2026) |
| [tool-vendor-2026-12-02](packages/tool-vendor-2026-12-02/) | [README.md](packages/tool-vendor-2026-12-02/README.md) | 8 | Gói Tool + vendor → BE (MF-5) — trạng thái 02/12/2026 |

## `audits/` — Rà soát, kiểm tra, đồng bộ tài liệu

Rà soát toàn hệ thống trước demo, ma trận ca, đồng bộ tài liệu, rà theo luồng.

| Thư mục | Đọc đầu | Số file | Nội dung |
| --- | --- | --- | --- |
| [tai-lieu-ngan-sach-2026-12-14](audits/tai-lieu-ngan-sach-2026-12-14/) | [DE-XUAT.md](audits/tai-lieu-ngan-sach-2026-12-14/DE-XUAT.md) | 1 | Đề xuất tài liệu ngân sách |
| [bo-an-han-2026-12-14](audits/bo-an-han-2026-12-14/) | [IMPACT.md](audits/bo-an-han-2026-12-14/IMPACT.md) | 1 | Ảnh hưởng của việc bỏ ân hạn thu hồi |
| [ai-review-2026-11-16](audits/ai-review-2026-11-16/) | [SEP.md](audits/ai-review-2026-11-16/SEP.md) | 3 | Review phần AI — đồ án SEP (SaaS-Sentry) — 16/11/2026 |
| [dead-code-2026-12-12](audits/dead-code-2026-12-12/) | [PLAN.md](audits/dead-code-2026-12-12/PLAN.md) | 1 | Dọn code thừa và luồng phụ đã bỏ — kế hoạch, danh sách giữ (SBF-07a, hồ sơ thuế nhà cung cấp) |
| [budget-audit-2026-12-02](audits/budget-audit-2026-12-02/) | [SPEC.md](audits/budget-audit-2026-12-02/SPEC.md) | 8 | SPEC — sửa lỗi audit ngân sách (budget-audit, 02/12/2026) |
| [case-matrix-2026-12-03](audits/case-matrix-2026-12-03/) | [CASE-MATRIX-A.md](audits/case-matrix-2026-12-03/CASE-MATRIX-A.md) | 2 | Ma trận ca kiểm — Nửa A (Request, tiền, kho) — 03/12/2026 |
| [docs-sync-2026-12-04](audits/docs-sync-2026-12-04/) | [DECISION-INVENTORY.md](audits/docs-sync-2026-12-04/DECISION-INVENTORY.md) | 20 | Kiểm kê quyết định sau `QĐ-120` (25/11 → 04/12/2026) — đầu vào lượt đồng bộ tài liệu QĐ-121+ |
| [docs-sync-2026-12-05](audits/docs-sync-2026-12-05/) | [DOCS-DEBT-REPORT.md](audits/docs-sync-2026-12-05/DOCS-DEBT-REPORT.md) | 4 | DOCS-DEBT-REPORT — lượt nợ tài liệu sau audit US 25/11 (05/12/2026) |
| [mf1-mf4-reaudit-2026-11-09](audits/mf1-mf4-reaudit-2026-11-09/) | [SPEC.md](audits/mf1-mf4-reaudit-2026-11-09/SPEC.md) | 15 | SPEC — Sửa BE cho đúng MF-1 và MF-4 (QĐ-103 → QĐ-109) + bổ sung API MF-1 |
| [pre-demo-audit-2026-12-03](audits/pre-demo-audit-2026-12-03/) | [AI-INV-PATH.md](audits/pre-demo-audit-2026-12-03/AI-INV-PATH.md) | 15 | AI đọc hóa đơn — đường để `inv-schema-v2` qua cổng trước 05/12 (phân tích + thiết kế, 03/12/2026) |
| [pre-demo-pass2-2026-12-04](audits/pre-demo-pass2-2026-12-04/) | [INPUT-BACKLOG.md](audits/pre-demo-pass2-2026-12-04/INPUT-BACKLOG.md) | 1 | Lượt 2 rà soát trước demo — việc đầu vào đã gom (04/12/2026) |
| [pre-demo-pass3-2026-12-05](audits/pre-demo-pass3-2026-12-05/) | [AUDIT-A1.md](audits/pre-demo-pass3-2026-12-05/AUDIT-A1.md) | 12 | AUDIT-A1 — đợt A1 (MF-1, MF-4, SBF-03/03a/07a + 4 ca budget-pool), commit BE `dcaa2693d` |
| [qd103-108-alignment-2026-11-08](audits/qd103-108-alignment-2026-11-08/) | [README.md](audits/qd103-108-alignment-2026-11-08/README.md) | 6 | BE alignment với QĐ-103 → QĐ-108 — MF-1, MF-4, MF-5 và luồng hỗ trợ — tracker |

## `foundation-oct/` — Nền tảng tháng 10/2026 (lịch sử)

Audit nền tảng, kiến trúc, G0–G7 trước đợt thiết kế lại. Chỉ đọc khi cần lịch sử.

| Thư mục | Đọc đầu | Số file | Nội dung |
| --- | --- | --- | --- |
| [be-api-manual-verification-2026-10-20](foundation-oct/be-api-manual-verification-2026-10-20/) | [README.md](foundation-oct/be-api-manual-verification-2026-10-20/README.md) | 1 | Kiểm kê chức năng BE và runbook kiểm thử API thủ công |
| [be-architecture-readability-review-2026-10-30](foundation-oct/be-architecture-readability-review-2026-10-30/) | [README.md](foundation-oct/be-architecture-readability-review-2026-10-30/README.md) | 1 | Review kiến trúc và độ dễ đọc của BE sau tái cấu trúc (30/10/2026) |
| [be-architecture-review-2026-11-01](foundation-oct/be-architecture-review-2026-11-01/) | [README.md](foundation-oct/be-architecture-review-2026-11-01/README.md) | 1 | Review kiến trúc BE sau merge lượt 2 (01/11/2026) — tồn đọng hoãn tới audit cuối |
| [be-architecture-test-acceptance-2026-10-29](foundation-oct/be-architecture-test-acceptance-2026-10-29/) | [README.md](foundation-oct/be-architecture-test-acceptance-2026-10-29/README.md) | 3 | Nghiệm thu tái cấu trúc kiến trúc và thiết kế lại test BE (29/10/2026) |
| [be-foundation-audit-2026-10-18](foundation-oct/be-foundation-audit-2026-10-18/) | [README.md](foundation-oct/be-foundation-audit-2026-10-18/README.md) | 1 | Audit nền tảng BE — 18/10/2026 |
| [be-full-src-architecture-audit-2026-10-19](foundation-oct/be-full-src-architecture-audit-2026-10-19/) | [README.md](foundation-oct/be-full-src-architecture-audit-2026-10-19/README.md) | 2 | Audit kiến trúc toàn bộ `src` — H4.0, 19/10/2026 |
| [cp0-h1-h3c-checkpoint-review-2026-10-19](foundation-oct/cp0-h1-h3c-checkpoint-review-2026-10-19/) | [README.md](foundation-oct/cp0-h1-h3c-checkpoint-review-2026-10-19/README.md) | 2 | CP-0A — review và chuẩn bị checkpoint H1 → H4.0, 19/10/2026 |
| [dynamic-content-translation-2026-10-15](foundation-oct/dynamic-content-translation-2026-10-15/) | [README.md](foundation-oct/dynamic-content-translation-2026-10-15/README.md) | 2 | Review kết thúc nghiên cứu dịch EN–VI — 15/10/2026 |
| [g0-g1-remediation-2026-10-15](foundation-oct/g0-g1-remediation-2026-10-15/) | [README.md](foundation-oct/g0-g1-remediation-2026-10-15/README.md) | 2 | Review và remediation G0/1a/1b — 14–15/10/2026 |
| [g0-g4-post-merge-review-2026-10-22](foundation-oct/g0-g4-post-merge-review-2026-10-22/) | [README.md](foundation-oct/g0-g4-post-merge-review-2026-10-22/README.md) | 2 | Review hậu merge G0→G4 và contract collection/detail (22/10/2026) |
| [g0-g6-final-business-baseline-review-2026-10-26](foundation-oct/g0-g6-final-business-baseline-review-2026-10-26/) | [README.md](foundation-oct/g0-g6-final-business-baseline-review-2026-10-26/README.md) | 1 | Review G0–G6 trên baseline nghiệp vụ cuối `QĐ-87` → `QĐ-90` (Prompt 03, 26/10/2026) |
| [g2-g4-completion-2026-10-21](foundation-oct/g2-g4-completion-2026-10-21/) | [README.md](foundation-oct/g2-g4-completion-2026-10-21/README.md) | 1 | Hoàn tất G2–G4: kiểm kê, quyết định và kế hoạch (21/10/2026) |
| [roadmap-and-api-gaps-2026-10-31](foundation-oct/roadmap-and-api-gaps-2026-10-31/) | [README.md](foundation-oct/roadmap-and-api-gaps-2026-10-31/README.md) | 3 | Audit roadmap và phân việc BE — 31/10/2026 |
Tệp lẻ: [backend-baseline-review.md](foundation-oct/backend-baseline-review.md) — review baseline backend (tháng 10).

## `backlog/`

| Tệp | Nội dung |
| --- | --- |
| [TONG-HOP-VIEC.md](backlog/TONG-HOP-VIEC.md) | Tổng hợp việc sau review 3: góp ý hội đồng, bugsBE, sổ nợ, thứ tự đợt Đ1–Đ9 |
| [BACKLOG.md](backlog/BACKLOG.md) | Sổ nợ sau demo #1–#99, nguồn chi tiết từng dòng |
