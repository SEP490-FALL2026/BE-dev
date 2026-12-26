# SPEC Đợt 6 lát G — thu hồi, gia hạn, khóa DB

- **Bản:** 0.8 (25/12/2026). **Chưa giao code.** Owner đã duyệt thiết kế (`D25-37` điểm 3, 4, 5). Đã qua EGM ba vai chính hai lần, bốn vai nhẹ và readiness một lần ([tổng hợp](egm/00-TONG-HOP.md)).
- **Mã đối chiếu:** `origin/dev` `f40d30661`. Gói khẩn cấp đã vào `dev` (#321); tên có **[E]** là phần gói đó thêm, đã kiểm có mặt trên `dev` ngày 25/12.
- **Quyết định:** `D24-5`, `D18-AN` (#123), `D24-22` (#148, #149), `D24-23` (#128b), `D24-24` (khóa DB), `D24-29` (#99), `D24-39` (G1d). Nguồn dòng nợ: [TRIAGE](research/TRIAGE-NO-2026-12-24.md).
- **Vùng nhạy cảm:** quyền, thu hồi, tiền trả lại, khóa. SPEC đọc được hai nghĩa ⟹ GAP, dừng task đó.
- **Bắt đầu ngay** (`D26-2`), theo [PLAN-D6](PLAN-D6.md) mục 1. Máy chủ 5B cũng sửa `licensing/public`, `licensing/assignment`, `optimization/` và thêm một migration; khi 5B xong, Bảo gộp 5B vào nhánh chung và giải xung đột.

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

**Lỗi.** Hạn thu hồi là ngày làm việc cuối, nhưng `revocationSelection` đòi `isBlocked`, mà mốc chặn của hồ sơ `WITH_LAST_DAY` là ngày **kế tiếp**. Tác vụ của các hồ sơ đó sinh ra đã quá hạn.

**Luật.** Hồ sơ `HANDING_OVER`, `access_block_mode = WITH_LAST_DAY`, `hôm nay ≥ last_working_day` ⟹ IT Admin được:

1. mở thu hồi (`openRevocations`);
2. ghi khóa tài khoản công ty (1a), kèm lệnh mở thu hồi hoặc ghi riêng;
3. nhận và hoàn tất tác vụ như thường; quyền kết thúc đúng ngày hoàn tất.

Không đổi: hạn vẫn là ngày làm việc cuối; đăng nhập SaaS-Sentry vẫn chặn từ ngày kế tiếp; đóng hồ sơ vẫn đòi `isBlocked`; `accessBlocked` trong API giữ nghĩa cũ. Trước ngày làm việc cuối ⟹ vẫn `CASE_NOT_BLOCKED`.

**G1b. Khóa hộp thư (1b) chỉ được ghi từ mốc chặn, cả khi hệ thống tự ghi.** Hôm nay `systemMailboxLockDue` không xét mốc chặn, nên hoàn tất `K1` cuối cùng trong ngày cuối sẽ khóa hộp thư ngay hôm đó. Thêm điều kiện `isBlocked` vào hàm này; `MAILBOX_LOCKED` đã tick được giữ trên tác vụ, và `MailboxLockSettlement` ghi (1b) ở lượt quét đầu tiên sau mốc chặn.

**G1c. Hủy hồ sơ nghỉ sau khi đã thu hồi trong ngày cuối.** Hôm nay `settleBlock` chỉ rút lý do thu hồi khi mốc chặn đã hiệu lực, nên người ở lại vẫn bị thu hồi. Luật:

- Rút lý do thu hồi của hồ sơ **không** phụ thuộc mốc chặn. Tìm theo tác vụ có lý do mang nguồn và `referenceId` của hồ sơ, không theo danh sách quyền đang giữ, để không sót quyền đã kết thúc.
- Kết quả theo luật rút lý do hiện có: chờ làm ⟹ hủy; đang làm ⟹ IT đóng tay, báo IT; còn lý do khác ⟹ chạy tiếp; đã xong ⟹ giữ, đếm vào `alreadyDone`. Quyền đã thu **không** tự cấp lại.
- Đã ghi (1a) mà hủy, **trong ngày cuối hay sau mốc chặn** ⟹ báo IT mở lại tài khoản công ty, kể cả khi không còn tác vụ nào đang làm. Hôm nay hệ thống không báo việc này ở ca nào: `DEPARTURE_REVOCATION_IT_CLOSE` chỉ gửi khi còn tác vụ đang làm và chỉ nói về tác vụ. Dùng mã thông báo mới `DEPARTURE_CANCELLED_REOPEN_ACCOUNT` (`caseId`, `employeeId`), cùng người nhận, một lần cho mỗi hồ sơ. Hai việc độc lập: có thể gửi cả hai, một, hoặc không.
- Phần chỉ dành cho người đã bị chặn đăng nhập (mở khóa đăng nhập, máy) vẫn theo `inForce`.
- `alreadyDone` trong câu trả lời nay đếm **mọi** tác vụ `COMPLETED` của hồ sơ, gồm quyền không còn giữ. Test cũ `offboarding-cancel-after-last-day` có hai tác vụ đã xong ⟹ kỳ vọng đổi từ 1 thành 2; số dòng nhật ký và audit giữ nguyên.

**G1d. Đã bắt đầu thu hồi thì không dời ngày làm việc cuối (`D24-39`).** Áp cho cả dời muộn hơn và sớm hơn.

- _Đã bắt đầu_ = hồ sơ đã ghi (1a), **hoặc** có ít nhất một tác vụ thu hồi mang lý do **chưa rút** của hồ sơ này, ở trạng thái `QUEUED`, `RETRY_SCHEDULED`, `IN_PROGRESS`, `FAILED` hay `COMPLETED`; đếm mỗi tác vụ một lần. Tác vụ `CANCELLED`, `CLOSED_FAILED` không tính. Tác vụ chỉ có lý do khác (ghost seat, đổi gói) không tính.
- Từ chối 409 `OFFBOARDING_CASE.REVOCATION_STARTED`, `details`: `accountLocked`, `revocationCount`. Không ghi gì.
- Thứ tự trong `changeLastDayRefusal`: ngay sau `LAST_DAY_ALREADY_PASSED`, trước kiểm lý do và căn cứ.
- Đọc số tác vụ và (1a) trong **cùng giao dịch**, sau khi đã khóa hồ sơ, bằng `listRevocationsOfReference`. Bước đọc thăm dò trước khi khóa (`seen` của `OffboardingFrame`) được giữ, miễn quyết định dựa trên bản đọc sau khóa. Lệnh mở thu hồi và ghi (1a) cũng khóa hồ sơ trước, nên hai lệnh đồng thời luôn có một bên thấy kết quả của bên kia.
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
- **Đếm quyền: một chuỗi gia hạn là một quyền.** Quyền đã có quyền kế tiếp trong chuỗi gia hạn thì không đếm riêng. Áp cho cả bốn số: số quyền đang giữ, `withoutTask`, số quyền chưa thu xong (danh sách, chi tiết, nhắc quá hạn, điều kiện đóng hồ sơ), và số `K1` chưa thu xong. Hôm nay `A` và `S` bị đếm thành hai.
  - Trước khi mở thu hồi: đang giữ 1, thiếu tác vụ 1, chưa thu xong 1. Đã mở trên `S`: thiếu 0, chưa xong 1. Hoàn tất: chưa xong 0.
- Điều chuyển đã bỏ qua `AssignmentNotOpenError`; không đổi.

**Cách làm.** `PersonalSeat.validUntil` đã có. Chuỗi lấy bằng `LicensingApi.renewalCarryChainsOf` **[E]**, gọi một lần cho mọi quyền có `validUntil ≠ null`. Hàm trả một **tập** mã, gồm cả quyền gốc, không có thứ tự: đích là quyền trong tập, khác quyền gốc, còn mở và nằm trong danh sách quyền của người đó; không có đúng một đích ⟹ coi như không có. Không thêm hàm công khai mới, không dùng `liveSuccessorOf` (hàm đó đi qua cả cạnh `REQUEST`, `HANDOVER`). Luật chọn nằm trong `revocationSelection`.

**Bước đầu tiên của coder:** trên mã cũ, dựng dữ kiện VD-G4 rồi gọi **thẳng** lệnh mở thu hồi, chưa kiểm số đếm, và cho thấy nó đỏ với 422 (hồ sơ phải đã ghi (1a), nếu không mã cũ dừng sớm hơn ở 409 `ACCOUNT_LOCK_NOT_RECORDED`). Ra kết quả khác ⟹ ghi dữ kiện và mã thật vào PROGRESS, GAP, dừng G2.

### G3. Thu hồi sau khi đã ghi gia hạn sớm (nợ #154)

**Lỗi (đã tái hiện ở review khẩn cấp, A-08).** Ngày 05/12 IT hoàn tất thu hồi trên `S` ⟹ `S` thành `[01/01, 02/01)`, còn `A` vẫn hiệu lực tới 01/01. Lan bị ghi giữ Figma thêm 27 ngày, phòng chịu thêm tiền, và một ngày của kỳ mới.

**Luật.** Hoàn tất thu hồi trên quyền `S` có `source = RENEWAL_CARRY` và `effectiveFrom > hôm nay`:

1. Đi ngược chuỗi gia hạn từ `S` cho tới quyền `H` đang hiệu lực hôm nay (`valid_from ≤ hôm nay < valid_until`), hoặc tới cạnh đầu tiên không hợp lệ thì dừng.
2. Mọi quyền chưa bắt đầu trong đoạn đó bị hủy, từ mới tới cũ. Có `H`: mở lại `H` rồi kết thúc `H` ngày `max(hôm nay, H.valid_from + 1)`. Đây là `endedOn` của tác vụ và mốc trả tiền.
3. Không có `H`: chỉ hủy đoạn chưa bắt đầu; `endedOn = hôm nay`.
4. Audit: `LICENSE_ASSIGNMENT.ENDED` cho `H`; `LICENSE_ASSIGNMENT.CANCELLED` cho từng quyền bị hủy; đều kèm `revocationTaskId`.
5. **Tiền:** `AFTER_WORK` nhận `endedOn` ở bước 2–3 và chuỗi tra tiền của `S` (`chainOf`, lấy **trước** khi ghi). Hai chuỗi khác nhau: chuỗi gia hạn quyết định **sửa** quyền nào; chuỗi tra tiền quyết định **trả** cam kết nào. Mỗi cam kết chỉ trả phần còn trả được theo luật `revocationBreakdown` hiện có; khoản đã trả do điều chuyển không trả lại lần nữa.
6. **Sổ seat không ghi giảm.** Chỉ thuê bao số seat cố định (`FIXED`) có quyền mang sang chưa bắt đầu: thuê bao đếm theo thành viên bị từ chối gia hạn sớm (`NOT_RENEWABLE`, `MEMBER_COUNTED`). `recordMemberReduction` giữ nguyên cho dạng `PLAIN`, không gọi ở hai dạng kia.

`S` **đã** bắt đầu, và mọi quyền khác: không đổi.

**Các câu ghi, theo thứ tự.** Dùng lại `AssignmentCarryRepo.takeBack(tx, <quyền trước>, 'CANCELLED', now)`, hàm đang chạy khi lần cấp không thành: nó hủy quyền mang sang còn mở và mở lại quyền trước. Với `A → B → S`: `takeBack(B)`, `takeBack(A)`, rồi kết thúc `A`. Mỗi bước chỉ hủy quyền **đang mở**, nên không chạm `license_assignments_cancelled_needs_open`. Không có `H`: quyền cũ nhất trong đoạn được hủy trực tiếp bằng `AssignmentRepo.markCancelled`.

`takeBack` trả `true` ngay cả khi quyền trước không mở lại được, và bản ghi `H` đọc từ trước vẫn mang ngày kết thúc cũ. Vì vậy sau mỗi lần gọi phải **đọc lại**: quyền sau đã hủy, quyền trước đang mở; sai ⟹ lỗi, hoàn tác cả lệnh. `AssignmentEndService.end` nhận bản `H` vừa đọc lại.

Trong lúc ghi, quyền vừa mở lại tạm có khoảng vô hạn trên dòng của kỳ cũ. **Coder phải chứng minh trên Postgres thật** (VD-G5f) là trigger sức chứa và ràng buộc một người một seat không từ chối. Trigger đếm theo từng thuê bao, nên ca kiểm phải đặt trên **chính dòng vừa mở lại**: sức chứa **sát ngưỡng** (đúng số seat đang dùng) và có seat khẩn cấp. Không cần ca _giảm seat sau ngày `B` hết_: dữ liệu đó không ghi được. Dòng còn mở thì `B` còn mở nên `seat_changes_check_capacity` từ chối; dòng đã đóng thì `seat_changes_effective_on_in_service` từ chối. Bị từ chối ⟹ GAP, dừng G3; không tự viết migration.

**Khóa.** (1) đọc chuỗi, không khóa; (2) `SeatLedgerApi.lockPeriodsAndLines` với **mọi** kỳ và dòng của chuỗi, theo `id`; (3) khóa gói qua `CatalogApi.lockSeatTarget` như `AssignmentEndService.lock` đang làm; (4) khóa các quyền theo `id`; (5) đọc lại chuỗi, đã khác ⟹ lỗi tạm thời 503.

**Cách làm.** Service mới `RevocationEndingService` trong `licensing/provisioning/revocation-completion/`, **thay chỗ** `AssignmentEndService` trong constructor của `RevocationCompletionService` (đang đúng 8 tham số), và tự giữ `AssignmentEndService`. `recordAccessCut` (ghi ngày cắt `K1`) cũng dùng tham số đó: service mới có thêm đường `lock` và `shorten` chuyển thẳng xuống, hành vi không đổi. Ba dạng:

| Dạng | Khi | Kết thúc |
| --- | --- | --- |
| `PLAIN` | như nay | `AssignmentEndService.end` |
| `CARRIED` | luật G3 | các câu ghi ở trên |
| `ENDED_ALREADY` | luật mục 3 (`D24-23`) | không ghi quyền |

`planCompletion` vẫn chạy cho cả ba, để kiểm loại hoàn tất và bằng chứng; ngày kết thúc của `CARRIED` và `ENDED_ALREADY` lấy từ kế hoạch, không lấy `endOn` của hàm này (hàm tính sàn theo ngày bắt đầu của `S`). Mọi bước khác của `complete` giữ nguyên thứ tự.

**Nguồn tác vụ đi qua G3:** nghỉ việc, điều chuyển, thôi vai, ghost seat, hoàn trả, hễ tác vụ nằm trên `S` chưa bắt đầu. Đổi gói tại chỗ và seat khẩn cấp có đường kết thúc riêng, không đi qua.

### G4. Tác vụ thu hồi mở từ bảng ghost seat G2 có hạn (nợ #99, `D24-29`)

**Lỗi.** `BoardReclaimService.reclaim` mở nguồn `ABRUPT_DEPARTURE` không kèm hạn ⟹ `due_on` trống, không vào tab _Quá hạn_.

**Luật.**

- Có hồ sơ nghỉ việc chưa đóng, chưa hủy và có `revocation_due_on` ⟹ hạn đó, kể cả khi đã qua. Không có ⟹ `REVOCATION_DUE_WORKING_DAYS` ngày làm việc tính từ ngày mở việc.
- Tác vụ đã có lý do khác ⟹ hạn của tác vụ là hạn **sớm nhất** trong các lý do còn hiệu lực, như nay.
- **Nhắc quá hạn:** hôm nay lượt nhắc theo tác vụ bỏ qua mọi tác vụ có lý do nghỉ việc, còn lượt nhắc theo hồ sơ chỉ thấy người có hồ sơ ⟹ người không có hồ sơ không ai nhắc. Luật, xét theo thứ tự:
  1. tác vụ còn lý do nghỉ việc hiệu lực mà nguồn là **hồ sơ** ⟹ lượt theo hồ sơ nhắc, như nay;
  2. tác vụ còn lý do nghỉ việc hiệu lực mà nguồn là **khuyến nghị ghost seat**: hôm nay lượt theo hồ sơ **sẽ** nhắc người đó (hồ sơ đã quá hạn và còn quyền chưa thu xong, đúng điều kiện `overdueCases`) ⟹ lượt theo tác vụ nhường; không ⟹ lượt theo tác vụ nhắc, mã `REVOCATION_TASK_OVERDUE`. Có hồ sơ mà hồ sơ chưa tới hạn thì chưa ai nhắc, nên không được nhường;
  3. tác vụ khác ⟹ như nay.

  Không ai bị nhắc hai lần cho một quyền trong một ngày. `licensing` không đọc bảng của `personnel`: hỏi qua một điểm mở rộng mới, `personnel` trả lời.

**Cách làm.** `PersonnelApi.getOpenDepartureRevocationDue(employeeIds, tx?): Promise<Map<string, BusinessDate>>`, gọi **trong** `DecisionReclaimService` (hàm mới `departureTiming(tx, employeeId, today): Promise<{ dueOn: BusinessDate }>`; `GhostSeatRecord.employeeId` có thể trống ⟹ dùng hạn thường, không hỏi `personnel`), vì `BoardReclaimService` đã đủ 8 tham số. **Không** truyền `notBefore`.

## 2. Phần 2 — gia hạn ghi lùi ngày (nợ #148, #149, #155)

**Luật (`D24-22`).** Ngày quyền bắt đầu ở kỳ kế:

`ngày sang kỳ = muộn nhất trong: ngày đầu kỳ kế; valid_from của quyền; granted_on của quyền (nếu có)`

- Một công thức cho **cả ba** nơi: chọn quyền được mang (`seatsToCarry`, `carryStartOf` **[E]**), kiểm sức chứa kỳ kế, câu SQL của `AssignmentCarryRepo.carry`. Hàm TypeScript và câu SQL có test so cùng bảng ca.
- Quyền được mang sang: `valid_until` trống hoặc sau ngày sang kỳ; ngày dự kiến kết thúc trống hoặc từ ngày sang kỳ trở đi. **Bỏ** điều kiện `valid_from < ngày đầu kỳ kế` với quyền **còn mở**.
- Quyền có `valid_from` từ ngày đầu kỳ kế trở đi mà **đã ghi ngày kết thúc** ⟹ ở lại kỳ cũ như nay. Trigger `license_assignments_cancelled_needs_open` chỉ cho hủy quyền còn mở, và quyền này đã hoặc sắp hết, không cần chỗ ở kỳ mới.
- Quyền cũ: ngày sang kỳ sau `valid_from` ⟹ kết thúc ngày đó. Ngày sang kỳ **bằng** `valid_from` (quyền cấp trong kỳ kế) ⟹ quyền cũ **hủy** (khoảng rỗng, `cancelled_at`), quyền mới giữ `predecessor_id` trỏ về nó để tra tiền và lịch sử vẫn thấy.
- Quyền chưa cấp xong (còn tác vụ cấp mở): từ chối như nay, và nay áp cả cho quyền bắt đầu **từ** ngày đầu kỳ kế trở đi. Trước đây quyền này bị bỏ lại ở kỳ đã đóng, cấp xong thì nằm trên thuê bao không còn chạy (nợ #149). Thứ tự kiểm giữ nguyên: thiếu chỗ ⟹ `EXCESS_NOT_REVOKED`, rồi mới tới `SEATS_HAVE_OPEN_TASKS`.
- `carriedPast` (quyền có ngày cuối không quá ngày gia hạn thì ở lại) giữ nguyên, chạy sau `seatsToCarry`. `seatsToCarry` còn một nơi gọi nữa, `AssignmentService.carryToNextPeriod` (cấp quyền khi kỳ kế đã ghi sớm): quyền ở đó luôn bắt đầu trước kỳ kế nên kết quả không đổi, có test giữ chỗ.

**Kỳ vọng cũ bị thay, có căn cứ `D24-22`** (quyết sau gói tài khoản khẩn cấp):

| Test hiện có | Đổi thành |
| --- | --- |
| `assignment.policy.spec.ts`, ca `starts-on` | quyền mở bắt đầu đúng ngày đầu kỳ **được** mang |
| VD-36c của gói khẩn cấp (`carryStartOf`, quyền thường cấp 08/01, kỳ từ 06/01) | ngày sang kỳ là 08/01; quyền hết 07/01 không được mang |
| MUT-39 của gói khẩn cấp | bỏ: hành vi đó nay là luật |
| VD-36d(e), quyền đổi gói chờ cấp từ đúng 06/01, dòng kỳ kế mua 1 seat, đã có một người giữ | 409 `EXCESS_NOT_REVOKED` như ca (c); thêm ca mua 2 seat ⟹ `SEATS_HAVE_OPEN_TASKS` |

VD-36, 36b, 36d(a, b, c, d, f), 36e giữ nguyên kỳ vọng.

**#155.** Hai thuê bao hết hạn cùng workspace, trùng gói; lần ghi gia hạn thứ hai ⟹ 409 `SUBSCRIPTION_RENEWAL.PLAN_ALREADY_SERVED`, `details` gồm `planId` và `subscriptionId` đang phục vụ. `catalog` hỏi `findLive` **trước** khi chèn từng dòng và báo bằng một lỗi công khai mới; lỗi trùng do hai lệnh ghi cùng lúc thì giao dịch đã hỏng, không hỏi thêm được, nên `subscriptionId = null`. Không ghi kỳ hay dòng nào. **Không** đổi thứ tự chèn dòng: thứ tự đó đang dùng để chọn dòng lấy giá.

Nợ **#156** nằm ở lát C: [SPEC-D6](SPEC-D6.md) mục C3, VD-20e.

## 3. Phần 3 — tự gia hạn, khóa DB, thôi vai

### 3.1. Tự gia hạn khi còn việc thu hồi (nợ #128b, `D24-23`)

Chỉ áp cho **tự gia hạn**. IT ghi tay vẫn bị từ chối như nay.

1. Quyền có tác vụ **thu hồi** đang mở và còn lý do hiệu lực, **không** có tác vụ loại khác đang mở ⟹ không mang sang. Có tác vụ cấp hoặc tiếp tục dùng đang mở, dù có thêm tác vụ thu hồi ⟹ vẫn chặn như nay. Tác vụ thu hồi còn mở mà lý do đã rút hết (chờ IT đóng tay) cũng vẫn chặn như nay.
2. Quyền không mang sang kết thúc cùng kỳ cũ (`valid_until` = ngày đầu kỳ kế). Tác vụ vẫn mở. Chỉ áp cho quyền bắt đầu **trước** ngày đầu kỳ kế; quyền bắt đầu từ ngày đó trở đi mà đang thu hồi ⟹ chặn tự gia hạn như nay (`SEATS_HAVE_OPEN_TASKS`), lượt quét sau thử lại.
3. Số seat mua ở kỳ kế giữ theo luật tự gia hạn hiện có; seat của người đó thành seat trống. Seat khẩn cấp mang sang như nay.
4. Thông báo tự gia hạn đang có (`SUBSCRIPTION_AUTO_RENEWAL_INCIDENT`) thêm số quyền không mang sang vì đang thu hồi; bằng 0 thì câu đó không hiện. Người nhận và khóa chống lặp không đổi, không gửi thông báo thứ hai.
5. **Hoàn tất tác vụ sau đó (`ENDED_ALREADY`):** không ghi quyền, `endedOn` = `valid_until`, vẫn đòi bằng chứng, vẫn phát `AFTER_WORK` để trả nốt tiền từ ngày đó. Chỉ nhận khi **đủ** bốn điều: quyền không thất bại, không hủy; `valid_until ≤ hôm nay`; thuê bao của quyền đã có kỳ kế và `valid_until` bằng đúng ngày đầu kỳ kế; không có quyền nào nối tiếp nó, kể cả do đổi gói tại chỗ (`predecessor_id` hoặc `switch_source_assignment_id` trỏ về nó, chưa thất bại, chưa hủy). Bốn điều này không cần biết **vì sao** quyền hết: quyền đã hết, không ai dùng tiếp, IT xác nhận đã gỡ tài khoản thì trả tiền từ ngày hết là đúng. Thiếu một điều ⟹ lỗi như nay, không phát `AFTER_WORK`.
6. Hồ sơ nghỉ việc và danh sách việc của IT vẫn đếm quyền này là **chưa thu xong** tới khi tác vụ kết thúc, dù quyền đã hết hiệu lực: tài khoản thật ở hãng có thể còn. _Còn đếm_ = có tác vụ thu hồi còn lý do hiệu lực ở trạng thái chờ, đang làm hoặc lỗi; tác vụ đã xong, đã hủy hay đã đóng vì không làm được thì thôi đếm.
7. Rút lý do thu hồi sau khi kỳ mới đã bắt đầu ⟹ tác vụ xử lý theo `withdrawalOutcome` như mọi lần rút (hủy, chạy tiếp vì còn lý do khác, hoặc IT đóng tay). Ở mọi nhánh, quyền **không** tự sống lại; người đó xin lại. Audit khi hủy tác vụ hôm nay ghi cứng `assignmentStillOpen: true`: đổi thành trạng thái thật của quyền.

### 3.2. Khóa chéo (nợ #101, #135, #150, `D24-24`)

Lệnh gặp `40P01` ⟹ chạy lại **cả lệnh** đúng một lần, rồi mới báo 503.

- Hàm chung `retryOnceOnDeadlock(command)` ở `infrastructure/database/`: chỉ bắt `TransientDatabaseError` có `sqlState = '40P01'`. Đặt **bên ngoài** mọi bước đọc trước giao dịch, vì lệnh cấp quyền dựng kế hoạch trước khi mở giao dịch. `TransactionRunner.run` không đổi.
- Không chạy lại: `40001`, hết giờ khóa, hết giờ câu lệnh, mất kết nối, lỗi nghiệp vụ, 503 do chuỗi đã đổi.
- Bọc đúng các lệnh sau, ở **hàm vào của lệnh**. Không bọc khung dùng chung (`OffboardingFrame.run`, `ProvisioningTaskFrame.work`): khung đó còn phục vụ những lệnh không có trong bảng.

| Lệnh | Hàm được bọc |
| --- | --- |
| Mở thu hồi khi nghỉ việc | `OffboardingRevocationService.openRevocations` |
| Thu hồi khi điều chuyển | `TransferRevocationService.reopen`; từng giao dịch của một điều chuyển trong `sweep` |
| Thu hồi, mở lại từ bảng ghost seat | `BoardReclaimService.reclaim`, phần giao dịch |
| Thu hồi khi thôi vai | `RoleRightEndService.ask`, bên trong chỗ bắt lỗi ghi log |
| Bàn giao IT | `ItHandoverService.handOver` |
| Nhận việc cấp quyền | `ProvisioningGrantService.grant`, gồm cả bước dựng kế hoạch |
| Hoàn tất tác vụ | `ProvisioningService.complete`, `RevocationCompletionService.complete` |

- Phần đọc dữ liệu trả về sau khi commit nằm **ngoài** vòng chạy lại. `ProvisioningGrantService` có sẵn vòng thử lại cho `ForwardPeriodsMovedError`: giữ nguyên, không tính vào số lần của `40P01`.
- Trước khi bọc một lệnh, coder liệt kê vào PROGRESS mọi tác dụng ngoài DB của nó và của listener nó gọi. Có tác dụng trước khi commit ⟹ GAP, không bọc lệnh đó.
- Mỗi nợ cần test hai kết nối dựng được vòng chờ trước khi sửa. Không dựng được ⟹ đóng nợ kèm bằng chứng. Cách dựng, để không kết luận nhầm:
  - **#101, #135:** lệnh mở thu hồi thứ nhất dừng ngay **sau** lần tìm tác vụ đầu trả về trống. Kết nối hai tạo tác vụ và commit. Lệnh thứ nhất khóa kỳ và quyền. Kết nối hai mở giao dịch làm tác vụ: giữ khóa tác vụ, chờ khóa kỳ. Thả lệnh thứ nhất chạy lần tìm thứ hai. Dựng sẵn tác vụ từ đầu, hay cho hai lệnh mở chạy đua, đều không chạm vòng chờ này.
  - **#150:** bàn giao giữ khóa nhân viên phụ trách rồi chờ khóa kỳ; lệnh cấp giữ khóa kỳ rồi ghi tác vụ trỏ tới nhân viên đó.

### 3.3. Ba dòng còn lại

- **#143:** kiểm giả thuyết bằng test hai kết nối. Dựng được `40P01` ⟹ GAP kèm phương án; không dựng được sau khi ép đủ hai thứ tự ⟹ đóng nợ kèm test. Sửa `database-business.md` tầng 9 cho đúng mã: khóa theo `requestId`, rồi năm; nêu riêng lượt tính seat-tháng khóa cam kết cũ **sau** tập hiện tại.
- **#153:** trigger sức chứa của quyền xét thêm mốc `ledger_opened_on` nằm trong khoảng của quyền, như trigger seat khẩn cấp (`D23-13`). **Một migration riêng:** chép bản hàm mới nhất sau khi gói khẩn cấp merge.
- **#128(a):** trong một lượt quét thôi vai, lỗi nghiệp vụ của cổng thu hồi gom theo **mã lỗi**: cuối lượt ghi mỗi mã một dòng, kèm số quyền gặp. Lỗi khác (hạ tầng, lỗi lạ) ghi từng cái như nay. Test: hai quyền cùng mã, một quyền khác mã ⟹ hai dòng. **#128(c)** (gia hạn qua Request không chép cờ quyền theo vai): chỉ đóng sau test _người vừa thôi vai; quyền theo vai **còn mở** (`valid_until` trống), có `expected_end_date` trong cửa sổ tiếp tục dùng; lượt quét thôi vai chưa chạy; gửi Request tiếp tục dùng qua luồng thật_. Bị từ chối ⟹ ghi mã lỗi rồi đóng. Gửi được ⟹ GAP kèm phương án.

## 4. Ví dụ nghiệp vụ

Hôm nay 05/12/2026 (thứ Bảy) trừ khi ghi khác. Dữ kiện _kỳ Figma hết 31/12, kỳ kế từ 01/01/2027 đã ghi sớm_ chỉ áp cho VD-G1i, nhóm VD-G4, nhóm VD-G5 và ca dẫn chiếu tới chúng; ca khác theo cột _Cho_ của chính nó. VD-G1 → VD-G3c dùng quyền Figma mở bình thường, **chưa** ghi gia hạn, để không phụ thuộc G3. Mã lỗi viết tắt thuộc nhóm `OFFBOARDING_CASE.*`, trừ khi ghi khác.

| Mã | Cho | Khi | Thì | Test |
| --- | --- | --- | --- | --- |
| VD-G1 | Lan bàn giao, ngày làm việc cuối 05/12, hồ sơ giữ `HANDING_OVER` suốt ca | IT mở thu hồi kèm khóa tài khoản ngày 05/12, rồi hoàn tất Figma | 200; tác vụ hạn 05/12, không quá hạn; quyền kết thúc 05/12; Lan vẫn đăng nhập được hôm đó | integration |
| VD-G1b | Như trên | IT mở thu hồi ngày 04/12 | 409 `CASE_NOT_BLOCKED`; không ghi | integration |
| VD-G1c | Như trên | Ghi tay khóa hộp thư ngày 05/12 | 409 `CASE_NOT_BLOCKED` như cũ | integration |
| VD-G1d | Như trên | Chỉ ghi khóa tài khoản ngày 05/12 | 200 | integration |
| VD-G1e | Như VD-G1d, đã ghi (1a), chưa có tác vụ | Super Admin dời ngày cuối sang 15/12 | 409 `REVOCATION_STARTED`, `accountLocked = true`, `revocationCount = 0`; ngày cuối, kỳ xếp phòng, hạn thu hồi không đổi | integration |
| VD-G1f | Chưa ghi (1a), có một tác vụ của hồ sơ đang chờ làm (dữ liệu dựng thẳng vào DB: lệnh mở thu hồi luôn đòi (1a)) | Dời sang 15/12 | 409 như trên, `revocationCount = 1` | integration |
| VD-G1g | Có một tác vụ ghost seat, không có lý do của hồ sơ; và một tác vụ của hồ sơ đã hủy | Dời sang 15/12 | 200 như nay | integration |
| VD-G1h | Giao dịch thứ nhất đang giữ khóa hồ sơ và (a) ghi (1a); (b) thêm một tác vụ của hồ sơ, dựng thẳng vào DB, không có (1a) | Lệnh dời gửi trong lúc đó, chờ khóa; giao dịch thứ nhất commit | (a) 409, `accountLocked = true`; (b) 409, `accountLocked = false`, `revocationCount = 1`. Ngày cuối không đổi | integration |
| VD-G1i | Quyền Figma có `A`, `S` như VD-G4; ngày cuối 05/12 | IT mở thu hồi kèm khóa tài khoản, rồi hoàn tất, cùng ngày | Như VD-G5: `A` hết 05/12, `S` hủy; hạn 05/12. Làm sau task G3 | integration |
| VD-G2 | `K1` cuối cùng của Lan, ngày 05/12, có tick `MAILBOX_LOCKED` | Hoàn tất; lượt quét cùng ngày; lượt quét 06/12 | (1b) trống, trống, rồi có | integration |
| VD-G3 | Lan đã có ba tác vụ thu hồi: chờ làm, đang làm, đã xong; đã ghi (1a) | Hủy hồ sơ ngay ngày 05/12 | Tác vụ chờ làm hủy; đang làm báo IT đóng; đã xong giữ nguyên, đếm `alreadyDone = 1` dù quyền không còn giữ; IT nhận đúng một thông báo mở lại tài khoản và một thông báo đóng tác vụ | integration |
| VD-G3b | Như VD-G3, tác vụ còn lý do ghost seat | Hủy hồ sơ | Tác vụ chạy tiếp vì lý do còn lại | integration |
| VD-G3c | Đã ghi (1a), chưa có tác vụ nào; ba ca: hủy trong ngày cuối, hủy sau mốc chặn, chưa ghi (1a) | Hủy hồ sơ | Hai ca đầu: một thông báo mở lại tài khoản, không có thông báo đóng tác vụ; ca ba: không thông báo nào | integration |
| VD-G4 | Lan có `A` tới 31/12 và `S` từ 01/01; đã tới mốc chặn, đã ghi (1a); chưa có tác vụ | Đọc hồ sơ; mở thu hồi, không nêu tên; đọc lại | Trước: đang giữ 1, thiếu tác vụ 1, chưa thu xong 1. Lệnh 200, đúng **một** tác vụ trên `S`. Sau: thiếu 0, chưa xong 1 | integration |
| VD-G4b | Như trên | Nêu tên `A`; nêu tên `S`; nêu cả hai; mỗi ca một bộ dữ liệu riêng | Cả ba: một tác vụ trên `S` | integration |
| VD-G4c | Lan có ChatGPT `K1` đã hủy gia hạn, chạy tới 20/12, và Jira đang mở | Không nêu tên | Một tác vụ cho Jira, không lỗi | integration |
| VD-G4d | Chỉ còn ChatGPT `K1` chạy tới 20/12 | Không nêu tên; nêu tên | 409 `NOTHING_TO_REVOKE`; 422 `ASSIGNMENT_NOT_AVAILABLE` | unit |
| VD-G4e | Quyền hết 31/12, quyền kế tiếp do Request _tiếp tục dùng_ | Nêu tên quyền cũ | 422; không mở tác vụ trên quyền kế tiếp | unit + integration qua `renewalCarryChainsOf` thật |
| VD-G5 | `A`, `S` như VD-G4, thuê bao `FIXED`; tác vụ trên `S` đang làm | Hoàn tất ngày 05/12 | `A.valid_until = 05/12`; `S` hủy, khoảng rỗng; seat trống của dòng cũ tăng 1 từ 05/12, của dòng kỳ kế tăng 1 từ 01/01; sổ mua không đổi; audit của quyền và của tác vụ cùng ghi 05/12 | integration |
| VD-G5b | Như VD-G5; hai Request của Lan. Request gốc cấp `A`, cam kết 2026 còn giữ tháng 12, 310.000 đ. Request _tiếp tục dùng_ trỏ `A` (`access_request_renewals.assignment_id`), phủ 01/01 → 31/12/2027, chưa hoàn tất tác vụ; cam kết 2027 giữ 12 tháng, 100.000 đ một tháng. Chưa trả khoản nào | Hoàn tất ngày 05/12 | Trả 270.000 đ của tháng 12 (27 ngày từ 05/12) và 1.200.000 đ của năm 2027; mỗi khoản đúng một dòng sổ | integration |
| VD-G5c | Như VD-G5, hôm nay 03/01/2027, `S` đã bắt đầu | Hoàn tất | Như hiện nay: `S` kết thúc 03/01, `A` không đổi | integration |
| VD-G5d | `A` có `valid_from` là 05/12 | Hoàn tất ngày 05/12 | `A` kết thúc 06/12, `S` hủy | integration |
| VD-G5e | `A → S`; tác vụ trên `S` đang làm; đã tới ngày được ghi kết quả cho kỳ sau nữa của thuê bao chứa `S`, đủ seat; ép điểm chờ ở khóa kỳ | (a) thu hồi lấy khóa trước; (b) ghi gia hạn lấy khóa trước | Không `40P01` ở cả hai. (a) thu hồi xong, lần ghi kia không mang quyền này. (b) lần ghi bị từ chối 409 `SUBSCRIPTION_RENEWAL.SEATS_HAVE_OPEN_TASKS`, hoàn tác; thu hồi chạy tiếp và xong. Sau cả hai: không quyền nào của Lan hiệu lực sau 05/12 | hai kết nối |
| VD-G5e2 | Giữa lần đọc đầu và lần đọc sau khóa, kết nối thứ hai đổi thẳng trong DB `A.valid_until` về 30/11, giữ `S` còn mở từ 01/01 | Hoàn tất; rồi gọi lại | Lần đầu 503, không ghi gì. Lần sau như VD-G5g: `S` hủy, `A` không đổi, `endedOn = 05/12` | hai kết nối |
| VD-G5f | Chuỗi `A → B → S` dựng thẳng vào DB; dòng của mỗi kỳ đủ đúng 1 seat. Ca hai: dòng của `B` có 2 seat, một là seat khẩn cấp. | Hoàn tất ngày 05/12 | Cả hai: `A` kết thúc 05/12; `B`, `S` đều hủy; Postgres không từ chối. Ca nào bị từ chối ⟹ GAP, kèm câu lỗi của Postgres | integration |
| VD-G5g | Dựng thẳng vào DB: `A` đã hết 30/11, `S` từ 01/01 có `predecessor_id` là `A` | Hoàn tất ngày 05/12 | `S` hủy, `A` không đổi, `endedOn = 05/12` | integration |
| VD-G5h | Như VD-G5b, và cam kết 2026 của phòng cũ đã trả phần của quyền này lúc điều chuyển; cam kết 2027 chưa trả | Hoàn tất | Cam kết 2026 không thêm dòng sổ; cam kết 2027 trả đúng phần còn giữ | integration |
| VD-G5i | Thuê bao `MEMBERS`, quyền thường đang mở | Hoàn tất | Như hiện nay: dòng của quyền giảm 1 từ ngày trả tiền kế tiếp, một bút toán | integration |
| VD-G5j | Như VD-G5 | Bấm hoàn tất hai lần; và ca lỗi ngay sau khi kết thúc `A` | Lần hai bị từ chối, không ghi thêm; ca lỗi hoàn tác hết | integration |
| VD-G6 | Lan đã nghỉ, hồ sơ hạn 03/12, còn seat ChatGPT ở bảng G2 | IT mở thu hồi từ bảng ngày 05/12; chạy cả hai lượt nhắc ngày 07/12, hai lần | `due_on = 03/12`, có trong tab _Quá hạn_ ngay; ngày 07/12 có đúng một thông báo cho mỗi người nhận, từ lượt theo hồ sơ; lượt theo tác vụ không gửi | integration |
| VD-G6b | Người đã nghỉ, không có hồ sơ; hạn thường là 5 ngày làm việc | Như trên; quét ngày 14/12, hai lần | `due_on = 11/12`; đúng một thông báo `REVOCATION_TASK_OVERDUE`, từ lượt theo tác vụ | integration |
| VD-G6c | Như VD-G6, hồ sơ đã hủy; ca hai: tác vụ còn lý do điều chuyển có hạn 01/12 | Như VD-G6; quét thêm ngày 14/12 | Ca một: `due_on = 11/12`; ngày 07/12 chưa ai nhắc, ngày 14/12 lượt theo tác vụ nhắc đúng một lần. Ca hai: `due_on = 01/12`, hạn sớm nhất; ngày 07/12 lượt theo hồ sơ nhắc đúng một lần | integration |
| VD-G6d | Hồ sơ của Lan hạn 10/12; tác vụ mở từ bảng G2 có thêm lý do điều chuyển hạn 01/12 | Chạy cả hai lượt nhắc ngày 07/12 | Lượt theo hồ sơ chưa nhắc; lượt theo tác vụ nhắc đúng một lần | integration |
| VD-G7 | Kỳ mới từ 01/12; quyền của Lan có `valid_from` 25/11, cấp thật 10/12; IT ghi gia hạn 15/12 | Ghi kết quả gia hạn | Quyền cũ hết 10/12, quyền ở kỳ mới từ **10/12** | integration |
| VD-G7b | Như trên, `valid_from` = 10/12 | Như trên | Quyền cũ hủy, quyền mới từ 10/12, vẫn tra được Request gốc; phòng không chịu tiền 01/12 → 09/12 | integration |
| VD-G7c | Bảng ca dưới, kỳ kế từ 01/12 | `carryStartOf` + `seatsToCarry`; rồi `carry` trên Postgres | Đúng cột kỳ vọng ở **cả hai**, không chỉ giống nhau | unit + integration |
| VD-G7d | Hai thuê bao cùng workspace, cùng gói, đều hết hạn; thuê bao thứ nhất đã gia hạn | Ghi gia hạn thuê bao thứ hai | 409 `SUBSCRIPTION_RENEWAL.PLAN_ALREADY_SERVED`, `planId` và `subscriptionId` của thuê bao thứ nhất; không có kỳ hay dòng mới; dòng cũ không bị đóng | integration |
| VD-G7e | Hai thuê bao như VD-G7d nhưng **chưa** bên nào gia hạn, hai lệnh ghi cùng lúc; ca hai: trùng hai gói X, Y, dòng cũ của hai thuê bao tạo theo thứ tự ngược nhau (thứ tự chèn theo `created_at` của dòng **cũ**, không theo thân request), điểm chờ sau dòng chèn đầu của mỗi bên | Song song | Một thành công. Bên kia: 409 cùng mã, `subscriptionId` là mã đúng hoặc `null`; riêng ca hai có thể là 503 do khóa chéo, gọi lại thì 409. Không 500, không kỳ hay dòng thừa | hai kết nối |
| VD-G7f | Ghi trễ kỳ từ 01/12; một quyền bắt đầu 10/12 còn tác vụ cấp mở; dòng kỳ kế đủ seat | Ghi kết quả; IT cấp xong rồi ghi lại | 409 `SUBSCRIPTION_RENEWAL.SEATS_HAVE_OPEN_TASKS`; lần sau 200, quyền ở kỳ mới từ ngày cấp | integration |
| VD-G8 | Thuê bao trả tháng, `endDate` 31/12, `renewalDate` trống, tự gia hạn, chưa có hồ sơ gia hạn hay sự kiện hạn chót; 5 người giữ, quyền của Lan có tác vụ thu hồi mở; Lan đã `LEFT`, đã ghi (1a), (1b), đã có `blockAnnouncedAt`, không còn quyền khác | Lượt quét ngày 01/01 | Kỳ mới từ 01/01, 5 seat; 4 quyền mang sang; quyền của Lan có `valid_until = 01/01`; tác vụ còn mở; thông báo tự gia hạn như cũ, nêu 1 quyền không mang sang | integration |
| VD-G8b | Như VD-G8, lượt quét chạy lại | Lượt thứ hai | Không tạo thêm kỳ, quyền hay thông báo | integration |
| VD-G8c | Sau VD-G8, ngày 04/01 | IT hoàn tất tác vụ của Lan | 200; quyền không đổi; tiền trả từ 01/01; audit tác vụ ghi 01/01; số chưa thu xong của Lan từ 1 về 0 và hồ sơ được đóng | integration |
| VD-G8f | Tác vụ thu hồi còn mở trên quyền: (a) đã hủy; (b) có ngày kết thúc sau hôm nay; (c) đã hết, thuê bao không có kỳ kế; (d) đã hết đúng ngày đầu kỳ kế và **có** quyền nối tiếp; (e) như (d), nối tiếp do đổi gói tại chỗ | Hoàn tất | Cả năm: lỗi như nay, không ghi, không trả tiền | integration |
| VD-G8g | Như VD-G8, sau lượt quét; tác vụ (a) chờ làm, (b) đang làm, người nhận khác người hủy hồ sơ | Hủy hồ sơ nghỉ ngày 04/01 | (a) hủy, audit ghi `assignmentStillOpen = false`; (b) `IT_ADMIN_TO_CLOSE`; quyền của Lan vẫn hết 01/01, không có quyền ở kỳ mới | integration |
| VD-G8d | Một người có tác vụ **cấp** mở, một người có tác vụ thu hồi mở; ca hai: một quyền có **cả hai** loại tác vụ; ca ba: tác vụ thu hồi đang làm, lý do đã rút hết | Lượt quét | Không tự gia hạn, như nay | integration |
| VD-G8e | IT ghi gia hạn **tay**, có tác vụ thu hồi mở | Ghi kết quả | `SEATS_HAVE_OPEN_TASKS` như nay | integration |
| VD-G9 | Với **từng** nợ #101, #135, #150: đúng cặp lệnh của nợ đó, hai điểm chờ dựng được `40P01` | Chạy song song | Bên bị hủy chạy đúng hai lần. Dữ liệu, audit và thông báo cuối cùng bằng khi chạy hai lệnh lần lượt; lần hai gặp lỗi nghiệp vụ hợp lệ (vd. `NOTHING_TO_REVOKE`) thì trả lỗi đó, không chạy lần ba | hai kết nối |
| VD-G9b | Lần chạy lại cũng gặp `40P01` | Như trên | 503; lệnh chạy đúng hai lần | unit |
| VD-G9c | `40001`, `55P03`, `57014`, mất kết nối, lỗi nghiệp vụ, 503 do chuỗi đã đổi | Như trên | Lệnh chạy đúng một lần | unit |
| VD-G9d | Người phụ trách đổi giữa hai lần chạy của lệnh cấp quyền | Chạy lại | Dùng người phụ trách mới | unit |
| VD-G10 | Dòng `K2`, số mua của kỳ là 1, `ledger_opened_on` = 15/12, không có bút toán; không mốc nào khác trong khoảng | Chèn quyền từ 05/12, không ngày kết thúc | Postgres từ chối, `23514`, `license_assignments_seat_capacity` | integration |

Bảng ca của VD-G7c (kỳ kế từ 01/12):

| Ca | `valid_from` | `granted_on` | `valid_until` | Mang sang? | Ngày sang kỳ | Quyền cũ sau đó |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 05/11 | 05/11 | — | có | 01/12 | hết 01/12 |
| 2 | 25/11 | 10/12 | — | có | 10/12 | hết 10/12 |
| 3 | 01/12 | — | — | có | 01/12 | hủy |
| 4 | 10/12 | — | — | có | 10/12 | hủy |
| 5 | 10/12 | 12/12 | — | có | 12/12 | hết 12/12 |
| 6 | 25/11 | 10/12 | 08/12 | không | — | không đổi |
| 7 | 25/11 | 10/12 | 25/12 | có, giữ ngày hết 25/12 | 10/12 | hết 10/12 |
| 8 | 10/12 | 10/12 | 25/12 | không | — | không đổi |

| Mã | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-G1 | So `hôm nay > last_working_day` / chỉ đổi `openRevocations`, quên khóa tài khoản | VD-G1 / VD-G1d |
| MUT-G1b | Chỉ xét (1a) / chỉ xét tác vụ / đếm cả tác vụ đã hủy hay tác vụ lý do khác / đọc số tác vụ ngoài giao dịch | VD-G1f / VD-G1e / VD-G1g / VD-G1h |
| MUT-G2 | Dùng hàm mới cho khóa hộp thư ghi tay / hệ thống ghi không xét mốc chặn | VD-G1c / VD-G2 |
| MUT-G2b | Rút lý do chỉ khi mốc chặn hiệu lực / chỉ tìm trên quyền đang giữ / báo mở lại tài khoản chỉ khi còn tác vụ đang làm | VD-G3 / VD-G3 / VD-G3c |
| MUT-G3 | Bỏ lọc quyền còn mở | VD-G4, VD-G4c |
| MUT-G4 | Không quy quyền gốc về quyền mang sang / đi qua cả cạnh `REQUEST` / lấy phần tử cuối của tập / đếm `A` và `S` thành hai | VD-G4b / VD-G4e / VD-G4b (đảo thứ tự tập) / VD-G4 |
| MUT-G5 | Không kết thúc `H` / chỉ hủy `S`, quên `B` / dùng bản `H` đọc trước `takeBack` | VD-G5 / VD-G5f / VD-G5 |
| MUT-G6 | `endedOn` lấy từ `S` | VD-G5b |
| MUT-G7 | Áp nhánh mới cả khi `S` đã bắt đầu | VD-G5c |
| MUT-G8 | Bỏ hạn của hồ sơ, luôn dùng hạn thường / không bên nào nhắc / cả hai bên nhắc / nhường chỉ vì có hồ sơ | VD-G6 / VD-G6b / VD-G6 / VD-G6d |
| MUT-G9 | Bỏ `granted_on` / bỏ `valid_from` khỏi công thức / hủy cả quyền đã có ngày kết thúc / bỏ câu hỏi `findLive` | VD-G7 / VD-G7c ca 4 / VD-G7c ca 8 / VD-G7d |
| MUT-G10 | Mang cả quyền đang thu hồi / bỏ qua mọi tác vụ mở / áp cho cả ghi tay / bỏ lại quyền còn tác vụ cấp mở | VD-G8 / VD-G8d / VD-G8e / VD-G8d ca hai |
| MUT-G11 | `ENDED_ALREADY` vẫn gọi `end` / quyền đã hết không còn đếm là chưa thu xong / `ENDED_ALREADY` chỉ xét `valid_until ≤ hôm nay` | VD-G8c / VD-G8c / VD-G8f |
| MUT-G12 | Chạy lại không giới hạn / chạy lại mọi lỗi tạm thời, gồm 503 do chuỗi đổi / chỉ chạy lại giao dịch, dùng kế hoạch cũ | VD-G9b / VD-G9c / VD-G9d |
| MUT-G13 | Bỏ `ledger_opened_on` khỏi tập ngày của trigger mới | VD-G10 |

## 5. Câu mở cho Owner

Không còn câu mở. G1d chốt ở `D24-39`; hộp thư khóa từ hôm sau, không tự cấp lại, quyền không tự sống lại chốt ở `D25-37`.

## 6. Lịch sử

| Bản | Ngày | Thay đổi |
| --- | --- | --- |
| 0.8 | 25/12 | Theo readiness (báo cáo 04): sửa dữ kiện VD-G5b, G5e2, G5f, G6c, G7e, G8, G8g; tác vụ thu hồi đã rút hết lý do vẫn chặn; cách dựng ba vòng chờ |
| 0.7 | 25/12 | Theo bốn vai nhẹ (báo cáo 03): chỉ nhường khi lượt theo hồ sơ sẽ nhắc; quyền có cả tác vụ cấp vẫn chặn; ngày trong audit tác vụ; bộ trạng thái được đếm; VD-G5f sát ngưỡng |
| 0.6 | 25/12 | Theo EGM bản 0.5 (báo cáo 02): đếm một chuỗi là một quyền; báo mở lại tài khoản; phân tuyến nhắc theo hồ sơ; bỏ nhánh `MEMBERS` không xảy ra; điều kiện chặt của `ENDED_ALREADY`; quyền đã có ngày kết thúc ở lại kỳ cũ; bảng ca VD-G7c; hàm được bọc ở §3.2; danh sách kỳ vọng cũ bị thay |
| 0.5 | 25/12 | `D25-37`; mã đối chiếu mới sau khi gói khẩn cấp vào `dev` |
| 0.4 | 24/12 | `D24-39`: G1d từ chối dời, VD-G1e → G1h, MUT-G1b. Hết câu mở |
| 0.3 | 24/12 | Viết lại theo EGM 0.2: G1b, G1c, chuỗi gia hạn riêng, dùng lại `takeBack`, ba dạng kết thúc, sổ `MEMBERS`, nhắc quá hạn, một công thức ngày sang kỳ, hoàn tất tác vụ trên quyền đã hết, chạy lại cả lệnh |
| 0.2 | 24/12 | `D24-22` → `D24-24` |
| 0.1 | 24/12 | Bản đầu |
