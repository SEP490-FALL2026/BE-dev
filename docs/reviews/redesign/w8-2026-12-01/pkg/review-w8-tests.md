# Review nhánh TEST W8

Skill: requesting-code-review, receiving-code-review, verification-before-completion;
đủ năm Skill Preflight và Ponytail full như PROGRESS.

Reviewer fresh context `final_readonly_review` so range07cd642b6..02a65003a.

## Review bổ sung 02/12

### Final fresh-context whole-branch review

Runtime sau một fix pass: CI46557347895 pin40105a0bc completed,488resolved/149remaining/
0new. Bốn job bắt buộc xanh. G2/grant-self-claim/ghost-return/group-request-grant/
leaver-request-closure/offboarding-cancel-after-last-day/saas-issue-submit đều filePASS.
Hai file khác còn một case nền mỗi file: revocation-open wire field cũ và SaaS reporter
actor ngoài scope. Không có failure mới từ các self case hoặc cleanup; không gọi whole
branch ready-to-merge khi còn149test nền và S-1 cần làn nghiệp vụ sửa.

`whole_branch_readonly`, model gpt-6.2-astra high, read-only range07cd642b6..ce7552cb6,
99file. Không Critical;3nhóm Important và1Minor:

1. G2 `revocationOf` dùng IT1 ngoài P-WORLD: đã đổi inline GET task bằng worldIT và type
   RevocationTaskWire, giữ assertion ABRUPT_DEPARTURE/task/audit.
2. Grant Request thật và revocation self còn QĐ-77m: theo QĐ-118h dùng primary thật,
   giữ approved Request qua head khác, kiểm auditself/notice SA; manager dùng seat riêng,
   không khóa toàn bộ account khiến SA không nhận notice.
3. Substitute cấp beforeAll dư và8case chưa cleanup: IT2 grant chỉ hai ca cần, mọi
   appointment có end finally; hai clock ghost restore finally. Script ngoài repo có
   assert số registrations không đổi và đủ8+2cleanup. Không nới assertions race.

Một lượt fix D-31; runtime chờ CI pin commit fix, không gọi self-review là fresh verdict
mới. Reviewer không được yêu cầu re-review sau pass. Minor deferred: fake self requests
queue/grant ghi P-DES dù beneficiary ở seed; IT1 phụ trách cả hai nên chưa đổi kết quả,
cần sửa snapshot khi có gói fixture tiếp. Không tự nhận Minor thành lỗi source.

Declined/giới hạn được primary chốt: chưa truy từng nhánh cả99file, chỉ connected paths
cấp/đọc/decision/G2/handover/application/helpers chính; giữ giới hạn, không claim mọi
source đã audit. T7 dựa AST audit độc lập22→6/16expect, không chạy lại bằng reviewer.
Chín FK pool là nợ fixture, PATCH cũ là assertion giữ theo giới hạn Owner; không sửa
source/guard để xanh. S-1 plan mismatch thuộc source ghi riêng t3-src-bugs.md, giữ đỏ.
Không có tuyên bố ready-to-merge khi full integration còn đỏ.

Fresh reviewer `finish_readonly_review` rà range07cd642b6..09156024c và dirty02Dec;
`tx_readonly_audit` rà riêng bốn file T7 bằng AST. Không Critical; các Important:

- Helper chọn endpoint theo expected status: đã khôi phục PATCH cho mọi caller,
  ledger chỉ gọi tường minh. Reviewer grep toàn bộ caller và xác nhận không có caller
  thuần setup cần chuyển ledger. D-21, commit8c18da3c.
- Ba mã lỗi IT handover: đã sửa đúng HTTP AUTHORIZATION.FORBIDDEN vì role guard
  trước service; giữ403, không đổi source. D-23, CI mới sẽ kiểm thực thi.
- T7 đổi outer describe làm đổi full test key của ba retained case: đã giữ lại tên
  describe gốc;16case xóa đúng,6thân/16expect giữ nguyên theo AST. Commit7c11c956.

Nợ nền tự cấp QĐ-77m được Owner cho sửa theo QĐ-118h: D-24 thêm kiểm201, actor,
counts, audit selfExecuted và notice SA; chưa gọi PASS trước CI. T2 enum đúng;
unit clock đúng ngoại lệ;11/11unitPASS. P-DES dùng actor thật là primary, P-NOIT vẫn
thiếu IT. Substitute hai actor chỉ trong premise temporary cover hợp lệ.

Declined to judge: production ngoài các luồng test đã truy vết, làn AI/SEED, CI nhánh
gộp và triển khai. Chấp nhận giới hạn này vì TEST chỉ sửa nhánh riêng; không tuyên bố
ready-to-merge hoặc feature production hoàn tất từ review fixture. Không có minor
được reviewer yêu cầu sửa thêm. Runtime/evidence cuối phải pin SHA CI mới.
Lượt review bị usage limit trước verdict cuối; không coi đây là whole-branch review hoàn tất.
Primary đã đối chiếu ba finding trước khi sửa; không có tuyên bố ready-to-merge.

## Important — scope ghost-seat-return

- GhostSeatWorld.department bỏ worldIT sau4 phòng; P-WORLD đã dùng1 suất. Các ca RT3–RT6
  không còn primary trong khi command/read dùng worldIT. Fix riêng reclaimed(): tạo phòng
  null rồi gán worldIT bằng fixture SQL; không đổi override toàn cục hoặc ca null khác.
- RT4B muốn409 TASK_IN_PROGRESS phải dùng IT có scope nhưng không giữ task; RT5 reclaim
  bởi IT thứ hai cũng cần scope. Bổ nhiệm it2 qua API substitute trong đúng hai ca,
  giữ worldIT là primary và mọi exact assertion/status.
- G2 fixture employee ở phòng seed; rule dùng lastPlacement trước owningDepartment.
  Gọi return bằng it1 thực sự phụ trách seed để kiểm409 NOT_RETURNABLE, giữ expectation.

Nguồn: `decision-return.service.ts:58`, `board-reclaim.service.ts:54`,
`internal-rules-g2.service.ts:178`, `test/support/ghost-seat-world.ts:49,92,252`.
Bằng chứng RED:5 tên ghost-seat-return trong CI46504878614 bị403; CI sau repair chưa có.

## Ngoài verdict đã nhận

Reviewer chưa gửi danh sách Declined to judge/verdict đầy đủ vì quota. Primary không
điền thay một verdict độc lập; cần Owner review nhánh sau evidence cuối. Gate quality
đỏ và T2 stop đã đủ kết luận hiện chưa sẵn sàng merge.
