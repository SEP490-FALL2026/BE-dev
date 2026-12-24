# SPEC Đợt 6 lát G — thu hồi, gia hạn, khóa DB

- **Bản:** 0.4 (24/12/2026). **Chưa giao code.** Viết lại theo EGM ba vai chính của bản 0.2 ([tổng hợp](egm/00-TONG-HOP.md)). Bản 0.3 chưa EGM; Owner chưa yêu cầu chạy.
- **Mã đối chiếu:** `origin/dev` `65630bdf1` và `origin/feat/emergency-seat` `baef82c1a` (chưa merge). Tên có **[E]** chỉ có ở nhánh khẩn cấp.
- **Quyết định:** `D24-5`, `D18-AN` (#123), `D24-22` (#148, #149), `D24-23` (#128b), `D24-24` (khóa DB), `D24-29` (#99), `D24-39` (G1d). Nguồn dòng nợ: [TRIAGE](research/TRIAGE-NO-2026-12-24.md).
- **Vùng nhạy cảm:** quyền, thu hồi, tiền trả lại, khóa. SPEC đọc được hai nghĩa ⟹ GAP, dừng task đó.
- **Bắt đầu khi** `feat/emergency-seat` đã vào `dev`; điều phối soát lại mọi tên **[E]** trước khi giao.

## 0. Thuật ngữ

| Từ | Nghĩa |
| --- | --- |
| Quyền | Một hàng `license_assignments` |
| Ghi gia hạn sớm | IT ghi kết quả gia hạn trước ngày kỳ kế bắt đầu. Quyền gốc `A` được đặt `valid_until = F` (ngày đầu kỳ kế); quyền mang sang `S` (`source = RENEWAL_CARRY`, `predecessor_id = A`) mở từ `F` |
| Quyền còn mở | `valid_until IS NULL`, không thất bại, không hủy |
| **Chuỗi gia hạn** | Các quyền nối nhau bằng cạnh hợp lệ: quyền sau có `source = RENEWAL_CARRY`, `valid_from` = `valid_until` của quyền trước, cùng người, cùng loại `PERSONAL`, không thất bại, không hủy. Cạnh `REQUEST` (tiếp tục dùng) và `HANDOVER` (bàn giao) **không** thuộc chuỗi này |
| Ngày làm việc cuối | `offboarding_cases.last_working_day` |

*Ví dụ chung:* kỳ Figma hết 31/12. Ngày 05/12 IT ghi gia hạn, kỳ kế từ 01/01. Lan đang giữ Figma: `A` hiệu lực tới hết 31/12, `S` mở từ 01/01.

## 1. Phần 1 — bốn lỗi thu hồi

### G1. Thu hồi ngay trong ngày làm việc cuối (nợ #123, `D18-AN`)

**Lỗi.** Hạn thu hồi là ngày làm việc cuối, nhưng `revocationSelection` đòi `isBlocked`, mà mốc chặn là ngày **kế tiếp**. Mọi tác vụ sinh ra đã quá hạn.

**Luật.** Hồ sơ `HANDING_OVER`, `access_block_mode = WITH_LAST_DAY`, `hôm nay ≥ last_working_day` ⟹ IT Admin được:

1. mở thu hồi (`openRevocations`);
2. ghi khóa tài khoản công ty (1a), kèm lệnh mở thu hồi hoặc ghi riêng;
3. nhận và hoàn tất tác vụ như thường; quyền kết thúc đúng ngày hoàn tất.

Không đổi: hạn vẫn là ngày làm việc cuối; đăng nhập SaaS-Sentry vẫn chặn từ ngày kế tiếp; đóng hồ sơ vẫn đòi `isBlocked`; `accessBlocked` trong API giữ nghĩa cũ. Trước ngày làm việc cuối ⟹ vẫn `CASE_NOT_BLOCKED`.

**G1b. Khóa hộp thư (1b) chỉ được ghi từ mốc chặn, cả khi hệ thống tự ghi.** Hôm nay `systemMailboxLockDue` không xét mốc chặn, nên hoàn tất `K1` cuối cùng trong ngày cuối sẽ khóa hộp thư ngay hôm đó. Thêm điều kiện `isBlocked` vào hàm này; `MAILBOX_LOCKED` đã tick được giữ trên tác vụ, và `MailboxLockSettlement` ghi (1b) ở lượt quét đầu tiên sau mốc chặn.

**G1c. Hủy hồ sơ nghỉ sau khi đã thu hồi trong ngày cuối.** Hôm nay `settleBlock` chỉ rút lý do thu hồi khi mốc chặn đã hiệu lực, nên người ở lại vẫn bị thu hồi. Luật:

- Rút lý do thu hồi của hồ sơ **không** phụ thuộc mốc chặn. Tìm theo tác vụ có lý do mang nguồn và `referenceId` của hồ sơ, không theo danh sách quyền đang giữ, để không sót quyền đã kết thúc.
- Kết quả theo luật rút lý do hiện có: chờ làm ⟹ hủy; đang làm ⟹ IT đóng tay, báo IT; còn lý do khác ⟹ chạy tiếp; đã xong ⟹ giữ, đếm vào `alreadyDone`. Quyền đã thu **không** tự cấp lại.
- Đã ghi (1a) mà hủy trong ngày cuối ⟹ báo IT mở lại tài khoản công ty, như khi hủy sau mốc chặn. Phần chỉ dành cho người đã bị chặn đăng nhập (mở khóa, máy) vẫn theo `inForce`.

**G1d. Đã bắt đầu thu hồi thì không dời ngày làm việc cuối (`D24-39`).** Áp cho cả dời muộn hơn và sớm hơn.

- _Đã bắt đầu_ = hồ sơ đã ghi (1a), **hoặc** có ít nhất một tác vụ thu hồi mang lý do của hồ sơ này ở trạng thái chờ làm, đang làm hay đã xong. Tác vụ đã hủy không tính. Tác vụ chỉ có lý do khác (ghost seat, đổi gói) không tính.
- Từ chối 409 `OFFBOARDING_CASE.REVOCATION_STARTED`, `details`: `accountLocked`, `revocationCount`. Không ghi gì.
- Thứ tự trong `changeLastDayRefusal`: ngay sau `LAST_DAY_ALREADY_PASSED`, trước kiểm lý do và căn cứ.
- Đọc số tác vụ trong **cùng giao dịch**, sau khi đã khóa hồ sơ, bằng `listRevocationsOfReference`. Lệnh mở thu hồi và ghi (1a) cũng khóa hồ sơ trước, nên hai lệnh đồng thời luôn có một bên thấy kết quả của bên kia.
- Lối đi khác là hủy hồ sơ (G1c) rồi lập lại. Quyền đã thu không tự cấp lại.

**Cách làm.** Hàm thuần `mayTakeRightsAway(facts: { state; accessBlockMode; lastWorkingDay }, block, today): boolean` ở `offboarding.policy.ts` = `isBlocked(...)` **hoặc** điều kiện trên. Bốn nơi gọi `isBlocked`:

| Nơi | Xử lý |
| --- | --- |
| `offboarding-revocation.service.ts` | đổi sang hàm mới |
| `offboarding-left.service.ts` `recordAccountLock` | đổi sang hàm mới |
| `mailbox-lock.service.ts` (ghi tay) | giữ; thêm cùng điều kiện cho `writeForSystemIfDue` |
| `offboarding.mapper.ts` `accessBlocked` | giữ |

### G2. "Mở thu hồi tất cả" lỗi khi có quyền đã có ngày kết thúc (nợ #158)

**Lỗi (đọc mã, chưa chạy).** `listPersonalSeatsOf` trả cả `A` (còn hiệu lực tới `F`) và `S`. Lệnh không nêu tên quyền ⟹ chọn **mọi** quyền thu được ⟹ `openRevocation(A)` ném `AssignmentNotOpenError` ⟹ **422 `OFFBOARDING_CASE.ASSIGNMENT_NOT_AVAILABLE`**, hoàn tác cả lệnh. IT không mở được thu hồi nào cho Lan. Cùng lỗi với `K1` đã hủy gia hạn và đang chạy nốt kỳ đã trả. Ngoại lệ: đã có tác vụ mang đúng nguồn và hồ sơ này thì trả tác vụ đó, không lỗi.

**Luật.**

- Không nêu tên: chỉ chọn quyền **còn mở**. Không còn quyền mở nào ⟹ 409 `NOTHING_TO_REVOKE`.
- Nêu tên một quyền đã có ngày kết thúc mà **chuỗi gia hạn** của nó có quyền còn mở, nằm trong danh sách quyền của người đó ⟹ dùng quyền còn mở ấy; nêu cả hai ⟹ một tác vụ.
- Nêu tên một quyền đã có ngày kết thúc, chuỗi gia hạn không có quyền còn mở ⟹ 422 như nay, kể cả khi người đó có quyền kế tiếp do _tiếp tục dùng_ hay bàn giao.
- Màn chi tiết và danh sách việc còn thiếu (`withoutTask`, `rightsWithoutCompletedTask`): `A` không tính là thiếu tác vụ khi quyền còn mở của chuỗi đã có tác vụ.
- Điều chuyển (`takeBack`) đã bỏ qua `AssignmentNotOpenError`; không đổi.

**Cách làm.** `PersonalSeat.validUntil` đã có. Chuỗi lấy bằng `LicensingApi.renewalCarryChainsOf` **[E]**, gọi một lần cho mọi quyền có `validUntil ≠ null`; không thêm hàm công khai mới, không dùng `liveSuccessorOf` (hàm đó đi qua cả cạnh `REQUEST`, `HANDOVER`). Luật chọn nằm trong `revocationSelection`.

**Bước đầu tiên của coder:** viết VD-G4 trên mã cũ và cho thấy nó đỏ với 422. Không đỏ ⟹ GAP (d), dừng G2.

### G3. Thu hồi sau khi đã ghi gia hạn sớm (nợ #154)

**Lỗi (đã tái hiện ở review khẩn cấp, A-08).** Ngày 05/12 IT hoàn tất thu hồi trên `S` ⟹ `S` thành `[01/01, 02/01)`, còn `A` vẫn hiệu lực tới 01/01. Lan bị ghi giữ Figma thêm 27 ngày, phòng chịu thêm tiền, và một ngày của kỳ mới.

**Luật.** Hoàn tất thu hồi trên quyền `S` có `source = RENEWAL_CARRY` và `effectiveFrom > hôm nay`:

1. Đi ngược chuỗi gia hạn từ `S` cho tới quyền `H` đang hiệu lực hôm nay (`valid_from ≤ hôm nay < valid_until`), hoặc tới cạnh đầu tiên không hợp lệ thì dừng.
2. Mọi quyền chưa bắt đầu trong đoạn đó bị hủy, từ mới tới cũ. Có `H`: mở lại `H` rồi kết thúc `H` ngày `max(hôm nay, H.valid_from + 1)`. Đây là `endedOn` của tác vụ và mốc trả tiền.
3. Không có `H`: chỉ hủy đoạn chưa bắt đầu; `endedOn = hôm nay`.
4. Audit: `LICENSE_ASSIGNMENT.ENDED` cho `H`; `LICENSE_ASSIGNMENT.CANCELLED` cho từng quyền bị hủy; đều kèm `revocationTaskId`.
5. **Tiền:** `AFTER_WORK` nhận `endedOn` ở bước 2–3 và chuỗi tra tiền của `S` (`chainOf`, lấy **trước** khi ghi). Hai chuỗi khác nhau: chuỗi gia hạn quyết định **sửa** quyền nào; chuỗi tra tiền quyết định **trả** cam kết nào. Mỗi cam kết chỉ trả phần còn trả được theo luật `revocationBreakdown` hiện có; khoản đã trả do điều chuyển không trả lại lần nữa.
6. **Sổ seat của thuê bao đếm theo thành viên (`MEMBERS`):** dòng của `H` giảm 1 từ ngày trả tiền kế tiếp, chỉ khi ngày đó còn trong kỳ cũ; dòng của `S` giảm 1 từ ngày đầu kỳ của nó, vì người đó không bao giờ là thành viên ở kỳ mới. Thuê bao `FIXED`: không ghi giảm.

`S` **đã** bắt đầu, và mọi quyền khác: không đổi.

**Các câu ghi, theo thứ tự.** Dùng lại `AssignmentCarryRepo.takeBack(tx, <quyền trước>, 'CANCELLED', now)`, hàm đang chạy khi lần cấp không thành: nó hủy quyền mang sang còn mở và mở lại quyền trước. Với `A → B → S`: `takeBack(B)`, `takeBack(A)`, rồi kết thúc `A`. Mỗi bước chỉ hủy quyền **đang mở**, nên không chạm `license_assignments_cancelled_needs_open`. Không có `H`: quyền cũ nhất trong đoạn được hủy trực tiếp.

Trong lúc ghi, quyền vừa mở lại tạm có khoảng vô hạn trên dòng của kỳ cũ. **Coder phải chứng minh trên Postgres thật** (VD-G5f, dòng đủ seat, có người khác ở kỳ kế) là trigger sức chứa và ràng buộc một người một seat không từ chối. Bị từ chối ⟹ GAP, dừng G3; không tự viết migration.

**Khóa.** (1) đọc chuỗi, không khóa; (2) `SeatLedgerApi.lockPeriodsAndLines` với **mọi** kỳ và dòng của chuỗi, theo `id`; (3) khóa gói qua `CatalogApi.lockSeatTarget` như `AssignmentEndService.lock` đang làm; (4) khóa các quyền theo `id`; (5) đọc lại chuỗi, đã khác ⟹ lỗi tạm thời 503.

**Cách làm.** Service mới `RevocationEndingService` trong `licensing/provisioning/revocation-completion/`, **thay chỗ** `AssignmentEndService` trong constructor của `RevocationCompletionService` (đang đúng 8 tham số). Ba dạng:

| Dạng | Khi | Kết thúc |
| --- | --- | --- |
| `PLAIN` | như nay | `AssignmentEndService.end` |
| `CARRIED` | luật G3 | các câu ghi ở trên |
| `ENDED_ALREADY` | luật mục 3 (`D24-23`) | không ghi quyền |

`planCompletion` vẫn chạy cho cả ba, để kiểm loại hoàn tất và bằng chứng; chỉ ngày `endOn` lấy từ kế hoạch. Mọi bước khác của `complete` giữ nguyên thứ tự.

**Nguồn tác vụ đi qua G3:** nghỉ việc, điều chuyển, thôi vai, ghost seat, hoàn trả, hễ tác vụ nằm trên `S` chưa bắt đầu. Đổi gói tại chỗ và seat khẩn cấp có đường kết thúc riêng, không đi qua.

### G4. Tác vụ thu hồi mở từ bảng ghost seat G2 có hạn (nợ #99, `D24-29`)

**Lỗi.** `BoardReclaimService.reclaim` mở nguồn `ABRUPT_DEPARTURE` không kèm hạn ⟹ `due_on` trống, không vào tab _Quá hạn_.

**Luật.**

- Có hồ sơ nghỉ việc chưa đóng, chưa hủy và có `revocation_due_on` ⟹ hạn đó, kể cả khi đã qua. Không có ⟹ `REVOCATION_DUE_WORKING_DAYS` ngày làm việc tính từ ngày mở việc.
- Tác vụ đã có lý do khác ⟹ hạn của tác vụ là hạn **sớm nhất** trong các lý do còn hiệu lực, như nay.
- **Nhắc quá hạn:** hôm nay lượt nhắc của ghost seat bỏ qua mọi tác vụ có lý do nghỉ việc, còn lượt nhắc của hồ sơ nghỉ chỉ thấy người có hồ sơ ⟹ người không có hồ sơ không ai nhắc. Luật: lý do nghỉ việc mà `referenceId` là **khuyến nghị ghost seat** thì lượt nhắc của ghost seat nhận; là hồ sơ nghỉ việc thì lượt nhắc của hồ sơ nhận. Mỗi tác vụ một bên nhắc.

**Cách làm.** `PersonnelApi.getOpenDepartureRevocationDue(employeeIds, tx?): Promise<Map<string, BusinessDate>>`, gọi **trong** `DecisionReclaimService` (hàm mới `departureTiming(tx, employeeId, today): Promise<{ dueOn: BusinessDate }>`), vì `BoardReclaimService` đã đủ 8 tham số. **Không** truyền `notBefore`.

## 2. Phần 2 — gia hạn ghi lùi ngày (nợ #148, #149, #155)

**Luật (`D24-22`).** Ngày quyền bắt đầu ở kỳ kế:

`ngày sang kỳ = muộn nhất trong: ngày đầu kỳ kế; valid_from của quyền; granted_on của quyền (nếu có)`

- Một công thức cho **cả ba** nơi: chọn quyền được mang (`seatsToCarry`, `carryStartOf` **[E]**), kiểm sức chứa kỳ kế, câu SQL của `AssignmentCarryRepo.carry`. Hàm TypeScript và câu SQL có test so cùng bảng ca.
- Quyền được mang sang: `valid_until` trống hoặc sau ngày sang kỳ; ngày dự kiến kết thúc trống hoặc từ ngày sang kỳ trở đi. **Bỏ** điều kiện `valid_from < ngày đầu kỳ kế`.
- Quyền cũ: ngày sang kỳ sau `valid_from` ⟹ kết thúc ngày đó. Ngày sang kỳ **bằng** `valid_from` (quyền cấp trong kỳ kế) ⟹ quyền cũ **hủy** (khoảng rỗng, `cancelled_at`), quyền mới giữ `predecessor_id` trỏ về nó để tra tiền và lịch sử vẫn thấy.
- Quyền chưa cấp xong (còn tác vụ cấp mở) ⟹ vẫn từ chối `SEATS_HAVE_OPEN_TASKS` như nay.

**#155.** Hai thuê bao hết hạn cùng workspace, trùng gói; lần ghi gia hạn thứ hai ⟹ 409 `SUBSCRIPTION_RENEWAL.PLAN_ALREADY_SERVED`, `details` gồm `planId` và `subscriptionId` đang phục vụ, ánh xạ từ `SubscriptionLineLiveTakenError` có sẵn. Không ghi kỳ hay dòng nào. **Không** đổi thứ tự chèn dòng: thứ tự đó đang dùng để chọn dòng lấy giá.

Nợ **#156** nằm ở lát C: [SPEC-D6](SPEC-D6.md) mục C3, VD-20e.

## 3. Phần 3 — tự gia hạn, khóa DB, thôi vai

### 3.1. Tự gia hạn khi còn việc thu hồi (nợ #128b, `D24-23`)

Chỉ áp cho **tự gia hạn**. IT ghi tay vẫn bị từ chối như nay.

1. Quyền có tác vụ **thu hồi** đang mở và còn lý do hiệu lực ⟹ không mang sang. Tác vụ cấp hoặc tiếp tục dùng đang mở ⟹ vẫn chặn như nay.
2. Quyền không mang sang kết thúc cùng kỳ cũ (`valid_until` = ngày đầu kỳ kế). Tác vụ vẫn mở.
3. Số seat mua ở kỳ kế giữ theo luật tự gia hạn hiện có; seat của người đó thành seat trống. Seat khẩn cấp mang sang như nay.
4. IT Admin phụ trách nhận thêm một câu trong thông báo tự gia hạn đang có: số quyền không mang sang vì đang thu hồi. Không gửi thông báo thứ hai.
5. **Hoàn tất tác vụ sau đó (`ENDED_ALREADY`):** quyền đã kết thúc vào hoặc trước hôm nay ⟹ không ghi quyền, `endedOn` = `valid_until`, vẫn đòi bằng chứng, vẫn phát `AFTER_WORK` để trả nốt tiền từ ngày đó. Quyền có ngày kết thúc **sau** hôm nay ⟹ lỗi như nay.
6. Hồ sơ nghỉ việc và danh sách việc của IT vẫn đếm quyền này là **chưa thu xong** tới khi tác vụ kết thúc, dù quyền đã hết hiệu lực: tài khoản thật ở hãng có thể còn.
7. Rút lý do thu hồi sau khi kỳ mới đã bắt đầu ⟹ tác vụ hủy, quyền **không** tự sống lại; người đó xin lại. Câu báo cho IT nói rõ điều này.

### 3.2. Khóa chéo (nợ #101, #135, #150, `D24-24`)

Lệnh gặp `40P01` ⟹ chạy lại **cả lệnh** đúng một lần, rồi mới báo 503.

- Hàm chung `retryOnceOnDeadlock(command)` ở `infrastructure/database/`: chỉ bắt `TransientDatabaseError` có `sqlState = '40P01'`. Đặt **bên ngoài** mọi bước đọc trước giao dịch, vì lệnh cấp quyền dựng kế hoạch trước khi mở giao dịch. `TransactionRunner.run` không đổi.
- Không chạy lại: `40001`, hết giờ khóa, hết giờ câu lệnh, mất kết nối, lỗi nghiệp vụ, 503 do chuỗi đã đổi.
- Bọc đúng các lệnh sau, không thêm:

| Lệnh | Chủ giao dịch |
| --- | --- |
| Mở thu hồi khi nghỉ việc | `offboarding-frame.service.ts` |
| Thu hồi khi điều chuyển | `transfer-revocation.service.ts` |
| Mở lại, thu hồi từ bảng ghost seat | `board-reclaim.service.ts` |
| Thu hồi khi thôi vai | `role-right-end.service.ts` |
| Bàn giao IT | `it-handover.service.ts` |
| Nhận việc cấp quyền | `provisioning-grant.service.ts` |
| Hoàn tất tác vụ | `provisioning-task-frame.service.ts` |

- Trước khi bọc một lệnh, coder liệt kê vào PROGRESS mọi tác dụng ngoài DB của nó và của listener nó gọi. Có tác dụng trước khi commit ⟹ GAP, không bọc lệnh đó.
- Mỗi nợ cần test hai kết nối dựng được vòng chờ trước khi sửa. Không dựng được ⟹ đóng nợ kèm bằng chứng.

### 3.3. Ba dòng còn lại

- **#143:** kiểm giả thuyết bằng test hai kết nối. Sửa `database-business.md` tầng 9 cho đúng mã: khóa theo `requestId`, rồi năm; nêu riêng lượt tính seat-tháng khóa cam kết cũ **sau** tập hiện tại.
- **#153:** trigger sức chứa của quyền xét thêm mốc `ledger_opened_on` nằm trong khoảng của quyền, như trigger seat khẩn cấp (`D23-13`). **Một migration riêng:** chép bản hàm mới nhất sau khi gói khẩn cấp merge.
- **#128(a):** lượt quét gặp cùng lỗi cổng nhiều lần chỉ ghi một dòng tổng hợp mỗi lượt. **#128(c)** (gia hạn qua Request không chép cờ quyền theo vai): chỉ đóng sau test _người vừa thôi vai, quyền theo vai có ngày kết thúc, lượt quét thôi vai chưa chạy, gửi Request tiếp tục dùng_. Gửi được ⟹ GAP kèm phương án.

## 4. Ví dụ nghiệp vụ

Hôm nay 05/12/2026 trừ khi ghi khác. Kỳ Figma hết 31/12; kỳ kế từ 01/01/2027 đã ghi sớm.

| Mã | Cho | Khi | Thì | Test |
| --- | --- | --- | --- | --- |
| VD-G1 | Lan bàn giao, ngày làm việc cuối 05/12, hồ sơ giữ `HANDING_OVER` suốt ca | IT mở thu hồi kèm khóa tài khoản ngày 05/12, rồi hoàn tất Figma | 200; tác vụ hạn 05/12, không quá hạn; quyền kết thúc 05/12; Lan vẫn đăng nhập được hôm đó | integration |
| VD-G1b | Như trên | IT mở thu hồi ngày 04/12 | 409 `CASE_NOT_BLOCKED`; không ghi | integration |
| VD-G1c | Như trên | Ghi tay khóa hộp thư ngày 05/12 | 409 `CASE_NOT_BLOCKED` như cũ | integration |
| VD-G1d | Như trên | Chỉ ghi khóa tài khoản ngày 05/12 | 200 | integration |
| VD-G1e | Như VD-G1d, đã ghi (1a), chưa có tác vụ | Super Admin dời ngày cuối sang 15/12 | 409 `REVOCATION_STARTED`, `accountLocked = true`, `revocationCount = 0`; ngày cuối, kỳ xếp phòng, hạn thu hồi không đổi | integration |
| VD-G1f | Chưa ghi (1a), có một tác vụ của hồ sơ đang chờ làm | Dời sang 15/12 | 409 như trên, `revocationCount = 1` | integration |
| VD-G1g | Có một tác vụ ghost seat, không có lý do của hồ sơ; và một tác vụ của hồ sơ đã hủy | Dời sang 15/12 | 200 như nay | integration |
| VD-G1h | Đang giữ khóa hồ sơ để ghi (1a) | Lệnh dời gửi cùng lúc, chờ khóa | Đúng một lệnh thành công; không bao giờ vừa có (1a) vừa có ngày mới | integration |
| VD-G2 | `K1` cuối cùng của Lan, ngày 05/12, có tick `MAILBOX_LOCKED` | Hoàn tất; lượt quét cùng ngày; lượt quét 06/12 | (1b) trống, trống, rồi có | integration |
| VD-G3 | Lan đã có ba tác vụ thu hồi: chờ làm, đang làm, đã xong; đã ghi (1a) | Hủy hồ sơ ngay ngày 05/12 | Tác vụ chờ làm hủy; đang làm báo IT đóng; đã xong giữ nguyên; IT được báo mở lại tài khoản | integration |
| VD-G3b | Như VD-G3, tác vụ còn lý do ghost seat | Hủy hồ sơ | Tác vụ chạy tiếp vì lý do còn lại | integration |
| VD-G4 | Lan có `A` tới 31/12 và `S` từ 01/01; đã tới mốc chặn; chưa có tác vụ | Mở thu hồi, không nêu tên | 200, đúng **một** tác vụ trên `S`; danh sách việc thiếu trống | integration |
| VD-G4b | Như trên | Nêu tên `A`; nêu cả `A` và `S` | Cả hai: một tác vụ trên `S` | integration |
| VD-G4c | Lan có ChatGPT `K1` đã hủy gia hạn, chạy tới 20/12, và Jira đang mở | Không nêu tên | Một tác vụ cho Jira, không lỗi | integration |
| VD-G4d | Chỉ còn ChatGPT `K1` chạy tới 20/12 | Không nêu tên; nêu tên | 409 `NOTHING_TO_REVOKE`; 422 `ASSIGNMENT_NOT_AVAILABLE` | unit |
| VD-G4e | Quyền hết 31/12, quyền kế tiếp do Request _tiếp tục dùng_ | Nêu tên quyền cũ | 422; không mở tác vụ trên quyền kế tiếp | unit |
| VD-G5 | `A`, `S` như VD-G4, thuê bao `FIXED`; tác vụ trên `S` đang làm | Hoàn tất ngày 05/12 | `A.valid_until = 05/12`; `S` hủy, khoảng rỗng; seat trống của dòng cũ tăng 1 từ 05/12, của dòng kỳ kế tăng 1 từ 01/01; sổ mua không đổi | integration |
| VD-G5b | Như VD-G5; cam kết 2026 còn tháng 12 giá 310.000 đ; số giữ của năm 2027 là 1.200.000 đ | Hoàn tất ngày 05/12 | Trả 270.000 đ của tháng 12 (27 ngày từ 05/12) và 1.200.000 đ của năm 2027; mỗi khoản đúng một dòng sổ | integration |
| VD-G5c | Như VD-G5, hôm nay 03/01/2027, `S` đã bắt đầu | Hoàn tất | Như hiện nay: `S` kết thúc 03/01, `A` không đổi | integration |
| VD-G5d | `A` cấp chính ngày 05/12 | Hoàn tất ngày 05/12 | `A` kết thúc 06/12, `S` hủy | integration |
| VD-G5e | Hoàn tất thu hồi trên `S` và ghi gia hạn kỳ **sau nữa** của cùng thuê bao, chạy song song, ép cả hai thứ tự | Hai kết nối | Không `40P01`. Thu hồi trước ⟹ lần ghi kia không mang quyền này. Ghi trước ⟹ bị từ chối `SEATS_HAVE_OPEN_TASKS`, hoặc thu hồi nhận 503 vì chuỗi đổi. Không thứ tự nào để lại quyền hiệu lực sau 05/12 | hai kết nối |
| VD-G5f | Ghi gia hạn sớm hai lần: `A → B → S`; dòng của mỗi kỳ đều đủ seat | Hoàn tất ngày 05/12 | `A` kết thúc 05/12; `B`, `S` đều hủy; Postgres không từ chối | integration |
| VD-G5g | Kỳ kế bắt đầu cách quãng: `A` đã hết 30/11, `S` từ 01/01 | Hoàn tất ngày 05/12 | `S` hủy, `A` không đổi, `endedOn = 05/12` | integration |
| VD-G5h | Như VD-G5, phòng cũ đã được trả tiền do điều chuyển | Hoàn tất | Khoản đã trả không trả lại | integration |
| VD-G5i | Như VD-G5, thuê bao `MEMBERS`, trả ngày 20 hằng tháng | Hoàn tất ngày 05/12 | Dòng cũ giảm 1 từ 20/12; dòng kỳ kế giảm 1 từ 01/01; mỗi dòng đúng một bút toán | integration |
| VD-G5j | Như VD-G5 | Bấm hoàn tất hai lần; và ca lỗi ngay sau khi kết thúc `A` | Lần hai bị từ chối, không ghi thêm; ca lỗi hoàn tác hết | integration |
| VD-G6 | Lan đã nghỉ, hồ sơ hạn 03/12, còn seat ChatGPT ở bảng G2 | IT mở thu hồi từ bảng | `due_on = 03/12`, có trong tab _Quá hạn_; lượt nhắc của hồ sơ nhắc, ghost seat không nhắc | integration |
| VD-G6b | Người đã nghỉ, không có hồ sơ | Như trên; rồi quét sau hạn | `due_on` = 5 ngày làm việc từ hôm nay; lượt nhắc của ghost seat nhắc đúng một lần | integration |
| VD-G7 | Kỳ mới từ 01/12; quyền của Lan có `valid_from` 25/11, cấp thật 10/12; IT ghi gia hạn 15/12 | Ghi kết quả gia hạn | Quyền cũ hết 10/12, quyền ở kỳ mới từ **10/12** | integration |
| VD-G7b | Như trên, `valid_from` = 10/12 | Như trên | Quyền cũ hủy, quyền mới từ 10/12, vẫn tra được Request gốc; phòng không chịu tiền 01/12 → 09/12 | integration |
| VD-G7c | Bảng ca: `valid_from` trước, bằng, sau ngày đầu kỳ; có, không `granted_on`; có, không ngày kết thúc | Hàm TypeScript và câu SQL | Cùng kết quả từng ca | integration |
| VD-G7d | Hai thuê bao cùng workspace, cùng gói, đều hết hạn; thuê bao thứ nhất đã gia hạn | Ghi gia hạn thuê bao thứ hai | 409 `PLAN_ALREADY_SERVED`; không có kỳ hay dòng mới | integration |
| VD-G8 | Thuê bao tự gia hạn 01/01, 5 người giữ, quyền của Lan có tác vụ thu hồi mở | Lượt quét ngày 01/01 | Kỳ mới 5 seat; 4 quyền mang sang; quyền của Lan hết 31/12; tác vụ còn mở; một thông báo, nêu 1 quyền không mang sang | integration |
| VD-G8b | Như VD-G8, lượt quét chạy lại | Lượt thứ hai | Không tạo thêm kỳ, quyền hay thông báo | integration |
| VD-G8c | Sau VD-G8, ngày 04/01 | IT hoàn tất tác vụ của Lan | 200; quyền vẫn hết 31/12; tiền trả từ 01/01; hồ sơ nghỉ của Lan từ _chưa xong_ thành _xong_ | integration |
| VD-G8d | Một người có tác vụ **cấp** mở, một người có tác vụ thu hồi mở | Lượt quét | Không tự gia hạn, như nay | integration |
| VD-G8e | IT ghi gia hạn **tay**, có tác vụ thu hồi mở | Ghi kết quả | `SEATS_HAVE_OPEN_TASKS` như nay | integration |
| VD-G9 | Hai lệnh dựng vòng chờ `40P01` | Chạy song song | Cả hai thành công; bên bị hủy chạy đúng hai lần; mỗi lệnh một dòng audit, một thông báo | hai kết nối |
| VD-G9b | Lần chạy lại cũng gặp `40P01` | Như trên | 503; lệnh chạy đúng hai lần | unit |
| VD-G9c | `40001`, hết giờ khóa, mất kết nối, lỗi nghiệp vụ | Như trên | Lệnh chạy đúng một lần | unit |
| VD-G9d | Người phụ trách đổi giữa hai lần chạy của lệnh cấp quyền | Chạy lại | Dùng người phụ trách mới | unit |
| VD-G10 | Dòng có `ledger_opened_on` giữa khoảng của quyền, chưa có bút toán | Cấp vượt số seat ở mốc đó | DB từ chối | integration |

| Mã | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-G1 | So `hôm nay > last_working_day` / chỉ đổi `openRevocations`, quên khóa tài khoản | VD-G1 / VD-G1d |
| MUT-G1b | Chỉ xét (1a) / chỉ xét tác vụ / đếm cả tác vụ đã hủy hay tác vụ lý do khác / đọc số tác vụ ngoài giao dịch | VD-G1f / VD-G1e / VD-G1g / VD-G1h |
| MUT-G2 | Dùng hàm mới cho khóa hộp thư ghi tay / hệ thống ghi không xét mốc chặn | VD-G1c / VD-G2 |
| MUT-G2b | Rút lý do chỉ khi mốc chặn hiệu lực | VD-G3 |
| MUT-G3 | Bỏ lọc quyền còn mở | VD-G4, VD-G4c |
| MUT-G4 | Không quy quyền gốc về quyền mang sang / đi qua cả cạnh `REQUEST` | VD-G4b / VD-G4e |
| MUT-G5 | Không kết thúc `H` / chỉ hủy `S`, quên `B` | VD-G5 / VD-G5f |
| MUT-G6 | `endedOn` lấy từ `S` | VD-G5b |
| MUT-G7 | Áp nhánh mới cả khi `S` đã bắt đầu | VD-G5c |
| MUT-G7b | Ghi giảm sổ mua chỉ theo dòng của tác vụ | VD-G5i |
| MUT-G8 | Bỏ hạn của hồ sơ, luôn dùng hạn thường / không bên nào nhắc | VD-G6 / VD-G6b |
| MUT-G9 | Bỏ `granted_on` / bỏ `valid_from` khỏi công thức | VD-G7 / VD-G7b |
| MUT-G10 | Mang cả quyền đang thu hồi / bỏ qua mọi tác vụ mở / áp cho cả ghi tay | VD-G8 / VD-G8d / VD-G8e |
| MUT-G11 | `ENDED_ALREADY` vẫn gọi `end` / quyền đã hết không còn đếm là chưa thu xong | VD-G8c |
| MUT-G12 | Chạy lại không giới hạn / chạy lại mọi lỗi tạm thời / chỉ chạy lại giao dịch, dùng kế hoạch cũ | VD-G9b / VD-G9c / VD-G9d |

## 5. Câu mở cho Owner

Không còn câu mở. G1d đã chốt ở `D24-39`.

## 6. Lịch sử

| Bản | Ngày | Thay đổi |
| --- | --- | --- |
| 0.4 | 24/12 | `D24-39`: G1d từ chối dời, VD-G1e → G1h, MUT-G1b. Hết câu mở |
| 0.3 | 24/12 | Viết lại theo EGM 0.2: G1b, G1c, chuỗi gia hạn riêng, dùng lại `takeBack`, ba dạng kết thúc, sổ `MEMBERS`, nhắc quá hạn, một công thức ngày sang kỳ, hoàn tất tác vụ trên quyền đã hết, chạy lại cả lệnh |
| 0.2 | 24/12 | `D24-22` → `D24-24` |
| 0.1 | 24/12 | Bản đầu |
