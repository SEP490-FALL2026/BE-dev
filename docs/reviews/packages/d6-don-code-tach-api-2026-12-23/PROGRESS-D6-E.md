# Tiến độ Đợt 6 · Lát E

## E1-1

Đã chuẩn bị cổng kiểm tra trên ứng viên D `9aae11db3`. Cổng đọc mã sản phẩm một lượt, dùng AST TypeScript để tìm khai báo và bảng đếm từ để đối chiếu nơi dùng. Trước khi ghi danh sách miễn trừ, cổng báo 117 khai báo. Sau khi ghi lý do cho từng mục, 3/3 ca địa phương xanh, gồm VD-E1 và VD-E1b.

Commit cổng `31a00f883` giữ nguyên mã chạy của sản phẩm. Đã khởi chạy [CI 52409771628](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52409771628). Đã đối chiếu 105 tên trong hai nhóm kiểm kê với `origin/dev` tại `9099d7e37` và ứng viên E1.

Nhóm 1 có 47 khai báo đã xác định đúng tệp và vị trí. Hai tham chiếu cùng tên `ofRequests` ở lớp truy vấn thời hạn quyền và facade seat-tháng thuộc luồng licensing. Cần giữ chúng khi xử lý phương thức cùng tên của `SeatLedgerRepo`.

GAP-E1-1 · [CI 52410797508](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52410797508) qua cổng E1. Kiểm tra tìm tệp test từ chối helper `dead-code.exemptions.ts` trong `test/gates/`. Đã chuyển helper sang `test/support/`, chỗ dành cho tệp hỗ trợ theo quy tắc hiện hành của repo.

## E1-2

- `budgets`: đối chiếu nơi gọi trên nền tích hợp `8d30091c`, bỏ chín khai báo thuộc nhóm 1 và chín dòng miễn trừ tương ứng. Gate xanh 3/3, bộ unit ngân sách xanh 983/983. Lượt TypeScript bật thêm `noUnusedLocals` chỉ báo các khai báo đã có ở những tệp ngoài thay đổi này.
- `catalog`: bỏ năm khai báo nhóm 1, cập nhật tài liệu facade và bỏ bốn dòng miễn trừ. Luồng tính tiền ghế vẫn dùng `AssignmentRequestTermRepo.ofRequests`. Gate xanh 3/3, bộ unit catalog xanh 1.136/1.136.
- `licensing`: bỏ chín khai báo nhóm 1 và chín dòng miễn trừ. Gate xanh 3/3, bộ unit licensing xanh 1.236/1.236.
- `requests`: bỏ 11 khai báo nhóm 1, cùng schema và bảng mã riêng của ca chỉ kiểm danh sách đã nghỉ theo PLAN E1-2. Các enum kết quả đang dùng vẫn được kiểm. Gate xanh 3/3, bộ unit requests xanh 2.335/2.335 và lượt tập trung DTO xanh 9/9.
- Các module còn lại: đã dọn hết danh sách nhóm 1 trên worktree. Cổng kiểm mã thừa và cấu trúc tệp test xanh 23/23. Số dòng miễn trừ đã xuống dưới giới hạn 400 dòng của tệp hỗ trợ.

## Kiểm thử cần giữ khi chuyển các điểm gọi

| Tên                                    | Luật đang kiểm                             | Luồng sẽ kiểm                                                     |
| -------------------------------------- | ------------------------------------------ | ----------------------------------------------------------------- |
| `verifyConfirmationCode`               | Mã sai, hết hạn và giới hạn số lần thử     | Bộ kiểm hợp đồng kho mã xác nhận                                  |
| `announceDueChanges`                   | Công việc thông báo điều chuyển đến hạn    | `OrganizationChangeService.announceDue`, cũng là điểm gọi của job |
| `closeStale`                           | Đánh dấu bản ghi cũ thành `STALE`          | Bỏ ca riêng của thao tác đã nghỉ theo PLAN E1-3                   |
| `emitChange`                           | Phát thông báo thay đổi tổ chức            | `OrganizationChangeService.emit`                                  |
| `createUnitCostCenter`                 | Fixture cần Cost Center loại `UNIT` hợp lệ | Tạo fixture với đủ cột như repo hiện hành                         |
| `getDepartmentUse`, `getCostCenterUse` | Số liệu sử dụng phòng và Cost Center       | `DepartmentUseService.readDepartment` và `readCostCenter`         |
| `lockDepartmentForEntry`               | Khóa bản ghi phòng trong lúc thao tác      | `DepartmentRecordService.lockForEntry`                            |
| `recordProvisioningFailure`            | Ghi kết quả cấp lỗi                        | `ProvisioningFailureService.recordFailure`, điểm vào hàng đợi     |
| `renewalEndOf`                         | Mốc kết thúc quyền được gia hạn            | `termEndOf` trên ngày bắt đầu gia hạn, giữ các ngày kỳ vọng       |
| `getCostCentersByCodes`                | Tra cứu Cost Center theo lô mã             | Bỏ ca của facade chỉ còn test gọi theo PLAN E1-3                  |

Các điểm gọi `announceDueChanges`, `recordProvisioningFailure` và `lockDepartmentForEntry` đã được chuyển sang service trong bảng. Ca SQL gia hạn vẫn kiểm mỗi kỳ chỉ có một hồ sơ đang mở sau khi bỏ thao tác `closeStale`. Ca PostgreSQL về hợp đồng baseline xanh 9/9 sau khi bỏ facade `getCostCentersByCodes`. `getOrganizationShared` đang được `FinanceApi` sử dụng trên nền hiện tại và được giữ lại.

Các ca tích hợp đọc việc mở, phát sự kiện tổ chức và dựng Cost Center loại UNIT đã chuyển sang các điểm gọi trong bảng. Ca trưởng phòng đã xanh 32/32 khi chạy lại riêng, sau khi lượt chạy đồng thời vượt giới hạn thời gian dựng app. Bảy bộ kiểm tích hợp còn lại trong lượt đó xanh 72/72. Hai wrapper `WorkspaceApi.adminsOf` và `defaultWorkspaceOfVendor` đã bỏ sau khi kiểm tra điểm gọi. Luồng workspace hiện hành vẫn có ca kiểm danh sách quản trị và ba lựa chọn khi có 0, 1 hoặc nhiều workspace.

## E1-4

Đã bỏ `REQUEST_TERM_MONTHS_CLEARED`, `SUBSCRIPTION_RENEWAL_LATE`, `VENDOR_ADMINS_BELOW_MINIMUM` khỏi danh mục thông báo, danh sách tham số và bản dịch. Ca kiểm chính sách dùng `WORKSPACE_ADMIN_NOT_WORKING`. Ba bộ unit chính sách thông báo và ánh xạ lỗi ngân sách xanh 102/102.

Đã bỏ ba lớp lỗi `BudgetReasonRequiredError`, `LicenseLotKeysExceedLicensesError`, `ProvisioningAnotherItAdminNeededError` cùng ánh xạ HTTP thừa. Đã chạy lại trình sinh OpenAPI, sơ đồ module và danh sách route. `git diff --stat -- openapi.json` rỗng, nên không có mã lỗi mất khỏi OpenAPI. Route nhập khóa vẫn trả `LICENSE_LOT.KEYS_EXCEED_LICENSES` bằng lớp lỗi dành cho khóa.

## Tiếp tục E1-3

| Phần đã dọn                                                              | Ca kiểm giữ lại                                                                                                                                                                       |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lịch seed, hạn dùng, phân trang, nhóm chức năng                          | Mốc ngày qua năm, tháng nhuận, giới hạn thời hạn 12 tháng qua `checkTermMonths`, kết quả phân trang chuẩn và bộ kiểm nhóm cố định                                                     |
| Wrapper tra quyền K1, hồ sơ gia hạn và việc phòng ban                    | Luồng gốc quyền K1 dùng dữ liệu chuỗi; đọc hồ sơ gia hạn qua khóa; giữ ca tra ngày bắt đầu nhân viên và phạm vi IT Admin ở các điểm gọi đang dùng                                     |
| Xếp hàng cấp, bản nháp, hủy yêu cầu, vai trò nhân sự và cảnh báo hết hạn | Giữ bảng kỳ vọng SQL tại ca kiểm, loại bản nháp đang dùng, các bước hủy và chính sách của từng vai trò; mốc cảnh báo chạy qua `reminderRange` và `isExpired`                          |
| Tổng phân bổ hóa đơn, năm áp tiền, dòng pool và seat-tháng               | Tổng trên bản ghi do repo chính trả, ca số tiền và ràng buộc gốc; tổng pool năm đọc qua `SharedPoolLineFactsService.yearFigures`                                                      |
| `snapshotMoney` và chuỗi đọc tổ chức khóa chia sẻ của riêng nó           | Bộ kiểm HTTP ghi giá VND và từ chối tiền tệ khác; ca DB-01 chạy tranh chấp với trigger ghi tỷ giá trên PostgreSQL, xác nhận tiến trình đợi rồi từ chối tỷ giá của tiền tệ báo cáo mới |

## E1-5 đang kiểm

Đã đổi truy vấn giá thuê bao và truy vấn workspace để thôi hỏi `PERPETUAL`, truy vấn năm thanh toán dùng chu kỳ tháng/năm, truy vấn gia hạn dùng `ON CONFLICT DO NOTHING` và đọc toàn bộ hồ sơ của kỳ. Đã bỏ nhánh `QUARTERLY` của SQL dựng khoản thanh toán trong test. Các mốc kiểu và SQL migration lịch sử giữ tới E2.

Đã chuyển một số fixture K4 sang lô `OPENING`, gồm dữ liệu cá nhân, thống kê kho, đề xuất G1, cấp khóa và giữ/nhả cam kết. Sáu bộ PostgreSQL về giá, gia hạn và dữ liệu cá nhân xanh 65/65. Sáu bộ PostgreSQL về tồn kho, cam kết, điều chuyển và nghỉ dài hạn đã qua, còn ca cấp khóa dùng ID lô đã chạy lại riêng và xanh. Hai cổng mã thừa và cấu trúc support xanh 23/23 trong lượt cục bộ gần nhất đã thu kết quả.

Đã bỏ trigger fixture `test_legacy_perpetual_lot` khỏi bộ dựng cơ sở dữ liệu. Builder tương thích ghi riêng cặp thuê bao và lô cùng ID trong một câu SQL cho các ca vẫn kiểm dữ liệu lịch sử. Các fixture K4 thông thường còn dùng builder tương thích cần chuyển sang lô trực tiếp. Các ca kiểm đường nhập cũ và migration phải giữ dữ liệu theo mốc lịch sử phù hợp. E1 chưa phải ứng viên gộp và E2 chưa bắt đầu.

### Kiểm thử chuyển lô K4

CI của `1432dd47c` qua ba shard integration, integration in-band, HTTP contract và E2E smoke. Job quality báo import, biến và ép kiểu không còn dùng sau khi dọn mã. Đã sửa đúng các vị trí trong [log CI](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52427293331).

Các lượt PostgreSQL tiếp theo xanh 24/24 cho cấp, thu hồi khóa và chi phí tránh được; 34/34 cho dashboard, điều kiện trả quyền, phân trang và giới hạn đọc; 20/20 cho kho khóa; 10/10 cho cạnh tranh giữa nhập khóa, sửa gói và ngừng phần mềm; 28/28 cho luật dữ liệu catalog và màn phần mềm của tôi. Ca tải lô tối đa dùng ngưỡng 200 của route theo ID lô, và lỗi đọc lô không tồn tại giữ mã `SUBSCRIPTION.NOT_FOUND` trên API danh sách khóa.

### Kiểm kê còn lại

Đã chuyển ca áp tiền và khóa lát tháng sang `commitmentApplication`, `remainingOfSlice` và `lockOfCommitment`. Ca PostgreSQL xanh 6/6, gồm hai thứ tự khóa chồng nhau của #141. Các ca tiền chưa cam kết đọc trực tiếp chính sách đang chạy, xanh 70/70. Ca thu hồi và cấp quyền dùng ID lô K4, cùng ca import baseline từ chối K4, xanh 64/64. Bộ lịch sử tiến trình AI chạy 9/9 với điểm vào `insertRunning` và quy tắc hết hạn hiện hành.

Facade thêm phần mềm khi liên kết Request và bộ tính tiền từ báo giá riêng đã hết điểm gọi runtime. Luồng đề xuất phần mềm kiểm lại việc ghi một lần, giữ giao dịch và ghi Audit ở `ensureEntry`. Bộ cân tiền hiện hành giữ các ca tính lại theo gói và gia hạn.

GAP-E1 · `HeadPeriodOfEmployee`, `Quote` và `normalizedNote` xuất hiện khi quét lại sau lần dọn này. Hai kiểu và hợp đồng chuẩn hóa ghi chú cũ nằm ngoài danh sách xóa đã duyệt. Giữ chúng với lý do trong danh sách miễn trừ. Giới hạn và ký tự của ghi chú đường HTTP vẫn do DTO kiểm.

### Bằng chứng cuối E1

- VD-E1 và VD-E1b chạy trong `test/gates/dead-code.gate-spec.ts`. MUT-E1 chỉ đếm một lần mỗi tên trong từng tệp. Ca kiểm mã thật đỏ ở phép so sánh danh sách rỗng, với 1.863 dòng tên phát sinh. Đã phục hồi cách đếm trước khi kiểm lại.
- Ca `device_activation_occupied` dựng thuê bao `TERM` và lô `OPENING` có liên kết lịch sử. Vẫn kiểm quyền cũ chưa gắn khóa, quyền đã gắn khóa, từ chối khi hết chỗ và thao tác cấp sau khi tăng giới hạn. Bộ `license-lot-capacity.integration-spec.ts` xanh 6/6.
- Kiểm tra TypeScript và ESLint trên các tệp thay đổi của `f42909bee` đã qua. [CI của f42909bee](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52451705532) được khởi chạy trước lượt chuyển fixture kiểm sức chứa.
- Job quality của `b813a77ca` phát hiện danh sách miễn trừ thiếu `HeadPeriodOfEmployee`, tỷ giá thuê bao chỉ còn catalog gọi, và dòng khai báo audit `record` dịch từ 134 lên 129. Bản sửa giữ logic tỷ giá trong `subscription/price/`, chuyển theo cả ca unit và cập nhật dòng audit. Bốn cổng mã thừa, năng lực, audit và đồ thị module xanh 95/95. [CI phát hiện các lỗi](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52450723873).
- Đồng bộ với `int/d6` tại `da12508d5`. Trong `SpendStepRepo`, `firstGivenOpenSpendOf` và `openSpendAmong` vẫn hết nơi gọi trên cây đã gộp. Giữ cách sắp xếp `createdAt`, rồi `id` của `openSpendOverview` để danh sách khớp với `pageOpenSpendOf` theo phần Neon mới gộp.
- Sau đồng bộ, `pnpm check` phát hiện import `declareSubscription` bị thiếu ở ca dữ liệu cá nhân của Neon. Đã khôi phục import cho fixture thuê bao `TERM` và giữ fixture lô của E1. VD-J1/J1d và VD-J2 đều qua trên PostgreSQL, bộ unit tỷ giá qua 14/14. OpenAPI sinh lại khớp `int/d6` tại `da12508d5`.
- Cổng kiến trúc từ chối re-export bộ đọc tỷ giá qua tệp chính của nhóm `subscription/price`. Đưa hai hàm đọc và định dạng tỷ giá vào chính sách giá hiện có của nhóm, dùng cùng hằng số biểu diễn tỷ giá 1 và giữ các ca kiểm số thập phân. [CI của bản re-export](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52462691758).

## Tích hợp E1

- Ứng viên `5a0e91f32` qua [CI 52466950033](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52466950033). Đã gộp từ `da12508d5` lên `92e277641` trên `int/d6`. Cây mã của commit gộp trùng ứng viên đã kiểm. [CI tích hợp 52492778823](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52492778823).

## E2 trên nhánh riêng

- Đối chiếu `pg_get_functiondef` trên hai DB PostgreSQL 17 chạy hết lịch sử của `origin/dev` tại `a6adbda78` và của nền tích hợp. Trong 12 hàm liên quan, `license_assignment_check_capacity` khác định nghĩa. Migration lấy bản nền tích hợp để giữ cách tính sức chứa tại ngày mở sổ. Chỉ mục `subscription_renewals_state_notice_base_date_idx` được PostgreSQL tự dựng lại.
- Lượt thử SQL trên DB cục bộ có `shared-demo-v5` giữ nguyên 19 gói, 9 thuê bao, 4 lô, 2 hồ sơ gia hạn và 60 yêu cầu. Ba yêu cầu có `OTHER` còn nguyên. Seed không có khuyến nghị ghost seat mang `K3`.
- `pg_dump --schema-only` trước và sau SQL dự thảo khác 21 dòng thêm, 41 dòng bỏ. Bốn enum giảm giá trị, hai CHECK cũ chỉ dùng cho mua một lần được bỏ, CHECK đang dùng được dựng lại, thuê bao bị cấm `OTHER` và chỉ mục kỳ gia hạn trở thành unique vô điều kiện. `prisma migrate diff` với schema Prisma dự thảo trả mã 0.
- Ca kiểm E2 nằm trong `retired-values-migration.integration-spec.ts`. VD-E3c nằm trong `subscription-priced-kind.spec.ts`. Bản đầu qua VD-E2b/c/d, VD-E3 và VD-E3b nhưng Prisma chỉ báo giao dịch đã bị hủy ở cả năm ca VD-E2. Dùng cách gửi một lượt SQL của migration `20261231001500_requests_drop_retired_enum_values` để giữ thông báo `P0001` từ lệnh kiểm đầu.
- MUT-E2c trên DB dùng riêng: bỏ nhóm sáu hàm có biến kiểu enum, hoặc chỉ bỏ `subscriptions_renewal_chain`, đều cho `cache lookup failed for type` khi kết nối cũ ghi lại. SQL đầy đủ cho phép ghi lại bốn loại bản ghi khi kết nối vẫn mở.
- Sau sửa, mười ca VD-E2 đến VD-E3b đều qua với `prisma migrate deploy`. Lượt unit theo các tệp thay đổi qua 940/940, gồm VD-E3c. Bốn bộ HTTP về schema enum, ví dụ OpenAPI, khai gói và thuê bao qua 85/85. OpenAPI còn 463 đường dẫn và 528 operation. Các vị trí bỏ enum và lý do bỏ đã ghi ở FE-HANDOFF.
- MUT-E2 và MUT-E2b trên DB riêng. Bỏ bước tạo lại `subscription_renewals_guard` giữ chữ `STALE` trong thân hàm. Bỏ `UNIQUE` cho phép hai hồ sơ cùng kỳ tồn tại. Bản đầy đủ có một hồ sơ và thân hàm không còn chữ đó.
- GAP-E2 · Ca replay migration liên kết hợp đồng từng chạy SQL lịch sử trên DB hiện tại. Sau E2, hàm lịch sử tham chiếu enum cũ và trả `22P02`. Chuyển ca kiểm chạy migration cũ hai lần sang DB dừng trước E2. Hai ca giữ liên kết và chuyển liên kết ở schema hiện tại tiếp tục kiểm qua HTTP và SQL.
- MUT-E3 · Trả `RECURRING` ở giá thuê bao của K4 làm VD-E3b đỏ. Trả `RECURRING` ở giá của dòng làm VD-E3c đỏ. Dùng `MONTHLY` thay kết quả `ONE_TIME` ở lượt đọc chu kỳ theo thuê bao làm VD-E3b đỏ. Ba lần đều phục hồi mã nguồn sau ca kiểm.
- Lượt kiểm theo 24 tệp integration qua 323 ca và đỏ hai ca trong lần đầu. Đã kiểm lại 25/25 trong hai tệp sau khi tách replay lịch sử như trên và đổi fixture kiểm khóa gắn máy sang lô K4 thật. Các ca nhập khóa theo mã thuê bao cũ, thu hồi quyền K4 chưa có khóa và gia hạn sau thay enum đã qua.
