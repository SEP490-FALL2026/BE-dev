# Báo cáo phản biện chéo — SaaS-Sentry

**Kết luận: Còn Required.** Hai commit đã cập nhật phần lớn luật mới, nhưng vẫn có mâu thuẫn ảnh hưởng trực tiếp đến phân bổ chi phí, quyền cấp phát, thu hồi khi thôi vai và thẩm quyền xét đề xuất phần mềm.

Đã đối chiếu trên Docs `main` tại `ec21388d`, commit trước `778c144b`, với BE `origin/dev` tại `4fc6f0cdc`. Các số dòng dưới đây tính theo tệp hiện hành. Đã loại khỏi findings những đoạn chỉ ghi lịch sử phiên bản, AC đã bỏ và câu hỏi cũ có đánh dấu lịch sử.

**Quy ước đường dẫn**

- `QĐ` = `Decisions/project-decisions.md`.
- `BRD`, `Phạm vi`, `Quy trình`, `mainflows` thuộc `Requiments/`.
- `EP-xx` thuộc `BE-UserStory/src/`.
- Các tệp `SBF-*.json`, `MF-*.json` thuộc `Diagrams/specs/`.
- `manifest` = `Diagrams/supporting-business-flows/manifest.json`.
- `A.json`, `B.json` thuộc `Diagrams/use-case-diagram/tools/uc_content/`.
- `SPEC` và các mã `D16-*`, `D19-*`, `D20-*` lấy từ BE `origin/dev`.

## 1. QĐ-146a–e so với quyết định gốc và code

| Mức | Tệp:dòng | Trích câu sai hoặc thiếu | Căn cứ phản biện | Câu sửa đề xuất |
|---|---|---|---|---|
| **Required** | `QĐ:269` · `BRD:542` · `EP-07.md:516,537` | “Mỗi người chỉ có một quyền cho cùng một gói, tính mọi nguồn.” | `D16-AJ` E2, SPEC §3.1 bước 8, `assignment.repo.ts:18–21,129–131`. Code kiểm Assignment `PERSONAL` đang giữ hoặc chưa bắt đầu, loại hàng đã kết thúc, thất bại, hủy. Câu hiện tại có thể bị hiểu thành cấm cấp lại sau khi quyền cũ kết thúc. | Khi ghi quyền theo vai, từ chối nếu người nhận đã có quyền cá nhân cùng gói đang giữ hoặc chưa bắt đầu, bất kể nguồn cấp. |
| **Required** | `QĐ:269` · `EP-07.md:537` | “thuê bao … đã ghi kỳ kế” | `D16-AI` Q1, SPEC §0.1, §3.1, `role-right-source.service.ts:72–89`. Thiếu điều kiện dòng đang phục vụ và mốc được cấp lại. | Chỉ cấp từ dòng `ACTIVE` đang phục vụ hôm nay. Nếu đã ghi trước kỳ kế thì trả `NEXT_PERIOD_RECORDED`, cấp sau khi kỳ mới bắt đầu. |
| **Required** | `QĐ:271` · `BRD:1532` (`INV-07`) · `EP-07.md:512,541` | “phải khai ngày kết thúc dự kiến”; “vượt ngày hết hợp đồng thì tự cắt tại ngày đó” | SPEC §3.1 bước 4, §16.1, §16.9, `role-right-grant.service.ts:119,126–137`. Quyền theo vai không có giới hạn trên theo hạn hợp đồng. Hợp đồng hết hạn đúng hôm nay vẫn được cấp. | Với quyền theo vai, ba loại nhân sự hữu hạn phải khai ngày kết thúc dự kiến từ hôm nay trở đi. Không tự cắt ngày này theo hạn hợp đồng. Từ chối nếu hợp đồng đã hết trước hôm nay. |
| **Minor** | `QĐ:271` · `EP-07.md:541–542` | “Tài khoản nhận quyền là email miền công ty. … Cần 1–3 tệp bằng chứng.” | `D19-2`, SPEC §3.1, §16.2, `role-right-grant.service.ts:119–121`, `role-right.dto.ts:15–25`. Thiếu chuẩn hóa khoảng trắng và cấm trùng tệp. | Bắt buộc nhập định danh tài khoản, bỏ khoảng trắng hai đầu rồi kiểm email miền công ty. Đính 1–3 tệp bằng chứng khác nhau. |
| **Minor** | `QĐ:269,271` · `EP-07.md:531,541` | “bị từ chối” | `D16-AJ` E3 và SPEC §16.4 phân biệt sai vai người nhận, sai quyền người ghi, người nhận không đủ điều kiện và tài khoản ngoài miền. AC hiện tại dễ nghiệm thu sai mã lỗi. | Bổ sung vào AC-4 và AC-14 các kết quả `NOT_SPENDING_APPROVER` kể cả Super Admin, `FORBIDDEN` cho IT sai phạm vi, `BENEFICIARY_NOT_ELIGIBLE` kèm nguyên nhân và `PERSONAL_ACCOUNT`. |
| **Required** | `QĐ:273` · `EP-07.md:514,532,542` | “IT Admin xem quyền chưa kết thúc thuộc nguồn mình phụ trách.” | `D16-AJ` E5, SPEC §0.1, §3.2–3.3, `assignment.repo.ts:185–215`, `role-right-evidence-read.listener.ts:27–42`. Thiếu nguyên tắc một mục mỗi chuỗi, nguồn hiện tại và chủ sở hữu tệp gốc. | Mỗi chuỗi chưa kết thúc hiện một mục theo hàng hiện tại. IT được lọc theo nguồn của hàng đó trước khi phân trang. Bằng chứng thuộc hàng gốc. Không hiện `note`, cột vai hoặc tác vụ. |
| **Required** | `QĐ:273` · `BRD:542` · `EP-07.md:543` · `SBF-20.json:129,769` | “Gia hạn thuê bao tự chuyển quyền sang kỳ mới” | SPEC §3.4, `renewal-outcome.service.ts:312–315`. Ghế cần chuyển còn tác vụ mở, kể cả thu hồi `ROLE_ENDED`, sẽ chặn gia hạn. | Gia hạn thành công thì chuyển quyền sang kỳ mới và giữ chuỗi quyền theo vai. Nếu ghế cần chuyển còn tác vụ mở thì từ chối gia hạn, IT xử lý tác vụ trước. |
| **Required** | `QĐ:837` · `EP-07.md:516,538,543` · `mainflows.md:1507` | “quét mỗi giờ và mở tác vụ thu hồi”; “thì mở tác vụ mới” | `D16-AD`, SPEC §3.5, §17, VD-22, VD-29b–h. Thiếu xử lý theo từng hàng và trường hợp đã có tác vụ thu hồi sống. Có thể dẫn tới mở trùng tác vụ. | Quét từng hàng quyền còn mở. Nếu đã có tác vụ thu hồi sống thì bổ sung lý do `ROLE_ENDED` nếu thiếu. Khi không có tác vụ sống, chỉ mở lại sau đóng lỗi nếu lần thôi vai mới nhất từ mốc đóng lỗi trở đi. Không sửa tác vụ đã đóng. |
| **Required** | `QĐ:917` · `BRD:984` · `EP-07.md:517,544` | “trừ quỹ dự phòng chung” | `D16-AL`, SPEC §3.6, §11.2, `shared-pool-line.policy.ts:182–213,252`. Thiếu công thức và tác động tới số quỹ đã tiêu khi xét điều chỉnh. | Khoản Quyền theo vai bằng seat-ngày giữ × giá tháng ÷ số ngày tháng, làm tròn theo quy tắc tiền. Cộng vào `unallocatedMinor`, tính vào quỹ đã tiêu khi xét điều chỉnh. |
| **Minor** | `QĐ:917` · `EP-07.md:540` | “K4 tính theo hóa đơn lô.” | `D16-Z`, SPEC §3.1 bước 10 và §3.6. Câu đúng về nguồn chi phí nhưng chưa nói rõ việc cấp không phát sinh bút toán lô. | K4 giữ chi phí theo hóa đơn lô. Ghi quyền theo vai không ghi thêm chi phí lô và không đổi `cost_borne` của khóa. |

**Điểm phân biệt giữa luật và code:** `D20-2` chưa được hiện thực trên `origin/dev` đã kiểm. `role-right-end.service.ts:45–56` vẫn truyền `noReopenAfterFailure: true`, `assignment.repo.ts:167–179` vẫn loại hàng đã đóng lỗi theo điều kiện cũ. Việc Docs ghi “đang chờ code” là đúng. Tuy nhiên luật đích vẫn cần diễn đạt đủ theo SPEC §17.

## 2. Luật cũ còn sót trong nội dung hiện hành

| Mức | Tệp:dòng | Trích câu sai | Căn cứ phản biện | Câu sửa đề xuất |
|---|---|---|---|---|
| **Required** | `EP-12.md:659` | “IT Admin ghi quyền theo vai cho Super Admin, Người duyệt chi, admin workspace” | `D16-I`, `QĐ-146a`, `EP-07.md:531`. Đây là dòng 88 trong danh mục cảnh báo hiện hành. | IT Admin phụ trách nguồn ghi quyền theo vai cho Người duyệt chi. Seat admin workspace giữ riêng theo QĐ-121b, chưa làm trong Đợt 3b. |
| **Required** | `SBF-11.json:106,613` · `manifest:2078` · `SBF-11-period-cost-attribution.md:37` | “Quyền theo vai ⟹ phòng người giữ, riêng Người duyệt chi vào Chưa phân bổ Cost Center (QĐ-121b, sau demo).” | Ngay cuối bước 106 lại ghi luật mới ngược hoàn toàn. `D16-AL`, `QĐ-146e`, AC-17. | Bỏ toàn bộ câu cũ. Ghế K2 quyền theo vai vào khoản Quyền theo vai của kho dùng chung, kể cả người giữ đã có phòng và Cost Center. |
| **Required** | `QĐ:857` (`QĐ-103k`) · `BRD:1528,2328` · `giai-thich-kho-gia-han-chi-phi-ngan-sach.md:76` | “K2 theo seat-tháng … ở mọi nơi”; “seat-tháng các phòng + Chi phí seat/khóa Trống = seat-ngày đã trả quy ra tiền” | Thiếu khoản quyền theo vai trong bất biến đối chiếu. `mainflows.md:1884` đã có công thức đúng. | Seat-tháng các phòng + chi phí Quyền theo vai K2 + chi phí seat Trống K2 = seat-ngày K2 đã trả quy ra tiền, có sai số làm tròn. |
| **Required** | `EP-12.md:20,840,845,847–850` · `mainflows.md:2238` · `rules/domain-guardrails.md:23` | “chi phí seat đã gán × giá tháng quy đổi vào Cost Center … của phòng người giữ” | `US-12-18` vẫn phân bổ mọi ghế đã gán về phòng. Code tại `seat-month-seat-facts.service.ts:37` loại `roleRight` trước khi chia tiền. | Chỉ seat K2 đã gán ngoài diện QĐ-146e mới sinh seat-tháng cho phòng. Ghế theo vai vẫn chiếm sức chứa và đi vào khoản riêng của kho. |
| **Required** | `QĐ:180,360,365` · `BRD:260,578,1439,1813,2356` · `Phạm vi:283,426,694,732,955` · `Quy trình:1105` | “seat Đã gán về phòng người giữ” | Các mục tổng quát vẫn thiếu ngoại lệ, trái `BRD:979`, `Phạm vi:329`, `Quy trình:59`. | Thêm điều kiện “ngoài diện quyền theo vai K2 theo QĐ-146e” vào quy tắc chargeback. |
| **Required** | `QĐ:879` · `BRD:986` · `Quy trình:1145` · `EP-04.md:599` · `EP-12.md:943,956–957` | “vẫn bốn dòng con”; “lũy kế … cả bốn” | `QĐ-115l:871`, `QĐ-116aj:873` đã có năm khoản. AC-10 của US-12-20 vẫn khẳng định bốn dòng. | Kho gồm năm khoản, bổ sung Quyền theo vai. So lũy kế toàn bộ khoản kho với dự phòng. Ví dụ AC-9 phải nêu khoản thứ năm bằng 0 hoặc bổ sung số minh họa tương ứng. |
| **Required** | `MF-4.json:71,92` · `MF-5.json:832` · `SBF-11.json:131,786` · `manifest:2090` · `SBF-19.json:592` | “lũy kế bốn dòng con”; “dashboard tối giản … ba dòng kho”; “hai dòng con còn lại” | `D16-AL`, `QĐ-146e`, `QĐ-116aj`. Có thể tạo sai cảnh báo khi chỉ vượt dự phòng sau khi cộng tiền ghế theo vai. | Tính lũy kế đầy đủ các khoản kho, gồm Quyền theo vai. Ghi riêng giới hạn màn hình hiện tại theo D19-11. |
| **Required** | `A.json:3547` · `B.json:723,736,1304,1691,1701,1902` | “có bốn dòng con”; “Finance có dashboard tối giản: ba dòng kho” | UC20, UC29, UC32, UC73 và UC56 vẫn dùng cơ cấu cũ dù UC21 đã thêm quyền theo vai. | Đồng bộ năm khoản vào mục dữ liệu và quy tắc rà soát, cảnh báo. Phân biệt chỉ tiêu nghiệp vụ với màn chưa tách riêng khoản. |
| **Minor** | `giai-thich-kho-gia-han-chi-phi-ngan-sach.md:362,878–879,913` · `mainflows.md:104` | “4 dòng con”; “(4) Thay khóa do hỏng máy, Quyền theo vai” | Khoản riêng thứ năm bị mất hoặc bị gộp với khoản thay khóa. | Đánh số riêng (5) Quyền theo vai và cập nhật toàn bộ số đếm tương ứng. |
| **Required** | `mainflows.md:2581` · `SBF-20.json:844–845` · `SBF-20-software-stock-subscription-management.md:121` | “kho hết ⟹ IT phụ trách thuê bao tăng seat theo cửa thường”; “ghi qua cửa mua khi cấp (1 seat…)” | M1 ghi trạng thái *Đã chốt*. Bảng nguồn SBF-20 ghi QĐ-121b thay QĐ-117a nhưng diễn giải lại luật QĐ-117a. Trái `QĐ-146a`, `SBF-20.json:452,1025`. | Hết seat hoặc khóa đủ điều kiện thì từ chối. Không tăng seat theo căn cứ vai. Việc mua cho Request hoặc đối chiếu số seat với hãng tuân theo căn cứ riêng. |
| **Minor** | `EP-07.md:14` · `Quy trình:1422` | “IT ghi thẳng từ kho sẵn có (sau demo)”; “Bản thu gọn (sau demo)” | Quyền theo vai đã thuộc Đợt 3b. `EP-07.md:506` chỉ còn hai giới hạn cụ thể. | Bỏ nhãn sau demo đối với phần đã hiện thực. Ghi riêng seat admin workspace và D20-2. |
| **Minor** | `Quy trình:57` | “Seat admin workspace của IT Admin giữ quy tắc QĐ-146 và QĐ-77d” | `QĐ:264`, `BRD:542`, AC-3. QĐ-146 giới hạn người nhận là Người duyệt chi. | Seat admin workspace giữ quy tắc QĐ-121b và QĐ-77d, chưa làm trong Đợt 3b. |

Ví dụ kiểm chứng lỗi phân bổ ở `INV-03` — một ghế K2 giá 500.000 đồng/tháng, Người duyệt chi giữ trọn tháng, không còn ghế trống. Công thức BRD hiện tại trả 0 đồng từ hai vế thành phần, trong khi chi phí đã trả là 500.000 đồng. Khoản chênh chính là Quyền theo vai.

## 3. Mâu thuẫn giữa User Story, luồng và State Machine

| Mức | Tệp:dòng | Trích câu sai hoặc thiếu | Căn cứ phản biện | Câu sửa đề xuất |
|---|---|---|---|---|
| **Required** | `SBF-18.json:303–304` · `manifest:4447,4481–4482` · `SBF-18-reclaim-task-execution-failure.md:26–27` | “Nơi gọi đã mở tác vụ cho Assignment hiệu lực”; “Assignment còn hiệu lực” | Loại mất quyền kỳ mới chưa bắt đầu. Chính `SBF-18.json:429`, `SM-02:index.md:140`, AC-11 cho phép trường hợp này. | Nguồn gồm cả lượt quét `ROLE_ENDED`. Assignment còn mở, kể cả hàng gia hạn chưa bắt đầu khi thu hồi do thôi vai. |
| **Required** | `SBF-18.json:197,305` · `manifest:4597` | “Từ ngày thu hồi, quyền không còn tính chi phí cho phòng của người giữ” | Ghế theo vai chưa từng tính cho phòng. `D16-AL`, AC-17. | Thu hồi K2 thường thì dừng chargeback phòng. Thu hồi K2 theo vai thì dừng tính khoản Quyền theo vai và tính seat Trống từ ngày thu hồi nếu vẫn còn trả tiền. |
| **Required** | `Diagrams/State-diagram/tools/sm_docs.py:88` · `Diagrams/State-diagram/index.md:140` · `SBF-18.json:429` | “Nếu thôi vai lần nữa … thì mở tác vụ mới” | SPEC §17, VD-29f–h. Nếu đã có thu hồi sống nguồn khác, hệ thống thêm lý do vào tác vụ đó. Hàng kỳ mới có thể cần tác vụ riêng. | Áp dụng từng hàng quyền. Ưu tiên tác vụ sống, chỉ tạo tác vụ mới khi không có tác vụ sống và đủ điều kiện mở. Tác vụ `CLOSED_FAILED` cũ giữ nguyên. |
| **Required** | `A.json:4282–4287,4295–4303,4323,4326` · `use-case-specification.md:2750–2752,2779,2782` | “Request chưa kết thúc”; “Chỉ IT Admin phụ trách phòng người nhận … cấp” | UC21 có nhánh quyền theo vai nhưng trigger và tiền điều kiện chung bắt buộc Request, đồng thời áp sai phạm vi IT. Trái AC-1, AC-4, AC-13 và `SBF-17.json:357`. | Tách hai nhánh tiền điều kiện. Cấp qua Request đi hàng đợi theo phòng. Quyền theo vai do IT phụ trách nguồn ghi trực tiếp, không Request và không tạo tác vụ cấp. |
| **Required** | `A.json:4304,4319,4328` · `use-case-specification.md:2759,2775` | “K4 gán khóa từ kho kèm thiết bị”; “quá N ngày … nhắc”; “xin lại đúng nguồn quyền khi điều chuyển” | Trái `QĐ-115q`, `QĐ-139d`, `QĐ-138b`; `SBF-17.json:46` và `EP-07.md:145,147` đã cập nhật. | K4 ACCOUNT cấp theo người, không ghi máy. Lời mời chưa nhận vẫn giữ seat, IT thu lại thủ công khi cần. Điều chuyển thu hồi quyền cũ rồi gửi Request mới. |
| **Required** | `A.json:4393–4396` · `use-case-specification.md:2817` · `use-case-traceability.md:46` | “US-07-14 … AC-1→AC-8 · primary” | Bao gồm AC-2, AC-8 đã bỏ, bỏ sót AC-10–17. AC-9 cũng đã bỏ. Chưa phản ánh phạm vi AC-3. | Truy vết các AC còn hiệu lực theo nghiệp vụ cấp, xem, thu hồi và chi phí. Ghi AC-3 ngoài Đợt 3b, loại AC-2/8/9, bổ sung AC-10–17 vào các UC tương ứng. |
| **Required** | `rules/domain-guardrails.md:24` | “Quyền cũ giữ 5 ngày làm việc ân hạn”; “được cấp lại đúng thuê bao … quyền cũ kết thúc lúc cấp” | `QĐ-138a/b`, `QĐ:650–651`. Đoạn còn dẫn QĐ-106f đã bị thay. Mâu thuẫn với MF-3 và SBF-18 hiện hành. | Mở thu hồi khi điều chuyển có hiệu lực. Sau thu hồi, người còn nhu cầu gửi Request thường. Thôi vai xử lý riêng theo QĐ-146d. |
| **Minor** | `EP-07.md:528,533` | “Given AC-1 … job đối soát Slack thấy tài khoản của C1” | AC-1 hiện không thiết lập Slack hoặc C1. AC-6 không còn đủ dữ liệu đầu vào để tái hiện độc lập. | Given Người duyệt chi C1 đã được ghi quyền K2 Slack theo AC-1 và tài khoản công ty khớp thành viên workspace. |

**Rà đủ AC-1–17:** AC-2/8/9 có đánh dấu bỏ nên không tính là luật cũ còn hiệu lực. AC-3 là ngoại lệ giữ riêng có căn cứ QĐ-121b. AC-7 và AC-12 không phát hiện xung đột trực tiếp trong nội dung AC. AC-16 cần bổ sung điều kiện theo từng hàng và tác vụ sống như trên. AC-17 đúng hướng phân bổ nhưng thiếu phép tính để nghiệm thu.

## 4. Logical ERD 4.1

Đã chạy bộ đối chiếu `ERD/tools/check-logical-erd-prisma.py` với nội dung 20 tệp Prisma lấy trực tiếp bằng `git show origin/dev:prisma/models/...`, cấp dữ liệu trong bộ nhớ để giữ chế độ chỉ đọc.

| Kiểm tra | Kết quả |
|---|---|
| Bảng có trong Prisma | PASS — 35/35 |
| Cột, kiểu dữ liệu, nullable, PK | PASS — 330 cột |
| Đích FK và phân loại tham chiếu mềm của bộ kiểm | PASS |
| Bảng bỏ qua theo SPEC | 0 |
| Kiểm tra bổ sung cardinality | **Phát hiện lỗi** |

| Mức | Tệp:dòng | Trích câu sai | Căn cứ phản biện | Câu sửa đề xuất |
|---|---|---|---|---|
| **Required** | `ERD/tools/logical_erd_model.py:246` · `ERD/logical/LOGICAL-ERD.md:703` | `budget_adjustments.created_version_id → budget_versions`, hai đầu `0..1` | `prisma/models/budgets.prisma:166,710–718` khai `adjustmentsMade BudgetAdjustment[]`, `createdVersionId` nullable, không unique. Migration `20261113101800_ad1_budget_adjustments` cũng không đặt unique. | Giữ số cha ứng với một con là `0..1`. Đổi số con ứng với một cha thành `0..*`. Đồng bộ ký pháp Crow’s Foot. |
| **Required** | `LOGICAL-ERD.md:193` · `LOGICAL-ERD-ENTITY-DESCRIPTIONS.md:16` | “Một lần mua gói theo kỳ hoặc vĩnh viễn.” | `QĐ-115b`, `QĐ-115m/n`. Prisma còn biểu diễn `PERPETUAL` để tương thích dữ liệu cũ, nhưng nghiệp vụ hiện hành đã chuyển K4 sang lô. | Thuê bao K2 là cam kết có kỳ của workspace, có một hoặc nhiều dòng gói. Giá trị vĩnh viễn chỉ còn ở dữ liệu cũ. K4 hiện hành quản lý bằng lô khóa. |
| **Minor** | `LOGICAL-ERD.md:120` · `LOGICAL-ERD-ENTITY-DESCRIPTIONS.md:13` | “kiểu cấp K1-K5” | `QĐ-115o` bỏ K3 khỏi API và tài liệu nghiệp vụ. `catalog.prisma:180–186` vẫn giữ enum K3. | Kiểu cấp hiện hành gồm K1, K2, K4, K5. Prisma còn K3 cho dữ liệu cũ. |
| **Minor** | `LOGICAL-ERD.md:178,724` · `LOGICAL-ERD-ENTITY-DESCRIPTIONS.md:15` | “Bản ghi hợp đồng nhẹ với hãng, gắn lô license” | `QĐ-111t`, `QĐ-115au`, `catalog.prisma:496–511`. Còn quan hệ với thuê bao qua `contract_subscriptions`. | Hợp đồng liên kết thuê bao K2 qua `contract_subscriptions` hoặc lô K4 qua `contract_id`. Bổ sung bảng nối vào danh sách không vẽ. |
| **Minor** | `LOGICAL-ERD.md:511` · `LOGICAL-ERD-ENTITY-DESCRIPTIONS.md:34` | “mở đúng ngày thanh toán, hạn ngày làm việc thứ 5” | `QĐ-129a`, `QĐ-129d`. K4 mở theo ngày mua và thuê bao hãng xuất hóa đơn sau có hạn riêng. | Mở theo ngày thanh toán hoặc ngày mua lô. Hạn thường là ngày làm việc thứ 5, ngoại lệ hãng xuất hóa đơn sau theo QĐ-129d. |
| **Minor** | `mainflows.md:2573` | “chưa có thực thể Workspace, dòng thuê bao … lô khóa”; “checker ERD FAIL” | Logical 4.1 đã có các bảng này. Bộ đối chiếu Prisma hiện PASS. | Cập nhật L23 theo baseline ERD 4.1 và ghi chính xác lỗi cardinality còn lại. |

Không tìm thấy bằng chứng để kết luận `department_software_proposals`, `role_right`, `role_right_lot_id` sai schema. Việc không vẽ `role_right_origin_id` đã được mô tả rõ trong giới hạn hình, nên không tính thành lỗi thiếu cột.

## 5. Use Case 8.5 — UC67 và UC15

XML hình Use Case có **0** lần xuất hiện `UC67` hoặc `Maintain Vendor Tax Profiles`. `US-12-09` cũng đã chuyển `RETIRED`. Tuy nhiên nghiệp vụ của UC67 vẫn tồn tại trong các UC đang hoạt động.

| Mức | Tệp:dòng | Trích câu sai hoặc thiếu | Căn cứ phản biện | Câu sửa đề xuất |
|---|---|---|---|---|
| **Required** | `A.json:2134` · `use-case-specification.md:1744` | “thuế ước tính dùng mặc định … Finance thấy việc cần khai” | UC10 vẫn yêu cầu Finance khai hồ sơ thuế. Trái QĐ-145a và `EP-12.md:356`. | Bỏ nhánh yêu cầu khai hồ sơ thuế và hiển thị thuế ước tính khi chưa có hồ sơ. |
| **Required** | `B.json:1300,1335` · `use-case-specification.md:3605,3641` | “cờ được khấu trừ điền sẵn theo hồ sơ thuế”; “Vendor (hồ sơ thuế)” | `QĐ-128a/m`, `QĐ-145a`, `EP-12.md:433` AC-13. Sai cả nguồn dữ liệu và giá trị mặc định. | Thuế in trên hóa đơn được điền sẵn không khấu trừ và tô kiểm. Người nộp hoặc Finance sửa theo chứng từ. Bỏ hồ sơ thuế khỏi dữ liệu UC32. |
| **Required** | `Diagrams/specs/CTX.json:47` | “dòng thuế, cờ GTGT được khấu trừ, hồ sơ thuế nhà cung cấp” | Luồng G22 vẫn đưa hồ sơ thuế vào hệ thống từ Finance sau khi UC67 đã rút. | Bỏ hồ sơ thuế nhà cung cấp khỏi G22, giữ dòng thuế và cờ khấu trừ theo chứng từ. |
| **Required** | `A.json:3275,3279,3292` · `use-case-specification.md:2327,2331,2345` | “duyệt cũng là quyết định đưa mục danh mục vào sử dụng”; “case B giữ bước IT đánh giá rồi đi một bước” | UC16 trực tiếp phủ định UC15 mới. `QĐ:589–590` (`QĐ-140c/d`), `EP-05.md:307–309`. | IT phụ trách phòng quyết đề xuất và bổ sung danh mục phòng qua UC15. Người duyệt chi chỉ quyết từng Request trả phí sau kiểm ngân sách. Bỏ case B khỏi UC16. |
| **Minor** | `A.json:3097,3103,3119–3123` | “Trưởng phòng gửi đề xuất CATALOG hoặc NEW_APPLICATION kèm lý do.” | `US-05-06` AC-19, AC-23 tại `EP-05.md:303,307`. UC15 chưa diễn đạt đầy đủ dữ liệu bắt buộc của đề xuất mới và trường hợp CATALOG chỉ chọn ứng dụng. | CATALOG chỉ có ứng dụng thì để trống gói, không lập BM-02. NEW_APPLICATION bắt buộc đủ bộ dữ liệu theo AC-23 trước khi gửi. |
| **Minor** | `A.json:3135–3137` · `use-case-specification.md:2295` · `use-case-traceability.md:39` | `US-05-18 … AC-1→AC-2` | `EP-05.md:825` AC-10 vẫn còn hiệu lực, quy định từ chối kể cả khi không có phương án thay thế. | Bổ sung truy vết AC-10 và ghi rõ thiếu phương án thay thế vẫn phải nhập lý do từ chối. |

UC15 đã khớp phần cốt lõi về hai loại đề xuất, BM-02, ý kiến bảo mật khi `SENSITIVE`, tạo ứng dụng và gói trước khi chấp nhận, kiểm tên hoặc tên miền, giữ ứng dụng khi từ chối. **Điểm chặn nằm ở UC16 và các UC còn dùng hồ sơ thuế.**

## Phần đã đọc và kiểm chứng

- Hai diff `778c144b`, `ec21388d` theo tệp liên quan và nội dung hiện hành.
- BE `DECISIONS.md` — D16-I/U/Z/AD/AI/AJ/AL, D19-1/2/3/11, D20-2.
- SPEC Đợt 3b v1.0 — thuật ngữ, luật cấp, danh sách, bằng chứng, gia hạn, chi phí, các đính chính liên quan, §16 và §17.
- Code BE — grant, source, DTO, evidence, query, assignment, carry, job thôi vai, cổng mở thu hồi, renewal, seat-month, shared-pool-line, running-uncommitted.
- Toàn bộ 20 tệp Prisma trong `prisma/models` qua bộ đối chiếu và kiểm bổ sung quan hệ.
- Decisions, BRD 4.24, Phạm vi 2.19, mainflows, Quy trình 1.17, tài liệu giải thích kho, các phần liên quan trong `BE-UserStory/src`, toàn bộ AC-1–17 của US-07-14.
- Diagrams specs, manifest, CTX, MF-1/3/4/5, SBF-11/15/17/18/19/20, nguồn SM-02, Use Case tools, specification, traceability, Logical ERD 4.1 và XML draw.io.
- Rules về context, audit, nguồn, đồng bộ, authoring và domain guardrails.

Chỉ đọc, không sửa tệp, không commit/push. Chưa chạy integration test BE hoặc kiểm trực quan PNG render. Kết quả đối chiếu code là kiểm tra tĩnh trên `origin/dev` cục bộ.

**Còn Required.**

