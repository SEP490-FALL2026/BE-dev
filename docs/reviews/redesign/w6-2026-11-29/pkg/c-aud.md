# C-AUD — Bộ lọc Audit & Danh mục Action kèm Gate TypeChecker (W6-11)

- **SHA nền:** `21d83e5a` (C-PAR) · **Commit 1 (filter):** `2f88a6ea` · **Commit 2 (catalog + gate):** xem `git log` / `PROGRESS-w6l.md`
- **SPEC:** §7.1 (A–M), §8.1 (`auditActionList`), §8.2 (`auditEventList`), §8.4 (`AUDIT.ACTIONS_LISTED`); PLAN §3.1 C-AUD, §7 C-AUD, Owner `W6A-24`
- **Số operation:** `479 → 480` (`openapi-presentation.http-spec.ts:292`)
- **Tự chốt:**
  - `D-2`: giữ `AuditEventFilter.action?: string` song song `actions?: readonly string[]` (độ rộng mảng = 1 giữ nguyên hành vi cũ cho test hiện tại)
  - `D-3`: thu hẹp 8 kiểu `string` tại nguồn gọi/policy sang literal union (`machine-account.service.ts:20`, `provisioning-task-frame.service.ts:21`, `provisioning-decision.service.ts:201`, `revocation-open.policy.ts:84`, `decision-routing.service.ts:21`, `spend-decision.policy.ts:81`, `withdrawal.policy.ts:136`, `group-withdrawal.policy.ts:91`), không đổi hành vi runtime (`76/76` unit suites `1000/1000` PASS)

## Đối chiếu ca SPEC → test → file:line

| Ca SPEC | Mô tả | Test (`file:line`) | Code (`file:line`) | Trạng thái |
| --- | --- | --- | --- | --- |
| A | `action=X.ONE,Y.TWO` nhiều giá trị | `audit-event.dto.spec.ts:4-17`; `audit-filter.repo.spec.ts:62-71`; `audit-events.http-spec.ts:143-149`; `audit-events-http.integration-spec.ts` | `audit-event.dto.ts:6-18`; `audit-filter.repo.ts:39-48`; `audit.controller.ts:47` | PASS unit (http/int chờ CI) |
| B | `actionPrefix=ACCESS_REQUEST.` | `audit-event.dto.spec.ts:30-32`; `audit-filter.repo.spec.ts:73-77`; `audit-events.http-spec.ts:151-156`; `audit-events-http.integration-spec.ts` | `audit-event.dto.ts:42-50`; `audit-filter.repo.ts:49-50` | PASS unit (http/int chờ CI) |
| C | Phối hợp sai (`action` + `actionPrefix`, >20, không dấu chấm) → 422 | `audit-event.dto.spec.ts:19-28` | `audit-event.dto.ts:17,44,63-69` | PASS unit |
| D | `GET /audit-actions` từ chối vai khác Super Admin (403) | `test/http/audit/audit-actions.http-spec.ts:24-37` | `audit-actions.controller.ts:33` (`@RequireRoles('SUPER_ADMIN')`) | http viết, chờ CI |
| E | `GET /audit-actions` 200 trả đủ 378 action sắp `(module, action)`, `pageSize=500` mặc định, lọc `module`, `pageSize=501` → 422 | `audit-action-catalog.policy.spec.ts:39-90`; `test/http/audit/audit-actions.http-spec.ts:39-99` | `audit-action-catalog.policy.ts:32-65`; `audit-action-catalog.dto.ts:5-34`; `audit-actions.controller.ts:32-47` | PASS unit (http chờ CI) |
| F | Gate TypeChecker bắt chữ trần `'X.NEW'` ngoài catalog | `test/gates/audit-action-catalog.gate-spec.ts:696-726` + đột biến thực | `audit-action-catalog.gate-spec.ts:288-337` (`rule 1`) | PASS |
| G | Gate TypeChecker bắt nhánh union / ternary thiếu | `test/gates/audit-action-catalog.gate-spec.ts:696-726` | `audit-action-catalog.gate-spec.ts:294-298,329-334` | PASS |
| H | Gate bắt template tiền tố lạ, `string` không phải union literal, thành viên động thiếu | `test/gates/audit-action-catalog.gate-spec.ts:728-750` | `audit-action-catalog.gate-spec.ts:299-323,461-471` (`rules 3, 4`) | PASS |
| I | Gate bắt hàm mới nhận `action: string` ngoài bảng callee / miễn | `test/gates/audit-action-catalog.gate-spec.ts:752-765` | `audit-action-catalog.gate-spec.ts:248-257` (`rule 6`) | PASS |
| J | `ACCESS_REQUEST.STEP_NOT_REQUIRED` đăng ký cả `['ACCESS_REQUEST_STEP', 'ACCESS_REQUEST']`, ưu tiên đầu | `audit-action-catalog.policy.spec.ts:32-37,59-60` | `audit-action-catalog-requests-steps.types.ts` | PASS |
| K | Gate quét lời gọi xuyên tệp (`transition`, `note`, `changed`, `systemChanged`) | `test/gates/audit-action-catalog.gate-spec.ts:636-639,696-726` | `audit-action-catalog.gate-spec.ts:393-395` (`crossFileMatchedCallees >= 19`) | PASS |
| L | `AuditApi.record` không bị nhầm với hàm `record` trong bảng callee | `test/gates/audit-action-catalog.gate-spec.ts:636-639,767-789` | `audit-action-catalog.gate-spec.ts:366-392` | PASS |
| M | `{ action: ... }` trong Zod / Prisma `select` / read DTO không bị bắt nhầm | `test/gates/audit-action-catalog.gate-spec.ts:636-639,767-789` | `audit-action-catalog.gate-spec.ts:193-198,340-361` | PASS |
| Rule 2 | Action trong catalog không ai ghi (trừ dynamic/exempt) → đỏ; `INSTALLATION.COST_CENTER_CREATED` dùng `exemptFromWriterCheck: true` | `test/gates/audit-action-catalog.gate-spec.ts:631-633,767-789` | `audit-action-catalog.gate-spec.ts:439-480`; `audit-action-catalog-core.types.ts` | PASS |

## 5 họ action động (`DYNAMIC_ACTION_FAMILIES`)

1. `APP_USER.` — `modules/identity-access/auth/credential-change.service.ts:68`
2. `PURCHASE_INVOICE.` — `modules/requests/purchase-invoice/confirmation/purchase-invoice-confirmation.service.ts:216`
3. `BUDGET_ADJUSTMENT.` — `modules/budgets/adjustment/budget-adjustment-decision.service.ts:102`
4. `BUDGET_VERSION.` — `modules/budgets/version/version-decision-writer.service.ts:63`
5. `PROVISIONING_TASK.` — `modules/licensing/provisioning/provisioning-task-frame.service.ts:117`

## Danh sách miễn kiểm ghi (`AUDIT_ACTION_NON_WRITERS`)

| Tệp (`src/...`) | Hàm | Lý do |
| --- | --- | --- |
| `modules/audit/audit.repo.ts` | `firstAfterField` | Đọc trường `after` theo bộ lọc `action`, không ghi audit |
| `modules/audit/public/audit.api.ts` | `firstAfterField` | Ủy quyền đọc trường `after` theo bộ lọc `action` |
| `modules/requests/status/rules/request-status-rules.policy.ts` | `ruleFor` | Ánh xạ chuỗi action sang quy tắc dựng inbox |
| `modules/requests/status/rules/request-status-rules.policy.ts` | `needsOf` | Ánh xạ chuỗi action sang nhu cầu dữ liệu inbox |
| `cli/seed/steps/budget.steps.ts` | `act` | Nhãn ghi log bước seed CLI, không phải sự kiện audit |

## Đột biến (chạy tay)

- **Commit 1:** Bỏ `\.` khỏi `actionPrefix` regex (`audit-event.dto.ts`) → `audit-event.dto.spec.ts` ĐỎ `1/8`; khôi phục → `8/8` PASS.
- **Commit 2:** Sửa `'NON_WORKING_DATE.ADDED'` → `'NON_WORKING_DATE.MUTATED'` ở `src/modules/operating-parameters/non-working-dates.service.ts:65` → `test/gates/audit-action-catalog.gate-spec.ts` ĐỎ Rule 1 (`NON_WORKING_DATE.MUTATED`) và Rule 2 (`NON_WORKING_DATE.ADDED`) (`2 failed, 10 passed`); `git restore` → `12/12` PASS.

## Kiểm nhanh Commit 2

- `pnpm openapi:export`: PASS (`openapi.json | 225 +`)
- `pnpm typecheck`: PASS
- `pnpm eslint`: PASS (`0` errors trên toàn bộ file chạm C-AUD + D-3 + test/support)
- `pnpm arch:check`: PASS (`3305 modules, 17926 dependencies`)
- `pnpm arch:capabilities --module audit`: PASS (`0` cycles)
- `pnpm rules:check`: PASS (`BE: 565 files, 4243 links, 0 errors`)
- `pnpm arch:routes && pnpm arch:docs:check`: PASS (`docs/generated/routes.md: 480 operations`)
- `CI=true pnpm jest src/modules/audit`: PASS (`7/7` suites, `58/58` tests)
- `CI=true pnpm jest src/modules/licensing/machine-account src/modules/licensing/provisioning src/modules/optimization/decision src/modules/requests/spend src/modules/requests/access-request src/modules/requests/group-request`: PASS (`76/76` suites, `1000/1000` tests)
- `CI=true pnpm test:gates`: PASS (`18/18` suites, `361/361` tests)
- Kiểm mã nội bộ trên `src/modules/audit/action-catalog` và `openapi.json`: `0` kết quả khớp.
- HTTP specs (`audit-events.http-spec.ts`, `audit-actions.http-spec.ts`), integration (`audit-events-http.integration-spec.ts`), OpenAPI presentation: viết xong, chạy trên CI GitHub.

## Toàn bộ 378 action & nhãn tiếng Việt (để Owner duyệt)

| # | `action` | Nhãn tiếng Việt | Module | `resourceTypes` |
| --- | --- | --- | --- | --- |
| 1 | `AI_INVOCATION.COMPLETED` | Hoàn tất lượt gọi AI tóm tắt hàng đợi | `ai-assist` | `AiInvocation` |
| 2 | `AI_INVOCATION.CONTENT_READ` | Super Admin đọc nội dung lượt gọi AI | `ai-assist` | `AiInvocation` |
| 3 | `AI_INVOCATION.FAILED` | Lượt gọi AI tóm tắt hàng đợi thất bại | `ai-assist` | `AiInvocation` |
| 4 | `AI_INVOCATION.PURGED` | Xóa sạch nội dung lượt gọi AI hết hạn lưu trữ | `ai-assist` | `AiInvocationContent` |
| 5 | `AI_INVOCATION.REQUESTED` | Gửi yêu cầu AI tóm tắt hàng đợi | `ai-assist` | `AiInvocation` |
| 6 | `BUDGET_ADJUSTMENT.APPROVED` | Phê duyệt đề nghị điều chỉnh ngân sách | `budgets` | `BUDGET_ADJUSTMENT` |
| 7 | `BUDGET_ADJUSTMENT.CREATED` | Tạo đề nghị điều chỉnh ngân sách | `budgets` | `BUDGET_ADJUSTMENT` |
| 8 | `BUDGET_ADJUSTMENT.PENDING` | Đề nghị điều chỉnh ngân sách ở trạng thái chờ duyệt | `budgets` | `BUDGET_ADJUSTMENT` |
| 9 | `BUDGET_ADJUSTMENT.REJECTED` | Từ chối đề nghị điều chỉnh ngân sách | `budgets` | `BUDGET_ADJUSTMENT` |
| 10 | `BUDGET_ATTACHMENT.ATTACHED` | Đính kèm tài liệu chứng từ vào ngân sách | `budgets` | `BUDGET_ATTACHMENT` |
| 11 | `BUDGET_ATTACHMENT.DECLARED` | Khai báo tệp đính kèm ngân sách chuẩn bị tải lên | `budgets` | `BUDGET_ATTACHMENT` |
| 12 | `BUDGET_ATTACHMENT.DISCARDED` | Hủy bỏ tệp đính kèm ngân sách chưa dùng | `budgets` | `BUDGET_ATTACHMENT` |
| 13 | `BUDGET_ATTACHMENT.EXPIRED` | Hết hạn phiên tải tệp đính kèm ngân sách | `budgets` | `BUDGET_ATTACHMENT` |
| 14 | `BUDGET_ATTACHMENT.LINK_ISSUED` | Cấp liên kết tải xuống tệp đính kèm ngân sách | `budgets` | `BUDGET_ATTACHMENT` |
| 15 | `BUDGET_ATTACHMENT.QUARANTINED` | Cách ly tệp đính kèm ngân sách không hợp lệ | `budgets` | `BUDGET_ATTACHMENT` |
| 16 | `BUDGET_ATTACHMENT.REMOVED` | Gỡ bỏ tệp đính kèm khỏi chứng từ ngân sách | `budgets` | `BUDGET_ATTACHMENT` |
| 17 | `BUDGET_ATTACHMENT.UPLOADED` | Hoàn tất tải lên tệp đính kèm ngân sách | `budgets` | `BUDGET_ATTACHMENT` |
| 18 | `BUDGET_COMMITMENT.ATTACHED` | Gắn cam kết ngân sách chờ vào phiên bản vừa duyệt | `budgets` | `BUDGET_COMMITMENT` |
| 19 | `BUDGET_COMMITMENT.CREATED` | Tạo mới / giữ cam kết ngân sách cho yêu cầu | `budgets` | `BUDGET_COMMITMENT` |
| 20 | `BUDGET_COMMITMENT.RELEASED` | Giải phóng phần cam kết ngân sách không dùng hết | `budgets` | `BUDGET_COMMITMENT` |
| 21 | `BUDGET_CYCLE.CREATED` | Tạo chu kỳ lập và duyệt ngân sách | `budgets` | `BudgetCycle` |
| 22 | `BUDGET_CYCLE.DELETED` | Xóa chu kỳ ngân sách chưa phát sinh dữ liệu | `budgets` | `BudgetCycle` |
| 23 | `BUDGET_CYCLE.OPENED` | Mở chu kỳ tiếp nhận đề xuất ngân sách | `budgets` | `BudgetCycle` |
| 24 | `BUDGET_CYCLE.UPDATED` | Cập nhật hạn mức hoặc thông tin chu kỳ ngân sách | `budgets` | `BudgetCycle` |
| 25 | `BUDGET_PROPOSAL.CLOSED_YEAR_END` | Đóng đề xuất ngân sách khi kết thúc năm tài chính | `budgets` | `BUDGET_PROPOSAL` |
| 26 | `BUDGET_PROPOSAL.RETURNED` | Trả lại đề xuất ngân sách cho trưởng phòng chỉnh sửa | `budgets` | `BUDGET_PROPOSAL` |
| 27 | `BUDGET_PROPOSAL.SUBMITTED` | Nộp đề xuất ngân sách phòng ban | `budgets` | `BUDGET_PROPOSAL` |
| 28 | `BUDGET_PROPOSAL.WITHDRAWN` | Rút lại đề xuất ngân sách đã nộp | `budgets` | `BUDGET_PROPOSAL` |
| 29 | `BUDGET_REVIEW.LINE_EXPLAINED` | Giải trình dòng rà soát ngân sách theo kỳ | `budgets` | `BudgetReviewLine` |
| 30 | `BUDGET_REVIEW.PERIOD_CLOSED` | Đóng kỳ rà soát thực chi ngân sách | `budgets` | `BudgetReviewPeriod` |
| 31 | `BUDGET_REVIEW.PERIOD_SIGNED` | Ký xác nhận kỳ rà soát ngân sách | `budgets` | `BudgetReviewPeriod` |
| 32 | `BUDGET_VERSION.APPROVED` | Phê duyệt phiên bản ngân sách chính thức | `budgets` | `BUDGET_VERSION` |
| 33 | `BUDGET_VERSION.CHANGES_REQUESTED` | Trả lại phiên bản ngân sách để Tài chính chỉnh sửa | `budgets` | `BUDGET_VERSION` |
| 34 | `BUDGET_VERSION.CLOSED_UNAPPROVED` | Đóng phiên bản ngân sách chưa duyệt cuối năm tài chính | `budgets` | `BUDGET_VERSION` |
| 35 | `BUDGET_VERSION.CREATED` | Tạo bản thảo phiên bản ngân sách | `budgets` | `BUDGET_VERSION` |
| 36 | `BUDGET_VERSION.EXPIRED` | Đánh dấu phiên bản ngân sách hết hiệu lực cuối năm | `budgets` | `BUDGET_VERSION` |
| 37 | `BUDGET_VERSION.SENT` | Gửi phiên bản ngân sách lên cấp phê duyệt chi | `budgets` | `BUDGET_VERSION` |
| 38 | `BUDGET_VERSION.UPDATED` | Cập nhật số liệu phiên bản ngân sách bản thảo | `budgets` | `BUDGET_VERSION` |
| 39 | `INVOICE.RECORDED` | Ghi nhận chi phí hóa đơn vào sổ ngân sách | `budgets` | `INVOICE` |
| 40 | `SEAT_MONTH.CHARGED` | Kết chuyển chi phí thuê bao theo tháng vào ngân sách | `budgets` | `SUBSCRIPTION` |
| 41 | `APPLICATION.CREATED` | Tạo mới phần mềm trong danh mục | `catalog` | `Application` |
| 42 | `APPLICATION.RESPONSIBILITY_TRANSFERRED` | Chuyển giao IT Admin phụ trách phần mềm | `catalog` | `Application` |
| 43 | `APPLICATION.RETIRED` | Ngừng sử dụng (retire) phần mềm trong danh mục | `catalog` | `Application` |
| 44 | `APPLICATION.UPDATED` | Cập nhật thông tin phần mềm | `catalog` | `Application` |
| 45 | `CONTRACT.CREATED` | Tạo mới hợp đồng phần mềm | `catalog` | `Contract` |
| 46 | `CONTRACT.SUBSCRIPTION_LINKED` | Liên kết thuê bao vào hợp đồng | `catalog` | `Contract` |
| 47 | `CONTRACT.SUBSCRIPTION_UNLINKED` | Gỡ liên kết thuê bao khỏi hợp đồng | `catalog` | `Contract` |
| 48 | `CONTRACT.UPDATED` | Cập nhật thông tin hợp đồng | `catalog` | `Contract` |
| 49 | `DOCUMENT.ATTACHED` | Gắn tài liệu vào hợp đồng hoặc chứng từ cấp quyền | `catalog` | `DocumentAttachment` |
| 50 | `DOCUMENT.CREATED` | Khai báo tài liệu tải lên cho hợp đồng / chứng từ | `catalog` | `DocumentAttachment` |
| 51 | `DOCUMENT.EXPIRED` | Đánh dấu hết hạn phiên tải lên tài liệu | `catalog` | `DocumentAttachment` |
| 52 | `DOCUMENT.LINK_ISSUED` | Cấp liên kết tải xuống tài liệu | `catalog` | `DocumentAttachment` |
| 53 | `DOCUMENT.QUARANTINED` | Cách ly tài liệu không vượt kiểm tra an toàn | `catalog` | `DocumentAttachment` |
| 54 | `DOCUMENT.UPLOADED` | Hoàn tất tải lên tài liệu hợp đồng / chứng từ | `catalog` | `DocumentAttachment` |
| 55 | `FUNCTIONAL_GROUP.CREATED` | Tạo nhóm chức năng phân loại phần mềm | `catalog` | `FunctionalGroup` |
| 56 | `FUNCTIONAL_GROUP.UPDATED` | Cập nhật nhóm chức năng phân loại phần mềm | `catalog` | `FunctionalGroup` |
| 57 | `LICENSE_LOT.CREATED` | Tạo mới lô bản quyền phần mềm | `catalog` | `LicenseLot` |
| 58 | `LICENSE_LOT.RESPONSIBLE_CHANGED` | Đổi người phụ trách lô bản quyền | `catalog` | `LicenseLot` |
| 59 | `LICENSE_LOT.RESPONSIBLE_TRANSFERRED` | Chuyển giao người phụ trách lô bản quyền hàng loạt | `catalog` | `LicenseLot` |
| 60 | `LICENSE_LOT.UPDATED` | Cập nhật thông tin lô bản quyền | `catalog` | `LicenseLot` |
| 61 | `PLAN_TERMS.SET` | Thiết lập điều khoản gói bản quyền | `catalog` | `Plan` |
| 62 | `PLAN.CREATED` | Tạo mới gói bản quyền của phần mềm | `catalog` | `Plan` |
| 63 | `PLAN.UPDATED` | Cập nhật cấu hình hoặc đơn giá tham khảo của gói bản quyền | `catalog` | `Plan` |
| 64 | `SEAT_LEDGER.REDUCTION_RECORDED` | Ghi nhận giảm số lượng seat trên sổ theo dõi | `catalog` | `SeatChange` |
| 65 | `SEAT_LEDGER.VENDOR_RECORDED` | Ghi nhận biến động seat phía nhà cung cấp trên sổ | `catalog` | `SeatChange` |
| 66 | `SEAT_PURCHASE.RECORDED` | Ghi nhận giao dịch mua bổ sung seat / lô bản quyền | `catalog` | `SeatPurchase` |
| 67 | `SUBSCRIPTION_LINE.ADDED` | Thêm dòng giá vào thuê bao | `catalog` | `SUBSCRIPTION_LINE` |
| 68 | `SUBSCRIPTION_LINE.UPDATED` | Cập nhật dòng giá của thuê bao | `catalog` | `SUBSCRIPTION_LINE` |
| 69 | `SUBSCRIPTION.COMPLETED` | Đánh dấu thuê bao đã hết kỳ hoặc hoàn tất | `catalog` | `Subscription` |
| 70 | `SUBSCRIPTION.CREATED` | Tạo mới thuê bao phần mềm | `catalog` | `Subscription` |
| 71 | `SUBSCRIPTION.NOTICE_DEADLINE_CONFIRMED` | Xác nhận hạn báo hủy / gia hạn thuê bao | `catalog` | `Subscription` |
| 72 | `SUBSCRIPTION.RENEWED` | Gia hạn kỳ mới cho thuê bao | `catalog` | `Subscription` |
| 73 | `SUBSCRIPTION.RESPONSIBILITY_TRANSFERRED` | Chuyển giao người phụ trách thuê bao hàng loạt | `catalog` | `Subscription` |
| 74 | `SUBSCRIPTION.RESPONSIBLE_CHANGED` | Đổi người phụ trách thuê bao | `catalog` | `Subscription` |
| 75 | `SUBSCRIPTION.UPDATED` | Cập nhật thông tin thuê bao | `catalog` | `Subscription` |
| 76 | `VENDOR_GROUP.CREATED` | Tạo nhóm chuẩn trong từ điển nhà cung cấp | `catalog` | `VendorGroup` |
| 77 | `VENDOR_GROUP.UPDATED` | Cập nhật nhóm chuẩn trong từ điển nhà cung cấp | `catalog` | `VendorGroup` |
| 78 | `VENDOR_PROPOSAL.RAISED` | Gửi đề xuất bổ sung vào từ điển nhà cung cấp | `catalog` | `VendorDictionaryProposal` |
| 79 | `VENDOR_PROPOSAL.RESOLVED` | Xử lý đề xuất bổ sung từ điển nhà cung cấp | `catalog` | `VendorDictionaryProposal` |
| 80 | `VENDOR_SERVICE_LINE.CREATED` | Tạo dòng dịch vụ trong từ điển nhà cung cấp | `catalog` | `VendorServiceLine` |
| 81 | `VENDOR_SERVICE_LINE.UPDATED` | Cập nhật dòng dịch vụ trong từ điển nhà cung cấp | `catalog` | `VendorServiceLine` |
| 82 | `VENDOR.CREATED` | Tạo mới nhà cung cấp phần mềm | `catalog` | `Vendor` |
| 83 | `VENDOR.DICTIONARY_GROUP_ADOPTED` | Áp dụng nhóm chuẩn từ từ điển nhà cung cấp | `catalog` | `Vendor` |
| 84 | `WORKSPACE.ADMINS_SET` | Cập nhật danh sách quản trị viên workspace | `catalog` | `Workspace` |
| 85 | `WORKSPACE.CREATED` | Tạo mới workspace triển khai phần mềm | `catalog` | `Workspace` |
| 86 | `WORKSPACE.RESPONSIBLE_CHANGED` | Đổi người phụ trách workspace | `catalog` | `Workspace` |
| 87 | `WORKSPACE.RESPONSIBLE_TRANSFERRED` | Chuyển giao người phụ trách workspace hàng loạt | `catalog` | `Workspace` |
| 88 | `WORKSPACE.UPDATED` | Cập nhật thông tin workspace | `catalog` | `Workspace` |
| 89 | `EMPLOYEE_IMPORT.CANCELLED` | Hủy phiên nhập danh sách nhân sự | `data-import` | `EmployeeImport` |
| 90 | `EMPLOYEE_IMPORT.CONFIRMED` | Xác nhận áp dụng phiên nhập danh sách nhân sự | `data-import` | `EmployeeImport` |
| 91 | `EMPLOYEE_IMPORT.UPLOADED` | Tải lên tệp nhập danh sách nhân sự | `data-import` | `EmployeeImport` |
| 92 | `SEAT_BASELINE_IMPORT.CANCELLED` | Hủy phiên nhập dữ liệu nền bản quyền hiện có | `data-import` | `SeatBaselineImport` |
| 93 | `SEAT_BASELINE_IMPORT.CONFIRMED` | Xác nhận áp dụng dữ liệu nền bản quyền hiện có | `data-import` | `SeatBaselineImport` |
| 94 | `SEAT_BASELINE_IMPORT.UPLOADED` | Tải lên tệp dữ liệu nền bản quyền hiện có | `data-import` | `SeatBaselineImport` |
| 95 | `DEVICE_ACKNOWLEDGEMENT.RECORDED` | Nhân viên xác nhận thông báo giám sát thiết bị | `devices` | `DeviceRegistration` |
| 96 | `DEVICE_CREDENTIAL.ISSUED` | Cấp credential mới cho collector trên thiết bị | `devices` | `DeviceCredential` |
| 97 | `DEVICE_CREDENTIAL.REVOKED` | Thu hồi credential của collector trên thiết bị | `devices` | `DeviceCredential` |
| 98 | `DEVICE_CREDENTIAL.ROTATED` | Xoay vòng credential collector trên thiết bị | `devices` | `DeviceCredential` |
| 99 | `DEVICE_ENROLLMENT_CODE.CREATED` | Tạo mã ghi danh thiết bị cho collector | `devices` | `DeviceRegistration` |
| 100 | `DEVICE_REGISTRATION.COLLECTOR_ENABLED` | Bật trạng thái cài đặt collector trên lượt đăng ký thiết bị | `devices` | `DeviceRegistration` |
| 101 | `DEVICE_REGISTRATION.ENDED` | Kết thúc lượt giao giữ thiết bị hiện tại | `devices` | `DeviceRegistration` |
| 102 | `DEVICE_RETURN_TASK.CANCELLED` | Hủy tác vụ thu hồi thiết bị | `devices` | `DeviceReturnTask` |
| 103 | `DEVICE_RETURN_TASK.COMPLETED` | Hoàn tất tác vụ thu hồi thiết bị | `devices` | `DeviceReturnTask` |
| 104 | `DEVICE_RETURN_TASK.DUE_CHANGED` | Thay đổi hạn thu hồi thiết bị | `devices` | `DeviceReturnTask` |
| 105 | `DEVICE_RETURN_TASK.OPENED` | Mở tác vụ thu hồi thiết bị | `devices` | `DeviceReturnTask` |
| 106 | `DEVICE_SIGNATURE_RECORD.RECORDED` | Ghi nhận biên bản ký nhận thiết bị | `devices` | `DeviceRegistration` |
| 107 | `DEVICE_STOP_REQUEST.COMPLETED` | Hoàn tất yêu cầu ngừng sử dụng phần mềm trên thiết bị | `devices` | `DeviceStopRequest` |
| 108 | `DEVICE_STOP_REQUEST.CREATED` | Mở yêu cầu ngừng sử dụng phần mềm trên thiết bị | `devices` | `DeviceStopRequest` |
| 109 | `DEVICE.CONDITION_CHANGED` | Thay đổi tình trạng vật lý thiết bị | `devices` | `ManagedDevice` |
| 110 | `DEVICE.HOLDER_CHANGED` | Chuyển người giữ thiết bị | `devices` | `ManagedDevice` |
| 111 | `DEVICE.INITIAL_RECORDED` | Ghi nhận lần đầu thông tin thiết bị hiện có | `devices` | `ManagedDevice` |
| 112 | `DEVICE.REGISTERED` | Đăng ký thiết bị mới vào hệ thống | `devices` | `ManagedDevice` |
| 113 | `DEVICE.REPLACED` | Thay thế thiết bị cũ bằng thiết bị mới | `devices` | `ManagedDevice` |
| 114 | `DEVICE.RETIRED` | Ngừng sử dụng (retire) thiết bị | `devices` | `ManagedDevice` |
| 115 | `DEVICE.RETURNED` | Ghi nhận đã thu hồi thiết bị về kho | `devices` | `ManagedDevice` |
| 116 | `DEVICE.UPDATED` | Cập nhật thuộc tính thiết bị | `devices` | `ManagedDevice` |
| 117 | `DEVICE.VOIDED` | Hủy bỏ bản ghi thiết bị nhập sai | `devices` | `ManagedDevice` |
| 118 | `MONITORING_NOTICE.PUBLISHED` | Xuất bản phiên bản thông báo giám sát thiết bị | `devices` | `MonitoringNoticeVersion` |
| 119 | `VENDOR_TAX_PROFILE.DECLARED` | Khai báo hồ sơ thuế nhà cung cấp | `finance` | `VendorTaxProfile` |
| 120 | `APP_USER.ACTIVATED` | Kích hoạt tài khoản người dùng qua liên kết mời | `identity-access` | `AppUser` |
| 121 | `APP_USER.CREATED` | Tạo tài khoản người dùng mới | `identity-access` | `AppUser` |
| 122 | `APP_USER.INVITATION_SENT` | Gửi email mời kích hoạt tài khoản | `identity-access` | `AppUser` |
| 123 | `APP_USER.LOCKED` | Khóa tài khoản người dùng | `identity-access` | `AppUser` |
| 124 | `APP_USER.LOGIN_EMAIL_CHANGED` | Cập nhật email đăng nhập của tài khoản | `identity-access` | `AppUser` |
| 125 | `APP_USER.PASSWORD_CHANGED` | Người dùng tự đổi mật khẩu khi đang đăng nhập | `identity-access` | `AppUser` |
| 126 | `APP_USER.PASSWORD_RESET` | Đặt lại mật khẩu thành công qua liên kết khôi phục | `identity-access` | `AppUser` |
| 127 | `APP_USER.PASSWORD_RESET_REQUESTED` | Yêu cầu gửi liên kết đặt lại mật khẩu | `identity-access` | `AppUser` |
| 128 | `APP_USER.UNLOCKED` | Mở khóa tài khoản người dùng | `identity-access` | `AppUser` |
| 129 | `PROFILE.AVATAR_CHANGED` | Đổi ảnh đại diện hồ sơ cá nhân | `identity-access` | `AppUser` |
| 130 | `PROFILE.AVATAR_REMOVED` | Người dùng tự gỡ ảnh đại diện | `identity-access` | `AppUser` |
| 131 | `PROFILE.AVATAR_REMOVED_BY_ADMIN` | Quản trị viên gỡ ảnh đại diện của tài khoản | `identity-access` | `AppUser` |
| 132 | `PROFILE.WORK_PHONE_CHANGED` | Cập nhật số điện thoại công việc trong hồ sơ cá nhân | `identity-access` | `AppUser` |
| 133 | `ROLE.CHANGED` | Thay đổi vai trò trực tiếp của tài khoản | `identity-access` | `AppUser` |
| 134 | `ROLE.GRANTED` | Gán vai trò trực tiếp cho tài khoản | `identity-access` | `AppUser` |
| 135 | `SESSION.REVOKED` | Thu hồi phiên đăng nhập của người dùng | `identity-access` | `AuthSession` |
| 136 | `SUPER_ADMIN.RECOVERY_ACCOUNT_CREATED` | Tạo tài khoản kế nhiệm qua quy trình khôi phục Super Admin | `identity-access` | `AppUser` |
| 137 | `SUPER_ADMIN.RECOVERY_COMPLETED` | Hoàn tất quy trình khôi phục quyền Super Admin | `identity-access` | `AppUser` |
| 138 | `SUPER_ADMIN.RECOVERY_LINK_ISSUED` | Phát hành liên kết khôi phục mật khẩu Super Admin | `identity-access` | `AppUser` |
| 139 | `SUPER_ADMIN.RECOVERY_UNLOCKED` | Mở khóa tài khoản qua quy trình khôi phục Super Admin | `identity-access` | `AppUser` |
| 140 | `SUPER_ADMIN.TRANSFERRED_IN` | Trao quyền Super Admin cho tài khoản mới | `identity-access` | `AppUser` |
| 141 | `SUPER_ADMIN.TRANSFERRED_OUT` | Thu hồi quyền Super Admin từ tài khoản cũ khi chuyển giao | `identity-access` | `AppUser` |
| 142 | `DEMO_DATASET.ACCOUNT_CREATED` | Tạo tài khoản mẫu trong bộ dữ liệu demo | `installation` | `AppUser` |
| 143 | `DEMO_DATASET.BUDGET_CYCLE_LOCKED` | Khóa chu kỳ ngân sách mẫu trong bộ dữ liệu demo | `installation` | `BudgetCycle` |
| 144 | `INSTALLATION.COST_CENTER_CREATED` | Tạo Cost Center khởi tạo khi cài đặt hệ thống (cài đặt cũ) | `installation` | `CostCenter` (exempt) |
| 145 | `INSTALLATION.DEPARTMENT_CREATED` | Tạo phòng ban khởi tạo khi cài đặt hệ thống | `installation` | `Department` |
| 146 | `INSTALLATION.EMPLOYEE_CREATED` | Tạo nhân sự khởi tạo khi cài đặt hệ thống | `installation` | `Employee` |
| 147 | `INSTALLATION.ORGANIZATION_CREATED` | Khởi tạo tổ chức khi cài đặt hệ thống | `installation` | `Organization` |
| 148 | `INSTALLATION.SUPER_ADMIN_CREATED` | Tạo tài khoản Super Admin đầu tiên khi cài đặt hệ thống | `installation` | `AppUser` |
| 149 | `DEPARTMENT_SOFTWARE.ENTRY_ADDED` | Thêm phần mềm vào danh mục phòng ban | `licensing` | `DepartmentSoftwareEntry` |
| 150 | `DEPARTMENT_SOFTWARE.ENTRY_REMOVED` | Gỡ phần mềm khỏi danh mục phòng ban | `licensing` | `DepartmentSoftwareEntry` |
| 151 | `DEPARTMENT_SOFTWARE.PROPOSAL_ACCEPTED` | Chấp nhận đề xuất thêm phần mềm cho phòng ban | `licensing` | `DepartmentSoftwareProposal` |
| 152 | `DEPARTMENT_SOFTWARE.PROPOSAL_REJECTED` | Từ chối đề xuất thêm phần mềm cho phòng ban | `licensing` | `DepartmentSoftwareProposal` |
| 153 | `DEPARTMENT_SOFTWARE.PROPOSED` | Gửi đề xuất thêm phần mềm cho phòng ban | `licensing` | `DepartmentSoftwareProposal` |
| 154 | `DEVICE_ACTIVATION.CLOSED` | Đóng đầu việc kích hoạt thiết bị | `licensing` | `DeviceActivation` |
| 155 | `DEVICE_ACTIVATION.MOVED` | Chuyển bản quyền sang thiết bị mới | `licensing` | `DeviceActivation` |
| 156 | `DEVICE_ACTIVATION.OPENED` | Mở đầu việc kích hoạt trên thiết bị | `licensing` | `DeviceActivation` |
| 157 | `LICENSE_ASSIGNMENT.CANCELLED` | Hủy phân bổ bản quyền phần mềm | `licensing` | `LicenseAssignment` |
| 158 | `LICENSE_ASSIGNMENT.CREATED` | Tạo phân bổ bản quyền phần mềm | `licensing` | `LicenseAssignment` |
| 159 | `LICENSE_ASSIGNMENT.END_REVERSED` | Hoàn tác kết thúc phân bổ bản quyền | `licensing` | `LicenseAssignment` |
| 160 | `LICENSE_ASSIGNMENT.ENDED` | Kết thúc phân bổ bản quyền phần mềm | `licensing` | `LicenseAssignment` |
| 161 | `LICENSE_ASSIGNMENT.EXPIRY_REMINDER` | Gửi nhắc nhở phân bổ bản quyền sắp hết hạn | `licensing` | `LicenseAssignment` |
| 162 | `LICENSE_ASSIGNMENT.FAILED` | Đánh dấu phân bổ bản quyền thất bại | `licensing` | `LicenseAssignment` |
| 163 | `LICENSE_ASSIGNMENT.MACHINE_ACCOUNT_FLAGGED` | Đánh dấu tài khoản máy dùng chung | `licensing` | `LicenseAssignment` |
| 164 | `LICENSE_ASSIGNMENT.MACHINE_ACCOUNT_NOTE_CHANGED` | Cập nhật ghi chú tài khoản máy dùng chung | `licensing` | `LicenseAssignment` |
| 165 | `LICENSE_ASSIGNMENT.MACHINE_ACCOUNT_UNFLAGGED` | Gỡ đánh dấu tài khoản máy dùng chung | `licensing` | `LicenseAssignment` |
| 166 | `LICENSE_ASSIGNMENT.RENEWAL_WINDOW_OPENED` | Mở cửa sổ gia hạn phân bổ bản quyền | `licensing` | `LicenseAssignment` |
| 167 | `LICENSE_KEY.ASSIGNED` | Cấp khóa bản quyền cho phân bổ | `licensing` | `LicenseKey` |
| 168 | `LICENSE_KEY.IMPORTED` | Nhập lô khóa bản quyền vào kho | `licensing` | `LicenseLot` |
| 169 | `LICENSE_KEY.MAX_ACTIVATIONS_RAISED` | Tăng giới hạn số lần kích hoạt khóa bản quyền | `licensing` | `LicenseKey` |
| 170 | `LICENSE_KEY.RETURNED_TO_STORE` | Thu hồi khóa bản quyền về kho | `licensing` | `LicenseKey` |
| 171 | `LICENSE_KEY.REVEALED` | Xem mã khóa bản quyền phần mềm | `licensing` | `LicenseKey` |
| 172 | `LICENSE_KEY.WITHDRAWN` | Thu hồi hoặc vô hiệu hóa khóa bản quyền | `licensing` | `LicenseKey` |
| 173 | `PROVISIONING_TASK.ACCESS_CUT` | Xác nhận đã cắt quyền truy cập phần mềm | `licensing` | `ProvisioningTask` |
| 174 | `PROVISIONING_TASK.CANCELLED` | Hủy tác vụ cấp phát hoặc thu hồi bản quyền | `licensing` | `ProvisioningTask` |
| 175 | `PROVISIONING_TASK.CLAIMED` | Quản trị viên nhận xử lý tác vụ cấp phát | `licensing` | `ProvisioningTask` |
| 176 | `PROVISIONING_TASK.CLOSED_FAILED` | Đóng tác vụ cấp phát ở trạng thái thất bại | `licensing` | `ProvisioningTask` |
| 177 | `PROVISIONING_TASK.COMPLETED` | Hoàn tất tác vụ cấp phát bản quyền | `licensing` | `ProvisioningTask` |
| 178 | `PROVISIONING_TASK.CREATED` | Tạo tác vụ cấp phát hoặc thu hồi bản quyền | `licensing` | `ProvisioningTask` |
| 179 | `PROVISIONING_TASK.FAILED` | Đánh dấu tác vụ cấp phát thất bại | `licensing` | `ProvisioningTask` |
| 180 | `PROVISIONING_TASK.FAILURE_RECORDED` | Ghi nhận lý do thất bại của tác vụ cấp phát | `licensing` | `ProvisioningTask` |
| 181 | `PROVISIONING_TASK.HANDED_OFF` | Bàn giao tác vụ cấp phát sang quản trị viên khác | `licensing` | `ProvisioningTask` |
| 182 | `PROVISIONING_TASK.PURCHASE_REFUSED` | Từ chối mua thêm bản quyền từ hàng đợi cấp phát | `licensing` | `AccessRequest` |
| 183 | `PROVISIONING_TASK.REASON_WITHDRAWN` | Gỡ một lý do thu hồi khỏi tác vụ thu hồi | `licensing` | `ProvisioningTask` |
| 184 | `PROVISIONING_TASK.RETRY_REQUESTED` | Yêu cầu thử lại tác vụ cấp phát thất bại | `licensing` | `ProvisioningTask` |
| 185 | `PROVISIONING_TASK.REVOCATION_COMPLETED` | Hoàn tất tác vụ thu hồi bản quyền | `licensing` | `ProvisioningTask` |
| 186 | `PROVISIONING_TASK.REVOCATION_OPENED` | Mở tác vụ thu hồi bản quyền | `licensing` | `ProvisioningTask` |
| 187 | `PROVISIONING_TASK.REVOCATION_REASON_ADDED` | Bổ sung lý do thu hồi vào tác vụ thu hồi | `licensing` | `ProvisioningTask` |
| 188 | `SAAS_ISSUE.ASSIGNED` | Phân công xử lý sự cố tài khoản SaaS | `licensing` | `SaasIssue` |
| 189 | `SAAS_ISSUE.CLOSED` | Đóng sự cố tài khoản SaaS | `licensing` | `SaasIssue` |
| 190 | `SAAS_ISSUE.DUPLICATED` | Đánh dấu sự cố tài khoản SaaS trùng lặp | `licensing` | `SaasIssue` |
| 191 | `SAAS_ISSUE.MESSAGE_ADDED` | Thêm trao đổi vào sự cố tài khoản SaaS | `licensing` | `SaasIssue` |
| 192 | `SAAS_ISSUE.REOPENED` | Mở lại sự cố tài khoản SaaS | `licensing` | `SaasIssue` |
| 193 | `SAAS_ISSUE.RESOLVED` | Đánh dấu đã khắc phục sự cố tài khoản SaaS | `licensing` | `SaasIssue` |
| 194 | `SAAS_ISSUE.RESPONSE_OVERDUE` | Cảnh báo sự cố tài khoản SaaS quá hạn phản hồi | `licensing` | `SaasIssue` |
| 195 | `SAAS_ISSUE.SUBMITTED` | Gửi báo cáo sự cố tài khoản SaaS | `licensing` | `SaasIssue` |
| 196 | `SAAS_ISSUE.TRANSITIONED` | Chuyển trạng thái xử lý sự cố tài khoản SaaS | `licensing` | `SaasIssue` |
| 197 | `SEAT_BASELINE.CLOSED` | Chốt và đóng dữ liệu nền bản quyền hiện có | `licensing` | `SeatBaseline` |
| 198 | `SUBSCRIPTION_RENEWAL.ALERT_SENT` | Gửi cảnh báo gói thuê bao sắp hết hạn | `licensing` | `Subscription` |
| 199 | `SUBSCRIPTION_RENEWAL.DATA_QUALITY_WARNED` | Cảnh báo thiếu dữ liệu chất lượng trước gia hạn | `licensing` | `Subscription` |
| 200 | `SUBSCRIPTION_RENEWAL.OUTCOME_RECORDED` | Ghi nhận kết quả xử lý đề xuất gia hạn thuê bao | `licensing` | `SubscriptionRenewal` |
| 201 | `SUBSCRIPTION_RENEWAL.PROPOSED` | Tạo đề xuất gia hạn gói thuê bao phần mềm | `licensing` | `SubscriptionRenewal` |
| 202 | `SUBSCRIPTION.AUTO_RENEWAL_INCIDENT` | Ghi nhận sự cố tự động gia hạn gói thuê bao | `licensing` | `Subscription` |
| 203 | `SUBSCRIPTION.EXPIRY_MARKED` | Đánh dấu gói thuê bao phần mềm hết hạn | `licensing` | `Subscription` |
| 204 | `NON_WORKING_DATE.ADDED` | Thêm ngày nghỉ lễ / không làm việc | `operating-parameters` | `NonWorkingDate` |
| 205 | `NON_WORKING_DATE.REMOVED` | Xóa ngày không làm việc | `operating-parameters` | `NonWorkingDate` |
| 206 | `NON_WORKING_DATE.RENAMED` | Đổi lý do / tên ngày không làm việc | `operating-parameters` | `NonWorkingDate` |
| 207 | `PARAMETER.CHANGED` | Thay đổi tham số vận hành hệ thống | `operating-parameters` | `OperatingParameter` |
| 208 | `GHOST_SEAT_THRESHOLD.DELETED` | Xóa ngưỡng rà soát ghế nhàn rỗi theo gói phần mềm | `optimization` | `GHOST_SEAT_THRESHOLD` |
| 209 | `GHOST_SEAT_THRESHOLD.SET` | Thiết lập ngưỡng rà soát ghế nhàn rỗi theo gói phần mềm | `optimization` | `GHOST_SEAT_THRESHOLD` |
| 210 | `GHOST_SEAT.ACTIVITY_AFTER_DECISION` | Ghi nhận hoạt động phát sinh sau quyết định thu hồi ghế nhàn rỗi | `optimization` | `GHOST_SEAT_RECOMMENDATION` |
| 211 | `GHOST_SEAT.CLOSED` | Đóng đề xuất thu hồi ghế nhàn rỗi | `optimization` | `GHOST_SEAT_RECOMMENDATION` |
| 212 | `GHOST_SEAT.CREATED` | Tạo đề xuất thu hồi ghế phần mềm nhàn rỗi | `optimization` | `GHOST_SEAT_RECOMMENDATION` |
| 213 | `GHOST_SEAT.DECIDED` | Quyết định phương án xử lý ghế phần mềm nhàn rỗi | `optimization` | `GHOST_SEAT_RECOMMENDATION` |
| 214 | `GHOST_SEAT.ESCALATED` | Leo thang đề xuất ghế nhàn rỗi quá hạn phản hồi | `optimization` | `GHOST_SEAT_RECOMMENDATION` |
| 215 | `GHOST_SEAT.EXEMPTION_REMINDED` | Nhắc rà soát lại quyền miễn trừ thu hồi ghế nhàn rỗi | `optimization` | `GHOST_SEAT_RECOMMENDATION` |
| 216 | `GHOST_SEAT.G1_UPDATED` | Cập nhật mốc cảnh báo ghế nhàn rỗi sau quy tắc mới | `optimization` | `GHOST_SEAT_RECOMMENDATION` |
| 217 | `GHOST_SEAT.HEAD_ASSIGNED` | Gán trưởng bộ phận xử lý đề xuất ghế nhàn rỗi | `optimization` | `GHOST_SEAT_RECOMMENDATION` |
| 218 | `GHOST_SEAT.HOLDER_LEFT_MARKED` | Đánh dấu người giữ ghế đã nghỉ hoặc chuyển phòng ban | `optimization` | `GHOST_SEAT_RECOMMENDATION` |
| 219 | `GHOST_SEAT.LEFT_TO_EXPIRE` | Chuyển đề xuất ghế nhàn rỗi sang chờ hết hạn tự nhiên | `optimization` | `GHOST_SEAT_RECOMMENDATION` |
| 220 | `GHOST_SEAT.OVERDUE_NOTICED` | Gửi cảnh báo quá hạn xử lý ghế phần mềm nhàn rỗi | `optimization` | `GHOST_SEAT_RECOMMENDATION` |
| 221 | `GHOST_SEAT.PAUSED` | Tạm dừng xử lý đề xuất thu hồi ghế nhàn rỗi | `optimization` | `GHOST_SEAT_RECOMMENDATION` |
| 222 | `GHOST_SEAT.RECLAIM_OPENED` | Mở luồng thu hồi ghế phần mềm nhàn rỗi | `optimization` | `GHOST_SEAT_RECOMMENDATION` |
| 223 | `GHOST_SEAT.REOPENED` | Mở lại đề xuất xử lý ghế phần mềm nhàn rỗi | `optimization` | `GHOST_SEAT_RECOMMENDATION` |
| 224 | `GHOST_SEAT.RESUMED` | Tiếp tục xử lý đề xuất ghế nhàn rỗi | `optimization` | `GHOST_SEAT_RECOMMENDATION` |
| 225 | `GHOST_SEAT.RETURNED` | Trả lại đề xuất ghế nhàn rỗi do sai người quyết định | `optimization` | `GHOST_SEAT_RECOMMENDATION` |
| 226 | `GHOST_SEAT.ROUTED` | Điều phối đề xuất ghế nhàn rỗi tới người xử lý | `optimization` | `GHOST_SEAT_RECOMMENDATION` |
| 227 | `GHOST_SEAT.RULE_RUN_REQUESTED` | Chạy quy tắc rà soát ghế phần mềm nhàn rỗi | `optimization` | `GHOST_SEAT_RULE_RUN` |
| 228 | `GHOST_SEAT.SUPERSEDED` | Thay thế đề xuất ghế nhàn rỗi bởi hồ sơ mới hơn | `optimization` | `GHOST_SEAT_RECOMMENDATION` |
| 229 | `GHOST_SEAT.TIER_RAISED` | Nâng cấp mức cảnh báo đề xuất ghế nhàn rỗi | `optimization` | `GHOST_SEAT_RECOMMENDATION` |
| 230 | `GHOST_SEAT.WAITING_FOR_HEAD` | Đưa đề xuất ghế nhàn rỗi vào hàng chờ trưởng bộ phận | `optimization` | `GHOST_SEAT_RECOMMENDATION` |
| 231 | `COST_CENTER_DIRECTION.ACTIVATED` | Kích hoạt mô hình liên kết Cost Center theo hướng mới | `organization` | `Organization` |
| 232 | `COST_CENTER.CREATED` | Tạo mới Cost Center | `organization` | `CostCenter` |
| 233 | `COST_CENTER.DEACTIVATED` | Ngừng hoạt động Cost Center | `organization` | `CostCenter` |
| 234 | `COST_CENTER.DEPARTMENT_LINKED_BY_PROCEDURE` | Gắn phòng ban vào Cost Center qua quy trình vận hành | `organization` | `CostCenter` |
| 235 | `COST_CENTER.RENAMED` | Đổi tên Cost Center | `organization` | `CostCenter` |
| 236 | `DEPARTMENT_IT_SUBSTITUTE.APPOINTED` | Chỉ định IT Admin thay thế phụ trách phòng ban | `organization` | `DepartmentItSubstitute` |
| 237 | `DEPARTMENT_IT_SUBSTITUTE.ENDED` | Kết thúc phân công IT Admin thay thế cho phòng ban | `organization` | `DepartmentItSubstitute` |
| 238 | `DEPARTMENT.AVATAR_CHANGED` | Đổi ảnh đại diện phòng ban | `organization` | `Department` |
| 239 | `DEPARTMENT.AVATAR_REMOVED` | Gỡ ảnh đại diện phòng ban | `organization` | `Department` |
| 240 | `DEPARTMENT.CREATED` | Tạo mới phòng ban | `organization` | `Department` |
| 241 | `DEPARTMENT.DEACTIVATED` | Ngừng hoạt động phòng ban | `organization` | `Department` |
| 242 | `DEPARTMENT.HEAD_ASSIGNED` | Bổ nhiệm trưởng phòng ban | `organization` | `Department` |
| 243 | `DEPARTMENT.HEAD_VACATED` | Kết thúc nhiệm kỳ trưởng phòng ban | `organization` | `Department` |
| 244 | `DEPARTMENT.SUCCESSOR_CLEARED` | Hủy chỉ định người kế nhiệm trưởng phòng | `organization` | `Department` |
| 245 | `DEPARTMENT.SUCCESSOR_DESIGNATED` | Chỉ định người kế nhiệm trưởng phòng | `organization` | `Department` |
| 246 | `DEPARTMENT.UPDATED` | Cập nhật thông tin phòng ban | `organization` | `Department` |
| 247 | `EMPLOYEE.CREATED` | Tạo mới hồ sơ nhân sự (thủ công hoặc qua nhập tệp) | `organization` | `Employee` |
| 248 | `EMPLOYEE.FIRST_PLACED` | Ghi nhận phân bổ công tác đầu tiên cho nhân sự | `organization` | `Employee` |
| 249 | `EMPLOYEE.FIRST_PLACEMENT_CORRECTED` | Hiệu chỉnh thông tin phân bổ công tác đầu tiên | `organization` | `Employee` |
| 250 | `EMPLOYEE.OFFICIAL_FIELDS_CHANGED` | Cập nhật thông tin chính thức của nhân sự | `organization` | `Employee` |
| 251 | `UNPLACED_WORK_DESIGNATION.APPOINTED` | Chỉ định IT Admin phụ trách công việc chưa gắn phòng ban | `organization` | `UnplacedWorkItDesignation` |
| 252 | `UNPLACED_WORK_DESIGNATION.ENDED` | Kết thúc chỉ định IT Admin cho công việc chưa gắn phòng ban | `organization` | `UnplacedWorkItDesignation` |
| 253 | `DEPARTMENT_TRANSFER.CANCELLED` | Hủy hồ sơ chuyển phòng ban của nhân sự | `personnel` | `DepartmentTransfer` |
| 254 | `DEPARTMENT_TRANSFER.CLOSED` | Đóng hồ sơ chuyển phòng ban của nhân sự | `personnel` | `DepartmentTransfer` |
| 255 | `DEPARTMENT_TRANSFER.EFFECTIVE` | Áp dụng hiệu lực chuyển phòng ban của nhân sự | `personnel` | `DepartmentTransfer` |
| 256 | `DEPARTMENT_TRANSFER.GRACE_OPENED` | Mở thời gian ân hạn sử dụng phần mềm sau chuyển phòng ban | `personnel` | `DepartmentTransfer` |
| 257 | `DEPARTMENT_TRANSFER.IT_ADMIN_HANDED_OVER` | Bàn giao vai trò quản trị hệ thống khi nhân sự chuyển phòng ban | `personnel` | `DepartmentTransfer` |
| 258 | `DEPARTMENT_TRANSFER.RECORDED` | Ghi nhận lịch chuyển phòng ban của nhân sự | `personnel` | `DepartmentTransfer` |
| 259 | `DEPARTMENT_TRANSFER.REOPENED` | Mở lại hồ sơ chuyển phòng ban do sự cố thực thi | `personnel` | `DepartmentTransfer` |
| 260 | `DEPARTMENT_TRANSFER.RESCHEDULED` | Đổi ngày hiệu lực chuyển phòng ban của nhân sự | `personnel` | `DepartmentTransfer` |
| 261 | `DEPARTMENT_TRANSFER.REVOCATION_OPENED` | Mở tác vụ thu hồi bản quyền khi nhân sự chuyển phòng ban | `personnel` | `DepartmentTransfer` |
| 262 | `DEPARTMENT_TRANSFER.SUPERSEDED` | Thay thế hồ sơ chuyển phòng ban cũ bằng lịch mới | `personnel` | `DepartmentTransfer` |
| 263 | `EMPLOYEE.FIRST_PLACEMENT_CANCELLED` | Hủy phân công phòng ban đầu tiên của nhân sự mới | `personnel` | `Employee` |
| 264 | `LONG_LEAVE.RETURN_DATE_CHANGED` | Thay đổi ngày dự kiến quay lại sau kỳ nghỉ dài ngày | `personnel` | `EmployeeLeave` |
| 265 | `LONG_LEAVE.RETURN_OVERDUE` | Cảnh báo quá hạn ngày dự kiến quay lại sau nghỉ dài ngày | `personnel` | `EmployeeLeave` |
| 266 | `LONG_LEAVE.RETURNED` | Ghi nhận nhân sự nghỉ dài ngày quay lại làm việc | `personnel` | `EmployeeLeave` |
| 267 | `LONG_LEAVE.STARTED` | Ghi nhận nhân sự bắt đầu kỳ nghỉ dài ngày | `personnel` | `EmployeeLeave` |
| 268 | `OFFBOARDING_CASE.ACCESS_BLOCKED` | Khóa truy cập ứng dụng của nhân sự nghỉ việc | `personnel` | `OffboardingCase` |
| 269 | `OFFBOARDING_CASE.ACCOUNT_LOCK_OVERDUE` | Cảnh báo quá hạn khóa tài khoản nhân sự nghỉ việc | `personnel` | `OffboardingCase` |
| 270 | `OFFBOARDING_CASE.ACCOUNT_LOCK_RECORDED` | Ghi nhận đã khóa tài khoản nhân sự nghỉ việc | `personnel` | `OffboardingCase` |
| 271 | `OFFBOARDING_CASE.ACCOUNT_LOCK_REMINDER` | Gửi nhắc nhở khóa tài khoản nhân sự nghỉ việc | `personnel` | `OffboardingCase` |
| 272 | `OFFBOARDING_CASE.CANCELLED` | Hủy hồ sơ nghỉ việc của nhân sự | `personnel` | `OffboardingCase` |
| 273 | `OFFBOARDING_CASE.CLOSED` | Đóng hồ sơ nghỉ việc của nhân sự | `personnel` | `OffboardingCase` |
| 274 | `OFFBOARDING_CASE.IT_ADMIN_HANDED_OVER` | Bàn giao vai trò quản trị hệ thống khi nhân sự nghỉ việc | `personnel` | `OffboardingCase` |
| 275 | `OFFBOARDING_CASE.LAST_DAY_CHANGED` | Thay đổi ngày làm việc cuối cùng của nhân sự nghỉ việc | `personnel` | `OffboardingCase` |
| 276 | `OFFBOARDING_CASE.LEFT` | Chuyển hồ sơ nhân sự sang trạng thái đã nghỉ việc | `personnel` | `OffboardingCase` |
| 277 | `OFFBOARDING_CASE.MAILBOX_LOCK_RECORDED` | Ghi nhận đã khóa hộp thư của nhân sự nghỉ việc | `personnel` | `OffboardingCase` |
| 278 | `OFFBOARDING_CASE.OPEN_REQUESTS_FOUND` | Ghi nhận yêu cầu cấp phát còn mở khi nhân sự nghỉ việc | `personnel` | `OffboardingCase` |
| 279 | `OFFBOARDING_CASE.RECORDED` | Ghi nhận hồ sơ nghỉ việc mới của nhân sự | `personnel` | `OffboardingCase` |
| 280 | `OFFBOARDING_CASE.REVOCATION_OVERDUE` | Cảnh báo quá hạn thu hồi bản quyền nhân sự nghỉ việc | `personnel` | `OffboardingCase` |
| 281 | `OFFBOARDING_CASE.REVOCATIONS_OPENED` | Mở loạt tác vụ thu hồi bản quyền khi nhân sự nghỉ việc | `personnel` | `OffboardingCase` |
| 282 | `OFFBOARDING_CASE.ROLE_HOLDER_FLAGGED` | Đánh dấu nhân sự nghỉ việc đang giữ vai trò hệ thống | `personnel` | `OffboardingCase` |
| 283 | `PERSONNEL_NOTICE.ABRUPT_SENT` | Gửi thông báo biến động nhân sự khẩn | `personnel` | `PersonnelNotice` |
| 284 | `PERSONNEL_NOTICE.LINKED` | Liên kết thông báo nhân sự với hồ sơ xử lý | `personnel` | `PersonnelNotice` |
| 285 | `PERSONNEL_NOTICE.OVERDUE` | Cảnh báo thông báo biến động nhân sự quá hạn xử lý | `personnel` | `PersonnelNotice` |
| 286 | `PERSONNEL_NOTICE.RECORDED` | Ghi nhận thông báo biến động nhân sự | `personnel` | `PersonnelNotice` |
| 287 | `PERSONNEL_NOTICE.REJECTED` | Từ chối thông báo biến động nhân sự | `personnel` | `PersonnelNotice` |
| 288 | `PERSONNEL_NOTICE.SENT` | Gửi thông báo biến động nhân sự tới quản trị viên | `personnel` | `PersonnelNotice` |
| 289 | `PERSONNEL_NOTICE.WITHDRAWN` | Rút lại thông báo biến động nhân sự | `personnel` | `PersonnelNotice` |
| 290 | `PERSONNEL.EMPLOYEE_INFORMED` | Gửi thông báo biến động nhân sự cho người liên quan | `personnel` | `OffboardingCase, DepartmentTransfer, EmployeeLeave` |
| 291 | `POLICY_ACKNOWLEDGEMENT.RECORDED` | Ghi nhận xác nhận đã đọc phiên bản chính sách | `policies` | `PolicyVersion` |
| 292 | `POLICY_DRAFT.DISCARDED` | Hủy bỏ bản nháp chính sách | `policies` | `PolicyVersion` |
| 293 | `POLICY_DRAFT.SAVED` | Lưu bản nháp chính sách | `policies` | `PolicyVersion` |
| 294 | `POLICY_VERSION.PUBLISHED` | Xuất bản phiên bản chính sách mới | `policies` | `PolicyVersion` |
| 295 | `ACCESS_REQUEST.ASSESSMENT_COMPLETED` | Hoàn tất thẩm định kỹ thuật yêu cầu phần mềm | `requests` | `ACCESS_REQUEST` |
| 296 | `ACCESS_REQUEST.ASSESSMENT_REJECTED` | Từ chối yêu cầu tại bước thẩm định kỹ thuật | `requests` | `ACCESS_REQUEST` |
| 297 | `ACCESS_REQUEST.ASSESSMENT_REQUESTED` | Chuyển yêu cầu sang bước thẩm định kỹ thuật | `requests` | `ACCESS_REQUEST` |
| 298 | `ACCESS_REQUEST.ASSESSMENT_RETURNED` | Trả lại yêu cầu tại bước thẩm định kỹ thuật | `requests` | `ACCESS_REQUEST` |
| 299 | `ACCESS_REQUEST.ASSESSMENT_SAVED` | Lưu nháp kết quả thẩm định kỹ thuật | `requests` | `ACCESS_REQUEST` |
| 300 | `ACCESS_REQUEST.BUDGET_CHECKED` | Kiểm tra khả năng đáp ứng ngân sách cho yêu cầu | `requests` | `ACCESS_REQUEST` |
| 301 | `ACCESS_REQUEST.CANCELLED` | Hủy yêu cầu cấp hoặc gia hạn phần mềm | `requests` | `ACCESS_REQUEST` |
| 302 | `ACCESS_REQUEST.CATALOG_LINKED` | Liên kết phần mềm hoặc gói từ yêu cầu vào danh mục | `requests` | `ACCESS_REQUEST` |
| 303 | `ACCESS_REQUEST.DRAFT_DELETED` | Xóa bản nháp yêu cầu phần mềm | `requests` | `ACCESS_REQUEST` |
| 304 | `ACCESS_REQUEST.DRAFT_SAVED` | Lưu bản nháp yêu cầu phần mềm | `requests` | `ACCESS_REQUEST` |
| 305 | `ACCESS_REQUEST.EXTENSION_REQUESTED` | Gửi yêu cầu kéo dài thời hạn sử dụng bản quyền | `requests` | `ACCESS_REQUEST` |
| 306 | `ACCESS_REQUEST.GRANT_COMPLETED` | Hoàn tất cấp phát bản quyền cho yêu cầu | `requests` | `ACCESS_REQUEST` |
| 307 | `ACCESS_REQUEST.GRANT_FAILED` | Đánh dấu cấp phát bản quyền cho yêu cầu thất bại | `requests` | `ACCESS_REQUEST` |
| 308 | `ACCESS_REQUEST.GRANT_STARTED` | Bắt đầu xử lý cấp phát bản quyền cho yêu cầu | `requests` | `ACCESS_REQUEST` |
| 309 | `ACCESS_REQUEST.GROUP_RESOLVED` | Chốt kết quả tổng hợp yêu cầu nhóm phần mềm | `requests` | `ACCESS_REQUEST` |
| 310 | `ACCESS_REQUEST.INTERNAL_SOFTWARE_REGISTERED` | Ghi nhận phần mềm nội bộ hoàn tất bước nhập kho | `requests` | `ACCESS_REQUEST` |
| 311 | `ACCESS_REQUEST.LINE_CANCELLED` | Hủy một dòng phần mềm trong yêu cầu nhóm | `requests` | `ACCESS_REQUEST` |
| 312 | `ACCESS_REQUEST.LINE_DROPPED` | Loại một dòng phần mềm khỏi yêu cầu nhóm | `requests` | `ACCESS_REQUEST` |
| 313 | `ACCESS_REQUEST.LINE_GRANT_COMPLETED` | Hoàn tất cấp phát cho một dòng yêu cầu nhóm | `requests` | `ACCESS_REQUEST` |
| 314 | `ACCESS_REQUEST.LINE_GRANT_FAILED` | Đánh dấu cấp phát thất bại ở một dòng yêu cầu nhóm | `requests` | `ACCESS_REQUEST` |
| 315 | `ACCESS_REQUEST.LINE_GRANT_STARTED` | Bắt đầu cấp phát cho một dòng yêu cầu nhóm | `requests` | `ACCESS_REQUEST` |
| 316 | `ACCESS_REQUEST.LINE_NEED_DECIDED` | Quyết định duyệt nhu cầu cho một dòng yêu cầu nhóm | `requests` | `ACCESS_REQUEST_STEP` |
| 317 | `ACCESS_REQUEST.LINE_SPEND_DECIDED` | Quyết định duyệt chi tiêu cho một dòng yêu cầu nhóm | `requests` | `ACCESS_REQUEST_STEP` |
| 318 | `ACCESS_REQUEST.LINE_WITHDRAWAL_REQUESTED` | Yêu cầu rút một dòng đã duyệt trong yêu cầu nhóm | `requests` | `ACCESS_REQUEST` |
| 319 | `ACCESS_REQUEST.LINE_WITHDRAWN` | Rút một dòng khỏi yêu cầu nhóm phần mềm | `requests` | `ACCESS_REQUEST` |
| 320 | `ACCESS_REQUEST.LINES_ROUTED` | Định tuyến các dòng chi tiết của yêu cầu nhóm | `requests` | `ACCESS_REQUEST` |
| 321 | `ACCESS_REQUEST.NEED_APPROVED` | Phê duyệt bước đánh giá nhu cầu sử dụng | `requests` | `ACCESS_REQUEST_STEP` |
| 322 | `ACCESS_REQUEST.NEED_REJECTED` | Từ chối yêu cầu tại bước đánh giá nhu cầu | `requests` | `ACCESS_REQUEST_STEP` |
| 323 | `ACCESS_REQUEST.NEED_RETURNED` | Trả lại yêu cầu tại bước đánh giá nhu cầu | `requests` | `ACCESS_REQUEST_STEP` |
| 324 | `ACCESS_REQUEST.NEED_STEP_ROUTED` | Phân công bước duyệt nhu cầu cho trưởng bộ phận | `requests` | `ACCESS_REQUEST_STEP` |
| 325 | `ACCESS_REQUEST.NO_CURRENT_YEAR_COMMITMENT` | Ghi nhận yêu cầu chưa có cam kết ngân sách năm hiện tại | `requests` | `ACCESS_REQUEST` |
| 326 | `ACCESS_REQUEST.NO_NEED_APPROVER` | Cảnh báo không tìm thấy người duyệt nhu cầu cho yêu cầu | `requests` | `ACCESS_REQUEST` |
| 327 | `ACCESS_REQUEST.ONE_STEP_PRICE_MISSING` | Cảnh báo thiếu đơn giá khi xử lý gộp một bước | `requests` | `ACCESS_REQUEST` |
| 328 | `ACCESS_REQUEST.RENEWAL_APPLIED` | Áp dụng kết quả yêu cầu gia hạn vào phân bổ bản quyền | `requests` | `ACCESS_REQUEST` |
| 329 | `ACCESS_REQUEST.RENEWAL_NOT_APPLIED` | Đánh dấu không thể áp dụng gia hạn vào phân bổ cũ | `requests` | `ACCESS_REQUEST` |
| 330 | `ACCESS_REQUEST.RENEWAL_REDIRECTED` | Chuyển hướng đề xuất gia hạn thành yêu cầu mua mới | `requests` | `ACCESS_REQUEST` |
| 331 | `ACCESS_REQUEST.REPRICED` | Cập nhật lại đơn giá sau trả lại ở bước chi tiêu | `requests` | `ACCESS_REQUEST` |
| 332 | `ACCESS_REQUEST.RESERVE_CONFIRMED` | Xác nhận giữ chỗ ngân sách bằng giá dự phòng | `requests` | `ACCESS_REQUEST` |
| 333 | `ACCESS_REQUEST.RESUBMITTED` | Gửi lại yêu cầu phần mềm sau khi bổ sung thông tin | `requests` | `ACCESS_REQUEST` |
| 334 | `ACCESS_REQUEST.SPEND_APPROVED` | Phê duyệt bước chi tiêu ngân sách cho yêu cầu | `requests` | `ACCESS_REQUEST_STEP` |
| 335 | `ACCESS_REQUEST.SPEND_NOT_CHECKABLE` | Ghi nhận yêu cầu chưa đủ điều kiện kiểm tra ngân sách | `requests` | `ACCESS_REQUEST` |
| 336 | `ACCESS_REQUEST.SPEND_REJECTED` | Từ chối yêu cầu tại bước phê duyệt chi tiêu | `requests` | `ACCESS_REQUEST_STEP` |
| 337 | `ACCESS_REQUEST.SPEND_RETURNED` | Trả lại yêu cầu tại bước phê duyệt chi tiêu | `requests` | `ACCESS_REQUEST_STEP` |
| 338 | `ACCESS_REQUEST.SPEND_RETURNED_AT_DECISION` | Trả lại yêu cầu tại bước phê duyệt chi tiêu | `requests` | `ACCESS_REQUEST` |
| 339 | `ACCESS_REQUEST.SPEND_STEP_CLOSED` | Đóng bước phê duyệt chi tiêu của yêu cầu | `requests` | `ACCESS_REQUEST_STEP` |
| 340 | `ACCESS_REQUEST.STEP_ASSIGNED_FROM_WAIT` | Gán người duyệt khi bước thoát trạng thái chờ bổ sung trưởng bộ phận | `requests` | `ACCESS_REQUEST_STEP` |
| 341 | `ACCESS_REQUEST.STEP_NOT_REQUIRED` | Bỏ qua bước duyệt nhu cầu do người gửi là trưởng bộ phận | `requests` | `ACCESS_REQUEST_STEP, ACCESS_REQUEST` |
| 342 | `ACCESS_REQUEST.STEP_REDETERMINED` | Điều phối lại người duyệt cho bước đang mở | `requests` | `ACCESS_REQUEST_STEP` |
| 343 | `ACCESS_REQUEST.STEP_REMINDED` | Gửi nhắc nhở phê duyệt bước yêu cầu sắp quá hạn | `requests` | `ACCESS_REQUEST_STEP, ACCESS_REQUEST` |
| 344 | `ACCESS_REQUEST.STEP_WAIT_ALERTED` | Cảnh báo bước yêu cầu chờ trưởng bộ phận quá hạn | `requests` | `ACCESS_REQUEST_STEP` |
| 345 | `ACCESS_REQUEST.STEP_WAITING` | Chuyển bước duyệt sang trạng thái chờ có trưởng bộ phận | `requests` | `ACCESS_REQUEST_STEP` |
| 346 | `ACCESS_REQUEST.STEP_WAITING_REASON_CHANGED` | Cập nhật lý do chờ người duyệt của bước yêu cầu | `requests` | `ACCESS_REQUEST_STEP` |
| 347 | `ACCESS_REQUEST.SUBMITTED` | Gửi yêu cầu cấp mới hoặc gia hạn phần mềm | `requests` | `ACCESS_REQUEST` |
| 348 | `ACCESS_REQUEST.SUPPLEMENT_ADDED` | Bổ sung tài liệu hoặc giải trình cho yêu cầu | `requests` | `ACCESS_REQUEST` |
| 349 | `ACCESS_REQUEST.WITHDRAWAL_REQUESTED` | Gửi yêu cầu rút đơn sau khi đã phê duyệt | `requests` | `ACCESS_REQUEST` |
| 350 | `ACCESS_REQUEST.WITHDRAWN` | Rút yêu cầu phần mềm khỏi quy trình duyệt | `requests` | `ACCESS_REQUEST` |
| 351 | `BUDGET_COMMITMENT.YEAR_START_RUN` | Chạy tác vụ đầu năm áp dụng cam kết ngân sách | `requests` | `ORGANIZATION` |
| 352 | `BUDGET_COMMITMENT.YEAR_START_SAVED_AMOUNT_IGNORED` | Ghi nhận giá trị tiết kiệm đầu năm bị bỏ qua khi áp dụng cam kết | `requests` | `ACCESS_REQUEST` |
| 353 | `BUDGET_COMMITMENT.YEAR_START_SKIPPED` | Bỏ qua áp dụng cam kết ngân sách đầu năm cho yêu cầu | `requests` | `ACCESS_REQUEST` |
| 354 | `INVOICE_DISCREPANCY.CLOSED` | Đóng sai lệch đối soát hóa đơn mua bản quyền | `requests` | `INVOICE_DISCREPANCY` |
| 355 | `INVOICE_DISCREPANCY.OPENED` | Mở sai lệch đối soát hóa đơn mua bản quyền | `requests` | `INVOICE_DISCREPANCY` |
| 356 | `PURCHASE_INVOICE.CONFIRMED` | Xác nhận hóa đơn mua bản quyền hợp lệ | `requests` | `PURCHASE_INVOICE` |
| 357 | `PURCHASE_INVOICE.RETURNED` | Trả lại hóa đơn mua bản quyền để điều chỉnh | `requests` | `PURCHASE_INVOICE` |
| 358 | `PURCHASE_INVOICE.SUBMITTED` | Nộp hóa đơn mua bản quyền chờ đối soát | `requests` | `PURCHASE_INVOICE` |
| 359 | `REQUEST_TICKET.SUBMITTED` | Gửi phiếu yêu cầu phần mềm tổng hợp | `requests` | `REQUEST_TICKET` |
| 360 | `RETURN_REQUEST.COMPLETED` | Hoàn tất xử lý yêu cầu thu hồi bản quyền | `requests` | `RETURN_REQUEST` |
| 361 | `RETURN_REQUEST.FAILED` | Đánh dấu yêu cầu thu hồi bản quyền thất bại | `requests` | `RETURN_REQUEST` |
| 362 | `RETURN_REQUEST.SUBMITTED` | Gửi yêu cầu trả lại bản quyền phần mềm | `requests` | `RETURN_REQUEST` |
| 363 | `SPEND_BATCH.SUBMITTED` | Nộp lô phê duyệt chi tiêu gộp nhiều yêu cầu | `requests` | `SPEND_BATCH` |
| 364 | `STEP_CONGESTION.BACKLOG_ALERTED` | Cảnh báo tồn đọng hàng đợi phê duyệt yêu cầu | `requests` | `EMPLOYEE` |
| 365 | `STEP_CONGESTION.INCIDENT_RECORDED` | Ghi nhận sự cố nghẽn bước phê duyệt yêu cầu | `requests` | `CONGESTION_INCIDENT` |
| 366 | `COLLECTOR_ALLOWLIST.PUBLISHED` | Xuất bản danh sách ứng dụng cho phép thu thập từ agent | `usage` | `CollectorAllowlistVersion` |
| 367 | `OUT_OF_PROCESS_CASE.CLOSED` | Đóng hồ sơ phát hiện sử dụng ngoài quy trình | `usage` | `OutOfProcessCase` |
| 368 | `OUT_OF_PROCESS_CASE.SPEND_RECORDED` | Ghi nhận chi phí của hồ sơ sử dụng ngoài quy trình | `usage` | `OutOfProcessCase` |
| 369 | `USAGE_IDENTITY.DISMISSED` | Bỏ qua định danh sử dụng chưa khớp nhân sự | `usage` | `UsageUnmatchedIdentity` |
| 370 | `USAGE_IDENTITY.MAPPING_ENDED` | Kết thúc ánh xạ định danh sử dụng về nhân sự | `usage` | `UsageIdentityMapping` |
| 371 | `USAGE_IDENTITY.RESOLVED` | Ánh xạ định danh sử dụng chưa khớp sang nhân sự | `usage` | `UsageUnmatchedIdentity` |
| 372 | `USAGE_IMPORT.CANCELLED` | Hủy phiên nhập dữ liệu sử dụng từ nhà cung cấp | `usage` | `UsageImport` |
| 373 | `USAGE_IMPORT.CONFIRMED` | Xác nhận áp dụng dữ liệu sử dụng từ nhà cung cấp | `usage` | `UsageImport` |
| 374 | `USAGE_IMPORT.UPLOADED` | Tải lên tệp dữ liệu sử dụng từ nhà cung cấp | `usage` | `UsageImport` |
| 375 | `USAGE_SOURCE.CREATED` | Tạo nguồn thu thập dữ liệu sử dụng | `usage` | `UsageSource` |
| 376 | `USAGE_SOURCE.UPDATED` | Cập nhật cấu hình nguồn thu thập dữ liệu sử dụng | `usage` | `UsageSource` |
| 377 | `VENDOR_ACCOUNT_DISCREPANCY.DECIDED` | Quyết định xử lý sai lệch tài khoản phía nhà cung cấp | `usage` | `VendorAccountDiscrepancy` |
| 378 | `VENDOR_ACCOUNT_EVIDENCE.EXPIRED` | Đánh dấu hết hạn bằng chứng xử lý sai lệch tài khoản | `usage` | `Organization` |
