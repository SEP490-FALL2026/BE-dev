**Chưa giao coder.** SPEC và PLAN D6-G 0.7 còn hai điểm Critical: thứ tự ghi của G3 bị trigger chặn ở VD-G5f, và P3a có thể bỏ qua tác vụ đang chặn gia hạn. Tôi đối chiếu với `src/`, `prisma/`, `test/` tại `origin/dev` cục bộ `f40d30661`.

## Xác nhận các báo cáo trước

- **Báo cáo 02.** Đã khép ở mức tài liệu: D-01–D-04, D-06, C-01, C-03–C-10, I-01–I-05, I-09 và I-12. Còn vướng D-05, D-07–D-09, C-02, I-06–I-08, I-10 và I-11. Các điểm còn vướng có kịch bản và chữ thay bên dưới.
- **Báo cáo 03.** Đã khép Z-02, V-01, H-01–H-04 và S-01–S-03 theo cách xử lý đã ghi. Z-03 và V-03 còn vướng ở chính ca kiểm. VD-G7e có thêm một lỗi dựng dữ kiện vì mã sắp dòng theo thứ tự lưu trong DB. Sửa audit ở H-03 đã đúng, nhưng chỉ dẫn mới cho `follow` làm lệch mốc của nhánh `PLAIN`.

## Critical

**R-1 · Critical · G3, VD-G5f ca ba.** Dòng `B` đã giảm từ 1 seat về 0 sau khi `B` hết. `takeBack(B)` hủy `S` rồi mở `B` thành `valid_until = NULL`. Trigger chạy ngay sau câu `UPDATE` thứ hai, xét ngày giảm seat và thấy `occupied = 1`, `seats = 0`. PostgreSQL từ chối với `23514`, `license_assignments_seat_capacity` trước khi `takeBack(A)` có thể hủy `B`. Nếu chèn bút toán sau khi đã đóng dòng, fixture còn có thể đỏ sớm hơn ở `seat_changes_effective_on_in_service`. Bằng chứng `SPEC-D6-G.md:94,98,231`, `assignment-carry.repo.ts:92–102`, `20261020190100_licensing_assignments/migration.sql:232–239`, `20261231010900_catalog_workspace_emergency_seats/migration.sql:235–274`, `20261203000100_w3_subscription_lines_seat_ledger/migration.sql:330–342`.

**Chữ thay** — “VD-G5f ca ba: ghi bút toán giảm khi dòng còn mở, sau khi `B` đã có ngày hết. Xác nhận dữ kiện ban đầu hợp lệ. Với thứ tự `takeBack` hiện tại, kỳ vọng lỗi `23514 license_assignments_seat_capacity` ngay khi mở lại `B` và toàn bộ giao dịch hoàn tác. G3 ở trạng thái GAP cho tới khi SPEC và PLAN chốt được thứ tự ghi cho kết quả cuối của VD-G5f qua trigger hiện hành.”

**R-2 · Critical · P3a, phân loại tác vụ và thứ tự lọc.** Có hai đường làm gia hạn lọt. Thứ nhất, IT đã nhận tác vụ `REVOKE`, lý do cuối bị rút bởi người khác, tác vụ vẫn `IN_PROGRESS` chờ IT đóng. Mã cũ tính `hasOpenTask = true`. Theo hai cờ mới, `revoking` và `other` đều có thể bằng `false`, nên cả ghi tay lẫn tự gia hạn có thể mang quyền sang. Thứ hai, với `valid_from = expected_end_date = endingBy = startDate`, `carriedPast` loại quyền trước bước kiểm tác vụ. SPEC §3.1 điểm 2 lại yêu cầu quyền bắt đầu từ ngày đầu kỳ và đang thu hồi phải chặn tự gia hạn. Bằng chứng `PLAN-D6-G.md:157,162`, `SPEC-D6-G.md:165–166`, `revocation-withdrawal.service.ts:47–68`, `subscription-renewal-seat.repo.ts:22–25,47–56`, `assignment.policy.ts:118–135`, `20261020190100_licensing_assignments/migration.sql:49–52`.

**Chữ thay** — “Giữ `hasOpenTask` theo tập trạng thái hiện hành. Dùng `revoking` và `other` riêng để chọn quyền bỏ lại. Sau khi tách quyền đủ điều kiện, dùng `hasOpenTask` để kiểm các quyền còn lại. Khi tự gia hạn, giữ quyền có `validFrom >= startDate` và `revoking = true` trong tập kiểm tác vụ kể cả khi `carriedPast` loại nó khỏi tập mang sang. Giữ thứ tự báo thiếu chỗ trước lỗi tác vụ. Thêm hai ca hồi quy cho tác vụ `IN_PROGRESS` đã rút hết lý do và quyền bắt đầu đúng ngày `endingBy`.”

## Required

**R-3 · Required · VD-G5e2, lần gọi lại không thể thành công với dữ kiện hiện tại.** Kết nối thứ hai đặt `S.valid_until` sang một ngày hữu hạn. Lần đầu có thể ra 503 do ảnh khóa đổi. Lần sau `S` không còn đủ điều kiện `CARRIED`. Ở nhánh `PLAIN`, `AssignmentEndService.end` từ chối quyền đã có ngày hết. Bằng chứng `SPEC-D6-G.md:230`, `PLAN-D6-G.md:133–145`, `assignment-end.service.ts:60–67`.

**Chữ thay** — “Sau lần đọc thăm dò, kết nối hai rút ngắn `A.valid_until` về 30/11 và commit, giữ `S` còn mở từ 01/01. Lần đầu nhận 503 và hoàn tác. Lần sau chạy như VD-G5g: hủy `S`, giữ `A`, `endedOn = 05/12`.”

**R-4 · Required · VD-G5b/G5h, một Request cấp trước 05/12 không phủ đủ tới hết 2027.** Grant giới hạn ngày hết trong 12 tháng kể từ ngày cấp. Gắn cả hai cam kết vào Request đó có thể làm test dựng qua luồng thật thiếu tháng 12/2027, hoặc tính tiền theo coverage sai. Bằng chứng `SPEC-D6-G.md:226,233`, `assignment.service.ts:527–541`, `term-limit.ts:19–33`, `seat-release.repo.ts:68–88`, `seat-release.policy.ts:237–258`.

**Chữ thay** — “VD-G5b dựng hai Request. Grant gốc của `A` phủ tháng 12/2026, còn giữ 310.000 đ. Request tiếp tục dùng liên kết `A` qua `access_request_renewals.assignment_id`, phủ 01/01–31/12/2027 và đã giữ 12 tháng × 100.000 đ. Chưa hoàn tất tác vụ tiếp tục dùng để `A → S` vẫn là chuỗi gia hạn thuê bao. VD-G5h thêm bút toán trả do điều chuyển cho cam kết 2026, tham chiếu đúng quyền trong chuỗi. Giữ các số tiền ở cột ‘Thì’.”

**R-5 · Required · VD-G6c ca một, lượt quét chạy trước hạn.** “Như VD-G6” đặt lượt quét vào 07/12. Khi hồ sơ đã hủy, tác vụ mở 05/12 dùng hạn thường 11/12. Repo chỉ lấy `dueOn < today`, nên ngày 07/12 không thể phát thông báo như cột “Thì”. Bằng chứng `SPEC-D6-G.md:236–239`, `ghost-seat-revocation-overdue.repo.ts:9–21`.

**Chữ thay** — “Ca một: mở 05/12, hạn 11/12, ngày 07/12 chưa nhắc. Chạy cả hai lượt vào 14/12, lượt theo tác vụ gửi `REVOCATION_TASK_OVERDUE` đúng một lần. Ca hai: gắn lý do điều chuyển hạn 01/12, kiểm hạn tổng hợp 01/12.”

**R-6 · Required · VD-G7e ca hai, đảo thứ tự payload không tạo hai thứ tự chèn.** `createRenewedLines` sắp theo `created_at, id` của **dòng cũ**, bất kể thứ tự khai trong lệnh ghi. Hai lần gọi song song có thể chỉ kiểm trùng một gói lần nữa. Bằng chứng `SPEC-D6-G.md:243–244`, `subscription-period-lines.service.ts:143–159`, `20261203000100_w3_subscription_lines_seat_ledger/migration.sql:175`.

**Chữ thay** — “Ca song song bắt đầu với hai kỳ cũ đã đóng dòng, chưa kỳ nào có kỳ kế. Ca hai dựng `created_at, id` của các dòng cũ để bên A chèn X rồi Y và bên B chèn Y rồi X. Đặt điểm chờ sau khi mỗi bên chèn dòng đầu, trước dòng thứ hai. Giữ kỳ vọng HTTP hiện tại của VD-G7e.”

**R-7 · Required · VD-G8/G8c, thiếu dữ kiện để job chạy và hồ sơ đóng.** Kỳ có `renewalDate = 01/01` có thể chưa qua mốc quét vào 01/01. Sau khi thu hồi xong, hồ sơ `LEFT` có đủ hai dấu khóa vẫn chưa đóng nếu `blockAnnouncedAt` trống. Bằng chứng `SPEC-D6-G.md:246–248`, `renewal-adjustment-alerts.policy.ts:25–35`, `subscription-renewal-lines.policy.ts:269–273`, `departure-closure.repo.ts:85–96`.

**Chữ thay** — “VD-G8 dựng kỳ trả tháng có `endDate = adjustment.end = 31/12/2026`, `renewalDate = null`, `autoRenew = true`, chưa có renewal case hay deadline event. VD-G8c dùng hồ sơ đã có `blockAnnouncedAt`, (1a), (1b), không giữ khóa hồ sơ ở giao dịch khác. IT nhận tác vụ rồi hoàn tất với chứng cứ hợp lệ. Kiểm số chưa xong trước và sau cùng `closedAt`.”

**R-8 · Required · VD-G8g, hủy tác vụ ghi sai trạng thái quyền vào audit.** Ca (a) hủy tác vụ chờ làm trên quyền đã hết 01/01. Luồng dùng lại ghi cứng `assignmentStillOpen: true`, trái trạng thái quyền trong cột “Thì”. Ở ca (b), người hủy trùng người nhận việc sẽ đi vào nhánh tự hủy tác vụ, nên fixture phải cố định hai người khác nhau. Bằng chứng `SPEC-D6-G.md:171,250`, `offboarding-cancel-takeback.service.ts:74–82`, `revocation-withdrawal.policy.ts:19–24`, `revocation-withdrawal.service.ts:120–131`.

**Chữ thay** — “VD-G8g(a) kiểm audit `PROVISIONING_TASK.CANCELLED.after.assignmentStillOpen = false`, lấy từ trạng thái quyền đọc trong cùng giao dịch. VD-G8g(b) dùng người nhận tác vụ khác người hủy hồ sơ và không còn lý do khác. Kiểm kết quả `IT_ADMIN_TO_CLOSE`.”

**R-9 · Required · G3, `follow.accessUntil` làm lệch ngày thông báo K1 ở nhánh `PLAIN`.** Với K1 rời công ty, `UNTIL_PAID_END` và ngày trả tiền đúng ngày quyền bắt đầu, `planCompletion` đặt `done.endOn` sang hôm sau. Mã hiện hành báo IT theo `paidThroughOn`. PLAN 0.7 truyền `endedOn` cho cả ba nơi, nên thông báo báo muộn một ngày. Bằng chứng `PLAN-D6-G.md:147`, `revocation.policy.ts:154–156,180–198`, `revocation-completion.service.ts:103–113`, `revocation-leaver-alert.service.ts:39–56`.

**Chữ thay** — “Audit và `completedOf` dùng `endedOn` từ kết quả `end`. Nhánh `PLAIN` truyền `done.paidThroughOn ?? done.endOn` cho `follow.accessUntil`. Hai nhánh mới truyền `endedOn` theo SPEC.”

**R-10 · Required · P3a, hai test hiện có vỡ khi làm đúng bảng tệp.** Factory xếp hạng trả `HeldSeat` với `hasOpenTask` và thiếu `openTaskKinds`. Mock tự gia hạn thiếu `leftRevoking`, còn assertion thông báo so khớp nguyên object params. Bằng chứng `PLAN-D6-G.md:157`, `subscription-renewal-ranking.policy.spec.ts:4–17`, `subscription-renewal-auto.service.spec.ts:128–132,228–241`.

**Chữ thay** — “P3a cập nhật factory `HeldSeat` trong `subscription-renewal-ranking.policy.spec.ts`. Cập nhật mock `recordIn` trong `subscription-renewal-auto.service.spec.ts` để trả `leftRevoking` và kiểm `leaveRevoking: true`. Kiểm cả params và nội dung thông báo với số bỏ lại bằng 0 và bằng 1. Số 0 không hiện câu bổ sung.”

**R-11 · Required · VD-G9, #101/#135 thiếu trạng thái đổi giữa hai lần tìm tác vụ.** Nếu dựng sẵn task, `lockLiveRevocation` lần đầu đã lấy khóa task và bỏ qua lần hai. Nếu chỉ chạy hai lượt mở đồng thời từ trạng thái chưa có task, bên thua có thể chỉ chờ khóa kỳ. Một test như vậy dễ ghi “không dựng được” dù chưa chạm vòng chờ được mô tả. Bằng chứng `SPEC-D6-G.md:193,253`, `provisioning-revocation-opening-query.service.ts:29–36`, `provisioning-task.repo.ts:448–459`, `BACKLOG.md:134,167,179`.

**Chữ thay** — “Với #101/#135, dừng lệnh mở A sau lần tìm task trả `null`. Cho kết nối B tạo task rồi commit. Cho A giữ khóa kỳ và quyền. Trên B, mở giao dịch làm task, giữ khóa task rồi chờ khóa kỳ. Cho A chạy lần tìm task thứ hai để quan sát `40P01`. Với #150, ép bàn giao giữ khóa employee phụ trách trước khi chờ kỳ, đồng thời lệnh cấp giữ khóa kỳ trước lúc ghi task tham chiếu employee đó. So mỗi ca với thứ tự tuần tự tương ứng với bên commit trước.”

**Kết luận giao việc:** Chưa giao G3 và P3a. Các VD ở trên cần sửa dữ kiện hoặc chỉ dẫn trước khi dùng làm tiêu chí nghiệm thu.

**Phần chưa kiểm:** PostgreSQL thực, lịch hai kết nối, mutation, CI và mã sau khi 5B vào `dev`. Chưa xác nhận kết quả thực thi của #143 và #128(c), hoặc rà hết tác dụng ngoài DB của các listener trong phạm vi retry.