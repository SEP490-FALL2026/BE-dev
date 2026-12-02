# REVIEW (Opus, độc lập, 1 lượt) — SPEC/PLAN F-1 tháng ranh giới (B1) + F-2 + F-3

> **Skill đã đọc/dùng:** `agent-skills:code-review-and-quality` (5 trục, nhãn mức, ưu tiên correctness), `agent-skills:spec-driven-development`
> (giả định, tiêu chí đo được, ranh giới, câu hỏi mở), `superpowers:verification-before-completion` (mọi khẳng định có `file:line` đã đọc trong lượt này;
> không chạy test/DB — điều nào chỉ đọc tĩnh ghi rõ). Mapping `CLAUDE.md`: hàng _Review trước khi Owner duyệt_. Không subagent, không sửa SPEC/PLAN.
>
> Gốc code: worktree `specs-1203` = `origin/dev` `2879dc1a5`. Nhãn đường kích hoạt: **current** (luồng thật hôm nay) / **new** (đường mới do B1 tạo) / **theory**.

## 0. Kết luận

**Chưa giao code.** Cần sửa SPEC/PLAN ở 3 điểm chặn (C-1, H-1, H-2) và Owner xác nhận lại Q-1 theo khuyến nghị thay thế ở §3.
Phần còn lại (F-2, F-3, bản đồ §3, số ví dụ §4–§6) đúng với code; sau khi sửa các điểm dưới, giao được.

| #   | Mức          | Tóm tắt                                                                                                                                  |
| --- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| C-1 | **Critical** | Tiền đề B1 "quyền cũ luôn đã tính tháng ranh giới" sai khi Request cũ được **cấp ở tháng sau tháng duyệt chi** ⟹ tháng ranh giới 0 lần |
| H-1 | High         | Lượt 01/01 tạo khoản cam kết **0 đ** cho R2 nằm trọn tháng ranh giới ở tháng 1 ⟹ `holdYearStart` ném `NOT_POSITIVE`, cả lượt 01/01 hỏng |
| H-2 | High         | Sửa F-2 (L1) đổi số `KPI-4` và dòng kho; SPEC/PLAN ghi "không đổi" (G2, §3.6, §4.5, Global Constraints)                                  |
| M-1 | Medium       | `countsFrom` cho `K1` = ngày bắt đầu ⟹ đổi số `K1` ở 01/01 (trái G2/AC-9); Y5 thiếu tham số `start`                                       |
| M-2 | Medium       | §6.3 đổi `seatLastDay` dùng chung cho mọi seat; gần như không còn đường kích hoạt sau F-3; test T5 "seat nền" khẳng định một over-count  |
| M-3 | Medium       | Seat-tháng các ngày ranh giới của record R2 thành "chi ngoài cam kết" trong khi lát T3 của R1 bị trả — trái chữ "tháng thuộc quyền cũ"   |
| L-* | Low/Nit      | §7 dưới                                                                                                                                  |

---

## 1. Spot-check `file:line` (đã đọc)

Đúng chỗ (sai lệch ≤ 2 dòng chấp nhận): C1–C7 (`term-limit.ts:191-205,224-232,239-251,262-263`; `seat-month-cost.ts:41-62,70-81,89-97`), R1
(`pricing.policy.ts:218-246`, `:229-235` nhánh năm sau, `:238` `Math.max(1,…)`), R2 (`request-facts.service.ts:246-269`), R3
(`renewal-request.service.ts:62-64,76`, writer `:61-69`, `:115-121`), R4 (`repricing.service.ts:46-56`), R5/R6 (`spend-effects.service.ts:64-79,128-146,307-331`),
R7 (`request-cost-view.service.ts:58-61`), Y1–Y6 (`year-start-commitments.policy.ts:118-126,184-203,207-230,365-387`; batch `:413-441,444-505`, lọc `:479`;
repo `:406-421,427-440`), Y7 (`year-start-carried-over.service.ts:56-99`, gọi `judgeBatch` `:90,:117`), Y8 (`next-year-budget.service.ts:59-79,113-117`),
U1–U6, L1 (`assignment-seat-month.repo.ts:103-153`, `:141`, `:206`), L2 (`assignment-chain.repo.ts:50-64`), L5 (`seat-release.policy.ts:229-251`, điều kiện
"hết đúng hạn không trả" ở **`:238`**, bảng L5 ghi `:236`), L6, trigger `granted_on` (`migration 20261203000300…:81-84`), `markGranted`
(`assignment.repo.ts:119-125`), BRD dòng 632/775, Docs `renewal-request.md:67`, `annual-budget.md:180`.

Lệch nhỏ: đường dẫn `assignment-renewal.service.ts` thật là `src/modules/licensing/assignment/renewal/assignment-renewal.service.ts` (Nit).

**Nơi SPEC sót** (grep `monthsBetween`/`periodCount`/`calendarMonthsIn`/`renewalStartOf`/`getSeatsOfMonth`/`seatsOfPlans`):

- `licensing/subscription-renewal/kpi/kpi-missed-adjustment.service.ts:63` (`KPI-4`) và `budgets/shared-pool-line/shared-pool-line-facts.service.ts:247`
  (dòng kho) đọc cùng loader L1 ⟹ H-2.
- `provisioning-grant-writer.service.ts:436-444` `endOfSeat` (ngày hết seat tính **từ ngày cấp**) — gốc của C-1.
- `commitment.service.ts:336-339` `holdYearStart` từ chối `amountMinor <= 0` — gốc của H-1.
- `monthsBetween` (`renewal-request.policy.ts:22`, `consecutiveMonths`) và `periodCount` (nhãn hóa đơn `K1`) không phải tiền `K2` ⟹ không bị F-1 (đúng là không cần sửa).

## 2. Kiểm các khẳng định

| Khẳng định SPEC                                              | Kết quả                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `K1`/`K5` tháng cuốn nên không chồng                         | **Đúng.** R1 các tháng bắt đầu `start + k`, R2 bắt đầu `termEndOf(start,n)+1 = start + n` (`term-limit.ts:19,224-232`); duyệt trễ ⟹ R2 bắt đầu hôm nay, có khoảng trống, không chồng. Ca cắt hợp đồng ngoài phạm vi (§1.3) hợp lý.                                                                                                                                                               |
| `K4` không có Request tiếp tục                               | **Đúng.** `checkStandardTerm`: `!rule.asked && renewing` ⟹ `TERM_NOT_ASKED` (`term-limit.ts:112-113`).                                                                                                                                                                                                                                                                                         |
| Màn NDC + bảng năm sau tự đúng vì cùng `judgeBatch`          | **Đúng một nửa.** Màn NDC (`keptOfRequests` ⟹ `judgeBatch`) tự theo Y1–Y6. **Bảng Y+1 không dùng `judgeBatch`**: `year-start-kept-seats.service.ts:36-65` tính theo seat (`keptNumberOf`/`keptAmountOf`, không `countsFrom`, không qua lọc F-3). Nó vẫn đúng cho record R2 nhờ số lưu của R2 (R1), nhưng R2 đã áp mà record chưa hiệu lực thì bảng Y+1 bỏ R2 (M1, đã hoãn) ⟹ G1 "chi phí đang chạy năm sau đúng một lần" là nói quá — ghi ngoại lệ M1 vào G1. |
| Seed không tạo Request tiếp tục                              | **Đúng (tĩnh).** Không bước seed nào gọi `/access-requests/renewals`; `renewals.steps.ts:89-102` là `/subscription-renewals`. Seed không có record `source 'REQUEST'` có `predecessor_id` ⟹ L1 không đổi số seed.                                                                                                                                                                                 |
| F-2 có thật                                                   | **Đúng (current, tĩnh).** `renew` chèn record `source 'REQUEST'` không `granted_on` (`assignment-renewal.service.ts:66-89`); `granted_on` chỉ ghi ở `markGranted` khi tác vụ `GRANT` xong; `EXTEND` đi nhánh riêng (`provisioning-grant-completion.service.ts:77-80`) ⟹ `seatHeldRange(needsGrant)` null. Không có integration nào kiểm seat-tháng sau tiếp tục (grep) nên lỗi tồn tại mà CI không thấy. |
| Hướng sửa F-2 không migration an toàn                        | **Đúng.** `source 'REQUEST' AND predecessor_id IS NOT NULL` ⟺ record do `renew` tạo (các nguồn khác có predecessor: `HANDOVER`, `RENEWAL_CARRY`, `TRANSFER` vốn không `needsGrant`). L2: tác vụ `EXTEND` gắn record **cũ** (`provisioning-extension.service.ts:58-61`, `assignmentId = detail.assignmentId`) ⟹ ghép `t.assignment_id = c.predecessor_id` đúng; chuỗi R1→R2→R3 không ghép nhầm `EXTEND` của R3 vào R2. Thu hồi (`grantOfChain` số ít) **không** cần đổi vì `coverageOf` đã kéo Request tiếp tục qua chuỗi (`seat-release.repo.ts:76-86`). Nhưng xem H-2. |
| F-3 có thật                                                   | **Đúng (current, ca hiếm).** `heldSeatsOfRequests` lấy record **cuối chuỗi** bất kể ngày (`open-grant-task.repo.ts:189-220`), nên R2 áp trong tháng 12 ⟹ `laterAssignmentIds` có record R2 ⟹ `renewalsThatBegan` ⟹ lọc `:479` bỏ R1 dù record R1 còn hiệu lực tới 15/01.                                                                                                                       |

## 3. Findings

### C-1 · Critical · Tiền đề B1 sai khi Request cũ cấp muộn sang tháng sau (current)

- SPEC §4.2 dòng 162-163, §4.6, ghi chú §4.4 dòng 185: "R1 đã giữ trọn tháng ranh giới".
- Code: Request `K2` mới định giá và cắt lát **tính từ ngày duyệt chi** (`spend-effects.service.ts:141-146,165-173` `termRunOf({ start: today })`; repricing
  `request-term-ends.service.ts:36,51`), nhưng seat **hết hạn tính từ ngày cấp** (`provisioning-grant-writer.service.ts:436-444`). Cấp muộn chỉ **trả** tháng
  trước (`M-10`, `seat-release.policy.ts:203-224,270-288`), không thêm tháng đuôi.
- Đường kích hoạt: R1 3 tháng duyệt 28/11/2026, IT cấp 02/12/2026 ⟹ lát R1: T11 (trả lúc cấp), T12, T1, T2; seat hết **01/03/2027**. R2 tiếp tục 3 tháng
  (02/03–01/06). Seat giữ T12…T6 = 7 tháng lịch.
  - A (hôm nay): R1 T12–T2 + R2 T3–T6 = 7 ⟹ **đúng một lần**.
  - B1: R2 T4–T6 ⟹ 6 ⟹ **tháng 3 không ai tính** (cam kết, số năm sau, lượt 01/01 nếu ranh giới ở năm sau).
  - Duyệt cuối tháng, cấp đầu tháng sau là thường gặp (SLA IT vài ngày làm việc). Nghĩa là B1 sửa ca "cấp cùng tháng duyệt" nhưng làm hỏng ca "cấp sang tháng" mà A đang đúng.
- Sửa (khuyến nghị thay thế cho Q-1, xem §5): **B1 có điều kiện** — R2 tính từ tháng kế tiếp **chỉ khi** số tiền/cam kết của Request cũ đã gồm tháng ranh giới;
  ngược lại R2 tính từ ngày bắt đầu (như A). Cách đọc "đã gồm": tháng cuối Request cũ định giá ≥ tháng của `previousEnd`. Hai cách cài, coordinator chọn:
  (a) đọc lát tháng của cam kết Request cũ năm chứa `previousEnd` (`budget_commitment_months`) — năm sau chưa có cam kết thì suy từ `next_year_amount_minor ÷ giá tháng`
  tính từ 01/01; (b) lưu ngày cuối định giá lên Request lúc duyệt chi (cần migration — trái "không migration"). Request cũ là seat nền/không có Request ⟹ không có
  cam kết ⟹ tính như A. R1 là Request tiếp tục trước đó ⟹ luôn "đã gồm" (ngày hết là `newExpectedEndDate` cố định), B1 áp.
  Thêm ca này vào §4, §6.1 (bảng), AC mới, test T1/T2/T7. Phương án thay thế khác: sửa gốc ở lúc cấp (cấp muộn sang tháng thì thêm lát đuôi cho R1) — đổi Request
  cũ, đụng `M-10`, nên không khuyến nghị cho gói này.

### H-1 · High · Lượt 01/01 hỏng toàn bộ vì cam kết 0 đ (new)

- SPEC §6.6 + Y3/Y4/Y5; PLAN T2 luật (a), T6a.
- Đường: nhà thầu, R1 hết 15/01/2027, hợp đồng hết 25/01/2027, R2 gửi/duyệt 12/2026 ⟹ kỳ 16/01–25/01, `chargedFrom` 01/02 > ngày cuối ⟹ luật (a): `amount 0`,
  `nextYearAmount null`. Ngày 01/01/2027, R2 (`AWAITING_EXECUTION` hoặc đã áp) là ứng viên; `savedMinor` null (`keptNumberOf` trả `nextYearAmountMinor` null) ⟹
  `seatsByEnd` ⟹ `priceSeatsByEnd` với `from = countsFrom` ⟹ 0 ⟹ `yearStartAmountOf` `PRICED 0` (`policy.ts:261-291`, seat vẫn qua `seatCountsOn` vì ngày cuối ≥ 01/01)
  ⟹ `judgeYearStart` `COMMIT 0` ⟹ `holdYearStart` ném `BudgetCommitmentNotHoldableError('NOT_POSITIVE')` (`commitment.service.ts:337-339`) ⟹ cả batch rollback, lượt 01/01 lặp lỗi.
  Nếu T6a không truyền `countsFrom` vào Y3 thì thay vào đó R2 bị tính T1 = tháng 1 tính hai lần (R1 cũng có T1 nhờ F-3).
- Sửa: seat có `countsFrom` sau ngày cuối **không tính** (`seatCountsOn` false ⟹ `NO_SEAT` ⟹ `NOTHING`); `yearStartMonthsOf` bỏ seat đó; thêm unit (policy + batch) và AC.
  Cùng hàng rào: luật (a) trong `recurringAmountOf` phải đặt **trước** nhánh `startYear > year` (`pricing.policy.ts:229`), nếu không ca ranh giới 12/2026–01/2027
  (`from` 01/01 > `endDate` 25/12) rơi vào `costOf(Math.max(1, 0))` = 1 tháng năm sau. PLAN T2 Step 1 thêm ca này.

### H-2 · High · F-2 đổi số `KPI-4` và dòng kho, SPEC nói không đổi (current)

- SPEC G2 (dòng 36), §3.6 dòng 137, §4.5 dòng 200; PLAN Global Constraints dòng 25.
- Code: `kpi-missed-adjustment.service.ts:63` gọi `AssignmentSeatMonthRepo.seatsOfPlans`; `shared-pool-line-facts.service.ts:247` gọi `getSeatsOfMonth` ⟹ cùng
  `loadHeldSeats`. Sau L1, seat đã tiếp tục được đếm lại ⟹ seat-ngày/seat bận của dòng kho và `KPI-4` thay đổi (hiện đang thiếu seat đã tiếp tục — cùng lỗi F-2).
- Sửa: SPEC ghi rõ đây là **sửa đúng** do F-2 (không phải do B1), bỏ `KPI-4` khỏi §3.6 "không bị", sửa G2/§4.5/Global Constraints ("không đổi **công thức**; số đổi do F-2 ở
  seat-tháng, dòng kho, `KPI-4`"), thêm AC + một integration (dòng kho tháng sau khi tiếp tục) và ghi vào §9.2 mục 3. Owner nên được báo (thuộc Q-4).

### M-1 · Medium · `countsFrom` làm đổi số `K1` ở 01/01; Y5 thiếu `start`

- SPEC Y3/Y5, PLAN T6a Interfaces: `countsFrom = renewalChargedFrom(...)` với `kind` từ `kindsByPlan` ⟹ `K1` trả `start` (khác null) ⟹ `priceSeatsByEnd`/`keptAmountOf` đếm
  tháng cuốn từ `start` thay vì 01/01 ⟹ số `K1` đổi (G2, AC-9). Ngoài ra `requestAmountOf` ở policy 01/01 gọi **không** `provisioningType` (`policy.ts:191-199,214-222`)
  ⟹ đếm tháng cuốn; với `countsFrom` giữa tháng (duyệt trễ) sẽ lệch tháng lịch.
- Y5 viết `renewalChargedFrom(previousExpectedEndDate)` thiếu `start`.
- Sửa: chỉ gắn `countsFrom` khi `K2` (còn lại null); Y5 dùng `start = addDays(previousEnd, 1)` hoặc `renewalStartOf({ previousEnd, today: yearStart })` (ghi chọn nào);
  truyền `provisioningType: 'K2'` khi tính với `from`. (Theo C-1, `countsFrom` cũng phải theo B1 có điều kiện.)

### M-2 · Medium · §6.3 đổi `seatLastDay` dùng chung, gần như không cần sau F-3 (theory)

- SPEC §6.3, C5, Y2; PLAN T5 Step 1–2.
- Lý do SPEC đưa ra (R1 hết 01/04, record R1 đóng 01/04): ở chi phí đang chạy, record R1 chỉ hiệu lực khi R1 còn cam kết `HELD` ⟹ bị loại (`isUncommittedSeat`);
  ở 01/01, sau sửa F-3 seat R1 được dựng lại với `validUntil = null` ⟹ không còn "đóng sớm". Đường còn lại chỉ là bảng Y+1 (đã hỏng vì M1).
- Rủi ro: luật `heldUntil === expectedEndOn` áp cho **mọi** seat (dùng ở `running-uncommitted.policy.ts:135-137,227` — gồm `K1` `k1MonthsLeftInYear`, và 01/01).
  Test T5 "seat nền `heldUntil 2027-04-01`, `expectedEndOn 2027-04-01` ⟹ đếm T3, T4" khẳng định tính tháng 4 cho seat **không giữ ngày nào của tháng 4**.
- Sửa: bỏ §6.3 khỏi gói (giữ AC-6 phần 01/01 do F-3 bảo đảm), hoặc giới hạn cho record **bị đóng bởi tiếp tục** (loader biết qua chuỗi: có record kế tiếp
  `predecessor_id = id` và `valid_from = valid_until`) và bỏ test "seat nền".

### M-3 · Medium · Ngày ranh giới của record R2 thành chi ngoài cam kết (new) — câu hỏi nghiệp vụ thiếu

- SPEC §4.2 dòng 164-165, §4.5 hàng B1, L2.
- Với L2, record R2 quy về R2; R2 không có lát T3 ⟹ seat-tháng 15–31/03 (329.032) áp 0; lát T3 của R1 nhận 270.968, trả 329.032 qua `MONTH_END`
  (`seat-month.policy.ts:82-99`). Tổng "thực chi + cam kết" đúng, nhưng theo Request: R1 chi 270.968 dù "tháng thuộc R1", và 329.032 là thực chi không gắn cam kết.
- Phương án khớp chữ B1: seat-tháng của record R2 ở tháng **trước** `chargesFrom` quy về Request trước (R1) ⟹ lát T3 của R1 nhận đủ 600.000, không trả gì.
  Cài: L2 trả thêm `previousRequestId`; nơi áp seat-tháng chọn Request theo tháng. Nếu Owner chấp nhận hiện trạng SPEC thì ghi rõ trong QĐ-F1. Đây là Q-8 (§5).

## 4. Ví dụ số và bảng §4.5 — đúng

- S1: R1 16/12/2026 + 3 tháng ⟹ hết 15/03/2027; 2026 = 600.000, lưu 2027 = T1–T3 = 1.800.000. A: R2 = T3–T6 = 2.400.000, giữ tháng 3 = 1.200.000, dư 600.000. B1: R2 = 1.800.000. ✓
- Cửa sổ 30 ngày trước 15/03/2027 = 13/02 ✓. Bảng §6.1 7 dòng ✓ (`monthBoundsOf` `business-date.ts:56-62`).
- §4.5: record R1 giữ 01–14/03 (`valid_until` = `previousEnd`, `assignment-renewal.service.ts:61-63`; test `renewal-request.integration-spec.ts:183-184`),
  record R2 17 ngày: 600.000 × 14/31 = 270.967,7 ⟹ **270.968**; × 17/31 = 329.032,3 ⟹ **329.032** (`roundHalfAway`, phần cuối = tổng − phần đầu) ✓. Các hàng A/A+F-2/B1/B2 ✓.
- §6.2 cả hai ca ✓ (nhánh `startYear > year` `pricing.policy.ts:229-235`). §6.6 hôm nay = 1 tháng ✓ (`:238`). §6.7 B1 không luật (b) = 11 tháng = 6.600.000 ✓.
- `renewal-term-end.integration-spec.ts:273-289`: `previousEnd` 04/11/2026 ⟹ B1 2026 = tháng 12 = 1 tháng ✓.
- Lưu ý C-1: các ví dụ đều giả định R1 cấp cùng tháng duyệt; cần thêm ví dụ cấp muộn.

## 5. Q-1…Q-7 — đánh giá khuyến nghị (Owner đã chốt "theo khuyến nghị nếu Opus đã review")

| Q   | Loại                    | Khuyến nghị SPEC                    | Kết luận review                                                                                                                                                                       |
| --- | ----------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q-1 | nghiệp vụ               | B1                                  | **Thay bằng "B1 có điều kiện"** (C-1): R2 tính từ tháng kế tiếp chỉ khi số tiền Request cũ đã gồm tháng ranh giới; ngược lại tính từ ngày bắt đầu như A. Cần Owner xác nhận lại câu này. |
| Q-2 | nghiệp vụ               | cả hai năm                          | Giữ.                                                                                                                                                                                  |
| Q-3 | nghiệp vụ (dữ liệu)     | không migrate                       | Giữ; **bổ sung**: seat-tháng các tháng đã chạy của seat đã tiếp tục (F-2) không tính bù — nêu rõ cho Owner (hiện SPEC tự quyết ở §8).                                                  |
| Q-4 | **kỹ thuật** (phạm vi gói) | gộp                                | Giữ gộp (F-2 là lỗi current phải sửa; F-3 bắt buộc khi có B1). Không cần Owner chọn; chỉ báo Owner hệ quả hiển thị: thực chi, dòng kho, `KPI-4` đổi (H-2).                              |
| Q-5 | nghiệp vụ               | 0 đ                                 | Giữ, **kèm** hàng rào H-1 (01/01 không tạo cam kết 0).                                                                                                                                |
| Q-6 | nghiệp vụ               | 12 × giá                            | Giữ (khớp `QĐ-114w`, `QĐ-111ak`).                                                                                                                                                     |
| Q-7 | nghiệp vụ               | không áp cho Request cấp mới         | Giữ.                                                                                                                                                                                  |

Câu nghiệp vụ **thiếu**:

- **Q-8** (M-3): seat-tháng các ngày ranh giới sau khi R2 áp trừ vào cam kết của Request cũ (khuyến nghị — khớp "tháng thuộc quyền cũ") hay để thực chi ngoài cam kết?
- **Q-9** (hiển thị): R2 `K2` 16/03–15/06 hiện "3 tháng" trong khi Request cấp mới cùng ngày hiện 4 tháng (`QĐ-120f`). Có cần hiện "tính tiền từ 01/04"
  cho người gửi/trưởng phòng/NDC? Có ⟹ thêm trường (đổi `openapi.json`, trái §9.2); không ⟹ chỉ tài liệu FE. Khuyến nghị: chỉ tài liệu + nhãn tĩnh ở FE, không đổi API.

## 6. Ca biên và test — thiếu

| Ca                                                                 | Có trong SPEC/PLAN?  | Cần thêm                                       |
| ------------------------------------------------------------------ | -------------------- | ---------------------------------------------- |
| R1 cấp muộn sang tháng sau (C-1)                                    | không                | unit T1/T2 + integration T7                    |
| R2 trọn tháng ranh giới ở tháng 1, lượt 01/01 (H-1)                | không                | unit policy + batch                            |
| R2 trọn tháng ranh giới ranh 12→01 (`from` 01/01 > end 25/12)      | không                | unit `recurringAmountOf` (thứ tự luật a)       |
| Dòng kho/`KPI-4` sau tiếp tục (H-2)                                | không                | integration                                    |
| Tiếp tục seat nền (không có `GRANT`): L2 quy về R2 qua `EXTEND`    | không                | repo spec T4                                   |
| Chuỗi tiếp tục rồi bàn giao (record `HANDOVER` sau R2)             | không                | repo spec T4 (thứ tự `completed_at`)           |
| Duyệt trễ, `EXTEND` hoàn tất ngày khác ngày duyệt                  | một phần (RF-4)      | integration: record R1 đóng ngày `EXTEND`       |
| Ngày 1 / cuối tháng / 31/12→01/01 / từ chối / rút / thất bại / nhà thầu / Dùng lâu dài | có (§6.1–§6.7, AC-2,5,6,10) | đủ, trừ phần §6.3 xem M-2              |

## 7. Low / Nit

- L-1: SPEC R2/R3 nói `AssessmentInput.chargedFrom`, PLAN T2 chọn `renewalPreviousEnd` — thống nhất một tên trong SPEC.
- L-2: T4 cứng `kind: 'K2'` cho `SeatInForce.chargesFrom`; ghi rõ loader chỉ đọc gói `K2` (`k2PlansTouching`) hoặc truyền kind thật.
- L-3: Sau L2, `grantsOfChains` và `grantOfChain` (số ít, `assignment-chain.repo.ts:19-43`) có hai luật khác nhau; sửa JSDoc "`grantOfChain` for many" và ghi lý do.
- L-4: G2 "không đổi seat-tháng" mâu thuẫn với chính F-2 — viết "không đổi công thức seat-tháng".
- L-5: Bảng L5 ghi `:236`, đúng là `:238`; đường dẫn `assignment-renewal.service.ts` thiếu `renewal/`.
- L-6: G1 nên loại trừ bảng Y+1 (M1 đã hoãn).

## 8. Việc phải làm trước khi giao code

1. Viết lại §4.2/§4.6/§6.1/QĐ-F1 theo "B1 có điều kiện" (C-1), chọn cách đọc "Request cũ đã gồm tháng ranh giới" (khuyến nghị cách (a), không migration); Owner xác nhận lại Q-1.
2. Thêm hàng rào 01/01 cho seat `countsFrom` > ngày cuối và thứ tự luật (a) (H-1).
3. Sửa G2/§3.6/§4.5/§9.2/Global Constraints về `KPI-4` + dòng kho; thêm AC/test (H-2).
4. `countsFrom` chỉ cho `K2`, Y5 có `start` (M-1); bỏ hoặc giới hạn §6.3 và bỏ test "seat nền" T5 (M-2).
5. Thêm Q-8, Q-9 vào `OPEN-QUESTIONS.md`; Q-3 thêm câu "không tính bù seat-tháng đã chạy"; Q-4 ghi là quyết định kỹ thuật.
6. Bổ sung test ở §6 vào PLAN T1/T2/T4/T6a/T7.

---

## Lượt 2 — review phần đổi của SPEC/PLAN 2.0 (03/12)

> Skill như lượt 1 (`agent-skills:code-review-and-quality`, `agent-skills:spec-driven-development`, `superpowers:verification-before-completion`). Chỉ đọc tĩnh
> phần đổi (`REVIEW-APPLIED.md`, SPEC 2.0 §1–§6, §9.3, §11; PLAN 2.0 T1–T11; `OPEN-QUESTIONS.md`) và đối chiếu code `2879dc1a5`. Không sửa file nào khác.

### 2.0. Kết luận lượt 2

**Giao code được sau khi vá 3 điểm trong SPEC/PLAN (R2-1…R2-3).** Ba điểm này không cần Owner chốt lại, chỉ cần coordinator sửa chữ và test.
Owner chỉ cần xác nhận điểm lệch về seat nền: **giữ cách của SPEC 2.0**, kèm vá R2-1.
C-1, H-1, H-2 và M-1…M-3 đã áp đúng ý; các số S1/S2/S5/S7/S8 khớp code.

| #    | Mức    | Tóm tắt                                                                                                                             |
| ---- | ------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| R2-1 | Medium | Seat nền (S6): sau khi record cũ đóng, phần còn lại của tháng ranh giới không có ở cam kết lẫn chi phí đang chạy tới cuối tháng        |
| R2-2 | Medium | S9 (mới): Request cũ không lưu số năm sau nhưng seat chạy sang tháng 1 (cấp muộn) ⟹ lượt 01/01 tính T1 cho R1 **và** R2 tính T1 = 2 lần  |
| R2-3 | Medium | PLAN T9 "tài khoản dịch vụ R1 → R2 rồi bàn giao": không dựng được qua API (dịch vụ không tiếp tục được, không code nào ghi `HANDOVER`) |
| R2-4 | Low    | `boundaryCountedOf` bước 2 fallback `grantOfChain` (chỉ `GRANT`) lệch luật L2; nên dùng chung `grantsOfChains`                       |
| R2-5 | Low    | Request trước là Request nhóm: lát `share_minor > 0` của cả nhóm không nói được tháng đó có tính cho **người này**                    |
| R2-6 | Low    | Q-8/L3, U2: ghi rõ "không có cam kết năm đó" cũng tính là "không có lát" (ca §6.2); U2 nên giới hạn theo tháng                       |
| R2-7 | FYI    | `share_minor > 0` vẫn coi là "đã tính" khi lát đã bị trả (chuyển phòng); ca hiếm, chấp nhận                                         |

### 2.1. Phán xử điểm lệch seat nền: SPEC 2.0 đúng hướng, nhưng còn hở (R2-1)

Phân tích chi phí của tháng ranh giới (S6: seat nền hết 15/03, R2 3 tháng từ 16/03, duyệt 25/02, `EXTEND` trước 15/03).
Chi phí đang chạy chỉ đếm seat **đang hiệu lực hôm nay** (`isInForceOn`, `running-uncommitted.policy.ts:125-126`). Record cũ đóng `valid_until = 15/03`
(`assignment-renewal.service.ts:61-63`). Record R2 có R2 `HELD` nên bị loại (`isUncommittedSeat` `:83-92`; U2 2.0 không đổi ca này vì `previousRequestId` null).

| Khoảng ngày xem         | Theo review lượt 1 ("như A": R2 có T3)                             | SPEC 2.0 (R2 từ T4)                                                       |
| ----------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| Lúc duyệt R2 → 14/03    | T3 **2 lần** (chi phí đang chạy của seat nền + lát T3 R2)          | T3 **1 lần** (chi phí đang chạy); kiểm tra ngân sách lúc duyệt đúng        |
| 15/03 → chạy seat-tháng | T3 1 lần (lát T3 R2; 270.968 sẽ trả cuối tháng)                     | T3 **0 lần**: seat nền hết hiệu lực, record R2 bị loại, R2 không có lát T3 |
| Sau seat-tháng T3       | thực chi 600.000; đúng                                             | thực chi 600.000 (record R2 không khớp cam kết vì Request trước null); đúng |

- Kết luận: SPEC 2.0 đúng ở điểm quyết định tiền (kiểm tra ngân sách và cam kết lúc duyệt R2), nên **giữ SPEC 2.0**. Khuyến nghị "như A" của review lượt 1 sai cho seat nền.
- SPEC 2.0 còn hở từ ngày record cũ đóng tới cuối tháng: dự báo thiếu phần ngày của record R2 (329.032 ở S6).
- Vá (U2/U5, T5/T7): `grantsOfChains` trả thêm `renewedEnd` (ngày hết record cũ, đã có trong thiết kế 1.0). Seat có `requestId` mà `previousRequestId` null và `renewedEnd` không phải ngày 1 ⟹ **tháng của `renewedEnd`** của record đó tính là chưa cam kết (đếm 1 tháng), các tháng sau vẫn theo cam kết R2.
  Đây là luật đối xứng với bước 3 §4.2. Thêm test vào T7 (S6, `today '2027-03-20'` ⟹ đếm T3) và AC-6.
- FYI S7 (seat nền hết 01/04): **trước** khi `EXTEND` áp, record cũ chưa đóng ⟹ `seatLastDay` = 01/04 ⟹ chi phí đang chạy đếm T4, trùng lát T4 của R2 trong vài ngày từ duyệt tới áp. Khoảng này ngắn và tự hết khi áp; chấp nhận, ghi vào §6.3.

### 2.2. S5–S8: tháng ranh giới có lần nào 0 hoặc 2 lần?

| Ca                                    | Kết quả 2.0                                                                                                                                                                                                       |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S1                                    | 1 lần (lát T3 R1 nhận cả hai record nhờ Q-8). ✓                                                                                                                                                                   |
| S5 cấp muộn                           | Lát 01/01 của R1: `yearStartMonthsOf` tới tháng ngày cuối seat (T3), số lưu 1.200.000 ⟹ `monthRowsOf` dồn âm vào T3 ⟹ T3 `share 0` (`commitment-month.policy.ts:84-98`) ⟹ `false` ⟹ R2 có T3 ⟹ 1 lần. Cùng năm (duyệt 28/02, cấp 02/03): lát tới T5, seat hết 01/06 ⟹ `false` ⟹ 1 lần. ✓ |
| S6 seat nền                           | Cam kết 0 lần + chi phí đang chạy 1 lần tới 14/03; **0 lần** từ 15/03 tới cuối tháng (R2-1).                                                                                                                       |
| S7 seat nền ngày 1                    | 1 lần sau khi áp; 2 lần vài ngày trước khi áp (FYI ở 2.1).                                                                                                                                                         |
| S8 Request trước là Request tiếp tục  | R2 có ngày hết cố định = `newEnd`, lát tới tháng đó > 0 ⟹ `true` ⟹ 1 lần. ✓                                                                                                                                         |
| **S9 (mới, R2-2)**                    | **2 lần** — xem dưới.                                                                                                                                                                                              |

**R2-2 · S9.** R1 `K2` 3 tháng, duyệt 28/09/2026 (định giá T9–T12, `next_year_amount` null), cấp 02/10/2026 ⟹ seat hết **01/01/2027**. R2 gửi/duyệt trong tháng 12 (cửa sổ mở 02/12).
- Bước 4 nhánh "chưa có cam kết năm y, `budget_year = y−1`" ⟹ `next_year_amount` null ⟹ 0 tháng ⟹ `false` ⟹ R2 tính từ 02/01, **có T1**.
- Ngày 01/01/2027, seat R1 vẫn tính (ngày cuối 01/01 ≥ 01/01). Hai đường: chưa áp thì record cuối chuỗi là record R1; đã áp thì seat được F-3 dựng lại với `validUntil = null`.
- `keptNumberOf` trả null ⟹ `priceSeatsByEnd` tính **giá 01/01 từ 01/01 tới 01/01 = T1** (`year-start-commitments.policy.ts:207-230,268-286`).
- Kết quả: T1 tính cho cả R1 và R2.
- Trước 2.0, khi R2 đã áp thì R1 bị lọc (F-3), nên ca này chỉ tính 1 lần. Tức là chính việc sửa F-3 tạo thêm một lần tính đôi.
- Vá (SPEC §4.2 bước 4, T2): Request trước là `K2` có thời hạn, `budget_year = y − 1`, **không** lưu số năm sau (null/0), và seat chạy sang năm y ⟹ lượt 01/01 sẽ tự tính R1 từ T1 tới tháng `previousEnd` ⟹ `boundaryCounted = true`.
  Thêm S9 vào §4.4, T2 Step 1, AC.

### 2.3. Kiểm các điểm đã áp

| Điểm                   | Kết quả                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C-1 cách (a)           | Đúng: "tháng lớn nhất có `share_minor > 0`" xử lý được lát 0 do `monthRowsOf` dồn âm (giả định 4 đúng, `commitment-month.policy.ts:84-98`). Mặc định `false` an toàn (thà 2 lần như A). Còn R2-2, R2-4, R2-5, R2-7.                                                                                                                                                                                                      |
| `firstChargedDayOf`    | Đúng với R2 một người: S2 ⟹ 01/02; R2 duyệt theo A ⟹ 16/01 (chặn bởi `previousEnd + 1`); tổng 0 ⟹ ngày sau `newEnd` ⟹ hàng rào H-1. Lưu ý khi cài: tính tháng tuyệt đối (năm × 12 + tháng) vì khoảng định giá vắt qua hai năm; `next_year_amount ÷ monthly_price` chia hết vì cùng `pricing` (`pricing.policy.ts:205-215`, 1 người). |
| H-1                    | Đủ: `seatCountsOn` loại seat có `countsFrom` sau ngày cuối, luật (a) đặt trước `:229`, ca ranh 12→01, T8a Step 3 kiểm cả batch. ✓                                                                                                                                                                                                                                                                                          |
| H-2                    | Đủ: L7, G2, §5.1, AC-12, T9. ✓                                                                                                                                                                                                                                                                                                                                                                                          |
| M-1                    | Đủ: `countsFrom` chỉ `RENEWAL` `K2`, có `provisioningType: 'K2'` khi tính với `from`. ✓                                                                                                                                                                                                                                                                                                                                 |
| M-2                    | Đã bỏ đổi `seatLastDay`. Ca R1 Request hết ngày 1 vẫn đúng nhờ lát T4 của R1 > 0 và F-3. ✓                                                                                                                                                                                                                                                                                                                             |
| M-3 / Q-8              | `previousRequestId` = "request khác đầu tiên ở các hàng sau" theo `completed_at DESC`: R1→R2 ⟹ R2/R1; R1→R2→R3, record R3 ⟹ R3/R2 (tác vụ `EXTEND` của R3 gắn record R2, chỉ ghép với `c.predecessor_id`, không ghép nhầm). ✓ T6 khóa thêm cam kết Request trước; giữ thứ tự khóa theo id như `lockCommitments` (`seat-month-subscription.service.ts:180-195`). |
| AC-7 số                | Q-8: lát T3 R1 nhận 270.968 + 329.032 = 600.000, `commitmentApplication` cap theo lát (`seat-month.policy.ts:82-99`) ⟹ không vượt, không âm. ✓                                                                                                                                                                                                                                                                          |

### 2.4. Chi tiết

- **R2-3 (Medium, PLAN T9, SPEC §6.8, AC-13).**
  - `renew` từ chối tài khoản dịch vụ (`assignment-renewal.service.ts:51` `SERVICE_ACCOUNT`).
  - Không có code nào ghi record `source 'HANDOVER'`: grep chỉ thấy enum/DTO và JSDoc `assignment-chain.repo.ts:7`.
  - Vậy kịch bản "tài khoản dịch vụ R1 → R2 rồi bàn giao" không dựng được qua API. Nếu giữ trong T9, coder sẽ phải chèn thẳng DB, trái luật "dữ liệu qua API, không tắt trigger".
  - Sửa: hạ ca này xuống **unit** `grantsOfChains` với SQL giả (T5 Step 2, nhãn _theory_); bỏ khỏi T9 và AC-13 phần integration.
- **R2-4 (Low, §4.2 bước 2).**
  - Fallback `grantOfChain` chỉ đọc `GRANT`, trong khi L2 dùng `GRANT ∪ EXTEND`.
  - Hiện chưa sai thực tế: Request tiếp tục trước luôn được tìm qua `successor_assignment_id = assignmentId`, vì record đang tiếp tục chính là record kế tiếp do R trước tạo.
  - Nhưng hai luật cho cùng câu hỏi "Request nào giữ tiền của record này" là mầm lệch. Đề nghị bước 2 dùng `grantsOfChains([assignmentId]).requestId`, bỏ hàm mới `grantRequestOfChain`, bớt một file ở T2.
- **R2-5 (Low).**
  - Ca: Request trước là `GROUP_GRANT`. Lát của cam kết nhóm có `share > 0` nếu **bất kỳ** người nào còn seat tháng đó.
  - Người này cấp muộn ⟹ `true` sai ⟹ tháng ranh giới 0 lần cho người này.
  - Đề nghị: `GROUP_GRANT` ⟹ `false` (như A). Request tiếp tục nhóm đang hoãn, nhưng tiếp tục seat cá nhân từ Request nhóm vẫn được phép. Thêm vào bước 4 + một unit.
- **R2-6 (Low).**
  - L3/T6 viết "cam kết của `requestId` không có lát": cần ghi rõ cả "không có cam kết năm đó". Ví dụ §6.2: record R2 ngày 30–31/12/2026, R2 năm 2026 = 0 nên không có cam kết, seat-tháng phải vào lát T12 của R1.
  - U2 "Request trước có `HELD` ⟹ coi là có cam kết" áp cho **cả seat**: nếu cam kết năm của R2 không còn `HELD` cùng Cost Center (vd. chuyển phòng) mà cam kết năm của R1 còn `HELD`, seat bị ẩn ở mọi tháng.
  - Đề nghị: chỉ áp U2 khi R2 **không có** cam kết năm đó (ca §6.2), không áp khi có nhưng khác trạng thái/Cost Center.
- **R2-7 (FYI).** Lát còn `share > 0` nhưng đã trả trước khi tới tháng ranh giới (giải phóng khi chuyển phòng, `afterTransferEffective`) vẫn được coi là "đã tính". Khi đó seat sau chuyển phòng nằm ở chi phí đang chạy của phòng mới tới ngày record đóng, phần còn lại giống R2-1. Ca hiếm, chấp nhận; ghi một dòng ở §12.

### 2.5. Việc còn lại trước khi giao (không cần Owner chốt mới)

1. §3.4 U2/U5 + T5/T7 + AC-6: luật "tháng của `renewedEnd` chưa cam kết" cho seat nền (R2-1); §6.3 thêm FYI S7.
2. §4.2 bước 4 + §4.4 + T2 + AC: S9 (R2-2); bước 4 thêm `GROUP_GRANT ⟹ false` (R2-5); bước 2 dùng `grantsOfChains` (R2-4).
3. T9/AC-13: hạ ca bàn giao xuống unit _theory_ (R2-3).
4. L3/U2 câu chữ (R2-6).
5. `OPEN-QUESTIONS.md` "Điểm còn cần Owner xác nhận": ghi review lượt 2 đồng ý SPEC 2.0 cho seat nền (kèm vá R2-1) ⟹ Owner chỉ cần xác nhận, không phải chọn lại.
