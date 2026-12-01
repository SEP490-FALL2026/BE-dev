# T3 — lỗi source đã có runtime, không sửa trong làn TEST

Skill đã đọc: systematic-debugging, test-driven-development, executing-plans,
be-quick-check, verification-before-completion; Ponytail full.

## S-1 — plan/subscription không khớp trả500 thay lỗi domain422

- Bằng chứng: CI46551673460, SHA917822b23, `provisioning-grant-http.integration-spec.ts:240`.
  Request hợp lệ cho planA; gửi subscriptionB đang hoạt động của plan khác. Actor IT1
  thực sự phụ trách beneficiary P-DES. Giữ nguyên `.expect(422)` và assertion mã mismatch.
- Runtime: HttpExceptionFilter log requestId a5c375ec-4c48-4de1-92e1-880c318d8b8f;
  `assignment.repo.ts:60` nhận SQLSTATE23514, constraint
  `license_assignments_subscription_of_plan`, HTTP500. Log raw ở
  `NOTE MD/CodexCron/w8-ci-46551673460/failed.log`, đầu job integration(2).
- Đường kích hoạt: `provisioning-grant-writer.service.ts:67,282` không từ chối target
  khác plan ở requireGrantable. `lockTarget:457,461` gửi cả planA và subscriptionB
  rồi kiểm `target.planId !== plan.planId`.
- Nguyên nhân: `catalog/subscription/seat-target.service.ts:144` chọn requestedPlanId
  thay actual subscription.planId. Không có line tương ứng thì :192 vẫn trả fallback
  quantity của subscriptionB; :161 kết hợp subscriptionB với thông tin planA. Vì thế
  phép kiểm :461 không thấy mismatch. Assignment planA/subscriptionB đi tới DB và bị
  constraint chặn, transaction rollback. OpenAPI controller:102 có hợp đồng422
  `PROVISIONING.SUBSCRIPTION_PLAN_MISMATCH`.
- Tác động xác nhận: input sai hợp lệ về schema trả500 thay lỗi domain; DB vẫn ngăn
  liên kết sai. Chưa kết luận các đường license lot/multi-plan khác đều bị ảnh hưởng.
- Xử lý TEST: D-30, giữ nguyên case đỏ và assertions, không sửa business src hoặc DB guard.
  Làn nghiệp vụ cần sửa việc đối chiếu target với period/serving line và kiểm lại API.

## Không nhầm với chín lỗi pool purchase

Chín ca500 `seat_changes_request_id_fkey` dùng FakeGrantGate UUID chưa có Request row
là nợ fixture, không phải S-1 và không được gắn nhãn source bug. Không tạo Request
APPROVED bằng SQL hoặc tháo FK. Phân tích và giới hạn ở `t3.md`.

## R2 (02/12)

- S-1 đã sửa (commit `b8acd49e4`): `seat-target.service.ts`, `provisioning-grant-writer.service.ts`; unit `seat-target-plan-asked.service.spec.ts`, integration trong `provisioning-grant-http` (422, 201 nhiều dòng, K4 lô plan khác 422).
- Đổi người giữ máy đã sửa (commit `12912eda3`, QĐ-118i).
- Chưa phát hiện lỗi source mới ở vòng R2; mục "Chưa xác minh" của `remaining-149-classified.md` được đối chiếu từng ca ở FIX-TEST/PROGRESS.
