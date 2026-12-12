# DECISIONS-CODER — seed `shared-demo-v5b` (coder Sonnet, 02/12/2026)

Mỗi mục: quyết định, lý do, cách đảo. Nguồn: `SPEC.md` mục 8 (Owner), `REVIEW-SPEC-opus.md`, tin điều phối.

## Áp review SPEC (REVIEW-SPEC-opus.md)

| Mục | Đã áp | Ghi chú |
| --- | --- | --- |
| B1 | `closedBySystem` nhận `SYSTEM_BENEFICIARY_LEFT` / `SYSTEM_BENEFICIARY_TRANSFERRED`, đọc `request.cancellation.cause` | T1 code từ đầu theo DTO (`access-request.dto.ts` `cancellation.cause`); spec 3 ca (đúng nguyên nhân ⟹ present; `BENEFICIARY_LEFT` do IT hoặc nguyên nhân khác ⟹ conflict; chưa hủy ⟹ đi tiếp) |
| B2 | Không có bước SA "ghi đã nghỉ" trong seed; `BLOCK_NOW` ghi xong là `LEFT` | AC-Y2-5 đo `state = LEFT`; luồng demo: IT mở thu hồi + khóa tài khoản, hoàn tất 2 tác vụ, hồ sơ tự đóng |
| B3 | `LocalDemoPlacementApi` + `OrganizationLocalSeedFacadeModule` theo mẫu D-44 | xem mục T7 |
| B4 | `org.placement-history` idempotent bằng audit `DEMO_DATASET.PLACEMENT_BACKDATED` | xem mục T7 |
| B5 | Vòng seed thật dùng DB + Redis + MinIO riêng (cổng riêng, prefix/bucket riêng) | xem mục T11 |
| R1 | `personnel.events` chờ mọi Request không-phase-2 có `closedBySystem` và mọi Request của người `BLOCK_NOW` trong `personnel` | `seed-steps.ts` + spec |
| R2 | Điều phối chốt: chấp nhận placement ITO1 sớm hơn ngày hiệu lực phòng `ITO` 1 ngày (không lùi ngày phòng); ngoại lệ dữ liệu demo ghi README v5. Nếu có trigger/CHECK chặn thì dừng phần đó | xem T7 |
| R3 | Chỉ sửa `budget-targets.ts` nếu chứng minh số BE thật đổi | xem T7 |
| R5/R6 | Cập nhật `API-DOCS-CHANGES.md` (409 `REQUESTABLE_SOFTWARE.NO_DEPARTMENT`, operationId, job local, `memberSince` D0−1) | |
| R7 | T11: nếu R52 chưa `CANCELLED` sau lượt 1 thì chạy API riêng đủ lâu trước `--continue` | |
| R8 | README: phải `seed:reset`, không `--continue` trên DB v5 cũ; bước ngừng `ADMIN` báo conflict nêu rõ | |
| R9 | Hợp đồng chỉ nhận `days === 1`; spec fixture: đúng một người có `placedDaysAgo`, là `NV-ITO1`; bỏ kiểm hồ sơ nghỉ việc khỏi organization | |
| O2, O4, O6 | làm nếu rẻ (ghi ở từng task) | |

## Y4 (Owner khuya 02/12 + đính chính điều phối)

- Kỳ 2027: trưởng phòng nộp đề xuất khi kỳ còn mở (hạn ban đầu >= D0), rồi seed khóa kỳ bằng `lockBudgetCycle(2027, D0 - 1)`. Hạn hiển thị là hôm qua, kỳ `LOCKED`, không phiên bản nào, để Finance lập phiên bản và gửi Người duyệt chi ngay trong ngày D0. Không đặt "hạn = hôm nay" (khi đó hôm nay Finance chưa gửi được).
- Đảo: bỏ bước khóa kỳ ⟹ Finance chỉ gửi được từ D0+1.

## Quyết định tự chốt trong lúc code

- D-C1 (T1): bản thân hàm `closedBySystemOutcome` là hàm thuần xuất ra để test; `RequestWire` thêm `cancellation?: { cause }`. Đảo: xóa trường `closedBySystem` khỏi fixture.
- D-C2 (T2): `blockedToday` đặt ở `src/cli/seed/fixture/personnel-facts.ts`. Không đổi hành vi với fixture chỉ có ENG4.
- D-C3 (T3): `personnel.steps.ts` đọc `GET /non-working-dates?from=today&to=today+60` chỉ khi sự kiện nghỉ việc có ngày cuối; sự kiện khác không thêm cuộc gọi.
- Tên nhánh/PROGRESS: PLAN ghi `docs/reviews/seed-sa-mf23-2026-12-02/PROGRESS.md`; theo lệnh điều phối mọi ghi chép ở `docs/reviews/packages/seed-demo-2026-12-02` (file này + `PROGRESS.md`).

## Quyết định theo task (đảo bằng cách nêu)

- **D-C4 (T4, O1 của review, đã làm):** `superAdminUnplaced` là tham số thứ ba có kiểu của `InstallationApi.install(rawInput, password, options?)`, **không** là khóa của `installationInputSchema` (schema giữ `strictObject`, khóa đó là 422). Lý do: `ops:bootstrap` không thể truyền cờ bằng cấu trúc, không chỉ bằng test; `bootstrap.command.ts` vẫn gọi hai tham số. Fixture truyền qua `INSTALLATION_OPTIONS` (`fixture/shared-demo-v5/installation.ts`) từ `seed.command.ts`. Đảo: chuyển cờ vào schema (hai file, spec cập nhật).
- **D-C5 (T5):** bước `org.retire-starting-department` coi "không có phòng khởi đầu `ADMIN` của fixture" là `present` (không phải conflict): các spec tích hợp dùng `seedInstallation` (phòng `P-OPS`) và một tổ chức cài tay có phòng khởi đầu khác; không có gì để ngừng. 409 `DEPARTMENT.IN_USE` ⟹ conflict nêu "reset, không --continue" (R8). Đảo: đổi nhánh `!found` thành conflict.
- **D-C6 (T6, O2 của review):** `place` gọi `assertMayCorrectEmployee(actor, employeeId)` ngay dòng đầu (trước giao dịch): 403 `EMPLOYEE.SELF_CHANGE_FORBIDDEN` đến trước `ALREADY_PLACED`. Có `employee-first-placement.service.spec.ts` mới, ca http-spec, mô tả OpenAPI (`pnpm openapi:export`).
- **D-C7 (T7, B3/B4/R9):** `LocalDemoPlacementApi.backdateFirstPlacement` (`organization/public/`), SQL ở `EmployeePlacementStartRepo` (file mới vì `employee.repo.ts` đã chạm trần 500 dòng), module facade `OrganizationLocalSeedFacadeModule` chỉ `SeedCliModule` nạp; gate `module-graph` (3 chỗ) và `operational-commands` (COMMAND_ONLY_FILES) cập nhật; `DemoAccountsApi.backdatePlacement(organizationId, employeeCode, days, attribution)` một giao dịch, audit `DEMO_DATASET.PLACEMENT_BACKDATED` (resourceType `Employee`). Hợp đồng chỉ nhận `days === 1`, người có đúng một placement bắt đầu hôm nay (trigger DB còn chặn placement đã có `PLACEMENT_START`); bỏ kiểm "hồ sơ nghỉ việc" khỏi organization (R9: đúng một placement + chưa `PLACEMENT_START` đã loại điều chuyển). Fixture: `DemoPerson.placedDaysAgo?: 1`, spec khẳng định đúng một người có và đó là `NV-ITO1`. Bước `org.placement-history` idempotent bằng audit (đọc `GET /audit-events?action=DEMO_DATASET.PLACEMENT_BACKDATED&resourceType=Employee`, so `resourceId`), không bằng ngày. Đảo: bỏ `placedDaysAgo` khỏi `NV-ITO1` và đổi `effectiveInDays: 0` thành `1` (điều chuyển `PENDING` ở D0).
- **D-C8 (R2, điều phối chốt):** placement của `NV-ITO1` bắt đầu `D0 − 1`, sớm hơn `effective_from` của phòng `ITO` (`D0`) một ngày; không lùi ngày phòng. Đã đọc migration: không trigger/CHECK nào so placement với `effective_from` của phòng; `transfer.policy.ts` chỉ xét phòng đích. Là ngoại lệ dữ liệu demo, ghi README v5.
- **D-C9 (ngoại lệ bất biến I-2 của test):** `findPlacementCoverageViolations` (`test/support/placement-coverage.ts`) báo "placement đầu bắt đầu trước ngày ghi nhân viên" cho `NV-ITO1`. Đó là bất biến của harness test (không có ràng buộc DB/trigger), ngoại lệ dữ liệu demo cùng loại D-C8; các spec seed không gọi hàm đó. `memberSince` của `NV-ITO1` = `D0 − 1`.
- **D-C10 (R3):** không sửa `budget-targets.ts`: `spentThrough` chỉ cộng tháng đã đóng (`lastClosedMonth`), lùi một ngày chỉ chạm tháng đã đóng khi D0 là mùng 1; ITO và ENG không chặt. Đo lại ở vòng seed thật (đèn ITO, hai điều chỉnh ENG).
- **D-C11 (R1):** `personnel.events` chờ mọi Request không-phase-2 của người `BLOCK_NOW` trong `personnel` **và** mọi Request có `closedBySystem` (R52, R53).
- **D-C12 (Y4):** `DemoNextYear.stage` chỉ còn `PROPOSAL_SUBMITTED`; bỏ `afterNext`, `reason`, `afterNextCycle` và kỳ 2028 (`finance.steps.ts`); bước `budget.next-year` nộp `BM-10` của ENG, DES, FIN khi kỳ còn mở rồi `lockBudgetCycle(năm, D0 − 1)` chỉ khi kỳ chưa `LOCKED` và không conflict; ITO không đề xuất. `decide` rút gọn thành `approve` (không còn nhánh trả về của phiên bản năm sau; năm hiện hành chỉ duyệt).
- **D-C13 (tên nhánh tích hợp):** các spec tích hợp gọi `InstallationApi.install` bằng `INSTALLATION` truyền thêm `INSTALLATION_OPTIONS` (`seed-bootstrap.integration-spec.ts`), để `ADMIN` rỗng và `NV-SA` không placement như seed thật.
- **D-C14 (máy):** máy dev chạy build/seed rất chậm; lượt seed thật đầu gặp 503/P2028 do tải (ghi ở `PROGRESS.md`), nên lượt đo exit 0 được lặp lại trên DB mới.
- **D-C15 (gate `module-layout`, tối đa 25 file/thư mục):** `employee/` đã đủ 25 file nên `EmployeePlacementStartRepo` đặt ở `employee/first-placement-correction/` (cùng chủ đề "ngày bắt đầu placement đầu"), và test T6 chuyển thành ca tích hợp trong `first-placement-lean.integration-spec.ts` (Super Admin tự xếp phòng ⟹ 403 `EMPLOYEE.SELF_CHANGE_FORBIDDEN`, đến trước `ALREADY_PLACED`) thay cho `employee-first-placement.service.spec.ts` (đã xóa: file do chính gói này tạo, không phải test cũ). Đảo: gom nhóm `first-placement/` (di chuyển nhiều file, ngoài phạm vi).
- **D-C16 (gate `module-graph`):** `LocalDemoPlacementApi` đọc placement qua `EmployeeRecordService` (đã export) và `OrganizationLocalSeedFacadeModule` import `OrganizationModule`, vì khai báo lại `EmployeeRepo` trong facade bị gate "một token một module" từ chối. Hàng `record` của gate `audit-action-catalog` đổi số dòng (83, 293).
- **D-C17 (OpenAPI):** mô tả 403 của `employeeFirstPlacement` không chứa `QĐ-…` (test `INTERNAL_CODE` cấm); thêm `'403': ['EMPLOYEE.SELF_CHANGE_FORBIDDEN']` vào bảng mã của `openapi-example-route-codes-organization.ts`.
- **D-C18 (test cập nhật theo số đo):** `seed-check-runtime` (máy sinh mã 5, tác vụ trả máy mở 3), `seed-rerun` `EXPECTED_COUNTS` (R52 tách riêng, `activeDepartments`, `superAdminPlacements`, `nextYearBudget`), `seed.integration-spec` (ca "bản ghi đổi tay": allowlist của fixture chỉ có CODEX nên ca trôi thêm công cụ `CLAUDE_CODE`; ca cũ trong commit nền `5268ea258` đòi 2 công cụ), `seed-calendar` (không phiên bản 2027, không kỳ 2028), `seed-bootstrap` (ADMIN `INACTIVE`, NV-SA 0 placement), `flow-template` và các spec tích hợp dùng `INSTALLATION_OPTIONS`.
- **D-C19 (ghi nhận, không sửa):** `seed-rerun` lượt chạy lại thứ hai/ba có thể đổi `seatStates` (`INACTIVE 5→3`, `EXCLUDED 20→22`) khi job quét luật MF-5 chạy sau các quyết định của trưởng phòng (đo ở DB seed thật sau khi API chạy ≥ 5 phút: FIN1·Jira `EXEMPT`, FINH·Figma `REVOCATION_IN_PROGRESS`). Máy dev chậm (test > 5 phút) làm lộ; không do gói này (số đo cùng cách ở v5 cũ). CI quyết định.
- **D-C20 (vòng seed thật):** nới `DB_TRANSACTION_TIMEOUT_MS`, `DB_TRANSACTION_MAX_WAIT_MS`... chỉ trong `.env.seed.local` tạm (503/P2028 do tải máy), không đổi mặc định ứng dụng.
