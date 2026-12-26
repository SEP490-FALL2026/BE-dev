# Báo cáo EGM — Đợt 6, lát G, bản 0.5

**Kết luận: CHƯA ĐẠT. Chưa nên giao coder cả hai nhánh với SPEC và PLAN hiện tại.**

Bản 0.5 đã sửa được nhiều vấn đề của bản 0.2, đặc biệt là HTTP 422 của G2, điều kiện khóa hộp thư, giới hạn chuỗi gia hạn và hướng tổ chức service G3. Tuy nhiên, vẫn còn những trường hợp coder làm đúng chữ sẽ tạo mã sai, gặp lỗi DB hoặc dừng nhầm ở bước viết test đỏ.

Năm điểm cần xử lý trước tiên:

| Mã | Vấn đề |
|---|---|
| D-01 | VD-G5i yêu cầu gia hạn `MEMBERS` trong khi đường ghi gia hạn hiện hành từ chối loại thuê bao này. |
| D-02 | P2a có thể vi phạm trigger `license_assignments_cancelled_needs_open` với quyền đã có ngày kết thúc. |
| D-03 | G4 có thể phát hai lượt nhắc cho cùng một tác vụ trong VD-G6. |
| C-01 | Thay constructor G3 theo PLAN làm hỏng `recordAccessCut`, kể cả khi luồng `complete` đã chạy đúng. |
| C-03 | #155 yêu cầu lấy hai ID mà `SubscriptionLineLiveTakenError` không cung cấp, đồng thời lỗi này nằm trong phần nội bộ của catalog. |

## Phạm vi và quy ước

| Hạng mục | Đã đối chiếu |
|---|---|
| Worktree | `D:\FPT\FALL2026\worktrees\be-docs-coordinator` |
| Nhánh | `docs/coordinator-2026-12-25e` |
| HEAD | `d74e45b31` |
| `origin/dev` cục bộ | `f40d30661` |
| `src/`, `prisma/`, `test/` | `git diff --stat f40d30661 -- src prisma test` không có khác biệt |
| SPEC, PLAN | Bản 0.5 trong working tree |
| Gói khẩn cấp | Đã đối chiếu mã sau #321 |
| Báo cáo cũ | `01-G-main-astra-2026-12-24.md`, `00-TONG-HOP.md` |
| Nghiệp vụ | `DECISIONS.md`, `project-decisions.md`, BRD và các phần SPEC khẩn cấp liên quan |
| Phương pháp | Review tĩnh, lần lượt ba vai EGM theo định nghĩa được giao |

Trong báo cáo, `SPEC` và `PLAN` lần lượt là [SPEC-D6-G.md](docs/reviews/packages/d6-don-code-tach-api-2026-12-23/SPEC-D6-G.md) và [PLAN-D6-G.md](docs/reviews/packages/d6-don-code-tach-api-2026-12-23/PLAN-D6-G.md).

Tên tệp nguồn được rút gọn theo basename. Số timestamp migration chỉ đến `prisma/migrations/<timestamp>_…/migration.sql`.

Tôi kiểm lại số lượng theo bảng gốc, có **42 VD và 15 dòng MUT**. Số lượng trong cập nhật giữa phiên trước đó bị đếm nhầm.

---

# Vai 1 — EGM Design

## D-01 · Critical · VD-G5i không dựng được bằng luồng gia hạn hiện hành

**Vị trí:** SPEC:87, 207; PLAN:93, 118.

VD-G5i kế thừa VD-G5, tức đã ghi gia hạn sớm tạo `A → S`, nhưng đổi thuê bao thành `MEMBERS`, trả ngày 20 hằng tháng.

Có hai vấn đề độc lập.

1. Thuê bao `MEMBERS` bị loại ngay ở bước xét khả năng gia hạn.
2. Với kỳ tháng có ngày trả 20, ngày đầu kỳ kế không đồng thời là 01/01 như dữ kiện chung.

**Bằng chứng:**

- `renewal-record.policy.ts:26-35,60-61` trả `MEMBER_COUNTED`.
- `subscription-renewal.http-errors.ts:20-23` ánh xạ thành **409 `SUBSCRIPTION_RENEWAL.NOT_RENEWABLE`**.
- `subscription-pool.policy.ts:76-86` yêu cầu kỳ cam kết một tháng và `renewalDate` cho `MEMBERS` đang hoạt động.
- `renewal-record.policy.ts:160-164` chỉ nhận đúng ngày thanh toán làm ngày đầu kỳ kế của kỳ tháng.
- `project-decisions.md:429`, `QĐ-115g`.
- `seat-month-cost.ts:158-175` tính ngày thanh toán dựa trên `renewalDate ?? endDate`.

Ngoài ra, luật giảm sổ mới chỉ nói tới H và S. Khi có `A → B → S`, chưa có quy định cho dòng B nếu dữ liệu `MEMBERS` dạng này tồn tại.

**Chữ thay đề xuất:**

> VD-G5i kiểm riêng đường hoàn tất với dữ liệu `MEMBERS` có sẵn. Dựng kỳ, dòng, sổ và chuỗi bằng fixture PostgreSQL, ghi rõ đây là dữ liệu kiểm tương thích mà API gia hạn hiện hành không tạo được. Không thay điều kiện `MEMBER_COUNTED`. Dùng ngày đầu kỳ, ngày thanh toán và `closedOn` nhất quán. Với chuỗi nhiều kỳ, xác định bút toán cho từng dòng có quyền tương lai bị hủy, kể cả dòng trung gian. Giữ một ca `MEMBERS` thông thường không có carry để kiểm hồi quy.

Nếu không có yêu cầu hỗ trợ dữ liệu lịch sử dạng đó, phải bỏ sự phụ thuộc của VD-G5i vào VD-G5 và ghi rõ giới hạn áp dụng của G3.

---

## D-02 · Critical · Quyền có `valid_until` hữu hạn có thể làm P2a thất bại tại DB

**Vị trí:** SPEC:125-130, 213; PLAN:125.

Kịch bản:

| Trường | Giá trị |
|---|---|
| Ngày đầu kỳ kế | 01/12 |
| `valid_from` | 10/12 |
| `granted_on` | 10/12 |
| `valid_until` | 25/12 |
| `expected_end_date` | null |

Theo SPEC, quyền được chọn vì `25/12 > 10/12`. Ngày mang sang bằng `valid_from`, vì vậy coder phải đặt `cancelled_at` và `valid_until = valid_from`.

DB từ chối thao tác đó vì `OLD.valid_until` đã khác null.

**Bằng chứng:**

- `assignment.policy.ts:100-108`.
- `assignment-carry.repo.ts:30-46` hiện sao chép ngày kết thúc tương lai vào quyền mới.
- `20261024030100:38-47` cho phép khoảng rỗng có cờ hủy.
- `20261231010600:74-77` cấm chuyển sang trạng thái hủy khi quyền cũ đã có `valid_until`, SQLSTATE `55000`.

CHECK cho phép kết quả cuối nhưng trigger cấm đường chuyển trạng thái.

**Chữ thay đề xuất:**

> Tách riêng trường hợp `carryStart = validFrom` và `validUntil IS NOT NULL`. VD-G7c phải có quyền `[10/12,25/12)`, kỳ kế từ 01/12. Kiểm đường ghi thực tế qua `license_assignments_cancelled_needs_open`, giữ nguyên ngày kết thúc của quyền mới. Không ghi trực tiếp `cancelled_at` lên quyền đã có ngày kết thúc. Nếu chưa chứng minh được đường ghi hợp lệ với trigger hiện hành, ghi GAP P2a trước khi giao, đồng thời cập nhật giới hạn migration của nhánh 2.

Đây là vấn đề thiết kế chưa giải quyết, không thể giao coder tự lựa chọn cách sửa trigger.

---

## D-03 · Critical · G4 phân tuyến nhắc quá hạn bằng `referenceId` sẽ nhắc trùng

**Vị trí:** SPEC:115-119, 209-210; PLAN:79-84.

VD-G6 có hồ sơ nghỉ việc còn mở, hạn 03/12. IT mở từ bảng G2.

`BoardReclaimService` luôn ghi tham chiếu khuyến nghị ghost seat, kể cả khi người đó có hồ sơ nghỉ việc.

Nếu làm đúng SPEC:117, lượt ghost seat sẽ nhận tác vụ này vì tham chiếu là khuyến nghị. Trong khi đó lượt hồ sơ nghỉ việc vẫn nhận người này vì còn quyền chưa thu xong.

Hai lượt nhắc hiện sử dụng hai tiêu chí và hai khóa chống lặp khác nhau.

**Bằng chứng:**

- `board-reclaim.service.ts:59-68` ghi `ABRUPT_DEPARTURE`, `referenceKind = GHOST_SEAT_RECOMMENDATION`.
- `revocation-overdue.service.ts:55-68,89-112` xét hồ sơ theo nhân viên và số quyền chưa hoàn tất.
- `ghost-seat-revocation-overdue.repo.ts:11-29` lọc lý do theo nguồn.
- `ghost-seat-revocation-overdue.service.ts:88-108` dùng khóa theo task và ngày.
- `departure-deadline.policy.ts:25-41` xác định hồ sơ quá hạn độc lập với nguồn mở tác vụ.

**Chữ thay đề xuất:**

> Khi phân tuyến nhắc, ưu tiên hồ sơ nghỉ việc đang thuộc diện được lượt MF-2 xử lý. Nếu nhân viên có hồ sơ như vậy, lượt nhắc theo task loại tác vụ tương ứng, kể cả lý do được mở từ khuyến nghị G2. Nếu không có hồ sơ đủ điều kiện và lý do G2 còn hiệu lực, lượt nhắc theo task nhận. Kiểm hai lượt trên cùng dữ liệu, cùng ngày làm việc, chạy lại cùng ngày và khẳng định chỉ một tuyến phát thông báo.

Kiến trúc thực hiện cần ghi rõ ở PLAN vì licensing không được đọc trực tiếp bảng của personnel.

---

## D-04 · Critical · `ENDED_ALREADY` đang được áp dụng rộng hơn dữ kiện chứng minh được

**Vị trí:** SPEC:103-105, 140-148; PLAN:99-114, 128.

SPEC:140 giới hạn luật cho tự gia hạn. Nhưng SPEC:146 lại mô tả mọi quyền có `valid_until <= hôm nay` đều được hoàn tất mà không ghi quyền.

`EndingPlan` không có dữ kiện chứng minh quyền kết thúc do tự gia hạn, cũng không phân biệt quyền thất bại hoặc đã bị hủy.

Một coder có thể viết:

```ts
if (assignment.validUntil && assignment.validUntil <= today) {
  return { kind: 'ENDED_ALREADY', endedOn: assignment.validUntil };
}
```

Đoạn này mở rộng đường trả tiền cho các trạng thái mà `AssignmentEndService.end` hiện từ chối.

**Bằng chứng:**

- `assignment-end.service.ts:61-67`.
- `licensing.types.ts:12-29`.
- `subscription-renewal-auto.service.ts:177-190`.
- `revocation-completion.service.ts:86-103`.
- `seat-release.service.ts:63-91`.

**Chữ thay đề xuất:**

> `ENDED_ALREADY` chỉ nhận quyền không thất bại, không hủy, đã kết thúc do bị loại khỏi tập carry của tự gia hạn và có tác vụ REVOKE tương ứng vẫn mở. PLAN phải chỉ rõ dữ kiện truy vấn để xác nhận điều kiện này. Quyền đã hủy, thất bại hoặc có ngày kết thúc tương lai giữ đường từ chối hiện hành. Thêm ca âm cho từng trường hợp và kiểm không phát `AFTER_WORK`, không trả tiền khi bị từ chối.

---

## D-05 · Critical · G3 chưa chứng minh an toàn cho khoảng mở lại tạm thời

**Vị trí:** SPEC:91-95, 204; PLAN:118, 147.

Bản 0.5 đã chọn đúng thứ tự gọi `takeBack` cho chuỗi nhiều kỳ. Tuy nhiên, VD-G5f chưa thực sự kiểm rủi ro mà SPEC:93 mô tả.

Thêm người ở **kỳ kế** không làm tăng sức chứa trên **dòng kỳ trước** vừa được mở lại.

**Bằng chứng:**

- `assignment-carry.repo.ts:84-102` mở lại quyền trước bằng `valid_until = NULL`.
- `20261020190100:232-239` kích hoạt kiểm sức chứa khi kéo dài khoảng.
- `20261231010900:196-205,235-265` đếm theo `subscription_id`, `plan_id`, có cộng seat khẩn cấp.
- `20261231010600:98-120` kiểm trùng người và định danh trong phạm vi `COALESCE(subscription_id, plan_id)`.

Ví dụ, dòng B có đủ một seat trong khoảng cũ. Sau ngày kết thúc cũ của B, chính dòng B có bút toán giảm sức chứa hoặc một khoảng chiếm chỗ khác. `takeBack(A)` chưa chạy thì việc mở B đã có thể bị DB từ chối.

Chưa chứng minh được mọi dữ kiện đối nghịch đều tạo được qua API. Đây là giới hạn cần được ghi rõ khi dựng fixture.

**Chữ thay đề xuất:**

> VD-G5f gồm ca chuỗi hợp lệ qua fixture hiện hành và ca kiểm trực tiếp trên dòng vừa được mở lại. Với mỗi lần mở B hoặc A, đặt mốc sức chứa thay đổi trên đúng `subscription_id` và `plan_id` sau ngày kết thúc cũ. Kiểm riêng seat thường, seat khẩn cấp và EXCLUDE định danh nếu dựng được. Một người khác ở subscription kế tiếp chỉ là ca đối chứng. Nếu kết quả cuối hợp lệ nhưng bước mở tạm bị từ chối, ghi GAP trước khi chấp nhận thuật toán `takeBack`.

---

## D-06 · Required · G2 chưa thống nhất cách đếm quyền, checklist và điều kiện đóng hồ sơ

**Vị trí:** SPEC:69, 147, 194; PLAN:32, 128.

Với A và S, đã có một tác vụ `QUEUED` trên S:

- `withoutTask` phải hết thiếu.
- `rightsWithoutCompletedTask` vẫn phải phản ánh một việc chưa hoàn tất.
- Khi hoàn tất, số việc chưa hoàn tất mới về 0.

Hiện `offboarding-detail.policy.ts` nhận số `withoutCompletedTask` đã được tính ở nơi khác. Sửa riêng policy theo PLAN không làm thay đổi truy vấn dùng chung.

**Bằng chứng:**

- `offboarding-detail.policy.ts:12-18,35-60`.
- `offboarding-detail.service.ts:38-50`.
- `offboarding-view.service.ts:72-83`.
- `revocation-read.repo.ts:202-222`.
- `departure-closure.service.ts:51-63`.
- `revocation-overdue.service.ts:61-67`.

**Chữ thay đề xuất:**

> Quy định riêng `heldRights`, `withoutTask`, `rightsWithoutCompletedTask` và `released`. VD-G4 sau khi mở S phải có `withoutTask = 0`, `rightsWithoutCompletedTask = 1`; sau hoàn tất là 0. Dùng cùng quy tắc đếm cho danh sách, chi tiết, quá hạn và đóng hồ sơ. Quyền đã hết do tự gia hạn còn REVOKE mở vẫn được tính đúng một lần. Kiểm cả trường hợp đã `CLOSED_FAILED`.

Cũng cần ghi rõ `accountLockMissing` và `revocable` tiếp tục phản ánh điều gì. Hiện `offboarding.mapper.ts:72,223` và `offboarding-list.repo.ts:54` sử dụng các điều kiện khác nhau.

---

## D-07 · Required · Hủy hồ sơ và rút lý do sau tự gia hạn chưa khớp các trạng thái task thật

**Vị trí:** SPEC:39-41, 148; PLAN:59-60, 127-128.

Việc rút một lý do không phải lúc nào cũng hủy task.

- Còn lý do khác thì task tiếp tục.
- Đang thực hiện thì có trường hợp IT phải đóng tay.
- Task đã kết thúc được xử lý khác task đang mở.
- Quyền tự gia hạn đã kết thúc không còn xuất hiện trong danh sách quyền đang giữ.

**Bằng chứng:**

- `revocation-withdrawal.policy.ts:13-25`.
- `revocation-withdrawal.service.ts:43-68`.
- `provisioning-task.repo.ts:448-459`.
- `offboarding-cancel-takeback.service.ts:69-88`.
- `offboarding-cancel-writer.service.ts:97-109`.

SPEC:148 viết chung “tác vụ hủy” sẽ khiến coder có lý do bỏ qua các nhánh trên.

**Chữ thay đề xuất:**

> Rút lý do sau khi kỳ mới bắt đầu vẫn áp dụng `withdrawalOutcome` theo số lý do còn hiệu lực, trạng thái và người nhận việc. Kiểm riêng `CANCELLED`, `CONTINUES`, `IT_ADMIN_TO_CLOSE`, `ALREADY_ENDED`. Mọi kết quả đều giữ nguyên quyền đã kết thúc. Chỉ đếm một lần theo task hợp lệ của đúng hồ sơ, loại lý do đã rút và task `CANCELLED`, `CLOSED_FAILED`.

---

## D-08 · Required · P3a chưa xác định cách kết thúc quyền bị loại có ngày bắt đầu muộn

**Vị trí:** SPEC:125-130, 142-144; PLAN:125, 127.

P2a cho phép mang sang cả quyền bắt đầu đúng hoặc sau ngày đầu kỳ mới. P3a yêu cầu quyền đang thu hồi kết thúc tại ngày đầu kỳ mới.

Nếu `valid_from >= F`, ghi `valid_until = F` tạo khoảng rỗng thiếu cờ hủy hoặc khoảng âm.

**Bằng chứng:**

- `subscription-renewal-seat.repo.ts:40-57` đọc cả quyền chưa bắt đầu.
- `assignment.policy.ts:100-108`.
- `20261024030100:38-47`.
- `20261231010600:10-17,74-77`.

**Chữ thay đề xuất:**

> Trước khi ghi quyền bị loại khỏi tự gia hạn, phân loại `validFrom < F`, `validFrom = F`, `validFrom > F`, cùng các trường hợp `validUntil` đã có. Chỉ ghi kết thúc tại F khi khoảng hợp lệ. Dựng test cho giao điểm P2a/P3a và ghi GAP nếu chưa có phép ghi thỏa CHECK, trigger và điều kiện hoàn tất sau đó.

---

## D-09 · Required · VD-G5b chưa chỉ rõ dữ kiện tạo ra đúng số tiền năm sau

**Vị trí:** SPEC:86, 200, 206; PLAN:117-119.

270.000 đồng tháng 12 là phép tính đúng nếu tháng có 31 ngày, giá 310.000 đồng và quyền kết thúc 05/12.

Tuy nhiên, `heldMinor = 1.200.000` chưa đủ để kết luận trả được 1.200.000. Thuật toán còn xét khoảng Request, tháng cam kết, số dư, năm và khoản đã giải phóng.

**Bằng chứng:**

- `seat-month-cost.ts:29-44`.
- `seat-release.policy.ts:237-260`.
- `seat-release.service.ts:80-91,281-307`.
- `assignment-chain.repo.ts:37-48`.
- `seat-release.repo.ts:65-80`.

**Chữ thay đề xuất:**

> VD-G5b dựng Request có GRANT hoàn tất, phạm vi sử dụng bao phủ đủ các tháng kiểm tra. Cam kết 2026 còn tháng 12 với `seatMonthlyMinor = 310000`; cam kết 2027 có các tháng và đơn giá cộng đúng 1200000, còn giữ đủ, chưa áp hoặc trả trước. Kiểm từng khoản, tháng, `requestId`, `commitmentId`, tổng tiền và reference `revocationTask:<taskId>`. VD-G5h có thêm một cam kết chưa trả để chứng minh chỉ bỏ khoản đã trả do điều chuyển.

**Kết luận vai Design: Chưa đạt.**

---

# Vai 2 — EGM Codebase Details

## C-01 · Critical · Thay `AssignmentEndService` làm hỏng đường `recordAccessCut`

**Vị trí:** SPEC:97-105; PLAN:92, 112-114.

`RevocationCompletionService` sử dụng dependency `ending` ở hai phương thức.

| Phương thức | Lời gọi hiện tại |
|---|---|
| `complete` | `ending.lock(tx, assignmentId)` và `ending.end(...)` |
| `recordAccessCut` | `ending.lock(tx, assignmentId)` và `ending.shorten(...)` |

Service mới trong PLAN chỉ có `lock(tx, task, today)` và `end(...)`.

Coder thay dependency đúng chữ sẽ thiếu `shorten`, sai chữ ký `lock`, sai kiểu giá trị trả về.

**Bằng chứng:**

- `revocation-completion.service.ts:42,77-87,126-160`.
- `assignment-end.service.ts:48-78`.
- `revocation-completion.service.spec.ts:125-133,202-216`.

**Chữ thay đề xuất:**

> `RevocationEndingService` giữ `AssignmentEndService` làm dependency. Cho `complete` dùng `lockForCompletion(tx, task, today)` và `end(...)`. Cho `recordAccessCut` dùng đường ủy quyền `lockForAccessCut(tx, assignmentId)` và `shorten(...)` giữ chữ ký của `AssignmentEndService`. Sửa mock cho cả hai route, giữ thứ tự kiểm chứng cứ trước khóa và kiểm hồi quy ngày cắt sớm K1.

---

## C-02 · Critical · Snapshot G3 thiếu dữ kiện chọn nhánh, còn `takeBack` không bảo đảm mở lại thành công

**Vị trí:** SPEC:80-95; PLAN:98-114, 147.

`RenewalChainRow` thiếu `source`, `employeeId`, `kind`, `failedAt`, `cancelledAt`. Đặc biệt, `startsAhead: boolean` không đủ phân biệt quyền `REQUEST` tương lai với `RENEWAL_CARRY` tương lai.

Trong ca G5g không có H, chỉ riêng một row S không chứng minh được nguồn của S.

Ngoài ra, `takeBack` hiện:

1. Hủy mọi successor carry còn mở thỏa điều kiện theo `predecessor_id`.
2. Cố mở lại predecessor khi ngày khớp.
3. Trả `true` mà không kiểm số hàng thực sự được mở lại.

Sau khi mở H, nếu sử dụng lại snapshot H trước khi ghi, `AssignmentEndService.end` vẫn từ chối vì object cũ có `validUntil`.

**Bằng chứng:**

- `provisioning-task.types.ts:62-77,168-174`.
- `assignment-carry.repo.ts:84-102`.
- `assignment-end.service.ts:61-66`.
- `assignment.service.ts:505-519` đã có mẫu đọc lại sau `takeBack`.
- `assignment.repo.ts:296-297` có `markCancelled`.

**Chữ thay đề xuất:**

> Snapshot phải chứa nguồn, người, loại, trạng thái hủy/thất bại và các ngày của mỗi quyền. Chỉ chọn CARRIED khi chính task assignment là `RENEWAL_CARRY` còn mở, chưa bắt đầu. Sau mỗi `takeBack`, kiểm đúng successor dự kiến đã hủy và predecessor thực sự mở. Đọc lại H trước khi gọi `AssignmentEndService.end`. Không có H thì dùng `AssignmentRepo.markCancelled` trên quyền cuối đoạn còn mở, ghi audit riêng. Lệch snapshot hoặc số hàng cập nhật thì rollback toàn bộ.

---

## C-03 · Critical · #155 không thể lấy đủ `details` từ lỗi hiện tại

**Vị trí:** SPEC:132; PLAN:126.

`SubscriptionLineLiveTakenError` có constructor không tham số, không có `planId`, `subscriptionId`. Class nằm trong `catalog/subscription-line/`, không được licensing import trực tiếp.

Lỗi unique phát sinh khi ghi SQL cũng làm transaction PostgreSQL không thể tiếp tục truy vấn bình thường để tìm subscription đang phục vụ.

**Bằng chứng:**

- `subscription-line.errors.ts:4-9`.
- `subscription-line.repo.ts:40-42,355-361,383-402`.
- `subscription-period-lines.service.ts:143-159`.
- `subscription-period.service.ts:256-274,347-357`.
- `catalog/public/subscription-period.errors.ts:4-23`.
- `renewal-outcome.service.ts:373-392`.
- `20261203000100:175`, unique index `subscription_lines_workspace_plan_live`.

**Chữ thay đề xuất:**

> Catalog chịu trách nhiệm xác định xung đột `(workspaceId, planId)` với dòng đang phục vụ của subscription khác. Bổ sung lỗi công khai trong `catalog/public/subscription-period.errors.ts` mang `planId`, `subscriptionId`. Giữ thứ tự chèn `compareLineOrder`. Xử lý cả xung đột đã tồn tại và unique violation do ghi đồng thời, bảo đảm truy vấn lấy ID chạy trong transaction còn sử dụng được hoặc sau rollback. `RenewalOutcomeService.recordPeriod` chỉ ánh xạ lỗi công khai này thành `RenewalError('PLAN_ALREADY_SERVED', details)`.

Bổ sung test hai gói có thứ tự cũ đảo nhau. VD-G7d hiện mới kiểm một giao dịch sau giao dịch kia.

---

## C-04 · Required · PLAN G4 ghi sai đường dẫn repo và thiếu kiểu nullable

**Vị trí:** PLAN:79-84; SPEC:119.

Tệp `optimization/**/ghost-seat-revocation-overdue.repo.ts` không tồn tại tại đường dẫn đó.

Tệp thật là:

`src/modules/licensing/provisioning/revocation-due/ghost-seat-revocation-overdue.repo.ts`.

Ngoài ra, `GhostSeatRecord.employeeId` có thể null. Kiểm `record.assignmentId !== null` không làm TypeScript thu hẹp `employeeId`.

**Bằng chứng:**

- `ghost-seat.types.ts:56-68`.
- `board-reclaim.service.ts:48-68`.
- `decision-reclaim.service.ts:29-35,61-65`.
- `optimization.module.ts:10,77`.
- `module-structure.md:36-40`.

**Chữ thay đề xuất:**

> Sửa đường dẫn repo nhắc thành `licensing/provisioning/revocation-due/ghost-seat-revocation-overdue.repo.ts` và bổ sung service cùng thư mục. `DecisionReclaimService` nhận `PersonnelApi`; `departureTiming` xử lý rõ trường hợp không có `employeeId`, không truyền null vào truy vấn danh sách UUID. Chỉ dùng `PersonnelApi` từ optimization. Đường nhắc licensing lấy dữ kiện hồ sơ qua extension point do personnel cung cấp, không truy vấn trực tiếp bảng personnel.

---

## C-05 · Required · `renewalCarryChainsOf` trả tập ID chưa sắp thứ tự

**Vị trí:** SPEC:16, 67-72; PLAN:31, 44-49.

Chữ ký thật:

```ts
renewalCarryChainsOf(
  tx: DbTx | undefined,
  assignmentIds: readonly string[],
  employeeId: string,
): Promise<Map<string, string[]>>
```

Kết quả bao gồm chính root. SQL không có `ORDER BY`, không trả độ sâu, không giới hạn một successor duy nhất.

Dùng `chain.at(-1)` là sai. Đích của G2 phải tìm bằng giao giữa các ID trong chuỗi và tập quyền còn mở.

**Bằng chứng:**

- `licensing.api.ts:368-375`.
- `assignment-chain.repo.ts:109-134`.
- `revocation-read.repo.ts:54-103`.
- `transfer-revocation.service.ts:159-164`.

**Chữ thay đề xuất:**

> Gọi `renewalCarryChainsOf(tx, ids, held.employeeId)` một lần. Với mỗi root hữu hạn, lọc các ID thuộc `rights`, khác root, `validUntil === null`, loại có thể thu hồi. Chỉ nhận đúng một đích. Không phụ thuộc thứ tự mảng. Thiếu hoặc nhiều đích khi nêu tên thì 422 `OFFBOARDING_CASE.ASSIGNMENT_NOT_AVAILABLE`. Loại trùng và sắp theo `compareSeatLockOrder` sau quy đổi.

---

## C-06 · Required · P3a thiếu đường truyền số quyền bỏ lại tới thông báo

**Vị trí:** SPEC:145; PLAN:127.

`RecordedOutcome` chỉ có `recorded`, `next`, `carried`. `autoRenewPeriod` cũng đang bỏ giá trị trả về của `recordIn`.

Thêm khóa mới vào params thông báo mà không cập nhật danh sách cho phép sẽ bị `PARAM_KEY_NOT_ALLOWED`.

**Bằng chứng:**

- `renewal-outcome.service.ts:79-94,193-204`.
- `subscription-renewal-auto.service.ts:177-190,344-357`.
- `renewal-adjustment-alerts.policy.ts:75-83`.
- `inbox.policy.ts:251-258,400-409`.
- `notification-texts-subscription.types.ts:164-175`.
- `subscription-renewal-auto.service.spec.ts:128-132,223-241`.

**Chữ thay đề xuất:**

> Thêm `leftRevokingCount` vào kết quả `continueInto` và `RecordedOutcome`; lấy số đó từ `recordIn` và truyền tới `recordAutoIncident`. Bổ sung khóa vào `PARAM_KEYS_BY_CODE`, cập nhật nội dung VI/EN, fixture và assertion. Giữ `eventKey` cũ, không nhân số thông báo. VD-G8 đếm một thông báo của IT phụ trách và xác nhận các người nhận hiện hành không bị mất hoặc nhận trùng.

---

## C-07 · Required · G1c thiếu đường thông báo mở lại tài khoản công ty

**Vị trí:** SPEC:41, 192; PLAN:59-60.

Hiện `tellItAdmin` chỉ chạy khi `itAdminToClose > 0`. Nội dung chỉ đề cập đóng thủ công các tác vụ.

Một hồ sơ đã ghi (1a), không có tác vụ đang làm, sau đó hủy sẽ không có đường gửi yêu cầu mở lại tài khoản nếu chỉ sửa điều kiện `inForce`.

**Bằng chứng:**

- `offboarding-cancel-takeback.service.ts:85-104`.
- `offboarding-cancel-writer.service.ts:66-73`.
- `personnel-notifier.service.ts:90-105`.
- `notification-texts-org.types.ts:89-99,199-200`.
- `inbox.policy.ts:347`.

**Chữ thay đề xuất:**

> Khi hủy, xác định độc lập `held.accountLockAt !== null` và `itAdminToClose > 0`. Thông báo IT phải phản ánh đúng hai việc, kể cả khi số tác vụ đang làm bằng 0. Sửa notifier, các khóa params được phép, nội dung VI/EN và khóa chống lặp. Thêm fixture chỉ có (1a), không có task; kiểm người nhận, nội dung và số thông báo.

---

## C-08 · Required · Điều kiện dừng G1 có thể dừng nhầm trên mã đúng thứ tự khóa

**Vị trí:** PLAN:70.

PLAN yêu cầu các lệnh khóa hàng hồ sơ trước khi đọc. Trên mã thật, cả ba lệnh đều có bước đọc thăm dò trước khi khóa.

`OffboardingFrame.run` đọc `seen`, lấy khóa nhân viên, khóa hồ sơ và đọc lại `held`. Sau đó mới xét nghiệp vụ trong callback.

Đây là giao thức hiện hành hợp lệ cho mục đích G1d.

**Bằng chứng:**

- `offboarding-frame.service.ts:172-198`.
- `offboarding.repo.ts:148-154`.
- `offboarding-change.service.ts:34-51`.
- `offboarding-revocation.service.ts:52-73`.
- `offboarding-left.service.ts:98-107`.

**Chữ thay đề xuất:**

> Cho phép đọc thăm dò `seen` để xác định hàng cần khóa. Kiểm `accountLockAt`, trạng thái hồ sơ, số tác vụ và quyết định dời ngày từ `held` sau `repo.lock(tx, id)` trong cùng transaction. Chỉ dừng nếu quyết định nghiệp vụ dùng snapshot trước khóa hoặc đọc số tác vụ ngoài transaction.

---

## C-09 · Required · P2a chưa xử lý caller thứ hai và thứ tự kiểm hiện có

**Vị trí:** SPEC:127-130; PLAN:125.

`seatsToCarry` có hai đường gọi production. PLAN mới ghi đường renewal outcome.

`AssignmentService.carryToNextPeriod` dựng một object chỉ có `validFrom`, `validUntil`, `expectedEndDate` rồi gọi chính policy này. Hàm `carryStartOf` hiện cũng chưa nhận `validFrom` trong kiểu `Pick`.

Mặt khác, cả ghi tay và tự gia hạn áp dụng thêm `carriedPast`. Viết lại bộ lọc theo SPEC có thể vô tình bỏ quy tắc này.

**Bằng chứng:**

- `assignment.policy.ts:80-108,126-136`.
- `assignment.service.ts:329,403-438,457-487`.
- `renewal-outcome.service.ts:330-342`.
- `renewal-record.service.ts:123-143`.
- `subscription-renewal-auto.service.ts:180-187`.

**Chữ thay đề xuất:**

> `carryStartOf` nhận `validFrom`, `grantedOn` và `startDate`. Rà cả `AssignmentService.carryToNextPeriod`, `carryBehindSavepoint` và đường mua thêm rồi carry lại. Quy định thứ tự `notEndedBy → seatsToCarry → carriedPast` khi có `endingBy`, sau đó phân loại P3a, kiểm sức chứa thường, tác vụ mở và sức chứa có seat khẩn cấp. Giữ quy tắc ngày cuối của `carriedPast` trừ khi SPEC xác định ca thay đổi cụ thể.

---

## C-10 · Required · P3c đang chỉ tên tệp dùng chung thay vì đúng biên lệnh

**Vị trí:** SPEC:154-169; PLAN:129.

Nếu bọc toàn bộ `OffboardingFrame.run` hoặc `ProvisioningTaskFrame.work`, coder sẽ retry thêm các lệnh không có trong danh sách được phép.

`work` còn được dùng cho nhận việc, báo lỗi, chuyển xử lý và cắt truy cập K1.

**Bằng chứng:**

- `offboarding-frame.service.ts:163-198`.
- `provisioning-task-frame.service.ts:63-96`.
- `provisioning.service.ts:121,175,210`.
- `provisioning-decision.service.ts:43,66,93,150`.
- `revocation-completion.service.ts:56,131`.
- `role-right-end.service.ts:39-71`.

**Chữ thay đề xuất:**

> Bọc từng entry point được liệt kê dưới đây. Không bọc mặc định các frame dùng chung. Mỗi lần thử tạo lại dữ kiện trước transaction và transaction mới. Phần đọc response sau khi commit nằm ngoài vòng retry.

| Lệnh | Biên cần ghi vào PLAN |
|---|---|
| Mở thu hồi nghỉ việc | `OffboardingRevocationService.openRevocations`, bao ngoài `runTechnical` |
| Điều chuyển | `TransferRevocationService.reopen` và từng `runner.run` xử lý một transfer trong `sweep` |
| Ghost seat | `BoardReclaimService.reclaim`, bao gồm nhánh `reopen` trong cùng transaction |
| Thôi vai | `RoleRightEndService.ask`, trước `catch` ghi log |
| Bàn giao IT | `ItHandoverService.handOver` |
| Cấp quyền | `ProvisioningGrantService.grant`, gồm `planner.plan` và `writeWithRetry` |
| Hoàn tất | Chỉ các thao tác `COMPLETE` được giao, xác định riêng hoàn tất cấp và thu hồi |

Có vòng thử lại riêng cho `ForwardPeriodsMovedError` tại `provisioning-grant.service.ts:75-86`. PLAN phải phân biệt số lần thử do lỗi này với số lần thử do `40P01`.

---

## Kiểm kê chữ ký và gate

### Những tên và chữ ký quan trọng đã xác nhận

| Tên | Kết quả |
|---|---|
| `AssignmentCarryRepo.takeBack(tx, assignmentId, how, now)` | Có, trả `Promise<boolean>`, ID predecessor |
| `AssignmentCarryRepo.carry(tx, input)` | Có, trả `Promise<number>` |
| `carryBehindSavepoint(tx, input)` | Có, trả `Promise<Error \| null>` |
| `LicensingApi.renewalCarryChainsOf(tx, assignmentIds, employeeId)` | Có, trả `Map<string,string[]>` |
| `AssignmentChainRepo.chainOf(tx, assignmentId)` | Có, trả `Promise<string[]>` |
| `AssignmentEndService.lock(tx, assignmentId)` | Có |
| `AssignmentEndService.end(tx, actor, input)` | Có, từ chối quyền không mở |
| `AssignmentEndService.shorten(tx, actor, input)` | Có, PLAN bỏ sót |
| `SeatLedgerApi.lockPeriodsAndLines(tx, subscriptionIds, lineIds)` | Có |
| `CatalogApi.lockSeatTarget(tx, ref)` | Có |
| `systemMailboxLockDue(facts)` | Có, cần sửa cả fixture |
| `changeFactsOf(held, read)` | Có trong `offboarding/change/offboarding-change.policy.ts` |
| `RenewalOutcomeService.continueInto` | Có, private |
| `RenewalOutcomeService.recordPeriod` | Có, private |
| `SubscriptionRenewalAutoService.autoRenewPeriod` | Có, private |
| `SubscriptionRenewalSeatRepo.notEndedBy(subscriptionId, day, tx?)` | Có |
| `TransientDatabaseError.sqlState` | Có |
| `create-migration` | Có tại `.claude/skills/create-migration/SKILL.md` |
| Những service, policy và method mới của PLAN | Được xem là đề xuất tạo mới |

### Trần thư mục

Đếm trực tiếp các tệp TypeScript tại checkout hiện tại, gồm spec.

| Thư mục | Tệp hiện tại | Nhận xét |
|---|---:|---|
| `licensing/assignment` | 25 | Đầy |
| `licensing/provisioning` | 25 | Đầy |
| `licensing/provisioning/tasks` | 25 | Đầy, PLAN chưa nêu |
| `licensing/public` | 25 | Đầy |
| `licensing/subscription-renewal` | 25 | Đầy, PLAN chưa nêu |
| `catalog/public` | 25 | Đầy, liên quan #155 |
| `personnel/offboarding` | 25 | Đầy |
| `optimization/decision` | 25 | Đầy |
| `licensing/provisioning/revocation-completion` | 6 | Thêm bốn tệp thành 10 |
| `licensing/seat-history` | 4 | Còn chỗ |
| `personnel/offboarding/change` | 9 | Còn chỗ |
| `personnel/offboarding/detail` | 6 | Còn chỗ |
| `licensing/subscription-renewal/outcome` | 5 | Còn chỗ |
| `licensing/subscription-renewal/lines` | 8 | Còn chỗ |
| `infrastructure/database` | 23 | Thêm helper và spec thành 25 |

### Trần dòng và constructor

| Tệp | Dòng vật lý hiện tại |
|---|---:|
| `offboarding.policy.ts` | 476 |
| `offboarding.policy.spec.ts` | 351 |
| `offboarding-revocation.service.spec.ts` | 324 |
| `offboarding-frame.service.spec.ts` | 371 |
| `renewal-outcome.service.ts` | 394 |
| `renewal-outcome.service.spec.ts` | 347 |
| `subscription-renewal-auto.service.ts` | 359 |
| `subscription-renewal-auto.service.spec.ts` | 333 |
| `revocation-read.repo.ts` | 387 |
| `revocation-completion.service.spec.ts` | 278 |
| `licensing.api.ts` | 376 |
| `licensing.module.ts` | 444 |
| `assignment.service.ts` | 543 |
| `provisioning-task.repo.ts` | 627 |

Hai tệp cuối vượt 500 dòng vật lý chưa đủ kết luận vi phạm ESLint. `eslint.config.mjs:54-58` loại dòng trống và comment khi tính giới hạn mã sản phẩm.

Đã xác nhận các constructor sau có đủ **8 tham số**:

- `RevocationCompletionService`.
- `BoardReclaimService`.
- `LicensingApi`.
- `AssignmentService`.
- `MailboxLockService`.
- `RenewalOutcomeService`.
- `SubscriptionRenewalAutoService`.
- `RenewalRecordService`.

`DecisionReclaimService` đang có 4, `OffboardingChangeJudge` có 4, `RevocationViewService` có 5, `RevocationAftermath` có 7.

Điểm thuận lợi là `LicensingApi` đã có `revocationView`. Có thể đưa `listRevocationsOfReference` qua dependency này mà không thêm tham số thứ chín.

**Bằng chứng gate:** `module-layout.gate-spec.ts:23-26,439-444,593-597,659`; `test-size.gate-spec.ts:5-11`; `eslint.config.mjs:54-58`.

**Kết luận vai Codebase Details: Chưa đạt.**

---

# Vai 3 — EGM Implementation Readiness

## I-01 · Critical · Test đỏ đầu tiên G2 có thể dừng sai vì thiếu (1a)

**Vị trí:** SPEC:74, 194-198; PLAN:22, 26-34.

VD-G4 chỉ nói đã tới mốc chặn và chưa có task. Chưa nói đã ghi khóa tài khoản công ty hay truyền bằng chứng khóa.

Nếu giữ nguyên dữ kiện đó, `revocationSelection` có thể dừng ngay ở **409 `OFFBOARDING_CASE.ACCOUNT_LOCK_NOT_RECORDED`**. Coder sẽ gặp điều kiện GAP của SPEC:74 trước khi tái hiện được lỗi 422.

**Bằng chứng:**

- `offboarding.policy.ts:348-371`.
- `offboarding-revocation.service.ts:66-82,141-149`.
- `offboarding.http-errors.ts:24,35-36`.
- `offboarding-departure.integration-spec.ts:134-142`.

**Chữ thay đề xuất:**

> VD-G4 dựng hồ sơ đã chặn, chưa đóng, đã ghi (1a) hợp lệ, A và S thuộc cùng người, không có task hoặc lý do của hồ sơ. Mã cũ phải trả 422 `OFFBOARDING_CASE.ASSIGNMENT_NOT_AVAILABLE`, không có task hay thay đổi nghiệp vụ được commit. Mã mới trả 200, `created = 1`, `reasonAdded = 0`, task trên S. VD-G4b dùng hai fixture độc lập.

Lý do phải tách VD-G4b là lần gọi thứ hai trên cùng hồ sơ có thể trả 409 `NOTHING_TO_REVOKE`, theo `offboarding-revocation.service.ts:93` và `offboarding-revocation-existing-task.integration-spec.ts:61-63`.

---

## I-02 · Critical · VD-G1 đang phụ thuộc G3 nhưng PLAN giao G1 trước

**Vị trí:** SPEC:179, 183, 199; PLAN:8, 51-73, 86-119.

Dữ kiện chung có kỳ kế Figma đã ghi sớm. Sau G2, `openRevocations` sẽ chọn S. Khi chạy G1 trước G3, `planCompletion` vẫn tính ngày kết thúc tối thiểu từ ngày bắt đầu S.

Do đó VD-G1 sẽ không cho ra ngày kết thúc 05/12 sau khi coder chỉ sửa G1.

**Bằng chứng:**

- `revocation.policy.ts:167-190`.
- `revocation-completion.service.ts:78-87`.
- `assignment-end.service.ts:61-67`.

**Chữ thay đề xuất:**

> VD-G1 đến VD-G3b dùng quyền Figma K2 mở bình thường, bắt đầu trước 05/12, chưa ghi gia hạn sớm, trừ ca nêu riêng. Dữ kiện A → S áp dụng từ nhóm VD-G4. Sau Task G3, chạy thêm VD-G1 với A → S để kiểm tích hợp hai luật.

---

## I-03 · Critical · VD-G1h không bắt được MUT-G1b đọc số task ngoài giao dịch

**Vị trí:** SPEC:187-190, 229; PLAN:70-72.

VD-G1h chỉ cho giao dịch thứ nhất ghi (1a). Một bản sai đọc `revocationCount` trước khóa nhưng vẫn đọc `accountLockAt` từ hồ sơ đã khóa sẽ từ chối dời ngày như dự kiến.

Đột biến sống.

VD-G1f và G1g cũng cần fixture trực tiếp. Luồng mở thu hồi thông thường bắt buộc có (1a), nên không thể dễ dàng tạo task mang lý do hồ sơ mà chưa ghi khóa bằng API đó.

**Bằng chứng:**

- `offboarding.policy.ts:365-367`.
- `offboarding-frame.service.ts:172-195`.
- `offboarding-change-judge.service.ts:34-48`.
- `offboarding.repo.ts:239-245`.

**Chữ thay đề xuất:**

> Tách G1h thành hai lịch. Lịch A giữ khóa hồ sơ, ghi (1a), giao dịch dời ngày chờ khóa. Lịch B giữ khóa hồ sơ, tạo lý do REVOKE hợp lệ bằng fixture trong transaction, giữ `accountLockAt = null`; lệnh dời bắt đầu trước commit rồi chờ khóa. Sau commit phải trả 409 với `revocationCount = 1`. G1f, G1g ghi rõ fixture trực tiếp cho tổ hợp không tạo qua lệnh mở thông thường.

---

## I-04 · Critical · Ba test cũ xung đột trực tiếp với luật carry mới

**Vị trí:** SPEC:125-130; PLAN:125.

| Test hiện hành | Kỳ vọng hiện tại | Hệ quả của bản 0.5 |
|---|---|---|
| `assignment.policy.spec.ts:129-142` | Loại `starts-on` | Quyền này được chọn |
| `assignment.policy.spec.ts:225-235` | VD-36c lấy 06/01 dù cấp 08/01 | Phải lấy 08/01, quyền hết 07/01 không được chọn |
| `in-place-switch-retro-renewal.integration-spec.ts:162-196` | VD-36d(e), quyền chờ cấp bắt đầu đúng kỳ, cho gia hạn thành công | Bỏ điều kiện `validFrom < startDate` đưa quyền này vào tập xét sức chứa và task mở |

Trong ca VD-36d(e), với dữ kiện một seat đã dùng và chỉ mua một seat, thứ tự kiểm hiện tại có thể trả `EXCESS_NOT_REVOKED` trước `SEATS_HAVE_OPEN_TASKS`.

**Bằng chứng bổ sung:**

- `emergency-seat-2026-12-21/SPEC.md:261,459-460,527`.
- `renewal-outcome.service.ts:330-342`.

Đặc biệt, MUT-39 của gói khẩn cấp coi việc áp `granted_on` cho mọi quyền là một đột biến sai. Đó lại là hành vi mà D6-G yêu cầu.

**Chữ thay đề xuất:**

> P2a ghi rõ danh sách kỳ vọng cũ bị thay thế có căn cứ, gồm `starts-on`, VD-36c và MUT-39. Riêng VD-36d(e), xác định rõ quyền đổi gói đang chờ cấp và bắt đầu đúng kỳ có thuộc tập xét hay không, cùng thứ tự lỗi khi thiếu sức chứa. Không sửa kỳ vọng VD cũ chỉ để xanh. Giữ nguyên các ca VD-36d(c,d,f), VD-36e và kiểm lại toàn bộ nhóm sau #321.

---

## I-05 · Required · Test hủy hồ sơ hiện hành chắc chắn xung đột với `alreadyDone`

**Vị trí:** SPEC:40, 192; PLAN:59, 71.

Test cũ tạo hai task hoàn tất:

- K1 còn thời gian sử dụng.
- K2 đã kết thúc quyền.

Hiện nó yêu cầu `alreadyDone = 1` vì danh sách quyền đang giữ không còn K2.

Sau G1c, truy vấn theo nguồn và hồ sơ tìm được cả hai.

**Bằng chứng:** `offboarding-cancel-after-last-day.integration-spec.ts:270-308`.

**Chữ thay đề xuất:**

> Cập nhật ca hủy hồ sơ có hai task hoàn tất để kỳ vọng `alreadyDone = 2` theo luật mới. Giữ `REVOCATIONS_WITHDRAWN.detail.count = 1`, không rút lý do của task đã hoàn tất, không phát audit rút lý do cho hai task này. Dựng thêm quyền đã bị G3 hủy để kiểm không phụ thuộc `listPersonalSeatsOf`.

---

## I-06 · Required · Thiếu danh sách fixture, mock và tệp phải sửa

**Vị trí:** PLAN:28-34, 53-60, 77-84, 88-95, 123-130.

Danh sách dưới đây cần được ghi vào PLAN với trạng thái sửa hoặc giữ và test hồi quy tương ứng.

| Tệp | Việc bị bỏ sót |
|---|---|
| `offboarding.policy.spec.ts:126-138` | Thêm hai trường `ChangeLastDayFacts` |
| `change/offboarding-block-now.policy.spec.ts:31` | Sửa factory có kiểu tường minh |
| `change/offboarding-change.policy.ts:7-29` | Truyền dữ kiện mới qua `changeFactsOf` |
| `departure-closure.policy.spec.ts:59-64` | Thêm `blocked`, ca false |
| `revocation/offboarding-revocation.service.spec.ts:64-106` | Mock `renewalCarryChainsOf` và dữ kiện `validUntil` |
| `detail/offboarding-detail.service.ts:38-50` | Đọc và truyền dữ kiện chuỗi cho policy |
| `revocation-completion.service.spec.ts:125-135,213-215` | Thay mock và assertion `aftermath.lockLine` |
| `decision-reclaim.service.spec.ts:23,50` | Thêm dependency `PersonnelApi` |
| `board-reclaim.service.spec.ts:85-89,170-179` | Mock `departureTiming`, sửa input G2, giữ timing G3/G4 |
| `subscription-renewal.types.ts:112-126` | Kiểu `HeldSeat` phân loại task mở |
| `subscription-renewal-auto.service.spec.ts:128-132,223-241` | Mock kết quả `recordIn`, cờ mới, params thông báo |
| `subscription-renewal.errors.ts`, `subscription-renewals.controller.ts` | Union lỗi, ví dụ và OpenAPI #155 |
| `offboarding.controller.ts:231-253` | Ví dụ và mô tả `REVOCATION_STARTED` |
| `offboarding-steps.controller.ts:98-127` | Mô tả chọn quyền và điều kiện mới |

**Chữ thay đề xuất:**

> Mỗi task ghi danh sách Create/Modify/Keep theo đường dẫn tương đối đầy đủ. Thêm các fixture, factory và mock trong bảng trên. Khi thay dependency phải kiểm cả `new Service(...)`, provider Nest và assertion thứ tự gọi. Không sử dụng glob cho tệp nguồn có tên xác định.

---

## I-07 · Required · VD-G5e chưa khóa đúng lịch cạnh tranh sau #321

**Vị trí:** SPEC:203; PLAN:118.

Sau #321, renewal có bước khóa nhân viên trước kỳ và kiểm lại tập nhân viên. Lịch cạnh tranh chỉ nói “ghi trước” và “thu hồi trước” chưa đủ để xác định kết quả.

Ngoài ra, nếu giao dịch ghi gia hạn bị từ chối vì task mở, nó rollback. Trong lịch đó, lý do “thu hồi nhận 503 vì chuỗi đổi” chưa được giải thích bằng một giao dịch thực sự đã thay đổi chuỗi.

**Bằng chứng:**

- `renewal-people-lock.service.ts:35-52,62-68`.
- `renewal-record.service.ts:105-123`.
- `renewal-outcome.service.ts:330-342`.
- `revocation-renewal-lock-order.integration-spec.ts:56-91,146`.
- `emergency-seat-renewal-people.integration-spec.ts:218-254`.

**Chữ thay đề xuất:**

> VD-G5e ghi rõ A → S, task `IN_PROGRESS` trên S, kỳ được gia hạn tiếp là subscription của S, đủ sức chứa và đã đạt điều kiện ghi kết quả. Ép barrier tại khóa kỳ. Thu hồi commit trước thì renewal thành công không carry quyền đã hủy. Renewal lấy khóa trước thì kiểm task mở và rollback 409 `SEATS_HAVE_OPEN_TASKS`, sau đó thu hồi thành công. Kiểm 503 bằng ca thay đổi snapshot thực sự riêng. Không coi mọi 503 là kết quả hợp lệ của lịch hai giao dịch.

---

## I-08 · Required · VD-G6 và G6b thiếu ngày chạy lượt nhắc hợp lệ

**Vị trí:** SPEC:179, 209-210; PLAN:84.

Ngày 05/12/2026 là thứ Bảy. Cả hai lượt nhắc đều kiểm ngày làm việc.

VD-G6 có thể cho thấy tác vụ đã quá hạn ngày 05/12 nhưng không được kỳ vọng phát thông báo ngay hôm đó.

**Bằng chứng:**

- `working-days.ts:15-23,42-51`.
- `departure-deadline.policy.ts:36-41`.
- `ghost-seat-revocation-overdue.service.ts:33-39`.
- `decision-routing.policy.ts:23-30`.

**Chữ thay đề xuất:**

> VD-G6 mở ngày 05/12, kiểm tab quá hạn ngay sau khi mở, chạy hai lượt nhắc ngày 07/12/2026 với lịch không có ngày nghỉ bổ sung. VD-G6b đặt tham số bằng 5, hạn 11/12/2026, chạy quét ngày 14/12/2026 và chạy lại cùng ngày. Kiểm `notBefore = null`, hạn trên lý do, hạn tổng hợp và khóa chống lặp theo người nhận.

Thêm ca G6c nhiều lý do để kiểm `effectiveTiming` tại `revocation-open.policy.ts:45-54`.

---

## I-09 · Required · VD-G7c và MUT-G9 có thể cùng xanh dù công thức sai

**Vị trí:** SPEC:211-213, 239; PLAN:125.

VD-G7b có `valid_from = granted_on = 10/12`.

Nếu bỏ `valid_from` khỏi công thức nhưng vẫn giữ `granted_on`, kết quả vẫn là 10/12.

VD-G7c chỉ yêu cầu TypeScript và SQL cho cùng kết quả. Hai bên cùng sai sẽ vẫn xanh.

**Bằng chứng:**

- `assignment.policy.ts:88-108`.
- `assignment-carry.repo.ts:30-46`.
- `renewal-outcome.service.ts:335-340`.

**Chữ thay đề xuất:**

> VD-G7c có cột kỳ vọng độc lập cho ngày mang sang, được chọn hay không, trạng thái quyền cũ và khoảng quyền mới. Bắt buộc có ca `validFrom > F`, `grantedOn = null`, không còn task cấp mở, và ca `grantedOn > validFrom > F`. Kiểm lần lượt policy, tập ngày truyền kiểm sức chứa và hàng PostgreSQL thực ghi.

---

## I-10 · Required · VD-G8 chưa cố định mốc kích hoạt job và dữ kiện hồ sơ

**Vị trí:** SPEC:215-219; PLAN:127-128.

`candidateNotices` yêu cầu `adjustment.end < today`. Nếu coder dựng `renewalDate = 01/01` rồi quét 01/01, job chưa vào nhánh tự gia hạn.

Có thể dựng đúng dữ kiện với kỳ có `endDate = 31/12`, ngày kế tiếp là 01/01.

VD-G8c còn thiếu hồ sơ nghỉ việc đủ điều kiện đóng. Hoàn tất task không tự bảo đảm hồ sơ chuyển sang trạng thái đã đóng.

**Bằng chứng:**

- `renewal-adjustment-alerts.policy.ts:32-38,62-66`.
- `subscription-renewal-lines.policy.ts:267-282`.
- `subscription-renewal-sweep.service.ts:191-213`.
- `departure-closure.service.ts:51-63`.
- `departure-closure.repo.ts:85-96`.

**Chữ thay đề xuất:**

> VD-G8 dùng kỳ có `adjustment.end = 31/12/2026`, `endDate = 31/12/2026`, không có renewal case hay deadline event, `autoRenew = true`, sổ phản ánh đúng 5 seat. VD-G8c dựng Lan có hồ sơ LEFT, `accountLockAt`, `mailboxLockAt`, `blockAnnouncedAt` đầy đủ và không còn quyền khác chưa thu xong. Kiểm số việc chưa hoàn tất trước và sau khi IT nhận rồi hoàn tất, đồng thời kiểm `closedAt` nếu kỳ vọng đóng hồ sơ.

---

## I-11 · Required · VD-G9 chưa định nghĩa kết quả quan sát được theo từng lệnh

**Vị trí:** SPEC:168-169, 220-223; PLAN:129, 139.

VD-G9 yêu cầu cả hai lệnh thành công, mỗi lệnh một audit và một thông báo. Điều đó không đúng chung cho bảy lệnh.

Hai yêu cầu mở cùng một lý do có thể kết thúc với một task duy nhất và lệnh thứ hai không thêm gì. Luồng nghỉ việc có thể trả 409 `NOTHING_TO_REVOKE`.

Một lệnh bàn giao cũng có thể ghi nhiều audit hợp lệ.

**Bằng chứng:**

- `provisioning-revocation-opening-query.service.ts:29-36`.
- `offboarding-revocation.service.ts:87-102`.
- `it-handover.service.ts:31-33,57-99`.
- `transaction-runner.ts:18-29,83-99`.
- `transaction-runner.timing-spec.ts:107-139`.

**Chữ thay đề xuất:**

> Với từng nợ #101, #135, #150, ghi cặp lệnh, tập khóa, hai điểm barrier, SQLSTATE quan sát được và kết quả nghiệp vụ sau khi thử lại. So sánh audit, thông báo và ledger với một lần chạy tuần tự thành công của chính lệnh đó. Một lỗi nghiệp vụ hợp lệ sau khi đọc lại dữ kiện không được biến thành retry lần ba. Kiểm số lần vào callback, dựng kế hoạch và mở transaction riêng biệt.

---

## I-12 · Required · Bộ lệnh kiểm chưa chạy timing và chưa phủ các module mới chạm

**Vị trí:** PLAN:134-143.

`pnpm test:integration -- ... platform` không tự chạy `*.timing-spec.ts`.

Nhánh 2 còn sửa các lệnh personnel, optimization và thông báo, trong khi danh sách module chưa chứa đủ các vùng đó.

**Bằng chứng:**

- `package.json:58-60`.
- `test/README.md:36-39,64`.
- `test/integration/platform/transaction-runner.timing-spec.ts:107-139`.

**Chữ thay đề xuất:**

```bash
pnpm check
pnpm test:integration -- personnel licensing optimization requests budgets catalog notifications platform
pnpm test:integration:timing
pnpm test:http
pnpm openapi:export
```

> Nhánh có migration kiểm `migration-order`, áp toàn bộ migration lên DB rỗng, kiểm drift và so `pg_get_functiondef`. Ghi kết quả từng lệnh đúng SHA. Kiểm hồi quy emergency seat và dữ kiện sức chứa trước/sau mốc mở sổ.

---

## I-13 · Nit · PLAN kiểm kê thiếu thư mục đầy và chưa nêu đúng cách đếm dòng

**Vị trí:** PLAN:20.

**Bằng chứng:** `eslint.config.mjs:54-58`, `module-layout.gate-spec.ts:23-26,439-444`, số đếm tệp tại mục Codebase Details.

**Chữ thay đề xuất:**

> Bổ sung `licensing/provisioning/tasks`, `licensing/subscription-renewal`, `catalog/public` vào danh sách thư mục đã đủ 25 tệp. Trần production 500 dòng và hàm 60 dòng theo ESLint bỏ dòng trống và comment; trần test theo số dòng vật lý. Kiểm lại constructor đã đủ 8 trước khi thêm dependency.

**Kết luận vai Implementation Readiness: Chưa đạt.**

---

# 4. Đối chiếu từng phát hiện cũ của bản 0.2

Quy ước:

- **Đóng** — bản 0.5 đã giải quyết nội dung phát hiện ở mức đặc tả.
- **Một phần** — đã có hướng sửa, còn thiếu điều kiện hoặc bằng chứng.
- **Mở** — vấn đề cũ vẫn có thể làm coder triển khai sai.

Đây là trạng thái của tài liệu, chưa phải nghiệm thu mã.

## 4.1. Design cũ

| Mã cũ | Trạng thái | Đối chiếu bản 0.5 |
|---|---|---|
| D-01 | Đóng | SPEC:35, 191 kiểm listener và lượt quét cùng ngày. |
| D-02 | Một phần | SPEC:39-41 đã tách `inForce`, còn thiếu thông báo và test cũ. C-07, I-05. |
| D-03 | Đóng | SPEC:43-49 quy định từ chối dời. Test cạnh tranh cần sửa theo I-03. |
| D-04 | Một phần | Đã dùng `renewalCarryChainsOf`, chưa xử lý đích không duy nhất. C-05. |
| D-05 | Mở | Khoảng mở lại tạm thời chưa được kiểm đúng dòng. D-05. |
| D-06 | Một phần | Đã tách chuỗi sửa và chuỗi tiền, snapshot còn thiếu. C-02. |
| D-07 | Một phần | Đã có số tiền cụ thể, thiếu fixture cam kết đủ điều kiện. D-09. |
| D-08 | Mở | VD-G5i xung đột với `MEMBER_COUNTED`. D-01. |
| D-09 | Một phần | Đã có công thức, còn vướng trigger và test cũ. D-02, I-04. |
| D-10 | Một phần | Đã có `ENDED_ALREADY`, thiếu phạm vi và cách đếm. D-04, D-06. |
| D-11 | Một phần | Có cờ riêng, còn thiếu đường báo và giao điểm ngày. C-06, D-08. |
| D-12 | Một phần | Đã đặt retry ngoài transaction, chưa chốt entry point và giới hạn lồng. C-10. |

## 4.2. Codebase Details cũ

| Mã cũ | Trạng thái | Đối chiếu bản 0.5 |
|---|---|---|
| C-01 | Một phần | HTTP 422 đã sửa đúng, fixture còn thiếu (1a). I-01. |
| C-02 | Đóng | Tận dụng đúng API sau #321 và `PersonalSeat.validUntil`. |
| C-03 | Một phần | Bốn chỗ gọi đã đúng, số đếm và cờ hiển thị chưa khép kín. D-06. |
| C-04 | Mở | Chữ ký policy mới vẫn không đủ nguồn assignment. C-02. |
| C-05 | Một phần | Có `renewalChainBackOf`, thiếu trường và điều kiện xác nhận. |
| C-06 | Một phần | Đã có tầng khóa kỳ, dòng, gói, quyền; thiếu cách lấy line ID và đọc lại H. |
| C-07 | Một phần | SPEC:107 liệt kê nguồn, thiếu test hồi quy cho từng đường thực tế. |
| C-08 | Mở | Phân tuyến nhắc chưa khớp truy vấn MF-2. D-03. |
| C-09 | Một phần | #143, #153 được mô tả đúng hơn, còn thiếu lịch khóa và bộ kiểm migration. |
| C-10 | Đóng về yêu cầu kiểm | SPEC:175 đã yêu cầu test thôi vai trước khi đóng nợ. Kết quả nghiệp vụ chưa được xác nhận. |

## 4.3. Implementation Readiness cũ

| Mã cũ | Trạng thái | Đối chiếu bản 0.5 |
|---|---|---|
| I-01 | Một phần | Tránh constructor thứ chín, còn hỏng `recordAccessCut` và sai đường dẫn G4. |
| I-02 | Một phần | Có đủ các loại trần, thiếu thư mục đầy. I-13. |
| I-03 | Một phần | PLAN đã nêu mock G2/G4, còn thiếu nhiều fixture. I-06. |
| I-04 | Một phần | Có `planCompletion` và `chainOf`, thiếu ghép `shorten`, đọc lại H, audit và reduction. |
| I-05 | Một phần | Có hai thứ tự G5e nhưng chưa xác định barrier và điều kiện 503. I-07. |
| I-06 | Một phần | Có HTTP và details #155, chưa có đường lấy ID khả thi. C-03. |
| I-07 | Một phần | Có danh sách bảy lệnh, chưa chốt đúng phạm vi frame. C-10. |
| I-08 | Một phần | Đã tách migration #153, P2a còn có thể phát sinh GAP. D-02. |
| I-09 | Một phần | Bổ sung nhiều VD/MUT nhưng vẫn có đột biến sống. Xem mục 5. |
| I-10 | Một phần | Có thêm module nhưng chưa chạy timing riêng. I-12. |
| I-11 | Đóng | SHA, nhánh khẩn cấp và bộ lọc production đã cập nhật. |

**Tổng cộng 33 phát hiện cũ:** 5 đóng ở mức tài liệu, 23 đóng một phần, 5 còn mở.

Nhận định “đã xử lý D-01 → D-12, C-01 → C-10, I-01 → I-11” tại `egm/00-TONG-HOP.md:17` nên được hiểu là đã chỉnh tài liệu theo review, chưa đủ căn cứ kết luận đóng toàn bộ.

---

# 5. Kiểm từng MUT

Đánh giá dưới đây là khả năng bắt đột biến theo mô tả test hiện tại. Chưa thực thi mutation.

| MUT | Test được giao | Bắt được? | Điều kiện hoặc điểm lọt |
|---|---|---|---|
| G1 | G1, G1d | Có điều kiện | Tách fixture G1 khỏi G3, kiểm riêng ghi (1a). |
| G1b | G1e–G1h | **Thiếu** | G1e/f/g bắt ba biến thể đầu. G1h hiện không bắt đọc số task ngoài transaction. |
| G2 | G1c, G2 | Có | G2 cần kiểm ngay sau listener, sau quét cùng ngày và ngày kế. |
| G2b | G3 | Có | Hồ sơ phải chưa tới mốc chặn, có task chờ làm thực sự. |
| G3 | G4, G4c | Có điều kiện | Cần (1a) hợp lệ, không có lý do trùng. |
| G4 | G4b, G4e | **Thiếu** | G4e là unit với dữ kiện đã quy đổi. SQL đi nhầm `REQUEST` vẫn có thể xanh. Cần integration truy vấn thật. |
| G5 | G5, G5f | Có điều kiện | G5f phải có đủ A, B, S, kiểm từng hàng sau commit. |
| G6 | G5b | Có điều kiện | Fixture tiền phải đủ điều kiện trả và kiểm chính xác từng năm. |
| G7 | G5c | Có | Kiểm A không bị ghi, S có ngày kết thúc đúng, không có audit hủy. |
| G7b | G5i | **Chưa chứng minh** | Fixture `MEMBERS` không tạo được qua renewal API thông thường. |
| G8 | G6, G6b | Có điều kiện | Chọn ngày làm việc, kiểm cả hai tuyến và số lần lặp cùng ngày. |
| G9 | G7, G7b | **Thiếu** | G7b có `validFrom = grantedOn`, bỏ `validFrom` vẫn xanh. |
| G10 | G8, G8d, G8e | Có điều kiện | Task GRANT phải thuộc tập carry và đủ sức chứa để đi tới đúng nhánh chặn. |
| G11 | G8c | Có điều kiện | Phải đo số chưa hoàn tất trước khi complete và kiểm cả hồ sơ đủ điều kiện đóng. |
| G12 | G9b, G9c, G9d | Có điều kiện | G9b cần spy số lần gọi, mock lần ba gây lỗi ngay; G9d phải kiểm planner chạy lại. |

### Các đột biến còn thiếu để nghiệm thu chính phần đã giao

| Phạm vi | Đột biến cần bắt | Test thích hợp |
|---|---|---|
| G1c | Chỉ tìm quyền đang giữ khi hủy | G3 với quyền đã kết thúc hoặc bị G3 hủy |
| G2 | Chọn phần tử cuối của mảng chuỗi | G4b, đảo thứ tự kết quả |
| G3 | Dùng lại object H trước `takeBack` | G5 và G5f |
| G3 | Ghi đúng quyền nhưng sai `endedOn` trong audit | G5d, G5g |
| G4 | Cả hai tuyến đều phát nhắc | G6 |
| P2a | SQL đúng ngày mới nhưng không xử lý khoảng rỗng | G7b, G7c |
| P2b | Trả sai subscription đang phục vụ | G7d |
| P3a | Loại cả `COMPLETED` vì dùng `liveRevocationSources` | G8 với task đã kết thúc |
| P3c | Retry sau lỗi `503` do snapshot thay đổi | G9c |
| #153 | Bỏ `ledger_opened_on` khỏi tập ngày kiểm | G10 |

---

# 6. Kiểm khóa, trigger và CHECK

## 6.1. G3 — thứ tự khóa

Thứ tự G3 đã cải thiện so với 0.2. Cần bổ sung vào PLAN sơ đồ đầy đủ của đường thực thi.

| Thứ tự | Khóa hoặc thao tác | Bằng chứng |
|---:|---|---|
| 1 | Khóa task | `provisioning-task-frame.service.ts:77-91` |
| 2 | Kiểm quyền, chứng cứ và `BEFORE_WORK` | `revocation-completion.service.ts:63-75` |
| 3 | Đọc snapshot chuỗi, xác định mọi kỳ và dòng | `revocation-aftermath.service.ts:83-89` là mẫu hiện tại cho một dòng |
| 4 | Khóa toàn bộ kỳ theo ID | `subscription-line.repo.ts:228-233` |
| 5 | Khóa toàn bộ dòng theo ID | `subscription-line.repo.ts:236-241` |
| 6 | Khóa gói cần thiết sau dòng | `seat-target.service.ts:117-167` |
| 7 | Khóa các assignment theo ID | `assignment.repo.ts:237-241` |
| 8 | Đọc lại snapshot và xác nhận | PLAN cần ghi đủ trường so sánh |
| 9 | Checklist, kiểm completion và chuỗi tiền | `revocation-completion.service.ts:80-96` |
| 10 | Ghi task, quyền, audit và `AFTER_WORK` trong transaction | `revocation-completion.service.ts:86-113` |
| 11 | Khóa cam kết theo Request và năm | `commitment.repo.ts:147-171` |

Không nên gọi `AssignmentEndService.lock` lần lượt cho từng tổ tiên để thay bước 4–7 vì nó gộp khóa target với khóa assignment.

Đường listener hồ sơ dùng `FOR UPDATE SKIP LOCKED` tại `departure-closure.repo.ts:17-29`. Cần giữ cơ chế này khi thay G3.

## 6.2. CHECK và trigger quan trọng

| Ràng buộc | Bằng chứng | Kết luận |
|---|---|---|
| Khoảng quyền có thứ tự | `20261024030100:38-43` | Khoảng rỗng cần cờ hủy hoặc thất bại |
| Quyền hủy phải có khoảng rỗng | `20261024030100:44-47` | Phải ghi đồng thời ngày và cờ |
| Quyền hủy không được thay đổi tiếp | `20261231010600:62-67` | Không thể mở lại quyền đã hủy |
| Chỉ hủy quyền đang mở | `20261231010600:74-77` | P2a còn lỗi hữu hạn |
| Đổi gói tại chỗ | `20261231010600:10-17` | `valid_until` không được trước `granted_on` của quyền switch đã cấp |
| Không trùng người và định danh | `20261231010600:98-120` | Kiểm theo subscription hoặc plan tương ứng |
| Kiểm sức chứa khi mở dài | `20261020190100:232-239` | `takeBack` kích hoạt |
| Sức chứa sau #321 | `20261231010900:178-279` | Phải giữ K4, fallback, seat khẩn cấp và mốc bút toán |
| Sức chứa khi giảm sổ | `20261231010900:282-317` | Kiểm thêm các mốc tương lai trong dòng |
| Dòng workspace/gói đang phục vụ duy nhất | `20261203000100:175` | Cơ sở #155 |
| Ghi (1a) trong `HANDING_OVER` | `20261108100100:5-8`, `20261108100400:5-8` | Không cần nới CHECK cho G1 |

### #153

Phát hiện thiếu mốc `ledger_opened_on` là có thật.

Hàm `license_assignment_check_capacity` hiện kiểm ngày mở sổ khi chọn công thức tính số seat tại `20261231010900:244-247`. Tập ngày kiểm tại dòng 248-265 mới gồm ngày quyền bắt đầu, quyền khác bắt đầu, seat khẩn cấp bắt đầu và bút toán.

VD-G10 cần dựng:

- K2 có dòng, `purchased_quantity = 1`.
- Quyền bắt đầu trước ngày mở sổ.
- `ledger_opened_on` nằm thực sự bên trong khoảng.
- Không có bút toán và không có mốc khác vô tình phát hiện lỗi.
- Trước ngày mở sổ dùng số mua của kỳ, từ ngày mở sổ tổng delta bằng 0.

Sau migration, mong đợi **SQLSTATE `23514`, constraint `license_assignments_seat_capacity`** khi thao tác được thực hiện trực tiếp ở DB.

Đây là kiểm DB. SPEC không nên gán mã HTTP cho VD-G10 nếu chưa xác định endpoint.

### #143

Đã xác nhận mô tả chính của SPEC:173:

- `commitment.repo.ts:165-169` sắp `requestId`.
- `commitment.repo.ts:148` khóa từng Request theo năm.
- `seat-month-subscription.service.ts:94-96,195-225` khóa tập hiện tại rồi khóa bổ sung các commitment cũ theo ID.
- `seat-month-subscription.service.ts:231-234` còn khóa các tháng.

Chưa đủ bằng chứng kết luận có hay không có vòng chờ thực tế. PLAN cần ghi cặp giao dịch và tập commitment giao nhau được dùng trong test.

### #128(c)

Giả thuyết có căn cứ:

- `role-right-grant.service.ts:119-129` tạo quyền theo vai có thể có `expectedEndDate`.
- `request-party.policy.ts:17-20` kiểm người đang giữ vai.
- `renewal-request.policy.ts:57-72` không xét cờ quyền theo vai.
- `assignment-renewal.service.ts:66-89` không chép bộ trường `roleRight`.

Cần dựng người đã thôi vai, có quyền còn mở với ngày kết thúc **dự kiến**, đang trong cửa sổ gửi Request và chưa chạy job thôi vai. Nếu dựng quyền đã có `valid_until`, `checkRenewable` sẽ từ chối `NOT_OPEN` và có thể tạo kết luận sai rằng giả thuyết đã được bác bỏ.

---

# 7. Bảng kiểm từng VD

Quy ước:

- **Được** — có căn cứ dựng dữ kiện và đạt kỳ vọng theo thiết kế.
- **Điều kiện** — cần sửa hoặc làm rõ fixture, assertion hay đường thực thi.
- **Vướng** — làm đúng PLAN hiện tại vẫn có khả năng không đạt cột Thì.
- **DB** — cần PostgreSQL thực tế mới chứng minh được.

Các mã lỗi rút gọn trong SPEC được đối chiếu với namespace HTTP đầy đủ bên dưới.

## G1 — Ngày làm việc cuối và hủy hồ sơ

| VD | Đánh giá | Dữ kiện, kết quả và mã lỗi |
|---|---|---|
| G1 | **Vướng** | Tách quyền bình thường khỏi A → S. Với fixture đúng, mở 200, complete 200, giữ `HANDING_OVER`, đăng nhập được. |
| G1b | Được | 04/12 trước ngày cuối. 409 `OFFBOARDING_CASE.CASE_NOT_BLOCKED`. |
| G1c | Được | Hồ sơ chưa bị chặn, chưa ghi (1b). 409 `OFFBOARDING_CASE.CASE_NOT_BLOCKED`. |
| G1d | Được | Cần file `ACCOUNT_LOCK_EVIDENCE` hợp lệ. 200. |
| G1e | Được | Sau thay đổi dự kiến, 409 `OFFBOARDING_CASE.REVOCATION_STARTED`, `true/0`. |
| G1f | Điều kiện | Cần fixture trực tiếp cho task hồ sơ không có (1a). 409 mã mới, `false/1`. |
| G1g | Điều kiện | Không được giữ (1a) từ fixture task đã hủy. Dời hợp lệ 200. |
| G1h | **Vướng** | Lịch hiện tại kiểm được (1a), chưa kiểm được số task đọc ngoài transaction. |
| G2 | Điều kiện | K1 cuối cùng, checklist DEPARTURE, thời điểm hoàn tất từ sau `accountLockAt`. Kiểm ba thời điểm. |
| G3 | Điều kiện | Dựng ba quyền độc lập, task đang làm do IT khác nhận. 200, kiểm tally, thông báo và quyền không phục hồi. |
| G3b | Được | Lý do ghost seat còn hiệu lực trên đúng task. 200, outcome `CONTINUES`. |

## G2 — Chọn quyền mở

| VD | Đánh giá | Dữ kiện, kết quả và mã lỗi |
|---|---|---|
| G4 | **Vướng** | Thiếu (1a) sẽ ra 409 trước 422. Với fixture đúng, mã cũ 422 `OFFBOARDING_CASE.ASSIGNMENT_NOT_AVAILABLE`, mã mới 200. |
| G4b | Điều kiện | Hai fixture độc lập. Mỗi fixture 200 và đúng một task S. Gọi lặp cùng hồ sơ có thể 409 `NOTHING_TO_REVOKE`. |
| G4c | Điều kiện | K1 có task hoàn tất `UNTIL_PAID_END`, Jira mở. 200, một task Jira. |
| G4d | Được | Không nêu tên 409 `OFFBOARDING_CASE.NOTHING_TO_REVOKE`; nêu tên 422 `OFFBOARDING_CASE.ASSIGNMENT_NOT_AVAILABLE`. Unit chỉ kiểm được refusal. |
| G4e | **Vướng** | 422 dự kiến đúng. Unit chưa chứng minh truy vấn không đi qua REQUEST. |

## G3 — Hoàn tất thu hồi sau gia hạn sớm

| VD | Đánh giá | Dữ kiện, kết quả và mã lỗi |
|---|---|---|
| G5 | DB | Dựng được K2 FIXED, A bắt đầu trước 05/12. Complete 200 nếu đường mở lại hợp lệ. |
| G5b | Điều kiện | 270.000 đồng đúng phép tính. Phải xác định đủ coverage, tháng, số dư và Request của 2027. |
| G5c | Được | Ngày 03/01, S đã bắt đầu. Complete 200, giữ A, S hết 03/01. |
| G5d | Điều kiện | Cần xác định `A.valid_from = 05/12`, không chỉ `granted_on = 05/12`. Khi đó kết thúc 06/12. |
| G5e | **Vướng** | Cần lịch khóa và kỳ gia hạn tiếp hợp lệ. 409 `SUBSCRIPTION_RENEWAL.SEATS_HAVE_OPEN_TASKS` hoặc 200 theo lịch. Tách 503 riêng. |
| G5f | **Vướng** | Fixture nhiều kỳ cần dựng rõ cách vượt điều kiện thời điểm ghi. Kiểm sức chứa trên chính dòng mở lại. |
| G5g | Điều kiện | Khoảng cách kỳ không tạo qua đường ghi thông thường. Dựng fixture trực tiếp, giữ predecessor để kiểm dừng ở cạnh không liên tục. |
| G5h | Điều kiện | Phải có dữ kiện ledger đã trả do transfer đúng assignment trong chuỗi và khoản đối chứng chưa trả. |
| G5i | **Vướng** | Luồng gia hạn bình thường trả 409 `SUBSCRIPTION_RENEWAL.NOT_RENEWABLE`, `reason = MEMBER_COUNTED`. |
| G5j | Được | Lần đầu 200. Lần thứ hai 409 `PROVISIONING_TASK.NOT_IN_PROGRESS`. Ca rollback kiểm cả task, assignment, audit, ledger và chứng cứ. |

`provisioning.policy.ts:177-189` và `provisioning.http-errors.ts:176-178` xác nhận mã lỗi lần hoàn tất thứ hai.

## G4 — Hạn và nhắc ghost seat

| VD | Đánh giá | Dữ kiện, kết quả và mã lỗi |
|---|---|---|
| G6 | **Vướng** | Reclaim 200, hạn 03/12. Lượt 05/12 không nhắc do thứ Bảy. Ngày làm việc tiếp theo có nguy cơ nhắc trùng. |
| G6b | Điều kiện | Reclaim 200. Lịch mặc định không nghỉ bổ sung cho hạn 11/12, kiểm nhắc 14/12 và chạy lại. |

## Phần 2 — Gia hạn ghi lùi ngày

| VD | Đánh giá | Dữ kiện, kết quả và mã lỗi |
|---|---|---|
| G7 | Điều kiện | Ghi ngày 15/12 với kỳ từ 01/12 khả thi khi đủ điều kiện ghi trễ. 200, quyền cũ hết 10/12, quyền mới từ 10/12. |
| G7b | Điều kiện | Quyền cũ còn mở có thể hủy thành khoảng rỗng. Kiểm `cancelled_at`, successor, Request gốc và seat-tháng. |
| G7c | **Vướng** | Trường hợp quyền hữu hạn bắt đầu đúng ngày mang sang có thể bị trigger `55000`. Thiếu oracle độc lập. |
| G7d | **Vướng** | Có thể dựng hai dòng cũ đã đóng. 409 `SUBSCRIPTION_RENEWAL.PLAN_ALREADY_SERVED` là hợp đồng mới, PLAN chưa đủ đường ánh xạ hai ID. |

## Phần 3 — Tự gia hạn

| VD | Đánh giá | Dữ kiện, kết quả và mã lỗi |
|---|---|---|
| G8 | Điều kiện | Dùng `adjustment.end = 31/12`, ngày quét 01/01. Kiểm 5 seat, 4 carry, quyền Lan `valid_until = 01/01`, đúng một thông báo cho IT. |
| G8b | Được | Job có guard `renewedById`, case và deadline event. Kiểm không nhân dòng hoặc event. |
| G8c | **Vướng** | Cần nhận task trước complete, chứng cứ hợp lệ, hồ sơ đủ điều kiện đóng. 200 nếu `ENDED_ALREADY` và bộ đếm đã sửa đúng. |
| G8d | Điều kiện | GRANT phải thực sự thuộc tập xét mang sang và đủ sức chứa. Job không có mã HTTP, kiểm rollback và lỗi nghiệp vụ đúng nhánh. |
| G8e | Được | Ghi tay đủ sức chứa, 409 `SUBSCRIPTION_RENEWAL.SEATS_HAVE_OPEN_TASKS`. Có test hồi quy `role-right.integration-spec.ts:744-755`. |

## Phần 3 — Deadlock và migration

| VD | Đánh giá | Dữ kiện, kết quả và mã lỗi |
|---|---|---|
| G9 | **Vướng** | Phải tách theo cặp lệnh. Không thể áp chung một audit, một thông báo và hai lệnh thành công. |
| G9b | Được | Hai lần `40P01`, tối đa hai lần gọi. HTTP 503 `SERVICE_UNAVAILABLE` qua mapper. |
| G9c | Điều kiện | Bổ sung `55P03`, `57014`, mất kết nối, lỗi nghiệp vụ, 503 do snapshot đổi. Mỗi trường hợp một lần. |
| G9d | Được | Dựng được bằng planner mock trả hai người phụ trách khác nhau. Kiểm writer và warnings dùng dữ kiện lần hai. |
| G10 | DB | Dựng được bằng fixture K2 có ledger mở giữa khoảng, không có bút toán. Kỳ vọng `23514`, `license_assignments_seat_capacity`. |

---

# 8. Kết luận bàn giao

| Task | Sẵn sàng | Việc phải khép trước khi giao |
|---|---|---|
| G2 | Chưa | Fixture 422, quy đổi tập ID, bộ đếm dùng chung, integration REQUEST/HANDOVER |
| G1 | Chưa | Tách fixture khỏi G3, sửa điều kiện kiểm khóa, thông báo và `alreadyDone` |
| G4 | Chưa | Đường dẫn repo, phân tuyến nhắc, kiểu nullable và ngày làm việc |
| G3 | Chưa | `recordAccessCut`, snapshot, đọc lại H, trigger, dữ kiện `MEMBERS` và lịch cạnh tranh |
| P2a | Chưa | Quyền hữu hạn, caller thứ hai, ba test cũ sau #321 |
| P2b | Chưa | Lỗi catalog công khai, lấy ID khi unique conflict và rollback |
| P3a/P3b | Chưa | Giao điểm ngày bắt đầu, giới hạn `ENDED_ALREADY`, thông báo và điều kiện đóng hồ sơ |
| P3c | Chưa | Entry point retry, số lần thử và bất biến riêng từng lệnh |
| P3d | Một phần | #153 có hướng sửa khả thi. #143 và #128(c) còn thiếu bằng chứng thực thi |

**Đề nghị phát hành SPEC/PLAN 0.6 trước khi giao coder.** Ưu tiên sửa những điểm làm sai đường chạy hoặc khiến test đỏ nhầm. Các phát hiện trên không yêu cầu mở lại quyết định nghiệp vụ của Owner.

## Phần chưa kiểm

- Chưa chạy PostgreSQL, migration, test, mutation, typecheck, lint, build, OpenAPI, CI hoặc nightly.
- Chưa xác nhận bằng runtime các vòng chờ #101, #135, #150, #143, khoảng mở lại tạm thời G3 và khả năng gửi Request của #128(c).
- Chưa xác nhận dependency graph sau khi thêm provider và chưa thể xác nhận các trần gate trên mã tương lai sau 5B.
- `origin/dev` được kiểm bằng ref cục bộ theo yêu cầu, không fetch.

**Giữ đúng phạm vi chỉ đọc. Không sửa hoặc tạo tệp, không commit, không đọc `.env`, không gọi mạng.** Rủi ro lớn nhất còn lại là các phép ghi hợp lệ về kết quả nghiệp vụ nhưng bị PostgreSQL từ chối ở bước chuyển trạng thái trung gian.