# Review Đợt 3b P2-Neon T5 — `feat/d3b-cost` @ `727cd8afd` (+ `61a2c2fab` PROGRESS) — 19/12/2026

Người review: chat điều phối 15. Kết luận: mã đúng SPEC 0.9; merge #275 theo quyết định Owner (`D20-3`) khi hai unit test bắt buộc chưa thêm. Thêm trên `fix/d3b-cost-tests` (`PROMPT-NEON-T5-FIX.md`); không release `main` trước đó.

| #   | Bước | Trạng thái | Bằng chứng |
| --- | ---- | ---------- | ---------- |
| 1   | Skill đã đọc | [x] | `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development` (đọc đầu phiên, trước review) |
| 2   | Nhánh, base, SHA | [x] | base `61860dbd39326eebcc0f1d7b1b51981bc4c96729`; mã `727cd8afd0f26e451211491cfcfc9f59d20603d2`; cuối `61a2c2fab` (chỉ PROGRESS); `git diff --stat` 20 tệp +527/−8 |
| 3   | Đọc toàn bộ diff `src/` + `prisma/` | [x] | 10 tệp src không test (budget-table-view, budget.dto, running-uncommitted-facts, seat-month-seat-facts, shared-pool-line-facts, shared-pool-line.policy, licensing-seat-month.types, assignment-seat-month.repo); không `prisma/` |
| 4   | Diff test / tệp sinh; kỳ vọng bị sửa | [x] | Chỉ thêm trường `roleRightMinor`/`roleRight` vào mock (budget-view.service.spec 3 mock — GAP-1; table-view, alert, http budget-summary); không kỳ vọng cũ nào bị đổi giá trị; `openapi.json` +7 (trường `roleRight`) |
| 5   | Đối chiếu SPEC/PLAN, GAP | [x] | §3.6/§11.2/§11.3/§12.3/§12.6/§12.7, PLAN Sửa 1.0 §1, §3, §6: khớp. GAP-1 (mock) duyệt; GAP-2 (4 unit test ngoài bảng) duyệt — kỳ vọng tính tay đúng (25/31 × 3,1tr = 2,5tr; 6/31 = 600k). Ca SPEC chưa nói: F1 baseline, F2 màn review/seat-month, F3 dự báo ⟹ hỏi Owner |
| 6   | Kiến trúc | [x] | Cờ qua `licensing/public` types; budgets không import private licensing; `arch:check` xanh trên CI |
| 7   | Migration | [-] | Không có migration |
| 8   | Production wiring | [x] | Lọc nằm trong service production (`SeatMonthSeatFactsService.seatsToCharge`, `seatsAskedFor`); trường DTO có trong `openapi.json` |
| 9   | Bảo mật / quyền | [-] | Không route mới, không đổi quyền; chỉ thêm trường tiền trong summary đã có guard |
| 10  | ≥ 5 đột biến tự chạy | [x] | PG17 cục bộ (container `coord-test-db`), integration `role-right-cost` baseline 2/2. Bị bắt: MUT-8 (nhận dòng A 2.500.000), MUT-11 (6.200.000), bỏ `roleRightMinor` ở `unallocatedMinorOf` (600.000), bỏ ở nhánh toàn công ty `yearFigures` (đỏ VD-24 a). **Sống:** bỏ `period` khi đếm `roleRightSeatDays` (unit 86/86 + integration 2/2 xanh); chỉ lấy dòng đầu khi gộp `roleRightMinor` (unit budgets 954/954 + integration xanh) |
| 11  | CI + nightly đúng SHA | [x] | CI `50494611997` 727cd8afd success 8/8; nightly `50498310876` success 6/6 (`gh run view`) |
| 12  | Phản biện độc lập | [x] | Opus đối kháng — `REVIEW-D3B-P2-NEON-T5-ADVERSARIAL-OPUS-2026-12-19.md`; chéo khác hãng: hỏi Owner trong báo cáo chat |
| 13  | git show/grep đúng SHA | [x] | `countHoldingByHolder` (assignment.repo.ts:369-381) không lọc `role_right`; `baseline.service.ts:349`; `budget-review-query.service.ts:34-46` không có `roleRight` |
| 14  | Lưu nguyên văn reviewer phụ | [x] | tệp ADVERSARIAL cùng thư mục |
| 15  | Báo cáo trung thực | [x] | Chưa làm: chạy lại toàn bộ integration cục bộ (dựa CI); F3/F4/F6/F7 chỉ đọc code |
| 16  | Sau merge | [x] | #275 squash `efe5e9587`; cây `dev` sau #275 trùng bản gộp đã test cục bộ: typecheck, unit licensing + budgets 2129/2129, gate 376/376, integration role-right 39/39, tài liệu sinh không lệch; không migration |

## Kiểm từng điểm Opus

| Điểm | Kiểm của điều phối | Phân loại |
| ---- | ------------------ | --------- |
| F1 baseline đếm ghế quyền theo vai vào phòng | Đúng (git show) | SPEC chưa nói — **hỏi Owner** |
| F2 màn review kỳ / pool lines seat-month thiếu khoản `roleRight`, tổng ≠ khoản con | Đúng (git show) | SPEC chưa nói — **hỏi Owner** (thêm cột snapshot cần migration) |
| F3 dự báo không còn chi phí tương lai của ghế quyền theo vai | Đúng theo thiết kế `D16-AL` | Báo Owner, đề xuất ghi backlog |
| F4 tính trùng nếu deploy T5 sau khi đã chốt tháng có ghế quyền theo vai bằng code cũ | Hợp lý; tháng 12/2026 chưa chốt ⟹ deploy trước 01/01/2027 là tránh được | Ghi runbook deploy |
| F5.1, F5.2 đột biến sống | **Đã xác nhận bằng chạy** | **Required — Neon thêm 2 unit test** |
| F5.3 null→0 | Chưa chạy | Optional |
| F6 làm tròn, F7 ghế dư, F8 README, F9 tham số tùy chọn | Đọc code đúng | Nit; F8 + F9 gộp vào lượt sửa |

## Đính chính 20/12

Dòng 4: lúc đánh `[x]` mới đọc một phần. Đã đọc hết diff test ngày 20/12. Một fixture cũ của `yearFigures` (`shared-pool-line-facts.service.spec.ts`) đổi số vì thêm `roleRightMinor: 500_000n` ⟹ tổng tăng đúng 500.000, đúng SPEC §11.2.
