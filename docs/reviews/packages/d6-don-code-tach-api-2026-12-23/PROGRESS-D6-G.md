# Tiến độ Đợt 6 — lát G

Nhánh `feat/d6-g1-revocation` tách từ `origin/int/d6-dev` tại `2052da16e`. Bắt đầu riêng trong khi #141 chờ CI đầy đủ và các quyết định còn mở. Thứ tự gộp vẫn theo PLAN-D6.

## Tích hợp

- G1 vào `int/d6-dev` từ `4d033aef0` tại `0a84e09c8`. [CI 51957834751](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/51957834751) · [Nightly 51957830839](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/51957830839)
- G2 vào tiếp tại `846279610`. [CI 51963295477](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/51963295477) · [Nightly 51963291738](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/51963291738)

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

## G1 — mở thu hồi từ ngày làm việc cuối

| VD                    | Kiểm tra                                                                                                                                                       |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| VD-G1, G1b, G1c, G1d  | Mở và hoàn tất thu hồi trong ngày cuối khi tài khoản ứng dụng vẫn đăng nhập được. Từ chối trước ngày cuối và chỉ cho khóa thư thủ công sau khi bị chặn.        |
| VD-G1e, G1f, G1g, G1h | Khóa tài khoản hoặc tác vụ của hồ sơ chặn đổi ngày. Tác vụ hủy và tác vụ ngoài hồ sơ không chặn. Hai kết nối PostgreSQL chứng minh đọc lại sau khi khóa hồ sơ. |
| VD-G2                 | Tác vụ hệ thống chỉ khóa thư sau mốc chặn đăng nhập.                                                                                                           |
| VD-G3, G3b, G3c       | Rút lý do của hồ sơ khi hủy, tổng hợp việc đang làm và đã xong, giữ tác vụ còn lý do khác, nhắc IT mở lại tài khoản nếu đã ghi khóa.                           |
| VD-G1i                | Kiểm cùng G3 vì ca này hoàn tất thu hồi quyền mang sang kỳ chưa bắt đầu.                                                                                       |

Các ca tính ngày, mở tác vụ, đổi ngày và hủy chạy trong `offboarding-last-day-revocation.integration-spec.ts`. Trên mã nền, VD-G1 và G1d nhận 409 thay vì 200. VD-G1b và G1c đã xanh và giữ vai trò hồi quy. Nhóm G1 qua 151 unit test, 25 integration test và 19 test mô tả OpenAPI.

| Đột biến                                                                                          | Kết quả                                                                                        |
| ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| MUT-G1 dùng ngày sau ngày làm việc cuối hoặc dùng điều kiện chặn đăng nhập cho khóa tài khoản     | VD-G1, G1d nhận 409 thay vì 200.                                                               |
| MUT-G1b chỉ xét khóa tài khoản hoặc chỉ xét tác vụ                                                | VD-G1f, G1e nhận 200 thay vì 409.                                                              |
| MUT-G1b bỏ điều kiện trạng thái và nguồn, hoặc đọc tác vụ trước khi khóa hồ sơ                    | VD-G1g nhận 409 thay vì 200. VD-G1h ở ca chỉ có tác vụ nhận 200 thay vì 409.                   |
| MUT-G2 dùng điều kiện mở thu hồi cho khóa thư thủ công hoặc bỏ điều kiện chặn ở khóa thư hệ thống | VD-G1c trả sai mã. VD-G2 ghi khóa thư sớm.                                                     |
| MUT-G2b chỉ rút khi đã chặn, chỉ đọc quyền hiện hành hoặc không nhắc khi mới ghi khóa             | VD-G3 sai cả ba số đếm hoặc thiếu một tác vụ đã xong. VD-G3c thiếu thông báo mở lại tài khoản. |

## G4 — hạn và nhắc thu hồi từ bảng G2

Năm ca VD-G6, G6b, G6c và G6d trong `ghost-seat-departure-timing.integration-spec.ts` đều đỏ trên mã cũ vì lý do thu hồi không có hạn. Các ca chạy cả hai lượt nhắc trên cùng dữ liệu, lặp lại để kiểm tra gửi đúng một lần.

| Đột biến                                               | Kết quả                                           |
| ------------------------------------------------------ | ------------------------------------------------- |
| MUT-G8 luôn dùng hạn thường                            | VD-G6 mất hạn 03/12 của hồ sơ.                    |
| MUT-G8 bỏ nhắc khi không có hồ sơ                      | VD-G6b thiếu thông báo `REVOCATION_TASK_OVERDUE`. |
| MUT-G8 cả tác vụ lẫn hồ sơ cùng nhắc                   | VD-G6 có thêm thông báo từ lượt theo tác vụ.      |
| MUT-G8 nhường ngay cả khi hồ sơ chưa đủ điều kiện nhắc | VD-G6d thiếu thông báo trước hạn hồ sơ.           |

Đã qua 17 unit test, 8 integration test G4 và hồi quy nhắc tác vụ cũ, 29 test sơ đồ hook, typecheck và lint. Chạy lại sau đột biến, G1 và G4 xanh 23/23 integration test.

## G3 — kết thúc chuỗi quyền khi thu hồi trước kỳ mới

VD-G5f đỏ trên mã cũ với cả hai dữ kiện sát ngưỡng sức chứa. API trả 200 nhưng kéo quyền cuối thành khoảng một ngày trong kỳ tương lai và không kết thúc quyền gốc. Trên PostgreSQL 17, hai lần `takeBack` liên tiếp rồi kết thúc quyền gốc đều qua ở hai ca, gồm dòng kỳ giữa có seat khẩn cấp.

| VD                             | Bằng chứng                                                                                                                                                        |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| VD-G5, G5c, G5d, G5f, G5i, G5j | `revocation-future-carry.integration-spec.ts` kiểm ngày kết thúc, audit, sổ seat, đủ sức chứa, bút toán MEMBERS, hoàn tác và bấm lại.                             |
| VD-G5b, G5h                    | Cùng suite kiểm bút toán 270.000 đ năm 2026 và 1.200.000 đ năm 2027. Ca điều chuyển giữ đúng một bút toán cũ.                                                     |
| VD-G5e, G5e2, G5g              | Cùng suite ép hai thứ tự chờ khóa thật, kiểm 503 khi chuỗi đổi và hoàn tất lần sau khi không còn quyền đang hiệu lực.                                             |
| VD-G1i                         | `offboarding-renewed-rights.integration-spec.ts` mở và hoàn tất thu hồi trong ngày cuối, rồi kiểm ngày hết quyền gốc, quyền tương lai đã hủy và số quyền còn chờ. |

| Đột biến                                                                                            | Kết quả                                                                   |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| MUT-G5 bỏ kết thúc quyền đang hiệu lực, chỉ hủy quyền cuối, hoặc dùng bản quyền cũ trước khi mở lại | VD-G5 ra sai mốc hoặc nhận 409. Hai ca VD-G5f nhận 503 khi bỏ quyền giữa. |
| MUT-G6 truyền ngày bắt đầu kỳ mới để tính tiền                                                      | VD-G5b thiếu bút toán 270.000 đ.                                          |
| MUT-G7 áp xử lý quyền tương lai lên quyền đã bắt đầu                                                | VD-G5c giữ quyền còn mở thay vì kết thúc ngày 03/01.                      |

Kiểm tại máy đã qua 17 unit test, 21 ca integration G3 và ngày cuối, cùng 18 ca hồi quy hoàn tất thu hồi. Lint, typecheck và kiểm tra dependency đã qua. CI và nightly chạy trên nhánh này trước khi gộp.

CI nhánh G1 phát hiện VD-47(b) của điều chuyển còn kỳ vọng `REVOKING` cho quyền K2 sau khi hoàn tất thu hồi. Theo G3, quyền gốc đã kết thúc vào ngày hoàn tất và bản gia hạn chưa bắt đầu đã bị hủy, nên ảnh điều chuyển trả `ENDED`. Ca kiểm đối chiếu cả trạng thái tác vụ và hai mốc trong PostgreSQL. Toàn bộ 15 ca của suite điều chuyển và gia hạn seat khẩn cấp đã qua tại máy.

## GAP

| Mã  | Mục và tệp | Kết quả quan sát | Xử lý |
| --- | ---------- | ---------------- | ----- |

| GAP-G1 (VD-G8g) | Hủy hồ sơ ở trạng thái `LEFT` sau tự gia hạn | Cổng hủy trả `OFFBOARDING_CASE.CASE_LEFT`. Ca hủy ở `HANDING_OVER` kiểm được rút lý do trước hoặc sau khi nhận tác vụ. | Giữ quy tắc `LEFT` theo xác nhận ngày 26/12. |
| GAP-G2 (#128c) | Gửi Request tiếp tục dùng quyền theo vai trước lượt quét | Quyền còn mở đến 22/12 theo trường dự kiến, người giữ vừa thôi vai, chưa có tác vụ thu hồi. API nhận Request và trả 201. | Đề xuất chặn Request tiếp tục dùng quyền theo vai khi người giữ đã thôi vai, rồi kiểm lại khi ghi kết quả. Cần chốt quy tắc quyền và mã lỗi trước khi sửa. |

## P3c — tác dụng trước khi commit

| Lệnh                                                                              | Tác dụng trong lần chạy                                                                                                                                                                                        |
| --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mở thu hồi nghỉ việc, thu hồi điều chuyển, thu hồi từ bảng ghost seat và thôi vai | Ghi tác vụ, lý do, nhật ký nghiệp vụ và thông báo trong transaction. Listener cập nhật phân công, yêu cầu, hồ sơ và bút toán qua cùng transaction. Đính bằng chứng khóa tài khoản chỉ ghi tham chiếu tài liệu. |
| Bàn giao IT                                                                       | Đổi người phụ trách và ghi nhật ký, thông báo trong transaction.                                                                                                                                               |
| Nhận việc cấp quyền                                                               | Đọc để lập kế hoạch, chốt yêu cầu, ghi quyền, tiền, audit và tác vụ trong transaction. Audit từ chối mua dùng transaction riêng sau lỗi nghiệp vụ, nằm ngoài nhánh thử lại deadlock.                           |
| Hoàn tất tác vụ cấp và thu hồi                                                    | Ghi kết quả, tham chiếu bằng chứng, sổ tiền, audit và thông báo trong transaction. Upload và cấp URL tải dùng endpoint riêng.                                                                                  |

Phần đọc response sau commit nằm ngoài hàm thử lại. Log lỗi vận hành lên lịch chỉ chạy sau khi lệnh trả lỗi cuối cùng.

## G2 — ca kiểm PostgreSQL

| Ca                                            | Bằng chứng                                                                                                                                                                                                                                                                                                                                |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| VD-G7c                                        | `renewal-carry-dates.integration-spec.ts` kiểm bảng ngày cấp thật và khoảng hiệu lực của hai kỳ.                                                                                                                                                                                                                                          |
| VD-G7d, VD-G7e                                | `renewal-duplicate-plan.integration-spec.ts` kiểm mã 409, kỳ đã tiếp quản, hai thứ tự chèn dòng và gọi lại sau 503.                                                                                                                                                                                                                       |
| VD-G8, VD-G8b, VD-G8c, VD-G8d, VD-G8f, VD-G8g | `renewal-with-open-revocation.integration-spec.ts` kiểm số seat mua, số quyền sang kỳ, thông báo, audit, hoàn tất thu hồi và rút lý do ở trạng thái `HANDING_OVER`. GAP-G1 nêu giới hạn của VD-G8g.                                                                                                                                       |
| VD-G9 (#101, #135)                            | `revocation-open-retry.integration-spec.ts` dừng mở thu hồi sau lần tìm đầu, chèn và commit tác vụ ở kết nối khác, giữ khóa kỳ ở lệnh mở và khóa task ở lệnh hoàn tất. Cả hai ca quan sát một `40P01`, vẫn chỉ một tác vụ hoàn tất và một audit kết quả. Trước khi bọc retry, lệnh hoàn tất trả 503.                                      |
| VD-G9 (#150)                                  | `grant-handover-retry.integration-spec.ts` giữ kỳ ở lệnh cấp, giữ nhân viên phụ trách ở lệnh bàn giao và chờ kỳ, rồi cho lệnh cấp ghi tác vụ có khóa ngoại tới nhân viên. Quan sát đúng một `40P01`, một tác vụ, một thông báo bàn giao và một audit cho mỗi hành động.                                                                   |
| VD-G9b, VD-G9c, VD-G9d                        | `retry-once-on-deadlock.spec.ts` và `provisioning.service.spec.ts` kiểm lần thử cuối trả nguyên lỗi, bỏ qua lỗi ngoài `40P01` và dựng lại kế hoạch cấp với người phụ trách mới.                                                                                                                                                     |
| VD-G10                                        | `assignment-ledger-opening-capacity.integration-spec.ts` đỏ khi chưa thêm mốc mở sổ ngày 15/12, xanh sau migration mới. Ca so sánh định nghĩa hàm kiểm phần còn lại của trigger không đổi.                                                                                                                                                |
| #143                                          | `commitment-month-repo.integration-spec.ts` dùng hai giao dịch. Tập A gồm [4, 2, 1], tập B gồm [2, 1, 3] theo thứ tự ID đầu vào, mỗi Request có hai năm cam kết. Ép A trước rồi B trước, bên sau đều đợi khóa tập giao nhau và đọc hàng theo `requestId`, rồi năm. Tài liệu tầng 9 ghi riêng lượt seat-tháng lấy tập cũ sau tập hiện tại. |
| #128(a)                                       | `role-right-end.service.spec.ts` đưa hai quyền cùng mã, một quyền khác mã và một lỗi vận hành vào cùng lượt. Ghi hai dòng lỗi nghiệp vụ với số quyền, cộng một dòng lỗi vận hành.                                                                                                                                                         |
| #128(c)                                       | `role-right.integration-spec.ts` xác nhận 201 ở ca trước lượt quét. GAP-G2 ghi hướng xử lý.                                                                                                                                                                                                                                               |

### G2 — đột biến

| Đột biến                                                                                                      | Ca phát hiện                                                                                                               |
| ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| MUT-G9 bỏ `granted_on`, bỏ `valid_from`, hủy quyền đã có ngày kết thúc, bỏ `findLive`                         | VD-G7 ra 01/12 thay cho 10/12. VD-G7c gặp guard khoảng hiệu lực hoặc chọn thừa quyền. VD-G7d mất mã kỳ đã tiếp quản.       |
| MUT-G10 mang quyền đang thu hồi, bỏ kiểm tác vụ mở, cho ghi tay để lại quyền, cho để lại quyền còn tác vụ cấp | VD-G8 mất kỳ mới theo quy tắc tự động. VD-G8d và VD-G8e nhận gia hạn khi còn việc chặn.                                    |
| MUT-G11 gọi `end` lần nữa, bỏ đếm quyền đã hết còn thu hồi, chỉ xét ngày kết thúc                             | VD-G8c nhận 409 hoặc đếm 0 thay cho 1. VD-G8f nhận 200 ở hai ca có quyền nối tiếp.                                         |
| MUT-G12 chạy lại vô hạn, chạy lại mọi lỗi tạm thời, dùng lại kế hoạch cấp                                     | VD-G9b chạy lần ba. VD-G9c chạy lại cả 503 thiếu SQLSTATE và các trạng thái ngoài `40P01`. VD-G9d dùng người phụ trách cũ. |
| MUT-G13 bỏ mốc mở sổ trong migration mới                                                                      | VD-G10 thấy phép chèn thành công thay vì PostgreSQL trả 23514.                                                             |

`renewal-late-grant.integration-spec.ts` kiểm VD-G7, VD-G7b và VD-G7f qua API. VD-G7b tính sổ seat-tháng bằng dịch vụ thật và xác nhận phòng chỉ chịu 22 ngày từ 10/12, 266.129 đ. VD-G7f hoàn tất tác vụ cấp qua API, rồi ghi lại kết quả gia hạn. `renewal-with-open-revocation.integration-spec.ts` kiểm VD-G8e qua API, bổ sung ca `LEFT` trả 409 theo GAP-G1 và kiểm một dòng trả 310.000 đ từ 01/01 ở VD-G8c.
