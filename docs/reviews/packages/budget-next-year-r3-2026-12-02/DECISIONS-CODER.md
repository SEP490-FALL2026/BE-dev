# Quyết định của coder: sửa R-1/R-2/R-3 (budget next-year, redesign W8 B1-R1 R3)

Căn cứ: `REVIEW-BUDGET-NEXT-YEAR-R2-opus.md` (HEAD `09b7767ef`). Luật: `FR-5.8`(6), BRD dòng 708, Owner N1.

## D1. Chọn phương án B (không phải A+)

- **Quyết định:** phần của các Request trên màn Người duyệt chi lấy từ chạy thử lượt 01/01 theo từng Request
  (`YearStartCarriedOverService.keptOfRequests`, dùng chung `YearStartCommitmentsBatchService.judgeBatch` với lượt 01/01 thật).
  Chi phí đang chạy trên màn chỉ cộng ghế không Request (`runningUncommittedOfYear(..., { withoutRequestOnly: true })`).
- **Lý do:** B không vượt ranh giới module (màn Người duyệt chi và `year-start-commitments` cùng module `requests`, cùng capability
  đã import `YEAR_START_REQUEST_STATES` từ trước), không đổi chữ ký public ngoài một cờ tùy chọn thêm vào `BudgetsReadApi`.
  `pnpm arch:check` xanh. K1 đã cấp, `EXECUTING`, Request tiếp tục và Request chưa cấp cùng đi một đường với lượt 01/01, nên không
  phải liệt kê từng trạng thái.
- **Đảo:** quay lại `09b7767ef` cho `next-year-budget*.ts`; nếu muốn A+ thì viết lại `NextYearBudgetRepo` theo review §5 R-1.

## D2. Cost Center của phần Request = Cost Center của Request (M3), không phải phòng chịu chi phí ngày 01/01

- `keptOfRequests` lọc Request theo `access_requests.cost_center_id` (`candidatesOfRequests`) và gộp theo đó, giống
  `YearStartKeptSeatsService` (`:61`) của bảng Y+1. Lượt 01/01 thật dùng phòng chịu chi phí của ghế; hai nơi chỉ lệch khi người
  thuộc Request đổi phòng giữa chừng (Owner đã chọn giữ Cost Center của Request ở bảng, M3).
- **Đảo:** dùng `item.costCenterId` của `judgeBatch` thay cho `costCenterOf` trong `readRequests`.

## D3. Một lần quét theo lô; Request đang xem lấy phần của chính nó từ cùng lần quét (R-2)

- Một lần gọi `keptOfRequests(costCenterIds, year)` trả `amounts` (Request đã chạy thử có số) và `considered` (Request thuộc các
  Cost Center đó mà lượt 01/01 xét: đã duyệt chi, chưa kết thúc). Khác với phương án "trừ hai lần chạy" của review: một lần quét.
- `thisMinor`: Request đang xem thuộc `considered` (đã duyệt chi) thì lấy phần theo ghế của lượt 01/01 (nhóm 3 × 6 tr có 1 cấp lỗi
  = 12 tr; ghế `valid_until` 01/04 = 1,5 tr; ghế thu hồi trước 01/01 = 0). Ngược lại (Request đang ở bước chi, lượt 01/01 chưa xét)
  vẫn lấy `next_year_amount_minor` đã lưu, đúng như đường chính của review §4(2).
- **Đảo:** `thisMinor: subject.nextYearAmountMinor` như cũ.

## D4. Ghế thu hồi trước 01/01 ⟹ `thisMinor = 0` ⟹ không có khối `nextYearBudget` (null), không phải "trừ 0"

- `nextYearBudgetOf` (policy, có spec khóa) trả `null` khi `thisMinor <= 0`, nghĩa "Request không giữ gì của năm sau". Giữ nguyên
  policy để không đổi nghiệp vụ ngoài review; spec R-2 ca 3 kiểm `null`.
- **Đảo:** cho policy nhận `thisMinor = 0` và trả `remaining = remainingAfter` (sẽ phải đổi `next-year-budget.policy.spec.ts:50`).

## D5. Xóa `next-year-budget.repo.ts`

- B thay thế toàn bộ hai câu Prisma của repo (`keptByCostCenter`) nên repo không còn nơi gọi. Không có spec riêng của repo;
  các spec dùng nó (`next-year-budget*.service.spec.ts`) được viết lại theo dependency mới.
- **Đảo:** `git checkout 09b7767ef -- src/modules/requests/spend-approval-view/next-year-budget.repo.ts` và nối lại provider ở `requests.module.ts`.

## D6. `exceptRequestIds` của `RunningUncommittedFactsService` giữ nguyên, không còn nơi gọi ở production

- Màn Người duyệt chi nay dùng `withoutRequestOnly` (mọi ghế có Request đã nằm trong lần chạy thử). Giữ `exceptRequestIds` vì
  `budgets-read.api.spec` và `running-uncommitted*.spec` có test khóa nó (FIX-W3 B-2); xóa test chưa duyệt thì không làm.
  Việc dọn tùy chọn thừa để lượt sau.

## D7. Hai integration cũ đổi số theo luật lượt 01/01 (cần Owner/reviewer biết)

`spend-approval-next-year-budget.integration-spec.ts`, ca R-15 và B1A-01: dựng Request "duyệt năm trước, còn chờ cấp" bằng cách
sửa `budget_year` (hoặc đổi tiền sang USD) bằng SQL. Trước đây màn bỏ qua Request này (repo lọc `budgetYear = year - 1`). Lượt 01/01
thật lại đếm nó như ghế chờ cấp: 9 tháng × 600.000 từ 01/01 = 5.400.000 (không có số năm sau dùng được), nên màn nay trừ 5,4 tr:
còn lại 400.000 thay vì 5.800.000. Ý định của test (số đã lưu cho năm nay không bị đọc là của năm sau; số USD không bị đọc là đồng)
vẫn giữ: chúng ta chỉ đổi số kỳ vọng theo đúng cách lượt 01/01 sẽ đếm. Review N-1 đã nêu đây là ca hiếm (lệch `keptNumberOf`).
- **Đảo:** quay lại phương án A+ (repo) sẽ trả hai số cũ.

## D8. R-3: ghế đóng trước 01/01 dựng bằng nhà thầu hết hợp đồng, không còn `UPDATE license_assignments`

- `running-uncommitted-next-year.integration-spec.ts`: người thứ ba của nhóm là nhà thầu có `contract_end_date` 18/11 (đường thật
  `contractorUntil`, giống ca nhà thầu có sẵn), không còn ghi `valid_until`. Ca (T-b) tắt trigger ở `access_request_line_amounts`
  giữ nguyên (trạng thái app không tạo được, như review nói).

## Ngoài phạm vi (giữ nguyên theo handoff)

- Bảng Y+1 (`BudgetViewNumbersService`) vẫn không đếm K1 có Request, Request chưa cấp, Request tiếp tục (M1, hoãn Prompt 4+6). Màn
  Người duyệt chi và lượt 01/01 nay khớp nhau; bảng chưa.
- F-2 (record mới của Request tiếp tục không có `granted_on`) chưa kiểm: ca Request tiếp tục chỉ có test unit với stand-in cho
  `listHeldSeatsOfRequests`; chưa có integration cho ca này.
