# Review đối kháng: xóa dữ liệu và số liệu dùng (N1, N7, N17) — `167b668ad..72ec01aa5`

**Kết luận: chưa Đạt.** Không có lỗi Critical. Có 5 lỗi Required trong mã, 1 nhóm test thiếu và 3 chỗ SPEC chưa phủ cần chốt. N7 không thấy lỗi.

Các câu SQL xóa của N1 đúng chữ SPEC. Lỗi nằm ở chỗ **đọc lại sau khi xóa**.

- **Skill đã đọc:** `code-review-and-quality`, `doubt-driven-development`, `security-and-hardening`. Tự phản biện trong một phiên, không có góc nhìn thứ hai.
- **Đã chạy:** 12 tệp unit liên quan (63/63 xanh, 61 giây), và hai script dựng lại gọi **hàm thật** của nhánh.
- **Chưa chạy:** integration và đột biến, vì bị cấm dựng database.
- Worktree vẫn sạch. Script: `C:/Users/Asus/AppData/Local/Temp/claude/s/991994955035/scratchpad/opusE/probe.ts` và `refresh.ts` cùng thư mục.

---

## 1. Required: lỗi trong mã

### R1. Bấm "kiểm lại" một bản xem trước nhân viên đã bị dọn thì bản đó thành tệp rỗng

- **Chỗ lỗi:** `data-import/employee-import/preview/employee-import-preview.service.ts`, hàm `refresh`. Hàm chỉ chặn `status !== 'PREVIEW'`, không chặn bản hết hạn hay đã mất dòng.
- **Tái hiện:**
  1. 01/11 Super Admin tải tệp 300 người, không xác nhận. Hạn là 02/11.
  2. 03/12 job xóa 300 dòng, `summary.totalRows` vẫn 300.
  3. Gọi `POST /employee-imports/:id/preview-refreshes`.
- **Kết quả chạy `refresh` thật với 0 dòng:** `PREVIEW`, phiên bản 2, còn hạn 24 giờ, `totalRows: 0`. `reviewQueue` liệt kê **mọi người đang giữ ghế** là "không có trong tệp".
- **Hậu quả:**
  - Số tổng SPEC bảo giữ bị ghi đè.
  - Super Admin thấy tối đa 200 người "bỏ sót", là tin giả.
  - Xác nhận được luôn bản rỗng. Lần sau tải đúng tệp đó sẽ bị báo "đã nhập rồi".
- **Hồi quy:** trên dev dòng còn đủ nên kiểm lại vẫn đúng. Seed demo để sẵn đúng một bản xem trước như vậy (`people-admin.steps.ts`, bước `org.employee-imports`).
- **Sửa:** trong `refresh`, dưới khóa, nếu không còn dòng mà `summary.totalRows > 0` thì ném `ImportStateError('EXPIRED')` (mã `IMPORT.EXPIRED` có sẵn). Thêm 409 này vào mô tả route và một test.
- Tệp hãng (`usage_imports`) không có route kiểm lại nên không dính.

### R2. Màn tổng quan lọc theo người đã nghỉ vẫn hiện "có số liệu, 0 ngày dùng"

- **Chỗ lỗi:** `usage-overview/usage-overview-query.service.ts`, hàm `series`. Luật "người tới hạn xóa" chỉ gắn ở `usage-employee-view.service.ts`.
- **Tái hiện:** Lan nghỉ 30/09, có ghế Figma, báo cáo phủ cả tháng 7. Dọn 30/10. IT gọi `GET /usage-overview?employeeId=<Lan>&from=2026-07-01&to=2026-07-31`.
- **Đường đi (đọc mã):** `peopleOf` → `employeeIn` → `getLastPlacement` vẫn trả phòng cuối của người đã nghỉ. `entitled` có Figma, nên `v_cov` đủ 31 ngày. Kết quả `HAS_DATA`, `activeDays: 0`.
- **Hậu quả:** IT đọc ra "Lan không dùng Figma cả tháng 7", trong khi số liệu đã xóa. Cùng lúc màn `employees/:id/usage-software` báo `NO_DATA`. Đúng "chỗ dễ sai nhất" của SPEC N1.
- **Hồi quy:** do gói sinh ra.
- **Sửa:** khi `query.employeeId` là người đã tới `leaverCutoff` thì không tính bao phủ. Nên dùng chung một hàm với màn chi tiết. Xem theo phòng không dính, vì chỉ lấy thành viên hôm nay.

### R3. Nhập báo cáo cũ làm đóng nhầm đề nghị thu hồi `G4` đang đúng

- **Chỗ lỗi:** `optimization/usage-rules/usage-assessment.policy.ts`, hàm `reactionToActivity`, gọi từ `usage-negation.service.ts`. `lastActiveDate === null` được hiểu là "chưa từng dùng", nên **bất kỳ** ngày nào cũng phủ định. Nay `G4` cũng có `null`.
- **Tái hiện (ghép đúng `VD-N1i` với `VD-N1j`):**
  1. 01/09 hệ thống mở `G4` cho Lan với `lastActiveDate = null`, nghĩa là "không dùng trong 6 tháng".
  2. 02/09 IT xác nhận báo cáo tháng 01, có Lan dùng 15/01.
  3. `reactionToActivity({state:'OPEN', lastActiveDate:null}, ['2026-01-15'], null)` trả `NEGATE`.
- **Hậu quả:** đề nghị đóng `NEGATED`, không thông báo. Ghế rời hàng đợi tới lượt quét tuần sau rồi mở lại từ đầu. Một giờ sau, ngày 15/01 cũng bị dọn.
- **Hồi quy:** do gói sinh ra. Trên dev `G4` loại này luôn có ngày dùng cuối.
- **Sửa:** với `G4` mà `lastActiveDate` trống, chỉ ngày **từ mốc 6 tháng lúc lập đề nghị trở đi** mới phủ định. Thêm unit và một integration.

### R4. Độ tin cậy đổi sau khi dọn, trái `VD-N1i` ("cùng độ tin cậy")

Ghế từ 10/01, dùng cuối 10/02, hôm nay 15/09 (mốc 15/03), chạy hàm thật:

| Ca                                              | Trước dọn | Sau dọn |
| ----------------------------------------------- | --------- | ------- |
| Lan khớp bằng luật bí danh (`ALIAS_RULE`)       | `MEDIUM`  | `HIGH`  |
| Ánh xạ đổi 20/02, sau ngày dùng cuối, trước mốc | `MEDIUM`  | `HIGH`  |

- **Nguyên nhân ca 1:** `weakestMethod` tính từ các ngày còn lại (`usage-evidence.service.ts`, `employeeOfVendor`). Hết ngày thì thành `null`, mất luôn cảnh báo "khớp yếu". Hệ thống tự tin hơn chỉ vì đã xóa bằng chứng.
- **Nguyên nhân ca 2:** do PLAN bảo so với "ngày liền trước mốc".
- **Test không bắt:** `VD-N1i` chỉ dùng email khớp chính xác và ánh xạ kết thúc **trước** ngày dùng cuối.
- **Sửa ca 1:** lấy cách khớp từ ánh xạ đang hiệu lực, không từ ngày dùng. **Ca 2:** không phân biệt được sau khi xóa, nên ghi rõ trong SPEC là chấp nhận.

### R5. Báo cáo cũ không ghi workspace làm tụt độ tin cậy, dù chưa xóa gì

- **Chỗ lỗi:** `usage-rules-seat.service.ts`, hàm `assessSeat`. `ranges` bỏ khoảng có `to < cutoff`, nhưng `consideredFrom(usableOn, verdict.sources)` vẫn tính khoảng cũ được giữ lại để nhắc IT.
- **Tái hiện:** ghế từ 10/01/2025. Báo cáo không workspace phủ 01/11/2025 → 28/02/2026. Từ 01/03/2026 báo cáo có workspace. Hôm nay 15/09/2026.

|                                   | Ngày phủ / ngày xét | Độ tin cậy                      |
| --------------------------------- | ------------------- | ------------------------------- |
| dev                               | 318 / 319           | `HIGH`                          |
| nhánh này                         | 184 / 319 (58 %)    | `MEDIUM`, lý do "phủ dưới 80 %" |
| nhánh này, báo cáo cùng workspace | 184 / 185           | `HIGH`                          |

- **Hồi quy:** do gói sinh ra.
- **Sửa:** dùng cùng bộ khoảng đã lọc (`to >= cutoff`) cho cả hai phép tính.

---

## 2. Required: test thiếu và bằng chứng sai trong PROGRESS

**T1. Bỏ các điều kiện sau thì không test nào đỏ (đọc test, chưa chạy đột biến):**

| Điều kiện không được canh                                                              | Vì sao quan trọng                                                                                             |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `ended_at IS NULL` ở `personalVendorUsage` (N17)                                       | Người đã mất email vẫn nhận số liệu của chủ mới trong tệp cá nhân. Test N17 không có ánh xạ đã gỡ nào         |
| Mốc 6 tháng ở `sourceCoverage` (màn chi tiết của người đang làm)                       | SPEC đòi sửa "mọi nơi đọc bao phủ". `VD-N1e` chỉ kiểm màn tổng quan                                           |
| Múi giờ ở xóa dòng nhập nhân viên                                                      | `VD-N1g` đóng lúc 10:00, nên UTC hay VN ra cùng ngày. Cần ca đóng 01/11 lúc 00:30 hoặc 02/11 lúc 00:30 giờ VN |
| Lô trên 5.000 dòng                                                                     | Không có ca nào quá một lô                                                                                    |
| `CANCELLED` và `PREVIEW` quá hạn ≥ 1 ngày của tệp hãng; dòng `superseded_by_import_id` | SPEC ghi rõ, chưa có ca                                                                                       |

**T2. `VD-N1f` yếu.** Ca này so hai người ở hai ngày khác nhau, và người "sau dọn" không có ngày nào trước mốc. Lượt dọn không xóa dòng nào của họ, nên bỏ lệnh dọn đi test vẫn xanh. Cần thêm một ngày dùng trước mốc và so cùng một người.

**T3. PROGRESS ghi sai:**

- Dẫn `src/modules/usage/public/usage-retention.policy.spec.ts`: tệp **không tồn tại** trong lịch sử repo.
- Dẫn `usage-evidence.policy.spec.ts` làm test của N1, nhưng tệp không đổi. `clipVendorWindows` **không có unit test nào**.
- Ghi 15/15 và 3/3 ca. Thật ra là 10 và 4.

---

## 3. Cần điều phối hoặc Owner chốt (mã theo đúng chữ SPEC, nhưng SPEC chưa phủ)

**Q1. Công ty đổi nguồn báo cáo: `G4` biến thành `G3` "chưa từng dùng".**

- SPEC viết "thiếu một điều kiện thì chưa có gì bị xóa". Câu này sai khi ngày dùng nằm ở nguồn **cũ**, không còn dùng để kết luận.
- Ví dụ: nguồn cũ phủ 01/01 → 28/02, Lan dùng 10/02. Nguồn mới phủ từ 10/07. Quét 15/09:
  - trước dọn: `G4`, `REVIEW`, 67 ngày;
  - sau dọn: `G3`, **`ACTION`**, "chưa từng dùng".
- Trưởng phòng bị giục thu hồi ở mức cao nhất với lý do sai.
- **Khuyến nghị:** trước khi kết luận `G3`, xem thêm `last_active_date` mà lượt quét trước đã lưu cho chính ghế đó. Có thì giữ `G4`. Coder không ghi GAP chỗ này.

**Q2. Người nghỉ còn ánh xạ đang hiệu lực, người khác đã dùng lại email: xóa mất số liệu của người mới.**

- Ví dụ: Lan nghỉ 30/09, IT **chưa gỡ** ánh xạ `design@co`. Minh dùng lại hộp thư từ 10/10. Ngày 30/10 job xóa cả ngày dùng tháng 10 của Minh. Ngày 02/11 IT mới gán lại thì đã mất, không lấy lại được.
- SPEC chỉ giới hạn "tới ngày làm việc cuối" cho ánh xạ **đã kết thúc**.
- **Khuyến nghị:** áp `<= left_on` cho **cả hai** loại ánh xạ. Mọi VD hiện có vẫn đúng, phần sau ngày nghỉ tự hết ở mốc 6 tháng.

**Q3. Email đổi chủ: tệp "dữ liệu của tôi" của Minh có ngày dùng của Lan (N17).**

- Ví dụ: Lan dùng `design@co` tháng 9, từ 10/10 email gán cho Minh. Minh tải tệp thì thấy `activeDates` tháng 9 của Lan như của mình.
- Không lộ tên hay email, và cùng cách màn IT đang làm (`DA6-11`). Nhưng đây là tệp dữ liệu cá nhân nên sai người.
- **Khuyến nghị:** với định danh từng thuộc người khác, chỉ lấy ngày từ lúc ánh xạ trước kết thúc.

---

## 4. Nit và thông tin

1. `docs/rules/security-jobs.md` dòng 64, 80 vẫn ghi 35 job và "API · Usage 2". Nay là 37 job, Usage 3, và thiếu hàng Data import.
2. `usage/README.md` còn câu "`usage_import_rows.cells` chưa có hạn giữ", trái với mục mới.
3. Mỗi lần IT mở màn một người, `reading()` tải **toàn bộ** người đã nghỉ (`leaversBy`) để tìm một người.
4. Trong tối đa một giờ trước khi dọn, hoặc sau khi nhập báo cáo cũ, tháng quá mốc trả `NO_DATA` mà `activeDays > 0`.
5. `employee_imports.summary.reviewQueue` giữ tối đa 200 họ tên và số ghế. SPEC nói "chỉ còn số tổng" là không đúng.
6. Gỡ ánh xạ sau khi ngày dùng đã bị xóa thì email không quay lại hàng đợi nếu không có dòng hàng đợi cũ (`reopenAfterEnd`). Lần nhập sau sẽ tự đưa lại.

---

## 5. Trả lời mục 2 → 7

### N1: từng câu xóa

| Câu                         | Tập dòng bị xóa                                                                                                                               | So SPEC          |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| `deleteDaysBefore`          | Mọi ngày dùng của tổ chức có `activity_date < mốc`, kể cả dòng đã bị thay                                                                     | Đúng             |
| `deleteDaysOfLeavers`       | Định danh mà ánh xạ hiệu lực (không có thì ánh xạ kết thúc sau cùng) thuộc người nghỉ. Còn hiệu lực: mọi ngày; đã kết thúc: tới hết `left_on` | Đúng chữ, xem Q2 |
| `deleteRowsOfImportsBefore` | Mọi dòng của lượt đã xác nhận, đã hủy, hoặc xem trước quá hạn ≥ 1 ngày, có `coverage_to < mốc`                                                | Đúng             |
| `deleteRowsOfLeavers`       | Dòng định danh của người nghỉ trong lượt đã đóng; ánh xạ đã kết thúc thì chỉ lượt có `coverage_from <= left_on`                               | Đúng chữ, xem Q2 |
| `deleteClosedBefore`        | Dòng của lượt nhập nhân viên đóng trước 00:00 giờ tổ chức của ngày (hôm nay − 30)                                                             | Đúng             |

- **Biên ngày:** 31/08 cho mốc 28/02, đúng. Nghỉ 30/09 thì xóa từ 30/10, đúng.
- **Nghỉ rồi hủy, quay lại làm:** không tìm thấy chỗ nào trong mã đưa `TERMINATED` về `ACTIVE`. Thông báo nghỉ chỉ ghi lúc đã nghỉ thật, và duy nhất cho mỗi người. An toàn.
- **Tổ chức khác:** mọi câu đều lọc `organization_id`.
- **Chạy song song, chết giữa chừng:** mỗi lô một giao dịch, xóa và nhật ký cùng giao dịch, `SKIP LOCKED`. Hai lượt chạy song song xóa hai tập khác nhau, số đếm đúng. Chết giữa chừng thì giờ sau chạy tiếp.
- **Đè với lượt nhập:** không thấy deadlock. Bản đang xem trước còn hạn không bị đụng.
- **Hiệu năng:** xóa theo ngày phải quét bảng mỗi giờ vì chưa có chỉ mục. README đã ghi.
- **Nhắc nguồn cũ:** vẫn gửi, và không gửi trùng vì giữ nguyên ngày gốc.
- **Job:** chạy ở **API**, không ở worker. Lượt đầu 5 phút sau khi khởi động, rồi mỗi giờ. **Không có công tắc tắt.** Ngay sau lần deploy đầu, toàn bộ số liệu cũ trên máy chủ bị xóa. Nên đếm trước số dòng và sao lưu, ghi vào runbook.
- **Dữ liệu demo:** báo cáo dùng dài nhất 120 ngày, nên nạp xong không mất gì. Phần lịch sử hai năm (`be-d7-seed-history`, `abcdcea8b`) không thêm báo cáo dùng nào. Ghế `G4` Figma của FINH chỉ chạm mốc sau khoảng 3 tháng.

### N17

- Một câu đọc cho mọi ứng dụng, đúng mốc 6 tháng, khoảng cắt ở mốc, nhật ký đếm đúng.
- Không lộ email, tên tệp, tên người nhập hay mức đề nghị.
- Ánh xạ đã gỡ: mã đúng nhưng không test nào canh (T1). Email đổi chủ: Q3.
- Không giới hạn số dòng, nhưng bị chặn tự nhiên: tối đa khoảng 184 ngày mỗi ứng dụng, 5 lần tải mỗi 24 giờ.

### N7

- Đủ bốn điều kiện, đúng cho cả ba route. Đúng ngày gia hạn là `false`, hôm sau `true`.
- Không N+1: hai lượt đọc theo lô. `licenseAssignmentList` tăng từ 7 lên 17 câu, cố định theo trang.
- Kho chung vẫn được tính. Chú thích "`getPeriods` leaves those out" ở `SubscriptionPeriodApi` đã cũ, vì `facts()` không lọc.
- Kỳ kế còn nháp cũng tắt nhãn. Kỳ nháp do `recordNext` tạo khi ghi kết quả, nên khớp `VD-N7b`.
- Không đổi quyền đọc của route nào.

### Production wiring

- Repo, service và job đều khai trong `UsageModule`, `DataImportModule`, `LicensingModule`.
- Nhật ký có trong danh mục. `openapi.json` có `suspendedByVendor` ở 3 chỗ và mô tả mới của route tệp cá nhân.
- Không thấy mã chỉ test gọi. Job được tắt khi nạp seed trong test.

---

## 6. Bảng VD

| Mã                 | Đánh giá                                                                          |
| ------------------ | --------------------------------------------------------------------------------- |
| N1a, N1h           | Đủ                                                                                |
| N1b                | Đủ; 250 trong 400 dòng chèn thẳng SQL                                             |
| N1c, N1m, N1p      | Đủ                                                                                |
| N1d                | Xanh, nhưng dựng trạng thái không xảy ra thật (có thông báo nghỉ mà vẫn đang làm) |
| N1e                | Đủ cho tổng quan; thiếu màn chi tiết (T1), thiếu lọc người đã nghỉ (R2)           |
| N1f                | **Yếu**, xem T2                                                                   |
| N1g                | Đủ chữ; không bắt lỗi múi giờ (T1)                                                |
| N1i                | Thiếu ca bí danh và ánh xạ đổi sau ngày dùng cuối (R4)                            |
| N1j                | Đủ; chưa xét đề nghị đang mở (R3)                                                 |
| N1k, N1l, N1n, N1o | Đủ                                                                                |
| N7a → N7d          | Đủ                                                                                |
| N17a               | Đủ; thiếu ca ánh xạ đã gỡ (T1)                                                    |
| N17b               | Đủ                                                                                |

## 7. Bảng MUT (suy từ mã và test, tôi **không** chạy lại)

| Mã                 | Có đỏ thật không                                                          |
| ------------------ | ------------------------------------------------------------------------- |
| N1a, N1b, N1c, N1f | Có                                                                        |
| N1d (3 đột biến)   | Có: N1i; N1o; N1o ca hai                                                  |
| N1e (5 đột biến)   | Có: N1l; N1m; N1j; N1p; N1n ca hai                                        |
| N7 (2 đột biến)    | Có: N7c; N7d                                                              |
| N17 (4 đột biến)   | Có: ngày 06/10 của Minh lọt vào; ngày 01/04 lọt vào; mất Canva; có Notion |

## 8. GAP

- **Nên duyệt:** GAP-1, GAP-9. **GAP-6:** nhận, điều phối cập nhật `Docs`.
- **GAP-3:** chỉ nhìn phần DTO thuộc `usage` và `optimization`, không thấy vấn đề.
- **Khác SPEC hoặc thiếu mà không ghi GAP:** Q1 (câu SPEC sai khi có hai nguồn), R4 (độ tin cậy đổi), và `VD-N1f` so hai người thay vì một.
- GAP-2, 4, 5, 7, 8 ngoài phần của tôi.

---

## 9. Sổ tệp

**Đọc hết (mã):**

- `vendor-usage-retention/*`, `employee-import/retention/*`, `usage-retention.policy`, `collector-retention.service`
- `usage-evidence.{policy,service}`, `usage-evidence.{api,types}`
- `usage-employee.repo`, `usage-employee-view.service`, `usage-overview-query.service`, `usage-overview-{people,scope}.service`
- `usage-assessment.policy`, `confidence.policy`, `evidence-workspace.policy`, `usage-negation.service`
- `personal-data{,-facts}.service`, `personal-data.controller`
- `vendor-suspension/*`, `my-software.{service,repo}`, `department-tools.service`, `assignment-list.service`, `organization-change.service`

**Đọc hết (test):** bốn integration spec mới của phần này và `vendor-suspension.policy.spec`.

**Đọc trọn diff, chỉ đọc một phần tệp gốc:**

- `usage-overview.repo` (bỏ vài dòng đầu), `usage-evidence.repo` (phần sau dòng 125 và diff), `usage-rules-seat.service` (tới dòng 420)
- `announcement.repo`, `organization-read.api`, `audit-action-catalog-core.types`, `parameter-definitions.policy`
- `usage.module`, `data-import.module`, `licensing.module`, `board.dto`, `my-software.dto`, `assignment.dto`, `department-tools.controller`, `licensing/README`
- Các spec cũ bị sửa, `test/support/*` của phần này, và `FE-HANDOFF`

**Chưa đọc:**

- Diff `usage-employee.dto`, `identity.dto`, `usage-overview.dto` (phần N3) và `licensing.types`: mới thấy qua tìm kiếm.
- `vendor-usage-retention.job.spec`: chỉ chạy, xanh.
- `ARCHITECTURE.md`, `database-business`, `module-structure` và quy tắc test. Riêng `security-jobs` đọc một phần.

## 10. Chưa làm

- Không chạy integration hay đột biến. R2 và Q2 kết luận từ đọc mã; R1, R3, R4, R5, Q1 đã chạy hàm thật.
- Không tự kiểm CI và nightly, chỉ thấy số run trong PROGRESS.
- Không đo thời gian câu xóa trên bảng lớn.
