# EGM vòng chính, lát I bản 0.4 (Opus, 25/12/2026)

Mã đối chiếu: `src/`, `prisma/`, `test/` không khác `f40d30661`. Đường dẫn bắt đầu bằng tên module là nằm dưới `src/modules/`. Mỗi điểm nêu một lần, ở vai hợp nhất.

**Tổng:** 4 Critical, 14 Required, 4 Nit. **Kết luận: CHƯA sẵn sàng.** D-1 cần Owner chọn. Các điểm còn lại sửa chữ là xong.

---

## Vai 1. Thiết kế (egm-design)

### D-1 · Critical · SPEC I1 _IT nêu thuê bao ⟹ như nay_; PLAN §1 — cần Owner chọn
**Kịch bản.** Workspace _Thiết kế_ hết seat, _Sản phẩm_ còn 1. IT nhận 422, chọn đúng _Thiết kế_:
- Không kèm mua ⟹ 409 `SEAT_CAPACITY`.
- Kèm mua ⟹ 409 `PURCHASE_NOT_ALLOWED`, vì chỗ trống được cộng trên **cả gói**.
- Đường mua riêng `POST /subscription-lines/{id}/purchases` cũng chặn theo cả gói.

IT chỉ còn cách cấp nhầm sang _Sản phẩm_, tức đúng lỗi #20, #21 mà I1 định sửa.

**Bằng chứng.** `licensing/shared-pool/shared-pool.policy.ts:33` (`stock.free > 0`); `shared-pool.service.ts:448-468`; `licensing/seat-purchase/seat-purchase-route.service.ts:406-410`. Test đang khóa luật cũ: `test/integration/licensing/provisioning-pool-purchase.integration-spec.ts:77` (`BR-MF1-09a` AC-2, _even in another subscription of it_).

**Câu hỏi Owner.** (a, khuyến nghị) chỉ xét chỗ trống trong workspace của thuê bao được chọn; (b) giữ luật cả gói, IT phải dùng hết seat ở workspace khác trước.

**Chữ thay (nếu chọn a), thêm vào cuối _Luật_ của SPEC I1:**
> Mua thêm cho gói `K2`: chỗ trống và chỗ đang thu hồi dùng để cho hay chặn mua chỉ tính trong **workspace của thuê bao được cấp**. Áp cho cả `POST /provisioning-tasks` kèm `purchase` và `POST /subscription-lines/{id}/purchases`. Còn chỗ ở workspace khác không chặn mua. `freeSeatsInPool` của 409 `SEAT_CAPACITY` vẫn đếm cả gói. Sửa kỳ vọng test `BR-MF1-09a` AC-2: hai thuê bao **cùng** workspace thì chặn, khác workspace thì cho mua.
>
> VD-I1d · Figma Full: _Thiết kế_ hết seat, _Sản phẩm_ còn 1 · IT nêu thuê bao _Thiết kế_, kèm mua thêm · 201, _Thiết kế_ tăng 1 seat, _Sản phẩm_ giữ nguyên · integration

### D-2 · Critical · PLAN §3 `completedOverlapping` _(`null` chỉ khớp `null`)_; SPEC I3 luật 6
**Kịch bản.** Phần mềm có một workspace. Bản nhập tháng 11 có trước Đợt 6 nên `workspace_id` trống. IT nhập lại bản sửa của tháng 11, hệ thống tự điền workspace A. Hai bản không khớp nhau ⟹ bản cũ không bị thay, ngày hoạt động sai vẫn còn hiệu lực và giữ seat. Đây là lỗi mới, gặp ở **mọi** phần mềm có một workspace, và trái luật 5 (_ứng dụng nay có một workspace ⟹ coi là workspace đó_). Tệp danh sách cũ (trống) đi kèm tệp hoạt động mới (A) cũng bị `ROSTER_INVALID` oan.

**Bằng chứng.** `usage/vendor-import/vendor-import.repo.ts` `completedOverlapping`; `confirmation/vendor-import-write.service.ts` `shareDays`; `confirmation/vendor-import-confirmation.policy.ts` `judgeRoster`.

**Chữ thay (PLAN §3, thay hai dòng `completedOverlapping` và `rosterImportId`):**
> So workspace của hai lần nhập bằng **workspace hiệu lực**: `effectiveWorkspaceOf(workspaceId, serving) = workspaceId ?? (serving.length === 1 ? serving[0].id : null)`, hàm thuần ở `import-workspace.policy.ts`, `serving` đọc trong giao dịch xác nhận. Hai lần nhập cùng workspace khi hai giá trị hiệu lực bằng nhau, kể cả cùng `null`. Dùng cho cả `completedOverlapping` và `judgeRoster` (`RosterCandidate` thêm `workspaceId`; khác ⟹ `ROSTER_INVALID`, `reason: 'WORKSPACE'`).

**Thêm vào SPEC luật 6:** _Bản nhập cũ không có workspace được coi như ở luật 5 khi xét thay bản._

**Thêm VD:**
> VD-I3g · Một workspace; bản nhập cũ trống workspace có ngày 10/11 của Nam · Nhập lại tháng 11, không còn ngày đó · Ngày 10/11 của bản cũ bị thay, không còn tính · integration
> VD-I3h · Bản của A và bản của B cùng khoảng ngày, cùng nguồn · Xác nhận bản của B · Ngày của A giữ nguyên · integration
> MUT-I3d · Bỏ điều kiện workspace khi thay bản cũ · VD-I3h

### D-3 · Critical · PLAN §3 _Dùng đúng điều kiện "đang phục vụ" của `findDeclaredAdminEmployeeIdsOfApplication`_
**Kịch bản.** Phần mềm có workspace A và B. Kỳ sau của B được ghi trước hạn: hệ thống đóng ngay dòng của kỳ đang chạy với `closed_on` ở **tương lai**, kỳ mới thì chưa bắt đầu. Hàm được trỏ tới đòi `closedOn: null` ⟹ từ lúc ghi gia hạn tới ngày kỳ mới chạy, B biến mất khỏi danh sách:
- IT nhập tệp của B mà không chọn ⟹ tự điền thành **A** ⟹ người giữ seat ở A bị coi là vắng và bị đề nghị thu hồi nhầm.
- IT chọn B ⟹ 422 `WORKSPACE_MISMATCH`.
- Bản nhập cũ trống workspace lại được quyền kết luận cho A.

**Bằng chứng.** `catalog/plan/plan-usage.repo.ts:66`; `catalog/subscription/period/subscription-period.service.ts:272` (`closeLines(…, addDays(input.startDate, -1), 'RENEWED')`); luật đúng ở `catalog/line-serving/line-serving.policy.ts` (_a line closed as `RENEWED` still serves through `closedOn`_). Hàm được trỏ tới cũng không lọc `K2`.

**Chữ thay (PLAN §3, chú thích của `servingOfApplication`):**
> Workspace có ít nhất một dòng của gói `K2` thuộc ứng dụng **phục vụ `today`** theo `isLineServingOn` (dòng `RENEWED` có `closed_on >= today` vẫn tính), hoặc một thuê bao `K2` không có dòng, `ACTIVE`, `closedAt` trống, `today` trong kỳ. **Không** chép điều kiện `closedOn: null` của `findDeclaredAdminEmployeeIdsOfApplication`. Câu đọc đặt ở `catalog/workspace/workspace.repo.ts`.

**Thêm VD:**
> VD-I3i · Workspace A, B; kỳ sau của B đã ghi trước, chưa bắt đầu · Nhập tệp, không chọn workspace · 422 `USAGE_IMPORT.WORKSPACE_REQUIRED` · integration

### D-4 · Critical · PLAN §4 _Phạm vi_ của lệnh xóa
**Kịch bản.** IT phụ trách phòng HR còn làm việc nhưng tài khoản bị khóa. Phạm vi đọc đưa HR vào hàng đợi chung (IT phụ trách không _dùng được_). `getItAdminInChargeOfDepartment` chỉ xét _còn làm việc_ nên trả mã người đó, khác `null` ⟹ theo PLAN, HR không bị loại ⟹ IT của phòng bất kỳ xóa được số liệu của HR.

Ngoài ra PLAN chỉ coder tới `requireActingItAdmin` trong `licensing/provisioning`, thứ mà `usage` không được import vì nằm ngoài `public/`.

**Bằng chứng.** `organization/public/organization-read.api.ts:205-208` (_named only while still working_) so với `:220-223` `getItAdminActingScope` (_usable in-charge or usable substitute (no common queue)_), đúng luật cần và đã có sẵn; `organization/department/department-record.service.ts:195-207`.

**Chữ thay (PLAN §4, thay cả gạch đầu dòng _Phạm vi_ và dòng _Một lần giữ máy trong phạm vi là của chính IT Admin_, gộp luôn D-5):**
> - [ ] Phạm vi **ghi**: thêm `UsageOverviewScopeService.actingRegistrationsOfDevice(actor, deviceId)`, như `registrationIdsOfDevice` nhưng lấy phòng từ `OrganizationReadApi.getItAdminActingScope` (phụ trách hoặc làm thay còn dùng được, không gồm hàng đợi chung). Không dùng `getItAdminScope`, không dùng `getItAdminInChargeOfDepartment`.
> - [ ] Thứ tự kiểm, chưa xóa gì: (1) máy không tồn tại ⟹ 404 `DEVICE.NOT_FOUND`; (2) **bất kỳ** lần giữ nào của máy, trong hay ngoài phạm vi, là của chính người gọi và có dòng của công cụ đó trong khoảng xóa ⟹ 403 `USAGE_CORRECTION.SELF_CHANGE_FORBIDDEN`; (3) không lần giữ nào trong phạm vi ghi ⟹ 403 `AUTHORIZATION.FORBIDDEN`; (4) xóa các lần giữ trong phạm vi ghi.
> - [ ] Test integration thêm: IT phụ trách bị khóa tài khoản, IT phòng khác gọi ⟹ 403, không dòng nào mất.

### D-5 · Required · PLAN §4, kiểm _của chính mình_ (VD-I4d)
**Kịch bản.** Quân từng giữ máy, nay Lan giữ. Phòng của Quân do IT khác phụ trách. PLAN chỉ xét lần giữ **trong phạm vi** ⟹ lần của Quân bị bỏ qua, dòng của Lan bị xóa, trả 200. VD-I4d đòi 403 và _không dòng nào mất_. Nếu Quân là người giữ duy nhất thì ra 403 nhưng sai mã (`AUTHORIZATION.FORBIDDEN`).

**Chữ thay.** Bước (2) ở D-4. Sửa cột _Thì_ của VD-I4d: _403 `USAGE_CORRECTION.SELF_CHANGE_FORBIDDEN`, không dòng nào mất, kể cả dòng của người giữ khác_. VD-I4e: _403 `AUTHORIZATION.FORBIDDEN`_.

### D-6 · Required · SPEC I3 luật 4; PLAN §3 _Kết luận_: thiếu thông báo nguồn cũ
**Kịch bản.** VD-I3f: tệp của A mới, tệp của B đã 60 ngày. Seat ở B ra _nguồn đã cũ_, nhưng thông báo `USAGE_SOURCE_STALE` chỉ gửi khi kết luận **gộp cả ứng dụng** là `STALE`. A mới ⟹ không bao giờ gửi ⟹ B không được rà soát nữa mà không ai biết.

**Bằng chứng.** `optimization/usage-rules/usage-rules.service.ts` hàm `application` (`if (app.verdict.kind === 'STALE') await this.stale.tell(…)`); `usage-rules-context.service.ts:95`.

**Chữ thay (thêm gạch đầu dòng vào PLAN §3):**
> - [ ] `UsageRulesService.application`: có `servingWorkspaceIds` thì xét `verdictOfSources(sourcesForWorkspace(…))` cho từng workspace, gom `staleSources` có `coverage`, bỏ trùng theo (`sourceId`, `coverage.to`) rồi gọi `stale.tell` một lần. Không có workspace nào ⟹ như nay. Khóa sự kiện giữ nguyên. VD-I3f kiểm thêm: IT phụ trách nhận đúng một `USAGE_SOURCE_STALE` với `coverageTo` của B.

### D-7 · Required · SPEC I6, VD-I6b; PLAN §6: chưa nói KPI-1 lấy năm nào
**Kịch bản.** `GET /dashboards/super-admin` không có tham số năm, chỉ đọc ngày hôm nay. VD-I6b (_ký 05/01/2027_, _đọc tổng quan năm 2026_) không gọi được: đọc sau ngày ký thì tổng quan đã sang 2027.

**Bằng chứng.** `dashboards/super-admin/super-admin-dashboard.controller.ts` `get()` chỉ nhận `actor`; service gọi `businessToday()`.

**Chữ thay.**
> SPEC I6: _Năm là năm của ngày xem (`asOf`)._
> VD-I6b · Hóa đơn ký 05/01/2027 cho tháng dịch vụ 12/2026 · Gọi `catalogMatchedSpendOf(2026)` và `(2027)` · Có trong 2026, không có trong 2027 · integration

---

## Vai 2. Chi tiết mã (egm-codebase-details)

### C-1 · Required · PLAN §1, §3, §6: hai facade chưa dùng được từ module khác
- `WorkspaceApi` là provider nhưng **không** nằm trong `exports` của `CatalogModule` (`catalog/catalog.module.ts:238` và `:293-305`); hiện chưa module nào dùng. I1 (`licensing`) và I3 (`usage`) cần nó ⟹ Nest không khởi động.
- `BudgetsModule` không export `BudgetsReadApi` (`budgets/budgets.module.ts:376-383`). `DashboardsModule` nhập `BudgetsModule` như PLAN viết ⟹ lỗi DI. Hàm này được export ở `BudgetsReadFacadeModule`, `ai-assist` đang nhập module đó.

**Chữ thay.** Thêm vào PLAN §1: _Thêm `WorkspaceApi` vào `exports` của `CatalogModule`. `SharedPoolService` nhận thêm `WorkspaceApi` (tham số thứ 7) để điền tên workspace; sửa sáu chỗ `new SharedPoolService(` ở `shared-pool.service.spec.ts` và một ở `shared-pool.service.ending.spec.ts`._
PLAN §6: thay `BudgetsModule` bằng `BudgetsReadFacadeModule`.

### C-2 · Required · PLAN §0, §3: tệp mới đặt vào thư mục đã đủ 25
`optimization/usage-rules/` có đúng 25 tệp ⟹ thêm `workspace-evidence.policy.ts` cùng spec làm đỏ `test/gates/module-layout.gate-spec.ts:26`. PLAN 5B §1.1 đã ghi thư mục này đủ 25; PLAN §0 của lát I thì sót.

**Chữ thay.** §0: _Đang đúng 25: `licensing/provisioning/tasks/`, `licensing/provisioning/`, `licensing/public/`, `licensing/assignment/`, `optimization/usage-rules/`, `catalog/public/`, `budgets/budget/`, `notifications/inbox/notification-text/`. Không thêm tệp vào tám thư mục này._
§3: đổi đường dẫn thành `optimization/usage-rules/workspace/workspace-evidence.policy.ts` (thư mục mới, cùng spec).

### C-3 · Required · PLAN §3 _`RuleSeat` … lấy qua thuê bao_
Đọc `subscription.workspaceId` từ `LicenseAssignment` trong `rule-seats.repo.ts` là quan hệ chéo module (`licensing` → bảng của `catalog`). Gate so **bằng đúng** danh sách cũ ⟹ đỏ (`test/gates/architecture-boundaries.gate-spec.ts:298`, `:699`).

**Chữ thay.**
> `WorkspaceApi` thêm `workspaceIdsOfSubscriptions(ids: readonly string[], tx?: DbTx): Promise<Map<string, string | null>>`. `RuleSeatsFactsService.listSeats` gọi hàm này một lần cho cả danh sách rồi điền `workspaceId`; `K1` và seat không có thuê bao là `null`. **Không** thêm quan hệ `subscription` vào `select` của `rule-seats.repo.ts`, không sửa danh sách ngoại lệ của gate.

### C-4 · Required · PLAN §3 _Nhập_: `VendorImportService` đã đủ 8 tham số
Constructor đang có đúng 8 (`usage/vendor-import/vendor-import.service.ts:79-88`), trần eslint là 8. PLAN không nói ai gọi `servingOfApplication` ⟹ coder thêm tham số thứ 9 là đỏ lint. Tên workspace cũng chưa có chỗ lấy: `toImportView` là hàm đồng bộ, dùng chung cho bốn route upload, get, confirm, cancel (cùng `importSchema`).

**Chữ thay.**
> Tạo `vendor-import/workspace/import-workspace.service.ts`: `decide(applicationId, given, today, tx?)` ném `UsageImportFileError`; `namesOf(ids)`. Tiêm vào `VendorImportPreviewService` (đang 4 tham số), `VendorImportService.upload` gọi qua `previews`; tiêm vào `VendorImportWriteService` (đang 7) cho phần thay bản cũ. `ImportRecord`, `ImportView` thêm `workspaceId`. `VendorImportController` tiêm service này và truyền `workspace: {id, name} | null` vào `importToWire` ở cả bốn route; `VendorImportQueryService.list` lấy tên một lần cho cả trang.

### C-5 · Required · PLAN §3: thân multipart khai tay
`POST /usage-imports` khai thân bằng `@ApiBody` viết tay, không sinh từ DTO (`vendor-import.controller.ts`, khối `properties`). Chỉ sửa `uploadUsageImportBodySchema` ⟹ `openapi.json` không có `workspaceId`, FE không sinh được ô.

**Chữ thay.** Thêm: _Khai `workspaceId: { type: 'string', format: 'uuid' }` trong `@ApiBody` của `usageImportUpload`; thêm hai mã mới vào `USAGE_IMPORT_ERROR_EXAMPLES` và `UPLOAD_ERRORS`, thêm `workspaceId` vào audit `USAGE_IMPORT.UPLOADED`._

### C-6 · Required · PLAN §2 (I2): thiếu chỗ gọi, và thiếu một nửa SPEC
- SPEC đòi cảnh báo _ở màn chọn seat **và** trong kết quả cấp_; PLAN và FE-HANDOFF chỉ có kết quả cấp, không nêu API nào cho màn chọn.
- `otherWorkspacesOf` đòi `tx` nhưng `ProvisioningGrantService.grant` dựng `warnings` **sau** khi giao dịch đóng (`provisioning-grant.service.ts:72`); `ProvisioningGrantWriter` đã đủ 8 tham số nên không gọi được ở đó.
- Controller trả đúng `{ task, warnings }` (`provisioning-tasks.controller.ts:121-123`) nhưng không có trong danh sách tệp ⟹ `otherWorkspaces` không ra tới FE.

**Chữ thay.**
> SPEC I2: bỏ _ở màn chọn seat và_, còn _trong kết quả cấp_.
> PLAN §2: `ProvisioningGrantService` (tham số thứ 8) gọi `otherWorkspacesOf` sau khi ghi xong, `tx` là tùy chọn, bỏ qua khi không phải `K2` hoặc là tài khoản dịch vụ. Bấm lại (`takenBy`) ⟹ `warnings: []`, `otherWorkspaces: []`. Câu đọc đặt ở `other-workspace-seats.repo.ts` cùng thư mục, trả các `subscriptionId`; workspace và tên lấy qua `WorkspaceApi`. Sửa thêm `tasks/provisioning-tasks.controller.ts`.

Muốn giữ phần màn chọn seat thì SPEC phải nêu rõ API và hình trả về.

### C-7 · Nit · PLAN §1: nhánh thuê bao không có dòng
`findGrantableOfPlans` dựng `PoolSubscription` ở **hai** nhánh; nhánh cũ có `select` riêng (`catalog/subscription/subscription-granting.repo.ts:196-222`). Coder dễ điền `null` ở nhánh đó cho qua kiểu ⟹ báo nhầm có hai workspace.

**Chữ thay.** _Đọc `workspaceId` ở cả hai nhánh: `GRANTABLE_LINE_SELECT` cùng `GrantableLineRow`, và `select` của nhánh thuê bao không có dòng. Cấm điền `null` cố định._

---

## Vai 3. Sẵn sàng làm (egm-implementation-readiness)

### I-1 · Required · VD-I3 → VD-I3f: _danh sách_ thuần không bao giờ kết luận vắng mặt
**Kịch bản.** Nguồn chỉ liệt kê thành viên có `canConcludeAbsence = false` (`usage/vendor-source/vendor-source.policy.ts`, hàm `canConcludeAbsence` và câu của `limitationOf`). Coder dựng đúng chữ _nhập danh sách của A_:
- VD-I3, I3d, I3e xanh **ngay trên mã cũ**, MUT-I3 và MUT-I3b không bị bắt.
- VD-I3b không thể ra _bị coi là vắng_.
- VD-I3f không ra _nguồn đã cũ_ khi A còn mới, mà ra thiếu bằng chứng.

`ACTIVE_IN_WINDOW` cũng không dùng được cho VD-I3e, vì nhánh `K1` đã loại nguồn này từ trước.

**Chữ thay (thêm trên bảng VD của SPEC):**
> Trong VD-I3 → VD-I3i, _tệp_ hay _danh sách_ là báo cáo của nguồn khai `memberList` và `lastActivity`, `evidenceDirection = POSITIVE_AND_NEGATIVE` (mẫu `AGGREGATE_SOURCE` ở `test/support/vendor-usage-harness.ts`). Khoảng bao phủ ít nhất 90 ngày, trừ VD-I3f thì tính tới ngày cuối của từng tệp. Mỗi tệp có ít nhất một người khác khớp được, không để định danh nào `OPEN`. Seat dùng được trước đầu khoảng. VD-I3, I3d, I3e phải **đỏ trên mã cũ** (có đề nghị `G3`) trước khi sửa.

### I-2 · Required · VD-I1b: API không tạo được _hai dòng cùng gói trong một workspace_
DB chỉ cho một dòng còn sống cho mỗi (workspace, gói): `subscription_lines_workspace_plan_live … WHERE closed_reason IS NULL` (`prisma/migrations/20261203000100_w3_subscription_lines_seat_ledger/migration.sql:175`). Không nói cách dựng ⟹ coder bị chặn, hoặc dựng ở hai workspace rồi sửa kỳ vọng, và MUT-I1 mất test bắt.

**Chữ thay (cột _Cho_ của VD-I1b):**
> Workspace A có hai dòng Figma Full cùng phục vụ hôm nay: dòng cũ `closed_reason = 'RENEWED'`, `closed_on` = hôm nay + 10, đã hết seat; dòng còn sống ở thuê bao khác, còn seat. Dựng thẳng bằng SQL như `test/integration/catalog/subscription-line-unique.integration-spec.ts:110`.

Cột _Thì_: _201, seat vào dòng còn sống_.

### I-3 · Required · SPEC I4 _Còn chờ T2 của Tool_; PLAN §4 _Phải ra sau Tool_: chữ đã cũ
SPEC-5A §3.4 đã nhận **năm** mã, gồm `VALUE_OUT_OF_RANGE`, và ghi _Cặp đã xong không gửi lại_. Vì vậy câu _trống tới khi người dùng bấm gửi lại_ là sai: bấm gửi cũng không gửi lại ngày đã xong. PLAN trỏ §3.3 và _bốn mã_. Có chuỗi trong mã nguồn không chứng minh Tool **đã phát hành** (hiện `worktrees/tool-5a` có, `Code/Tool-SEP` chưa có).

**Chữ thay.**
> SPEC I4, thay gạch đầu dòng cuối: _Tool không gửi lại ngày đã có biên nhận (SPEC-5A §3.4), nên ngày bị xóa **để trống**, trừ hôm nay hoặc khi máy ghi danh lại. Trống ngày không gây thu hồi nhầm, vì số liệu theo máy không bao giờ kết luận không dùng. Mô tả API và thông báo cho người giữ máy nói rõ điều này._
> PLAN §4: _SPEC-5A §3.4 đã có mã thứ năm. I4 chỉ vào `dev` khi điều phối xác nhận bản Tool có mã này đã phát hành, ghi số phiên bản vào mô tả PR; coder không tự suy từ mã nguồn._

### I-4 · Required · PLAN §6: hình trả về của `kpi1` và mô tả API
`matchedMinor`, `outOfProcessMinor` là `bigint`; trả thẳng thì `JSON.stringify` ném lỗi. Mô tả route đang ghi _no seat, approval or spending total_ (`super-admin-dashboard.controller.ts`), PLAN chỉ nhắc sửa chú thích của service.

**Chữ thay.**
> `SuperAdminDashboard.kpi1: { year: number; ratioBp: number | null; matchedMinor: string; outOfProcessMinor: string }`, tiền là chuỗi số nguyên VND. Câu đọc đặt ở `budgets/budget/invoice.repo.ts`. Sửa cả mô tả OpenAPI của `superAdminDashboardGet` và constructor trong `super-admin-dashboard.service.spec.ts`. `sections` không thêm khóa. VD-I6: `ratioBp = 9000`.

### I-5 · Required · PLAN §8: thiếu test của `dashboards`
I6 đổi `dashboards` nhưng không lệnh nào chạy module này; ghi _bốn lệnh_ mà chỉ có hai dòng `test:integration`.

**Chữ thay.** Dòng hai: `pnpm test:integration -- budgets dashboards notifications organization devices catalog`. Câu sau: _Hai lệnh `test:integration` …_. README thêm `dashboards`. Route và mã lỗi mới khai trong `test/support/openapi-example-route-codes-{licensing,usage}.ts`.

### I-6 · Nit · VD-I7b: thiếu dữ kiện
`earliestReducibleOn` của gói tháng trả ngày thanh toán kế, tính từ `renewalDate ?? endDate` (`subscription-obligation.policy.ts:165-178`). Chỉ có `endDate = 31/12` thì ra 31/12.
**Chữ thay (cột _Cho_):** _Thuê bao `commitmentTermMonths = 1`, `autoRenew = true`, `renewalDate = 01/01/2027`; hôm nay 20/12/2026._

### I-7 · Nit · PLAN §7 #38: _kiểm trước khi khóa dòng_
Với `endMapping`, phải đọc ánh xạ mới biết là của ai.
**Chữ thay:** _`endMapping`: đọc `findMapping(id)` không khóa; không có ⟹ `MAPPING_NOT_FOUND`; là của chính mình ⟹ `SELF_CHANGE_FORBIDDEN`; rồi mới mở giao dịch. Thêm mã vào `STATUS`, ví dụ lỗi và mô tả 403 của hai route._

### I-8 · Nit · PLAN §4 `deleteDays`: thứ tự khóa dòng
Lô nhận khóa dòng theo (công cụ, ngày); `DELETE` theo khoảng không bảo đảm thứ tự nên có thể kẹt khóa với lô của Tool.
**Chữ thay:** _Khóa trước bằng `SELECT … ORDER BY registration_id, tool, usage_date FOR UPDATE`, rồi xóa đúng các dòng đó; dòng tài khoản của 5B mất theo `ON DELETE CASCADE`. Số trả về đếm dòng cha._

---

## Lát I có dẫm lên 5B không

Không xung đột về luật. Chỗ cần khớp khi viết:
- **`EmployeeEvidence.otherAccountDates` (B9):** `sourcesForWorkspace` giữ nguyên `employees` nên không mất trường này. Fixture phải có cả `otherAccountDates` lẫn `windows[].workspaceId`; cửa sổ của nguồn collector ghi `workspaceId: null`.
- **`evaluateDays` (B5):** thêm trần, không đụng `accounts`. Đúng.
- **Bảng con `ON DELETE CASCADE` (B1):** đúng với SPEC I4.
- **`AiUsageBatchService`:** đủ 8 tham số sau B5. I4 không thêm tham số nên ổn.
- **`UsageEvidenceService`:** I3 thêm `WorkspaceApi`, đếm lại tham số sau B9.
- **Job xóa khi nghỉ việc (B13):** tách biệt. Đúng là I5 không còn việc.

## Bảng VD

| VD | Dựng được | PLAN ra đúng _Thì_ | Ghi chú |
| --- | --- | --- | --- |
| I1 | Có (`secondWorkspaceFor`) | Có, sau C-1 | Ghi đủ mã `PROVISIONING.WORKSPACE_CHOICE_REQUIRED` |
| I1b | Chỉ bằng SQL | Có | I-2; MUT-I1 bắt được khi dựng đúng |
| I1c | Có | Có | Hoàn tất `K2` không gọi `chooseLine` |
| I2 | Có, DB cho phép | Chưa | C-6 |
| I3 | Có, nếu đúng loại nguồn | Có, sau C-2, C-3 | I-1; hiện xanh giả |
| I3b | Không, nếu là danh sách thuần | Có, sau I-1 | I-1 |
| I3c | Có | Có, sau C-4 | Hỏng khi kỳ sau ghi trước: D-3 |
| I3d | Có | Có | I-1; MUT-I3b |
| I3e | Có | Có | I-1 |
| I3f | Có | Seat đúng, thiếu thông báo | D-6; MUT-I3c bắt được |
| I4 | Có | Có | MUT-I4 bắt được |
| I4b | Có, ở mức máy chủ | Có | Tool thật không tự gửi lại: I-3 |
| I4c | Có | Có | MUT-I4b bắt được |
| I4d | Có | **Không** ở ca máy đổi người | D-5 |
| I4e | Có | **Không** khi IT phụ trách bị khóa | D-4 |
| I6 | Có | Có, sau C-1, I-4 | |
| I6b | **Không**, route không có năm | Chưa | D-7 |
| I7 | Có | Có | |
| I7b | Có, đủ dữ kiện | Có, có thể xanh ngay | I-6 |
| I7c | Có | Có | I-7 |

## Phần chưa kiểm
- Không chạy test, build, gate hay migration; mọi kết luận từ đọc tĩnh.
- Mã sau 5B chưa có; phần 5B chỉ đối chiếu SPEC-DOT-5 và PLAN-DOT-5.
- Chưa kiểm từng test cũ về nhập báo cáo và `G3`/`G4` có đỏ khi `workspace_id` tự điền hay không.
- Chưa kiểm `purchase-invoice-plan.service.ts:296` (lấy thuê bao đầu tiên của gói) có sai khi gói ở hai workspace hay không.
- Đề nghị thu hồi sai đã mở **trước** khi I3 lên: mã hiện không tự đóng khi cổng bằng chứng chặn (`usage-rules-seat.service.ts`, `judge`). Chưa kiểm có dữ liệu thật nào như vậy không.
- Chưa đọc `Docs` về `US-12-15` AC-7 (Super Admin không thấy tổng chi) để biết có cần sửa theo `D24-15` không.
- Thấy tệp log của lượt Codex cho cùng lát trong thư mục brief, không mở, để báo cáo này độc lập.
