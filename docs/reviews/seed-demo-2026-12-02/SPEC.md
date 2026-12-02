# SPEC — seed `shared-demo-v5`: SA không phòng, MF-2/MF-3 demo trong ngày D0

Phiên bản 1.1 (02/12/2026, Opus; coder đã áp `REVIEW-SPEC-opus.md`). Căn cứ: `AUDIT.md` cùng thư mục. Trạng thái: **Owner đã chốt O-1…O-7 và Y4 (mục 8 cuối tài liệu)**, đang code; mã hủy của hệ thống là `SYSTEM_BENEFICIARY_*` (B1), `BLOCK_NOW` ghi xong là `LEFT` (B2), đường lùi placement là `LocalDemoPlacementApi` qua `OrganizationLocalSeedFacadeModule` (B3), kỳ 2027 khóa bằng `lockBudgetCycle(2027, D0 − 1)` (Y4).
Nhánh làm: tạo từ `fix/seed-v5-no-tax` (hoặc từ `dev` sau khi nhánh đó merge), tên đề xuất `fix/seed-v5-sa-mf23`.

## 1. Mục tiêu

1. **Y1:** sau khi seed xong, Super Admin `NV-SA` **không có placement nào** (`unplaced: true`, `department: null`); luật cài đặt thật (`ops:bootstrap`) không đổi.
2. **Y2:** seed xong trong ngày D0 là **demo được ngay trong ngày** các trạng thái và thao tác MF-2 (nghỉ việc) và MF-3 (điều chuyển) trên dữ liệu seed, giữ mọi ca
   MF-2/MF-3 hiện có của v5; ghi rõ phần nào chỉ thấy sau job hoặc qua ngày.
3. **Y3:** tài liệu FE (`Docs/Figma UI-UX/API-Integration`) nói đúng dữ liệu mới (xem `API-DOCS-CHANGES.md`).

Người dùng: Owner và người demo (FE) trên DB local hoặc VPS seed lại.

## 2. Giả định (sửa ngay nếu sai)

- G1. Owner chấp nhận sửa **2 file ở `src/modules/installation/`** cho Y1 (cờ chỉ seed truyền) — O-1.
- G2. Y2 dùng **2 người mới** (`NV-ENG6`, `NV-ITO1`), không thay `NV-DES4` (AUDIT §2.4).
- G3. "Rà soát của trưởng phòng mới" hiểu theo luật hiện hành `US-03-13` AC-9 (không có bước rà soát); demo bằng xem quyền + duyệt Request xin lại — O-5.
- G4. Điều chuyển hiệu lực D0 chỉ làm khi Owner duyệt ngoại lệ hợp đồng O-4; không duyệt thì `effectiveInDays: 1`.
- G5. Ngày tương đối theo `ctx.today` (múi giờ tổ chức); id không cứng; mọi ghi qua HTTP đúng vai hoặc `DemoAccountsApi` đã duyệt.

## 3. Lệnh

```
Quick check (mỗi task):  pnpm typecheck; pnpm lint; pnpm test -- <spec cạnh file đã sửa>
Toàn bộ trước bàn giao:  pnpm check            (CI chạy full; theo quy trình, không chạy full suite local nếu Owner không yêu cầu)
OpenAPI (T6 đổi mô tả 403 của `employeeFirstPlacement`):  pnpm openapi:export
Seed thật (vòng kiểm):   xem PLAN §Vòng seed thật (Docker tạm, cổng riêng, 2 lượt, lượt 2 --continue exit 2)
```

## 4. Cấu trúc và kiểu mã

- Fixture: `src/cli/seed/fixture/shared-demo-v5/*.ts`; kiểu: `src/cli/seed/fixture/demo-fixture.types.ts`; bước: `src/cli/seed/steps/*.steps.ts` (spec cạnh file);
  thứ tự: `src/cli/seed/seed-steps.ts`. Test tích hợp seed: `test/integration/installation/seed*.integration-spec.ts`, `test/support/seed-demo-v5-states.ts`.
- Kiểu viết theo file hiện có, ví dụ bước idempotent:

```ts
if (await exists(ctx, spec.list, employeeId)) return { status: 'present', label };
if (ctx.mode === 'plan') return { status: 'planned', label };
await ctx.api.call(ctx.superAdminEmail, 'POST', spec.write, spec.body);
return { status: 'done', label };
```

- Quy tắc guard (memory `code_prompt_guard_rules`): không đổi nghiệp vụ ngoài SPEC; refactor giữ nguyên kiểm tra; spec cạnh file, assert đúng mã lỗi.

## 5. Tiêu chí chấp nhận (đo được)

### Y1 — Super Admin không phòng

- **AC-Y1-1** `installationInputSchema` nhận thêm `superAdminUnplaced?: boolean` (mặc định `false`). `true` ⟹ `InstallationApi.install` vẫn tạo phòng khởi đầu
  (`starting = true`) và đủ 5 audit cài đặt với đúng số `CURRENT_INSTALLATION_RECORDS`, nhưng gọi `createEmployeeWithPlacement` với `departmentId: null`; audit
  `INSTALLATION.EMPLOYEE_CREATED.after` không có `departmentCode`, có `unplaced: true`. `false`/vắng ⟹ hành vi y như hiện tại (test cũ không đổi kỳ vọng).
- **AC-Y1-2** `src/cli/bootstrap/bootstrap.arguments.ts` **không** có cờ nào sinh `superAdminUnplaced`; `bootstrap.arguments.spec.ts` có ca khẳng định input không chứa khóa đó.
- **AC-Y1-3** Fixture `installation.ts` truyền `superAdminUnplaced: true`; sau seed: `GET /me` của `system.admin@` trả `employee.department = null`, `employee.unplaced = true`;
  `GET /employees?unplaced=true` có `NV-SA`; `DemoAccountsApi.seedState()` = `INSTALLED`.
- **AC-Y1-4** *(nếu O-2 = ngừng)* Bước mới `org.retire-starting-department` (SA, `POST /departments/{id}/deactivate`, phòng có `code = INSTALLATION.departmentCode`):
  lượt đầu `done`, lượt sau `present` khi đã `INACTIVE`; `conflict` nếu phòng còn thành viên. Sau seed `GET /department-warnings` **không** có dòng `ADMIN`;
  `SELECT count(*) FROM departments` = 5; `seed check` in `COUNTS departments=4`.
- **AC-Y1-5** *(nếu O-3 = sửa BE)* `POST /employees/{id}/first-placements` với `id` = hồ sơ của chính người gọi ⟹ 403 `EMPLOYEE.SELF_CHANGE_FORBIDDEN`
  (dùng lại `employee.policy.ts:24`); spec service + http-spec của `employees.controller`; mô tả OpenAPI thêm mã lỗi ⟹ `pnpm openapi:export`.
- **AC-Y1-6** README fixture §2/§3, `docs/guides/seed.md` (dòng 198 "phòng gốc `ADMIN`"), `docs/rules/operational-commands.md` (ngoại lệ dữ liệu demo nếu O-1 = (1)) nói đúng.

### Y2 — MF-2/MF-3 trong ngày

Chung:

- **AC-Y2-1** Kiểu `DemoRequestScenario` thêm `closedBySystem?: 'BENEFICIARY_LEFT' | 'BENEFICIARY_TRANSFERRED'`. Bước Request của kịch bản có cờ này trả `present`
  khi Request đang `CANCELLED` với đúng nguyên nhân đó (đọc từ `GET /access-requests/{id}`), kể cả khi `target` là trạng thái trước; mọi trường hợp khác giữ hành vi cũ.
  Spec cạnh `request.steps.ts` có 3 ca (đúng nguyên nhân ⟹ present; nguyên nhân khác ⟹ conflict; chưa hủy ⟹ đi tiếp như cũ).
- **AC-Y2-2** Hàm `blockedToday(fixture): Set<string>` = mọi người của `fixture.abruptDeparture` và của `fixture.personnel` có `kind: 'OFFBOARDING'` mà **không** có
  `lastDayInWorkingDays`. Dùng ở `policy-ack.steps.ts` (bỏ qua người đó) và `seed-steps.ts` (`personnel.events` cần mọi bước Request không-phase-2 của người
  `BLOCK_NOW` trong `personnel`). Spec cho hàm và cho thứ tự bước.
- **AC-Y2-3** Bảng D0 / sau job / qua ngày của mỗi ca (AUDIT §2.5) chép vào README fixture §7 (mục mới "Demo trong ngày D0") và FE `scenarios.md`.

Ca M1 — `NV-ENG6` nghỉ đột ngột `BLOCK_NOW`, chưa ai xử lý:

- **AC-Y2-4** Fixture thêm `NV-ENG6` (Đặng Minh Hải, `hai.dang`, `ENG`, `EMPLOYEE`); ghế nền `google-workspace` (giảm `freeAfterBaseline` GWS 1 để cột "Mua" = 10);
  R51 `chatgpt-plus` `termMonths: 3` `grant: 'PURCHASE'` `target: 'COMPLETED'` `readAs: 'NV-ENGH'`; R52 một gói K2 **không** trùng gói đang giữ, `grant: 'POOL'`,
  `target: 'AWAITING_EXECUTION'`, `readAs: 'NV-ENGH'`, `closedBySystem: 'BENEFICIARY_LEFT'`; máy mới `SV-NEW-0005` `holder: 'NV-ENG6'`; sự kiện
  `{ kind: 'OFFBOARDING', employee: 'NV-ENG6' }` trong `personnel` (⟹ `BLOCK_NOW`). Không bước nào mở thu hồi hay đóng Request cho ENG6.
- **AC-Y2-5** Sau seed (D0): hồ sơ ENG6 `BLOCK_NOW`, `lastWorkingDay = D0`; `GET /offboarding-cases/{id}/rights` có đúng 2 quyền (GWS K2, ChatGPT Plus K1), cả hai
  `revocation = null`; một việc thu máy mở cho `SV-NEW-0005`; đăng nhập `hai.dang@` bị từ chối; R52 ∈ {`AWAITING_EXECUTION`, `CANCELLED`/`BENEFICIARY_LEFT`}.
- **AC-Y2-6** Demo D0 chạy được (kiểm bằng tay ở vòng seed thật, PLAN T11): IT `quan.ly@` `POST /offboarding-cases/{id}/revocations` kèm `accountLock` ⟹ 2 tác vụ
  `QUEUED`; SA `POST /offboarding-cases/{id}/departure` ⟹ `LEFT`; IT hoàn tất 2 tác vụ (K1 tick `MAILBOX_LOCKED`) ⟹ hồ sơ `CLOSED` (đóng bởi hệ thống) ngay sau tác vụ cuối.
  Vòng kiểm ghi lại kết quả, **không** để lại thay đổi trên DB demo thật.

Ca T — `NV-ITO1` điều chuyển `ITO → ENG`:

- **AC-Y2-7** Fixture thêm `NV-ITO1` (Hồ Thị Yến, `yen.ho`, `ITO`, `EMPLOYEE`, tài khoản kích hoạt); ghế nền `slack` và `canva` (giảm `freeAfterBaseline` tương ứng);
  R53 `jira-standard` `grant: 'POOL'` `target: 'WAITING_CONTROLLED'` `closedBySystem: 'BENEFICIARY_TRANSFERRED'`; sự kiện
  `{ kind: 'TRANSFER', employee: 'NV-ITO1', toDepartment: 'ENG', effectiveInDays: E }` với `E = 0` nếu O-4 duyệt, `E = 1` nếu không.
- **AC-Y2-8** *(chỉ khi O-4 duyệt)* `DemoAccountsApi.backdatePlacement(employeeCode, days)` qua phương thức mới của `OrganizationApi`: chỉ nhận người có **đúng một**
  placement, `validFrom = today`, chưa có điều chuyển/hồ sơ nghỉ việc; đặt `valid_from = today − days` (days = 1); ghi audit `DEMO_DATASET.PLACEMENT_BACKDATED`
  (actor OPERATOR như `DEMO_DATASET.BUDGET_CYCLE_LOCKED`); lần hai cùng tham số không ghi gì. Bước seed `org.placement-history` (sau `org.employees`, trước
  `catalog.baseline-close`) cho người có `DemoPerson.placedDaysAgo`. `budget-targets.ts` tính chi phí ghế từ ngày bắt đầu placement (`today − placedDaysAgo`).
  Có integration-spec cho hàm hợp đồng và dòng ngoại lệ trong `docs/rules/operational-commands.md`.
- **AC-Y2-9** Sau seed (D0, O-4 duyệt): `GET /department-transfers?employeeId=<ITO1>` có 1 bản ghi `status = EFFECTIVE`, `phase = IN_GRACE`, `effectiveOn = D0`,
  `grace.endsOn = nthWorkingDayFrom(D0, 5, ngày nghỉ)`; R53 `CANCELLED` `BENEFICIARY_TRANSFERRED`; `yen.ho@` `GET /me` phòng `ENG`, `GET /me/department-transfer`
  trả 2 quyền (Slack, Canva). Không O-4: `status = PENDING`, `grace = null`, R53 `WAITING_CONTROLLED`.
- **AC-Y2-10** `org.employees` chạy lại nhận `NV-ITO1` là `present` (đã có nhánh `departmentAfterTransfer`, `organization.steps.ts:141-154`).

Lịch và job:

- **AC-Y2-11** `personnel.steps.ts` đọc ngày nghỉ qua `GET /non-working-dates?from=<today>&to=<today+60>` (SA, phân trang) và truyền vào `addWorkingDays`;
  spec: một ngày nghỉ khai trong khoảng làm dời `lastWorkingDay` đúng 1 ngày làm việc.
- **AC-Y2-12** *(bỏ theo O-7: seed không chờ job quét mốc chặn)*.

Idempotent và số đếm:

- **AC-Y2-13** Seed đầy đủ exit 0; `--continue` ngay sau đó (cùng ngày, kể cả sau khi job chặn đã đóng R52) exit **2**, không bước nào `done`/`conflict`.
- **AC-Y2-14** `EXPECTED_COUNTS` (`seed-rerun.integration-spec.ts`) và `seed-demo-v5-states.ts` cập nhật theo **số đo thật** của vòng T11; R52 kiểm riêng là một trong hai
  trạng thái của AC-Y2-5; không nới kiểm tra nào khác.
- **AC-Y2-15** Các ca có sẵn không đổi trạng thái: ENG4 (3 tác vụ thu hồi `QUEUED`, R48–R50 `CANCELLED`), DES3/ITA3 (+3), FIN2 (+10), DES4 (D0+1 `PENDING`),
  N01–N03, ngân sách chặt DES/FIN (R17/R18 `USES_RESERVE`, R19/R20 `BLOCKED`), số audit ghi đè 5, thẻ AI (ASK_MORE 5 · CONSIDER 1 · NO_ISSUE_FOUND 2 trên 8 dòng).

### Y3

- **AC-Y3-1** Mọi đoạn trong `API-DOCS-CHANGES.md` được sửa trong Docs repo, sau khi có số đo thật; thêm một file `changes/2026-12-0x-seed-sa-mf23.md`.

## 6. Ranh giới

- **Luôn:** ghi qua HTTP đúng vai; ngày theo `ctx.today`; spec cạnh file; quick check mỗi task; số trong README/FE lấy từ seed thật; DB Docker tạm cổng riêng.
- **Hỏi trước:** mọi đường hợp đồng mới (`backdatePlacement`), sửa module ngoài `installation` (O-3), đổi BRD/QĐ, đổi số ngân sách chặt, chạy full suite local.
- **Không bao giờ:** SQL thẳng vào bảng nghiệp vụ ngoài đường hợp đồng đã duyệt; thêm cờ vào `ops:bootstrap`; nới kiểm tra để test xanh; seed/reset DB của Owner hay VPS;
  commit/push khi chưa được giao.

## 7. Cần Owner chốt

| Mã | Câu hỏi | Đề xuất |
| --- | --- | --- |
| O-1 | Chấp nhận cờ `superAdminUnplaced` ở `installation.dto.ts` + `installation.api.ts` (chỉ seed truyền)? Ghi là **ngoại lệ dữ liệu demo** so với `FR-8.7` ("SA vẫn thuộc một phòng"), `FR-9.8`, `QĐ-87f(1)`, `QĐ-67a` — hay ra `QĐ` mới nới luật? | Chấp nhận; ngoại lệ dữ liệu demo, BRD giữ nguyên |
| O-2 | Phòng `ADMIN` rỗng: ngừng dùng (`INACTIVE`) hay giữ ACTIVE (2 cảnh báo `MISSING_HEAD`/`MISSING_IT_ADMIN`)? | Ngừng dùng |
| O-3 | Lỗ hổng: SA tự xếp phòng cho mình được (`QĐ-87c`). Sửa BE trong gói này (1 dòng + test) hay chỉ FE ẩn nút? | Sửa BE |
| O-4 | Duyệt ngoại lệ hợp đồng `DemoAccountsApi.backdatePlacement` (lùi placement `NV-ITO1` 1 ngày) để điều chuyển hiệu lực D0 (`IN_GRACE` ngay khi seed)? Không duyệt ⟹ hiệu lực D0+1, D0 chỉ thấy `PENDING`. | Duyệt (đây là cách duy nhất có MF-3 trong ngày) |
| O-5 | `US-03-07` đã `RETIRED`; demo "trưởng phòng mới" = xem quyền thành viên mới + duyệt Request xin lại + đề xuất thêm vào danh sách. Đồng ý? | Đồng ý |
| O-6 | Số đếm demo đổi (nhân viên 21, tài khoản 20, Request đơn lẻ 50, máy 10, ITO Y+1 76,2 triệu, MF-5 thêm dòng). Chấp nhận? | Chấp nhận |
| O-7 | R52 của ENG6 do job đóng (≤ 5′ sau khi API khởi động, nếu không ≤ 60′): lúc demo có thể đã `CANCELLED`. Chấp nhận, hay bỏ R52 (dựa vào R48–R50 của ENG4)? | Chấp nhận, kèm bước chờ AC-Y2-12 |

## 8. Ngoài phạm vi

Ca `WITH_LAST_DAY` ngày cuối = D0 (AUDIT §2.5); người nghỉ là trưởng phòng (kế nhiệm); admin nhà cung cấp rời đi; viết lại flow `mf2-*`/`mf3-*` (D-32, vòng riêng);
mô phỏng "qua ngày" bằng đồng hồ giả.

## 8. Owner đã chốt (02/12/2026)

- **O-1 = có:** cờ `superAdminUnplaced` chỉ seed dùng (`ops:bootstrap` không đổi, có test khẳng định); ghi là ngoại lệ dữ liệu demo, BRD giữ nguyên, không ra QĐ.
- **O-2 = ngừng dùng `ADMIN`:** seed ngừng dùng phòng `ADMIN` rỗng qua `POST /departments/{id}/deactivate`.
- **O-3 = sửa:** cấm tự xếp phòng lần đầu cho chính mình (một kiểm tra + test, mã lỗi theo mẫu route tự sửa mình sẵn có); FE ẩn nút — ghi vào mô tả API.
- **O-4 = có:** thêm thao tác vận hành seed `DemoAccountsApi.backdatePlacement` (cùng loại D-44: qua service sở hữu, không SQL thẳng, ghi vào `docs/rules/operational-commands.md`), chỉ cho NV-ITO1; điều chuyển ITO→ENG hiệu lực D0.
- **O-5:** chấp nhận thay bước "rà soát của trưởng phòng mới" bằng: xem quyền thành viên mới, duyệt Request xin lại, đề xuất thêm vào danh sách phần mềm (US-03-07 đã RETIRED).
- **O-6:** chấp nhận đổi số đếm demo; số thật đo bằng seed thật, cập nhật README v5 + mô tả API.
- **O-7 = không chờ:** seed không chờ job quét mốc chặn; R52 đóng trong ≤ 1 giờ sau seed; `--continue` chấp nhận cả hai trạng thái (cờ `closedBySystem`). Bỏ T10.
- **Y4 (Owner 02/12 khuya, thay bản trước):** ngân sách seed gồm **năm hiện hành (2026)** như hiện nay và **năm sau (2027)** dựng tới đúng chỗ Finance làm tiếp trong buổi demo:
  kỳ 2027 đã mở, các trưởng phòng **đã nộp** đề xuất, hạn nộp là **hôm nay (D0)**; **không** dựng phiên bản, không gửi Người duyệt chi — Finance tự lập phiên bản và gửi lên khi demo.
  Luật hiện hành: kỳ tự `LOCKED` từ ngày **sau** hạn nộp (`cycle.policy.ts:18-26`), gửi phiên bản cần kỳ đã khóa (`cycle.policy.ts:45`) ⟹ hạn = hôm nay thì hôm nay Finance **chưa** gửi được;
  để Finance gửi được ngay trong ngày, seed khóa kỳ 2027 bằng thao tác vận hành `lockBudgetCycle` sẵn có (D-44) sau khi các đề xuất đã nộp. Bỏ hẳn kỳ năm sau nữa (2028, `afterNextCycle`)
  và các stage `PROPOSAL_RETURNED`/`VERSION_SENT` hiện có; ITO (không trưởng phòng) để Finance dựng từ baseline khi demo. Cần AC + task + kiểm ảnh hưởng (DES/FIN chặt, budget targets,
  SBF-11 điều chỉnh, thẻ AI, README v5, mô tả API `demo/scenarios.md`).
