> Báo cáo **nguyên văn** của Codex `gpt-6.2-sol`, effort high, chỉ đọc, 22/12/2026. Readiness xác nhận (lượt 2) trên SPEC-G4-FIX 0.2 / PLAN 0.2 (`65224870e`).

**chưa sẵn sàng**. Bản 0.2 đã xử lý nhiều điểm của `egm/20`, nhưng còn ba chỗ chặn giao việc. H2 theo nghĩa đen làm hồi quy tiền VND có ký hiệu in nguyên văn. Một số luật H3 và A3/A4 vẫn cho kết quả sai ở ca nghiệp vụ thông thường. `origin/dev` cục bộ cũng chưa có bộ SPEC/PLAN/PROMPT mà Neon phải dùng.

Mình đối chiếu `HEAD 65224870e` với `origin/dev a89a1b89e`. `git diff` không thấy khác biệt trong `src/` và `test/integration/ai-assist/`. Dưới đây, **S**, **P**, **N** lần lượt chỉ SPEC, PLAN và PROMPT của gói. Đường dẫn mã nguồn rút gọn tính từ `src/modules/ai-assist/`.

[SPEC 0.2](/D:/FPT/FALL2026/worktrees/be-docs-coordinator/docs/reviews/packages/ai-fix-2026-12-18/SPEC-G4-FIX.md) · [PLAN 0.2](/D:/FPT/FALL2026/worktrees/be-docs-coordinator/docs/reviews/packages/ai-fix-2026-12-18/PLAN-G4-FIX.md) · [PROMPT Neon](/D:/FPT/FALL2026/worktrees/be-docs-coordinator/docs/reviews/packages/ai-fix-2026-12-18/PROMPT-G4-FIX-NEON.md) · [Báo cáo 0.1](/D:/FPT/FALL2026/worktrees/be-docs-coordinator/docs/reviews/packages/ai-fix-2026-12-18/egm/20-g4fix-main-3-roles-0.1-codex-astra.md)

## 1. Xác nhận từng mã của `egm/20`

### D-01 đến D-15

| Mã | Trạng thái | Bằng chứng 0.2 và phần còn thiếu |
|---|---|---|
| D-01 | MỘT PHẦN | `S:48–55,222`. Danh sách ĐVT giữ được `Cloud Backup Pro`. **Critical** — bỏ `\|` trước khi xác định ô ĐVT làm mất bằng chứng ô trống. Tên kết thúc bằng `Bộ` vẫn có thể bị cắt. **Sửa:** giữ ranh giới cột và ô trống khi tách hàng. |
| D-02 | MỘT PHẦN | `S:50–53,67,217–219`. Một hàng đơn lẻ có thể giữ phần tên là danh từ, nhưng hai hàng cùng có hậu tố như `người dùng` đủ để kích hoạt cắt cả hai. **Critical** — số hàng không chứng minh ĐVT của từng hàng. **Sửa:** chỉ cắt danh từ khi có bằng chứng ranh giới ĐVT của hàng đó, thêm đối chứng hai ô ĐVT trống. |
| D-03 | ĐÃ SỬA | `S:57–65,220,223`. Ưu tiên khớp trọn, yêu cầu neo tiền, dùng hàng tối đa một lần và xử lý hòa. MUT tương ứng vẫn thiếu lực, xem §3. |
| D-04 | ĐÃ SỬA | `S:48,61,69,221,224`. ĐVT và kỳ có thể đổi chỗ, kỳ lưu riêng, F3l khóa đúng ca từng thiếu. |
| D-05 | ĐÃ SỬA | `S:75–81,227–230`. Tổng có in chỉ bị xóa khi chính số đó thuộc đúng một chi tiết với cùng tiền. Dòng ghép có `Cộng 140000` không thỏa. |
| D-06 | MỘT PHẦN | `S:90–95,234–237`. Ca `RAM 8.00 GB` được loại. **Required** — “số cuối dòng” vẫn nhận cả `RAM (GB) 8.00` và `CPU (GHz) 2.50` trên chứng từ có mã ngoại. **Sửa:** yêu cầu nhận diện hàng tiền hoặc nhãn tổng, thêm ca hai số đo đứng cuối dòng và assert số lượt đọc. |
| D-07 | ĐÃ SỬA | `S:44,86,210`. F2g khóa việc VND suy ra từ `₫` không xác minh `1.500`. Cách viết mới gây hồi quy với **span ký hiệu có nguyên văn**, xem Mới-1. |
| D-08 | ĐÃ SỬA | `S:43,209,312`. H2 loại mọi nhóm có phần nguyên 0, kể cả âm. F2f có cả bằng chứng nhóm nghìn. |
| D-09 | ĐÃ SỬA | `S:107–119,251,253–257`. A1 có predicate riêng và đối chứng cho vai trò, phê duyệt, thao tác nghiệp vụ và JSON thường. |
| D-10 | ĐÃ SỬA | `S:125–140,146–158,267,276`. F11i xét vị ngữ gắn với PlanBoard nên quyền xuất PDF không biến thành phủ định sở hữu. |
| D-11 | MỘT PHẦN | `S:144–156,269,350`. Ma trận đã áp cả hai chiều model. **Critical** — `Em chưa được cấp PlanBoard của phòng` vẫn thỏa định nghĩa “mệnh đề có `phòng`” ở dòng 155. **Sửa:** xác định chủ ngữ của vị ngữ phủ định. `Của phòng` là phần bổ nghĩa, không phải chủ ngữ. |
| D-12 | MỘT PHẦN | `S:136,140,271–272`. Hai ca nêu đích danh SketchPad được chặn. **Critical** — `Em không dùng PlanBoard, cần SketchPad vì chưa được cấp tài khoản` vẫn có phủ định tài khoản cùng câu mà không buộc tài khoản thuộc PlanBoard. **Sửa:** chỉ nối hai mệnh đề khi tài khoản tham chiếu rõ cùng công cụ hoặc không có đối tượng cạnh tranh. |
| D-13 | MỘT PHẦN | `S:161–168,280–285`. Điều kiện đứng ngay trước loại ca “chưa có thời gian”. **Critical** — giới hạn số từ vẫn cho phép phủ định một nhóm công cụ không chứa dữ kiện. **Sửa:** đối chiếu phạm vi với nhóm/tên của fact và kiểm phần ngoại lệ sau dấu phẩy. Xem Mới-4. |
| D-14 | MỘT PHẦN | `S:146–153,286–288`. `Không có` đã ra `SILENT` cho fact đánh giá. **Required** — `Đang có` vẫn rơi xuống `Khác`, có thể giữ model `CONSISTENT` chỉ từ câu sở hữu. **Sửa:** ghi rõ các loại chỉ nói sở hữu/sử dụng ra `SILENT` đối với fact đánh giá và thêm VD model trả `CONSISTENT`. |
| D-15 | MỘT PHẦN | `S:180–184,298–303`. Các phản ví dụ cũ được chặn. **Required** — luật đếm từ và danh sách loại trừ vẫn nhận `Cần phần mềm để mọi thứ thuận tiện hơn`. **Sửa:** yêu cầu cụm mục đích nêu được hành động nghiệp vụ và đối tượng của hành động, thêm đối chứng chung chung ngoài danh sách từ cấm. |

### C-01 đến C-12 và bốn dòng test cũ

| Mã | Trạng thái | Bằng chứng 0.2 và phần còn thiếu |
|---|---|---|
| C-01 | ĐÃ SỬA | `S:17,305`, `P:64,74`. Persist `repairs` nội bộ, lọc ở `fieldsOf`, kiểm DB và GET. `completeReading` hiện đã trải `fields` vào bản ghi tại `invoice-reading-invocation.service.ts:126–136`. |
| C-02 | MỘT PHẦN | `S:71,212`, `P:74`. H3d đã bao quát một dòng và cộng nhiều dòng. **Required** — F3b chỉ có một dòng. **Sửa:** thêm D2 có hai dòng thực sự đóng góp, một số lượng `NEEDS_CHECK`, mọi lý do bố cục khác rỗng. |
| C-03 | MỘT PHẦN | `S:23,212`, `P:84`. Thứ tự hạ mức tin và `fields.quantity` đã khóa. **Required** — chưa có assertion giá trị file bên đối chiếu. **Sửa:** kiểm cùng fixture rằng giá trị file dùng để đối chiếu là `null` khi `fields.quantity` là `NEEDS_CHECK`. `invoice-reconciliation/reconciliation.policy.ts:19–39`. |
| C-04 | MỘT PHẦN | `S:186–188,291–292,355–356`, `P:78`. Đã giao sửa luật tất định ở cả lưu và dựng thẻ. **Critical** — thẻ có AI vẫn có nhánh `SILENT` → `ASK_MORE`, xem Mới-2. |
| C-05 | ĐÃ SỬA | `S:117–119,258`, `P:77`. Có fixture dưới 20 ký tự, đòi `questionSlots` bằng nhau và giữ nguồn gốc. Khi implement phải đi cả luồng cá nhân lẫn nhóm ở `analysis-context.policy.ts:86–95,135–143`. |
| C-06 | ĐÃ SỬA | `S:157–158,268`, `P:86`. `allowsHeldConsistency` chỉ chạy sau khi xác định kết quả `CONSISTENT`. |
| C-07 | MỘT PHẦN | `S:172,263,286`, `P:50–51,78`. Tên đảo dùng chung và có cả hai dạng nhãn. **Required** — VD chưa buộc đi qua `composeAnalysisContext`. **Sửa:** thêm một fixture `AnalysisFacts` có `toolName = Nimbus`, nhãn gói `Basic`, kiểm tên trên wire rồi dùng chính wire đó chạy quote đảo. `analysis-context.policy.ts:67–82`, `analysis-tool-names.policy.ts:123–153`. |
| C-08 | ĐÃ SỬA | `S:120,259`, `P:77,85`. Hai quote của cặp đều thuộc kiểm lúc lưu. F16b thiếu fixture để chứng minh đúng tầng, xem §2. |
| C-09 | ĐÃ SỬA | `S:180,303,324`. Đếm code point theo giới hạn 200 của `ai-contract-v2.types.ts:16–29`. |
| C-10 | ĐÃ SỬA | `P:19–33,62,72–73`. F1a có điểm vào `repair` và chuyển cả cụm ngày/kỳ. |
| C-11 | ĐÃ SỬA | `S:23,231,315`, `P:84`. Hạ theo chỉ số gốc trước khi xóa dòng tổng. F4f còn thiếu dữ liệu cụ thể, xem §2. |
| C-12 | ĐÃ SỬA | `S:85`, `P:73`. H5a nêu đích danh cả hai phép kiểm và F1b có quyền sửa `invoice-money-role.policy.ts`. |
| Test cũ — VD-43 | ĐÃ SỬA | `S:357`, `P:74`. F2 được sửa đúng tệp và thêm ca giữ kiểm lệch tích khi hàng không chứng minh được. |
| Test cũ — VD-40b, VD-49 | ĐÃ SỬA | `S:359`, `P:76`. Cả hai đổi và VD-40b có ca giữ luật ngày tham chiếu. |
| Test cũ — `analysis-findings` | ĐÃ SỬA | `S:356`, `P:78`. Cho đổi các ca chỉ phủ định việc dùng và giữ các ca phủ định việc có. |
| Test cũ — `analysis-context` | ĐÃ SỬA | `S:355`, `P:78`. F6 có quyền sửa ca ghi đè tất định. Khi đổi nguồn, cập nhật cả assertion `quote` thành `không có công cụ thiết kế` tại `analysis-context.policy.spec.ts:93–101`. |

### R-01 đến R-23

| Mã | Trạng thái | Bằng chứng 0.2 và phần còn thiếu |
|---|---|---|
| R-01 | ĐÃ SỬA | `S:27–31,201–203`, `P:63`. Có ba dấu phân cách, H1a chỉ là ngày số, H1d xét span ban đầu và `FUTURE_DATE` chạy cuối. |
| R-02 | MỘT PHẦN | `S:192,208,213–221,228`. VND mặc định và VND in ở F3f tháo phần mơ hồ chính. **Required** — vẫn thiếu mặc định `PDF_TEXT`, locale và các span neo ở những ca H3. **Sửa:** bổ sung mặc định fixture và các span theo §2. |
| R-03 | ĐÃ SỬA | `S:69,221`. H3c thay cả kỳ chuẩn hóa đúng nhưng không nguyên văn, F3i khóa trạng thái kỳ và số lượng. |
| R-04 | ĐÃ SỬA | `S:76–81,230`. Có nhánh riêng khi số không in, khóa `NEEDS_CHECK/null/NOT_VERBATIM`. |
| R-05 | ĐÃ SỬA | `S:232`. F5 đòi `-84.5`, khớp canonical của `invoice-span.policy.ts:139–151`. |
| R-06 | ĐÃ SỬA | `S:107–110,256`. Bỏ phần còn lại của cùng câu sau dấu chấm phẩy và giữ câu nghiệp vụ tiếp theo. |
| R-07 | MỘT PHẦN | `S:129,137,285`. Đã thêm `has` và `currently`. **Required** — cách viết nhóm trong ngoặc vẫn có thể được đọc là bắt buộc có trạng từ; thiếu VD `Our department has DataLens`. **Sửa:** ghi rõ nhóm trạng từ tùy chọn ở cả hai mẫu, có test `has` không trạng từ và `do not currently hold`. |
| R-08 | ĐÃ SỬA | `S:125,146–159`, `P:53–58,65,86`. Có `fact.code`, câu và mệnh đề, với thứ tự xử lý cụ thể. |
| R-09 | MỘT PHẦN | `S:180,184`, `P:79`. Đã khóa `STATES_TASK` bị hạ sẽ không được nâng lại. **Required** — chưa pin thứ tự đối với `NO_TASK` gốc có quote không hợp lệ và chưa nói rõ giữ `APPROVAL_WORDS` cho kiểm quote hiện có. **Sửa:** ghi A7 chỉ chạy trên `NO_TASK` gốc qua bước kiểm reading, giữ kỳ vọng hai ca `uploaded secret` và `phê duyệt` hiện hữu. `analysis-postcheck.policy.ts:352–357`, `analysis-postcheck.policy.spec.ts:32–39,60–77`. |
| R-10 | ĐÃ SỬA | `S:176,289–290`. Ngoại lệ cần cả câu khẳng định, có đối chứng `PlanBoard.`. |
| R-11 | MỘT PHẦN | `S:15,65,69,76`. Ngoại lệ xóa tổng rõ. **Required** — “cùng chuỗi chữ số” chưa xác định khác dấu và khác giá trị thập phân, ví dụ `10.00` và `1000`. **Sửa:** chỉ coi là đổi cách viết khi giá trị có dấu bằng nhau theo kiểu số đã chứng minh và span gốc có bằng chứng hợp lệ. |
| R-12 | ĐÃ SỬA | `S:228,314`. F4c có chính dòng tổng trong `taxLines`, kiểm giữ header và loại dòng dư. |
| R-13 | ĐÃ SỬA | `S:237,317`. F6d có đủ số chấm thập phân, một số nhóm nghìn và số phẩy thập phân. |
| R-14 | ĐÃ SỬA | `S:208,312`. F2e in `1.500`, có `7.300.000`, thiếu đơn giá nên H3 không can thiệp. |
| R-15 | MỘT PHẦN | `S:215,220,313`. F3h đã ghi hai bộ số, nhưng thứ hạng vẫn chọn hai hàng khác nhau ngay cả khi cho phép tái dùng. **Required** — sửa fixture theo MUT-F3 ở §3. |
| R-16 | MỘT PHẦN | `S:121,305,319`, `P:77`. Có integration v6. **Required** — cần giữ mọi đầu vào fingerprint giống nhau để chỉ phiên bản làm test đỏ. **Sửa:** seed bản `DONE` với fingerprint v6 của chính wire, `stepKinds` và provider mode sắp mở lại. `analysis-context.policy.ts:168–178`. |
| R-17 | MỘT PHẦN | `S:271–272,321`. Đã có đối chứng câu khác và tên khác. **Required** — F11e vẫn nối bằng `và`, trong khi `splitClauseSpans` hiện không tách `và`. Assertion “chỉ cùng câu, kể cả ngoài mệnh đề” chưa được khóa. **Sửa:** cho một biến thể cùng câu có dấu phẩy và ghi chính xác quote được xét. `analysis-postcheck.policy.ts:33–34,67–75`. |
| R-18 | ĐÃ SỬA | `S:182,302,324`. Có `de` thật trong lý do pha dấu. |
| R-19 | ĐÃ SỬA | `P:72–73,82`, `N:19`. F1a và F1b là hai commit rõ ràng. |
| R-20 | ĐÃ SỬA | `P:11`, `N:25,29`. Hai đường dẫn báo cáo có ngoại lệ ghi xuyên task. |
| R-21 | MỘT PHẦN | `P:90–94`. Đã có số trước/sau, hồi quy và giới hạn hai vòng. **Required** — thiếu phân tổ theo họ, thiếu chuyển mức tin của ô vẫn đúng và thiếu giới hạn đường chạy của replay. **Sửa:** báo chuyển `value/status` từng ô, tổng theo họ và ghi rõ sau F2 chỉ chốt phần Hóa đơn, sau F7 mới áp cổng Phân tích. `SPEC-G4.md:220`, `replay/README.md:5–7`. |
| R-22 | CHƯA | **Required** — `N:5,7–10` yêu cầu bản 0.2 trên `origin/dev`. `git ls-tree origin/dev` không có cả ba tệp. SPEC ở `HEAD` có blob `b6cf7d4686e620ae9f04b9bf0d87fd933b8f23f4`. **Sửa:** sau khi duyệt, đưa trọn bộ lên ref giao và ghi SHA/blob đã xác nhận trong tin giao Neon. |
| R-23 | ĐÃ SỬA | `S:342`, `N:11`. Cấm đủ ba thư mục, kể cả qua script hoặc liên kết. |

## 2. Chạy nhẩm VD-F

Đã lần theo **84 VD-F** và ba ca mức I trên mã hiện có cộng các luật mới. Bảng dưới ghi những VD có kết quả lệch hoặc còn thiếu đầu vào ảnh hưởng trực tiếp tới assertion.

| VD | Mức | Kết quả chạy nhẩm và câu sửa đề xuất |
|---|---|---|
| F1b, F1c, F1d, F1f | Required | `S:198–203`, `invoice-span.policy.ts:208–223,501–507`. F1c không ghi nguồn. F1d/F1f ghi `HÓA ĐƠN …`, còn F1b không ghi span model. Thiếu span trong nguồn có thể cho `NOT_VERBATIM` thay vì kiểm được H1a/H1c hoặc ngày tương lai. **Sửa:** in rõ từng ngày trong `sourceText`, ghi `header.issuedOn`, và khóa mặc định `PDF_TEXT`. |
| F2c, F2d, F2f, F2g, F5b | Required | `S:192,206–210,233`. F2c/F2d/F2f chưa chỉ định ô tiền. F2g và F5b không đánh dấu rõ ngoại lệ VND mặc định. Nếu fixture tự nối `VND` vào F2g, nó mất điều kiện thử VND suy ra. **Sửa:** ghi `header.taxTotal.text` cho F2c/d/f và ghi nguồn đầy đủ, không nối dòng VND, cho F2g/F5b. |
| F3b, F3g | Required | `S:57–67,212,217`. Mô tả dính cả ĐVT và số lượng, trong khi H3a ghi “phần liền sau … tới hết một từ”. Cách đọc chỉ nhận một token không ghép được hai VD. **Sửa:** cho khớp một tiền tố liên tiếp của các ô ĐVT/kỳ/SL, kết thúc tại biên từ, rồi ghi rõ unit price/amount model làm neo. |
| F3c, F3d, F3f, F3g–F3g3, F3h, F3i, F3j, F3l | Required | `S:213–224`. F3d thiếu hàng nguồn. Nhiều hàng thiếu mô tả model hoặc ít nhất một span tiền khớp để H3a chạy. F3f ghi locale `en` nhưng nguồn in VND, nên phải ghi rõ model cũng trả VND. F3g2 đòi `C` cho ô ĐVT trống trong khi cách xác định ô trống chưa có. **Sửa:** cho từng hàng ghi năm span model hoặc dẫn chiếu một fixture nền rõ ràng. F3g2 ghi dạng có biên ô và điều kiện riêng nếu vẫn muốn hạ mức tin. |
| F3b mức I (2) | Required | `S:212,305`, `invoice-reading/prefill/invoice-prefill.policy.ts:371–383`. Assert `review = CHECK` một mình vẫn xanh nếu không điền số lượng, vì nhánh `NONE` cũng là `CHECK`. **Sửa:** dùng fixture D1 không có lý do bố cục khác, assert `quantity = 1`, `origin = READ`, `review = CHECK`, và hai `{path,text}` đúng. |
| F4, F4d, F4f | Required | `S:226,229,231`, `invoice-money-role.policy.ts:87–103`. F4 thiếu dòng nguồn chứa nhãn đầy đủ. F4d chưa ghi hai `taxLines` của model. F4f thiếu cả nhãn tổng và ba giá trị để kiểm điều kiện tổng gấp đôi tổng chi tiết. **Sửa:** ghi nguồn và span, dùng F4c làm nền cho F4f, đưa dòng tổng lên đầu và thêm tiền vào nhãn chi tiết cuối. |
| F6, F6b, F6c, F6d | Required | `S:90–95,234–237`, `invoice-reading-run.service.ts:49–54`. F6 biến thể có `VND` sẽ ra `vi` nếu fixture mặc định cho model trả VND như dòng 192. `invoiceLocale` còn fallback theo `header.currency`. **Sửa:** ghi F6 `header.currency = null` cho cả hai biến thể và ghi từng `header.currency` của nhóm F6. Với F6b vế thứ hai, ghi `null` để khóa fallback `vi`. |
| F7b | Required | `S:244`, `ceiling-span.policy.spec.ts:244–252`. “Có năm” chưa khóa năm xác minh được và ngày ký khác `null`. **Sửa:** dùng đầu vào VD-49b và assert `signedOn = 2027-01-12 VERIFIED`. |
| F10h | Required | `S:18,108–111,257`, `invocation/text-fold.policy.ts:16–22`. `fold` đổi chữ hoa thành chữ thường. Nếu kiểm enum trên chuỗi đã fold, mất điều kiện phân biệt `distinct` thông thường với `DISTINCT`. **Sửa:** nhận diện động từ trên bản đã fold, kiểm token enum viết hoa trên đoạn gốc. |
| F16b | Required | `S:120,259`, `analysis-postcheck.policy.ts:247–257`. Chỉ có `quoteA`, chưa có hai Request, `pairTask`, `quoteB` hay relation. Test có thể xanh do cặp đã bị loại ở `postCheck`, trước đường lưu cần kiểm. **Sửa:** dùng cặp `SAME` với `quoteB` hợp lệ, khóa cặp còn sau `postCheck` rồi biến mất ở `toStoredReadings`. |
| F11e, F11h | Required | `S:136,158,271,275`. F11e chưa chứng minh hành vi ngoài mệnh đề. F11h chỉ ghi “câu _Đang có_”, thiếu tên và plan cụ thể để phân biệt guard trùng tên với thiếu anchor. **Sửa:** bổ sung biến thể dấu phẩy cho F11e và ghi F11h bằng một nhãn fact không gói, một Request trùng tên có gói, một quote khẳng định nguyên văn. |
| F12, F12e, F12f | Required | `S:163–167,280,284–285`. F12 và F12f dùng danh từ trực tiếp, còn mẫu viết nhóm từ đệm trong ngoặc mà chưa ghi rõ tùy chọn. `{phủ định} {công cụ}` phải là một mẫu hợp lệ để hai ca dương chạy. **Sửa:** ghi số từ đệm là `0 hoặc 1 cụm` ở tiếng Việt. Giữ vế `của Adobe` làm đối chứng cho chính A4. |
| F17 và đường có AI | Critical | `S:188,291`, `analysis-model-view.service.ts:82–93`, `analysis-findings.policy.ts:43–46`. F17 **không AI** chạy nhẩm ra `CONSIDER` như bảng. Cùng lý do qua model, A3 ghi `SILENT`, view giữ nó và thẻ vẫn có thể lên `ASK_MORE`. **Sửa:** thêm ca đi hết đường lưu → mở thẻ và chốt cách tính mức thẻ cho quan hệ `SILENT` sinh từ phủ định chỉ về việc dùng. |

Mức I (1) cần fake AI trả **ít nhất một quote khác `null`** và assert đúng quote đó trong payload lưu, nếu không điều kiện “trích dẫn có trong lý do gốc” có thể đúng rỗng. Mức I (3) cần seed bản `DONE` với cùng wire như R-16. Với mức I (2), giữ cả assertion DB có `repairs`, `parsed` vẫn `null` và GET trả đúng trường nghiệp vụ sau khi lọc. `S:305`, `P:74,77`.

## 3. Kiểm từng MUT-F

**Đỏ** dưới đây là kết quả suy ra từ fixture và assertion,  chưa phải kết quả thực thi mutation test.

| MUT | Kết luận chạy nhẩm | Bằng chứng và sửa nếu cần |
|---|---|---|
| F1 | Đỏ cả hai nhánh với fixture đầy đủ | `S:198–199,311`. F1 bắt hạ mức tin, F1b bắt giữ rỗng ở chứng từ Anh. Hoàn chỉnh F1b như §2. |
| F2 | Đỏ cả năm nhánh với fixture đầy đủ | `S:204–210,312`. Có đối chứng số ngược lại, chỉ một nhóm, quantity, phần nguyên 0, VND suy ra. F2g phải bỏ dòng VND mặc định. |
| F3 | **Required — chưa bảo đảm đỏ** | `S:57–67,213,215,218,220,223,313`. F3e có thể vẫn không sửa nếu model đã chép đúng mọi ô. F3h vẫn chọn hàng khác do khớp tiền riêng. F3k vẫn không có ứng viên `Cloud` vì `Pro` không phải đuôi cột. **Sửa:** F3e cho model quantity sai với hàng không cân. F3h cho cả hai dòng model cùng neo tiền hàng đầu, hàng sau còn khớp đơn giá và phải sửa thành tiền. Tách mutant bỏ neo tiền và bỏ ưu tiên khớp trọn, dùng ứng viên thực sự cạnh tranh cho từng mutant. |
| F4 | Đỏ ba nhánh với fixture đầy đủ | `S:228–230,314`. F4c có dòng tổng trong `taxLines`. F4d cần hai detail span rõ. F4e phải khóa cả `NOT_VERBATIM` và trạng thái. |
| F4b | **Required — thiếu fixture** | `S:231,315`. **Sửa:** dùng fixture ba dòng theo §2 và assert cả giá trị lẫn trạng thái của hai nhãn còn lại. |
| F5 | Đỏ | `S:233,316`. Với `$` và `SGD`, bỏ kiểm mã tiền khác sẽ điền `USD`. |
| F6 | Đỏ cả ba nhánh với fixture đầy đủ | `S:234–237,317`, `invoice-reading-run.service.ts:49–54`. Biến thể F6 thêm `2.400.000` bắt sai thứ tự. F6c bắt đếm cả số đo và bỏ điều kiện ngoại tệ. F6d bắt bỏ điều kiện phẩy thập phân. |
| F7 | Đỏ với fixture có ngày ký hợp lệ | `S:243–244,318`. Khóa F7b bằng VD-49b để mutant xóa ngày thật. |
| F8 | **Required — ba nhánh rõ, nhánh v6 chưa khóa** | `S:254,256,258,305,319`. F10e, F10g và F16 phân biệt ba nhánh đầu. **Sửa:** dùng cùng đầu vào fingerprint cho bản `DONE` v6 và lượt mở lại. |
| F9 | **Required — nhánh từ mong muốn có thể sống** | `S:137,268–277,320`. Ba nhánh đầu có ca phân biệt. Trong F11k, `cần dùng` và `muốn có` có thể đã trượt mẫu khẳng định có trạng từ, nên xóa guard mong muốn vẫn `SILENT`. **Sửa:** thêm `Em muốn được cấp PlanBoard` hoặc một câu được xác nhận khớp trọn mẫu khẳng định còn lại, rồi khóa `SILENT`. |
| F10 | **Required — trỏ sai nhánh thứ ba** | `S:136,272,284,321`. F11d và F11e2 bắt hai nhánh đầu. F12e vế sau chạy A4, không chạy chuyển `_Không dùng_` thành `_Không có_` của A2. **Sửa:** thêm `Em không dùng PlanBoard và chưa được cấp tài khoản SketchPad`, khóa `SILENT`, dùng ca đó cho mutant bỏ “hết ý” sau `tài khoản`. |
| F11 | Đỏ cả hai nhánh | `S:282,284,322`. F12e vế “thời gian” bắt bỏ điều kiện liền trước. F12c bắt việc tự sinh từ model `SILENT`. |
| F12 | Đỏ | `S:153,176,290,323`. Bỏ hẳn `isLabelCopy` mở đường để giữ `CONSISTENT` cho quote `PlanBoard.`. |
| F13 | Đỏ cả ba nhánh | `S:299,301–303,324`. Có cụm chung chung đủ dài, `de` trong lý do pha dấu và câu 250 code point. |
| F14 | Đỏ | `S:148,287,325`. F13b sẽ ra `CONTRADICTS` nếu dùng loại `Không có` cho fact đánh giá. |
| F15 | Đỏ | `S:188,291,326`, `analysis-findings.policy.ts:43–46`. Giữ mẫu cũ làm F17 không AI lên `ASK_MORE`. |
| F16 | **Required — nhánh prefill có thể xanh giả** | `S:212,305,327`, `invoice-prefill.policy.ts:378–383`. Hai nhánh `repairs` có DB và GET để bắt. **Sửa:** prefill cần assert cả số lượng điền sẵn, `origin = READ` và `review = CHECK` trong D1 không có lý do kiểm khác. |

## 4. Lỗi mới do bản 0.2

| Phát hiện | Mức | Bằng chứng và câu sửa đề xuất |
|---|---|---|
| **Mới-1. H2 chặn cả VND đã xác minh từ ký hiệu in** | Critical | `S:44,86,344–361`, `invoice-span.policy.ts:163–172,479–492`, `invoice-number-style.spec.ts:91–154,258–268`. Điều kiện “chỉ khi `VND` có nguyên văn” làm `VNĐ 649.000`, model chép `VNĐ`, mất kết quả `649000 VERIFIED`. Ca `₫649,000` cũng mất `VERIFIED` dù cổng H2 có thể phục hồi giá trị ở mức C. Hai ca cũ vắng khỏi §6.1. **Sửa:** giữ nhánh nhóm nghìn khi **span tiền tệ gốc có nguyên văn và đã quy đổi ra VND trước OCR**. Chỉ loại VND suy ra theo H5b. Thêm đối chứng song song F2g với model chép nguyên văn `₫` và `VNĐ`. |
| **Mới-2. A8 hạ quan hệ nhưng thẻ vẫn nâng mức** | Critical | `S:149,188,291`, `analysis-model-view.service.ts:82–93`, `analysis-findings.policy.ts:43–46`. View giữ quan hệ `SILENT`, còn `heldFinding` dùng bất kỳ quan hệ khác `CONSISTENT` để nâng mức. **Sửa:** chốt riêng kỳ vọng ca có AI, dùng VD đi hết đường lưu và dựng thẻ. Nếu giữ mức `CONSIDER` như A8 ghi, giao F6 quyền sửa `rules/analysis-findings.policy.ts` và khóa các căn cứ `ASK_MORE` còn hiệu lực. |
| **Mới-3. A3 cho tín hiệu phòng từ phần bổ nghĩa** | Critical | `S:148,155`. `Em chưa được cấp PlanBoard của phòng` chứa `phòng` và rơi vào nhánh `CONTRADICTS`, dù chủ ngữ là `Em`. **Sửa:** chỉ chấp nhận chủ ngữ của chính vị ngữ phủ định đại diện phòng/nhóm. Khóa ca “của phòng” bằng cả hai đầu ra model. |
| **Mới-4. A4 bỏ điều kiện tương ứng phạm vi** | Critical | `S:140,163–168,263,280`, `analysis-held-tool.policy.ts:18–24,39–49,69–76`. Với fact FormKit, `Phòng em chưa có ứng dụng chỉnh ảnh nào` đạt mẫu hình thức. `Phòng em chưa có ứng dụng nào, ngoại trừ FormKit` cũng có thể qua “hết ý” tại dấu phẩy. **Sửa:** đối chiếu loại công cụ với phạm vi của fact, kiểm vế ngoại lệ trước khi giữ `CONTRADICTS`, và bổ sung phạm vi phù hợp cho fact `FK` trong VD-F12. |
| **Mới-5. H1c có thể phục hồi ngày model không in** | Critical | `S:29–31`, `P:63`, `invoice-span.policy.ts:208–223`. PLAN cho chạy các bước phục hồi khi giá trị rỗng, bao gồm `NOT_VERBATIM`. H1c chỉ nêu ngày đọc hai cách và chứng từ Việt. Với nguồn in `15/07/2026` và model trả `04/07/2026`, cách triển khai này sẽ đưa ngày không in vào ô điền sẵn. **Sửa:** H1c chỉ phục hồi span số có nguyên văn bị `AMBIGUOUS`. H1d là nhánh riêng khi có bằng chứng bỏ dấu và đúng một ngày. |
| **Mới-6. §6.1 chỉ sai tệp chứa các ca mô tả** | Required | `S:358`, `P:11,74`, `invoice-reading/invoice-description-evidence.policy.spec.ts:89–136,258–293`, `invoice-span-guards.policy.spec.ts:102–133`. `Consulting 11`, một ca `Visio Plan 2 2` và `Product 2 2 2 4` nằm trong `invoice-description-evidence.policy.spec.ts`. F2 chưa được sửa tệp này. **Sửa:** tách đúng hai dòng tệp ở §6.1 và thêm `invoice-description-evidence.policy.spec.ts` vào cột Test của F2. |
| **Mới-7. §6.1 đòi sáu ca VD-24b đổi nhưng A2 không nhận đủ sáu** | Required | `S:134–137,150–153,349`, `analysis-postcheck-vd.policy.spec.ts:186–204`. `Em dùng Figma cho ticket No. 2` và các ca `không chỉ dùng` sau khi bỏ ngoại lệ còn `dùng Figma`, thiếu trạng từ nếu đọc mẫu A2 theo nghĩa bắt buộc. Khi đó loại `Khác` biến model `CONTRADICTS` thành `SILENT`. **Sửa:** ghi rõ trạng từ khẳng định là tùy chọn hoặc giữ kỳ vọng `SILENT` ở các ca SPEC không định nâng. Khóa sáu kỳ vọng theo từng câu. |
| **Mới-8. Bỏ dấu toàn bộ làm đỏ VD-24c `nốt`** | Required | `S:18,125,153,344–361`, `analysis-postcheck.policy.ts:35–39,112–118`, `analysis-postcheck-vd.policy.spec.ts:118–131`. `nốt` thành `not` nếu dùng bản bỏ dấu cho cả phủ định dự phòng ở loại `Khác`. Test cũ đòi giữ `CONSISTENT`, §6.1 không cho đổi. **Sửa:** ghi ngoại lệ rõ cho `clauseHasNegation` ở nhánh `Khác`, giữ kiểm dấu và cách xử lý nguồn pha dấu như hiện nay. |
| **Mới-9. F16 được giao cho hai task độc lập** | Required | `S:258,327`, `P:7,74,77,82`. F2 ghi `F16` ở cột **VD**, F5 cũng nhận F16. F2 thực tế cần MUT-F16 của hóa đơn. **Sửa:** xóa `F16` ở cột VD của F2, giữ MUT-F16 và giữ VD-F16 ở F5. |
| **Mới-10. Ranh giới quyền sửa khi chia `repair/` chưa khép kín** | Required | `P:12–13,19,62,73–74`. PLAN yêu cầu tách hàm theo từng luật và giữ giới hạn tệp/hàm, nhưng F2 chỉ cấp đúng hai tệp `repair/` đã nêu. Tên `AGGREGATE_TAX_LABEL` trong cột Tệp cũng chưa nói rõ cách dùng chung từ trong `repair/` khi điểm vào duy nhất được giữ. **Sửa:** ghi rõ phần sửa thuế nằm ở tệp nào, dùng cùng predicate nhãn tổng cho H4b và xóa dòng tổng, và liệt kê chính xác từng tệp bổ sung nếu PLAN yêu cầu tách. |
| **Mới-11. Replay chưa chứng minh các nhánh mới ngoài policy** | Required | `S:188,305,331–342`, `P:90–94`, `replay/README.md:5–7`. Replay mô tả chạy `mapInvoice` và `postCheck`. Các assertion về prefill, DB/GET, A8 tất định và lúc lưu quote cần đường gọi khác. **Sửa:** thêm chúng vào danh sách phạm vi đo bằng test, và ghi riêng số replay policy sau F2/F7 trong PROGRESS. |

**Phần chưa kiểm.** Đây là xác nhận tĩnh theo persona, với các kết quả chạy nhẩm dựa trên tài liệu và mã hiện có. Không chạy test, mutation runner, replay, PostgreSQL, CI, nightly hoặc AI. Không gọi mạng, không sửa hay tạo tệp, không commit và không mở ba thư mục chấm kín. Kết quả cổng và ref giao sau khi cập nhật vẫn chưa được kiểm chứng.

**chưa sẵn sàng**

