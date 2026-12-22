# Báo cáo Kiểm định Đa góc nhìn — EGM Stage 7 (`critic_report.md`)

- **Gói mục tiêu:** `D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/TARGET-d1-so-lieu-2026-12-12.md` (SPEC 1.2 dòng `1..327`; PLAN 1.2 & PROMPT-NEON dòng `328..470`)
- **Codebase đối chiếu:** `D:/FPT/FALL2026/Code/coord-1204` (`origin/dev` `24416dd7f`) và gói dọn code chạy trước `don-code-2026-12-12/SPEC.md`
- **Reviewers (1 lượt, song song):** `egm-design` (Design Critic), `egm-codebase-details` (Codebase Details), `egm-structural` (Structural Validator), `egm-style` (Style & Precision)
- **Lưu ý xác minh:** Mọi số liệu VPS trích trong SPEC §3 (`484936e9…`, `1.000.000 / 1.013.710 / 2.013.710`, `62.005.000`, `54.996.000`, `50 Request`) đều chưa kiểm chứng độc lập trên VPS và mang trạng thái **`unverified`**.

---

## Tóm tắt tổng hợp (đã khử trùng lặp giữa 4 reviewer)

| Mức độ | Số phát hiện | Trọng tâm chính |
| --- | --- | --- |
| 🔴 **Blocker** | **10** | Race condition disjoint locks/TOCTOU ở FB-07; Trigger `access_request_lines_guard` & `access_request_line_amounts` + `NEW_SOFTWARE`/`DRAFT` ở Migration T3; `POST /department-transfers` không trả `TransferImpact` & `impactShape` dùng chung với MF-2; `GrantQueueRepo.queueOf` bỏ sót `RENEWAL`; `renewalSubmitSchema` làm chết `VD-26`; `ObjectStoragePort` thiếu hàm đọc bytes + IDOR/DoS `form-check`; `arch:check` cấm `budgets` import `data-import`; PLAN T4/T5 bỏ sót hoàn toàn `§4.7`/`§4.8` & đứt truy vết `§3`/`§8`; hợp đồng payload `details`/`form_lines`/câu `en` chưa chốt; mâu thuẫn Luật 1 vs Luật 11 trong PROMPT. |
| 🟡 **Major** | **12** | `module-layout.gate-spec.ts` trần 25 file (`budgets/budget` đang 25/25, `version` 24/25); `api-collection-registry-nested-mf3b.ts` khóa `commitmentsReleased`; timestamp migration phải `> 20261216000000`; `VersionIssuanceService` có 2 endpoint (`issueCode`/`issue`); bỏ sót caller T2 (`assessProposal`, `GroupSubmissionFactsService`, `access-request.errors.ts`, `requests-extra.ts`); bỏ sót ngoại lệ `K1` năm/`NEW_SOFTWARE`/`fixedTermPerson` cho `defaultTermMonths`; thiếu 4 file test khóa số `25` ở T1; tương tác `isK1AnnualPlan` bị gói dọn code xóa; `GET /budget-cycles/{year}/carried-over` thiếu quy tắc `costCenterId`/IDOR/sort; `user-messages` gate & `budgets` messages; lỗ hổng `MUT-13` và nhiều điểm chưa nhất quán lời văn/mã việc/VPS `unverified`. |
| 🟢 **Nit** | **6** | Thứ tự mục `§4` (`4.5→4.7→4.8→4.6`), bảng `C-n` và `VD-n` nhảy cóc; 2 tiêu đề `###` nối tiếp ở `L400–402`; sai tên interface `CarriedOverContribution` (thiếu `s`); comment lỗi thời `access-request.dto.ts:263`; lệch hash `origin/dev` đầu SPEC; văn phong thông tục và đường dẫn rút gọn trong PROMPT. |

---

## 🔴 Blocker (10)

### C7-B1. Race condition (Disjoint Locks + TOCTOU) giữa cổng FB-07 (`send` / `version-issuance`) và luồng Request năm `Y − 1` `[Design]`
- **Trích dẫn:** `TARGET` §4.8 (`L184–188`), PLAN T5 (`L380–385`), `VD-47 → VD-50` (`L274–277`).
- **Code thật:** `src/modules/budgets/version/version.service.ts:80`, `src/modules/budgets/version/issuance/version-issuance.service.ts:77-99, 113-133, 148-152`, `src/modules/budgets/budget/budget-year-lock.repo.ts:13-28`, `src/modules/requests/spend/budget-check.service.ts:108, 208-213`, `src/modules/requests/spend/budget-check.repo.ts:176-180`, `src/modules/requests/spend/spend-routing.service.ts:171-192`, `src/modules/requests/spend-approval/spend-decision.service.ts:211-242`.
- **Phân tích:**
  1. `VersionService.send` và `VersionIssuanceService.issue` chỉ khóa `yearLock.lock(tx, costCenterId, [version.year])` (năm `Y`), trong khi `BudgetCheckService.run` khóa `bindingYears = [pricing.budgetYear]` (năm `Y − 1`). Hai khóa hoàn toàn rời nhau.
  2. **TOCTOU 1:** Khi `issue` vừa đọc `pendingCarryOf(cc, Y) = 0`, `SpendRoutingService`/`BudgetCheckService` trên khóa `(cc, Y − 1)` có thể đồng thời đẩy Request có `next_year_amount_minor > 0` vào `SPEND_APPROVAL` và commit — phiên bản vẫn ban hành trót lọt.
  3. **TOCTOU 2:** Nếu `SpendDecisionService.decide(APPROVE)` vừa duyệt Request năm `Y − 1` có phần năm `Y`, cổng `PENDING_SPEND_DECISIONS` qua được nhưng `carriedOver` vừa tăng mà `issue` không kiểm lại sàn `BELOW_CARRIED_OVER`.
  4. `VersionIssuanceService.issueCode` (`lines 77-99`) chưa có kiểm `PENDING_SPEND_DECISIONS` trước khi phát mã OTP email.
- **Đề xuất lựa chọn:**
  - *Lựa chọn A:* Tại `send` và `issue`, khóa cả `[version.year - 1, version.year]` theo thứ tự tăng dần `(costCenterId ASC, year ASC)`, đảm bảo mọi đường vào/ra `SPEND_APPROVAL` ở `requests` giữ khóa `[budgetYear]` và không chạm ngược `budget_versions`; kiểm `PENDING_SPEND_DECISIONS` ở cả `issueCode` (fail-fast) lẫn `issue` (sau lock).
  - *Lựa chọn B:* Nếu không muốn khóa `Y − 1` lúc cuối năm, cần Owner chốt kiểm lại đồng thời `BELOW_CARRIED_OVER` và `PENDING_SPEND_DECISIONS` ngay trước `writer.write` và chấp nhận rủi ro cửa sổ song song.

### C7-B2. Migration T3 (`term_no_long_term`) nổ trigger `access_request_lines_guard` trên `GROUP_GRANT`, bỏ sót `access_request_line_amounts`, `NEW_SOFTWARE` (`plan_id IS NULL`) và `DRAFT` `[Design + Codebase]`
- **Trích dẫn:** `TARGET` §4.3(4) (`L145–153`), PLAN T3 (`L364–367`), `VD-27 → VD-30` (`L250–253`).
- **Code & Migration thật:** `prisma/migrations/20261024130100_requests_group_lines/migration.sql:211-214`, `prisma/migrations/20261020190100_licensing_assignments/migration.sql:50-52`, `prisma/migrations/20261024090100_requests_return_and_renewal/migration.sql:187, 198-205`, `src/modules/requests/year-start-commitments/year-start-commitments.policy.ts:81-86, 145-153`, `src/modules/requests/grant/seat-release.policy.ts:44-52, 60-71`, `src/modules/requests/repricing/request-term-ends.service.ts:30`, `src/modules/requests/repricing/renewal-boundary.service.ts:76, 102`, `src/modules/requests/grant/grant.policy.ts:56, 74, 133`.
- **Phân tích:** `[Bổ sung bằng chứng Stage 5 #5/#10]`
  1. Trigger `access_request_lines_guard` ném `55000 (access_request_lines_ended)` với **mọi** `UPDATE` khi `OLD.state IN ('NEED_REJECTED', 'SPEND_REJECTED', 'COMPLETED', 'FAILED', 'WITHDRAWN', 'DROPPED')`. SPEC yêu cầu cập nhật `access_request_lines.expected_end_date = 31/12` cho các Request nhóm đã `COMPLETED` mà quyền còn chạy ⟹ migration **chắc chắn nổ và rollback**.
  2. Với `GROUP_GRANT`, `YearStartCarriedOverService` (`keptNumberOf`, `year-start-commitments.policy.ts:149`) đọc bảng `access_request_line_amounts` (`held = false`), **không** đọc `access_requests.next_year_amount_minor`. Migration chỉ đặt `access_requests.next_year_amount_minor = 0` nên `GROUP_GRANT` cũ vẫn còn số chuyển năm!
  3. Với đề xuất phần mềm mới (`NEW_SOFTWARE`), trước khi IT gắn gói thì `access_requests.plan_id IS NULL` (kiểu cấp ở `access_request_assessments.provisioning_type` hoặc đánh giá theo `K2`). SQL join `plans` theo `plan_id` sẽ bỏ sót các `NEW_SOFTWARE` đang chờ. Đồng thời `DRAFT` có `submitted_at IS NULL` chưa được loại trừ rõ.
  4. `license_assignments` có CHECK `expected_end_date >= valid_from`; nếu tồn tại quyền `valid_from` sau `31/12` hoặc migration chạy sau `01/01`, UPDATE sẽ gãy hoặc gán sai năm. Ngoài ra `seat-release.policy.ts`, `request-term-ends.service.ts:30` và `renewal-boundary.service.ts:76, 102` đọc đồng thời `termMonths`, `expectedEndDate` và `nextYearAmountMinor` — cần kiểm tra độ tương thích sau khi đặt `next_year_amount_minor = 0`.
- **Đề xuất:** Làm rõ điều kiện SQL loại `DRAFT`, phủ `NEW_SOFTWARE`, xử lý `access_request_line_amounts` (`held = false`), guard `valid_from <= year_end`, và chốt cách xử lý trigger `access_request_lines_guard` (chỉ cập nhật dòng chưa kết thúc hay tắt/bật trigger trong transaction migration).

### C7-B3. `POST /department-transfers` KHÔNG trả `TransferImpact`; `impactShape` dùng chung với MF-2 (`DepartureImpact`) và thiếu đặc tả `snapshotBefore === null` `[Design + Codebase]`
- **Trích dẫn:** `TARGET` C-8 (`L51`), §4.1(3–4) (`L106–112`), §4.7(1–2) (`L179–182`), PLAN T4 (`L374–375`).
- **Code thật:** `src/modules/personnel/transfer/transfers.controller.ts:125-131`, `src/modules/personnel/transfer/transfer.dto.ts:86-127`, `src/modules/personnel/transfer/transfer.mapper.ts:122, 128-132`, `src/modules/personnel/impact-preview/impact-preview.dto.ts:23-85`, `src/modules/personnel/transfer-grace/transfer-snapshot.json.ts:25-31`, `src/modules/personnel/transfer-grace/transfer-impact.types.ts:9-10`.
- **Phân tích:**
  1. `POST /department-transfers` trả `transferRecordedSchema = transferDetailSchema` (chỉ có `oldRights`, `commitmentsReleased`, `snapshot`, `itHandover`), **không hề trả `TransferImpact`** (`openRequestsToCancel`, `provisioningInFlight`, `commitmentToRelease`). Chỉ `POST /department-transfers/preview` dùng `TransferImpact`.
  2. `impact-preview.dto.ts:36-85` dùng chung object `impactShape` (chứa `commitmentToRelease` và `openRequestSchema`) cho cả `departurePreviewSchema` (MF-2) và `transferPreviewSchema` (MF-3). Sửa trực tiếp `impactShape` sẽ **phá breaking contract của MF-2** trái với ghi chú C-8 (`L51`).
  3. Khi bản ghi điều chuyển chưa hiệu lực (`PENDING`) hoặc đã hủy (`snapshotBefore === null`), SPEC chưa quy định `moneyBack` trả `null` hay mảng rỗng.
  4. `transfer-snapshot.json.ts:25-31` parse `snapshot_before` bằng Zod `beforeSchema` — phải khai báo `requestsReleased` là `.optional()` để đọc được bản ghi DB cũ.
- **Đề xuất:** Tách `transferImpactShape` khỏi `departureImpactShape` trong `impact-preview.dto.ts`; chốt rõ `POST /department-transfers` dùng `transferDetailSchema` (với `moneyBack: null` khi `snapshotBefore === null`) hay mở rộng payload trả kèm `TransferImpact`/`grantStage`.

### C7-B4. `GrantQueueRepo.queueOf` bỏ sót hoàn toàn `RENEWAL` — phá vỡ cam kết "một định nghĩa" cho `grantStage` (FB-19) `[Codebase]`
- **Trích dẫn:** `TARGET` §4.7(1) (`L179–181`), `VD-45`, `VD-46` (`L271–272`).
- **Code thật:** `src/modules/requests/grant-queue/grant-queue.repo.ts:7, 108-137`, `src/modules/requests/cancellation/beneficiary-gone-scope.policy.ts:17, 71-85`.
- **Phân tích:** `GrantQueueRepo.queueOf` chỉ query `GRANT`, `SERVICE_ACCOUNT`, `GROUP_GRANT` (ánh xạ `AWAITING_EXECUTION -> WAITING`, `EXECUTING / AWAITING_IT_CLOSE -> EXECUTING`, `COMPLETED / FAILED -> DONE`) và **không gồm `RENEWAL`**. Ngược lại, `beneficiary-gone-scope.policy.ts:17, 71-85` liệt kê `RENEWAL` trong `PAID_KINDS` và coi `RENEWAL` ở `AWAITING_EXECUTION` là `hasLiveTask = true` (đưa vào `provisioningInFlight`). Nếu chỉ tách hàm từ `GrantQueueRepo`, mọi `RENEWAL` trong xem trước điều chuyển sẽ bị gán sai thành `NOT_APPROVED`.
- **Đề xuất lựa chọn:** (a) Tách hàm ánh xạ trạng thái dùng chung có xử lý rõ `RENEWAL` (`AWAITING_EXECUTION` / `EXECUTING`), hoặc (b) xác nhận với Owner xem `RENEWAL` có cần bổ sung vào hàng việc cấp quyền IT hay phân loại riêng ở `grantStage`.

### C7-B5. `renewalSubmitSchema` & `renewalTermMonthsOf` làm `VD-26` (gia hạn không gửi tháng) chết `422 VALIDATION_ERROR` `[Codebase]`
- **Trích dẫn:** `TARGET` C-4 (`L47`), §4.3(1b, 2) (`L136–139`), `VD-26` (`L249`), PLAN T2 (`L357–358`).
- **Code thật:** `src/modules/requests/renewal-request/renewal-request.dto.ts:14-33`, `src/modules/requests/renewal-request/renewal-request.policy.ts:100-111`, `src/modules/requests/renewal-request/renewal-request-writer.service.ts:70, 77, 94`.
- **Phân tích:**
  1. `renewalSubmitSchema` có `.refine((body) => (body.longTerm === undefined) !== (body.extensionMonths === undefined))` ⟹ gửi request không có cả `extensionMonths` lẫn `longTerm` bị chặn ngay `422 VALIDATION_ERROR` trước khi vào service (`VD-26` chắc chắn fail).
  2. `renewalTermMonthsOf` trả `null` với `K2`/`K5` khi không gửi `extensionMonths`, và `renewal-request-writer.service.ts:77` ghi đè `const termMonths = renewalTermMonthsOf(...)` thay vì dùng số tháng mặc định tính từ `assessed`.
  3. PLAN T2 bỏ sót hoàn toàn 3 tệp `renewal-request.*` này.
- **Đề xuất:** Cập nhật PLAN T2 và SPEC §4.3(1b, 2) để sửa `.refine(...)` của `renewalSubmitSchema` (cho phép bỏ trống cả hai, chỉ cấm gửi đồng thời `longTerm: true` và `extensionMonths`), đồng bộ `renewalTermMonthsOf` và `renewal-request-writer.service.ts` áp `defaultTermMonths(termStart)` (trừ `K1` năm giữ `12`).

### C7-B6. `POST /budget-proposals/form-check` & đọc BM-10: thiếu method đọc object trên `ObjectStoragePort`, hổng bảo mật IDOR/status của `attachmentId`, giữ DB lock khi gọi S3 và rủi ro DoS `[Design]`
- **Trích dẫn:** `TARGET` §4.4(1–4) (`L157–170`), PLAN T6 (`L387–392`), `VD-40` (`L268`).
- **Code thật:** `src/infrastructure/object-storage/object-storage.port.ts:36-50`, `src/infrastructure/object-storage/s3-compatible-object-storage.adapter.ts:23-120`, `src/modules/budgets/attachment/proposal-attachment-binder.service.ts:30-35`, `src/modules/budgets/attachment/budget-attachment-expiry.service.ts:31-34, 53-73`, `src/modules/budgets/attachment/budget-attachment-discard.service.ts:32-61`, `src/modules/budgets/proposal/proposal-sender.service.ts:61-98`, `src/modules/operating-parameters/parameter-definitions.policy.ts:270-274`.
- **Phân tích:**
  1. `ObjectStoragePort` mới chỉ có `readPrefix(key, length)` (512 byte), **chưa có** hàm đọc full bytes có giới hạn kích thước trong port, adapter S3 và fake test.
  2. SPEC §4.4(4) chỉ ghi `vai MANAGER` truyền `{ attachmentId }`, không ràng buộc kiểm tra `organizationId`, `target === 'PROPOSAL'`, `status === 'UPLOADED'`, `uploadedByEmployeeId === actor.employeeId` (như `ProposalAttachmentBinder.bind`). Nếu thiếu ⟹ **IDOR** cho phép `MANAGER` phòng A đọc BM-10 của phòng B, hoặc gửi tệp chưa upload/bị cách ly gây 500.
  3. Tải S3 + parse ExcelJS phải chạy **ngoài** transaction giữ `cycles.lockByYear` / `yearLock.lock`, đồng thời phải bắt lỗi `NoSuchKey` khi `expire`/`discard` xóa file song song và đặt trần cứng số dòng/cột (ngoài trần 20 MB uncompressed zip vì `DOCUMENT_MAX_SIZE_MB = 50 MB`).
- **Đề xuất:** Bổ sung `readObjectBytes(key, maxBytes)` vào `ObjectStoragePort` + adapter + fake; khóa chặt ownership/status ở `form-check`; thực hiện tải & parse trước transaction ghi đề xuất; đặt giới hạn dòng/cột chống sparse sheet DoS.

### C7-B7. PLAN T6 chỉ đạo `budgets/proposal/` dùng lại bộ đọc của `data-import` — chắc chắn vỡ `pnpm arch:check` `[Design + Codebase]`
- **Trích dẫn:** `TARGET` PLAN T6 (`L389`), PROMPT Luật 6 (`L441`).
- **Code thật:** `scripts/arch/tiers.cjs:8, 17-25`, `.dependency-cruiser.cjs:18-29, 74-83`, `src/modules/data-import/employee-import/preview/employee-import-xlsx.service.ts:8, 119-143`.
- **Phân tích:** `[Bổ sung bằng chứng Stage 5 #7]` Cả `budgets` và `data-import` đều ở Tier 5; luật `same-tier-budgets` (`severity: 'error'`) **cấm tuyệt đối** `budgets` import `data-import`, và `public-door-only` cấm import nội bộ `employee-import-xlsx.service.ts`.
- **Đề xuất:** Trích helper đọc `.xlsx` + `assertZipUncompressedSize` sang `src/infrastructure/spreadsheet/` để cả `data-import` và `budgets` cùng dùng mà vẫn pass `pnpm arch:check`.

### C7-B8. Đứt gãy cấu trúc SPEC 1.2 → PLAN chi tiết (T4, T5), thiếu Hiện trạng `§3` (F & FB-07) và khuyết truy vết `§8 Kiểm thử` `[Structural + Style]`
- **Trích dẫn:** `TARGET` §3 (`L58–95`), §4.2–§4.8 (`L117–188`), §6 (`L229–281`), §8 (`L312–317`), PLAN bảng (`L342–343`) vs chi tiết `T4` (`L369–376`) & `T5` (`L378–385`), PROMPT (`L404–405`).
- **Phân tích:**
  1. Bảng PLAN giao `§4.7` (`VD-45..46`) cho T4 và `§4.8` (`VD-47..50`) cho T5, nhưng phần chi tiết `#### T4` và `#### T5` (cũng như lời mở đầu PROMPT `L404–405`) **bỏ sót hoàn toàn `§4.7` và `§4.8`** (chỉ giữ danh sách file của bản 1.1).
  2. `§3. Hiện trạng` thiếu hoàn toàn mục F (FB-19) và hiện trạng luồng `send`/`version-issuance` của FB-07 (`§4.8`).
  3. `§8. Kiểm thử` bỏ sót hoàn toàn nhóm E (`VD-42..44`), thiếu tích hợp cho `VD-31..36` (nộp `POST /budget-proposals`) và `VD-19..26` (luồng service/endpoint), đồng thời thiếu `VD-n` trong `§6` cho 5 yêu cầu tường minh ở `§4`: chặn `BELOW_CARRIED_OVER` ở `version-baseline-creation` (`§4.2(1)`), `pendingCarriedOver` trên `cycle.dto.ts` (`§4.2(2)`), IT đánh giá không gửi `termMonths` (`§4.3(2)`), migration `access_request_lines.expected_end_date` (`§4.3(4)`), và Request chờ của chính năm Y không chặn (`§4.8`).
- **Đề xuất:** Bổ sung đầy đủ `§3` (F, FB-07), đồng bộ `#### T4`/`#### T5`/PROMPT với SPEC 1.2, và khép kín ma trận `§4 ↔ §6 VD-n ↔ §8`.

### C7-B9. Hợp đồng `details` của 4 mã lỗi mới, lược đồ `form_lines`/`problems[]`, câu `en` và quy tắc gom lỗi BM-10 tự mâu thuẫn `[Style + Design + Structural]`
- **Trích dẫn:** `TARGET` C-5 (`L48`), §4.3(3) (`L141–142`), §4.4(2, 4, 5) (`L159–170`), §4.8 (`L188`), §5.3 (`L211–212`), `VD-17` (`L238`), `VD-43` (`L280`).
- **Code thật:** `src/app/messages/requests-need.messages.ts:184-190`, `src/modules/budgets/budget/budget.http-errors.ts`.
- **Phân tích:** `[Mở rộng Stage 5 #6]`
  1. `§4.3(3)` ghi `(vi/en)` nhưng **thiếu câu `en`**, còn `C-5` cắt cụt bằng `…` (repo bắt buộc có `vi`, `en`, `rawEnDefaults`).
  2. `§4.4(2b–c)` (`details.rows[]`), `§4.4(4)` (`problems[]`), `§4.4(5)` (`form_lines`), `§4.8` (`details.requests[]`) chỉ mô tả khóa bằng tiếng Việt tự do, chưa chốt tên key tiếng Anh; `VD-17` và `VD-43` thiếu `code` lỗi cụ thể (trái PROMPT Luật 4).
  3. Câu `"Kiểm (theo thứ tự, gom hết lỗi rồi trả một lần)"` (`L161`) mâu thuẫn với 5 mã lỗi HTTP 422 khác nhau `(a)→(e)` (một HTTP 422 chỉ có 1 `code`).
- **Đề xuất:** Bổ sung câu `en` chuẩn cho `ACCESS_REQUEST.TERM_LONG_TERM_NOT_ALLOWED`; chốt tên field JSON cho `details.rows[]`, `details.requests[]`, `form_lines`, `problems[]`; ghi rõ `code` ở `VD-17`/`VD-43`; chọn rõ trả theo thứ tự ưu tiên pha (gom dòng trong cùng pha) hay gộp về 1 mã `PROPOSAL_FORM_INVALID` + `details.problems[]`.

### C7-B10. Mâu thuẫn thẩm quyền tự quyết trong `PROMPT-NEON` (Luật 1 vs Luật 11 vs `DECISIONS.md §3`) `[Style + Structural]`
- **Trích dẫn:** `TARGET` §4.2(2) (`L121`), PLAN T5 (`L381`), PROMPT Luật 1 (`L432`), Luật 11 (`L449–451`); `DECISIONS.md §3` (`L50`).
- **Phân tích:** `DECISIONS.md §3` chốt không để bất kỳ lựa chọn kỹ thuật/nghiệp vụ nào cho điều phối hay coder tự quyết, và PROMPT Luật 1 cấm tự đổi ngoài SPEC (phải giữ cũ + ghi `D-n cần Owner`). Tuy nhiên Luật 11 lại cho phép coder chạy qua đêm *"chọn phương án an toàn nhất khớp SPEC, ghi `OVERNIGHT-DECISIONS.md` rồi làm tiếp"*, trong khi SPEC vẫn còn điểm bỏ ngỏ như `CarriedOverContribution (hoặc một điểm mới cùng kiểu)` (`L121`).
- **Đề xuất:** Chốt dứt khoát mọi chữ `"hoặc"` trong SPEC/PLAN trước khi giao code, và thu hẹp Luật 11 chỉ áp cho chi tiết nội bộ không chạm API/schema/luật nghiệp vụ.

---

## 🟡 Major (12)

### C7-M1. Vỡ trần `MAX_FILES_PER_DIRECTORY = 25` của `module-layout.gate-spec.ts` tại `budgets/budget/` và `budgets/version/` `[Codebase]`
- **Trích dẫn:** `TARGET` PLAN T5–T6 (`L380–392`), PROMPT (`L438`).
- **Code thật:** `test/gates/module-layout.gate-spec.ts:26-35`; kiểm đếm trực tiếp: `src/modules/budgets/budget/` đang **25/25 file**, `src/modules/budgets/version/` đang **24/25 file**.
- **Phân tích & Đề xuất:** Thêm 1 file mới (kể cả `.spec.ts`) vào `budgets/budget/` hoặc ≥ 2 file vào `budgets/version/` sẽ fail `pnpm test:gates`. PLAN T5/T6 cần chỉ rõ đặt file mới vào thư mục con đúng chuẩn (vd. `budgets/cycle/`, `budgets/proposal/`, hoặc tạo `budgets/carried-over/`).

### C7-M2. `api-collection-contract.gate-spec.ts` khóa cứng `departmentTransferGet#commitmentsReleased` và PLAN T4 dẫn nhầm file test mẫu `[Codebase]`
- **Trích dẫn:** `TARGET` §4.1(4) (`L110–112`), §4.4(5) (`L170–171`), PLAN T4 (`L374–376`), PLAN T6 (`L391`).
- **Code thật:** `test/support/api-collection-registry-nested-mf3b.ts:20-32`, `test/support/api-collection-registry-events-mf3b.ts:18-28`, `src/modules/budgets/budget/budget.dto.ts:163-194`, `test/integration/personnel/transfer-impact.integration-spec.ts:132-236` (trong khi `test/flows/mf3-transfer.flow-spec.ts` có 0 kết quả cho các trường điều chuyển này).
- **Phân tích & Đề xuất:** Bỏ `commitmentsReleased` / thêm `moneyBack` và thêm `formLines` vào `proposalSummarySchema` bắt buộc cập nhật registry của `api-collection-contract.gate-spec.ts` và kiểm gate `detail-reuse`; sửa mẫu test T4 thành `transfer-impact.integration-spec.ts`.

### C7-M3. Timestamp migration phải `> 20261216000000` (vượt ngày hiện tại 13/12/2026) để qua `migration-order.gate-spec.ts` `[Codebase]`
- **Trích dẫn:** `TARGET` PLAN T3 (`L366`), PLAN T6 (`L391`), PROMPT (`L425`).
- **Code thật:** `scripts/verify/merged-migrations.txt:323` kết thúc tại `20261216000000_w8_invoice_reconciliation_snapshot`; `test/gates/migration-order.gate-spec.ts`.
- **Phân tích & Đề xuất:** Lấy timestamp theo đồng hồ ngày `2026-12-13` sẽ làm `pnpm test:gates` fail ngay. Cần ghi chú bắt buộc trong PLAN T3 & T6: chọn timestamp `> 20261216000000` (hoặc sau timestamp mới nhất của gói dọn code pha A).

### C7-M4. `VersionIssuanceService` tách 2 endpoint (`issueCode` và `issue`) — SPEC §4.8 chưa chốt chặn cổng nào `[Codebase + Design]`
- **Trích dẫn:** `TARGET` §4.8 (`L186–187`), `VD-49` (`L276`).
- **Code thật:** `src/modules/budgets/version/issuance/version-issuance.service.ts:77-146`, `version-issuance-writer.service.ts:37-68`, `test/integration/budgets/budget-pool-transfer.integration-spec.ts:146-147`.
- **Phân tích & Đề xuất:** `[Bổ sung bằng chứng Stage 5]` Nếu chỉ chặn `issue` mà không chặn `issueCode`, Finance vẫn nhận email OTP rồi mới bị 409 khi ký. Cần chốt chặn cả 2 bước (như tiền lệ `BUDGET_ADJUSTMENT`) và khai báo đủ `@ApiErrorResponses` + `openapi-example-route-codes-budgets.ts`.

### C7-M5. Bỏ sót nhiều điểm gọi T2 (`assessProposal`, `GroupSubmissionFactsService`, `access-request.errors.ts`, `requests-extra.ts`) và thiếu ngoại lệ `K1` năm / `NEW_SOFTWARE` / `fixedTermPerson` `[Design + Codebase]`
- **Trích dẫn:** `TARGET` C-4 (`L47`), §4.3(1–3) (`L134–144`), PLAN T2 (`L355–362`).
- **Code thật:** `src/core/term-limit.ts:128-142, 191-205`, `src/modules/requests/access-request/request-facts.service.ts:277-285, 328`, `src/modules/requests/group-request-submission/group-submission-facts.service.ts:120-126, 182-189`, `src/modules/requests/access-request/access-request.errors.ts:112-113`, `assessment.dto.ts:48`, `group-request.dto.ts:34`, `request-ticket.dto.ts:94`, `spend-submission.policy.ts:67`, `src/cli/seed/fixture/shared-demo-v5/requests-extra.ts:22-94`.
- **Phân tích & Đề xuất:** `[Mở rộng Stage 5 #9]`
  1. Phải ghi rõ `defaultTermMonths` **bỏ qua `K4` (giữ `null`) và `K1` năm (`referenceCommitmentMonths === 12`, giữ `12`)** để không gây lỗi `K1_ANNUAL_TERM_FIXED` vô lý.
  2. Chốt trình tự cho `NEW_SOFTWARE` (nếu sau đó IT kết luận `K4` thì `AssessmentTermFitService.fit` xóa về `null`) và `fixedTermPerson` (lưu `term_months` mặc định, cắt `expected_end_date` tại `contractEndDate`).
  3. Bổ sung vào PLAN T2 các tệp đang thiếu (`access-request.errors.ts`, `requests-extra.ts`, các DTO còn lại, `renewal-request.*`).

### C7-M6. Extension point cho `pendingCarryOf`, lệch năm `queryPending` sau 01/01, và đặc tả thiếu chuẩn của `GET /budget-cycles/{year}/carried-over` `[Design + Codebase]`
- **Trích dẫn:** `TARGET` §4.2(2–3) (`L121–130`), `VD-16`, `VD-17` (`L237–238`), PLAN T5 (`L381–385`).
- **Code thật:** `src/modules/budgets/public/budgets.extension-points.ts:14-49, 57-81`, `src/modules/requests/spend/budget-check.repo.ts:270-296`, `src/modules/requests/year-start-commitments/year-start-carried-over.service.ts:56-99`, `src/modules/requests/year-start-commitments/year-start-commitments.repo.ts:200-215`, `src/modules/budgets/cycle/budget-cycles.controller.ts:260-293`.
- **Phân tích & Đề xuất:** `[Mở rộng Stage 5 #2]`
  1. Repo đã có sẵn `PendingSpendContributions` và `CarriedOverContributions` (có `s`). Cần chốt 1 thiết kế contract rõ ràng thay vì để coder chọn.
  2. `queryPending` gộp năm cũ vào năm hiện tại bằng `GREATEST(y.year, cur.year)`, nên sau `01/01` có nguy cơ đếm trùng với `pendingCarryOf` (`budget_year = year - 1`).
  3. `GET /budget-cycles/{year}/carried-over?costCenterId=` chưa chốt `costCenterId` bắt buộc hay tùy chọn theo role, thiếu thứ tự sắp xếp cố định cho phân trang, cần kiểm `403` trước `404` cho `MANAGER` (chống IDOR enumeration UUID), và cần đẩy lọc `costCenterId` xuống query thay vì quét toàn bộ tổ chức theo batch 100 dòng mỗi lần đổi trang.

### C7-M7. BM-10 (`§4.4`): chưa chốt tiêu chí nhận diện tệp BM-10, sheet đọc, layout cột tổng `A`/`F`, và hàm đếm headcount qua `OrganizationReadApi` `[Design + Codebase]`
- **Trích dẫn:** `TARGET` C-10 (`L52`), §4.4(1, 2, 2b, 5) (`L157–171`), PLAN T6 (`L389–392`).
- **Code thật:** `src/modules/policies/import-template/import-template.service.ts:72-100, 128-139`, `src/modules/budgets/proposal/budget-proposal-template.policy.ts:10-18, 66, 69-77, 96`, `budget-proposal-template.policy.spec.ts:12, 41-63`, `src/modules/organization/public/organization-read.api.ts:367-384`, `src/modules/budgets/budget/budget-facts.service.ts:151-157`.
- **Phân tích & Đề xuất:** `[Mở rộng Stage 5 #5]`
  1. Chốt cách phân biệt tệp BM-10 với tệp `.xlsx` phụ lục trong 1–10 tệp đính kèm (`PROPOSAL_ATTACHMENTS_MAX = 10`) và chốt đọc đúng sheet `'BM-10'` (mẫu sinh 2 sheet `'BM-10'` & `'Hướng dẫn'`; `totalLabel` nằm ở cột `A`, công thức `SUM` ở cột `F`).
  2. `budgets` không sở hữu bảng nhân sự (`architecture-boundaries.gate-spec.ts:201-202`), cần gọi `OrganizationReadApi.getDepartmentMemberIds(departmentId, onDate, tx)` 1 lần (không N+1 theo dòng) và làm rõ phạm vi phòng của Cost Center.

### C7-M8. PLAN T1 bỏ sót 4 tệp test khóa số `25` (`SHARED_POOL_RESERVE_CAP_PERCENT`), và nhầm mục tiêu của `parameter-definitions.policy.spec.ts` `[Codebase]`
- **Trích dẫn:** `TARGET` §4.5 (`L175`), PLAN T1 (`L350–351`).
- **Code thật:** 5 file thật đang khóa `25` gồm: `test/integration/budgets/budget-cycle-reserve-share.integration-spec.ts:12, 43`, `test/integration/operating-parameters/operating-parameters-http.integration-spec.ts:225-231`, `src/modules/budgets/cycle/cycle-reserve.service.spec.ts:13`, `src/modules/budgets/cycle/cycle.policy.spec.ts:60, 65`, `src/modules/budgets/cycle/cycle.service.spec.ts:92`. Trong khi `parameter-definitions.policy.spec.ts:57, 103` chỉ test `25` cho `FORECAST_ERROR_THRESHOLD_PERCENT` và `DOCUMENT_MAX_SIZE_MB`.
- **Đề xuất:** Cập nhật danh sách file test chính xác ở PLAN T1 (và lưu ý kiểm seed nếu `DECISIONS.md D12-5` có nhắc seed).

### C7-M9. Tương tác với gói dọn code Pha A (`don-code-2026-12-12/SPEC.md`) và `user-messages` / OpenAPI gates `[Codebase]`
- **Trích dẫn:** `TARGET` §5.3 (`L211–212`), PLAN T5–T6 (`L380, 392`), PROMPT (`L417–419, 444`).
- **Code thật:** `src/modules/requests/access-request/access-request.policy.ts:254` (`isK1AnnualPlan` bị X-9 xóa), `src/app/messages/app-user-messages.ts:12-20`, `test/support/user-messages-scope.ts`, `test/support/openapi-example-route-codes-budgets.ts`, `src/modules/budgets/budget/budget.http-errors.ts`.
- **Phân tích & Đề xuất:**
  1. Cảnh báo coder không gọi `isK1AnnualPlan` (bị gói dọn code X-9 xóa), dùng trực tiếp `provisioningType === 'K1' && referenceCommitmentMonths === 12` như `RequestFactsService`.
  2. `app-user-messages.ts` hiện chưa có `budgets.messages.ts` và `USER_MESSAGE_SCOPE_OPERATIONS` chưa phủ route `budgets`; cần chốt trong PLAN T5/T6 việc thêm `budgets.messages.ts` + khai đủ `openapi-example-route-codes-budgets.ts` + `@ApiErrorResponses` (kể cả `version-issuance.controller.ts` và `budget-proposals.controller.ts`).

### C7-M10. Lỗ hổng `MUT-13` (có thể sống sót) và thiếu `MUT-n` cho các nhánh quan trọng `[Structural]`
- **Trích dẫn:** `TARGET` §6 `VD-26` (`L249`), §7 `MUT-13` (`L299`).
- **Phân tích & Đề xuất:** `VD-26` không cố định ngày giả lập (`today`); nếu chạy trong tháng 01/2027 thì `MUT-13` ("ngày bắt đầu = hôm nay") cũng ra `12` và **sống sót** — phải cố định `today` trong `VD-26` là tháng 12/2026 (vd. `15/12/2026`). Đồng thời bổ sung `MUT-n` cho `termRuleOf` nhánh `K5`, nhánh `AWAITING_SPEND_SUBMISSION + USES_RESERVE` của `pendingCarryOf`, `version-baseline-creation`, và nhánh không chặn Request cùng năm Y ở `§4.8`.

### C7-M11. Các tuyên bố khẳng định tuyệt đối thiếu hiệu chuẩn, số liệu VPS `unverified`, và mơ hồ câu chữ thời hạn `[Style]`
- **Trích dẫn:** `TARGET` `L7`, `§3` (`L69–95`), `§4.1(1, 5)` (`L102–103, 113`), `§4.2(3)` (`L129`), `§4.3(2, 4)` (`L137, 148–151`), `§5.1` (`L201`), `VD-1` (`L221`).
- **Phân tích & Đề xuất:**
  1. Các số liệu VPS (`484936e9…`, `62.005.000`, `54.996.000`, `50 Request`) phải gắn nhãn **`unverified`** và tách khỏi chân lý kiểm thử (ở `VD-1` bỏ cụm *"đúng các số VPS"*).
  2. Hiệu chuẩn các khẳng định quá tuyệt đối: *"ba dòng bằng nhau từng đồng"* (`§4.1(5)` vs dòng nhóm), *"tổng = carriedOverNextYear"* (`§4.2(3)`), *"Không đổi: kiểm ngân sách Request; quyền đọc các route có sẵn"* (`§5.1` -> đổi thành "phân quyền truy cập"), tham số `tx` ở hàm đọc `previewReleaseForTransfer(tx, input)` (`§4.1(1)`).
  3. Chốt định nghĩa tường minh cho *"năm tài chính hiện hành"* trong SQL migration `§4.3(4)` (theo `CURRENT_DATE` múi giờ tổ chức lúc chạy) và khớp diễn đạt *"số tháng còn lại tới hết năm tài chính"* với công thức tháng tròn.

### C7-M12. Bất nhất mã việc, tham chiếu `DECISIONS.md`, ngôn ngữ OpenAPI và quy chuẩn PROMPT Luật 12/15 `[Structural + Style]`
- **Trích dẫn:** `TARGET` `L3, L5, L16, L19, L35, L113, L124–125, L152, L321, L325, L402, L409–410, L433–440, L452, L455–456, L468`.
- **Phân tích & Đề xuất:**
  1. Đổi toàn bộ mã cũ `T-01..T-04`, `T-04b`, `T-04c` sang chuẩn `FB-xx` (`DECISIONS.md D12-24`); bổ sung `D12-11 → D12-23` vào header `L5`, `§1` hàng B và `§10`; giải thích rõ vì sao `§4.3(4)` ("Không đụng cam kết năm nay") khác chữ `D12-3b` ("tính lại tổng tiền theo số tháng đó").
  2. Bổ sung câu mô tả tiếng Anh chuẩn OpenAPI cho `pendingCarriedOver` (`L124–125`) và cập nhật mô tả `budget-proposals.controller.ts:101, 160` (`"there are no lines"`); tách rõ mã nội bộ (`QĐ-`, `D12-`, `C-`, `ADR-`) khỏi nội dung đưa vào OpenAPI theo Luật 15.
  3. Thống nhất tiền tố mã lỗi (`ACCESS_REQUEST.TERM_LONG_TERM_NOT_ALLOWED`, `BUDGET.PROPOSAL_FORM_*`, `BUDGET.BELOW_CARRIED_OVER`, `BUDGET.PENDING_SPEND_DECISIONS`), thêm `PROMPT 1.2` vào tiêu đề `L402` (Luật 12), bổ sung `§4.7(1)` vào Luật 2, test `commitmentToRelease`/`commitmentsReleased` vào Luật 5, và `termRuleOf` vào mục Báo cáo `L468`.

---

## 🟢 Nit (6)

1. **Đảo thứ tự đánh số mục & bảng:** `§4.5 → 4.7 → 4.8 → 4.6` (`L173–195`); `§5.2` chèn `F` giữa `B` và `C` (`L205–207`); `§2.2` đẩy `C-9` sau `C-13` (`L56`); `§6` đặt `VD-26a` trước `VD-26` (`L248–249`) và `VD-45..50` trước `VD-42..44` (`L270–281`).
2. **Tiêu đề rỗng & đánh số tiểu mục:** Hai tiêu đề `###` nối tiếp ở `L400–402`; `§4.3` dùng `1b.`, `§4.4` dùng `2b.`; đường dẫn rút gọn `…/d1-so-lieu-2026-12-12/PLAN.md` ở `L411`.
3. **Sai tên interface ở `TARGET:121`:** Viết `CarriedOverContribution` thay vì `CarriedOverContributions` (`src/modules/budgets/public/budgets.extension-points.ts:57`).
4. **Comment lỗi thời có sẵn trong codebase:** `src/modules/requests/access-request/access-request.dto.ts:263` còn câu cũ trước `QĐ-104a` — nên dọn luôn trong T2.
5. **Hash `origin/dev` đầu SPEC:** `TARGET:7` ghi `cd7b42952` trong khi `coord-1204` hiện ở `24416dd7f` (cập nhật khi chốt SPEC 1.3).
6. **Văn phong thông tục & đồng nhất thuật ngữ:** Thay `"chữ AI"`, `"số gõ tay"`, `"Phải chết bởi"`, `Chấp nhận (ghi để không ai "sửa")`, và đồng nhất tên luồng `"Request tiếp tục sử dụng"` / `RENEWAL` / `"route gia hạn"`.
