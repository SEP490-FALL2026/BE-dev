# Readiness SPEC 0.9 lượt 2 (xác nhận) — Codex `gpt-6.2-sol` high, chỉ đọc — nguyên văn — 19/12/2026

> Tài liệu `8a34fce5`, code `2b78c3d63`. Điều phối áp hai điểm còn lại vào cuối §16.9 (người giữ vai duy nhất cho VD-26; ví dụ 409 `APPLICATION_RETIRED`). Dừng vòng readiness (lượt 2/3; phần sửa chỉ đúng điểm đã nêu).

Skill đã dùng: `using-superpowers`, `code-review-and-quality`, `verification-before-completion`. Đối chiếu tĩnh tài liệu `8a34fce5` với code nền `2b78c3d6`.

### Bảng xác nhận lượt 1

| Điểm                                         | Kết quả           | Bằng chứng                                                                                                                                                                                                                                                                                            |
| -------------------------------------------- | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Blocker 1 · Chuyển `beneficiaryGrantRefusal` | **Đã xử lý**      | Đích mới `assignment.policy.ts` nằm trong allowlist. Hai tệp import hiện có là `provisioning-holder.service.ts:20` và `provisioning-grant.policy.spec.ts:2`, đều được phép sửa. `SPEC.md:472`, `PLAN.md:163`.                                                                                         |
| Blocker 2 · Dùng chung ngày nghiệp vụ        | **Đã xử lý**      | §16.9 thay `isAccessBlocked` bằng `findDepartureBlock`, dùng lại `today` và chỉ đọc sau khóa khi người nhận `ACTIVE`. Tên API và kiểu `blockedFrom` khớp code. `SPEC.md:473`, `PROMPT-BAO-P1-FIX.md:16`, `identity-access.api.ts:149`, `identity-access.types.ts:206`.                                |
| Major 1 · Fixture VD-26                      | **Xử lý sai**     | Đã sửa `TERMINATED` và giá trị `cause`. Chỉ dẫn dùng người riêng cho từng ca thiếu cách cô lập grant duy nhất trong mỗi tổ chức. `SPEC.md:474`, `organization.prisma:24`, `20261108100000_identity_employee_access_blocks/migration.sql:3–14`.                                                        |
| Major 2 · Email fixture                      | **Đã xử lý**      | Đã yêu cầu đổi mặc định sang `@acme.vn` ở cả hai suite, truyền chuỗi có khoảng trắng và kiểm giá trị đã trim. Cả hai suite nằm trong allowlist. `SPEC.md:475`, `PLAN.md:163`.                                                                                                                         |
| Major 3 · Bằng chứng MUT-12–14               | **Đã xử lý**      | Đã chốt chạy bản chuẩn và mutant trên cùng fixture, phạm vi đột biến và kết quả đích. MUT-12 vẫn phụ thuộc vào việc sửa fixture VD-26 bên dưới. `SPEC.md:476`.                                                                                                                                        |
| Major 4 · OpenAPI                            | **Chưa xử lý đủ** | Đã chốt controller, manifest và hai HTTP spec. §16.9 chỉ yêu cầu giữ một ví dụ 409, còn lượt 1 yêu cầu ví dụ đó mang `reason = APPLICATION_RETIRED`. Code nền đang dùng `LINE_NOT_SERVING`. `SPEC.md:428,462,477`, `PLAN.md:163`, `egm/17-readiness-0.9-codex.md:26`, `role-right.http-errors.ts:71`. |

### Lỗi mới do §16.9

- **Major · VD-26/MUT-12 thiếu cách cô lập `SPENDING_APPROVER`.** Suite đã cấp vai này cho `P1-APPROVER` trong `beforeAll`. Nếu tạo thêm người giữ vai theo chỉ dẫn dùng người riêng, fixture sẽ vấp unique index trước khi gửi POST. Chốt một DB cô lập cho mỗi ca, hoặc dùng lại người giữ vai duy nhất, khôi phục trạng thái giữa các ca và giữ nguồn riêng. `SPEC.md:442,474,476`, `role-right.integration-spec.ts:122–126`, `20261102082906_identity_direct_roles/migration.sql:104–108`.

Các cột `employee_access_blocks` khớp schema. `cause` là `TEXT` có `CHECK`, chấp nhận `DEPARTURE_BLOCK_NOW`. Cặp `catalog_status = 'RETIRED'` và `retired_at` khớp `CHECK` hiện hành. Các sửa đổi cần thiết xác định được nằm trong allowlist. `20261108100000_identity_employee_access_blocks/migration.sql:3–14`, `20261231002000_drop_dead_columns/migration.sql:241`, `PLAN.md:163`.

**Kết luận: Giao được sau khi sửa fixture VD-26/MUT-12 và chỉ rõ ví dụ 409 duy nhất dùng `APPLICATION_RETIRED`.**

Chỉ kiểm bằng `git show` và `git grep` trên hai SHA. Chưa chạy test, mutation hay gate.
