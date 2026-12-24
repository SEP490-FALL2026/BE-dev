# Phản biện đối kháng: `feat/emergency-seat`, SHA `2b535aa8e` (trọng tâm R2 `b9fd03251..2b535aa8e`)

Skill đã đọc: `code-review-and-quality`. Tôi chỉ đọc mã, **không chạy test hay cơ sở dữ liệu**. "Chắc chắn" nghĩa là suy ra trực tiếp từ mã, chưa tái hiện.

**Kết quả:** không có Critical. Trong phạm vi §5.5, tôi không thấy lỗi Required nào do R2 gây ra.
- **N-01:** ngõ cụt có từ trước gói, nằm đúng luồng hủy nhiều dòng mà R2b vừa mở. Cần điều phối hoặc Owner quyết.
- **N-02 → N-06:** mức Nhỏ.

`SR` = `src/modules/licensing/subscription-renewal`.

---

## N-01. Required về nghiệp vụ, **có từ trước gói**: hủy thuê bao nhiều dòng mà hãng từ chối thì không ghi được

**Vị trí:** `SR/outcome/renewal-outcome.service.ts:242-258` (`assertLineQuantitiesFit`), `SR/outcome/renewal-outcome.policy.ts:36-60`, `SR/record/renewal-record.policy.ts:147-148`. `assertLineQuantitiesFit` trên `origin/dev` giống hệt (dòng 218-234).

**Tình huống:** thuê bao hai dòng `L1` = 3, `L2` = 2, đã thu hồi hết. IT gửi `lines` = 0 / 0, `outcome = VENDOR_REFUSED`, kèm bằng chứng, vì hãng vẫn gia hạn 3 + 2. Mọi dạng gửi đúng thực tế đều bị chặn:

| Cách gửi kỳ kế | Kết quả |
| --- | --- |
| Không có `nextPeriod` | 422 `NEXT_PERIOD_REQUIRED` |
| `nextPeriod.purchasedQuantity = 5` | 422 `LINES_REQUIRED` (hơn một dòng đã có `recorded_quantity`) |
| `nextPeriod.lines` = 3 / 2 | 422 `QUANTITY_INVALID` (so với `recorded_quantity` = 0 / 0) |

`DIFFERENT` bị y hệt. Thuê bao một dòng dạng header thì ghi được (`subscription-renewal-record.integration-spec.ts`, ca V-2).

**Luật liên quan**
- §5.5-C lấy chính ca "hãng từ chối hủy" làm lý do sửa KPI-4, nhưng thuê bao nhiều dòng không tới được ca đó.
- `nextPeriodProblem` (V-2) bắt buộc phải ghi kỳ hãng đã tạo.
- §5.5 không nói tới chỗ này, nên đây **không phải R2 làm sai SPEC**.
- `renewal-outcome.service.spec.ts` (ca W3-21) đang chốt 422 khi số dòng lệch, với lựa chọn `REDUCE` + `DIFFERENT`. Vì vậy `REDUCE` nhiều dòng mà hãng làm khác cũng kẹt. Sửa là đổi hợp đồng API, phải hỏi Owner.

**Test tái hiện:** dùng `monthlyCancellation({ locked: true })`, gửi 0 / 0 với `VENDOR_REFUSED`, `nextPeriod.lines` 3 / 2 có giá. Hiện nhận 422 `QUANTITY_INVALID`.

**Độ chắc:** chắc chắn. Chưa kiểm ca gửi `nextPeriod.lines` toàn 0; nếu lọt thì cũng ghi sai thực tế.

---

## N-02. Nhỏ, **do R2 gây ra**: hủy ở nhánh trễ hạn năm, header và theo dòng lưu số khác nhau

**Vị trí:** `SR/record/renewal-record.service.ts:287-293` và `SR/lines/subscription-renewal-lines.policy.ts:233-234, 250-258`.

**Tình huống:** đúng fixture `prepare(0, null, true)` mà coder đã có. Cam kết năm, hạn chót 24/12, số seat tại hạn chót = 0, ngày 26/12 mua thêm 1 seat và khoảng khẩn cấp chiếm nó. Ngày 27/12 hủy, job chưa khóa mục tiêu:
- Header `CANCEL` ⟹ khóa **0 / 0** (luật mới của R2).
- `lines: [{L1: 0}]` ⟹ nhánh trễ bỏ qua `droppedLinesApplied` ⟹ khóa **1 / 1**.

Trước R2 cả hai dạng đều 1 / 1.

**Luật:** §5.5-C ghi "Chưa khóa ⟹ khóa 0 / 0 ở **cả hai dạng**". §5.5-B lại ghi "Nhánh trễ hạn theo năm không đổi". Đây là ca **đọc được hai nghĩa** mà coder không ghi GAP (PROGRESS R2 ghi "Không phát hiện GAP mới").

**Hệ quả:** nếu hãng từ chối hủy rồi khoảng bị tắt, KPI-4 và nhãn `MISSED_ADJUSTMENT` của kỳ kế lệch một seat tùy dạng gửi. Hiếm, vì phải có số seat tại hạn chót = 0 và job chưa khóa.

**Test:** fixture trên, gửi hai dạng, so `seats_needed` / `target`.

**Độ chắc:** chắc chắn về mã.

---

## N-03. Nhỏ, có từ R1: hủy xong, phản hồi vẫn báo dòng còn 1 seat khẩn cấp phải mang sang

**Vị trí:** `emergency-seat.repo.ts:23-39, 132-144` (`countToCarry`), đọc qua `SR/subscription-renewal-view.service.ts:145-168` (`detailOf`).

**Tình huống:** `CANCEL` + `AS_DECIDED` đóng dòng `ENDED`, khoảng thành `LINE_CLOSED` với `valid_until = closed_on + 1`. Cờ workspace vẫn bật và không có kỳ kế, nên khoảng vẫn khớp điều kiện "nối lại được". Chi tiết hồ sơ hủy trả `need = 0, target = 0, emergencySeats = 1`, dù khoảng đã kết thúc và thông báo đã gửi.

**Luật:** §5.4-A mô tả `emergencySeats` là phần đã nằm trong nhu cầu; ở đây nó lớn hơn `need`. §5.4-B chỉ loại kỳ đã có kỳ kế, không nói tới kỳ đã hủy ⟹ SPEC hở.

**Hệ quả:** chỉ hiển thị. Thuê bao đã hủy bị `NOT_RENEWABLE` / `CANCELLED` nên tôi không thấy đường nào làm khoảng sống lại.

**Test:** sau VD-48(d), đọc chi tiết hồ sơ, kiểm `lines[0].emergencySeats`.

---

## N-04. Nhỏ (test): không test nào bắt việc đảo bước 1 và bước 2 của §5.5-A

**Vị trí:** `transfer-old-rights.service.ts:27-29`; VD-47 ở `emergency-seat-renewal-people.integration-spec.ts:398-523`.

Mã hiện **đúng**. Nhưng VD-47(a), (b) chỉ có tác vụ `COMPLETED`, còn (d) chỉ có tác vụ mở. Hai đột biến sau lọt VD-47:
- `latestFirst.find((s) => s.revocation)`: lấy mắt xích muộn nhất có tác vụ, không phân biệt loại;
- đảo hai vế của `??`.

**Test:** dựng SQL như (d), mắt xích sớm có tác vụ mở, mắt xích muộn `COMPLETED` ⟹ phải ra tác vụ mở. Tôi không thấy đường nghiệp vụ thường nào tạo được dữ liệu này: ghi kỳ kế bị `SEATS_HAVE_OPEN_TASKS` chặn, và quét chỉ mở tác vụ trên quyền có `validUntil = null`.

---

## N-05. Nhỏ (test): ca mới của §5.5-B thiếu unit và thiếu tổ hợp "còn quyền hôm nay"

- VD-40(i) nay có `L2` (đúng §5.5-B). Hệ quả là **không còn unit nào** cho nhánh `cancelsAllLines` với `need` khóa lớn hơn số khoảng; chỉ VD-48(a) integration giữ.
- Chưa có ca: mục tiêu đã khóa 3, còn một quyền **kết thúc đúng ngày gia hạn** (nhu cầu khác = 0, `activeSeatsToday` = 1), gửi mọi dòng 0. R2 đổi kết quả từ 422 `LINE_QUANTITY_NOT_TARGET` sang 409 `CANCEL_NOT_ALLOWED`. Đúng SPEC, nhưng phần quyền hôm nay của MUT-69 chỉ được giữ bằng unit `cancelProblem`.
- VD-48(b), (e) chỉ kiểm mã lỗi, không kiểm "không ghi gì" (không hồ sơ mới, `recorded_quantity` vẫn `NULL`).

---

## N-06. Nhỏ (test): VD-50 có thể xanh rỗng

**Vị trí:** `src/modules/budgets/cycle/baseline.service.spec.ts:255-261`.

Test chỉ kiểm `pool.seatsEmergency === 0`. Nếu sau này khóa ghép `subscriptionId:planId` đổi, số ở hàng cũng về 0 và test vẫn xanh. Nên kiểm thêm `pool.software[0].seatsEmergency === 1`. Hiện khóa khớp nên test bắt được MUT-72.

Helper `line` được viết lại trên `reading(...)`: năm, ngày, giá, số seat vẫn cùng cách tính, không nới kỳ vọng cũ.

---

## Đã soi kỹ, không thấy lỗi

**1. `snapshotState`**
- Bốn bước đúng thứ tự. `personalSeatsOf` đã loại quyền đã kết thúc và tác vụ `CLOSED_FAILED`, `CANCELLED`.
- `provisioningTasks[0]` không có `orderBy` nhưng an toàn: không mở được tác vụ thu hồi thứ hai trên quyền đã có `validUntil`.
- `MyTransferService` dùng chung service. Nhánh không có ảnh chụp cũng trả `REVOKING` khi `COMPLETED`.
- Mở thu hồi (`rightsToTakeBack`) và đóng hồ sơ dùng cùng chuỗi, cùng điều kiện `validUntil = null`, nên quyền đã thu hồi xong không bị mở lại và không giữ hồ sơ mở.

**2. `droppedLinesApplied`, `singleLineDecisions`**
- Mọi dòng 0 mà còn nhu cầu khác ⟹ từ chối. Lựa chọn khác `CANCEL` với mọi dòng 0 ⟹ `QUANTITY_INVALID`.
- `minimumSeatsTotal`: mọi mục tiêu về 0 ⟹ `shortfall` = 0, không đòi bằng chứng.
- Bản đã khóa không bị ghi đè: `lockOnce` dùng `skipDuplicates`, `recordDecision` chỉ ghi `recorded_quantity` và `renewal_id`.
- Trước hạn, header và theo dòng lưu số giống nhau.
- `canCancel = true` ⟹ nhu cầu khác của mọi dòng phục vụ = 0, nên đọc và ghi khớp, **trừ** hai ca có từ trước: chưa tới điểm điều chỉnh, và trễ hạn năm (đọc `true`, ghi 422 `REDUCTION_AFTER_DEADLINE`). SPEC giữ nguyên nhánh trễ, nên không tính là lỗi.
- KPI-4 và nhãn ngân sách đọc `target`; tiết kiệm không đọc `subscription_line_targets`; job tự gia hạn không đi qua hai hàm R2 sửa.

**3. VD-47 → VD-50:** đọc mã thì các đột biến MUT-68 → MUT-72 đã khai đều phải đỏ. Tôi không chạy lại.

**4. Phần còn lại của gói**
- Writer đọc lại khoảng, chuỗi và tập nối lại dưới khóa; thứ tự 5b → 6 → 6c → 7a đúng.
- Ghi kỳ kế khóa người → kỳ → dòng → gói → khoảng. `changeIn` ghi dấu bỏ chọn trước khi đổi workspace.
- Kiểm sức chứa có ở cả ứng dụng và trigger; không thấy đường cấp vượt seat.
- R2d: `resumableSeats` không còn nơi gọi nào dùng phạm vi đã bỏ. Không migration, DTO hay `openapi.json` nào đổi trong R2.

---

## Chưa soi

- Không chạy test, đột biến, Postgres hay CI; lời khai run ID và bảng MUT trong PROGRESS chưa đối chiếu.
- Migration: đọc phần thân nhưng chưa so từng dòng với định nghĩa hàm cũ, chưa thử dữ liệu cũ.
- Chưa đọc: seed, recovery, gate, nhập baseline (`vendor-import`), `role-duties`, nghỉ việc, thông báo, truy vấn lọc cờ workspace, `PUT /plans/{id}/workspace-profile`, `openapi.json`.
- Đọc một phần: tiền kho theo tháng (chưa kiểm công thức `poolPeriodMonthCost`), `SharedPoolCapacityRepo`, mang quyền sang kỳ kế.
- Chưa soi phân quyền từng route và cổng kiến trúc. Chưa mở mã FE, nên chưa kiểm màn điều chuyển hiện `REVOKING` + `COMPLETED` ra sao.