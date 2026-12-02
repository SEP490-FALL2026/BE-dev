# PLAN — seed `shared-demo-v5`: SA không phòng (Y1), MF-2/MF-3 demo trong ngày D0 (Y2), mô tả FE (Y3)

Cho agent code (Sonnet), làm tuần tự từng task. Căn cứ: `SPEC.md` (AC đánh số), `AUDIT.md` (file:line). Owner đã chốt O-1…O-7 (O-1…O-4 đều "có"): các nhánh "O-x = không" dưới đây đã loại. **T10 bỏ theo O-7**; thêm **T15 = Y4** (ngân sách năm sau). Số task: 13 + T15.

Skill cho agent code (theo bảng CLAUDE.md): quy trình `superpowers:executing-plans`; chuyên đề `agent-skills:incremental-implementation`,
`superpowers:test-driven-development`, `be-quick-check`; kết thúc `superpowers:verification-before-completion`.

Quy tắc chung mỗi task: viết/sửa spec trước (đỏ đúng lý do) → code → `pnpm typecheck; pnpm lint; pnpm test -- <spec của task>` xanh → ghi kết quả vào
`docs/reviews/seed-sa-mf23-2026-12-02/PROGRESS.md`. Không chạy full suite local (CI chạy). Không commit/push nếu chưa được giao. Quyết định tự chốt ghi vào
`docs/reviews/redesign-w8-2026-12-01/OVERNIGHT-DECISIONS-w8-seed.md` dạng `D-48`, `D-49`… (câu hỏi, phương án, chọn, lý do, file, hoàn tác).

## Kiến trúc đã chốt

- Y1 = phương án **b2** (AUDIT §1.2): cờ `superAdminUnplaced` chỉ seed truyền; `ADMIN` vẫn được tạo (giữ 5 audit cài đặt) rồi ngừng dùng bằng HTTP.
- Y2 = hai người mới ngoài phòng ngân sách chặt: `NV-ENG6` (`BLOCK_NOW` chưa ai xử lý), `NV-ITO1` (`ITO → ENG`, hiệu lực D0 nhờ O-4, không thì D0+1).
- Request bị **hệ thống** đóng sau seed được coi là đúng đích bằng cờ `closedBySystem` (giữ `--continue` exit 2).

## Phase 1 — Nền (engine seed, không đổi dữ liệu)

### T1 — Cờ `closedBySystem` cho kịch bản Request (AC-Y2-1) · S
- Files: `src/cli/seed/fixture/demo-fixture.types.ts` (trường mới trong `DemoRequestScenario`), `src/cli/seed/steps/request.steps.ts` (`scenarioStep`: trước
  `nextScenarioAction`, nếu `scenario.closedBySystem` và Request `CANCELLED` với nguyên nhân đó ⟹ `present`), `src/cli/seed/steps/request.steps.spec.ts`.
- Đọc nguyên nhân hủy từ đúng trường `GET /access-requests/{id}` trả (tìm trong `requests/*/…dto.ts`; nếu không có trường nguyên nhân, đọc dòng thời gian/`cancellation`
  của Request — ghi D-48 nguồn trường đã dùng).
- Spec: 3 ca của AC-Y2-1. Verify: quick check.

### T2 — `blockedToday(fixture)` dùng chung (AC-Y2-2) · S
- Files: `src/cli/seed/demo-step-kit.ts` (hoặc file nhỏ mới `src/cli/seed/fixture/personnel-facts.ts`), `src/cli/seed/steps/policy-ack.steps.ts:34-38`,
  `src/cli/seed/seed-steps.ts:66-83` (`forFixture`: thêm needs của `personnel.events` = bước Request phase 1 của mọi người trong `blockedToday` thuộc `personnel`),
  spec: `src/cli/seed/seed-steps.spec.ts`, spec mới cho hàm.
- Không đổi hành vi với fixture hiện tại (chỉ ENG4) — spec chứng minh danh sách bước và needs không đổi khi `personnel` không có `BLOCK_NOW`.

### T3 — Ngày nghỉ thật cho `lastWorkingDay` (AC-Y2-11) · XS
- Files: `src/cli/seed/steps/personnel.steps.ts:44-58` (đọc `GET /non-working-dates?from=&to=` bằng `listAll` như SA, dựng `Set`), spec mới
  `src/cli/seed/steps/personnel.steps.spec.ts` (giả API: một ngày nghỉ trong khoảng ⟹ dời 1 ngày làm việc; trống ⟹ như cũ).

### Checkpoint 1
- Quick check xanh cho T1–T3; `pnpm test -- src/cli/seed` xanh (unit seed). Dữ liệu fixture chưa đổi ⟹ seed thật (nếu chạy thử) cho đúng số cũ.

## Phase 2 — Y1

### T4 — Cài đặt nhận `superAdminUnplaced` (AC-Y1-1, AC-Y1-2) · S · cần O-1
- Files: `src/modules/installation/installation.dto.ts` (khóa mới trong `installationInputSchema`, JSDoc "chỉ lệnh seed truyền; `ops:bootstrap` không có cờ"),
  `src/modules/installation/public/installation.api.ts:117-132` (`departmentId: input.superAdminUnplaced ? null : department.id`; audit `EMPLOYEE_CREATED` bỏ
  `departmentCode`, thêm `unplaced: true` khi cờ bật; sửa JSDoc lớp nói ngoại lệ demo), test: `test/integration/installation/installation.integration-spec.ts`
  (ca mới: cờ bật ⟹ phòng `starting` có, placement của SA = 0 dòng, 5 audit đúng số, `seedState` = `INSTALLED`), `src/cli/bootstrap/bootstrap.arguments.spec.ts`
  (input không có khóa `superAdminUnplaced`).
- Nếu có unit spec của `installation.api` / dto: thêm ca dto nhận `true`/`false`/vắng, từ chối chuỗi.

### T5 — Fixture + bước ngừng `ADMIN` (AC-Y1-3, AC-Y1-4) · S · cần T4, O-2
- Files: `src/cli/seed/fixture/shared-demo-v5/installation.ts` (`superAdminUnplaced: true`; sửa comment), `src/cli/seed/fixture/shared-demo-v5/organization.ts:5`
  (comment "SA không thuộc phòng nào"), `src/cli/seed/steps/organization.steps.ts` (bước `org.retire-starting-department`, needs `['org.employees']`: tìm phòng
  `code = INSTALLATION.departmentCode` trong `GET /departments` (kể cả INACTIVE nếu list có bộ lọc trạng thái), `INACTIVE` ⟹ `present`, `plan` ⟹ `planned`,
  else `POST /departments/{id}/deactivate` ⟹ `done`; 409 in-use ⟹ `conflict` kèm chi tiết), `src/cli/seed/steps/organization.steps.spec.ts`.
- Test tích hợp: `test/integration/installation/seed-bootstrap.integration-spec.ts:84` (vẫn 1 dòng `ADMIN`, thêm `status = 'INACTIVE'`; thêm khẳng định
  `SELECT count(*) FROM employee_placements p JOIN employees e … WHERE e.employee_code = 'NV-SA'` = 0); `seed-rerun.integration-spec.ts` (`departments: 5` giữ;
  thêm `activeDepartments: 4` nếu tiện).
- O-2 = giữ: bỏ bước ngừng, chỉ đổi fixture; test khẳng định `ADMIN` ACTIVE, 0 thành viên.

### T6 — (O-3) Cấm tự xếp phòng (AC-Y1-5) · S · cần O-3
- Files: `src/modules/organization/employee/employee-first-placement.service.ts:33-38` (gọi hàm cấm tự sửa có sẵn ở `employee.policy.ts:24` trước transaction),
  `src/modules/organization/employee/employees.controller.ts` (thêm ví dụ lỗi `EMPLOYEE_SELF_CHANGE_FORBIDDEN` ở response 403 của `place`), spec service +
  `test/http/organization/employees.http-spec.ts` (ca tự xếp ⟹ 403 đúng mã). Chạy `pnpm openapi:export`, `pnpm arch:routes` nếu bảng route đổi mô tả.
- O-3 = chỉ FE: bỏ task này, ghi D-xx.

### Checkpoint 2
- Quick check + spec của T4–T6 xanh. Review diff module `installation`/`organization` với SPEC (không có thay đổi ngoài AC).

## Phase 3 — Y2 dữ liệu

### T7 — (O-4) Đường hợp đồng lùi placement (AC-Y2-8) · M · cần O-4
- Files: `src/modules/organization/public/organization.api.ts` (phương thức `backdateDemoPlacement(tx, employeeId, validFrom)` gọi `EmployeeRepo`; kiểm: đúng 1 placement,
  `validFrom` hiện = hôm nay, không có điều chuyển/hồ sơ nghỉ việc — đọc qua API công khai có sẵn hoặc trả lỗi rõ), `src/modules/organization/employee/employee.repo.ts`
  (câu UPDATE duy nhất, có `WHERE valid_from = today`), `src/modules/installation/public/demo-accounts.api.ts` (`backdatePlacement(code, days)` trong transaction +
  audit `DEMO_DATASET.PLACEMENT_BACKDATED`, idempotent), danh mục audit (`src/modules/audit/action-catalog/*` — thêm hành động như `DEMO_DATASET.BUDGET_CYCLE_LOCKED`),
  `docs/rules/operational-commands.md` (dòng ngoại lệ đã duyệt, ngày, phạm vi "một người, 1 ngày"), integration-spec mới
  `test/integration/installation/demo-backdate-placement.integration-spec.ts`.
- Seed: `DemoPerson.placedDaysAgo?: number` (types), bước `org.placement-history` trong `organization.steps.ts` (sau `org.employees`, gọi `ctx.accounts.backdatePlacement`),
  `budget-targets.ts:71-91` (`held.from` = `max(granted, today − placedDaysAgo)` thay vì `today`), spec `budget-targets.spec.ts` (người có `placedDaysAgo` ở 4 ngày giả).
- `pnpm arch:check` phải xanh (installation → organization qua `public/`).
- O-4 = không: bỏ T7; T9 dùng `effectiveInDays: 1`.

### T8 — `NV-ENG6` (ca M1) (AC-Y2-4, AC-Y2-5) · M · cần T1, T2
- Files: `shared-demo-v5/organization.ts` (người `NV-ENG6`, `hai.dang`, `ENG`, `EMPLOYEE`), `shared-demo-v5/seats.ts` (`google-workspace` thêm `NV-ENG6`),
  `shared-demo-v5/catalog.ts` (GWS `freeAfterBaseline` −1), `shared-demo-v5/requests-extra.ts` (R51 `chatgpt-plus` K1 `COMPLETED` `PURCHASE` `termMonths: 3`
  `readAs: 'NV-ENGH'`; R52 `slack-pro` `POOL` `AWAITING_EXECUTION` `readAs: 'NV-ENGH'` `closedBySystem: 'BENEFICIARY_LEFT'` — Slack thuộc nhóm "Liên lạc", ENG6
  không giữ gói nhóm đó ⟹ không thêm audit ghi đè), đặt R51, R52 trong `GRANTS_AND_ENDS` (gửi trước bước nhân sự), `shared-demo-v5/devices.ts` (`SV-NEW-0005`,
  `holder: 'NV-ENG6'`), `shared-demo-v5/usage.ts` (`{ kind: 'OFFBOARDING', employee: 'NV-ENG6' }` cuối `PERSONNEL`).
- Spec fixture `shared-demo-v5-*.spec.ts` (người, ghế: "Mua" không đổi, Request: mỗi người ≤ 8/tuần, không trùng gói), cập nhật bảng đếm mong đợi trong spec.
- **Không** thêm bước mở thu hồi cho ENG6 (ca "chưa ai xử lý").

### T9 — `NV-ITO1` (ca T) (AC-Y2-7, AC-Y2-9, AC-Y2-10) · M · cần T1 (+ T7 nếu O-4)
- Files: `shared-demo-v5/organization.ts` (`NV-ITO1`, `yen.ho`, `ITO`, `EMPLOYEE`; `placedDaysAgo: 1` nếu O-4), `seats.ts` (`slack`, `canva` thêm `NV-ITO1`),
  `catalog.ts` (Slack, Canva `freeAfterBaseline` −1), `requests-extra.ts` (R53 `jira-standard` `POOL` `WAITING_CONTROLLED` `closedBySystem: 'BENEFICIARY_TRANSFERRED'`,
  người gửi là chính `NV-ITO1`), `usage.ts` (`{ kind: 'TRANSFER', employee: 'NV-ITO1', toDepartment: 'ENG', effectiveInDays: 0 }` — `1` nếu không O-4),
  `finance.ts` (không đổi số; ITO Y+1 tự tính từ ghế nền), spec fixture.
- Kiểm `personnel.steps.ts:60-71` nhận `effectiveInDays: 0` (ngày = `ctx.today`); `organization.steps.ts:141-154` đã xử lý `effectiveOn <= today`.

### T10 — (bỏ theo O-7)
Seed không chờ job quét mốc chặn; R52 đóng ≤ 1 giờ sau seed, `closedBySystem` làm `--continue` vẫn exit 2.

### Checkpoint 3
- Quick check + spec seed xanh; `pnpm test -- src/cli/seed` xanh; `pnpm arch:check` xanh (nếu T6/T7).

## Phase 4 — Vòng seed thật (bắt buộc, Owner yêu cầu)

### T11 — Seed thật trên DB Docker tạm (AC-Y1-3/4, AC-Y2-5/6/9/13/14/15) · M

Không đụng DB của Owner. Dùng project và cổng riêng; dọn sạch sau.

```powershell
# 1) PostgreSQL 17 tạm, cổng riêng 55433 (không trùng slm-test-db 55432)
docker run --name slm-seed-sa-mf23 -d -p 127.0.0.1:55433:5432 -e POSTGRES_USER=seed_local -e POSTGRES_PASSWORD=<mật khẩu tạm> -e POSTGRES_DB=seed_sa_mf23 postgres:17-alpine
docker exec slm-seed-sa-mf23 pg_isready -U seed_local -d seed_sa_mf23
# (Nếu env API/worker đòi Redis: docker run --name slm-seed-sa-mf23-redis -d -p 127.0.0.1:56380:6379 redis:8-alpine)
# 2) .env.seed.local ở gốc worktree (chưa có file này trong seed-notax — KHÔNG ghi đè file của Owner ở nơi khác):
#    copy .env.seed.local.example, DATABASE_URL=postgresql://seed_local:...@127.0.0.1:55433/seed_sa_mf23, PORT=3100, ENVIRONMENT=LOCAL_TEST,
#    hai mật khẩu seed tạm (12–128 ký tự), các secret dev tự sinh theo .env.example. File này untracked, xóa ở bước 6.
# 3) Lượt 1 trên DB trống (đường đã chạy thật ở D-31: DB trống ⟹ exit 0; DB có dữ liệu thì prisma migrate reset từ chối tác nhân AI — đừng dùng lại DB cũ,
#    mỗi vòng tạo container mới):
pnpm seed:reset -- --fixture shared-demo-v5                                     # kỳ vọng exit 0
# 4) Lượt 2 cùng ngày:
pnpm seed:local -- --fixture shared-demo-v5 --continue                         # kỳ vọng exit 2, không bước done/conflict
```

5) Đo và ghi vào `PROGRESS.md` (bằng API của API đang chạy hoặc `docker exec … psql` **chỉ đọc**):
   - Y1: `GET /me` (SA) `department = null`, `unplaced = true`; `ADMIN` `INACTIVE`; `GET /department-warnings` không có `ADMIN`; `seed check` `COUNTS departments=4`.
   - M1: hồ sơ ENG6 (AC-Y2-5); thời điểm R52 chuyển `CANCELLED` (ghi phút kể từ API ready); lượt 2 `--continue` **sau** khi R52 đã `CANCELLED` vẫn exit 2.
   - T: AC-Y2-9 (cột có/không O-4).
   - Ca cũ: AC-Y2-15 (đối chiếu bảng README §6–§9 cũ).
   - Số đếm mới cho `EXPECTED_COUNTS`, README §3/§4/§6/§8, FE docs.
   - **Demo thử AC-Y2-6** trên DB tạm: IT `quan.ly@` mở thu hồi + 1a cho ENG6, SA ghi `LEFT`, IT hoàn tất 2 tác vụ ⟹ hồ sơ đóng; ITO1 gửi Request Slack + Canva ở ENG,
     `NV-ENGH` thấy ở bước nhu cầu. Ghi lại mã trạng thái/HTTP thật. (Thao tác này làm DB tạm khác dữ liệu seed — làm **sau** khi đã đo xong số đếm.)
6) Dọn: dừng tiến trình wrapper (tự dừng), `docker rm -f slm-seed-sa-mf23` (và redis nếu có), xóa `.env.seed.local` tạm.

**Mô phỏng "qua ngày":** không có cờ `--today` trong lệnh seed; lịch nghiệp vụ = `new Date()` của Node theo múi giờ tổ chức, còn `memberSince` theo đồng hồ PostgreSQL
(AUDIT §2.3). D-34 từng dùng một tệp nạp `Date` qua `NODE_OPTIONS` (không có trong repo). Gói này **không** cần mô phỏng qua ngày (mục tiêu là demo D0); phần "chỉ
thấy qua ngày" ghi bằng chữ trong README/FE, không kiểm bằng seed thật.

### T12 — Cập nhật test đếm theo số đo (AC-Y2-14) · S · cần T11
- Files: `test/integration/installation/seed-rerun.integration-spec.ts` (`EXPECTED_COUNTS`: employees, accounts nếu có, singleRequests theo trạng thái — R52 tách riêng
  chấp nhận 2 trạng thái, devices/devicesByState, ghost*, personnel…), `test/support/seed-demo-v5-states.ts` (R51 `COMPLETED`, R52 tập hai trạng thái, R53),
  `test/integration/installation/seed.integration-spec.ts`, `test/integration/_serial/seed-check-runtime.integration-spec.ts` nếu chạm số phòng.
- Không nới ca nào khác. Integration chạy trên CI (đẩy nhánh khi được giao).

## Phase 5 — Tài liệu

### T13 — Tài liệu BE (AC-Y1-6, AC-Y2-3) · S · cần T11
- Files: `src/cli/seed/fixture/shared-demo-v5/README.md` (§2 bỏ dòng `ADMIN` khỏi bảng phòng nghiệp vụ, ghi "`ADMIN` do lệnh cài đặt tạo, đã ngừng dùng; SA không phòng";
  §3 thêm `NV-ENG6`, `NV-ITO1`, sửa số người/tài khoản, sửa dòng `NV-SA` cột Phòng = "— (không phòng)", dòng `NV-DES4` ghi ghế Slack; §4 cột "Giữ" GWS/Slack/Canva;
  §5 ITO Y+1; §6 R51–R53; §7 viết lại kèm bảng "Demo trong ngày D0" = AUDIT §2.5; §8 số MF-5 mới; §11 bỏ "điều chuyển có hiệu lực hôm nay…" và
  "`CANCELLED` do `BENEFICIARY_TRANSFERRED`" nếu O-4), `docs/guides/seed.md:198` ("phòng gốc `ADMIN`"), `:239-241` (đoạn chạy ngày kế tiếp và hạn chế đã biết),
  `V4-V5-MAPPING.md` (hai người mới không có ở v4), `OVERNIGHT-DECISIONS-w8-seed.md` (D-48… cho O-1…O-7 đã chốt).
- `pnpm rules:check; pnpm rules:format`.

### T14 — Tài liệu FE (AC-Y3-1) · S · cần T13 (lane Docs, commit `main` Docs theo memory `feedback_docs_commit_main`)
- Theo `API-DOCS-CHANGES.md`, thay số đo thật vào các chỗ đánh dấu `‹đo›`.

### Checkpoint cuối
- Mọi AC của SPEC có bằng chứng (lệnh + kết quả) trong `PROGRESS.md`; review diff toàn bộ so với SPEC; một review Opus độc lập trước khi Owner duyệt
  (memory `feedback_opus_review_budget`).

## Thứ tự và phụ thuộc

```
T1 ─┬─ T8 ── T10
T2 ─┘   │
T3      ├─ T11 ── T12 ── T13 ── T14
T4 ─ T5 ┤
T6 ─────┤
T7 ─ T9 ┘
```

Số task: **14** (bắt buộc 11; phụ thuộc chốt: T6 ← O-3, T7 ← O-4, T10 ← O-7). Cỡ: XS 1, S 9, M 4; không task nào > 5 file mã (T7 sát ngưỡng: tách T7a module
`organization`+`installation`, T7b seed + `budget-targets` nếu vượt).

## Rủi ro và giảm thiểu

| Rủi ro | Mức | Giảm thiểu |
| --- | --- | --- |
| R52 bị job đóng giữa hai lượt ⟹ `--continue` conflict | Cao | T1 trước T8; T11 kiểm `--continue` sau khi R52 đã đóng |
| `blockedToday` sót chỗ đọc `abruptDeparture` ⟹ đăng nhập người bị chặn | Cao | T2 grep mọi `abruptDeparture` (3 chỗ: `seed-steps.ts:72`, `organization.steps.ts:136`, `policy-ack.steps.ts:37`, `personnel.steps.ts:116,128`) |
| Cờ cài đặt lọt sang `ops:bootstrap` | Cao | AC-Y1-2 có test |
| Lùi placement lệch chi phí ghế ITO | Thấp | T7 sửa `budget-targets.ts` + spec 4 ngày giả |
| Số MF-5/AI đổi ngoài dự kiến | Trung bình | T11 đo, so AC-Y2-15; lệch ở ca cũ ⟹ dừng, báo điều phối (không chỉnh số cho khớp) |
| Lượt đầu job chặn đã qua trước khi ghi ENG6 | Thấp | T10 chờ có giới hạn; README nói rõ ≤ 60′; IT đóng tay được |

## Bổ sung của coder (02/12/2026)

### T15 — Y4: ngân sách năm sau · S
- Files: `fixture/shared-demo-v5/finance.ts` (`nextYear` chỉ ENG, DES, FIN `PROPOSAL_SUBMITTED`; bỏ `afterNextCycle`, ITO), `demo-fixture.types.ts` (`DemoNextYear.stage` chỉ `PROPOSAL_SUBMITTED`), `steps/budget.steps.ts` (`nextYear`: nộp `BM-10` khi kỳ mở rồi `lockBudgetCycle(năm, D0 − 1)`), `steps/finance.steps.ts` (bỏ kỳ 2028), specs và integration `seed.integration-spec.ts`, `seed-calendar.integration-spec.ts`.
- Kiểm ảnh hưởng: DES/FIN chặt, `budget-targets`, SBF-11, thẻ AI, README v5, `demo/scenarios.md` (xem `API-DOCS-CHANGES.md` mục 9).
