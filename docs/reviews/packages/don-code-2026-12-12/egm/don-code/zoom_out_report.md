# Stage 5 — Initial Zoom Out Review — Gói A (don-code-2026-12-12)

Target: `TARGET-don-code-2026-12-12.md` (SPEC 2.0 + PLAN 2.0 + PROMPT pha A + PROMPT pha B). Reviewers: `egm-inventive-catalyst` (REVIEW), `egm-zoom-out`.

## A. Inventive Catalyst (REVIEW)

### F1. Major — "dữ liệu thật" ở pha B bỏ sót 6 cột boolean ⟹ migration pha B chắc chắn tự chặn
- Phạm vi: §4.4, PROMPT-NEON-PHA-B mục 1, VD-16, D12-41.
- Pha B từ chối khi "giá trị không null — trừ `override_years = '{}'` và `announced_at`". Còn 6 cột §4.3 là `Boolean NOT NULL @default(false)`: `applications.comm_person_to_person_messaging`, `.comm_calls_or_meetings`, `.comm_mailbox` (`prisma/models/catalog.prisma:152-154`); `access_requests.many_paid_software` (`requests.prisma:167`); `access_request_lines.many_paid_software` (`requests.prisma:403`); `access_request_steps.no_independent_review` (`requests.prisma:479`). Mọi dòng khác null ⟹ `P0001` chắc chắn.
- Đề xuất: bảng vị từ theo cột `(table, column, predicate)`: nullable `IS NOT NULL`; boolean mặc định false `IS TRUE`; `override_years` `cardinality > 0`; `announced_at` không vị từ. Thêm VD-16b. Sửa D12-41 đủ 8 cột có mặc định.
- Hệ quả phụ: `true` còn sót là dữ liệu lịch sử — Owner quyết.

### F2. Major — "tự từ chối an toàn" (`P0001`) khóa cả pipeline deploy; coder không thấy trước
- CI chạy DB rỗng, prompt cấm integration/Docker trên máy ⟹ điều kiện dừng "migration gặp dữ liệu thật" chỉ lộ khi deploy VPS. `P0001` trong `prisma migrate deploy` để lại migration thất bại; `docs/guides/containers.md:635` `MIGRATION_FAILED` "every later deploy is refused" ⟹ khóa cả deploy Đợt 1.
- Đề xuất: đưa vị từ vào `pnpm ops:preflight` (blocker chỉ đọc, exit 2, không chạm `_prisma_migrations` — containers.md:620-646); giữ `P0001` làm lớp dự phòng (containers.md:479); điều phối chạy cùng vị từ chỉ đọc trên VPS trước merge; điều kiện "bản đang chạy ≥ pha A" của pha B để preflight tự kiểm.

### F3. Major — danh sách giữ và xóa chồng nhau: `HANDOVER_CONFIRMATION_*` (giữ, §2) vs `handover_duties` + 3 enum (xóa, §4.1)
- Đối tượng của hai loại thông báo giữ là `HandoverDuty` (`notification-target.policy.ts:248`, model `licensing.prisma:421-465`). `QĐ-110g` đã bỏ bước xác nhận bàn giao (project-decisions.md:2166 "❌ Không làm").
- Đề xuất: quyết một chiều trước khi giao — theo QĐ-110g xóa hai loại thông báo cùng `handover_duties` (giữ alias `HandoverDuty → HANDOVER_DUTY` cho thông báo cũ), hoặc rút `handover_duties` khỏi §4.1.

### F4. Major — X-14 ngầm yêu cầu xóa dữ liệu ("+ dòng giá trị đã lưu… nếu bảng tham số giữ theo khóa")
- `parameter_values` giữ theo khóa, bất biến "Rows are only ever added and closed" (`operating-parameters.prisma:1-2`); trái LUẬT CỨNG 6. Không cần: `parameter-definitions.policy.ts:483` đã bỏ qua khóa không định nghĩa.
- Đề xuất: bỏ mệnh đề; chỉ xóa định nghĩa trong code; ghi chú không tái dùng khóa.

### F5. Nit — §4.3 "không migration, drift xanh" chưa xét 3 cột khóa ngoại có trường quan hệ
- `published_by_employee_id`, `applications.business_owner_employee_id`, `proposed_business_owner_employee_id` (quan hệ `budgets.prisma:605`, `catalog.prisma:170`, `requests.prisma:636`; ngược trên Employee `organization.prisma:357,407,414`). Đề xuất: `@ignore` cả trường quan hệ hai phía, giữ FK tới pha B.

### F6. Nit — `department_transfers.from_job_title_name`/`.to_job_title_name` đã `@ignore` sẵn ("history only", `personnel.prisma:24-26`); 2 cột cùng mẫu khác được giữ (`organization.prisma:443-444`, `personnel.prisma:129-130`) ⟹ xử lý nhất quán theo một quyết định Owner.

### F7. Nit — migration tạo lại enum (§4.2) lấy `ACCESS EXCLUSIVE` khi image cũ còn chạy; repo yêu cầu "quiet window" + `lock_timeout` (containers.md:479-484). Đề xuất thêm `SET lock_timeout`, ghi cửa sổ deploy vào PR.

### F8. Nit — X-6/X-7 (body/query strict) ⟹ FE còn gửi `debt`/`loginEmail` nhận 422 ngay khi BE deploy; §7 không định thứ tự BE/FE. Đề xuất ghi điều kiện kiểm FE trước deploy.

Giới hạn reviewer: không truy cập VPS; checkout có thể khác `751414312`; F5 cần kiểm `prisma:validate`.

## B. Zoom Out

Kết luận reviewer: không Blocker, 8 Major nên sửa trước khi giao Neon. Mục tiêu đúng gốc (BUG-11); tái dùng quy ước repo tốt (`P0001`, không `down`, mẫu "N ngừng đọc → N+1 xóa" `docs/guides/containers.md:588-604`, `@ignore` đã dùng ở `personnel.prisma:25-36`); mục xóa khớp BRD §5.14 "Mã đã bỏ" (dòng 1601-1627).

### M-1. Major — migration bỏ giá trị enum `AccessRequestState`: rủi ro cao, lợi ích gần 0, VD-13 không dựng được
- DB đã niêm phong: `prisma/migrations/20261109141000_finance_review_retired/migration.sql:30-32` `CHECK ("state" NOT IN ('AWAITING_FINANCE_REVIEW', 'AWAITING_BUDGET'))` ⟹ VD-13 ("DB có 1 `access_requests` ở `AWAITING_BUDGET`… ⟹ `P0001`") không chèn được dữ liệu.
- Làm lại kiểu enum phải gỡ/tạo lại CHECK đó + partial index theo `state` (vd `access_requests_spend_queue_idx … WHERE "state" = 'AWAITING_SPEND_SUBMISSION'`, `20261024120000_requests_step_sla_clock/migration.sql:34-36`). `OffboardingRoleFlag` mảng default `[]` (`personnel.prisma:356`), `ApprovalDeciderRole` 2 bảng.
- Đề xuất: chỉ xóa phần TS của X-12; giữ giá trị enum DB; bỏ VD-13. Nếu Owner vẫn muốn xóa: sửa VD-13 dựng được, liệt kê đối tượng phụ thuộc phải tạo lại.

### M-2. Major — chưa tính test bị ảnh hưởng; CI chỉ chạy sau commit cuối
- 35 tệp `test/` nhắc bảng sắp xóa, có test của hành vi còn chạy: `test/integration/licensing/handover-removed.integration-spec.ts:38` (`count('handover_duties')`), `subscription-renewal-vendor-admins.integration-spec.ts:22,101` (`DELETE FROM plan_workspace_admins`), `my-requests-read.integration-spec.ts:30,35`. Đụng LUẬT CỨNG 3; Neon không chạy integration trên máy ⟹ chỉ lộ ở CI cuối; PR nằm trên đường găng của Đợt 1.
- Đề xuất: luật rõ cho nhóm test này (chỉ dùng bảng xóa trong setup/đếm ⟹ sửa setup; chỉ khóa bảng cũ ⟹ xóa); CI ở mốc (sau R9, sau R10/R11/R12); hoặc tách A1 (code R1-R9) / A2 (DB R10-R12).

### M-3. Major — tiêu chí xóa `TEST-ONLY` có thể xóa test của logic tiền đang chạy
- `runningUncommittedByCostCenter` = lớp bọc `return runningUncommittedWithFlagsByCostCenter(input).totals;` (`running-uncommitted.policy.ts:236-238`), 4 tệp spec gọi (W3-08); `RunningUncommittedReader` ở API public (`budgets-read.api.ts:11`).
- Đề xuất: mặc định giữ 29 mục `TEST-ONLY`; chỉ xóa khi logic bên trong cũng không còn luồng gọi; hoặc chuyển test sang hàm sống trước.

### M-4. Major — giữ 2 thông báo `HANDOVER_*` khi xóa chính bảng của luồng (trùng Catalyst F3)
- BRD dòng 1607 ("Bước xác nhận bàn giao dữ liệu … bỏ theo `QĐ-110g`"), dòng 2166 ("❌ Không làm"). Đề xuất Owner chốt lại D12-26 cho 2 loại `HANDOVER_*` ⟹ X-1.

### M-5. Major — X-8 `RE_EXECUTION`: chỉ xóa TS, DB giữ, chưa kiểm dữ liệu, "Contract FE đổi: Không" sai
- `REVOCATION_SOURCES` (`licensing.types.ts:287-306`) dùng trong `z.enum` phản hồi `provisioning.dto.ts:155`, `offboarding.dto.ts:258` ⟹ `openapi.json` đổi. Enum DB `RevocationSource` còn `RE_EXECUTION` (`licensing.prisma:242`). Dòng cũ có giá trị này ⟹ kiểm schema phản hồi lỗi. `revocation.policy.spec.ts:46` `toHaveLength(15)` phải sửa.
- Đề xuất: đưa `RE_EXECUTION` vào §4.2 kèm `P0001`, hoặc giữ cả hai; sửa cột contract.

### M-6. Major — xóa tham số BRD/QĐ còn ghi là yêu cầu, không kèm đồng bộ Docs
- BRD dòng 550, 1150, 1316 (`FR-2.5`, `QĐ-62j`, `QĐ-121f`); `project-decisions.md:453` `QĐ-62j` còn hiệu lực; `FR-8.2` (BRD 1310) còn "ngưỡng N phút", "sai số cổng kiểm chứng dự báo". Đề xuất thêm vào §7: QĐ mới thay `QĐ-62j`/`QĐ-121f`, sửa `FR-2.5`, `FR-8.2`, đóng SD-19.

### M-7. Major — danh sách cột chết không nhất quán; pha B dễ tự chặn (trùng Catalyst F6)
- `department_transfers.from/to_job_title_name` đã `@ignore` sẵn (`personnel.prisma:24-26`); `employee_placements.job_title_name` (`organization.prisma:443-444`) và 5 cột `self_executed @ignore` (`personnel.prisma:36,216,251,351,392`) không có trong danh sách. Pha B một migration ⟹ một cột có dữ liệu chặn cả pha.
- Đề xuất: một luật cho mọi cột "history only"; cột đã `@ignore` từ release trước có thể drop ngay ở pha A; mỗi bảng một khối kiểm riêng.

### M-8. Major — con số DB chưa kiểm được; INVENTORY thiếu bằng chứng tầng DB
- §4.1 "0 dòng", D12-41 (11 / 26 dòng) — UNVERIFIED với reviewer; INVENTORY chỉ một dòng Q8; D12-35 "~17 giá trị enum" vs §4.2 ~6. X-2, X-8 không có lớp chặn.
- Đề xuất: đính kèm bảng bằng chứng Q8; đối soát ~17; thêm số dòng `RE_EXECUTION`.

### Nit
- N-1: "ADR/quy ước có thể yêu cầu route nghỉ trả `410`" là suy đoán — không có quy ước 410 trong `docs/rules/`; chốt ở SPEC.
- N-2: X-9 còn "ngoài vùng Đợt 1" trái §1 (D12-39); header ghi "kiểm kê 0.3" (INVENTORY 0.4).
- N-3: thiếu kiểu `BudgetLineType` (chỉ hai bảng dòng ngân sách dùng — `budgets.prisma:27,128,232`) trong cột enum của migration budgets §4.1.
- N-4: `src/modules/{budgets,catalog,licensing,personnel,requests}/README.md`, `test/support/README.md:152` còn liệt kê bảng xóa.
- N-5: pha B làm gãy `test/support/transfer-harness.ts:177` (`ORDER BY announced_at`).
- N-6: pha B giá trị thấp (D12-42 bảo vệ là kết thúc) — ghi "tùy chọn nếu còn thời gian"; Owner đã quyết D12-40.

### Đã đối chiếu, không vấn đề
§2 khớp D12-9/D12-10; X-6 khớp `QĐ-121m`; X-7 khớp `QĐ-114c`; số dòng code trích khớp code hiện tại; không mã sản phẩm `src` tham chiếu cột §4.3 (chỉ test).

## C. Elephant — kiểm VPS chỉ đọc (13/12/2026, điều phối, không phải Goldfish)

| Claim | VPS 13/12 | Kết luận |
| --- | --- | --- |
| 14 bảng §4.1 = 0 dòng | Cả 14 = 0 dòng, đều tồn tại | Đúng |
| Không khóa ngoại ngoài nhóm trỏ vào bảng xóa | **Có 1**: `applications.applications_retirement_confirmation_id_fkey` → `application_retirement_confirmations` | **SPEC thiếu**: cột `applications.retirement_confirmation_id` (0 dòng khác null) còn được code ghi (`catalog-entry/application.repo.ts:193` `retirementConfirmationId: input.confirmationId`, luôn `null` từ `application-retirement.service.ts:100`) và đọc (`application-retirement.repo.ts:22`); quan hệ Prisma `catalog.prisma:162,175,176`, `organization.prisma:378`; `CHECK` trên `applications` nhắc cột (`20261020240000_catalog_application_retirement/migration.sql:40`) + trigger `application_retirement_confirmation_reject_change`. Không có trong §4.3 |
| Giá trị enum chết không có dòng | `AccessRequestState` 2 giá trị: 0; `ApprovalDeciderRole.FALLBACK_APPROVER`: 0 (2 bảng); `OffboardingRoleFlag` 2 giá trị: 0 | Đúng. Kiểu `ApprovalDeciderRole` còn `CONFLICT_SUBSTITUTE` — SPEC không nói (cần kiểm sống/chết) |
| `PaymentFrequency` chỉ `access_request_assessments.payment_frequency` dùng | Đúng (1 cột) | Đúng |
| Cột §4.3 không dữ liệu thật | Mọi cột nullable: 0 khác null. 6 cột boolean `NOT NULL DEFAULT false`: mọi dòng = `false` (apps 10, ar 64, arl 6, steps 98), **0 dòng `true`**. `override_years` 26 dòng đều `{}`. `announced_at` 13 dòng (D12-41 ghi 11) | Dữ liệu an toàn để xóa; **luật pha B "không null" sẽ chặn** 6 cột boolean (xác nhận Catalyst F1). Số `announced_at` đã tăng 11 ⟹ 13 |
| `department_transfers.from/to_job_title_name` | 0 khác null | Xóa được (không chặn pha B) |
| View phụ thuộc | 0 view trong `public` | — |
