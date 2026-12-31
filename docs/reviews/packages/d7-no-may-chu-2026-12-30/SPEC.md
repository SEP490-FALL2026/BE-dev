# SPEC Đợt 7, gói 7C — vá nợ máy chủ và báo cáo tiết kiệm

- **Bản:** 0.6 (31/12/2026), **giao được**. Sửa theo ba lượt soát: [egm/01](egm/01-main-0.3-opus-2026-12-31.md) (1 Critical, 22 Required) và [egm/02](egm/02-light-readiness-0.4-opus-2026-12-31.md) (0 Critical, 12 Required), [egm/03](egm/03-xac-nhan-0.5-opus-2026-12-31.md) (1 Required, 8 Nit, dán đúng chữ thay). Đi cùng [PLAN.md](PLAN.md).
- **Mã nghiệp vụ** (`K1` → `K5`, `G1` → `G4`, `MF-3`, `BM-12`, `KPI-3`) tra ở `Docs/Decisions/project-decisions.md` và README của `catalog`, `optimization`, `budgets`. _7A_ là gói dữ liệu demo `packages/d7-seed-ci-2026-12-27/`.
- **Quyết định:** `D30-21` (báo cáo tiết kiệm bản gọn), `D30-22` (danh sách việc vá). Luật gốc: `QĐ-01`, `QĐ-114x`, `QĐ-114ac`, `QĐ-94h`, `QĐ-117f`, `QĐ-117g`, `FR-10.3`, `FR-10.6`, `FR-4.15`, `FR-5.9`, `US-12-04`, `US-14-03`, `US-14-04`, `US-11-03` AC-9.
- **Mã đối chiếu:** `origin/int/d6` `e0a3368d0`. Đọc tĩnh, chưa chạy.
- **Không có migration.** `ghost_seat_recommendations` cho phép `G4` có `last_active_date` trống. Đã kiểm: `usage_activity_days_guard` chỉ chặn `UPDATE`, ba bảng còn lại không có trigger, nên xóa được. Thêm một route đọc, một trường ở ba route đọc, một mã cảnh báo của tệp ngân sách và một mục trong tệp _dữ liệu của tôi_; không đổi route cũ.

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
| N8  | Việc rà kho theo người đang phụ trách                                 | Người cũ nghỉ thì không ai đóng được việc                   |
| N9  | Mã lỗi 404 của route nhập khóa                                                | Tài liệu API ghi sai mã                                     |
| N10 | Gói tháng không tự gia hạn không nhận câu _giữ nguyên ghế_                    | Hôm sau lại báo hết hạn                                     |
| N11 | Kỳ gia hạn giữ giá gốc ngoại tệ                                               | Sau mỗi kỳ, hóa đơn USD không còn được so giá               |
| N12 | Kỳ gia hạn giữ liên kết hợp đồng                                              | Sau mỗi kỳ, thuê bao rơi khỏi hợp đồng                      |
| N13 | Lịch sử Request có lý do từ chối chi | Người duyệt chi ghi lý do, dòng lịch sử để trống |
| N14 | AI không đọc tần suất thành thời hạn | _Review once a month_ và _một tuần 3 lần_ bị báo mâu thuẫn với Request 12 tháng |
| N15 | Số liệu nền không bỏ sót kỳ gia hạn còn nháp | Kỳ sau mới là bản nháp mà kỳ này đã thôi tính gia hạn |
| N16 | Cảnh báo khi mã dòng và tên phần mềm trong tệp ngân sách không khớp | Finance dán nhầm mã hai dòng cùng tiền, kiểm tệp vẫn báo sạch (nợ 104) |
| N17 | Số liệu dùng do hãng báo có trong tệp _dữ liệu của tôi_ | IT xem được, chính nhân viên thì không (`QĐ-155p`, nợ 45) |
| R1  | Báo cáo tiết kiệm ba con số và `KPI-3`                                        | `US-12-04`, `D30-21`                                        |

## 2. Luật từng việc

### N1. Xóa số liệu dùng quá hạn

**Mốc.** Dùng lại hai hàm của phần dữ liệu Tool: `collectorCutoff` (6 tháng lịch) và `leaverCutoff` (30 ngày sau ngày làm việc cuối). Không viết bản thứ hai.

| Dữ liệu                                 | Xóa khi                                                                                                                                                                                                                                        |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `usage_activity_days`                   | `activity_date` trước mốc 6 tháng; kể cả dòng đã bị báo cáo sau thay (`superseded_by_import_id`)                                                                                                                                               |
| `usage_activity_days` của người đã nghỉ | Ngày làm việc cuối trước hoặc bằng mốc 30 ngày. _Của người nghỉ_ là định danh có ánh xạ **đang hiệu lực** tới người đó; định danh không còn ánh xạ nào hiệu lực thì lấy ánh xạ kết thúc sau cùng, và khi đó chỉ xóa ngày dùng **tới hết ngày làm việc cuối** của người đó, chỉ dòng của lượt nhập có `coverage_from` không sau ngày đó: ngày sau đó có thể là của người khác, giữ tới mốc 6 tháng. Định danh đã giao cho người đang làm thì giữ |
| `usage_import_rows` | Chỉ xét lượt nhập **đã đóng**: đã xác nhận, đã hủy, hoặc `PREVIEW` đã quá `expires_at` **ít nhất một ngày**. Có `coverage_to` trước mốc 6 tháng: xóa mọi dòng. Của người nghỉ: xóa dòng có định danh của họ. Lượt đang xem trước còn hạn: không đụng |
| `employee_import_rows` | Lượt nhập nhân viên đã đóng quá 30 ngày (`D30-24`). Ngày đóng là ngày của tổ chức ứng với `confirmed_at`, `cancelled_at`, hoặc `expires_at` khi còn `PREVIEW`; xóa khi ngày đóng **trước** hôm nay − 30 |

- Xóa thật, từng lô 5.000 dòng, `FOR UPDATE SKIP LOCKED`, mỗi lô một giao dịch kèm một dòng nhật ký có số bản ghi và mốc, không ghi nội dung: `VENDOR_USAGE.PURGED`, `EMPLOYEE_IMPORT_ROWS.PURGED`. Không xóa được gì thì không ghi nhật ký.
- **Giữ:** `usage_imports`, `employee_imports` (chỉ còn số tổng), ánh xạ định danh, nhật ký, mọi số tiền.
- **Chỗ dễ sai nhất:** màn số liệu coi một ngày là _có số liệu_ khi nằm trong khoảng bao phủ của lượt nhập, không nhìn từng dòng. Xóa ngày cũ mà không sửa chỗ này thì màn hiện _có số liệu, 0 ngày dùng_ cho tháng đã xóa. Luật: ngày trước mốc 6 tháng là **không có số liệu**, ở mọi nơi đọc khoảng bao phủ (`usage-overview.repo.ts` `v_cov`, `usage-employee.repo.ts`, `usage-evidence.repo.ts`).
- **Người đã tới hạn xóa** (`leaverCutoff`): IT vẫn mở được màn của họ (`employees/:id/usage-software`). Màn trả `NO_DATA` cho mọi khoảng ngày và không đọc khoảng bao phủ của ứng dụng cho họ. **Danh sách** vẫn có một dòng cho mỗi phần mềm họ từng giữ ghế trong khoảng: `coveredDays` 0, `activeDays` 0, `updatedAt` `null`. **Chi tiết** trả đúng khối rỗng sẵn có của trường hợp không có kỳ nào, `vendorSources` rỗng, riêng `hasSeat` giữ giá trị thật.
- **Đề nghị thu hồi (`D31-19`).** Ngày dùng cuối **trong** 6 tháng: nhóm, số ngày, tiền không đổi. Dùng lần cuối **trước** mốc thì ngày đó đã xóa, không được kết luận _chưa từng dùng_. Ghế không còn ngày dùng nào ⟹ `INACTIVE` (`G4`) khi đủ **cả hai**: ghế dùng được **trước** mốc; và một nguồn đang dùng để kết luận có báo cáo đã xác nhận phủ ngày trước mốc, từ ngày ghế dùng được trở đi. Khi đó `lastActiveDate` là `null`, số ngày không dùng là số ngày được bao phủ kể từ mốc. Thiếu một điều kiện thì chưa có gì bị xóa: vẫn là `G3` như nay. Cổng định danh chưa khớp (`unmatchedGateOf`) vẫn dùng dấu hiệu thật. FE ghi _không dùng trong 6 tháng gần nhất_ khi `INACTIVE` mà `lastActiveDate` là `null`.
- Ngưỡng thu hồi trên 180 ngày không bao giờ đạt được (tham số cho tới 365); mô tả tham số và `README` ghi rõ. Mặc định 90 không đổi.
- Bảng tổng hợp phi định danh 24 tháng của `QĐ-01` chưa có, không làm trong gói; `Docs` ghi là chưa làm.
- Chữ của phiếu báo lỗi SaaS sau 12 tháng (`QĐ-108g`) **không làm**: bảng có trigger chỉ cho ghi thêm, cần migration, và hệ thống chưa chạy đủ 12 tháng. `Docs` ghi là chưa làm.

### N2. Email công ty của người khác

Khi IT cấp gói `K1` cho một người (`provisioningTaskGrant`, nơi ghi tài khoản), email sau chuẩn hóa trùng email công ty của **nhân viên khác** (kể cả người đã nghỉ) ⟹ 422 `PROVISIONING.ACCOUNT_OF_OTHER_EMPLOYEE`, không ghi gì. Email khác trong tên miền công ty mà không thuộc ai (alias) vẫn nhận. `K2`, `K4`, tài khoản dịch vụ và đổi gói tại chỗ (dùng lại tài khoản cũ) không áp.

### N3. Mã người viết hoa

UUID viết hoa và viết thường là một. Mọi trường **đầu vào** chứa mã người (`employeeId`, `…EmployeeId`, mảng `…EmployeeIds`, tham số `:id` và `:employeeId` của route nhân viên, `:id` của route tài khoản) đưa về chữ thường ngay ở lớp đọc yêu cầu, như `role-right.dto.ts` đang làm. **Không** hạ chữ toàn bộ thân yêu cầu: khóa bản quyền có thể có dạng UUID viết hoa, hạ chữ là hỏng khóa.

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

### N8. Việc rà kho theo người đang phụ trách

Lượt chạy mỗi giờ của việc rà kho (`SharedPoolLineAlertService`), **trước** khi nhắc quá hạn, soát mọi việc còn mở. Người được giao khác người phải làm hiện nay ⟹ đổi người (`D31-21`), có nhật ký `STOCK_IDLE_TASK.REASSIGNED`, và báo người mới bằng thông báo mở việc sẵn có.

- _Người phải làm hiện nay_: IT Admin đang phụ trách thuê bao hoặc lô đó và còn dùng được; không có thì Super Admin. Cùng luật với lúc mở việc. Không có cả hai thì để nguyên.
- Áp cho bàn giao IT Admin, đổi lẻ từng thuê bao, đổi lẻ từng lô. Không gắn vào lúc bàn giao, vì khi mọi thứ đã được đổi lẻ thì bàn giao bị từ chối `NOTHING_TO_HAND_OVER` và việc vẫn kẹt.
- Hạn giữ nguyên. Việc đã xong không đổi. Đổi người chậm tối đa khoảng một giờ; việc có hạn năm ngày làm việc.

### N9. Mã lỗi 404 của route nhập khóa

`licenseKeyImport` ném `LICENSE_LOT.NOT_FOUND`; tài liệu đang ghi `SUBSCRIPTION.NOT_FOUND`. Sửa mô tả và ví dụ, sinh lại `openapi.json`. `licenseKeyList` ném `SUBSCRIPTION.NOT_FOUND`: đang đúng, không sửa.

### N10. Câu _giữ nguyên ghế_

Thông báo `KEPT` chỉ gửi khi thuê bao tháng **có** `autoRenew`. Gói tháng không tự gia hạn vẫn nhận nhắc điểm điều chỉnh như nay. Cùng tệp với `D30-12` của Bảo: làm sau khi việc đó đã gộp.

### N11. Giá gốc ngoại tệ

`originalPrice` là giá **theo chu kỳ trả**, không phải giá tháng; hóa đơn so thẳng số này.

- **Ghi kỳ kế:** mang `originalPrice` sang khi đủ cả ba: `billingCycle` kỳ mới bằng kỳ cũ; số dòng còn ghế bằng đúng số dòng cũ; mọi dòng có đơn giá tháng bằng đúng dòng cũ. Thiếu một điều kiện, hoặc kỳ cũ không có dòng nào ⟹ để trống. Áp cho cả IT ghi và hệ thống tự ghi.
- **Sửa thuê bao** mà không gửi giá gốc: đơn giá theo chu kỳ đổi (sửa giá **hoặc** đổi chu kỳ; trong mã là `samePrice` sai) ⟹ xóa giá gốc. **Sửa giá tháng của dòng** khác giá cũ ⟹ xóa giá gốc của kỳ. Nhật ký sửa có cả hai giá trị.
- Giá gốc trống thì hóa đơn không so đơn giá ngoại tệ, đúng luật hiện có.

### N12. Liên kết hợp đồng

Ghi kỳ kế, kỳ cũ đang gắn hợp đồng ⟹ gắn kỳ mới vào **cùng hợp đồng** khi hợp đồng còn hiệu lực ở ngày bắt đầu kỳ mới (`contractStatusOf` là `ACTIVE`). Liên kết của kỳ cũ giữ nguyên. Hợp đồng đã hết hạn, chưa hiệu lực hoặc thiếu thông tin ⟹ không gắn, IT gắn tay. Nhật ký `CONTRACT.SUBSCRIPTION_LINKED`, thêm `carriedFromSubscriptionId`. Hệ thống tự ghi kỳ thì `linkedByAppUserId` lấy từ liên kết cũ, vì cột bắt buộc; nhật ký ghi `SYSTEM`.

**Thứ tự khóa, đã chốt:** thuê bao (6) → dòng (6c) → gói (7) → hợp đồng (7c, tầng mới trong `database-business.md`). Khóa hợp đồng xong thì **đọc lại** liên kết của kỳ cũ; đã bị gỡ hoặc đổi hợp đồng ⟹ không gắn. `link` khóa thuê bao `FOR KEY SHARE` **trước** khi khóa hợp đồng để cùng chiều.

### N13. Lý do từ chối chi trong lịch sử Request

`spendDecisionRecordOf` (`requests/spend/spend-decision.policy.ts:91–102`) dựng nội dung nhật ký không có `reason`, trong khi lịch sử đọc `after.reason` (`request-history/request-events.policy.ts:84`). Thêm `reason` vào nội dung nhật ký khi quyết định là **từ chối**. Duyệt thì không thêm. Dòng nhật ký cũ không sửa (chỉ ghi thêm); database sẽ nạp lại (`D30-26`).

### N14. Tần suất không phải thời hạn

`termRelationOf` (`ai-assist/decision-analysis/analysis-term.policy.ts`) coi mọi _số + đơn vị thời gian_ là thời hạn xin dùng. Một cụm là **tần suất** thì bỏ qua, như ngày tháng đang được bỏ qua, khi:

- ngay trước là một từ trọn: `once`, `twice`, `times`, `every`, `each`, `per`, `mỗi`, `lần`; hoặc là _số + `lan`_ (_once a month_, _2 lần một tuần_, _2 lan mot tuan_);
- hoặc ngay sau là _số + `lần`/`lan`_ (_một tuần 3 lần_), số viết bằng chữ số hay bằng chữ `một` … `mười`, có dấu hay không dấu, kể cả `ba`; hoặc `/ lần`, `/lan`.

Không dùng `hàng`, `hằng` (_khách hàng 3 tháng_ là thời hạn thật), `moi` (không dấu cũng là _mới_), và `lan` đứng một mình (`Lan` là tên người). `D31-11` cho phép danh sách ngắn này.

Không còn cụm nào ⟹ `SILENT`, không báo mâu thuẫn. Làm ở nhánh từ `dev` sau khi `feat/ai-90` đã gộp.

### N15. Kỳ gia hạn còn nháp

`baselineRows` (`catalog/subscription/subscription.repo.ts:466, 485`) coi có kỳ kế là đủ, không xét trạng thái. Chỉ tính `hasSuccessor` khi kỳ kế **đang hiệu lực** (`ACTIVE`). Kỳ kế còn `DRAFT` (ví dụ chu kỳ trả _Khác_ nên chưa tính được giá theo chu kỳ) ⟹ kỳ này vẫn được dự phóng gia hạn như chưa có kỳ kế.

### N16. Mã dòng và tên phần mềm không khớp (`D31-16`)

Kiểm tệp `BM-12` (`checkVersionForm`): dòng mang mã của hệ thống (`CS-`, `CP-`, `BM10-`) mà tên phần mềm hoặc gói khác tên gốc của mã đó ⟹ cảnh báo `LINE_NAME_CHANGED`, `lineCode` là mã, `expected` và `actual` là _tên · gói_ gốc và trong tệp. **Không chặn** gửi, không đổi số tiền.

- So bằng `normalizeLabel` sẵn có, trên chữ trước khi cắt 200 ký tự. Không so dòng Finance tự thêm.
- Mã không có trong hệ thống, dòng trùng mã, ô tên trống: đã là lỗi, không thêm cảnh báo này.
- Hai dòng tráo mã cho nhau ⟹ hai cảnh báo. Dòng vừa đổi tiền vừa đổi tên ⟹ cả hai cảnh báo.
- Người duyệt chi thấy cảnh báo cùng chỗ các cảnh báo hiện có. Danh sách tối đa **giữ 401**: một dòng khớp mã cho nhiều nhất hai cảnh báo và không thể là dòng thiếu.

### N17. Số liệu dùng do hãng báo trong tệp _dữ liệu của tôi_ (`D31-17`)

Tệp thêm mục `vendorUsage`: mỗi ứng dụng có số liệu của người đó một dòng `{ applicationName, reportedUntil, activeDates, activeWindows }`.

- Lấy theo ánh xạ định danh **đang hiệu lực**, cùng điều kiện với màn IT xem (`usage-employee.repo.ts`: `VALUE`, `PASSIVE`, dòng chưa bị báo cáo sau thay). `reportedUntil` là ngày cuối mà báo cáo đã xác nhận của ứng dụng đó phủ tới.
- **Không báo cáo nào phủ tới mốc 6 tháng trở lại đây ⟹ không có dòng cho ứng dụng đó.** Có báo cáo mà không có ngày dùng ⟹ vẫn có dòng, `activeDates` rỗng. Mô tả API ghi: rỗng nghĩa là báo cáo của hãng không ghi ngày nào, không phải kết luận _không dùng_.
- `activeWindows` lấy khoảng có ngày cuối trong 6 tháng, `from` cắt ở mốc.
- **Không** có: kết luận hay mức đề nghị thu hồi, email của người khác, tên tệp nhập, tên người nhập.
- Chỉ trong 6 tháng, theo mốc của N1: ngày cũ hơn không đưa ra kể cả khi lượt dọn chưa chạy.
- `aggregateCounts` của nhật ký tải tệp thêm số dòng của mục này. Mô tả API và `QĐ-155p` ghi rõ hai nguồn số liệu dùng.

### R1. Báo cáo tiết kiệm

`GET /api/v1/savings-summary?year=<năm>`, `savingsSummaryGet`. Đọc: Finance, Người duyệt chi, IT Admin. Trưởng phòng, Super Admin, nhân viên: 403. `year` từ 2020 tới năm nay, mặc định năm nay.

| Con số                                | Nguồn đã có                                                         | Cách tính                                                                                                                                                                                                                                                |
| ------------------------------------- | ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Có thể tiết kiệm** | Khuyến nghị `G3`, `G4` chưa đóng, `evidence.potentialSaving` | Chỉ bậc `REVIEW`, `ACTION` (`D31-20`). Tổng `amountAtPointMinor`. `realisableAt` là `NEVER` (`K4`) ⟹ bỏ qua, không đếm. `potentialSaving` trống ⟹ đếm vào `unpricedCount`. `G1`, `G2` không có số tiền trong bằng chứng nên không tính, không đếm; mô tả API nói rõ. `earliestOn` là ngày nhỏ nhất **từ hôm nay trở đi**, không có thì `null`. Đã quyết thu hồi và đang thu hồi **vẫn tính** tới khi xong. Là số **hôm nay**, không theo `year` |
| **Đã tránh mua** | `pool_grant_avoided_costs` | Tổng `amountMinor` có `recorded_on` trong năm, kèm số lần cấp từ kho **đã ghi tiền** (mô tả API nói rõ, vì `US-12-04` AC-14 đếm cả lần không có cam kết) |
| **Thực giảm** | `subscription_renewals.realised_savings_minor`; và thuê bao hủy hẳn | Giảm ghế cộng hủy hẳn, tính như hai đoạn dưới bảng |
| **Số ghế đã thu hồi**                 | Tác vụ thu hồi `K2` hoàn tất trong năm                              | Đếm                                                                                                                                                                                                                                                      |
| **Tỷ lệ ghế có người dùng** (`KPI-3`) | Số liệu lượt quét tuần theo gói | Tổng ghế có hoạt động ÷ tổng ghế đã mua của các gói có số liệu, làm tròn một số lẻ bằng `kpi3Percent` sẵn có; không gói nào có thì `null`, **không** hiện 0. Là số của **lượt quét gần nhất**, không theo `year`; trả kèm `assessedOn` |

**Thực giảm, phần giảm ghế:** tổng số đã ghi trong năm; `renewalCount` chỉ đếm lần giảm lớn hơn 0; gắn vào gói của kỳ.

**Thực giảm, phần hủy hẳn** (`US-11-03` AC-9, mã chưa tính):

- Chọn: `OUTCOME_RECORDED`, `AS_DECIDED`, `decided_choice` là `CANCEL`, không có kỳ kế.
- Ngày kết thúc từng dòng là `closed_on` có lý do `ENDED`; bỏ dòng `REMOVED`. Tiền là số ghế tại đúng ngày đó × giá tháng × độ dài kỳ (1 hoặc 12).
- Tính khi `closed_on` **trước** hôm nay, thuộc năm của `closed_on` + 1 ngày; gắn theo gói từng dòng.
- Kỳ cũ không có dòng: dùng `endDate` và `purchasedQuantity`; thiếu ⟹ `unpricedCount`.
- `cancellationCount` và `unpricedCount` của phần này đếm theo **dòng thuê bao** (mỗi gói bị hủy là một lần), nên tổng các ứng dụng bằng số ở đầu.

**Luật chung của báo cáo:**

- **Không bao giờ có tổng của ba con số**, ở bất kỳ trường nào. Mô tả API nói rõ chỉ _thực giảm_ là giảm chi.
- `byApplication`: mỗi ứng dụng một dòng với đúng các con số trên, xếp theo tên, tối đa 200. Tổng các dòng bằng số ở đầu, từng cột riêng (trừ `KPI-3` là tỷ lệ). Đây là phần _căn cứ_ của bản gọn (`US-12-04` AC-2); danh sách chi tiết đã có ở màn khuyến nghị và màn gia hạn.
- Chưa có lần nào ⟹ 0 và số lần 0; FE hiện _chưa có điều chỉnh nào được ghi_, không kết luận hiệu quả thấp.
- Khoản khác đồng tiền báo cáo: bỏ khỏi tổng, đếm vào `unpricedCount` của đúng con số đó (cả ba con số đều có trường này).
- **Số gói cá nhân đã hủy** (`D30-23`): đếm tác vụ `REVOKE` `COMPLETED` của `K1` có `completed_at` trong năm theo ngày của tổ chức, **trừ** nguồn `TIME_LIMITED_EXPIRY` và `PLAN_SWITCH`. **Không** quy ra tiền và không cộng vào _thực giảm_; mô tả API và màn ghi rõ _chưa tính tiền_. Quyền `K1` tự hết hạn không đếm.
- `Docs`: `FR-5.5`, `FR-5.7`, `US-12-03` ghi rõ phần dự báo là số _dự kiến cuối năm_ ở rà soát quý. Chi phí theo ứng dụng từng tháng ghi là hướng phát triển.

## 3. Ví dụ

| Mã      | Cho                                                                                   | Khi                                                                                          | Thì                                                                                                                          | Test                  |
| ------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| VD-N1a  | Lan đang làm, có ngày dùng Figma 01/03 và 05/03                                       | Lượt dọn chạy 02/09                                                                          | Ngày 01/03 mất, 05/03 còn; nhật ký ghi 1 bản ghi                                                                             | integration           |
| VD-N1b  | Lan nghỉ, ngày cuối 30/09, 400 dòng dùng đều từ 30/04 trở đi                       | Lượt dọn chạy 29/10; rồi 30/10                                                               | 29/10 còn đủ 400; 30/10 không còn dòng nào, nhật ký 400                                                                      | integration           |
| VD-N1c  | Như trên, email của Lan đã ánh xạ lại cho Minh đang làm                               | Chạy 30/10                                                                                   | Dòng của email đó còn nguyên                                                                                                 | integration           |
| VD-N1d  | Lan nghỉ rồi hủy bàn giao 15/10                                                       | Chạy 31/10                                                                                   | Không xóa (`US-14-03` AC-6)                                                                                                  | integration           |
| VD-N1e  | Lượt nhập phủ 01/02 → 31/08, chạy dọn 02/09 nên mốc là 02/03                          | Xem số liệu 01/02 → 31/08 theo tháng                                                         | Tháng 2: `NO_DATA`; tháng 3: `PARTIAL`; từ tháng 4 như trước khi xóa. **Không** có tháng nào `HAS_DATA` với 0 ngày do đã xóa | integration           |
| VD-N1f  | Người có đề nghị thu hồi, 75 ngày không dùng                                          | So lượt quét trước và sau khi dọn                                                            | Cùng nhóm, cùng số ngày, cùng tiền                                                                                           | integration           |
| VD-N1g | Tệp nhập nhân viên: một lượt xác nhận, một lượt hủy, một lượt hết hạn xem trước, đều ngày 01/11; một lượt đang xem trước còn hạn | Chạy 01/12; rồi 02/12 | 01/12 còn đủ; 02/12 ba lượt hết dòng, bản ghi lượt nhập và số tổng còn; lượt đang xem trước không bị đụng | integration |
| VD-N1h  | Lượt dọn chạy hai lần liền                                                            | Lần hai                                                                                      | 0 dòng, không thêm nhật ký                                                                                                   | integration           |
| VD-N1i | Lan giữ Figma từ 01/2026, dùng lần cuối 10/02 | Quét 01/09 trước và sau khi dọn | Cả hai lần `G4`, cùng bậc, cùng tiền; cùng độ tin cậy; sau khi dọn `lastActiveDate` là `null`; không có chữ _chưa từng dùng_ | integration |
| VD-N1j | Tải báo cáo tháng 01 ngày 02/09, xem trước 300 dòng | Chạy dọn, rồi xác nhận | Đủ 300 dòng như bản xem trước | integration |
| VD-N1k | Lan nghỉ 30/09, đã dọn 30/10 | IT xem tháng 07 của Lan, danh sách và chi tiết | `NO_DATA`, không phải `HAS_DATA` 0 ngày | integration |
| VD-N1l | Lượt nhập đã xác nhận phủ tháng 01 có 3 dòng; lượt phủ tháng 08 có dòng của Lan (đã nghỉ 30/09) và của Minh | Chạy 30/10 | Lượt tháng 01 hết dòng; lượt tháng 08 mất dòng của Lan, còn của Minh; hai `usage_imports` và số tổng còn | integration |
| VD-N1m | IT đã gỡ ánh xạ của Lan, email chưa giao cho ai; Lan nghỉ 30/09 | Chạy 30/10 | Hết dòng của email đó | integration |
| VD-N1n | Nguồn có báo cáo cuối cách đây 8 tháng; nguồn khác có hai workspace, một có báo cáo hôm qua, một cuối cách đây 8 tháng | Lượt nhắc IT | Vẫn gửi `USAGE_SOURCE_STALE` cho nguồn cũ và cho workspace cũ | integration |
| VD-N1o | Mai giữ Microsoft 365 từ 01/2025, báo cáo đầu tiên phủ 120 ngày gần đây, không có tên Mai; ca thứ hai: cùng nguồn, workspace khác của công ty có báo cáo từ một năm trước | Quét trước và sau khi dọn | Cả hai ca `G3`, `ACTION`, như nay | integration |
| VD-N1p | `design@co` của Lan (ngày cuối 30/09), IT gỡ ánh xạ 05/10; Minh dùng lại hộp thư từ 10/10, chưa được ánh xạ; đã có báo cáo tháng 9 và tháng 10 | Chạy 30/10 | Ngày dùng tới 30/09 mất; ngày dùng tháng 10 còn nguyên; dòng tệp nhập của báo cáo tháng 9 mất, của báo cáo tháng 10 còn | integration |
| VD-N2a  | Request ChatGPT Plus của An; Bình có `binh@co`                                        | IT cấp bằng `binh@co`; rồi bằng `BINH@co` có khoảng trắng hai đầu                            | 422 `PROVISIONING.ACCOUNT_OF_OTHER_EMPLOYEE` cả hai lần; Request vẫn chờ cấp, không có tác vụ hay quyền mới                                                   | integration           |
| VD-N2b  | Như trên                                                                              | Cấp bằng `an@co`; ca khác `an.ai@co` không thuộc ai                                          | Nhận                                                                                                                         | integration           |
| VD-N2c  | Bình đã nghỉ                                                                          | Cấp cho An bằng `binh@co`                                                                    | 422                                                                                                                          | integration           |
| VD-N2d  | Thuê bao `K2`                                                                         | Cấp bằng `binh@co`                                                                           | Như nay                                                                                                                      | integration           |
| VD-N3a  | Super Admin                                                                           | Sửa hồ sơ của mình với `:id` viết hoa                                                        | 403, cùng mã lỗi như khi viết thường                                                                                         | http                  |
| VD-N3b  | IT Admin                                                                              | Gắn định danh cho mình, `employeeId` viết hoa                                                | Bị từ chối, cùng mã lỗi như khi viết thường                                                                                  | http                  |
| VD-N3c  | Super Admin                                                                           | Ghi nghỉ việc, điều chuyển cho mình, `employeeId` viết hoa                                   | 403 `PERSONNEL.SELF_CHANGE_FORBIDDEN`                                                                                        | http                  |
| VD-N3d  | Khóa bản quyền dạng UUID viết hoa                                                     | Nhập khóa                                                                                    | Khóa lưu đúng nguyên chữ hoa                                                                                                 | integration           |
| VD-N3e | Danh sách `employeeIds` có cùng một người, một bản viết hoa | Gửi | Bị từ chối vì trùng, như khi viết thường | http |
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
| VD-N8a  | IT A có hai việc rà kho mở, một việc đã xong; bàn giao cho B | Chạy lượt giờ, rồi B ghi kết quả | Hai việc sang B, B được báo và đóng được; việc đã xong vẫn ghi A | integration |
| VD-N8b  | Figma đổi lẻ từ A sang C, **không có bàn giao nào**; A có việc mở của Figma, đã quá hạn và tới ngày nhắc | Chạy lượt giờ hai lần | Việc sang C, C đóng được; C nhận lời nhắc quá hạn, A không nhận; lần hai không đổi gì, không báo thêm | integration |
| VD-N8c  | Như trên, C không còn là IT Admin | Chạy lượt giờ | Việc sang Super Admin | integration |
| VD-N9   | Lô không tồn tại                                                                      | `licenseKeyImport`                                                                           | 404 `LICENSE_LOT.NOT_FOUND`, khớp `openapi.json`                                                                             | http                  |
| VD-N10  | Gói tháng 10 ghế, cần 8; `autoRenew` là `false`, rồi `true`                           | Ngày hạn điều chỉnh                                                                          | Không có `KEPT`; có `KEPT`                                                                                                   | unit                  |
| VD-N11a | GitHub 8 ghế, 4 USD, 100.000 đ một tháng                                              | Hệ thống tự ghi kỳ kế; nộp hóa đơn 4,2 USD                                                   | Kỳ mới có 4 USD; hóa đơn lệch `UNIT_PRICE`                                                                                   | integration           |
| VD-N11b | Như trên                                                                              | IT ghi kỳ kế với 105.000 đ                                                                   | Giá gốc trống; hóa đơn 4,2 USD không lệch đơn giá                                                                            | integration           |
| VD-N11c | Như trên                                                                              | Sửa giá dòng thành 105.000 đ, không gửi giá gốc                                              | Giá gốc trống                                                                                                                | integration           |
| VD-N11d | Như trên                                                                              | Sửa thuê bao nhưng không sửa giá                                                             | Giá gốc còn 4 USD                                                                                                            | integration           |
| VD-N11e | GitHub **cam kết 12 tháng**, trả tháng 4 USD, giá tháng 100.000 đ | Ghi kỳ kế trả năm, giá tháng giữ nguyên | Giá gốc trống; hóa đơn 48 USD không lệch đơn giá | integration |
| VD-N12a | GitHub gắn hợp đồng hiệu lực 2026 → 2028                                              | Tự ghi ba kỳ liền                                                                            | Ba kỳ đều thuộc hợp đồng, nhật ký ba dòng `SYSTEM`                                                                           | integration           |
| VD-N12b | Hợp đồng hết 31/12/2026                                                               | Ghi kỳ từ 01/01/2027                                                                         | Kỳ mới không gắn; kỳ cũ vẫn gắn                                                                                              | integration           |
| VD-N12c | Hai kết nối: gia hạn cùng lúc `link`; cùng lúc `unlink`; cùng lúc sửa hợp đồng | Chạy song song | Không `40P01`; gỡ xong trước thì kỳ mới không gắn | integration |
| VD-R1a  | Có thể 22.500.000, tránh 4.500.000, thực 61.500.000 đ                                 | Người duyệt chi đọc                                                                          | Ba số riêng; không trường nào bằng 88.500.000, 84.000.000, 66.000.000 hay 27.000.000                                         | integration           |
| VD-R1b  | Trưởng phòng; Super Admin; Finance; IT Admin                                          | Đọc                                                                                          | 403; 403; 200; 200                                                                                                           | http                  |
| VD-R1c  | Thu hồi 5 ghế Figma, hóa đơn chưa giảm                                                | Đọc trước và sau                                                                             | Số ghế thu hồi tăng 5; _thực_ không đổi (`US-12-04` AC-6)                                                                    | integration           |
| VD-R1d  | Notion gói năm 10 ghế × 250.000 đ một tháng, ghi hủy, kỳ hết 31/07/2026               | Đọc ngày 31/07; ngày 01/08/2026                                                              | _Thực_ 0; 30.000.000 đ                                                                                                       | integration           |
| VD-R1e  | Năm chưa có gì; không gói nào có số liệu dùng                                         | Đọc                                                                                          | 0 đ, số lần 0; `kpi3` là `null`                                                                                              | integration           |
| VD-R1f  | Hai ứng dụng, 6/8 và 2/12 ghế có người dùng                                           | Đọc                                                                                          | `KPI-3` 40 %; từng ứng dụng 75 % và 16,7 %                                                                                  | unit                  |
| VD-R1g  | Khuyến nghị 375.000 đ                                                                 | Hoàn tất thu hồi                                                                             | Rời _có thể tiết kiệm_; _thực_ không tự tăng (`US-12-04` AC-10)                                                              | integration           |
| VD-R1h | Trong năm: thu hồi xong hai gói ChatGPT Plus; một gói hết hạn có tác vụ `TIME_LIMITED_EXPIRY` đã hoàn tất; một gói đổi sang gói khác | Đọc | `cancelledPersonalPlans` 2; _thực giảm_ không đổi | integration |
| VD-R1i | Thuê bao **tháng** 4 ghế × 100.000 đ, không có `endDate`, ghi hủy, dòng đóng 31/12/2026 | Đọc năm 2026 và 2027 vào ngày 02/01/2027 | 2026: 0; 2027: 400.000 đ, `cancellationCount` 1 | integration |
| VD-R1j | Khuyến nghị: `G4` bậc `MONITOR` 200.000 đ, `G3` bậc `ACTION` 300.000 đ có ngày sớm nhất đã qua, `K4` `NEVER`, một `G4` `ACTION` chưa có giá, một `G2` | Đọc | 300.000 đ, đếm 1, `unpricedCount` 1, `earliestOn` `null` | unit |
| VD-R1k | Thuê bao hủy có hai dòng của hai ứng dụng, mỗi dòng 1.000.000 đ | Đọc | 2.000.000 đ, `cancellationCount` 2; mỗi ứng dụng 1.000.000 đ và 1 | unit |
| VD-N13a | Request Figma của Lan chờ duyệt chi | Người duyệt chi từ chối, ghi _Chưa cần trong quý này_ | Lịch sử Request: dòng _từ chối chi_ có `reason` đúng câu đó | integration |
| VD-N13b | Như trên, nhưng duyệt | Mở lịch sử | `reason` là `null` | integration |
| VD-N14a | Xin 12 tháng, lý do _Review once a month with the design team_; _một tuần 3 lần_; _mot tuan 3 lan_; _một tuần ba lần_; và _họp mỗi tháng một lần_ (nay đã đúng, giữ nguyên) | AI phân tích | Không có mâu thuẫn thời hạn | unit |
| VD-N14b | Xin 12 tháng, lý do _Dự án 3 tháng, họp một tuần 2 lần_ (nay bỏ sót); _Dự án kéo dài 3 tháng, họp mỗi tuần một lần_; _Dự án cho khách hàng 3 tháng_; _Cấp cho Lan 3 tháng_; _Du an moi 3 thang_ | AI phân tích | Mâu thuẫn, trích đúng cụm 3 tháng | unit |
| VD-N15a | Figma hết 31/12/2026, 10 ghế × 500.000 đ, **không ai giữ ghế**; kỳ 2027 ghi với chu kỳ trả _Khác_ nên là `DRAFT` | Đọc số liệu nền năm 2027 | Dòng kho dùng chung vẫn tính 12 tháng, 60.000.000 đ; _gợi ý gia hạn_ thử ở unit của `shouldSuggestRenewal` | integration, unit |
| VD-N15b | Như trên, kỳ 2027 `ACTIVE` | Đọc số liệu nền năm 2027 | Chỉ kỳ 2027 được tính, không cộng đôi | integration |
| VD-N16a | `BM-12`: Figma `CS-1` và Canva `CS-2` cùng 36.000.000 đ, tệp tráo hai mã | Kiểm tệp | Hai cảnh báo `LINE_NAME_CHANGED`, không lỗi, gửi được, tổng không đổi | unit, integration |
| VD-N16b | Tên trong tệp khác hoa thường, thừa khoảng trắng; dòng Finance thêm | Kiểm tệp | Không có cảnh báo này | unit |
| VD-N17a | Lan có Figma do hãng báo tới 31/10, dùng ngày 05/10; email đồng nghiệp cũng có số liệu Figma | Lan tải tệp | Có dòng Figma: `reportedUntil` 31/10, `activeDates` [05/10]; không có gì của đồng nghiệp, không có mức đề nghị thu hồi | integration |
| VD-N17b | Lan có ánh xạ Canva, hãng đã báo, không ngày nào dùng; một ngày dùng Figma cách đây 7 tháng, lượt dọn chưa chạy; ánh xạ Notion có báo cáo cuối cách đây 8 tháng | Lan tải tệp | Có dòng Canva với `activeDates` rỗng; ngày cũ của Figma không có; không có dòng Notion | integration |

### Đột biến phải bị bắt

| Mã      | Sửa mã                                                                             | Test đỏ                        |
| ------- | ---------------------------------------------------------------------------------- | ------------------------------ |
| MUT-N1a | Mốc 6 tháng thành 5 tháng                                                          | VD-N1a                         |
| MUT-N1b | Lấy mọi ánh xạ của người nghỉ, kể cả đã kết thúc                                   | VD-N1c                         |
| MUT-N1c | Bỏ chặn khoảng bao phủ ở mốc                                                       | VD-N1e                         |
| MUT-N1d | Bỏ hẳn luật (không còn ngày dùng luôn là `G3`); chỉ xét ngày ghế dùng được, không xét có báo cáo trước mốc; lấy báo cáo trước mốc của cả nguồn, không theo workspace | VD-N1i; VD-N1o; VD-N1o |
| MUT-N1e | Bỏ lệnh xóa `usage_import_rows`; bỏ nhánh ánh xạ kết thúc sau cùng; bỏ điều kiện _đã đóng_; bỏ giới hạn ngày làm việc cuối; giữ khoảng cuối theo nguồn, không theo workspace | VD-N1l; VD-N1m; VD-N1j; VD-N1p; VD-N1n |
| MUT-N1f | Người tới hạn xóa vẫn đọc khoảng bao phủ | VD-N1k |
| MUT-N2 | Không chuẩn hóa email trước khi so; bỏ người đã nghỉ; bỏ điều kiện `K1` | VD-N2a; VD-N2c; VD-N2d |
| MUT-N3 | Bỏ hạ chữ ở từng trường; bỏ ở mảng | VD-N3a, b, c; VD-N3e |
| MUT-N7  | Bỏ điều kiện 2; bỏ điều kiện 4                                                     | VD-N7c; VD-N7d                 |
| MUT-N8 | Đổi cả việc đã xong; không báo người mới; bỏ luật _còn dùng được_; nhắc quá hạn trước khi soát | VD-N8a; VD-N8a; VD-N8c; VD-N8b |
| MUT-N11 | Luôn mang giá gốc; không xóa khi sửa giá; bỏ điều kiện chu kỳ; kỳ không có dòng vẫn mang giá | VD-N11b; VD-N11c; VD-N11e; unit `carriedOriginalPrice` |
| MUT-N12 | Không xét hiệu lực hợp đồng; không đọc lại liên kết sau khi khóa | VD-N12b; VD-N12c |
| MUT-R1 | Bỏ phần hủy hẳn; tính hủy khi kỳ chưa hết; `kpi3` rỗng trả 0; cho trưởng phòng đọc; tính bậc `MONITOR`; đếm `TIME_LIMITED_EXPIRY` | VD-R1d; VD-R1d; VD-R1e; VD-R1b; VD-R1j; VD-R1h |
| MUT-N13 | Bỏ `reason` khi từ chối; thêm cả khi duyệt | VD-N13a; unit `spend-decision.policy.spec.ts` (ca duyệt, so nguyên `detail`) |
| MUT-N14 | Bỏ vế _trước_; bỏ vế _sau_; bỏ qua mọi thời hạn trong câu có tần suất; thêm `hàng`; `lan` không cần số đứng trước | VD-N14a; VD-N14a; VD-N14b; VD-N14b; VD-N14b |
| MUT-N15 | Bỏ điều kiện `ACTIVE`; bỏ hẳn `hasSuccessor` | VD-N15a; VD-N15b |
| MUT-N16 | So cả dòng Finance thêm; so phân biệt hoa thường; coi là lỗi chặn | VD-N16b; VD-N16b; VD-N16a |
| MUT-N17 | Bỏ điều kiện ánh xạ của người đó; bỏ mốc 6 tháng; bỏ dòng không có ngày dùng; vẫn trả dòng khi báo cáo đã quá cũ | VD-N17a; VD-N17b; VD-N17b; VD-N17b |

## 4. Câu Owner đã chọn

| #                        | Câu hỏi                                                                                                                                              | Phương án                                                                                                                                   | Đề xuất                                                     |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Q1, đã chốt (a) `D30-23` | Gói cá nhân `K1` đã hủy gia hạn có tính vào _thực giảm_ không? Luật nói có, sau khi qua ngày trả mà không có hóa đơn. Hiện hệ thống không lưu số này | (a) Bản gọn không tính tiền, chỉ hiện **số gói cá nhân đã hủy**, ghi rõ chưa tính. (b) Tính đủ: thêm bảng, thêm lượt chạy đối chiếu hóa đơn | **(a)**: (b) cần migration và một job mới ngay trước bảo vệ |
| Q2, đã chốt (a) `D30-24` | Giữ dòng tệp nhập nhân viên bao lâu sau khi xong? Chưa luật nào ghi số                                                                               | (a) 30 ngày, như thư đã gửi và phiên hết hạn (`QĐ-135h`). (b) Xóa ngay khi xác nhận                                                         | **(a)**: còn thời gian mở lại kết quả nhập để đối chiếu     |

## 5. Ngoài phạm vi

Đổi luật nghiệp vụ; màn FE (giao team FE: màn báo cáo, nhãn tạm ngưng, ẩn thẻ tác vụ nền); các dòng `BACKLOG.md` 170 → 174.
