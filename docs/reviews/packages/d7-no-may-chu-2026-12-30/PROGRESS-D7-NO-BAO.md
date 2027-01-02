# Tiến độ Đợt 7, gói 7C phần 1 — Bảo

Nhánh `fix/d7-no-gia-han` tách từ `origin/dev` tại `f2b594163a814c8ee98f289401a66b61fef6b5e9`, sau đó cập nhật nền `origin/dev` lên `9965a9fdf1f6afe9d5a5cb8c423a00cde12639b0` tại `eb76eab12`. Task 8 tạm dừng ở GAP-1. Task 9 và 7 được làm tiếp trong lúc chờ, Task 8 tiếp tục sau khi chốt.

## Task và ví dụ

Các test N11 và N12 nằm trong `renewal-price-and-contract.integration-spec.ts`. Các test N8 nằm trong `stock-idle-task-reassignment.integration-spec.ts`. Task 9 dùng `renewal-adjustment-alerts.policy.spec.ts`.

| Task | Mã VD   | Test                                                                                                                                         |
| ---- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 8    | VD-N11a | Lượt tự gia hạn giữ 4 USD. Nộp và ký hóa đơn 4,20 USD mở phiếu lệch `UNIT_PRICE`. Bản gốc trả danh sách lệch rỗng.                           |
| 8    | VD-N11b | IT ghi giá tháng 105.000 đ. Kỳ mới trống giá gốc và hóa đơn 4,20 USD không lệch đơn giá.                                                     |
| 8    | VD-N11c | Sửa giá tháng của dòng thành 105.000 đ. Cả hai cột giá gốc trống và nhật ký giữ giá trước, sau. Bản gốc giữ 400 cent USD.                    |
| 8    | VD-N11d | Chỉnh cờ tự gia hạn của thuê bao, vẫn giữ giá gốc 4 USD.                                                                                     |
| 8    | VD-N11e | Đổi từ trả tháng sang trả năm cho cam kết 12 tháng, giữ giá tháng. Kỳ mới trống giá gốc và hóa đơn 48 USD không lệch đơn giá.                |
| 8    | VD-N12a | Lượt tự gia hạn ghi ba kỳ liên tiếp, cùng hợp đồng, người liên kết lấy từ kỳ trước và có đúng ba nhật ký `SYSTEM`.                           |
| 8    | VD-N12b | Hợp đồng hết ngày 31/12/2026. Kỳ bắt đầu 01/01/2027 không được gắn. Kỳ cũ giữ liên kết.                                                      |
| 8    | VD-N12c | Ba ca gia hạn trùng với gắn, gỡ và sửa hợp đồng. Ca gỡ quan sát giao dịch gia hạn chờ khóa PostgreSQL, sau đó kiểm kỳ mới không có liên kết. |
| 9    | VD-N10  | Gói tháng mua 10 ghế, cần 8. Trước sửa, kỳ `autoRenew: false` nhận thêm `KEPT`. Sau sửa, cả hai vế đúng, suite xanh 21/21 tại `10462dcca`.   |
| 7    | VD-N8a  | Bàn giao thật một thuê bao và một lô cho IT B. B được báo và đóng cả hai việc mở, việc đã đóng giữ IT A.                                     |
| 7    | VD-N8b  | Đổi lẻ người phụ trách thuê bao, chạy hai lượt cùng ngày quá hạn. Người mới nhận đúng nhắc quá hạn và đóng được việc.                        |
| 7    | VD-N8c  | Người vừa được giao phụ trách mất quyền IT Admin. Việc chuyển cho Super Admin.                                                               |

Ba ca VD-N8 đỏ trên bản gốc vì người được giao vẫn là người cũ. Task 7 ở `d9ae216ea`. Task 8 ở `e28a798ca`. Hai suite VD trên mã nguồn cuối xanh 15/15, gồm ca hồi quy của GAP-1 và GAP-5. Đợt integration rộng hơn qua 5 suite xanh 52/52 trước khi tách các hàm xử lý giá để đáp ứng lint.

## Đột biến

Mỗi dòng dưới đây là assertion đỏ quan sát được khi sửa tạm mã trong checkout kiểm thử. Dòng trích từ bản test tại thời điểm chạy. Mỗi lượt có đúng một test thất bại theo mã trong bảng.

| Mã      | Thay đổi tạm                                                          | Test                        | Assertion đỏ và kết quả                                                                                                            |
| ------- | --------------------------------------------------------------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| MUT-N8  | Cho cả việc đã đóng vào lượt soát và bỏ điều kiện `OPEN` khi cập nhật | VD-N8a                      | Dòng 112, `expect(await task(completed.taskId)).toMatchObject({`. Người được giao sai dù người đóng và trạng thái `DONE` vẫn đúng. |
| MUT-N8  | Bỏ thông báo mở việc khi đổi người                                    | VD-N8a                      | Dòng 119, `expect(await notices(taskId, 'STOCK_IDLE_TASK_OPENED')).toEqual([`. Danh sách nhận được rỗng.                           |
| MUT-N8  | Bỏ kiểm tra IT Admin còn dùng được                                    | VD-N8c                      | Dòng 164, `expect(await task(taskId)).toMatchObject({ assignee_employee_id: h.sa.employeeId })`. Việc sang IT C đã mất vai trò.    |
| MUT-N8  | Nhắc quá hạn trước khi soát                                           | VD-N8b                      | Dòng 144, `expect(await notices(taskId, 'STOCK_IDLE_TASK_OVERDUE')).toEqual([`. Thông báo gửi thêm cho người cũ.                   |
| MUT-N11 | Luôn mang giá gốc                                                     | VD-N11b                     | Dòng 124, `expect(await originalPrice(next)).toEqual({ minor: null, currency: null })`. Nhận 400 cent USD.                         |
| MUT-N11 | Bỏ xóa giá gốc khi sửa giá dòng                                       | VD-N11c                     | Dòng 165, `expect(await originalPrice(subscriptionId)).toEqual({ minor: null, currency: null })`. Nhận 400 cent USD.               |
| MUT-N11 | Bỏ kiểm tra chu kỳ trả                                                | VD-N11e                     | Dòng 164, `expect(await originalPrice(next)).toEqual({ minor: null, currency: null })`. Nhận giá tháng 400 cent USD.               |
| MUT-N11 | Mang giá gốc khi kỳ cũ không có dòng                                  | Unit `carriedOriginalPrice` | Dòng 64, `expect(carriedOriginalPrice(previous, 'ANNUAL', [], true)).toBeNull()`. Nhận `{ amountMinor: 400n, currency: 'USD' }`.   |
| MUT-N12 | Bỏ kiểm tra hiệu lực hợp đồng                                         | VD-N12b                     | Dòng 267, `expect(await linksOf(next)).toEqual([])`. Kỳ mới được gắn vào hợp đồng hết hạn.                                         |
| MUT-N12 | Dùng liên kết đọc trước khi khóa hợp đồng                             | VD-N12c                     | Dòng 339, `expect(await linksOf(next)).toEqual([])`. Kỳ mới được gắn dù gỡ đã commit trước.                                        |

## Kỳ vọng cũ đã đổi

`subscription-line.service.spec.ts` đổi cả hai lần thử từ `SHARE` sang `NO KEY UPDATE` theo SPEC N11. Giao dịch sửa giá có thể xóa giá gốc trên dòng thuê bao, nên lấy khóa ghi ngay ở tầng 6 trước khi khóa dòng ở tầng 6c. Test đỏ trên bản gốc vì nhận `SHARE`.

`shared-pool-line-alert.service.spec.ts` kiểm lời gọi nhắc quá hạn có thêm tập mã việc đổi người thất bại. Khi không có lỗi, tập rỗng và số nhắc giữ nguyên. Đây là thay đổi giao diện nội bộ theo GAP-5.

## GAP

| Mã    | Mục                              | Tệp                                                                                    | Việc thấy                                                                                                                                                                                                                                                                                                    | Quyết định và đề xuất                                                                                                                                                                                                                                                                                                                                                              |
| ----- | -------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GAP-1 | Task 8, SPEC N11, đã chốt        | `subscription-change.service.ts`, `subscription.policy.ts`                             | SPEC nói đổi chu kỳ thì xóa giá gốc, đồng thời diễn giải bằng `samePrice === false`. Hai điều kiện cho kết quả khác nhau khi đổi tháng sang năm nhưng gửi lại cùng số tiền VND mỗi kỳ. Đã kiểm 120.000 đ cho `samePrice: true` và giá tháng mới 10.000 đ.                                                    | Người giao chốt xóa giá gốc khi đổi chu kỳ nếu không gửi `originalPrice`, kể cả khi `samePrice` đúng. Giá gốc có đơn vị theo chu kỳ trả. Dùng `samePrice` hiện có để quyết định tái sử dụng snapshot VND. Thêm test ngoài VD/MUT mang tên `GAP-1 clears the foreign price when the payment cycle changes at the same VND amount per payment` với kỳ vọng cả hai cột giá gốc trống. |
| GAP-2 | PLAN, kiểm trước khi báo xong    | `test/flows/mf2-abrupt-departure.flow-spec.ts`, `test/flows/mf3-transfer.flow-spec.ts` | `git grep -n 'it.skip' origin/dev -- test/flows` trả 9 dòng trên nhánh gốc, trong khi PLAN yêu cầu kết quả rỗng.                                                                                                                                                                                             | Giữ nguyên hai luồng ngoài phạm vi. Đề nghị điều phối giao việc khôi phục các ca hoặc xác định lại phạm vi kiểm tra.                                                                                                                                                                                                                                                               |
| GAP-3 | Task 7, SPEC N8                  | `shared-pool-line-alert.service.ts`                                                    | SPEC chưa nói có cộng số việc đổi người vào số trả về của lượt giờ hay không.                                                                                                                                                                                                                                | Giữ cách đếm nhắc quá hạn và việc mới mở. Việc đổi người có thể thành công dù thông báo được chống trùng.                                                                                                                                                                                                                                                                          |
| GAP-4 | Task 7, SPEC N8                  | `stock-idle-task-opening.service.ts`                                                   | SPEC yêu cầu báo người mới. Khóa do PLAN chốt theo cặp việc và người nhận. Khi một việc đổi A → B → A → B, lượt đến B thứ hai dùng lại khóa.                                                                                                                                                                 | Dùng khóa đã chốt và cơ chế chống trùng sẵn có. Nếu cần thông báo mỗi lần quay về người nhận cũ, đề nghị bổ sung quy tắc phiên đổi người vào SPEC.                                                                                                                                                                                                                                 |
| GAP-5 | Task 7, SPEC N8, ca ngoài VD/MUT | `shared-pool-line-alert.service.ts`, `stock-idle-task-opening.service.ts`              | SPEC yêu cầu ghi log và làm tiếp khi đổi người lỗi, chưa nói việc lỗi có được nhắc ngay không. Rà soát phát hiện nhắc ngay sẽ gửi cho người cũ sau rollback. Test `GAP-5 retries a failed reassignment without notifying the previous assignee or delaying other tasks` đỏ ở dòng 188 vì người cũ nhận nhắc. | Hoãn nhắc riêng việc đổi người lỗi và thử lại ở lượt giờ sau. Các việc khác vẫn đổi người và nhận nhắc đúng hạn. Test kiểm cả hai việc và lượt chạy lại.                                                                                                                                                                                                                           |

## Kiểm tra và bàn giao

- Kiểm thử PostgreSQL cục bộ dùng PostgreSQL 18 trong cụm riêng. Prisma Client sinh từ schema hiện tại trong checkout kiểm thử.
- `pnpm check` cục bộ trên nền ban đầu qua quy tắc tài liệu, format và Prisma validate/generate rồi dừng ở ESLint toàn repo do Node hết heap mặc định. Chạy lại `pnpm lint` toàn repo trên cùng nền với `NODE_OPTIONS=--max-old-space-size=7168` được exit 0. ESLint trên toàn bộ tệp TypeScript đổi và `pnpm typecheck` cũng xanh.
- `pnpm test --maxWorkers=2` xanh 14.177/14.177 test, 1.298 suite. `pnpm test:gates --runInBand` xanh 379/379 test, 20 suite trên cùng mã nguồn triển khai.
- `pnpm arch:check` xanh. `pnpm arch:graph` cập nhật hai import Budgets → Catalog của Task 7. Chạy lại `pnpm arch:docs:check` xanh sau khi sinh đồ thị.
- `pnpm test:discovery` và `pnpm build` đều xanh.
- `pnpm test:scripts` trên nền ban đầu có 265 test xanh, 2 test bỏ qua theo cấu hình và 69 test lỗi do sandbox Windows chặn thư mục tạm của test script vận hành. Chạy lại `node --test scripts/verify/deploy-release.test.mjs scripts/verify/seed.test.mjs` với quyền ghi thư mục tạm được 91/91. Hai bộ này dùng Docker giả lập.
- Sau cập nhật nền, 126/126 unit test liên quan, 15/15 ca tích hợp của hai suite D7 và 32/32 test cấu hình CI đều xanh. Đồ thị sinh lại trùng với tệp bàn giao. Kiểm sơ đồ, route, tài liệu và phát hiện suite đều xanh trên nền mới. Kiểm `it.skip` vẫn có 9 dòng ở cả nhánh bàn giao và `origin/dev`.
- Rà soát độc lập không phát hiện lỗi thứ tự khóa. Ca lỗi khi đổi người dẫn đến nhắc nhầm người cũ được xử lý theo GAP-5. Hai đề xuất kiểm thử bổ sung mức nhỏ gồm giá gốc của kỳ nhiều dòng và quan sát riêng thứ tự lấy khóa của thao tác gắn tay. Các ca VD đã chạy song song gắn, gỡ và sửa hợp đồng, có quan sát khóa PostgreSQL ở ca gỡ.
- Nhánh đã push đúng SHA `7fbad4411159685a08030006f9079a7632ca5d6e`. [Backend CI #53149836564](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/53149836564) chạy thủ công, hoàn tất `success` với 11/11 job kiểm tra xanh trong 17 phút 59 giây. Job deploy được bỏ qua theo điều kiện workflow.
- Ở lượt đầu, việc kích hoạt nightly còn chờ yêu cầu riêng. Người giao đã yêu cầu chạy đầy đủ CI và nightly trên SHA cuối của lượt sửa.

## Lượt sửa theo SPEC 0.8

Nhánh đã gộp `origin/dev` tại `718eb705e`. Ba ca `VD-N8d` đến `VD-N8f` đều đỏ trên mã cũ vì việc vẫn được giao cho chủ kỳ tháng 12. Bản sửa đọc chuỗi gia hạn theo từng bậc bằng `SubscriptionPeriodApi.getPeriods`. Cả lúc mở và lúc soát lại đều dùng chủ kỳ mới nhất đã bắt đầu theo ngày nghiệp vụ. `subject_id` tiếp tục trỏ tới kỳ của việc.

| Việc                                                                  | Commit      | Kiểm thử                                               |
| --------------------------------------------------------------------- | ----------- | ------------------------------------------------------ |
| Mở và soát việc rà kho theo kỳ đã bắt đầu, cập nhật README            | `21a9c10e5` | `VD-N8a` đến `VD-N8f`, `GAP-5` và suite rà kho hiện có |
| Bảo vệ điều kiện người được giao cũ khi cập nhật                      | `21a9c10e5` | `MUT-N8-CAS`                                           |
| Kiểm luật giữ hoặc xóa giá gốc ở kỳ nhiều dòng và khi sửa thuê bao cũ | `5dda4cfd3` | `VD-N11f`, `VD-N11g`, `VD-N11h`                        |

Hai suite unit xanh 9/9 và ba suite tích hợp PostgreSQL xanh 25/25. ESLint trên năm tệp TypeScript đổi và `tsc --noEmit` đều qua. Ca cũ `GAP-1` chuyển tên thành `VD-N11h` theo `D01-19`. Kỳ vọng hai cột giá gốc trống vẫn giữ nguyên. Mock `getPeriods` của unit Budgets trả danh sách rỗng để giữ điều kiện fixture cũ.

### Đột biến của lượt sửa

Đã in `git diff --stat` trước khi chạy. Các thay đổi thử chỉ nằm trong checkout kiểm thử và được khôi phục sau mỗi lượt.

| Đột biến                                 | Test đỏ      | Dòng assertion và kết quả                                                                                                     |
| ---------------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| Soát theo chủ kỳ cũ                      | `VD-N8d`     | Dòng 223, `expect(await task(taskId)).toMatchObject(...)`. Nhận A, chờ C.                                                     |
| Mở theo chủ kỳ cũ                        | `VD-N8e`     | Dòng 247, `expect(rows.map(({ assignee_employee_id }) => assignee_employee_id)).toEqual([c.employeeId])`. Nhận A, chờ C.      |
| Đi cả qua kỳ chưa bắt đầu                | `VD-N8f`     | Dòng 264, `expect(await task(taskId)).toMatchObject(...)`. Nhận A, chờ C.                                                     |
| Bỏ điều kiện giữ đủ dòng                 | `VD-N11f`    | Dòng 170, `expect(fewer.originalPrice).toBeNull()`. Nhận `{ amountMinor: 400n, currency: 'USD' }`.                            |
| Bỏ điều kiện giá VND thay đổi            | `VD-N11g`    | Dòng 233, `expect(await originalPrice(subscriptionId)).toEqual({ minor: null, currency: null })`. Nhận `400` cent USD.        |
| Bỏ điều kiện chu kỳ trả thay đổi khi sửa | `VD-N11h`    | Dòng 233, cùng assertion. Nhận `400` cent USD.                                                                                |
| Bỏ người được giao cũ khỏi `WHERE`       | `MUT-N8-CAS` | Dòng 278, `await expect(runner.run((tx) => opening.reassign(tx, stale, h.sa.employeeId))).resolves.toBe(false)`. Nhận `true`. |

### GAP sau rà soát

| GAP   | Mục và tệp                                                             | Kết luận                                                                                                                                                                                                                                                                                       |
| ----- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GAP-1 | N11, `renewal-price-and-contract.integration-spec.ts`                  | `D01-19` chốt xóa giá gốc khi đổi chu kỳ ở cùng số tiền VND mỗi kỳ. Test mang mã `VD-N11h`.                                                                                                                                                                                                    |
| GAP-2 | PLAN, `mf2-abrupt-departure.flow-spec.ts`, `mf3-transfer.flow-spec.ts` | Chín ca bỏ qua thuộc Task 4 của Neon, ngoài lượt sửa này.                                                                                                                                                                                                                                      |
| GAP-3 | N8, `shared-pool-line-alert.service.ts`                                | Số trả về vẫn đếm việc mới và nhắc quá hạn. Bàn giao việc không cộng vào số này.                                                                                                                                                                                                               |
| GAP-4 | N8, `stock-idle-task-opening.service.ts`                               | `D01-20` giữ khóa chống trùng thông báo đã chốt trong PLAN.                                                                                                                                                                                                                                    |
| GAP-5 | N8, `shared-pool-line-alert.service.ts`                                | SPEC đã chốt hoãn nhắc cho việc đổi chủ lỗi và xử lý tiếp các việc khác.                                                                                                                                                                                                                       |
| GAP-6 | N8, `shared-pool-line-alert.service.ts`                                | SPEC mô tả chuỗi hợp lệ. Nếu API thiếu kỳ gốc, giữ cách lấy chủ từ dữ kiện tháng khi mở và bỏ qua việc khi soát. Nếu kỳ sau không đọc được, thiếu ngày bắt đầu hoặc ngày không tăng, dừng ở kỳ cuối đọc được. Dừng sớm giữ hành vi hiện có với dữ liệu thiếu và tránh đi qua kỳ chưa xác nhận. |
| GAP-7 | N8, `stock-idle-task-reassignment.integration-spec.ts`                 | Ca `MUT-N8-CAS` nằm ngoài bảng VD/MUT và được yêu cầu trực tiếp. Khi một lượt khác đã ghi chủ B, lượt cầm ảnh chụp chủ A trả `false`, giữ B, không ghi nhật ký và không gửi thông báo.                                                                                                         |
| GAP-8 | N8, `stock-idle-task-reassignment.integration-spec.ts`                 | `VD-N8e` còn kiểm tra đúng một thông báo mở việc gửi C với khóa `stockIdleTaskOpened:<id>`. Kỳ vọng này bảo vệ cơ chế thông báo đã có khi đổi cách chọn người mở việc.                                                                                                                         |

### Số đo CI

[Backend CI #53157224422](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/53157224422) xanh 11/11 trên `5dda4cfd320b93b3c0f8c781b542a86598220bce`. Job deploy được bỏ qua. `pnpm ci:suite-seconds <thư-mục-artifact> --shards 4` đọc đủ bốn artifact, đo 803 suite và báo `Unmeasured suites: 0`. Manifest cập nhật hai suite của gói với 8,7 giây cho `stock-idle-task-reassignment.integration-spec.ts` và 18 giây cho `renewal-price-and-contract.integration-spec.ts`.

## Lượt sửa hai theo N8, N11, N12 và N18

Lượt sửa một đã xanh trên `f3d4248bd` ([CI #53159481506](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/53159481506), [nightly #53162096218](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/53162096218)). Lượt hai gộp `origin/dev` tại `167b668ad` vào nhánh bàn giao ở `a8ce38842`.

Trước khi sửa mã, `VD-N8g` đỏ vì lấy người ở kỳ nháp, `VD-N11i` đỏ vì giá gốc thành `null`, `VD-N18a/b` đỏ vì giá dòng về 100.000 đ. `VD-N8h`, `VD-N11k` và `VD-N12d` đã xanh trên mã cũ, nên đột biến kiểm tra từng điều kiện bảo vệ. Không có kỳ vọng test cũ nào phải đổi.

### GAP của lượt sửa hai

| GAP          | Mục và tệp                                                                                                           | Việc thấy và cách xử lý                                                                                                                                                                                   |
| ------------ | -------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GAP-6        | N8, `shared-pool-line-alert.service.ts`                                                                              | Điều phối duyệt cách xử lý dữ liệu chuỗi thiếu ở lượt trước. `D02-3` nay quy định dừng nếu kỳ sau là `DRAFT`, kể cả đã tới ngày bắt đầu.                                                                  |
| GAP-7, GAP-8 | N8, `stock-idle-task-reassignment.integration-spec.ts`                                                               | Điều phối duyệt các kỳ vọng về cập nhật có điều kiện và thông báo đã ghi ở lượt trước.                                                                                                                    |
| GAP-9        | Phạm vi SPEC, `SPEC.md`, `PROMPT-D7-NO-BAO-SUA-2.md`                                                                 | Bản của nhánh điều phối đã lên 0.10. Thay đổi so với 0.9 là N14 về dấu tiếng Việt. Giữ phạm vi N8, N11, N12 và N18 của prompt.                                                                            |
| GAP-10       | N11 và tài liệu API, `subscription-lines.controller.ts`, `subscription-line.service.ts`, `subscription-line.repo.ts` | Prompt tóm tắt sửa giá dòng làm đổi `updatedAt` của thuê bao. Mã đổi mốc của thuê bao khi có giá gốc cần xóa. Tài liệu nêu đúng điều kiện và nhắc FE đọc lại thuê bao. Lượt này chỉ sửa mô tả, theo PH-5. |
| GAP-11       | N11, `subscription.policy.ts`                                                                                        | PH-6 nêu dữ liệu cũ không dòng và có `billingCycle=OTHER`. Review quyết định không xử lý trong lượt này. Giữ đường xử lý cũ, giới hạn sửa giá gốc mới vào ca điền chu kỳ đầu tiên cho bản nháp.           |

### Bằng chứng lượt sửa hai

| Việc                                                                    | Commit      | Kiểm thử                                                                          |
| ----------------------------------------------------------------------- | ----------- | --------------------------------------------------------------------------------- |
| Giữ giá ngoại tệ khi điền chu kỳ lần đầu nếu giá tháng giữ nguyên       | `8c5cb39c9` | `VD-N11i/k`, hồi quy `VD-N11c/d/g/h`                                              |
| Bảo toàn giá dòng dương khi sửa hoặc kích hoạt bản nháp                 | `8c5cb39c9` | `VD-N18a/b`, `F-2`, `F-3`, `G-3`                                                  |
| Bỏ qua kỳ kế còn nháp, kiểm tra chuỗi hai bậc                           | `d5240cbd9` | `VD-N8g/h` và `VD-N8d` đến `VD-N8f`                                               |
| Kiểm thứ tự lấy khóa khi gắn tay và bỏ chế độ `SHARE` không còn lời gọi | `8c5cb39c9` | `VD-N12d` giữ khóa kỳ bằng một kết nối và kiểm `FOR UPDATE NOWAIT` ở kết nối khác |
| Làm rõ `originalPrice`, `updatedAt` và hướng dẫn FE                     | `6f3a089b4` | Sinh lại `openapi.json` bằng hàm xuất chính thức, đối chiếu diff chỉ đổi mô tả    |

Bốn suite tích hợp PostgreSQL xanh **54/54**. Năm suite unit liên quan xanh **39/39**. Các ca mới nằm trong suite hiện có. Hook khởi tạo suite gia hạn được nới riêng trong checkout kiểm thử do Prisma WASM khởi động chậm trên Windows, giữ cấu hình test trong nhánh. `pnpm openapi:export` cục bộ gặp lỗi phân giải module với ts-node. Đã gọi hàm xuất của repo bằng Jest với VM modules trong checkout kiểm thử và chép đúng tài liệu sinh được. Trình xuất và cấu hình không có diff bàn giao.

Đã in `git diff --stat` trước khi chạy đột biến. Bảy assertion sau đỏ đúng lỗi. Bản sao mã kiểm thử đã được đối chiếu lại sau khi phục hồi.

| Đột biến                          | Ca đỏ     | Dòng assertion và kết quả                                                                                                           |
| --------------------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Bỏ điều kiện `ACTIVE`             | `VD-N8g`  | Dòng 283, `expect((await task(taskId)).assignee_employee_id).toBe(c.employeeId)`. Nhận A, chờ C.                                    |
| Chỉ đi một bậc                    | `VD-N8h`  | Dòng 298, `expect((await task(decemberTask)).assignee_employee_id).toBe(c.employeeId)`. Việc tháng 12 ở A, chờ C.                   |
| Coi điền lần đầu là đổi chu kỳ    | `VD-N11i` | Dòng 167, `expect(await originalPrice(id)).toEqual({ minor: '400', currency: 'USD' })`. Nhận hai cột `null`.                        |
| Luôn giữ giá gốc khi điền lần đầu | `VD-N11k` | Dòng 174, `expect(subscriptions.update.mock.calls[0][2].originalPrice).toBeNull()`. Nhận `400n USD`.                                |
| Bỏ khóa kỳ khi gắn tay            | `VD-N12d` | Dòng 476–477, `SELECT … FROM contracts … FOR UPDATE NOWAIT`. PostgreSQL báo `could not obtain lock on row in relation "contracts"`. |
| Ghi đè giá dòng khi kích hoạt     | `VD-N18a` | Dòng 177, `expect((await lineOf(id)).monthly_price).toBe('130000')`. Nhận `100000`.                                                 |
| Ghi đè giá dòng khi sửa bản nháp  | `VD-N18b` | Dòng 198, cùng assertion. Nhận `100000`.                                                                                            |

## Lượt sửa ba theo SPEC 0.11

`origin/dev` tại `167b668ad` đã là tổ tiên của `fix/d7-no-gia-han`. `git merge --no-ff origin/dev` trả `Already up to date`. Lượt hai đã xanh [CI #53231063596](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/53231063596) và [nightly #53239088719](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/53239088719) trên `b6428dec2`.

Trên mã trước sửa, `VD-N11m/n/p` mất 4 USD, `VD-N11q` giữ 4 USD dù giá VND đổi và `VD-N19a` mất số tối thiểu 5. `VD-N19b` đã xanh vì tạo dòng và sửa tối thiểu tường minh là hành vi cần tiếp tục giữ. Các ca mới dùng suite có sẵn.

| GAP           | Mục và tệp                                          | Kết luận                                                                                                                                                                                                                                    |
| ------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GAP-9, GAP-10 | SPEC, `subscription-lines.controller.ts`            | Điều phối đã duyệt phạm vi và điều kiện cập nhật `updatedAt` ghi ở lượt hai.                                                                                                                                                                |
| GAP-11        | N11, `subscription.policy.ts`                       | Dữ liệu cũ chu kỳ `OTHER` vẫn nằm ngoài việc kiểm riêng. Áp dụng phép so chung giá kỳ và giá tháng theo SPEC 0.11, không có nhánh riêng.                                                                                                    |
| GAP-12        | N11, `subscription.policy.ts`                       | Lượt hai thiếu GAP cho giá tháng trống. Có thể coi trống là khác ngay, hoặc phân biệt chưa có giá với đã có giá kỳ. `D02-11` đã chốt giữ khi chưa có cả hai giá. Nếu đã có giá kỳ, quy giá tháng theo chu kỳ được điền rồi mới so.          |
| GAP-13        | N18, `subscription-period-lines.service.spec.ts`    | Hai ca unit theo việc 3, `fills a zero-priced line from the subscription price during a draft update` và `fills a zero-priced line from the subscription price during draft activation`, kiểm việc điền giá chung 100.000 đ cho dòng giá 0. |
| GAP-14        | Tài liệu API, `subscription-renewals.controller.ts` | Review gọi route `subscriptionRenewalRecord`. Mã hiện tại dùng `subscriptionRenewalPropose` trên `POST /api/v1/subscription-renewals`. Cập nhật mô tả ở đúng route đang chạy.                                                               |

### Đột biến và kỳ vọng

Đã in `git diff --stat` trước khi chạy. Tám đột biến ở checkout kiểm thử đều đỏ đúng assertion.

| Đột biến                                          | Ca đỏ       | Dòng assertion và kết quả                                                                                   |
| ------------------------------------------------- | ----------- | ----------------------------------------------------------------------------------------------------------- |
| Coi lần điền giá VND đầu tiên là đổi giá          | `VD-N11m/n` | Dòng 164 và 172, `expect(await originalPrice(id)).toEqual(...)`. Nhận hai cột `null`, chờ 400 cent USD.     |
| Thiếu giá tháng cũ thì coi là khác                | `VD-N11p`   | Dòng 181, `expect(await originalPrice(id)).toEqual(...)`. Nhận hai cột `null`, chờ 400 cent USD.            |
| Luôn giữ giá gốc khi chưa có chu kỳ               | `VD-N11q`   | Dòng 189, `expect(await originalPrice(id)).toEqual(...)`. Nhận 400 cent USD, chờ hai cột `null`.            |
| Luôn sao số ghế tối thiểu chung vào dòng hiện có  | `VD-N19a`   | Dòng 202, `expect((await lineOf(id)).minimum_seats).toBe(5)`. Nhận `null`.                                  |
| Không áp dụng số ghế tối thiểu gửi tường minh     | `VD-N19b`   | Dòng 212, `expect((await lineOf(id)).minimum_seats).toBe(7)`. Nhận `5`.                                     |
| Dòng mới bỏ qua số ghế tối thiểu đã lưu           | `VD-N19b`   | Dòng 209, `expect((await lineOf(id)).minimum_seats).toBe(5)`. Nhận `null`.                                  |
| Không điền giá chung cho dòng giá 0 khi sửa nháp  | Unit        | Dòng 206, `expect(lines.update).toHaveBeenCalledWith(...)`. Thiếu lần ghi `monthlyUnitPriceMinor: 100000n`. |
| Không điền giá chung cho dòng giá 0 khi kích hoạt | Unit        | Dòng 234, `expect(lines.update).toHaveBeenCalledWith(...)`. Thiếu lần ghi `monthlyUnitPriceMinor: 100000n`. |

Kỳ vọng nghiệp vụ cũ giữ nguyên. `VD-N12d` dùng cửa sổ đợi khóa 10 giây. Tài liệu OpenAPI sinh bằng hàm xuất của repo chạy qua Jest trên Windows, theo cách đã kiểm chứng ở lượt hai. Diff OpenAPI chỉ thay mô tả.

| Việc                                                                                        | Commit      | Kiểm chứng                                   |
| ------------------------------------------------------------------------------------------- | ----------- | -------------------------------------------- |
| Điền giá VND lần đầu, quy giá tháng khi điền chu kỳ đầu tiên                                | `6d5db8ef5` | `VD-N11m/n/p/q`, hồi quy `VD-N11c/d/g/h/i/k` |
| Giữ tối thiểu dòng nháp khi không gửi, áp dụng giá trị gửi và kế thừa số chung khi tạo dòng | `6d5db8ef5` | `VD-N19a/b`                                  |
| Bổ sung hai ca dòng giá 0, tăng thời hạn chờ khóa                                           | `6d5db8ef5` | Hai unit ở GAP-13 và `VD-N12d`               |
| Mô tả API, FE handoff, README Catalog                                                       | `ba23d80d5` | OpenAPI sinh lại, diff chỉ có ba mô tả       |

Kiểm thử cục bộ xanh 22/22 ca tích hợp PostgreSQL và 37/37 ca unit liên quan. Hai ca unit về giá 0 và ca tạo dòng `VD-N19b` đã xanh trước sửa; đột biến xác nhận chúng bắt được hồi quy. Dữ liệu demo bản gộp các nhánh khác do điều phối kiểm riêng.

## Lượt cuối theo SPEC 0.13

Đã gộp `origin/dev` tại `67f46d5ce` vào nhánh ở `df6d4f59b`. Xung đột duy nhất là `suite-seconds.json`. Bản gộp giữ đủ 810 suite từ hai danh sách 808 mục, lấy số đo của `dev` cho mục chung và giữ hai số đo riêng của gói gia hạn. `arch:docs:check` xanh sau khi gộp.

| GAP       | Mục và tệp                              | Kết luận                                                                                                                                                                   |
| --------- | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GAP-12–14 | N11, N18 và tài liệu API                | Điều phối duyệt cả ba quyết định của lượt trước.                                                                                                                           |
| GAP-15    | Merge, `test/config/suite-seconds.json` | Prompt chốt giữ đủ khóa hai bên. Có 786 khóa chung có số đo khác nhau. Ưu tiên số đo mới từ `dev` cho các khóa đó, giữ nguyên số đo riêng của nhánh cho hai suite của gói. |

| Việc                                                                               | Commit      | Kiểm chứng                                                             |
| ---------------------------------------------------------------------------------- | ----------- | ---------------------------------------------------------------------- |
| Gộp `dev`, hợp đủ khóa thời gian chia suite                                        | `df6d4f59b` | 810 khóa, `arch:docs:check` xanh                                       |
| Đồng bộ dòng trước khi kích hoạt bản nháp                                          | `eccd6a0cf` | `VD-N19c/d` đỏ đúng lỗi trên mã cũ, `VD-N19e` xanh; cả ba xanh sau sửa |
| Bổ sung kiểm giá gốc và liên kết đổi trong lúc đợi khóa, nới `VD-N12c` lên 10 giây | `eccd6a0cf` | `VD-N11r/s/t` và `VD-N12e` xanh trên mã cũ và mã sau sửa               |

Cục bộ xanh 29/29 ca tích hợp và 461/461 ca unit thuộc 52 suite thuê bao. Không sửa kỳ vọng nghiệp vụ cũ. Tệp thời gian giữ đủ khóa hai phía, không thêm suite riêng cho lượt sửa này.

### Đột biến lượt cuối

Đã in `git diff --stat` trước khi chạy. Sáu đột biến làm đỏ đúng các assertion sau và được dỡ khỏi checkout kiểm thử.

| Đột biến                                        | Ca đỏ       | Kết quả                                              |
| ----------------------------------------------- | ----------- | ---------------------------------------------------- |
| Bỏ điều kiện xóa giá gốc khi đổi chu kỳ đã có   | `VD-N11r`   | Dòng 200, nhận 400 cent USD, chờ hai cột `null`.     |
| Bỏ so giá kỳ                                    | `VD-N11s`   | Dòng 208, nhận 400 cent USD, chờ hai cột `null`.     |
| Không xóa khi gửi `originalPrice: null`         | `VD-N11t`   | Dòng 215, nhận 400 cent USD, chờ hai cột `null`.     |
| Bỏ so liên kết đọc lại với hợp đồng đã khóa     | `VD-N12e`   | Dòng 591, kỳ mới gắn hợp đồng A, chờ danh sách rỗng. |
| Bỏ số tối thiểu vừa gửi khi kích hoạt           | `VD-N19c/d` | Dòng 258, cả hai nhận `5`, chờ `7` và `null`.        |
| Luôn sao tối thiểu chung vào dòng khi kích hoạt | `VD-N19e`   | Dòng 258, nhận `null`, chờ `5`.                      |
