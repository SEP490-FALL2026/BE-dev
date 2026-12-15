# Tiến độ nhánh B Đợt 2

Nhánh `feat/d2b-thu-hoi` tách từ `origin/dev` tại `e85f32c86`. Mốc T-B6 trên GitHub dùng commit `a3589ef87c530635558d1ddb81d3edc1ff6e0e1c`.

## Task và kiểm tra

| Task | Commit      | Lệnh và kết quả                                                                                                                                                                                                                                                             |
| ---- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T-B1 | `f21d39f01` | `typecheck`, ESLint, Jest 25 ca, `arch:check`, `rules:check` và gate 375 ca qua. B-4 đến B-6 chờ CI.                                                                                                                                                                        |
| T-B2 | `1e35e241a` | `typecheck`, ESLint, `arch:check`, `rules:check` và gate 375 ca qua. Jest 994 ca qua. Ba ca trong `notification-target.recipients.policy.spec.ts` lỗi dò route trên checkout Windows và tái hiện khi dùng nguyên bảng notification gốc.                                     |
| T-B3 | `7f7c9ab02` | `typecheck`, ESLint, Jest 11 ca, `arch:check`, `rules:check` và gate 375 ca qua. B-13 thêm vào integration theo phạm vi đã duyệt.                                                                                                                                           |
| T-B4 | `da604308d` | `typecheck`, ESLint, Jest 44 ca, `arch:check`, `rules:check` và gate 375 ca qua. Sinh OpenAPI cho T-B3 và T-B4, cùng `arch:routes` và `arch:graph`.                                                                                                                         |
| T-B5 | `5aef67971` | `prisma:validate`, `prisma:generate`, `typecheck`, ESLint, Jest 348 ca, `arch:check` và `rules:check` qua. Gate audit qua 16 ca sau khi đồng bộ hai số dòng khai báo. 18 suite gate còn lại qua. Review migration tĩnh đã đối chiếu enum, CHECK, thứ tự áp và timeout khóa. |
| T-B6 | `a3589ef87` | `typecheck`, ESLint, Jest 112 ca, `arch:check`, `rules:check`, gate 375 ca và `arch:docs:check` qua sau khi sinh lại module graph.                                                                                                                                          |
| T-B7 | Chờ A       | Kiểm tra `origin/dev` lúc bắt đầu CI T-B6 chưa thấy hai migration của A. Còn rebase, B-37 và xác minh sau rebase.                                                                                                                                                           |

OpenAPI được sinh bằng trình sinh của repo chạy trên JavaScript biên dịch cục bộ. Lệnh trực tiếp qua `ts-node` trên máy lỗi phân giải module có sẵn. Kiểm tra HTTP, integration, migration trên PostgreSQL và nightly dùng GitHub CI.

## Đột biến

| MUT                                                                | Nơi chạy        | Kết quả                                                                  |
| ------------------------------------------------------------------ | --------------- | ------------------------------------------------------------------------ |
| MUT-1                                                              | Máy             | Chết tại B-1 khi bỏ hạn `RETURN`.                                        |
| MUT-2                                                              | Máy             | Chết tại B-1 và B-3 khi bắt đầu đếm từ ngày kế tiếp.                     |
| MUT-9                                                              | Máy             | Chết ở ca lọc ứng viên khi bỏ điều kiện giữ `MANAGER`.                   |
| MUT-7, MUT-10, MUT-11                                              | CI              | Chờ mốc CI sau rebase.                                                   |
| MUT-3, MUT-4, MUT-5, MUT-6, MUT-14, MUT-15, MUT-16, MUT-17, MUT-18 | Bỏ theo SPEC §8 | Ca tương ứng ở mức integration. Chưa có unit test bắt đúng đột biến này. |

## Quyết định và điểm chờ

| D-n | Mục           | Tệp                                                               | Việc thấy                                                                                                                            | Xử lý                                                                                                  |
| --- | ------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| D-1 | T-B4          | `api-collection-registry-nested-d2b.ts`                           | Danh sách đầy đủ ứng viên không có giới hạn nghiệp vụ.                                                                               | Người giao việc duyệt danh sách đầy đủ và đăng ký `LD-81` ngày 15/12/2026.                             |
| D-2 | T-B5          | `prisma/migrations/`                                              | Tiền tố `…6200` và `…6300` dùng phút vượt quy ước DB-15.                                                                             | Giữ đúng tên SPEC 0.10 theo thứ tự ưu tiên của gói. Gate thứ tự migration qua trên checkout.           |
| D-3 | B-32          | `offboarding.dto.ts`                                              | Serializer của DTO cần nhận `leftBySystem` và `MARKED_LEFT_BY_SYSTEM`.                                                               | Nhánh A cập nhật DTO theo phân công đã chốt. Nhánh B ghi nhận dấu vết hệ thống và thêm ca integration. |
| D-4 | B-28          | `board-reclaim.service.spec.ts`                                   | G2 mở `ABRUPT_DEPARTURE` mà không có hạn. Ca mở lại G3/G4 truyền hạn `GHOST_SEAT`.                                                   | Ngày 15/12/2026 người giao việc duyệt B-28 theo G3/G4, giữ hành vi G2.                                 |
| D-5 | CI ngân sách  | `test/integration/budgets/next-year-reminder.integration-spec.ts` | Ca dừng nhắc khi đủ phiên bản trả 403 `BUDGET.NOT_YOUR_COST_CENTER` lúc tạo đề xuất.                                                 | Ngoài phạm vi thay đổi nhánh B. Ghi nhận ở CI mốc T-B6.                                                |
| D-6 | CI seed-rerun | `test/integration/installation/seed-calendar.integration-spec.ts` | Snapshot sau nửa đêm thay đổi ở nhiều bảng, gồm `assignment_renewal_windows` từ 0 lên 12 và `offboarding_case_changes` từ 17 lên 22. | Giữ nguyên kỳ vọng seed-rerun. Cần rà lại các tác vụ nền chạy trong khoảng lấy snapshot.               |

## GitHub Actions

- [CI mốc T-B6](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49434665116) kết thúc đỏ trên SHA `a3589ef87c530635558d1ddb81d3edc1ff6e0e1c`. Quality, e2e smoke, integration in-band và nhóm integration 3 qua. Test hạn ba nguồn T-B1, nhắc quá hạn T-B2 và quyền của người T-B3 qua.
- HTTP contract báo hai lỗi ở mô tả ngày và số route sau khi thêm endpoint ứng viên. Commit `ddaa81b33` đồng bộ số route và sinh lại OpenAPI. Kiểm tra tĩnh xác nhận 507 route có đúng envelope 429 và tham số `on` có ngày bắt buộc kèm mô tả.
- Nhóm integration 2 báo ba ca cũ dùng nguồn hiện đã có hạn, một ca đóng hồ sơ còn đợi ghi nghỉ việc bằng tay, B-32 và lỗi ngân sách D-5. Commit `38e7983c9` đồng bộ các fixture cũ theo SPEC. Các ca B-18 đến B-22b qua. B-32 trả 500 tại phần chi tiết dùng serializer của DTO chưa nhận cờ hệ thống.
- Nhóm integration 1 báo lỗi seed-rerun D-6 và fixture định sửa trực tiếp phòng của vị trí đã có hiệu lực trong B-14/B-17. Commit `75c23ab6b` chuyển fixture sang API lập lịch thay đổi vị trí và dùng thứ tự khóa hiện hành. Các sửa sau CI đã qua kiểm tra nhanh trên máy, còn chờ chạy lại trên GitHub sau rebase.
- CI sau rebase, nightly và MUT CI chờ nhánh A merge.
