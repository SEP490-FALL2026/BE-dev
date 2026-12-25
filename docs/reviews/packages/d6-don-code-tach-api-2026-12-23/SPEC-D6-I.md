# SPEC Đợt 6 lát I — kho, workspace, số liệu dùng

- **Bản:** 0.3 (24/12/2026). **Chưa EGM, chưa giao code.** Mã đối chiếu: `origin/dev` `735cbafd9`, đọc tĩnh. PLAN: [PLAN-D6-I](PLAN-D6-I.md).
- **0.3 sửa sau khi đọc mã để viết PLAN:** I1 nói rõ chỉ `K2`; I3 thu hẹp cả độ cũ và ngày bao phủ theo workspace, thêm ca `K1`; I4 cần một migration và có mã lỗi; I6 nói rõ _năm_ tính theo tháng dịch vụ.
- **Quyết định:** `D24-5`, `D24-12`, `D24-14`, `D24-15`, `D24-20`, `D24-47`. Đã đóng: #23 (`D24-13`).
- **Bắt đầu khi** `feat/emergency-seat` đã vào `dev` (I1 chung `shared-pool/`) và 5A phần Tool đã đạt (I4 chung `ai-usage/`).

## I1. Cấp seat đúng workspace (nợ #20, #21)

**Lỗi.** IT không chỉ định thuê bao thì `choosePoolLine` chọn trong dòng của **mọi** workspace: ưu tiên dòng còn trống, rồi dòng tạo sớm nhất. Công ty có workspace Figma _Thiết kế_ và _Sản phẩm_ ⟹ người phòng Thiết kế có thể được cấp, hoặc mua thêm seat, ở workspace _Sản phẩm_.

**Luật.** Hệ thống chỉ tự chọn khi mọi dòng phục vụ được đều thuộc **một** workspace. Từ hai workspace trở lên mà IT không nêu thuê bao ⟹ 422 `PROVISIONING.WORKSPACE_CHOICE_REQUIRED`, `details.workspaces[]` gồm `workspaceId`, tên, `subscriptionId`, số seat trống. IT nêu thuê bao ⟹ như nay. Trong một workspace, thứ tự chọn dòng không đổi.

**Chỉ áp cho `K2`.** Lô khóa `K4` có luật giữ chỗ riêng cho Request nên giữ nguyên. Thuê bao chưa gắn workspace tính là một nhóm riêng.

Áp lúc nhận việc, kể cả khi kèm mua thêm seat (`allowPurchase`). Tác vụ đã giữ seat ở một dòng ⟹ không hỏi lại. Cấp hàng loạt và nhập hiện trạng đã nêu thuê bao ⟹ không đổi.

**Là hợp đồng API mới**: FE phải cho IT chọn workspace. Dữ liệu demo mỗi gói một workspace nên màn đang chạy không gặp lỗi này.

## I2. Người đã có seat cùng gói ở workspace khác (nợ #24, `D24-14`)

Khi IT chọn thuê bao, nếu người thụ hưởng đang giữ seat **cùng gói** ở workspace khác ⟹ trả cảnh báo `SAME_PLAN_OTHER_WORKSPACE` kèm tên workspace, ở màn chọn seat và trong kết quả cấp. Không chặn, không đổi cách tính tiền. GH-1 đang chặn Request mới cho gói đã giữ, nên ca này chỉ còn ở việc cấp cho Request đã duyệt từ trước. Nhập hiện trạng ghi được hai seat như nay. Quyền theo vai vẫn **chặn** khi người đó đã giữ cùng gói, dù ở workspace khác (`D24-47`).

## I3. Tệp thành viên gắn workspace (nợ #22, `D24-12`)

**Lỗi.** `UsageSource` gắn ứng dụng. Nhập danh sách thành viên của workspace A ⟹ người giữ seat ở B không có trong tệp ⟹ bị coi là vắng ⟹ đề nghị thu hồi nhầm.

**Luật.**

1. `usage_imports` thêm `workspace_id` (cho phép trống). Màn nhập có ô _Workspace_.
2. Ứng dụng có **một** workspace đang phục vụ ⟹ tự điền. Từ hai ⟹ bắt buộc chọn, thiếu ⟹ 422 `USAGE_IMPORT.WORKSPACE_REQUIRED`. Workspace không thuộc ứng dụng ⟹ 422 `USAGE_IMPORT.WORKSPACE_MISMATCH`.
3. Kết luận _không có trong danh sách_ chỉ áp cho người giữ seat ở thuê bao của **đúng** workspace đó. Người ở workspace khác: tệp này không nói gì về họ.
4. Số liệu dùng (có hoạt động) của một người vẫn tính cho người đó như nay.
   Độ cũ của nguồn và số ngày bao phủ cũng tính riêng từng workspace: tệp mới của A không làm dữ liệu của B thành _còn mới_.
   Quyền `K1` không thuộc workspace nào ⟹ tệp có workspace không kết luận gì về người giữ `K1`.
5. Lần nhập cũ (`workspace_id` trống): ứng dụng nay có một workspace ⟹ coi là workspace đó; có từ hai ⟹ **không** kết luận vắng mặt.
   Ứng dụng không có workspace nào ⟹ như nay.
6. Bản nhập mới chỉ thay bản cũ của **cùng** workspace. Tệp danh sách đi kèm phải cùng workspace với tệp hoạt động.

## I4. Số liệu Tool sai (nợ #157, `D24-20`)

- **Trần.** Mỗi máy, công cụ, ngày: `responses` tối đa **50.000**, `totalTokens` tối đa **20.000.000.000** (`D24-41`). Vượt ⟹ từ chối **ngày đó** với lý do `VALUE_OUT_OF_RANGE` trong kết quả từng ngày, các ngày khác vẫn nhận. Hai số là hằng số có tên cạnh policy của module; trần kiểu dữ liệu ở DTO (1.000.000 lượt) giữ nguyên. Căn cứ: đo thật trên một máy, 35 ngày, ngày cao nhất 6.654 lượt và 2.087.383.471 token (tổng của Tool cộng cả đọc cache), trung vị 360 triệu; trần gấp khoảng 7 đến 10 lần. Số trên VPS chỉ là dữ liệu mẫu, không dùng làm căn cứ.
- **IT xóa số liệu sai.** IT Admin phụ trách phòng của người giữ máy (hoặc người làm thay) xóa số liệu của một máy theo khoảng ngày và công cụ, bắt buộc lý do. Audit `COLLECTOR_DATA.CORRECTED` ghi máy, khoảng ngày, số dòng, lý do; không ghi số đã xóa. Báo cho người giữ máy.
- Sau khi xóa, bản gửi lại của ngày đó được nhận như lần đầu. IT không sửa số, chỉ xóa.
- IT Admin không xóa số liệu của chính mình ⟹ 403 `USAGE_CORRECTION.SELF_CHANGE_FORBIDDEN`. IT không phụ trách ⟹ 403 `AUTHORIZATION.FORBIDDEN`.
- **Thứ tự phát hành:** Tool phải biết mã `VALUE_OUT_OF_RANGE` trước, vì Tool dừng cả lượt gửi khi gặp mã lạ (SPEC-5A §3.3). Mã này thêm vào phần T2 của Tool.
- `VALUE_OUT_OF_RANGE` là giá trị mới của enum `IntakeRejectionReason` trong DB ⟹ **cần một migration**.
- **Còn chờ T2 của Tool:** Tool chỉ gửi lại ngày chưa có biên nhận. Sau khi IT xóa, ngày đó có thể trống tới khi người dùng bấm gửi lại. Kiểm khi T2 xong; trống ngày không gây thu hồi nhầm, vì số liệu theo máy không bao giờ kết luận _không dùng_.

## I5. Xóa số liệu khi người giữ máy nghỉ việc (nợ #33)

> **Đã chuyển sang Đợt 5B** (`D25-19`, `SPEC-DOT-5` §4.1, VD-19 → VD-19c). Đợt 6 không làm. 5B xóa **đúng ngày thứ 30**, không phải ngày 31 như VD-I5b dưới đây, để khớp chữ _trong vòng 30 ngày_ của BRD `FR-10.6`.

Người giữ máy đã nghỉ (`LEFT`) ⟹ số liệu collector của họ bị xóa sau **30 ngày** kể từ ngày nghỉ, dù chưa đủ 6 tháng. Lượt quét `collector-retention` làm luôn. Máy chuyển cho người khác: chỉ xóa phần của người đã nghỉ. Hồ sơ nghỉ đã hủy ⟹ không xóa. Audit như lần xóa 6 tháng, thêm nguyên nhân `HOLDER_LEFT`.

## I6. KPI-1 tự tính (nợ #43, `D24-15`)

KPI-1 đo tỷ lệ chi tiêu phần mềm khớp danh mục. Hiện tính tay.

**Công thức (`D24-35`):**

`KPI-1 = tiền hóa đơn đã ký gắn được với thuê bao, lô khóa hoặc Request trong danh mục ÷ (tiền đó + chi ngoài quy trình đã ghi nhận)`, trong năm tài chính, chưa thuế.

- _Trong năm_: theo **tháng dịch vụ** của hóa đơn, không theo ngày ký. Hóa đơn cũ không có tháng dịch vụ lấy năm của ngày lập.
- Tử số: hóa đơn Finance đã ký. Chưa ký không tính.
- Mẫu số thêm: khoản của hồ sơ ngoài quy trình đã chốt `RECORD_SPENT`.
- Mẫu bằng 0 ⟹ `null`, hiện _chưa có dữ liệu_.
- Trả ở trang tổng quan Super Admin cạnh các KPI khác, kèm tử, mẫu.

Hồ sơ ngoài quy trình đang ẩn khỏi demo ⟹ trong demo KPI-1 sẽ là 100 %. Nói rõ điều này khi trình bày.

## I7. Việc nhỏ

| Nợ | Luật |
| --- | --- |
| #25 | Khuyến nghị thu hồi seat trong kỳ mà hãng không hoàn tiền: chữ _tiết kiệm_ ghi rõ _từ kỳ sau ({ngày})_; số tiền không đổi. Thuê bao trả tháng: ngày đầu kỳ tháng kế tiếp |
| #38 | Người nhập tệp không tự gắn định danh cho hồ sơ của **chính mình**: 403 `USAGE_IDENTITY.SELF_CHANGE_FORBIDDEN`, cả khi gắn và khi gỡ; IT khác làm |

## Ví dụ nghiệp vụ

| Mã | Cho | Khi | Thì | Test |
| --- | --- | --- | --- | --- |
| VD-I1 | Figma Full ở hai workspace, đều còn seat | IT nhận việc, không nêu thuê bao | 422 `WORKSPACE_CHOICE_REQUIRED`, hai workspace | integration |
| VD-I1b | Hai dòng Figma Full trong **một** workspace | Như trên | Chọn dòng còn trống như nay | integration |
| VD-I1c | Tác vụ đã giữ seat ở workspace A; sau đó khai thêm workspace B | Hoàn tất | Xong ở A | integration |
| VD-I2 | Lan giữ Copilot Business ở org A; Request cùng gói đã duyệt từ trước | IT cấp Request đó ở org B | Cấp được, kết quả có cảnh báo | integration |
| VD-I3 | Lan giữ seat ở B; nhập danh sách của A không có Lan | Chạy lượt quét | Không có đề nghị thu hồi seat của Lan | integration |
| VD-I3b | Nam giữ seat ở A, không có trong danh sách của A | Như trên | Nam bị coi là vắng, như nay | integration |
| VD-I3c | Hai workspace, không chọn | Nhập | 422 `USAGE_IMPORT.WORKSPACE_REQUIRED` | integration |
| VD-I3d | Bản nhập cũ không có workspace, ứng dụng nay có hai | Chạy lượt quét | Không kết luận vắng mặt từ bản đó | integration |
| VD-I3e | Mai giữ ChatGPT Plus (`K1`); nhập danh sách của workspace ChatGPT Business, không có Mai | Chạy lượt quét | Không có đề nghị thu hồi quyền Plus | integration |
| VD-I3f | Tệp của A nhập hôm nay; tệp gần nhất của B đã 60 ngày; Lan giữ seat ở B, vắng trong cả hai | Chạy lượt quét | Seat của Lan ra _nguồn đã cũ_, không có đề nghị thu hồi | integration |
| VD-I4 | Lô 3 ngày, ngày 2 có 100 tỷ token; thêm ca ngày 6.654 lượt, 2,09 tỷ token phải được nhận | Tool gửi | Ngày 1, 3 nhận; ngày 2 `VALUE_OUT_OF_RANGE` | integration |
| VD-I4b | Ngày 01/12 lưu 900 lượt (sai); IT xóa; Tool gửi 12 | Đọc lại | 12 | integration |
| VD-I4c | Ngày có đúng 50.000 lượt; ngày khác 50.001 | Tool gửi | Ngày đầu nhận, ngày sau từ chối | unit |
| VD-I4d | IT Quân xóa số liệu của máy Quân từng giữ | Gọi | 403, không dòng nào mất | integration |
| VD-I4e | IT không phụ trách phòng của người giữ máy | Gọi | 403 | http |
| VD-I5 | An nghỉ 01/11, máy giao cho Bình | Quét ngày 02/12 | Số của An hết, số của Bình còn | integration |
| VD-I5b | An nghỉ 01/11 | Quét ngày 01/12 | Số của An còn | integration |
| VD-I5c | An đang bàn giao, ngày làm việc cuối đã ghi nhưng chưa nghỉ | Quét | Số của An còn | integration |
| VD-I6 | Hóa đơn đã ký 90 triệu, chi ngoài quy trình 10 triệu | Đọc tổng quan | 90 % | integration |
| VD-I6b | Hóa đơn ký 05/01/2027 cho tháng dịch vụ 12/2026 | Đọc tổng quan năm 2026 | Có tính | integration |
| VD-I7b | Thuê bao cam kết 1 tháng, kỳ tới bắt đầu 01/01 | Đọc khuyến nghị thu hồi | `NEXT_BILLING`, ngày 01/01 | integration |
| VD-I7c | Ánh xạ định danh đang trỏ tới chính IT | IT gỡ | 403 | integration |
| VD-I7 | IT nhập tệp có định danh trùng chính mình | Gắn cho mình | 403 | integration |

| Mã | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-I1 | Đếm dòng thay vì đếm workspace | VD-I1b |
| MUT-I3 | Bỏ lọc workspace khi kết luận vắng | VD-I3 |
| MUT-I3b | Bản nhập cũ vẫn kết luận | VD-I3d |
| MUT-I3c | Thu hẹp danh sách nhưng giữ độ cũ của cả nguồn | VD-I3f |
| MUT-I4b | So trần bằng `>=` | VD-I4c |
| MUT-I4 | Vượt trần làm hỏng cả lô | VD-I4 |
| MUT-I5 | Xóa theo máy, không theo người | VD-I5 |

## Câu mở cho Owner

Không còn câu mở. Quyền theo vai giữ chặn (`D24-47`). Trần của I4 đã chốt ở `D24-41`.
