**Mốc đối chiếu:** BE `4b4ccdc` trùng `origin/dev` cục bộ, Tool `HEAD 1f77ed3`, SPEC-5B bản 0.1, SPEC-5A bản 0.9.16. Ba reviewer chạy độc lập. Các nhận xét giữ nguyên quyết định D25-6 đến D25-11.

Quy ước đường dẫn bên dưới dùng `5B` và `5A` cho hai tệp SPEC, `U/` cho `src/modules/usage/`, `O/` cho `src/modules/optimization/`, `D/` cho `src/modules/devices/`, `L/` cho `src/modules/licensing/`, `T/` cho `ai_collector/` của Tool.

# 1. egm-design

### D-01 · Critical — Phép gộp cực đại có thể làm mất bằng chứng UNKNOWN

**Vị trí:** `5B:22–25,57–71,77,145` · `U/ai-usage/ai-usage.repo.ts:78–105`.

Hai lần gửi hợp lệ cho cùng ngày:

| Lần gửi | Tổng | OTHER A | OTHER B | R chưa biết email |
|---|---:|---:|---:|---:|
| 1 | 10 | 5 | 0 | 5 |
| 2 | 10 | 0 | 5 | 5 |
| Sau gộp MAX | 10 | 5 | 5 | 5 |

Theo §4, tổng các tài khoản vượt tổng ngày nên UNKNOWN bằng 0. Nhưng vẫn có 5 lượt của R chưa xác định. Lan có thể bị đề nghị thu hồi trái D25-8.

Ca tương tự xảy ra khi buổi sáng Tool cũ gửi 8 lượt, buổi chiều xác nhận thông báo mới rồi Tool mới gửi 8 lượt OTHER thuộc cửa sổ khác.

**Đề xuất:** Tách số thống kê giữ cực đại và bằng chứng phân bổ dùng cho MF-5. Phải biết các lượt được phân bổ có thuộc cùng phạm vi quan sát hay không. Không được suy ra toàn bộ lượt chưa rõ đã được nhận diện chỉ vì tổng các cực đại có email đủ lớn. Thêm VD đảo thứ tự nhận và đổi cửa sổ trong ngày.

### D-02 · Critical — Thứ tự OWN trước COLLEAGUE có thể vi phạm D25-11

**Vị trí:** `5B:19–21,77,148` · `prisma/migrations/20261231010600_licensing_in_place_plan_switch/migration.sql:94–120`.

Email công việc của Lan trùng định danh tài khoản công ty đang cấp cho Minh. Theo bảng phân nhóm, Lan nhận OWN trước khi kiểm COLLEAGUE. Minh mất ngày dùng, Lan được giữ seat sai.

Ngoài ra, ràng buộc chống trùng định danh chỉ áp dụng theo `COALESCE(subscription_id, plan_id)`. Hai thuê bao cùng ứng dụng có thể có hai chủ khác nhau cho cùng email.

**Đề xuất:** Xác định tập chủ quyền hợp lệ trước. Dùng email công việc dự phòng khi không có quyền cấp mâu thuẫn. Quy định rõ trường hợp nhiều chủ hợp lệ, không chọn bản ghi đầu tiên hoặc tự động cộng cho tất cả.

### D-03 · Critical — VD-6 dựa trên nghiệp vụ hiện chưa thực hiện được

**Vị trí:** `5B:24,80,108` · `prisma/migrations/20261231010600_licensing_in_place_plan_switch/migration.sql:29–53` · `L/provisioning/provisioning.policy.ts:130–143` · `L/public/account-identifier.policy.ts:7–10,87–95`.

Trigger cấm sửa cả `account_identifier` và `normalized_account_identifier` trên quyền đã cấp. Cấp lại quyền hôm nay cũng không thay đổi chủ tài khoản ngày cũ. Đường cấp quyền cá nhân trả phí còn từ chối Gmail như địa chỉ VD-6.

**Đề xuất:** Xác định nghiệp vụ hiệu chỉnh hồi tố trong licensing, nguồn dữ liệu, khoảng hiệu lực, quyền thực hiện và audit. Ghi rõ VD-6 đang phụ thuộc vào nghiệp vụ này. Không dùng SQL trực tiếp để dựng ca kiểm thử hoặc tự đổi kỳ vọng VD-6.

### D-04 · Critical — GET phiên có thể cấp quyền thu danh tính trước xác nhận

**Vị trí:** `5B:39–41,92,146` · `D/credential/session/credential-session.service.ts:31–47,106–122` · `D/notice/notice.repo.ts:73–87`.

Một trình tự có thể xảy ra:

1. GET đọc đăng ký đang `ACTIVE`.
2. Super Admin phát hành thông báo mới, xóa xác nhận và commit.
3. GET đọc cờ mới bằng truy vấn tiếp theo.
4. GET trả `accountIdentityAcknowledged=true` từ hai trạng thái khác thời điểm.

Tool đã đọc và truyền email trước khi POST bị chặn. Điều này vi phạm D25-9.

**Đề xuất:** GET phải đọc trạng thái và cờ trong cùng ảnh dữ liệu nhất quán. POST kiểm lại qua `DevicesApi.getIntakeContext` dưới khóa đăng ký. Chốt cả lần phát hành đầu tiên, tắt rồi bật lại và phát hành phiên bản tiếp tục bật cờ.

### D-05 · Critical — Gửi lại sau 403 có thể tiếp tục thu khi phải dừng

**Vị trí:** `5B:56,92,123,146` · `5A:235,256,314` · `T/be_uploader.py:333–375`.

VD-21 yêu cầu hỏi lại phiên rồi gửi bản không có `accounts`. Nếu phiên mới là `AWAITING_ACKNOWLEDGEMENT`, `COLLECTION_STOPPED`, đổi đăng ký hoặc thu hẹp cửa sổ, bỏ email vẫn chưa làm cho lô cũ hợp lệ.

**Đề xuất:** Chỉ thử lại đối với đúng mã `DEVICE.ACCOUNT_IDENTITY_NOT_ACKNOWLEDGED`, khi phiên mới `ACTIVE`, cùng ghi danh, còn đủ quyền và cửa sổ hợp lệ. Đổi mốc thì dựng lại theo 5A. Các 403 khác tiếp tục dừng. Giới hạn một lần thử lại và xác định hành vi với các lô còn lại.

### D-06 · Critical — Khóa Codex có thể nhập nhầm hai người chung workspace

**Vị trí:** `5B:54,86,90–95` · `T/codex_account_snapshots.py:74–87,108–110` · `T/reader.py:221–234`.

Mã hiện tại đọc `userId` cùng `workspaceRouting.chatgptAccountId`, trong đó mã workspace có thể vắng. Bộ đọc lịch sử cũng dùng cả `creator_user_id` và `creator_account_id`.

Nếu 5B chỉ băm mã tài khoản như dòng 90, hai người cùng workspace có thể bị gộp vào một `ref`, rồi dùng chung email.

**Đề xuất:** Bước 0 xác minh cả hai thành phần, gồm hai người cùng workspace và một người nhiều workspace. Khóa ánh xạ phải phân biệt người dùng. Thiếu thành phần hoặc ánh xạ mâu thuẫn thì giữ UNKNOWN. Lưu mốc đổi tài khoản để lần quét lại không tự gán sai các lượt sau đổi.

### D-07 · Required — Chưa xác định đầy đủ thời gian hiệu lực và loại quyền

**Vị trí:** `5B:19–24,77–80` · `L/assignment/usage-facts.repo.ts:19–73,122–150` · `L/public/licensing-usage.types.ts:4–20` · `prisma/models/licensing.prisma:35–60`.

Các trường hợp chưa được phân xử:

- Ngày D đúng `validUntil`.
- Quyền đã có `validFrom` nhưng chưa hoàn thành cấp.
- Chuyển gói tại chỗ đang chờ.
- Quyền lỗi, hủy hoặc tài khoản máy có người phụ trách.
- Nhân viên đổi email công việc sau ngày D.

Một tài khoản máy có thể làm người phụ trách nhận ngày dùng cá nhân. Email công việc hiện tại cũng có thể thay đổi kết luận lịch sử ngoài ý muốn.

**Đề xuất:** Ghi rõ khoảng `[validFrom, validUntil)`, vai trò của `grantedOn` và `usableOn`, loại quyền được xét, thời điểm lấy email công việc và giới hạn theo tổ chức, ứng dụng.

### D-08 · Required — Cùng ref có hai email khác nhau chưa có luật gộp

**Vị trí:** `5B:54,65–71,109–110` · `U/ai-usage/ai-usage.repo.ts:88–115`.

Hai POST đồng thời cùng `ref=R`, một bên gửi email Lan, bên kia gửi email Minh. Cả hai đều hợp lệ theo §3. §4 chỉ giải quyết `NULL → email` và `email → NULL`.

Nếu coder chọn email đến trước hoặc đến sau, kết luận giữ seat phụ thuộc lịch chạy transaction.

**Đề xuất:** Quy định xử lý xung đột sau chuẩn hóa, kết quả khi đảo thứ tự nhận, dữ liệu được giữ và cách xử lý đóng góp của R khi chưa thể xác định chủ. Xác định riêng cập nhật timestamp và thay đổi nội dung thực sự.

### D-09 · Required — Thứ tự khóa mới chưa bao trùm toàn bộ giao dịch

**Vị trí:** `5B:69–73` · `docs/rules/database-business.md:161–164` · `O/usage-rules/collector/usage-collector.listener.ts:35–43` · `O/usage-rules/usage-rules.repo.ts:21–43`.

Một lô Lan dùng tài khoản Minh, lô khác Minh dùng tài khoản Lan. Nếu phát listener riêng cho từng người theo thứ tự gặp, hai giao dịch có thể lấy khóa bằng chứng ngược nhau.

Listener hiện còn nhân chéo mọi `applicationIds` với mọi `employeeIds`. Với 7 ngày, 3 công cụ, 20 tài khoản khác nhau mỗi cặp, có thể phát sinh 1.263 khóa cho tối đa 423 cặp thực sự liên quan.

**Đề xuất:** Ghi rõ chuỗi khóa toàn giao dịch:

`registration FOR SHARE → tất cả ngày → tất cả dòng tài khoản → credential → toàn bộ khóa usage-evidence đã sắp xếp → lockMany khuyến nghị`

Phát một lần theo tập cặp `(applicationId, employeeId)` thực sự bị ảnh hưởng. Giữ khóa bằng chứng ngoài savepoint. Các facade đọc licensing và organization dùng cùng `tx`.

### D-10 · Required — Xét lại khi mất bằng chứng dương chưa được định nghĩa

**Vị trí:** `5B:24,68–73,77–79,108,116` · `O/usage-rules/usage-negation.service.ts:49–67,105–132`.

Lan có một lượt UNKNOWN khiến đề nghị G3 bị đóng. Hôm sau R có email OTHER, ngày dương biến mất. Listener hiện chỉ phủ định hoặc gắn cờ khuyến nghị còn mở. Nó không tạo lại đề nghị đã đóng.

Tương tự, sửa định danh quyền hoặc email công việc không phát sinh batch.

**Đề xuất:** Ghi rõ thời điểm đánh giá lại theo cả hai chiều, gồm chủ cũ và mới, trạng thái đã quyết định và thời điểm lượt tuần tạo đề nghị thay thế. Nếu phải phản ứng ngay với thay đổi ở module thấp, dùng extension point theo `ARCHITECTURE.md:51–58`.

### D-11 · Required — Ngày COLLEAGUE đang bị mô tả thành dùng tài khoản ngoài công ty

**Vị trí:** `5B:20,34,78–79,115,147–148`.

Lan chỉ dùng tài khoản công ty của Minh. §5 đưa ngày đó vào `otherAccountDates`, còn trưởng phòng nhận câu “dùng bằng tài khoản ngoài công ty”. Thông tin này sai về bản chất tài khoản.

Ngoài ra, một ngày máy 1 dùng OTHER, máy 2 dùng OWN chưa có quy định đếm sau khi hợp nhất.

**Đề xuất:** Tách ngày OTHER khỏi ngày dùng tài khoản đồng nghiệp khi tính số hiển thị cho trưởng phòng. Hợp nhất theo người, ứng dụng, ngày trước khi xác định ngày chỉ có tài khoản khác. Loại dòng 0 lượt và lọc từ `usableOn`.

### D-12 · Required — Giới hạn 20 tài khoản xung đột với yêu cầu gửi hết

**Vị trí:** `5B:54–55,65–71,144` · `src/infrastructure/http/request-body-limit.ts:5–11` · `T/be_uploader.py:335–371`.

Một ngày có 21 tài khoản hợp lệ. Cắt tài khoản thứ 21 làm phần dư thành UNKNOWN và có thể giữ seat sai. Chia lô theo ngày không giải quyết trường hợp này. Hai lần gửi 20 ref rời nhau cũng cho phép tích lũy 40 dòng trong DB.

**Đề xuất:** Chốt giao thức truyền đủ phần chia khi vượt 20, giới hạn tích lũy, điều kiện hoàn tất và hành vi khi thiếu một phần. Giữ cơ chế chia lô 413 sẵn có và kiểm kích thước tối đa của một ngày.

### D-13 · Required — Tương thích hai chiều và rollback chưa đủ

**Vị trí:** `5B:25,41,57,79,92,155` · `U/ai-usage/ai-usage.dto.ts:9–14` · `O/ghost-seat/ghost-seat-evidence.json.ts:54–83` · `T/collection_policy.py:705–726`.

| Tình huống | Rủi ro cần xử lý |
|---|---|
| Tool cũ → BE mới | Gửi lại tổng mà thiếu `accounts` không được xóa dòng con hoặc tự biến ngày đã phân bổ thành toàn UNKNOWN. |
| Tool mới → BE cũ | GET thiếu cờ phải được hiểu là `false`. DTO cũ từ chối `accounts`, kể cả mảng rỗng. |
| GET BE mới → POST BE cũ | Rollback giữa lượt có thể trả 422. Không được tự hạ cấp mọi lỗi validation thành gửi lại không email. |
| BE cũ đọc DB đã có snapshot mới | `strictObject` cũ có thể từ chối thuộc tính `otherAccountDays`, làm lỗi đọc khuyến nghị. |

**Đề xuất:** Bổ sung ma trận tương thích và thứ tự triển khai có giai đoạn đọc tương thích trước khi ghi dữ liệu mới. Cờ nhận diện phải thuộc trạng thái phiên và vé thu thập, thay đổi cờ phải vô hiệu hóa vé cũ.

**Phần chưa kiểm — egm-design:** Chưa chạy tranh chấp PostgreSQL, đo tải sáu tháng, thử nâng/hạ phiên bản hoặc xác minh định danh Codex trên máy thật. Các tình huống đồng thời là phản ví dụ suy ra từ mã và hợp đồng.

# 2. egm-codebase-details

### CB-01 · Critical — Facade licensing đã có một phần dữ liệu cần thiết nhưng không đủ để xác định chủ theo ngày

**Vị trí:** `5B:27,80` · `L/public/licensing-usage.api.ts:16–39` · `L/assignment/usage-facts.repo.ts:19–73,122–139`.

`findHoldersByAccountIdentifiers()` trả cả người từng giữ quyền, thiếu khoảng hiệu lực. `listAssignmentIntervals()` trả khoảng quyền, chuỗi seat và `usableOn`, nhưng thiếu định danh chuẩn hóa.

Ghép độc lập hai tập theo `employeeId` có thể lấy sai định danh của quyền khác.

**Đề xuất:** Mở rộng `LicensingUsageApi` và truy vấn interval để trả định danh gắn với đúng assignment. Dùng lại `normalizeAccountIdentifier` tại `L/public/account-identifier.policy.ts:29–31` và `OrganizationReadApi.getEmployees` tại `src/modules/organization/public/organization-read.api.ts:462–464` để đọc email công việc theo lô.

### CB-02 · Critical — Đường đọc UsageEvidence hiện loại máy của đồng nghiệp trước khi có thể phân nhóm

**Vị trí:** `5B:73,77,107,116` · `U/usage-evidence/usage-evidence.service.ts:124–133` · `U/usage-evidence/usage-evidence.repo.ts:188–234` · `O/usage-rules/usage-rules-seat.service.ts:111–123`.

Lượt tuần hỏi `employeeIds=[Minh]`. Service lấy danh sách đăng ký rồi lọc theo người giữ máy được hỏi. Máy Lan bị loại trước khi đọc số liệu.

Chỉ bổ sung Minh vào listener sẽ không sửa được lần đọc này.

**Đề xuất:** Đọc cả những dòng có định danh ứng viên của Minh trên các đăng ký hợp lệ trong tổ chức. Giữ điều kiện ứng dụng, `asOf`, `COVERED/PARTIAL` và lượt dương. Chỉ trả nhân viên thuộc yêu cầu. Tránh quét toàn bộ bảng tài khoản cho từng seat khi chạy tuần.

### CB-03 · Critical — `appeared=false` làm mất dữ liệu giải thích của VD-2

**Vị trí:** `5B:77–79,104,115` · `U/usage-evidence/usage-evidence.service.ts:149–175` · `O/usage-rules/usage-assessment.policy.ts:109–125,175–189,199–223`.

Service hiện lọc bỏ nhân viên không `appeared`. Người chỉ có OTHER sẽ mất `otherAccountDates` trước khi tới optimization.

Đặt `appeared=true` để giữ dòng có thể thay đổi phân loại `NEVER_ACTIVE`, cổng danh tính chưa khớp và độ tin cậy.

**Đề xuất:** Giữ dòng có dữ liệu giải thích dù `appeared=false`. Tách độc lập `activeDates`, `appeared`, `inCollector`, `otherAccountDates`. Dùng lại `distinctSorted` tại `U/usage-evidence/usage-evidence.policy.ts:76–79` và `daysOfChain` tại `O/usage-rules/usage-assessment.policy.ts:242–244`.

### CB-04 · Required — Cơ chế phát hành thông báo hiện có khác mô tả §2

**Vị trí:** `5B:39–41,113`.

| Tệp:dòng | Sai lệch hoặc phần phải bổ sung |
|---|---|
| `D/notice/notice.policy.ts:11–15` | Luật hiện tại bỏ qua `current=null`, chỉ xét chuyển từ tắt sang bật. |
| `D/notice/notice.service.ts:44–74` | Phát hành có khóa đánh số, reset có điều kiện, audit liệt kê trường tường minh. |
| `D/notice/notice.repo.ts:73–87` | Chỉ reset đăng ký đang mở. |
| `D/credential/session/credential-session.policy.ts:25–35` | Máy đã dừng vẫn `COLLECTION_STOPPED`. |
| `D/credential/credential.repo.ts:352–360` | Hiện chỉ đọc `includesToolStatus`. |
| `D/credential/session/device-session.controller.ts:39–48` | GET tự dựng response, thêm trường vào service chưa đủ. |
| `D/credential/session/credential-session.dto.ts:9–24` | Schema response nghiêm ngặt chưa có cờ mới. |
| `D/public/devices.types.ts:44` | `DeviceIntakeContext` mới có cờ trạng thái Tool. |

**Đề xuất:** Bổ sung đầy đủ model, migration, notice input/output, mapper, audit, session và intake. Dùng giá trị mặc định `false` cho phiên bản cũ vì trigger append-only tại `prisma/migrations/20261107000000_devices_registry_and_acknowledgement/migration.sql:192–194` cấm cập nhật lịch sử.

### CB-05 · Required — Ghi tài khoản từ thân request gốc có thể ghi cả dữ liệu bị từ chối

**Vị trí:** `5B:55–59,69–70` · `U/ai-usage/ai-usage-day.policy.ts:69–96` · `U/ai-usage/ai-usage-batch.service.ts:79–89,120–145`.

`evaluateDays()` loại riêng công cụ ngoài allowlist. Ngày sai coverage bị từ chối toàn bộ. `AcceptedUsageRow` hiện không mang phần tài khoản.

Nếu coder duyệt lại `input.days` để ghi bảng con, một công cụ bị loại vẫn có thể ghi email vào dòng cha tồn tại từ lần gửi trước.

**Đề xuất:** Mang phần phân bổ qua đúng `verdict.rows`. Chỉ ghi dòng con của công cụ được nhận trong lần này. Giữ nguyên kiểm cửa sổ, allowlist, coverage và việc ghi nhận công cụ ngoài danh sách.

### CB-06 · Required — `ACCEPTED` và listener hiện chỉ biết thay đổi của dòng cha

**Vị trí:** `5B:68–73,109–110,116` · `U/ai-usage/ai-usage.repo.ts:103–115` · `U/ai-usage/ai-usage-batch.service.ts:81–117,170–177`.

`upsertDays()` trả tập khóa `tool|date` khi số hoặc coverage thay đổi. Chỉ tăng `generated_at` không nằm trong tập này.

Gửi bổ sung email cho R, giữ nguyên tổng, sẽ không đi tới `recordAccepted` hoặc listener nếu chỉ tái sử dụng kết quả hiện tại.

**Đề xuất:** Hợp tập khóa thực sự đổi của cha và con trước `resultsOf`, `recordAccepted`, `emitCollectorUsage`. Quy định `generated_at`, `received_at`, coverage và `content_hash` khi chỉ tài khoản thay đổi. Xác định người bị ảnh hưởng từ dữ liệu sau gộp, kể cả số gửi lại thấp hơn số đang giữ.

### CB-07 · Required — Mã 403 mới chưa có đường xử lý tương ứng

**Vị trí:** `5B:56,112,123` · `U/intake-gate/intake-gate.policy.ts:3–18` · `U/ai-usage/ai-usage-batch.service.ts:27–35,68–80`.

`gateErrorOf()` mặc định trả lỗi `DeviceToolStatusNotAcknowledgedError`. Thêm một giá trị mới vào `GateReason` mà không sửa nhánh này sẽ trả sai mã.

Cơ chế hiện tại còn commit `intake_rejections` trước khi báo lỗi cổng, trong khi §3 yêu cầu không ghi gì.

**Đề xuất:** Chốt thứ tự trạng thái máy, mốc 409, cờ tài khoản và trường hợp `accounts: []`. Với mã mới, xác định rõ không ghi dữ liệu nghiệp vụ hay không ghi bất kỳ dòng nào. Đồng bộ error, HTTP mapper, OpenAPI và enum DB nếu chọn lưu từ chối.

### CB-08 · Required — Thiếu hợp đồng GET và phạm vi xem theo đăng ký

**Vị trí:** `5B:29–35,114,154` · `U/ai-usage/ai-usage.controller.ts:97–145` · `U/ai-usage/ai-usage-query.service.ts:10–20,53–79` · `U/ai-usage/ai-usage.dto.ts:74–106`.

BE đã có hai đường đọc với hành vi khác nhau:

| API | Hành vi hiện tại cần bảo toàn |
|---|---|
| `/devices/{id}/usage` | IT đọc đăng ký thuộc phạm vi. Ngoài phạm vi trả trang rỗng. |
| `/me/devices/{id}/usage` | Chỉ đọc đăng ký chính mình từng giữ. Chưa từng giữ trả 404. |

`U/usage-overview/usage-overview-scope.service.ts:19–23,78–93` còn cho IT thay thế đọc phòng không có IT khả dụng.

**Đề xuất:** Chốt schema `accounts`, phần dư không có ref, trường `active`, thứ tự và dữ liệu bị cấm. Lọc đăng ký trước khi đọc tài khoản. Giữ phân trang theo dòng cha và `RepeatableRead` tại `U/ai-usage/ai-usage.repo.ts:118–134`. Không nối làm nhân số dòng hoặc lộ tài khoản người giữ trước.

### CB-09 · Required — Các nơi đọc `ai_usage_days` ngoài MF-5 chưa được xử lý trong SPEC

**Vị trí:** `5B:25,77–80,154`.

| Nơi đọc | Hệ quả và đề xuất |
|---|---|
| `U/ai-usage/ai-usage.repo.ts:118–134` | Trang số liệu máy đang đọc tổng. Xác định rõ nghĩa `active` và bổ sung chi tiết có kiểm quyền. |
| `U/usage-evidence/usage-evidence.repo.ts:188–234` | Đọc đăng ký, ngày dương và coverage. Đổi phép quy ngày cho chủ tài khoản, giữ coverage độc lập. |
| `U/usage-overview/usage-overview.repo.ts:110–121,133–138,226` | Tổng hợp theo phòng của người giữ máy và `responses > 0`. Có thể vẫn báo Lan hoạt động trong VD-2. |
| `U/usage-overview/usage-employee.repo.ts:148–164` | Cộng lượt và token theo đăng ký, xác định ngày hoạt động từ tổng. Không tự chuyển toàn bộ số sang Minh. |
| `U/usage-setup/usage-setup.repo.ts:10–18` | Chỉ kiểm tồn tại dữ liệu cho onboarding. Nên tiếp tục dùng dòng cha. |
| `U/collector-retention/collector-retention.repo.ts:23–26` | Xóa theo ngày nghiệp vụ bằng `FOR UPDATE SKIP LOCKED`. Dùng CASCADE và kiểm số lượng audit. |

`U/usage-overview/usage-employee-view.service.ts:67–74,134–146,273–289` còn dựng `activeDays`, `updatedAt`, lượt và token cho màn nhân viên.

**Đề xuất:** Chốt riêng ý nghĩa của `/usage-overview`, `/employees/{id}/usage-software` và `/employees/{id}/usage-software/{applicationId}`. Nếu giữ số đo vật lý trên máy, ghi nhãn tương ứng. Nếu quy theo tài khoản, dùng chung luật phân nhóm và giữ giới hạn xem dữ liệu liên phòng.

### CB-10 · Required — Các consumer của UsageEvidence cần được kiểm đồng bộ

**Vị trí:** `5B:77–79` · `U/public/usage-evidence.types.ts:20–57`.

| Consumer | Hành vi cần kiểm |
|---|---|
| `O/usage-rules/usage-rules-context.service.ts:78–94` | Bằng chứng ban đầu toàn ứng dụng. |
| `O/usage-rules/usage-rules-seat.service.ts:111–123,138–155` | Đọc lại riêng từng người sau khóa. |
| `O/usage-rules/usage-negation.service.ts:82,162–173` | Phủ định từ import hãng và collector, đọc đúng `tx` và chuỗi seat. |
| `O/usage-rules/usage-assessment.policy.ts:175–223` | Hợp ngày, `appeared`, `inCollector`, lọc theo `usableOn`. |
| `O/usage-rules/confidence.policy.ts:82,105` | Ngày OTHER không được tự hạ độ tin cậy qua `inCollector`. |
| `src/modules/dashboards/it-admin/it-admin-dashboard-facts.service.ts:52` | Chỉ gọi `openFindingCount()`, không cần đưa dữ liệu tài khoản vào dashboard. |

**Đề xuất:** Bổ sung `otherAccountDates` với quy ước rõ cho cả nguồn vendor, collector và fixture hiện tại. Kiểm kết quả khi đọc một người và đọc cả tập người phải nhất quán.

### CB-11 · Required — Snapshot mới chưa đi hết đường đọc và ghi

**Vị trí:** `5B:79,115,135`.

| Tệp:dòng | Việc cần sửa |
|---|---|
| `O/ghost-seat/ghost-seat-evidence.json.ts:54–83,90–96` | Schema `strictObject`, thêm trường tùy chọn có kiểm số nguyên không âm. |
| `O/ghost-seat/ghost-seat.repo.ts:79,169` | Đọc/ghi qua codec chung. |
| `O/usage-rules/usage-evidence-snapshot.policy.ts:38–44,51–74` | Dựng số ngày và nhãn theo đúng nhân viên, chuỗi seat. |
| `O/ghost-seat/ghost-seat-state.policy.ts:155–175` | `headEvidenceOf` chọn trường tường minh, hiện sẽ bỏ số ngày mới. |
| `O/board/board.mapper.ts:23–30,56–63` | Nhãn xuất hiện cả ngoài object evidence. |
| `O/decision/decision-queue.service.ts:103` | Hàng đợi trưởng phòng cũng đọc bằng chứng rút gọn. |
| `O/board/board.dto.ts:154–165`, `O/decision/decision.dto.ts:73–75` | Mô tả response hiện chưa có trường mới. |

Trigger tại `prisma/migrations/20261109200700_optimization_ghost_seat_usage_rules/migration.sql:33–43` giới hạn sửa bằng chứng đã lưu.

**Đề xuất:** Quy định trường vắng trên bản cũ, giá trị 0 trên bản mới, điều kiện gắn nhãn, trường hợp MONITOR nâng hạng. Không sửa hồi tố snapshot đã chốt chỉ vì phép phân nhóm lúc đọc thay đổi.

### CB-12 · Required — Seed và thông báo hiện cam kết không gửi email

**Vị trí:** `5B:39,93,153–155` · `src/cli/seed/fixture/shared-demo-v5/devices.ts:120–131` · `5A:262,269`.

Fixture có câu “email không gửi lên hệ thống”. Hướng dẫn T3 và HTML cũng cam kết như vậy. Chỉ bật cờ mới khiến nội dung xin xác nhận trái hành vi thật.

`src/cli/seed/steps/devices.steps.ts:167–183` trả `conflict` nếu thông báo hiện tại khác fixture. Nó chỉ tự phát hành khi GET trả 404.

**Đề xuất:** Sửa cả nội dung, `demo-fixture.types.ts:630`, `shared-demo-v5-notices.spec.ts:7–14`, màn ghi danh và hướng dẫn Tool. Có đường riêng cho DB demo đã tồn tại và DB sạch. Phát hành phiên bản mới thay cho sửa bản lịch sử.

### CB-13 · Required — §10.1 có thể kết luận một phần ngay từ seed

**Vị trí:** `5B:99–104,153,159`.

| Bằng chứng | Kết quả đối chiếu |
|---|---|
| `src/cli/seed/fixture/shared-demo-v5/usage.ts:15–27,42–43,141–169` | ChatGPT có Members và Tokens Leaderboard, bốn cửa sổ. Claude Team chưa có báo cáo mẫu. |
| `src/cli/seed/steps/vendor-files.ts:314–320` | Leaderboard có `activityAmount`, `POSITIVE_AND_NEGATIVE`. |
| `U/vendor-source/vendor-source.policy.ts:35,117,125–133` | `ACTIVE_IN_WINDOW` có thể kết luận âm khi đủ điều kiện. |
| `O/usage-rules/usage-rules-seat.service.ts:145–148` | K1 loại `ACTIVE_IN_WINDOW` khỏi nguồn kết luận âm. |
| `test/integration/optimization/ghost-seat-active-window.integration-spec.ts:63,121–146` | Đã có ca kiểm G3 và G4 từ báo cáo cửa sổ. |

**Đề xuất:** Dùng ChatGPT Business K2, ứng viên `NV-FIN1` giữ `SV-LT-009` theo `shared-demo-v5/seats.ts:31`, `devices.ts:68–74`. Hiện `src/cli/seed/steps/collector-history.policy.ts:35–36` ép CODEX của máy này thành `NOT_OBSERVABLE` với số 0. Dựng dữ liệu OTHER dương trên các ngày phù hợp và kiểm G4 thực tế.

Giữ nguyên kỳ vọng số lượng trong `test/integration/installation/seed-rerun.integration-spec.ts:130–140,370`. Khả năng Tokens của hãng bao gồm Chat vẫn chưa được xác minh theo `usage.ts:159`.

### CB-14 · Required — OpenAPI và fixture hợp đồng bị bỏ sót

**Vị trí:** `5B:39–56,114,150–155` · `openapi.json:71197,71427,79598,85711,85984,86185`.

Các thay đổi chạm tạo/đọc thông báo, GET phiên, POST batch, hai GET usage, chi tiết khuyến nghị và hàng đợi. `test/support/openapi-example-route-codes-devices.ts:66–69` hiện chưa có mã 403 mới.

**Đề xuất:** Liệt kê cụ thể DTO, controller, mapper, error, ví dụ OpenAPI và bước sinh lại `openapi.json`. Cập nhật harness thông báo tại `test/support/devices-harness.ts:266`, `devices-harness.types.ts:51`, `vendor-usage-harness.ts:235–250`. Mô tả các điều kiện chéo trường theo `docs/rules/api-contract.md:239–250`.

### CB-15 · Required — Checkpoint T2 ngăn bổ sung email ngày đã hoàn tất

**Vị trí:** `5B:86,92,109,120,123` · `5A:226–234` · `T/be_uploader.py:513–523,585–598`.

Ngày cũ đã `ACCEPTED` hoặc `UNCHANGED` có thể được đưa vào `done` dù tài khoản còn `email=null`. Hôm sau Tool biết email nhưng bỏ qua ngày đó.

VD-7 có thể qua bằng cách POST trực tiếp trong test BE, còn Tool thực tế không phát sinh lần gửi bổ sung.

**Đề xuất:** Theo dõi riêng tình trạng thiếu nhận diện, cho phép gửi bổ sung đúng cặp công cụ/ngày trong cửa sổ 14 ngày và sau mốc xác nhận. Không đưa email vào checkpoint. Kiểm cả lần gửi dự phòng không có `accounts`.

### CB-16 · Required — Khóa ghép Claude hiện không tương thích

**Vị trí:** `5B:87,90,121` · `T/adapters.py:304–306` · `T/claude_usage.py:182–200`.

Log dùng `digest(provider, requestId)`. Sổ Claude dùng `digest('claude-otel-request', request_id)`. Hai giá trị khác nhau dù request ID gốc giống nhau. Sổ còn có nhánh tạo khóa thay thế khi thiếu request ID.

**Đề xuất:** Dùng chung cách tạo khóa tại thời điểm còn đọc được mã gốc trong bộ nhớ. Không lưu mã thô. Bỏ bản cách ly, trùng hoặc ghép nhiều nghĩa. Tính token từ chính tập lượt đã khử trùng và loại workflow theo `T/be_batch.py:59–74`.

### CB-17 · Required — Antigravity và Codex đã có luồng xử lý cần phân biệt

**Vị trí:** `5B:86–92`.

- `T/validation.py:421–433,798,852` đã gom nhóm creator Codex và đưa bản sao mâu thuẫn về chưa rõ. `T/report.py:427–436` xuất nhóm này vào báo cáo.
- `T/agy_invocation.py:242–264` có sổ trước/sau invocation. `T/agy_account_usage.py:325–362` kết hợp cả sổ cũ và sổ invocation, có thể cho kết quả quan sát hỗn hợp.
- `T/be_batch.py:10–19` chỉ nhận Antigravity từ `agy-cli`.
- `T/contract.py:141–143` đã có `digest()` trả SHA-256 hex.

**Đề xuất:** Dùng lại các hàm và luồng đã có. Ghi rõ creator group chỉ là đầu mối nhận diện, không tự biến thành email chắc chắn. Antigravity chỉ dùng bằng chứng đạt điều kiện invocation của §6, không lấy toàn bộ kết quả tổng hợp hỗn hợp.

### CB-18 · Required — Xuất dữ liệu có thể làm lộ email qua stdout và báo cáo

**Vị trí:** `5B:14,33–35,92–93` · `T/be_uploader.py:566–569` · `T/__main__.py:206,324–329`.

`be-upload --dry-run` đưa thân `usage_batch` vào kết quả rồi in JSON ra stdout. Thêm `accounts` vào `days` làm email đi theo, có thể bị lưu trong log lệnh.

`T/report_html.py:189,1549,1941` còn mô tả danh tính lịch sử là unknown.

**Đề xuất:** Định nghĩa riêng phạm vi xem trước tại máy, HTML sau biên nhận, stdout, log lỗi và dữ liệu hỗ trợ kỹ thuật. Che email ở các đường không cần hiển thị. Không chuyển email, `normalized_email` hoặc ref vào audit nghiệp vụ, log hay snapshot khuyến nghị.

### CB-19 · Optional — Retention đúng ở dòng cha nhưng chưa đủ để khẳng định mọi bản sao đều bị xóa

**Vị trí:** `5B:63–67,117` · `prisma/models/usage.prisma:91–109` · `prisma/migrations/20261107000300_usage_ai_intake/migration.sql:122`.

Khóa duy nhất của cha đã tồn tại, có thể dùng cho CASCADE. Tuy nhiên FK ba cột không bảo đảm `organization_id` trên con bằng tổ chức của cha.

`U/collector-retention/collector-retention.service.ts:26–50` đếm dòng cha. `scripts/ops/seed.sh:153–158` tạo bản dump DB và `scripts/ops/postgres-backup-retention.sh:3–8` giữ backup theo chính sách riêng.

**Đề xuất:** Lấy tổ chức trực tiếp từ cha hoặc ràng buộc nhất quán. Xác định phạm vi cam kết xóa sáu tháng, gồm DB hoạt động, dữ liệu cục bộ và bản sao lưu. Giữ cách đếm audit hiện tại nếu không có yêu cầu đếm dòng con.

### CB-20 · Optional — KPI-5 không trực tiếp đọc tài khoản

**Vị trí:** `5B:77–79,154` · `O/board/board-kpi.service.ts:25–37` · `O/ghost-seat/ghost-seat.repo.ts:421–426`.

`madeBetween()` chỉ chọn `group`, `tier`, `state`, `closeReason`. KPI-5 thay đổi gián tiếp khi khuyến nghị bị phủ định hoặc thay đổi trạng thái.

**Đề xuất:** Giữ công thức KPI-5, thêm hồi quy từ VD-14 tới trạng thái và số đếm. Không bổ sung quyền xem dữ liệu tài khoản cho Super Admin qua KPI.

**Phần chưa kiểm — egm-codebase-details:** Chưa chạy migration, seed, integration, HTTP hoặc sinh OpenAPI. Không tìm thấy route xuất CSV/XLSX riêng cho usage hay ghost seat trong BE hiện tại. Chưa kiểm xuất dữ liệu từ FE, hệ thống ngoài repo, backup thực tế và thay đổi Tool chưa commit.

# 3. egm-implementation-readiness

### IR-01 · Critical — VD-2 không xác định chính xác kết quả cần kiểm

**Vị trí:** `5B:99–106,129–130` · `O/usage-rules/usage-assessment.policy.ts:102–125` · `O/usage-rules/usage-rules-seat.service.ts:238–259`.

“Sinh G3/G4 như khi không có Tool” cho phép hai kết quả khác nhau. Nếu nhân viên chưa từng xuất hiện và nếu từng hoạt động rồi ngừng, kết quả khác nhau. POST collector cũng không tự tạo đề nghị mới.

**Đề xuất:** Tách thành các VD cụ thể.

| Ca | Dữ kiện cần khóa | Kết quả cần kiểm |
|---|---|---|
| VD-2a | Chưa từng xuất hiện, nguồn âm đủ điều kiện, chỉ OTHER | Sau lượt quét tạo G3, đúng tier và số ngày giải thích. |
| VD-2b | Có hoạt động hãng cũ, đủ ngày không hoạt động | Sau lượt quét tạo G4, đúng `lastActiveDate`, `inactiveDays`, tier. |
| VD-2c | Chỉ collector OTHER, không có nguồn âm | Không tạo G3/G4. |
| VD-2d | Nguồn âm đã cũ hoặc thiếu coverage | Không tạo đề nghị dựa trên sự im lặng của collector. |

Khóa ngày chạy, múi giờ, `usableOn`, grace, ngưỡng, khoảng báo cáo và các điều kiện miễn trừ. MUT-1 phải đỏ trên cả `activeDates` lẫn kết quả khuyến nghị.

### IR-02 · Critical — MUT-4 chưa có VD và dễ bị nhánh email công việc che lỗi

**Vị trí:** `5B:19–20,99,132` · `L/assignment/usage-facts.repo.ts:28–45,130–139`.

Nếu kiểm quyền đã hết hạn bằng chính `lan@congty.vn` và đó cũng là email công việc Lan, nhánh dự phòng OWN vẫn đúng dù coder bỏ kiểm hiệu lực.

**Đề xuất:** Dùng email công ty khác email công việc, cấp mã VD riêng và kiểm ngày trước `validFrom`, đúng `validFrom`, trước `validUntil`, đúng `validUntil`, chuyển chủ, chuyển gói chờ và nhiều chủ. Kiểm cả chủ cũ lẫn mới.

### IR-03 · Critical — VD-10, VD-11 và VD-21 chưa thử cửa sổ tranh chấp quyền thu

**Vị trí:** `5B:39–41,56,112–113,123,134,137` · `D/notice/notice.repo.ts:73–87` · `T/collection_policy.py:107–115,703–728`.

MUT-6 chỉ cần kiểm cờ ngoài transaction là có thể qua VD-10. MUT-9 cũng có thể qua nếu Tool vẫn đọc danh tính và ghi SQLite nhưng bỏ trường trước POST.

**Đề xuất:** Thêm các ca:

- GET đang đọc thì phát hành thông báo.
- Đã lấy vé `true`, sau đó tắt cờ hoặc yêu cầu xác nhận lại.
- Đang gửi hai lô, quyền bị thu giữa hai lô.
- GET thiếu trường, trả sai kiểu, lỗi mạng hoặc khác `epoch`.
- 403 mới rồi GET trả `AWAITING_ACKNOWLEDGEMENT` hoặc `COLLECTION_STOPPED`.

Kiểm cả số lần mở nguồn nhận diện, ghi bảng ánh xạ, POST, HTML và checkpoint. Thêm MUT bỏ kiểm vé trước lần đọc hoặc lần gửi thứ hai.

### IR-04 · Required — VD-1 chưa phân biệt lượt chưa có email với lượt không gắn ref

**Vị trí:** `5B:22,55,71,103,120`.

Tổng 13, email đã biết 10, một ref `email=null` có 2 lượt. Coder có thể tính UNKNOWN thành 3 hoặc cộng thêm 2 lần nữa thành 5.

**Đề xuất:** Ghi ví dụ cụ thể cho một lần quan sát nhất quán:

- Có email 10.
- Có ref chưa biết email 2.
- Không có ref 1.
- UNKNOWN tổng cộng 3.

Thêm ca số token dương nhưng 0 lượt, tổng cực đại vượt ngày có cả dòng null và phần dư từ nhiều máy. Tách kiểm phần dư khỏi luật xử lý xung đột D-01.

### IR-05 · Required — VD-7, VD-8 và MUT-5 chưa kiểm đủ tính chất phép gộp

**Vị trí:** `5B:68–71,109–110,133` · `test/integration/usage/usage-intake-merge.integration-spec.ts:80,216,317`.

VD-8 chỉ kiểm 10 rồi 6. Coder có thể lấy đúng MAX lượt nhưng ghi đè token, coverage hoặc email theo thứ tự đến mà vẫn qua.

**Đề xuất:** Bổ sung bảng kết quả sau từng POST cho những ca sau.

| Ca | Điều kiện phải kiểm |
|---|---|
| `(10,500)` rồi `(6,700)` và đảo ngược | Giữ `(10,700)`, xác định coverage và hash. |
| Tổng giữ nguyên, null thành email | `ACCEPTED`, đúng một dòng con, có listener. |
| Gửi lại cùng nội dung, giờ dựng mới | `UNCHANGED`, timestamp đúng luật. |
| Email có sẵn rồi null | Không xóa email. |
| Cùng ref, hai email khác nhau | Kết quả theo luật xung đột đã chốt, độc lập thứ tự. |
| Thiếu trường, `[]`, `null` | Mỗi dạng có hành vi rõ và kiểm dữ liệu cũ. |
| Hai transaction cùng ngày | Không mất cập nhật, không tạo dòng trùng, không deadlock. |

Thêm MUT riêng cho MAX token, bỏ cập nhật email khi tổng không đổi và phát listener dựa riêng vào dòng cha.

### IR-06 · Required — VD-9 mức U không chứng minh “không ghi”

**Vị trí:** `5B:49–56,111` · `U/ai-usage/ai-usage.dto.ts:9–41` · `docs/rules/api-contract.md:239–250`.

Kiểm schema bằng unit test chỉ chứng minh parser từ chối. Không chứng minh endpoint trả đúng 422 hoặc DB không phát sinh dữ liệu.

**Đề xuất:** Giữ U và thêm HTTP + integration với DB thật. Bao gồm:

- 20 và 21 mục.
- Ref 63, 64, 65 ký tự, ngoài hex, trùng khác hoa thường.
- Email sai định dạng, quá dài, chuỗi rỗng, ký tự ẩn và null.
- Số âm, số lẻ, vượt giới hạn và tổng token vượt riêng.
- `NOT_OBSERVABLE` có tài khoản.
- Một ngày sai trong request nhiều ngày.
- Trường lạ trong object tài khoản.

Kiểm dòng cha, con, `last_accepted_at`, rejection và listener theo đúng hành vi đã chốt.

### IR-07 · Required — VD-14 và MUT-8 chưa xác định kết quả quan sát được

**Vị trí:** `5B:73,116,136` · `O/usage-rules/usage-negation.service.ts:49–67,162–173` · `O/usage-rules/usage-assessment.policy.ts:246–263`.

“Xét lại ngay” có thể được kiểm bằng spy thấy hàm được gọi mà Minh vẫn giữ nguyên đề nghị vì đường đọc bỏ máy Lan.

**Đề xuất:** Dựng G3 đang mở của Minh. Gửi trước tổng của máy Lan, sau đó bổ sung tài khoản Minh với cùng tổng và coverage. Kiểm ngay sau commit:

- Kết quả ngày `ACCEPTED`.
- Minh có đúng ngày dùng và đề nghị đóng với `NEGATED`.
- Lan không nhận ngày dùng đó.
- Gửi trùng trả `UNCHANGED`.
- Trường hợp `RECLAIM_DECIDED` có hoạt động sau quyết định chỉ gắn cờ.
- Ngày trước `usableOn` hoặc không muộn hơn `lastActiveDate` không phủ định sai.

### IR-08 · Required — Chưa có VD cho khóa ngược và lỗi savepoint

**Vị trí:** `5B:69–73,116` · `test/integration/optimization/ghost-seat-collector-races.integration-spec.ts:221,279,349,446,496`.

Các kiểm thử 5A đã có cơ chế điều phối hai giao dịch. 5B làm tăng tập người cần khóa nhưng không thêm VD tương ứng.

**Đề xuất:** Mở rộng bộ kiểm thử hiện tại với hai máy dùng chéo tài khoản, hai ứng dụng trong một lô, lô chỉ thay đổi tài khoản chạy cùng lượt tuần, lỗi listener trong savepoint và timeout khóa.

Thêm MUT chuyển khóa vào savepoint, phát từng người trước khi gom toàn tập, bỏ đọc lại sau khóa và bỏ khóa của người nhận COLLEAGUE.

### IR-09 · Required — VD-16 không bắt lỗi đếm trùng

**Vị trí:** `5B:77–79,118` · `U/usage-evidence/usage-evidence.policy.ts:76–79`.

Hai máy có hai ngày khác nhau vẫn cho kết quả 2 ngay cả khi coder không khử trùng.

**Đề xuất:** Thêm các VD cùng ngày:

- Hai máy đều OWN.
- Máy thứ nhất OTHER, máy thứ hai OWN.
- Máy thứ nhất UNKNOWN, máy thứ hai có COLLEAGUE.
- Minh dùng trên máy mình và được tính thêm từ máy Lan.
- Một ngày có cả OTHER và COLLEAGUE.
- Các ngày trước `usableOn`, sau `asOf`.

Bổ sung MUT bỏ `distinctSorted`, đếm trước khi hợp máy và cộng ngày nhận từ đồng nghiệp hai lần.

### IR-10 · Required — VD-12, VD-13 và MUT-7 chưa kiểm đủ quyền riêng tư

**Vị trí:** `5B:29–35,114–115,135` · `O/ghost-seat/ghost-seat-state.policy.ts:155–175` · `O/decision/decision-queue.service.ts:103`.

Tìm ký tự `@` không phát hiện rò ref, lượt, token, dữ liệu lồng hoặc định danh đã mã hóa. Nó còn có thể báo lỗi giả nếu trường hợp lệ khác chứa ký tự này.

**Đề xuất:** Kiểm danh sách trường được phép ở từng response, gồm chi tiết khuyến nghị, hàng đợi, danh sách, GET IT và GET cá nhân. Kiểm giá trị thực của số ngày. Thêm máy đổi người giữ, IT thay thế, người có nhiều vai và Minh là chủ tài khoản nhưng chưa giữ máy Lan.

MUT phải bao gồm lộ `normalizedEmail`, `ref`, `totalTokens`, `responses`, bỏ lọc `registrationId` và trả nguyên snapshot cho trưởng phòng.

### IR-11 · Required — VD-18 và VD-20 chưa kiểm được ánh xạ Codex bền qua nhiều lần chạy

**Vị trí:** `5B:86,90–95,120,122,124` · `T/reader.py:221–234` · `T/codex_account_snapshots.py:74–110`.

Hai phiên của hai tài khoản chưa đủ để kiểm trường hợp chung workspace hoặc đổi tài khoản giữa phiên. Một lần chạy đúng vẫn có thể gán lại sai lịch sử sau khi khởi động lại.

**Đề xuất:** Ghi rõ đầu vào của `digest`, phiên bản lược đồ, cách chuẩn hóa, hành vi khi thiếu mã và phạm vi bảng ánh xạ theo ghi danh. Kiểm quét lại, khởi động lại, đổi tài khoản giữa phiên, cùng session xuất hiện ở hai kho và hai người cùng workspace.

VD-22 phải kiểm cả đổi người giữ, ghi danh lại, gỡ bị gián đoạn và dữ liệu phụ còn sót.

### IR-12 · Required — Claude thiếu kiểm thử xuyên hai parser, Antigravity chưa có VD hoặc MUT

**Vị trí:** `5B:87–88,121,127–137,147` · `T/claude_usage.py:182–200,291–312` · `T/agy_account_usage.py:325–362`.

VD-19 có thể dùng fixture đã ghép sẵn nên không bắt lỗi hai cách băm khác nhau. Antigravity thuộc phạm vi D25-10 nhưng toàn bộ bảng VD chưa có ca kiểm riêng.

**Đề xuất:** Thêm tối thiểu:

| Mã đề xuất | Ca kiểm |
|---|---|
| VD-24 | Claude cùng request ID đi qua hai parser thực, khớp đúng lượt và token. |
| VD-25 | Claude thiếu request ID, sổ tắt, bản trùng, bản bị cách ly hoặc workflow. |
| VD-26 | Antigravity trước/sau cùng email, đúng invocation, đúng nguồn CLI. |
| VD-27 | Antigravity email lệch, thiếu một phía, invocation chồng nhau hoặc chỉ có dữ liệu polling cũ. |

Thêm MUT dùng khóa Claude khác namespace, lấy token từ sổ thay vì log đã đếm, bỏ kiểm email sau invocation và nhận nhầm `agy-app`.

### IR-13 · Required — “Thấy trước” và VD-23 chưa có phép đối chiếu khả thi

**Vị trí:** `5B:93,125,154` · `5A:92,262–269` · `T/be_uploader.py:566–569`.

5A tạo HTML sau kết quả gửi. §6 yêu cầu nhân viên thấy trước. VD-23 so trực tiếp màn IT với báo cáo tại máy, trong khi BE có thể đang giữ MAX từ lần gửi trước và FE chưa hoàn thành.

**Đề xuất:** Định nghĩa ba kết quả riêng gồm bản xem trước, dữ liệu thực sự được gửi và kết quả đã lưu sau gộp. VD-23 dùng đăng ký/ngày sạch hoặc chỉ định rõ số liệu đã có. Cố định JSON GET làm đối chiếu cho BE + Tool và giữ bước kiểm màn IT riêng. Bổ sung ca 403 dự phòng, gửi một phần và lô bị từ chối.

### IR-14 · Required — Thiếu MUT cho hồi quy Tool cũ và dữ liệu cũ

**Vị trí:** `5B:25,41,57,79,106,119,130,137`.

VD-4 không chỉ rõ số dương, ngày 0, coverage hoặc có dòng con từ lần trước. MUT-2 có thể vẫn qua nếu fixture không chứa hoạt động dương. VD-17 chỉ kiểm `false`, bỏ trường hợp BE cũ không trả cờ.

**Đề xuất:** Thêm MUT và kỳ vọng cố định cho các trường hợp sau:

- Tool cũ gửi tổng dương không có `accounts`.
- Tool cũ gửi lại sau khi Tool mới đã ghi phân bổ.
- GET không có cờ hoặc cờ sai kiểu.
- Snapshot G3/G4 cũ thiếu `otherAccountDays`.
- Chỉ có `generated_at` mới hơn.
- Checkpoint đã `done` nhưng hôm sau biết email.
- Lỗi khi ghi dòng con phải rollback cả dòng cha.
- Xóa ngày đúng cutoff phải giữ lại, trước cutoff phải cascade.

**Phần chưa kiểm — egm-implementation-readiness:** Chưa thực thi VD/MUT, CI, seed-rerun, thử nghiệm máy thật hoặc Bước 0 Codex. Chưa xác minh tuyên bố 88 phiên, 5 tài khoản tại `5B:86` bằng dữ liệu gốc.

Toàn bộ rà soát chỉ đọc, không gọi mạng, không sửa tệp, không commit. Rủi ro chưa được thực nghiệm lớn nhất là thu email trước xác nhận và mất ngày UNKNOWN khi gộp, dẫn tới đề nghị thu hồi sai.
