# Review đối kháng lát J và lát I2 — SHA `91c56587e` (`origin/int/d6`)

Skill đã đọc: `code-review-and-quality`, `security-and-hardening`. Tôi chỉ đọc, không chạy test, DB hay CI. Mọi `tệp:dòng` lấy ở SHA trên.

**Tổng:** Critical 0. Required 7: lát J có 4 (2 về code hoặc quyết định, 1 về test, 1 về sổ nợ), lát I2 có 3 (1 về code, 2 về test). Ngoài ra có 14 Optional, 5 Nit và 6 FYI.

---

## LÁT J

### Critical
Không tìm thấy.

### Required

**J-R1. Hook nghỉ việc tìm seat theo `assignmentId`, không theo chuỗi seat. Seat đã sang kỳ gia hạn thì khuyến nghị không được đóng ngay.**
- **Vị trí:** `src/modules/optimization/internal-rules/internal-rules-g2.service.ts:145-152` (`seatByAssignmentId.get(locked.assignmentId)`; `if (!seat) continue`).
- **Kịch bản:**
  1. Lan nghỉ dài, khuyến nghị `G4` đang `PAUSED`, có `assignment_id = A1`, `seat_chain_id = A1`.
  2. Trong lúc nghỉ, thuê bao sang kỳ mới. `AssignmentCarryRepo.carry` tạo quyền mới `A2` (`predecessor_id = A1`) và kết thúc `A1`.
  3. Lan bị ghi nghỉ việc. `listSeatsForRules` chỉ trả `A2` (`chainRootId = A1`), nên map không có `A1` và hook bỏ qua. Khuyến nghị vẫn `PAUSED`, không có `G2` cho tới lượt quét giờ.
- **Vì sao sai:** mọi nơi khác đều so theo chuỗi:
  - `existingOf` và `settle` trong cùng tệp;
  - `decision-leave.service.ts` và `decision-transfer.service.ts` (`openChains.has(record.seatChainId)`);
  - index duy nhất `ghost_seat_recommendations_chain_open` đặt trên `seat_chain_id`.
  - Không có lệnh nào cập nhật `assignment_id` của khuyến nghị khi gia hạn.
- **Trái SPEC J4 #57:** _"trong cùng giao dịch, mỗi khuyến nghị đang tạm dừng … đóng `SUPERSEDED` và được thay bằng một `G2` theo đúng luật tạo `G2` đang có"_. Luật đang có cho phép ca này.
- **Chắc chắn:** đã chứng minh bằng đọc mã. Lượt quét giờ vẫn sửa được sau, nên không mất dữ liệu.
- **Sửa:** lập map theo `seat.chainRootId`, tra bằng `locked.seatChainId`, và đổi điều kiện bỏ qua từ `!locked.assignmentId` sang `!locked.seatChainId`. Thêm test có quyền `RENEWAL_CARRY`. Khi sửa, chuyển luôn việc đọc seat xuống sau khi khóa (xem J-O1).

**J-R2. Tệp dữ liệu cá nhân chứa email AI của đồng nghiệp, kèm nhãn `COLLEAGUE`. SPEC đọc được hai nghĩa mà coder không ghi GAP.**
- **Vị trí:** `src/modules/usage/ai-usage/ai-usage-query.service.ts:101-122` (`collectedDaysOf` trả nguyên `WireAccount { group, email, … }`), kiểu ở `usage/public/usage-evidence.types.ts:88-89`, ghép ở `personal-data-facts.service.ts:117`.
- **Kịch bản:** Minh mượn máy của Lan và chạy Codex bằng `minh.nguyen@congty.vn`. Lan tải dữ liệu của mình ⟹ `usageDays[].accounts[]` có `{ "group": "COLLEAGUE", "email": "minh.nguyen@congty.vn", "responses": …, "totalTokens": … }`. Lan có danh tính Minh và mức dùng AI của Minh trong một tệp mang đi được.
- **Hai nghĩa:**
  - SPEC J1: _"Không có: tên hay mã của bất kỳ người nào khác"_. `QĐ-121c`, `D24-16`: không có dữ liệu người khác.
  - PLAN J1: _"Số liệu dùng gồm cả số theo tài khoản AI như `GET /me/devices/{id}/usage` của 5B"_. Route 5B đó vốn đã trả email này cho người giữ máy (SPEC-DOT-5 §3).
- Trường `group` cũng không có trong bảng SPEC (_ngày, công cụ, tài khoản, lượt, token_), trong khi PLAN đòi _"đúng các trường ở bảng"_.
- **Chắc chắn:** hành vi đã chứng minh bằng đọc mã. Đúng hay sai thì cần Owner chốt, vì đây là vùng dữ liệu cá nhân. `PROGRESS-J.md` không nhắc.
- **Phương án khuyến nghị:** với dòng không phải `OWN`, trả `email = null` và giữ số lượt, token. Nếu Owner chấp nhận như 5B thì ghi quyết định và bổ sung `group` vào bảng SPEC.

**J-R3. VD-J1 chưa chứng minh "tập khóa JSON đúng bảng"; phần số liệu dùng chưa có test nào chạy trên dữ liệu thật.**
- **Integration** `test/integration/dashboards/personal-data.integration-spec.ts:172-195` chỉ so khóa ở **cấp ngoài cùng** và ở `profile`. Các phần `departments`, `rights`, `requests`, `deviceRights`, `devices`, `usageDays` chỉ đếm số dòng hoặc không kiểm gì.
- **Unit** `personal-data.service.spec.ts:189` có so khóa lồng, nhưng dữ liệu của `departments`, `rights`, `requests`, `usageDays` do chính mock đặt ra rồi service chuyển thẳng. Test này so mock với chính nó.
- **Đột biến sẽ sống:** thêm `requesterEmployeeId` vào `MyRequestsRepo.requestsConcerning`. `requests.api.ts` trải `...rest`, nên UUID của Minh ra tệp. Integration chỉ kiểm không có chuỗi `NV-MINH-J1`, không kiểm UUID của Minh.
- Không test nào gọi `collectedDaysOf` hoặc `AiUsageRepo.allOfRegistrations` (câu SQL thô mới) với dòng thật. Phần `rights` cũng rỗng trong integration, nên tên phần mềm, trạng thái, từ ngày và tới ngày chưa được kiểm.
- **Trái:** SPEC VD-J1 (_"tập khóa JSON đúng bảng ở J1"_, mức integration); PLAN J1 (_"test so đúng tập khóa JSON"_).
- **Chắc chắn:** đã chứng minh.
- **Sửa:** trong integration, seed một quyền và một ngày có tài khoản (kể cả tài khoản đồng nghiệp), so `Object.keys` của phần tử từng phần, và kiểm tệp không chứa `minh.employeeId`.

**J-R4. Thiếu dòng sổ nợ cho việc xóa nội dung phiếu sau 12 tháng.**
- **SPEC J3:** _"Xóa **nội dung** phiếu sau 12 tháng (`QĐ-108g`) không thuộc lát này: ghi sổ nợ nếu chưa có."_
- `docs/reviews/backlog/BACKLOG.md` ở SHA này chỉ có #51 (tệp minh chứng, 90 ngày) nhắc `QĐ-108g`. Không có dòng nào về nội dung phiếu 12 tháng, và `PROGRESS-J.md` cũng không ghi.
- **Chắc chắn:** đã grep.
- **Sửa:** thêm một dòng nợ (điều phối làm được trong PR tài liệu).

### Optional

**J-O1. Seat được đọc trước khi khóa khuyến nghị.**
- **Vị trí:** `internal-rules-g2.service.ts:144` đọc, `:149` khóa. PLAN J4 ghi thứ tự: khóa → đọc lại khuyến nghị → đọc lại seat → `decideG2`. `createChecked` trong cùng tệp làm đúng thứ tự đó.
- **Hệ quả:** một lệnh thu hồi commit xen giữa thì `G2` sinh ra `OPEN`, `revocationTaskId = null`, và IT nhận thông báo thừa. Lượt quét sau gắn lại.
- **Chắc chắn:** thứ tự đã chứng minh; tranh chấp là suy luận.

**J-O2. `CatalogApi.expireEvidence` nhận mọi loại chủ sở hữu, nhưng xóa tệp ở kho trước khi DB kịp từ chối.**
- **Vị trí:** `catalog.api.ts:476`, `evidence-expiry.service.ts:40`.
- **Kịch bản:** sau này có người gọi với `kind: 'LICENSE_KEY'`. Đối tượng ở kho bị xóa vĩnh viễn, rồi trigger ném `55000` và hàng vẫn `READY`. Tệp mất trong khi hệ thống vẫn báo còn.
- Hôm nay chỉ có một nơi gọi, và nơi đó truyền `SAAS_ISSUE`, nên chưa xảy ra. Lý do audit và `correlationId` cũng đang ghi cứng cho SaaS issue.
- **Sửa:** thu kiểu thành `{ kind: 'SAAS_ISSUE'; id: string }`, như `evidenceOwnersWithFiles` đã làm.

**J-O3. Request nhóm: tệp ghi trạng thái của cả Request, không phải của người đó.**
- **Vị trí:** `my-requests.repo.ts:145-178` (`state: row.state`).
- **Kịch bản:** Lan bị loại khỏi một `GROUP_GRANT`, những người khác được cấp. Tệp của Lan ghi Request ở trạng thái chung của nhóm. Màn _Request của tôi_ trả thêm `myLine.state` (`my-requests.dto.ts:110`) đúng vì lý do này.
- SPEC chỉ ghi _"trạng thái"_ nên đọc được hai nghĩa. Coder không ghi GAP.

**J-O4. Lượt quét đọc mọi tệp minh chứng SaaS còn `READY` mỗi giờ.**
- **Vị trí:** `saas-issue-evidence-retention.service.ts:32` truyền `attachedBefore: now`, nên bộ lọc không loại dòng nào. `document.repo.ts:249` dùng `distinct` của Prisma, được khử trùng trong bộ nhớ nếu không bật `nativeDistinct` (không thấy `previewFeatures`), nên `take: 100` nhiều khả năng không thành `LIMIT`.
- Kết quả vẫn đúng. Tốn thừa và tăng theo số phiếu đang mở.
- **Sửa:** `attachedBefore = now − 90 ngày`. An toàn vì tệp chỉ gắn lúc giải quyết hoặc đánh dấu trùng, không muộn hơn lúc kết thúc.
- **Chắc chắn:** phần `attachedBefore` đã chứng minh; phần `distinct` là nghi.

**J-O5. Không test nào giữ con số 24 giờ của giới hạn tải.**
- `personal-data.http-spec.ts:70` chỉ kiểm `retryAfterSeconds > 0`. Unit dùng kho đếm giả trả sẵn `86_400`.
- Đổi `PERSONAL_DATA_EXPORT_WINDOW_MS` thành 1 giờ thì mọi test vẫn xanh.
- **Sửa:** ở http-spec, kiểm giá trị lớn hơn 86.000 và không quá 86.400.

**J-O6. Lần tải lỗi vẫn trừ lượt.**
- `personal-data.service.ts` gọi `consume` trước khi đọc dữ liệu. DB trục trặc trả 503 năm lần thì lần thứ sáu bị chặn 24 giờ dù chưa có tệp nào.
- SPEC ghi _"gọi tải lần thứ sáu"_, cũng có thể hiểu là đếm lần gọi. Coder không ghi GAP.

**J-O7. Năm dòng đầu của dashboard xếp khác hàng đợi.**
- `openSpendOverview` xếp theo `assignedAt` (`spend-step.repo.ts:261`); hàng đợi `pageOpenSpendOf` xếp theo `createdAt`.
- Sau khi đổi Người duyệt chi, bước cũ có `assignedAt` mới. Dashboard và trang đầu hàng đợi sẽ hiện hai danh sách khác nhau. Ba con số tổng vẫn khớp.

**J-O8. Tổng tiền năm nay cộng không xét đơn vị tiền.**
- **Vị trí:** `requests-dashboard.api.ts:84-87`. Có hai đồng tiền thì số bị cộng lẫn và nhãn lấy theo dòng cuối.
- Hiện hệ thống chỉ ghi VND (`QĐ-111an`), nên gần như chỉ xảy ra với dữ liệu cũ. Tệp `year-start-commitments.policy.ts` vẫn có nhánh `!== DONG` để phòng ca này.

### Nit
- `personal-data.controller.ts:31` khai OpenAPI là `application/octet-stream`, nhưng route trả `application/json; charset=utf-8`. Route tải tệp mẫu ngân sách khai đúng kiểu thật.
- `identity-access-profile.api.ts`: `catch {}` không ghi log. Kho ảnh hỏng thì người vận hành không có dấu vết.
- `PersonalRightStatus` chép lại `MySoftwareStatus`; `personalRightsOf` chép nguyên khối `select` của `page`. Sửa một bên dễ quên bên kia.
- `FE-HANDOFF.md` không có dòng cho `GET /me/personal-data` và `GET /dashboards/spending-approver`.

### FYI
- Hai CHECK mới cho phép một hàng `SAAS_ISSUE_EVIDENCE` đi thẳng `AWAITING_UPLOAD → EXPIRED` kèm chủ sở hữu, `attached_at` và khóa cuối. Trước đây CHECK chặn. Không có đường code nào làm vậy.
- `VD-J3d` xếp hai tệp theo `attachedAt` rồi `id` ngẫu nhiên. Khi `f2` đứng trước `f1`, test chứng minh "đi tiếp sau lỗi"; khi ngược lại thì không.
- `deviceRights.activatedOn` là ngày kích hoạt trên máy, có thể sớm hơn ngày người này nhận máy.

---

## LÁT I2 (I4, I6, I7)

### Critical
Không tìm thấy.

### Required

**I2-R1. Kiểm quyền xóa số liệu chạy ngoài giao dịch, dù đang ở trong giao dịch.**
- **Vị trí:** `usage-correction.service.ts:105` gọi `this.scope.actingRegistrationsOfDevice(actor, deviceId)` không truyền `tx`. Hàm này (`usage-overview-scope.service.ts:98-122`) cũng không có tham số `tx`. Nó đọc phạm vi phụ trách, các lần giữ máy, ngày hiện tại, rồi hai câu cho mỗi người giữ, tất cả trên kết nối khác.
- **Kịch bản:**
  - (a) Mỗi lệnh xóa giữ một kết nối giao dịch và xin thêm kết nối từ pool. Nhiều lệnh cùng lúc bằng kích thước pool thì tất cả chờ nhau tới khi hết hạn và trả 503.
  - (b) Quyền xét trên ảnh dữ liệu khác với giao dịch đang xóa.
- **Trái luật repo:** `docs/rules/database-business.md:84-87` (_"Facade nhận cùng `tx`"_). Các facade bên dưới (`getItAdminActingScope`, `registrationsOfDevice`, `getLastPlacement`) đều đã nhận `tx?`.
- **Chắc chắn:** thiếu `tx` đã chứng minh; cạn pool là suy luận.
- **Sửa:** thêm `tx?` xuyên suốt `actingScopeOf`, `actingRegistrationsOfDevice`, `registrationsInDepartments`, `employeeIn`, kể cả `findUsableItAdminEmployeeIds(ids, tx)`.

**I2-R2. Không có test cho người IT làm thay.**
- **PLAN I4:** _"Test http quyền: IT phòng khác, **IT làm thay**, vai khác."_ SPEC I4: _"IT Admin phụ trách … (hoặc người làm thay) xóa"_.
- `usage-correction.http-spec.ts` thay cả service bằng mock. `usage-correction.integration-spec.ts` không có ca nào có người làm thay (grep `substitute` không ra kết quả).
- **Đột biến sẽ sống:** đổi `getItAdminActingScope` thành chỉ người phụ trách chính. IT làm thay bị 403 mà mọi test vẫn xanh.
- **Chắc chắn:** đã chứng minh.
- **Sửa:** thêm một ca integration: người làm thay còn hiệu lực xóa được, hết hiệu lực thì 403.

**I2-R3. MUT-I7 chỉ được chứng minh cho lệnh gắn, chưa cho lệnh gỡ.**
- VD-I7 và VD-I7c nằm chung một `it` (`usage-identity-self-change.integration-spec.ts:22`). Coder bỏ cả hai chỗ kiểm một lượt, test đỏ ở `:53` (gắn) và dừng ở đó. `PROGRESS-I2.md` cũng chỉ dẫn dòng `:53`.
- SPEC yêu cầu hai đột biến riêng: _"khi gắn / khi gỡ ⟹ VD-I7 / VD-I7c"_.
- Đọc mã thì phần khẳng định của VD-I7c đúng và sẽ bắt được nếu bỏ **cả hai** chỗ kiểm trong `endMapping`. Đây là thiếu bằng chứng, không phải lỗi code.
- **Sửa:** tách thành hai `it`, chạy lại đột biến chỉ ở `endMapping`.

### Optional

**I2-O1. Lệnh cấm tự xóa có khe tranh chấp.**
- **Vị trí:** `usage-correction.service.ts:93-104` kiểm số liệu của chính mình trước; `:59-71` xóa theo `actingIds`, và danh sách này không loại các lần giữ của chính người gọi.
- **Kịch bản:** IT Quân phụ trách chính phòng mình và đang giữ máy, chưa có dòng nào trong khoảng ngày. Quân gọi xóa; Tool của Quân commit một ngày xen giữa bước kiểm và bước xóa. Dòng của Quân bị xóa.
- **Sửa rẻ và chắc:** loại `ownIds` khỏi `actingIds` trước khi xóa.
- **Chắc chắn:** suy luận từ mức cô lập Read Committed, chưa dựng lại.

**I2-O2. Danh sách người nhận thông báo đọc trước khi khóa.**
- `:60` đọc `affectedRegIds`, `:66` mới khóa và xóa. Ngày ghi xen giữa của một người giữ khác bị xóa mà người đó không được báo.
- **Sửa:** cho `deleteDays` trả `registration_id` bằng `RETURNING`, bỏ câu đọc trước.

**I2-O3. Gặp đồng tiền lạ thì cả trang Super Admin lỗi 500.**
- **Vị trí:** `budget-table-view.service.ts:104-106` ném `Error` thường; `super-admin-dashboard.service.ts:76` không bắt. Mọi mục vận hành trên trang mất theo KPI.
- PLAN I6 ghi _"có dòng ngân sách bằng tiền khác tiền báo cáo ⟹ dừng, GAP"_. Coder chọn ném lỗi khi chạy mà không ghi GAP này.
- Khi năm chưa có kỳ ngân sách (`cycle === null`), một đồng tiền lạ duy nhất lại lọt qua và được báo như tiền báo cáo.
- Các luồng ghi hiện nay dùng VND nên khả năng gặp thấp.

**I2-O4. VD-I4b không đọc lại giá trị sau khi gửi lại.**
- SPEC: _"Đọc lại ⟹ 12"_. Test (`:260-267`) chỉ kiểm kết quả `ACCEPTED`. Vì luật giữ số lớn nhất, `ACCEPTED` gián tiếp cho thấy dòng cũ đã mất, nhưng con số 12 chưa được khẳng định.
- Test cũng không kiểm nội dung audit (khoảng ngày, số dòng, lý do), và không kiểm lần xóa thứ hai trả 1.

**I2-O5. KPI làm nặng trang chủ Super Admin.**
- `yearFigures` lặp tuần tự từng tháng đã kết thúc (`shared-pool-line-facts.service.ts:419-430`), tối đa 12 vòng, mỗi vòng nhiều câu. Trang này trước đây chỉ đếm. Nên đo trên dữ liệu seed.

**I2-O6. Máy của người ở phòng đã giải thể thì không ai xóa được số liệu.**
- `readScopeFacts` chỉ lấy phòng đang hoạt động, còn quyền xét theo phòng cuối cùng của người giữ. SPEC chỉ nói ca IT phụ trách bị khóa. Nên hỏi Owner hoặc ghi GAP.

### Nit
- `deviceUsageCorrectionCreate` không được thêm vào `test/support/user-messages-scope.ts`, nên gate câu chữ hai ngôn ngữ của Đợt 6 có thể không kiểm route này. Câu chữ thực tế đã có đủ.

### FYI
- VD-I4 của SPEC dùng 100 tỷ token ở ngày giữa. Test dùng 20.000.000.001 ở ngày cuối, chặt hơn về giá trị. DTO cho tới `MAX_SAFE_INTEGER` nên 100 tỷ không bị 422 cả lô.
- IT có tài khoản AI chạy trên máy của **người khác** vẫn xóa được các ngày đó. SPEC chỉ cấm theo người giữ máy.
- Đầu năm, `K` chỉ tính tháng đã kết thúc nên bằng 0 trong tháng 1. Đây là hành vi của hàm nguồn, đúng yêu cầu dùng chung nguồn.

---

## Bảng VD

"Đủ" nghĩa là test có đúng kỳ vọng và đi qua route hoặc service thật; tôi không chạy test.

| Mã | Test (`tệp:dòng`) | Có chứng minh thật không |
| --- | --- | --- |
| VD-J1 | `test/integration/dashboards/personal-data.integration-spec.ts:25` | **Một phần.** Hai Request, lý do từ chối, lý do của Minh: đủ. Tập khóa: chỉ cấp ngoài và `profile` (J-R3) |
| VD-J1d | như trên, `:25` | Gần đủ. Ảnh, số điện thoại, máy đã trả, kho lỗi: đủ. Hai quyền gắn máy chỉ đếm số lượng, không kiểm tên hay kiểu gắn; chỉ tìm chuỗi khóa đã che |
| VD-J1b | `test/http/dashboards/personal-data.http-spec.ts:63` | Đủ cho đường dẫn. Không thử `?employeeId=` |
| VD-J1c | như trên, `:70` | Đủ cho lần 5 và lần 6. Không giữ mốc 24 giờ (J-O5) |
| VD-J2 | `test/integration/dashboards/spending-approver-dashboard.integration-spec.ts:17` | Đủ, route thật. Không so với số của route hàng đợi trong cùng test |
| VD-J3 | `test/integration/licensing/saas-issue-evidence-retention.integration-spec.ts:58` | Đủ. Gọi service, không gọi job. Biên 89 và 90 ngày đều có |
| VD-J3b | như trên, `:127` | Đủ |
| VD-J3c | như trên, `:161` | Đủ, ở ngày 91. Không có biên dưới cho phiếu _Trùng_ |
| VD-J3d | như trên, `:186` | Gần đủ. Thứ tự hai tệp ngẫu nhiên |
| VD-J4 | `test/integration/optimization/ghost-seat-leave-pause.integration-spec.ts:114` | Đủ cho seat chưa gia hạn, qua route thật. **Không có ca seat đã gia hạn (J-R1)** |
| VD-J5 | `test/integration/licensing/saas-issue-in-charge.integration-spec.ts:153` | Đủ, route thật |
| VD-J7 | `test/integration/budgets/new-department-head-b3.integration-spec.ts:173` | Đủ. Phần cam kết gọi `CommitmentService.list`, không qua route |
| VD-I4 | `test/integration/usage/usage-correction.integration-spec.ts:90` | Đủ |
| VD-I4b | như trên, `:157` | **Một phần.** Không đọc lại số 12 (I2-O4) |
| VD-I4c | `src/modules/usage/ai-usage/ai-usage-day.policy.spec.ts:190` | Đủ, cả lượt và token |
| VD-I4d | `usage-correction.integration-spec.ts:283` | Đủ. Lần giữ cũ nằm ngoài phạm vi phụ trách, đúng ca khó |
| VD-I4e | như trên, `:351` | Đủ cả (a) và (b), có kiểm vẫn đọc được |
| VD-I6 | `test/integration/dashboards/super-admin-kpi1.integration-spec.ts:44` | Đủ. So với `GET /budgets/summary` trong cùng test |
| VD-I6b | `src/modules/dashboards/super-admin/kpi1.policy.spec.ts:4`, `:11` | Đủ |
| VD-I7 | `test/integration/usage/usage-identity-self-change.integration-spec.ts:22` | Đủ |
| VD-I7b | `test/integration/optimization/ghost-seat-next-billing.integration-spec.ts:22` | Đủ. `endDate` là 01/04/2027 và suy ra 01/01/2027, khác cách ghi `renewalDate` của SPEC nhưng cùng kết quả |
| VD-I7c | cùng `it` với VD-I7 | Đủ về kỳ vọng. Ánh xạ được chèn bằng SQL. Không có ca IT khác gỡ được |

## Bảng MUT

| Mã | Test phải bắt | Nhận xét |
| --- | --- | --- |
| MUT-J1 | VD-J1 | Bắt được, nhờ chuỗi ghi chú bí mật |
| MUT-J1b | VD-J1d | Vế _máy đang giữ_: bắt được. Vế _trả mã khóa_: chỉ bắt chuỗi đã che, không bắt nếu trả `licenseKeyId`. Coder không báo đã chạy vế này |
| MUT-J2 | VD-J2 | Vế người duyệt khác: coder báo đỏ. Vế cộng năm sau: **coder không báo đã chạy**; đọc mã thì sẽ đỏ (2.300.000) |
| MUT-J3 | VD-J3b, J3, J3c | Đủ. Coder chạy cả ba cùng lúc; đọc từng test thì mỗi vế có test riêng bắt |
| MUT-J4 | VD-J4 | Bắt được, kiểm trước lượt quét |
| MUT-J5 | VD-J5 | Bắt được |
| MUT-J7 | VD-J7 | Bắt được |
| MUT-I4 | VD-I4 | Bắt được |
| MUT-I4b | VD-I4c | Bắt được |
| MUT-I4c | VD-I4e, VD-I4d | Bắt được cả hai vế |
| MUT-I7 | VD-I7, VD-I7c | Vế gắn: đã chứng minh. Vế gỡ: chưa có bằng chứng riêng (I2-R3) |

**Kỳ vọng cũ bị sửa:** chỉ có số đếm route OpenAPI (511 → 513 → 514), danh sách hook hồ sơ nhân sự (thêm một), và các mock thêm hàm mới. Đều có lý do theo SPEC, không thấy kỳ vọng nghiệp vụ nào bị nới.

**Chỗ SPEC hai nghĩa hoặc lệch PLAN mà coder không ghi GAP:** J-R2 (email đồng nghiệp, trường `group`), J-O3 (trạng thái Request nhóm), J-O6 (lần tải lỗi có tính lượt không), I2-O3 (tiền khác tiền báo cáo), I2-O6 (phòng đã giải thể).

---

## Đã nghi rồi loại
- **Xóa tệp hai lần hoặc hai tiến trình cùng quét:** xóa ở kho lặp lại được, hàng khóa `FOR UPDATE`, chỉ một bên ghi audit.
- **Phiếu mở lại giữa lúc quét:** `CLOSED` và `DUPLICATE` không có đường ra (`saas-issue.policy.ts:86-87`).
- **Lệch múi giờ, lệch một ngày ở mốc 90:** ngày kết thúc và hôm nay cùng tính theo múi giờ tổ chức, dùng `<=`.
- **Vòng quét không dừng khi kho lỗi:** con trỏ `afterOwnerId` luôn tiến.
- **Hàm chặn DB chép sót:** `document_attachment_guard` được định nghĩa lần cuối ở migration `20261022130000`. Bản mới giữ các luật của bản đó mà tôi đọc thấy và thêm một bước; tôi chưa so tự động từng dòng.
- **Job hoặc hook không đăng ký:** cả hai có trong `licensing.module.ts` và `optimization.module.ts`; `AppModule` nạp cả hai module.
- **Người sắp làm trưởng bị chặn vì chưa có vai:** route khai tệp dùng `RequireRolesOrGrants(['MANAGER'], ['MANAGER'])`.
- **IT được giao ghi được phiếu:** `visible()` chỉ được bốn hàm đọc gọi.
- **Khóa chéo giữa xóa số liệu và nhận lô:** cùng thứ tự ngày rồi tài khoản; lệnh xóa không giữ khóa `usage-evidence`.
- **Vượt trần bằng cách gộp nhiều lần gửi:** phép gộp lấy số lớn nhất, không cộng.
- **Logo phần mềm làm hỏng tệp tải khi kho lỗi:** logo là liên kết https IT dán vào, không ký từ kho.
- **`summary` của Finance đổi số sau khi tách hàm:** cùng nguồn, cùng phép cộng, chỉ đổi thứ tự đọc.

## Chưa kiểm
- Không chạy test, đột biến, migration trên DB thật hay CI. Kết quả CI trong hai tệp PROGRESS tôi không xác minh.
- Không so `pg_get_constraintdef` trước và sau migration J3 trên DB. Bản cũ của `document_attachments_owner_state` được dựng bằng thay chuỗi qua nhiều migration; tôi chỉ đọc tĩnh. **Nên làm bước này trước khi merge.**
- Không đọc phía Tool: việc bản Tool biết `VALUE_OUT_OF_RANGE` đã phát hành hay chưa là điều kiện thứ tự phát hành, cần điều phối xác nhận.
- Không kiểm sâu `openapi.json`, `routes.md`, `module-graph.md`, hay chạy `arch:check` và gate vòng phụ thuộc.
- Không soát I1, I2, I3, I5, và phần tích hợp sau `b207ad3d1`, trừ việc xem danh sách tệp đổi. Trong các thư mục tôi soát, phần đó đụng tới `src/infrastructure` (redis, queue, throttler), `catalog/contract` và một số tệp ở `usage-overview`.
