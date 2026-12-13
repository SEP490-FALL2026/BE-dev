# REVIEW CODE (Opus) — gói đổi gói `feat/plan-switch` (SPEC/PLAN 2.2)

> **Skill đã đọc và áp dụng:** `agent-skills:code-review-and-quality` (5 trục, nhãn mức, xem test trước, kiểm lời khai), `agent-skills:security-and-hardening`
> (quyền/SoD, SQL tham số hóa, rò dữ liệu, tiền), `superpowers:verification-before-completion` (mọi nhận định dưới có lệnh/đọc file trong lượt này; điều chưa chạy ghi **chưa xác minh**).
> Chỉ đọc tĩnh: không sửa code, không chạy test, không commit. Nguồn: `git diff origin/dev...origin/feat/plan-switch` (HEAD `a304e975f`, 22 commit, base `aa533e6ea`),
> `git merge-tree`, `gh run view 47070218140`, SPEC/PLAN 2.2, prompt Neon, DECISIONS 03/12 (+b, +c), sổ QĐ, `NOTE MD/log2.txt`, `PROGRESS.md`/`OVERNIGHT-DECISIONS.md` của nhánh.

## 0. Kết luận

**Đạt có điều kiện — không có Critical.** Nghiệp vụ lõi đúng SPEC 2.2: GH-4 ở gửi/gửi lại/preview/phiếu/nhóm, cột riêng `switch_from_assignment_id` (không đụng R-49), mở/thêm lý do
`PLAN_SWITCH` khi cấp xong trong cùng transaction, thứ tự khóa ở `beforeLock` đúng chuẩn (employee → tác vụ thu hồi → tác vụ cấp → Request), bảng lỗi `openRevocation` §3.3, 409 cùng thuê bao,
409 Request tiếp tục, AI loại gói nguồn. Migration expand-only, chạy hai lần an toàn. CI `47070218140`: 7/8 job xanh; job đỏ duy nhất là **nợ test theo giờ đã biết** (xem §6), không phải lỗi gói.

Phải xử lý trước/khi merge: **I-1, I-2** (gãy khi gộp với `f1-boundary-month` và `it-evidence-file-required` — sửa lúc rebase), **I-3** (OpenAPI mô tả route + `FE-NOTES.md` sai hợp đồng),
**I-4** (thiếu test cho AC-14/AC-16 và bảng AC của coder đánh số lệch SPEC, khai "đã phủ" sai). Còn lại Minor/Nit.

## 1. Bảng AC (SPEC 2.2 §11) ⟹ code + test thật

| AC    | Trạng thái                          | Code                                                                                                                                                                                                          | Test thật (đã đọc) / ghi chú                                                                                                                                                                                                                                  |
| ----- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-1  | Đạt                                 | `request-intake/access-request.service.ts:239-247` → `plan-switch-facts.service.ts` `assertGh4`                                                                                                               | `access-request.service.spec.ts:178`; integration `plan-switch-submit.integration-spec.ts:74-80` (409 + code). Không assert `details.held[0]`, không assert "không có hàng mới"                                                                               |
| AC-2  | Một phần                            | mapper `access-request-submission.mapper.ts:63,98`; repo `exemptionColumns`; view `access-request-view-facts.service.ts` `loadPlanSwitch`                                                                     | integration assert `planSwitch.fromAssignmentId`, `fromPlan.id`; **không** assert `fromPlan.name`, `fromPaidThroughOn` (integration dùng 2 gói K2), GH-2 +1 chỉ unit `access-request.service.spec.ts:191`                                                     |
| AC-3  | Đạt                                 | `findOpenOtherPlanRequest` + `limits.lock` serialize                                                                                                                                                          | integration gửi song song 201/409 `OTHER_PLAN_REQUEST_OPEN` (`:121-137`); không assert `details.requestId`                                                                                                                                                    |
| AC-4  | Đạt (unit)                          | `judgeGh4` đích không K1/K2 ⟹ ok                                                                                                                                                                              | `plan-switch.policy.spec.ts:26`                                                                                                                                                                                                                               |
| AC-5  | Đạt (unit)                          | `classifyInvalidSwitchSource` / `classifyHeldNonEligibleSource` (`plan-switch-facts.service.ts:236-275`)                                                                                                      | `plan-switch-facts.spec.ts:144,174` đủ 5 reason; `X` người khác ⟹ `NOT_HELD` (đúng bảng §3.1)                                                                                                                                                                 |
| AC-6  | Một phần                            | `grant-settlement.service.ts:81-95` → `plan-switch-revocation.service.ts`                                                                                                                                     | integration `plan-switch-provisioning…:125`: 1 tác vụ, nguồn `PLAN_SWITCH`, `due_on` **khác null** (không so `ngày cấp + 2 ngày làm việc`), Audit; thông báo chỉ unit                                                                                         |
| AC-7  | Đạt theo cấu trúc, **chưa có test** | chỉ gọi khi `outcome === 'COMPLETED'` (`grant-settlement.service.ts:81`)                                                                                                                                      | Test coder đặt tên "AC-7" (`:146`) thực ra là ca "thêm lý do vào tác vụ có sẵn" (gần AC-8). Không có test rút/từ chối/cấp thất bại                                                                                                                            |
| AC-8  | Một phần                            | Q-8: `held` giữ quyền có tác vụ thu hồi sống                                                                                                                                                                  | integration dùng lý do `RETURN` có sẵn (không phải `GHOST_SEAT` có `notBefore` trước lúc gửi); `addedToExisting` chỉ unit                                                                                                                                     |
| AC-9  | Một phần                            | `liveSuccessorOf` null ⟹ `NOTHING_TO_REVOKE`                                                                                                                                                                  | chỉ unit mock (`plan-switch-revocation.service.spec.ts:121`)                                                                                                                                                                                                  |
| AC-10 | Đạt (unit)                          | `renewal-request.service.ts:108-111`, `renewal-seat-facts.service.ts:30-40`; chiều ngược `RENEWAL_OPEN`                                                                                                       | `renewal-switch-pending.service.spec.ts`, `plan-switch.policy.spec.ts:126`                                                                                                                                                                                    |
| AC-11 | Một phần                            | `provisioning-grant-writer.service.ts:109-123` → `assertNotSameSwitchSubscription`                                                                                                                            | integration `:168` **đổi `plan_id` của Request bằng SQL thành chính gói cũ** (`:171`) rồi cấp trên thuê bao cũ — không phải kịch bản "một thuê bao hai dòng A1/A2"; không assert "không ghi quyền"                                                            |
| AC-12 | Đạt (unit)                          | `request-ticket-precheck.service.ts:66-87`; `group-request.policy.ts:146`                                                                                                                                     | `request-ticket-plan-switch.service.spec.ts:80`, `group-submission-facts.service.spec.ts`                                                                                                                                                                     |
| AC-13 | Đạt                                 | không đọc/ghi `replaces_assignment_id` cho đổi gói (đã grep diff); không đụng `year-start-commitments`                                                                                                        | test R-49/MF-3 không bị sửa (danh sách file đổi), CI xanh                                                                                                                                                                                                     |
| AC-14 | **Chưa**                            | dùng `afterRevocation` có sẵn (K1 12 tháng trả 0 tới năm `paid_through_on`; K1 tháng theo `endsOn`) — đọc `seat-release.service.ts:56-85`, đúng §4                                                            | **Không có test** hoàn tất tác vụ `PLAN_SWITCH` K1. Coder ghi AC-14 = "Audit + thông báo" (sai nội dung AC)                                                                                                                                                   |
| AC-15 | Đạt (theo lời khai + CI)            | seed R49/R54/R55                                                                                                                                                                                              | `shared-demo-v5-requests.spec.ts` (switchFrom + GH-4 toàn seed); seed Docker thật: **lời khai** coder (R49 `CANCELLED` có switch, R55 1 tác vụ mở) — **chưa xác minh** độc lập                                                                                |
| AC-16 | **Chưa**                            | CTE đi tới `assignment-chain.repo.ts` `liveSuccessorOf` — đọc SQL: đúng (cùng người, PERSONAL, bỏ failed/cancelled, dừng ở HANDOVER, lấy bản ghi sâu nhất `valid_until IS NULL` kể cả `valid_from` tương lai) | `live-successor.repo.spec.ts` chỉ mock `$queryRaw` và kiểm chuỗi SQL có chữ `predecessor_id` — **không** chạy trên DB; PLAN T5a yêu cầu test repo/integration 6 ca                                                                                            |
| AC-17 | Một phần                            | `provisioning.service.ts:177` `beforeLock` → `provisioning-holder.service.ts:53-60`                                                                                                                           | unit thứ tự gọi `provisioning-complete-lock.service.spec.ts:47`; integration 10 lần (`:180`) song song với **`openRevocation(DEPARTURE)` gọi thẳng**, không phải luồng ghi nghỉ việc MF-2 thật (khóa employee `FOR UPDATE` trước). CI shard 3 PASS, 0 `40P01` |
| AC-18 | Một phần (chấp nhận)                | `isRoleHolder` + `roleRightIds` (`plan-switch-facts.service.ts:170-205`); cổng `REQUEST_PARTY.INELIGIBLE` có sẵn                                                                                              | unit `access-request.service.spec.ts:208`, `plan-switch-facts.spec.ts:111`. `ROLE_RIGHT` chỉ tới được khi người gửi **đã** là Người duyệt chi/Super Admin (vd. gửi lại sau khi nhận vai) — đúng vai "chặn phòng hờ" của §3.6                                  |
| AC-19 | Đạt (unit) — xem M-3                | `access-request.service.ts:240` bỏ GH-4 khi có `toleratedSeatId`                                                                                                                                              | `access-request.service.spec.ts:217`                                                                                                                                                                                                                          |
| AC-20 | Đạt (unit)                          | `plan-switch-revocation.service.ts:124-156`                                                                                                                                                                   | `plan-switch-revocation.service.spec.ts:158,180`; `AssignmentNotOpenError` ⟹ `NOTHING_TO_REVOKE`; lỗi khác ném lại (`:145`)                                                                                                                                   |

## 2. Phát hiện

### Important

**I-1 — Gộp với `origin/fix/f1-boundary-month` gãy TS2307 (3 import).** Nhãn: **hiện tại khi gộp** (đã xác nhận).

- `f1-boundary-month` đổi tên `licensing/assignment/assignment-chain.repo.ts` → `licensing/seat-history/assignment-chain.repo.ts` (R075) và `assignment-seat-month.repo.ts` (R088).
- `git merge-tree --write-tree origin/feat/plan-switch origin/fix/f1-boundary-month`: phương thức `liveSuccessorOf`/`forwardSubscriptionsHeldFrom` tự gộp sang `seat-history/assignment-chain.repo.ts:148,181`,
  nhưng cây gộp còn 3 import cũ: `provisioning/tasks/provisioning-holder.service.ts:18`, `provisioning/tasks/provisioning-replacement.service.ts:6`,
  `provisioning/revocation-open/live-successor.repo.spec.ts:2` ⟹ `pnpm typecheck` đỏ. Ngoài ra xung đột văn bản `docs/generated/module-graph.md`, `src/modules/requests/README.md`.
- Đề xuất: ai merge sau sửa 3 import sang `../../seat-history/assignment-chain.repo`, chạy lại `pnpm arch:docs` (module-graph). `term-limit.ts`: `k1PaidThroughOn` không bị f1 đổi (đã đọc diff).

**I-2 — Gộp với `origin/feat/it-evidence-file-required` làm đỏ `plan-switch-provisioning.integration-spec.ts`.** Nhãn: **hiện tại khi gộp** (đã xác nhận bằng đọc code nhánh evidence).

- Nhánh evidence bắt buộc tệp khi hoàn tất **tác vụ cấp** (`provisioning-tasks.controller.ts:233` trên nhánh đó: `EVIDENCE_FILE_REQUIRED`) và cho `RequestHarness` một `EvidencePool` sức chứa mặc định 8
  (`test/support/provisioning-harness.ts` `constructor(evidenceCapacity = 8)`; `request-harness.ts` gọi `startEvidencePool`).
- Spec của gói gọi thẳng `POST …/complete` với `{ evidence }` không có `evidenceDocumentIds` (`plan-switch-provisioning.integration-spec.ts:111`) và hoàn tất 12 lần trong 4 test (riêng AC-17 10 lần trong **một** test — pool chỉ nạp lại giữa các test).
- Đề xuất (lúc rebase): `const h = new RequestHarness(24)` (`RequestHarness extends ProvisioningHarness`, nhận tham số constructor) và `completeGrant` dùng `h.complete(taskId, { evidence })` hoặc
  `h.evidencePool.withFiles(...)`. Ghi chú: điều phối nói "`new ProvisioningHarness(24)`" — đúng ý nhưng spec hiện dùng `RequestHarness` (đổi ở `a304e975f`). Seed R54/R55 đi qua bước cấp dùng chung — nếu nhánh evidence đã sửa bước đó thì R55 tự có tệp (**chưa xác minh**).

**I-3 — Hợp đồng API cho FE chưa đủ/sai.** Nhãn: **hiện tại** (OpenAPI đã export, `FE-NOTES.md` trên nhánh).

- `openapi.json` (đã đếm): `HOLDS_OTHER_PLAN`, `SWITCH_SOURCE_INVALID`, `SWITCH_SOURCE_BUSY`, `RENEWAL_REQUEST.SWITCH_PENDING` **không xuất hiện ở mô tả/ví dụ route nào**; `OTHER_PLAN_REQUEST_OPEN` chỉ ở enum
  `limits.refusal` của preview. Route bị thiếu: `POST /access-requests` (`access-requests.controller.ts:78-84` vẫn chỉ liệt kê mã cũ), `POST /access-requests/drafts/{id}/submission`, `POST /access-requests/{id}/resubmission`
  (nay ném 4 lỗi GH-4), `POST /request-tickets` (lý do mục mới), `POST /access-requests/renewals` (`renewal-requests.controller.ts:36-49` không có `SWITCH_PENDING` dù `RENEWAL_ERROR_EXAMPLES.SWITCH_PENDING` đã khai). Chỉ `POST /provisioning-tasks` có `SWITCH_SAME_SUBSCRIPTION`.
- `FE-NOTES.md` sai so với code: `otherPlansHeld.provisioningType` ghi `K1–K5` (code `K1|K2`); `HOLDS_OTHER_PLAN` ghi `details.otherPlansHeld` (code `details.held`); `OTHER_PLAN_REQUEST_OPEN`/`SWITCH_SOURCE_BUSY` ghi
  `details.existingRequestId` (code `details.requestId` [+ `planId` | `reason`]); danh sách `reason` của `SWITCH_SOURCE_INVALID` sai hoàn toàn (code: `NOT_HELD | NOT_SAME_APPLICATION | SAME_PLAN | TYPE_NOT_SWITCHABLE | NOT_GRANTED | ROLE_RIGHT`);
  ghi `422 REQUEST_TICKET.DUPLICATE_APPLICATION_IN_TICKET` (thực tế là `reason` của mục trong `REQUEST_TICKET.ITEMS_REFUSED`, kèm `duplicateOfPosition`); route gia hạn ghi `/api/v1/renewal-requests` (thực tế `/api/v1/access-requests/renewals`);
  thiếu 4 lý do mục phiếu mới và lỗi GH-4 ở gửi lại.
- Đề xuất: thêm mã + ví dụ (đã có trong `ACCESS_REQUEST_ERROR_EXAMPLES`, `RENEWAL_ERROR_EXAMPLES`) vào mô tả 409/422 của các route trên, `pnpm openapi:export`; viết lại `FE-NOTES.md` §1, §3 theo code. Theo luật
  "PR không chờ FE, mô tả API phải đủ".

**I-4 — Thiếu test cho phần rủi ro cao + bảng AC của coder lệch SPEC.** Nhãn: **hiện tại** (độ tin của bằng chứng, không phải lỗi chạy).

- `PROGRESS.md`/`log2.txt` đánh số lại AC (vd. "AC-10 = chính sách lỗi", "AC-13 = SWITCH_PENDING", "AC-14 = Audit/thông báo", "AC-16 = AI") ⟹ khai "AC-14 đã phủ" trong khi **không có test hoàn tất thu hồi `PLAN_SWITCH` K1**;
  AC-16 (bản ghi kỳ mới của gia hạn thuê bao ghi trước kỳ) không có test DB; CTE đi tới chỉ có spec mock kiểm chuỗi SQL.
- Đề xuất tối thiểu (lean): 1 integration cho `liveSuccessorOf` trên DB (X mở; X → `RENEWAL_CARRY` `valid_from` tương lai; X → `HANDOVER` ⟹ null) và 1 integration hoàn tất tác vụ `PLAN_SWITCH` K1
  (`RENEWAL_CANCELLED`, có tệp sau khi gộp evidence) assert cam kết Request Plus trả phần sau `paid_through_on`. Sửa bảng AC trong `PROGRESS.md` theo số SPEC.

### Minor

**M-1 — `planSwitch.outcome`/`revocationTaskId` đọc từ Audit Trail.** `access-request-view-facts.service.ts:122-135` gọi `audit.pageOfResources(… 'ACCESS_REQUEST.PLAN_SWITCH_APPLIED')` trong một transaction riêng mỗi lần đọc chi tiết.
Trạng thái nghiệp vụ dựa vào nhật ký kiểm toán (đọc ngược chiều module, phụ thuộc định dạng `after`). Nhãn: hiện tại, chạy đúng. Consider: tìm tác vụ thu hồi có lý do `PLAN_SWITCH` + `referenceId = requestId` qua `LicensingApi`.

**M-2 — `PLAN_SWITCH_MANUAL_REVOKE` chỉ gửi IT `defaultAssignee`.** `plan-switch-revocation.service.ts:185-210`: phòng không có IT phụ trách ⟹ không ai được báo "cần thu hồi tay" ⟹ người dùng giữ hai gói, trả hai lần.
`REVOCATION_TASK_OPENED` có rơi về Super Admin (`provisioning-revocation-open.service.ts` `tellNewRevocationTask`). Nhãn: lý thuyết (cần `RevocationRefusedError` **và** phòng không IT). Đề xuất: cùng fallback Super Admin.

**M-3 — Gửi lại sau _Trả về_ không miễn GH-4 cho Request tiếp tục trễ.** `plan-switch-facts.service.ts:136-147` không biết `toleratedSeatId` ⟹ Request trễ (chuyển thành `GRANT`) của người đang giữ 2 gói cùng ứng dụng bị
`HOLDS_OTHER_PLAN` khi gửi lại (lệch tinh thần AC-19). Nhãn: dữ liệu cũ (người giữ ≥ 2 gói). Chấp nhận được; ghi `DOCS-CHANGES.md` hoặc bỏ qua.

**M-4 — Lý do mục phiếu `SWITCH_SOURCE_INVALID` mất `reason`.** `request-ticket-precheck.service.ts:53` không mang `details.reason` như route đơn ⟹ FE không giải thích được. Nhãn: hiện tại.

**M-5 — `planSwitch` chỉ có ở response dùng `AccessRequestQueryService.view`** (chi tiết + response hành động). Danh sách hàng chờ trưởng phòng/Người duyệt chi và màn tác vụ cấp IT không có (SPEC §5 liệt kê).
FE mở chi tiết vẫn thấy cảnh báo "đã trả trước tới …" (Q-7). Nhãn: hiện tại; chấp nhận cho demo, ghi FE-NOTES.

**M-6 — `ProvisioningReplacementService.chains?` tùy chọn + `if (!this.chains) return;`** (`provisioning-replacement.service.ts:29,62`): fallback im lặng tắt chặn cùng thuê bao nếu DI thiếu. Production có wire
(`LicensingSeatMonthFacadeModule` export `AssignmentChainRepo`, licensing import — đã kiểm), integration AC-11 chạy thật. Consider: bỏ `?`, sửa spec cũ truyền mock.

**M-7 — `RequestResubmissionService` tự `new RequesterHeadConversionService(requests, audit)`** (`request-resubmission.service.ts:47`) để né `max-params`: bỏ DI cho một service đang là provider (`requests-routing-facade.module.ts:39`).
Chạy đúng (constructor chỉ 2 tham số). Consider: gom tham số thay vì bỏ DI.

**M-8 — Giá tháng gói cũ tự chia (`/12n`, `/3n`) ở hai chỗ** (`request-preview.service.ts:229`, `access-request-view-facts.service.ts:114-120`): trùng lặp, cắt số lẻ đơn vị nhỏ. Không ảnh hưởng VND. Consider: một helper chung.

### Nit / FYI

- Nit: `assignment.service.ts:614-619` chèn `findByIds` giữa JSDoc và `recordGranted` ⟹ JSDoc gắn nhầm hàm.
- Nit: seed `requests-extra.ts:108` summary R54 còn ghi "cấp cho ENG5" (người gửi đã là NV-ENGH).
- Nit: message `PROVISIONING.SWITCH_SAME_SUBSCRIPTION` đặt ở `requests-spend.messages.ts:211`.
- FYI: `notice: { holder: true }` (`plan-switch-revocation.service.ts:103`) không sinh `REVOCATION_UPCOMING` vì `PLAN_SWITCH` không có `notBefore` (`holderNoticeDay` = `effectiveTiming().notBefore`); người giữ được báo bằng
  `PLAN_SWITCH_OLD_PLAN_REVOKING` riêng. Thêm `PLAN_SWITCH` vào tác vụ `GHOST_SEAT` có ân hạn làm `notBefore` hiệu lực về null (thu hồi làm được ngay) — đúng ý Q-8.
- FYI nghiệp vụ: theo `QĐ-115d` các loại seat (Standard/Premium) thường là **các dòng của cùng một thuê bao** ⟹ ca đổi seat phổ biến nhất bị 409 `SWITCH_SAME_SUBSCRIPTION` (Q-6 hoãn, Owner chốt). Đường vòng
  "thu hồi trước rồi cấp" chạy được: sau khi thu hồi xong `valid_until = hôm nay` ⟹ chặn qua (`> today`), cấp xong `NOTHING_TO_REVOKE`. Thu hồi gói cũ thất bại (`CLOSED_FAILED`) ⟹ người dùng giữ hai gói, không tự mở lại — giống nguồn khác.

## 3. Rà rủi ro cao (đã tự đọc)

- **Migration** `20261223000100_requests_plan_switch`: cột `IF NOT EXISTS`, FK trong `DO $$` kiểm `pg_constraint`, index `IF NOT EXISTS`, 2 CHECK `DROP IF EXISTS` rồi `ADD` (`num_nonnulls(...) <= 1`, `switch_from… IS NULL OR type = 'GRANT'`) ⟹ chạy hai lần an toàn, expand-only.
  `20261223000200`: chỉ `ADD VALUE IF NOT EXISTS 'PLAN_SWITCH'`, tách migration (đúng tiền lệ). Thứ tự tên: evidence `20261222…` < gói này `20261223…` < budget-lite `20261224…` ⟹ nên merge evidence trước (như SPEC).
- **Raw SQL**: 2 CTE đệ quy dùng tagged template của Prisma (tham số hóa), giới hạn `depth < 64`. Không ghép chuỗi.
- **Thứ tự khóa (AC-17)**: `complete` ⟹ `beforeLock` (đọc không khóa `switchSourceOf`) ⟹ employee `FOR SHARE` ⟹ `liveSuccessorOf` ⟹ `lockLiveRevocation` ⟹ frame khóa tác vụ cấp ⟹ `completion.write` ⟹ `reportOutcome` khóa Request ⟹
  `openRevocation` (khóa lại tác vụ sống đã giữ, khóa quyền cũ). MF-2 khóa employee `FOR UPDATE` trước ⟹ tuần tự hóa, không vòng chờ. Ghost-seat/`openRevocation` song song khi chưa có tác vụ: chỉ chờ một chiều trên quyền cũ ⟹ không deadlock.
  Không khóa thêm trong `ProvisioningGrantCompletion.write` (R2-2 giữ).
- **Chính sách lỗi §3.3**: `RevocationService.open` kiểm (`assertRevocable`, `SeatTargetNotFoundError`, `EmployeeNotStartedError` trong factory) **trước** khi ghi ⟹ nuốt lỗi không để lại ghi dở trong transaction.
- **Tiền §4**: số tiền Request đổi gói = công thức cũ cho gói mới (không đổi code tiền); kiểm ngân sách toàn bộ (Q-2), budget-lite trần 20 % áp ở lần kiểm đầu như mọi Request `GRANT` (03c Q-9). `fromPaidThroughOn` =
  `k1PaidThroughOn(billingAnchorOn, today, personalCommitmentMonths)`, null khi thiếu cột hoặc không phải K1 (preview và view). Hoàn tất thu hồi K1 dùng `afterRevocation` có sẵn (K1 12 tháng trả 0 cho năm ≤ năm `paid_through_on`; `givenAtTransfer` chặn trả hai lần). **Không có test** (I-4).
- **Quyền/SoD**: `switchFromAssignmentId` của người khác ⟹ `NOT_HELD` (không lộ thông tin); preview chỉ liệt kê quyền của chính người gửi; thu hồi mở bởi `SYSTEM` (không dính tự-làm). Người duyệt chi/Super Admin không gửi được (cổng có sẵn, không nới).
- **GH-4 dưới khóa**: `lockSenderWithin` ⟹ `limits.lock(employee)` trước `assertGh4` ⟹ hai lần gửi song song tuần tự (integration AC-3 xác nhận).

## 4. Test/gate/manifest bị đổi (có nới assert không)

| Commit      | File                                                                        | Đổi                                                                          | Đánh giá                                                                                      |
| ----------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `15c282b85` | `request-ticket.dto.spec.ts`                                                | 16 → 21 lý do, thêm 5 giá trị vào danh sách so đúng                          | Hợp lệ (enum thêm), không nới                                                                 |
| `2dc73bda9` | `request-ticket-harness.ts`                                                 | `figmaDev` sang ứng dụng riêng                                               | Hợp lệ: fixture cũ có 2 gói K2 cùng app cho một người ⟹ GH-4 chặn                             |
| `02d10217b` | `commitment-flags`, `request-ticket-submit`, `open-grant-request`           | tách ứng dụng / đổi gói anh em sang K4                                       | Giữ nguyên ý test (đã đọc test gốc `open-grant-request` "furthest Request"), không nới assert |
| `02d10217b` | `provisioning-revocation-open`, `revocation.policy.spec`                    | 14 → 15 nguồn (+`toContain('PLAN_SWITCH')`)                                  | Hợp lệ                                                                                        |
| `02d10217b` | `access-request-preview`, `seed-demo-v5-states`, `seed-rerun`               | thêm khóa `otherPlansHeld`; +R54/R55; `COMPLETED 9 → 11`, `EXCLUDED 20 → 22` | Hợp lệ (2 Request + 2 seat mới)                                                               |
| `a304e975f` | `capability-graph.test.mjs`, `plan-switch-provisioning.integration-spec.ts` | 51 → 52 (có chú thích "plan-switch (L2)"); chuyển sang `RequestHarness` thật | Hợp lệ                                                                                        |
| `1f12bd476` | `audit-action-catalog.gate-spec.ts`                                         | dòng 232 → 236                                                               | Dời dòng do chèn code, hợp lệ                                                                 |
| —           | `request-resubmission.service.spec.ts`                                      | đổi cách dựng service (M-7), thêm mock `assertResubmissionGh4`               | Không nới assert cũ                                                                           |

## 5. Seed v5b (R49, R54/R55; D-4)

- R49 (NV-ENG4) `switchFrom: 'R39'`, vẫn bị đóng do nghỉ đột ngột ⟹ minh họa "đóng ⟹ không thu hồi". Bước seed phụ thuộc `requests.<switchFrom>` (`request.steps.ts:270`) và lấy `assignmentId` qua preview `otherPlansHeld`.
- **D-4**: `NV-ENG5` có `lockedInDemo` + bất biến `people-admin.steps.spec.ts:255` cấm Request ⟹ coder thay bằng **NV-ENGH** (trưởng phòng ENG): R54 `chatgpt-plus` 3 tháng `PURCHASE` (nhóm `HOLDINGS`), R55 `chatgpt-team`
  `switchFrom: 'R54'` `POOL` (nhóm `GRANTS_AND_ENDS`). Hợp lý: **không đụng ENG5 ⟹ hồ sơ bẫy TC-2 giữ nguyên**; Request của trưởng phòng đi một bước (REQUESTER_IS_HEAD) tới Người duyệt chi — không tự duyệt.
  Kho Team: mua 3, baseline 1 (`seats.ts:33`) ⟹ sau R55 còn 1 seat cho R23/R19/D01 nếu demo cấp từ kho. Ảnh hưởng demo: NV-ENGH có thêm 2 Request/2 quyền ChatGPT trong "Yêu cầu của tôi" và chi phí ENG tăng — Owner nên biết khi diễn tập.
- Chạy lại: test 1 `seed-rerun` (seed lần đầu) PASS trên CI; test 2 chỉ lệch đếm theo giờ (§6). Seed Docker thật: lời khai coder, **chưa xác minh**.

## 6. CI `47070218140` (a304e975f)

- 7/8 job xanh (`select`, `quality`, `http-contract`, `e2e-smoke`, `integration-inband`, `integration (1)` gồm `plan-switch-submit` PASS, `integration (3)` gồm `plan-switch-provisioning` PASS, 0 `40P01`).
- `integration (2)`: 1 đỏ `seed-rerun.integration-spec.ts:423` "runs again twice…": `EXCLUDED 22 → 24`, **`INACTIVE 5 → 3`**. Đây đúng chữ ký nợ test đã biết mà PR #145 ghi "`EXCLUDED 20→22 / INACTIVE 5→3`"
  (sweeper `UsageRulesSweeper` 5 phút chạy giữa hai lượt; seed dài hơn vì R54/R55 nên dễ vượt mốc 300 s — file chạy 345 s), chỉ dịch +2 vì nền mới 22. **Không phải lỗi gói.**
- PR #145 (`fix/pre-demo-pass1`, chưa vào `dev`) thay `UsageRulesSweeper` bằng `{}` trong test này ⟹ sau khi #145 vào `dev` và gói rebase, đỏ này **dự kiến hết**. `merge-tree` plan-switch + #145 sạch
  (dòng `seatStates` #145 không sửa ⟹ giữ `EXCLUDED: 22` của gói). Phải xác nhận bằng CI sau rebase (**chưa xác minh**).

## 7. Contract API đổi (cho mô tả FE)

- Body: `switchFromAssignmentId?: uuid` ở `POST /access-requests`, `POST /access-requests/preview`, mục `POST /request-tickets`, nháp `INDIVIDUAL` (lưu trong JSON nháp).
- Preview: `otherPlansHeld[] { assignmentId, planId, planName, provisioningType: 'K1'|'K2', monthlyPrice: MoneyView|null, paidThroughOn: date|null, revocationUnderWay }`; `limits.refusal` thêm `HOLDS_OTHER_PLAN`, `OTHER_PLAN_REQUEST_OPEN` (+`openRequestId`); `canSubmit` false khi GH-4 từ chối.
- Đọc Request (`requestSchema`): `planSwitch { fromAssignmentId, fromPlan{id,name}, fromProvisioningType K1..K5, fromMonthlyPrice, fromPaidThroughOn, outcome: REVOKE_AFTER_GRANT|NOTHING_TO_REVOKE|NOT_REVOKED|null, revocationTaskId } | null`.
- Mã lỗi: 409 `ACCESS_REQUEST.HOLDS_OTHER_PLAN` `{held[]}`; 409 `ACCESS_REQUEST.OTHER_PLAN_REQUEST_OPEN` `{requestId, planId}`; 422 `ACCESS_REQUEST.SWITCH_SOURCE_INVALID` `{reason}`; 409 `ACCESS_REQUEST.SWITCH_SOURCE_BUSY` `{reason, requestId}`
  (cả ở gửi lại); 409 `RENEWAL_REQUEST.SWITCH_PENDING` `{requestId}`; 409 `PROVISIONING.SWITCH_SAME_SUBSCRIPTION` `{subscriptionId, switchFromAssignmentId}`.
- Enum: lý do mục phiếu + `HOLDS_OTHER_PLAN`, `OTHER_PLAN_REQUEST_OPEN`, `SWITCH_SOURCE_INVALID`, `SWITCH_SOURCE_BUSY`, `DUPLICATE_APPLICATION_IN_TICKET` (`duplicateOfPosition`); lý do dòng nhóm + `HOLDS_OTHER_PLAN`;
  `RevocationSource` + `PLAN_SWITCH` (enum `revocation.source` các DTO tác vụ); thông báo mới `PLAN_SWITCH_OLD_PLAN_REVOKING`, `PLAN_SWITCH_MANUAL_REVOKE`; nhãn nguồn `REVOCATION_TASK_OPENED.PLAN_SWITCH`.
- Thiếu trong OpenAPI route/FE-NOTES: xem I-3.

## 8. Kiến trúc (ADR-0019, tầng capability)

- `PlanSwitchFactsService` tách ở `requests/plan-switch/` (L2, D-5) để giữ `access-request` L0 thuần; `capability-graph` 52 có chú thích; `arch:check`/`rules:check` xanh trong job `quality`.
- Production path đã kiểm: `ProvisioningService.complete` là đường duy nhất gọi `reportOutcome(COMPLETED)` (`provisioning-grant-completion.service.ts:129`); `ProvisioningGrantWriter.write` là đường ghi cấp duy nhất;
  `grantAnswerFor` nhận record có `switchFromAssignmentId` (`SELECT_REQUEST` có cột); `PlanSwitchFactsService`/`PlanSwitchRevocationService` là provider của `RequestsModule`.

## 9. Thứ tự merge đề xuất

1. `fix/pre-demo-pass1` (#145) — cô lập sweeper trong `seed-rerun`.
2. `feat/it-evidence-file-required` (migration `20261222…` trước `20261223…`).
3. `fix/f1-boundary-month`.
4. `feat/plan-switch` — rebase lên `dev` sau 3 gói trên: sửa **I-1** (3 import `seat-history`, regen module-graph, gộp README), **I-2** (`RequestHarness(24)` + hoàn tất kèm tệp), giữ `EXCLUDED: 22` và số của #145,
   `pnpm openapi:export`; CI đủ 8 job.
5. `feat/budget-lite-*` sau gói này: `budget-lite-a` xung đột văn bản ở `access-request-query.service.ts` (`Promise.all` của `view`) — giữ cả `planSwitch` và `reader`; b/b2/c gộp sạch. Migration budget-lite `20261224…` sau gói này — đúng thứ tự.

## 10. Phần chưa kiểm

- Không chạy test/seed/DB; không xác minh độc lập seed Docker thật và màn IT R55 (lời khai).
- Không đọc toàn văn mọi spec unit (đọc tên test + các spec trọng yếu); không đọc e2e/flows; không chạy `merge-tree` ba bên cùng lúc (chỉ từng cặp với `plan-switch`).
- Không kiểm hiệu năng thật của `loadPlanSwitch` (vài lượt đọc tuần tự mỗi chi tiết có đổi gói).
- Không đối chiếu từng câu `DOCS-CHANGES.md` với BRD/US (việc của Docs, Q-5).

## Lượt 2 — review sau sửa Đợt 1 (`a304e975f..cd027db39`, 7 commit)

> **Skill:** `agent-skills:code-review-and-quality` (5 trục, nhãn mức, xem test trước, kiểm lời khai), `superpowers:verification-before-completion` (mọi nhận định dưới có lệnh/đọc file
> trong lượt này). Chỉ đọc tĩnh + `gh`; không chạy test, không sửa code. Nguồn: `git diff a304e975f..origin/feat/plan-switch`, prompt `NEON-PROMPT-plan-switch-fix-r1.md` 1.1,
> `NOTE MD/log2.txt` (lời khai), `OVERNIGHT-DECISIONS.md`/`PROGRESS.md`/`FE-NOTES.md` của nhánh, `gh run view 47108443950`, `git merge-tree origin/feat/plan-switch origin/dev`.

### L2-0. Kết luận

**Đợt 1 đạt — không Critical, không Important mới.** I-3, I-4 và Minor M-2/M-4/M-6 + 2 Nit làm thật, đúng code; test/gate/manifest không bị nới (trừ một chỗ assert AC-17 yếu đi,
L2-R1, Minor). Hai việc để Owner: D-6 (M-3) và D-7 (M-5) — lý do bỏ M-5 **sai** (xem L2-3). Đợt 2 (L2-5) làm được ngay phần F-1 (#148 và #145 đã vào `dev`); phần bằng chứng IT chờ nhánh evidence.

### L2-1. CI `47108443950` (HEAD `cd027db39`)

- 7/8 job xanh (`select`, `quality`, `http-contract`, `e2e-smoke`, `integration-inband`, `integration (1)`, `integration (3)`). `integration (2)`: `Test Suites: 1 failed, 224 passed`,
  `Tests: 1 failed, 2179 passed` — duy nhất `seed-rerun.integration-spec.ts` "runs again twice…" với đúng chữ ký `EXCLUDED 22→24 / INACTIVE 5→3` (nợ theo giờ, §6). Đã đọc log.
- 4 spec mới/sửa của gói PASS: `plan-switch-submit` (shard 1), `plan-switch-k1-commitment-release` (shard 1), `live-successor` (shard 2), `plan-switch-provisioning` (shard 3).
  Một dòng `40P01` trong log chỉ ở job `quality` (`HttpExceptionFilter` trả 503 — test giả lỗi tạm thời), không ở integration.

### L2-2. Từng mục Đợt 1

| Mục                  | Kết quả         | Bằng chứng (đã đọc)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| -------------------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| I-3 OpenAPI 5 route  | Đạt             | `access-requests.controller.ts` (gửi: 409 +3 mã GH-4, 422 + `SWITCH_SOURCE_INVALID` kèm 6 `reason`; gửi lại: 409 +3, 422 +1), `request-drafts.controller.ts` (409 +3, 422 +1), `renewal-requests.controller.ts` (+`SWITCH_PENDING`), `request-tickets.controller.ts` (mô tả 5 lý do mục), `provisioning-tasks.controller.ts` (mô tả `SWITCH_SAME_SUBSCRIPTION`). Ví dụ lấy từ `EXAMPLES`/`RENEWAL_ERROR_EXAMPLES` có sẵn. `http-contract` xanh                                                                                                                                                                                                       |
| I-3 manifest         | Đạt, không nới  | `openapi-example-route-codes-requests.ts`: chỉ **thêm** mã (resubmit 409/422, nháp 409/422, gửi 409/422, gia hạn 409), không xóa mã nào                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| I-3 FE-NOTES         | Đạt             | Đối chiếu code: `details.held[] {assignmentId, planId, planName}` (`access-request.errors.ts:231`), `OTHER_PLAN_REQUEST_OPEN {requestId, planId}`, `SWITCH_SOURCE_BUSY {reason, requestId}`, 6 `reason` đúng, `provisioningType 'K1'\|'K2'`, route `/access-requests/renewals`, mục phiếu `openRequestId`/`duplicateOfPosition`/`details.reason` — khớp                                                                                                                                                                                                                                                                                              |
| AC-14                | Đạt             | `plan-switch-k1-commitment-release.integration-spec.ts`: Request Plus có cam kết thật (duyệt chi qua route; `seat_monthly_minor` đặt bằng SQL như mẫu `k1-early-end…`), không baseline; ngày cố định `h.year` (01-01…03-31, `paidThroughOn` 01-31); cấp Plus/Team và hoàn tất thu hồi đi route thật (`RENEWAL_CANCELLED`, `UNTIL_PAID_END`, `k1Checklist('STILL_EMPLOYED')`); tác vụ lấy theo `source = 'PLAN_SWITCH'`. (a) `released_minor = '1000000'`, sổ đúng `[{1000000, REVOKED}]`; (b) `'0'`, sổ `[]`; phép tính ghi trong comment. Lối tắt: Request Team đặt `AWAITING_EXECUTION` bằng SQL (bỏ qua duyệt) — chấp nhận, không phải phần AC đo |
| AC-16                | Đạt (mức repo)  | `live-successor.integration-spec.ts` 7 ca trên PostgreSQL qua `AssignmentChainRepo` thật; `live-successor.repo.spec.ts` giữ nguyên. Nit L2-N1                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| AC-2 (K1)            | Đạt             | `plan-switch-submit`: gói K1 + `billing_anchor_on`/`personal_commitment_months = 1`; assert `fromPlan.name` = tên gói, `fromPaidThroughOn` khác null                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| AC-6                 | Đạt             | `due_on` = `addWorkingDays(h.today(), 2, new Set())` (trước chỉ "khác null")                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| AC-7                 | Đạt (từ chối)   | `plan-switch-submit`: từ chối qua route ⟹ quyền Plus `valid_until` null, 0 tác vụ `REVOKE`. Chưa có ca rút/cấp thất bại (prompt cho "hoặc") — `PROGRESS.md` ghi "Rút / từ chối" hơi quá (L2-N2)                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| AC-8                 | Đạt             | Test cũ đặt nhầm tên "AC-7" đổi thành "AC-8"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| AC-11                | Đạt             | Thuê bao 2 dòng A1/A2 tạo qua `POST /subscriptions` thật; 409 `SWITCH_SAME_SUBSCRIPTION` + assert 0 quyền gói A2. Không còn đổi `plan_id` bằng SQL                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| AC-17                | Đạt có ghi chú  | Song song với `POST /offboarding-cases` `BLOCK_NOW` thật (`offboarding-preconditions.service.ts:144` khóa employee `FOR UPDATE`) — đúng "ghi nghỉ việc" của SPEC. Assert yếu đi: L2-R1                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| PROGRESS bảng AC     | Đạt             | Đánh lại đúng số SPEC 2.2 §11 (AC-1…AC-20)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| M-2                  | Đạt             | `resolveManualRevokeRecipients`: IT `actors` ⟹ `defaultAssignee` ⟹ `findUsableSuperAdminEmployeeId` — cùng tiền lệ `tellNewRevocationTask`; unit mới                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| M-4                  | Đạt             | `mapItemError` mang `details: { reason }`; type + DTO `ticketItemRefusalSchema.details` (strict, enum 6); unit sửa kỳ vọng                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| M-6                  | Đạt             | `chains` bắt buộc, bỏ `if (!this.chains) return;`; 7 chỗ dựng trong spec truyền `{}` (các ca đó không có `switchFromAssignmentId`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Nit JSDoc / seed R54 | Đạt             | `findByIds` dời lên trên JSDoc `recordGranted`; summary R54 `NV-ENGH`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| M-3 ⟹ D-6, M-5 ⟹ D-7 | Ghi "cần Owner" | Đúng luật 1 cho D-6. D-7: lý do sai (L2-3)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |

### L2-3. M-5 / D-7 — lý do "vượt 52, xung đột budget-lite" không đúng

- **52 là số capability của `requests`, không phải số cạnh**: `scripts/verify/capability-graph.test.mjs:428-431` đếm dòng in ra của `capabilities.mjs` (mỗi capability một dòng). Thêm
  code vào capability danh sách có sẵn không đổi số này. Trần "≤ 50 cạnh" đã được Owner thay ngày 31/10 bằng bộ tiêu chí (không vòng; lõi `access-request`/`outcome` không import capability;
  capability có controller chỉ được import khi có trong `REQUESTS_CONTROLLER_IMPORTED`) — `test/gates/capability-graph.gate-spec.ts`.
- **Cách rẻ, 0 cạnh capability mới:** các danh sách đã tiêm facade module khác (`grant-queue`, `need-decision-queue`, `my-requests`, `spend-approval-view` đều dùng `CatalogApi`;
  facade module khác không phải cạnh capability). Nạp lô: `switch_from_assignment_id` của các dòng ⟹ `LicensingApi.findAssignmentsByIds(ids)` ⟹ `CatalogApi.findPlanSeatTargets(planIds)`
  (đúng hai lời gọi `loadPlanSwitch` đang dùng, `request-view/access-request-view-facts.service.ts:82-110`) — 2 truy vấn/trang, không N+1. Ước 4 repo thêm cột + 4 mapper + DTO + OpenAPI.
- Rủi ro thật: diện xung đột với `budget-lite-*` ở `spend-approval-view`/`my-requests` (có thật nhưng xử lý được lúc gộp) và thời gian trước demo 07/12.
- Ảnh hưởng FE nếu không làm: hàng chờ trưởng phòng/Người duyệt chi/IT và "Yêu cầu của tôi" không có nhãn "thay cho gói X"; người duyệt phải mở chi tiết mới thấy (chi tiết đã đủ).
  `FE-NOTES.md` §2 đã ghi rõ.

### L2-4. Phát hiện mới

**L2-R1 (Minor) — AC-17 assert yếu hơn bản cũ.** `plan-switch-provisioning.integration-spec.ts` AC-17: `expect([200, 409]).toContain(grantResult.status)` (trước: `200`) và chỉ
`toContain('ABRUPT_DEPARTURE')` (trước: có cả `PLAN_SWITCH`). 409 là kết quả hợp lệ khi nghỉ việc thắng khóa, nhưng hiện không biết 10 lần ra nhánh nào: (i) cấp 200 mà **không** thêm
lý do `PLAN_SWITCH` vào tác vụ vẫn xanh; (ii) 409 với mã bất kỳ vẫn xanh. Sửa rẻ (gộp vào Đợt 2 vì sửa file này): theo nhánh — `200` ⟹ `sources` chứa cả `ABRUPT_DEPARTURE` và
`PLAN_SWITCH`; `409` ⟹ `h.codeOf` đúng mã mong đợi (vd. `PROVISIONING.BENEFICIARY_DEPARTED` — coder xác nhận mã thật). Vẫn giữ "1 tác vụ sống".

**L2-N1 (Nit) — `live-successor.integration-spec.ts`:** tham số `source` của `insertSeat` không ca nào dùng ⟹ mọi bản ghi là `REQUEST` dù tên ca ghi `RENEWAL_CARRY`/`HANDOVER`. SQL
`liveSuccessorOf` không lọc theo `source` (đi theo `predecessor_id` + `employee_id`) nên kết quả vẫn đúng; truyền `source` thật cho dễ đọc. Ca "Request tiếp tục" được thay bằng chuỗi nhiều
nấc — tương đương ở mức SQL. Phần end-to-end của AC-16 ("tác vụ thu hồi trên bản ghi kỳ mới") vẫn chỉ ở unit `plan-switch-revocation.service.spec.ts` — chấp nhận theo prompt.

**L2-N2 (Nit) — `PROGRESS.md`:** AC-7 ghi "Rút / từ chối" nhưng chỉ có ca từ chối; sửa chữ khi chạm file ở Đợt 2.

### L2-5. Đợt 2 — việc còn lại (chính xác)

Trạng thái `dev` (đã kiểm): **#145** (`225b4a26f`) và **F-1 #148** (`2f4e4f99d`) đã vào; `feat/it-evidence-file-required` **chưa** (không có PR mở). `git merge-tree origin/feat/plan-switch origin/dev`:

1. **F-1 làm ngay được** (`git merge origin/dev`): xung đột văn bản `docs/generated/module-graph.md` (lấy bản `dev` rồi `pnpm arch:graph`), `src/modules/requests/README.md` (gộp tay bảng tầng:
   giữ dòng `plan-switch` L2 + phần F-1). Sau gộp còn **5** import cũ phải sửa sang `licensing/seat-history/assignment-chain.repo`: `provisioning/tasks/provisioning-holder.service.ts:18`,
   `provisioning/tasks/provisioning-replacement.service.ts:6`, `provisioning/tasks/provisioning-replacement.service.spec.ts:3` (mới từ M-6), `provisioning/revocation-open/live-successor.repo.spec.ts:2`,
   `test/integration/licensing/live-successor.integration-spec.ts:2` (mới từ AC-16). Các file khác tự gộp đúng. `seed-rerun` tự gộp: giữ `EXCLUDED: 22` + override `UsageRulesSweeper` của #145
   ⟹ đỏ theo giờ dự kiến hết. Số capability sau gộp: `dev` 51 + `plan-switch` = 52 (khớp test). Migration: `…20261221000100` < `20261223000100/200` (F-1 không thêm migration).
   CI đủ 8 job sau bước này (AC-14 chạy lại trên code F-1 — F-1 đổi `term-limit.ts`/budgets nhưng không đổi `seat-release`; vẫn phải xác nhận bằng CI).
2. **Bằng chứng IT — chờ nhánh evidence vào `dev`:** `plan-switch-provisioning` dùng `new RequestHarness(n)` + hoàn tất kèm tệp (≥ 14 lần hoàn tất cấp: AC-6/8/11/17×10 …); `plan-switch-k1-commitment-release`
   dùng `InvoiceHarness` (hoàn tất cấp 2 + thu hồi 1 mỗi ca, 2 ca) — kiểm `InvoiceHarness` có nhận sức chứa pool; `plan-switch-submit` không hoàn tất tác vụ. AC-17 gọi
   `/offboarding-cases/{id}/revocations` với `accountLock` — nhánh evidence có commit "verify offboarding lock evidence" (`6b3cb4212`) ⟹ kiểm khóa tài khoản có đòi tệp không.
   Seed R54/R55 qua bước cấp dùng chung (theo nhánh evidence). Grep mọi lời gọi `/complete`, `/revocation-completion` của gói không kèm tệp.
3. Gộp vào Đợt 2 (rẻ): L2-R1, L2-N1, L2-N2. Nếu Owner chọn D-6/D-7 khác mặc định thì làm theo L2-6.

### L2-6. Câu hỏi Owner

- **D-6 (M-3) — Request tiếp tục trễ, gửi lại sau _Trả về_, người giữ ≥ 2 gói cùng ứng dụng (dữ liệu cũ) bị `HOLDS_OTHER_PLAN`.** A) Giữ SPEC 2.2 §3.2 (kiểm GH-4 khi gửi lại; người đó rút
  rồi gửi Request đổi gói mới) — 0 code; B) miễn GH-4 khi gửi lại nếu Request gốc là `redirect` (cần biết nguồn gốc khi gửi lại, ~1 nhánh + 1 test). **Khuyến nghị A** — chỉ dữ liệu cũ, hiếm, có
  đường vòng; ghi một dòng vào `DOCS-CHANGES.md`.
- **D-7 (M-5) — `planSwitch` trên 4 danh sách.** A) Chấp nhận cho demo: chỉ chi tiết + response hành động (FE-NOTES đã ghi); B) thêm khối gọn `planSwitch { fromAssignmentId, fromPlan{id,name} } | null`
  vào 4 danh sách, nạp lô qua facade sẵn có (L2-3), sau khi `budget-lite-*` vào `dev`; C) đủ khối như SPEC §5 (thêm giá/`paidThroughOn`/`outcome`). **Khuyến nghị A cho demo 07/12, B ghi backlog**
  (sửa lý do trong D-7: không phải trần 52). Nếu FE cần nhãn ở hàng chờ trước demo thì B, làm sau budget-lite.
