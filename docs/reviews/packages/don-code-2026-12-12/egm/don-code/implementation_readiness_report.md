# Stage 9 — Implementation Readiness — Gói A (don-code-2026-12-12), DetailedRange L207–310

Reviewers (Sonnet, single pass): `egm-implementation-readiness` + `egm-codebase-details` (standard `implementation-readiness-standard`), `egm-style`.

## A. Implementation Readiness

**Đã xác minh tồn tại:** script `prisma:validate`, `typecheck`, `lint`, `arch:check`, `rules:check`, `test:gates`, `openapi:export`, `db:migrate:dev`, `check`, `test:http`, `test:integration`, `test:e2e`; workflow `ci.yml` (`workflow_dispatch`), `nightly.yml` (input `ref`, mặc định `dev`); `.claude/skills/be-quick-check`, `.claude/skills/create-migration`, `.claude/agents/prisma-migration-reviewer.md`; `containers.md:588` mục "Releasing the removal of the approval roles…"; mẫu `test/integration/**/*-migration.integration-spec.ts` (vd `requests/finance-review-retired-migration`, `identity-access/drop-otp-tables-migration`); các đường dẫn nguồn lấy mẫu đúng. Plugin `superpowers:*`, `agent-skills:*` chưa kiểm được trong phiên Neon.

### Blocker
1. **Lệnh nightly không ghi; tham số dễ sai.** Luật 8 "nightly với SHA đủ 40 ký tự". `nightly.yml:52` `ref: ${{ inputs.ref || 'dev' }}` ⟹ lệnh đúng `gh workflow run nightly.yml --ref chore/don-code -f ref=<SHA 40 ký tự của HEAD>`; quên `-f ref=` ⟹ chạy trên `dev`, **xanh giả**. Không nói `git rev-parse HEAD`, `gh run watch`, `gh run view --log-failed`. `quy-trinh-code-ai.md:92` chỉ có `ci.yml`.
2. **Không quy trình khi CI/nightly đỏ:** đỏ do logic / test cũ chạm bảng xóa / hạ tầng; số vòng sửa; dừng hay `D-n`. `quy-trinh-code-ai.md` mục 7 (`FIX-TEST-<làn>.md`) có quy tắc nhưng prompt không dẫn. Đêm đầu nhiều khả năng đỏ ở shard integration (M-2).
3. **Vị trí tệp báo cáo / checkout mâu thuẫn:** đọc SPEC ở `coord-1204`, cấm sửa `coord-1204`, code ở checkout khác; `PROGRESS.md` "trên nhánh của bạn" — thư mục `docs/reviews/packages/...` có trên `origin/dev`? đường dẫn checkout Neon? `OVERNIGHT-DECISIONS.md` ở đâu? có commit không?
4. **Hai điều kiện dừng mâu thuẫn:** luật 6 "dừng mục đó, ghi `D-n`" vs luật 10 "Chỉ dừng khi: … migration gặp dữ liệu thật". Định nghĩa STOP-SESSION vs SKIP-ITEM+`D-n`, gán từng tình huống (xác nhận M3).

### Major
5. Thiếu `pnpm prisma:generate` ở R10, R11, R12 ⟹ `typecheck` trên client cũ, VD-15 pass giả (`create-migration` có bước này).
6. Không cột "Xong khi" mỗi task; R9 "—"; R10/R11 test migration chỉ chạy được trên CI — phải nói rõ "viết trên máy, chạy ở CI R13".
7. Đặt tên migration `YYYYMMDDHHMMSS_<snake>` lớn hơn dòng cuối `scripts/verify/merged-migrations.txt` (gate `test/gates/migration-order.gate-spec.ts`); ai thêm dòng `merged-migrations.txt` (Owner khi merge); thứ tự R10 trước R11 phải thành ràng buộc.
8. Skill `create-migration` (`disable-model-invocation: true`) bảo dùng `pnpm db:migrate:dev` và `prisma migrate diff` — trái prompt "viết SQL tay, không `db:migrate:dev`" ⟹ ghi prompt ưu tiên hơn skill.
9. "`pnpm lint` (tệp đã sửa)" không có thật — `lint` = `eslint "{src,test,scripts}/**/*.ts"` toàn repo; đúng: `pnpm exec eslint <file…>` (`quy-trinh-code-ai.md:78`). Sai ở cả SPEC §6 và pha B.
10. Không rõ bộ kiểm sau mỗi task và task nào sinh `openapi.json` (task đổi contract: R2–R6, R8); hook chặn sửa tay `openapi.json` (`.claude/hooks/block-generated.mjs:21`).
11. X-4 phụ thuộc gate nhưng R4 không có điểm kiểm: "chạy `pnpm test:gates` sau khi xóa route; đỏ do route ⟹ khôi phục route, ghi `D-n`, làm tiếp R5"; liệt kê tệp (`budget-adjustment-decision.service.ts` + spec, `budget-adjustment.controller.ts`, `test/support/openapi-example-*`).

### Nit
12. `agent-skills:deprecation-and-migration`, `agent-skills:code-simplification` không trong repo — "nếu không có, bỏ qua"; skill deprecation dễ kéo sai hướng luật 1.
13. Luật 12 SOLID không có hành động trong gói xóa.
14. Định dạng `D-n` cố định (tên, tệp, lý do) trong `PROGRESS.md`; `TEST-ONLY` vẫn là phán đoán (xác nhận M-3/M10).
15. X-1 cần lệnh grep chuẩn (`rg -n "<TÊN>" src test`).
16. Pha B: không mẫu `PROGRESS-PHA-B.md`, không tiêu chí xong; coder không kiểm chứng được "đã deploy" ⟹ Owner tự chuyển prompt.
17. Pha B thiếu `prisma:generate`; ghi rõ không cần `openapi:export`.

**Kết luận reviewer:** chưa sẵn sàng giao chạy qua đêm. Lệnh có thật; rủi ro ở những chỗ "không ghi gì".

## B. Style (plan + prompt)

### Blocker
1. Luật 8 nightly (trùng A-1): thiếu lệnh/tên workflow, "SHA đủ 40 ký tự" của gì; câu ghép không động từ.
2. Luật 10 vs luật 1, 5, 6: "dừng" ba nghĩa; chữ "Chỉ" vô hiệu luật 6; không nói báo ai, làm tiếp task nào (trùng A-4).
3. Dòng 215 chuỗi "xóa ⟹ tự đọc diff ⟹ kiểm nhanh ⟹ commit" không có bước viết test VD; luật 5 "Mỗi `VD-n` thành ≥ 1 test" không nói task/thời điểm; không lệnh chạy test VD trên máy; pha B "VD-16 trước" (TDD) vs pha A không thứ tự.

### Major
4. Luật 3, 4 từ chủ quan ("chắc là luật cũ còn sót", "luật hiện hành không cần") ⟹ tiêu chí grep + mặc định giữ.
5. Luật 1 "Thấy thêm code chết" vs luật 10 "ngoài SPEC" — hai hành động.
6. `D-n` không giải thích, trùng dạng `D12-31`; đánh số từ đâu.
7. Dòng 255–256 mục Skill: một câu 8 đối tượng, bị ngắt giữa tên skill và ngoặc; không động từ; không gán skill ↔ task (trừ R10, R11).
8. Lệnh ngắt dòng; PLAN "từ `dev`" vs prompt `origin/dev`; "→" tuần tự hay dừng khi lỗi.
9. Luật 7 "Kiểm nhanh theo SPEC §6" — prompt A không chép lệnh (pha B có).
10. Luật 3 "ghi tên test trong commit" — thân hay tiêu đề.
11. "Chọn an toàn nhất (giữ code/đối tượng DB)" mơ hồ; hai nơi ghi quyết định.
12. Luật 11 "Phiên bản SPEC 2.0 / PLAN 2.0 / PROMPT 2.0" không động từ.
13. PLAN B1/B2 vs prompt B 4 mục (mục 4 `containers.md` không có trong PLAN); thiếu số luật `DB-15`.
14. Prompt B "(Owner xác nhận)" — bằng cách nào, ở đâu; chưa xác nhận thì dừng hay chờ.
15. Prompt B mục 1 câu 5 dòng; "nêu bảng/cột/số dòng" ở đâu; "`RAISE EXCEPTION … USING ERRCODE = 'P0001'`" dấu "…" như placeholder.
16. Prompt B mục 3 "mẫu test migration có sẵn" không tên tệp; test chỉ viết, không chạy được.

### Nit
17–26: ngắt dòng "mới⏎hơn"; tiêu đề prompt lặp; câu thông báo không lệnh; "`…/don-code-2026-12-12/PLAN.md`"; "Không agent con… trong chat này"; luật 12 "nhồi"; "Báo ngắn", đường dẫn có dấu cách "NOTE MD"; "Kill tiến trình theo PID" không nói tiến trình nào; R9/R13 ô "—"; cột "Mã SPEC" trộn X-n và §.

## C. Codebase Details

Đã kiểm X-1…X-8, X-10…X-14, 14 bảng, enum §4.2, cột §4.3, hầu hết 65 export.

### Blocker — SPEC gọi là "chết" nhưng code sản phẩm đang dùng (Elephant đã đọc lại code, xác nhận cả B1, B2)
- **B1. X-3: 6/7 câu `SPEND.SUPPLEMENT_*` đang dùng.** `src/modules/requests/spend/spend.http-errors.ts:69` `refuse(HttpStatus.CONFLICT, \`SPEND.SUPPLEMENT_${error.reason}\`, …)`; `spend.errors.ts:34-41` `SpendSupplementRefusedError` đúng 6 reason; ném ở `supplement.service.ts:46,50,62`, `supplement-pricing.service.ts:53`, `spend-submission.policy.ts:50-80`; ví dụ OpenAPI `spend-submission.controller.ts:300-302`; test `request-amount-term.integration-spec.ts:492-539`, `spend-supplements.integration-spec.ts:146`; `openapi-example-route-codes-requests-spend.ts:67-72`. Chỉ `AI.NO_ASSIGNED_STEPS` (`src/app/messages/ai-assist.messages.ts:10`) chết. Kiểm kê grep chuỗi nguyên văn, bỏ sót mã dựng bằng template.
- **B2. X-2: `APP_USER.PASSWORD_CHANGED`, `APP_USER.PASSWORD_RESET` đang được ghi.** `identity-access/auth/credential-change.service.ts:14` `CredentialChangeEvent = 'PASSWORD_RESET' | 'PASSWORD_CHANGED'`, `:68` `action: \`APP_USER.${event}\``; gọi từ `password-change.service.ts:73`, `password-reset-redemption.service.ts:45`; test `password-change-http.integration-spec.ts:175,320`, `password-reset-http.integration-spec.ts:319`; gate `test/gates/audit-action-catalog.gate-spec.ts` luật 4 + case N3 (dòng 990-1004) ⟹ `test:gates` đỏ. **Tiền đề của D12-27 ("không thêm audit đổi/đặt lại mật khẩu ⟹ xóa") sai — audit đã có.** 4 mục còn lại của X-2 chết thật.
- **B3. X-8 `RE_EXECUTION`:** test tích hợp mở thu hồi với nguồn này (`provisioning-revocation-open.integration-spec.ts:60,213`, `provisioning-revocation-complete.integration-spec.ts:482`); `z.enum(REVOCATION_SOURCES)` cho body ⟹ đổi contract request; enum DB `RevocationSource` còn giá trị ⟹ gán `row.source` sang kiểu TS lỗi TS2322 (`provisioning-task-reason.repo.ts:12,30`, `provisioning-task.repo.ts:362`, `provisioning-task-view.service.ts:32`). Phải xóa cả DB (§4.2 + `P0001`) hoặc giữ cả TS.

### Major
- **M1. R10 enum `AccessRequestState`:** CHECK `access_requests_state_not_retired_check` (`20261109141000_finance_review_retired/migration.sql:30-32`) làm `ALTER COLUMN TYPE` lỗi — phải `DROP CONSTRAINT`; VD-13 phải `deployMigrations(db, { through })` dừng trước migration này; trigger `access_requests_queue_clock BEFORE INSERT OR UPDATE OF "state"` (`20261024120000_requests_step_sla_clock/migration.sql:25-27`) phải drop/tạo lại; partial index dòng 34-36. `ApprovalDeciderRole`: CHECK `approval_records_current_role`, `access_request_line_decisions_current_role` (`20261109180100_request_one_step/migration.sql:29,31`, NOT VALID). `OffboardingRoleFlag`: default mảng + GIN (`20261024210000_personnel_offboarding_role_flags/migration.sql:13,16`). LUẬT CỨNG 6 ⟹ coder dừng R10 ngay.
- **M2. Mẫu có sẵn plan không trỏ:** đổi kiểu enum `20261110030100_k4_key_pool/migration.sql:36-40`, `20261022120000_cost_centers_unit_only/migration.sql:143`; self-refusing drop `20261103160200_organization_drop_projects/migration.sql:3-13` (+ `…_identity_drop_approval_role_holders`, `…_requests_drop_project_label`); test migration `test/support/migration-history.ts` (`deployMigrations`, `migrationEndingWith`, `migrationBefore`, `schemaDrift`), `test/support/disposable-database.ts`, `organization/projects-drop-migration.integration-spec.ts`, `identity-access/drop-approval-role-holders-migration.integration-spec.ts`, `requests/finance-review-retired-migration.integration-spec.ts:44-96`. Tên migration phải khớp `^\d{14}_…` và sau dòng cuối `scripts/verify/merged-migrations.txt` — cố định timestamp.
- **M3. X-15: 35 tệp test (100 lần) dùng 14 bảng**, không liệt kê xóa/sửa (vd `budget-constraints` 8, `application-owners-constraints` 6, `plan-terms-constraints` 6, `offboarding-unplaced` 7, `job-title-text-compatibility` 5, `handover-removed` 5, `e2e/offboarding-revocation.e2e-spec.ts:47`; tệp trộn: `spend-constraints`, `my-requests-read`, `offboarding-record`). `BudgetLineType` (`budgets.prisma:27,128,232`) sẽ mồ côi.
- **M4. X-4:** route giữ có chủ ý (`budget-adjustment.controller.ts:226-227`); 3 test 409; điểm chạm ngoài "Nơi": `test/support/api-coverage-manifest-review.ts:24`, `adjustment-calls.ts:83`, `openapi-example-route-codes-budgets.ts:99-100`, `openapi-example-manifest.ts:124`, `budgets.module.ts:117`, `budget-adjustment.errors.ts:84`, `budget-adjustment.http-errors.ts:81-82,123`, `budgets/README.md:77`; `DecideAdjustmentBodyDto` `budget-adjustment.dto.ts:123`.
- **M5. X-5:** `AdjustmentKind` (`budget-adjustment.types.ts:3`) và DTO (`budget-adjustment.dto.ts:10`) còn `SUPPLEMENT`/`RETURN`/`CEILING_REDUCTION` ⟹ bỏ nhánh `judgeAdjustment` (`budget-adjustment.policy.ts:72-80`) mà không thu hẹp kiểu thì rơi xuống `shape.fromCostCenterId as string` (dòng 82). Mã mồ côi dây chuyền: `unallocatedOf`, verdict `OVER_UNALLOCATED`, `BudgetAdjustmentOverUnallocatedError`, `lowerCeiling`, nhánh `RETURN` trong `watchSourceBase`. Cần quyết định.
- **M6. X-6/X-7:** test gửi `debt` (`expiry-harness.ts:16`, `assignment-expiry-queue.integration-spec.ts:86,99-114`, `assignment-expiry.http-spec.ts:63-65`, `expiry.policy.spec.ts:23-29`); `loginEmail` điểm chạm `account-invitation.service.ts:31,72,143-154`, `account.errors.ts:55`, `account.http-errors.ts:67-69,129`, `app-users.controller.ts:144`, `openapi-example-route-codes-identity-access.ts:27`, README; test `account-creation-http.integration-spec.ts:155,171,185`. "Câu thông báo" X-7 không tồn tại.
- **M7. X-10/X-13:** `ReportingCurrencyNotSupportedError` ánh xạ ở `src/infrastructure/http/errors/money-errors.ts:54-60` + `money-errors.spec.ts:10,37-41` (ngoài danh sách; xóa case, không xóa tệp); `LicenseLotFixedError`, `GroupRequestLineNotFoundError` không có ví dụ/câu riêng; **`RevocationHookRefusedError` (`licensing/public/licensing.errors.ts:432-446`) là điểm mở rộng công khai của `RevocationListeners`** — cần Owner ghi nhận.
- **M8. X-11 chồng §3.1:** "65" thực là 63; `INVOCATION_ERROR_CODES` mất theo tệp (không ai dùng).
- **M9. X-14:** test bị ảnh hưởng không có trong plan (`parameter-definitions.policy.spec.ts`, `operating-parameters-http.integration-spec.ts` nhiều dòng, `budget-cycle-lifecycle.integration-spec.ts:447-465` dùng `FORECAST_ERROR_THRESHOLD_PERCENT` làm ví dụ 403).
- **M10. §3.1 TEST-ONLY:** `templateVariables`, `templateSyntaxIssues` là cơ chế kiểm bảng chữ vi/en (5 spec, sau VD-8) ⟹ giữ; `DYNAMIC_ACTION_FAMILIES` dùng bởi gate (ngoài `src`) ⟹ giữ; `runningUncommittedByCostCenter`, `applyToMonth` ("Ca E mutation killer"), `lateGrantShare`, `revocationEndsOn` là logic tiền ⟹ giữ; `verifyConfirmationCode` (`timingSafeEqual`) cần kiểm bảo mật; `RunningUncommittedReader` thực là DEAD.
- **M11. X-12:** `currentStateOf` 5 chỗ gọi; test ghi giá trị bị xóa (`role-duties.integration-spec.ts:200` ghi `FALLBACK_APPROVER`/`SUBSTITUTE_APPROVER` — test hành vi sống).

### Nit
- N1 X-1 đúng (15 mã không nơi phát; `text` trong DB); thiếu điểm chạm test/README; nhãn `ADJUSTMENT_KIND` mồ côi.
- N2 pha B: SQL thô trong test vỡ khi DROP (`expansion-world.ts:50-51`, `legacy-unit-only-fixture.ts:59-60,184-185`, `transfer-harness.ts:177`, ~45 tệp); CHECK `spend_decisions_override_retired_check` NOT VALID chặn VD-16 INSERT.
- N3 CHECK `(false) NOT VALID` trên `request_finance_reviews`, `budget_information_requests` — test `P0001` phải drop CHECK trước.
- N4 các mục xác nhận đúng (danh sách dài trong báo cáo gốc).
- N5 plan không phân loại tệp Create/Modify/Delete — Major theo chuẩn readiness, gốc của M3, M9, M11.
- N6 "0 dòng VPS" ≠ code không ghi (B1, B2).
