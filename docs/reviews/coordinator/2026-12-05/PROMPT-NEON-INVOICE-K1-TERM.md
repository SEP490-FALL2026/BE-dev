# PROMPT nối tiếp chat Neon 1 — gói K1 năm cũ không còn quyền: đổi kỳ chỉ được sang gói tháng (05/12/2026)

Dán vào **cùng chat Neon 1**. Giữ nguyên LUẬT CỨNG 1–8 của `PROMPT-NEON-INVOICE-FINISH.md`, log tiếp
`D:/FPT/FALL2026/NOTE MD/logs-invoice-finish.txt`, nhánh `feat/invoice-period-all` (đang là PR #170 — chỉ thêm commit).

## Vấn đề (review điều phối, Owner chốt sửa ngay 05/12)

`src/modules/catalog/plan/plan.service.ts` `assertK1CommitmentChangeAllowed`: khi gói hiện tại là **K1 + 12** (gói năm cũ),
hàm bỏ qua `assertK1MonthlyOnly(next…)`. Nên gói K1 năm cũ **không còn quyền đang chạy** vẫn sửa được thành K1 + 6 tháng
(hoặc kỳ bất kỳ ≠ 1, ≠ 12) — trái `QĐ-129f` (K1 chỉ còn gói tháng). Lỗi có từ trước D-7.

## Việc

Trong nhánh `current` là K1 + 12 và `next.provisioningType === 'K1' && next.referenceCommitmentMonths !== 12`:

1. Còn quyền đang chạy ⟹ giữ nguyên: 409 `PLAN.K1_ANNUAL_HAS_RUNNING_GRANTS` (kiểm **trước**).
2. Không còn quyền ⟹ gọi `assertK1MonthlyOnly(next.provisioningType, next.referenceCommitmentMonths)` (cùng lỗi 422
   `PLAN.K1_ANNUAL_NOT_OFFERED` như gói mới). Đổi về đúng gói tháng vẫn được.

Không đổi gì khác (K1 + 12 giữ 12, đổi loại sang K2, sửa tên/giá: như cũ).

Test `plan.service.spec.ts` (tên chứa `K1-TERM`): K1 + 12 không quyền đổi sang 6 tháng ⟹ `PlanK1AnnualNotOfferedError`;
K1 + 12 không quyền đổi sang gói tháng ⟹ được; K1 + 12 có quyền đổi sang 6 tháng ⟹ vẫn
`PlanK1AnnualHasRunningGrantsError`. Mỗi test mới đỏ trên code cũ, xanh sau sửa (TDD). Mô tả `UPDATE_CONFLICT`/OpenAPI chỉ
sửa nếu câu chữ hiện tại sai.

Quick check ⟹ commit `fix(catalog): legacy annual K1 plan without running grants can only become monthly` ⟹ push ⟹ CI
`gh workflow run ci.yml --ref feat/invoice-period-all` ⟹ `PACKAGE READY sha=<sha> ci=<run> decisions=D-1..D-n`.
