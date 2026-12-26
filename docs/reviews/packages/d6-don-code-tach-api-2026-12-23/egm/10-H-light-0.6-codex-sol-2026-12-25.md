**Chưa sẵn sàng giao coder AI.** Ba điểm cần xử lý trước là phạm vi chặn Request K1 năm ở H3, đường trả lỗi khi gắn chứng từ ở H4, và thời điểm dùng bản đọc AI ở H2. Phần H5 cũng còn một chỉ dẫn có thể làm `termCutAt` sai với Request dùng đến cuối năm.

Mình soát tuần tự bốn vai trên [SPEC-D6-H 0.6](D:/FPT/FALL2026/worktrees/be-docs-coordinator/docs/reviews/packages/d6-don-code-tach-api-2026-12-23/SPEC-D6-H.md) và phần H của [PLAN-D6-HIJKL 0.7](D:/FPT/FALL2026/worktrees/be-docs-coordinator/docs/reviews/packages/d6-don-code-tach-api-2026-12-23/PLAN-D6-HIJKL.md). `SPEC` và `PLAN` bên dưới chỉ hai tệp này. Đã đối chiếu báo cáo 08, bảng xử lý, sổ quyết định và BRD liên quan. `src/`, `prisma/`, `test/` không có diff với `origin/dev` `f40d30661`. Bằng chứng G4 lấy từ ref cục bộ `origin/feat/ai-g4-fix` `f1254e6fb`.

## 1. Zoom Out

**Z-1 · Critical — H4 có sẵn đường gắn tệp trả đúng mã lỗi.** `PLAN:75–76`. Với một tệp đã gắn vào hồ sơ khác, coder có thể gọi `CatalogApi.attachEvidence` rồi đưa lỗi thẳng qua `toEvidenceApiException`. Facade đó trả `DocumentAttachRefusedError`, trong khi mapper chỉ nhận `EvidenceFileInvalidError` cho mã mà SPEC yêu cầu. Cách này bỏ sót ca lỗi chính dù ca bốn tệp vẫn qua test. Bằng chứng `src/modules/catalog/public/catalog.api.ts:436–457`, `src/modules/catalog/contract/contract-evidence.service.ts:32–68`, `src/infrastructure/http/errors/evidence-errors.ts:6–16`.

**Chữ thay** — “Sau `markClosed`, nếu danh sách có phần tử, gọi `CatalogApi.attachRequiredEvidence(tx, actor, { owner, purpose, documentIds })` trong cùng giao dịch. Danh sách rỗng bỏ qua. Dùng kiểm số lượng, trùng UUID, thứ tự khóa và chuyển lỗi của facade này. Ánh xạ `EvidenceFileInvalidError` qua `toEvidenceApiException`.”

**Z-2 · Required — H3 đặt một hàm thuần vào cả đường TypeScript và đường SQL.** `PLAN:63–66`. Ứng dụng chỉ có gói K1 năm có thể biến mất khỏi trang gói nhưng vẫn hiện ở trang ứng dụng hoặc vẫn trả `planCount = 1`. Hàm chạy trên một đối tượng TypeScript cũng không trực tiếp lọc được trước phân trang trong Prisma. Bằng chứng `src/modules/catalog/requestable-software/requestable-software.repo.ts:28–37,79–82,110,120–126,158`.

**Chữ thay** — “Dùng một điều kiện TypeScript cho các đường kiểm Request. Trong catalog, bổ sung điều kiện loại đúng cặp `K1` và `referenceCommitmentMonths = 12` vào `REQUESTABLE_PLAN`. Dùng điều kiện đó cho `plans.some`, `planCount`, danh sách và chi tiết gói. Gói có kỳ `null` giữ khả năng xuất hiện như hiện tại.”

**Z-3 · Required — H1 có thể tạo hai đường đọc độ phủ hóa đơn lô.** `PLAN:26–37`. Lô mua cho Request có thể được hóa đơn liên kết qua Request bao phủ. Nếu dịch vụ mới tự ghép dữ liệu theo `licenseLotId`, còn `evaluateLotStates` dùng đường cũ, cùng lô có thể xuất hiện trong danh sách nhưng tác vụ đã đóng. `lotCoverage` đã ghép dữ liệu lô với `coveredLotIds`. Bằng chứng `src/modules/requests/purchase-invoice/period-coverage/purchase-invoice-period-coverage.service.ts:31–39`, `src/modules/requests/purchase-invoice/purchase-invoice-missing-periods-query.service.ts:372–384`.

**Chữ thay** — “Mở rộng `PurchaseInvoiceCoverageService.lotCoverage` để trả dữ liệu lô đã đọc cùng `coveredIds`. `unpaidLots` lấy ID ứng viên rồi dùng kết quả này để phân loại và tính hạn. `evaluateLotStates` dùng cùng kết quả và cùng hàm phân loại.”

**Z-4 · Required — H5 #13 cần giới hạn truy vấn theo ID, chỉ chuyển test đọc giá sang integration.** `PLAN:82`. Gọi `pricesOfMonth` cho một dòng trong kho nhiều dòng mà thực hiện đúng mệnh đề `WHERE` đã ghi sẽ đọc cả lịch sử đủ tháng của các dòng khác. Chỉ ca đọc giá phụ thuộc câu `DISTINCT ON` mới cần PostgreSQL. Tệp unit hiện còn các ca riêng về ghi mốc giá và upsert. Bằng chứng `src/modules/catalog/subscription-line/subscription-line.repo.ts:85–105`, `src/modules/catalog/subscription-line/subscription-line.repo.spec.ts:6–39,41–84`.

**Chữ thay** — “Giới hạn lịch sử theo `lineIds` đầu vào và `effective_month <=` ngày đầu tháng cần đọc. Giữ đường trả rỗng, giá lịch sử bằng 0, giá hiện tại khi chưa có lịch sử và `tx`. Chuyển ca đọc giá sang integration. Giữ các unit test của `recordPriceChange`.”

## 2. Inventive Catalyst

**V-1 · Critical — H3 gọi việc gửi lại hồ sơ cũ là xin mới.** `SPEC:50–56,95`, `PLAN:64`. Lan đã gửi Request K1 năm, được trả về để bổ sung lời nhắn rồi gửi lại chính ID đó. SPEC mới yêu cầu 409. Mã khóa bản ghi cũ, cập nhật luồng của bản ghi đó và đọc lại cùng ID. Hồ sơ duyệt nợ giới hạn mục này ở *xin mới*, còn `QĐ-129f` có vế dành cho Request đã có. Chưa thấy quyết định mở rộng sang hồ sơ đã gửi. Bằng chứng `Decisions/project-decisions.md:599`, `coordinator/2026-12-25/DOT-6-TAT-CA-DE-DUYET.md:249`, `src/modules/requests/request-intake/request-resubmission.service.ts:49–67`.

**Chữ thay** — “Kiểm `PLAN_NOT_OFFERED` khi gửi để hình thành một yêu cầu cấp mới, gồm lần gửi đầu của bản nháp. Request đã gửi rồi bị trả về để sửa đi theo luồng gửi lại hiện hành trên cùng ID. Bỏ chỉ dẫn thêm chặn trong `RequestResubmissionService` và sửa VD-H3e cùng MUT-H3 theo ranh giới này.”

*Đánh đổi:* API gửi lần đầu và API gửi lại cần hai kỳ vọng kiểm thử riêng.

**V-2 · Required — H2 đòi cùng bản đọc với Finance và đồng thời cố định kết quả từ lúc nộp.** `SPEC:29–35`, `PLAN:48–54`. Lúc nộp, tệp thứ nhất còn đang đọc và tệp thứ hai đã trả tên Figma. Trước lúc ký, tệp thứ nhất đọc xong. Bộ chọn đối soát hiện hành sẽ ưu tiên tệp thứ nhất. Nếu coder hiểu “dùng đúng bản đọc” là phải trùng cả lúc ký, họ phải tính lại cờ đã lưu hoặc phải đóng băng toàn bộ đối soát sớm hơn thiết kế hiện tại. Bằng chứng G4 `src/modules/ai-assist/invoice-reconciliation/invoice-reconciliation.service.ts:24–49,53–71`.

**Chữ thay** — “Xem trước và nộp dùng cùng quy tắc chọn bản đọc với Finance tại thời điểm gọi. Sau khi nộp, Finance đọc `sellerName` và `SELLER_NAME_DIFFERS` đã lưu trên hóa đơn. Các ô đối soát tiếp tục chọn bản đọc theo cơ chế hiện tại. Kiểm ca tệp đứng trước hoàn tất sau lúc nộp.”

*Đánh đổi:* Tên người bán đã lưu và các ô đối soát hiện tại có thể đến từ hai tệp khác nhau.

**V-3 · Required — H1 dùng chung dữ liệu nhưng cần hai điều kiện thời gian khác nhau.** `SPEC:11,15–20`, `PLAN:37–39`. Lô mua hôm nay có thể có tác vụ mở trước hạn, trong khi danh sách chỉ hiện sau hạn. Ở đầu kia, nếu áp thẳng cửa sổ đối soát 13 tháng của PLAN, tác vụ `ENDED` của lô 12 tháng rưỡi có thể mở lại dù lô đã ra khỏi cửa sổ 12 tháng của SPEC. Bằng chứng `src/modules/requests/invoice-task/invoice-task-sweep.service.ts:24–25,116–147,193–211`, `src/modules/requests/purchase-invoice/purchase-invoice-missing-periods-query.service.ts:224–231`.

**Chữ thay** — “Danh sách và lượt quét dùng chung ứng viên và hạn nộp. Lượt quét có thể mở tác vụ trước hạn. Danh sách và số đếm chỉ nhận `today > dueOn`. Nhánh mở lại `DONE/ENDED` của lô chỉ áp dụng khi `addMonths(today, -12) <= purchasedOn <= today`, kể cả khi truy vấn đối soát đọc phạm vi rộng hơn.”

*Đánh đổi:* Cần kiểm riêng ngày đúng hạn và mốc đủ 12 tháng.

**V-4 · Required — H5 #19 gọi sai hàm cho Request dùng đến cuối năm.** `SPEC:73,99`, `PLAN:83`. Request K2 gửi giữa tháng 11 với hai tháng đã định giá, cấp trong tháng 12 cùng năm, hợp đồng hết 15/01. Gọi `termRunOf` trực tiếp có thể báo cắt tại 15/01. Luồng xem trước dùng `termRunWithFlagOf`, vốn giữ mốc 31/12 trong cùng năm gửi. Bằng chứng `src/modules/requests/access-request/request-facts.service.ts:282–295`, `src/core/term-limit.ts:184–228`, `src/modules/requests/request-view/request-cost-view.service.ts:52–64,82–92`.

**Chữ thay** — “Tính riêng `cost.termCutAt` bằng `termRunWithFlagOf`, truyền ngày bắt đầu theo thứ tự đã nêu, `termUntilYearEnd`, ngày gửi theo lịch nghiệp vụ và ngày hết hợp đồng. Lấy riêng `cutAt` từ kết quả. Thêm ca gửi và cấp trong cùng năm với hợp đồng hết sau 31/12, kỳ vọng `null`.”

*Đánh đổi:* Đường chi tiết cần thêm ngày gửi và cờ cuối năm dù chỉ trả thêm kết quả cắt hạn.

**V-5 · Required — H4 hứa cùng mã lỗi cho mọi số lượng vượt ba, nhưng DTO có trần riêng.** `SPEC:61,97`, `PLAN:75`. Bốn UUID hợp lệ tới service và nhận `EVIDENCE_FILE_INVALID/TOO_MANY`. Hai mươi mốt UUID bị DTO `.max(20)` từ chối trước khi vào service. Sửa mô tả OpenAPI thành “0–3” không thay đổi kết quả này. Bằng chứng `src/infrastructure/http/dto/evidence-files.dto.ts:4–11`, `src/core/evidence/evidence-files.policy.ts:11–20`.

**Chữ thay** — “Thân sai định dạng hoặc vượt trần nhận 20 phần tử của DTO trả `422 VALIDATION_ERROR`. Danh sách đúng định dạng từ 4 tới 20 phần tử trả `422 EVIDENCE_FILE_INVALID`, `problem = TOO_MANY`. Hai trường hợp đều không đóng phiếu.”

*Đánh đổi:* Client phân biệt lỗi định dạng với lỗi giới hạn nghiệp vụ.

## 3. Comprehension

**Tài liệu đề xuất gì.** Lát H bổ sung lô khóa vào màn thiếu hóa đơn, đưa tên người bán từ bản đọc AI vào cảnh báo đã lưu và cho Finance gắn chứng từ khi đóng phiếu lệch. Lát này cũng giới hạn việc xin gói K1 năm cũ và sửa ba mục nhỏ về truy vấn hoặc hiển thị.

**Hệ thống hiện tại theo tài liệu.** Lượt quét đã xét lô khóa nhưng màn thiếu hóa đơn chưa có dòng lô. AI có trường tên người bán từ model, song đường ghi hóa đơn chưa dùng trường đó. Danh mục vẫn có thể chứa gói K1 năm cũ, còn phiếu lệch hiện đóng được mà chưa gắn được chứng từ.

**H-1 · Required — H2 chưa định nghĩa bản đọc nào đủ điều kiện.** `SPEC:29–30`, `PLAN:44–49`. Nếu tệp đầu có bản OCR hoàn tất và tệp thứ hai có bản đọc lớp chữ PDF, “tệp đứng trước nhất có bản đọc hoàn tất” chọn tệp đầu. Mã Finance loại OCR trước khi chọn tệp, ưu tiên `MODEL` trong tệp được chọn, và kiểm hai công tắc cụ thể. Coder cũng cần biết có được nhảy sang tệp sau khi bản đã chọn thiếu tên hay không. Bằng chứng G4 `src/modules/ai-assist/invoice-reconciliation/invoice-reconciliation.service.ts:53–71`, `src/modules/ai-assist/invoice-reading/invoice-span.policy.ts:150–153,466–478`.

**Chữ thay** — “Gọi chung bộ chọn bản đọc của đối soát: yêu cầu `AI_ENABLED` và `AI_FINANCE_RECONCILIATION_ENABLED` cùng bật, giữ luật provider hiện hành và loại OCR trước khi chọn tệp. Chọn theo thứ tự `documentIds`. Chỉ lấy tên có trạng thái `VERIFIED` từ bản đã chọn. Nếu bản đó thiếu tên thì trả `null`.”

**H-2 · Required — H2 không nói rõ cách tách từ và bỏ cụm pháp nhân.** `SPEC:31,87`. Xóa dấu câu bằng cách nối ký tự sẽ biến `Zoom-US` thành `zoomus`. Thay dấu câu bằng khoảng trắng cho kết quả khác. “Hậu tố” cũng khiến coder có thể chỉ bỏ ở cuối, trong khi VD-H2b có `Công ty TNHH` ở đầu. Bằng chứng `SPEC:31,87`, `src/core/search-key.ts:5–11`.

**Chữ thay** — “Bỏ dấu tiếng Việt, đổi chữ thường, thay dấu câu bằng khoảng trắng rồi gộp khoảng trắng. Bỏ các từ hoặc cụm pháp nhân đã liệt kê ở đầu hoặc cuối tên, ưu tiên cụm dài và lặp lại nếu có nhiều cụm liền nhau. So chứa theo chuỗi từ liên tiếp. Giữ nguyên tên AI đã xác minh trong `sellerName` để hiển thị.”

**H-3 · Required — H2 chưa định nghĩa tệp hợp lệ cho xem trước.** `SPEC:38–39`, `PLAN:54`. Tệp từng gắn vào hóa đơn khác vẫn có thể là của chính người gọi và có mục đích `PURCHASE_DOCUMENT`. Hàm đọc tệp của AI chấp nhận `READY`, trong khi luồng nộp từ chối trạng thái đó. Tài liệu cũng chưa nói giới hạn số ID hay cách xử lý ID trùng khi xem trước. Bằng chứng `src/modules/catalog/contract/document.service.ts:395–405`, `src/modules/catalog/contract/contract.policy.ts:229–232`, `src/modules/requests/purchase-invoice/purchase-invoice.dto.ts:117–129`, `src/modules/requests/purchase-invoice/purchase-invoice-submission.service.ts:108–110,184–190`.

**Chữ thay** — “`documentIds` ở xem trước là mảng UUID tùy chọn, tối đa bằng trần khi nộp. Bỏ trường hoặc gửi `[]` thì bỏ qua kiểm tên. Nếu có ID, kiểm trùng, người tải, mục đích `PURCHASE_DOCUMENT` và trạng thái `PENDING_ATTACH` bằng phép đọc không ghi. Trả `DOCUMENT_INVALID` theo lý do tương ứng của luồng nộp.”

**H-4 · Required — H3 chưa chỉ ra đường đưa lỗi miền ra HTTP.** `SPEC:50–53`, `PLAN:62–65`. Coder làm theo danh sách việc có thể tạo lỗi mới, thêm nhánh cho phiếu nhiều gói, rồi bỏ sót mapper chung. Khi đó xem trước hoặc kiểm nhóm không được bảo đảm trả 409. `ItemRefusalError` cũng là kiểu union, còn phép kiểm runtime nằm riêng. Bằng chứng `src/modules/requests/access-request/access-request.http-errors.ts:45–69`, `src/modules/requests/group-request/group-request.http-errors.ts:101–111`, `src/modules/requests/spend/spend.http-errors.ts:88`, `src/modules/requests/request-intake/access-request.service.ts:76–105,196–205`.

**Chữ thay** — “Ánh xạ `AccessRequestPlanNotOfferedError` thành 409 trong `toAccessRequestApiException`. Cập nhật ví dụ OpenAPI cho các route bị tác động. Với phiếu nhiều gói, thêm lỗi vào cả union `ItemRefusalError` và phép nhận diện lỗi lúc chạy, rồi ánh xạ từng dòng trong `mapItemError`.”

**H-5 · Required — H4 gọi “phạm vi IT” nhưng thiếu nhánh người nộp và cổng vai trò.** `SPEC:64`, `PLAN:73–74`. IT từng nộp hóa đơn vẫn có thể đọc phiếu theo điều kiện `submittedByEmployeeId`, kể cả khi phòng không còn thuộc phạm vi họ. Ngược lại, `SUPER_ADMIN` qua được guard chung của API chứng từ nhưng vai đó một mình không qua được guard của chi tiết phiếu. Listener cần khớp cả hai tầng. Bằng chứng `src/modules/requests/invoice-discrepancy/invoice-discrepancy.repo.ts:35–45,136–140`, `src/modules/requests/invoice-discrepancy-queue/invoice-discrepancies.controller.ts:73–84`, `src/modules/catalog/contract/evidence/evidence-files.controller.ts:44–46,65–69`.

**Chữ thay** — “Với chủ sở hữu `INVOICE_DISCREPANCY`, listener yêu cầu `FINANCE` hoặc `IT_ADMIN`, rồi dùng cùng phép đọc theo ID với chi tiết phiếu. Với IT, giữ cả nhánh người nộp hóa đơn và nhánh phòng của Request. Áp phép kiểm này cho cả danh sách tệp và cấp link.”

**H-6 · Required — H4 chưa có hợp đồng đầu ra cho danh sách chứng từ.** `SPEC:61,96`, `PLAN:75–77`. Coder có thể trả mảng ID lúc đóng, mảng metadata ở GET, hoặc bỏ trường trên phiếu cũ. Cả ba cách đều có thể được đọc là đã trả “danh sách tệp”. Hai thao tác hiện dùng cùng `detailOf`, còn API chứng từ đã có schema metadata. Bằng chứng `src/modules/requests/invoice-discrepancy-queue/invoice-discrepancy-query.service.ts:53–63`, `src/modules/requests/invoice-discrepancy-queue/invoice-discrepancies.controller.ts:135–149`, `src/modules/catalog/public/evidence-files.dto.ts:6–13`.

**Chữ thay** — “Kết quả đóng và chi tiết phiếu cùng trả `evidenceFiles`, một mảng metadata theo schema tệp chứng từ hiện hành (`id`, `purpose`, `fileName`, `contentType`, `sizeBytes`, `attachedAt`). Phiếu chưa có tệp trả `[]`. Lấy dữ liệu qua `CatalogApi.listEvidence({ kind: 'INVOICE_DISCREPANCY', id })` trong đường dựng chi tiết chung.”

## 4. Structural và Style

**S-1 · Required — Bảng MUT-H4 trỏ sai ca kiểm hoàn tác.** `SPEC:97–98,109`, `PLAN:77`. VD-H4b chỉ gửi bốn tệp. Nếu đột biến chuyển thao tác gắn tệp ra ngoài giao dịch nhưng giữ kiểm số lượng bên trong, test vẫn xanh. PLAN đã có ca tranh một tệp bắt được lỗi này, nhưng ca đó chưa có mã trong bảng VD. Bằng chứng `SPEC:97–109`, `PLAN:75–77`, `src/modules/requests/invoice-discrepancy/invoice-discrepancy-closure.service.ts:49–75`.

**Chữ thay** — “Thêm `VD-H4d` cho ca hai phiếu tranh cùng một tệp đã ghi trong PLAN. Kiểm phiếu thua còn `OPEN`, không có tệp và không có audit đóng. Dòng `MUT-H4` trỏ `VD-H4c` cho quyền đọc và `VD-H4d` cho giao dịch. Giữ `VD-H4b` cho giới hạn số tệp.”

**S-2 · Required — Điều kiện bắt đầu H nằm ở hai nơi và cho hai cách đọc.** `SPEC:5`, `PLAN:9–11`. Khi F đã vào `dev` nhưng G4 chưa vào, SPEC có thể được đọc là H1 và H3–H5 bắt đầu được. Bảng PLAN giữ cả nhánh H. PLAN tổng đã có một mục điều kiện chung để dẫn chiếu. Bằng chứng `PLAN-D6.md:34`, `docs/reviews/decisions/2026-12-13/DECISIONS.md:567,601`.

**Chữ thay** — “Áp dụng điều kiện bắt đầu Đợt 6 tại `PLAN-D6.md` mục 1a cho cả nhánh `feat/d6-h-invoice`. Sau đó H bắt đầu khi F đã vào `dev`. H2 đối chiếu lại bộ chọn bản đọc trên SHA `dev` dùng để tách nhánh.”

**S-3 · Nit · CALIBRATE — H2 có hai cách đọc về ‘chỉ còn 3 dòng’.** `PLAN:22,44`. Coder có thể hiểu phải rút toàn bộ `invoice-span.policy.ts` còn ba dòng, hoặc chỉ được thêm ba dòng vào file. Tệp G4 đang chứa schema, luật xác minh và mapper, nên cách đọc thứ nhất kéo theo refactor ngoài phạm vi. Bằng chứng G4 `src/modules/ai-assist/invoice-reading/invoice-span.policy.ts:177–197,466–525`.

**Chữ thay** — “Trong `invoice-span.policy.ts`, thêm khai báo schema, giá trị mặc định và lời gọi đọc `sellerName`. Đặt logic riêng của phép kiểm tên ở tệp mới. Giữ file dưới trần lint.”

**S-4 · Required · CALIBRATE — Tài liệu bàn giao gọi một trường văn bản API chưa có.** `SPEC:44,113`. FE có thể chờ “chữ của BE” cho một cờ lạ. Hai schema được chỉ định chỉ mang mã enum, không có nhãn riêng theo cờ. Bằng chứng `src/modules/requests/purchase-invoice/purchase-invoice.dto.ts:14–16,153–158`, `src/modules/requests/public/requests-invoice-reconciliation.types.ts:22–25`, `FE-HANDOFF.md:37`.

**Chữ thay** — “FE ánh xạ `SELLER_NAME_DIFFERS` thành nhãn cảnh báo và hiển thị kèm `sellerName` nếu có. Ghi khóa enum và trường mới vào FE-HANDOFF. Với mã chưa nhận diện, hiển thị chính mã làm giá trị dự phòng.”

**S-5 · Required · RELOCATE — Cổng chấm lại G4 thiếu bộ dữ liệu và mốc so sánh.** `PLAN:57`. Một coder có thể chạy bộ hóa đơn mẫu hiện tại và báo đạt, người khác có thể chạy toàn bộ replay rồi coi chênh lệch đã có của G4 là lỗi mới. Báo cáo G4 đã định danh công cụ và ghi các chênh lệch nền. Bằng chứng G4 `docs/reviews/packages/ai-fix-2026-12-18/PROGRESS-G4-FIX.md:130–171`.

**Chữ thay** — “Ở bước kiểm H2, dùng `replay.sh`, bộ fixture hóa đơn và `replay/TOOLING.sha` được ghi trong `PROGRESS-G4-FIX.md` của bản G4 đã merge. Ghi SHA nền và SHA H. Yêu cầu kết quả các trường cũ không thoái lui so với cùng fixture trên SHA nền. Kiểm `sellerName` theo các VD của H2.”

Đã rà đủ checklist style về giọng điệu và độ gọn, thuật ngữ, từ đệm, phán xét chủ quan, trùng nghĩa và độ chính xác của khẳng định. Các điểm cần sửa nằm ở câu có thể dẫn đến một quyết định triển khai khác hoặc một kết quả kiểm khác.

**Kết luận giao việc:** Chưa giao lát H. Sửa `V-1` và `Z-1` trước để khóa phạm vi nghiệp vụ và hợp đồng lỗi. Sau đó đồng bộ các câu thay giữa SPEC, PLAN và bảng VD/MUT.

**Phần chưa kiểm:** Test, mutation, replay, migration trên PostgreSQL, OpenAPI sinh lại và trạng thái merge thực tế của F/G4. Phiên này chỉ đọc, không sửa tệp, commit, gọi mạng hay đọc `.env`.

