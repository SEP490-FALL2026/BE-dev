# EGM Đợt 4 — 19-readiness (Codex `gpt-6.2-sol` high qua agent bọc Sonnet, SPEC/PLAN 0.8 @ `4b964dd63`, code `ff441d1aa`) — nguyên văn

## Blocker

Không có Blocker mới. Đã đối chiếu đủ ba mục Blocker/Major của `egm/18` với SPEC/PLAN 0.8 và code thật. Hai điểm dưới đây cần sửa trước khi giao S2.

## Major

- **VD-29 chưa có trong PLAN S2.** Thêm cả hai ca vào `test/integration/licensing/plan-switch-in-place.integration-spec.ts`. Ca thành công bỏ hẳn `accountIdentifier` khỏi body, bảo đảm `e@old-domain.vn` nằm ngoài miền được chấp nhận, rồi kiểm 201 và tài khoản ghi vào `N`. Ca từ chối dùng fixture riêng, đặt E thành `TERMINATED` sau khi dựng `RQ-B` ở `AWAITING_EXECUTION`, theo mẫu AC-17, rồi kiểm 409 `PROVISIONING.BENEFICIARY_DEPARTED`. Dùng lại `RQ-B` đã cấp có thể nhận 201 từ nhánh trả tác vụ cũ. [SPEC.md:679](D:/FPT/FALL2026/Code/_docs-1217/docs/reviews/packages/d4-chu-va-doi-goi-2026-12-17/SPEC.md:679) · [PLAN.md:36](D:/FPT/FALL2026/Code/_docs-1217/docs/reviews/packages/d4-chu-va-doi-goi-2026-12-17/PLAN.md:36) · [provisioning-grant-http.integration-spec.ts:342](D:/FPT/FALL2026/Code/BE-dev-software-license-management/test/integration/licensing/provisioning-grant-http.integration-spec.ts:342) · [provisioning-grant.service.ts:75](D:/FPT/FALL2026/Code/BE-dev-software-license-management/src/modules/licensing/provisioning/tasks/provisioning-grant.service.ts:75)
- **Allowlist S2 còn thiếu fixture cấp cá nhân K2 có mua seat.** `provisioning-grant-take-seat.service.spec.ts` gọi `ProvisioningGrantWriter.write` qua nhánh E3 trước `reserveSeat`. Mock hiện thiếu `accountIdentifier` và hai phép đọc E3. Thêm tệp này vào allowlist S2, bổ sung dữ kiện `FIXED`, tài khoản holder và mock trả về không có xung đột. Giữ các assertion về `buyForItems`, `notifySeatsBought` và lỗi khi thiếu dòng thuê bao. [PLAN.md:36](D:/FPT/FALL2026/Code/_docs-1217/docs/reviews/packages/d4-chu-va-doi-goi-2026-12-17/PLAN.md:36) · [provisioning-grant-take-seat.service.spec.ts:54](D:/FPT/FALL2026/Code/BE-dev-software-license-management/src/modules/licensing/provisioning/tasks/provisioning-grant-take-seat.service.spec.ts:54) · [provisioning-grant-take-seat.service.spec.ts:273](D:/FPT/FALL2026/Code/BE-dev-software-license-management/src/modules/licensing/provisioning/tasks/provisioning-grant-take-seat.service.spec.ts:273)

## Minor

- **Mô tả `accountIdentifier` cần phân biệt bỏ trường và gửi chuỗi rỗng.** `chooseAccount` hiện coi `""` và toàn khoảng trắng như bỏ trường ở cấp cá nhân thường. Kiểm 8 của đổi tại chỗ so mọi giá trị client gửi với tài khoản `L` sau chuẩn hóa. Ghi rõ hai hành vi trong mô tả OpenAPI, gồm 409 `ACCOUNT_DIFFERS` khi gửi chuỗi rỗng hoặc toàn khoảng trắng lúc đổi tại chỗ. [SPEC.md:223](D:/FPT/FALL2026/Code/_docs-1217/docs/reviews/packages/d4-chu-va-doi-goi-2026-12-17/SPEC.md:223) · [SPEC.md:679](D:/FPT/FALL2026/Code/_docs-1217/docs/reviews/packages/d4-chu-va-doi-goi-2026-12-17/SPEC.md:679) · [provisioning.policy.ts:134](D:/FPT/FALL2026/Code/BE-dev-software-license-management/src/modules/licensing/provisioning/provisioning.policy.ts:134)

Đối chiếu tĩnh `4b964dd63` với `origin/dev` `ff441d1aa`. Không sửa tệp hay chạy test/build. SHA bắt đầu làn S sau khi Đợt 3b merge còn chờ xác minh.

Chưa giao code được
