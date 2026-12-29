# Review đối kháng BE — Đợt 6, Neon sửa R1 (Opus, 29/12/2026)

- **Artifact:** A = `45fa4e4d3..3a63fd380`; B = `da037e701..f5da9c0af`; gộp `da037e701`, `15cc9defb`. Số dòng dưới đây theo `15cc9defb`.
- **Contract:** `PROMPT-D6-NEON-SUA-R1.md` (A, B, Luật cứng), SPEC-D6-JKL, SPEC-D6-I, SPEC-D6, SPEC-D6-H ở `origin/dev`.
- **Cách làm:** đọc tĩnh toàn bộ diff và mã quanh. Không chạy test, DB hay CI. Riêng R1 có mô phỏng phép tính ngày làm việc bằng một script node trong scratchpad.
- **Skill đã đọc:** `agent-skills:code-review-and-quality`.

**Đếm:** Critical 0, Required 6, Nit 8, FYI 6.

## Required

### R1. Test VD-J2 mới đỏ vào thứ Bảy và Chủ nhật; nightly chạy đúng Chủ nhật

`test/integration/dashboards/spending-approver-dashboard.integration-spec.ts:104-112`

```ts
for (let offset = 1; offset <= 10; offset += 1) {
  const candidate = addDays(today, -offset);
  if (workingDaysBetween(candidate, today, new Set()) === 2) { dueTodayCreatedOn = candidate; break; }
}
```

- `today` là giờ máy thật (`test/support/provisioning-harness.ts:94`). `addWorkingDays` luôn trả về một ngày làm việc, nên cuối tuần **không** có ngày tạo nào cho `dueOn === today`.
- Kịch bản: chạy Chủ nhật 03/01/2027 ⟹ ngày tạo 30/12, hạn 01/01 (thứ Sáu) ⟹ B **quá hạn**. `overdue` thành 2 thay vì 1; khẳng định `{ dueOn: today, overdue: false }` đỏ.
- Mô phỏng 29/12 → 06/01: chỉ 02/01 (T7) và 03/01 (CN) đỏ, các ngày khác đạt.
- `.github/workflows/nightly.yml:8` chạy `0 19 * * 6`, tức Chủ nhật 02:00 giờ VN, gồm toàn bộ integration. CI hôm 29/12 (thứ Ba) xanh nên không lộ.
- **Sửa:** ghim ngày bằng `pretendBusinessToday(h.ctx.app, <một ngày thứ Tư>)`, suy mọi mốc (`createdAt`, `currentYear`) từ ngày đó; khôi phục spy sau test.
- **Chắc chắn:** cao.

### R2. VD-13 không kiểm tiền: hai trường được so không tồn tại, `undefined` bằng `undefined`

`test/integration/requests/purchase-invoice-line-overlap.integration-spec.ts:211-212`

```ts
expect(submittedData.expectedAmount).toEqual(previewData.expectedAmount);
expect(submittedData.variance).toEqual(previewData.variance);
```

- `previewSchema` chỉ có `label`, `servicePeriodMonth`, `periodIndex`, `periodCount`, `matchResult`, `flags`, `chargedCostCenter`, `commitment` (`purchase-invoice.dto.ts:225`). `detailSchema` có `poolExpected`, `poolVariance`, `netAmount`. Không schema nào có `expectedAmount` hay `variance`; `expectedAmount` chỉ có ở `licensing/seat-purchase`.
- Kiểu tự khai `expectedAmount: unknown` che mất lỗi này lúc biên dịch.
- Hậu quả: B3 đòi _cùng tiền, nhãn, cờ_, phần **tiền** luôn xanh dù tính sai. Đây là vùng tiền.
- Preview không trả số tiền kỳ vọng nào cho hóa đơn thuê bao, nên SPEC VD-13 (_cùng số tiền_) lệch hợp đồng thật. Theo Luật cứng 1(d) coder phải ghi GAP; không có GAP.
- **Sửa:** dùng kiểu `PurchaseInvoicePreviewWire` / `PurchaseInvoiceDetailWire`; bỏ hai dòng trên; khẳng định giá trị tuyệt đối của `label`, `matchResult`, `flags`; kiểm `netAmount = 4000000` ở kết quả nộp và ở DB. Ghi GAP để điều phối chốt _cùng tiền_ nghĩa là trường nào.
- **Chắc chắn:** cao.

### R3. A3: phần loại lần giữ máy của chính người gọi và phần truyền `tx` không có test nào bắt

`src/modules/usage/ai-usage/correction/usage-correction.service.ts:99-102`

- Bỏ `.filter((reg) => !ownIdSet.has(reg.id))`, hoặc bỏ `tx` ở `actingRegistrationsOfDevice(actor, deviceId, tx)`, thì theo đọc tĩnh mọi test vẫn xanh.
- Lý do: `usage-correction.integration-spec.ts` không có ca người gọi từng giữ máy mà **không** có số liệu trong khoảng; VD-I4d dừng sớm ở `SELF_CHANGE_FORBIDDEN`. `UsageCorrectionService` không có unit spec; http spec thì mock cả service.
- Đây là hai điểm chính A3 yêu cầu sửa.
- **Sửa:** thêm unit cho `UsageCorrectionService`: `registrationsWithToolUsage` trả `[]`, phạm vi trả cả lần giữ của mình và của Lan ⟹ `deleteDays` chỉ nhận mã của Lan; khẳng định mọi hàm facade nhận đúng `tx`.
- **Chắc chắn:** cao (đọc tĩnh, chưa chạy đột biến).

### R4. A3: IT phụ trách phòng nhận `AUTHORIZATION.FORBIDDEN` khi máy chỉ do chính mình giữ và khoảng không có số liệu

`src/modules/usage/ai-usage/correction/usage-correction.service.ts:100-103`

- Kịch bản: Quân thuộc phòng IT và phụ trách chính phòng IT; máy chỉ có một lần giữ, là của Quân; khoảng chọn không có số liệu của công cụ đó. Trước R1: 200, `deletedDays: 0`. Sau R1: danh sách rỗng do bộ lọc ⟹ 403 `AUTHORIZATION.FORBIDDEN`. Cũng máy đó, khoảng có số liệu ⟹ 403 `SELF_CHANGE_FORBIDDEN`.
- SPEC I4 chỉ cho `AUTHORIZATION.FORBIDDEN` khi _không phụ trách và không làm thay phòng nào của người giữ máy_. Quân có phụ trách. Mô tả OpenAPI (`usage-correction.controller.ts`, mục 403) cũng nói như vậy, nên sai với ca này.
- Mã lỗi và quyền là vùng nhạy cảm; đổi hành vi mà không ghi GAP.
- **Sửa:** kiểm danh sách phạm vi rỗng **trước** khi lọc; sau khi lọc mà rỗng thì trả `deletedDays: 0`. Nếu muốn mã khác thì ghi GAP cho Owner chọn.
- **Chắc chắn:** cao về hành vi; mức ảnh hưởng thấp (không xóa nhầm).

### R5. A4: `attachedBefore` theo mốc giờ, hạn theo ngày ⟹ tệp của phiếu _Trùng_ bị xóa muộn tới gần 24 giờ

`src/modules/licensing/saas-issue/evidence-retention/saas-issue-evidence-retention.service.ts:32`

```ts
attachedBefore: new Date(now.getTime() - RETENTION_DAYS * 86_400_000),
...
if (addDays(endedDate, RETENTION_DAYS) <= today) {
```

- SPEC J3: _ngày kết thúc theo múi giờ tổ chức + 90 ngày ≤ hôm nay_, tức tới hạn từ 00:00 ngày thứ 90.
- Kịch bản: chuyển _Trùng_ kèm tệp lúc 17:00 ngày 01/09. Quét 00:30 ngày 30/11: phiếu đã tới hạn, nhưng `attachedBefore` = 00:30 ngày 01/09 ⟹ phiếu không được trả về. Tới sau 17:00 mới xóa.
- `duplicateIssue` gắn tệp trong chính bước chuyển trạng thái, nên ca này xảy ra với **mọi** phiếu _Trùng_ chỉ có tệp gắn ở bước đó (phiếu có sẵn tệp cũ hơn thì không dính), không phải ca hiếm. Phiếu `CLOSED` thường không dính vì tệp gắn trước ngày đóng.
- Test không bắt: VD-J3c quét ở ngày 91; unit khẳng định đúng công thức theo giờ.
- Coder làm sát chữ của prompt (_mốc 90 ngày trước_), nhưng prompt và SPEC cho kết quả khác nhau ở biên ⟹ phải có GAP (Luật cứng 1(b)).
- **Sửa:** lấy mốc là đầu ngày `addDays(today, -RETENTION_DAYS + 1)` theo múi giờ tổ chức (`instantAtWallClock`). Thêm ca biên: gắn và kết thúc 17:00, quét 00:30 ngày thứ 90.
- **Chắc chắn:** cao; ảnh hưởng thấp (chỉ trễ, lượt sau vẫn xóa).

### R6. A4: test KPI-1 không dựng lại lỗi đã báo (500 cả trang)

`test/integration/dashboards/super-admin-kpi1.integration-spec.ts:133`

- Mã cũ chỉ ném lỗi khi `sums.size > 1`, hoặc khi **có** kỳ ngân sách và tiền khác tiền của kỳ. Test dùng `h.year + 6`; harness chỉ mở kỳ tới `year + 3` (`budget-harness.ts:92`) ⟹ `cycle === null`, một đồng tiền. Trên mã cũ ca này trả 200 với `kpi1` khác null, không phải 500.
- Nghĩa là test đỏ trước khi sửa vì lý do khác. Đột biến _ném lỗi lại khi `cycle !== null` và tiền lệch_ hoặc _khi `sums.size > 1`_ vẫn xanh: unit `super-admin-dashboard.service.spec.ts` chỉ mock `null`, `BudgetTableViewService.softwareSpendSplitOf` không có unit.
- **Sửa:** thêm hai ca: năm có kỳ VND và một dòng USD; năm có cả VND và USD. Cả hai: 200, `kpi1 = null`, có log.
- **Chắc chắn:** cao.

## Nit

- **N1. KPI-1 ghi cứng VND khi chưa có kỳ.** `budget-table-view.service.ts:107` dùng `cycle?.currency ?? DONG`. Tiền báo cáo là `organization.reportingCurrency`; `BudgetFactsService.reportingCurrency()` đã có, đã tiêm vào chính lớp này, và `budget-view.service.ts:60` dùng đúng mẫu đó. Tổ chức báo cáo bằng USD, năm chưa có kỳ, dòng USD ⟹ `kpi1 = null` sai (trước R1 vẫn có số). Bản cài mặc định là VND nên demo không dính. Nên sửa cùng lượt, một dòng. Chắc chắn cao.
- **N2. Bộ lọc của mình dựa vào ảnh chụp cũ.** `usage-correction.service.ts:88, 100`: `registrationsOfDevice` đọc hai lần dưới Read Committed; lần giữ mới của người gọi xuất hiện giữa hai lần đọc sẽ không nằm trong `ownIdSet`. Lọc theo `reg.holderEmployeeId !== actor.employeeId` thì gọn hơn và không phụ thuộc hai lần đọc. Khó xảy ra.
- **N3. FE-HANDOFF, dòng xóa số liệu.** Ghi 403 _nếu máy từng qua tay mình_. Thực tế chỉ khi lần giữ của mình **có số liệu của công cụ đó trong khoảng chọn**. FE có thể ẩn nút sai. Cũng thiếu giới hạn 366 ngày.
- **N4. FE-HANDOFF, mục _Lát F–K_.** Vẫn mang câu _Bản nháp, chưa code_ dù các dòng G, H, I, I2, J đã code. Dòng _Hồ sơ của tôi_ chưa nói `email = null` với `COLLEAGUE` (D29-1) và `state` của Request nhóm là trạng thái dòng (D29-2).
- **N5. Tài liệu nội bộ mâu thuẫn.** `PROGRESS-D6-I2.md:15` còn ghi _trộn nhiều đồng tiền ném lỗi_, trái dòng 27. `budgets/README.md:14` ghi _chặn trộn_, không nói trả `null` và ghi log. `PROGRESS-D6-J`, `-B`, `-H` không được cập nhật gì ở lượt R1.
- **N6. Trường chết.** Sau B5, `existingIds` của `lotCoverage` (`unpaid-lots.service.ts:34-38`) không còn nơi nào trong `src` dùng, chỉ còn ở test.
- **N7. OpenAPI không nói giới hạn 366 ngày** của `deviceUsageCorrectionCreate`; mô tả 422 chỉ ghi thân sai dạng.
- **N8. Ca người làm thay hết hạn** (`usage-correction.integration-spec.ts:500`) kiểm 403 nhưng không kiểm dòng số liệu còn nguyên.

## FYI

- **F1. Email đồng nghiệp vẫn ra ở nhóm `UNKNOWN`; đúng chữ D29-1, nên hỏi lại Owner.** `account-group.policy.ts`: IT đã gỡ ánh xạ của `minh@acme.vn` (`mappingEnded`) và Minh không giữ quyền ⟹ rơi xuống `onCompanyDomain` ⟹ `UNKNOWN`, email giữ nguyên trong tệp của Lan. Nhóm `OTHER` cũng giữ email cá nhân của người khác dùng chung máy. SPEC J1 nói không có tên hay mã của người khác. D29-1 giữ hai nhóm này _như nay_, nên không phải lỗi của coder.
- **F2. Gate ví dụ OpenAPI.** `openapi-response-examples.http-spec.ts:128, 152`: route `@RawResponse` khai JSON giờ được bỏ qua kiểm envelope, miễn có dòng trong `BODYLESS_RESPONSES`. Danh sách đóng và so bằng `toEqual`, nên không lọt ngầm. Nhưng trước đây một route raw trả DTO JSON chắc chắn đỏ, nay chỉ cần thêm một dòng. Có thể siết: route raw có `application/json` thì schema phải là `format: binary`. Sửa gate chung mà không ghi GAP.
- **F3. Lượt quét giờ gặp hook nghỉ việc.** `createChecked` chờ khóa khuyến nghị; hook commit trước ⟹ bản cũ đã `CLOSED`, `replaced = null` ⟹ quét tạo `G2` thứ hai ⟹ vướng chỉ mục duy nhất `ghost_seat_recommendations_chain_open`. Không hỏng dữ liệu, chỉ tính một lượt lỗi. Có từ lát J, không do R1.
- **F4. Không khóa `departments` ở lệnh xóa.** Đổi IT phụ trách commit giữa lúc kiểm và lúc xóa thì IT cũ vẫn xóa được. Kết quả tương đương _xóa trước, đổi sau_ nên không coi là lỗi. Truyền `tx` dưới Read Committed không tạo ảnh chụp chung.
- **F5. GAP còn thiếu theo Luật cứng:** R2 (d), R4 (b), R5 (b), F2 và thông điệp mới `DEVICE.NOT_FOUND` ở `w6-core.messages.ts`. Lượt này chỉ có GAP 366 ngày và phần bổ sung GAP-I6.
- **F6. Kho ảnh lỗi:** đã ghi log, nhưng không test nào kiểm dòng log.

## Đã nghi nhưng bác bỏ

- **Lần gộp làm mất nội dung:** `git merge-tree --write-tree` của cha `da037e701`, `15cc9defb`, `286bcfc9f` rồi so với commit gộp ⟹ không khác dòng nào, không xung đột.
- **Swagger (`9aae11db3`) mâu thuẫn phần A:** không; chỉ thêm nhóm tag, mô tả và README. `openapi.json` ở SHA cuối có đủ `application/json`, `kpi1` nullable và tag.
- **A1, nhiều khuyến nghị cùng chuỗi seat:** chỉ mục duy nhất `chain_open` chặn.
- **A1, chuỗi rỗng:** bị bỏ qua trước khi vào danh sách.
- **A1, seat có tác vụ thu hồi:** `decideG2` tạo `G2` ở `RECLAIM_DECIDED` kèm mã tác vụ, không gửi thông báo; đúng luật đang có.
- **A1, kỳ sau chưa bắt đầu:** `RuleSeatsRepo.listOpen` lọc `validFrom <= hôm nay`, nên mỗi chuỗi một dòng.
- **A1, deadlock:** khóa bằng `SKIP LOCKED` theo `id`, đọc seat không khóa.
- **VD-J4b luôn xanh:** không; tra theo mã seat cũ thì bỏ qua ⟹ không có `G2` ⟹ đỏ.
- **A2, trạng thái dòng lệch màn _Request của tôi_:** cả hai đọc thẳng `access_request_lines.state`. Người gửi không có dòng ⟹ trạng thái Request. Loại khác `GROUP_GRANT` không đổi.
- **A2, đột biến thêm `requesterEmployeeId`:** nay đỏ, do tập khóa và do kiểm `minh.employeeId`.
- **A3, còn lời gọi thiếu `tx`:** đã lần tới repo ở `organization` (phòng, người làm thay, xếp phòng, nhân viên, múi giờ), `devices`, `identity-access`; đều dùng `tx ?? this.prisma`.
- **A3, khóa chéo với lượt gửi của collector:** cùng thứ tự (đăng ký, công cụ, ngày); dòng chèn sau khi khóa không bị xóa.
- **A3, 366 ngày:** `from + 365` tính cả hai đầu là 366; test 366 và 367 đúng.
- **A3, audit và người nhận:** audit không ghi số đã xóa; người nhận lấy từ `RETURNING`.
- **A4, KPI-1 null chưa được xử lý ở nơi khác:** `softwareSpendSplitOf` chỉ có một nơi gọi.
- **A4, thứ tự danh sách:** trùng `pageOpenSpendOf` (`createdAt`, `id`).
- **B1:** đủ các dòng của `origin/int/d6-dev`; hai cặp trùng đã gộp; giữ mục _Operation ID_ và dòng tiêu đề.
- **B2, B4:** đúng SPEC; B2 dùng số hóa đơn khác và tệp mới. **B5:** hành vi thật không đổi.
- **Kỳ vọng cũ bị nới:** `usage-identity-self-change` chỉ tách một test thành hai; `kpi1?.` không nới vì `toEqual` phía trên đã chặn null.

## Chưa kiểm được

- Không chạy test, đột biến, `openapi:export`, `arch:check`, CI. Kết luận _đột biến sống_ ở R3, R6 là đọc tĩnh.
- Không kiểm run ID CI, nightly, và bằng chứng _đỏ trước khi sửa_ của coder.
- Chưa chạy các test mới với giờ máy năm 2027. Đọc tĩnh chỉ thấy R1 chắc chắn đỏ (cuối tuần); fixture của VD-13 và VD-J1 có thuê bao hết hạn 04/01/2027 và 31/12/2026, chưa thấy chỗ chắc chắn đỏ.
- Phần C (Tool) nằm ngoài artifact.
