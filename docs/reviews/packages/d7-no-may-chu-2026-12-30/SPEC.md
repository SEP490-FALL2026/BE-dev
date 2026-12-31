# SPEC Đợt 7, gói 7C — vá nợ máy chủ và báo cáo tiết kiệm

- **Bản:** 0.3 (31/12/2026), bản nháp chờ Owner đọc, **chưa EGM, chưa giao code**. Khác 0.2: thêm ba việc `N13` → `N15` tìm thấy khi rà việc bị quên, **chờ Owner duyệt**. Bản 0.2 (30/12): Owner đã chốt Q1, Q2 (`D30-23`, `D30-24`); tên tệp, hàm, trigger, CHECK đã đối chiếu với mã. Đi cùng [PLAN.md](PLAN.md).
- **Quyết định:** `D30-21` (báo cáo tiết kiệm bản gọn), `D30-22` (danh sách việc vá). Luật gốc: `QĐ-01`, `QĐ-114x`, `QĐ-114ac`, `QĐ-94h`, `QĐ-117f`, `QĐ-117g`, `FR-10.3`, `FR-10.6`, `FR-4.15`, `FR-5.9`, `US-12-04`, `US-14-03`, `US-14-04`, `US-11-03` AC-9.
- **Mã đối chiếu:** `origin/int/d6` `e0a3368d0`. Đọc tĩnh, chưa chạy.
- **Không có migration.** Đã kiểm: `usage_activity_days_guard` chỉ chặn `UPDATE`, ba bảng còn lại không có trigger, nên xóa được. Thêm một route đọc và một trường ở ba route đọc; không đổi route cũ.

> **Sửa một nhận định sai.** `D30-22` có mục _nhật ký đổi, đặt lại mật khẩu_. Đọc trọn mã thì việc này **đã có**: `CredentialChangeService.replace` ghi `APP_USER.PASSWORD_CHANGED` và `APP_USER.PASSWORD_RESET` cùng giao dịch, có test ở `password-change-http.integration-spec.ts`. Lượt rà trước chỉ tìm theo chữ nên không thấy, vì tên sự kiện được ghép lúc chạy. **Bỏ khỏi gói.**

## 1. Danh sách việc

| Mã  | Việc                                                                          | Vì sao                                                      |
| --- | ----------------------------------------------------------------------------- | ----------------------------------------------------------- |
| N1  | Xóa số liệu dùng nhập từ tệp của hãng khi quá hạn, và dòng tệp nhập nhân viên | Thông báo gửi nhân viên hứa lưu 6 tháng, mã không xóa gì    |
| N2  | Từ chối cấp gói `K1` bằng email công ty của người khác                        | `QĐ-114x`, chưa có trong mã                                 |
| N3  | Mã người viết hoa không lách được luật cấm tự làm cho mình                    | Phép so là `===` trên chuỗi người dùng gửi                  |
| N4  | Test trọn luồng cho `MF-3` và nghỉ đột ngột                                   | Chín ca bị tắt từ 11/11                                     |
| N5  | Câu nhắc ngân sách năm sau                                                    | Nói _chưa được phê duyệt_ cả khi đã duyệt, chỉ chờ ban hành |
| N6  | Ô _chi tiêu_ của trưởng phòng                                                 | Luôn báo không có dữ liệu dù đã có nguồn                    |
| N7  | Nhãn _tạm ngưng do nhà cung cấp_                                              | `QĐ-114ac`, chưa có trong mã                                |
| N8  | Việc rà kho chuyển theo khi bàn giao IT Admin                                 | Người cũ nghỉ thì không ai đóng được việc                   |
| N9  | Mã lỗi 404 của route nhập khóa                                                | Tài liệu API ghi sai mã                                     |
| N10 | Gói tháng không tự gia hạn không nhận câu _giữ nguyên ghế_                    | Hôm sau lại báo hết hạn                                     |
| N11 | Kỳ gia hạn giữ giá gốc ngoại tệ                                               | Sau mỗi kỳ, hóa đơn USD không còn được so giá               |
| N12 | Kỳ gia hạn giữ liên kết hợp đồng                                              | Sau mỗi kỳ, thuê bao rơi khỏi hợp đồng                      |
| N13 | Lịch sử Request có lý do từ chối chi _(chờ duyệt)_ | Người duyệt chi ghi lý do, dòng lịch sử để trống |
| N14 | AI không đọc tần suất thành thời hạn _(chờ duyệt)_ | _Họp mỗi tháng một lần_ bị báo mâu thuẫn với Request 12 tháng |
| N15 | Số liệu nền không bỏ sót kỳ gia hạn còn nháp _(chờ duyệt)_ | Kỳ sau mới là bản nháp mà kỳ này đã thôi tính gia hạn |
| R1  | Báo cáo tiết kiệm ba con số và `KPI-3`                                        | `US-12-04`, `D30-21`                                        |

## 2. Luật từng việc

### N1. Xóa số liệu dùng quá hạn

**Mốc.** Dùng lại hai hàm của phần dữ liệu Tool: `collectorCutoff` (6 tháng lịch) và `leaverCutoff` (30 ngày sau ngày làm việc cuối). Không viết bản thứ hai.

| Dữ liệu                                 | Xóa khi                                                                                                                                                                                                                                        |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `usage_activity_days`                   | `activity_date` trước mốc 6 tháng; kể cả dòng đã bị báo cáo sau thay (`superseded_by_import_id`)                                                                                                                                               |
| `usage_activity_days` của người đã nghỉ | Ngày làm việc cuối trước hoặc bằng mốc 30 ngày. _Của người nghỉ_ là định danh có ánh xạ **đang hiệu lực** tới người đó; định danh không còn ánh xạ nào hiệu lực thì lấy ánh xạ kết thúc sau cùng. Định danh đã giao cho người đang làm thì giữ |
| `usage_import_rows`                     | Lượt nhập có `coverage_to` trước mốc 6 tháng: xóa mọi dòng. Của người nghỉ: xóa dòng có định danh của họ                                                                                                                                       |
| `employee_import_rows`                  | Lượt nhập nhân viên đã xác nhận, đã hủy hoặc hết hạn xem trước quá 30 ngày (`D30-24`)                                                                                                                                                          |

- Xóa thật, từng lô 5.000 dòng, `FOR UPDATE SKIP LOCKED`, mỗi lô một giao dịch kèm một dòng nhật ký có số bản ghi và mốc, không ghi nội dung: `VENDOR_USAGE.PURGED`, `EMPLOYEE_IMPORT_ROWS.PURGED`. Không xóa được gì thì không ghi nhật ký.
- **Giữ:** `usage_imports`, `employee_imports` (chỉ còn số tổng), ánh xạ định danh, nhật ký, mọi số tiền.
- **Chỗ dễ sai nhất:** màn số liệu coi một ngày là _có số liệu_ khi nằm trong khoảng bao phủ của lượt nhập, không nhìn từng dòng. Xóa ngày cũ mà không sửa chỗ này thì màn hiện _có số liệu, 0 ngày dùng_ cho tháng đã xóa. Luật: ngày trước mốc 6 tháng là **không có số liệu**, ở mọi nơi đọc khoảng bao phủ (`usage-overview.repo.ts` `v_cov`, `usage-employee.repo.ts`, `usage-evidence.repo.ts`).
- Đề nghị thu hồi seat không đổi: ngưỡng dài nhất là 90 ngày.
- Chữ của phiếu báo lỗi SaaS sau 12 tháng (`QĐ-108g`) **không làm**: bảng có trigger chỉ cho ghi thêm, cần migration, và hệ thống chưa chạy đủ 12 tháng. `Docs` ghi là chưa làm.

### N2. Email công ty của người khác

Hoàn tất cấp `K1` cho một người, email sau chuẩn hóa trùng email công ty của **nhân viên khác** (kể cả người đã nghỉ) ⟹ 422 `PROVISIONING.ACCOUNT_OF_OTHER_EMPLOYEE`, không ghi gì. Email khác trong tên miền công ty mà không thuộc ai (alias) vẫn nhận. `K2`, `K4`, tài khoản dịch vụ và đổi gói tại chỗ (dùng lại tài khoản cũ) không áp.

### N3. Mã người viết hoa

UUID viết hoa và viết thường là một. Mọi trường **đầu vào** chỉ một người (`employeeId`, `…EmployeeId`, và tham số `:id` của route nhân viên) đưa về chữ thường ngay ở lớp đọc yêu cầu, như `role-right.dto.ts` đang làm. **Không** hạ chữ toàn bộ thân yêu cầu: khóa bản quyền có thể có dạng UUID viết hoa, hạ chữ là hỏng khóa.

### N4. Test trọn luồng

Viết lại theo luật đang chạy, trên bộ dữ liệu `shared-demo-v5`; xóa các ca `it.skip` cũ của `MF-3` vì chúng tả màn _xét lại công cụ_ đã bỏ.

- `MF-3`: trưởng phòng mới không phải quyết gì. Tới ngày hiệu lực, hệ thống tự mở thu hồi mọi quyền trả phí của phòng cũ và hủy Request chưa cấp; tiền trả về đúng số ở bản xem trước; người chuyển gửi Request mới được sau khi thu hồi xong.
- Nghỉ đột ngột: chặn đăng nhập ngay; IT ghi khóa tài khoản rồi mới mở được thu hồi; còn tác vụ thu hồi thì không đóng được hồ sơ; không còn quyền nào thì không mở được tác vụ.

### N5. Câu nhắc ngân sách năm sau

`BUDGET_NEXT_YEAR_MISSING`, giữ mã, tham số và điều kiện gửi:

- Tiêu đề: _Ngân sách năm {year} chưa được ban hành_.
- Nội dung nói số Cost Center (hoặc tên một Cost Center, như câu hiện có) chưa có ngân sách năm `{year}` **được ban hành**, và Request trả phí của năm đó phải chờ tới khi ban hành. Bản tiếng Anh cùng nghĩa, dùng _issued_. Không còn chữ _phê duyệt_, _approved_.

### N6. Ô chi tiêu của trưởng phòng

`managerDashboard.sections.spending`: `AT_SOURCE`, `sourceOperationId` `budgetMine`. Ô _tác vụ nền_ của Super Admin giữ nguyên trong API vì FE đang đọc khóa này; FE ẩn thẻ có `NOT_AVAILABLE` (việc FE).

### N7. Nhãn tạm ngưng do nhà cung cấp

Trường mới `suspendedByVendor: boolean`, **suy ra khi đọc**, không lưu. `true` khi đủ cả:

1. quyền đang giữ (đã bắt đầu, chưa kết thúc) trên một thuê bao `ACTIVE`, loại `TERM`;
2. thuê bao **không** tự gia hạn;
3. hôm nay **sau** ngày gia hạn (`renewalDate`, không có thì `endDate`);
4. chưa có kỳ kế, và chưa có kết quả gia hạn nào được ghi (`OUTCOME_RECORDED`).

Trả ở ba route đọc: `meSoftwareRightList`, `licenseAssignmentList`, `departmentToolsInUse`. Trạng thái `status` của quyền không đổi. Ghi _gia hạn trễ_ xong thì nhãn hết. Quyền không gắn thuê bao: luôn `false`.

### N8. Việc rà kho khi bàn giao

Bàn giao IT Admin (`ItHandoverService`) xong thì mọi việc rà kho **còn mở** của người cũ, thuộc thuê bao và lô khóa vừa chuyển, đổi người được giao sang người mới, cùng giao dịch, có nhật ký `STOCK_IDLE_TASK.REASSIGNED`. Hạn giữ nguyên. Việc đã xong không đổi. Thông báo bàn giao sẵn có đủ báo người mới, không thêm loại thông báo.

### N9. Mã lỗi 404 của route nhập khóa

`licenseKeyImport` ném `LICENSE_LOT.NOT_FOUND`; tài liệu đang ghi `SUBSCRIPTION.NOT_FOUND`. Sửa mô tả và ví dụ, sinh lại `openapi.json`. `licenseKeyList` ném `SUBSCRIPTION.NOT_FOUND`: đang đúng, không sửa.

### N10. Câu _giữ nguyên ghế_

Thông báo `KEPT` chỉ gửi khi thuê bao tháng **có** `autoRenew`. Gói tháng không tự gia hạn vẫn nhận nhắc điểm điều chỉnh như nay. Cùng tệp với `D30-12` của Bảo: làm sau khi việc đó đã gộp.

### N11. Giá gốc ngoại tệ

- **Ghi kỳ kế:** mọi dòng của kỳ mới có đơn giá tháng bằng đúng dòng cũ ⟹ mang `originalPrice` của kỳ cũ sang. Có dòng đổi giá, thêm dòng mới, hoặc gộp dòng ⟹ để trống, như nay. Áp cho cả IT ghi và hệ thống tự ghi.
- **Sửa giá tiền Việt** của thuê bao hoặc của dòng mà không gửi giá gốc: đơn giá thật sự đổi ⟹ xóa giá gốc cũ, vì để lại thì hóa đơn đúng bị báo lệch. Nhật ký sửa có cả hai giá trị.
- Giá gốc trống thì hóa đơn không so đơn giá ngoại tệ, đúng luật hiện có.

### N12. Liên kết hợp đồng

Ghi kỳ kế, kỳ cũ đang gắn hợp đồng ⟹ gắn kỳ mới vào **cùng hợp đồng** khi hợp đồng còn hiệu lực ở ngày bắt đầu kỳ mới (`contractStatusOf` là `ACTIVE`). Liên kết của kỳ cũ giữ nguyên. Hợp đồng đã hết hạn, chưa hiệu lực hoặc thiếu thông tin ⟹ không gắn, IT gắn tay. Nhật ký `CONTRACT.SUBSCRIPTION_LINKED`, thêm `carriedFromSubscriptionId`. Hệ thống tự ghi kỳ thì `linkedByAppUserId` lấy từ liên kết cũ, vì cột bắt buộc; nhật ký ghi `SYSTEM`.

### N13. Lý do từ chối chi trong lịch sử Request

`spendDecisionRecordOf` (`requests/spend/spend-decision.policy.ts:91–102`) dựng nội dung nhật ký không có `reason`, trong khi lịch sử đọc `after.reason` (`request-history/request-events.policy.ts:84`). Thêm `reason` vào nội dung nhật ký khi quyết định là **từ chối**. Duyệt thì không thêm. Dòng nhật ký cũ không sửa (chỉ ghi thêm); database sẽ nạp lại (`D30-26`).

### N14. Tần suất không phải thời hạn

`termRelationOf` (`ai-assist/decision-analysis/analysis-term.policy.ts`) coi mọi _số + đơn vị thời gian_ là thời hạn xin dùng. Một cụm là **tần suất** thì bỏ qua, như ngày tháng đang được bỏ qua, khi:

- ngay trước có từ chỉ lặp lại: `once`, `twice`, `times`, `every`, `each`, `per`, `mỗi`, `hàng`, `hằng`, `mỗi lần`, `lần` (_twice a week_, _mỗi một tháng_, _2 lần một tuần_);
- hoặc ngay sau có _số + lần_ hay `/ lần` (_một tháng 2 lần_, _1 tháng/lần_).

Không còn cụm nào ⟹ `SILENT`, không báo mâu thuẫn. Làm ở nhánh từ `dev` sau khi `feat/ai-90` đã gộp.

### N15. Kỳ gia hạn còn nháp

`baselineRows` (`catalog/subscription/subscription.repo.ts:466, 485`) coi có kỳ kế là đủ, không xét trạng thái. Chỉ tính `hasSuccessor` khi kỳ kế **đang hiệu lực** (`ACTIVE`). Kỳ kế còn `DRAFT` (thiếu giá hoặc ngày) ⟹ kỳ này vẫn được dự phóng gia hạn như chưa có kỳ kế.

### R1. Báo cáo tiết kiệm

`GET /api/v1/savings-summary?year=<năm>`, `savingsSummaryGet`. Đọc: Finance, Người duyệt chi, IT Admin. Trưởng phòng, Super Admin, nhân viên: 403. `year` từ 2020 tới năm nay, mặc định năm nay.

| Con số                                | Nguồn đã có                                                         | Cách tính                                                                                                                                                                                                                                                |
| ------------------------------------- | ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Có thể tiết kiệm**                  | Khuyến nghị thu hồi chưa đóng, `evidence.potentialSaving`           | Tổng `amountAtPointMinor`; kèm ngày sớm nhất `realisableOn` và số khuyến nghị chưa biết giá. Khuyến nghị đã quyết thu hồi và đang thu hồi **vẫn tính** tới khi thu hồi xong. Là số **hôm nay**, không theo `year`                                        |
| **Đã tránh mua**                      | `pool_grant_avoided_costs`                                          | Tổng `amountMinor` có `recorded_on` trong năm, kèm số lần cấp từ kho đã ghi tiền                                                                                                                                                                         |
| **Thực giảm**                         | `subscription_renewals.realised_savings_minor`; và thuê bao hủy hẳn | Phần giảm ghế: tổng số đã ghi trong năm. Phần **hủy hẳn** (`US-11-03` AC-9), hiện mã chưa tính: kết quả _hủy_ đúng như quyết định, kỳ cũ đã kết thúc, số ghế cuối kỳ từng dòng × giá tháng × độ dài kỳ (1 hoặc 12), thuộc năm của ngày sau ngày kết thúc |
| **Số ghế đã thu hồi**                 | Tác vụ thu hồi `K2` hoàn tất trong năm                              | Đếm                                                                                                                                                                                                                                                      |
| **Tỷ lệ ghế có người dùng** (`KPI-3`) | Số liệu lượt quét tuần theo gói                                     | Tổng ghế có hoạt động ÷ tổng ghế đã mua của các gói có số liệu; không gói nào có thì `null`, **không** hiện 0                                                                                                                                            |

- **Không bao giờ có tổng của ba con số**, ở bất kỳ trường nào. Mô tả API nói rõ chỉ _thực giảm_ là giảm chi.
- `byApplication`: mỗi ứng dụng một dòng với đúng các con số trên, xếp theo tên, tối đa 200. Tổng các dòng bằng số ở đầu, từng cột riêng (trừ `KPI-3` là tỷ lệ). Đây là phần _căn cứ_ của bản gọn (`US-12-04` AC-2); danh sách chi tiết đã có ở màn khuyến nghị và màn gia hạn.
- Chưa có lần nào ⟹ 0 và số lần 0; FE hiện _chưa có điều chỉnh nào được ghi_, không kết luận hiệu quả thấp.
- Khoản khác đồng tiền báo cáo: bỏ khỏi tổng, đếm vào `unpricedCount`.
- **Số gói cá nhân đã hủy** (`D30-23`): đếm tác vụ thu hồi `K1` hoàn tất trong năm. **Không** quy ra tiền và không cộng vào _thực giảm_; mô tả API và màn ghi rõ _chưa tính tiền_. Quyền `K1` tự hết hạn không đếm.
- `Docs`: `FR-5.5`, `FR-5.7`, `US-12-03` ghi rõ phần dự báo là số _dự kiến cuối năm_ ở rà soát quý. Chi phí theo ứng dụng từng tháng ghi là hướng phát triển.

## 3. Ví dụ

| Mã      | Cho                                                                                   | Khi                                                                                          | Thì                                                                                                                          | Test                  |
| ------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| VD-N1a  | Lan đang làm, có ngày dùng Figma 01/03 và 05/03                                       | Lượt dọn chạy 02/09                                                                          | Ngày 01/03 mất, 05/03 còn; nhật ký ghi 1 bản ghi                                                                             | integration           |
| VD-N1b  | Lan nghỉ, ngày cuối 30/09, 400 ngày dùng trong 6 tháng gần nhất                       | Lượt dọn chạy 29/10; rồi 30/10                                                               | 29/10 còn đủ 400; 30/10 không còn dòng nào, nhật ký 400                                                                      | integration           |
| VD-N1c  | Như trên, email của Lan đã ánh xạ lại cho Minh đang làm                               | Chạy 30/10                                                                                   | Dòng của email đó còn nguyên                                                                                                 | integration           |
| VD-N1d  | Lan nghỉ rồi hủy bàn giao 15/10                                                       | Chạy 31/10                                                                                   | Không xóa (`US-14-03` AC-6)                                                                                                  | integration           |
| VD-N1e  | Lượt nhập phủ 01/02 → 31/08, chạy dọn 02/09 nên mốc là 02/03                          | Xem số liệu 01/02 → 31/08 theo tháng                                                         | Tháng 2: `NO_DATA`; tháng 3: `PARTIAL`; từ tháng 4 như trước khi xóa. **Không** có tháng nào `HAS_DATA` với 0 ngày do đã xóa | integration           |
| VD-N1f  | Người có đề nghị thu hồi, 75 ngày không dùng                                          | So lượt quét trước và sau khi dọn                                                            | Cùng nhóm, cùng số ngày, cùng tiền                                                                                           | integration           |
| VD-N1g  | Tệp nhập nhân viên xác nhận 01/11                                                     | Chạy 30/11; rồi 02/12                                                                        | 30/11 còn dòng; 02/12 hết dòng, bản ghi lượt nhập và số tổng còn                                                             | integration           |
| VD-N1h  | Lượt dọn chạy hai lần liền                                                            | Lần hai                                                                                      | 0 dòng, không thêm nhật ký                                                                                                   | integration           |
| VD-N2a  | Request ChatGPT Plus của An; Bình có `binh@co`                                        | IT cấp bằng `binh@co`; rồi bằng `BINH@co` có khoảng trắng hai đầu                            | 422 `PROVISIONING.ACCOUNT_OF_OTHER_EMPLOYEE` cả hai lần, tác vụ còn nguyên                                                   | integration           |
| VD-N2b  | Như trên                                                                              | Cấp bằng `an@co`; ca khác `an.ai@co` không thuộc ai                                          | Nhận                                                                                                                         | integration           |
| VD-N2c  | Bình đã nghỉ                                                                          | Cấp cho An bằng `binh@co`                                                                    | 422                                                                                                                          | integration           |
| VD-N2d  | Thuê bao `K2`                                                                         | Cấp bằng `binh@co`                                                                           | Như nay                                                                                                                      | integration           |
| VD-N3a  | Super Admin                                                                           | Sửa hồ sơ của mình với `:id` viết hoa                                                        | 403, cùng mã lỗi như khi viết thường                                                                                         | http                  |
| VD-N3b  | IT Admin                                                                              | Gắn định danh cho mình, `employeeId` viết hoa                                                | Bị từ chối, cùng mã lỗi như khi viết thường                                                                                  | http                  |
| VD-N3c  | Super Admin                                                                           | Ghi nghỉ việc, điều chuyển cho mình, `employeeId` viết hoa                                   | 403 `PERSONNEL.SELF_CHANGE_FORBIDDEN`                                                                                        | http                  |
| VD-N3d  | Khóa bản quyền dạng UUID viết hoa                                                     | Nhập khóa                                                                                    | Khóa lưu đúng nguyên chữ hoa                                                                                                 | integration           |
| VD-N4a  | Hoàng Văn Em, phòng ENG, giữ hai phần mềm và một Request chờ cấp                      | Chuyển sang DES, tới ngày hiệu lực                                                           | Request chờ cấp bị hủy, mọi quyền trả phí có tác vụ thu hồi, tiền trả về bằng bản xem trước                                  | flow                  |
| VD-N4b  | Như trên, IT hoàn tất thu hồi                                                         | Em gửi Request mới ở DES                                                                     | 201; tiền giữ ở DES                                                                                                          | flow                  |
| VD-N4c  | Đỗ Thị Lan nghỉ đột ngột                                                              | Đăng nhập lại; IT mở thu hồi trước rồi sau khi ghi khóa tài khoản; đóng hồ sơ khi còn tác vụ | Bị từ chối; bị từ chối rồi nhận; không đóng được                                                                             | flow                  |
| VD-N4d  | Người không còn quyền nào nghỉ đột ngột                                               | IT mở thu hồi                                                                                | 409, không có tác vụ mới                                                                                                     | flow                  |
| VD-N5   | Hai Cost Center chưa có ngân sách năm sau được ban hành                               | Dựng câu nhắc                                                                                | Có chữ _ban hành_, _2 Cost Center_; không có chữ _phê duyệt_                                                                 | unit                  |
| VD-N6   | Trưởng phòng ENG                                                                      | Đọc tổng quan                                                                                | `spending` là `AT_SOURCE`, `budgetMine`                                                                                      | http                  |
| VD-N7a  | Loom gói năm, không tự gia hạn, ngày gia hạn 30/09, An đang giữ ghế, chưa ghi kết quả | Đọc ngày 30/09; ngày 01/10                                                                   | `false`; `true`, `status` vẫn `ACTIVE`                                                                                       | integration, ba route |
| VD-N7b  | Như trên                                                                              | IT ghi gia hạn trễ                                                                           | `false`                                                                                                                      | integration           |
| VD-N7c  | Thuê bao tự gia hạn, quá ngày                                                         | Đọc                                                                                          | `false`                                                                                                                      | unit                  |
| VD-N7d  | Đã ghi kết quả hủy                                                                    | Đọc                                                                                          | `false`                                                                                                                      | unit                  |
| VD-N8a  | IT A có hai việc rà kho mở, một việc đã xong; bàn giao cho B                          | Bàn giao, rồi B ghi kết quả                                                                  | Hai việc sang B và B đóng được; việc đã xong vẫn ghi A                                                                       | integration           |
| VD-N8b  | A có việc mở của thuê bao nay do người khác phụ trách                                 | Bàn giao                                                                                     | Việc đó không đổi                                                                                                            | integration           |
| VD-N9   | Lô không tồn tại                                                                      | `licenseKeyImport`                                                                           | 404 `LICENSE_LOT.NOT_FOUND`, khớp `openapi.json`                                                                             | http                  |
| VD-N10  | Gói tháng 10 ghế, cần 8; `autoRenew` là `false`, rồi `true`                           | Ngày hạn điều chỉnh                                                                          | Không có `KEPT`; có `KEPT`                                                                                                   | unit                  |
| VD-N11a | GitHub 8 ghế, 4 USD, 100.000 đ một tháng                                              | Hệ thống tự ghi kỳ kế; nộp hóa đơn 4,2 USD                                                   | Kỳ mới có 4 USD; hóa đơn lệch `UNIT_PRICE`                                                                                   | integration           |
| VD-N11b | Như trên                                                                              | IT ghi kỳ kế với 105.000 đ                                                                   | Giá gốc trống; hóa đơn 4,2 USD không lệch đơn giá                                                                            | integration           |
| VD-N11c | Như trên                                                                              | Sửa giá dòng thành 105.000 đ, không gửi giá gốc                                              | Giá gốc trống                                                                                                                | integration           |
| VD-N11d | Như trên                                                                              | Sửa thuê bao nhưng không sửa giá                                                             | Giá gốc còn 4 USD                                                                                                            | integration           |
| VD-N12a | GitHub gắn hợp đồng hiệu lực 2026 → 2028                                              | Tự ghi ba kỳ liền                                                                            | Ba kỳ đều thuộc hợp đồng, nhật ký ba dòng `SYSTEM`                                                                           | integration           |
| VD-N12b | Hợp đồng hết 31/12/2026                                                               | Ghi kỳ từ 01/01/2027                                                                         | Kỳ mới không gắn; kỳ cũ vẫn gắn                                                                                              | integration           |
| VD-R1a  | Có thể 22.500.000, tránh 4.500.000, thực 61.500.000 đ                                 | Người duyệt chi đọc                                                                          | Ba số riêng; không trường nào bằng 88.500.000, 84.000.000, 66.000.000 hay 27.000.000                                         | integration           |
| VD-R1b  | Trưởng phòng; Super Admin; Finance; IT Admin                                          | Đọc                                                                                          | 403; 403; 200; 200                                                                                                           | http                  |
| VD-R1c  | Thu hồi 5 ghế Figma, hóa đơn chưa giảm                                                | Đọc trước và sau                                                                             | Số ghế thu hồi tăng 5; _thực_ không đổi (`US-12-04` AC-6)                                                                    | integration           |
| VD-R1d  | Notion gói năm 10 ghế × 250.000 đ một tháng, ghi hủy, kỳ hết 31/07/2026               | Đọc ngày 31/07; ngày 01/08/2026                                                              | _Thực_ 0; 30.000.000 đ                                                                                                       | integration           |
| VD-R1e  | Năm chưa có gì; không gói nào có số liệu dùng                                         | Đọc                                                                                          | 0 đ, số lần 0; `kpi3` là `null`                                                                                              | integration           |
| VD-R1f  | Hai ứng dụng, 6/8 và 2/12 ghế có người dùng                                           | Đọc                                                                                          | `KPI-3` 40 %; từng ứng dụng 75 % và 16,67 %                                                                                  | unit                  |
| VD-R1h  | Trong năm: thu hồi xong hai gói ChatGPT Plus, một gói khác tự hết hạn                 | Đọc                                                                                          | `cancelledPersonalPlans` 2; _thực giảm_ không đổi                                                                            | integration           |
| VD-R1g  | Khuyến nghị 375.000 đ                                                                 | Hoàn tất thu hồi                                                                             | Rời _có thể tiết kiệm_; _thực_ không tự tăng (`US-12-04` AC-10)                                                              | integration           |
| VD-N13a | Request Figma của Lan chờ duyệt chi | Người duyệt chi từ chối, ghi _Chưa cần trong quý này_ | Lịch sử Request: dòng _từ chối chi_ có `reason` đúng câu đó | integration |
| VD-N13b | Như trên, nhưng duyệt | Mở lịch sử | `reason` là `null` | integration |
| VD-N14a | Xin 12 tháng, lý do _Review once a month with the design team_; _Họp nhóm mỗi tháng một lần_; _một tuần 3 lần_ | AI phân tích | Không có mâu thuẫn thời hạn | unit |
| VD-N14b | Xin 12 tháng, lý do _Dự án kéo dài 3 tháng, họp mỗi tuần một lần_ | AI phân tích | Mâu thuẫn, trích _3 tháng_ | unit |
| VD-N15a | Figma hết 31/12/2026, 10 ghế × 500.000; kỳ 2027 lưu nháp vì thiếu giá | Đọc số liệu nền năm 2027 | Vẫn tính đủ 12 tháng 60.000.000 và gợi ý gia hạn | integration |
| VD-N15b | Như trên, kỳ 2027 `ACTIVE` | Đọc số liệu nền năm 2027 | Chỉ kỳ 2027 được tính, không cộng đôi | integration |

### Đột biến phải bị bắt

| Mã      | Sửa mã                                                                             | Test đỏ                        |
| ------- | ---------------------------------------------------------------------------------- | ------------------------------ |
| MUT-N1a | Mốc 6 tháng thành 5 tháng                                                          | VD-N1a                         |
| MUT-N1b | Lấy mọi ánh xạ của người nghỉ, kể cả đã kết thúc                                   | VD-N1c                         |
| MUT-N1c | Bỏ chặn khoảng bao phủ ở mốc                                                       | VD-N1e                         |
| MUT-N2  | Không chuẩn hóa email trước khi so; bỏ người đã nghỉ                               | VD-N2a; VD-N2c                 |
| MUT-N3  | Bỏ hạ chữ ở từng trường                                                            | VD-N3a, b, c                   |
| MUT-N7  | Bỏ điều kiện 2; bỏ điều kiện 4                                                     | VD-N7c; VD-N7d                 |
| MUT-N8  | Chuyển cả việc đã xong; chuyển mọi việc của người cũ                               | VD-N8a; VD-N8b                 |
| MUT-N11 | Luôn mang giá gốc; không xóa khi sửa giá                                           | VD-N11b; VD-N11c               |
| MUT-N12 | Không xét hiệu lực hợp đồng                                                        | VD-N12b                        |
| MUT-R1  | Bỏ phần hủy hẳn; tính hủy khi kỳ chưa hết; `kpi3` rỗng trả 0; cho trưởng phòng đọc | VD-R1d; VD-R1d; VD-R1e; VD-R1b |
| MUT-N13 | Bỏ `reason` khỏi nội dung nhật ký; thêm cả khi duyệt | VD-N13a; VD-N13b |
| MUT-N14 | Bỏ vế _trước_; bỏ vế _sau_; bỏ qua mọi thời hạn trong câu có tần suất | VD-N14a; VD-N14a; VD-N14b |
| MUT-N15 | Bỏ điều kiện `ACTIVE`; bỏ hẳn `hasSuccessor` | VD-N15a; VD-N15b |

## 4. Câu Owner đã chọn

| #                        | Câu hỏi                                                                                                                                              | Phương án                                                                                                                                   | Đề xuất                                                     |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Q1, đã chốt (a) `D30-23` | Gói cá nhân `K1` đã hủy gia hạn có tính vào _thực giảm_ không? Luật nói có, sau khi qua ngày trả mà không có hóa đơn. Hiện hệ thống không lưu số này | (a) Bản gọn không tính tiền, chỉ hiện **số gói cá nhân đã hủy**, ghi rõ chưa tính. (b) Tính đủ: thêm bảng, thêm lượt chạy đối chiếu hóa đơn | **(a)**: (b) cần migration và một job mới ngay trước bảo vệ |
| Q2, đã chốt (a) `D30-24` | Giữ dòng tệp nhập nhân viên bao lâu sau khi xong? Chưa luật nào ghi số                                                                               | (a) 30 ngày, như thư đã gửi và phiên hết hạn (`QĐ-135h`). (b) Xóa ngay khi xác nhận                                                         | **(a)**: còn thời gian mở lại kết quả nhập để đối chiếu     |

## 5. Ngoài phạm vi

Đổi luật nghiệp vụ; màn FE (giao team FE: màn báo cáo, nhãn tạm ngưng, ẩn thẻ tác vụ nền); các dòng `BACKLOG.md` 170 → 174.
