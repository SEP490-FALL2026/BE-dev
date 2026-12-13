# Tự review làn Codex W5a

**Rà cuối và kết luận CI:** source cuối fd8dea8b3959803535a7df5f985b9944a2d496b9 gồm đúng các sửa Owner đã duyệt; không migration bổ sung LB1, không source/guard/tiền/quyền mới ở D-42/D-44. D-43 chỉ assertion RETURN cùng comparator, giữ các assertion APPROVE. CI 46380232238 xác minh 39/39 spec mới xanh, LB1-01 thuộc policy-library 12/12, multi 4/4, M2 đã áp và migrate/drift success. 639 đỏ = 637 nền đúng tên/error block (142 chỉ UUID) + hai ngoại lệ C0/T4, không lỗi mới khác/runtime suite error/thiếu artifact. Quality/E2E/serial/timing success; workflow failure đúng các test cho phép còn đỏ. Bảng đầy đủ CI-CLASSIFICATION-46380232238.md. Đây là tự review của tác giả theo yêu cầu solo, chưa có reviewer độc lập/Owner nghiệm thu. C0 bộ vàng D-1 còn chờ; nợ đợt 8 heldBy.orderBy giữ nguyên. Báo cáo rồi dừng, không vòng 4.

Skill đã đọc: ponytail full, ponytail-review, code-review-and-quality, executing-plans, test-driven-development, be-quick-check, verification-before-completion; code-reviewer.md dùng làm khung tự review. Làm một mình theo Owner, không có reviewer độc lập.

Ref: f7995cba8d0c82814ae482f58a3a5487796abb20..06443d7c3f1f322fdc6f0759b20f62026677df57; source B5 a37bfe39c594423f0353ac65e118ab33949957ae. git status --porcelain rỗng trước lượt rà riêng này. Phần kỹ thuật C0/T1/T2/T4/T3 đã có REVIEW-tech-w5a.md và CI kỹ thuật lịch sử; không coi bằng chứng đó thay cho CI1 mới.

## Luồng và kiểm giữ đã rà

- B1: schema/codec checklist giữ dữ liệu v1 và optional metadata v2; chuẩn câu 08/check PERSON khi mã câu có mặt. Query hasConfirmedCrossCheck đọc lần APPROVE 1.2 mới nhất theo từng lineEmployeeId, chọn đúng người được duyệt, null note vẫn là đã xác nhận. Không fallback nuốt lỗi decode/query.
- B2: các facade đi qua service/repo đúng tầng; read lô, bound 500 và nhánh NOT_CHECKED khi truncated; holding cá nhân cùng plan/device qua public APIs, loại chính plan đang xin; không ghi DB hay gọi AI. Input là tập Request caller đã kiểm quyền, request lock giữ ở caller quyết định.
- B3/B4: lockDecidable/guard hiện có trước lộ bằng chứng; route lẻ ENFORCE, phiếu/lô COLLECT trước ghi, RETURN không check. SoD/quyền người giữ, GROUP_NEEDS_LINES và lý do cũ giữ ưu tiên; mismatch chưa confirm không ghi bước/checklist/audit/commitment. analysisId chỉ metadata; không lookup tồn tại. Chỉ kết quả DECIDED APPROVED mới ghi override/cờ; bounce không ghi.
- B12: xác nhận khớp request + employee + question; chỉ APPROVE lines chấm, người khác không làm cờ hay audit sai. Mọi line giữ transaction nhóm; optional metadata tới recorder/hold trước checklist; mixed verdict/RETURN giữ luật cũ. Hai file relay B5 chỉ thêm optional crossCheck và ca có/không có theo D-26.
- B5: predicate xác nhận dùng mapper thuần đang có, không emit audit sớm. Prior need qua API B1; flags copy ở repository khi có và DB default rỗng khi không có. Group chỉ approved IDs; YearStart đọc tuần tự trong batch 100 rồi giữ nguyên amount/year/currency. Zero cost giữ early return, không tạo commitment. Manager giữ cost-center scope và flags [], Finance giữ flags. Shared DTO làm Finance release response có cùng metadata, release guard/tiền không đổi.
- M2: cột mới flags text[] NOT NULL DEFAULT ARRAY[]::TEXT[], có default cho dòng cũ, không DROP/role grant/down/old migration edit; không áp SQL local. CI migrate/drift còn chờ.
- Không dependency/package mới, không Optional/default nghiệp vụ. Các facade catalog/licensing chỉ nối method cuối; registry chỉ fragment và aggregator import/spread theo quyền Owner. Không đụng nhánh Bảo, operating-parameters, seed hoặc README sau quyết định chia làn.

## Bằng chứng và giới hạn

Mỗi gói có RED→GREEN, quick và mutation thực trong pkg/; B5 cuối 91 unit/13 spec, 352 gates/17 suites, 10 mutant RED→git restore→GREEN, restored unit 91/91, OpenAPI 479 operations. Các query/tiền thật còn cần PostgreSQL trên CI; mocks unit không thay kiểm ấy. Zero-cost integration dùng stored pricing fixture, không kiểm thuật toán tính lại giá renewal.

Không tìm thấy lỗi hồi quy đã xác nhận trong phần diff/caller/guard đã đọc; đây không phải xác nhận mọi test xanh. CI1 46358981786 đang chạy, mọi spec mới + M2 drift phải qua và chỉ được đúng 637 nền + tối đa hai FIX-TEST C0/T4. Chưa có verdict merge; Owner gộp nhánh và C0 còn chờ điều phối duyệt. Không ghi nhận minor cần sửa thêm trong phạm vi lượt rà này.

Ngoài phạm vi đã cân nhắc: B6–B13 làn -ai và T6 do Bảo làm, không phải phần đã triển khai/kiểm của làn này; worker B9 hai runner/Modal thật không được suy từ unit SQL SKIP LOCKED. Chúng không phải quyền mở thêm code. Full test chỉ chạy trên CI GitHub.

## Bổ sung sau CI1 thật

CI1 46358981786 bác bỏ mức sẵn sàng: 39 đỏ mới ngoài hai ngoại lệ C0/T4, trong đó 25 test mới chưa xanh. Self-review trước CI không phát hiện fixture OTHER và lifecycle hai lần, nên không dùng nhận định đọc code để ghi completed. Các bằng chứng đã phân loại đủ 678 test và 39 spec mới ở CI-CLASSIFICATION-46358981786.md. Bản sửa b271f66e đã push sau 148 unit/352 gates/quick xanh, giữ assertion; CI1 kiểm lại 46363270183 còn đang chạy. M2 drift lượt đầu skipped. D-40/D-41 chờ Owner, không tự sửa seed/expected payload ngoài scope.

## Bổ sung sau CI1 kiểm lại hoàn tất

Run 46363270183 trên b271f66e đã failure: 652 Jest đỏ và hai script Node đỏ; đủ 637 nền, hai ngoại lệ, 15 đỏ khác. Unit 10917/977 suites và gates 352/17 suites PASS; 38/39 spec mới xanh. Self-review vẫn chưa bắt giả định thứ tự RETURN của một ca multi; không ghi toàn bộ spec mới xanh. M2 drift skipped vì script card/count cũ. Phân loại từng tên/message ở CI-CLASSIFICATION-46363270183.md, tách riêng Node TAP khỏi parser Jest.

D-40/D-41 sau đó được Owner duyệt và đã push dcc4bd83, 34 unit/352 gates/8 mutant restore xanh; integration và seed thật chờ CI chứa commit này. D-43 đã duyệt đúng assertion RETURN dùng localeCompare cả hai vế, source/APPROVE assertion không đổi, cùng một vòng sửa CI thứ ba; không tự vòng 4. Nợ đợt 8 heldBy.orderBy ghi FIX-TEST. D-42 README/script vẫn chờ riêng; không dùng câu trả lời D-43 ở ô D-42 làm quyền sửa hai file đó. Đây là tự review của tác giả; chưa có reviewer độc lập hoặc verdict merge.
