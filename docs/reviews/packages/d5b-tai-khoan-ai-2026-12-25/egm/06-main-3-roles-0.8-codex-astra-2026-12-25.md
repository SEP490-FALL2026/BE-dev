# Báo cáo phản biện Đợt 5B — SPEC 0.8, PLAN B 3.0, PLAN T 1.0

**Kết luận: Chưa nên giao Neon code theo nguyên trạng.** Có điểm chưa thống nhất ảnh hưởng trực tiếp đến người được tính ngày dùng, đề nghị thu hồi, thời hạn lưu email và quyền thu thập. Hai PLAN cũng có những bước không thể đạt điều kiện xanh theo đúng thứ tự hiện tại.

Đây là ba lượt phản biện độc lập bằng đọc tĩnh và tính lại tình huống. Tôi không chạy quy trình EGM sinh tệp.

## Phạm vi đối chiếu

| Nguồn | Phiên bản thực tế đã đọc |
|---|---|
| SPEC, PLAN và hai PROMPT | Năm tệp trên đĩa tại `docs/reviews/packages/d5b-tai-khoan-ai-2026-12-25/` |
| Backend | `origin/dev` tại `369d98dcbb6762f108353cc9c399af387d47c80a` |
| Tool | `25db40f41cd634fcae96f333bd909febdca34897` |
| Nghiệp vụ | `Docs/Decisions/project-decisions.md` và BRD trong `Docs/Requiments/` |

Quy ước dẫn chứng bên dưới

- `S`, `B`, `T` lần lượt là `SPEC-5B.md`, `PLAN-5B.md`, `PLAN-5B-T.md`.
- `PB`, `PT` là hai PROMPT tương ứng.
- `U/`, `O/`, `L/`, `D/`, `G/` là các module `usage`, `optimization`, `licensing`, `devices`, `organization` dưới `src/modules/`.
- `A/` là `ai_collector/` của Tool.
- `QĐ` là `Decisions/project-decisions.md`.
- `Critical` là nguy cơ sai nghiệp vụ nhạy cảm hoặc lộ dữ liệu. `Required` là cần sửa trước khi giao thực hiện hoặc trước gate tương ứng. `Optional` là cải thiện không làm thay đổi quyết định nghiệp vụ.

---

# Vai 1 — egm-design

## 1.1. Các phát hiện

| Mã | Mức | Vị trí | Vấn đề và ví dụ cụ thể | Bằng chứng tệp:dòng | Cách sửa ngắn nhất |
|---|---|---|---|---|---|
| DS-1 | **Critical** | §1.2, §5, §4 sự kiện | Định nghĩa **chủ** chỉ gồm người có quyền ghi đúng email. Nhưng dòng 5–6 có thể tính cho Minh dù Minh không phải chủ. VD-5g, 5h vì thế có thể hiện `COLLEAGUE` đúng trên GET nhưng MF-5 không tìm thấy ngày dùng của Minh, sự kiện không xét lại G3 của Minh. | S:39,47–48,166,177–180,260–261. B:179,201,244 | Thay điều kiện nguồn 2 và sự kiện bằng danh sách `creditedEmployeeIds` của hàm chung. Tập email ứng viên gồm quyền, ánh xạ và email công việc. |
| DS-2 | **Critical** | §1.2 dòng 5 | SPEC viết IT đã ánh xạ. PLAN lấy mọi mapping đang hiệu lực. DB còn chứa ánh xạ tự động `EXACT_EMAIL`, `ACCOUNT_IDENTIFIER`, `ALIAS_RULE`. Một bí danh Gmail đã được hãng tự khớp có thể giữ seat dù SPEC nói không dùng luật bí danh. | S:47,54,57. B:156–179. `prisma/models/usage.prisma:226–229`, `U/identity/identity.repo.ts:44–55,95–123` | Chốt rõ tập `method` được dùng ở dòng 5, áp cùng điều kiện cho cả chiều tìm email và chiều tìm nhân viên. |
| DS-3 | **Critical** | §1.2, §1.9 | Chưa đóng luồng **đổi danh tính làm xuất hiện ngày dương**. Lan đang có đề nghị thu hồi, IT vừa ánh xạ email ngoài cho Lan. GET tính Lan có dùng ngay nhưng không có lô mới để kích hoạt T12. Đề nghị cũ có thể tiếp tục được quyết trước quét tuần. | S:59–65,166. `U/identity/identity.service.ts:27–64,93–117`, `O/usage-rules/usage-rules-seat.service.ts:111–155` | Ghi rõ có xét lại ngay khi thay danh tính hay chờ quét tuần, và cách xử lý đề nghị đang mở trong khoảng chờ. Hỏi Owner về thời điểm. |
| DS-4 | **Critical** | §4.1 và §5 | Xóa dữ liệu của người giữ máy làm mất cả bằng chứng hợp lệ của đồng nghiệp. Minh chỉ dùng tài khoản công ty trên máy Lan. Lan nghỉ, job xóa đăng ký Lan. Minh đang làm việc mất ngày dương, quét tuần có thể sinh G3/G4. | S:45,170–173,178–184,368,374. `U/usage-evidence/usage-evidence.service.ts:115–178` | Bổ sung VD giao nhau giữa D25-11 và D25-19. Chốt hậu quả với Owner trước khi thiết kế lưu giữ. |
| DS-5 | **Required** | §1.2 dòng 7, §1.5 | Tên miền công ty hiện suy ra từ email nhân viên trong DB. Nếu người cuối cùng dùng `@congty.vn` đổi sang `@congty.com`, email chưa có chủ `lan.nguyen@congty.vn` có thể đổi từ `UNKNOWN` thành `OTHER` hồi tố. Nguy cơ thu hồi oan. | S:49,54,59–60,373. `G/employee/import-lookup.repo.ts:12–20`, `L/public/account-identifier.policy.ts:87–95` | Ghi chính xác nguồn tên miền và thêm VD đổi tên miền cuối cùng. Hỏi Owner về tên miền cũ. |
| DS-6 | **Required** | §1.3 | Câu “tính rộng chỉ làm giữ seat” sai trong ca mượn tài khoản. Minh có quyền mới chưa hoàn thành, email trùng email Lan đang dùng trên L. Ngày đó bị chuyển khỏi Lan sang Minh, trong khi `usableOn` lại loại ngày của Minh. | S:44–45,57,266. `L/assignment/usage-facts.repo.ts:93–117` | Bỏ khẳng định tuyệt đối, thêm VD cấp chưa xong trên máy của người khác. Giữ luật Owner cho tới khi được làm rõ. |
| DS-7 | **Required** | §1.6 | Khẳng định ngày cũ giữ kết luận cũ khi IT ghi sai không đúng tổng quát. Trigger khóa email trên quyền, nhưng ánh xạ, email công việc và tập tên miền vẫn thay đổi khi đọc lại. | S:59–60. `prisma/migrations/20261231010600_licensing_in_place_plan_switch/migration.sql:36–53` | Chỉ cam kết trường tài khoản trên quyền bất biến. Nêu các dữ kiện khác có thể làm lịch sử đổi nhóm. |
| DS-8 | **Required** | §1 quyền xem | Sau chuyển phòng, IT phòng mới có thể xem email phát sinh từ thời Lan ở phòng cũ. IT phòng cũ mất quyền. Với người đã nghỉ, phạm vi theo phòng cuối. Đây là hệ quả của bộ lọc hiện hành, VD-12 chưa thể hiện. | S:70–75,288. `U/usage-overview/usage-overview-scope.service.ts:82–104`, QĐ:827 | Bổ sung VD chuyển phòng và nhân viên đã nghỉ nhưng chưa đến hạn xóa. Xác nhận rõ phạm vi theo người giữ hiện tại/phòng cuối. |
| DS-9 | **Required** | §1 quyền xem, §4.1 | Lan xem được email của Minh trên máy L, kể cả khi Minh thuộc phòng khác. IT của Lan cũng thấy email đó. Minh không thấy dòng này qua `/me`. Khi Minh nghỉ, dữ liệu ấy còn tới sáu tháng. Đây là luồng tiết lộ email xuyên phòng đã tồn tại trong thiết kế nhưng chưa có VD đầy đủ. | S:34,72–75,170,367–368. QĐ:827,1100 | Ghi minh thị tình huống trong thông báo minh bạch và thêm VD kiểm phạm vi hai phòng, thời hạn sau nghỉ. |
| DS-10 | **Required** | §4.1 | Câu “không còn dòng số liệu nào của họ” rộng hơn phạm vi xóa thực tế. Ngoài ngoại lệ máy người khác, BRD còn yêu cầu bản ghi xác nhận được xóa cùng dữ liệu làm căn cứ. SPEC chỉ xử lý ba bảng collector và bảng con. | S:29,34,170–173. BRD:1844,1858. `prisma/models/devices.prisma:214–245` | Thu hẹp tiêu chí hoàn thành về đúng đối tượng D25-19 và ghi riêng quyết định xử lý acknowledgement, BM-06 trong Docs. |
| DS-11 | **Required** | §5, §10 | `otherAccountDays` loại ngày có sử dụng hợp lệ từ nguồn khác, nhưng câu hiển thị nói chung là có N ngày dùng tài khoản ngoài. Ví dụ Lan dùng Gmail năm ngày, hãng xác nhận dùng ba ngày trùng thì N chỉ bằng hai. | S:183–185. `O/usage-rules/usage-assessment.policy.ts:175–189` | Sửa câu thành “Có N ngày dùng tài khoản ngoài mà không ghi nhận sử dụng tài khoản công ty hoặc lượt chưa rõ tài khoản”. |
| DS-12 | **Required** | §10 Docs | Danh sách cập nhật Docs thiếu phần luật MF-5 đang trực tiếp mâu thuẫn. `FR-4.14a` vẫn mô tả không xác định tài khoản SaaS và yêu cầu nhãn P-05 theo nghĩa đó. | S:62,379. BRD:928–932,936. QĐ:1078. `O/usage-rules/usage-evidence-snapshot.policy.ts:38–43` | Thêm `FR-4.14a`, `FR-4.16`, nội dung P-05 và mô tả nguồn collector vào danh sách cập nhật. |
| DS-13 | **Required** | §6 Codex | Mốc chuyển tài khoản thiếu trường hợp phiên mở giữa một khoảng đã nén. A được đọc 08:00 và 10:00, phiên mở 09:00. Lịch sử chỉ lưu đầu và cuối khoảng. Cần xác định cách tìm lần đọc trước mốc đổi, kể cả khoảng khác người có workspace thiếu. | S:206. T:60–69 | Định nghĩa thuật toán trên khoảng đã lưu, chỉ rõ xử lý khoảng cắt qua giờ mở phiên, timestamp bằng nhau và dữ liệu bị cắt do trần 1.000. |
| DS-14 | **Required** | §6 Claude | Không có luật khi cùng `ref` Claude, cùng ngày, hai request hợp lệ có email khác nhau. Hợp đồng chỉ cho một mục mỗi `ref`. Tự lấy email cuối có thể gắn nhầm toàn bộ số lượt. | S:116,153,200,203,205. T:91–95 | Quy định rõ cách xử lý mâu thuẫn email ngay trong một lần dựng, nhất quán với nguyên tắc `UNKNOWN`. |
| DS-15 | **Required** | §6, §7 | Tool biết email mới của `ref` đã từng gửi email đầy đủ nhưng không còn `pendingRefs`. Nếu ngày đã `done`, phần chưa gắn không tăng thì U7 không gửi lại. BE giữ email cũ, dù §6 nói nhớ email mới nhất. | S:153,203,210. T:128–132 | Ghi rõ email mới có cần sửa các ngày đã gửi trong 14 ngày hay chỉ áp dụng lượt dựng sau. Thêm VD thay email đã biết. |
| DS-16 | **Optional** | §0.1 | Tiêu chí “không ca nào không rõ tài khoản mà bị đề nghị thu hồi” thiếu giới hạn thời gian. Một ngày `UNKNOWN` cách đây 100 ngày vẫn có thể dẫn đến G4 đúng luật nếu có đủ ngày âm sau đó. | S:17,27,61–62. `O/usage-rules/usage-assessment.policy.ts:110–125` | Viết thành không làm mất ngày dương do thiếu danh tính, vẫn áp dụng các ngưỡng MF-5. |

## 1.2. Kiểm riêng thứ tự tám dòng và báo cáo hãng

**Phát biểu tại S:54 rằng hai nơi không kết luận khác nhau là sai với mã hiện tại.**

Báo cáo hãng thực hiện các bước sau trong `vendor-import-match.policy.ts:33–66` và `vendor-import-match.service.ts:48–104`.

1. Có mapping đang hiệu lực thì dùng mapping đó.
2. Không còn mapping hiệu lực và từng bị IT gỡ thì `UNMATCHED`.
3. Hợp nhất người có email công việc trùng và người từng có quyền ghi đúng tài khoản.
4. Một người thì khớp, nhiều người thì `AMBIGUOUS`.
5. Không có người khớp chính xác thì thử bí danh.
6. Vẫn không khớp thì `UNMATCHED`.

Trong khi đó SPEC 0.8 cho kết quả sau.

| Dòng | Tình huống kiểm | SPEC 0.8 | Báo cáo hãng hiện hành | Nhận định |
|---|---|---|---|---|
| 1 | Không email hoặc email mâu thuẫn | `UNKNOWN`, tính cho E | Không có định danh tương đương để khớp | Phù hợp D25-8 |
| 2 | E là chủ, có thêm Hà là chủ | `OWN`, chỉ tính E | Có thể `AMBIGUOUS` hoặc theo mapping sẵn có | Khác nghiệp vụ hãng |
| 3 | Minh và Hà đồng chủ, Lan giữ máy | Tính cả Minh và Hà | Không tự khớp cho hai người | Khác trực tiếp nguyên tắc một định danh một người |
| 4 | Email quyền máy trùng email công việc Lan | Không ai được tính | Có thể khớp Hà hoặc nhập nhằng với Lan | Bộ đọc quyền hãng không loại tài khoản máy |
| 5 | Minh có mapping đang hiệu lực, Lan có quyền đúng email | Dòng 2 hoặc 3 thắng | Mapping Minh thắng | Kết luận khác người |
| 6 | Gỡ mapping và email vẫn trùng hồ sơ Lan | Khớp lại Lan | `UNMATCHED`, chờ xử lý tay | Nguy cơ vô hiệu hóa ý nghĩa thao tác gỡ |
| 7 | `lan+ai@congty.vn` chưa có mapping | `UNKNOWN` | Có thể khớp Lan bằng `ALIAS_RULE` | Khác có chủ ý nhưng cần nói rõ |
| 8 | Email ngoài công ty chưa có dữ kiện | `OTHER` | `UNMATCHED`, có thể vào hàng đợi | Hai trạng thái có tác động khác nhau tới MF-5 |

Bằng chứng bổ sung

- `L/assignment/usage-facts.repo.ts:123–139` lấy quyền trước đây và hiện tại, không lọc `isMachineAccount`.
- `U/identity/identity.repo.ts:44–78` phân biệt mapping còn hiệu lực và mapping đã kết thúc.
- `prisma/migrations/20261109200500_usage_vendor_sources/migration.sql:278–282` chỉ cho một mapping hiệu lực trên tổ hợp tổ chức, ứng dụng, loại định danh và định danh chuẩn hóa.
- `U/usage-evidence/usage-evidence.repo.ts:118–125` đọc ngày hãng theo mapping hiện hành.
- `U/identity/identity.service.ts:92–117` và `identity.repo.ts:310–337` mở lại hàng đợi nếu có dữ kiện nguồn sau khi gỡ.
- `O/usage-rules/usage-gates.policy.ts:119–131` ngăn kết luận khi danh tính mở đáp ứng điều kiện chặn.

**Sửa tối thiểu cho SPEC:** bỏ mục tiêu đồng nhất tuyệt đối với cách khớp hãng. Ghi rõ phần nào dùng chung dữ kiện, phần nào là luật riêng của collector theo D25-8, D25-11 và D25-18. Những xung đột mà §9 chưa chốt cần để Owner quyết.

## 1.3. Đi hết vòng đời tại một công ty

Giả sử công ty cấp ChatGPT K2 cho Lan thuộc phòng Tài chính, Minh thuộc phòng Kỹ thuật. Lan giữ máy L, Minh giữ máy M.

| Tình huống | Kết quả theo SPEC | Nguy cơ thu hồi oan hoặc lộ email |
|---|---|---|
| Lan dùng đúng tài khoản được cấp | `OWN`, Lan có ngày dương từ phạm vi hợp lệ | Không thấy sai lệch |
| Lan dùng tài khoản công ty và Gmail trong cùng ngày | Có ngày dương, ngày này không vào `otherAccountDates` | Trưởng phòng không biết Gmail cũng đã được dùng trong ngày đó, đúng cách đếm §5 |
| Lan chỉ dùng Gmail | `OTHER`, không giữ seat. Chỉ có thể sinh đề nghị nếu nguồn âm và các cổng khác đạt | Phù hợp D25-8, QĐ-54c |
| Lan dùng tài khoản Minh | `COLLEAGUE`, Minh có ngày dương, Lan không | Lan và IT phòng Lan xem được email Minh |
| Lan dùng hai tài khoản được cấp cho hai seat cùng ứng dụng | Hai dòng `OWN`, một ngày dương ở mức nhân viên và ứng dụng | Một ngày dùng có thể giữ cả hai seat nếu cùng qua `usableOn`. Xem Hỏi Owner |
| Lan bàn giao L cho Minh trong ngày | Dòng thuộc đăng ký nào tính theo người giữ đăng ký đó, `UNKNOWN` ở cả hai đăng ký cho cả hai người | Cần bảo đảm dữ liệu cục bộ và HTML cũ được xóa trước khi người mới đọc |
| Lan chuyển phòng | Người được tính ngày dùng không đổi, phạm vi IT thay theo phòng hiện tại | IT mới có thể xem lịch sử email trước chuyển phòng |
| Lan nghỉ việc | Sau đủ 30 ngày và đã `TERMINATED`, xóa mọi dữ liệu collector của các đăng ký Lan giữ | Có thể làm Minh mất ngày dương trên L. Email Lan trên M còn tồn tại |
| IT ghi sai email nhưng tài khoản thực thuộc tên miền công ty | Nếu không có quyền, mapping hoặc email công việc trùng thì `UNKNOWN`, Lan vẫn có dùng | Nếu địa chỉ sai trùng quyền của người khác thì dòng 3 thắng và Lan mất ngày |
| IT ánh xạ email ngoài cho Minh rồi gỡ | Từ `COLLEAGUE` cho Minh thành `OTHER` nếu không còn dữ kiện khác | Hãng mở lại hàng đợi. Cần phân biệt thay nhóm với việc đủ điều kiện tạo G3 |
| Lan đổi email công việc | Email trên quyền có hiệu lực vẫn ưu tiên. Các dòng dựa vào hồ sơ hoặc tên miền có thể đổi hồi tố | Có thể chuyển `UNKNOWN` thành `OTHER`, hoặc chuyển người được tính ngày |
| Nhân viên chưa xác nhận thông báo mới | Khi bắt buộc xác nhận lại, máy chờ xác nhận, dừng toàn bộ thu. Máy `ACTIVE` nhưng cờ tắt chỉ gửi tổng | Cần phân biệt hai trạng thái này ở Tool và các test 403 |
| Hãng báo không dùng, Tool báo `OWN` hoặc `UNKNOWN` | Ngày dương vẫn được tính, có thể đóng đề nghị chưa quyết | Phù hợp bằng chứng dương |
| Hãng báo có dùng, Tool chỉ thấy Gmail | Ngày hãng giữ tác dụng, ngày trùng bị trừ khỏi `otherAccountDays` | Cần kiểm ngày hoạt động thật của hãng và trường hợp hãng chỉ báo thành viên |
| Hãng hết độ mới, Tool chỉ thấy Gmail | Không đủ nguồn âm để tạo đề nghị | `usage-gates.policy.ts:91–108` |
| Tool chỉ có Gmail, không có báo cáo hãng | Không tạo G3/G4 | `FR-4.14a`, BRD:928–932 |

---

# Vai 2 — egm-codebase-details

## 2.1. Backend

| Mã | Mức | Vị trí | Vấn đề và ví dụ cụ thể | Bằng chứng tệp:dòng | Cách sửa ngắn nhất |
|---|---|---|---|---|---|
| CD-1 | **Required** | T1 | Thêm `AiUsageAccountDay` mà không khai báo chủ sở hữu Prisma. `pnpm test:gates` tại điểm dừng 1 sẽ đỏ. | B:43–51,83. `test/gates/architecture-boundaries.gate-spec.ts:32–50,664–667` | Thêm `AiUsageAccountDay: 'usage'` vào `PRISMA_MODEL_OWNER` ngay T1. |
| CD-2 | **Required** | T2 | Bỏ sót test OpenAPI so đúng tập thuộc tính của `NoticeVersionBodyDto`. Thêm cờ tùy chọn làm test hiện tại đỏ. | B:56–63. `test/http/devices/devices-routes.http-spec.ts:530–557` | Thêm cờ vào `properties`, giữ nguyên danh sách `required`. Kiểm đầu ra OpenAPI thật của `.default(false)`. |
| CD-3 | **Required** | T3 | `intakeFacts()` và `lockIntakeFacts()` cùng ghép từ `INTAKE_SQL`. Thêm cờ trực tiếp vào SQL chung dễ khiến đường nhận lô vô tình dùng ảnh chụp cũ. | B:70–79. `D/credential/credential.repo.ts:49–66,317–326,353–360`, `D/credential/session/credential-session.service.ts:31–46,106–123` | Tách phần projection cờ cho GET. Intake vẫn gọi `noticeFlags` riêng sau khóa. |
| CD-4 | **Required** | T4 | `UsageToolInput` nằm trong `ai-usage-day.policy.ts`, nhưng T4 không liệt kê tệp này. T4 cần dùng `accounts` trong `process()` trước T5. | B:87–93,99. `U/ai-usage/ai-usage-day.policy.ts:12–22`, `ai-usage-batch.service.ts:63–79` | Đưa thay đổi kiểu đầu vào sang T4. |
| CD-5 | **Required** | T4 | PLAN yêu cầu test HTTP đọc DB trước và sau. Suite `test/http` không có DB thật, test hiện hành còn mock `AiUsageBatchService`. | B:87–94. `test/README.md:13–21`, `test/http/usage/usage-routes.http-spec.ts:176–192` | Tách kiểm DTO/mã lỗi bằng HTTP contract, kiểm không ghi bằng integration qua HTTP thật và Postgres. |
| CD-6 | **Required** | T5 | `upsertDays` nhận `AcceptedUsageRow & { date }`. `AcceptedUsageRow` tự thân không có ngày. Chữ ký repo mới ghi `rows` chưa xác định kiểu, trong khi khóa gộp bắt buộc có ngày. | B:101–108. `U/ai-usage/ai-usage-day.policy.ts:24–37`, `ai-usage.repo.ts:57–65` | Dùng lại kiểu hàng có ngày của `upsertDays` cho repo con. Trả khóa cùng định dạng với `resultsOf`. |
| CD-7 | **Required** | T7 | `factsOf` hứa số câu lệnh cố định bất kể số email. `IdentityRepo.mappingsInForce` chỉ nhận một ứng dụng và tự chia mỗi 10.000 định danh. GET có thể có nhiều ứng dụng. | B:171–179. `U/identity/identity.repo.ts:18–30,44–58` | Chốt giới hạn theo số ứng dụng và số lô, hoặc thêm truy vấn nhiều ứng dụng. Không gọi theo từng email. |
| CD-8 | **Required** | T7 | `emailsOf` thiếu chỉ dẫn lấy email công việc theo ID. `getEmployeesByWorkEmails` là chiều ngược. | B:172–179. `G/public/organization-read.api.ts:448–464` | Dùng `getEmployees([...employeeIds], tx)` cho chiều ID → email. Dùng `getEmployeesByWorkEmails` cho chiều email → ID. |
| CD-9 | **Required** | T8 | `AiUsageRepo.page()` hiện không trả `applicationId` hay `attributedResponses`. Transaction `RepeatableRead` nằm trong repo. Gọi `factsOf` sau khi repo trả về sẽ đọc quyền và mapping ở ảnh chụp khác. | B:186–191. `U/ai-usage/ai-usage.repo.ts:118–134`, `ai-usage-query.service.ts:53–79` | Bổ sung projection nội bộ. Đặt phạm vi transaction đủ cho page, bảng con, người giữ, dữ kiện phân nhóm. Không đưa trường nội bộ ra wire. |
| CD-10 | **Required** | T9 | `collectorDays` chỉ trả `registrationId`, `date`, `active`, thiếu `tool`, `responses`, `attributedResponses` để nối bảng con và phân loại phần chưa gắn. | B:196–202. `U/usage-evidence/usage-evidence.repo.ts:199–219` | Mở rộng kiểu `CollectorDay` và projection. Gom theo đúng khóa đăng ký, công cụ, ngày trước khi khử trùng theo nhân viên. |
| CD-11 | **Required** | T9 | Thêm trường bắt buộc vào `EmployeeEvidence` làm hỏng fixture nằm ngoài danh sách task. Một số test ép `as never`, typecheck có thể không phát hiện nhưng phép duyệt mảng mới sẽ lỗi. | B:196–202. `O/usage-rules/usage-assessment.policy.spec.ts:108–124,185,203,239,247,269`, `usage-evidence-snapshot.policy.spec.ts:23–27`, `usage-rules-seat.service.spec.ts:120–124` | Thêm `otherAccountDates: []` vào fixture cũ, giữ nguyên các kỳ vọng nghiệp vụ. |
| CD-12 | **Required** | T10–T11 | `headEvidenceOf` chỉ xử lý trưởng phòng. Chi tiết IT dùng `{ ...record.evidence }`, nên trường thiếu ở bản cũ vẫn bị bỏ hoàn toàn, không trả `null`. | B:218–221. `O/board/board.mapper.ts:56–63`, `O/ghost-seat/ghost-seat-state.policy.ts:155–175`, `O/decision/decision-queue.service.ts:103` | Sửa mapper chi tiết IT riêng cho G3/G4. Thêm test IT đọc bản cũ và bản mới. |
| CD-13 | **Required** | T10–T11 | Nhãn thực tế do `labelsOf` tạo. Mô tả OpenAPI hiện giới hạn ý nghĩa ở P-05 và `LOW_CONFIDENCE`. Test cũ `headEvidenceOf` so bằng nguyên object. | `O/usage-rules/usage-evidence-snapshot.policy.ts:38–43,69`, `O/board/board.dto.ts:156`, `board.policy.spec.ts:66–113` | Cập nhật `labelsOf`, mô tả `usageLabels`, test exact-object và hai DTO chi tiết/hàng đợi. |
| CD-14 | **Required** | T12 | Chuyển sự kiện sang cặp còn phải sửa điều kiện kiểm lại sau khóa. `isEligibleCollectorTarget` và `groupEligibleByApplication` đang kiểm hai tập độc lập. | B:229–245. `O/usage-rules/usage-negation.service.ts:16–26,110–149`, `O/ghost-seat/ghost-seat.repo.ts:328–344` | Dùng cùng một tập khóa cặp khi tìm ID và kiểm lại sau `lockMany`. |
| CD-15 | **Required** | T12 | Bỏ sót các test phụ thuộc cấu trúc sự kiện cũ, chắc chắn đỏ khi đổi payload. | `U/ai-usage/ai-usage-batch.service.spec.ts:216,237–261`, `test/integration/optimization/ghost-seat-collector-negation.integration-spec.ts:458–466` | Thêm các tệp này vào T12. Đổi kỳ vọng cấu trúc sự kiện, giữ kết quả nghiệp vụ cũ. |
| CD-16 | **Required** | T12 | `AiUsageBatchService` đang có 7 phụ thuộc constructor. T5 thêm repo con thành 8. T12 thêm `AccountOwnershipService` trực tiếp sẽ thành 9, vượt `max-params`. | `U/ai-usage/ai-usage-batch.service.ts:48–57`, `docs/rules/module-structure.md:267–268` | Giao phần ghi bảng con và đọc lại sau gộp cho service hoặc repo hiện hữu phù hợp, giữ constructor tối đa 8. |
| CD-17 | **Required** | T13 | PLAN chỉ liệt kê hai facade mới. Quy tắc cấm đặt SQL trong facade. Cần đường repo của `organization` và `devices`. `organization/employee` đã đủ 25 tệp. | B:253–266. `docs/rules/module-structure.md:66,114,192`, `G/public/organization-read.api.ts:49–56`, `D/registry/registry.repo.ts:431–445` | Bổ sung các repo và service chuyển tiếp vào T13. Dùng repo hiện hữu còn sức chứa, không thêm file thứ 26. |
| CD-18 | **Required** | T13 | `devicesHeldBy` chỉ lấy đăng ký đang hiệu lực. `holderRegistrationIds` phải có cả device ID. Không hàm nào thay thế được truy vấn lịch sử theo danh sách người. | `D/registry/registry.repo.ts:431–445`, `D/public/devices.api.ts:111–131` | Giữ hàm mới đọc mọi đăng ký theo người, không lọc `endedAt`, không lọc ngày hiện tại. |
| CD-19 | **Required** | T13 | `intake_rejections.registration_id` cho phép `NULL`. Fixture retention hiện hành tạo cả dòng không có registration ID. Chỉ xóa bằng danh sách đăng ký sẽ bỏ sót các dòng này. | `prisma/models/usage.prisma:143–155`, `test/integration/usage/collector-retention.integration-spec.ts:36–41` | Chốt xử lý dòng thiếu registration. Nếu truy được qua credential thì dùng API của devices. Không xóa theo device ID. |
| CD-20 | **Required** | T13 | `purge()` hiện `return total` khi hết lô sáu tháng. Chèn nhánh nghỉ việc sau vòng lặp mà giữ `return` sẽ không bao giờ chạy. | `U/collector-retention/collector-retention.service.ts:22–51` | Đổi kết thúc vòng đầu thành `break`, cộng kết quả hai nhánh, trả sau cùng. |
| CD-21 | **Required** | T14 | Notice, allowlist, initial records đã chạy trước baseline và trước `USAGE_STEPS`. Chúng là bước chung cho toàn tổ chức. Tách “cả chuỗi” riêng SV-LT-009 dễ phát hành trùng hay làm thay đổi đăng ký khác. | B:277–278. `src/cli/seed/seed-steps.ts:129–131,155–158`, `steps/devices.steps.ts:404–438` | Giữ nguyên `DEVICE_INITIAL_STEPS`. Chỉ tách hoàn thiện registry, acknowledge, lịch sử máy 009 trước usage. |
| CD-22 | **Required** | T14 | Thiếu `steps/usage.steps.ts` trong danh sách tệp dù task yêu cầu sửa `needs` của `rules.first-run`. `forFixture` còn tự loại dependency có key không tồn tại. | B:274–278. `src/cli/seed/steps/usage.steps.ts:386–388`, `seed-steps.ts:81–105` | Thêm tệp, test thứ tự thực tế sau `forFixture` và xác nhận key tiền điều kiện còn tồn tại. |
| CD-23 | **Critical** | T14, §10 | Đặt `SEED_DEMO_FINANCE_EMAIL` bằng Gmail có thể làm seed dừng **trước import hãng**. Baseline dùng chính email override làm tài khoản seat. Luật cấp từ chối Gmail. Sửa riêng `vendor-files.ts` không giải quyết được. | S:381. `src/cli/seed/demo-step-kit.ts:42–46`, `steps/baseline.steps.ts:33–40,62–70`, `fixture/shared-demo-v5/seats.ts:15–31`, `L/public/account-identifier.policy.ts:87–95`, `src/modules/data-import/seat-baseline-import/seat-baseline-rows.policy.ts:151–161,211` | Chốt miền override hợp lệ cho cảnh demo hoặc tách email đăng nhập demo khỏi tài khoản seat công ty. Giữ QĐ-54c. |
| CD-24 | **Required** | T14 | Fixture `usage.ts` tạo identifier cứng từ `@saoviet.example`. Các báo cáo Members và Leaderboard có nhiều cửa sổ riêng. Chỉ sửa một mẫu CSV sẽ sinh danh tính lệch giữa hai báo cáo. | `src/cli/seed/fixture/shared-demo-v5/usage.ts:4–26,143–167`, `steps/vendor-files.ts:37–40,294–304` | Dùng lại `emailOf(ctx, code)` khi chuyển identifier của nhân viên demo sang CSV ở mọi cửa sổ liên quan. |
| CD-25 | **Required** | T14 | `historyComplete()` chỉ kiểm đủ ngày và snapshot, không kiểm tài khoản. DB cũ có 31 ngày `NOT_OBSERVABLE` có thể được coi là hoàn tất ngay. | `src/cli/seed/steps/collector.steps.ts:199–225`, S:380–382 | Tách rõ DB dựng mới và DB cũ chỉ nâng phiên bản notice. Không báo đã có cảnh demo nếu chỉ kiểm `historyComplete`. |
| CD-26 | **Optional** | §11 và tài liệu tham chiếu | SPEC ghi BE `4b4ccdc12`, Tool `52abe45`, PLAN dùng hai mốc khác. SPEC còn gọi demo là T13 và nói PLAN T chưa viết. | S:8,388–389. B:11,251,272. T:11 | Đồng bộ revision, T14 và trạng thái PLAN T. |

### Kiểm ranh giới module và trần tệp

Đếm trực tiếp cây Git tại `origin/dev`.

| Thư mục | Số tệp trực tiếp | Hệ quả |
|---|---:|---|
| `optimization/usage-rules` | 25 | Chỉ sửa tệp đang có ở cấp này |
| `licensing/assignment` | 25 | T6 sửa `usage-facts.repo.ts` |
| `licensing/public` | 25 | T6 sửa API và types hiện có |
| `organization/employee` | 25 | PLAN bỏ sót giới hạn này tại T13 |
| `devices/registry` | 19 | Còn chỗ, có thể dùng `registry.repo.ts` |
| `usage/ai-usage` | 8 | Thêm repo con được |
| `usage/identity` | 11 | Có thể mở rộng repo hiện tại |
| `devices/credential` | 11 | Còn chỗ cho thay đổi cần thiết |

`ARCHITECTURE.md:49–54` xác nhận `organization` T2, `licensing` T4, `devices` T5, `usage` và `personnel` cùng T6, `optimization` T7.

Vì vậy hướng `usage → organization/devices/licensing` và `optimization → usage` hợp lệ. `usage → personnel` trực tiếp vi phạm tầng. Nếu cần ngày nghỉ chuẩn từ personnel thì phải thiết kế qua điểm mở phù hợp.

Các trần tại `docs/rules/module-structure.md:66–71,249–268,280,297` khớp quy tắc chung của PLAN. Tuy nhiên:

- `ghost-seat.repo.ts` có 453 dòng vật lý.
- `usage-rules-seat.service.ts` có 447 dòng vật lý.
- `organization/employee/employee.repo.ts` có 601 dòng vật lý, đếm sơ bộ khoảng 496 dòng sau khi bỏ dòng trắng và dòng chú thích đơn giản. Đây mới là tệp đặc biệt sát trần cần lưu ý tại T13.
- Không áp trần 25 tệp của thư mục module một cách máy móc sang thư mục integration hoặc seed.

### Những hàm và cơ chế hiện hữu nên dùng lại

| Công việc | Đường dùng lại |
|---|---|
| Chuẩn hóa tài khoản | `L/public/account-identifier.policy.ts:29–36` — `normalizeAccountIdentifier`, `hasInvalidCharacters` |
| Nhận biết tên miền công ty và tên miền con | Cùng tệp, dòng 65–95 — `emailDomainOf`, `isCompanyAccount` |
| Ánh xạ và trạng thái đã gỡ | `U/identity/identity.repo.ts:44–78` — `mappingsInForce`, `identifiersWithEndedMapping` |
| Email công việc, tên miền, nhân viên | `G/public/organization-read.api.ts:452–464` |
| Người giữ đăng ký | `D/public/devices.api.ts:127–131` — `registrationHolders` |
| Trạng thái và cửa sổ thu | `D/credential/session/credential-session.policy.ts:25–35` — `sessionWindowOf` |
| Khử trùng ngày và lọc từ `usableOn` | `O/usage-rules/usage-assessment.policy.ts:175–223,243–244` |
| Khóa cặp và savepoint | `O/usage-rules/usage-rules.repo.ts:24–46` |
| Phản ứng khi đã quyết thu hồi | `O/usage-rules/usage-negation.service.ts:49–66`, `usage-assessment.policy.ts:250–262` |
| Điều phối test cạnh tranh | `test/integration/optimization/ghost-seat-collector-races.integration-spec.ts:15,332,521` |
| Email theo biến cấu hình demo | `src/cli/seed/demo-step-kit.ts:42–46` — `emailOf` |

### Kiểm migration và phép gộp

- Khóa cha ba cột đã tồn tại tại `prisma/models/usage.prisma:91–108` và `prisma/migrations/20261107000300_usage_ai_intake/migration.sql:122`.
- Migration cuối tại revision kiểm tra đúng là `20261231010900_catalog_workspace_emergency_seats`.
- Khoảng `[from, until)` của quyền chuyển gói khớp migration `20261231010600_licensing_in_place_plan_switch/migration.sql:95–120`.
- Trigger khóa tài khoản trên quyền đã có, cùng migration dòng 36–53.
- `responses` có trần 1.000.000, `totalTokens` có trần `Number.MAX_SAFE_INTEGER` tại `U/ai-usage/ai-usage.dto.ts:9–14`. Cột token bảng con cần `BIGINT`, không dùng `INTEGER`.
- Điều kiện giữ `WHERE` cũ và cập nhật phần chưa gắn bằng câu riêng phù hợp `U/ai-usage/ai-usage.repo.ts:78–104`.
- `contentHashOf` hiện chỉ băm coverage, responses, totalTokens tại `U/ai-usage/ai-usage-day.policy.ts:51–53`. Không dùng hash đó để bỏ qua thay đổi bảng con.
- `received_at` ở bảng con phải gắn với việc các giá trị lưu thực sự đổi, kể cả khi chỉ bổ sung email.

## 2.2. Tool

| Mã | Mức | Vị trí | Vấn đề và ví dụ cụ thể | Bằng chứng tệp:dòng | Cách sửa ngắn nhất |
|---|---|---|---|---|---|
| CD-27 | **Required** | U1 | `Ticket` được dựng tại `_make_ticket`, ngoài đường `apply_session`. Nếu chỉ cập nhật lưu trạng thái thì vé vẫn mặc định `False`. | T:42–48. `A/collection_policy.py:106–115,700–728,786–800` | Cập nhật `_make_ticket` cùng `apply_session`, đọc cờ bằng `is True`, gồm trạng thái cũ. |
| CD-28 | **Critical** | U1, §5 rủi ro | Bản 5A cũ có thể giữ khóa cờ 5B cũ bằng `updated = dict(current)` rồi cập nhật `verifiedAt`, `verifiedTick` mà không hiểu BE vừa tắt cờ. Một bản 5B dùng cache có thể tin nhầm quyền đọc email. | T:159. `A/collection_policy.py:622,700–728,1070–1109` | Không coi việc bảo toàn khóa lạ là đủ. Ràng buộc cờ với lần xác minh thực sự hiểu cờ hoặc buộc xác minh mới trước đọc nhạy cảm khi dùng chung trạng thái. |
| CD-29 | **Critical** | U2 | Thiếu đường `account/read` thứ ba trong `provider_status.py`. Một lần đọc B ở đường này giữa phiên A có thể không được ghi, dẫn đến gắn nhầm lượt. | S:206. T:53,68. `A/provider_status.py:628–650`, `A/report.py:809–815` | Bổ sung đoạn xử lý kết quả đọc tại đường này, dùng cùng cơ chế kiểm quyền và ghi nhận. |
| CD-30 | **Critical** | U2 | `_identity` trả `None` khi thiếu hoặc sai email dù vẫn có user ID. SPEC yêu cầu mọi lần đọc có user ID được xét khi phát hiện đổi tài khoản. | S:206. `A/codex_account_snapshots.py:74–87,90–95`, `desktop_codex_status.py:66–72` | Quan sát user/workspace từ kết quả gốc trước khi `_identity` loại dữ liệu. Giữ nguyên kiểm an toàn của đường hạn mức. |
| CD-31 | **Required** | U2 | Hai hàm đọc Codex chưa có vé trong chữ ký. `guarded_accounts_check` có vé nhưng chỉ truyền `allowed_tools`. `collect_snapshot` cũng chỉ nhận mốc `since`. | `A/desktop_accounts.py:97–106,271–301`, `desktop_codex_status.py:49`, `__main__.py:464–469` | Liệt kê caller, truyền ngữ cảnh ghi được kiểm quyền tới từng lần đọc. Không dùng biến toàn cục giữ vé cũ. |
| CD-32 | **Required** | U2 | `codex_cut` chỉ quy định `None` là cả phiên thuộc người mở, không quy định biểu diễn cả phiên chưa gắn khi lịch sử bị cắt. PLAN còn thiếu điều kiện “đã thực sự bỏ lịch sử”. | S:206. T:62–69,160 | Thêm cờ đã cắt lịch sử và kết quả có thể biểu diễn không gắn lượt nào. Không loại phiên chỉ vì nó mở trước lần đọc đầu tiên thông thường. |
| CD-33 | **Required** | U3 | `reader.py` hiện tạo `digest("codex-creator-group", ...)`, không phải `ref` mới. Dùng thẳng `creator_groups.ref` làm `ref` sẽ không ghép được sổ email. | `A/reader.py:221–234`, `validation.py:421–433,855–856`, `contract.py:141–142` | Phân biệt ref dùng cho báo cáo cũ và ref gửi 5B. Tạo ref mới từ hai mã gốc ở lúc còn dữ liệu. |
| CD-34 | **Required** | U4 | `UsageLedger.accounts_by_match_key(keys) -> dict[str,str]` chỉ trả một chuỗi. U3–U4 lại yêu cầu mỗi nhóm chỉ có `ref`, `events`, `total`. Không có đường rõ ràng chuyển email Claude tới U6. | T:78,91,112–116. `A/claude_usage.py:33–45,173–200` | Chốt kiểu trả về gồm `ref` và email chuẩn hóa cho mỗi khóa, hoặc một bảng tra email riêng chỉ sống trong lượt được phép. |
| CD-35 | **Required** | U4 | `_store_request` so tuple nguyên vẹn, tính `sum(fields[-4:])`. Thêm hai cột vào cuối tuple sẽ phá so trùng và phép tính token. Dòng cũ có hai cột `NULL` cũng có thể bị cách ly nhầm khi nhận lại. | `A/claude_usage.py:263–267,289–315` | Giữ nguyên tuple dữ liệu gốc, truyền hai khóa dẫn xuất riêng. Test nhận lại dòng trước migration không thành conflict. |
| CD-36 | **Required** | U4 | Khóa ghép phía log có sẵn trong SQLite `events.request_hash`. Bộ đọc `_report` hiện chỉ SELECT `id, payload, sidechain`. | `A/adapters.py:304–306,342`, `store.py:29–31,119–120`, `validation.py:779–805` | Đọc thêm `request_hash` từ tập sự kiện đã đếm. Loại workflow theo `agent_kinds`, đối chiếu với `be_batch._source_day`. |
| CD-37 | **Required** | U4 | `request_key` là PRIMARY KEY và được băm từ chính request ID. Hai bản ghi bình thường cùng request ID sẽ bị khử trùng hoặc cách ly trước khi có hai dòng cùng khóa ghép. VD-32b chưa nói cách dựng dữ liệu. | `A/claude_usage.py:33–45,182–191,289–300` | Dựng ca bất thường bằng fixture SQLite có hai `request_key` khác nhau cùng `match_key`, tách khỏi ca nhận qua parser thật. |
| CD-38 | **Required** | U5 | Cần truy vấn bảng `events` theo `id`, không có cột `events.event_id`. `invocation_events` mới có `event_id`. Tính ổn định trước/sau và xóa nhãn khi xung đột nằm trong logic ghi hiện tại. | `A/agy_invocation.py:171–174,208–209,248–260,315–326,345–346` | Ghi rõ JOIN theo `events.store = invocation_events.store AND events.id = invocation_events.event_id`. Chỉ dùng nhãn còn hợp lệ. |
| CD-39 | **Required** | U6–U7 | `upload` tạo `needed_pairs`, có thể `break` trước khi dựng dữ liệu, sau đó truyền bộ lọc vào `build_days_with_missing`. Không thể phát hiện ngày đã xong cần bổ sung bằng cách chỉ sửa đoạn sau khi dựng danh sách đã lọc. | `A/be_uploader.py:523–546`, `be_batch.py:125–127` | Đổi thứ tự dựng toàn cửa sổ → xác định cần gửi → lọc, giữ nguyên giới hạn `sent_ok_dates` khi dựng lại. |
| CD-40 | **Required** | U7 | `_load_checkpoint` trả object mới chỉ chứa các khóa cũ. Mỗi lần tải lại sẽ mất hai khóa mới nếu chỉ sửa `_save_checkpoint`. Cuối lượt còn tải lại lần nữa. | `A/be_uploader.py:291–321,632–639` | Đọc, kiểm kiểu, cắt ngày hết hạn và ghi lại hai khóa mới ở tất cả đường tải checkpoint. |
| CD-41 | **Required** | U7 | `_record_batch` đưa cả ngày `REJECTED` vào `sent_ok_dates`, có một số mã từ chối được đánh dấu done. Không được coi các trạng thái đó là đã nhận email. | `A/be_uploader.py:28,584–605` | Cập nhật `pendingRefs` và `sentUnattributed` theo đúng payload nhận `ACCEPTED` hoặc `UNCHANGED`, độc lập với `done`. |
| CD-42 | **Critical** | U8 | Không liệt kê `desktop_worker.py`. Worker chỉ giữ `collected_snapshot` cuối cùng. Khi lô 1 có email được nhận, lô 2 bị 403 rồi dựng lại không email, snapshot đầu bị ghi đè. HTML không thể phản ánh chính xác từng request đã nhận. | S:212–221. `A/desktop_worker.py:630–644,862–872,906–910,938–956`, `be_uploader.py:584–605,640–649` | Giữ bản chiếu payload đã nhận trong bộ nhớ riêng cho HTML, theo từng ngày và lần gửi. Không đưa email vào `days`, JSON trả về, checkpoint hay log. |
| CD-43 | **Required** | U8 | `docs/RUNBOOK-IT.md` không tồn tại tại `25db40f`. HTML hiện còn nói mọi số liệu chỉ ở máy, không gửi đi. | T:138–142. `A/report_html.py:1921,1941`, cây Git Tool tại `25db40f` | Xác định tạo runbook mới hay dùng tệp T3 sẽ tạo. Sửa cả phần mô tả nguồn và tiêu đề privacy trên HTML. |
| CD-44 | **Optional** | U2–U8 | Danh sách nơi được có email tại T:24 bỏ sót kho Codex cũ và những đường hiển thị hạn mức đang được phép giữ nguyên. | `A/__main__.py:464–473`, `usage_retention.py:83–100`, S:208 | Tách danh sách dữ liệu mới phục vụ gửi khỏi kho cục bộ hiện hành. |

### Những cơ chế Tool cần giữ nguyên

- `contract.digest` tại `A/contract.py:141–142` đã trả SHA-256 hex đúng định dạng.
- `be_client.py:69–89` lọc lỗi máy chủ thành HTTP status và mã ổn định. Có thể tận dụng để kiểm VD-39.
- `be_uploader.py:337–375` đã chia lô khi 413 và gọi callback riêng cho từng phần.
- `be_uploader.py:616–623` đã có ngân sách dựng lại một lần, kiểm cùng ghi danh và tập công cụ không mở rộng.
- `collection_policy.py:26,1084–1093` đã kiểm cache tối đa 15 phút bằng hai đồng hồ.
- `enrollment.py:13–23,424–503,973,1239,1472–1473` đã có cơ chế xóa runtime khi gỡ, ghi danh và gắn lại. Cần dùng đúng đường này.
- `be_batch.py:17–21` đã loại nguồn Antigravity khác `agy-cli`. Test bộ gắn tài khoản vẫn cần gọi trực tiếp để bắt bỏ lọc bên trong.
- `be_batch.py:59–81` đã trừ phần workflow và xử lý nguồn không đọc được. Phần chia tài khoản phải đồng nhất với cách tính đó.

---

# Vai 3 — egm-implementation-readiness

## 3.1. Các vấn đề chặn thực hiện

| Mã | Mức | Vị trí | Vấn đề và ví dụ cụ thể | Bằng chứng tệp:dòng | Cách sửa ngắn nhất |
|---|---|---|---|---|---|
| RN-1 | **Critical** | T7, T9, T12 | Chưa có một định nghĩa thống nhất cho người được tính ngày dùng. Làm đúng chữ SPEC §5 vẫn có thể bỏ Minh ở VD-5g, 5h. | S:39–56,166,177–180. B:169–179,244 | Giải quyết DS-1 trước T7. Thêm test cùng một tình huống đi qua GET, evidence và event. |
| RN-2 | **Critical** | T7 | Mapping tự động, mapping đã gỡ, mapping trùng quyền, mapping trùng email công việc chưa có bộ VD xung đột. Coder phải tự quyết luật thu hồi nếu chỉ dựa vào câu “dùng lại cách khớp”. | S:47–57. PB:22–23,38–46 | Bổ sung bảng ưu tiên và VD xung đột sau khi hỏi Owner. |
| RN-3 | **Critical** | T12 | Việc tìm cặp xảy ra trước `lockUsageEvidence`. Mapping hoặc quyền có thể thay đổi giữa lúc lấy dữ kiện và lúc listener đọc evidence. Có thể khóa Minh nhưng khi đọc lại ngày đã chuyển sang Hà. | S:59,164–166. B:243–245. `O/usage-rules/usage-rules.repo.ts:24–46` | Chốt phạm vi nhất quán và cách xử lý thay đổi danh tính đồng thời. Thêm test giao dịch thay mapping ngay giữa hai bước. |
| RN-4 | **Required** | T12 | Chưa rõ ngày có thay đổi một công cụ có làm phát cặp cho công cụ khác không đổi trên cùng ngày hay không. Mã hiện theo khóa `tool|date`. SPEC dùng từ “ngày có đổi”. | S:163,166. `U/ai-usage/ai-usage-batch.service.ts:104–117,170–176` | Chốt xét theo cặp công cụ–ngày có đổi sau gộp. Thêm VD nhiều công cụ, chỉ một công cụ đổi. |
| RN-5 | **Required** | T12 | `responses` của tài khoản cho phép bằng 0. Một email đồng nghiệp 0 lượt trong ngày có Gmail 10 lượt không được tạo ngày dương hay phát cặp đồng nghiệp. PLAN chỉ nhấn mạnh ngày dương. | S:118,166,182–183. B:244 | Lọc `account.responses > 0` trước khi cộng người được tính hoặc tạo `otherAccountDates`. Thêm VD 0 lượt, token dương. |
| RN-6 | **Required** | T13 | `valid_to` không luôn tồn tại. Offboarding hỗ trợ người chưa xếp phòng và hủy lần xếp phòng đầu tiên trong tương lai. Hai API mới chưa nói cách xử lý ca này. | S:171. `src/modules/personnel/offboarding/offboarding-preconditions.service.ts:88–110`, `offboarding-endings.service.ts:43–52` | Chốt xử lý người đã nghỉ không có placement. Không suy diễn ngày từ `updated_at`. |
| RN-7 | **Required** | T13 | Chưa định nghĩa “số người” trong audit khi một người có trên 5.000 dòng hoặc nhiều người cùng một lô. `SKIP LOCKED` có thể bỏ lại bản ghi sau lượt chạy dù tiêu chí hoàn thành nói không còn dòng nào. | S:29,172. B:266. `U/collector-retention/collector-retention.repo.ts:6,24–37` | Quy định số người thực sự bị xóa trong từng audit. Thêm ca nhiều lô, chạy lại và khóa cạnh tranh. |
| RN-8 | **Required** | T14 | Không xác định “5 ngày làm việc gần nhất” bao gồm hôm nay, loại ngày nghỉ công ty hay chỉ cuối tuần. Seed dựng qua nhiều `run`, mỗi lần có `generatedAt` riêng. | S:380. `src/cli/seed/steps/collector-history.policy.ts:12–23,48–69` | Tính tập năm ngày từ một mốc chung của fixture, dùng cùng tập cho mọi lô. Ghi rõ lịch và quy tắc D0. |
| RN-9 | **Required** | T14 | SPEC yêu cầu notice cũ được nâng phiên bản. PLAN chỉ ghi chỉnh fixture. `notice()` hiện trả conflict ngay khi khác nội dung. | S:382. B:276. `src/cli/seed/steps/devices.steps.ts:167–182` | Tạo nhánh nhận diện đúng fixture cũ rồi publish phiên bản mới. Không tự ghi đè notice tùy chỉnh. |
| RN-10 | **Critical** | U1–U6 | Cờ tắt phải chặn đọc để gửi, nhưng U2–U5 chưa có đường truyền vé xuyên suốt. Dữ liệu có thể được đọc rồi U6 mới bỏ trường. | S:208. T:44–48,68,112–119. `A/be_uploader.py:401–412,538–545`, `report.py:775–777` | Đưa điều kiện cho phép đọc xuống trước bộ đọc, trước tra sổ và trước ghi bảng cặp. Kiểm bằng spy từng đường. |
| RN-11 | **Critical** | U2, U7 | `ai-accounts.json` hỏng được coi là trống. Trường hợp này không lưu lịch sử chuyển tài khoản. Khi một cặp cũ được biết lại, các lượt từng thuộc người khác có thể bị gắn lại sai. | T:160. S:206,210 | Chốt trạng thái mất lịch sử khác với chưa từng có lịch sử. Thêm VD hỏng sổ sau khi đã ghi nhận chuyển tài khoản. |
| RN-12 | **Required** | U4–U6 | Thiếu quy ước tên công cụ trong `digest`. Log Claude dùng provider `"claude"`, wire dùng `"CLAUDE_CODE"`. Không chốt thì hai phía Tool có thể sinh ref khác nhau dù cùng tài khoản. | S:195–201. `A/be_batch.py:10`, `adapters.py:305`, `contract.py:141–142` | Quy định dùng mã công cụ wire cho ref tài khoản. Không đổi đối số băm request ID của log Claude. |
| RN-13 | **Required** | U4–U6 | Email Codex qua regex hiện tại có thể dài hơn 254 hoặc không qua validation BE. Không có quy tắc offline cho email đọc được nhưng không gửi được. Một tài khoản sai có thể làm cả lô 422. | S:118–120,209. `A/codex_account_snapshots.py:23,80–85` | Chốt xử lý email không đủ chuẩn trước khi dựng wire. Với ref hợp lệ, hướng an toàn là gửi `email=null` và đánh dấu chờ bổ sung. |
| RN-14 | **Required** | U7 | Checkpoint cũ hoặc ngày gửi khi cờ tắt không có `sentUnattributed`. Không thể biết ngày `done` nên so với 0, so với toàn bộ responses hay bỏ qua. | T:128–132,158–159. S:210,229–233 | Ghi giá trị khởi tạo và cách cập nhật cho lần gửi không `accounts`, tách khỏi các ngày đã gửi có breakdown. |
| RN-15 | **Required** | U7 | Ngày được nhận nhờ Claude, trong khi Codex có đúng ref và email trong request nhưng bị BE bỏ vì nằm ngoài allowlist lịch sử. Tool chỉ có biên nhận ngày. | S:162,210,212. `U/ai-usage/ai-usage-day.policy.ts:70–75` | Nêu giới hạn xác minh. Chốt `pendingRefs` theo request được nhận ở cấp ngày như SPEC, thêm VD công cụ bị bỏ riêng. |
| RN-16 | **Required** | U8 | Chưa chỉ rõ kết quả HTML khi đã nhận một số ngày rồi dừng do 422 hoặc lỗi hợp đồng khác. Bảng §6 chỉ liệt kê 401, 403, đổi ghi danh và mã 6. | S:214–219. `A/desktop_worker.py:938–962` | Bổ sung hàng lỗi hợp đồng, kế thừa hành vi không tạo HTML mới của 5A nếu đó là chủ đích. |
| RN-17 | **Required** | §7 | SPEC vừa nói hỗ trợ BE cũ chạy trên schema mới, vừa nói không thể quay lui sau khi evidence có trường mới. Hai cột mới tương thích ghi chưa đủ an toàn vận hành. | S:139,233–234,372. `O/ghost-seat/ghost-seat-evidence.json.ts:54–86` | Ghi mốc không thể rollback rõ trong runbook. Test reader BE cũ với evidence mới và giới hạn kết luận tương thích. |
| RN-18 | **Required** | Hai PROMPT | Điều kiện khởi động chưa đạt. `origin/dev` vẫn chứa SPEC 0.3, chưa có hai PLAN tại vị trí yêu cầu. | PB:7–10, PT:7–11, `origin/dev:docs/reviews/packages/d5b-tai-khoan-ai-2026-12-25/SPEC-5B.md:1` | Đưa đúng bộ tài liệu đã duyệt lên revision dùng để khởi động trước khi giao Neon. |

## 3.2. Tính lại VD chịu ảnh hưởng của 0.8

Giả định chung khi tính: `@congty.vn` nằm trong tập domain vì có email công việc của Lan. Không có mapping ẩn ngoài dữ liệu VD. Khi dựng fixture integration phải ghi rõ điều kiện này.

### VD-5 đến VD-5i

| VD | Kết quả tính lại | Nhận định |
|---|---|---|
| VD-5 | Dòng 3. `COLLEAGUE`, Minh có ngày, Lan không, số ngày ngoài bằng 0 | Đúng phép tính. Muốn đọc `otherAccountDays` trong đề nghị phải bổ sung nguồn âm hoặc kiểm trực tiếp dữ kiện |
| VD-5b | Dòng 3 thắng dòng 6. Minh có ngày, Lan không | Đúng bảng. Hãng có thể báo `AMBIGUOUS` |
| VD-5c | Dòng 3. Minh và Hà mỗi người có một ngày | Đúng nếu có hai thuê bao khác nhau, không có mapping thay đổi giả định |
| VD-5d | Dòng 4. Không tính Hà hoặc Lan. Khi thêm quyền cá nhân cho Minh, dòng 3 thắng | Đúng bảng. Phải dựng quyền máy đúng `isMachineAccount`, không chỉ dựa trên tên tài khoản |
| VD-5e | Dòng 2. Chỉ Lan có ngày | Đúng quy tắc dừng đầu tiên |
| VD-5f | Dòng 7. `UNKNOWN` năm ngày, Lan có năm ngày dương, không còn G3. IT vẫn thấy email | Đúng nếu `congty.vn` còn trong DB |
| VD-5g | Dòng 5 khi mapping hiệu lực. Gỡ thì dòng 8, `OTHER`. Mapping ở ứng dụng khác không áp dụng | Đúng về nhóm. Sau gỡ mapping thật có thể xuất hiện `OPEN`, không được suy ra lập tức đủ điều kiện G3 |
| VD-5h | Dòng 6. Minh có ngày, Lan không | **Fixture chưa kín**. Bối cảnh chung đã cấp Minh `minh@congty.vn`. Phải nói thay quyền cũ, nếu không dòng 3 thắng và test không kiểm được dòng 6 |
| VD-5i | Dòng 8. `x@gmail.com` khác `an@gmail.com`, Gmail không trở thành domain công ty | Đúng. Thêm ca dùng chính `an@gmail.com` để chứng minh dòng 6 trước dòng 7 |

### VD-6 đến VD-6e

| VD | Tính lại | Nhận định |
|---|---|---|
| VD-6 | 09/12 `UNKNOWN`, 10/12 `OWN`, 19/12 `OWN`, 20/12 `UNKNOWN` | Đúng khoảng nửa mở. Cả bốn ngày Lan đều có ngày dương ở mức nhân viên |
| VD-6b | 14/12 Lan có. 15/12 Minh có, Lan không | Đúng nếu fixture kết thúc quyền Lan và cấp lại đúng cùng identifier, không còn quyền Lan khác cùng email |
| VD-6c | 11/12 `OWN`, ngày dương của người nhưng không tính cho chuỗi seat bắt đầu dùng được 13/12 | Cần ghi rõ thay quyền chung và `usableOn` thực tế là 13/12 |
| VD-6d | Chưa hoàn thành, hai ngày `UNKNOWN`. Sau hoàn thành, 11/12 `UNKNOWN`, 13/12 `OWN` | Đúng về nhóm. Cần phân biệt `usableOn` của chuỗi cũ và ngày hiệu lực của quyền mới |
| VD-6e | Lan và Minh đều có ngày 20/12 trên hai đăng ký riêng | Khớp phép so hiện hành `usage-evidence.service.ts:160–166`. Cần fixture đúng thời điểm bàn giao và hai lô hợp lệ |

**Điểm dễ bỏ sót:** VD-6 và VD-6d đều có thể cho cùng tập ngày dương dù hàm tính sai nhóm. Test chỉ kiểm `activeDates` không đủ bắt MUT-4.

### VD-14 đến VD-14e

| VD | Kết quả tính lại | Điều kiện kiểm |
|---|---|---|
| VD-14 | Ban đầu Lan có một ngày nhờ ref không email. Sau bổ sung, Minh có ngày, Lan mất ngày, đề nghị Minh đóng `NEGATED`, gửi lại `UNCHANGED` | Cần kiểm Lan mất ngày trong evidence, không chỉ trạng thái đề nghị Minh |
| VD-14b(a) | Ngày 15/12 sau quyết định 10/12. Giữ `RECLAIM_DECIDED`, gắn cờ 15/12 | Đúng `reactionToActivity` |
| VD-14b(b) | Ngày 09/12 trước quyết định. Không gắn cờ, không đóng | Đúng |
| VD-14c | Lô Lan có `(A,Lan)`, `(A,Minh)`, `(B,Lan)`. Lô Minh có `(A,Lan)`, `(A,Minh)`, `(B,Minh)`. Tổng bốn đề nghị đều bị phủ định | Đúng nếu tập cặp được kiểm riêng trước khi khóa và sau `lockMany` |
| VD-14d | Sau rollback savepoint, quét tuần vẫn phải chờ khóa. Sau commit, quét đọc dữ liệu mới | Đúng thứ tự được yêu cầu. Cần chứng minh chờ đúng advisory lock |
| VD-14e | Lần 1 tổng 6, chưa gắn 6. Lần 2 tổng 6, tài khoản Minh 6. Sau gộp chưa gắn vẫn 6, `attributed_responses=0`. Minh và Lan đều có ngày | Đúng. GET có thể hiện 6 lượt Minh cộng 6 chưa gắn dù tổng công cụ chỉ 6 |

Bằng chứng tính phản ứng tại `O/usage-rules/usage-assessment.policy.ts:250–262` và `usage-negation.service.ts:162–174`.

**Thiếu VD quan trọng:** lặp lại VD-14 nhưng Minh chỉ được xác định qua dòng 5 hoặc dòng 6. Hiện toàn bộ VD-14 có thể xanh dù T12 chỉ báo người có quyền ghi đúng email.

### VD-19 và VD-19b

| VD | Phép tính | Kết quả |
|---|---|---|
| VD-19 ngày 19/12 | Ngày làm cuối 20/11, `valid_to=21/11`. Ngưỡng `19/12 − 29 = 20/11` | Chưa xóa |
| VD-19 ngày 20/12 | Ngưỡng `20/12 − 29 = 21/11` | Xóa đăng ký của Lan trên K và L. Minh còn nguyên |
| VD-19b | Quá 40 ngày nhưng chưa `TERMINATED` | Không xóa theo nhánh nghỉ việc |

Tôi đã tính lại các mốc bằng phép toán ngày trong bộ nhớ.

Cần bổ sung cho VD-19:

- Dòng `intake_rejections` của Lan, bao gồm trường hợp thiếu registration ID.
- Dòng đúng trước và sau mốc 30 ngày.
- Đăng ký cũ trên K đã kết thúc lâu trước ngày nghỉ.
- Một đăng ký khác trên L vẫn thuộc Minh.
- Một ngày sử dụng của Minh trên máy Lan.
- Dữ liệu dưới sáu tháng để nhánh xóa sáu tháng không làm test xanh nhầm.
- Chạy lại job, không phát sinh audit xóa giả.

### Các VD khác dùng hoặc phụ thuộc `@congty.vn`

| VD | Kết quả tính lại |
|---|---|
| VD-1 | 2 `OWN`, 8 `OTHER`, 2 `UNKNOWN` theo ref và 1 chưa gắn. Lan có 3 lượt không rõ khi xét ngày |
| VD-2a | Nguồn âm từ 24/08 đến 21/12 có 120 ngày bao phủ. Lan không xuất hiện và năm ngày Gmail không tính ngày dương. G3 `ACTION`, `otherAccountDays=5` |
| VD-2b | Từ sau 07/10 đến hết 21/12 đúng 75 ngày. G4 `REVIEW`. Gmail ngày 30/07 bị loại theo `usableOn`, còn 5 |
| VD-2c, 2d | Thiếu nguồn có thể kết luận âm hoặc nguồn hãng quá cũ, không sinh đề nghị |
| VD-3 | 20/12 có một lượt chưa gắn nên Lan có ngày dương. Năm ngày Gmail trước đó vẫn là ngày ngoài |
| VD-4 | Ngày 18/12 có lượt không mang `accounts`, Lan có ngày. Ngày 19/12 bằng 0 không tạo ngày dương |
| VD-7c | Hai email sau NFKC, trim và lowercase bằng nhau. Không conflict, lần hai `UNCHANGED` nếu số và coverage không đổi |
| VD-8b | Hai ref mỗi ref 5, `unattributedResponses=5`, tổng công cụ 10. Lan có ngày |
| VD-8f | Chưa gắn theo phép trừ bằng 0, nhưng ref không email có 5 lượt nên Lan vẫn có ngày |
| VD-8g | Tổng 12, chưa gắn 8, `attributed_responses=4` ở cả hai thứ tự |
| VD-8h | Sau BE cũ tăng tổng 8 lên 12, attributed vẫn 8 nên chưa gắn 4. Gửi lại 8 không làm giảm phần này |
| VD-12 | Minh chưa từng giữ L thì `/me` trả 404. Nếu Minh đã từng giữ L thì chỉ trả đăng ký Minh. Cần tách fixture này khỏi VD-6e |
| VD-13 | Trưởng phòng chỉ có `otherAccountDays` thêm vào evidence hiện hành. Không thêm trường vào từng phần tử `sources[]` |
| VD-16 | `OTHER` trên máy 1 cùng `OWN` trên máy 2 thì Lan có một ngày dương, ngày ngoài bằng 0 |
| VD-16b | Minh có một ngày dù xuất hiện ở hai máy |
| VD-16c | Hai máy Gmail ngày 19 chỉ tính một ngày ngoài. Ngày 18 Gmail và tài khoản Minh vẫn tính một ngày ngoài. Tổng 2 |
| VD-18, 18b | Evidence cũ thiếu thuộc tính được đọc ra `null`, bằng chứng mới có 0 giữ số 0 |

Lưu ý với VD-5, VD-16, VD-16c: nếu kiểm trực tiếp thuộc tính trên **đề nghị**, fixture phải tạo được đề nghị. Khi có ngày dương gần đây hoặc không có nguồn âm thì nên kiểm `otherAccountDates` ở tầng evidence và kiểm phép dựng snapshot riêng.

---

## 3.3. Kiểm từng vế MUT

Ký hiệu **Đỏ** là VD đủ khả năng phân biệt hành vi đúng và hành vi bị đột biến nếu có assertion đúng mức. Đây là kết luận phân tích tĩnh, chưa phải kết quả chạy mutation thực tế.

### MUT-4, MUT-12, MUT-14, MUT-15

| MUT | Vế | VD được chỉ | Khả năng bắt | Vấn đề cần bổ sung |
|---|---|---|---|---|
| 4.1 | Bỏ kiểm hiệu lực | 6, 6b | Đỏ có điều kiện | VD-6 phải kiểm nhóm 09 và 20. Chỉ kiểm ngày dương sẽ lọt |
| 4.2 | `validUntil` bao gồm ngày cuối | 6, 6b | Đỏ | VD-6 kiểm nhóm 20/12. VD-6b kiểm Lan không được tính ngày 15/12 |
| 4.3 | Email công việc trước chủ | 5b | Đỏ | Kiểm cả người được tính và người không được tính |
| 4.4 | Chuyển gói tính từ `validFrom` | 6d | Đỏ có điều kiện | Phải kiểm nhóm và khoảng từ API licensing. Nếu chỉ xét ngày dương sẽ lọt |
| 12.1 | Tính cho người phụ trách tài khoản máy | 5d | Đỏ | Kiểm Hà không có ngày ở ca chỉ quyền máy |
| 12.2 | Xét email công việc trước tài khoản máy | 5d | Đỏ | Kiểm Lan không có ngày dù trùng email công việc |
| 14.1 | Bỏ dòng domain công ty | 5f | Đỏ | Kiểm `UNKNOWN`, email IT thấy và G3 không sinh |
| 14.2 | Gmail trở thành domain công ty khi có nhân viên dùng | 5i | Đỏ ở integration | **Không bắt được tại unit T7** nếu `onCompanyDomain` đã được truyền là `false` |
| 14.3 | Bỏ mapping | 5g | Đỏ | Bắt được nếu fixture email không thuộc quyền, hồ sơ hay domain công ty |
| 14.4 | Mapping đã kết thúc vẫn tính | 5g | Đỏ ở integration | Unit nhận `mappedEmployeeId=null` không kiểm được điều kiện `endedAt` của repo |
| 14.5 | Mapping không xét ứng dụng | 5g | Đỏ có điều kiện | Cần mapping đang hiệu lực ở ứng dụng B trong khi kiểm A. Không dùng luôn mapping đã kết thúc |
| 15.1 | Xóa theo máy thay cho đăng ký | 19 | Đỏ | Bắt trường hợp xóa Minh trên L. Bổ sung fixture K có người kế nhiệm để kiểm đủ |
| 15.2 | Bỏ điều kiện `TERMINATED` | 19b | Đỏ có điều kiện | Cần dữ liệu collector thực sự còn tồn tại và một placement đã đóng đủ ngày |
| 15.3 | Xóa sớm một ngày | 19 | Đỏ | Ngày 19/12 phải kiểm còn đủ mọi bảng |

**Lỗi trong PLAN:** B:181 yêu cầu chạy MUT-14 ngay tại spec hàm thuần. Ít nhất các vế 14.2, 14.4 và 14.5 nằm ở khâu đọc dữ kiện. Một test chỉ truyền `AccountFacts` đã tính đúng sẽ không bắt được lỗi của truy vấn DB hoặc `isCompanyAccount`.

Cần chia nơi chạy MUT giữa T7 unit, T7 integration lấy dữ kiện và T9 integration bằng chứng.

### MUT-20 đến MUT-25

| MUT | Vế | VD được chỉ | Khả năng bắt | Vấn đề cần bổ sung |
|---|---|---|---|---|
| 20.1 | Gửi `accounts` khi cờ `false` | 30 | Đỏ | FakeBe phải ghi nhận cả trường rỗng `[]` là đã gửi |
| 20.2 | Đọc và ghi sổ trước, sau đó mới bỏ trường | 30 | Đỏ có điều kiện | Spy phải bao phủ toàn bộ các đường đọc phục vụ gửi, không chỉ kiểm sổ không có dòng mới |
| 21.1 | Ref Codex bỏ mã người dùng | 31b | Đỏ | `(u1,w1)` và `(u2,w1)` sẽ trùng. Nên thêm đột biến bỏ workspace |
| 21.2 | Hai cách băm Claude khác nhau | 32 | Đỏ | Phải đi qua JSONL và parser sổ thật, không chèn sẵn khóa băm bằng hàm đang test |
| 21.3 | Lấy token từ sổ | 32 | Đỏ | 3 lượt log là 300 token, lấy sổ thành 900 |
| 22.1 | Bỏ kiểm email sau lần gọi | 34 | **Chưa bảo đảm đỏ** | Nếu chỉ sửa bộ gắn tài khoản thì `events.email` đã được tầng ghi loại trước. Phải làm đột biến ở logic tạo nhãn và đi qua chuỗi gọi thật |
| 22.2 | Nhận `agy-app` | 34 | Đỏ có điều kiện | Gọi trực tiếp bộ gắn với event hợp lệ. Bộ lọc sẵn có ở `be_batch.tool_key_of` có thể che lỗi |
| 23.1 | 403 rồi gửi bản bỏ email dù phiên không `ACTIVE` | 35 | Đỏ | Kiểm số POST thực tế ở cả `AWAITING_ACKNOWLEDGEMENT` và `COLLECTION_STOPPED` |
| 24.1 | Bỏ danh sách ref thiếu email | 36 | Đỏ có điều kiện | Ngày phải thực sự done, không có lý do gửi lại khác. Assert payload có đúng email mới |
| 24.2 | Xóa ref khi ngày được nhận nhờ công cụ khác | 36b | Đỏ có điều kiện | Ca b phải kiểm ref còn trong checkpoint, sau đó phục hồi log và chứng minh vẫn gửi được |
| 25.1 | Bỏ hai lần đọc của lượt thăm dò hỏng | 33c | **Không đỏ với cách test T:67** | Gọi thẳng AccountBook bỏ qua chỗ đột biến. Phải chạy qua `snapshot_from_session` hoặc `read_status` thật |
| 25.2 | Xóa lịch đọc sau 14 ngày | 33d | Đỏ có điều kiện | Phải chạy logic dọn sổ thật với đồng hồ giả tới 20/12. Không chỉ truy vấn sổ nguyên vẹn hai lần |
| 25.3 | Lấy email lần gọi thay cho nhãn đối soát | 34 | Đỏ | Fixture cần `invocations.email_before/after` còn đầy đủ nhưng `events.email=NULL` |
| 25.4 | Bỏ lần đọc thiếu workspace | 33e | Đỏ ở policy nếu truyền đúng dữ kiện | Cần test thêm đường parser thật để phát hiện việc `_identity` loại mất user ID |
| 25.5 | Không gửi lại khi phần chưa gắn tăng | 33f | Đỏ có điều kiện | Hôm trước phải done, ref cũ đã có email, tổng không đổi, chỉ thay đổi số chưa gắn |

### Những đột biến còn thiếu

| Mã đề xuất | Lỗi cần bắt | Ca kiểm ngắn nhất |
|---|---|---|
| RN-19 | Dòng 6 không bao giờ chạy | VD-5h xác nhận không còn quyền ghi đúng email công việc |
| RN-20 | Chỉ báo chủ theo quyền, bỏ người từ mapping hoặc email công việc | Hai biến thể VD-14 dùng dữ kiện VD-5g và 5h |
| RN-21 | Bỏ qua trạng thái mapping đã gỡ khi email trùng hồ sơ | Gỡ mapping thật rồi dùng lại cùng email trên Tool và báo cáo hãng |
| RN-22 | Tính người có dòng tài khoản 0 lượt | Một Gmail 10 lượt, một ref `OWN` 0 lượt |
| RN-23 | Không trừ ngày hãng có hoạt động khỏi số ngày ngoài | Gmail năm ngày và báo cáo hãng hoạt động trùng hai ngày, kỳ vọng còn 3 |
| RN-24 | Chỉ dùng trang GET của máy đang hỏi để tính evidence | Minh chỉ có lượt trên máy Lan, hỏi Minh riêng và cả nhóm |
| RN-25 | Không xoay epoch khi cờ đổi | VD-35b(a), giữ nguyên mốc xác nhận, chỉ đổi cờ |
| RN-26 | Tạo HTML từ snapshot cuối | Lô 1 đã nhận email, lô 2 bị 403 rồi nhận bản không email |
| RN-27 | Xóa toàn bộ email khi một ref xung đột | Cùng ngày có hai ref, một ref conflict, ref kia vẫn hợp lệ |
| RN-28 | Đánh dấu gửi bổ sung thành công khi request bị từ chối | Ngày `REJECTED` có trong `_DONE_REJECT_REASONS`, ref phải còn chờ |

## 3.4. Kiểm thứ tự công việc và các điểm dừng

| Mã | Mức | Vị trí | Phụ thuộc sai hoặc còn thiếu | Cách sửa ngắn nhất |
|---|---|---|---|---|
| RN-29 | **Required** | T2 → T3 | T2 chạy VD-11 và 11f HTTP, trong đó kỳ vọng phiên trả cờ mới. T3 mới thêm trường phiên. | T2 chỉ kiểm publish, validate, reset. Hoàn tất assertion phiên tại T3 |
| RN-30 | **Required** | T4 → T5 | T4 giao `UsageToolInput.accounts`, nhưng tệp định nghĩa nằm trong T5. | Chuyển phần kiểu đầu vào sang T4 |
| RN-31 | **Required** | T5 → T8 | VD-8b, 8g có kết quả GET nhưng GET thuộc T8. | T5 kiểm DB và outcome, T8 đóng phần GET, ghi rõ VD mới hoàn tất ở T8 |
| RN-32 | **Required** | T7 → T9 | T7 yêu cầu chạy đủ MUT-4, 12, 14 tại unit. Một số lỗi nằm trong truy vấn và kết hợp evidence. | T7 thêm integration cho `factsOf`, phần còn lại đóng T9 |
| RN-33 | **Required** | T9 → T10 | MUT-1 chỉ VD-2a, nhưng VD-2a được giao T10. MUT-11 còn yêu cầu số ngày trong snapshot. | Chuyển phần kiểm đề nghị và snapshot sang T10 hoặc viết test tương đương về dữ kiện ngay T9 |
| RN-34 | **Required** | T9 → T10 | `otherAccountDates` bắt buộc làm hỏng một số fixture snapshot và seat service trước khi đến T10. | Cập nhật fixture liên quan cùng T9 |
| RN-35 | **Required** | T10 → T11 | Test cũ về exact-object trưởng phòng và mô tả nhãn có thể đỏ ở các bước khác nhau. | T10 cập nhật nhãn, T11 cập nhật wire và test của cả IT lẫn trưởng phòng |
| RN-36 | **Required** | T12 → T13 | Điểm dừng 4 viết “mã sản phẩm coi như xong” khi T13 chưa thực hiện D25-19. | Bỏ câu này hoặc chuyển sang điểm dừng 5 |
| RN-37 | **Required** | U1 → U2 | U1 chưa có sổ nên chưa thể chứng minh quyền đọc qua tất cả đường. U2 chưa xác định đủ caller cần truyền vé. | U1 đóng state/epoch. U2 đóng ghi sổ và kiểm các đường đọc. U6 xác nhận toàn lượt |
| RN-38 | **Required** | U2 → U3 | U2 yêu cầu VD-33c qua AccountBook trực tiếp, không kiểm được hai lần thăm dò thật. | U2 dùng phiên app-server giả đi qua hai bộ đọc thật |
| RN-39 | **Required** | U3 → U4/U5 | U3 giới hạn dữ liệu truyền qua report đúng ba khóa. U4/U5 và U6 cần email nhưng chưa có hợp đồng truyền riêng. | Chốt cấu trúc dữ liệu trong bộ nhớ trước U3 |
| RN-40 | **Required** | U6 → U8 | U8 cần biết từng payload đã được nhận. Nếu U6 chỉ giữ receipt theo ngày như hiện nay thì U8 phải sửa lại cả đường gửi. | Thiết kế đầu ra nội bộ cho HTML tại U6. U8 chỉ dựng giao diện từ dữ liệu ấy |
| RN-41 | **Required** | B → T | PLAN T chỉ yêu cầu B qua điểm dừng 2. U9 kiểm GET vốn có ở T8. §9 yêu cầu một coder làm B rồi T3 rồi T của 5B. | Ghi rõ U9 cần B đã hoàn tất ít nhất phần GET và đấu nối. Dùng OpenAPI cuối làn B |
| RN-42 | **Optional** | U5 | PLAN ghi VD-34 đủ sáu ca nhưng bảng SPEC liệt kê nhiều hơn, gồm nguồn sai, chỉ có sổ, nhãn bị xóa và sổ cũ. | Tham chiếu toàn bộ từng vế VD-34, bỏ con số sáu |

### Thứ tự thực hiện đề nghị sau khi xử lý các điểm chặn

Không cần đảo lại toàn bộ hai PLAN.

**Backend**

1. T1 bổ sung gate Prisma.
2. T2–T3 chia test thông báo và phiên đúng thời điểm.
3. T4 đóng DTO, kiểu đầu vào và 403. T5 đóng lưu DB.
4. T6–T7 đóng dữ kiện và hàm phân nhóm, gồm test truy vấn thật.
5. T8–T9 đóng GET và evidence, cập nhật fixture tương ứng.
6. T10–T11 đóng snapshot, số ngày, quyền xem.
7. T12 đóng sự kiện và khóa, cập nhật toàn bộ caller.
8. T13 đóng xóa khi nghỉ.
9. T14 kiểm demo trên DB mới, rerun và cấu hình override.
10. T15 hoàn tất tài liệu và kiểm cuối.

**Tool**

1. U1 đóng cờ và vé.
2. U2 đóng sổ, lịch đọc và tất cả đường quan sát Codex.
3. U3–U5 đóng giao diện dữ liệu chung giữa bộ đọc và bộ dựng lô.
4. U6 đóng gửi, dựng lại, bộ nhớ chứa nội dung đã nhận phục vụ HTML.
5. U7 đóng checkpoint.
6. U8 đóng hiển thị và kiểm rò rỉ.
7. U9 ghép với BE hoàn chỉnh và kiểm bản đóng gói.

---

# Hỏi Owner

Các mục sau là hệ quả nghiệp vụ hoặc lựa chọn chưa được §9 giải quyết đủ rõ. Tôi không tự sửa quyết định Owner.

| Mã | Mức | Câu hỏi cần chốt | Hậu quả nếu giữ nguyên cách hiểu hiện tại |
|---|---|---|---|
| HO-1 | **Critical** | Dòng 5 dùng riêng mapping `MANUAL` hay tất cả mapping đang hiệu lực, kể cả `ALIAS_RULE`? | Tài khoản được hãng khớp tự động có thể giữ seat hoặc được tính cho đồng nghiệp |
| HO-2 | **Critical** | IT đã gỡ mapping thì Tool được tự khớp lại bằng email công việc hoặc quyền hay phải tôn trọng việc gỡ như hãng? | Tool và hãng có thể kết luận trái nhau ngay sau thao tác sửa sai |
| HO-3 | **Critical** | Khi mapping còn hiệu lực chỉ Minh nhưng quyền có hiệu lực chỉ Lan, kết quả nào áp dụng cho collector? | Một người có thể mất ngày dương dù báo cáo hãng đang tính cho người đó |
| HO-4 | **Critical** | Khi D25-19 xóa đăng ký Lan, có chấp nhận Minh mất mọi bằng chứng dùng tài khoản của Minh trên máy Lan không? | Có thể phát sinh đề nghị thu hồi oan cho người vẫn làm việc |
| HO-5 | **Critical** | Khi IT sửa mapping hoặc nhân viên đổi email làm xuất hiện ngày dương mới, có phải xét lại đề nghị đang mở ngay không? | Đề nghị cũ có thể tiếp tục được quyết trước lượt quét tuần |
| HO-6 | **Required** | Khi công ty bỏ tên miền cũ và không còn hồ sơ nào chứa domain đó, tài khoản lịch sử chưa có chủ có tiếp tục là `UNKNOWN` không? | Ngày công ty trước đây có thể trở thành `OTHER` hồi tố |
| HO-7 | **Required** | Một nhân viên có hai seat khác thuê bao cùng ứng dụng, dùng một tài khoản thì giữ cả hai seat hay chỉ seat tương ứng? | MF-5 hiện tổng hợp theo nhân viên và ứng dụng, có thể giữ seat còn lại |
| HO-8 | **Required** | D25-10 có chủ ý cho Lan và IT phòng Lan xem email Minh dùng trên máy Lan, kể cả Minh ở phòng khác và chưa xác nhận thông báo trên máy mình không? | Email được xem xuyên phòng và không theo sự xác nhận của chủ email |
| HO-9 | **Required** | IT phòng mới có được xem toàn bộ email lịch sử trước khi nhân viên chuyển phòng không? | Đây là kết quả tự nhiên của phạm vi đọc hiện hành |
| HO-10 | **Required** | Khi nghỉ việc, phạm vi D25-19 có bao gồm bản ghi xác nhận và BM-06 theo BRD §7.5 không? | Ba bảng đang nêu trong SPEC chưa thực hiện đầy đủ câu chữ BRD |
| HO-11 | **Required** | `SEED_DEMO_FINANCE_EMAIL` có bắt buộc hỗ trợ cả Gmail cá nhân trong demo không? | Dùng Gmail làm tài khoản seat baseline xung đột quy định QĐ-54c |
| HO-12 | **Required** | Quyền cấp mới chưa hoàn tất lấy mất ngày dùng của người giữ máy nhưng ngày vẫn trước `usableOn` của người được cấp có được chấp nhận không? | Ngày có hoạt động thực có thể không giữ seat cho ai |

---

# Phần chưa kiểm

- Không chạy Postgres, migration, Prisma diff, Jest, integration, HTTP, mutation, seed, CI, `arch:check` hoặc `rules:check`. Các kết luận đỏ/xanh là dự đoán từ mã và điều kiện kiểm.
- Chưa xác minh thực nghiệm G4 `REVIEW` 75 ngày, `otherAccountDays=5` của `NV-FIN1`. Phép tính ngày phù hợp dữ liệu mẫu đã đọc, nhưng kết quả thực còn phụ thuộc toàn bộ cổng MF-5 và seed.
- Chưa kiểm trên các commit R9 và T3 tương lai của 5A, chưa chạy EXE, máy thật, tài khoản thật hoặc VD-40.
- Chưa xác minh lại bằng thực nghiệm kết quả Bước 0 của Owner, các thử nghiệm 8.000 tổ hợp gộp và cạnh tranh Postgres được ghi trong tài liệu.
- Chưa kiểm toàn bộ FE, hạ tầng ghi log khi triển khai, proxy và quyền DB production. Kết luận về lộ email giới hạn ở hợp đồng, đường mã và tình huống đã đối chiếu.
- Không truy cập mạng, không ghi hoặc sửa tệp, không commit. Toàn bộ báo cáo nằm trong tin nhắn này.

**Rủi ro cần giải quyết trước khi giao Neon:** DS-1, DS-2, DS-3, DS-4, CD-23, CD-28–30, CD-42 và RN-1–3, RN-10–11. Các điểm này có thể dẫn đến kết luận thu hồi sai hoặc thu thập, hiển thị email ngoài phạm vi dự kiến ngay cả khi phần lớn VD hiện tại đều xanh.

