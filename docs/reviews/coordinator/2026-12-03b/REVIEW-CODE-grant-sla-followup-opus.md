# Review nhánh `fix/grant-sla-followup` — sửa sau merge PR #134 (nhắc quá SLA cấp)

- Reviewer: Opus, context mới, chỉ đọc code (không chạy test, không sửa code). Ngày 03/12/2026.
- Đối tượng: `git diff origin/dev...origin/fix/grant-sla-followup`, gồm 6 commit (HEAD `cc7fc5317`, base = `origin/dev` `36f07b712`; nhánh đã chứa dev mới nhất).
  15 file, +650/−17 (trong đó 210 dòng là `merged-migrations.txt`).
- Skill đã đọc và dùng: `agent-skills:code-review-and-quality` (5 trục, nhãn mức), `superpowers:verification-before-completion` (mọi kết luận
  dựa trên diff, `git show` hoặc log CI đã đọc trong phiên này).
- Nguồn đã đối chiếu: `REVIEW-CODE-pr134-opus.md` (I-1, M-1…M-7), `NEON-PROMPT-pr134-fix.md`, `DECISIONS.md` (M-6, M-7, bỏ nhắc/thu lời mời),
  `docs/workspace/items/grant-sla-overdue/spec.md`, báo cáo coder `NOTE MD/logs-pr134.txt`, CI `46991313980`.

## Kết luận

**Sẵn sàng mở PR.** Không có Critical hay Important. Mọi việc trong prompt đều đã làm và đúng. Riêng M-6 được làm theo cách hiểu hợp lý
(xem §3). Còn 3 Minor và 3 Nit, **không chặn PR**: hai Minor về test hoặc tài liệu nên sửa trong lượt này nếu tiện, Minor còn lại đưa vào backlog.

CI `46991313980` (head `cc7fc5317`): `select`, `quality`, `http-contract`, `e2e-smoke`, `integration-inband`, `integration (1)`, `integration (3)` xanh.
`integration (2)` đỏ **đúng 1 test**: `test/integration/installation/seed-rerun.integration-spec.ts` ("runs again twice over the same slow connection"),
lệch `EXCLUDED 20→22 / INACTIVE 5→3`, tổng `Tests: 1 failed, 2147 passed`. Đây là nợ test theo giờ đã biết (MF-5). Nhánh này không đụng seed hay MF-5.
Trong cùng job, các file của nhánh đều PASS: `step-sla-grant.integration-spec.ts` (13.6 s), `step-reassignment*.integration-spec.ts`,
`request-work.job.spec.ts`, `step-sla.service.spec.ts`, `grant-sla.policy.spec.ts`.

## 1. Bảng mục prompt ⟹ trạng thái

| Mục                                                                                  | Trạng thái                               | Bằng chứng (file:line trên `origin/fix/grant-sla-followup`)                                                                                                                                                                                                                                                                                                               | Ghi chú                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------------------ | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **I-1** ghi `decidedAt` khi kết thúc NEED `NOT_REQUIRED`; `grantStartOf` dùng mốc đó | **Xong, đúng**                           | `step-reassignment.repo.ts:338-357` (tham số `decidedAt`, ghi vào `update`); `step-reassignment.service.ts:438` truyền `now`; `access-request.policy.ts:352-363` (`approvedAtOf` → max `decidedAt` của bước `NOT_REQUIRED` → `submittedAt`); migration `20261217000000_requests_not_required_decided_at`                                                                  | Cả hai nơi tính mốc đều đọc `decided_at` của mọi bước: job nhắc (`sla-subject.repo.ts` `timingStepsOf`) và cổng tạo tác vụ (`access-request.repo.ts:453` `findTimingSteps` → `grant-settlement.service.ts:43`). `approvedAtOf`/KPI-2 không đổi. Commit `1e3946aef` có ghi phần kiểm các nơi đọc. Test: unit T3b (`grant-sla.policy.spec.ts`) và integration `step-sla-grant…:244` chạy luồng thật (`vacateHead` → `AWAITING_EXECUTION`), chứng minh có `decided_at`, không nhắc ngày kết thúc bước, `due_on` = +2 NLV, ngày sau hạn nhắc 1 lần. Còn một đường anh em chưa phủ, xem **M-A**. |
| **M-1** cập nhật `merged-migrations.txt`                                             | **Xong, đúng**                           | `scripts/verify/merged-migrations.txt`                                                                                                                                                                                                                                                                                                                                    | Đã so: 323 dòng **trùng khít** với `git ls-tree origin/dev prisma/migrations` (đã sắp xếp, có cả `20261202091000…`), dòng cuối là `20261216000000_w8_invoice_reconciliation_snapshot`. Không đổi tên migration nào. Migration mới `20261217000000` > dòng cuối nên gate `migration-order.gate-spec.ts` qua.                                                                                                                                                                                                                                                                                 |
| **M-2** test thật cho SQL chọn Request; sửa T4                                       | **Xong** (có 1 Nit)                      | `step-sla-grant…:286` (RENEWAL đi luồng thật `POST /access-requests/renewals` → duyệt → chi; CANCELLED; EXECUTING vẫn nhắc), `:346` (lễ Thứ Hai: không quét và đẩy `dueOn`), `:373` (GROUP_GRANT ra 1 lời nhắc); T4 đổi `'NEW_ACCESS'`→`'GRANT'`, thêm `CANCELLED`/`AWAITING_REQUESTER_REVISION`; `isGrantSubject` được dùng lại sau khi lock (`step-sla.service.ts:256`) | T4 giờ kiểm một hàm có chạy thật. **CANCELLED dựng bằng `UPDATE` SQL**, không qua luồng thật (`:331`), xem N-1. Chưa có ca Chủ nhật (review cũ chỉ ghi nhận, prompt không bắt buộc).                                                                                                                                                                                                                                                                                                                                                                                                        |
| **M-4** `beneficiaryCount` chỉ đếm dòng còn chờ cấp                                  | **Xong, đúng**                           | `sla-subject.repo.ts:239-245` (GROUP_GRANT: đếm `access_request_lines` ở `APPROVED`/`EXECUTING`; loại khác giữ `GREATEST(1, beneficiaries)`)                                                                                                                                                                                                                              | Integration `:373`: p1 COMPLETED, p2 APPROVED, p3 SPEND_REJECTED ⟹ `beneficiaryCount = 1`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| **M-3** quét SLA cấp tối đa 1 lần/giờ                                                | **Xong, đúng**                           | `request-work.job.ts:17-18, 56-61`; `step-sla.service.ts:65, 83`; `step-sla-sweep.api.ts:30-32`                                                                                                                                                                                                                                                                           | Throttle nằm trong bộ nhớ của từng worker. Chỉ đánh dấu đã quét khi sweep thành công, nên lần lỗi được thử lại ở tick sau. Tính idempotent vẫn do unique + `NOT EXISTS` + `SKIP LOCKED` lo. Bước/hàng đợi vẫn quét mỗi tick. Lời gọi không truyền option (harness, CLI) vẫn quét cả phần cấp. Unit test kiểm lỗi → thử lại → bỏ qua trong 1 giờ → quét lại ở mốc 1 giờ. Có Nit JSDoc (N-2).                                                                                                                                                                                                 |
| **M-6** không nhắc IT khi phần chờ là của nhân viên                                  | **Xong theo cách hiểu hợp lý**, có Minor | `sla-subject.repo.ts:197-204, 249-256`; D-1 trong `docs/reviews/packages/grant-sla-followup-2026-12-03/OVERNIGHT-DECISIONS.md`; integration `:441`                                                                                                                                                                                                                                 | Đánh giá chi tiết ở §3.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **M-5** không làm                                                                    | Đúng                                     | —                                                                                                                                                                                                                                                                                                                                                                         | —                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| **M-7** không backfill                                                               | Đúng                                     | Không có migration hay script backfill                                                                                                                                                                                                                                                                                                                                    | Xem §4.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Luật: không nới test/gate, không xóa test                                            | Đúng                                     | —                                                                                                                                                                                                                                                                                                                                                                         | Test cũ chỉ bị làm chặt thêm: T4 thêm ca, `step-reassignment.service.spec.ts:217` thêm assert. Không gate nào đổi. Không thêm lỗi người dùng mới nên không áp yêu cầu assert `error.code`.                                                                                                                                                                                                                                                                                                                                                                                                  |

## 2. Migration nới CHECK `access_request_steps_holder_check`

**Vì sao cần.** CHECK đang có hiệu lực (migration `20261109180100_request_one_step`) có nhánh
`state = 'NOT_REQUIRED' AND kind = 'NEED' AND … AND decided_at IS NULL`. Nếu không nới, lời ghi `decidedAt` của I-1 trong
`endNeedStepNotRequired` bị từ chối với lỗi 23514. Báo cáo coder xác nhận: CI lần 1 (`46980417120`) đỏ đúng vì lỗi này, tức commit `1e3946aef`
đứng riêng thì làm hỏng luồng kết thúc bước. Squash merge thì vô hại.

**So chữ từng chữ.** CHECK mới giống hệt CHECK cũ ở 4 nhánh `PENDING`/`WAITING`/`APPROVED|REJECTED|COMPLETED`/`CLOSED` (chỉ khác khoảng trắng
và dấu nháy tên bảng). Nhánh `NOT_REQUIRED` chỉ **bỏ đúng một vế** `AND decided_at IS NULL`. Mọi vế khác giữ nguyên: `kind = 'NEED'`, không người giữ, không `assigned_at`, không `waiting_reason`.

**Chạy trên DB có dữ liệu.** CHECK mới yếu hơn CHECK cũ một vế, nên mọi dòng đang thỏa CHECK cũ đều thỏa CHECK mới và `ADD CONSTRAINT` không thể
fail. Bảng nhỏ nên lock `ACCESS EXCLUSIVE` lúc quét không đáng kể. `prisma/models/requests.prisma` không cần đổi: CHECK không được mô hình hóa, còn cột
`decidedAt` đã có. Chú thích cột "When the step was decided; null while it is pending or waiting" vẫn đúng với ý nghĩa mới.

**Producer ghi `NOT_REQUIRED` kèm `decided_at`.** Chỉ có **một**: `StepReassignmentRepo.endNeedStepNotRequired`, gọi từ
`StepReassignmentService.endNeedStep` (`step-reassignment.service.ts:432-445`), tức quyết định `END_NOT_REQUIRED` của
`reassignment.policy.ts` `isNotRequired`. Đường kích hoạt: job reassignment (worker tick) hoặc sự kiện đổi trưởng phòng
(`vacateHead`/kết thúc nhiệm kỳ), làm bước NEED của Request K5 miễn phí (`NO_DEPARTMENT_HEAD`) hoặc Request cá nhân có người yêu cầu nay là trưởng phòng
(`REQUESTER_IS_HEAD`, gồm cả Request trả phí) kết thúc. Các producer tạo bước sinh ra đã `NOT_REQUIRED` (`access-request.repo.ts` khi gửi,
`proposal.service.ts:101`, `group-need-routing.policy.ts:68`) và UPDATE trong migration `20261109180100` đều không ghi `decided_at`, nên vẫn null.

**Các nơi đọc `decided_at` bị ảnh hưởng** (đã grep toàn bộ `src`):

- `approvedAtOf` (KPI-2): chỉ lọc `APPROVED` và `IT_ASSESSMENT COMPLETED`, **không đổi**.
- `request-timing.policy.ts` `timingsOf` (màn thời gian US-05-15): phân đoạn `NEED` của bước kết thúc `NOT_REQUIRED` nay **đóng** ở `decidedAt`.
  Trước đây phân đoạn này mở mãi, kể cả khi Request đã COMPLETED, nên thay đổi này sửa đúng một lỗi hiển thị. `approvalSeconds`, `grantSeconds`, `totalSeconds`,
  `countedInKpi` và median KPI-2 không đổi vì `approvedAt` không đổi. `queueWait` có thêm marker nhưng chỉ tác động khi Request ở
  `AWAITING_SPEND_SUBMISSION` hoặc có `queueSentAt`. Đường one-step đi thẳng sang bước chi hoặc IT, nên trên thực tế không đổi.
- `access-request-record.mapper.ts:174` → `needStep.decidedAt` trong chi tiết Request: nay có giá trị cho các bước này. Schema vốn nullable (xem §6).
- `request-reply.policy.ts` và `budget-check.repo.ts` chỉ đọc bước RETURNED/CLOSED hoặc SPEND, nên không ảnh hưởng.

**Có cách không cần nới ràng buộc không?**

1. Đọc audit `ACCESS_REQUEST.STEP_NOT_REQUIRED` (ghi trong `RequesterHeadConversionService.record`): tránh migration, nhưng job SLA và cổng tạo
   tác vụ phải đọc audit theo lô. Việc này nặng hơn và dựa nghiệp vụ vào log. Không nên.
2. Thêm cột mốc trên `access_requests` (vd. "lúc vào `AWAITING_EXECUTION`", set bằng trigger như `spend_queued_at`): sạch hơn về khái niệm và phủ được cả
   **M-A** bên dưới. Đổi lại phải thêm cột, thêm trigger, và có dữ liệu cũ null. Phạm vi lớn hơn mức prompt cho phép.
3. Không ghi gì, chỉ chấp nhận I-1: Owner đã yêu cầu sửa, nên loại.

**Có cho trạng thái bẩn lọt không?** Thứ duy nhất được nới là một bước `NOT_REQUIRED` _sinh ra lúc gửi_ mà lỡ được ghi `decided_at`. Hậu quả tối đa:
mốc SLA lấy `decided_at` thay cho `submittedAt`. Giá trị này gần như bằng nhau nếu producer ghi `now`. Các bất biến người giữ, lý do và `kind = 'NEED'` vẫn được ép.
Chú thích đầu migration ("keeping steps born NOT_REQUIRED at submission with `decided_at IS NULL`") mô tả quy ước chứ CHECK **không** ép điều đó (N-3).

**Khuyến nghị: giữ migration như hiện tại.** Đây là thay đổi nhỏ nhất, đúng nghĩa cột, và an toàn trên dữ liệu. Tùy chọn (Nit): thêm vế
`(decided_at IS NULL OR decided_at >= created_at)` cho nhánh `NOT_REQUIRED`. Không bắt buộc.

## 3. M-6: guard "chờ nhân viên"

**Thực trạng code.** Sau duyệt cuối (`AWAITING_EXECUTION`/`EXECUTING`), hiện **không có** trạng thái nào mà phần đang chờ là của nhân viên:

- `ProvisioningTaskStatus` không có trạng thái "chờ chấp nhận lời mời" (`QUEUED`, `RETRY_SCHEDULED`, `IN_PROGRESS`, `COMPLETED`, `FAILED`,
  `CLOSED_FAILED`, `CANCELLED`). Owner đã bỏ nhánh lời mời (`DECISIONS.md`).
- `AWAITING_REQUESTER_REVISION` chỉ có trước khi duyệt xong: trả từ bước nhu cầu (`need-decision.policy.ts:107`), trả từ thẩm định
  (`assessment-return.service.ts:45`) và đường chi one-step (`spend-routing.service.ts:155, 199, 263`). Không có đường nào từ `AWAITING_EXECUTION`/`EXECUTING`
  quay về đó.
- Rút yêu cầu khi đang cấp: Request hoặc dòng chuyển `AWAITING_IT_CLOSE` (việc của IT). Ở cấp Request trạng thái này đã bị loại bằng điều kiện `state IN (…)`.

**Coder làm gì** (D-1):

- (a) Giữ điều kiện state. Ca `AWAITING_REQUESTER_REVISION` vốn đã bị loại.
- (b) Thêm guard cho `GROUP_GRANT`: cần ít nhất một dòng `APPROVED`/`EXECUTING`.

Đã truy `group-resolution.policy.ts` `summarizeGroup`: nhóm ở stage `GRANTING` khi không còn dòng `AWAITING_NEED`/`NEED_CONFIRMED` và còn dòng chưa kết thúc.
Vậy guard chỉ loại đúng ca **mọi dòng còn mở đều là `AWAITING_IT_CLOSE`**. Ca này có thể xảy ra: nhóm 2 người, p1 COMPLETED, p2 đang EXECUTING rồi người yêu cầu rút p2
(`group-line-withdrawer.service.ts:31-50`), nên Request vẫn `EXECUTING`. Hành vi mới khớp với cách xử lý `AWAITING_IT_CLOSE` ở cấp Request. Guard **không**
loại nhầm ca IT cần nhắc: dòng có tác vụ đang `QUEUED`/`RETRY_SCHEDULED`/`IN_PROGRESS` vẫn là `EXECUTING`, dòng chưa tạo tác vụ là `APPROVED`. Guard cũng không bỏ sót
trạng thái chờ nào khác trong hệ thống hiện tại. `NEW_SOFTWARE` có `planId = null` được giữ trong phạm vi nhắc vì đó là việc của IT (`SBF-15`), đúng như review cũ.

**Minor M-B.** Phát hiện có 3 phần:

- Test M-6 (`:441`) chỉ chứng minh hành vi **đã có từ trước**: Request bị trả trước khi duyệt thì không thuộc diện SLA cấp; duyệt lại thì đồng hồ tính từ lần duyệt mới.
  Test thỏa đúng chữ của prompt.
- Guard `GROUP_GRANT` mới **không có test nào** chạm tới nhánh loại trừ. Test `:373` luôn còn một dòng `APPROVED`.
- D-1 gọi ca này là "no line is awaiting IT", nhưng đúng nghĩa là "không còn dòng chờ **cấp**": dòng `AWAITING_IT_CLOSE` vẫn chờ IT đóng.

Đề xuất:

- Thêm một integration: nhóm 2 người, p1 COMPLETED, p2 EXECUTING bị rút thành `AWAITING_IT_CLOSE` ⟹ không có `GRANT_SLA_REMINDER`.
- Sửa câu chữ D-1.

## 4. M-7: dữ liệu cũ `due_on` null

Job nhắc **không đọc** `provisioning_tasks.due_on`: `grantCandidates` và `lockGrantRequest` chỉ đọc `access_requests` và `access_request_steps`. Vì vậy Request cũ vẫn
được nhắc, theo mốc tính từ các bước. `due_on` null chỉ làm tác vụ GRANT cũ không lọt bộ lọc `?overdue=true`. Điều này đúng D-2 của spec và quyết định M-7.
Bước NEED đã kết thúc `NOT_REQUIRED` _trước_ khi deploy bản này vẫn có `decided_at` null, nên mốc rơi về `submittedAt` như hành vi cũ. Nhãn: **chỉ dữ liệu cũ**,
seed được reset khi deploy.

## 5. Phát hiện mới

| #   | Mức              | File:line                                                                                                       | Mô tả                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Đường kích hoạt                                                                                                                    | Nhãn                                                                       | Đề xuất                                                                                                                                         |
| --- | ---------------- | --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| M-A | Minor            | `access-request.policy.ts:352-363`; `request-resubmission.service.ts:183-202`; `spend-routing.service.ts:47-51` | Còn **một đường anh em của I-1** đi vào `AWAITING_EXECUTION` mà không có mốc duyệt hay `NOT_REQUIRED.decided_at`. Request K5 miễn phí bị trưởng phòng **trả lại**, sau đó người yêu cầu trở thành trưởng phòng và **gửi lại**. Khi đó `convertResubmissionToOneStep` gọi `heads.convert` (chỉ đánh dấu one-step, không đổi bước) rồi `spending.start`, Request sang `AWAITING_EXECUTION`. Bước NEED lúc này là `CLOSED` (lúc trả), không có bước `APPROVED`, nên `grantStartOf` = `submittedAt` **của lần gửi đầu**: lời nhắc "quá hạn N ngày" đến ngay và `due_on` nằm trong quá khứ. Trong review cũ, I-1 đề xuất lấy "max decided_at của bước đã đóng, kể cả NOT_REQUIRED". Coder chỉ lấy `NOT_REQUIRED`, nhưng kể cả lấy cả `CLOSED` thì mốc vẫn là lúc trả, chưa phải lúc gửi lại. | `POST …/need-decision` RETURN → đổi trưởng phòng thành người yêu cầu → `POST …/resubmission` → `AWAITING_EXECUTION` → worker sweep | hiện tại (rất hiếm: cần trả lại **và** người yêu cầu lên làm trưởng phòng) | **Không chặn PR.** Đưa vào backlog. Nếu muốn sửa thì cách gọn là phương án 2 ở §2 (mốc "vào `AWAITING_EXECUTION`"). Hỏi Owner vì phải thêm cột. |
| M-B | Minor            | `sla-subject.repo.ts:197-204, 249-256`; `step-sla-grant…:441`; `OVERNIGHT-DECISIONS.md` D-1                     | Guard `GROUP_GRANT` không có test; câu chữ D-1 lệch nghĩa. Chi tiết ở §3.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Nhóm có p1 COMPLETED, p2 bị rút thành `AWAITING_IT_CLOSE`                                                                          | hiện tại (khoảng trống test)                                               | Thêm 1 integration và sửa D-1. Có thể làm ngay trong nhánh này.                                                                                 |
| M-C | Minor (tài liệu) | `docs/workspace/items/grant-sla-overdue/spec.md:63`                                                             | Spec vẫn ghi "Mốc = `approvedAtOf`; `null` ⟹ `submittedAt`", trong khi code nay có thêm bước giữa (`NOT_REQUIRED.decidedAt`). Phần sửa tài liệu thuộc M-5 nên không bị đòi, nhưng nay spec mâu thuẫn trực tiếp với code.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | —                                                                                                                                  | hiện tại (bảo trì)                                                         | Thêm một dòng vào spec mục 2 (kèm T3b) trong lượt này hoặc trong PR body.                                                                       |
| N-1 | Nit              | `step-sla-grant…:331`                                                                                           | CANCELLED dựng bằng `UPDATE access_requests SET state='CANCELLED', …` chứ không qua luồng thật (IT đóng vì người nhận nghỉ, US-03-04 AC-25). Mục đích chỉ là kiểm điều kiện `state` trong SQL nên chấp nhận được. Riêng RENEWAL đã chuyển sang luồng thật.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | —                                                                                                                                  | —                                                                          | Giữ, hoặc thêm chú thích "only the SQL state filter is under test".                                                                             |
| N-2 | Nit              | `request-work.job.ts:8-18`                                                                                      | JSDoc `/** Grant SLA … */` và `const` được chèn **giữa** JSDoc của class và `@Injectable()`, nên JSDoc mô tả `RequestWorkLoop` giờ không còn gắn vào class.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | —                                                                                                                                  | —                                                                          | Chuyển `const` lên trên JSDoc của class.                                                                                                        |
| N-3 | Nit              | migration `20261217000000…:1-2`                                                                                 | Chú thích nói bước sinh ra đã `NOT_REQUIRED` "giữ `decided_at IS NULL`", nhưng CHECK không ép điều đó.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | —                                                                                                                                  | —                                                                          | Sửa chú thích thành "by convention", hoặc thêm vế ở §2.                                                                                         |

Không thấy vấn đề ở:

- **Ranh giới module:** chỉ sửa trong `requests` và `worker`, không có import mới qua module khác.
- **SQL:** dùng tham số Prisma tagged template, không ghép chuỗi.
- **Cursor phân trang `grantCandidates`:** guard mới không ảnh hưởng.
- **`isGrantSubject` sau lock:** thừa với SQL nhưng vô hại, đúng đề xuất của review cũ.
- **Lịch ngày nghỉ của sweep:** vẫn đủ, vì mốc mới ≥ `submittedAt` cũ nhất.

## 6. Contract API (cho FE/Mobile)

**Không đổi schema HTTP:** không đụng DTO, controller hay route. Báo cáo coder ghi `openapi:export` không drift. Đối chiếu diff thì không file `*.dto.ts`/`*.controller.ts` nào thay đổi.
Thay đổi chỉ nằm ở **giá trị dữ liệu**, nên không cần viết mô tả API mới. Có thể nêu trong PR body:

1. `GET /api/v1/access-requests/{id}`: `needStep.decidedAt` (vốn nullable) nay **có giá trị** khi bước NEED bị hệ thống kết thúc `NOT_REQUIRED` sau khi gửi.
   Bước sinh ra đã `NOT_REQUIRED` lúc gửi vẫn `null`.
2. API thời gian Request (US-05-15, `request-timings.controller.ts`): phân đoạn `NEED` của các Request đó nay có `endedAt`/`seconds` thay vì `null`.
   Số liệu KPI-2 không đổi.
3. Thông báo `GRANT_SLA_REMINDER`:
   - `params.beneficiaryCount` của `GROUP_GRANT` nay là **số dòng còn chờ cấp**.
   - `dueOn` của Request K5 kết thúc `NOT_REQUIRED` tính từ lúc kết thúc bước.
   - Nhóm chỉ còn dòng `AWAITING_IT_CLOSE` không còn được nhắc.
4. `GET /api/v1/provisioning-tasks`: `dueOn` của tác vụ GRANT thuộc các Request ở (1) nay muộn hơn (đúng hơn).

## 7. Xung đột với `feat/invoice-one-touch`

- Hai nhánh không có file chung (`comm` trên 2 danh sách file rỗng). `git merge-tree` giữa hai nhánh **sạch**.
- Migration hóa đơn `20261221000000_invoice_signing_records` và `20261221000100_exchange_rate_source_vcb` **sau** `20261217000000`. Bảng khác nhau, độc lập về
  thứ tự. Nhánh hóa đơn không sửa `merged-migrations.txt`.
- **Thứ tự merge khuyến nghị: nhánh này trước.** Sau khi merge thì danh sách kết thúc ở `20261216…`, nên cả `20261217…` và `20261221…` đều qua gate.
  Nếu hóa đơn merge và deploy trước, `20261217…` sẽ được áp "lùi" trên VPS. Về kỹ thuật vẫn vô hại, nhưng trái tinh thần `DB-15`. Khi cập nhật
  `merged-migrations.txt` lần tới phải thêm cả hai.

## 8. Đã kiểm / chưa kiểm

**Đã đọc:**

- Toàn bộ diff (trừ phần thân 210 dòng `merged-migrations.txt`; phần này đã so tự động với `ls-tree`).
- Migration mới và 4 phiên bản CHECK trước đó.
- `access-request.policy.ts` (`approvedAtOf`, `grantStartOf`), `sla-subject.repo.ts`, `step-sla.service.ts` (`sweepGrants`, `remindGrant`), `request-work.job.ts` cùng spec.
- `request-timing.policy.ts`, `requester-head-conversion.service.ts`, `reassignment.policy.ts` (`isNotRequired`), các đường one-step (`spend-routing.service.ts`,
  `step-reassignment.service.ts`, `one-step-conversion.service.ts`, `request-resubmission.service.ts`), `group-resolution.policy.ts`, `withdrawal.policy.ts`.
- Enum `AccessRequestState`/`AccessRequestLineState`/`ProvisioningTaskStatus`, gate `migration-order.gate-spec.ts`, spec `grant-sla-overdue`.
- Log CI `--log-failed` và danh sách PASS của job, báo cáo coder.

**Chưa kiểm:**

- Không chạy test hay migration trên DB thật. Kết luận "migration chạy được" dựa trên suy luận logic (CHECK mới yếu hơn CHECK cũ).
- Không đọc TC-1005/TC-1007 trong Test Report (Docs). Chỉ dựa trên spec và review cũ.
- Không xác minh lại test `seed-rerun` đỏ trên `dev` ở cùng thời điểm. Chỉ xác nhận lỗi không liên quan nhánh này, dựa trên nội dung lỗi và phạm vi file.
- Không kiểm FE/Mobile.
