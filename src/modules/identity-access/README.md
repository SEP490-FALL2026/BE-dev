# identity-access

Mục đích: tài khoản đăng nhập (tách khỏi hồ sơ nhân sự), vai trò (một grant `SPENDING_APPROVER` duy nhất là vai phê duyệt;
không còn approver dự phòng hay người thay thế, QĐ-93c), phiên và token, mật khẩu, chuyển và khôi phục Super Admin. Story
chính: US-01-01 (quản trị tài khoản, đăng nhập), US-01-02 (vai trò suy ra), US-01-03 (vai trò phê duyệt), US-01-09 (chuyển,
khôi phục Super Admin), US-01-10 (phiên, mật khẩu).

Tầng: T2 ([tiers.cjs](../../../scripts/arch/tiers.cjs)). Phụ thuộc: audit, notifications, organization (cạnh cùng tầng
duy nhất được phép). Được dùng bởi: budgets, catalog, installation, licensing, onboarding, personnel, requests
([module-graph](../../../docs/generated/module-graph.md)); guard xác thực của `infrastructure/security` qua token
`ACCESS_TOKEN_VERIFIER` mà `IdentityAccessModule` export.

## Public API (`public/`)

- `AuthHousekeepingApi` ([public/auth-housekeeping.api.ts](public/auth-housekeeping.api.ts)) — facade riêng của worker
  cho job dọn đêm. Xóa refresh token trước phiên đã chết, xóa token thao tác quá hạn lưu 30 ngày và giữ lời mời mới nhất.
  Cửa sổ đăng nhập giữ ít nhất một ngày và được dọn sau khi hết chặn.
- `IdentityAccessApi` ([public/identity-access.api.ts](public/identity-access.api.ts)):
  - `prepareCredential` — kiểm chính sách và băm mật khẩu; gọi trước khi mở transaction.
  - `createBootstrapSuperAdmin` — chỉ cho lệnh cài đặt (FR-9.8).
  - `isActionLinkUsable` — worker hỏi trước khi gửi mail có link.
  - `inspectEmployeeAccount` — tài khoản của nhân viên: có không, dùng được không, vai trò gì (khóa `FOR SHARE`); thân hàm ở
    `accounts/account-record.service.ts`, facade và `employee-accounts.listener.ts` cùng gọi nó.
  - `markEmployeeLeft` — ghi ngày người rời đi lên tài khoản của họ.
  - `setDepartureBlock`, `moveDepartureBlock`, `clearPendingDepartureBlock`, `findDepartureBlock(s)` — dòng chặn truy cập theo hồ sơ nghỉ việc
    (`employee_access_blocks`, QĐ-100q): từ `blockedFrom` đăng nhập, refresh và guard từ chối (`accessAllowed` ở `accounts/account.policy.ts`),
    bất kể trạng thái hồ sơ; chỉ dòng `DEPARTURE_LAST_DAY` dời theo ngày làm việc cuối; hủy sau khi hiệu lực giữ dòng, `releasable`.
  - `findUsableItAdminEmployeeIds`, `findUsableFinanceEmployeeId`, `countUsableItAdminsExcept`, `getSuperAdminHolder`,
    `listRoleHoldersAmong` — ai đang giữ vai trò nào.
  - `getSpendingApproverEmployeeId(tx?, { forShare? })` — ai giữ vai Người duyệt chi (grant còn hiệu lực); với `forShare` khóa
    dòng grant tới hết transaction để mở bước chi và thu hồi vai lần lượt (M6). `lockSpendingApproverAmong` — khóa tài khoản
    `FOR SHARE` rồi nói ai trong danh sách giữ vai. Không còn `getApprovalRoleHolders`, `everHeldSpendingApproverAmong`, không còn
    route `/approval-roles`.
  - `findAccountIdOfEmployee`, `findLoginEmailOfEmployee`, `employeeIdsOfAccounts` — ánh xạ tài khoản ↔ nhân viên.
- `RequestPartyEligibilityApi` (`public/request-party-eligibility.api.ts`) — hợp đồng chung D-S21: Người duyệt chi không bao giờ là
  bên của Request (người gửi, người được cấp, người chịu trách nhiệm); `assertEligible` (khóa rồi phán, ném
  `REQUEST_PARTY.INELIGIBLE` 422), `blockOf` (không khóa), `ineligibleAmong` (lọc danh sách chọn, lý do từng dòng nhóm). Phán định thuần
  ở `request-party/request-party.policy.ts`.
- `HolderRecoveryApi`, `RoleTransferRecoveryApi` (`public/holder-recovery.api.ts`, `role-transfer-recovery.api.ts`) —
  khôi phục và đổi người giữ vai Super Admin (ca có kế hoạch lẫn khẩn cấp), chỉ lệnh `pnpm ops:recover` (qua
  `identity-access-recovery-cli.module.ts`).
- `IdentityAccessInspectionApi` — chỉ `pnpm ops:inspect`; `LocalDemoAccountApi` — chỉ `pnpm ops:seed` (qua `DemoAccountsApi` của installation).
- `it-admin-directory/` — `GET /it-admins`: IT Admin đang làm việc (phân trang, `search`) để chọn người nhận ứng dụng (`QĐ-111g`);
  `ItAdminQueryService` đọc `AccountRecordService` và `OrganizationReadApi`.
- `ConfirmationChallengesApi` ([public/confirmation-challenges.api.ts](public/confirmation-challenges.api.ts), qua
  `IdentityAccessConfirmationFacadeModule`) — mã xác nhận gửi email chung cho cả 4 luồng (ký hóa đơn mua và 3 luồng ngân sách): mã sống lưu
  ở `ConfirmationCodeStore` (Redis ở production, bộ nhớ dùng chung tiến trình ở test), chốt chặn một lần ở `confirmation_uses`; `issue`, `verify`,
  `wasUsed` chạy trong transaction của bên gọi, `settle` gọi trong `finally` ngoài transaction; `WRONG` được trả về để ghi audit.
  Body/response ở `public/confirmation.types.ts`, lỗi `ConfirmationRefusedError` (+ `CODE_IN_PROGRESS` 409), mapper `toConfirmationApiException`.
  `LocalDemoConfirmationChallengeApi` — chỉ `pnpm ops:seed`.
- Type/lỗi: `identity-access.types.ts`, `identity-access.errors.ts`, `recovery.types.ts`, `recovery.errors.ts`.

## Bảng sở hữu

- `app_users`, `password_credentials`, `role_grants`, `auth_sessions`, `refresh_tokens`, `login_throttles`,
  `account_action_tokens`, `recovery_tickets`, `employee_access_blocks`, `confirmation_uses`; bảng `approval_role_holders` đã gỡ (migration `…_identity_drop_approval_role_holders`,
  QĐ-93c; chỉ `migration-preflight.repo.ts` còn đọc nó, khi có, cho DB cũ)
  ([prisma/models/identity-access.prisma](../../../prisma/models/identity-access.prisma)).

## Extension point

- Mở: `ApprovalRoleChangeListeners` (`identity-access.approval-role-change-listeners`,
  [public/identity-access.extension-points.ts](public/identity-access.extension-points.ts)), phát từ
  `accounts/role-grant.service.ts` (cấp/thu hồi/chuyển `SPENDING_APPROVER`) — bên đăng ký: requests
  `reassignment/approval-role.listener.ts`, budgets `version/spending-approver-wait.listener.ts` và licensing
  `subscription-renewal/spending-approver-wait.listener.ts` (báo Super Admin một lần mỗi đoạn chờ).
- Đăng ký vào: `organization.employee-accounts` (`EmployeeAccountsHook`) — `accounts/employee-accounts.listener.ts`.
- Token DI nội bộ, không phải point liên module: `ACCOUNT_SESSIONS` (`accounts/account-sessions.types.ts`),
  `APPROVAL_ROLE_HOLDINGS` (`accounts/account.types.ts`); gate `test/gates/module-graph.gate-spec.ts` ghim chúng.

## Hướng phụ thuộc giữa capability (R6)

Không vòng (`pnpm arch:capabilities --module identity-access`, gate `capability-graph`). Từ thấp lên cao: `credentials` →
`accounts` → `approval-roles` (chỉ `approval-role-facts.service.ts`, đọc grant), `request-party` (đọc qua `accounts/`),
`recovery` → `auth` → `access`. Thứ gì `accounts/` và `recovery/` cùng cần thì ở `accounts/`
(ví dụ `account-sessions.types.ts`), không đặt ở `auth/` vì `auth/` đứng trên cả hai.

## Capability → file chính

- `auth/` — `auth.controller.ts` (`/auth/login`, `refresh`, `logout`, `password-reset-requests`, `password-resets`,
  `invitations/redeem`; đều `@Public`) → `login.service.ts`, `session.service.ts`, `password-reset*.service.ts`,
  `invitation-redemption.service.ts` (ở `accounts/`); `login-throttle.service.ts`, `token.service.ts`.
- `access/` — `me.controller.ts` (`GET /me`, `POST /me/password`) → `me.service.ts`;
  `jwt-access-token-verifier.service.ts`; `effective-roles.policy.ts` authorizes direct grants with manager scope limited to the departments currently headed. `/me` returns the direct `roles` array and nullable `managerScope`.
- `accounts/` — `app-users/app-users.controller.ts` (`/app-users*`, `/account-candidates`) →
  `account-invitation.service.ts`, `account-status.service.ts`, `account-query.service.ts`,
  `account-administration.policy.ts`; `role-grant.service.ts`, `action-link.service.ts`. Không còn route đổi người giữ vai
  Super Admin trong ứng dụng (QĐ-93e). Email đăng nhập luôn là email công việc (`workEmail`) của nhân viên đọc lại dưới khóa
  (`resolveLoginEmail` ở `account-invitation.service.ts`): `loginEmail` trong body của `POST /app-users` là trường cũ, bỏ qua được; có gửi mà khác
  `workEmail` (không phân biệt hoa thường) ⟹ 422 `APP_USER.LOGIN_EMAIL_NOT_WORK_EMAIL`, và không bao giờ được lưu; không có `workEmail` ⟹ 422
  `APP_USER.LOGIN_EMAIL_REQUIRED`. Khi Super Admin sửa `workEmail` của nhân viên đã có tài khoản (`PATCH /employees/{id}`), email đăng nhập đổi theo trong cùng transaction
  (`account-login-email-follow.service.ts`, nối qua `EmployeeAccountsHook.followWorkEmail`; Audit `APP_USER.LOGIN_EMAIL_CHANGED`; `EmployeeAccountsListener` gọi `accounts/app-users/login-email-change-app-users.service.ts` xếp vào outbox, cùng transaction, 2 thư `LOGIN_EMAIL_CHANGED_NOTICE` tới địa chỉ cũ và địa chỉ mới, kể cả tài khoản đang khóa; không đổi nguồn/ngày xác minh email, phiên đang mở, lời mời đang chờ); trùng email đăng nhập của tài khoản khác ⟹ 422 `WORK_EMAIL_TAKEN` theo trường `workEmail`, không ghi gì; xóa email công ty của người đã có tài khoản ⟹ 422 `WORK_EMAIL_REQUIRED_FOR_ACCOUNT` (`followWorkEmail` với `workEmail: null` trả `ACCOUNT_NEEDS_EMAIL`), không ghi gì.
- `credentials/` — mật khẩu của tài khoản: `credential.service.ts`, `credential.repo.ts`, `password-hasher.service.ts` (Argon2id),
  `password.policy.ts`; không import capability nào, `accounts/`, `auth/` và `recovery/` import nó (tách khỏi `accounts/` để thư
  mục đó dưới trần 25 file sau khi `mappers/`, `dto/`, `policies/` được dời vào).
- `approval-roles/` — chỉ còn `approval-role-facts.service.ts` (dữ kiện vai của grant cho kiểm tra khi cấp); không controller,
  `GET`/`PUT /approval-roles` trả 404 (QĐ-93c). `request-party/` — `request-party.policy.ts` (thuần) và
  `request-party-eligibility.service.ts`; service tiêm `accounts/`, không tiêm `IdentityAccessApi`. `recovery/` — các bước của `pnpm ops:recover` (không có controller).
- `it-coverage/` — `ItCoverageSweeper` (`it-coverage.job.ts`, mỗi giờ trong các ngày trong tuần, lượt đầu sau 5 phút) →
  `ItCoverageSweepService`, `ItCoverageNotifier`: kiểm tra các phòng đang hoạt động (trừ phòng khởi tạo) không có acting IT Admin
  ⟹ báo `DEPARTMENT_IT_COVERAGE_MISSING` tới Super Admin một lần mỗi ngày, và kiểm tra các chỉ định việc chưa xếp phòng có người
  được chỉ định không còn là IT Admin dùng được ⟹ báo `UNPLACED_WORK_WAITING` tới Super Admin một lần mỗi ngày.
- `confirmation/` — `confirmation-challenge.service.ts` (phát và kiểm mã), `confirmation-code.policy.ts` (hash, thứ tự kiểm, hạn mức),
  `confirmation-challenge.repo.ts`; không controller, chỉ đọc email đăng nhập qua `accounts/`. Hóa đơn (`requests`) còn giữ mã ký riêng.
- Nest: `identity-access.module.ts` (API: controller, JWT), `identity-access-facade.module.ts` (facade, mọi graph),
  `identity-access-recovery-cli.module.ts`, `identity-access-inspection-facade.module.ts`, `identity-access-local-seed-facade.module.ts`,
  `identity-access-confirmation-facade.module.ts`.

## Bất biến quan trọng

- Mỗi tài khoản có đúng một grant hiệu lực; index `role_grants_one_role_per_account` chặn grant thứ hai. Lịch sử thu hồi được giữ.
  Tối đa một người giữ mỗi vai `SUPER_ADMIN`, `FINANCE`, `SPENDING_APPROVER` trong tổ chức; các guard trưởng phòng giữ nguyên.
- Tạo tài khoản nhận `role?` (mặc định `EMPLOYEE`), từ chối trường `roles`. Đổi vai bằng `PUT /app-users/{id}/role`, trả `ROLE.CHANGED`;
  đổi cùng vai là no-op. Hai route POST/DELETE `role-grants` đã bỏ (404), các mã lỗi tổ hợp vai/đã cấp/chưa cấp đã bỏ.
- `/me.roles` vẫn là mảng, hiện có một phần tử; `/me.selfServiceOnly` đã bỏ. `MANAGER` chỉ có phạm vi ở phòng đang đứng đầu (`QĐ-93a`, `QĐ-95e`); người sắp làm trưởng phòng của một phòng chưa hiệu lực giữ grant nhưng vai không hiệu lực, `/me.upcomingUnits` cho FE biết các đơn vị đó (`QĐ-106k`) và chỉ các route B3 của `budgets` nhận họ (`RequireRolesOrGrants`, service xét đơn vị).
- `SUPER_ADMIN` chỉ đổi chủ bằng `pnpm ops:recover transfer-role`; route đổi vai từ chối nó. Recovery chuẩn bị người nhận với
  `EMPLOYEE`; hoàn tất thay người nhận thành `SUPER_ADMIN` và người cũ thành `EMPLOYEE`, audit before/after đúng vai. Tài khoản gắn đúng một
  người: trigger `app_users_employee_immutable` từ chối đổi `employee_id`.
- Thứ tự khóa: nhân viên → tài khoản (`FOR SHARE`) → ticket khôi phục; băm mật khẩu trước khi mở transaction.
- Chỉ lưu SHA-256 của refresh token và của token trong link; JWT chỉ nhận HS256 (`algorithms` ghim khi verify).
- Đăng nhập sai vì lý do gì cũng cùng một câu trả lời (US-01-01 AC-10); không ai tự đổi tài khoản của mình (AC-13).

## Test

- Unit: `src/modules/identity-access/**/*.spec.ts`; HTTP: `test/http/identity-access/`; integration:
  `test/integration/identity-access/`.

`MANAGER` and `SPENDING_APPROVER` are direct grants; the latter is unique and cannot be a department head. Account listing can filter department membership on a date.

## Migration QD-95

`20261104120000_identity_one_role_per_account` refuses accounts with `MULTIPLE_ROLES` or `NO_ROLE`, listing employee codes before any schema change. It does not backfill or repair data. Rebuild the database and seed again as instructed by the Owner. A failed `migrate deploy` leaves a failed Prisma history row: after correcting/rebuilding data, the Owner runs `prisma migrate resolve --rolled-back 20261104120000_identity_one_role_per_account` before retrying deployment.

The partial unique index limits effective grants to one per account; all application creation and replacement paths supply that role. Historical revoked grants remain.

Demo accounts are created only by ops:seed through LocalDemoAccountApi; installation creates the separate SUPER_ADMIN. Password preflight uses public/password.policy.ts, a pure wrapper around the same credential policy (Owner-approved alternative to a forbidden re-export). See [seed operations](../../../docs/guides/seed.md).
