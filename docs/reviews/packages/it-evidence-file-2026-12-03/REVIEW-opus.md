# REVIEW (Opus, độc lập, 1 lượt) — SPEC/PLAN 1.0 it-evidence-file

> **Skill đã đọc/dùng:** `agent-skills:code-review-and-quality` (5 trục, nhãn mức, gợi ý cách sửa có tên), `agent-skills:spec-driven-development`
> (giả định, tiêu chí đo được, ranh giới, câu hỏi mở), `superpowers:verification-before-completion` (mọi `file:line` dưới đây đọc trong lượt này
> trên worktree `Code/specs-1203` = `origin/dev` `2879dc1a5`; FE đọc ở `Code/FE-web` nhánh `merge/fe-roles-audit-02-12` `e7b93475`). Mapping bảng
> `CLAUDE.md`: hàng _Review trước khi Owner duyệt_ (thêm góc bảo mật tệp). Chỉ đọc tĩnh: không chạy test/DB, không sửa SPEC/PLAN, không commit.
>
> **Phạm vi review đã đổi giữa lượt:** Owner chốt 03/12 (`docs/reviews/coordinator/2026-12-03/DECISIONS.md:26-31`) — **mọi** chỗ IT Admin ghi bằng chứng
> bắt buộc tệp, **không chia pha** (A+B làm ngay), Q-1…Q-4 bắt buộc tệp, **Q-5 nhận máy và Q-6 đóng phiếu SaaS cũng bắt buộc tệp**, ô chữ không bắt
> buộc ở mọi chỗ. Review dưới đây chấm SPEC 1.0 theo phạm vi mới; mục §1 là việc SPEC 2.0 phải thêm.
>
> Nhãn mức: **Critical** (chặn), **High** (phải sửa trước khi code), **Medium** (phải sửa trong SPEC 2.0), **Low/Nit** (nên sửa). Mỗi finding có
> đường kích hoạt và nhãn _current_ (đi được trên code hiện tại/thiết kế đang viết) / _theory_.

## Kết luận

**Request changes — viết SPEC/PLAN 2.0 rồi mới giao code.** Phần Pha A của SPEC 1.0 vững: kiểm kê 114 route ghi có `IT_ADMIN` khớp số tôi đếm lại
độc lập, spot-check ~30 `file:line` đều đúng, thiết kế mã chung (lớp ở `src/core`, ánh xạ ở `infrastructure/http/errors`, kiểm ở service sau khung)
hợp lý, migration chỉ nới và an toàn với dữ liệu cũ, bảo mật tệp dựa trên kiểm có sẵn đủ chặt. Nhưng theo phạm vi Owner mới còn thiếu hẳn hai nhóm
route (thiết bị, phiếu SaaS — H-1, H-2), và có 5 lỗ hổng hợp đồng/thiết kế cần vá (M-1…M-6). Không có Critical.

---

## 1. Việc phạm vi mới bắt SPEC 2.0 thêm

### H-1 (High, current) — Thiết bị "nhận máy" chưa có thiết kế: cần chủ tệp, mục đích, route đọc, seed

SPEC §3.4 dòng 120 và Q-5 để "không đổi". Owner đổi: bắt buộc tệp. Các route IT ghi việc nhận máy (`@RequireRoles('IT_ADMIN')` ở mức class):

| Route · operationId | Nguồn | Ghi chú cho SPEC 2.0 |
| --- | --- | --- |
| `POST /devices/{id}/returns` · `deviceReturn` | `lifecycle.controller.ts:187-224`; body `lifecycle.dto.ts:21-25`; ghi ở `device-receipt.service.ts:50` | Không có hàng sự kiện riêng: chỉ đổi `managed_devices` + audit ⟹ cần chủ tệp mới |
| `POST /device-return-tasks/{id}/completion` · `deviceReturnTaskComplete`, `outcome = RECEIVED` | `return-task-completion.controller.ts:78-98`; body `device-return-task.dto.ts:31-52`; `return-task-completion.service.ts:102` | Có hàng `device_return_tasks` (`devices.prisma:158-187`) ⟹ chủ tệp tự nhiên |
| `POST /devices/{id}/replacements` · `deviceReplace` | `lifecycle.controller.ts:157-180`; body `lifecycle.dto.ts:47-63` | Nhận máy cũ + giao máy mới: một bộ tệp cho máy cũ |

Cần SPEC 2.0 quyết (không tự chốt — **hỏi Owner một câu gộp**, xem Q-5b dưới):

- **Ngoài "nhận máy" thì sao?** `outcome = NOT_RECOVERED` (đi thẳng sang mất máy, `return-task-completion.service.ts:153`, `reason` bắt buộc),
  `deviceRetire` `DISPOSED|LOST` (`lifecycle.dto.ts:32-35`, `reason` bắt buộc; seed gọi ở `devices.steps.ts:248`), `deviceHolderChange`
  (`lifecycle.dto.ts:15-19`, có `softwareRemoval`; seed `devices.steps.ts:241`), `deviceConditionChange`, `deviceVoid`, `deviceStopRequestComplete`
  (body rỗng, `stop-request.dto.ts:7`; seed `device-stops.steps.ts:17`).
- **`softwareRemoval {outcome: REMOVED|NOT_REMOVABLE, note}`** (`lifecycle.dto.ts:10-13`, `device-return-task.dto.ts:35-40`) là bằng chứng một việc IT làm
  trên máy (gỡ phần mềm) — sát nghĩa "bằng chứng" hơn ô tình trạng; SPEC 1.0 không nhắc. Đề xuất: tệp của lần nhận máy phủ luôn việc gỡ phần mềm.
- **Chủ tệp:** khuyến nghị một cột `managed_device_id uuid NULL` (không FK, như `purchase_invoice_id`) + mục đích `DEVICE_RECEIPT_EVIDENCE`; đường task
  cũng gắn vào máy, audit `DEVICE.RETURNED`/`DEVICE_RETURN_TASK.COMPLETED` ghi `evidenceDocumentIds` để biết tệp thuộc lần nhận nào. Phương án thêm cột
  `device_return_task_id` chỉ phủ 1/3 route. Nhớ CHECK `num_nonnulls(...) <= 1` và `purpose_fits_owner` (`20261211000100_…:7-17`) phải viết lại.
- **Tầng:** `devices` (T5) → `catalog` (T4) hợp lệ, đã có tiền lệ `SIGNATURE_RECORD` (`devices/registry/registry.dto.ts:31`).
- **Route đọc:** `GET /devices/{id}/evidence-files` + `POST …/{fileId}/links` (IT Admin, Super Admin), `stage` theo lần nhận.
- **FE:** `device-lifecycle-dialog.tsx`, `device-return-completion.tsx` (FE-web) chưa có ô tệp. Mobile không dùng các route này (đã grep `Mobile/src`).

### H-2 (High, current) — Đóng phiếu SaaS `RESOLVED`: phải nới 2 CHECK DB và quyết luồng tin nhắn gửi người báo

SPEC §3.4 dòng 121 / Q-6 để "không đổi". Owner đổi: bắt buộc tệp, chữ không bắt buộc. Điểm SPEC 2.0 phải viết:

- **Route:** `POST /saas-issues/{id}/transitions` · `saasIssueTransition` với `to = RESOLVED` (`saas-issues.controller.ts:258-305`); luật
  `transitionProblem` đòi `resolution` (`saas-issue.policy.ts:115`, `RESOLUTION_REQUIRED`). Mỗi lần phiếu bị mở lại rồi `RESOLVED` lần nữa cũng đòi tệp.
- **DB chặn chữ rỗng:** `saas_issues_resolved_has_result` và `saas_issues_closed_has_moment` đòi `resolution IS NOT NULL`
  (`20261025000000_licensing_saas_issues/migration.sql:61-64,73-75`) ⟹ migration nới hai CHECK (chỉ bỏ vế `resolution`), viết lại từ
  `pg_get_constraintdef` + đếm anchor như M-A2. Sweep tự đóng `RESOLVED → CLOSED` (`saas-issue-sweep.service.ts:103-113`) phải chạy được với `resolution NULL`.
- **Tin nhắn cho người báo:** khi `RESOLVED`, thân entry gửi người báo lấy `message ?? resolution` (`saas-issue-handling.service.ts:85`); chữ vắng ⟹ entry
  `body NULL` (CHECK entry `:91-93` cho phép với kind chuyển trạng thái — **chưa xác minh** kind thật của entry này) và thông báo không có nội dung giải quyết.
  SPEC 2.0 phải nói: câu mặc định gửi người báo, hay vẫn để trống.
- **Ai xem tệp:** người báo (nhân viên) đọc phiếu qua `saasIssueGet` (`saas-issues.controller.ts:144-156`, không giới hạn vai). Tệp bằng chứng có hiện cho
  người báo không? Đây là quyết định nghiệp vụ — hỏi Owner (khuyến nghị: chỉ IT Admin + Super Admin, như tệp provisioning).
- **Chủ tệp:** cột `saas_issue_id` + mục đích `SAAS_ISSUE_RESOLUTION_EVIDENCE`; `licensing → catalog` hợp lệ.
- `saasIssueMarkDuplicate` (`:311-347`, `duplicate_reason` bắt buộc) là kết luận "trùng", không phải bằng chứng — ghi rõ "không đổi" ở §3.4 hoặc hỏi kèm Q-5b.
- **Seed:** `saas-issues.steps.ts:108-111` (S05 `RESOLVED`) phải tải tệp trước khi chuyển trạng thái.

### M-0 (Medium) — Bỏ cổng Pha B; Q-2 câu chốt chưa rõ A hay B

- PLAN "PHA B — chỉ khi Owner chọn A" và đồ thị `CK-A3 + Q-3/Q-4 = A ─ F1` (PLAN:52-53, 328) không còn đúng: Owner bảo làm cả A+B ngay. Có thể giữ thứ tự
  code A trước B (giảm rủi ro), nhưng bỏ điều kiện và gộp một đợt phát hành; thêm task cho thiết bị (H-1) và SaaS (H-2), cập nhật §13 "6 route Pha A (+5 Pha B)".
- Q-2 Owner ghi "`CUT`: bắt buộc tệp" — cả phương án A lẫn B của Q-2 đều bắt buộc tệp; khác nhau ở **một bộ tệp chung** hay **thêm bộ
  `ACCESS_CUT_EVIDENCE` riêng** (`OPEN-QUESTIONS.md:9`). Xác nhận lại với Owner; SPEC 1.0 đang viết theo A.
- **Q-5b (mới, gộp một câu):** liệt kê các ô "lý do/ghi chú" ở ranh giới để Owner tick một lần: `NOT_RECOVERED`, `deviceRetire DISPOSED/LOST`,
  `deviceHolderChange`, `deviceConditionChange`, `deviceVoid`, `deviceStopRequestComplete`, `saasIssueMarkDuplicate`, `licenseKeyUpdate.note`
  (nâng trần kích hoạt — phản ánh thay đổi phía hãng, `license-key.dto.ts:36-40`), `subscriptionLineSeatReduction.note` (hãng hoàn ghế,
  `subscription-line-correction.dto.ts:26-32`), `subscriptionLineSeatPurchase` (không có ô chữ, `seat-purchase.dto.ts:24-50`). Với luật "mọi chỗ",
  để SPEC tự xếp "không đổi" các ô này là rủi ro bị trả lại.

## 2. Kiểm kê (mục 1 của đề)

- Đếm lại độc lập: **114** route ghi có `IT_ADMIN` (script awk/python trên `src/**/*.controller.ts`), khớp SPEC §3.1. Grep
  `evidence|documentIds|EVIDENCE|hasEvidence|evidence-files|purpose` trên `src` không ra route IT ghi bằng chứng nào ngoài bảng §3.2 + H-1/H-2 + danh sách Q-5b.
- Ứng viên grep loại đúng: `cost-center-direction releaseEvidence` là lệnh CLI vận hành, không phải route IT (`organization/cost-center-direction/*`);
  `vendor-source evidenceDirection`, `STALE_COST_EVIDENCE`, `mismatchEvidenceOf` là dữ liệu usage/chi tiêu, không phải ô nộp.
- Không đưa nhầm chỗ nào. Một chỗ sát ranh giới cần Owner biết: **A9/A10 chuyển phòng + tác vụ `QUEUED` kênh thủ công** (M-4).

## 3. Findings hợp đồng/thiết kế

### M-1 (Medium, current) — Đóng dòng nhóm khi dòng chưa `EXECUTING`: tệp gửi kèm bị lặng lẽ bỏ qua

- Đường: `POST /access-requests/{id}/lines/{employeeId}/departure-closure` với `evidenceDocumentIds` khi dòng ở trạng thái khác `EXECUTING` ⟹
  `GroupLineCloser.cancelTask` trả `null` ngay (`group-line-closer.service.ts:55-57`), không gọi licensing ⟹ TC-8 `NOT_APPLICABLE` (đặt trong
  `cancelForWithdrawal`, PLAN E6) **không** chạy ⟹ 200, tệp vẫn `PENDING_ATTACH`, audit không có. Trái TC-8 "không lặng lẽ bỏ qua".
- Đơn lẻ không bị: `DepartureCancellationService` luôn gọi `cancelGrantOfRequest` (`departure-cancellation.service.ts:94`) ⟹ `NO_TASK` ⟹ `NOT_APPLICABLE`.
- Sửa: trong `GroupLineClosureService.close` (`group-line-closure.service.ts:72-82`), khi `line.state !== 'EXECUTING'` và có tệp ⟹ ném
  `ProvisioningEvidenceFileInvalidError('NOT_APPLICABLE')` trước mọi ghi; thêm ca vào EF-A9 và test E13 Step 2.

### M-2 (Medium, current) — A11: DTO `.min(1)` làm `documentIds: []` trả `VALIDATION_ERROR`, trái EF-01

- `outOfProcessClosureSchema.documentIds = z.array(z.uuid()).min(1).max(…).optional()` (`vendor-account-review.dto.ts:58`); EF-01 đòi `[]` ⟹
  `EVIDENCE_FILE_REQUIRED` ở **mọi** chỗ; PLAN E8 không sửa DTO.
- Sửa: bỏ `.min(1)` (controller đã `?? []`, `out-of-process-cases.controller.ts:123`; khi đó `RECORD_SPENT` + `[]` ⟹ `DOCUMENT_REQUIRED` của policy, vẫn đúng
  nghĩa), thêm DTO vào Files của E8. Hoặc ghi ngoại lệ A11 trong EF-01 — kém thống nhất hơn.

### M-3 (Medium, current) — EF-01 hứa `null` ⟹ mã chung, nhưng zod `.optional()` từ chối `null`

- EF-01 (SPEC §7) liệt "`null`"; helper `evidenceDocumentIdsField` (PLAN E1) là `.optional()` ⟹ `evidenceDocumentIds: null` trả `VALIDATION_ERROR`.
- Sửa đơn giản nhất: bỏ `null` khỏi EF-01 (giữ "vắng hoặc `[]`"). Không cần `.nullish()`.

### M-4 (Medium, current, nghiệp vụ) — Chuyển phòng + tác vụ `QUEUED` chưa ai làm: tệp "đã kiểm với hãng" có hợp lý?

- Hôm nay chuyển phòng đòi xác nhận chữ cho **mọi** tác vụ mở (`grant-cancellation.policy.ts:50-53`; sớm ở `departure-cancellation.service.ts:88-90`,
  `group-line-closure.policy.ts:65-69`). Luật mới đổi thành tệp. Với tác vụ `QUEUED` kênh thủ công chưa ai nhận, IT chưa làm gì ở hãng; tệp là ảnh chụp
  "không có lời mời" — Owner nói "chỗ nào không có tệp hợp lý thì hỏi". Owner đã chốt "mọi chỗ" nên nhiều khả năng giữ; vẫn ghi vào Q-5b để Owner thấy.

### M-5 (Medium, current) — Rủi ro phát hành đánh giá sai: FE đã có ô tệp cho A1–A8; chỗ gãy thật là A9/A10, thiết bị, SaaS, B*

- `OPEN-QUESTIONS.md:20` "FE chỉ gửi chữ" **không đúng** cho 3 route provisioning: FE đã tải và gửi `evidenceDocumentIds` khi người dùng đính tệp
  (`FE-web/app/features/dashboard/it-admin/provisioning/components/provisioning-action-dialog.tsx:135,153,158`; `enums/evidence-stage.ts:4-5`).
  BE mới + FE cũ vẫn hoàn tất được nếu IT đính ≥1 tệp; FE gửi `evidence: ''` khi ô trống thì BE mới lưu `NULL`.
- Gãy thật: A9/A10 (FE không có ô tệp; DTO là `strictObject` nên FE **không thể lên trước** — trường lạ ⟹ `VALIDATION_ERROR`), B1–B6, thiết bị, SaaS.
- FE dịch lỗi theo danh sách trắng (`FE-web/app/shared/api/localized-messages.ts:7`): phải thêm `EVIDENCE_FILE_REQUIRED` vào nhóm `''`, nếu không FE rơi
  về câu chung. Thêm vào §9 "FE phải đổi".
- Giảm rủi ro, không cần cờ (Owner chuộng đơn giản): **phát hành BE + FE cùng đợt** cho mọi route; nếu FE chậm, dùng expand-contract hai bước thay cho cờ:
  bước 1 BE nhận thêm trường tệp + mục đích mới (chữ **hoặc** tệp đều qua), FE lên; bước 2 BE bật bắt buộc. Cờ môi trường chỉ nên dùng nếu Owner muốn
  tắt nhanh trên VPS demo.
- Mobile: không có màn nào gọi các route này ngoài mã sinh (`Mobile/src`, đã grep) — không phá.

### M-6 (Medium, current) — Ước lượng test đỏ thiếu: regex bỏ sót `revoked`, đếm lẫn `subscription-http-harness.complete`

- Lệnh §11.2 (a) `\.(complete|completeRevocation|accessCut)\(` cho 124/55 (chạy lại đúng số), nhưng helper thu hồi tên là **`revoked`**
  (`revocation-harness.ts:143`, `return-harness.ts:66`, `seat-revocation-harness.ts:79`): thêm `revoked` ⟹ **189 lời gọi / 74 file** một dòng, chưa kể dạng
  `h\n  .revoked(`. Regex cũng khớp `subscription-http-harness.ts:219 complete` (hoàn tất **subscription**, không liên quan) — E9 không được bọc helper này.
- §11.2 (b) sót `test/integration/requests/request-ticket-view.integration-spec.ts:61` (nối chuỗi `'/api/v1/provisioning-tasks/' + task.id + '/complete'`).
- "chưa xác minh flows có quyền SQL": **đã xác minh có** — `world.ctx.sql` (`test/flows/mf5-ghost-seat.flow-spec.ts:21`, `mf5-rightsizing-edges.flow-spec.ts:172`).
- Phạm vi mới thêm test đỏ thiết bị/SaaS/nghỉ việc (`mf2-abrupt-departure.flow-spec.ts:96,150`, `mf2-offboarding.flow-spec.ts:159,207,232` gửi `account-lock`
  chỉ chữ) — SPEC 2.0 cần mục (a)/(b)/(c) cho chúng.

### L-1 (Low) — TC-12/E9: bọc `Test.end` của supertest dễ gãy; có cách đơn giản hơn

- Đề xuất: harness chèn sẵn một kho hàng `PENDING_ATTACH` cho mỗi tài khoản IT × mục đích ở `beforeAll` (đã async), rồi `complete/revoked/accessCut` lấy
  một id **đồng bộ** — giữ chuỗi `.expect()` mà không vá `end`. Hàng `INSERT` không qua guard (`BEFORE UPDATE OR DELETE`) — SPEC đã nêu, đúng.
- Tác dụng phụ cần biết: test 403/404 cũng tiêu một tệp (vô hại); test đếm `DOCUMENT.ATTACHED`/hàng tài liệu
  (`provisioning-evidence-files.integration-spec.ts:130,359`, `document-http.integration-spec.ts:385`) có thể đổi số.
- Test "thiếu chữ ⟹ 422" như `provisioning-queue-http.integration-spec.ts:145` (`[{}, {evidence:''}, …]`) sẽ thành 200 vì helper tự thêm tệp — E11 đã nói gửi
  `evidenceDocumentIds: []`; kê file này vào (c).

### L-2 (Low) — Thứ tự lỗi: tệp đòi trước `NOT_BEFORE`

- `RevocationCompletionService.complete` gắn tệp (`revocation-completion.service.ts:63-70`) trước `assertNotBefore` (`:73`); §5.3 xếp `NOT_BEFORE` sau
  `EVIDENCE_FILE_REQUIRED` ⟹ IT bị đòi tải tệp rồi mới biết "chưa tới ngày". Nên xếp `NOT_BEFORE` vào nhóm khung (gọi trước `attach`), hoặc ghi rõ đây là
  lựa chọn có ý thức.

### L-3 (Low) — EF-A8 đọc lại tệp hủy có thể 404 với chính IT đã đóng

- Đọc tệp đi qua `requireActingItAdmin` theo phòng **hiện tại** của người thụ hưởng (`provisioning-evidence-files.service.ts:73-90`,
  `provisioning-task-frame.service.ts:146-186`); đóng Request chỉ cần vai `IT_ADMIN` (`departure-cancellation.service.ts:76`). Người chuyển phòng ⟹ IT phòng cũ
  không đọc được; hủy còn kết thúc chỉ định việc không phòng (`provisioning-cancellation.service.ts:105-110`). Test E13 nên đọc bằng Super Admin hoặc IT
  đang phụ trách phòng mới, và SPEC ghi rõ ai đọc được.

### L-4 (Low) — Migration

- Nới CHECK đúng hướng, mọi hàng cũ vẫn thỏa; tách `ADD VALUE` khỏi giao dịch dùng giá trị mới là đúng. Tôi đã kiểm: không migration nào sau
  `20261211000100` đụng `purpose_fits_owner` (cả `dev` lẫn các nhánh `origin/feat/*`) — chép nguyên định nghĩa được, nhưng nên đồng bộ cách viết lại bằng
  `pg_get_constraintdef` + anchor và kiểm lại lúc rebase (gói tool-vendor). Bản chuẩn hóa của Postgres làm phẳng chuỗi `AND`: anchor cho việc **bỏ** vế
  `ALREADY_GONE` [Q-1] phải gồm cả `" AND "` đứng trước.
- Rollback ứng dụng: cột chữ đã nullable ở kiểu (A7) nên bản cũ đọc được `NULL`; nhưng Prisma client bản cũ sẽ lỗi khi đọc hàng `purpose` mới
  (`CANCELLATION_EVIDENCE`, `DEVICE_…`, `SAAS_…`) ⟹ danh sách tệp các tác vụ đó trả 500 sau rollback. FYI, ghi vào kế hoạch phát hành.
- Phạm vi mới thêm migration: 2 CHECK SaaS (H-2), cột chủ thiết bị + SaaS (H-1/H-2), viết lại `owner_state`/`purpose_fits_owner` thêm cột.
- Trích dẫn A6 nit: định nghĩa đầy đủ gần nhất của `provisioning_tasks_status_columns` là `20261024030100_requests_withdrawal/migration.sql:99-…`
  (nhánh `COMPLETED` `:122-125`), không phải `20261020220000`/`20261029100400`.

### Nit

- `details.purpose` khai `DocumentPurpose` (SPEC §5.1) nhưng `src/core` không được import kiểu của `catalog` — PLAN E1 đã dùng `string`; SPEC nên nói `string`.
- Thông báo: `UserMessages.isDefaultErrorMessage` (`user-messages.port.ts:18`) chỉ dịch khi `message` của lỗi trùng bản `en` (sau thay `{maxFiles}`) hoặc nằm
  trong `rawEnDefaults` ⟹ E1 ghi rõ `message` thô = bản `en`.
- A11 `maxFiles: 20` là tổng **cả ca** gồm chứng từ Finance đã gắn (`out-of-process-case-closure.service.ts:101-103`) — `details.maxFiles` dễ hiểu nhầm.
- PLAN E4 Files thiếu `revocation-aftermath.service.ts:104` và `k1-checklist/provisioning-k1-checklist.service.ts:91,111` (`evidence: string`) —
  typecheck sẽ bắt, nhưng nên ghi.

## 4. Các điểm đã kiểm và đạt

- **(2) Spot-check `file:line`** — đúng: `provisioning.http-errors.ts:19,154-155,255`; `licensing.errors.ts:273-278`; `access-request.errors.ts:152-158`;
  `access-request.http-errors.ts:159-163,254`; `group-request.http-errors.ts:133`; `cancellation.controller.ts:74-75`; `group-line-closure.controller.ts:71-72`;
  `revocation.policy.ts:187-191,214-215,247`; `catalog.types.ts:248,251`; `provisioning-task.repo.ts:216`; `tasks/provisioning.service.ts:175-176`;
  `provisioning-evidence-files.service.ts:37-38,46-47,56-59`; `out-of-process-case.policy.ts:78`; `provisioning.policy.ts:33,159-165`;
  `provisioning.dto.ts:57-65,88-97,109-118`; `contract.policy.ts:36-46,106-108`; `offboarding.dto.ts:17,47-51`; `20261108100400_…:6-7`.
- **(3) Mã chung:** kiểm ở service, sau `frame.work` (404/403/409) — đúng hướng; `toEvidenceApiException` gọi đầu các mapper phủ mọi đường ném
  (đóng Request đơn lẻ chuyển sang nhóm vẫn đi mapper `access-request`). Bỏ `PROVISIONING_TASK.EVIDENCE_REQUIRED`: lớp ở `licensing/public` nhưng **không** module
  nào ngoài licensing import (đã grep). Bỏ `ACCESS_REQUEST.EVIDENCE_REQUIRED`: chỉ FE còn tham chiếu (`localized-messages.ts:9`, test
  `offboarding-departure.test.tsx:133`) — mất câu dịch, không gãy luồng; seed và mobile không tham chiếu.
- **(5) Bảo mật tệp:** gắn tệp đã kiểm người tải = người gọi (`document-attach-link.service.ts:28`), đúng mục đích (`contract.policy.ts:99-104`), trạng thái
  `PENDING_ATTACH` tức đã `complete` (`:195-198`), khóa hàng + một chủ (`owner_state` `num_nonnulls <= 1`), lỗi nào cũng hủy cả giao dịch. Mục đích mới phải
  vào `PURPOSE_ROLES` chỉ `IT_ADMIN` (SPEC đã ghi cho `CANCELLATION_EVIDENCE`; làm tương tự cho mục đích thiết bị/SaaS/nghỉ việc/gia hạn). Không dùng lại được
  tệp của người khác hay đã gắn chỗ khác. Hạn chế cố hữu (nội dung tệp không được kiểm là "bằng chứng thật") — chấp nhận.
- **(6) Seed:** khả thi — seed đi HTTP, IT tải và hoàn tất cùng một email (`request-actions.ts:468-482`), `uploadDocument` có sẵn (`file-kit.ts:40-56`), kho tệp đã
  dùng cho hợp đồng nên VPS có. Phạm vi mới thêm: SaaS `saas-issues.steps.ts:108-111`, nghỉ việc `personnel.steps.ts:161-164`, gia hạn `renewals.steps.ts`,
  và nếu Q-5b gồm: `devices.steps.ts:241,248`, `device-stops.steps.ts:17`.
- **(8) Q-1…Q-6:** Owner đã chốt; ghi chú còn lại là Q-2 (A/B) và Q-5b ở M-0.

## 5. Việc cho SPEC/PLAN 2.0 (thứ tự)

1. Hỏi Owner một lượt: Q-2 A/B; Q-5b danh sách ranh giới (gồm M-4); SaaS: ai xem tệp, câu gửi người báo khi chữ trống.
2. Thêm H-1 (thiết bị) và H-2 (SaaS) vào §3.2, §6 (migration + chủ tệp), §7 (EF), §9 (OpenAPI/FE), §10 (seed), §11 (test); bỏ cổng Pha B (M-0).
3. Vá M-1, M-2, M-3; sửa §11.2 theo M-6; sửa `OPEN-QUESTIONS.md` "Triển khai" theo M-5.
4. Cân nhắc L-1 (kho tệp dựng sẵn thay vá `end`), L-2, L-3.

---

## Lượt 2 — SPEC/PLAN 2.0 (03/12)

> Đọc: `SPEC.md` 2.0 (414 dòng), `PLAN.md` 2.0 (T1–T23), `OPEN-QUESTIONS.md` (D-1…D-6), `REVIEW-APPLIED.md`. Kiểm lại code/migration trên `2879dc1a5` cho mọi điểm dưới;
> không sửa file nào ngoài mục này. Skill như lượt 1.

### Kết luận lượt 2

**Giao code được, với 2 điều kiện trước T3 và T7** (H2-1, H2-2). Các task khác (T1, T2, T4–T6, T8–T14) giao được ngay. Mọi finding lượt 1 đã đóng thật
(bảng dưới). Thiết kế cặp cột chủ chung **an toàn ở mức DB** cho cách dùng này (lý do ở §L2-2). Hai vấn đề còn lại đều là **quyền và nội dung tệp**, không phải
kỹ thuật: route đọc chung mở cho mọi IT Admin lệch tiền lệ `QĐ-118`/Q-EV4, và D-2 đòi tệp khi đóng Request `PENDING` dễ đưa giấy tờ nhân sự vào kho tệp IT
(trái `QĐ-87b`(4)). Cả hai đã ghi là "mặc định điều phối", nên cách sửa rẻ nhất là đổi mặc định sang bản hẹp trước khi code, Owner muốn rộng thì nới sau.

### L2-1. Finding lượt 1 — đã đóng chưa

| Finding | Trạng thái | Căn cứ kiểm |
| --- | --- | --- |
| H-1 thiết bị | **Đóng** | SPEC §3.2 H1–H8, §6.1 M3 nới đủ 4 CHECK thiết bị — tôi đối chiếu tên + nội dung: `managed_devices_retired_complete` (`20261124100100_…:112-114`), `device_registrations_software_removal` (`:154-157`), `device_return_tasks_outcome` (`:178-185`), `device_return_tasks_software_removal` (`:186-188`). Guard cột `device_return_tasks` (`20261124134500_…:14-15`) chỉ chặn đổi sau khi đóng, không đòi chữ — không phải sửa |
| H-2 SaaS | **Đóng** | Hai CHECK `saas_issues_resolved_has_result`/`closed_has_moment` (`20261025000000_…:61-64,73-75`); entry `kind='TRANSITION'` cho `body NULL` — **đã xác minh** `saas_issue_entries_kind_shape` (`:92-95`); `resolvedAt/reopenUntil` tách khỏi `resolution` (`saas-issue-handling.service.ts:77`) |
| M-0 bỏ cổng pha, Q-2, Q-5b | **Đóng** | SPEC §1.3, D-1, D-2 có bảng từng ô |
| M-1 dòng nhóm bỏ qua tệp | **Đóng (cách khác)** — nhưng cách này sinh H2-2 | R1/R2 luôn đòi tệp ⟹ không còn đường bỏ qua |
| M-2 O1 `.min(1)` | **Đóng** | SPEC O1, EF-O |
| M-3 `null` | **Đóng** | TC-2, EF-01 |
| M-4 chuyển phòng + `QUEUED` | **Đóng** (đưa Owner qua D-2) | |
| M-5 phát hành | **Đóng** | §12.1, PLAN Global Constraints (Step "bật", PR1/PR2) |
| M-6 số test | **Đóng phần provisioning**; nhóm key/ghế thiếu file (L2-6) | §11.2 |
| L-1…L-4, Nit | **Đóng** | TC-12, TC-9, TC-13, §6.1–6.2, §5.1 |

### H2-1 (High, current) — D-6: route đọc chung cho **mọi** IT Admin lệch `QĐ-118`/Q-EV4; thêm rủi ro tệp nhân sự

- Tiền lệ: tệp bằng chứng provisioning chỉ **IT phụ trách + Super Admin** đọc được (Q-EV4 "luật QĐ-118 hiện hành", `packages/provisioning-evidence-2026-11-28/SPEC.md:26`;
  code `provisioning-evidence-files.service.ts:73-90`). `QĐ-118d` (EP-01 US-01-04, `Docs/BE-UserStory/epics/EP-01.md:503-507`): việc kỹ thuật của phòng chỉ IT phụ trách hoặc
  người được chỉ định làm thay; `QĐ-87b`(4)/AC-10 (`:527`): IT **không** thấy căn cứ sự kiện nhân sự. D-6 cho mọi IT Admin đọc tệp của `ACCESS_REQUEST`,
  `OFFBOARDING_CASE`, `MANAGED_DEVICE` (máy của một người cụ thể) qua `GET /evidence-files` (PLAN T3 `@RequireRoles('IT_ADMIN','SUPER_ADMIN')`, chỉ kiểm vai).
- Cùng một sự việc mà hai mức quyền: tệp thu hồi (chủ tác vụ) chỉ IT phụ trách đọc, còn tệp khóa tài khoản của chính người đó (chủ hồ sơ nghỉ việc) thì mọi IT đọc. Không
  có lý do nghiệp vụ cho sự lệch này.
- T3 ở `catalog` (T4) không biết người phụ trách của chủ thuộc module tầng trên ⟹ hiện không kiểm được gì ngoài vai; route cũng không kiểm chủ có tồn tại.
- **Sửa (khuyến nghị đổi mặc định D-6 trước khi code T3):** đọc theo người phụ trách của chủ, qua extension point `EvidenceReadAccess` do catalog mở, mỗi module chủ đăng ký
  (`docs/rules/module-structure.md` "module dưới mở extension point"): `ACCESS_REQUEST`/`OFFBOARDING_CASE`/`MANAGED_DEVICE` ⟹ IT phụ trách phòng của người thụ hưởng/người giữ máy (hàm khung
  có sẵn `requireActingItAdmin`, `provisioning-task-frame.service.ts:146-186`); `SUBSCRIPTION_RENEWAL`/`SUBSCRIPTION_LINE`/`LICENSE_KEY` ⟹ IT phụ trách thuê bao (`QĐ-118f`);
  `SAAS_ISSUE` ⟹ như `saasIssueGet` hiện có. Ngoài phạm vi ⟹ 404 như không tồn tại. OPEN-QUESTIONS đã tính +~2 h; đổi thứ tự: làm bản hẹp, Owner muốn rộng thì bỏ kiểm.
  Nếu Owner giữ D-6 rộng: ghi rõ đây là **ngoại lệ có chủ ý** của `QĐ-118` trong QĐ-EVf.

### H2-2 (High, current, nghiệp vụ) — D-2: đóng Request `PENDING`/dòng chưa `EXECUTING` luôn đòi tệp — vượt luật Owner và mời giấy tờ nhân sự vào kho IT

- Luật Owner (`coordinator/2026-12-03/DECISIONS.md:28`): "mọi chỗ IT Admin **ghi bằng chứng**". Đóng Request `PENDING` (chưa có tác vụ) hôm nay **không có ô bằng chứng nào**
  (`departure-cancellation.service.ts:86-101`: chỉ đòi chữ khi có tác vụ cần hủy) và IT chưa làm gì ở hãng ⟹ không có "kết quả thực tế" để chứng minh. D-2 vì vậy **mở rộng**
  luật, không chỉ áp luật.
- SPEC R1 gợi ý nội dung tệp là "**chứng từ người nghỉ/chuyển**" (§3.2 R1). IT không được thấy căn cứ nhân sự (`QĐ-87b`(4), AC-10); bắt IT tải chứng từ đó lên dẫn đến (a) IT phải xin
  giấy tờ nhân sự, (b) tệp nằm ở chủ `ACCESS_REQUEST`, theo D-6 mọi IT đọc được. Seed `request-actions.ts:531-536` (đóng từ `PENDING`) sẽ tạo đúng loại tệp này.
- Lý do 2.0 chọn "luôn đòi" là để vá M-1 (tệp bị bỏ qua). Vá M-1 rẻ hơn mà không mở rộng luật: **đòi tệp khi có tác vụ cấp cần hủy** (mọi trạng thái mở — giữ D-2 cho chuyển phòng
  và `QUEUED`), **không đòi** khi không có tác vụ (`PENDING`, dòng chưa `EXECUTING`), và gửi tệp ở ca không tác vụ ⟹ 422 `EVIDENCE_FILE_INVALID` `problem: NOT_APPLICABLE` kiểm ở
  **requests** (trong `GroupLineClosureService.close` khi `line.state !== 'EXECUTING'` và trong `DepartureCancellationService` khi `request.state !== 'EXECUTING'`) — đây đúng là
  M-1 lượt 1. Nội dung tệp R1/R2 đổi thành "ảnh thu lời mời/dừng việc ở hãng/xác nhận đã kiểm với hãng", **không** phải chứng từ nhân sự.
- Nếu Owner vẫn muốn "luôn đòi": bỏ câu "chứng từ người nghỉ/chuyển" và nói rõ IT nộp gì ở ca `PENDING`.

### L2-2. Cặp cột chủ chung `evidence_owner_kind` + `evidence_owner_id` — an toàn không?

Chấp nhận lệch đề xuất "cột riêng"; với cách dùng này cặp cột an toàn ngang cột riêng, vì cột riêng hiện có cũng **không FK** (`purchase_invoice_id`, `out_of_process_case_id`,
`provisioning_task_id` — `20261211000100_…:2`, `catalog.prisma:584-617`). Đã kiểm:

- **Gắn một lần, không gắn lại, không xóa:** guard `document_attachment_guard` (`20261022130000_…:22-52`) cấm xóa, cấm đổi hàng `READY`, chỉ cho `PENDING_ATTACH → READY`; danh sách cột
  "khai báo" không gồm cột chủ ⟹ set cặp cột lúc gắn được, sau đó bất biến. Không cần sửa guard.
- **Toàn vẹn tham chiếu:** đúng chủ do service gắn trong giao dịch của chủ, sau khi khóa hàng chủ (khuôn provisioning). Yêu cầu SPEC 2.0 nói rõ (hiện chỉ ngầm): mọi `attachEvidence`
  gọi **sau** khi khóa chủ trong cùng giao dịch, và `owner.id` lấy từ hàng đã khóa, không lấy từ body. Thứ tự khóa của R1/R2 (tác vụ ⟹ Request ⟹ tài liệu) đúng dòng `3c` của
  `docs/rules/database-business.md` mà PLAN 1.0 đã dẫn.
- **Chủ bị xóa:** grep `.delete(`/`DELETE FROM` trên 7 bảng chủ trong `src` chỉ ra một đường: xóa Request **nháp** (`request-draft.repo.ts:162`, `state: 'DRAFT'`) — Request nháp không
  bao giờ là chủ tệp (đóng khi nghỉ/chuyển không áp cho nháp). `managed_devices` void là cột, không xóa. **Chưa xác minh** trigger cấm xóa từng bảng; nếu có đường xóa khác, tệp mồ côi
  vẫn `READY` nhưng không route nào đọc ra (chấp nhận được).
- **CHECK:** cặp cùng null/cùng có; `owner_state` + `num_nonnulls(...) <= 1` phải gồm `evidence_owner_id` (M2 có ghi); `purpose ↔ kind` khóa bằng CHECK. Đủ. Bổ sung nhỏ: CHECK
  `evidence_owner_kind IS NULL OR purpose IN (8 mục đích mới)` để không ai gắn `CONTRACT_ATTACHMENT` vào chủ mới (nếu bảng `purpose ↔ kind` viết theo dạng "kind ⟹ purpose" thì đã phủ).
- **Index:** `(evidence_owner_kind, evidence_owner_id)` đủ cho đọc theo chủ; nếu danh sách sắp theo `attached_at` và chủ `MANAGED_DEVICE` tích lũy nhiều lần nhận, thêm `attached_at`
  vào cuối index (Nit).
- **Danh sách không chặn trên:** chủ `MANAGED_DEVICE` (H1–H7 cộng dồn qua mọi lần giao/nhận) và `SUBSCRIPTION_LINE` không có trần ⟹ T3 phải **phân trang** (`pageSize ≤ 100`),
  không dùng "`#bounded` ≤ 3 × số lần ghi" (không phải trần thật). Chốt một cách trong SPEC TC-13.

### M2-1 (Medium) — H8 dừng thu thập là việc **trong hệ thống**, không có kết quả ngoài hệ thống để chứng minh

- `StopRequestCompletionService` (`stop-request-completion.service.ts`, chú thích lớp): "The credentials stay: only the registration stops being collected from" — server thôi nhận dữ
  liệu của đăng ký; IT không làm gì trên máy. Theo chính tiêu chí D-2/D-4 của SPEC ("kết quả thực tế của việc ngoài hệ thống") H8 thuộc D-4. Ảnh "đã dừng thu thập trên máy" không
  tồn tại. **Sửa:** chuyển H8 sang §3.4 (D-4), hoặc ghi rõ cho Owner rằng tệp ở đây là hình thức. Seed `device-stops.steps.ts:17` khỏi phải tải tệp.

### M2-2 (Medium) — Bảng nới CHECK: một chỗ viết sai sẽ làm lỏng quá mức

- `managed_devices_retired_complete` hiện là `(retired_at IS NULL) = (retirement_reason IS NULL) AND (retired_at IS NULL) = (retirement_kind IS NULL)` (`20261124100100_…:113-114`).
  SPEC §6.1 ghi đích `retired_at IS NOT NULL OR retirement_reason IS NULL` — phải **giữ** vế `retirement_kind`; chỉ thay vế thứ nhất.
- `license_keys` "chưa xác minh": **đã xác minh — không có cột note**. Ghi chú nâng trần chỉ nằm trong audit `LICENSE_KEY.MAX_ACTIVATIONS_RAISED` (`license-key.service.ts:198-221`);
  bảng `license_keys` chỉ có CHECK hình dạng (`20261020260000_licensing_license_keys/migration.sql:24-28`). K1 không cần migration; bỏ dòng "chưa xác minh" và Step kiểm ở T2.
- `seat_changes_note_check` (`20261203000100_…:114-117`): vế `(source <> 'VENDOR_RECORD' AND refunded_seat_change_id IS NULL) OR note IS NOT NULL` ràng **cả** hàng có
  `refunded_seat_change_id` (giảm ghế K2) — anchor phải bỏ cả vế này, không chỉ phần `VENDOR_RECORD`. Ghi rõ đích trong SPEC.

### L2-3 (Low) — K3 mua ghế: IT có thể phải tải cùng một hóa đơn hai lần

- Hóa đơn mua ghế đã có luồng riêng (`purchaseInvoiceSubmit`, `PURCHASE_DOCUMENT`, liên kết seat purchase — mã `PURCHASE_INVOICE.SEAT_PURCHASE_REQUIRED`). K3 đòi thêm
  `SEAT_CHANGE_EVIDENCE` lúc ghi mua; một tài liệu chỉ gắn được một chủ ⟹ nếu IT dùng hóa đơn làm bằng chứng mua thì phải tải lại. Ghi rõ trong mô tả K3: tệp là xác nhận đơn hàng
  của hãng; hóa đơn vẫn đi luồng hóa đơn.

### L2-4 (Low) — Kho tệp dựng sẵn (T15): hai chỗ cần nói

- Tài khoản IT tạo **trong** một `it(...)` (sau `beforeEach`) chưa có kho ⟹ `take` không có gì để lấy. Cho `take` ném lỗi rõ ("account not pooled") và nạp kho ngay khi harness tạo
  tài khoản (đường tạo tài khoản đã async).
- Test gọi > 8 lần cho cùng tài khoản × mục đích trong một `it` (vòng lặp, test chạy đồng thời) hết kho — cho K cấu hình theo harness, lỗi hết kho nói rõ.

### L2-5 (Low) — Câu chuẩn SaaS và người báo xem tệp

- D-5 đổi khuyến nghị lượt 1 (cho người báo xem tệp). Chấp nhận được vì tệp gắn phiếu của chính người báo; cần một ca test: tệp có thể chứa ảnh trang quản trị nhìn thấy
  người khác — nhắc trong ghi chú FE "không chụp dữ liệu người khác". Không chặn code.

### L2-6 (Low) — §11.2 (c) nhóm key/ghế thiếu file

- Gọi `…/purchases` còn ở `test/integration/licensing/renewal-carry-purchase.integration-spec.ts` (18 dòng khớp), `test/integration/requests/invoice-discrepancy.integration-spec.ts` (5),
  `test/integration/usage/vendor-account-review.integration-spec.ts` (3), `my-software-http` (2) và vài file catalog — thêm vào T19 hoặc dựa CI #1. Ước lượng 22 h có thể hụt vài giờ.

### L2-7. PLAN — thứ tự và độ khả thi

- Đồ thị T1 ⟹ T2 ⟹ T3 ⟹ (T4…T14 song song) ⟹ CK-1 ⟹ T15 ⟹ CI #1 ⟹ T16–T21 ⟹ T22 ⟹ CK-3 ⟹ T23 hợp lý; 23 task, không task L.
- Expand-contract: PR2 gồm M3, nên mọi code ghi `NULL` vào cột chữ phải nằm ở Step "bật" (PR2), không ở phần chung của task (PR1) — nếu không PR1 vi phạm CHECK chưa nới. Thêm một
  câu vào Global Constraints.
- T3 phụ thuộc H2-1 (quyền đọc); T7 phụ thuộc H2-2. Hai task này chờ Owner/điều phối chốt; còn lại giao được.
- Seed (T22) khả thi; nếu nhận H2-2 thì `cancelForDeparture` (từ `PENDING`) **không** tải tệp; nếu nhận M2-1 thì `device-stops.steps.ts:17` không tải.

### Việc trước khi giao code

1. Điều phối chốt mặc định hẹp cho D-6 (H2-1) và D-2 phần "không tác vụ" (H2-2), hoặc hỏi Owner một câu gộp; sửa R1 bỏ "chứng từ người nghỉ/chuyển".
2. Sửa SPEC §6.1 theo M2-2 (giữ vế `retirement_kind`; bỏ "chưa xác minh" `license_keys`; đích `seat_changes_note_check`); quyết H8 (M2-1); TC-13 chọn phân trang.
3. Thêm câu "ghi `NULL` chỉ ở Step bật" vào PLAN; bổ sung file L2-6 vào T19.

---

## Lượt 3 — chỉ phần đổi ở SPEC/PLAN 2.1 + 2.2 và prompt code (03/12)

> Đọc: `REVIEW-APPLIED.md` (mục "Lượt 2" và "Owner chốt lần 2"), các đoạn đổi của `SPEC.md` 2.2 (§3.2 R1/R2, H, S, K; TC-8, TC-13, TC-14; §6.1 M3; EF-R1b, EF-H, EF-S2, EF-K;
> §10; §11.2), `PLAN.md` 2.2 (T3, T7, T11–T14, Global Constraints, Tự rà), `../../coordinator/2026-12-03/NEON-PROMPT-it-evidence-file.md`. Đối chiếu code/migration trên `2879dc1a5`;
> `origin/dev` hiện `2eea160c7` (+2 commit, không file nào trong phạm vi gói — đã `git diff --name-only`). Không sửa file nào ngoài mục này.

### Kết luận lượt 3

**Giao code được.** Mọi điểm lượt 2 đã đóng đúng ý. Ba chỗ D-3 mới đúng hướng, CHECK nới đúng đích. Còn **2 Medium nên sửa trước khi gửi prompt**, mỗi cái một dòng:
M3-1 (prompt trỏ tài liệu ở `origin/dev` nhưng SPEC/PLAN chỉ nằm trên nhánh `docs/specs-2026-12-03`) và M3-2 (quyền đọc tệp của máy **không còn người giữ** chưa định nghĩa, đụng
H1/H5/H8). Các Low còn lại người code tự xử lý được theo ghi chú này. Nếu không kịp sửa SPEC, thêm 2 dòng vào prompt là đủ.

### L3-1. Điểm lượt 2 — đã đóng chưa

| Điểm lượt 2 | Trạng thái | Kiểm |
| --- | --- | --- |
| H2-1 D-6 hẹp | **Đóng** | TC-13 + PLAN T3: `EvidenceReadAccess` theo khuôn `Contributions`, Super Admin luôn đọc, không contribution / `false` / chủ không tồn tại ⟹ 404; mỗi task chủ đăng ký. Trừ chỗ hở M3-2 |
| H2-2 D-2 hẹp | **Đóng** | R1/R2 chỉ đòi khi có tác vụ cấp cần hủy; `NOT_APPLICABLE` kiểm ở requests cho cả đơn lẻ lẫn dòng nhóm (R2 trong `GroupLineClosureService.close` trước mọi ghi); bỏ "chứng từ nhân sự"; seed `cancelForDeparture` không tải tệp (§10:317) |
| L2-2 cặp cột | **Đóng** | TC-14 (khóa hàng chủ, `owner.id` từ hàng khóa), CHECK `kind ⟹ purpose ∈ 8`, index thêm `attached_at`, phân trang |
| M2-1 H8 dừng thu thập | **Đóng** | Chuyển §3.4 (D-4); PLAN T12 "không đổi"; seed `device-stops` không tải |
| M2-2 migration | **Đóng** | Giữ vế `retirement_kind`; `license_keys` không migration; `seat_changes_note_check` bỏ cả vế `refunded_seat_change_id` |
| L2-3…L2-7 | **Đóng** | K3 = xác nhận đơn hàng; kho tệp nạp khi tạo tài khoản + lỗi rõ; ghi chú FE ảnh; file key/ghế thêm vào §11.2/T19; ghi `NULL` chỉ ở Step "bật" |

### L3-2. Ba chỗ D-3 mới (`deviceVoid`, `saasIssueMarkDuplicate`, `subscriptionLineSeatCorrection`)

- **CHECK nới đúng** — đối chiếu định nghĩa thật:
  - `managed_devices_void_complete` hiện `(voided_at IS NULL) = (void_reason IS NULL) AND (voided_at IS NULL) = (voided_by_app_user_id IS NULL) AND NOT (voided_at IS NOT NULL AND retired_at IS NOT NULL)`
    (`20261124100100_devices_register_lifecycle/migration.sql:115-117`); đích SPEC §6.1 chỉ đổi vế đầu, giữ hai vế sau — **đúng**. Không migration nào khác đụng `void_reason`.
  - `saas_issues_duplicate_has_original` (`20261025000000_…:66-70`): đích bỏ vế `duplicate_reason` khác rỗng, giữ `duplicate_of_id IS NOT NULL AND <> id` — **đúng**; `duplicate_reason_bounds` (`:71`)
    giữ được vì nó cho `NULL`.
  - K4 ghi qua `seatLedger.recordVendor` (`subscription-line-correction.service.ts:107-117`) ⟹ hàng `source = 'VENDOR_RECORD'` ⟹ vướng `seat_changes_note_check`; vế đã bị bỏ ở M3 (M2-2) nên
    K4 **không cần** migration thêm — SPEC ghi "đã nới" là đúng. Các CHECK khác của `seat_changes` (`20261203000100_…:103-125`) không đụng `note`.
  - DTO đáp đã nullable: `voidReason` (`registry.dto.ts:120`), `duplicateReason` (`saas-issue.dto.ts:118`); `note` của seat change nullable (`subscription-line-correction.dto.ts:45`).
- **Quyền đọc:** K4 ⟹ `SUBSCRIPTION_LINE` theo IT phụ trách thuê bao — khớp người được ghi. S2 ⟹ `SAAS_ISSUE`: tệp gắn **phiếu bị đánh dấu trùng**, người báo phiếu đó xem được
  (D-5) — xem L3-4 về ảnh chứa phiếu của người khác. `deviceVoid` ⟹ xem **M3-2**.
- **Seed `DUPLICATE`:** `saas-issues.steps.ts:121-129` (SPEC ghi `:125-128`, lệch 1–4 dòng, không sao) gọi bằng `admin` (IT) ⟹ tải `SAAS_ISSUE_EVIDENCE` cùng email được. Seed **không** gọi
  `/voids` hay `/seat-corrections` (đã grep `src/cli/seed`) ⟹ D-3 chỉ thêm việc seed ở phiếu trùng — khớp §10.
- **Test:** §11.2 (c) dòng 375 kê đủ nhóm D-3 (`seat-corrections` HTTP/integration, `device-retirement-void`, `void.service.spec.ts`, `subscription-line-correction.service.spec.ts`,
  `saas-issue.service.spec.ts`); EF-H, EF-S2, EF-K có ca D-3. Thiếu `saas-issue-handling.service.spec.ts` (đánh dấu trùng nằm ở `saas-issue-handling.service.ts:140-175`, không phải `saas-issue.service.ts`) — Low, CI sẽ bắt.

### M3-1 (Medium) — Prompt trỏ tài liệu ở `origin/dev`, nhưng SPEC/PLAN chỉ có trên nhánh `docs/specs-2026-12-03`

- `git ls-tree origin/dev docs/reviews` không có `packages/it-evidence-file-2026-12-03/` hay `coordinator/2026-12-03/`; hai thư mục chỉ nằm trên `origin/docs/specs-2026-12-03`. Prompt bảo tạo worktree code
  từ `origin/dev` và đọc "bản trên `origin/dev` hoặc worktree `specs-1203`" ⟹ trong worktree code **không có** SPEC; prompt còn bảo ghi `PROGRESS.md`/`OVERNIGHT-DECISIONS.md` vào
  `docs/reviews/packages/it-evidence-file-2026-12-03` của nhánh code — thư mục không tồn tại, và nếu tạo thì tách đôi với bản tài liệu.
- **Sửa (1 dòng):** "Đọc SPEC/PLAN/REVIEW từ `origin/docs/specs-2026-12-03` (`git show origin/docs/specs-2026-12-03:docs/reviews/packages/it-evidence-file-2026-12-03/SPEC.md`) hoặc worktree
  `D:/FPT/FALL2026/Code/specs-1203`; `PROGRESS.md` và `OVERNIGHT-DECISIONS.md` tạo mới trong nhánh code ở `docs/reviews/packages/it-evidence-file-2026-12-03`, chỉ hai file này." Thêm "đọc cả
  **Lượt 3**" ở mục Đọc trước số 4.

### M3-2 (Medium) — Quyền đọc tệp chủ `MANAGED_DEVICE` khi máy **không còn người giữ** chưa định nghĩa

- TC-13: `MANAGED_DEVICE` ⟹ "IT phụ trách phòng của **người giữ máy**". Sau H1 (trả về kho), H5 (loại), H8 `deviceVoid` (chỉ cho void máy **không** có đăng ký mở —
  `void.service.ts:44-60` `assertMayVoid`), máy không có người giữ ⟹ theo chữ SPEC chỉ Super Admin đọc; chính IT vừa nhận/hủy máy nhận 404. Tệp thiết bị phần lớn sinh đúng lúc máy rời người giữ.
- Luật ghi của thiết bị đã có câu trả lời: `judgeDeviceActor` (`devices-custody.policy.ts:67-97`, `QĐ-118i`) — có người giữ ⟹ IT phụ trách phòng người giữ; **không người giữ (trong kho)
  ⟹ mọi IT Admin**, trừ khi có chỉ định việc không phòng.
- **Sửa (1 câu ở TC-13 và T11):** contribution `MANAGED_DEVICE` dùng đúng `judgeDeviceActor` với người giữ **hiện tại** (không người giữ ⟹ mọi IT Admin, theo `QĐ-118i`). Hệ quả cần biết:
  tệp bàn giao của người giữ cũ trở thành mọi IT đọc được khi máy về kho — nhất quán với luật ghi, chấp nhận được. Thêm ca test T21: trả máy về kho ⟹ IT đã nhận đọc được tệp.

### L3-3 (Low) — `SAAS_ISSUE.REASON_REQUIRED` không được xóa toàn cục

- Bỏ đòi `reason` của S2 nghĩa là bỏ dòng `saas-issue-handling.service.ts:145` (hiện kiểm **trước** khi khóa phiếu). Mã `REASON_REQUIRED` còn dùng cho **mở lại phiếu** của người báo
  (`saas-issue.service.ts:193`, OpenAPI `saas-issues.controller.ts:240-241`) — phải giữ. Bỏ ví dụ `REASON_REQUIRED` chỉ ở route trùng (`:335-336`). TC-5 không liệt mã này (đúng); thêm một câu
  vào T13 để người code không xóa nhầm.
- Thân tin chuyển trạng thái `DUPLICATE` là `body: reason` (`saas-issue-handling.service.ts:166`). Không reason ⟹ `body NULL` — CHECK cho phép (`kind = 'TRANSITION'`, `20261025000000_…:92-95`),
  nhưng §5.4 chỉ định câu chuẩn cho `RESOLVED`. Hoặc thêm câu chuẩn cho `DUPLICATE` ("Phiếu trùng với phiếu #…; xem tệp bằng chứng"), hoặc nói rõ để trống. Người code sẽ hỏi chỗ này.

### L3-4 (Low) — Đếm route và vài nit

- Cộng theo nhóm SPEC §3.2: P 3 + R 2 + O 1 + B 3 + G 2 + H 7 + S 2 + K 4 = **24 route**, không phải 25 (31 chỗ đúng). Sửa §3.2:154 và §13 để test "mỗi route" không đi tìm route thứ 25.
- S2: ảnh bằng chứng trùng dễ chứa phiếu của **người báo khác**, mà người báo phiếu trùng xem được tệp (D-5) — ghi chú FE L2-5 đã phủ ("không chụp dữ liệu người khác"); nhắc thêm ở mô tả OpenAPI S2.
- PLAN ≈ 65 h, 23 task, không task L: hợp lý. T13 (3.5 h) gánh S1 + S2 + 2 route người báo + câu chuẩn — sát; nếu L3-3 thêm câu chuẩn `DUPLICATE` thì cộng ~0.5 h.

### L3-5. Prompt code — đủ để người khác làm không cần hỏi lại?

Đủ, sau M3-1. Đã có: thứ tự đọc, quyết định Owner tóm tắt đúng (D-1…D-6 khớp SPEC 2.2), tên nhánh chốt (đè PLAN), worktree riêng, Bước 0, TDD + assert `error.code`, không chạy full suite local, CI
theo checkpoint, seed thật ở CK-3, commit/push, không PR/merge/deploy, khi nào dừng hỏi, mẫu báo cáo theo task. Nit:
- `git -C ../it-evidence-file log …` ở mục báo cáo phụ thuộc thư mục đang đứng — ghi đường dẫn tuyệt đối `D:/FPT/FALL2026/Code/it-evidence-file`.
- Skill `/create-migration`, `be-quick-check` có trong repo (`.claude/skills/`) — nếu người nhận không dùng Claude Code, ghi đường dẫn `.claude/skills/<tên>/SKILL.md` để đọc tay.
- Nói rõ FE **ngoài phạm vi** (T23 chỉ viết ghi chú FE) để người code không mở repo FE.

### Việc trước khi gửi prompt

1. Sửa prompt theo M3-1 (nguồn tài liệu + nơi ghi `PROGRESS.md`/`OVERNIGHT-DECISIONS.md` + đọc Lượt 3).
2. Một câu TC-13/T11 theo M3-2 (máy không người giữ ⟹ `judgeDeviceActor`, `QĐ-118i`).
3. Tùy chọn: L3-3 (giữ `REASON_REQUIRED` cho mở lại; câu chuẩn `DUPLICATE`), L3-4 (24 route).
