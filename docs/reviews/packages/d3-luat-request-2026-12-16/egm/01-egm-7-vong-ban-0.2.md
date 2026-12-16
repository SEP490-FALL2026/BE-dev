# Tổng hợp EGM 7 vòng — gói Đ3 0.2 (16/12/2026)

Đủ 7 vòng. Nhóm Codex mạnh: design, codebase-details, implementation-readiness. Nhóm Sonnet: zoom-out, inventive-catalyst, comprehension, structural + style.
Từng báo cáo tóm ở `01`…`07`; bản đầy đủ nằm trong transcript của phiên điều phối.

**Kết luận: chưa giao code được.** Nghiệp vụ Owner chốt không bị phản bác. Các Blocker dồn vào 4 mảng:

- **R2/R12, cửa vào và dữ liệu.**
  - Cửa case B thật là `POST /api/v1/access-requests/proposals` (`ProposalsController` → `ProposalService.submit`), có seed `request.steps.ts:107-140` gọi vào.
  - Đăng ký phần mềm nội bộ (`accessRequestInternalRegister`) dùng proposal + assessment của case B. Điều phối đã kiểm: `internal-registration.service.ts:44-60`.
  - Bảng thật: `access_request_proposals`, `access_request_assessments`.
  - CD `deploy-release.sh` chạy `migrate deploy` trên DB đang có dữ liệu. Seed hiện tạo Request `AWAITING_IT_ASSESSMENT`, nên precheck của R12 sẽ chặn deploy. Điều phối đã kiểm.
- **R8:**
  - Chưa có writer: `createBaseline` dùng cho baseline, `createFromRequest` cần Request. Đường ghi dùng được là `AssignmentRepo.insert`.
  - Chưa có dấu "quyền theo vai" lưu bền trên quyền được cấp.
  - K4 phải gắn khóa license qua `LicenseKeyAssignmentService.assign`.
  - Bằng chứng hiện chỉ gắn vào `taskId`.
  - Chưa khóa chung với đổi vai (`lockSpendingApproverAmong`).
  - `ROLE_ENDED` chưa nằm trong `REVOCATION_SOURCES`.
  - Chưa giữ được dấu qua lần gia hạn (`RENEWAL_CARRY`).
  - Chưa chốt cách tính seat-tháng cho tháng chuyển vai.
- **R10:**
  - Bảng thật là `budget_review_lines` (`BudgetReviewRepo`).
  - Còn thiếu: đường khai/hoàn tất tệp, DDL guard/CHECK lấy từ bản sau 1c, khóa dòng khi thay tệp.
  - Tên cột ở SPEC và PLAN lệch nhau.
- **R3:**
  - Dữ liệu cũ trộn tier sẽ kẹt. Sửa bằng cách chỉ kiểm bất biến sau khi sửa.
  - Chuẩn hóa dùng `searchKey`.
  - Tên gói dài tới 200 ký tự trong khi tier tối đa 100.
  - Khóa theo thứ tự kỳ → dòng → plan.
  - MUT-3 phải tách thành hai đột biến.

**Sai sót tham chiếu phải sửa:**

- Mã lỗi thật: `ACCESS_REQUEST.OPEN_REQUEST_EXISTS`, `BUDGET_ADJUSTMENT_REQUEST.MISMATCH` / `NOT_OPEN`, `BUDGET_ADJUSTMENT.OVER_POOL_REMAINING`.
- R5: audit `SEAT_LEDGER.VENDOR_RECORDED`.
- R6: route "của tôi" là `/api/v1/me/access-requests` (`MyRequestsService`). Đo bằng `test/support/query-count.ts` (`QueryCounter`), nạp lô bằng `findAssignmentsByIds` + `findPlanSeatTargets`.
- R11: chỉ sửa refine `requestAllowed` dùng chung cho cả hai cửa OTP; luồng khóa và trả lời đã có sẵn.
- Kiểm trùng: dùng `CatalogApi.findCatalogEntryOfSoftware`, hàm này đã public.
- VD-30: chỉ kiểm phạm vi Request (R2 vẫn dùng chuỗi `NEW_SOFTWARE`).
- Thêm `licensing.types.ts` và `notifications.types.ts` vào bảng tệp chung.

**Cấu trúc và văn phong:**

- Thêm bảng thuật ngữ; tách nghĩa "kho ghế" và "quỹ dự phòng chung".
- Gộp các mã `D16` và bỏ cờ "[chờ duyệt]".
- Đánh lại số thứ tự VD.
- Viết danh mục migration có thứ tự.
- Lập ma trận commit → tệp.
- Bảng VD/MUT ghi từng ca test.

**Câu hỏi Owner** (16/12): Q-a phần mềm nội bộ sau R12 · Q-b phạm vi R8 · Q-c dữ liệu cũ khi deploy R12 · Q-d tệp tham khảo R2.
