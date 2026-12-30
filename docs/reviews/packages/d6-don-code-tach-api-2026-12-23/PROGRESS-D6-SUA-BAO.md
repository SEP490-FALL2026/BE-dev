# Tiến độ sửa Bảo R1 · Đợt 6

Nền đợt 1 là `origin/int/d6-dev` tại `af4d96d4d`. Nền đợt 2 là `origin/int/d6` tại `8a47609b4`. Backend CI được chạy bằng `workflow_dispatch` trên hai nhánh sửa. Kết quả theo SHA có trong [lịch sử CI đợt 1](https://github.com/SEP490-FALL2026/BE-dev/actions/workflows/ci.yml?query=branch%3Afix%2Fd6-bao-r1) và [lịch sử CI đợt 2](https://github.com/SEP490-FALL2026/BE-dev/actions/workflows/ci.yml?query=branch%3Afix%2Fd6-bao-r1-api).

| Mục | Thay đổi và test |
| --- | --- |
| 1 | Giữ đường đi qua quyền cấp gốc bị thay trong cùng ngày khi có quyền nối tiếp `RENEWAL_CARRY` liền ngày. VD-S1a–d đọc đúng ngày cấp, cam kết 620.000 đ, hai lát tháng, màn chi phí và khoản trả 480.000 đ. |
| 2 | Trả bù theo ngày kết thúc đã ghi trong sự kiện hoàn tất thu hồi. VD-S2 và VD-F9 giữ 3.226 đ ở cả hai thứ tự. Dữ liệu cũ thiếu sự kiện dùng ngày đã ghi trên quyền như trước. |
| 3 | Xem trước dùng phép tính của `GroupSeatReleaseService` với cổng đọc cam kết không khóa. VD-S3 đối chiếu bốn lượt với lệnh thật, gồm 900.000 đ của năm sau. |
| 4 | Dùng ngày cuối của quyền nối tiếp liền kỳ cho dự báo quyền theo vai. VD-S4 đọc 3.500.000 đ ngày 10/06. |
| 5a | VD-S5a kiểm `409` và không ghi dữ liệu khi đã thôi vai. VD-S5b kiểm Request lịch sử đã duyệt thất bại và trả cam kết nếu người giữ quyền thôi vai trước lúc áp. VD-S5c kiểm `422 REQUEST_PARTY.INELIGIBLE` khi người giữ quyền vẫn là Spending Approver. |
| 5b | Bỏ người có thu hồi hoàn tất hoặc dòng đã hủy khỏi `lateGrantCarries` đã lưu. VD-S5d giữ dòng của người còn lại và hai bản ghi bất biến. |
| 5c | Ca F9 và F14 nằm trong các tệp test bên dưới. Hai bài test khóa dùng các phiên PostgreSQL thực. |
| 5d | GAP-B1 ghi nhận giới hạn 60 ngày của lượt quét. |
| 5e | VD-G5g ở `revocation-future-carry.integration-spec.ts`. Các mã còn lại và kết quả đột biến được đối chiếu bên dưới. |
| 6 | VD-20b, VD-20c (hai vế) và VD-20d qua route `cancellations`. Tập VD-20 có bảy ca xanh trên PostgreSQL cục bộ. |
| 7 | Chính sách MF4 đồng bộ từ repo Docs. Xóa báo cáo FLOWS v4, cập nhật quy trình, chú thích, và kiểm lỗi sai route khi thiếu tệp. Xem `PROGRESS-D6-D.md`. |

## Kiểm tra `cancelled_at`

| Câu đọc | Cùng lỗi với VD-S1 | Kết quả |
| --- | --- | --- |
| `open-grant-task.repo.ts` → `heldSeatsOfRequests` | Có | Đi qua gốc rỗng ngày nếu cạnh là `RENEWAL_CARRY` cùng người, cùng gói và liền ngày. Chọn đuôi sống. |
| `assignment-request-term.repo.ts` → `ofRequests` | Có | Dùng cùng điều kiện nối. Đọc `granted_on` của gốc và hạn ghi trên đuôi. |
| `open-grant-task.repo.ts` → `k1AnnualHolderTimeline` | Không trong luồng VD-S1 | Quyền K1 cá nhân 12 tháng phục vụ hóa đơn và không có thuê bao để thực hiện `AssignmentCarryRepo.carry`. |
| `open-grant-task.repo.ts` → `queryK1ChainDetailRows` (gốc qua GRANT, gốc chỉ định và đi xuống) | Không trong luồng VD-S1 | Dùng cho định danh chuỗi và khóa Tier 0 của K1 năm. Giữ bộ lọc hiện có. |
| `open-grant-task.repo.ts` → `listK1AnnualPaidSeatsOn` (gốc và đi xuống) | Không trong luồng VD-S1 | Lọc `personal_commitment_months = 12` và quyền đã kết thúc để xét tiền trả trước của K1 cá nhân. |
| `assignment-chain.repo.ts` → `renewalChainBackOf`, `renewalCarryChainsOf`, `liveSuccessorOf`, `forwardSubscriptionsHeldFrom`, `hasLiveSuccessor` | Khác đầu vào | Xuất phát từ mã quyền, ảnh chụp của tác vụ thu hồi hoặc kiểm tra chuyển tiếp. Những phép đọc này không chọn gốc từ GRANT theo Request để lập cam kết. |
| `revocation-read.repo.ts`, `expiry-*.repo.ts`, `assignment.repo.ts`, `subscription-renewal-seat.repo.ts`, `assignment-carry.repo.ts` | Không | Các phép đọc xét quyền hiện sống theo quyền, người hoặc thuê bao, hoặc là phần ghi hủy. Quyền bị thay không được đếm thành quyền sống thứ hai. |

## Các ví dụ phải kiểm

| Mã | Tệp hoặc trạng thái |
| --- | --- |
| VD-F9, VD-F9b, VD-S2 | `revocation-future-carry.integration-spec.ts` |
| VD-F9c, VD-F9d | `year-start-commitments-kept.integration-spec.ts` |
| VD-F9e | `year-start-in-place-switch.integration-spec.ts`. Phiên giữ khóa R1 lấy được R2 trong lúc catch-up đang đợi R1. |
| VD-F14d, VD-F14e, VD-F14f, VD-F14g, VD-F14i, VD-F14l, VD-F14m, VD-F14n, VD-F14o, VD-F14r, VD-F14s, VD-F14t, VD-F14u, VD-F14z, VD-F14z2, VD-F14z3 | `year-start-commitments-kept.integration-spec.ts` |
| VD-F14p, VD-F14v, VD-S3 | `year-start-commitments-releases.integration-spec.ts` |
| VD-F14h | `settled-next-year.service.spec.ts` kiểm hai dòng duyệt qua dịch vụ quyết toán. |
| VD-F14k | `renewal-boundary-month.integration-spec.ts` |
| VD-F14q | `settled-next-year.service.spec.ts` |
| VD-F4b | `budget-commitments.http-spec.ts` |
| VD-F10 | `budget-pool-transfer.integration-spec.ts` |
| VD-G8c | `renewal-with-open-revocation.integration-spec.ts` |
| VD-9b | `provisioning-revocation-complete.integration-spec.ts` |
| VD-12c | `purchase-invoice-seat-purchase-recorder.integration-spec.ts` |
| VD-14c | `subscription-declaration-parity.integration-spec.ts` |
| VD-21 | Hai ca số ghế 0 trong `subscription-renewals.http-spec.ts` |
| VD-23 | Hai ca trong `redis-client.factory.spec.ts` |
| VD-28 | `department-software-proposals.http-spec.ts` kiểm đúng hai ví dụ và parse ví dụ NEW_APPLICATION bằng schema của route. |
| VD-25 | Đối chiếu tệp `test/integration/installation/seed-rerun.integration-spec.ts` trong lượt Backend nightly trùng SHA của bản gộp đợt 1 và 2 vào `int/d6`. [Lịch sử Backend nightly của int/d6](https://github.com/SEP490-FALL2026/BE-dev/actions/workflows/nightly.yml?query=branch%3Aint%2Fd6). |

## GAP

| Mã | Mục và tệp | Quan sát và quyết định |
| --- | --- | --- |
| GAP-B1 | 5d · `sweepAdjustmentOf`, `candidateNotices` | Phép tính cho phép xét kỳ tháng đã qua, nhưng chỉ trong 60 ngày. Kỳ hết 31/05 không tạo kỳ nối tiếp qua bốn lượt ngày 01/09. Giữ hành vi hiện có và ghi nhận giới hạn bằng test. |
| GAP-B2 | 5a · `renewal-seat-facts.service.ts` | Người giao việc chốt giữ D-S21. Cập nhật kỳ vọng VD-S5c từ 201 sang 422 và kiểm qua API với quyền theo vai đang mở. |
| GAP-B3 | 7 · `usage-rules-seat.service.ts` | Người giao việc chốt giữ phép đọc dữ liệu mới sau khi khóa từng người. Lệnh đọc truyền `employeeIds: [seat.employeeId]`. `usage-rules-seat.service.spec.ts` kiểm thứ tự lấy khóa, đọc dữ liệu mới rồi ghi kết quả. |

## Kiểm tra đột biến

| Mã | Test | Dòng sai số hoặc mã lỗi |
| --- | --- | --- |
| MUT-F2b | VD-F2b | Đọc phân bổ 1 lần khi tháng chưa chốt, kỳ vọng 0 lần. |
| MUT-F4 | VD-F4 | Danh sách có 2 dòng có thể trả, kỳ vọng 1 dòng. |
| MUT-F6 | VD-F6 | Dòng phòng có 5 ghế, kỳ vọng 2. |
| MUT-F6b | VD-F6 | `seatsIdle` thành 3, kỳ vọng 0. |
| MUT-F8 (rơi số quyền theo vai) | VD-F8 | Dòng quyền theo vai thành `0` thay cho `500000`. |
| MUT-F8 (ba cột trong trigger, từng cột) | VD-F8 | Từng lệnh sửa cột quyền theo vai, chưa phân bổ hoặc khẩn cấp thành công khi bỏ bảo vệ tương ứng. Test yêu cầu cả ba lệnh bị từ chối. |
| MUT-F9 (bỏ thu hồi) | VD-F9 | Còn giữ `100000` thay vì `3226`. |
| MUT-F9 (bỏ điều chuyển) | VD-F9d | Phòng cũ còn giữ `600000`, kỳ vọng `0`. |
| MUT-F9 (khóa từng nhóm) | VD-F9e | PostgreSQL báo `deadlock detected` khi phiên giữ R1 lấy tiếp R2. |
| MUT-F9b | VD-F9b | `reference` bắt đầu bằng `changedRevocationTask:` thay cho `revocationTask:`. |
| MUT-F10 | VD-F10 | Dòng quyết định ghi `SPENDING_APPROVER`, kỳ vọng `FINANCE`. |
| MUT-F10b | VD-F10b | Migration báo sửa 0, thiếu audit 2. Kỳ vọng sửa 1 và thiếu audit 1. |
| MUT-F14 (bỏ số tháng đã dùng) | VD-F14 | `lateGrantCarries` hiện `600000` cho 2 tháng tăng thêm. Kỳ vọng `300000` cho 1 tháng. |
| MUT-F14 (bỏ giới hạn theo hạn quyền) | VD-F14b | Giữ 2 tháng thay vì 1 tháng. |
| MUT-F14 (tính tháng đã dùng cho ghế chưa cấp) | VD-F14c | Giữ `600000`, kỳ vọng `900000`. |
| MUT-F14 (dùng giá 01/01) | VD-F14e, VD-F14l | VD-F14e giữ `350000`, kỳ vọng `300000`; tháng lẻ của VD-F14l vẫn là `0`. |
| MUT-F14b (dùng tổng tháng của nhóm cho từng người) | VD-F14h | A được tính 3 tháng, kỳ vọng 1. |
| MUT-F14b (bỏ ngày hết hợp đồng khi chưa cấp) | VD-F14i | Giữ `900000`, kỳ vọng `300000`. |
| MUT-F14b (tính trước 01/01 cho ghế chưa cấp) | VD-F14i | Bản xem trước ngày 20/12 hiện `900000`, kỳ vọng `300000`. |
| MUT-F14b (tính Request dùng đến cuối năm) | VD-F14g | Bộ tính quyết toán nhận Request tháng 12 và trả về một bản dự tính 0 tháng. Kỳ vọng không có bản dự tính. |
| MUT-F14c (tháng ranh giới) | VD-F14k | Tính tiếp từ `2027-03-01`, kỳ vọng `2027-02-01`. |
| MUT-F14c (màn chi phí) | VD-F14 | Màn chi phí hiện `600000` năm cũ và `300000` năm sau. Kỳ vọng lần lượt `300000` và `600000`. |
| MUT-F14c (cộng vào tổng) | VD-F14 | Tổng thành `900000`, kỳ vọng `600000`. |
| MUT-F14d (bỏ giới hạn tháng của từng người) | VD-F14o | Tháng 2 của A bị trả `300000`, kỳ vọng `0`. |
| MUT-F14d (bỏ tiền năm sau khi rút người) | VD-F14p / VD-S3 | Khoản năm sau trả `0`, kỳ vọng `900000`. |
| MUT-F14d (trộn cách tính) | VD-F14q | Một dòng vẫn được quyết toán, kỳ vọng toàn bộ Request quay về phép tính cũ. |
| MUT-F14e (tái tính thay vì dùng số đã giữ) | VD-F14r | Hai lát tháng của B bị trả `300000` mỗi tháng sau khi kéo dài hợp đồng của A. Kỳ vọng `0`. |
| MUT-F14e (coi thiếu dòng năm sau là thiếu dữ kiện) | VD-F14h | Không ra số tháng cho A, kỳ vọng 1 tháng. |
| MUT-F14f (đọc trước khóa) | VD-F14v | Hai lát tháng của người còn lại bị trả `300000` mỗi tháng, kỳ vọng `0`. |
| MUT-F14f (dựng hạn từ kỳ đã định giá) | VD-F14u | Không tạo cam kết cho ghế chưa cấp; kỳ vọng `900000` cho tháng 1–3. |
| MUT-F14f (gửi khoản năm cũ đã trả) | VD-F14p | Khi gửi lại khoản năm duyệt đã trả hết, tiền năm sau được trả `0`, kỳ vọng `900000`. |
| MUT-F14g (đếm K1 theo tháng lịch) | VD-F14z2 | Mốc đã trả 09/01 làm phép đếm theo tháng lịch ra 1 tháng. Theo kỳ tính từ ngày cấp 10/12, kỳ vọng 0. |
| MUT-F14g (bỏ trả năm duyệt) | VD-F14x | Khoản đã trả của năm duyệt là `0`, kỳ vọng `1000000`. |
| MUT-F14g (giới hạn thu hồi theo số tháng) | VD-F14z | Trả `193548` và còn `1306452`, kỳ vọng trả `693548` và còn `806452`. |
| MUT-F14g (bỏ hóa đơn đã ký) | VD-F14z3 | Khoản giữ thành `1500000`, kỳ vọng `1000000`. |
| MUT-1b | VD-8b | Mã trả về là `REVOCATION.COMPLETION_NOT_ALLOWED`. Kỳ vọng `PROVISIONING.COMPLETION_ROUTE_MISMATCH`. |
| MUT-2b | VD-8c | Sai route được xét trước ngày hẹn nên trả 422 thay cho 409. |
| MUT-6c | VD-14b | Giá tháng thành `0` thay cho `null`. |
| MUT-6d | VD-14c | Thiếu mức tối thiểu `5` ở bản ghi thuê bao. |
| MUT-6e | VD-14d | Dòng thiếu số ghế trả 201 thay cho 422. |
| MUT-7b | VD-20b | Hủy ngầm chỉ có một dòng, trả 422 thay cho 201. |
| MUT-7c | VD-20c | Còn nhu cầu thật nhưng trả 422 thay cho 409. |
| MUT-7d | VD-20e | Hủy được với 201 dù còn người chờ cấp, kỳ vọng 409. |
| MUT-7e | VD-20f | Ghế khẩn cấp bị tính thành nhu cầu nên trả 409 thay cho 201. |
| Kiểm hạn chót của mục 6 | VD-20d | Khi tắt kiểm tra mức tối thiểu sau hạn, route trả 409 thay cho 422 `SUBSCRIPTION_RENEWAL.REDUCTION_AFTER_DEADLINE`. |

Mỗi đột biến được áp riêng và mã sản phẩm được khôi phục sau khi chạy. VD-F14k dùng ngân sách năm tiếp theo và VD-F10 dùng mức dự phòng độc lập với thứ tự chạy. D30-1 đổi kỳ vọng cũ của #128(c) từ 201 sang 409 `RENEWAL_REQUEST.ASSIGNMENT_NOT_RENEWABLE` với lý do `ROLE_RIGHT_ENDED` cho người đã thôi vai trước lượt quét.
