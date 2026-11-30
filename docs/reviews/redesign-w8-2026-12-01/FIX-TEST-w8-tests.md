# W8 TEST — test còn đỏ / ngoài quyền sửa

Skill đã đọc: Skill Preflight ở `PROGRESS-w8-tests.md` (debugging, TDD, executing-plans,
be-quick-check, verification-before-completion, incremental-implementation, git/worktrees,
dispatching-parallel-agents, Ponytail full).

## Quality T0 — CI 46490975786, job 142103350192

Job quality: **1 failed / 994 passed suites; 4 failed / 10919 passed tests**.
Lỗi trong `src/modules/requests/purchase-invoice/confirmation/purchase-invoice-confirmation.service.spec.ts`:

1. `PurchaseInvoiceConfirmationService (W3-05) › merges PRICE_QUANTITY_EXCEPTION mismatches and EXPECTED_AMOUNT into a single discrepancy case without duplicates`
2. `PurchaseInvoiceConfirmationService (W3-05) › opens EXPECTED_AMOUNT case when quantity/price match but net exceeds K2 threshold`
3. `PurchaseInvoiceConfirmationService (W3-05) › records poolFigures with inReview=false and opens no case when within threshold (including non-deductible tax)`
4. `PurchaseInvoiceConfirmationService (W3-05) › records expectedMinor=null, variance=actual, inReview=false and opens no case when expectation is missing`

Thông điệp: exact `poolFigures.varianceMonth` expected `2026-11-01`, received `2026-12-01`.
Vị trí assertion: spec:159,187,225,254. Service lấy `new Date()` tại :57;
`evaluatePoolExpectation` tính `firstOfMonth(businessDateAt(now, timeZone))` tại :94–102.
Spec không cố định đồng hồ cho các ca này, kỳ vọng tháng 11 cố định.

`git diff 07cd642b6..HEAD -- src/...` rỗng; T0 không đổi source/spec đó hoặc mock của nó.
Đây là nợ clock fixture ngoài quyền sửa TEST (`src/**` bị cấm, kể cả spec cạnh source),
**chưa phải bằng chứng sai nghiệp vụ service**. Hướng sửa cho làn sở hữu: cố định Date
ở tháng 11 phù hợp fixture, giữ nguyên exact assertion; không đổi expected thành tháng chạy.
Chưa sửa, chưa có Owner ký chấp nhận đỏ. Không tuyên bố `quality` xanh.

Log job thô lưu ngoài repo tại `NOTE MD/CodexCron/w8-t0-quality-job.log`;
gh run view chặn đọc log khi run chưa kết thúc, đã lấy job log hoàn tất qua GitHub API.
Không chạy unit này local vì Owner chỉ cho chạy spec của file đã sửa.

Full test chỉ chạy trên CI GitHub. Tập integration còn lại sẽ bổ sung sau khi ba shard hoàn tất.
