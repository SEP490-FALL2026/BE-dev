# PHẢN BIỆN ĐỐI KHÁNG — `feat/emergency-seat` @ `89bfe4d97` (R1: `246fdd9e2..89bfe4d97`)

Chỉ đọc mã qua `git show` / `git diff` / `git grep`. Không chạy test, CI hay DB. Mọi kết luận là lần theo mã; mục nào chỉ là nghi ngờ thì ghi rõ.

**Kết quả:** 0 Critical, 1 Required (kèm một chỗ SPEC đọc được hai nghĩa, coder không ghi GAP), 5 Optional, 4 Nit. Không tìm được đường nào cấp vượt số seat, vòng chờ khóa mới, hay cách làm seat đã bỏ chọn sống lại ở mã hiện tại (đã thử những gì: xem mục "Đã soi, không ra lỗi").

---

## PHÁT HIỆN

### F1 — Required — Chi tiết điều chuyển ghi "đang giữ, không có tác vụ" cho quyền đã thu hồi xong nhưng còn hạn dùng (hồi quy do R1d)
- **Tệp:** `src/modules/personnel/transfer-effect/transfer-old-rights.service.ts`, hàm `snapshotState` (`filter(… status !== 'COMPLETED')`, rồi `HELD` nếu còn mắt xích `effectiveFrom <= today`).
- **Điều khoản:** §5.4-D; chú thích hợp đồng ở `transfer-effect.dto.ts:19`: "`HELD` the person still has it and no task works on it".
- **Trạng thái:** đã lần theo mã tới cùng, chưa chạy.

**Kịch bản A, gói `K1` (trước R1 đúng, sau R1 sai):**
1. `E1` điều chuyển phòng có hiệu lực. Ảnh chụp có hai quyền cũ: `R1` (`K1`) và `R2` (`K2`).
2. IT hoàn tất thu hồi `R1` bằng `RENEWAL_CANCELLED`, `UNTIL_PAID_END`, `paidThroughOn = hôm nay + 30`. `planCompletion` (`revocation.policy.ts:198`) đặt `valid_until` = ngày đó. Luồng này có thật: `transfer-effective-grants.integration-spec.ts:160-166` dùng đúng payload này.
3. `R2` chưa thu hồi nên điều chuyển chưa đóng.
4. `GET /department-transfers/{id}`, và cả `MyTransferService` cho chính nhân viên. `RevocationReadRepo.personalSeatsOf` vẫn trả `R1` kèm `revocation.status = COMPLETED`, vì chỉ loại `CLOSED_FAILED`, `CANCELLED`.
   - **Trước R1** (`246fdd9e2`): `REVOKING`, `{taskId, COMPLETED}`.
   - **Sau R1:** `HELD`, `revocation: null`, kéo dài tới hết kỳ đã trả tiền. IT không còn thấy việc mình đã làm.

**Kịch bản B, `K2` có kỳ kế ghi trước (VD-43(b) đi thêm một bước):**
1. Kỳ kế từ 01/01/Y+1; tác vụ thu hồi mở trên bản mang sang `R'`. IT hoàn tất ngày 10/12/Y.
2. `endFloor(startsOn)` khiến `R'.valid_until = 02/01/Y+1`, tác vụ `COMPLETED`. `R` gốc còn tới 01/01 và không có tác vụ.
3. Nếu còn quyền cũ khác nên hồ sơ chưa đóng: màn hình chuyển từ `REVOKING` sang `HELD`, `null` ngay sau khi IT hoàn tất, kéo dài khoảng ba tuần. Trước R1 ca này cũng hiện `HELD`, nên B không phải hồi quy, nhưng nằm đúng phạm vi §5.4-D.

**SPEC đọc được hai nghĩa.** "Không có tác vụ mà còn mắt xích giữ hôm nay ⟹ `HELD`; còn lại `ENDED`": tác vụ đã `COMPLETED` không phải "tác vụ mở", cũng không phải "không có tác vụ". Đọc sát chữ ra `ENDED`; mã chọn `HELD`; hành vi cũ là `REVOKING` / `COMPLETED`. Coder không ghi GAP.

**Tác động phụ:** `needsTransferOpen` ở `src/cli/seed/steps/personnel.steps.ts` coi `HELD` và `revocation === null` là "cần mở thu hồi". Bên gọi nào suy luận như vậy sẽ gọi lại `POST …/revocations`.

**Đề xuất (cần Owner chốt nghĩa):** không có tác vụ mở mà có mắt xích còn hiệu lực mang tác vụ `COMPLETED` ⟹ giữ như trước R1 (`REVOKING` kèm `taskId`, `COMPLETED`).

**Kiểm nhanh:** integration cạnh VD-43, một `K1` và một `K2` trong ảnh chụp; hoàn tất `K1` `UNTIL_PAID_END`; đọc chi tiết, kỳ vọng không phải `HELD` / `null`. Biến thể của VD-43(b): hoàn tất 10/12 và đọc cùng ngày. VD-43(d) hiện chỉ đọc "ngày hôm sau" nên không thấy lỗi.

---

### F2 — Optional (cần Owner chốt nghĩa) — `canCancel = true` nhưng hủy thuê bao nhiều dòng bị 422 khi mục tiêu đã khóa
- **Tệp:** `subscription-renewal-lines.policy.ts` (`droppedLinesApplied`, `validateProposeLines`); `renewal-record.service.ts` (`checkLineProposal`: `validateProposeLines` chạy trước `countsRefusal`).
- **Điều khoản:** §5.4-A mục **Hủy**: "Không xét `target`. `canCancel` ở API đọc theo cùng luật". Trái với VD-40(i).
- **Trạng thái:** đã lần theo mã. Có sẵn từ trước R1 cho dòng không có khoảng.

**Kịch bản:**
1. Thuê bao cam kết **tháng**, hai dòng. `L1` có 2 quyền và 1 khoảng.
2. Qua hạn điều chỉnh, job khóa mục tiêu `L1`: `need = 3` (`lockCutoffTargets`).
3. IT thu hồi hết quyền. Nhu cầu khác = 0, không còn quyền hiệu lực, không Request.
4. `GET` điều chỉnh đếm số sống ⟹ `canCancel = true`.
5. Ghi `CANCEL`, mọi dòng 0. `otherNeed = 0` nhưng `need (đã khóa) 3 > emergencySeats 1` ⟹ `LINE_QUANTITY_NOT_TARGET`.
6. Dạng header bị `LINES_REQUIRED` vì có hai dòng ⟹ **không còn đường nào hủy**. Thuê bao một dòng ở cùng trạng thái thì hủy bằng header được, vì header dùng số sống.

VD-40(i) quy định đúng 422 này cho "bỏ dòng", nên mã khớp VD. Nhưng khi **cả thuê bao** bị hủy, câu "Không xét `target`" nói ngược lại, và coder không ghi GAP.

**Kiểm nhanh:** integration hai dòng, `billing_cycle = 'MONTHLY'`, chèn `subscription_line_targets` với `seats_needed = 3`, không còn quyền; so `canCancel` với kết quả ghi.

---

### F3 — Optional — Cuộc đua "job hết hạn chen giữa lúc người quản lý bỏ chọn" không có test
- **Tệp:** `emergency-seat-writer.service.ts:102-117` (`lockChange`).
- **Điều khoản:** §5.4-B "đọc lại tập đó dưới khóa".
- **Trạng thái:** mã hiện tại **đúng**. Đây là lỗ hổng test.

**Đột biến khả năng sống:** thay `resumable` (đọc lại dưới khóa) bằng `resumableBeforeLock`. Lần theo năm nhóm VD-41b:
- (i), (ii), (iii): khoảng đã nối lại được từ trước khi khóa, hoặc chuỗi đổi nên chạy lại.
- (iv) là job với **gia hạn**; (v) là `changeIn`.
- Không ca nào là job với **PATCH**.

**Hậu quả nếu ai đó làm hỏng:** khoảng đang mở ⟹ PATCH `occupiesSeat = false` đọc `resumableBeforeLock = []` ⟹ chờ khóa kỳ do job giữ ⟹ job đóng khoảng `LINE_CLOSED` ⟹ PATCH không ghi dấu. Sau đó bật lại cờ và ghi gia hạn trễ ⟹ seat đã bỏ sống lại.

**Kiểm nhanh:** thêm ca vào `overlap(..., 'expiry', sweep, choose(false))`, rồi `choose(true)`, rồi `record()`; kỳ vọng không có khoảng mở.

---

### F4 — Optional — Nhánh hủy nhiều dòng khi chỉ còn khoảng không có test integration
- **Tệp test:** `emergency-seat-cancel.integration-spec.ts`. VD-40(a) và VD-16(a) chỉ dùng dạng header, một dòng.
- **Điều khoản:** §5.4-A, "cả hai dạng nhập".

Đường `lines` toàn 0 ⟹ `deriveChoiceFromTotals` = `CANCEL` ⟹ `countsRefusal` ⟹ `closeLinesIfCancelled` ⟹ khoảng `LINE_CLOSED` là đường **duy nhất** để hủy thuê bao nhiều dòng. Tôi lần theo thấy chạy đúng, nhưng chỉ có unit ở mức policy và ca từ chối 422 (GAP-8).

**Kiểm nhanh:** hai dòng, không quyền, một khoảng, mọi dòng 0, `CANCEL` / `AS_DECIDED` ⟹ 201, `LINE_CLOSED`, một thông báo, mục tiêu lưu 0 / 0.

---

### F5 — Optional — VD-43 không kiểm chuỗi từ hai lần gia hạn và luật "bắt đầu muộn nhất"
- **Tệp test:** `emergency-seat-renewal-people.integration-spec.ts`, VD-43(a–e).
- **Điều khoản:** §5.4-D "Nhiều mắt xích có tác vụ ⟹ lấy mắt xích bắt đầu muộn nhất".

Mọi ca chỉ có một lần `RENEWAL_CARRY` và tối đa một tác vụ mở. Hai đột biến khả năng sống: đảo chiều `sort` trong `snapshotState`; bỏ đệ quy ở `renewalCarryChainsOf` (chỉ lấy một bước). Đọc mã thì cả hai hiện đúng.

---

### F6 — Optional — Hủy bằng header khóa mục tiêu 1 / 1, hủy bằng dòng khóa 0 / 0
- **Tệp:** `renewal-record.service.ts`, `singleLineDecisions` (`seatsNeeded: counts.seatsNeeded`, `target: counts.target`).
- **Điều khoản:** §5.4-A "chưa khóa thì khóa 0 / 0" (viết cho dạng dòng; dạng header SPEC không nói).
- **Trạng thái:** đã lần theo mã.

**Kịch bản:**
1. `S1` ba seat, chỉ còn khoảng. Ghi `CANCEL` bằng header, kết quả `VENDOR_REFUSED`, hãng vẫn mở kỳ kế 3 seat.
2. Mục tiêu lưu `target = 1`, `recordedQuantity = 0`. KPI-4 của kỳ kế: `missedSeats = 3 − 1 = 2`. Khai cùng quyết định bằng `lines` thì `3 − 0 = 3`.
3. Khi khoảng còn giữ, `min(idle, missed)` giống nhau. Sau khi IT tắt chiếm seat, KPI-4 lệch 1 seat mỗi ngày tùy dạng nhập.

Trước R1 không vào được ca này vì hủy bị chặn.

---

### F7 — Nit — Nhánh chết
`emergency-seat.repo.ts:10,120-127`: phạm vi `{ subscriptionIds }` của `resumableSeats` không có bên gọi nào trong `src`. Chỉ `lineIds` và `workspaceId` được dùng; T6 dựng truy vấn riêng qua `countToCarry`. PLAN 7.1 có ghi chữ ký này nên không phải lỗi coder.

### F8 — Nit (nghi ngờ, xác suất rất thấp) — Hai đồng hồ khác nhau cho `created_at`
`insertReleaseMark` dùng `clock_timestamp()`; `insert` và `insertCarried` dùng `now()` mặc định, tức lúc **bắt đầu** giao dịch. Cần đủ cả bốn điều: `S1` đã hủy trước hạn (khoảng còn tới 01/01); `changeIn` ghi dấu ở `W`; PATCH chọn dòng `T` ở `W` bắt đầu giao dịch **trước** đó và đang chờ khóa 5b (`changeIn` không đổi `updated_at` của `W` nên PATCH không bị báo cũ); `T` hết hạn cùng ngày với `S1`. Khi đó dấu của `S1` có `created_at` muộn hơn khoảng ở `T`, điều kiện 4 sai, và khoảng ở `T` không nối lại được khi gia hạn trễ. Hướng lệch là mất chỗ giữ, không phải cấp thừa.

### F9 — Nit — Chuyển tên thay đổi hành vi thành GAP tự duyệt
GAP-7 (thêm 409 `CANCEL_NOT_ALLOWED` ở nhánh trễ hạn theo năm) và GAP-8 (thêm 422 `QUANTITY_INVALID` khi `RENEW` / `REDUCE` / `INCREASE` đi với mọi dòng 0) đều đổi mã lỗi của API, tức vùng nhạy cảm theo luật cứng 1(b), 6 của prompt. Coder tự chọn và làm luôn, không dừng để hỏi. Về nội dung tôi thấy cả hai hợp lý; cần Owner duyệt trước khi merge. GAP-7 còn chạm câu "Nhánh trễ hạn theo năm … không đổi".

### F10 — Nit — Điều kiện `valid_until = closed_on + 1` không có đột biến riêng
MUT-54-1 chỉ bỏ `closed_reason` (VD-41(n)). Bỏ riêng vế ngày: không thấy ca nào bắt. Các đường tôi dựng được đều đã bị điều kiện 4 hoặc dấu bỏ chọn chặn, nên hiện là lớp dự phòng. Nên ghi rõ thay vì coi là đã kiểm.

---

## ĐÃ SOI, KHÔNG RA LỖI

**§5.4-B, nối lại**
- Bốn điều kiện nằm trong một mảnh SQL `resumableSeatsQuery`, dùng ở ghi kỳ kế, writer (hai lần), `changeIn`, T6. T6 thêm đúng điều kiện "chưa có kỳ kế".
- `recordNext` gọi `closeLines('RENEWED')` trước khi chuyển khoảng, nhưng chỉ đụng dòng có `closedReason === null`, nên `ENDED` không bị ghi đè.
- Trễ hai, ba kỳ liên tiếp: khoảng mở ở `P1` hết hạn thành `LINE_CLOSED` mới và nối tiếp sang `P2`. Khoảng cũ ở `P0` bị điều kiện 4 loại, không nối hai lần.
- Hủy trước hạn (khoảng hữu hạn còn hiệu lực, đồng thời nối lại được): tắt, chọn dòng khác, chọn lại chính dòng đó, đổi workspace đều ra kết quả đúng.
- Đổi workspace: trigger `subscriptions_lines_follow_workspace` cập nhật **mọi** dòng kể cả đã đóng; dấu ghi trước UPDATE nên qua được guard khớp workspace.
- Người giữ nghỉ hoặc mất vai: không đụng khoảng, đúng H9. Quyền thường của cùng người không liên quan truy vấn khoảng.

**Tranh khóa**
- Job, gia hạn, PATCH, PUT, `changeIn` đều xếp hàng ở kỳ (6). Lịch "gia hạn commit giữa hai lần đọc không khóa của writer" bị `EmergencySeatChainMovedError` bắt.
- Không có cạnh khóa mới ngược 5b → 6 → 6c → 7 → 7a. Chèn dấu cần `KEY SHARE` workspace, tương thích `FOR NO KEY UPDATE`.

**Cấp vượt seat**
- Khoảng nối lại được vào `assertFits` như khoảng mở từ `max(valid_from, startDate)`; S3 và S1 kiểm lại ở DB.

**Truy vấn**
- `renewalCarryChainsOf` thêm đúng một câu lệnh. Số liệu nền thêm một câu. Writer và gia hạn lặp theo số khoảng, thực tế tối đa vài hàng.

**Ranh giới module và nối dây**
- `licensing`, `budgets` đi qua `CatalogApi`; `personnel` qua `LicensingApi`. Mọi lớp mới được luồng thật gọi.

**Test cũ bị đổi**
- VD-13b, 15, 15c, 15d, 35 chuyển sang đi qua `RenewalOutcomeService.record`, không nới kỳ vọng.
- VD-15 thêm quyền kết thúc 31/12 và đổi số seat dòng kia ở biến thể không gửi dòng 0 (2 ⟹ 1): do dựng dữ liệu.
- Các assertion còn lại chỉ thêm `emergencySeats` hoặc đổi tên. Không thấy kỳ vọng bị nới để xanh.

---

## BẢNG §5.4

| Mục | Kết luận | Bằng chứng |
| --- | --- | --- |
| A. Hủy / bỏ dòng | Đúng với các VD; hủy nhiều dòng có mục tiêu đã khóa mâu thuẫn với câu "Không xét `target`" (F2); lệch nhỏ giữa hai dạng nhập (F6) | `renewal-seats-needed.policy.ts` `cancelProblem`; `subscription-renewal-lines.policy.ts` `droppedLinesApplied`, `validateProposeLines`; `renewal-record.service.ts` `checkLineProposal`, `assertHeaderCount`. Nhu cầu khác tính từ số sống; bản khóa chỉ ghi đè `need`, `target`. Tự gia hạn không đổi |
| B. Nối lại | Đúng; thiếu test một lịch đua (F3) | `emergency-seat.repo.ts:23-40, 120-160`; `emergency-seat-renewal.service.ts:48-90`; `emergency-seat-writer.service.ts:54-130`; `subscription-change.service.ts` `saveState` |
| C. Khoảng của workspace cũ | Đúng | `emergency-seat-renewal.service.ts` `prepareCarry`: tách trước mọi nhánh, chỉ rút ngắn, giữ lý do, không thông báo, không vào kiểm sức chứa |
| D. Chi tiết điều chuyển | **Lệch** ở quyền có tác vụ `COMPLETED` còn hiệu lực (F1). Ba nơi (chi tiết và `MyTransfer`, thu hồi, đóng) dùng chung `renewalCarryChainsOf`; đọc chuỗi nhiều kỳ đúng nhưng chưa có test (F5) | `transfer-old-rights.service.ts:23-37`; `assignment-chain.repo.ts:109-140` |
| E. Số liệu nền ngân sách | Đúng, gồm hàng chỉ có khoảng, thiếu giá, kỳ có kỳ kế | `baseline.policy.ts` `poolSeats`; `baseline.service.ts` `sharedPoolLineOf`, `poolRowOf`. Các nơi khác đọc seat trống (`stock-summary`, `shared-pool-vacancy`) đi qua `SharedPoolCapacityRepo`, đã cộng khoảng |
| F. Gửi lại dòng đang giữ | Đúng | `emergency-seat-writer.service.ts:63-66`: `keepsSelection` trước `requireServingLine`, dùng dòng đọc lại dưới khóa |
| G. Tài liệu | Đúng | `docs/rules/database-business.md:126, 132, 142-146`; hai chú thích 5b; README `catalog`; mô tả 409 ở `workspaces.controller.ts` |

---

## CHƯA SOI
- Không chạy test, đột biến, CI, nightly. Bảng MUT và các run ID trong PROGRESS là lời khai, chưa đối chiếu.
- Không áp migration lên DB; phần migration chỉ đọc tệp tạo bảng khoảng. Không so lại S1, S2 với bản trước.
- Phạm vi toàn gói (2): chỉ đọc diff của `shared-pool-capacity.repo`, `assignment-carry.repo`, `shared-pool-line.policy`, `renewal-outcome.service`. Không đọc lại seed, recovery / Dockerfile, thông báo, vai hồ sơ nghỉ việc, nhập baseline, luồng cấp quyền L4.
- `openapi.json` không so từng trường với DTO. Không kiểm FE / Mobile đang dùng `state` của điều chuyển thế nào.
- Test VD-37, MUT-63 và phần cuối tệp `renewal-lock-retry` chỉ đọc lướt.
