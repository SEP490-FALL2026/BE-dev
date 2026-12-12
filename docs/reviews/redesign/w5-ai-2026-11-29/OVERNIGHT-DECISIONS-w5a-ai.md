# Quyết định W5a làn -ai

## D-1 — Owner duyệt 30/11/2026

B8 tăng assertion số operation từ 479 lên 480 cho `purchaseInvoiceReconciliationGet`. Các gói sau tự cộng hoặc trừ số route, ghi số mới vào PROGRESS. Các assertion hiện có khác vẫn cần Owner duyệt trước khi đổi.

## D-2 — Owner duyệt 30/11/2026

SPEC §6.5 và §6.9 yêu cầu response `{ reconciliation }` chứa `rows` và `flags`. OpenAPI sinh từ code có 480 operation. Gate `api-collection-contract.gate-spec.ts` báo thiếu hai đường dẫn `purchaseInvoiceReconciliationGet#reconciliation.rows` và `purchaseInvoiceReconciliationGet#reconciliation.flags` trong `NESTED_ARRAYS`.

PLAN ràng buộc chung giới hạn các mục mới ở ba đường dẫn `results.mismatches`. Gate còn yêu cầu một sự kiện ledger cho từng mục mới, trong khi `test/support/api-collection-registry-events.ts` chưa được liệt kê cho B8. Đề nghị giữ response theo SPEC, đăng ký tối đa 7 hàng và 3 cờ trong `test/support/api-collection-registry-nested-w5a-b8.ts`, thêm spread vào `test/support/api-collection-registry-nested.ts` và hai ledger event vào `test/support/api-collection-registry-events.ts`. Owner duyệt ba file trên và mở rộng T21 thành ba mục mismatches cộng hai mục B8. Đã áp dụng đúng hai mục và hai sự kiện. Gate và các assertion hiện có giữ nguyên.

## D-3 — Owner duyệt kiểm bảng route sinh tự động

Prettier §2 báo lỗi duy nhất ở `docs/generated/routes.md`. Bản nền `430f8fd6` cũng đỏ ở cùng dòng tiêu đề bảng. Prettier căn bảng Markdown, còn `arch:docs:check` so với kết quả `arch:routes` từng byte sau chuẩn hóa xuống dòng. Bảng B8 hiện khớp trình sinh và có 480 operation.

Owner duyệt dùng `arch:docs:check` cho đúng file `docs/generated/routes.md` của B8. Prettier vẫn kiểm các file khác. Trình sinh, cấu hình, gate và assertion giữ nguyên.

## Gộp B2

Owner giao gộp `origin/feat/redesign-w5a` sau khi B8 được đẩy. Đã xác nhận B2 `c80eeaab` trên đầu nhánh `113d32a9`. Xung đột duy nhất ở `docs/generated/module-graph.md`, giải bằng `arch:graph` từ cây đã gộp. `arch:docs:check`, typecheck và 46 unit B8/B2 qua.

## D-4 — Owner duyệt phạm vi truy vấn theo lô của B6

PLAN §3.1 chỉ ghi facade cho Requests và Licensing. SPEC §6.3.1 yêu cầu đọc theo lô. Nội dung và vị trí file đề nghị đã ghi ở [pkg/B6.md](pkg/B6.md). Owner duyệt đúng sáu file của D-4.

## D-5 — Điều chỉnh B6 theo ủy quyền tự chốt của Owner

Mở hai file đọc ngân sách `src/modules/budgets/budget/budget-facts.repo.ts` và `src/modules/budgets/public/budgets-read.api.ts` để ước tính cho NEED theo lô, dùng lại ngân sách hiệu lực, cam kết, thực chi và chi phí đang chạy. Cập nhật bảng kỳ vọng tham số để thêm đúng ba công tắc §6.8. Các kiểm tra giá trị hợp lệ và mặc định OFF vẫn áp dụng cho mọi công tắc.

Dùng fragment `parameter-ai-switches.policy.ts` để giữ trần lint. Hai kỳ vọng inventory tương ứng trong integration đổi từ 33 lên 36 khóa. Chuyển nguồn hằng số routing sang kiểu dùng chung trong `access-request`, đổi import của repo và spec hàng chờ duyệt nhu cầu về nguồn chung để bỏ vòng dependency và giữ nguyên quy tắc [1, 5, 9].

Tách `OptimizationDecisionFactsFacadeModule` và public facade chỉ đọc với repo ghost seat chỉ truy vấn tài khoản của trang để giữ mỗi provider ở một module. Import module Optimization đầy đủ làm thay thứ tự đường dẫn của OpenAPI, dù không đổi nội dung contract. Facade chỉ đọc giữ nguyên cây controller và chỉ cấp dữ liệu B6.

## D-6 — Điểm tích hợp B7 với làn Codex

Tự chốt các file nối facade Requests cho 404/403, repo chỉ đọc dòng phân tích, và registry 9 mảng đã có bound trong SPEC §6.5. D-1 áp dụng cho 480 + 3 = 483 operation. Gate và assertion khác không bị nới.

Để tính `policyChecks` và `policyPassed` theo SPEC §6.3.4 và §6.2, B7 cần đọc code câu đối chiếu và câu hệ thống của checklist đúng phiên bản đang áp dụng. `PolicyChecklistApi` công khai chỉ có `judge`, `record` và `hasConfirmedCrossCheck`. Phiên bản thực được đọc trong `ChecklistJudgeService.stepInForce` và `ChecklistRepo.versionsInForce` thuộc `policies/**`, làn Codex. Không thêm SQL đọc chéo hoặc gọi luồng quyết định để đoán dữ liệu. `3d7b0b74` của nhánh nền chỉ là checkpoint B3, chưa có facade này. B7 giữ thay đổi cục bộ, B9 chờ B7 theo thứ tự đã giao.

Owner giao làm luôn phần tích hợp. B7 thêm `PolicyChecklistApi.analysisItemsInForce` và triển khai dùng lại truy vấn phiên bản đã phát hành hiện có trong `ChecklistJudgeService`. Facade chỉ trả code câu đối chiếu và câu SYSTEM của 1.2/1.7. Giới hạn phản hồi policyChecks là 4 trên Request và 24 trên phiếu sáu mục (mỗi bước tối đa ba câu SYSTEM và một đối chiếu). Không sửa luồng ghi hoặc quyết định của Policies.

Ghi nhận khi đối chiếu lại SPEC §6.5: route F5 của B8 hiện dùng `PURCHASE_INVOICE.RECONCILIATION_READ`, SPEC ghi `PURCHASE_INVOICE.RECONCILIATION_FOUND`. Cần sửa message ở lượt bổ sung F4 của B8 hoặc trong bản sửa B8 riêng.

## D-7 — Dấu vân tay và vùng file B9

Wire V2 hiện là schema strict, không có trường stepKind. B9 giữ nguyên contract V2 và bộ vàng, đặt thứ tự stepKind cùng context/version/provider ở đầu vào hash để thay bước đổi dấu vân tay. Thêm chỉ đọc bước hiện tại vào facade Requests, hàm warm-up vào client AI và port đọc trạng thái cho thẻ. D-1 áp dụng cho 483 + 1 = 484 operation.

Phạm vi nối thêm gồm repo hàng chờ của T4 để trả kết quả theo lô và loại dòng hết hiệu lực, repo đọc của Requests để kiểm người giữ bước hiện tại, registry và tài liệu sinh tự động do route feedback. Giữ dữ liệu ngữ cảnh V2 và hậu kiểm riêng; ghi retry trong giao dịch kết thúc để lần khởi động sau lấy được việc.

## D-8 — Hạn mức theo tài khoản, dữ liệu chờ và registry B11

D-1 áp dụng cho 484 + 2 = 486 operation. Hai mảng phản hồi của #7 có bound theo SPEC §6.10, tối đa 10 dòng và 4 kết quả đối chiếu. Đăng ký fragment và ledger theo D-2.

Tách provider hạn mức dùng chung vào module hạ tầng để API và bảo mật dùng cùng storage Redis/dự phòng đã có. Repo T4 dùng khóa theo tệp để hai POST đồng thời chỉ trừ lượt một lần, và lưu subscriptionId trong JSONB của hàng chờ khi có. Không thêm cột hay migration. CatalogApi chỉ thêm phương thức cuối lớp. Vòng B9 dùng consumer đã định nghĩa để ưu tiên F4.

## D-9 — Cột F4 của B8 và mã thành công

Tự chốt cập nhật kỳ vọng thông điệp của HTTP spec từ PURCHASE_INVOICE.RECONCILIATION_READ sang PURCHASE_INVOICE.RECONCILIATION_FOUND theo SPEC §6.5 và D-6. OpenAPI vẫn 486 operation.

Chỉ đọc kết quả COMPLETED theo vị trí tệp thấp nhất khi cả hai công tắc bật. Chỉ giá trị VERIFIED có phép so tuyệt đối. Số tiền được so bằng số thập phân và mã tiền tệ. Luật lệch so với cam kết của B8 vẫn theo nguồn Requests.

## D-10 — Đọc và phân trang dòng nhóm của B13

Trang theo bước và vị trí người ở repository đọc của Requests để phân trang và đếm tập dòng trước khi dựng thẻ. B2 nhận lineEmployeeId nên giữ đối chiếu trong một lô. Dùng chung query employeeId cho feedback #4 vì quyền và lỗi của route theo #1. Không thêm route, OpenAPI vẫn 486 operation.

T6 chờ CI lần 2 theo PLAN §5 và SPEC §6.11. Backend CI có workflow_dispatch; nhánh tính năng không tự chạy khi push.

## D-11 — Kiểm bổ sung B9 trong lúc chờ CI lần 2

Giả lập 20 việc với lần gọi lạnh timeout ở giây 105, cập nhật mốc hoạt động khi lời gọi kết thúc để việc đang chạy lâu không được tính là thời gian rảnh. Unit N3 lấy mức tối thiểu từ các phát hiện luật để phép đột biến levelOf không thể làm đổi cả hai vế. Các phép đột biến H2 và N3 cho một test đỏ đúng ca, sau khi phục hồi 17 unit qua. Ca PostgreSQL 20 việc và đột biến DB chưa chạy cục bộ theo PLAN.

## D-12 — Sửa hai kiểm HTTP đỏ trên CI lần 2

Job API contract run 46344932662 báo hai test đỏ. Ba mục OpenAPI của các route W5a khai báo VALIDATION_ERROR hai lần vì gate đã suy ra từ DTO, nên bỏ bản lặp ở registry. Kiểm .gitattributes đã đỏ từ nền C0 vì vẫn đòi đúng một dòng. Sửa kỳ vọng thành đúng ba mục đích hẹp C0 và OpenAPI đã được giao, giữ nguyên .gitattributes và các fixture vàng. Không nới gate kiểm danh sách chính xác.

B9 đã kiểm đủ năm phép đột biến bằng unit: H2, N3, SKIP LOCKED, ID subject trong source revision và latestFailed. Các ca PostgreSQL tương ứng cần kết quả CI.

## D-13 — Đồng bộ mô tả capability với B2 đã gộp

Job quality run 46344932662 qua unit và gate, đỏ hai subtest của scripts/verify/capability-graph.test.mjs. B2 c80eeaab đã thêm policy-cross-check ở L1, đưa requests lên 51 capability và 168 cạnh. Cập nhật card Requests và đúng hai kiểm đếm từ 50 thành 51, vẫn so khớp chính xác từng tầng và cấm vòng.

## D-14 — Kết quả CI lần 2 trước T6

Run 46345932239 qua integration decision-analysis-rules, decision-analysis-roles, decision-analysis-group, decision-analysis-model, invoice-reading và invoice-reconciliation. Điều kiện thay thế ba route theo SPEC §6.11 đã có kết quả CI thực tế trên các route và ca mới. Báo cáo CI tổng vẫn đỏ ở những bộ test ngoài làn như provisioning, Policies và các luồng giao việc.

Sửa các lỗi của làn trong run này: loại các mã lỗi toàn cục còn lặp trong registry OpenAPI, tiêm mốc GPU lạnh sau thời gian rảnh thử nghiệm, chạy bootstrap của bộ đếm khi dùng Redis thật, và cập nhật kỳ vọng enum đúng migration T4 đã có. Không sửa nghiệp vụ hoặc bỏ ca kiểm. Kiểm lại từ nhánh sau khi hoàn tất T6/B10.

## D-15 — Gỡ tóm tắt T6 và giữ lịch sử

D-1 áp dụng 486 − 3 = 483 operation. Bỏ riêng provider RequestsAiSourceApi, contract gửi V1, mã ví dụ và bound của route đã gỡ. Hai README cập nhật đường đọc đang dùng. Database và codec giữ khả năng đọc lần gọi V1.

## D-16 — Khóa cũ, bước demo và ngưỡng lý do B10

Inventory giảm 36 → 35 vì gỡ đúng khóa AI_ACCESS_REQUEST_SUMMARY_ENABLED. Các ca kiểm công tắc tiếp tục trên AI_APPROVER_ASSIST_ENABLED. Ca mới xác minh giá trị cũ còn lưu không hiện và không cập nhật được. Mã và schema HTTP giữ 483 operation.

POL-MF1 xuất bản qua API chuẩn khi thiếu 1.2-08 hoặc 1.7-08. Không ghi đè bản nháp đang khác nội dung seed. Lấy mẫu ASK_MORE từ hàng chờ ba tài khoản giả lập, chỉ tính Request demo. Giữ ngưỡng 20 theo W5A-3 cho tới khi có số đo từ seed thật.

## D-17 — Kết quả cuối theo phạm vi W5a-ai

CI lần 3 trên 6fc3851b qua các ca W5a được chạm/thêm. B9 qua decision-analysis-scan, gồm ca 20 việc và warm-up, B11 qua Redis với dự phòng bộ nhớ, T6 qua 404 cũ và đọc lịch sử, B10 qua inventory cùng ca giá trị cũ còn lưu.

Ba shard tích hợp toàn kho báo các lỗi ngoài phạm vi. Đã ghi kết quả này ở progress để phân biệt với bằng chứng phần W5a-ai. Số đo seed demo thật chưa có.

## D-18 — FIX-W5A-AI-R1 (review 30/11)

Owner xác nhận lại D-12, D-13 và D-14. Các kỳ vọng về số đếm và enum ở các quyết định đó được giữ. FIX-TEST cập nhật kỳ vọng source_revision để dùng ID của dòng request_analyses và kiểm hai dòng có cùng subject và fingerprint vẫn có revision riêng.

Vòng quét và thẻ dùng bước có ticketPosition nhỏ nhất trong phạm vi người giữ. Danh sách #3 dùng chung kết quả TICKET kể cả khi trang chỉ có một mục của phiếu. P2002 khi nhận việc được ghi log và kết thúc dòng FAILED với AI.INTERNAL_ERROR. Lượt có đầu ra sai dùng AI.OUTPUT_INVALID. Request không có đầu ra hợp lệ vẫn là DONE với readings=null.

F4 dùng locale vi ở lần đọc đầu để biết tiền tệ từ span đã xác minh. Tiền tệ khác VND được xác minh thì đọc lại bằng en và ánh xạ kết quả đó với en, cùng ID lần gọi và cùng hạn chót 120 giây. Số token và độ trễ của cả hai lượt được cộng khi có cả hai phản hồi. Ngày nghiệp vụ lấy theo múi giờ tổ chức qua OperatingParametersApi.today.

POST sau lỗi vĩnh viễn tạo dòng mới và giữ kết quả lịch sử của bản cũ. F5 chỉ lấy bản đọc MODEL đã hoàn tất. Công tắc Finance tắt thì trả đối chiếu hai cột theo SPEC §6.9. Ca 403 kiểm POST F4 khi tắt công tắc đọc và ca 429 kiểm qua POST với tệp thứ 21 trong một giờ.

CI run 46383812543 đã xác nhận toàn bộ 14 suite PostgreSQL của ai-assist. Đối chiếu CI toàn kho với run nền 46367134708 cho cùng 109 suite đỏ và cùng 638 tên báo lỗi trong log. PROGRESS ghi kết quả và link CI.

## D-19 — FIX-W5A-AI-R2

Log của worker và nhận việc dùng describeForOperator/traceForOperator. StructuredJsonLogger có phòng hộ cho Error ở vị trí trace. P2002 chỉ kết thúc dòng FAILED khi meta khớp model AiInvocation hoặc đúng tên index ai_invocations_active_per_revision trong target. Các lỗi khác được ném lại.

Route #1 giữ nội dung theo mục Request được hỏi và dùng bản phân tích TICKET của các bước người gọi giữ. Danh sách xử lý tối đa bốn phiếu đồng thời. F4 lấy ngày nghiệp vụ trước cả warm-up và gọi đọc model.
