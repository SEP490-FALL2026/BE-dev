# Review nhánh TEST W8

Skill: requesting-code-review, receiving-code-review, verification-before-completion;
đủ năm Skill Preflight và Ponytail full như PROGRESS.

Reviewer fresh context `final_readonly_review` so range07cd642b6..02a65003a.

## Review bổ sung 02/12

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
