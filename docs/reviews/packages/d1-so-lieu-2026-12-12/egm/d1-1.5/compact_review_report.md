# EGM gọn (Stage 7 + 9, 3 reviewer Sonnet) — Đợt 1 SPEC/PLAN/PROMPT 1.5 — 13/12/2026

Target `D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/TARGET-d1-1.5.md` (SPEC 1–384, PLAN + PROMPT 385–455).

## egm-implementation-readiness — NO-GO: 1 Blocker, 6 Major, 6 Nit

Qua: VD và MUT đều gán task; slot migration `…3000` đúng; `holdsMoney`, `shareToRelease`, `lockSeatCommitments`, `BudgetsReadApi`, `bearingDepartmentOf`, registry có thật;
lệnh §8 có trong `package.json`; điều kiện bắt đầu, luật dừng/mục bỏ rõ.

1. **Blocker — MUT-20, MUT-21 ghi "máy" nhưng VD-45/46 chỉ là integration** ⟹ không chết trên máy được. Thêm VD unit cho `grantStageOf` hoặc đổi sang CI.
2. **Major — VD-17 mong `403 AUTHORIZATION.FORBIDDEN`, §4.2.4 nói "mã phạm vi có sẵn của budgets"** (`BUDGET.NOT_YOUR_COST_CENTER`, `budget.http-errors.ts:157-158`) ⟹ một mã.
3. **Major — câu lỗi tiếng Việt `BELOW_CARRIED_OVER`** trái D13-70 (budgets chỉ tiếng Anh) ⟹ bỏ câu vi.
4. **Major — phần A thiếu đặc tả:** `planYearRelease` là hàm riêng tư, chưa tên/chữ ký công khai; có tái hiện trần theo tháng (`spreadRelease`) không; quy tắc trừ (1) khỏi
   cam kết trước khi tính (2) không tính được từ `Money[]` của `cancelRefundOf`; `previewReleaseForTransfer` "cạnh `TransferImpactService`" (ở personnel) — thư mục, phương thức
   `RequestsApi`, kiểu vào/ra.
5. **Major — danh sách tệp sửa thiếu** (`transfer-impact.service.ts`, `departure-impact.service.ts`, `requests.api.ts`, `requests.types.ts`, `prisma/models/requests.prisma`, DTO/
   controller xem trước) ⟹ bẫy dừng phiên; nêu tên tệp mới trong `requests/carried-over-rows/`, `budgets/carried-over/`, `personnel/transfer-money/`.
6. **Major — test migration (VD-27 → VD-30) phụ thuộc đồng hồ thật** (`Y` từ `now()`): từ 01/01/2027 VD-28b/28d/30 đỏ ⟹ kỳ vọng tính từ `EXTRACT(YEAR FROM now())`.
7. **Major — bảng `grantStage` chưa đủ:** trạng thái dòng `EXECUTING`, `AWAITING_IT_CLOSE`, `COMPLETED`, `FAILED`; tập "trước bước cấp"; tên + hình hằng số dùng chung với SQL.
8. **Nit:** T2/T3 cùng ghi một `migration.sql`; join `organizations.time_zone`, `submitted_at` NULL; điều kiện bắt đầu phải kiểm `git show` thành công; `give` có 4 nơi gọi
   (`afterRightReplaced`); "tham số năm" chỉ cho xem trước, hành vi lúc hiệu lực không đổi; `checkNoMonths(undefined)` đổi `TERM_REQUIRED` của người có hạn hợp đồng; `termRuleOf`
   còn gọi ở `spend-submission.policy.ts:49`, `access-request.policy.ts:272`.

## egm-design — NO-GO cho §4.3.6: 2 Blocker, 7 Major, 4 Nit (điều phối đã đọc lại 2 Blocker trong migration — đúng)

1. **Blocker — `access_request_renewals.new_expected_end_date` NULL ⟹ giá trị bị trigger `access_request_renewals_immutable` chặn** (`20261024090100_requests_return_and_renewal/
   migration.sql:191-218`, so `IS DISTINCT FROM` gồm `new_expected_end_date`). Cần tắt/bật trigger quanh UPDATE (tiền lệ `20261203000300_w3_personal_rights_allocations:98-103`),
   chỉ dòng `successor_assignment_id IS NULL`.
2. **Blocker — `access_request_line_amounts.amount_minor = 0` bị chặn hai lớp:** CHECK `amount_minor > 0` (`20261024130100_requests_group_lines:133`) + trigger cấm đổi/xóa
   (`20261113003200_rq2_line_amount_guard_held:6-22`). Chọn: tắt trigger rồi **xóa** dòng `held = false` năm `Y+1`, hay nới CHECK `>= 0` rồi UPDATE — **hỏi Owner**.
3. **Major — chạy lại an toàn:** bắt danh sách id Request bị ảnh hưởng một lần (CTE/bảng tạm) rồi dùng cho mọi bước; chạy lại sau go-live không được quét Request mới.
4. **Major — ghế máy (`is_machine_account`) bị gán hạn 31/12** ⟹ 01/01/2027 mở tác vụ thu hồi cho tài khoản bot (`expiry-revocation.repo.ts:31-45` không lọc) — **hỏi Owner**.
5. **Major — vòng đời cờ `term_until_year_end`:** IT kết luận K4 (`assessment-term-fit.service.ts:36,49-51` đặt `termMonths = null`) và bổ sung có số tháng
   (`supplement-pricing.service.ts:57-61`) không xóa cờ ⟹ bất biến "cờ true ⟹ `term_months` có, gói K1/K2/K5", xóa cờ ở hai đường, CHECK DB, 2 VD.
6. **Major — nơi đọc `term_months` khác chưa liệt kê** (`request-cost-view.service.ts:74-85`, `renewal-boundary.service.ts:76,102`, `seat-release.policy.ts:51,67`, `grant.policy.ts:59,136`,
   `group-spend-hold.service.ts:162`, `spend-effects.service.ts:158` gọi `termEndOf`): Request `COMPLETED` "lâu dài" giữ `term_months` null mà ghế nay hết 31/12 ⟹ tiền điều chuyển/
   thu hồi/gia hạn của 13 Request đó (62.005.000) — cần VD + quyết hành vi — **hỏi Owner**.
7. **Major — duyệt tháng 12, cấp tháng 1:** Request giữ `term_months` 1, phần năm sau 0, ghế chạy 12 tháng 2027 — năm nào chịu 12 tháng — **hỏi Owner** (giới hạn hay luật).
8. **Major — `grantStage` dòng nhóm trái SQL:** `grant-queue.repo.ts:125-126,135` đưa dòng `APPROVED` về `WAITING` kể cả khi Request `EXECUTING` ⟹ dòng nhóm theo trạng thái dòng;
   loại RENEWAL khỏi test khóa (SQL chỉ GRANT, SERVICE_ACCOUNT).
9. **Major — năm `Y` từ `now()`** trái D13-34 (31/12/2026 cố định) và làm test migration đỏ từ 2027 ⟹ cố định 2026 + chặn nếu chạy sau 2026 — **hỏi Owner**.
10. **Nit:** VD-26b không kiểm đúng luật (`longTerm: z.literal(true)`); số dòng lệch (`parameter-definitions-budget.types.ts:51-61`, `keptOfRequests` `:56`); ví dụ `budget.http-errors.ts:353`
    `(26, 25)` + `openapi.json`; thiếu mục phương án + cách quay về cho migration (`RAISE NOTICE` id); chi phí `carriedOverRowsOf` mỗi màn.

Đã xác nhận đúng: guard `license_assignments` (bản 1.5); CHECK thứ tự hạn; loại K1 12 tháng; `seatCountsOn`/`lastDayOfSeat` đọc hạn ghế; `NO_END_DATE` ở gia hạn; `holdsMoney`;
`isK1AnnualPlan` đã mất.

## egm-codebase-details — 2 Blocker (trùng design B1, B2), 9 Major, 7 Nit

- **B1, B2:** như design (CHECK `amount_minor > 0` + trigger `access_request_line_amounts_no_change` + `no_truncate`; trigger `access_request_renewals_immutable`). Tiền lệ tắt trigger:
  `20261022120000_cost_centers_unit_only:15,30`, `20261203000300_w3_personal_rights_allocations:98-103`. Nêu người đọc phải chịu kết quả (`shareToRelease`, `keptLinesOfGroups`, SQL khoản chờ).
- **M1:** VD-7e dùng trạng thái không có `NEED_PENDING` ⟹ `AWAITING_NEED` (`group-request.types.ts:4-17`).
- **M2:** mã 403 phạm vi: `BUDGET.NOT_YOUR_COST_CENTER` có sẵn vs VD-17 `AUTHORIZATION.FORBIDDEN`.
- **M3:** nơi khác suy hạn từ `termMonths` chưa liệt kê: `year-start-commitments-batch.service.ts:446` (`termEndOf(01/01, termMonths)` ⟹ Request có cờ hết sau 3 tháng thay 31/12),
  `supplement-pricing.service.ts:76-77`, `spend-submission.policy.ts:52`, `spend-effects.service.ts:158`; truyền cờ tới grant writer: `grant/grant.policy.ts:59,136`,
  `licensing/public/licensing.types.ts:214,234`; cờ cần `prisma/models/requests.prisma`, `access-request.types.ts`, mapper, repo; DTO nói "no end"
  (`request-preview.dto.ts:55-58`, `request-ticket.dto.ts:94`, `spend-approval.dto.ts:242-243`, `spend-submission.dto.ts:78`).
- **M4:** "nháp giữ cờ" không có cơ sở — nháp chỉ lưu body; cờ suy ra lúc gửi từ việc không có `termMonths`; sửa chú thích mapper, nêu `request-draft.repo.ts`.
- **M5:** §4.5.1 tự mâu thuẫn "giữ SQL CASE" vs "SQL dựng từ hằng số" ⟹ chọn một.
- **M6:** `judgeBatch` đã trả `{ requestId, costCenterId, amountMinor }` theo phòng chịu chi ⟹ dùng lại, không tách hàm; bỏ `keptOfRequests` mất `considered`/phần của chính Request
  (`next-year-budget.service.ts:113-117`) — nói cách tính `thisMinor`; spec mock `keptOfRequests` (4 tệp) + `requests/README.md`; nơi đọc khác của khoản chờ (`version-view.service.ts:87`,
  `baseline.service.ts:131`, `baseline-flags.service.ts`); `CarriedOverContributions` cần phương thức mới.
- **M7:** khóa ở `budgets/budget/commitment.repo.ts:145-186` (thư mục 25/25 — chỉ sửa), `commitment-month-facade.service.ts:22`, `month/commitment-month.repo.ts:140,158`;
  `planYearRelease` cần export + phương thức `budgets.api.ts`; `EXCEEDS_HELD` so `amount − released`; `give()` có 4 nơi gọi; `previewReleaseForTransfer` là phương thức `RequestsApi`
  (`requests.api.ts`, `requests.types.ts`); `transfer-impact.service.ts`, `transfer-impact.types.ts`, `impact-preview.dto.ts`, `transfer-preview.service.ts` phải sửa.
- **M8:** `docs/generated/routes.md` (`arch:docs:check`), `openapi-example-manifest.ts` cho route mới; gate `api-collection` dùng `LD-14` + `g6-transfer-record` có sẵn; mảng POST xem
  trước không cần mục (gate chỉ GET); route danh sách cần `pageSize` tối đa.
- **M9:** seed: 55 chỗ `termMonths: null` trong fixture sẽ thành Request "tới 31/12" — nói giữ hay đổi; `finance.ts:25,32` dự phòng so trần 30 %.
- **Nit:** số dòng lệch (`parameter-definitions-budget.types.ts:51-61`; chỉ 2 test phụ thuộc mặc định 25); `.refine` ở `renewal-request.dto.ts:30-33`; `cancelRequest`/`cancelLine` dòng;
  câu vi (D13-70); `VersionFigures.patchOf` đã có `version` + `tx`; tên `termOf` trùng `RequestFactsService.termOf`; D13-36 đổi tóm tắt nghỉ việc đã lưu
  (`offboarding-case-writer.service.ts:42`); thiếu danh sách tạo/sửa theo task.

Đã kiểm đúng: số tệp các thư mục; các hàm, dòng chính; `deployMigrations`; tên migration `…3000` đúng thứ tự; điều kiện `license_assignments`; CHECK `term_months >= 1`,
`next_year_amount >= 0`; VD-45 khớp `verdictOf`; A1/A2 không làm gãy tham chiếu.

## Cần Owner chọn

Q1 dòng tiền năm sau của Request nhóm (xóa vs nới CHECK); Q2 ghế máy; Q3 13 Request "lâu dài" đã hoàn tất; Q4 fixture seed `termMonths: null`; Q5 năm 2026 cố định; Q6 duyệt
tháng 12 cấp tháng 1; Q7 bộ mặc định kỹ thuật.
