# REVIEW (Opus, độc lập) — gói seed demo `shared-demo-v5b` trước PR

Ngày 02/12/2026. Người review không phải tác giả. Chỉ đọc tĩnh worktree `D:/FPT/FALL2026/Code/seed-demo` (HEAD = `origin/feat/seed-demo-v5b` = `867084e3b`,
merge-base với `origin/dev` = `242759a6b`, `origin/dev` chưa đi tiếp). Không chạy test/DB/seed, không sửa code, không commit/push.

Skill đã đọc/dùng:

- `agent-skills:code-review-and-quality`: review năm trục; xếp mức Critical/Required/Optional.
- `agent-skills:security-and-hardening`: mô hình đe dọa cho cờ cài đặt, đường hợp đồng seed và kiểm tra quyền tự xếp phòng.
- `superpowers:verification-before-completion`: mỗi kết luận có `file:line` hoặc lệnh đã chạy (git/gh/grep). Kết quả chạy test là của CI, tôi không chạy lại.

Phạm vi: `git diff origin/dev...origin/feat/seed-demo-v5b`. Không xét lại phần của PR #124 (`fix/dec-date-tests`: `budget-targets.ts/.spec.ts`,
`spend-harness.ts`, 3 integration-spec ngày tháng, `FIX-TEST.md`) và 2 commit bỏ hồ sơ thuế (`7fc5bf937`, `5268ea258`).

---

## Kết luận

**Mở PR được.** Không có lỗi Critical. Có 1 mục Required, chỉ về tài liệu FE (`API-DOCS-CHANGES.md`); mục này phải sửa trước khi chép sang repo Docs, không chặn
merge BE. Hai điều kiện về quy trình:

1. **Merge PR #124 trước** (hiện `OPEN`). Nhánh này đã merge `origin/fix/dec-date-tests` (`288047cbd`), và seed thật cần bản sửa R20 của #124 (PROGRESS: lượt
   thử đầu conflict `requests.R20`). Merge #124 trước thì diff của PR này gọn lại; merge PR này trước thì #124 thừa.
2. Ghi trong mô tả PR rằng DB seed v5 cũ **phải `seed:reset`**, không chạy `--continue` (R8; bước `org.retire-starting-department` báo conflict có hướng dẫn).

CI `46748774574`: `headSha = 15c0f0866…`, `conclusion = success`. Các job `select`, `quality`, `http-contract`, `integration-inband`, `integration (1)(2)(3)`, `e2e-smoke`
đều `success`; `Deploy to VPS` `skipped`. `git diff 15c0f0866 origin/feat/seed-demo-v5b --stat` chỉ đổi `DECISIONS-CODER.md` và `PROGRESS.md`, nên head hiện tại
vẫn được CI đó bảo chứng.

---

## 1. Đối chiếu Blocking/Required của REVIEW-SPEC

| Mục                                                  | Kết quả              | Chỗ                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ---------------------------------------------------- | -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B1 mã hủy `SYSTEM_BENEFICIARY_*`                     | Đúng                 | `src/cli/seed/fixture/demo-fixture.types.ts:419`; `src/cli/seed/steps/request.steps.ts:177-186` (đọc `request.cancellation.cause`), gọi ở `:199` sau `obstacleOf` (chỉ kiểm gói, `:144-149`), trước `positionOf`; fixture R52/R53 `requests-extra.ts`; spec 3 ca `request.steps.spec.ts`. Seed thật L3: R52 `CANCELLED/SYSTEM_BENEFICIARY_LEFT` ⟹ exit 2                                                                                                                                                          |
| B2 `BLOCK_NOW` ⟹ `LEFT`, không có bước SA            | Đúng                 | Seed không có bước "ghi đã nghỉ"; `usage.ts` sự kiện `{ kind: 'OFFBOARDING', employee: 'NV-ENG6' }`; spec fixture "gives ENG6 no revocation to open"; PROGRESS đo `LEFT` và chạy demo AC-Y2-6 trên DB tạm                                                                                                                                                                                                                                                                                                         |
| B3 `LocalDemoPlacementApi` + facade chỉ seed nạp     | Đúng                 | `src/modules/organization/organization-local-seed-facade.module.ts:1-16`; `public/local-demo-placement.api.ts`; chỉ `installation/seed/seed-cli.module.ts:28` import. Gate: `test/gates/module-graph.gate-spec.ts` có 3 chỗ (PUBLIC_CONTRACT_EXPORTS `:164-165`; AppModule/WorkerModule không chứa `:649`; chỉ SeedCliModule chứa `:798,803`); `operational-commands.gate-spec.ts:40` (COMMAND_ONLY_FILES); catalog audit `audit-action-catalog-core.types.ts:98-103`; `docs/rules/operational-commands.md:54-57` |
| B4 `org.placement-history` idempotent theo audit     | Đúng                 | `src/cli/seed/steps/organization.steps.ts:374-402`: đọc `GET /audit-events?action=DEMO_DATASET.PLACEMENT_BACKDATED&resourceType=Employee`, so `resourceId`, không so ngày. Spec có ca "2 placement cùng ngày" và "D0+1". `seed-calendar.integration-spec.ts:161-175` chạy lại qua nửa đêm với API thật ⟹ exit 2                                                                                                                                                                                                   |
| B5 DB + Redis + MinIO riêng                          | Đúng (theo PROGRESS) | PROGRESS "Seed thật": 3 container `slm-seed-sa-mf23-*` dùng cổng, prefix và bucket riêng; mục "Dọn": đã `docker rm -f` và xóa `.env.seed.local`                                                                                                                                                                                                                                                                                                                                                                   |
| R1 `personnel.events` chờ R52/R53                    | Đúng                 | `src/cli/seed/seed-steps.ts:75-93`; spec `seed-steps.spec.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| R2 placement sớm hơn `effective_from` của ITO        | Chọn (b), D-C8       | README fixture `:129` có ghi. `operational-commands.md` **chưa** ghi ngoại lệ này (R2-b đòi cả hai chỗ), xem Optional O6                                                                                                                                                                                                                                                                                                                                                                                          |
| R3 không sửa `budget-targets.ts` nếu số BE không đổi | Đúng (D-C10)         | Gói không sửa file này; các thay đổi ở đó thuộc #124                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| R4 dọn SPEC/PLAN                                     | Một phần             | `SPEC.md` vẫn có hai tiêu đề `## 8` (`:140`, `:145`), mục 7 vẫn giữ cột "Đề xuất" cũ, AC-Y1-1 (`:51`) vẫn ghi cờ là khóa của schema trong khi code dùng tham số thứ ba (D-C4). Chỉ là tài liệu lịch sử, không ảnh hưởng code                                                                                                                                                                                                                                                                                      |
| R5 409 requestable cho SA                            | Đúng                 | `API-DOCS-CHANGES.md:22-23`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| R6 operationId                                       | Đúng                 | Cả 17 operationId trong API-DOCS đều có trong `openapi.json` (đã grep từng tên)                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| R7 ép R52 đóng trước lượt 2                          | Đúng                 | PROGRESS L3 (API chạy riêng 5′, R52 đóng 03:59 → 04:04, `--continue` exit 2)                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| R8 phải reset                                        | Đúng                 | `organization.steps.ts:358-365` (409 ⟹ conflict "reset, không --continue"); `docs/guides/seed.md`                                                                                                                                                                                                                                                                                                                                                                                                                 |
| R9 `days === 1`, đúng một người                      | Đúng                 | `local-demo-placement.api.ts:34-38`; spec fixture "gives exactly one person an earlier start of placement… NV-ITO1"                                                                                                                                                                                                                                                                                                                                                                                               |

Y4: `budget.steps.ts:357-383` nộp BM-10 của ENG/DES/FIN, rồi mới `lockBudgetCycle(year, D0 − 1)`, chỉ khi kỳ chưa `LOCKED` và không có conflict. Không còn
`afterNextCycle` hay kỳ 2028 (`finance.steps.ts`, `finance.ts`). Seed thật cho kết quả: 2027 `LOCKED`, hạn nộp `2026-12-01`, 0 phiên bản, 3 đề xuất `SUBMITTED`.
Đúng với SPEC §8 Y4.

---

## 2. Code sản phẩm (ngoài `src/cli/seed`)

### 2.1 `superAdminUnplaced`: chỉ lệnh seed truyền được

Tôi đã lần mọi chỗ gọi `InstallationApi.install` trong `src/`:

- `src/cli/bootstrap/bootstrap.command.ts:45`: `install(parsed.input, password)`, **2 tham số**.
- `src/cli/seed/seed.command.ts:81-89`: thêm `INSTALLATION_OPTIONS` (`fixture/shared-demo-v5/installation.ts:22`).
- Ngoài hai chỗ trên chỉ có test. `InstallationApi` chỉ được khai ở `installation.module.ts:26-27`; không controller nào inject nó (đã grep `InstallationApi\b` trong `src`).

Không có đường HTTP nào tới cờ này. Cờ không nằm trong schema (D-C4): `installation.api.ts:48-52` đặt nó ở tham số thứ ba có kiểu, còn schema `strictObject`
từ chối khóa `superAdminUnplaced` (spec `installation.api.spec.ts:376-382`). `bootstrap.arguments.spec.ts` kiểm `--super-admin-unplaced` ném lỗi, input không chứa
`nplaced`, và usage không nhắc tới. Thiết kế này mạnh hơn SPEC AC-Y1-1: `ops:bootstrap` không truyền được cờ vì cấu trúc code, không chỉ vì có test giữ.
`installation.api.ts:133,140` chỉ đổi `departmentId` và payload audit. Vẫn ghi đủ 5 audit (`installation.integration-spec.ts:131-149` đếm `audit_events: 5`,
`placements: 0`, `findPlacementCoverageViolations` rỗng).

### 2.2 `LocalDemoPlacementApi`, `OrganizationLocalSeedFacadeModule`, `EmployeePlacementStartRepo`

- Graph: chỉ `SeedCliModule` nạp. Gate `module-graph` sẽ bắt nếu AppModule hoặc WorkerModule chứa facade module. Gate `operational-commands` sẽ bắt nếu một import từ
  entry API/worker chạm tới file module. Cả hai đi đúng mẫu của `BudgetsLocalSeedFacadeModule`.
- `EmployeePlacementStartRepo.backdate` (`employee/first-placement-correction/employee-placement-start.repo.ts:12-17`) chạy một `UPDATE employee_placements SET
valid_from = $to WHERE id = $id AND valid_from = $from`. Câu lệnh dùng tham số (tagged template), có guard lạc quan, và trả `changed === 1`.
- Bất biến DB vẫn giữ. Trigger `employee_placements_keep_history` (`20261118120000_first_placement_correction/migration.sql:66-72`) cấm đổi `valid_from` khi
  placement đã có `PLACEMENT_START`. Placement đầu không bao giờ được báo. Không đổi `employee_id`/`department_id`. CHECK `valid_to > valid_from` và EXCLUDE chống
  chồng lấn vẫn áp dụng. Trigger `active_department` chỉ chạy khi INSERT. `keep_one` chỉ chạy khi DELETE.
- Hợp đồng chỉ nhận một trường hợp: `days === 1`, người có đúng 1 placement (`placementsOf` lấy **mọi** placement, `employee.repo.ts:196-203`), và placement đó bắt
  đầu hôm nay (`local-demo-placement.api.ts:34-38`). Sau khi điều chuyển, người đó có 2 placement nên bị từ chối. Ngày hôm sau thì `NOT_STARTING_TODAY`.
- Audit: `DemoAccountsApi.backdatePlacement` (`demo-accounts.api.ts:83-106`) ghi trong một giao dịch, `actorKind OPERATOR`, `before/after.validFrom`; bị từ chối
  thì không ghi gì (unit spec + `demo-backdate-placement.integration-spec.ts` trên PostgreSQL thật).
- Không vượt bất biến DB hay audit. Ngoại lệ duy nhất là lịch sử: placement ITO bắt đầu D0−1, sớm hơn `effective_from` của phòng ITO (D0). DB không có ràng buộc
  nào về điểm này. Điều phối đã chấp nhận (D-C8) và README đã ghi.

### 2.3 Chặn SA tự xếp phòng lần đầu (O-3)

`employee-first-placement.service.ts:39`: `assertMayCorrectEmployee(actor, employeeId)` được gọi trước giao dịch. Hàm này (`employee.policy.ts:19-25`) kiểm vai
`SUPER_ADMIN` trước, ném `EmployeeForbiddenError`, nên người không có vai không biết được hồ sơ nào là của ai. Sau đó mới kiểm tự sửa
(`EmployeeSelfChangeForbiddenError` ⟹ 403 `EMPLOYEE.SELF_CHANGE_FORBIDDEN`). Thứ tự đúng: 403 đến trước 404, `ALREADY_PLACED` và mọi kiểm tra trong giao dịch.

Test:

- `test/integration/organization/first-placement-lean.integration-spec.ts:143-156`: SA đã có placement tự xếp ⟹ 403 với đúng mã. Ca này chứng minh 403 đến trước 409.
- `test/http/organization/first-placement.http-spec.ts:47-55`: kiểm ánh xạ HTTP.
- Ca "người không phải SA ⟹ 403 FORBIDDEN" có sẵn (`:41-46`).
- Spec service tạo ở `6848ae7b7` rồi xóa ở `4ecfa74b1`. Đây là file do chính gói tạo; trong diff với `dev` không có file nào bị xóa.

### 2.4 Thay đổi khác dưới `src/modules`

- `installation.errors.ts`: thêm `DemoPlacementNotBackdatableError`. `seed-cli.module.ts`: thêm import.
- `README` của `installation` và `organization`; `audit-action-catalog-core.types.ts`: thêm action.
- `employees.controller.ts:47-52`: chỉ đổi mô tả/ví dụ 403.

Không có thay đổi nghiệp vụ nào ngoài SPEC.

---

## 3. Seed

- **`--continue` cùng ngày:** L2 exit 2 với 113 bước `ĐÃ CÓ`. L3 cũng exit 2, sau khi job đã đóng R52.
- **`--continue` ngày D0+1:** `seed-calendar` có ca qua nửa đêm (`:161-175`, exit 2, không ghi gì, R52 ∈ {2 trạng thái}). Các bước đều không phụ thuộc ngày:
  - placement-history theo audit;
  - `afterPersonnelEvent`/`departmentAfterTransfer` so với `effectiveOn` đã lưu;
  - `exists` của sự kiện nhân sự theo `employeeId`;
  - `closedBySystem` nhận `CANCELLED` bất kể target;
  - kỳ 2027 đã `LOCKED` thì không khóa lại.
- **Cuối tuần:** `BLOCK_NOW` không cần ngày làm việc. `WITH_LAST_DAY` giờ đọc ngày nghỉ thật (`personnel.steps.ts:29-37,95-96`, chỉ gọi khi có ngày cuối).
  README `:142` ghi `endsOn` rơi sang tuần sau.
- **Ngày 01/01:** README `:142` ghi "nên tránh" (placement lùi về 31/12 năm trước). REVIEW-SPEC O4 chấp nhận ghi rõ hạn chế như vậy.
- **`closedBySystem`:** chỉ hai mã `SYSTEM_BENEFICIARY_LEFT`/`SYSTEM_BENEFICIARY_TRANSFERRED`. `BENEFICIARY_LEFT` do IT đóng thì ra conflict, có ca spec riêng.
- **Không đăng nhập bằng người bị chặn:**
  - `blockedToday` (`fixture/personnel-facts.ts`) dùng ở `policy-ack.steps.ts:38`.
  - R51/R52 `readAs: 'NV-ENGH'`; `findScenarioRequest`/`reload` đọc bằng `readerOf`.
  - ENG6 chỉ đăng nhập để gửi R51/R52, và gửi trước sự kiện nhờ `needs` (R1). Lượt chạy lại tìm thấy Request nên không gửi lại.
  - PROGRESS đo: `hai.dang@` ⟹ 401.
- **SQL thẳng:** trong `src/cli` không có câu SQL nào. Câu `$executeRaw` duy nhất trong diff là `EmployeePlacementStartRepo`, nằm sau hợp đồng đã duyệt (O-4).
- **D-C19 (seatStates đổi khi chạy lại):** lỗi có thật nhưng **có sẵn từ trước, không do gói này**.
  - Nguyên nhân là các job của `optimization` (`usage-rules.job.ts`, `internal-rules.job.ts`, `decision-follow-up.job.ts`; lượt đầu 5′ sau khi khởi động). Job
    xử lý quyết định của trưởng phòng với FIN1·Jira và FINH·Figma, hai ca đã có trên `dev`.
  - Với demo: sau khi API trên VPS chạy ≥ 5′, FE thấy `INACTIVE 3 / EXCLUDED 22` chứ không phải `5 / 20` như README/SEED-TABLE ghi. FINH·Figma ở
    `REVOCATION_IN_PROGRESS`. Nếu kịch bản MF-5 dựa vào hai ghế này ở trạng thái "chờ quyết định" thì người demo sẽ thấy lệch.
  - Với CI: `seed-rerun.integration-spec.ts:397-415` so `seatStates` chính xác ở lượt 2 và 3, nên có thể flaky khi test chạy quá 5′. Gói làm seed dài thêm một
    chút, nên đẩy test gần ngưỡng hơn.
  - Không chặn PR. Xem Optional O1.

---

## 4. Test: có bị làm yếu không

- **`seed-check-runtime`:** số tăng theo dữ liệu mới (GENERATED 4→5, mã `LAP-26-0005`, việc trả máy mở 2→3). Không nới kiểm tra nào.
- **`seed-rerun` `EXPECTED_COUNTS`:**
  - Thêm khóa `activeDepartments`, `superAdminPlacements`, `nextYearBudget`, `r52InAnAcceptedState`; các số khác khớp PROGRESS.
  - R52 bị loại khỏi `singleRequests` và kiểm riêng là ∈ {`AWAITING_EXECUTION`,`CANCELLED`}. SPEC AC-Y2-14 cho phép đúng như vậy. Kiểm này **không** xác nhận
    nguyên nhân hủy (Optional O3).
  - Mọi khóa cũ vẫn còn.
- **`seed.integration-spec` (ca bản ghi bị đổi tay):**
  - Trên `dev` ca này đổi hồ sơ thuế. Hai commit bỏ thuế chuyển nó sang allowlist, rồi gói đổi từ "2 công cụ ⟹ 1" sang "`CODEX` ⟹ `CODEX` + `CLAUDE_CODE`".
  - Lý do: fixture chỉ khai `CODEX` (`devices.ts:22`), nên kỳ vọng `toHaveLength(2)` cũ sai.
  - Kiểm tra mạnh hơn trước: có `expect(keys).toEqual(['CODEX'])` trước khi đổi. Các kỳ vọng exit 4, đúng **một** conflict `devices.allowlist` và `businessRows`
    không đổi vẫn giữ nguyên. Không yếu đi.
- **`seed.integration-spec`/`seed-calendar` (ngân sách):** bỏ kỳ vọng 2027 có phiên bản và kỳ 2028, thay bằng 0 phiên bản, 3 đề xuất `SUBMITTED` và 2 kỳ đều khóa.
  Đổi theo Y4, không yếu đi.
- **Unit spec ngân sách:** ca "gives a proposal back / sends version" bị thay bằng 4 ca Y4 (nộp rồi khóa; không phiên bản; chạy lại là present; plan không ghi).
  Đổi theo quyết định Owner.
- **Xóa test:** `--diff-filter=D` rỗng. Test cũ duy nhất bị bỏ là các ca thuế, thuộc 2 commit thuế (ngoài phạm vi).

---

## 5. OpenAPI và API-DOCS-CHANGES

- `openapi.json:633,648-659`: mô tả 403 và ví dụ `EMPLOYEE.SELF_CHANGE_FORBIDDEN` khớp controller. Mô tả không chứa `QĐ-` (D-C17). Bảng mã route `:117` có thêm
  `'403'`. Job `http-contract` xanh.
- API-DOCS-CHANGES khớp số đo thật ở: 21 nhân viên, 20 tài khoản, 19 tài khoản dùng mật khẩu chung, 17 đăng nhập được, 50 Request đơn lẻ, 10 máy, 14 xác nhận,
  chờ thu 2, 3 việc trả máy, `WAITING_CONTROLLED` 3, `AWAITING_EXECUTION` 5 (+R52), `COMPLETED` 9, `SYSTEM_BENEFICIARY_*`, luồng ENG6 không có bước SA.
  Các chỗ sai xem R-1.

---

## Critical

Không có.

## Required

### R-1. `API-DOCS-CHANGES.md` còn câu sai hoặc cũ; phải sửa trước khi chép sang repo Docs (không chặn merge BE)

- **Trigger:** FE hoặc người chép tài liệu dán nguyên văn theo bảng.
- **Chỗ và cách sửa:**
  - `:65`: ITO `Y+1` "‹đo: 76.200.000› = ghế nền ITO × 12" mâu thuẫn Y4 (`:150-151`: ITO không có đề xuất, không có phiên bản 2027). **Xóa dòng này**; bảng ngân
    sách năm sau chỉ lấy từ mục 9.
  - `:21`: `GET /onboarding` không tồn tại. Đổi thành `GET /onboarding-checklist` (`onboardingChecklistGet`, `openapi.json:106582`; trường `activeDepartments` ở
    `onboarding.controller.ts:34`).
  - `:16` + `:24`: hai dòng trùng về `employeeFirstPlacement`, một dòng còn nhánh "O-3 = không ⟹ thành công". Các nhánh "O-2 = giữ", "O-4 = không" (`:17-18`,
    mục 2-3) cũng cần bỏ, vì O-x đã chốt hết.
  - `:87` (ca ENG6, cột D0): ghi "hồ sơ `LEFT` (`BLOCK_NOW`)" thay cho "hồ sơ `BLOCK_NOW`". Thêm lưu ý FE mà PROGRESS đo được: K1 đóng bằng
    `completion = RENEWAL_CANCELLED` kèm `k1Checklist` 6 bước, không có `variant`.
  - `:112`: mô tả 403 phải chép đúng câu thật trong `openapi.json:633`, hoặc sinh từ OpenAPI.
  - Các giá trị `‹đo›` chưa có trong PROGRESS phải đo trước khi chép: ghế "Giữ" của GWS/Slack/Canva, `CANCELLED` 4 hay 5, các dòng MF-5. Trạng thái ghế ghi cả
    hai mốc, trước và sau lượt quét MF-5 (xem O1).

## Optional

- **O1 (D-C19, có từ trước):** README v5, SEED-TABLE và FE `scenarios.md` nên ghi `seatStates` sau lượt quét đầu của `optimization`, gồm FINH·Figma
  `REVOCATION_IN_PROGRESS` và FIN1·Jira `EXEMPT`. Mở việc riêng cho `seed-rerun` (thứ tự các assertion hoặc thời gian chạy so với `FIRST_SWEEP_AFTER_MS`), không
  nới assertion trong gói này.
- **O2:** `personnel.events` nên khai `needs: 'org.placement-history'`.
  - Hiện tại nếu bước lùi placement bị conflict, sự kiện điều chuyển ITO1 vẫn được gửi và nhận 422 `EFFECTIVE_DATE_NOT_AFTER_CURRENT_PERIOD`.
  - Lỗi này ném ra từ vòng lặp (`personnel.steps.ts:108-112`), nên điều chuyển DES4 đứng sau cũng không được ghi.
  - Kết quả vẫn là exit 4 có báo lỗi, nhưng khó đọc nguyên nhân.
- **O3:** `r52InAnAcceptedState` (`seed-rerun.integration-spec.ts`) nên kiểm thêm: nếu `CANCELLED` thì nguyên nhân phải là `SYSTEM_BENEFICIARY_LEFT`.
- **O4 (bảo mật, có từ trước, áp dụng chung):** `assertMayCorrectEmployee` so chuỗi `actor.employeeId === subjectEmployeeId`. `employeeIdParamSchema` dùng
  `z.uuid()`, nhận cả chữ hoa (regex `[0-9a-fA-F]`, zod 4.6.7), còn PostgreSQL coi UUID không phân biệt hoa thường.
  - SA gửi id của chính mình viết HOA thì vượt được kiểm tra tự sửa, ở route mới lẫn các route sửa/hiệu chỉnh đã có.
  - Chỉ SA tự làm được, không leo quyền, nên không chặn PR.
  - Sửa chung một chỗ: chuẩn hóa `toLowerCase()` trong schema id, hoặc so sánh không phân biệt hoa thường trong policy.
  - Tôi chưa chạy để xác nhận; mới đọc code và regex.
- **O5:** Có thể dùng lại `EmployeeRecordService.correctFirstPlacement` (`employee.repo.ts:206-213`, cập nhật `validFrom` qua Prisma) thay cho repo raw SQL mới. Khi
  đó không cần đặt file vào `first-placement-correction/` (tên thư mục không khớp nội dung), nhưng mất guard `valid_from = from`. Nếu giữ repo mới, nên thêm
  `local-demo-placement.api.ts` và `employee-placement-start.repo.ts` vào `COMMAND_ONLY_FILES` cho chặt hơn. Mẫu budgets hiện cũng chưa làm vậy.
- **O6:** R2-b: thêm nửa câu vào `docs/rules/operational-commands.md:54-57`: "placement của NV-ITO1 bắt đầu sớm hơn `effective_from` của phòng ITO một ngày (ngoại
  lệ dữ liệu demo)".
- **O7:** `DemoAccountsApi` đã có 8 phụ thuộc, đúng trần của ADR-0019 ("mỗi facade ≤ 8 phụ thuộc"). Hợp đồng seed tiếp theo nên tách facade.
- **O8:** README fixture `:5` vẫn ghi "số đo thật … ngày 01/12/2026" trong khi số mới đo ngày 02/12. SPEC còn hai `## 8` và AC-Y1-1 cũ (R4). Đều là tài liệu.
- **O9:** `demo-backdate-placement.integration-spec.ts` nên có thêm một ca trên DB thật: người đã điều chuyển (2 placement) ⟹ từ chối. Hiện ca này chỉ có ở unit
  spec với mock.
