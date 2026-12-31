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

---

## Sửa lượt hai (R2)

Nền R2: `int/d6-dev` tại `f93655835` (CI `52916391985`, nightly `52916388258`); `int/d6` tại `53900c9be` (CI `52925749030`, nightly `52925753309`; mốc trước `e0a3368d0`). Kết quả review R2 (`REVIEW-BAO-SUA-R2-2026-12-31.md`): mã đạt, 18 đột biến (16 đỏ, 2 tương đương).

### Bảng việc R2 ⟹ test

| Mục | Commit | Thay đổi chính | Tệp và ca test |
| --- | --- | --- | --- |
| 1 | `aa09da4ed` | Lọc `lateGrantCarriesOf` chỉ giữ trạng thái dòng đang giữ cam kết (`null`, `APPROVED`, `EXECUTING`, `AWAITING_IT_CLOSE`, `COMPLETED`) và loại người có quyền đã thu hồi xong, điều chuyển hiệu lực hoặc đổi gói tại chỗ dọc chuỗi `predecessor_id`. | Unit `year-start-carried-over.service.spec.ts` (7 trạng thái dòng); `year-start-late-grant-carries.integration-spec.ts` (`VD-R1a`, `VD-R1b`, `VD-R1d`); `year-start-in-place-switch.integration-spec.ts` (`VD-R1c`); `year-start-late-subscription-renewal.integration-spec.ts` (`VD-R1e`). |
| 2 | `66f840360` | Bỏ trần `RENEWAL_DAY_LOOKBACK_DAYS` (60 ngày) chỉ cho thuê bao `MONTHLY` có `autoRenew` (mỗi lượt bắt kịp một kỳ); giữ 60 ngày cho thuê bao năm và thuê bao không tự gia hạn; bỏ ca `GAP-B1` cũ trên thuê bao trống. | Unit `renewal-adjustment-alerts.policy.spec.ts` (thuê bao năm và thuê bao tháng không tự gia hạn tại ngày 60/61); `subscription-renewal-catch-up.integration-spec.ts` (`VD-R2a`, `VD-R2b`, `VD-R2c`, `VD-R2d`, kèm kiểm số thông báo mỗi kỳ). |
| 3 | `f2333f4fc` | Mã `checkLineProposal` / `checkLineCancellation` vốn đúng; thêm ca kiểm hủy trễ hạn khi có người nhận ghế sau hạn chót. | `emergency-seat-cancel.integration-spec.ts` (`VD-R3`). |
| 4 | `40c18f99f` | Thêm test giữ điều kiện `source = 'RENEWAL_CARRY'` và `cancelled_at IS NULL` ở bước chọn đuôi (`renewal-carry-chain.repo.ts`, `open-grant-task.repo.ts`); điều kiện _liền ngày_ là tương đương (`GAP-B4`). | `renewal-boundary-month.integration-spec.ts` (`keeps the original grant term when a separate Request extends the right`); `revocation-future-carry.integration-spec.ts` (`discards a future carry cancelled by revocation when reading the tail of that right`). |
| 5 | `825cdd940` | Đồng bộ sáu tệp chính sách `pol-mf1`, `pol-mf2`, `pol-mf4`, `pol-mf5`, `pol-saas`, `pol-usage` từ `Docs` 1.10 (`19ab5286`); giữ `4.7-04` là `PERSON`; `git grep "chưa code" -- src/modules/policies` rỗng. | Đối chiếu 178/178 đoạn của tám tệp với nguồn `Docs` `19ab5286`; unit `initial-policies.policy.spec.ts`. |
| 6 | `b088bbd61` | Sửa `VD-F4b` kiểm đúng một dòng; `VD-21` trả câu hướng dẫn sang route hủy theo ngôn ngữ qua `ApiException.localizedMessage` (`GAP-B5`); cập nhật `FE-HANDOFF.md` (`ROLE_RIGHT_ENDED`, `D30-13`) và `docs/guides/quy-trinh-code-ai.md`; sửa chính tả `beneficiary's` và chú thích `catalog.api.ts`. | `budget-commitment-list.integration-spec.ts` (`VD-F4b`); `subscription-renewals.http-spec.ts` (`VD-21` — hai ca `proposedQuantity` và `lines`, cả `vi` và `en`). |

Kỳ vọng cũ đổi trong R2: bỏ ca `GAP-B1` (thuê bao trống) thay bằng `VD-R2a` → `VD-R2d` theo `D30-12`; tách hai ca `VD-21` khỏi bảng 422 chung để kiểm thông điệp hai ngôn ngữ và `details.issues`; ghim ngày ở bốn bộ test (`budget-review-explanation`, `commitment-release-ledger-rule`, `transfer-grace-sweep-ledger`, `year-start-commitments`) trong `41926835c` và `c989bac75` để không đỏ ngày 31/12.

### Đột biến R2 kèm dòng đỏ thật

Mỗi đột biến được áp riêng trên `fix/d6-bao-don-cuoi` (nền `53900c9be`), chạy test thật trên PostgreSQL 17 cục bộ (hoặc Jest unit/HTTP) rồi khôi phục tệp gốc ngay sau đó.

| # | Đột biến và vị trí | Test | Kết quả và dòng đỏ thật |
| --- | --- | --- | --- |
| 1 | Bỏ điều kiện điều chuyển (`assignment-request-term.repo.ts:43`) | `VD-R1b` (`year-start-late-grant-carries.integration-spec.ts`) | Đỏ: kỳ vọng `[]`, nhận 1 phần tử `{ amount: "300000", extraMonths: 1, grantedOn: "2026-12-10" }`. |
| 2 | Bỏ đổi gói tại chỗ (`assignment-request-term.repo.ts:46`) | `VD-R1c` (`year-start-in-place-switch.integration-spec.ts`) | Đỏ: kỳ vọng `[]`, nhận 1 phần tử `{ amount: "300000", extraMonths: 1, grantedOn: "2026-12-10" }`. |
| 3 | Bỏ đi theo chuỗi khi tìm thu hồi (`assignment-request-term.repo.ts:35-39`) | `VD-R1e` (`year-start-late-subscription-renewal.integration-spec.ts`) | Đỏ: kỳ vọng `[]`, nhận 1 phần tử `{ amount: "300000", extraMonths: 1, grantedOn: "2026-12-10" }`. |
| 4 | Bỏ điều kiện thu hồi xong (`assignment-request-term.repo.ts:44-45`) | `VD-R1e` (`year-start-late-subscription-renewal.integration-spec.ts`) | Đỏ: kỳ vọng `[]`, nhận 1 phần tử `{ amount: "300000", extraMonths: 1, grantedOn: "2026-12-10" }`. |
| 5 | Giữ cả dòng `FAILED` (`year-start-carried-over.service.ts:27-33`) | `VD-R1a` (`year-start-late-grant-carries.integration-spec.ts`) | Đỏ: nhận thêm dòng của người đóng tác vụ thất bại `{ amount: "600000", extraMonths: 2, grantedOn: null }`. |
| 6 | Giữ cả dòng `CANCELLED` (`year-start-carried-over.service.ts:27-33`) | `VD-R1d` (`year-start-late-grant-carries.integration-spec.ts`) | Đỏ: `extra.map(employeeId)` nhận thêm `employeeId` của dòng đã hủy, kỳ vọng chỉ còn `[group[1].employeeId]`. |
| 7 | Bỏ lọc `effectiveOn <= today` (`year-start-carried-over.service.ts:148`) | — | **Tương đương** (`GAP-B6`): `YearStartTransfersListener.appliedFrom` chỉ trả điều chuyển `status = 'EFFECTIVE'`. |
| 8 | Trả lại hạn 60 ngày cho thuê bao tháng (`renewal-adjustment-alerts.policy.ts:21`) | `VD-R2a` (`subscription-renewal-catch-up.integration-spec.ts`) | Đỏ: `expect(periods).toHaveLength(1)` nhận độ dài `0` (`[]`). |
| 9 | Bỏ hạn cho cả thuê bao năm (`renewal-adjustment-alerts.policy.ts:21`) | `VD-R2d` (`subscription-renewal-catch-up.integration-spec.ts`) | Đỏ: `successorsOf(subscriptionId)` kỳ vọng `[]`, nhận 1 kỳ mới `2026-06-01` → `2027-05-31`. |
| 10 | Bỏ hạn cho thuê bao tháng không tự gia hạn (`renewal-adjustment-alerts.policy.ts:21`) | Unit `renewal-adjustment-alerts.policy.spec.ts:137` | Đỏ: `due(endsOnItsDate, '2027-01-20', { autoRenew: false })` kỳ vọng `[]`, nhận `["EXPIRY_MARKED"]`. |
| 11 | Bỏ điều kiện hủy sau hạn chót (`renewal-record.service.ts:235`) | `VD-R3` (`emergency-seat-cancel.integration-spec.ts`) | Đỏ: `codeOf(response)` nhận `"SUBSCRIPTION_RENEWAL.EXCESS_NOT_REVOKED"`, kỳ vọng `"SUBSCRIPTION_RENEWAL.CANCEL_NOT_ALLOWED"`. |
| 12 | Chuỗi: bỏ _liền ngày_ (`renewal-carry-chain.repo.ts:5`) | — | **Tương đương** (`GAP-B4`): `AssignmentCarryRepo.carry` là nơi ghi duy nhất, luôn đặt `valid_from` mới bằng `valid_until` cũ. |
| 13 | Chuỗi: bỏ `source = 'RENEWAL_CARRY'` (`renewal-carry-chain.repo.ts:5`) | `renewal-boundary-month.integration-spec.ts:310` | Đỏ: `expectedEndDate` nhận `"2027-04-15"`, kỳ vọng `"2027-01-15"`. |
| 14 | Đuôi chuỗi: bỏ `cancelled_at IS NULL` (`renewal-carry-chain.repo.ts:26`) | `revocation-future-carry.integration-spec.ts:340` | Đỏ: `renewalCarryTailDatesOf([successor]).has(successor)` nhận `true`, kỳ vọng `false`. |
| 15 | Đuôi chuỗi: bỏ `cancelled_at IS NULL` (`open-grant-task.repo.ts:229`) | `revocation-future-carry.integration-spec.ts:341` | Đỏ: `listHeldSeatsOfRequests(roots, today)` kỳ vọng `[]`, nhận 1 bản ghi quyền đã hủy. |
| 16 | Bộ lọc lỗi bỏ câu riêng (`http-exception.filter.ts:106`) | `VD-21` (`subscription-renewals.http-spec.ts`, hai ca) | Đỏ: `error.message` nhận `"Dữ liệu đầu vào không hợp lệ."`, kỳ vọng `"Để hủy thuê bao, dùng POST /subscription-renewals/cancellations."`. |
| 17 | Bỏ chặn 0 ghế (`subscription-renewal.dto.ts:102-105`) | `VD-21` (`subscription-renewals.http-spec.ts`, hai ca) | Đỏ: `expected 422 "Unprocessable Entity", got 500 "Internal Server Error"` (lọt qua DTO vào stand-in). |
| 18 | `releasable=false` lọc như `true` (`commitment.service.ts:471,476`) | `VD-F4b` (`budget-commitment-list.integration-spec.ts`) | Đỏ: danh sách trả về `[]` thay vì 1 dòng cam kết `200000` VND đã trả. |

### GAP R2 và dọn cuối

| Mã | Mục và tệp | Quan sát và quyết định |
| --- | --- | --- |
| GAP-B4 | R2 mục 4 · `renewal-carry-chain.repo.ts:4-7`, `assignment-carry.repo.ts:17-50` | Điều kiện _liền ngày_ (`n.valid_from = a.valid_until`) của chuỗi gia hạn là đột biến **tương đương**: `AssignmentCarryRepo.carry` là nơi ghi duy nhất `source = 'RENEWAL_CARRY'`, luôn gán chung mốc `carryStart` cho `valid_from` của bản ghi mới và `valid_until` của bản ghi trước trong cùng giao dịch. Không thể dựng dữ liệu hợp lệ không liền ngày qua API mà không tắt trigger; giữ điều kiện làm phòng vệ. |
| GAP-B5 | R2 mục 6 · `api.exception.ts`, `zod-validation.pipe.ts`, `http-exception.filter.ts`, `subscription-renewal.dto.ts` | Đề bài yêu cầu `VD-21` giữ 422 `VALIDATION_ERROR` nhưng trả thông điệp hướng dẫn sang `POST /subscription-renewals/cancellations` theo ngôn ngữ, không quy định cơ chế. Chọn cách opt-in qua `ApiException.localizedMessage` và `params.publicMessageVi` trên custom Zod issue: giữ nguyên câu lỗi chung cho mọi lỗi validation khác, không lộ dữ liệu người gửi, chỉ thay bằng câu riêng khi schema chủ động khai báo. |
| GAP-B6 | R2 mục 1 · `year-start-carried-over.service.ts:148`, `year-start-transfers.listener.ts:18-21` | Điều kiện lọc `effectiveOn <= today` ở `lateGrantCarriesOf` là đột biến **tương đương**: nguồn `YearStartTransfersListener.appliedFrom` chỉ trả các điều chuyển `status = 'EFFECTIVE'`, điều chuyển hẹn ngày tương lai chưa ở trạng thái này (ca P7). Giữ lọc làm phòng vệ ở tầng consumer. |
| GAP-B7 | Dọn cuối mục 2 · `pol-gen.types.ts`, `pol-mf1.types.ts`, `pol-mf4.types.ts`, `pol-saas.types.ts` | Tin dọn cuối nêu "chỉ một đoạn của `POL-GEN` khác" và chỉ ghi `pol-gen.types.ts`, nhưng đối chiếu nguyên văn cả 8 tệp với nguồn `Docs` 1.11 (`61777e72`) cho thấy còn 8 đoạn `QĐ-156` khác nằm sau cụm `— _Đối chiếu:_` ở `POL-GEN` (quy định 7, 11, 12), `POL-MF1` (11, 12), `POL-MF4` (11) và `POL-SAAS` (7, 13) — đúng quy ước `QĐ-155` đã áp ở bản 1.10 (`825cdd940`). Đây là vùng thường (văn bản diễn giải, không đổi hành vi hệ thống): chọn đồng bộ đủ cả 4 tệp để đạt điều kiện "So lại cả tám tệp với nguồn: không còn chỗ khác", không để bản 1.11 dở dang. |
| GAP-B8 | Dọn cuối mục 3 · `test/http/licensing/department-software-proposals.http-spec.ts` | Cột _Chỗ_ của mục 3 chỉ ghi `department-software.dto.ts:103`, nhưng cột _Việc_ và _Xong khi_ yêu cầu thêm một test đỏ trước, xanh sau. Thêm 1 ca vào bảng 422 `NEW_APPLICATION` của `department-software-proposals.http-spec.ts` với tên `'가'.repeat(101)` (101 ký tự sau NFC, 202 ký tự sau `searchKey`). |
