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

## T0 — so toàn run đã hoàn tất

`46490975786`: 81 tên nền hết đỏ, 556 tên nền còn đỏ, 8 tên mới toàn run.
Trong đó integration có 560 tên đỏ = 556 nền + 4 tên mới sau đây; 4 unit mới đã liệt kê trên.
Không coi các mục này là đã được Owner chấp nhận hoặc đã sửa xanh.

| File / test mới                                                                                                                                                                              | Lỗi đầu                              | Phân tích / xử lý                                                                                                                                                           |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `requests/spend-batch-reply-note.integration-spec.ts` — `§7.10 E: does not insert reply when item is STOPPED by budget, then succeeds with one reply when budget fits`                       | `DepartmentItAdminLimitReachedError` | T0 làm seed chiếm 1 phòng. Fixture tạo phòng qua service gán IT rồi gán lại SQL. Đã bỏ đối số IT dư, giữ SQL fixture; chờ CI xác minh.                                      |
| `licensing/grant-block-lock-order.integration-spec.ts` — `never deadlocks (0 x 40P01) across 20 concurrent personal grant and block-announcement runs for the same employee`                 | timeout 30000 ms                     | Không có bằng chứng deadlock từ thông điệp này. Giữ 20 vòng và timeout; T3 rà setup nặng và hai run để phân loại, không nới kiểm tra.                                       |
| `requests/purchase-invoice-pool-variance.integration-spec.ts` — `computes POOL_TOP_UP expected figures for REQUEST invoices and leaves K1/K4 poolFigures as null`                            | expected 201, got 409                | Chưa có error.code; fixture đặt end_date 30/11 nhưng chạy 01/12 là nghi vấn, chưa chốt nguyên nhân. T5 phải đọc thêm/thu code, không đổi expectation.                       |
| `organization/unit-only-cost-attribution.integration-spec.ts` — `refuses to retire a department while it owns an open service account, naming it, and retires it once the account has ended` | totalMembers expected 0, actual 1    | Test giả 01/12, placement tạo theo ngày thật 01/12 rồi valid_to=valid_from+1 thành 02/12, nên vẫn có thành viên. T6 phải sửa ngày fixture về trước ngày giả, giữ assertion. |

Chi tiết 556 tên và nhóm theo thông điệp đầu: `NOTE MD/CodexCron/w8-ci-46490975786/remaining.txt`
và `remaining-groups.json`. 65 tên có 4 dòng lỗi khác nền, lưu `message-changes.json`.
Phân loại mọi dòng sẽ cập nhật theo T1–T6; chưa gọi bất kỳ test chưa rà là lỗi source.
