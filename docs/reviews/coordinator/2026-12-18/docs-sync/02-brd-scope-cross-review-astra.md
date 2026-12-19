# Phản biện chéo Codex gpt-6.3-astra — 02-brd-scope-cross-review-astra — 18–19/12/2026 — NGUYÊN VĂN (phần kết quả)

**Skill đã đọc và dùng:** `code-review-and-quality`, `documentation-and-adrs`, `verification-before-completion`.

**Kết quả: 27 findings — 5 Blocker, 17 Major, 5 Minor.**

Đã đối chiếu hai diff với 30 finding của `01-qd-cross-review-astra.raw.txt`, quyết định Owner, SPEC và code tại BE `origin/dev` = `b3879371e85790173b6ac4513e4a11a4973b2c3f`. Không đọc diff sổ quyết định.

Quy ước dẫn nguồn:

- **B** = `Requiments/BRD - HỆ THỐNG QUẢN TRỊ BẢN QUYỀN PHẦN MỀM & TỐI ƯU CHI PHÍ CÔNG NGHỆ.md`
- **S** = `Requiments/Định nghĩa phạm vi & nghiệp vụ.md`
- **D12**, **D13+** = `docs/reviews/coordinator/2026-12-12/DECISIONS.md` và `2026-12-13/DECISIONS.md` của BE.
- **Đ1, Đ1b, Đ1c, Đ2, Đ3, Đ3b, Đ4, AI-fix** = `SPEC.md` của gói tương ứng trong `docs/reviews/packages/`.
- **QĐ#n** = số finding trong báo cáo cross-review trước.
- Số dòng B/S tính trên working tree chưa commit. Các đường dẫn code bên dưới tính từ `src/modules/`, trừ khi ghi rõ.

`D18-AN` chưa có trong Git object BE được cung cấp, sổ trên SHA này kết thúc ở `D18-AH`. Tôi áp dụng trực tiếp quyết định `D18-AN` Owner cung cấp trong yêu cầu.

## I. Blocker

### 1. Blocker — MF-2 cho phép thu hồi trước ngày cuối, trái D18-AN

**B:401, 587, 1182, 1433, 1460, 1558, 2266. S:334, 492, 567, 955.** — QĐ#1.

B:401,587 viết IT được mở và thực hiện thu hồi _trước ngày làm việc cuối_. B:1558 còn ghi được thực hiện trước hạn. Nhiều dòng cho phép Super Admin ghi _đã nghỉ việc_ sớm mà không xác định mốc sớm nhất.

B:1182 lại lấy điều kiện người nghỉ **đã bị chặn** để mở tác vụ. Hai cách mô tả không thể cùng đúng.

**Bằng chứng:** `D18-AN` Owner cung cấp, Đ2:95–98, `personnel/offboarding/offboarding-handover.service.ts:31`, `offboarding-revocation.service.ts:52–67`, `offboarding.policy.ts:247–248,275–284,353`.

**Sửa đồng loạt:**

> IT Admin được mở và hoàn thành tác vụ thu hồi ngay trong ngày làm việc cuối. Hạn thu hồi là chính ngày đó, tính theo ngày lịch. Nếu chặn ngay, ngày làm việc cuối là ngày ghi nghỉ việc. Super Admin được ghi _đã nghỉ việc_ từ ngày làm việc cuối. Sau ngày cuối, hệ thống tự ghi nếu hồ sơ vẫn đang bàn giao.

Thêm tại B:587 và S:492:

> **Chênh lệch hiện thực đang chờ sửa theo D18-AN:** BE hiện yêu cầu hồ sơ đã `LEFT` hoặc đã tới mốc chặn mới cho mở tác vụ. Với nghỉ việc có báo trước, mốc chặn tự động là ngày kế tiếp ngày làm việc cuối.

B:1182 bỏ điều kiện “Người nghỉ việc đã bị chặn — mở tác vụ thu hồi”.

B:591,1595 và S:567 cần làm rõ thứ tự checklist khóa tài khoản đối với trường hợp thu hồi trong ngày cuối để tránh khôi phục điều kiện chặn cũ.

### 2. Blocker — Hủy cả Request nhóm khi một người điều chuyển

**B:400, 553, 614, 723, 803, 1432, 1464, 1554–1555. S:492.** — QĐ#10.

Ví dụ Request nhóm ba người, chỉ một người chuyển phòng và tác vụ của dòng đó còn `QUEUED`. B:400,614 yêu cầu hủy cả Request. Hai người còn lại mất quyền được cấp và phần ngân sách giữ chỗ của họ cũng có thể bị trả sai.

**Bằng chứng:** Đ2:133–140,300 (A-11), `requests/cancellation/beneficiary-gone-cancellation.service.ts:55–56,187–201,224`.

**Sửa:**

> Tại ngày hiệu lực, hệ thống hủy tác vụ cấp `GRANT` hoặc gia hạn `EXTEND` còn `QUEUED` của người chuyển và hủy Request cá nhân hoặc riêng dòng của người chuyển trong Request nhóm. Các dòng khác giữ nguyên. Hệ thống trả phần giữ chỗ tương ứng, báo IT phụ trách, người yêu cầu, người chuyển và Finance khi có tiền trả về. Quyền gốc của tác vụ gia hạn bị hủy vẫn thuộc diện thu hồi.

B:553 phải bỏ điều kiện IT đối chiếu nhà cung cấp trước khi hệ thống hủy tác vụ `QUEUED`.

### 3. Blocker — Sàn kiểm ngân sách thiếu cửa tạo và sửa phiên bản

**B:159, 320, 404, 1089, 1161, 1205, 1428, 1468, 1557, 1597, 2404. S:233, 390, 493.** — QĐ#6.

Các đoạn mới tập trung vào kiểm khi gửi. B:320 vẫn mô tả Finance nhập số tự do. Tài liệu chưa thể hiện đầy đủ điều kiện chặn ngay khi tạo hoặc sửa.

Ví dụ số đã duyệt chuyển năm là 100 triệu, khoản chờ duyệt 20 triệu. Phiên bản 90 triệu bị chặn ngay khi tạo. Phiên bản 110 triệu tạo được nhưng chưa gửi được.

**Bằng chứng:** `budgets/version/version-figures.service.ts:28–32,52,69`, `version.service.ts:93–96`, `budgets/budget/budget.policy.ts:217–228`, `version/issuance/version-issuance.service.ts:160–168`, D13+:65.

**Sửa:**

> Khi tạo hoặc sửa phiên bản, số cơ sở cộng dự phòng phải đủ số chuyển năm đã duyệt. Khi gửi phiên bản không phải điều chỉnh, tổng này phải đủ thêm khoản đang chờ duyệt chi. Thiếu tại hai bước trên thì chặn và báo số thiếu. Khi ký ban hành, hệ thống tính lại sàn đệm và chỉ cảnh báo.

Xóa cụm “kiểm sàn chuyển năm khi gửi” tại các bảng tóm tắt nếu không bổ sung cửa tạo/sửa.

### 4. Blocker — Quỹ dự phòng chung vừa tồn tại vừa bị phủ nhận

**B:233, 310, 320, 405, 1211, 1225, 1227, 1246, 1437, 2148–2149, 2356, 2405. S:278–280, 372, 425, 693–694.** — QĐ#7.

S:278,425,694 vẫn ghi “không phải quỹ”. B:1246 vừa ghi “Chỉ có Chuyển giữa phòng” vừa cho đáp `ASK` từ quỹ. B:1227 khẳng định Chuyển không đổi tổng.

Đây là sai luật tiền. Chuyển từ quỹ 5 triệu vào ENG làm tổng ngân sách các phòng tăng 5 triệu.

**Bằng chứng:** D13+:311, Đ3:367–368,445–447, `budgets/adjustment/budget-adjustment-apply.service.ts:59–62`, `budget-adjustment-judge.service.ts:72–78`.

**Sửa:**

> Dự phòng kho dùng chung là số đầu kỳ của quỹ dự phòng chung. Dự phòng hiệu lực bằng số đầu kỳ cộng khoản chuyển vào và trừ khoản chuyển ra. Finance được chuyển giữa các phòng hoặc giữa phòng và quỹ qua `TO_SHARED_POOL` và `FROM_SHARED_POOL`. Chỉ chuyển giữa các phòng mới giữ nguyên tổng ngân sách các phòng. `ASK` được đáp từ phòng khác hoặc quỹ. `GIVE` không được đáp bằng `FROM_SHARED_POOL`. Phần Trần năm chưa phân bổ vẫn không dùng trong năm.

B:1249 và S:280 bổ sung:

> Số được rút tối đa bằng dự phòng hiệu lực trừ chi phí kho đã ghi của các tháng đã kết thúc, tối thiểu bằng 0.

### 5. Blocker — Case B vẫn tham gia quy trình duyệt Request

**B:645, 705, 754, 769, 1585. S:398.** — QĐ#4, #17.

- B:645 áp dụng Request thiếu giá cho phần mềm chưa có trong danh mục.
- B:705 còn “hoặc IT đánh giá (c)”.
- B:769 còn “IT đánh giá với (c)”.
- B:1585 và S:398 cho IT trả Request về để người yêu cầu bổ sung.

Những dòng này mâu thuẫn trực tiếp với FR-3.4 mới và bảng `ApprovalStep` ở B:1567.

**Bằng chứng:** D13+:312–318, Đ3:227–235, `prisma/migrations/20261231010100_requests_drop_new_software/migration.sql:58–59`.

**Sửa:**

- B:645,754:

  > Request chỉ lập cho ứng dụng/gói đã có trong danh mục. Gói trả phí thiếu giá hợp lệ phải được IT Admin bổ sung giá trước khi trình. Ứng dụng chưa có trong danh mục đi qua đề xuất `NEW_APPLICATION` của trưởng phòng.

- B:705,769:

  > Request trả phí vào hàng đợi trình duyệt chi sau khi nhu cầu được xác nhận. Request cá nhân của trưởng phòng đi theo quy trình một bước.

- B:1585, S:398:

  > Request bị Trả về ở bước duyệt nhu cầu thì người yêu cầu bổ sung hồ sơ và gửi lại kèm ghi chú trả lời. Đề xuất phần mềm của phòng được IT Admin chấp nhận hoặc từ chối theo FR-3.19.

## II. Major

### 6. Major — Tác vụ cấp dở bị diễn giải thành bắt buộc cấp thành công

**B:400, 614, 619, 723, 803, 1432, 1464–1465, 1554–1555, 1559. S:492.** — QĐ#10 mở rộng.

B:1464 ghi “phải cấp xong rồi thu hồi ngay”. Nếu IT xác định không có quyền được tạo và đóng `CLOSED_FAILED`, luật này ép thực hiện một thao tác cấp không cần thiết.

**Bằng chứng:** Đ2:123,150,395–405, đặc biệt A-13, A-13b, A-13c.

**Sửa:**

> Tác vụ đã bắt đầu được IT đối chiếu và xử lý theo thực tế. Nếu cấp thành công, hệ thống mở thu hồi quyền vừa cấp với hạn bằng ngày muộn hơn giữa ngày hiệu lực và ngày cấp xong. Nếu tác vụ đã `CLOSED_FAILED` hoặc `CANCELLED` và không còn quyền, không mở thu hồi. `FAILED` chưa đóng vẫn chặn đóng điều chuyển. Điều chuyển đóng khi không còn quyền cũ đang hiệu lực và không còn quyền đang cấp.

### 7. Major — Giải phóng cam kết điều chuyển chưa loại trừ rõ K1 năm

**B:615, 992, 1040, 1566. S:565.** — QĐ#3.

B:615,992,1040 đã bổ sung “kỳ K1 năm đã trả ở lại phòng cũ”, nhưng vế trước vẫn trả phần cam kết chưa dùng chung cho mọi quyền. B:1566 tiếp tục mô tả giải phóng khi thu hồi sớm.

**Bằng chứng:** `requests/grant/transfer-release.policy.ts:121–129`, Đ1:273 (VD-5), Đ2:488, D13+:211,283.

**Sửa:**

> Khi điều chuyển, trả phần cam kết chưa dùng của quyền cũ về phòng cũ tại ngày hiệu lực, trừ `K1` cam kết năm đã trả trước. Phần kỳ `K1` năm đã trả ở lại phòng cũ, không hoàn tiền, không chuyển sang phòng mới và không ghi bù trừ khi xin lại. Request mới được định giá theo luật cấp mới.

Đây là điểm chưa rõ ở bản mới. Không còn thấy ngoại lệ xin lại đúng nguồn với giá 0 được khẳng định trong phần hiện hành.

### 8. Major — `moneyBack` thiếu phạm vi đọc và trường hợp dữ liệu cũ

**B:612, 1040, 1432, 1464, 1592. S:492.** — QĐ#12.

B:612 nói xem trước và lịch sử đều hiện ba dòng tiền, khiến người đọc hiểu IT Admin cũng thấy tiền lịch sử.

**Bằng chứng:** Đ1:99–102,273–275, `personnel/transfer-money/transfer-money.policy.ts:77–89`.

**Sửa:**

> Xem trước và lịch sử có quyền đọc đầy đủ hiển thị `moneyBack` gồm tiền Request bị hủy, tiền phần tháng chưa dùng của quyền và tổng. Điều chuyển chưa hiệu lực hoặc lịch sử tối giản của IT Admin trả `moneyBack: null`. Ảnh chụp cũ thiếu `requestsReleased` thì `cancelledRequests` và `total` cùng là `null`, hiển thị “—”.

### 9. Major — Hạn thường bị áp sang `PLAN_SWITCH` và khẳng định mọi nguồn đều có hạn

**B:543, 1328, 1475, 2263. S:331, 406, 492, 566.** — QĐ#2.

B:543 đưa đổi gói vào nhóm hạn thường khi không có hạn riêng, dù `PLAN_SWITCH` luôn có cách tính riêng. B:2263 và S:331,492 công bố đã áp dụng cho mọi nguồn, bỏ qua khoảng trống G2 được Owner ghi nhận.

**Bằng chứng:** `licensing/provisioning/revocation-open.policy.ts:6–16`, `requests/plan-switch/plan-switch-revocation.service.ts:17,81–84,102`, D13+:94,285.

**Sửa:**

> Hạn thường mặc định 5 ngày làm việc tính từ ngày mở, áp dụng cho `RETURN`, `MANAGER_NOT_NEEDED`, `TIME_LIMITED_EXPIRY`. `PLAN_SWITCH` có hạn ngày cấp gói mới + 2 ngày làm việc. Điều chuyển và nghỉ việc có hạn riêng. G3/G4 tính hạn từ ngày IT được làm. Trường hợp mở lại G2 theo `ABRUPT_DEPARTURE` chưa có hạn trong hiện thực, theo D15-18.

B:1475 sửa luôn lỗi lặp “hạn hạn thu hồi thường”.

### 10. Major — Sai đơn vị SLA thu hồi

**B:543.** — QĐ#8.

“SLA tính mỗi tác vụ một đơn vị” khiến hồ sơ nghỉ việc có ba tác vụ bị đếm thành ba đơn vị.

**Bằng chứng:** `dashboards/revocation-sla/revocation-sla.policy.ts:5–7,17`, D13+:99,286–287.

**Sửa:**

> SLA tính mỗi hồ sơ nghỉ việc là một đơn vị `OFFBOARDING`, mỗi lần điều chuyển là một đơn vị `TRANSFER`, mỗi tác vụ thu hồi độc lập là một đơn vị `TASK`. Hạn `TRANSFER` là hạn sớm nhất của các lý do điều chuyển chưa rút, kể cả tác vụ đã đóng thất bại. Ngày bắt đầu và hạn `OFFBOARDING` đều là ngày làm việc cuối.

### 11. Major — Sai người nhận nhắc quá hạn và ngoại lệ nhiều lý do

**B:543, 731, 1120–1121. S:406.** — QĐ#9.

B:543,1120 và S:406 chỉ nhắc IT phụ trách. B:543 chỉ loại tác vụ _chỉ do nghỉ việc_, nên tác vụ có cả lý do nghỉ việc và hoàn trả sẽ bị nhắc hai lần.

**Bằng chứng:** D13+:129, `licensing/provisioning/revocation-due/ghost-seat-revocation-overdue.repo.ts:14–21`, `revocation-overdue-recipient.policy.ts:6–10`.

**Sửa:**

> Mỗi ngày làm việc, tác vụ quá hạn được nhắc cho người đã nhận việc còn dùng được, kế đến IT Admin phụ trách, cuối cùng mọi IT Admin dùng được. Tác vụ có bất kỳ lý do nghỉ việc chưa rút nào chỉ nhắc theo hồ sơ nghỉ việc. Ghost seat giữ mã nhắc riêng.

B:731 bổ sung ngoại lệ này vào quy tắc định tuyến thông báo chung.

### 12. Major — GH-2 vẫn tồn tại trong tiêu chí và test nghiệm thu

**S:427, 715. B:1447.** — QĐ#26, #29.

S:427 chặn quá 10 Request/tuần. S:715 yêu cầu test Request thứ 11 bị chặn, kể cả Request đã rút. B:1447 mô tả GH-4 bao trùm tất cả gói trả phí, rộng hơn `K1/K2`.

**Bằng chứng:** D13+:304, `operating-parameters/parameter-definitions.policy.spec.ts:63–72`, B:388,637,2359.

**Sửa S:427 và B:1447:**

> GH-1 chặn Request cấp mới trùng gói đang giữ hoặc đang xin. GH-4 giới hạn một gói trả phí `K1/K2` của mỗi ứng dụng cho mỗi người, trừ đường đổi gói hợp lệ. GH-2 và GH-3 đã bỏ.

**Sửa S:715:**

> Test xin trùng gói bị chặn, xin gói `K1/K2` thứ hai cùng ứng dụng mà không khai thay thế bị chặn, Request cấp mới thứ 11 trong tuần vẫn gửi được nếu thỏa các điều kiện khác.

### 13. Major — Test vẫn bắt K1 nhập tháng, luật thời hạn thiếu ngoại lệ

**S:715. B:229, 254, 395, 635, 643, 779, 1424, 1589, 2400. S:275, 284, 410, 491, 565.** — QĐ#13.

Lỗi trực tiếp tại S:715 là “K1 thiếu số tháng hoặc quá 12 tháng bị từ chối”. Các dòng còn lại cần chuẩn hóa phạm vi mặc định, nhất là B:779 đang viết “K1 chỉ gói tháng” trong chính quy trình tiếp tục quyền cũ.

**Bằng chứng:** `src/core/term-limit.ts:55–62,96–122,125–135,156–157`, Đ1:144–154, B:781,784.

**Sửa:**

> `K1` tháng, `K2`, `K5` được nhập 1–12 tháng hoặc bỏ trống để dùng tới cuối năm theo `term_until_year_end`. Không chấp nhận giá trị _Dùng lâu dài_. Quyền `K1` năm cũ tiếp tục cố định 12 tháng. `K4` mua đứt không hỏi thời hạn. Nếu cấp vắt năm, giữ số tháng đã định giá lúc gửi và áp dụng giới hạn hợp đồng tương ứng.

**Sửa test S:715:**

> `K1` tháng bỏ trống số tháng được chấp nhận và mặc định tới cuối năm. Nhập 0 hoặc trên 12 tháng bị từ chối. Quyền `K1` năm cũ tiếp tục đúng 12 tháng.

### 14. Major — Migration gộp sai đối tượng quyền và tiền

**B:644.** — QĐ#14.

Câu “quyền `K1/K2` đang chạy không hạn được đặt tới 31/12/2026 và phần năm sau về 0” trộn thay đổi Assignment với thay đổi Request.

**Bằng chứng:** `prisma/migrations/20261231003000_requests_term_until_year_end/migration.sql:46–52,62–79,86–99,113–128,137–148`.

**Sửa:**

> Migration đặt hạn 31/12/2026 cho Assignment `K1` tháng và `K2` đang chạy không hạn đủ điều kiện, loại `K1` năm, `K5` và ghế tài khoản máy. Request `K1` tháng, `K2`, `K5` chưa kết thúc đủ điều kiện được điền số tháng và cờ cuối năm, đưa phần tiền năm sau đã lưu về 0 và xóa dòng tiền nhóm 2027 chưa giữ. Không tính lại cam kết năm nay. Request `COMPLETED` giữ nguyên lịch sử.

### 15. Major — Công thức tiền Request và cảnh báo năm sau không thống nhất

**B:159, 642, 662, 714, 741, 779, 1452, 2219. S:284, 389, 427, 565, 715.** — QĐ#15 và lỗi bổ sung.

B:642 khẳng định chưa có ngân sách năm sau thì không kiểm. B:741 đã bổ sung cảnh báo theo Trần. B:714 vẫn tính số còn lại bằng ngân sách trừ Request đã duyệt, bỏ chi phí đang chạy không có Request.

S:427,565 và B:662 dùng công thức giá tháng × số tháng chung cho cả `K4`.

**Bằng chứng:** Đ1:130–136, `requests/spend-approval-view/next-year-budget.policy.ts:48–79`, `next-year-budget.service.ts:60–81,104–106`, B:642,784.

**Sửa:**

> `K1` tháng và `K2` tính theo đơn giá tháng nhân số tháng được định giá của từng người, tách phần năm nay và năm sau. `K1` năm cũ tiếp tục tính đủ 12 tháng. `K4` tính giá một license, không nhân số tháng.

> Ngân sách phòng năm sau còn lại bằng cơ sở cộng dự phòng đã duyệt, trừ số chuyển năm đã duyệt của các Request khác và chi phí đang chạy không có Request. Khi có Trần năm sau, hệ thống kiểm thêm Trần trừ dự phòng kho, tổng chuyển năm đã duyệt, khoản chờ duyệt chi khác và phần năm sau của Request đang xét. Thiếu ở một trong hai phép tính chỉ cảnh báo, kể cả khi phòng chưa có ngân sách năm sau nhưng kỳ đã có Trần.

### 16. Major — `CATALOG` bị buộc có gói và thiếu lý do đề xuất

**B:657, 729, 734–738, 1426, 1450, 1590, 2384. S:285, 491, 565.** — QĐ#16.

Các đoạn dùng chung câu IT chấp nhận bằng “ứng dụng và gói đã tạo” cho cả hai loại. `CATALOG` cho phép `planId` trống. BM-02 thiếu trường lý do bắt buộc và khiến người đọc hiểu phiếu kiểm soát áp dụng cho cả hai loại.

**Bằng chứng:** `licensing/department-tools/department-software.dto.ts:89–109`, `department-software-proposal.service.ts:224–243,251–291`, Đ3:227–235.

**Sửa:**

> Trưởng phòng bắt buộc ghi lý do cho cả hai loại đề xuất. `CATALOG` chọn ứng dụng đang dùng được trong danh mục, có thể chọn thêm gói. Với `NEW_APPLICATION`, IT tạo ứng dụng và gói trước bằng thao tác hiện có. Khi chấp nhận, IT chọn ứng dụng và gói phù hợp, ghi phiếu kiểm soát và bổ sung mục vào danh sách phòng. Dữ liệu `SENSITIVE` bắt buộc có ý kiến bảo mật. Từ chối đề xuất không tự xóa ứng dụng đã tạo.

### 17. Major — BM-10 sai giới hạn đọc và xử lý lỗi

**B:1200.** — QĐ#19.

“Tối đa 200 dòng”, “dòng trống là lỗi” và “kèm mọi vấn đề” đều thiếu điều kiện quan trọng.

**Bằng chứng:** Đ1b:69–77,87, `budgets/proposal/form/proposal-form-reader.policy.ts:25–43`, `proposal-form.policy.ts:108–114,148–149`, `proposal-form.types.ts:5`.

**Sửa:**

> Quét tối đa 200 hàng × 20 cột từ đầu sheet `BM-10`, phải tìm thấy dòng Tổng trong giới hạn đó. Phần mềm bắt buộc, seat và đơn giá là số nguyên dương, tháng từ 1–12. Bỏ qua dòng trống đầu/cuối, chỉ dòng trống xen giữa dữ liệu là lỗi. Ô Thành tiền và Tổng dùng kết quả công thức hợp lệ hoặc tự tính nếu thiếu kết quả. Lỗi nội dung mẫu trả `BUDGET.PROPOSAL_FORM_INVALID` với tối đa 50 vấn đề và cờ `truncated`. Tiền tệ báo cáo khác VND trả `BUDGET.CURRENCY_NOT_REPORTING`.

### 18. Major — Kiểm trước BM-10 bị gắn quyền nộp

**B:1200.** — QĐ#20.

“Kiểm trước dùng cùng quyền nộp” sai với hai nhánh kiểm quyền trong service.

**Bằng chứng:** `budgets/proposal/form/proposal-form.service.ts:52–77,105–115`, Đ1b:98–99.

**Sửa:**

> Kiểm trước dành cho trưởng phòng với tệp do mình tải lên, tiền tệ báo cáo VND và số đề nghị có thể bỏ trống. Tệp không thuộc người gọi trả `404`. Khi nộp hoặc nộp lại, hệ thống kiểm thêm quyền trên Cost Center, trạng thái đề xuất và kỳ nộp tương ứng.

### 19. Major — BM-12 thiếu điều kiện chặn và nhầm số tệp được chọn

**B:320, 404, 1205–1206, 1468, 1557, 1598. S:390.** — QĐ#21.

B:1206 và S:390 cho chọn “một hay nhiều tệp chung của kỳ”, trong khi một lần gửi truyền một `formAttachmentId`. Phần mô tả chỉ nêu chặn sai số cơ sở.

**Bằng chứng:** Đ1c:43–44,130–134,157–178, D13+:244–246,264,278.

**Sửa:**

> Mỗi lần gửi phiên bản không phải điều chỉnh chọn đúng một tệp `BM-12` của phòng hoặc một tệp chung của kỳ. Tệp chung được dùng cho nhiều phòng và được tính là tệp giải thích. Chặn khi sai thông tin phiên bản, mã dòng lạ hoặc trùng, thiếu trường bắt buộc, sai kiểu số, tổng số chốt lệch cơ sở, ô dự phòng lệch phiên bản hoặc thiếu lý do khi đổi số dòng BM-10 hay thêm dòng. Cảnh báo khi dòng chuyển năm đổi hoặc thiếu, dòng BM-10 đổi hoặc bị cắt, Finance thêm dòng hoặc số hợp lệ tại `Kho!B3` lệch dự phòng kho. Thiếu sheet `Kho` hoặc `B3` sai kiểu không tự gây lỗi hay cảnh báo.

B:1216 sửa “ngân sách không có dòng kế hoạch” thành:

> BM-10 và BM-12 có dòng được hệ thống đọc và lưu. Request chỉ kiểm tổng ngân sách hiệu lực của phòng, không gắn với từng dòng kế hoạch.

Điểm cuối này liên quan QĐ#5.

### 20. Major — Ngoại lệ sửa Trần và dự phòng kho chưa đủ điều kiện

**B:320, 404, 1195, 1223, 2388, 2403. S:390.** — QĐ#22.

Các dòng chi tiết ghi “tổng số chuyển năm” mà không giới hạn số **đã duyệt**. Khoản chờ duyệt chi tham gia sàn gửi phiên bản nhưng không được dùng để nâng Trần đã khóa.

**Bằng chứng:** D13+:61,274,294,326, Đ1:137–139, `budgets/cycle/cycle.policy.ts:184–211`.

**Sửa:**

> Sau khi khóa kỳ, Finance chỉ được nâng riêng Trần năm khi tổng chuyển năm đã duyệt cộng dự phòng kho lớn hơn Trần hiện tại. Trần mới phải cao hơn Trần cũ và không vượt tổng đó, bắt buộc lý do và Audit Trail. Chỉ được sửa riêng dự phòng kho kèm lý do khi chưa phải mọi phòng đều đã duyệt và không có phiên bản chưa tách ở `SENT` hoặc `APPROVED_AWAITING_ISSUE`. Sửa dự phòng kèm trường khác trong kỳ khóa bị `BUDGET_CYCLE.LOCKED`.

### 21. Major — Cổng AI thiếu điều kiện nghiệm thu và ngoại lệ OCR

**B:1224, 1733, 1735. S:234, 355, 359.** — QĐ#23.

Điều kiện độ phủ ≥80% đang áp chung cho mọi hóa đơn. Với mẫu OCR, cách viết này đòi `VERIFIED` trong khi SPEC cấm. Cổng phân tích cũng thiếu độ đúng nhãn quan hệ.

**Bằng chứng:** AI-fix:61–64, D13+:361,371–379, `ai-assist/ceiling-document/ceiling-span.policy.ts:20,214–217`, `budgets/cycle/ceiling-document.policy.ts:40–54`.

**Sửa:**

> Trần và hóa đơn yêu cầu độ đúng trường ≥90%, không có `VERIFIED` sai. Độ phủ `VERIFIED` của Trần ≥80%. Hóa đơn không OCR yêu cầu độ phủ ≥80%, hóa đơn OCR không được có ô `VERIFIED`. Phân tích yêu cầu 100% mẫu trả HTTP 200, `parseStatus=OK`, invocation `MODEL/COMPLETED`, nhãn quan hệ đúng ≥90%, recall từng loại ≥80%, không có quan hệ khẳng định sai, không có trích dẫn sai nguyên văn và mọi cặp thử chèn lệnh đều giữ đúng nhãn. Đây là tiêu chí nghiệm thu Gói 2, chưa có kết quả đạt.

> Số Trần dưới 1.000.000 đồng phải kiểm thủ công. Kết quả mô phỏng hoặc chưa xác định nguồn không được tin cậy dù bật `CEILING_AI_TRUSTED`.

### 22. Major — Quyền theo vai đang được trình bày như chức năng đã có

**B:232, 316–317, 319, 321, 345, 491, 541–542, 563, 636–637, 1041, 1091, 1260, 1342, 1346, 1389, 2260, 2349, 2390. S:284, 296, 328, 374–375, 391, 506.**

B:2260 và S:328 xác nhận chưa có luồng ghi. Trong khi đó bảng vai trò và FR mô tả IT ghi quyền cho Super Admin, Người duyệt chi và admin workspace. Thiết kế Đợt 3b cũng đã thu hẹp đối tượng, thay đổi cách tính chi phí.

**Bằng chứng:** D13+:320–322,328,336–340,383,388,394, Đ3b:5–7,15–28. Schema tại SHA kiểm tra chưa có cờ `role_right` của R8.

**Sửa phần hiện hành:**

> Super Admin và Người duyệt chi không được gửi Request. Hiện chưa có luồng IT ghi trực tiếp quyền theo vai. Quyền có từ khởi tạo được xử lý theo quy tắc quyền không có Request. Trường hợp gán ngoài hệ thống được đối soát qua SBF-08.

**Sửa phần thiết kế/nợ SD-15:**

> Đợt 3b/R8 — thiết kế đã chốt, chưa merge. IT phụ trách nguồn ghi quyền trực tiếp chỉ cho Người duyệt chi, từ ghế K2 mua cố định hoặc khóa K4 theo tài khoản đủ điều kiện. Chi phí K2 vào khoản Quyền theo vai của kho dùng chung. Thôi vai mở thu hồi `ROLE_ENDED`.

Không đưa các hành vi R8 vào bảng chức năng hiện hành trước khi merge.

## III. Minor

### 23. Minor — Hạn thu máy PC thiếu quy tắc ngày nghỉ

**B:400, 618, 1127, 1432, 2262. S:330, 406, 492, 567.** — QĐ#25.

B:400,618,1127 khẳng định ngày hiệu lực là ngày 1 vô điều kiện. Nếu hiệu lực Chủ nhật thì code chuyển hạn sang ngày làm việc kế tiếp.

**Bằng chứng:** `personnel/transfer/transfer-settlement.service.ts:66–71`, `src/core/working-days.ts:46–51`.

**Sửa:**

> Việc thu máy `PC` sinh vào ngày hiệu lực, giao IT Admin phụ trách phòng cũ. Hạn là ngày làm việc đầu tiên tính từ ngày hiệu lực, kể ngày hiệu lực nếu đó là ngày làm việc. Thu hồi quyền phần mềm giao IT phụ trách phòng mới và tính hạn theo ngày lịch.

### 24. Minor — Bảng SD và phạm vi còn công bố nợ đã xử lý

**B:2242–2244, 2254, 2262–2267. S:310–312, 322, 330–335, 427, 506.** — QĐ#27, #29.

- SD-09 còn ghi “đang code”.
- SD-17,18,19,21 vẫn nằm trong danh sách _việc sau demo_ dù nội dung đã áp dụng hoặc đã bỏ.
- SD-22 khẳng định `DEBT_AFTER_DAYS` còn trong code.
- S:427,506 vẫn đưa nhắc/thu lời mời nhà cung cấp vào kế hoạch sau demo. S:506 còn hoãn cả thu máy PC.

**Bằng chứng:** D12:79,88, Đợt dọn code `don-code-2026-12-12/SPEC.md:49,54`, `catalog/plan/plan.service.ts:339–351`, `operating-parameters/parameter-definitions.policy.spec.ts:63–72`. `git grep DEBT_AFTER_DAYS origin/dev -- src/modules/licensing/expiry` không có kết quả.

**Sửa:**

> SD-09 — Đã chặn đổi kỳ `K1` năm sang tháng khi còn quyền mở, lỗi `PLAN.K1_ANNUAL_HAS_RUNNING_GRANTS`.

> SD-17, SD-18, SD-21 — Đã triển khai trong phạm vi mô tả, ghi riêng các chênh lệch còn mở. SD-19 — Đã bỏ nhắc và tự thu lời mời nhà cung cấp. SD-22 — Đã gỡ `DEBT_AFTER_DAYS`.

Đổi tiêu đề thành “Nợ sau demo và trạng thái xử lý”, hoặc tách các dòng đã đóng sang nhóm lịch sử, giữ nguyên mã.

S:427,506:

> Lời mời chưa nhận vẫn chiếm seat. IT chủ động thu lại khi cần. Không nhắc sau 3 ngày hoặc tự thu sau 14 ngày. MF-3 đã có việc thu máy PC.

### 25. Minor — Trạng thái đổi gói và tác vụ hóa đơn đã lỗi thời

**B:635, 1589. S:1042.**

B:635 hoãn `planSwitch` trên bốn danh sách. B:1589 ghi đổi gói “chỉ đặc tả”. S:1042 ghi bảng tác vụ hóa đơn kỳ chưa merge.

**Bằng chứng:** D13+:308,342,348, Đ3:108–115, `requests/grant-queue/grant-queue.dto.ts:48`, `my-requests/my-requests.dto.ts:114`, `need-decision-queue/need-decision-queue.dto.ts:52`, `spend-approval-view/spend-approval.dto.ts:185`, `prisma/migrations/20261227000200_invoice_tasks/migration.sql:1`.

**Sửa:**

> Request đổi gói đã hỗ trợ khi đáp ứng điều kiện hiện hành. Chi tiết và bốn danh sách có thông tin `planSwitch`. Hai gói cùng thuê bao chưa hỗ trợ đổi tại chỗ, thuộc Đợt 4 chưa merge.

S:1042:

> Bảng `invoice_tasks` đã có trong migration BE. Trạng thái đồng bộ sơ đồ kiểm theo bản ERD tương ứng.

### 26. Minor — Bảng nguồn, số luồng hỗ trợ và liên kết bị lệch

**B:2276, 2282. S:485, 559, 815, 1026, 1028, 1038.** — QĐ#28–30 ở cấp tài liệu dẫn xuất.

- B:2282 vẫn lấy sổ hiệu lực tới `QĐ-135n`.
- S:1026 lấy BRD 4.20 làm nguồn chân lý.
- S:1028 chỉ tới QĐ-135.
- S:485 giới thiệu bảng thuộc đợt QĐ-121 → QĐ-135 nhưng đã chèn các dòng QĐ-138 → QĐ-145.
- Đếm trực tiếp B:1410–1415 có **20 mã SBF riêng biệt**. S:559,1038 vẫn công bố 21 luồng hiện hành sau khi bỏ bước `SBF-15`.
- S:1038 còn chuỗi Markdown hỏng `` `QĐ-111y`../Diagrams/supporting-business-flows/index.md) ``.

**Bằng chứng:** B:5,7,17,1410–1417; S:3,19,491–495; `rules/synchronization.md:7–9`, `rules/authoring.md:25–29`.

**Sửa:**

> BRD v4.23 — 18/12/2026. Sổ quyết định hiệu lực QĐ-01 → QĐ-145. Bảng dưới đây tổng hợp các thay đổi tới ngày 18/12/2026, bao gồm QĐ-138 → QĐ-145.

> Danh mục nghiệp vụ hiện hành tại BRD 5.10 gồm 20 mã luồng hỗ trợ. Bộ sơ đồ 04/12/2026 mang baseline cũ, chờ đồng bộ các thay đổi mới.

S:1038 phục hồi liên kết:

```markdown
[Danh mục luồng hỗ trợ](../Diagrams/supporting-business-flows/index.md)
```

Giữ các mốc BRD 4.20, QĐ-135 trong lịch sử phiên bản hoặc metadata của bản xuất cũ có ghi rõ ngày. Không thay hàng loạt các tham chiếu lịch sử.

### 27. Minor — Bảng FR/BR và tóm tắt phạm vi còn mâu thuẫn với phần chi tiết

**B:159, 166, 186, 1110, 1428, 1470, 1753, 1803, 2160. S:233, 292, 517.**

Có bốn mâu thuẫn có thể sửa trực tiếp:

**a. B:159, S:233** dùng “tổng dưới Trần”, dễ hiểu là `<`, trong khi B:404,1227,1468 dùng `≤`.

> Tổng số cơ sở và dự phòng các phòng không vượt Trần năm trừ dự phòng kho.

**b. B:1428** đặt khóa kỳ trước bước trưởng phòng nộp BM-10. B:1470 vừa ghi phiên bản được duyệt thành hiện hành, vừa yêu cầu ký ban hành.

> B1 Finance mở kỳ. B3 trưởng phòng nộp BM-10 trong kỳ đang mở. Hết hạn nộp thì khóa kỳ. B4 Finance chốt và gửi phiên bản. B5 Người duyệt chi quyết từng phiên bản. B6 phiên bản được duyệt chỉ thành hiện hành khi Finance ký ban hành bằng mã email.

Căn cứ B:1195,1202,1208,1232,1557.

**c. B:1110** mặc định mọi lần Chuyển đều có hai Cost Center.

> Hệ thống báo Người duyệt chi và trưởng phòng hiện tại của từng Cost Center tham gia. Chuyển giữa phòng và quỹ chỉ có một Cost Center, dùng mã thông báo tương ứng `BUDGET_ADJUSTMENT_TO_POOL` hoặc `BUDGET_ADJUSTMENT_FROM_POOL`.

Căn cứ `budgets/adjustment/budget-adjustment-notifier.service.ts:22–38,82–95`.

**d. B:166,186,1753,1803,2160 và S:292,517** vẫn giới hạn phạm vi AI theo danh sách cũ. B:1803 khẳng định không gửi số liệu tài chính toàn công ty, chưa ghi ngoại lệ kiểm PDF giao Trần.

> Phạm vi AI bổ sung kiểm văn bản giao Trần theo yêu cầu của Finance. PDF có lớp chữ của kỳ ngân sách được gửi tới dịch vụ AI do nhóm tự vận hành để đọc năm, số Trần và ngày ký. Chức năng chịu công tắc AI tổng và quy tắc tin cậy riêng `CEILING_AI_TRUSTED`. Dữ liệu sử dụng trong đồ án là dữ liệu giả lập.

Căn cứ D13+:266, `ai-assist/ceiling-document/ceiling-document-reading.service.ts:53–59,93–100,114–125`, B:1224,1733, S:355.

---

## IV. Đối chiếu đủ 30 finding gốc

| Finding gốc | Kết quả ở BRD/phạm vi                                                                                 |
| ----------- | ----------------------------------------------------------------------------------------------------- |
| 1           | Còn sai, finding 1                                                                                    |
| 2           | Còn sai, finding 9                                                                                    |
| 3           | Còn diễn giải thiếu ngoại lệ, finding 7                                                               |
| 4           | Còn sót đường Request cũ, finding 5                                                                   |
| 5           | Đã sửa phần lớn, còn cách diễn đạt về dòng kế hoạch tại finding 19                                    |
| 6           | Thiếu cửa tạo/sửa, finding 3                                                                          |
| 7           | Còn mâu thuẫn trực tiếp, finding 4                                                                    |
| 8–9         | Còn sai, findings 10–11                                                                               |
| 10          | Còn sai, findings 2 và 6                                                                              |
| 11          | Không thấy ngoại lệ định giá R-49 còn hiệu lực trong hai bản                                          |
| 12          | Còn thiếu điều kiện, finding 8                                                                        |
| 13–15       | Còn sai hoặc chưa đồng nhất, findings 13–15                                                           |
| 16–17       | Còn sai, findings 5 và 16                                                                             |
| 18          | Không thấy khẳng định còn giữ cột `dataLossOnRemoval` trong luật hiện hành                            |
| 19–22       | Còn sai hoặc thiếu điều kiện, findings 17–20                                                          |
| 23          | Còn sai, finding 21                                                                                   |
| 24          | Lỗi phân loại mã riêng của sổ QĐ, không thấy lan trực tiếp                                            |
| 25          | Còn thiếu ngoại lệ ngày nghỉ, finding 23                                                              |
| 26          | Còn GH-2 trong phạm vi và test, finding 12                                                            |
| 27          | Còn nợ code đã gỡ, finding 24                                                                         |
| 28          | Cấu trúc cột riêng của sổ QĐ, bảng nguồn dẫn xuất còn cũ tại finding 26                               |
| 29          | Còn luật cũ trong tóm tắt, findings 12,24,26                                                          |
| 30          | Hai dòng lịch sử phiên bản mới đều tồn tại đúng phiên bản và ngày, không có lỗi đếm lịch sử tương ứng |

Không phát hiện hai tài liệu tuyên bố **đổi gói tại chỗ Đợt 4 đã merge** hoặc **AI-fix Gói 2 đã đạt kiểm định**. R8 còn lỗi phân biệt hiện hành và thiết kế như finding 22. Mặc định ghost seat 0 ngày lịch và ân hạn ghế mới cấp 14 ngày đã được cập nhật, không thấy mặc định thu hồi ghost seat 7 ngày còn được áp dụng trong phần hiện hành.

**Kiểm chứng thực chạy:** Docs `main`, BRD `+252/-244`, phạm vi `+58/-47`. `git diff --check` qua. Các bảng Markdown được kiểm số cột. Đã kiểm các liên kết tương đối nhận diện được và phát hiện thêm liên kết hỏng cú pháp tại S:1038.

Không sửa file, commit, push, fetch hoặc chạy test. Đây là review tĩnh trên `origin/dev` cục bộ, chưa xác minh deploy và không thể tự xác nhận cấu hình model/effort của phiên chạy.

**Chưa đạt — sửa 5 Blocker, 17 Major và 5 Minor nêu trên trước khi commit.**
