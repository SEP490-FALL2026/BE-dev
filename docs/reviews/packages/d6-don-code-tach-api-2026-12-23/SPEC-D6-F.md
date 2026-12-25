# SPEC Đợt 6 lát F — tiền và ngân sách

- **Bản:** 0.4 (25/12/2026). **Chưa giao code.** Owner đã duyệt thiết kế (`D25-37` điểm 1, 2). Phần 1, F12, F14 viết đủ luật; F11 dời sau demo (`D24-30`); F13 bỏ (`D24-32`, nay là `QĐ-153`).
- **Mã đối chiếu:** `origin/dev` `f40d30661`. Mọi "Lỗi" dưới đây là **đọc mã**, chưa chạy; coder viết VD đỏ trước khi sửa.
- **Quyết định:** `D24-5`, `D24-25` (F2), `D24-26` (F12), `D24-27` (F14); luật nền `QĐ-103k`, `QĐ-103r`, `QĐ-111aa`, `QĐ-116ac`, `QĐ-116ah`, `QĐ-116ai`, `QĐ-129n`, `D16-AL`. Nguồn dòng nợ: [TRIAGE](research/TRIAGE-NO-2026-12-24.md).
- **Vùng nhạy cảm:** tiền. SPEC đọc được hai nghĩa ⟹ GAP, dừng task đó, kèm phương án khuyến nghị.
- **Bắt đầu khi** Đợt 5 (máy chủ 5B) đã vào `dev` (`D24-50`). Gói khẩn cấp đã vào `dev` (#321).

## 0. Phạm vi

| Nhóm | Nợ | Trạng thái luật |
| --- | --- | --- |
| Phần 1 | #1, #5, #15, #16, #78, #124, #125, #126, #142 | Viết đủ |
| Phần 2, đã chốt | #77 (F12), #132 (F14) | Viết đủ |
| Sau demo (`D24-30`) | #58 (F11) | Chỉ ghi hướng |
| Bỏ (`D24-32`) | #87 (F13) | Đóng nợ |
| Sửa nhỏ | #10 | Viết đủ; cần migration |
| Đóng sau khi kiểm | #14, #17, #18 | Mục 4 |

**Không đổi:** tháng đã chốt không tính lại hàng loạt. Bản sửa áp cho lần tính kế tiếp; tháng cũ đổi số chỉ khi tính lại theo luật đang có, và phần chênh hiện ở _điều chỉnh kỳ trước_.

## 1. Phần 1 — lỗi có luật rõ

### F1. Seat-tháng tính lại theo giá của đúng tháng đó (nợ #5)

**Lỗi.** `SeatMonthSubscriptionService.computePlan` lấy `line.monthlyUnitPriceMinor`, là giá **hiện tại** của dòng. Dòng kho cùng tháng lại lấy giá theo tháng (`lineMonthPrice(line, prices)`). Giá đổi từ tháng 11 mà tính lại tháng 10 ⟹ phòng bị tính giá tháng 11, kho tính giá tháng 10, tổng không khớp tiền đã mua.

**Luật.** Giá seat-tháng của tháng `M` = giá dòng ở tháng `M`, cùng hàm và cùng nguồn với dòng kho. Dòng không có lịch sử giá ⟹ giá hiện tại, như `lineMonthPrice` đang trả. Đổi cả hai nơi đọc giá trong lượt tính của cùng tháng; không để hai nguồn.

**Cách làm.** Đọc giá theo tháng qua cổng mà `SharedPoolLineFactsService` đang dùng (`pricesOfMonth`), dựng `linePriceByPlan` bằng `lineMonthPrice`. Không thêm hàm giá thứ hai.

### F2. Ngày giữ seat mà người giữ không thuộc phòng nào (nợ #15)

**Lỗi.** `daysByDepartment` bỏ những ngày không có bản ghi xếp phòng ⟹ không phòng nào chịu. `heldSeatDaysOf` lại đếm chúng là ngày **đang giữ** ⟹ kho không tính là seat trống. Tiền của các ngày đó không nằm ở đâu.

*Ví dụ:* seat 310.000 đ/tháng, tháng 10 có 31 ngày. Người giữ có 10 ngày không thuộc phòng nào ⟹ 100.000 đ biến mất khỏi báo cáo.

**Luật.** Dòng kho có thêm khoản _Chưa phân bổ_ (`unplacedMinor`) cho các ngày đó, cộng vào `unallocatedMinor`:

`ngày chưa phân bổ = ngày giữ − ngày quyền theo vai − ngày tài khoản khẩn cấp − ngày đã tính cho phòng`

- Chỉ tính cho tháng **đã chốt seat-tháng** (có `seat_month_runs`). Tháng chưa chốt: 0.
- Tiền = ngày × giá tháng ÷ số ngày trong tháng, làm tròn `roundHalfAway` một lần trên tổng ngày của dòng.
- Kết quả âm là dữ liệu sai: ghi 0 và một dòng `warn` nêu thuê bao, tháng.
- Seat có `fixedDepartmentId` không bao giờ rơi vào khoản này.

**Cách làm.** Không migration cho dòng kho đang tính trực tiếp. Ảnh chụp kỳ review lưu khoản này cùng cột của F8. API trả thêm `unplaced` cạnh `roleRight`; chỉ thêm trường, không đổi trường cũ.

### F3. Khoản đầu kỳ của thuê bao năm được ghi gia hạn trễ (nợ #1)

**Lỗi.** Danh sách _kỳ này chưa có hóa đơn_ chỉ xét khoản trả từ ngày hệ thống **biết** thuê bao (`notBefore = knownOn`). Kỳ mới từ 01/12 mà IT ghi ngày 15/12 ⟹ khoản trả 01/12 bị coi là trước khi hệ thống biết ⟹ không nhắc, và cả năm sau mới có khoản kế tiếp.

**Luật.** Kỳ nối từ một kỳ đã có trong hệ thống (`renewed_from_id` khác trống) ⟹ `notBefore` = **ngày bắt đầu của kỳ đó**. Kỳ khai mới, không có kỳ trước ⟹ giữ `knownOn` như nay. Kỳ cũ vẫn giữ cờ của mọi tháng còn thiếu tới ngày kết thúc của nó.

**Cách làm.** `PaymentScheduleFacts` thêm `renewedFromId`; hàm thuần `owedFromOf(schedule, knownOn)` ở `purchase-invoice-missing-periods.policy.ts`. Chỉ `unpaidOfSubscription` dùng `knownOn`; `stateOfSubscriptionPeriod` đã dùng ngày bắt đầu, giữ nguyên.

### F4. Lọc cam kết trả lại được (nợ #16)

**Lỗi.** Finance chỉ trả phần còn lại khi Request đã kết thúc (`canReleaseRemainder`), nhưng danh sách không cho biết khoản nào trả được; phải bấm từng khoản mới biết.

**Luật.** `GET /budget-commitments` nhận `releasable=true`: chỉ trả cam kết `HELD`, số còn giữ > 0, và Request đã kết thúc theo đúng luật của `canReleaseRemainder` (Request không còn tồn tại cũng tính là trả được). Gửi kèm `state` khác `HELD` ⟹ 422. Lệnh trả vẫn tự kiểm lại; bộ lọc không thay phép kiểm.

**Cách làm.** Điều kiện _Request đã kết thúc_ nằm ở module `requests`. Cổng `CommitmentReleaseGuard` thêm `openRequestIdsOf(requestIds): Promise<ReadonlySet<string>>`: những Request **chưa** kết thúc. `budgets` lấy các `requestId` phân biệt của cam kết còn giữ khớp bộ lọc khác, hỏi cổng một lần, rồi phân trang ở SQL với `requestId NOT IN (…)`. Cấm gọi `canReleaseRemainder` từng dòng.

### F5. "Mọi phòng đã duyệt" khi có phòng không có Cost Center (nợ #78)

**Lỗi.** (a) `allDepartmentsApprovedOf` đòi mọi phòng hoạt động có Cost Center; một phòng không có ⟹ không bao giờ đúng ⟹ dự phòng kho sửa được mãi sau khi kỳ khóa. (b) `approvedYearsOf` lấy phòng hoạt động của **năm lớn nhất** cho mọi năm ⟹ phòng đã ngừng năm nay bị bỏ khỏi năm trước.

**Luật.** (a) Phòng không có Cost Center `Unit` **không** xét: phòng đó không thể có ngân sách. Không còn phòng nào để xét ⟹ `false` (chưa ai duyệt gì). (b) Mỗi năm dùng phòng hoạt động của chính năm đó. Danh sách kỳ và chi tiết kỳ phải ra cùng kết quả cho cùng một năm.

### F6. Quyền theo vai trong số cơ sở năm sau (nợ #124, `D16-AL`)

**Lỗi.** `countHoldingByHolder` không tách `role_right` ⟹ `allocateSeats` xếp seat cấp theo vai vào phòng người giữ. Người duyệt chi có một seat Claude theo vai ⟹ số cơ sở phòng của họ bị tăng.

**Luật.** Seat `role_right` không vào phòng nào. Nó là khoản riêng _Quyền theo vai_ ở dòng kho của số cơ sở (`seatsRoleRight`, `roleRightAnnualCost`), và **không** là seat trống. Tổng seat của gói = phòng + theo vai + khẩn cấp + trống.

**Cách làm.** `countHoldingByHolder` thêm `roleRight` vào nhóm và kết quả; `allocateSeats` bỏ các seat đó khỏi phòng nhưng vẫn cộng vào `held`, `heldByPlan`, để chúng không thành seat trống. Gói khẩn cấp đã tách mục riêng ở đúng chỗ này (`splitUnassigned`… trong `baseline.policy.ts`, `seatsEmergency`, `emergencyAnnualCost` ở `cycle.dto.ts`): làm cùng khuôn, thêm mục theo vai cạnh mục khẩn cấp.

### F7. Dự báo có chi phí quyền theo vai (nợ #126)

**Luật.** Dự báo **kho** của năm cộng chi phí các tháng còn lại của seat `role_right` đang giữ: từ tháng kế tiếp tới tháng cuối của quyền, tối đa tháng 12, theo giá tháng của dòng. Dự báo phòng không đổi. `nonRoleRight` ở `running-uncommitted-facts.service.ts` giữ nguyên: đó là số của phòng.

### F8. Màn review kỳ hiện riêng hai khoản (nợ #125)

**Luật.** Dòng kho của kỳ review hiện riêng _Quyền theo vai_, _Chưa phân bổ_ (F2) và _Tài khoản khẩn cấp_. Tổng không đổi so với cách cộng hiện nay, trừ phần F2 thêm.

**Migration.** `budget_review_periods` thêm **ba** cột `shared_pool_role_right_minor`, `shared_pool_unplaced_minor`, `shared_pool_emergency_minor` (`BIGINT NULL`). Gói khẩn cấp đã kiểm: chưa thêm cột nào vào bảng này. Trigger chặn sửa số đã chốt phải gồm cả cột mới: chép bản hàm **mới nhất** rồi thêm cột. Kỳ đã chốt trước migration giữ `NULL`, API trả `null`, FE hiện _không có số liệu_; **không** điền ngược.

### F9. Cam kết đầu năm giữ thừa (nợ #142)

**Lỗi.** Ngày 01/01 lượt quét tạo cam kết năm mới. Quyền bị thu hồi (hoặc được cấp muộn) từ 01/01 nhưng **trước** khi lượt quét chạy xong: lúc hoàn tiền chưa có cam kết năm mới để trả ⟹ lượt quét sau đó giữ đủ cả năm cho quyền đã hết.

**Luật.** Kết quả cuối không phụ thuộc thứ tự: `số còn giữ (việc trước, quét sau) = số còn giữ (quét trước, việc sau)`, cùng ngày, cùng quyền. Áp cho:

1. thu hồi thường hoàn tất từ 01/01;
2. cấp muộn `K2` hoàn tất từ 01/01;
3. điều chuyển có hiệu lực từ 01/01 (phần trả của phòng cũ).

Chạy hai lần không trả hai lần (`reference` của sổ trả tiền giữ nguyên).

**Cách làm.** Listener mới `OrdinaryRightsYearStartListener` gắn vào `YearStartPassCompletedListeners`, cùng khuôn `InPlaceSwitchYearStartListener`: đọc lô các tác vụ hoàn tất từ `YYYY-01-01` ⟹ `lockForYearStartCatchUp` một lần với **mọi** Request, sắp theo id ⟹ gọi lại `afterRevocation`, `afterGrant`, `afterTransferEffective` với **đúng dữ kiện gốc**. Loại tác vụ đổi gói tại chỗ, vì listener cũ đã lo. Hai listener đăng ký theo thứ tự cố định; nêu thứ tự trong test.

### F10. Vai người quyết của phiên bản do Finance _Chuyển_ tạo (nợ #10)

**Lỗi.** `version-adjustment-creation.service.ts` luôn ghi `decider_role = 'SPENDING_APPROVER'`, kể cả khi Finance quyết lệnh _Chuyển_.

**Luật.** Ghi vai **thật** của người quyết: Finance xác nhận _Chuyển_ ⟹ `FINANCE`; Người duyệt chi duyệt điều chỉnh ⟹ `SPENDING_APPROVER`. Quyền và luật duyệt không đổi.

**Migration.** `budget_version_decisions_role_check` hiện chỉ nhận `SPENDING_APPROVER`, `CONFLICT_SUBSTITUTE`; thêm `FINANCE`. Hàng cũ sửa được khi nối được tới lệnh _Chuyển_ do Finance quyết; không nối được ⟹ giữ nguyên. Đếm số hàng sửa, ghi vào PROGRESS.

## 2. Phần 2

### F11. Hoàn tiền sau Request thất bại (nợ #58, `QĐ-129n`)

Luật có sẵn: `K1`/`K4` ghi **thực chi âm** cho phòng đã chịu, ở tháng Finance xác nhận chứng từ; credit `K2` vào _Chênh lệch hóa đơn kho_ như nay.

Hướng: thêm `invoice_allocations.kind = 'REFUND'` (số âm, trỏ `adjusts_allocation_id` về dòng gốc); lệnh riêng của Finance trên hóa đơn đã ký của Request thất bại, gồm số tiền, ngày chứng từ, tệp. Tổng hoàn ≤ số phòng đã chịu của hóa đơn đó. Cần sửa ba CHECK của bảng và mọi nơi cộng theo `kind`. **Là tính năng mới có màn FE, làm sau demo (`D24-30`).**

### F12. _Chuyển_ kho sang phòng: tính cả tháng đang chạy (nợ #77)

`poolPositionOf` chỉ trừ số kho đã tiêu của tháng đã kết thúc. Ngày 30/11, tiền kho cả tháng 11 chưa bị trừ ⟹ _Chuyển_ được nhiều hơn thật.

**Luật (`D24-26`).** Tiền kho đã dùng = các tháng đã kết thúc (như nay) **+ tháng đang chạy, ước tính đủ tháng**:

`ước tính = Σ dòng thuê bao đang phục vụ: (seat đã mua hôm nay − seat phòng ban đang giữ hôm nay) × giá tháng của dòng`

- Seat theo vai và seat khẩn cấp nằm trong phần kho chịu, như ở tháng đã kết thúc. Giá lấy cùng hàm `lineMonthPrice` với F1.
- Không chia theo ngày, kể cả ngày 01 của tháng: thà cho chuyển ít hơn, còn hơn kho âm.
- Kỳ của năm **khác** năm hôm nay: không có tháng đang chạy, ước tính = 0.
- Dòng thiếu giá ⟹ góp 0, như cách tính tháng đã kết thúc.
- Chỉ đổi phép kiểm của _Chuyển_ từ kho (`poolPositionOf`). Báo cáo, dòng kho và đèn ngân sách không đổi.
- Câu lỗi `OVER_POOL_REMAINING` trả thêm phần ước tính tháng này để Finance hiểu vì sao còn ít hơn báo cáo; chỉ thêm trường.

### F13. Đổi Cost Center giữa năm (nợ #87, `QĐ-116ai`)

Luật có sẵn: chuyển cả cam kết đang giữ và phần ngân sách tương ứng (_Chuyển_ = phần còn lại + cam kết đang giữ). Mã hiện chặn `409 COST_CENTER.IN_USE`.

Phải định nghĩa thêm: Request đang mở trỏ Cost Center cũ; phiên bản ngân sách đang trình; cam kết năm sau; hóa đơn chưa ký; thứ tự khóa. Chạm `organization`, `budgets`, `requests`. **Khuyến nghị tách thành gói riêng, làm sau demo.**

**Owner chốt (`D24-32`): không làm.** Giữ phép chặn hiện có, đóng nợ #87. `Docs` đã sửa: `QĐ-153` thay `QĐ-116ai`. Phần trên chỉ để tra lại.

### F14. Chốt lại phần năm nay và năm sau khi cấp trễ (nợ #132, `QĐ-116ah`)

Đã tra: không có mã nào chốt lại. Cấp trễ `K2` chỉ **trả** phần ngày trước khi cấp (`lateGrantBreakdown`).

*Ví dụ:* Request 3 tháng duyệt cho 11, 12, 01. Cấp ngày 10/12 ⟹ quyền chạy 12, 01, 02. Hệ thống trả phần tháng 11 nhưng số năm sau vẫn là 1 tháng ⟹ thiếu tháng 2.

**Luật (`D24-27`, `QĐ-116ah`).** Khi hoàn tất cấp một seat `K2` của Request **có số tháng**, trong cùng giao dịch và cho từng seat:

1. `đẩy = min(số tháng trọn trước tháng cấp vừa trả lại, số tháng lịch của quyền ở năm sau − số tháng năm sau đã định giá)`, không âm.
2. Số năm sau đã lưu của seat tăng `đẩy × giá tháng đã duyệt của seat`. Request nhóm: tăng ở dòng tiền của đúng người đó, rồi cộng lên Request.
3. Phần cam kết năm nay vẫn trả như nay. Những ngày trước ngày cấp **trong** tháng cấp vẫn trả và không đẩy sang năm sau (`QĐ-116ac`, tính theo ngày).
4. Tổng năm nay cộng năm sau không bao giờ vượt tổng đã duyệt. Không duyệt lại, không kiểm ngân sách lại; ghi audit số tháng và số tiền đẩy.

Không đổi: quyền kết thúc trong cùng năm; Request để trống số tháng (dùng tới cuối năm); hợp đồng lao động cắt ngắn quyền (bước 1 tự giới hạn); `K1`, `K4`.

**Cấp sang năm sau.** Request duyệt tháng 11 cho 11, 12, 01 mà tới 05/01 mới cấp ⟹ quyền chạy 01, 02, 03, nhưng lượt 01/01 chỉ giữ 1 tháng. Luật:

1. Số tháng năm mới = số tháng lịch của quyền trong năm mới, tối đa tổng số tháng đã duyệt.
2. Cam kết năm mới (nguồn lượt đầu năm) **tăng** phần còn thiếu × giá tháng đã duyệt, ghi một dòng sổ `reference = lateGrantCarry:<assignmentId>`; chạy lại không tăng lần nữa. Những ngày trước ngày cấp vẫn trả như nay.
3. Cam kết năm cũ không đụng: năm đã đóng, phần dư do lượt chốt năm trả.
4. Chưa có lượt 01/01 ⟹ chỉ sửa số năm sau đã lưu; lượt quét sau đó giữ đúng số mới. Hai thứ tự phải ra cùng số (F9).
5. Phòng thiếu ngân sách năm mới ⟹ vẫn tăng, như lượt 01/01 không xét ngân sách. Finance thấy ở danh sách chuyển năm.

`budgets` hôm nay chưa có thao tác tăng một cam kết đang giữ ⟹ thêm `raiseYearStart` ở `CommitmentService`, chỉ cho cam kết nguồn lượt đầu năm, dưới cùng khóa với `holdYearStart`.

## 3. Ví dụ nghiệp vụ

| Mã | Cho | Khi | Thì | Test |
| --- | --- | --- | --- | --- |
| VD-F1 | Figma 300.000 đ tháng 10, 360.000 đ từ tháng 11; Lan giữ cả tháng 10 | Tính lại tháng 10 vào 05/12 | Phòng của Lan: 300.000 đ | integration |
| VD-F1b | Như trên, dòng 2 seat, 1 trống | Như trên | Phòng 300.000 + kho 300.000 = 600.000 đ đã mua | integration |
| VD-F2 | Seat 310.000 đ; người giữ có 10 ngày tháng 10 không thuộc phòng nào; tháng đã chốt | Đọc dòng kho tháng 10 | Phòng 210.000; _Chưa phân bổ_ 100.000; seat trống 0 | integration |
| VD-F2b | Như trên, tháng chưa chốt | Như trên | _Chưa phân bổ_ 0 | unit |
| VD-F2c | Seat theo vai, người giữ không thuộc phòng nào | Như trên | Nằm ở _Quyền theo vai_, không ở _Chưa phân bổ_ | unit |
| VD-F3 | Thuê bao năm gia hạn từ 01/12, IT ghi 15/12; chưa nộp hóa đơn | Đọc danh sách thiếu hóa đơn 16/12 | Có khoản 01/12 của kỳ mới | integration |
| VD-F3b | Thuê bao **khai mới** ngày 15/12, bắt đầu 01/06, trả tháng | Như trên | Không nhắc khoản từ tháng 6 tới đầu tháng 12 | unit |
| VD-F4 | Ba cam kết: Request `COMPLETED` còn 200.000; Request đang chờ cấp; Request đã kết thúc còn 0 | `releasable=true` | Một dòng 200.000; lệnh trả trên dòng đó thành công | integration |
| VD-F5 | Ba phòng, một phòng không có Cost Center; hai phòng kia đã duyệt; kỳ đã khóa | Sửa dự phòng kho | Bị từ chối như khi mọi phòng đã duyệt | integration |
| VD-F5b | Phòng X ngừng cuối 2026; năm 2026 X chưa duyệt | Đọc danh sách kỳ và chi tiết kỳ 2026 | Hai nơi cùng ra _chưa duyệt đủ_ | integration |
| VD-F6 | Claude 5 seat: 3 của phòng KD, 1 theo vai của người thuộc phòng KD, 1 trống | Đọc số cơ sở 2027 | KD 3; theo vai 1; trống 1 | integration |
| VD-F7 | Một seat theo vai 500.000 đ/tháng, còn tới 31/12; hôm nay 15/10 | Đọc dự báo kho | Cộng 1.000.000 đ (tháng 11, 12) | unit |
| VD-F8 | Kỳ review quý 4 có theo vai 500.000 và chưa phân bổ 100.000 | Chốt rồi đọc lại | Hai khoản hiện riêng, tổng bằng ảnh chụp | integration |
| VD-F8b | Kỳ đã chốt trước migration | Đọc | Hai khoản `null`, tổng như cũ | integration |
| VD-F9 | Quyền `K2` có cam kết 2027 là 1.200.000 đ, 100.000 đ/tháng | Thu hồi hoàn tất 02/01 **trước** lượt quét, rồi lượt quét chạy | Số còn giữ bằng đúng khi lượt quét chạy trước | integration |
| VD-F9b | Như VD-F9 | Lượt quét chạy hai lần | Chỉ trả một lần | integration |
| VD-F9c | Cấp muộn `K2` hoàn tất 02/01 trước lượt quét | Như VD-F9 | Như VD-F9 | integration |
| VD-F9d | Điều chuyển hiệu lực 01/01, áp trước lượt quét | Như VD-F9 | Phòng cũ không giữ khoản nào sau ngày chuyển | integration |
| VD-F12 | Quỹ kho còn 1.000.000 đ sau các tháng đã xong; hôm nay 30/11; Figma 5 seat, phòng giữ 3, giá 300.000 đ | _Chuyển_ 500.000 đ từ kho | Từ chối: còn 400.000 đ (đã trừ 600.000 đ của tháng 11) | integration |
| VD-F12b | Như trên, hôm nay 01/11, kho còn 1.000.000 đ sau các tháng tới hết 10 | _Chuyển_ 400.000 đ; 400.001 đ | Được; từ chối | integration |
| VD-F12c | Kỳ 2027, hôm nay 30/11/2026 | _Chuyển_ từ kho năm 2027 | Không trừ tháng đang chạy | unit |
| VD-F14 | Request 3 tháng, 300.000 đ/tháng, duyệt tháng 11 cho 11, 12, 01; cấp 10/12 | Hoàn tất cấp | Năm nay trả tháng 11 và 9 ngày tháng 12; số năm sau từ 300.000 thành **600.000 đ** | integration |
| VD-F14b | Như trên, hợp đồng của người dùng hết 31/01 | Như trên | Số năm sau vẫn 300.000 đ | integration |
| VD-F14c | Như trên nhưng cấp 05/01 năm sau, lượt 01/01 đã chạy | Hoàn tất cấp; rồi chạy lại; và ca lượt 01/01 chạy **sau** khi cấp | Cam kết 2027 trước khi trừ ngày lẻ là 900.000 đ ở cả hai thứ tự; đúng một dòng tăng | integration |
| VD-F14d | Request nhóm hai người, chỉ một người được cấp trễ | Như trên | Chỉ dòng tiền của người đó đổi | integration |
| VD-F10 | Finance xác nhận _Chuyển_ sang phòng chưa có ngân sách | Đọc phiên bản vừa tạo | `decider_role = FINANCE` | integration |

| Mã | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-F1 | Dùng lại `line.monthlyUnitPriceMinor` | VD-F1 |
| MUT-F12 | Bỏ phần tháng đang chạy / chia theo ngày | VD-F12 / VD-F12b |
| MUT-F14 | Không đẩy tháng sang năm sau / đẩy cả ngày lẻ trong tháng cấp / bỏ giới hạn theo ngày kết thúc / không tăng cam kết năm mới | VD-F14 / VD-F14 / VD-F14b / VD-F14c |
| MUT-F2 | Không trừ ngày quyền theo vai | VD-F2c |
| MUT-F2b | Bỏ điều kiện tháng đã chốt | VD-F2b |
| MUT-F3 | `notBefore = startDate` cho mọi kỳ | VD-F3b |
| MUT-F4 | Bỏ điều kiện Request đã kết thúc | VD-F4 |
| MUT-F5 | Dùng phòng của năm lớn nhất | VD-F5b |
| MUT-F6 | Không tách `role_right` | VD-F6 |
| MUT-F6b | Tính seat theo vai là seat trống | VD-F6 |
| MUT-F7 | Tính cả tháng đang chạy | VD-F7 |
| MUT-F9 | Bỏ listener | VD-F9 |
| MUT-F9b | Đổi `reference` khi trả bù | VD-F9b |
| MUT-F10 | Ghi cứng `SPENDING_APPROVER` | VD-F10 |

## 4. Dòng đóng sau khi kiểm

| Nợ | Căn cứ | Việc còn lại |
| --- | --- | --- |
| #17 | `GET /budget-cycles/{year}/carried-over` đã trả từng khoản và cho vai Trưởng phòng đọc | Test: trưởng phòng chỉ thấy phòng mình; đủ thì đóng |
| #18 | Chú thích _giá hôm nay_ không còn trong `budgets.extension-points.ts` | Đóng |
| #14 | Chỉ xảy ra khi thuê bao thiếu ngày hoặc chu kỳ trong khi dòng có giá; khai mới không cho | Đếm trên VPS (chỉ đọc). 0 dòng ⟹ đóng, và lát E2 chặn bằng CHECK. Có dòng ⟹ báo Owner |

## 5. Câu mở cho Owner

Không còn. F11 dời sau demo (`D24-30`), F13 bỏ (`D24-32`).

## 6. Lịch sử

| Bản | Ngày | Thay đổi |
| --- | --- | --- |
| 0.4 | 25/12 | `D25-37`; F8 chốt ba cột; mã đối chiếu mới |
| 0.3 | 24/12 | F14: thêm luật cấp sang năm sau |
| 0.2 | 24/12 | `D24-25` → `D24-27`, `D24-30`: chốt F2, viết luật F12, F14; F11 dời sau demo |
| 0.1 | 24/12 | Bản đầu |
