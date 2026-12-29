# SPEC Đợt 6 lát I — kho, workspace, số liệu dùng

- **Bản:** 0.8 (27/12/2026): **chỉ I6 đổi** (`D27-5`), I1 → I5 và I7 giữ nguyên bản 0.7. Bản 0.7 (25/12/2026), theo EGM hai lượt và readiness ([tổng hợp](egm/00-TONG-HOP.md)). **Chưa giao code.** Owner đã duyệt thiết kế (`D25-37` điểm 7, 8; `D25-40`). Mã đối chiếu: `origin/dev` `f40d30661`, đọc tĩnh. PLAN: [PLAN-D6-I](PLAN-D6-I.md).
- **Quyết định:** `D24-5`, `D24-12`, `D24-14`, `D24-15`, `D24-20`, `D27-5` (thay `D24-35`), `D24-41`, `D24-47`, `D25-19`, `D25-37` (7, 8), `D25-40`. Đã đóng: #23 (`D24-13`).
- Kiểu cấp: `K1` gói cá nhân, `K2` seat trong thuê bao chung, `K4` khóa bản quyền theo lô.
- **Bắt đầu khi:** theo [PLAN-D6](PLAN-D6.md) mục 1a. I4 chỉ lên `dev` sau khi bản Tool Đợt 5 đã phát hành.

## I1. Cấp seat đúng workspace (nợ #20, #21)

**Lỗi.** IT không chỉ định thuê bao thì `choosePoolLine` chọn trong dòng của **mọi** workspace: ưu tiên dòng còn trống, rồi dòng tạo sớm nhất. Công ty có workspace Figma _Thiết kế_ và _Sản phẩm_ ⟹ người phòng Thiết kế có thể được cấp, hoặc mua thêm seat, ở workspace _Sản phẩm_.

**Luật.** Hệ thống chỉ tự chọn khi mọi dòng phục vụ được đều thuộc **một** workspace. Từ hai workspace trở lên mà IT không nêu thuê bao ⟹ 422 `PROVISIONING.WORKSPACE_CHOICE_REQUIRED`, `details.workspaces[]`, **mỗi workspace một phần tử**: `workspaceId`, `name` (cả hai `null` với nhóm chưa gắn workspace), `subscriptionId` (thuê bao mà thứ tự chọn hiện nay sẽ lấy trong workspace đó), `freeSeats` (tổng chỗ trống của gói trong workspace). IT nêu thuê bao ⟹ như nay. Trong một workspace, thứ tự chọn dòng không đổi.

**Chỉ áp cho `K2`.** Lô khóa `K4` có luật giữ chỗ riêng cho Request nên giữ nguyên. Thuê bao chưa gắn workspace tính là một nhóm riêng.

Áp lúc nhận việc, kể cả khi kèm mua thêm seat (`allowPurchase`). Tác vụ đã giữ seat ở một dòng ⟹ không hỏi lại. Cấp hàng loạt và nhập hiện trạng đã nêu thuê bao ⟹ không đổi.

**Mua thêm xét theo workspace (`D25-40`).** Hôm nay còn một seat trống ở **bất kỳ** workspace nào của gói là không được mua thêm, nên IT buộc phải cấp nhầm sang workspace còn chỗ. Đổi thành: chỗ trống, seat đang thu hồi và tác vụ cấp đang chờ dùng để cho hay chặn mua chỉ tính trong **workspace của thuê bao được cấp**. Áp cho `POST /provisioning-tasks` kèm `purchase`, `POST /subscription-lines/{id}/purchases` và mua khi đổi gói. Hai thuê bao **cùng** workspace vẫn chặn như nay. Các ước tính chỉ để đọc không đổi.

**Là hợp đồng API mới**: FE phải cho IT chọn workspace. Dữ liệu demo mỗi gói một workspace nên màn đang chạy không gặp lỗi này.

## I2. Người đã có seat cùng gói ở workspace khác (nợ #24, `D24-14`)

Khi cấp xong một seat `K2`, dù IT nêu thuê bao hay hệ thống tự chọn, nếu người thụ hưởng đang giữ seat **cùng gói** ở workspace khác ⟹ kết quả cấp có cảnh báo `SAME_PLAN_OTHER_WORKSPACE` kèm tên workspace. Không chặn, không đổi cách tính tiền. Luật chống trùng gói `GH-1` (`QĐ-103c`) đang chặn Request mới cho gói đã giữ, nên ca này chỉ còn ở việc cấp cho Request đã duyệt từ trước. Nhập hiện trạng ghi được hai seat như nay. Quyền theo vai vẫn **chặn** khi người đó đã giữ cùng gói, dù ở workspace khác (`D24-47`).

## I3. Tệp thành viên gắn workspace (nợ #22, `D24-12`)

**Lỗi.** `UsageSource` gắn ứng dụng. Nhập danh sách thành viên của workspace A ⟹ người giữ seat ở B không có trong tệp ⟹ bị coi là vắng ⟹ đề nghị thu hồi nhầm.

**Luật.**

1. `usage_imports` thêm `workspace_id` (cho phép trống). Màn nhập có ô _Workspace_.
2. Ứng dụng có **một** workspace đang phục vụ ⟹ tự điền. Từ hai ⟹ bắt buộc chọn, thiếu ⟹ 422 `USAGE_IMPORT.WORKSPACE_REQUIRED`. Workspace không nằm trong các workspace đang phục vụ ứng dụng (khoản 8) ⟹ 422 `USAGE_IMPORT.WORKSPACE_MISMATCH`.
3. Kết luận _không có trong danh sách_ chỉ áp cho người giữ seat ở thuê bao của **đúng** workspace đó. Người ở workspace khác: tệp này không nói gì về họ.
4. Số liệu dùng (có hoạt động) của một người vẫn tính cho người đó như nay.
   Độ cũ của nguồn và số ngày bao phủ cũng tính riêng từng workspace: tệp mới của A không làm dữ liệu của B thành _còn mới_.
   Quyền `K1` không thuộc workspace nào ⟹ tệp có workspace không kết luận gì về người giữ `K1`.
5. Lần nhập cũ (`workspace_id` trống): ứng dụng nay có một workspace ⟹ coi là workspace đó; có từ hai ⟹ **không** kết luận vắng mặt.
   Ứng dụng không có workspace nào ⟹ như nay.
6. Bản nhập mới chỉ thay bản cũ của **cùng** workspace. Bản cũ không có workspace được coi như ở khoản 5: ứng dụng nay có một workspace ⟹ là workspace đó. Tệp danh sách đi kèm phải cùng workspace với tệp hoạt động.
7. Báo _nguồn số liệu đã cũ_ cho IT cũng xét từng workspace: tệp của A mới không làm mất lời nhắc rằng tệp của B đã cũ. Ứng dụng có từ hai workspace thì lời nhắc nêu tên workspace, mỗi workspace một lời nhắc. Workspace chỉ còn bản nhập cũ không gắn workspace ⟹ vẫn nhắc nhập lại cho workspace đó, kể cả khi workspace khác đã có tệp mới.
8. _Workspace đang phục vụ_ là workspace còn dòng gói `K2` của ứng dụng phục vụ hôm nay, **hoặc còn người đang giữ seat `K2` của ứng dụng** (kỳ đã hết mà chưa ghi gia hạn hay chưa thu xong). Ghi trước kỳ sau của một thuê bao **không** làm workspace đó biến khỏi danh sách.

## I4. Số liệu Tool sai (nợ #157, `D24-20`)

- **Trần.** Mỗi máy, công cụ, ngày: `responses` tối đa **50.000**, `totalTokens` tối đa **20.000.000.000** (`D24-41`). Vượt ⟹ từ chối **ngày đó** với lý do `VALUE_OUT_OF_RANGE` trong kết quả từng ngày, các ngày khác vẫn nhận. Hai số là hằng số có tên cạnh policy của module; trần kiểu dữ liệu ở DTO (1.000.000 lượt) giữ nguyên. Căn cứ: đo thật trên một máy, 35 ngày, ngày cao nhất 6.654 lượt và 2.087.383.471 token (tổng của Tool cộng cả đọc cache), trung vị 360 triệu; trần gấp khoảng 7 đến 10 lần. Số trên VPS chỉ là dữ liệu mẫu, không dùng làm căn cứ.
- **IT xóa số liệu sai.** IT Admin phụ trách phòng của người giữ máy (hoặc người làm thay) xóa số liệu của một máy theo khoảng ngày và công cụ, bắt buộc lý do. Audit `COLLECTOR_DATA.CORRECTED` ghi máy, khoảng ngày, số dòng, lý do; không ghi số đã xóa. Báo cho người giữ máy.
- Xóa gồm cả dòng số liệu **theo tài khoản AI** của ngày đó (bảng con của 5B, `ON DELETE CASCADE`).
- IT không sửa số, chỉ xóa.
- Trong khoảng xóa có số liệu lúc **chính IT đó** giữ máy ⟹ 403 `USAGE_CORRECTION.SELF_CHANGE_FORBIDDEN`, không xóa gì, kể cả phần của người giữ khác. Không phụ trách và không làm thay phòng nào của người giữ máy ⟹ 403 `AUTHORIZATION.FORBIDDEN`. Phòng mà IT phụ trách đang bị khóa tài khoản và không có người thay: **không** ai xóa được, dù IT phòng khác vẫn đọc được số liệu.
- **Thứ tự phát hành:** bản Tool biết mã `VALUE_OUT_OF_RANGE` phải phát hành trước, vì Tool cũ dừng cả lượt gửi khi gặp mã lạ. SPEC-5A §3.4 đã có mã này.
- `VALUE_OUT_OF_RANGE` là giá trị mới của enum `IntakeRejectionReason` trong DB ⟹ **cần một migration**.
- Sau khi xóa, ngày đó **thường để trống**: Tool không tự gửi lại ngày đã có biên nhận (SPEC-5A §3.4). Ba ngoại lệ: hôm nay; máy ghi danh lại; Tool 5B gửi bổ sung tài khoản trong 14 ngày (`SPEC-DOT-5` §6). Khi đó máy chủ nhận như lần đầu và ngày có số trở lại; số vẫn sai thì IT xóa lần nữa. Mô tả API và thông báo cho người giữ máy nói _có thể có số trở lại nếu máy gửi lại_, không cam kết để trống. Trống ngày không gây thu hồi nhầm, vì số liệu theo máy không bao giờ kết luận _không dùng_.

## I5. Đã chuyển sang Đợt 5B

Nợ #33 (xóa số liệu khi người giữ máy nghỉ việc) làm ở `SPEC-DOT-5` §4.1 (`D25-19`). Đợt 6 **không** làm, không có VD, không có MUT.

## I6. KPI-1 tự tính (nợ #43, `D24-15`, `D27-5`)

KPI-1 đo nỗi đau PP-3: kế toán thấy tiền ra mà không biết phòng nào dùng. Công thức cũ (`D24-35`) luôn ra 100 % vì luồng chi ngoài quy trình đã bỏ (`QĐ-130b`).

**Công thức:** `KPI-1 = P ÷ (P + C + K)`, năm tài chính của ngày xem, tiền báo cáo:

| Ký hiệu | Là gì | Lấy ở đâu |
| --- | --- | --- |
| `P` | thực chi đã tính cho các phòng | tổng `spent` mà `BudgetTableViewService.summary(year)` đang cộng |
| `C` | phòng có dùng nhưng chưa có Cost Center | `withoutCostCenterMinor` của `yearTotals(year)` |
| `K` | kho chịu: seat trống, chưa phân bổ, quyền theo vai, seat khẩn cấp, chênh lệch hóa đơn | `unallocatedMinor` của `yearFigures(year)`; âm thì tính là 0 |

- Dùng đúng các hàm đang nuôi tổng quan năm của Finance, không viết phép cộng thứ hai. Không dùng `companySpent`, vì số đó còn mang chênh lệch thời điểm ghi hóa đơn.
- Ví dụ: `P` 92 triệu, `C` 2 triệu, `K` 6 triệu ⟹ 92 %.
- `P + C + K = 0` ⟹ `null`, hiện _chưa có dữ liệu_, không hiện 0. Tỷ lệ là phần vạn, làm tròn xuống.
- Chỉ trả ở trang tổng quan Super Admin, kèm ba số `P`, `C`, `K`. Trang không có ô chọn năm.
- Tên hiện: _Tỷ lệ chi phí phần mềm đã tính cho phòng_.

## I7. Việc nhỏ

| Nợ | Luật |
| --- | --- |
| #25 | Khuyến nghị thu hồi seat trong kỳ mà hãng không hoàn tiền: chữ _tiết kiệm_ ghi rõ _từ kỳ sau ({ngày})_; số tiền không đổi. Thuê bao trả tháng: ngày đầu kỳ tháng kế tiếp |
| #38 | Người nhập tệp không tự gắn định danh cho hồ sơ của **chính mình**: 403 `USAGE_IDENTITY.SELF_CHANGE_FORBIDDEN`, cả khi gắn và khi gỡ; IT khác làm |

## Ví dụ nghiệp vụ

Trong VD-I3 → VD-I3i, _tệp_ hay _danh sách_ là báo cáo của nguồn khai `memberList` và `lastActivity`, `evidenceDirection = POSITIVE_AND_NEGATIVE` (mẫu `AGGREGATE_SOURCE` ở `test/support/vendor-usage-harness.ts`). Nguồn chỉ liệt kê thành viên không bao giờ kết luận vắng mặt, dùng nó thì test xanh giả. Khoảng bao phủ ít nhất 90 ngày, VD-I3f tính tới ngày cuối của từng tệp. Mỗi tệp có ít nhất một người khác khớp được, không để định danh nào `OPEN`. VD-I3, I3d, I3e phải **đỏ trên mã cũ** trước khi sửa.

| Mã | Cho | Khi | Thì | Test |
| --- | --- | --- | --- | --- |
| VD-I1 | Figma Full ở hai workspace, đều còn seat | IT nhận việc, không nêu thuê bao | 422 `PROVISIONING.WORKSPACE_CHOICE_REQUIRED`, hai workspace | integration |
| VD-I1b | **Một** workspace có hai dòng Figma Full cùng phục vụ hôm nay: dòng cũ `closed_reason = 'RENEWED'`, `closed_on` = hôm nay + 10, đã hết seat; dòng còn sống ở thuê bao khác, còn seat. Hai thuê bao **không** nối nhau bằng `renewed_from_id`. Dựng bằng SQL như `subscription-line-unique.integration-spec.ts` | IT nhận việc, không nêu thuê bao | 201, seat vào dòng còn sống | integration |
| VD-I1c | Tác vụ đã giữ seat ở workspace A; sau đó khai thêm workspace B | Hoàn tất | Xong ở A | integration |
| VD-I1d | Figma Full: _Thiết kế_ hết seat, _Sản phẩm_ còn 1 | IT nêu thuê bao _Thiết kế_, kèm mua thêm | 201; _Thiết kế_ tăng 1 seat, _Sản phẩm_ giữ nguyên | integration |
| VD-I1e | Một workspace có hai thuê bao Figma Full cùng phục vụ hôm nay, dựng bằng SQL như VD-I1b: dòng còn sống đã hết seat; dòng `closed_reason = 'RENEWED'`, `closed_on` = hôm nay + 10, còn 2 seat | IT nêu thuê bao của dòng còn sống, kèm mua thêm | 409 `PROVISIONING.PURCHASE_NOT_ALLOWED`, `freeSeats` 2 | integration |
| VD-I1f | _Thiết kế_ có 1 seat, đã do một tác vụ cấp đang mở giữ; _Sản phẩm_ còn 1 seat trống | `POST /subscription-lines/{dòng của Thiết kế}/purchases` cho đúng Request của tác vụ đó; ca hai (dữ liệu riêng): mua cho dòng của _Sản phẩm_ | 201, _Thiết kế_ thành 2 seat, _Sản phẩm_ giữ nguyên; ca hai 409 `SEAT_PURCHASE.STOCK_AVAILABLE` | integration |
| VD-I1g | Kỳ sau ghi trước; tác vụ cấp mở ở kỳ cũ; nay kỳ sau đã chạy và hết seat, tác vụ vẫn mở | `POST /subscription-lines/{dòng của kỳ sau}/purchases` cho Request của tác vụ đó | 201, dòng của kỳ sau tăng 1 seat | integration |
| VD-I2 | Lan giữ Copilot Business ở org A; Request cùng gói đã duyệt từ trước | IT cấp Request đó ở org B | Cấp được, kết quả có cảnh báo | integration |
| VD-I3 | Lan giữ seat ở B; nhập danh sách của A không có Lan | Chạy lượt quét | Không có đề nghị thu hồi seat của Lan | integration |
| VD-I3b | Nam giữ seat ở A, không có trong danh sách của A | Như trên | Nam bị coi là vắng, như nay | integration |
| VD-I3c | Hai workspace, không chọn | Nhập | 422 `USAGE_IMPORT.WORKSPACE_REQUIRED` | integration |
| VD-I3d | Bản nhập cũ không có workspace, ứng dụng nay có hai | Chạy lượt quét | Không kết luận vắng mặt từ bản đó; bản đó quá 7 ngày thì IT phụ trách nhận `USAGE_SOURCE_STALE`, mỗi workspace một lời nhắc; ca hai: đã nhập tệp mới cho A ⟹ vẫn nhận lời nhắc cho B | integration |
| VD-I3e | Mai giữ ChatGPT Plus (`K1`); nhập danh sách của workspace ChatGPT Business, không có Mai | Chạy lượt quét | Không có đề nghị thu hồi quyền Plus | integration |
| VD-I3f | Tệp của A nhập hôm nay; tệp gần nhất của B đã 60 ngày; Lan giữ seat ở B, vắng trong cả hai | Chạy lượt quét | Seat của Lan ra _nguồn đã cũ_, không có đề nghị thu hồi; IT phụ trách nhận đúng một `USAGE_SOURCE_STALE` với ngày của B | integration |
| VD-I3g | Một workspace; bản nhập cũ không có workspace, có ngày 10/11 của Nam | Nhập lại tháng 11, không còn ngày đó | Ngày 10/11 của bản cũ bị thay, không còn tính | integration |
| VD-I3h | Bản của A và bản của B cùng khoảng ngày, cùng nguồn | Xác nhận bản của B | Ngày của A giữ nguyên | integration |
| VD-I3i | Workspace A, B; kỳ sau của B đã ghi trước, chưa bắt đầu | Nhập tệp, không chọn workspace | 422 `USAGE_IMPORT.WORKSPACE_REQUIRED` | integration |
| VD-I3k | Workspace A, B; kỳ của B hết hôm qua, chưa ghi gia hạn, còn người giữ seat ở B | Nhập tệp, không chọn workspace; ca hai: chọn B | 422 `USAGE_IMPORT.WORKSPACE_REQUIRED`; ca hai nhận tệp | integration |
| VD-I4 | Lô 3 ngày, ngày 2 có 100 tỷ token; thêm ca ngày 6.654 lượt, 2,09 tỷ token phải được nhận | Tool gửi | Ngày 1, 3 nhận; ngày 2 `VALUE_OUT_OF_RANGE` | integration |
| VD-I4b | Ngày 01/12 lưu 900 lượt (sai); IT xóa; Tool gửi 12 | Đọc lại | 12 | integration |
| VD-I4c | Ngày có đúng 50.000 lượt; ngày khác 50.001 | Tool gửi | Ngày đầu nhận, ngày sau từ chối | unit |
| VD-I4d | Máy của Lan, trước đó IT Quân từng giữ; cả hai thời gian có số liệu trong khoảng xóa; phòng của Quân do IT khác phụ trách | Quân xóa | 403 `USAGE_CORRECTION.SELF_CHANGE_FORBIDDEN`, không dòng nào mất, kể cả dòng của Lan | integration |
| VD-I4e | (a) IT không phụ trách phòng của người giữ máy; (b) IT phụ trách phòng đó bị khóa tài khoản, IT phòng khác gọi | Xóa | Cả hai 403 `AUTHORIZATION.FORBIDDEN`, không dòng nào mất | integration |
| VD-I6 | Các phòng chịu 92 triệu; phòng chưa có Cost Center 2 triệu; kho chịu 6 triệu | Đọc tổng quan | `ratioBp = 9200`, đủ ba số; `P`, `C`, `K` bằng đúng số ở tổng quan năm của Finance | integration |
| VD-I6b | (a) năm chưa có đồng nào; (b) phòng 10 triệu, kho âm 1 triệu do chênh lệch hóa đơn | Tính | (a) `null`; (b) `ratioBp = 10000`, `K` trả 0 | unit |
| VD-I7b | Thuê bao cam kết 1 tháng, tự gia hạn, `renewalDate` 01/01/2027; hôm nay 20/12/2026 | Đọc khuyến nghị thu hồi | `NEXT_BILLING`, ngày 01/01 | integration |
| VD-I7c | Ánh xạ định danh đang trỏ tới chính IT | IT gỡ | 403 | integration |
| VD-I7 | IT nhập tệp có định danh trùng chính mình | Gắn cho mình | 403 | integration |

| Mã | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-I1 | Đếm dòng thay vì đếm workspace | VD-I1b |
| MUT-I1b | Xét chỗ trống cả gói / bỏ luôn phép chặn mua | VD-I1d, VD-I1f / VD-I1e |
| MUT-I1c | Đếm tác vụ đang chờ theo thuê bao còn cấp được | VD-I1g |
| MUT-I3 | Bỏ lọc workspace khi kết luận vắng | VD-I3 |
| MUT-I3b | Bản nhập cũ vẫn kết luận | VD-I3d |
| MUT-I3c | Thu hẹp danh sách nhưng giữ độ cũ của cả nguồn | VD-I3f |
| MUT-I3d | Bỏ điều kiện workspace khi thay bản cũ / chỉ khớp trống với trống | VD-I3h / VD-I3g |
| MUT-I4c | Dùng phạm vi đọc cho lệnh xóa / chỉ xét chính mình trong phạm vi | VD-I4e / VD-I4d |
| MUT-I4b | So trần bằng `>=` | VD-I4c |
| MUT-I4 | Vượt trần làm hỏng cả lô | VD-I4 |
| MUT-I7 | Bỏ kiểm chính mình khi gắn / khi gỡ | VD-I7 / VD-I7c |

## Câu mở cho Owner

Không còn câu mở. Quyền theo vai giữ chặn (`D24-47`). Trần của I4 đã chốt ở `D24-41`.
