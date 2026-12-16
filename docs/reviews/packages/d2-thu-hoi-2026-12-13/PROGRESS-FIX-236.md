# PROGRESS FIX-236 — Sửa sau review đầy đủ #236 (Đợt 2 nhánh A)

- **Nhánh:** `fix/d2a-review-236` (tạo từ `origin/dev` @ `9eb3017de`)
- **Căn cứ:** `SPEC.md` bản 0.10 (§3.8, §3.3(2), §14.3) + quyết định Owner 15/12 (`D15-19`, `D15-20`)
- **CI chính (`ci.yml`):** [49554272253](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49554272253) — **8/8 job xanh** (`select`, `quality`, `http-contract`, `e2e-smoke`, `integration-inband`, `integration (1)`, `integration (2)`, `integration (3)`) trên SHA code cuối `03ca93160`.

## Danh sách Task & Commit

| Task | Mô tả | Commit | Ghi chú |
| --- | --- | --- | --- |
| F-1 | Test R-21 đếm đúng mã `TRANSFER_RIGHTS_REVOKING` (thay `TRANSFER_EFFECTIVE` không tồn tại) | `ded57f4da` | Ca R-21 là integration test (`test/integration/personnel/transfer-read-grace.integration-spec.ts`), chỉ chạy integration trên CI (không làm được đột biến ở unit trên máy). |
| F-2 | SLA đơn vị `TRANSFER`: `dueOn` = `MIN(due_on)` mọi lý do `DEPARTMENT_TRANSFER` (`withdrawn_at IS NULL`, `task.kind = 'REVOKE'`, không lọc `task.status`, gồm `CLOSED_FAILED`, `CANCELLED`); fallback `effectiveOn` (D15-19). Thêm **VD A-40** | `910711732` | Thêm `revocationReasonDueOf` ở `licensing/dashboard-facts` repo/service và `LicensingDashboardApi`; cập nhật `RevocationSlaQueryService` + 3 ca unit test mới + `VD A-40`. |
| F-3 | SLA đơn vị `OFFBOARDING`: `startOn = last_working_day`, `dueOn = revocation_due_on`, lọc `lastWorkingDay ∈ [from, to]` (D15-20). Thêm **VD A-41**, cập nhật mô tả OpenAPI | `03ca93160` | Sửa kỳ vọng ca cũ trong `src/modules/personnel/dashboard-facts/dashboard-facts.repo.spec.ts` (`startOn: '2026-11-11'` ⟹ `'2026-11-10'`) theo D15-20. `openapi.json` chỉ đổi đúng 1 dòng mô tả của `GET /api/v1/reports/revocation-sla`. |

## Kiểm tra trên máy (`be-quick-check`) & CI

- `pnpm typecheck`: **PASS** (exit 0)
- `pnpm exec eslint` trên tất cả tệp sửa của F-1, F-2, F-3: **PASS** (exit 0)
- `pnpm arch:check`: **PASS** (exit 0)
- `pnpm rules:check`: **PASS** (`BE: 567 files, 4248 links, 0 errors`)
- `pnpm test:gates`: **PASS** (19/19 suites, 375/375 tests)
- `pnpm jest src/modules/dashboards/revocation-sla/revocation-sla-query.service.spec.ts src/modules/personnel/dashboard-facts/dashboard-facts.repo.spec.ts`: **PASS** (2/2 suites, 14/14 tests)
- `pnpm openapi:export`: **PASS** — `git diff openapi.json` chỉ đổi đúng 1 dòng mô tả `the day after the last working day for a departure` ⟹ `the last working day for a departure`.
- Subagent `code-reviewer` (độc lập soát toàn bộ diff nhánh): **APPROVE** (0 Critical, 0 Important, 4 Minor để ghi nhận).
- Lưu ý: `pnpm check` và full integration/http/e2e không chạy trên máy theo `be-quick-check`; toàn bộ chạy và xanh 8/8 trên CI GitHub (`49554272253`).

## Kiểm tra đột biến (MUT)

| Mã MUT | Môi trường | Đột biến | Kết quả | Bằng chứng |
| --- | --- | --- | --- | --- |
| MUT-F2 | Máy (tạm, không commit) | Bỏ đọc `transferReasonDue` trong `revocation-sla-query.service.ts` (lấy fallback `unit.dueOn` thay vì `revocationReasonDueOf`; logic `MIN(due_on)` nằm ở `dashboard-facts.repo.ts` bằng `groupBy` `_min`) | **Bị bắt (đỏ)** | `revocation-sla-query.service.spec.ts` fail (`onTime` expected `1`, received `0`). |
| MUT-F2b | CI (`mut/fix236-F2b`, đã xóa) | Thêm lọc `status: { in: [...OPEN_TASK, 'COMPLETED'] }` vào `revocationReasonDueOf` | **Bị bắt (đỏ)** | [49561827202](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49561827202) — `integration (1)` đỏ đúng ca **VD A-40**. |
| MUT-F3 | CI (`mut/fix236-F3`, đã xóa) | Đặt lại `startOn = addDays(fromDateColumn(row.lastWorkingDay), 1)` trong `departureWindows` | **Bị bắt (đỏ)** | [49561948316](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49561948316) — `integration (1)` đỏ đúng ca **VD A-41** (và `quality` đỏ `dashboard-facts.repo.spec.ts`). |

## Danh sách `D-n` / Mục bỏ

| D-n | Mục | Tệp | Việc thấy | Đề xuất |
| --- | --- | --- | --- | --- |
| — | Không có | — | Mọi mục F-1, F-2, F-3 đều hoàn tất đúng đặc tả và phạm vi tệp. | — |
