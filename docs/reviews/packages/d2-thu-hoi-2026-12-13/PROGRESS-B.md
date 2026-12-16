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
| Sau review | `55bf7ec9b`, `e9cd5e96c` | Rebase B lên `dev` `68687d24a` (#234, #235). Giữ test ngân sách từ `dev`, đổi seed-calendar sang `TransferEffectSweeper`. Hai API đi qua constructor, phần đọc và khóa chuyển vào provider riêng. `prisma:generate`, `typecheck`, ESLint, `arch:check`, `rules:check`, 375 gate và 14 unit test qua. Sau khi chỉnh vị trí nhóm, chạy lại 101 gate liên quan và cả 14 unit test. OpenAPI qua bằng Node 22, `arch:routes` và `arch:graph` qua, tệp sinh không có diff nội dung. |
| T-B7 | `77b1ec4fe` | Rebase lên `origin/dev` `9eb3017de`, gồm nhánh A (#236), ghi nhận migration (#237) và bàn giao (#238). B-37 gọi `GET /offboarding-cases/{id}` với ngày làm việc cuối 18/12 và kiểm tra `revocation.dueOn = 2026-12-18`. |

Ở Bước 1, OpenAPI được sinh bằng trình sinh của repo chạy trên JavaScript biên dịch cục bộ vì lệnh trực tiếp qua `ts-node` trên máy lỗi phân giải module có sẵn. Kiểm tra HTTP, integration và migration trên PostgreSQL chạy trên GitHub Actions.

Ở Bước 2, xung đột rebase chỉ nằm ở sơ đồ module và đã được xử lý bằng cách sinh lại từ mã sau rebase. DTO giữ mô tả hạn của A cùng `leftBySystem` và `MARKED_LEFT_BY_SYSTEM` của B. Test nhắc ngân sách trùng bản `dev`. Ba khóa đã xóa chỉ còn trong kiểm tra xác nhận chúng vắng mặt.

`prisma:generate`, `arch:routes`, `arch:graph`, `typecheck`, `lint`, `arch:check`, `rules:check`, `arch:docs:check` và `test:gates` (375 ca) đều qua. Lượt lint dùng heap 6 GB như CI. OpenAPI được sinh bằng cùng trình xuất của repo qua `ts-node` với `experimentalResolver` và `transpileOnly`.

## Đột biến

| MUT                                                                | Nơi chạy        | Kết quả                                                                  |
| ------------------------------------------------------------------ | --------------- | ------------------------------------------------------------------------ |
| MUT-1                                                              | Máy             | Chết tại B-1 khi bỏ hạn `RETURN`.                                        |
| MUT-2                                                              | Máy             | Chết tại B-1 và B-3 khi bắt đầu đếm từ ngày kế tiếp.                     |
| MUT-9                                                              | Máy             | Chết ở ca lọc ứng viên khi bỏ điều kiện giữ `MANAGER`.                   |
| MUT-7                                                              | CI              | Chết tại B-9 khi bỏ điều kiện loại tác vụ có lý do nghỉ việc. [CI MUT-7](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49502879698) |
| MUT-10                                                             | CI              | Chết tại B-20 khi cho job đánh dấu nghỉ việc ngay ngày làm việc cuối. [CI MUT-10](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49509614574) |
| MUT-11                                                             | CI              | B-21 vẫn qua dù job thử xử lý hồ sơ đã hủy. Unit test khóa và kiểm tra lại việc hủy bắt được đột biến. Xem D-7. [CI MUT-11](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49519262456) |
| MUT-3, MUT-4, MUT-5, MUT-6, MUT-14, MUT-15, MUT-16, MUT-17, MUT-18 | Bỏ theo SPEC §8 | Ca tương ứng ở mức integration. Chưa có unit test bắt đúng đột biến này. |

Bước 2 giữ nguyên kết quả trên. `git range-diff` xác nhận mã lọc lý do nghỉ việc và mã job chuyển hồ sơ sang đã nghỉ việc giữ nguyên sau rebase. Điều kiện chạy lại MUT-7, MUT-10 và MUT-11 không phát sinh.

## Quyết định và điểm chờ

| D-n | Mục           | Tệp                                                               | Việc thấy                                                                                                                            | Xử lý                                                                                                  |
| --- | ------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| D-1 | T-B4          | `api-collection-registry-nested-d2b.ts`                           | Danh sách đầy đủ ứng viên không có giới hạn nghiệp vụ.                                                                               | Người giao việc duyệt danh sách đầy đủ và đăng ký `LD-81` ngày 15/12/2026.                             |
| D-2 | T-B5          | `prisma/migrations/`                                              | Tiền tố `…6200` và `…6300` dùng phút vượt quy ước DB-15.                                                                             | Đóng theo D15-21. Đổi tên trước merge thành `20261231005300_personnel_marked_left_by_system_value` và `20261231005400_personnel_system_marks_left`. Hai tệp SQL giữ nguyên và migration thêm giá trị enum vẫn chạy trước migration sử dụng giá trị đó. |
| D-3 | B-32          | `offboarding.dto.ts`                                              | Serializer của DTO cần nhận `leftBySystem` và `MARKED_LEFT_BY_SYSTEM`.                                                               | Nhánh A cập nhật DTO theo phân công đã chốt. Nhánh B ghi nhận dấu vết hệ thống và thêm ca integration. |
| D-4 | B-28          | `board-reclaim.service.spec.ts`                                   | G2 mở `ABRUPT_DEPARTURE` mà không có hạn. Ca mở lại G3/G4 truyền hạn `GHOST_SEAT`.                                                   | Ngày 15/12/2026 người giao việc duyệt B-28 theo G3/G4, giữ hành vi G2.                                 |
| D-5 | CI ngân sách  | `test/integration/budgets/next-year-reminder.integration-spec.ts` | Ca dừng nhắc khi đủ phiên bản trả 403 `BUDGET.NOT_YOUR_COST_CENTER` lúc tạo đề xuất.                                                 | Ngoài phạm vi thay đổi nhánh B. Ghi nhận ở CI mốc T-B6.                                                |
| D-6 | CI seed-rerun | `test/integration/installation/seed-calendar.integration-spec.ts` | Snapshot sau nửa đêm thay đổi ở nhiều bảng, gồm `assignment_renewal_windows` từ 0 lên 12 và `offboarding_case_changes` từ 17 lên 22. | Giữ nguyên kỳ vọng seed-rerun. Cần rà lại các tác vụ nền chạy trong khoảng lấy snapshot.               |
| D-7 | MUT-11 | `departure-left-sweep.integration-spec.ts` | Đột biến cho job đưa hồ sơ đã hủy vào danh sách và thử chuyển trạng thái. Unit test bắt lần ghi thừa, còn B-21 vẫn qua trên PostgreSQL. | Ghi MUT-11 chưa bị ca B-21 bắt theo tiêu chí SPEC. Giữ nguyên test và ràng buộc trạng thái hủy của cơ sở dữ liệu. |

## GitHub Actions

- [CI mốc T-B6](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49434665116) kết thúc đỏ trên SHA `a3589ef87c530635558d1ddb81d3edc1ff6e0e1c`. Quality, e2e smoke, integration in-band và nhóm integration 3 qua. Test hạn ba nguồn T-B1, nhắc quá hạn T-B2 và quyền của người T-B3 qua.
- HTTP contract báo hai lỗi ở mô tả ngày và số route sau khi thêm endpoint ứng viên. Commit `ddaa81b33` đồng bộ số route và sinh lại OpenAPI. Kiểm tra tĩnh xác nhận 507 route có đúng envelope 429 và tham số `on` có ngày bắt buộc kèm mô tả.
- Nhóm integration 2 báo ba ca cũ dùng nguồn hiện đã có hạn, một ca đóng hồ sơ còn đợi ghi nghỉ việc bằng tay, B-32 và lỗi ngân sách D-5. Commit `38e7983c9` đồng bộ các fixture cũ theo SPEC. Các ca B-18 đến B-22b qua. B-32 trả 500 tại phần chi tiết dùng serializer của DTO chưa nhận cờ hệ thống.
- Nhóm integration 1 báo lỗi seed-rerun D-6 và fixture định sửa trực tiếp phòng của vị trí đã có hiệu lực trong B-14/B-17. Commit `75c23ab6b` chuyển fixture sang API lập lịch thay đổi vị trí và dùng thứ tự khóa hiện hành. Các sửa sau CI đã qua kiểm tra nhanh trên máy, còn chờ chạy lại trên GitHub sau rebase.
- [CI Bước 1 sau rebase](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49497079599) xanh trên SHA `e9cd5e96c131d253acb7833c78f798ad5b05f0ac`. Đã chạy ba lượt MUT theo thứ tự và xóa các nhánh tạm trên GitHub.
- [CI Bước 2](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49536203837) xanh trên commit T-B7 `77b1ec4fe0ac6abc850b7e58e25bc496dc6cc696`, 8 job kiểm tra qua. Log [integration (1)](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49536203837/job/152513174261) xác nhận ca B-37 qua.
- [Nightly Bước 2](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49542817460) xanh trên cùng SHA. Cả 6 job qua, gồm ba nhóm integration, integration in-band, flows và mutation.
- D15-21 trên `4c389a5ca3587101d477eebfabc8ab501d8d3e39`. `pnpm prisma:validate`, cả 375 ca `pnpm test:gates` (gồm `migration-order`) và `pnpm rules:check` đều qua. [CI sau đổi tên](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49567702882) qua 8 job kiểm tra. [Nightly sau đổi tên](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49575653766) qua cả 6 job trên cùng SHA.

`15/12 20:19 feat/d2b-thu-hoi 77b1ec4 CI xanh 7 D-n`
