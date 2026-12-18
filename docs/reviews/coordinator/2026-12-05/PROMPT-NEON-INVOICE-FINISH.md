Người làm: **chat Neon 1** (Owner dán) — làm nốt gói _hóa đơn từng kỳ_ trên nhánh `feat/invoice-period-all`: D-7 + F-13 + N-2 + N-1, CI xanh

# PROMPT NEON-INVOICE-FINISH (05/12/2026, bản 1)

## 0. Bối cảnh

Bạn là coder backend SaaS-Sentry (NestJS + Prisma + PostgreSQL). Gói _hóa đơn từng kỳ_ đã ghép xong trên `feat/invoice-period-all` (`e82c3406e`, CI `47430754712` xanh) và review gộp kết luận **MERGE được**.
Owner chốt thêm D-7 và nhận thêm vài nợ nhỏ trước demo 07/12. Mục tiêu: `PACKAGE READY` **trong 05/12** (chậm nhất 05/12 20:00) để điều phối mở PR vào `dev` — chat Neon 2 (tool-vendor) chờ gói này vào `dev` trước khi làm S6.

Worktree có sẵn: `D:/FPT/FALL2026/Code/invoice-all` (nhánh `feat/invoice-period-all`, sạch). Nếu `git rev-parse --short=9 origin/feat/invoice-period-all` khác `e82c3406e` ⟹ dừng, ghi `WAITING branch moved`.

Đọc trước (đường dẫn tuyệt đối, không sửa gì trong `coord-1204`):

- `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/invoice-period-2026-12-04/REVIEW-MERGE-opus.md` (N-1, N-2, FYI-2 = D-7).
- `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/invoice-period-2026-12-04/REVIEW-CODE-R2-opus.md` dòng F-13.
- `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/coordinator/2026-12-04b/DECISIONS.md` mục cuối "Chat điều phối 05/12 — hóa đơn D-7". Bảng "Nợ sau demo" khác — **không** làm (riêng F-8 và M-L3-1 vẫn để sau demo).

## 1. Skill Preflight (đầu chat; ghi tên + mục đích ở đầu log)

`superpowers:executing-plans`, `superpowers:test-driven-development` + `agent-skills:incremental-implementation`, repo `be-quick-check` (`.claude/skills/be-quick-check/SKILL.md`), `superpowers:verification-before-completion`. Đọc đủ `SKILL.md` trước khi làm.

## 2. LUẬT CỨNG

1. Không đổi nghiệp vụ ngoài prompt này/DECISIONS. Mơ hồ ⟹ chọn phương án an toàn nhất, ghi `D-n` (tiếp số sau D-8) vào log + `docs/reviews/packages/invoice-period-2026-12-04/OVERNIGHT-DECISIONS-MERGE.md`, làm tiếp. Dừng chỉ khi phải xóa code/test chưa duyệt hoặc đổi nghiệp vụ.
2. Chỉ push `feat/invoice-period-all`, **chỉ thêm commit** (không rebase/force). Không mở PR, không push/merge `dev`/`main`.
3. Không bỏ kiểm tra/test có sẵn; đổi kỳ vọng test ⟹ `D-n` kèm tên test + lý do. Code mới có spec cạnh file; lỗi nghiệp vụ mới assert đúng mã/lớp lỗi.
4. Local chỉ quick check (`be-quick-check` + `pnpm arch:docs:check` + `pnpm test:scripts` + unit theo phạm vi). Integration/full suite chỉ trên GitHub CI. Không mở `.env`, không đụng DB VPS.
5. Đổi route/DTO/mã lỗi ⟹ `pnpm openapi:export && pnpm arch:graph && pnpm arch:routes`, commit diff.
6. Commit message tiếng Anh, **không** tên AI/attribution; không thêm dependency; không sửa `scripts/verify/merged-migrations.txt`, `pnpm-lock.yaml`, `src/generated/`.
7. Log: `D:/FPT/FALL2026/NOTE MD/logs-invoice-finish.txt`, mỗi mốc một dòng có giờ (`START`, `STEP <x> sha=… quick=…`, `CI run=… sha=… =success|failure`, `D-n …`, `WAITING …`, `PACKAGE READY …`).
8. CI đỏ ⟹ `superpowers:systematic-debugging`, sửa gốc, tối đa 3 vòng/lỗi rồi `WAITING CI <job>`.

## 3. Các bước

**Bước 1 — D-7 (Owner 05/12).** File `src/modules/catalog/plan/plan.service.ts` (quanh `:244-245`, chỗ gọi `assertK1MonthlyOnly`).

- **Điều kiện chặn (viết đúng như sau):** `current.provisioningType === 'K1' && current.referenceCommitmentMonths === 12 && next.provisioningType === 'K1' && next.referenceCommitmentMonths !== 12` (gồm `1` và `null`) **và** gói còn quyền đang chạy ⟹ ném lỗi.
- **Quyền đang chạy** = gói còn assignment chưa kết thúc, chưa thất bại hôm nay. **Không** dùng `runningGrants` của `requests` (catalog không được import `requests`/`licensing` — sẽ đỏ `arch:check`). Dùng hook đúng tầng có sẵn: tiêm `SeatOccupancyHook` (`src/modules/catalog/public/catalog.extension-points.ts`, `openAssignmentsOfPlans(planIds, day, limit, tx) → { total, … }`) vào `PlanService` (constructor `:98-106`), theo đúng mẫu `src/modules/catalog/application-retirement/application-retirement.service.ts:120`: `(await this.occupancy.get().openAssignmentsOfPlans([id], today, 1, tx)).total > 0`. Chỉ gọi hook khi điều kiện kiểu gói ở trên đúng (không thêm truy vấn cho mọi lần sửa gói).
- Đổi **loại** K1 + 12 ⟹ K2/khác **không** thuộc D-7: giữ hành vi hiện tại, ghi `D-n "K1 năm ⟹ loại khác: nợ sau demo"`. Sửa tên/ghi chú/giá gói K1 + 12 vẫn được.
- **Lỗi:** **409** `PLAN.K1_ANNUAL_HAS_RUNNING_GRANTS`. Lớp lỗi mới ở `catalog/plan/plan.errors.ts`; map ở `plan.http-errors.ts` (cạnh `PLAN.IN_USE_BLOCKS_CHANGE` ~~`:144`) + bảng ví dụ (~~`:190`); ví dụ trong `UPDATE_CONFLICT` của `plans.controller.ts` (~`:81-84,184`); mã vào `planUpdate` ở `test/support/openapi-example-route-codes-catalog.ts`. Chạy LUẬT 5.
- **Test:** `plan.service.spec.ts` 3 ca (K1+12 có quyền đổi sang 1 ⟹ assert lớp lỗi; không quyền ⟹ đổi được; sửa tên K1+12 có quyền ⟹ được) + 1 ca ở spec http-errors (nếu có) assert mã + 409.
- Commit `fix(catalog): block K1 annual to monthly while grants are running (D-7)`.

**Bước 2 — F-13: thông báo tác vụ hóa đơn nêu tên gói.** Hiện `INVOICE_TASK_OPENED/OVERDUE/UNASSIGNED` (`src/modules/notifications/inbox/notification-text/notification-texts-subscription.types.ts:353,381,410`) chỉ có `taskId/subjectKind/subjectId/paymentDate/dueOn` ⟹ IT không biết là thuê bao/lô nào.

- Thêm param **tùy chọn** `planId`. Bảng `invoice_tasks` không có `planId` — **không thêm cột/migration**. Đọc gói **một lần cho cả lượt** trong `notifyOpenTasks`, truyền vào `notifyOne` bằng `Map<taskId, planId | null>`, đọc theo lô (không N+1):
  - `SUBSCRIPTION` ⟹ `SubscriptionPeriodApi.getPurchaseFacts(ids).planId`, **chỉ khi** mọi dòng của thuê bao (`CatalogPricingApi.linesOfSubscriptions`) cùng gói đó; thuê bao nhiều dòng khác gói ⟹ `null`.
  - `LICENSE_LOT` ⟹ `LicenseLotApi.findLotsByIds(ids).planId`.
  - `REQUEST` ⟹ `access_requests.plan_id` (có thể null) qua repo của module `requests`.
  - `null` ⟹ không gửi param, chữ giữ nguyên câu cũ.
- Chữ: dùng đoạn tùy chọn có sẵn của bộ dựng chữ, ví dụ `…[ Gói {planId:name}.]` (cú pháp `[...]` bỏ cả đoạn khi thiếu param — xem `inbox-notification-text.policy.spec.ts:254`; mẫu `DEPARTMENT_SOFTWARE_PROPOSED`). Đoạn `[..]` đặt trong từng case của message chia theo `subjectKind`. Thêm `INVOICE_TASK_OPENED/OVERDUE/UNASSIGNED: ['planId']` vào bảng `MAY_BE_ABSENT` của `notification-text.absent.spec.ts`. Sửa đủ `PARAM_KEYS_BY_CODE` (`inbox.policy.ts`) và `notifyOne` (`src/modules/requests/invoice-task/invoice-task-sweep.service.ts:302`) + nơi gửi khác của 3 mã (grep).
- Unit: chữ có tên gói khi có `planId`; câu cũ khi không có; `inbox.policy.spec.ts` cập nhật khóa. **Giới hạn thời gian 2 giờ**: quá ⟹ dừng bước này (revert commit dở), ghi `D-n "F-13 để sau demo"` và sang bước 3.
- Commit `feat(notifications): name the plan in invoice task notices (F-13)`.

**Bước 3 — N-2: gom định dạng khóa kỳ.** Định dạng khóa kỳ đang chép ở 3 nơi: `invoice-task-sweep.service.ts:35`, `invoice-task-reconcile.service.ts:22`, `purchase-invoice-missing-periods-query.service.ts:69`. Gom về **một** hàm export ở file policy L0 của tác vụ hóa đơn (cùng chỗ D-3 đặt `invoiceDueDate`: `invoice-task.policy.ts`), 3 nơi gọi hàm đó; chỗ thứ 4 `invoicePeriodKeyOf` (import ở `purchase-invoice/period-coverage/invoice-period-source.service.ts:13,33`) cũng chuyển sang hàm mới và bỏ export cũ. Unit cho hàm (vài ca tháng/năm, đệm số 0). Không đổi định dạng chuỗi. Commit `refactor(invoice-task): share the period key format (N-2)`.

**Bước 4 — N-1.** Sửa `docs/reviews/packages/invoice-period-2026-12-04/OVERNIGHT-DECISIONS-L2.md:3`: chỗ đặt `endsOnOfSubscriptionLines` thật là `src/core/subscription-line-ends.ts`. Commit `docs(invoice-period): fix the L2 decision file path (N-1)`.

**Bước 5 — CI.** Push; `gh workflow run ci.yml --ref feat/invoice-period-all`; lấy id `gh run list --workflow ci.yml --branch feat/invoice-period-all --limit 1 --json databaseId,headSha` (kiểm `headSha` = sha vừa push). Đủ job xanh (select, quality, http-contract, e2e-smoke, integration-inband, integration 1–3) ⟹ ghi `PACKAGE READY sha=<sha> ci=<run> decisions=D-1..D-n`.

## 4. Không làm

F-8 (hiệu năng `subjectsOf`), M-L3-1 (`DISTINCT ON`), mọi dòng khác của bảng "Nợ sau demo", các nhánh `feat/tv-*`, tài liệu repo Docs, mô tả API cho FE (điều phối làm), seed VPS.

## 5. Dừng khi nào

`PACKAGE READY` ⟹ dừng; điều phối review nhanh 4 commit mới rồi mở PR `feat/invoice-period-all` ⟹ `dev`; Owner merge.
