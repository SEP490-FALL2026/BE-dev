# SPEC Đợt 6 lát F — tiền và ngân sách

- **Bản:** 0.11 (25/12/2026). **Chưa giao code.** Theo EGM và readiness ([tổng hợp](egm/00-TONG-HOP.md)). Owner đã duyệt thiết kế (`D25-37` điểm 1, 2). Phạm vi làm: F1 → F10, F12, F14.
- **Mã đối chiếu:** `origin/dev` `f40d30661`. Mọi "Lỗi" dưới đây là **đọc mã**, chưa chạy; coder viết VD đỏ trước khi sửa.
- **Quyết định:** `D24-5`, `D24-25` (F2), `D24-26` (F12), `D24-27` (F14); luật nền `QĐ-103k`, `QĐ-103r`, `QĐ-111aa`, `QĐ-116ac`, `QĐ-116ah`, `QĐ-116ai`, `QĐ-129n`, `D16-AL`. Nguồn dòng nợ: [TRIAGE](research/TRIAGE-NO-2026-12-24.md).
- **Vùng nhạy cảm:** tiền. SPEC đọc được hai nghĩa ⟹ GAP, dừng task đó, kèm phương án khuyến nghị.
- **Bắt đầu khi:** theo [PLAN-D6](PLAN-D6.md) mục 1a.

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

**Lỗi.** `SeatMonthSubscriptionService.computePlan` lấy `line.monthlyUnitPriceMinor`, là giá **hiện tại** của dòng. Dòng kho cùng tháng lại lấy giá theo tháng (`lineMonthPrice(line, prices)`). Giá đổi từ tháng 11 mà tháng 10 được tính lại ⟹ seat **chưa có dòng tháng 10** bị tính giá tháng 11, kho tính giá tháng 10, tổng không khớp tiền đã mua.

**Luật.** Seat chưa có dòng của tháng `M` dùng giá dòng thuê bao ở tháng `M`, cùng hàm và cùng nguồn với dòng kho. Không có lịch sử giá ⟹ giá hiện tại, như `lineMonthPrice` đang trả. Seat **đã có** dòng của tháng giữ giá đã ghi (luật `Q-1` đang có trong `planSeatMonth`), không đổi.

### F2. Ngày giữ seat mà người giữ không thuộc phòng nào (nợ #15, `D24-25`)

**Lỗi.** `daysByDepartment` bỏ những ngày không có bản ghi xếp phòng ⟹ không phòng nào chịu. Phần tính seat trống lại đếm chúng là ngày **đang giữ** ⟹ kho không tính. Tiền của các ngày đó không nằm ở đâu.

*Ví dụ:* seat 310.000 đ/tháng, tháng 10 có 31 ngày. Người giữ có 10 ngày không thuộc phòng nào ⟹ 100.000 đ biến mất khỏi báo cáo.

**Luật.** Dòng kho có thêm khoản _Chưa phân bổ_ (`unplacedMinor`), cộng vào `unallocatedMinor`. Tính **theo từng quyền** của thuê bao trong tháng:

`ngày chưa phân bổ = số ngày quyền được giữ trong tháng − số ngày đã ghi cho các phòng (seat_month_charges)`

- Chỉ xét quyền thường: bỏ quyền theo vai. Seat khẩn cấp không phải là quyền nên không lọt vào.
- Chỉ tính cho tháng **đã có** `seat_month_runs`. Tháng chưa chốt: 0.
- Tiền của một quyền = ngày × giá ÷ số ngày trong tháng, làm tròn `roundHalfAway` cho từng quyền, cùng giá với dòng của quyền đó; quyền không có dòng nào thì giá tháng như F1. Cộng lại thành khoản của dòng.
- Kết quả âm là dữ liệu sai: ghi 0 và một dòng `warn` nêu thuê bao, tháng.
- Tài khoản máy của phòng (`fixedDepartmentId`) luôn có phòng nên không rơi vào khoản này. Quyền có phòng nhưng phòng chưa có Cost Center vẫn đi theo khoản `seatMonthsWithoutCostCenter` đang có, không vào đây.

**API.** Thêm trường `unplaced` cạnh `roleRight` ở tổng quan năm. `GET /seat-month-charges` hôm nay chưa trả `roleRight`, `emergencySeat` ở dòng kho của tháng: thêm cả ba khoản. Chỉ thêm trường, không đổi trường cũ.

### F3. Khoản đầu kỳ của thuê bao năm được ghi gia hạn trễ (nợ #1)

**Hai lỗi.**

1. Danh sách _kỳ này chưa có hóa đơn_ chỉ xét khoản trả từ ngày hệ thống **biết** thuê bao (`notBefore = knownOn`). Kỳ mới từ 01/12 mà IT ghi ngày 15/12 ⟹ khoản trả 01/12 bị coi là trước khi hệ thống biết ⟹ không nhắc, và cả năm sau mới có khoản kế tiếp.
2. Vừa ghi gia hạn là **kỳ cũ** biến khỏi danh sách, cùng mọi tháng còn thiếu hóa đơn của nó: câu đọc lịch trả tiền (`listPaidTerms`) dùng chung điều kiện _kỳ đang chạy_ nên loại kỳ đã có kỳ kế.

**Luật.** Kỳ nối từ một kỳ đã có trong hệ thống (`renewed_from_id` khác trống) ⟹ `notBefore` = **ngày bắt đầu của kỳ đó**. Kỳ khai mới ⟹ giữ `knownOn` như nay. Kỳ đã có kỳ kế **vẫn** nằm trong danh sách với mọi khoản thiếu tới hết ngày trước khi kỳ kế bắt đầu; không sinh khoản nào sau mốc đó.

### F4. Lọc cam kết trả lại được (nợ #16)

**Lỗi.** Finance chỉ trả phần còn lại khi Request đã kết thúc (`canReleaseRemainder`), nhưng danh sách không cho biết khoản nào trả được; phải bấm từng khoản mới biết.

**Luật.** `GET /budget-commitments` nhận `releasable=true`: chỉ trả cam kết `HELD` mà Request đã kết thúc theo đúng luật của `canReleaseRemainder` (Request không còn tồn tại cũng tính là trả được). `HELD` luôn còn tiền, vì có CHECK, nên không cần điều kiện số dư. Gửi kèm `state` khác `HELD` ⟹ 422 `VALIDATION_ERROR`. Bỏ tham số hoặc `releasable=false` ⟹ danh sách như nay, không lọc, không ràng buộc `state`. Lệnh trả vẫn tự kiểm lại; bộ lọc không thay phép kiểm. Danh sách và số tổng dùng cùng điều kiện, áp **trước** phân trang.

### F5. "Mọi phòng đã duyệt" khi có phòng không có Cost Center (nợ #78)

**Lỗi.** `allDepartmentsApprovedOf` đòi mọi phòng hoạt động có Cost Center; một phòng không có ⟹ không bao giờ đúng ⟹ dự phòng kho sửa được mãi sau khi kỳ khóa.

**Luật.** Phòng không có Cost Center `Unit` **không** xét: phòng đó không thể có ngân sách. Không còn phòng nào để xét ⟹ `false` (chưa ai duyệt gì); test cũ `cycle.policy.spec.ts` đang đòi `true` cho danh sách rỗng, đổi kỳ vọng theo luật này.

**Phần _mỗi năm xét đúng phòng của năm đó_ đã đúng trên `dev`:** `approvedYearsOf` lọc phòng theo `effectiveFrom` của từng năm. Phòng đã ngừng không xét vì không thể duyệt ngân sách nữa; năm đã qua thì dự phòng kho luôn khóa, nên không còn khác biệt nào nhìn thấy được. Chỉ thêm test giữ chỗ.

### F6. Quyền theo vai trong số cơ sở năm sau (nợ #124, `D16-AL`)

**Lỗi.** `countHoldingByHolder` không tách `role_right` ⟹ `allocateSeats` xếp seat cấp theo vai vào phòng người giữ. Người duyệt chi có một seat Claude theo vai ⟹ số cơ sở phòng của họ bị tăng.

**Luật.** Seat `role_right` không vào phòng nào. Nó là khoản riêng _Quyền theo vai_ ở dòng kho của số cơ sở (`seatsRoleRight`, `roleRightAnnualCost`), và **không** là seat trống. Tổng seat của gói = phòng + theo vai + khẩn cấp + trống.

Seat thường mà người giữ chưa xếp phòng: vẫn là đang giữ, không thành trống, không vào mục theo vai; đẳng thức trên khi đó thiếu đúng số seat này, như hiện nay. Phần mềm không còn seat trống nhưng có seat theo vai **vẫn** phải hiện dòng kho.

### F7. Dự báo có chi phí quyền theo vai (nợ #126)

**Hiện nay.** Dự báo của phòng cố ý bỏ quyền theo vai (`D16-AL`), còn kho **không có** con số dự báo nào: `sharedPoolLines` chỉ cộng các tháng đã kết thúc. Tiền quyền theo vai từ tháng này tới cuối năm không hiện ở đâu.

**Luật.** `sharedPoolLines` ở tổng quan năm thêm trường `roleRightForecast`: tổng chi phí quyền theo vai của các tháng **chưa kết thúc** trong năm, tức từ tháng đang chạy tới tháng cuối của quyền (tối đa tháng 12), mỗi tháng đủ một tháng, theo giá hiện tại của dòng. Tháng đang chạy phải có, vì `roleRight` chỉ gồm tháng đã kết thúc.

- Tháng cuối của quyền theo ngày hết sớm hơn trong hai ngày: ngày kết thúc và ngày dự kiến kết thúc; không có ngày nào ⟹ tháng 12.
- Trường này đứng riêng. **Không** cộng vào `total`, `sharedPoolUnallocated`, `overReserve`, `spendTimingDifference`, phép xét _Chuyển_ (F12) hay ảnh chụp kỳ review.
- Năm khác năm hôm nay: 0. Dòng thiếu giá góp 0.

### F8. Màn review kỳ hiện riêng ba khoản (nợ #125)

**Luật.** Dòng kho của kỳ review hiện riêng _Quyền theo vai_, _Chưa phân bổ_ (F2) và _Tài khoản khẩn cấp_. Tổng không đổi so với cách cộng hiện nay, trừ phần F2 thêm.

Ba khoản phải đi hết đường từ `yearFigures` tới ảnh chụp: `BudgetReviewPoolWatchService.figuresOf` hôm nay dựng lại đối tượng và làm rơi khoản theo vai, khẩn cấp.

**Migration.** `budget_review_periods` thêm **ba** cột `shared_pool_role_right_minor`, `shared_pool_unplaced_minor`, `shared_pool_emergency_minor` (`BIGINT NULL`). Gói khẩn cấp đã kiểm: chưa thêm cột nào vào bảng này. Trigger chặn sửa số đã chốt phải gồm cả cột mới: chép bản hàm **mới nhất** rồi thêm cột. Kỳ đã chốt trước migration giữ `NULL`, API trả `null`, FE hiện _không có số liệu_; **không** điền ngược.

### F9. Cam kết đầu năm giữ thừa (nợ #142)

**Lỗi.** Ngày 01/01 lượt quét tạo cam kết năm mới. Một việc trả tiền (thu hồi, cấp muộn, điều chuyển) hoàn tất từ 01/01 nhưng **trước** khi lượt quét chạy xong: lúc đó chưa có cam kết năm mới để trả ⟹ lượt quét sau đó giữ thừa.

- Thu hồi, cấp muộn: thừa tối đa phần của tháng 1, tới khi tháng 1 được chốt.
- **Điều chuyển hiệu lực 01/01:** thừa cả năm ở phòng cũ, mỗi tháng chốt xong mới nhả một phần. Đây là ca hay gặp nhất, vì điều chuyển thường tính từ đầu năm.

**Luật.** Số **còn giữ cuối cùng** không phụ thuộc thứ tự, cùng ngày, cùng quyền. Số tạo ra và số trả lại ở hai thứ tự có thể khác nhau: lượt quét đã tự cắt cam kết của quyền kết thúc sớm. Áp cho ba loại trên. Chạy hai lần không trả hai lần (`reference` của sổ trả tiền giữ nguyên).

**Cách làm.** **Một** listener sau lượt quét, thay cho listener riêng của đổi gói tại chỗ: gom Request của cả bốn loại (đổi gói tại chỗ, thu hồi, cấp muộn, điều chuyển), khóa cam kết **một** lần theo thứ tự chung, rồi trả bù từng loại. Hai listener khóa hai lần trong cùng giao dịch có thể tạo vòng chờ. Gọi lại đúng các hàm lúc hoàn tất (`afterInPlaceSwitch`, `afterRevocation`, `afterGrant`, `afterTransferEffective`) với **đúng dữ kiện gốc**; điều chuyển dùng ảnh chụp quyền trước khi chuyển đã lưu.

### F10. Vai người quyết của phiên bản do Finance _Chuyển_ tạo (nợ #10)

**Lỗi.** `version-adjustment-creation.service.ts` luôn ghi `decider_role = 'SPENDING_APPROVER'`, kể cả khi Finance quyết lệnh _Chuyển_.

**Luật.** Ghi vai **thật** của người quyết: Finance xác nhận _Chuyển_ ⟹ `FINANCE`; Người duyệt chi duyệt điều chỉnh ⟹ `SPENDING_APPROVER`. Quyền và luật duyệt không đổi.

**Migration.** `budget_version_decisions_role_check` hiện chỉ nhận `SPENDING_APPROVER`, `CONFLICT_SUBSTITUTE`; thêm `FINANCE`. Hàng cũ chỉ sửa khi có **bằng chứng** Finance đã quyết: dòng audit `BUDGET_ADJUSTMENT.TRANSFERRED` khớp lệnh (`budget_adjustments.id`), người quyết và phiên bản tạo ra (`created_version_id`). Không xét vai hiện tại của người đó, vì vai có thể đã đổi. Gồm mọi chiều chuyển tạo được phiên bản, kể cả _từ kho sang phòng_. Thiếu bằng chứng ⟹ giữ nguyên. Bảng này chặn mọi UPDATE bằng trigger ⟹ trong **chính giao dịch migration**: tắt riêng trigger đó, sửa, bật lại. Sau migration, UPDATE và DELETE thường vẫn bị chặn. Đếm số hàng sửa và số hàng thiếu bằng chứng, ghi vào PROGRESS.

## 2. Phần 2

### F11. Hoàn tiền sau Request thất bại (nợ #58, `QĐ-129n`)

Luật có sẵn: `K1`/`K4` ghi **thực chi âm** cho phòng đã chịu, ở tháng Finance xác nhận chứng từ; credit `K2` vào _Chênh lệch hóa đơn kho_ như nay.

Hướng: thêm `invoice_allocations.kind = 'REFUND'` (số âm, trỏ `adjusts_allocation_id` về dòng gốc); lệnh riêng của Finance trên hóa đơn đã ký của Request thất bại, gồm số tiền, ngày chứng từ, tệp. Tổng hoàn ≤ số phòng đã chịu của hóa đơn đó. Cần sửa ba CHECK của bảng và mọi nơi cộng theo `kind`. **Là tính năng mới có màn FE, làm sau demo (`D24-30`).**

### F12. _Chuyển_ kho sang phòng: tính cả tháng đang chạy (nợ #77)

`poolPositionOf` chỉ trừ số kho đã tiêu của tháng đã kết thúc. Ngày 30/11, tiền kho cả tháng 11 chưa bị trừ ⟹ _Chuyển_ được nhiều hơn thật.

**Luật (`D24-26`).** Tiền kho đã dùng = các tháng đã kết thúc (như nay) **+ tháng đang chạy, ước tính đủ tháng**:

`ước tính = Σ dòng thuê bao đang phục vụ: (seat đã mua hôm nay − seat phòng ban đang giữ hôm nay) × giá tháng của dòng`

- _Đang phục vụ_: mọi dòng thuê bao `K2` phục vụ hôm nay, **kể cả dòng chưa ai giữ seat nào**. Danh sách thuê bao của báo cáo tháng không dùng được, vì bỏ sót dòng trống hoàn toàn.
- _Seat phòng đang giữ_: chỉ quyền thường có phòng chịu tiền hôm nay (kể cả tài khoản máy của phòng). Seat theo vai, seat khẩn cấp, seat của người chưa xếp phòng nằm trong phần kho chịu, như ở tháng đã kết thúc.
- Số ở một dòng không âm. Giá lấy cùng hàm `lineMonthPrice` với F1.
- Không chia theo ngày, kể cả ngày 01 của tháng: thà cho chuyển ít hơn, còn hơn kho âm.
- Kỳ của năm **khác** năm hôm nay: không có tháng đang chạy, ước tính = 0.
- Dòng thiếu giá ⟹ góp 0, như cách tính tháng đã kết thúc.
- Chỉ đổi phép kiểm của _Chuyển_ từ kho (`poolPositionOf`). Báo cáo, dòng kho và đèn ngân sách không đổi.
- 422 `BUDGET_ADJUSTMENT.OVER_POOL_REMAINING`: `poolSpent` giữ nghĩa cũ (các tháng đã kết thúc), `poolRemaining` đã trừ phần ước tính, thêm `runningMonthEstimate`. Áp ở cả hai bước: xin mã xác nhận và thực hiện chuyển.

### F13. Đổi Cost Center giữa năm (nợ #87)

**Không làm** (`D24-32`, `QĐ-153`): giữ phép chặn `409 COST_CENTER.IN_USE` hiện có, đóng nợ.

### F14. Chốt lại phần năm nay và năm sau khi cấp trễ (nợ #132, `QĐ-116ah`, `D24-27`, `D25-37` điểm 1, `D25-41`)

**Hiện nay.** Không có mã nào chốt lại. Cấp trễ `K2` chỉ **trả** phần ngày trước khi cấp (`lateGrantBreakdown`); phần năm sau vẫn là số lưu lúc duyệt.

*Ví dụ:* Request 3 tháng, định giá từ 01/11: tháng 11, 12, 01. Tới 10/12 mới cấp ⟹ quyền chạy tới 09/03. Hệ thống trả phần tháng 11, nhưng năm sau vẫn chỉ giữ 1 tháng ⟹ thiếu 1 tháng đã được duyệt.

**Luật.** Số tháng năm sau của một seat là **số tính ra**, không phải số lưu thêm. Tính cho từng seat, từ dữ kiện đã có trên Request và trên quyền:

| Ký hiệu | Nghĩa |
| --- | --- |
| `T` | số tháng đã duyệt của seat: năm duyệt + năm sau. Request đơn: `amountMonths` + số năm sau ÷ giá tháng. Request nhóm: **cả hai năm** lấy từ dòng `access_request_line_amounts` của đúng người, ÷ giá tháng |
| `L` | phần năm sau đã lưu lúc duyệt, đổi ra tháng (chưa lưu ⟹ 0) |
| `N` | số tháng lịch của năm duyệt kể từ tháng **hoàn tất cấp** (`license_assignments.granted_on`); chưa cấp trong năm duyệt ⟹ 0 |
| `S` | số tháng lịch của năm sau, từ tháng 1 tới tháng của **ngày cuối đã ghi** trên quyền (`expected_end_date`) |

`số tháng năm sau = max(0, min(T − N, S))`; tiền = số tháng × giá tháng đã duyệt.

- Một tháng lịch được tính khi quyền còn ít nhất một ngày trong tháng đó.
- Bình thường số này bằng hoặc lớn hơn `L`. Nhỏ hơn `L` chỉ khi hợp đồng bị rút ngắn trước lúc cấp: quyền không chạy tới tháng đó nên không giữ tiền.
- Giữ các tháng **đầu** của năm sau, mỗi tháng một giá tháng đã duyệt. Giá ngày 01/01 không tham gia, kể cả khi lúc duyệt không có số năm sau.
- Áp cho **mọi** seat thuộc phạm vi, cấp trễ hay không. Kết quả 0 ⟹ không có cam kết năm sau, dù quyền lấn sang vài ngày đầu tháng 1; vài ngày đó là thực chi ngoài cam kết.
- Tổng số **tháng** hai năm không vượt số đã duyệt. Không duyệt lại, không kiểm ngân sách lại.
- Tối đa 12 tháng cho năm sau. Tháng thứ 13 của Request 12 tháng cấp giữa tháng là vài ngày của năm sau nữa, không giữ tiền.
- Những ngày trước ngày cấp **trong** tháng cấp vẫn trả như nay (`QĐ-116ac`), không cộng sang năm sau.

**Seat chưa cấp xong tới 01/01.** `N = 0`, nên lượt 01/01 giữ luôn **đủ `T` tháng**: năm cũ không dùng tháng nào. Chưa có ngày cuối thì `S` tính theo ngày hết hợp đồng lao động của người dùng, không có thì 12. Nhờ vậy khi cấp trong tháng 1 không phải sửa cam kết: cấp trước hay sau lượt quét đều ra cùng số.

- **Mốc của phần giữ là lúc lượt quét đọc Request.** Hợp đồng đổi ngày hết sau mốc đó thì không sửa cam kết: giữ dư được trả khi chốt tháng, giữ thiếu là thực chi ngoài cam kết.
- **Cam kết năm cũ** của Request chưa cấp không trả ngay ở 01/01. Lượt chốt tháng 12 và lượt dọn năm cũ đang có sẽ trả hết. Từ 01/01 tới lúc đó hai năm cùng giữ tiền, mỗi năm trừ vào ngân sách của mình.

**Trước 01/01**, seat chưa cấp vẫn đọc theo số đã lưu, vì chưa biết ngày cấp.

**Áp cho** Request cấp mới của một người hoặc của nhóm, `K2` hoặc `K1` **trả tháng**, có số tháng, giá theo tháng bằng đồng, năm duyệt liền trước năm đang tính. **Không áp cho** _dùng tới cuối năm_ (`term_until_year_end`), `K1` cam kết 12 tháng, `K4`, tài khoản máy, Request tiếp tục, Request đã ghi sẵn ngày kết thúc. Chỉ xét người **đã được duyệt chi**. Không có dòng năm sau ⟹ `L = 0`, không phải thiếu căn cứ. Có **một** người thiếu căn cứ (không có dòng năm duyệt, tiền không chia hết cho giá tháng, tiền ngoại tệ) ⟹ **cả Request** giữ cách tính cũ và một dòng `warn`; không trộn hai cách trong một cam kết.

**Riêng `K1` trả tháng (`D25-41`).** Mỗi tháng của `K1` bắt đầu đúng ngày cấp (cấp 10/12 thì các tháng bắt đầu 10/12, 10/01, 10/02), nên `T`, `N`, `S` đếm theo **ngày bắt đầu tháng**, như lúc định giá, không đếm tháng lịch.

- Tháng của năm duyệt đã có hóa đơn được ký (`CONFIRMED`) trước khi hoàn tất cấp cũng là tháng đã dùng. `N` của `K1` = số tháng của quyền bắt đầu trong năm duyệt + số tháng dịch vụ của năm duyệt đã có hóa đơn ký mà **trước tháng hoàn tất cấp**. Chưa cấp, hoặc cấp sang năm sau ⟹ `N` = số tháng dịch vụ của năm duyệt đã có hóa đơn ký. Hóa đơn ký sau lúc tính là thực chi, không tính lại.
- Phần cam kết **năm duyệt** không còn dùng tới được trả **lúc hoàn tất cấp**: (số tháng năm duyệt đã giữ − `N`) × giá tháng đã duyệt, không âm, kẹp theo phần còn giữ. Cấp sang năm sau mà chưa có hóa đơn nào ⟹ trả hết phần năm duyệt. `K1` không có lượt dọn năm cũ như `K2` nên phải trả ở bước này.
- Cấp trễ mà cả kỳ vẫn nằm trong năm duyệt ⟹ không trả gì, vì số tháng dùng không đổi.
- Không trả ngày lẻ trong tháng cấp, vì `K1` trả tiền theo tháng.
- `K1` luôn là Request một người: Request nhóm chỉ nhận `K2`.

**Lưu.** Không sửa số đã duyệt trên Request hay dòng tiền từng người (có trigger cấm), không đổi `budget_commitments`. Khi lượt 01/01 tạo cam kết, trong cùng giao dịch ghi bảng chỉ ghi thêm `year_start_seat_holds`: mỗi người một dòng gồm Request, năm, người hưởng, số tháng, giá tháng, số tháng tăng so với `L` (không âm), ngày cấp (trống khi chưa cấp). Đây là căn cứ **bất biến** của phần đã giữ cho từng người; sau 01/01 mọi phép trả tiền đọc bảng này, không tính lại. Nhờ vậy đổi hợp đồng sau lượt quét không làm người này được trả tiền của người kia.

**Trả tiền theo đúng người trong nhóm.** Một Request nhóm có một cam kết chung, nhưng mỗi người giữ số tháng khác nhau. Ví dụ A giữ tháng 1 và 2, B chỉ giữ tháng 1.

- Trả vì cấp trễ, thu hồi, điều chuyển, đổi gói: chỉ trả trong những tháng **chính người đó** giữ theo `year_start_seat_holds`. Cam kết của năm duyệt trả như nay. Thu hồi B không được trả tháng 2 của A.
- Hệ thống hủy phần của một người, hoặc cấp thất bại, sau 01/01: trả luôn phần năm sau của người đó, kẹp theo số còn giữ của từng tháng. Hiện nay phần này nằm lại tới khi chốt từng tháng.
- Thực chi từng tháng vẫn trừ vào phần chung của tháng như nay.

**Mọi nơi đọc số năm sau dùng chung một phép tính:** lượt 01/01 và bản chạy thử của nó (danh sách chuyển năm, ngân sách năm sau, sàn phiên bản, BM-12); phần năm sau của seat đang chạy ở tổng quan ngân sách; tháng ranh giới của Request tiếp tục; màn chi phí Request. Màn chi phí: khi số tháng năm sau **lớn hơn** `L` thì năm sau theo số mới, năm nay = tổng − năm sau; còn lại hiện số đã duyệt. Màn kiểm ngân sách của Người duyệt chi không sửa mã: phần của Request đã duyệt lấy từ bản chạy thử nên tự theo số mới; Request không có phần năm sau lúc duyệt vẫn không hiện mục này.

**Finance nhìn thấy.** `GET /budget-cycles/{year}/carried-over` thêm mảng `lateGrantCarries`, mỗi dòng là một seat **đang được giữ** có số tháng năm sau lớn hơn `L`: Request, người hưởng, số tháng tăng, số tiền tăng, ngày cấp (`null` khi chưa cấp). Đã có cam kết năm mới: đọc `year_start_seat_holds`, Cost Center lấy ở cam kết. Chưa có: lấy các seat mà bản chạy thử tính tiền, cùng Cost Center của nó; người đã bị thu hồi trước 01/01 không có dòng. Mỗi Request chỉ lấy **một** nguồn: đã có bảng thì bỏ hẳn kết quả chạy thử của Request đó. Lọc theo Cost Center đang hỏi, sau phép kiểm quyền của route; tính riêng, **không** vào `items`, phân trang, `totals`, sàn phiên bản hay BM-12. Còn hiện sau khi cam kết năm mới đã tạo.

**Ngoài phạm vi.** Cấp trễ thêm từ tháng 2 trở đi là cấp trễ **trong cùng một năm**: theo luật đang có của mọi Request (trả các tháng trước ngày cấp, không cộng tháng cuối).

## 3. Ví dụ nghiệp vụ

| Mã | Cho | Khi | Thì | Test |
| --- | --- | --- | --- | --- |
| VD-F1 | Figma 300.000 đ tháng 10, 360.000 đ từ tháng 11; Lan giữ cả tháng 10 nhưng tháng 10 **chưa có dòng** seat-tháng của Lan | Tính tháng 10 vào 05/12 | Phòng của Lan: 300.000 đ | integration |
| VD-F1b | Như VD-F1, dòng 2 seat, 1 trống | Tính tháng 10 vào 05/12 | Phòng 300.000 + kho 300.000 = 600.000 đ đã mua | integration |
| VD-F1c | Lan đã có dòng tháng 10 ghi giá 290.000 đ | Tính lại tháng 10 | Vẫn 290.000 đ | unit |
| VD-F2 | Seat 310.000 đ; người giữ có 10 ngày tháng 10 không thuộc phòng nào; tháng đã chốt | Đọc dòng kho tháng 10 | Phòng 210.000; _Chưa phân bổ_ 100.000; seat trống 0 | integration |
| VD-F2b | Như VD-F2 nhưng tháng chưa chốt | Đọc dòng kho tháng 10 | _Chưa phân bổ_ 0 | unit |
| VD-F2c | Seat theo vai, người giữ không thuộc phòng nào, tháng đã chốt | Đọc dòng kho tháng 10 | Nằm ở _Quyền theo vai_, _Chưa phân bổ_ 0 | integration |
| VD-F2d | Một seat hai người giữ nối nhau trong tháng 10: Lan 01 → 15 thuộc phòng KD, Minh 16 → 31 không thuộc phòng nào; giá 310.000 đ | Đọc dòng kho; đọc `GET /seat-month-charges` | KD 150.000; _Chưa phân bổ_ 160.000; trống 0; cả hai API có trường `unplaced` | integration |
| VD-F2e | Một dòng 310.016 đ/tháng; hai quyền thường, mỗi quyền có đúng 1 ngày tháng 10 không thuộc phòng nào; tháng đã chốt | Đọc dòng kho tháng 10 | _Chưa phân bổ_ 20.002 đ (10.001 đ mỗi quyền; gộp rồi mới làm tròn sẽ ra 20.001 đ) | unit |
| VD-F3 | Thuê bao năm gia hạn từ 01/12, IT ghi 15/12; chưa nộp hóa đơn | Đọc danh sách thiếu hóa đơn 16/12 | Có khoản 01/12 của kỳ mới | integration |
| VD-F3b | Thuê bao **khai mới** ngày 15/12, bắt đầu 01/06, trả tháng | Đọc danh sách thiếu hóa đơn 16/12 | Không nhắc khoản từ 01/06 tới 01/12 | unit |
| VD-F3c | Thuê bao tháng, lịch neo ngày 01, không hoãn hóa đơn, thiếu hóa đơn khoản 01/10 và 01/11; ngày 01/12 ghi gia hạn sang kỳ mới từ 01/12 | Đọc danh sách ngày 01/12; đọc lại sau hạn nộp của khoản 01/12 (10/12 với lịch làm việc của bộ dữ liệu thử) | 01/12: đúng hai khoản 01/10, 01/11, cả hai của `subscriptionId` cũ. 10/12: thêm khoản 01/12, của `subscriptionId` mới; kỳ cũ không có khoản 01/12 | integration |
| VD-F3d | Kỳ cũ trả tháng, tự gia hạn, còn một dòng **chưa đóng**; kỳ kế bắt đầu 01/12 | Dựng lịch trả tiền của kỳ cũ tới 10/12 | Khoản cuối là 01/11 | unit |
| VD-F4 | Ba cam kết: `HELD` 200.000 của Request `COMPLETED`; `HELD` của Request đang chờ cấp; `RELEASED` của Request đã kết thúc | `releasable=true`; rồi kèm `state=RELEASED` | Một dòng 200.000, tổng số dòng 1, lệnh trả trên dòng đó thành công; 422 | integration + http |
| VD-F4b | Dữ liệu của VD-F4 | `releasable=false&state=RELEASED` | 200, đúng một dòng `RELEASED`, như khi không gửi `releasable` | http |
| VD-F5 | Ba phòng, một phòng không có Cost Center; hai phòng kia đã duyệt; kỳ năm nay đã khóa, không có phiên bản đang duyệt | Sửa dự phòng kho | 409 `BUDGET_CYCLE.LOCKED` như khi mọi phòng đã duyệt | integration |
| VD-F5b | Danh sách phòng có Cost Center rỗng | Xét _mọi phòng đã duyệt_ của năm nay | `false` | unit |
| VD-F5c | Có kỳ 2026 và 2027. Phòng A có `Unit` và phiên bản duyệt năm 2026; phòng B có `Unit`, chưa có phiên bản nào, hiệu lực từ 01/01/2027 | `approvedYearsOf` với **cả hai** kỳ | Có 2026, không có 2027 | integration |
| VD-F6 | Claude 5 seat: 3 của phòng KD, 1 theo vai của người thuộc phòng KD, 1 trống; ca hai: 4 seat, không còn seat trống | Đọc số cơ sở 2027 | KD 3; theo vai 1; trống 1. Ca hai: dòng kho của Claude vẫn hiện, theo vai 1, trống 0 | integration |
| VD-F7 | Một seat theo vai 500.000 đ/tháng, dự kiến kết thúc 31/12; hôm nay 15/10 | Đọc tổng quan năm | `roleRightForecast` 1.500.000 đ (tháng 10, 11, 12); `total` không đổi | integration |
| VD-F8 | Quý 3 có theo vai 500.000, chưa phân bổ 100.000, khẩn cấp 200.000, các khoản kho khác 0 | Chốt kỳ tháng 9 sau 30/09 rồi đọc lại | Ba khoản hiện riêng đúng số, tổng 800.000; sửa thẳng từng cột mới trong DB bị từ chối | integration |
| VD-F8b | Kỳ đã chốt trước migration | Đọc | Ba khoản `null`, tổng như cũ | integration |
| VD-F9 | Quyền `K2` 12 tháng duyệt và cấp xong 15/12/2026, hết 14/12/2027, giá 100.000 đ/tháng lúc duyệt và ngày 01/01 (năm sau giữ 12 tháng) | Thu hồi hoàn tất 02/01, trước rồi sau lượt quét | Cả hai thứ tự còn giữ đúng **3.226 đ** (một ngày 01/01) | integration |
| VD-F9b | Như VD-F9, thu hồi hoàn tất **sau** khi lượt quét tạo cam kết của Request đó nhưng trước khi lượt quét kết thúc | Lượt quét kết thúc, listener chạy; gọi thẳng listener lần nữa | Đúng một dòng trả, `reference` là của tác vụ thu hồi; còn 3.226 đ | integration |
| VD-F9c | Request `K2` 12 tháng duyệt 01/12/2026, 100.000 đ/tháng, hoàn tất cấp 02/01/2027 | Trước rồi sau lượt quét | Cam kết 2027 có nguồn `YEAR_START`; cả hai thứ tự còn giữ 1.196.774 đ | integration |
| VD-F9d | Điều chuyển hiệu lực 01/01, áp trước rồi sau lượt quét | Lượt quét chạy | Cả hai: phòng cũ còn giữ 0 đ cho quyền đó | integration |
| VD-F9e | Ba Request R1 < R2 < R3: R1 là quyền nguồn của một lần đổi gói tại chỗ, R3 là Request cấp quyền thay, R2 có một thu hồi độc lập. Kết nối thứ hai khóa cam kết R1, chờ điểm đồng bộ, rồi xin khóa R2 | Listener chạy song song | Listener xin khóa **một** lần cho cả ba, theo thứ tự mã, trước mọi bước trả; không `40P01`; mỗi việc trả đúng một lần | hai kết nối |
| VD-F10 | Finance xác nhận _Chuyển_ sang phòng chưa có ngân sách | Đọc phiên bản vừa tạo | `decider_role = FINANCE` | integration |
| VD-F10b | Hàng cũ ghi `SPENDING_APPROVER` do Finance xác nhận _từ kho sang phòng_, có dòng audit; người đó nay không còn vai Finance. Một hàng khác không có dòng audit | Chạy migration | Hàng đầu thành `FINANCE`; hàng sau giữ nguyên; UPDATE thường vẫn bị chặn | integration |
| VD-F12 | Quỹ kho còn 1.000.000 đ sau các tháng đã xong; hôm nay 30/11; Figma 5 seat, phòng giữ 3, giá 300.000 đ | _Chuyển_ 500.000 đ từ kho | Từ chối: còn 400.000 đ (đã trừ 600.000 đ của tháng 11) | integration |
| VD-F12b | Như VD-F12 nhưng hôm nay 01/11 và kho còn 1.000.000 đ sau các tháng tới hết 10; hai ca trên hai bộ dữ liệu riêng | Xin mã chuyển 400.001 đ; xin mã rồi chuyển 400.000 đ | 422 ngay lúc xin mã, `runningMonthEstimate` 600.000, `poolRemaining` 400.000; ca kia thành công | integration |
| VD-F12c | Kỳ 2027, hôm nay 30/11/2026 | _Chuyển_ từ kho năm 2027 | Không trừ tháng đang chạy | unit |
| VD-F12d | Thuê bao 5 seat 300.000 đ, chưa ai giữ, chưa có báo cáo tháng nào | _Chuyển_ từ kho | Ước tính trừ 1.500.000 đ | integration |
| VD-F14 | Request `K2` 3 tháng, 300.000 đ/tháng, duyệt và định giá 01/11/2026 (tháng 11, 12, 01). Quyền tạo ngày 10/12, hoàn tất cấp 10/12, ngày cuối đã ghi 09/03/2027 | Hoàn tất cấp; đọc danh sách chuyển năm 2027 và màn chi phí; chạy lượt 01/01 | Cam kết 2026 trả 387.097 đ (tháng 11 và 9 ngày tháng 12), còn giữ 212.903 đ. Năm sau đọc ra **600.000 đ** ở cả hai nơi; màn chi phí 300.000 + 600.000. Một dòng `lateGrantCarries`: 1 tháng, 300.000 đ. Cam kết 2027 là 600.000 đ, tháng 1 và 2 mỗi tháng 300.000 đ | integration |
| VD-F14b | Như VD-F14 nhưng hợp đồng hết 31/01/2027: ngày cuối đã ghi 31/01 | Hoàn tất cấp | Năm sau vẫn 300.000 đ; `lateGrantCarries` rỗng | integration |
| VD-F14c | Request như VD-F14. Quyền tạo và hoàn tất cấp 05/01/2027, ngày cuối đã ghi 04/04. Giá gói từ 01/01 là 350.000 đ | (a) cấp **sau** khi lượt 01/01 tạo cam kết; (b) cấp **trước** lượt 01/01; (c) cấp giữa hai batch, sau batch chứa Request này | Cả ba: cam kết 2027 tạo ra 900.000 đ, tháng 1, 2, 3 mỗi tháng 300.000 đ; trả 38.710 đ cho 4 ngày đầu; còn giữ **861.290 đ**; seat-tháng 2 trừ vào cam kết. Sau khi chốt tháng 12 và dọn năm cũ, cam kết 2026 còn 0 đ | integration |
| VD-F14d | Request nhóm hai người A, B, định giá như VD-F14. B cấp xong 05/11/2026, ngày cuối 04/02. A cấp xong 10/12, ngày cuối 09/03 | Đọc danh sách chuyển năm; chạy lượt 01/01 | A 600.000, B 300.000, Request 900.000 đ; `lateGrantCarries` chỉ có A | integration |
| VD-F14e | Request 2 tháng định giá từ 01/11 (tháng 11, 12), 300.000 đ. Cấp xong 10/12, ngày cuối 09/02. Giá gói từ 01/01 là 350.000 đ | Chạy lượt 01/01 | Cam kết 2027 là 300.000 đ (tháng 1), không phải 700.000 đ | integration |
| VD-F14f | Như VD-F14e nhưng tới 01/01 chưa cấp; cấp xong 05/01, ngày cuối 04/03 | Chạy lượt 01/01 rồi hoàn tất cấp | Cam kết 2027 là 600.000 đ (tháng 1, 2), trả 38.710 đ, còn 561.290 đ | integration |
| VD-F14g | Request _dùng tới cuối năm_ duyệt 01/11, cấp xong 10/12, ngày cuối 31/12 | Chạy lượt 01/01 | Không có cam kết 2027; `lateGrantCarries` rỗng | integration |
| VD-F14h | Request nhóm: hợp đồng của A lúc duyệt hết 31/12 (A được duyệt 2 tháng), của B không giới hạn (3 tháng). Hợp đồng A gia hạn trước khi cấp. Cả hai cấp xong 10/12, ngày cuối 09/03 | Tính số năm sau | A 1 tháng (2 − 1), không phải 2; B 2 tháng | unit |
| VD-F14i | Request như VD-F14, tới 01/01 chưa cấp, hợp đồng hết 31/01/2027 | Chạy lượt 01/01; và đọc danh sách chuyển năm ngày 20/12 của Request như VD-F14 không giới hạn hợp đồng | Giữ 300.000 đ, không phải 900.000; ngày 20/12 đọc 300.000 đ vì chưa cấp | integration |
| VD-F14k | (a) Quyền của VD-F14e, năm sau giữ tháng 1, hết 09/02. (b) Request 3 tháng duyệt và cấp xong 10/11 (tháng 11 tới tháng 2), hết 09/02, năm sau giữ tháng 1 và 2 | Gửi Request tiếp tục 2 tháng từ 10/02 | (a) tính tiền từ tháng 2; (b) tính tiền từ tháng 3, vì tháng 2 đã giữ | integration |
| VD-F14l | Request 2 tháng định giá từ 01/11 (tháng 11, 12), cấp xong 05/11, ngày cuối 04/01 | Chạy lượt 01/01 | Không có cam kết 2027 | integration |
| VD-F14m | Request 3 tháng duyệt 15/11 (tháng 11 tới tháng 2: `T = 4`, `L = 2`), cấp xong 10/12, ngày cuối 09/03 | Chạy lượt 01/01 | 900.000 đ, tháng 1 tới 3 | integration |
| VD-F14n | Request 2 tháng duyệt 01/11, quyền **tạo** 01/12 (ngày cuối đã ghi 31/01), hoàn tất cấp 05/01 | Lượt 01/01 rồi hoàn tất cấp | Giữ 300.000 đ, trả 38.710 đ, còn 261.290 đ | integration |
| VD-F14o | Nhóm của VD-F14d sau lượt 01/01: A giữ tháng 1, 2; B giữ tháng 1 (quyền B hết 04/02) | Thu hồi B hoàn tất 15/01 | Trả phần còn lại tháng 1 của B từ 15/01: 164.516 đ; tháng 2 của A còn nguyên 300.000 đ | integration |
| VD-F14p | Nhóm hai người như VD-F14, tới 01/01 chưa cấp ai: cam kết 2027 là 1.800.000 đ | Ngày 05/01 một người nghỉ việc, hệ thống hủy đúng dòng của người đó; chạy hai ca: cam kết 2026 còn giữ, và cam kết 2026 đã trả hết | Cả hai ca: cam kết 2027 còn 900.000 đ, mỗi tháng 1, 2, 3 còn 300.000 đ | integration |
| VD-F14q | Nhóm có một người mà dòng tiền không chia hết cho giá tháng | Chạy lượt 01/01 | Cả Request tính theo cách cũ, có một dòng `warn` | unit |
| VD-F14r | Nhóm A, B sau lượt 01/01, chưa cấp ai: hợp đồng A hết 31/01 nên A giữ tháng 1, B giữ tháng 1 tới 3. Sau đó hợp đồng A gia hạn; A cấp 05/01, thu hồi 15/01 | Hoàn tất thu hồi A | Chỉ trả trong tháng 1; tháng 2, 3 của B còn nguyên 300.000 đ mỗi tháng | integration |
| VD-F14s | Request 3 tháng duyệt 15/11 (`L = 2`), hợp đồng rút còn 31/01 trước khi cấp; cấp xong 10/12, ngày cuối 31/01 | Chạy lượt 01/01 | Cam kết 2027 là 300.000 đ, đúng một dòng tháng 1; bảng phần giữ ghi 1 tháng, tăng 0 | integration |
| VD-F14t | Nhóm A, B như VD-F14d nhưng A bị thu hồi xong 20/12 | Đọc danh sách chuyển năm ngày 25/12 và sau lượt 01/01 | `lateGrantCarries` rỗng ở cả hai lần | integration |
| VD-F14u | Request 2 tháng duyệt 15/10 (tháng 10, 11, 12: `T = 3`, `L = 0`), tới 01/01 chưa cấp | Chạy lượt 01/01 | 900.000 đ, tháng 1, 2, 3 mỗi tháng 300.000 đ | integration |
| VD-F14v | Nhóm A giữ tháng 1, B giữ tháng 1 tới 3. Thu hồi A bắt đầu trước, lượt quét ghi xong rồi thu hồi A mới khóa được cam kết | Hai kết nối, có điểm đồng bộ | Chỉ trả trong tháng 1; tháng 2, 3 của B còn nguyên | hai kết nối |
| VD-F14w | Request `K1` tháng, 3 tháng, 500.000 đ/tháng, duyệt 01/11 (tháng 11, 12, 01): cam kết 2026 là 1.000.000 đ, năm sau lưu 500.000 đ. Cấp xong 10/12, ngày cuối 09/03 | Hoàn tất cấp; chạy lượt 01/01 | Cam kết 2026 trả 500.000, còn 500.000 đ; cam kết 2027 là 1.000.000 đ | integration |
| VD-F14x | Như VD-F14w nhưng tới 01/01 chưa cấp; cấp xong 05/01, ngày cuối 04/04; giá gói từ 01/01 là 650.000 đ | Lượt 01/01 rồi hoàn tất cấp; và thứ tự ngược lại | Cả hai: cam kết 2027 là 1.500.000 đ, không trả gì; cam kết 2026 còn 0 đ | integration |
| VD-F14y | Request `K1` 3 tháng duyệt 01/03, cấp xong 20/04, ngày cuối 19/07 | Hoàn tất cấp | Không trả gì, còn giữ đủ 1.500.000 đ | unit |
| VD-F14z | Request `K1` như VD-F14w, tới 01/01 chưa cấp (cam kết 2027 là 1.500.000 đ); cấp xong 20/02/2027, ngày cuối 19/05; chưa có hóa đơn | Hoàn tất thu hồi, hủy gia hạn, đã trả tới 19/03 | Trả 693.548 đ, còn giữ 806.452 đ | integration |
| VD-F14z2 | `K1` như VD-F14w, cấp xong 10/12; 15/12 hoàn tất thu hồi, hủy gia hạn, đã trả và dùng tới 09/01/2027 | Chạy lượt 01/01 | Không có cam kết 2027 | integration |
| VD-F14z3 | `K1` như VD-F14w; quyền tạo 28/12, hóa đơn tháng 12 là 500.000 đ đã ký ngày 30/12; hoàn tất cấp 05/01, ngày cuối 27/03 | Lượt 01/01 rồi hoàn tất cấp | Cam kết 2027 là 1.000.000 đ; cam kết 2026: đã chi 500.000, trả 500.000, còn 0 đ | integration |

| Mã | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-F1 | Dùng lại `line.monthlyUnitPriceMinor` / bỏ luật giữ giá đã ghi | VD-F1 / VD-F1c |
| MUT-F2 | Không bỏ quyền theo vai / tính trên tổng quyền thay vì từng quyền | VD-F2c / VD-F2e |
| MUT-F2b | Bỏ điều kiện tháng đã chốt | VD-F2b |
| MUT-F3 | `notBefore = startDate` cho mọi kỳ / vẫn loại kỳ đã có kỳ kế / không dừng ở ngày kỳ kế bắt đầu | VD-F3b / VD-F3c / VD-F3d |
| MUT-F4 | Bỏ điều kiện Request đã kết thúc | VD-F4 |
| MUT-F5 | Vẫn đòi mọi phòng có Cost Center / danh sách rỗng là đã duyệt / bỏ lọc phòng theo năm | VD-F5 / VD-F5b / VD-F5c |
| MUT-F6 | Không tách `role_right` | VD-F6 |
| MUT-F6b | Tính seat theo vai là seat trống | VD-F6 |
| MUT-F7 | Bỏ tháng đang chạy / cộng vào `total` | VD-F7 / VD-F7 |
| MUT-F8 | Bỏ một trong ba cột khỏi trigger / làm rơi một khoản ở `figuresOf` | VD-F8 / VD-F8 |
| MUT-F9 | Bỏ listener / bỏ loại điều chuyển / khóa từng loại một | VD-F9 / VD-F9d / VD-F9e |
| MUT-F9b | Đổi `reference` khi trả bù | VD-F9b |
| MUT-F10 | Ghi cứng `SPENDING_APPROVER` | VD-F10 |
| MUT-F10b | Sửa hàng cũ theo vai hiện tại của người quyết | VD-F10b |
| MUT-F12 | Bỏ phần tháng đang chạy / chia theo ngày / chỉ lấy thuê bao có người giữ | VD-F12 / VD-F12b / VD-F12d |
| MUT-F14 | Bỏ `N` / bỏ `min` với `S` / không coi seat chưa cấp là `N = 0` / dùng giá ngày 01/01 | VD-F14 / VD-F14b / VD-F14c (a) / VD-F14e, VD-F14l |
| MUT-F14b | Lấy `amountMonths` của Request nhóm cho từng người / bỏ ngày hết hợp đồng khi chưa cấp / áp trước 01/01 cho seat chưa cấp / đếm _dùng tới cuối năm_ | VD-F14h / VD-F14i / VD-F14i / VD-F14g |
| MUT-F14c | Bỏ phép tính chung ở tháng ranh giới của Request tiếp tục / ở màn chi phí / cộng `lateGrantCarries` vào `totals` | VD-F14k / VD-F14 / VD-F14 |
| MUT-F14d | Bỏ giới hạn theo tháng của chính người đó / bỏ phần năm sau khi rút một người / trộn hai cách tính trong một Request | VD-F14o / VD-F14p / VD-F14q |
| MUT-F14e | Tính lại phần đã giữ sau 01/01 thay vì đọc bảng / coi thiếu dòng năm sau là thiếu căn cứ | VD-F14r / VD-F14h |
| MUT-F14f | Đọc phần giữ trước khi khóa cam kết / dựng hạn từ số tháng xin / gửi khoản năm cũ đã trả hết | VD-F14v / VD-F14u / VD-F14p |
| MUT-F14g | `K1` đếm theo tháng lịch / không trả phần năm duyệt / giới hạn thu hồi bằng số tháng thay vì tháng cuối / bỏ qua hóa đơn đã ký | VD-F14z2 / VD-F14x / VD-F14z / VD-F14z3 |

## 4. Dòng đóng sau khi kiểm

| Nợ | Căn cứ | Việc còn lại |
| --- | --- | --- |
| #17 | `GET /budget-cycles/{year}/carried-over` đã trả từng khoản và cho vai Trưởng phòng đọc | Test: trưởng phòng đọc phòng mình 200; phòng khác 403 `BUDGET.NOT_YOUR_COST_CENTER`; thiếu `costCenterId` 422. Đủ thì đóng |
| #18 | Chú thích _giá hôm nay_ không còn trong `budgets.extension-points.ts` | Đóng |
| #14 | Chỉ xảy ra khi thuê bao thiếu ngày hoặc chu kỳ trong khi dòng có giá; khai mới không cho | Đếm trên VPS (chỉ đọc). 0 dòng ⟹ đóng, và lát E2 chặn bằng CHECK. Có dòng ⟹ báo Owner |

## 5. Câu mở cho Owner

Không có câu chặn việc giao code. Trạng thái F11, F13 ở mục 0.

## 6. Lịch sử

| Bản | Ngày | Thay đổi |
| --- | --- | --- |
| 0.11 | 25/12 | Theo lượt xác nhận phần `K1` (báo cáo 14): tháng đã có hóa đơn ký là tháng đã dùng; tháng cuối khi thu hồi; quyền đóng sớm; thêm VD-F14z2, F14z3 |
| 0.10 | 25/12 | `D25-41`: F14 áp cả `K1` trả tháng, đếm theo ngày bắt đầu tháng, trả phần năm duyệt lúc cấp; thêm VD-F14w → F14z |
| 0.9 | 25/12 | Theo readiness lượt ba (báo cáo 11): không âm, một tập tháng cho cả tiền, dòng tháng và bảng phần giữ; đọc phần giữ sau khi khóa; khóa ngoại không chạm bảng nhân viên; thêm VD-F14u, F14v |
| 0.8 | 25/12 | Theo readiness lượt hai (báo cáo 09): bỏ vế `max(L, …)`; bảng `year_start_seat_holds` làm căn cứ bất biến của phần đã giữ; thêm VD-F14r → F14t, dựng lại VD-F9e, F14p |
| 0.7 | 25/12 | Theo readiness bản 0.6 (báo cáo 07): trả tiền theo tháng của đúng người trong nhóm, mốc của phần giữ, cam kết năm cũ, Cost Center của `lateGrantCarries`; thêm VD-F3d, F14m → F14q; dựng lại dữ kiện F5c, F9, F9c, F9e |
| 0.6 | 25/12 | Theo EGM bản 0.5 (báo cáo 06). F14 bỏ bảng mới và phép tăng cam kết: số năm sau **tính ra** từ ngày cấp thật, lượt 01/01 giữ đủ tháng cho seat chưa cấp. Thêm VD-F2e, F4b, F5c, F10b, F14h → F14l; F10 sửa hàng cũ theo audit; xếp lại bảng ví dụ |
| 0.5 | 25/12 | Theo EGM bản 0.4 (báo cáo 05): viết lại F14 bằng bảng chỉ ghi thêm và phép tăng cam kết; F9 một listener chung; F3 thêm kỳ cũ; F7 có trường đích và gồm tháng đang chạy; F2 tính theo từng quyền; F5 bỏ phần đã đúng |
| 0.4 | 25/12 | `D25-37`; F8 chốt ba cột; mã đối chiếu mới |
| 0.3 | 24/12 | F14: thêm luật cấp sang năm sau |
| 0.2 | 24/12 | `D24-25` → `D24-27`, `D24-30`: chốt F2, viết luật F12, F14; F11 dời sau demo |
| 0.1 | 24/12 | Bản đầu |
