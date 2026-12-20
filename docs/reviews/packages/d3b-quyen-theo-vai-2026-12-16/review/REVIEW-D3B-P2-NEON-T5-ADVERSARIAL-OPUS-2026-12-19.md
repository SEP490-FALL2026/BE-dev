# Phản biện đối kháng Opus — Đợt 3b P2-Neon T5 (`feat/d3b-cost`, `61860dbd3..727cd8afd`) — 19/12/2026

> Nguyên văn báo cáo của subagent Opus (chỉ đọc qua git trên đúng SHA), lưu ngay khi nhận theo AGENTS.md §4 bước 6a (`D18-F`). Điều phối tự kiểm từng điểm ở `REVIEW-D3B-P2-NEON-T5-2026-12-19.md`.

---

## Phản biện đối kháng — T5 Đợt 3b (feat/d3b-cost, `61860dbd3..727cd8afd`)

Tôi đọc qua `git show`/`git diff`/`git grep` trên đúng SHA `727cd8afd`, không mở working tree. Tôi không tìm thấy lỗi Critical nào. Phần code của làn đúng SPEC §11.2: cờ `roleRight` được giữ trên mọi đường dựng danh sách ghế. Các vấn đề còn lại đều nằm ở chỗ khác: consumer mà SPEC không liệt kê, chỗ test còn thiếu, và rủi ro lúc triển khai.

### Các phát hiện

**F1 — Required (SPEC chưa nói, cần hỏi Owner trước merge). Baseline ngân sách vẫn tính ghế quyền theo vai vào phòng của người giữ.**
- Vị trí: `src/modules/budgets/cycle/baseline.service.ts:349` gọi `LicensingApi.countSeatsByHolderOfSubscriptions`. Hàm này chạy `AssignmentRepo.countHoldingByHolder` (`src/modules/licensing/assignment/assignment.repo.ts:370-381`), một `groupBy` trên `license_assignments` với `HOLDING(day)`, không lọc `role_right`.
- Ca hỏng: A (Người duyệt chi) có placement FIN, giống seed `NV-CEO` (backlog 107) và giống dữ liệu VD-24. Baseline (`QĐ-103k`, `basis: 'HOLDER_DEPARTMENT'`) đếm ghế của A vào `seatsAssigned` của FIN và ước chi phí cả năm vào FIN. Dòng _Chưa phân bổ — kho_ của baseline coi ghế này là "có người giữ", nên cũng không đưa vào kho.
- Hậu quả: chi phí của ghế quyền theo vai bị tính cho một phòng ở màn baseline, tức Finance thấy nó khi lập ngân sách năm sau. Điều này trái `D16-AL`. Chi phí này lại không xuất hiện ở dòng kho của baseline.
- Đề xuất: Owner chọn một trong hai.
  - (a) Mở `countHoldingByHolder` để trả cờ `roleRight` (hoặc lọc ở nguồn), rồi đưa ghế quyền theo vai vào một dòng "Quyền theo vai" của kho trong baseline.
  - (b) Ghi vào backlog và chấp nhận lệch.
  - Khuyến nghị (a), làm trong một làn nhỏ sau.

**F2 — Required (SPEC chưa nói, cần hỏi Owner; sửa cần migration). Ba màn hiển thị có tổng gồm `roleRight` nhưng không hiện khoản `roleRight`, nên tổng các khoản con không khớp `total`.**
- `src/modules/budgets/review/budget-review-period-writer.service.ts:100-107` lưu snapshot `sharedPoolUnallocatedMinor` (đã gồm roleRight), nhưng chỉ có cột idle, variance, deviceLot và replacement. Không có cột roleRight.
- `src/modules/budgets/review/budget-review-query.service.ts:34-46` trả `sharedPoolLines { idleCost, invoiceVariance, …, total }`. Ở VD-24, total = 3.100.000 nhưng các khoản con cộng lại chỉ được 600.000. Snapshot đã đóng không dựng lại được.
- `src/modules/budgets/seat-month/seat-month-query.service.ts:80-104`: các dòng kho của Finance (`poolLines`) có `idleCost` và `unallocated` nhưng không có `roleRight`.
- `src/modules/budgets/review/budget-review-pool-watch.service.ts:11-21,50-58` (`SharedPoolFigures`) không mang `roleRightMinor`.
- SPEC §3.6 có ghi "tự đi theo, không sửa", nhưng SPEC chưa tính đến việc các màn này hiện từng khoản con. Không phải lỗi coder.
- Đề xuất: hỏi Owner. Hoặc thêm cột `shared_pool_role_right_minor` (cần migration) cùng trường `roleRight` trong review DTO và seat-month pool line DTO, hoặc ghi backlog.

**F3 — Optional (hệ quả thiết kế, nên báo Owner). Dự báo bỏ hẳn chi phí tương lai của ghế quyền theo vai.**
- `src/modules/budgets/running-uncommitted/running-uncommitted-facts.service.ts:267-272` bỏ ghế roleRight khỏi mọi Cost Center.
- Kho chỉ tính các tháng đã kết thúc: `yearFigures` → `endedMonthsInYear`, `shared-pool-line-facts.service.ts:529-538`. Không có dự báo kho cho tháng tới.
- Ca: ngày 15/12 hoặc ở lượt 01/01 của Người duyệt chi (`withoutRequestOnly`), chi phí của A cho các tháng còn lại của năm Y và cả năm Y+1 không thuộc dự báo nào. Trước làn này, khoản đó nằm trong dự báo FIN. Tổng dự báo công ty thấp đi đúng bằng phần quyền theo vai.
- Đề xuất: ghi rõ trong DECISIONS/backlog, hoặc thêm khoản dự báo kho riêng cho ghế quyền theo vai.

**F4 — Optional (rủi ro khi triển khai). Có thể tính trùng ở những tháng đã chốt trước khi T5 lên.**
- Vị trí: `seat-month.service.ts` `chargeEndedMonths` → `charge(month, now, true)` (`onlyMissing`). Subscription đã có mark của tháng thì không chốt lại.
- Ca: P1 (ghi quyền theo vai) đã lên môi trường và cấp quyền trước khi T5 deploy, rồi sweeper chốt một tháng đã kết thúc bằng code cũ. Khi đó `seat_month_charges` có dòng của A ở FIN (vào `spent` của FIN qua `InvoiceRepo.spentOf`). Sau khi T5 lên, `yearFigures` cộng thêm `roleRightMinor` cho cùng các seat-ngày đó, nên cùng một chi phí xuất hiện hai lần: một lần trong `spent` của FIN, một lần trong `sharedPoolUnallocated`. Cảnh báo vượt dự phòng kho cũng có thể bật sai.
- Hiện tại tháng 12/2026 chưa kết thúc, nên rủi ro chỉ xảy ra nếu T5 deploy sau lượt sweep 01/01/2027, hoặc nếu có quyền theo vai với `valid_from` lùi về tháng đã chốt.
- Đề xuất: ghi điều kiện vào runbook deploy. Nếu đã có tháng bị chốt bằng code cũ thì gọi `chargeMonth(<tháng>)`, không dùng `onlyMissing`, cho các tháng có ghế `role_right = true`. Nếu được, thêm một truy vấn kiểm `seat_month_charges JOIN license_assignments ON role_right` và kết quả phải = 0.

**F5 — Optional (test sót đột biến). Có ba đột biến hợp lý mà không test nào bắt.**
1. **Bỏ khung kỳ khi đếm roleRight.** Đột biến: `shared-pool-line.policy.ts:182-186` gọi `heldSeatDaysOf(rr, month)` mà không truyền `period`. Mọi test (policy unit, facts unit, VD-24) đều có kỳ bắt đầu 01/12 = đầu tháng và kết thúc sau tháng, nên đột biến sống. Ca thật bị ảnh hưởng là thuê bao bắt đầu giữa tháng, hoặc dòng có `closedOn` giữa tháng (`lineEndExclusiveOf`): roleRight bị tính cả những ngày chưa hoặc không còn trả tiền.
   - Đề xuất: thêm unit test với `startDate: '2026-12-11'`, ghế roleRight từ 01/12, kỳ vọng `roleRightSeatDays = 21n`.
2. **Bỏ ghế roleRight của dòng thứ hai.** Đột biến: `shared-pool-line-facts.service.ts:252-259` chỉ lấy `results[0].cost.roleRightMinor`. VD-24 chỉ có 1 dòng, unit test chỉ có nhánh không dòng (`linesOfSubscriptions` trả `new Map()`), nên đột biến sống. Ca thật bị ảnh hưởng là thuê bao nhiều dòng (B2-R7) có ghế quyền theo vai ở dòng thứ hai: khoản đó mất khỏi kho.
   - Đề xuất: thêm unit test 2 dòng, 2 plan, ghế roleRight ở plan của dòng thứ hai.
3. **Coi null là 0 khi gộp.** Đột biến: `roleRightValues.some(v => v === null) ? null : …` thành `?? 0n`. Không test nào bắt. Tác động tiền gần như không có (null cũng thành 0 ở `unallocatedMinorOf`), nhưng `SharedPoolLineDetail.roleRightMinor` mất ngữ nghĩa NO_PRICE.
- Đã kiểm, các đột biến sau **bị** bắt:
  - MUT-8: VD-24 (a)(iii) đỏ, unit `seat-month-seat-facts.service.spec.ts` cũng đỏ.
  - MUT-10: VD-24 (a)(i) đỏ riêng ở idle và roleRight; policy unit cũng đỏ.
  - MUT-11: VD-24 (b) ra 6.200.000.
  - Bỏ roleRight khỏi nhánh toàn công ty của `yearFigures`: `summary.sharedPoolLines.roleRight` và `total` của VD-24 (a)(ii) đỏ; unit "both company-wide and subscription-filtered" cũng đỏ.
  - Bỏ cờ chỉ ở mapper `getSeatsInForceOn` (`assignment-seat-month.repo.ts:110`): VD-24 (b) và unit repo spec đỏ.
  - Bỏ cờ chỉ ở mapper `seatsOfPlans` (`:85`): VD-24 (a) và unit repo spec đỏ.
  - Bỏ `roleRight: true` trong select (`:132`): cả hai đỏ.

**F6 — Nit (làm tròn). Ba khoản làm tròn riêng nên tổng có thể lệch vài đồng so với tiền đã trả.**
- `idleCostMinor`, `roleRightMinor` (`shared-pool-line.policy.ts:212-213`) và từng đoạn seat-tháng của phòng đều làm tròn `roundHalfAway` riêng. Vì vậy allocated + idle + roleRight có thể lệch ±1–2 đồng mỗi dòng-tháng so với `paidMinor`. Trên dòng nhiều line, độ lệch cộng dồn theo từng line và theo 12 tháng ở `yearFigures`.
- Không có chỗ nào đối soát: `unallocatedMinorOf` nhận `invoicedMinor`/`allocatedMinor` nhưng không dùng (đã có từ trước). Lệch không gây tính trùng; mức lệch tối đa ≈ 0,5 đồng mỗi khoản mỗi dòng-tháng.
- Đề xuất: chấp nhận. Nếu muốn tổng khớp `paidMinor` thì tính `roleRightMinor = round((idle + rr) × m / d) − idleCostMinor`.

**F7 — Nit (ca dư chỗ). Khi số ghế có người giữ vượt số ghế đã trả, kho vẫn ghi nhận đủ roleRight.**
- Vị trí: `shared-pool-line.policy.ts:208,213`. idle được chặn ở 0 nhưng roleRight vẫn tính đủ seat-ngày.
- Ca: sổ seat (`dailySeats`) giảm giữa tháng trong khi ghế chưa thu hồi xong. allocated + roleRight lớn hơn `paidMinor`, kho ghi nhận chi phí chưa ai trả.
- Trước làn này, cùng phần tiền đó nằm trong seat-tháng của FIN, nên đây không phải lỗi mới. Có điều bây giờ nó đẩy cảnh báo vượt dự phòng kho.
- Đề xuất: ghi nhận; nếu cần, chặn `roleRightSeatDays ≤ max(0, paidSeatDays − (heldSeatDays − roleRightSeatDays))`. Cần Owner chọn.

**F8 — Nit (tài liệu module lệch).**
- `src/modules/budgets/README.md:70` vẫn ghi "tách 4 dòng con của kho". Bảng từ vựng ở `:225-228` thiếu `roleRight`. Câu ở `:200` ("_Chưa phân bổ — kho_ = hóa đơn kho − seat-tháng") không còn đủ.
- Đề xuất: sửa README cùng PR, hoặc đưa vào lượt đồng bộ Docs.

**F9 — Nit (kiểu dữ liệu).**
- `unallocatedMinorOf` khai `roleRightMinor?` là tùy chọn (`shared-pool-line.policy.ts:242`). Caller mới quên truyền thì vẫn biên dịch được và mất khoản roleRight mà không báo gì.
- Đề xuất: để bắt buộc (`bigint | null`). Hiện chỉ có `buildLineDetail` và test gọi hàm này.

### Những gì tôi đã kiểm và thấy không có lỗi (theo các câu probe)
- **(1)** Mọi đường dựng danh sách ghế cho `poolPeriodMonthCost` đều giữ `roleRight`:
  - Nhánh không dòng (`:232`) truyền thẳng `input.seats`.
  - Nhánh một hoặc nhiều dòng (`:202`) dùng `filter` theo `planId` trên cùng các object, nên giữ nguyên cờ.
  - `linesOfMonth` chỉ ủy quyền sang `reviewLinesOfMonth`.
  - `seatLedger.seatsOnDays` chỉ trả số lượng ghế, không trả ghế.
  - `classifyIdleSeatCosts` gọi lại `poolPeriodMonthCost` với cùng tập ghế, nên nhãn idle nhất quán.
  - UNIQUE `(subscription_id, plan_id)` của `subscription_lines` loại trừ khả năng một ghế bị đếm ở hai dòng.
- **(2)** `invoiceVariance` = hóa đơn − kỳ vọng theo số lượng × giá (`purchase-invoice-pool-expectation.policy.ts`), không phụ thuộc allocated. Vì vậy không tính trùng giữa variance và roleRight. `companySpent` dựa trên hóa đơn, nên `spendTimingDifference` vẫn cân.
- **(3)** Các consumer khác:
  - `seat-month.service` (danh sách thuê bao cần chốt): ghế roleRight vẫn khiến thuê bao được chốt, 0 dòng, có mark. OK.
  - `lockCommitments` dùng tập ghế chưa lọc, nhưng hàng `ROLE_RIGHT`/carry không có Request trong chuỗi. OK.
  - `kpi-missed-adjustment`: coi là ghế có người giữ, đúng.
  - K1 unrequested: chỉ seat không có subscription và K1, quyền theo vai K4 không lọt vào.
  - Stock review: ghế quyền theo vai đã kết thúc hiện ở "vacated" nhưng phòng = null. Chấp nhận được.
  - `department-tools`: chỉ đếm ghế, không tính tiền.
  - Ngoài các điểm trên, chỉ có baseline (F1) là sai.
- **(4)** Đã nêu ở F5.

### Phạm vi đã đọc
- Toàn bộ diff `src/` và `test/` (19 tệp), `openapi.json` diff.
- Ở `727cd8afd`:
  - `shared-pool-line-facts.service.ts` (toàn tệp), `shared-pool-line.policy.ts` (toàn tệp), `shared-pool-line-facts.service.spec.ts` (setup).
  - `seat-month-seat-facts.service.ts`, `seat-month-subscription.service.ts`, `seat-month.service.ts` (charge / missing), `seat-month-pool.service.ts`, `seat-month-query.service.ts` (poolLines), `seat-month.repo.ts` (`yearTotals`, `lastDepartmentOfAssignments`).
  - `running-uncommitted-facts.service.ts` (toàn phần chính).
  - `assignment-seat-month.repo.ts` (toàn tệp), `licensing-seat-month.api.ts`.
  - `budget-table-view.service.ts` (summary), `budget-review-pool-watch.service.ts`, `budget-review-period-writer.service.ts`, `budget-review-query.service.ts`.
  - `baseline.service.ts` (seatsOf) cùng `assignment.repo.ts` `countHoldingByHolder`.
  - `license-lot-cost.service.ts` (đầu tệp), `shared-pool-line.repo.ts` (variance), budgets `README.md`.
  - `test/integration/licensing/role-right-cost.integration-spec.ts` (toàn tệp).
- SPEC (`origin/docs/coordinator-2026-12-19`): §3.6, §6 (VD-24), §7, §11.2, §11.3, §12.3, §12.6, §12.7.
- Chưa làm: chưa đọc PLAN.md "Sửa 1.0". Tôi không chạy test hay đột biến nào; kết luận về đột biến ở F5 suy ra từ việc đọc fixture và assertion.
