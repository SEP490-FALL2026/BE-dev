# Tiến độ Đợt 6 — lát G

Nhánh `feat/d6-g1-revocation` tách từ `origin/int/d6-dev` tại `2052da16e`. Bắt đầu riêng trong khi #141 chờ CI đầy đủ và các quyết định còn mở. Thứ tự gộp vẫn theo PLAN-D6.

## G2 — chọn quyền còn mở

| VD     | Test                                                                                                                                              |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| VD-G4  | `offboarding-renewed-rights.integration-spec.ts` — mở thu hồi khi IT không nêu tên và kiểm số đếm trước/sau                                       |
| VD-G4b | Cùng suite integration, ba bộ dữ liệu nêu quyền gốc, quyền mang sang hoặc cả hai. `offboarding-revocation.service.spec.ts` đảo thứ tự tập trả về. |
| VD-G4c | Cùng suite integration, mở cho Jira khi K1 đã có ngày hết hiệu lực.                                                                               |
| VD-G4d | `offboarding.policy.spec.ts` — ca chỉ có quyền K1 đã ghi ngày hết hiệu lực                                                                        |
| VD-G4e | `offboarding.policy.spec.ts` và `offboarding-renewed-rights.integration-spec.ts` — quyền nối do Request                                           |

Trên mã nền, VD-G4 ghi (1a), gọi thẳng lệnh mở thu hồi rồi nhận `OFFBOARDING_CASE.ASSIGNMENT_NOT_AVAILABLE` trước khi kiểm số đếm. Lệnh `pnpm test:integration --runInBand --runTestsByPath test/integration/personnel/offboarding-renewed-rights.integration-spec.ts` chạy trên PostgreSQL 17 cô lập.

| Đột biến                                   | Kết quả                                                             |
| ------------------------------------------ | ------------------------------------------------------------------- |
| MUT-G3 bỏ lọc quyền còn mở                 | VD-G4 và VD-G4c đỏ với 422 khi mở thu hồi.                          |
| MUT-G4 giữ quyền gốc                       | VD-G4b đỏ với 422 khi nêu quyền gốc hoặc nêu cả hai quyền.          |
| MUT-G4 theo cạnh `REQUEST`                 | VD-G4e nhận 200, kỳ vọng 422.                                       |
| MUT-G4 dùng phần tử cuối của tập           | VD-G4b ở unit gọi mở hai lần, kỳ vọng một lần trên quyền mang sang. |
| MUT-G4 đếm cả quyền gốc và quyền mang sang | VD-G4 nhận `rightsWithoutCompletedTask = 2`, kỳ vọng `1`.           |

Kiểm tại máy đã qua typecheck, lint các file sửa, 67 unit test và 8 integration test. OpenAPI sinh bằng Node 22 cập nhật mô tả lệnh mở thu hồi. CI và nightly chờ hoàn thành cả nhánh G1.

## GAP

| Mã  | Mục và tệp | Kết quả quan sát   | Xử lý |
| --- | ---------- | ------------------ | ----- |
| —   | G2         | Chưa ghi nhận GAP. | —     |
