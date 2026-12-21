## 1. Required — Có lịch chạy gây deadlock do đảo thứ tự khóa

**Vị trí trên `6fd242ccd`**

- `src/modules/licensing/provisioning/revocation-opening-query/provisioning-revocation-opening-query.service.ts:31–33`
- `src/modules/licensing/assignment/assignment-end.service.ts:35–44`
- `src/modules/licensing/provisioning/provisioning-task.repo.ts:452–459`
- `docs/rules/database-business.md:122,143–144`

```ts
let live = await this.tasks.lockLiveRevocation(tx, input.assignmentId);
const assignment = await this.ending.lock(tx, input.assignmentId);
live ??= await this.tasks.lockLiveRevocation(tx, input.assignmentId);
```

Lần `lockLiveRevocation` thứ hai có thể lấy khóa tầng `3b` sau khi đã giữ tầng `6` và `8`.

**Kịch bản**

| Bước | Sweep A                         | Sweep B                                   | Transaction C    |
| ---- | ------------------------------- | ----------------------------------------- | ---------------- |
| 1    | Không thấy task sống            | Không thấy task sống                      |                  |
| 2    | Khóa subscription và assignment | Chờ subscription                          |                  |
| 3    | Tạo T2, commit                  |                                           |                  |
| 4    |                                 | Lấy được khóa subscription và assignment  | Khóa T2          |
| 5    |                                 | Chờ T2 ở lần `lockLiveRevocation` thứ hai | Chờ subscription |

C có thể là một lần mở thu hồi khác qua chính `RevocationOpeningQuery.lock`. Hai transaction tạo thành vòng chờ.

PostgreSQL phải hủy một transaction hoặc phát sinh timeout. Nếu B bị hủy, `RoleRightEndService.ask` bắt lỗi, ghi log và trả `0`. Nếu C bị hủy, thao tác nghiệp vụ của nguồn khác thất bại.

Đây là lỗi có sẵn từ base, nhưng §17 đưa thêm những hàng `CLOSED_FAILED` trở lại đường xử lý này. Unit tại `provisioning-revocation-open.service.spec.ts:131–135` thậm chí đang cố định thứ tự gọi có rủi ro.

**Đề xuất sửa:** Khi phát hiện task mới xuất hiện sau khóa assignment, tránh chờ ngược tầng. Có thể dùng cơ chế khóa không chờ và rollback/retry toàn transaction theo thứ tự chuẩn. Cần ghi GAP vì §17.8 yêu cầu giữ thứ tự khóa và prompt giới hạn phạm vi sửa.

## 2. Required — Hai đồng hồ ứng dụng có thể khiến ghế bị giữ vô thời hạn

**Vị trí**

- `src/modules/identity-access/accounts/app-users/account-status.service.ts:114–129`
- `src/modules/identity-access/accounts/role-grant.repo.ts:48–53,165–166`
- `src/modules/licensing/provisioning/provisioning-task-frame.service.ts:75–82`
- `src/modules/licensing/provisioning/provisioning-task.repo.ts:315`
- `src/modules/licensing/provisioning/revocation-opening-query/provisioning-revocation-opening-query.service.ts:38–45`

`revoked_at` lấy từ `new Date()` của process xử lý đổi vai, sau khi khóa account.

`closed_at` lấy từ `new Date()` của process xử lý đóng lỗi, **trước khi bắt đầu transaction và trước khi khóa task**.

Cả hai được lưu với độ chính xác mili giây, `Timestamptz(3)`, tại `prisma/models/identity-access.prisma:89` và `prisma/models/licensing.prisma:184`.

**Kịch bản**

1. A được cấp lại vai.
2. IT đóng lỗi T1 trên API instance X, đồng hồ nhanh 30 giây. DB lưu `closed_at = 10:00:30`.
3. Mười giây sau, A thôi vai trên instance Y. DB lưu `revoked_at = 10:00:10`.
4. Mọi lần quét sau đều nhận `closed_at > revoked_at`, trả `existing`.

Ghế bị giữ mãi nếu không có sự kiện khác. Chờ thêm một giờ hay một tháng cũng không thay đổi hai giá trị đã lưu.

Chiều ngược lại cũng có thể mở thừa. Nếu instance ghi `revoked_at` chạy nhanh, IT đóng lỗi T2 nhưng `closed_at` vẫn nhỏ hơn mốc thôi vai, lượt sau tiếp tục mở T3.

**Đây là lỗ hổng của giả định trong SPEC §17.** Code đang thực hiện phép so theo mốc đã lưu như SPEC yêu cầu. Không nên tự đổi thành so theo thứ tự commit.

**Đề xuất sửa:** Ghi GAP để điều phối quyết định nguồn thời gian thống nhất cho hai nghiệp vụ, chẳng hạn lấy thời gian từ DB tại điểm ghi sau khóa. Giữ quy tắc bằng nhau `<=` cho đến khi có quyết định khác.

## 3. Required — VD-29g có thể xanh ngay cả khi một sweep thất bại do tranh chấp

**Vị trí**

- `test/integration/licensing/role-right-end-again.integration-spec.ts:200–209`
- `src/modules/licensing/role-right/role-right-end.service.ts:62–70`
- `prisma/migrations/20261024080000_licensing_revocation_tasks/migration.sql:78–79`

```ts
await Promise.all([sweep(), sweep()]);
```

Sau đó test chỉ kiểm tra một task sống và một reason.

Có hai vấn đề độc lập.

- `Promise.all` không đảm bảo cả hai transaction đã đọc cùng trạng thái trước khi transaction đầu commit.
- `ask()` nuốt lỗi DB và trả `0`. Unique index `provisioning_tasks_one_live_revocation_per_assignment` có thể cứu trạng thái cuối dù thuật toán mở task chạy sai.

**Đột biến có thể sống**

Tại `provisioning-revocation-opening-query.service.ts:33`, vẫn gọi lần khóa thứ hai nhưng bỏ kết quả:

```ts
if (!live) await this.tasks.lockLiveRevocation(tx, input.assignmentId);
```

Khi cả hai lượt cùng đọc ban đầu là `null`, lượt thua vẫn có thể cố tạo task trùng. DB từ chối, `ask()` nuốt lỗi, trạng thái cuối vẫn đúng một task.

Unit `RevocationService.open` vẫn thấy đủ hai lần gọi khóa. VD-29e mock cả hai lần đều trả `null`. VD-29f trả task sống ngay lần đầu. VD-29g không kiểm tra lỗi của lượt thua.

**Đề xuất sửa:** Dùng `holder` và `waitForLockShape` theo mẫu `role-right-concurrency.integration-spec.ts:48–74`, buộc hai lượt đi vào vùng tranh chấp. Kiểm tra không có lỗi từ `RoleRightEndService`, đồng thời kiểm tra tổng thay đổi và trạng thái DB.

Bổ sung lịch IT đóng lỗi T2 xen giữa hai lượt. Hiện không có test chứng minh mệnh đề này tại §17.4.

## 4. Required — Có thể bỏ điều kiện `role_right` và thu hồi nhầm ghế thông thường mà bộ test vẫn xanh

**Vị trí**

- `src/modules/licensing/assignment/assignment.repo.ts:164–165`
- `test/integration/licensing/role-right.integration-spec.ts:656–670`
- `src/modules/licensing/role-right/role-right-end.service.ts:42–48`

**Đột biến**

```diff
- WHERE seat.role_right AND seat.kind = 'PERSONAL'
+ WHERE seat.kind = 'PERSONAL'
```

VD-20 có ghế baseline Slack, nhưng chủ ghế đã được cấp lại `SPENDING_APPROVER` trước khi quét.

Vì thế cả ghế theo vai và ghế Slack đều bị bỏ qua tại:

```ts
if (await this.identity.lockSpendingApproverAmong(tx, [employeeId])) return 0;
```

VD-20 không phân biệt được việc SQL đã loại ghế Slack hay service đã bỏ qua người đang giữ vai. Các ca VD-29 tập trung kiểm tra assignment theo vai vừa tạo, không kiểm tra toàn bộ ghế thông thường bị tác động ngoài ý muốn.

**Hậu quả nếu đột biến lọt:** Những nhân viên chưa từng giữ vai có thể bị mở `ROLE_ENDED` cho ghế PERSONAL bình thường. `lastSpendingApproverEndedAt()` trả `null` cũng không ngăn lần mở đầu tiên.

**Đề xuất sửa:** Tạo đối chứng gồm một quyền theo vai và một baseline cùng người đã thôi vai, thêm một baseline của người chưa từng giữ vai. Assert trực tiếp tập ứng viên và số task trên từng hàng sau quét.

## 5. Required — Không có test loại trừ việc lấy mốc thu hồi của vai khác

**Vị trí**

- `src/modules/identity-access/accounts/role-grant.repo.ts:48–53`
- `test/integration/licensing/role-right-end-again.integration-spec.ts:99–127,171–186`

**Đột biến**

```diff
- where: { role: 'SPENDING_APPROVER', appUser: { employeeId } },
+ where: { appUser: { employeeId } },
```

Trong các fixture VD-29 hiện tại, lần đổi vai cuối cùng trước những sweep quyết định mở lại đều là từ `SPENDING_APPROVER` sang `EMPLOYEE`. Vì vậy `MAX(revoked_at)` trên mọi vai vẫn có thể trả đúng cùng một giá trị.

**Kịch bản production**

1. A thôi `SPENDING_APPROVER`, T1 được mở.
2. IT đóng lỗi T1.
3. A đổi từ `EMPLOYEE` sang một vai khác, không được cấp lại `SPENDING_APPROVER`.
4. Query bị đột biến lấy mốc thu hồi `EMPLOYEE`, lớn hơn `closed_at`.
5. Job mở T2 thừa.

`storedTimes()` trong test lọc đúng vai, nhưng không tạo dữ liệu mà hai cách tính trả kết quả khác nhau.

**Đề xuất sửa:** Thêm ca sau VD-29b có một grant của vai khác bị thu hồi sau khi đóng lỗi. Assert `lastSpendingApproverEndedAt` vẫn trả mốc cũ và không mở T2.

## 6. Required — Không chứng minh đúng phạm vi reason của tác vụ đóng lỗi

**Vị trí**

- `src/modules/licensing/provisioning/revocation-read.repo.ts:311–319`
- `test/integration/licensing/role-right-end-again.integration-spec.ts:309–334`

MUT-17 chỉ chống việc bỏ `reference_id` trong truy vấn **ứng viên**. Truy vấn tìm task đóng lỗi là một nơi độc lập.

**Đột biến**

```diff
- reasons: { some: { source, referenceId, withdrawnAt: null } },
+ reasons: { some: { source, withdrawnAt: null } },
```

Hoặc:

```diff
- reasons: { some: { source, referenceId, withdrawnAt: null } },
+ reasons: { some: { source, referenceId } },
```

VD-25(a) chỉ có reason đúng, còn đứng. VD-25(b) đặt reason sai `reference_id` trên task **sống**, nên không đi vào truy vấn tìm task đóng lỗi. VD-29e và VD-29f mock kết quả repo.

Các fixture này không phát hiện hai đột biến trên.

**Kịch bản:** Task `DEPARTURE` đã đóng lỗi có reason `ROLE_ENDED` trỏ hàng khác hoặc reason đã rút. Query sai coi task đó là lần thất bại tương ứng của hàng hiện tại, ngăn mở thu hồi hợp lệ.

**Đề xuất sửa:** Thêm đối chứng VD-25(a) với reason sai `reference_id`, và reason đã rút nếu dữ liệu hợp lệ theo ràng buộc DB. Kiểm tra cả kết quả repo lẫn task mới sau sweep.

## 7. Required — VD-29d chưa chứng minh việc đang giữ vai là nguyên nhân ngăn mở lại

**Vị trí**

- `test/integration/licensing/role-right-end-again.integration-spec.ts:129–139,189–198`
- `src/modules/licensing/role-right/role-right-end.service.ts:43–46`

VD-29d tái bổ nhiệm A, đóng lỗi T1 rồi gọi `expectNoChangeOnSweep`.

Helper bắt buộc:

```ts
expect(revokedAt).toBeLessThan(closedAt);
```

Với dữ liệu này, kể cả khi code đi nhầm qua bước kiểm tra người đang giữ vai, cổng vẫn trả `existing` nhờ `closedAt > revokedAt`.

VD-20 và unit hiện có bắt được việc bỏ kiểm vai hoàn toàn. Tuy nhiên chúng không bao phủ trường hợp sai riêng trên đường mở lại sau thất bại.

**Đột biến có thể sống:** Cho phép bỏ qua điều kiện đang giữ vai chỉ khi assignment đã có lịch sử `CLOSED_FAILED`. VD-20 không có lịch sử đó. VD-29d vẫn bị cổng thời gian chặn.

**Đề xuất sửa:** Tạo lịch T1 đóng lỗi → A thôi vai lần hai → A được cấp lại vai trước sweep. Lúc này `revokedAt >= closedAt` nhưng A đang giữ vai. Chỉ bước kiểm vai mới ngăn được T2.

## 8. Minor — Thiếu kiểm tra chiều loại ứng viên khi reason đúng và còn đứng

**Vị trí**

- `src/modules/licensing/assignment/assignment.repo.ts:167–173`
- `test/integration/licensing/role-right-end-again.integration-spec.ts:318–334`
- `test/integration/licensing/role-right.integration-spec.ts:635–650`

**Đột biến:** Xóa toàn bộ `AND NOT EXISTS (...)` trong `openRoleRights`.

VD-25(a) và (b) vẫn trả ứng viên như kỳ vọng. VD-19 và VD-29 quét lần hai vẫn không tạo thêm task vì `RevocationOpeningQuery.lock:35–37` nhận ra reason trùng.

Kết quả nghiệp vụ cuối giống nhau, nhưng job sẽ khóa employee, account, subscription, assignment và task của mọi ghế đã được xử lý ở mỗi lượt quét.

**Đề xuất sửa:** Ngay sau VD-25(b) và sau khi tạo T2 trong VD-29, assert trực tiếp `openRoleRights` không còn trả assignment đó.

## 9. Minor — Hợp đồng tài liệu của `noReopenAfterFailure` mâu thuẫn với hành vi mới

**Vị trí**

- `src/modules/licensing/README.md:17–19,224–227`
- `src/modules/licensing/public/licensing.types.ts:386–389`

README phần Public API vẫn tuyên bố `noReopenAfterFailure: true` ngăn mở mới khi có `CLOSED_FAILED` cùng `(source, referenceId)`. Phần job mới và implementation cho phép ngoại lệ theo cutoff.

Ngoài ra, `reopenFailedClosedUntil` là trường dùng chung cho mọi nguồn. `RevocationOpeningQuery.lock:38–42` không giới hạn trường này cho `ROLE_ENDED`.

Hiện `TRANSFER` tự động truyền `noReopenAfterFailure: true` tại `transfer-revocation.service.ts:171–182`, nhưng không truyền cutoff. `TIME_LIMITED_EXPIRY`, `DEPARTURE`, `GHOST_SEAT` cũng không truyền cutoff. Tôi không tìm thấy thay đổi hành vi trực tiếp của các caller hiện tại.

Rủi ro là caller tương lai truyền cutoff cho nguồn khác và vô tình vô hiệu hóa quy tắc chống mở lại.

**Đề xuất sửa:** Đồng bộ mô tả public contract và ghi rõ phạm vi sử dụng cutoff. Bổ sung unit cho `TRANSFER` với `closedAt` thật, thay vì mock chỉ có `{ id }`. Nếu muốn giới hạn cutoff theo nguồn ở runtime, cần điều phối chốt trước.

## 10. Minor — Timer không được cô lập trong chính integration suite mới

**Vị trí**

- `test/integration/licensing/role-right-end-again.integration-spec.ts:21–29`
- `test/support/provisioning-harness.ts:80–88`
- `test/support/http-test-app.ts:73–89`
- `src/modules/licensing/role-right/role-right-end.job.ts:18–34`

`SWEEPER_OVERRIDES` được thêm trong `flow-template.ts:65`, nhưng suite mới gọi `h.start()` mà không sử dụng override đó.

`createHttpTestApp` khởi động Nest application thật. Nếu suite chạy quá năm phút, timer có thể tự quét giữa hai request hoặc trước assertion quyết định. `unref()` không ngăn callback chạy khi HTTP server vẫn giữ event loop.

Khi đó VD-29 có thể thấy T2 do timer tạo trước khi test gọi `sweep()`, hoặc timer can thiệp vào quá trình dựng fixture.

**Đề xuất sửa:** Override `RoleRightEndSweeper` trong harness của suite này. Kiểm tra lifecycle timer bằng test độc lập.

## 11. Minor — Job có thể được khởi động ngoài tiến trình API

**Vị trí**

- `src/modules/licensing/licensing.module.ts:323–324`
- `src/modules/licensing/role-right/role-right-end.job.ts:18–20`
- `src/cli/record-super-admin-event/record-super-admin-event-cli.module.ts:14`
- `src/modules/optimization/optimization.module.ts:73`
- `src/cli/run-command.ts:112–124`

Đường API thật đi qua `src/main.ts:13–20` → `src/app/app.module.ts:52` → `LicensingModule`. Không tìm thấy lỗi thiếu đăng ký provider.

Điểm hở là `RoleRightEndSweeper` đăng ký trực tiếp trong `LicensingModule`, không kiểm tra loại tiến trình. CLI `record-super-admin-event` import `OptimizationModule`, kéo theo `LicensingModule`. Nest application context của CLI cũng chạy bootstrap hook.

Nếu CLI tồn tại lâu hơn năm phút, nó có thể mở thu hồi ngoài nghiệp vụ operator đang thực hiện. Comment tại `role-right-end.job.ts:5` dựa vào giả định tiến trình sẽ kết thúc sớm.

**Đề xuất sửa:** Đưa đăng ký scheduler vào graph riêng của API hoặc dùng cơ chế phân biệt tiến trình hiện có. Ghi GAP vì thay đổi này vượt allowlist.

---

### Hai nghi vấn chưa đủ bằng chứng để kết luận là lỗi

**`NULL` và hai mốc bằng nhau.** PostgreSQL sắp `NULL` trước khi dùng `DESC`, nhưng migration `20261024030100_requests_withdrawal/migration.sql:138–144` bắt buộc `closed_at IS NOT NULL` với `CLOSED_FAILED`. Các migration `20261029100400_provisioning_open_grant_task:21–31` và `20261231005010_licensing_task_cancelled_by_system:25–38` giữ nhánh này. Không có kịch bản dữ liệu hợp lệ để kết luận `NULL` đang che lần đóng mới nhất. Trường hợp bằng nhau phải mở theo §17 và đã có VD-29e phân biệt `<=` với `<`.

**Chạy sang năm 2027.** Không tìm thấy đường khiến riêng việc đổi năm làm VD-29 hoặc VD-29h gãy. `pretendBusinessToday` thay ngày tại `OrganizationContextService.businessToday`, còn hai timestamp HTTP được so tương đối với nhau. Rủi ro thực tế nằm ở đồng hồ hệ thống không đơn điệu, assertion `<` nghiêm ngặt trên request nối tiếp và timer thật chưa được cô lập.

**Giới hạn kiểm chứng:** Chỉ đọc Git tại SHA `6fd242ccd`. Không chạy test, không thực thi mutation, không sửa tệp. Các đột biến sống nêu trên là kết luận từ phân tích tĩnh, chưa phải kết quả chạy mutation thực nghiệm.
