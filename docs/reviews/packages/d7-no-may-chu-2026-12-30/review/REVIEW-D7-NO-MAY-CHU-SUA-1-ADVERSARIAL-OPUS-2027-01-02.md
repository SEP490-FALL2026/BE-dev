# Phản biện đối kháng: `fix/d7-no-may-chu`, SHA `0f9b70fc6`, so `origin/dev` `67f46d5ce`

**Kết luận: chưa đạt.** Không có Critical. Có 2 lỗi hành vi Required (R1, R2), 1 tài liệu sai route (R3), 1 nhóm luật SPEC không có test giữ (R4), và 4 chỗ cần Owner hoặc điều phối chốt (Q1–Q4).

- **Skill đã đọc:** `code-review-and-quality`. Không mở `security-and-hardening`, `doubt-driven-development`, `verification-before-completion`.
- **Worktree `rv-d7s`:** sạch, HEAD không đổi, đã xóa mọi tệp `zz-*`.
- **Sự cố:** một lượt đột biến quá lâu (kéo cả `seed-rerun`), tôi dừng đúng hai tiến trình của mình rồi `git checkout --` tệp đang đột biến. Đã kiểm lại sạch.
- **Chạy nền trước khi phá:** 7 tệp integration liên quan, 44/44 xanh.
- **Log:** `C:/Users/Asus/AppData/Local/Temp/claude/s/107299220445/scratchpad/va-rv/`.

## (a) Bảng lỗi

### Required

**R1. Độ tin cậy vẫn tự tăng sau khi xóa (MEDIUM thành HIGH), do nhánh này.**

- Chỗ: `src/modules/optimization/usage-rules/usage-rules-seat.service.ts`, trường `lastActiveDate` truyền vào `confidenceFactsOf`.
- Trước khi dọn, mốc so là ngày thật (10/02). Sau khi dọn, mốc là `cutoff − 1`. Tín hiệu trái chiều nằm giữa hai mốc này biến mất.
- Đã chạy trên DB thật: ghế từ 10/01, quét 15/09, đóng đề nghị, dọn, quét lại, cùng một người.

| Ca                                                                | Trước dọn              | Sau dọn              |
| ----------------------------------------------------------------- | ---------------------- | -------------------- |
| Dùng 10/02, chỉ đăng nhập (`AUTH_ONLY`) 20/02                     | `G4` ACTION **MEDIUM** | `G4` ACTION **HIGH** |
| Dùng 10/02, định danh chưa khớp đã `DISMISSED` có ngày dùng 20/02 | `G4` **MEDIUM**        | `G4` **HIGH**        |

- SPEC N1 ghi _độ tin cậy không được đổi vì đã xóa_, chỉ miễn ca _ánh xạ đổi_. Hai ca trên không được miễn, và coder không ghi trong commit.
- Cách sửa đã thử: khi `heldSinceBeforeCutoff` và ngày cuối là `null` hoặc trước mốc thì luôn dùng `addDays(cutoff, -1)`. Hai ca thành HIGH → HIGH. `ghost-seat-retention` và `ghost-seat-g3-g4` xanh (32/32 cùng 2 ca mới), unit `usage-rules` 92/92 xanh.
- Cách sửa này làm ca trước dọn lên HIGH luôn. Muốn giữ MEDIUM thì phải lưu dấu hiệu trước khi xóa.

**R2. Chặn ký tự ẩn ở `K1` vẫn lọt.**

- Chỗ: `provisioning-holder.service.ts` `assertAccountNotOtherEmployee`, dựa vào `hasInvalidCharacters` (`licensing/public/account-identifier.policy.ts`). Hàm này chỉ chặn U+200B–200F, 2028/2029, FEFF, khoảng trắng và ký tự điều khiển.
- Đã chạy, cấp cho An bằng email của Bình có chèn ký tự. Tất cả trả **201**: U+00AD, U+2060, U+034F, U+FE0F, U+202C, U+180E. Với U+00AD và U+2060 tôi đã đọc lại DB: tài khoản lưu nguyên ký tự ẩn.
- Ký tự đầy đủ của SPEC là _có `hasInvalidCharacters`_, nên mã đúng chữ nhưng mục đích không đạt. Hàm có sẵn trên dev; đường kiểm là của nhánh.
- Sửa: chặn `\p{Cf}`, `\p{Mn}` loại không hiện (034F, FE00–FE0F). Hàm này dùng chung cho nhập ghế và `looksLikeSecret`, nên cần quét nơi dùng.
- Chữ nhìn giống (chữ _і_ Kirin) cũng 201; SPEC không nói, xem Q4.
- Đã chạy và bị chặn đúng: `+tag`, `＠` toàn khổ, `＋` toàn khổ (`ACCOUNT_OF_OTHER_EMPLOYEE`), U+3000 (`PERSONAL_ACCOUNT`).
- Không chặn oan: email của chính mình, `n2-an+a+b@`, `n2-bi.nh@`, tên miền con đều 201.

**R3. `FE-HANDOFF.md` mục 9 ghi sai route, do nhánh này.**

- Ghi `POST /provisioning-tasks/{id}/personal-completion` (`provisioningTaskCompletePersonal`).
- Đúng là `POST /api/v1/provisioning-tasks` (`provisioningTaskGrant`). `openapi.json` chỉ có mã lỗi ở route này, và `holders.personal` chỉ được gọi từ `provisioning-grant-writer.service.ts`.
- Mục 10 và 11 sai `operationId`: đúng là `managerDashboardGet` và `personalDataExport`, không phải `managerDashboard` và `mePersonalDataExport`.

**R4. Luật SPEC không có test giữ** (đột biến sống, chi tiết ở phần b):

1. `coveredBeforeCutoffTo >= usableOn`. Bỏ đi thì ghế cấp **sau** mốc mà chưa dùng bao giờ thành `G4` thay vì `G3`. Đã chạy thêm 47 ca integration của luật `G3`/`G4`, vẫn xanh.
2. Dòng tệp nhập của **người nghỉ** chỉ xóa khi lượt nhập đã đóng. `VD-N1j` chỉ thử nhánh 6 tháng, nên vế _bỏ điều kiện đã đóng_ của `MUT-N1e` mới phủ một nửa.
3. Hai ánh xạ cùng đã kết thúc thì lấy cái **sau cùng**. Đảo thứ tự vẫn xanh. Đây là luật quyết định xóa số liệu của ai.
4. Mốc phủ định tính theo **ngày lập đề nghị**. Đổi sang hôm nay vẫn xanh, vì `VD-N1s` lập 01/09, nhập 06/09, ngày dùng 15/01. Cần một ngày dùng nằm giữa hai mốc.
5. `personalVendorUsage`: bỏ `superseded_by_import_id IS NULL`, hoặc bỏ `status = 'COMPLETED'`, đều xanh. SPEC N17 nêu rõ cả hai.

### Cần chốt

**Q1. Lịch sử chỉ có từ Tool thì sau khi dọn vẫn kết luận _chưa từng dùng_.**

- Đã chạy: Lan dùng qua Tool 10/02, nguồn hãng phủ từ 10/06.
- Trước dọn Tool: `G4` ACTION, ngày cuối 10/02, MEDIUM. Sau `CollectorRetentionService.purge`: **`G3` ACTION `NEVER_ACTIVE`, HIGH**.
- `usage-evidence.service.ts` đặt cứng `coveredBeforeCutoffTo: null` cho nguồn Tool.
- Việc xóa Tool có sẵn trên dev. SPEC có câu _không được kết luận chưa từng dùng_ và `D02-17` nói _mọi nguồn_, nhưng điều kiện lại là _báo cáo đã xác nhận_ (chỉ hãng có). Đọc được hai nghĩa, vùng thu hồi.

**Q2. Còn định danh `OPEN` thì đề nghị `G4` biến mất sau khi dọn.**

- Đã chạy: trước dọn `G4` ACTION MEDIUM; sau dọn không có đề nghị, ghế ở trạng thái `UNMATCHED_IDENTITY`.
- SPEC có câu _cổng định danh vẫn dùng dấu hiệu thật_ nên mã làm đúng chữ. Nhưng nó trái _nhóm trước và sau phải như nhau_. Chỉ cần một định danh lạ là mọi ghế có lần dùng cuối trước mốc, đã bị dọn, của ứng dụng đó không được đề nghị.

**Q3. `activeMappingMethods` đổi độ tin cậy của người chưa bị xóa gì.**

- Đã chạy bằng cách chặn lời gọi này (`mockResolvedValue(new Map())`, tương đương cách tính của dev theo mã `origin/dev`; không chạy dev thật). Ghế từ 10/04, không dọn gì:

| Người                                                              | Như dev                       | Nhánh                         |
| ------------------------------------------------------------------ | ----------------------------- | ----------------------------- |
| Hai định danh: email khớp đúng có dùng, bí danh không dùng bao giờ | `G4` HIGH, `EXACT_EMAIL`      | `G4` **MEDIUM**, `ALIAS_RULE` |
| `G3` chưa dùng bao giờ, có ánh xạ bí danh                          | `G3` HIGH, không có cách khớp | `G3` **MEDIUM**, `ALIAS_RULE` |

- SPEC có câu _lấy từ ánh xạ của người đó, không chỉ từ các ngày còn lại_ nên được phép. Nhóm, bậc, số ngày không đổi.
- Người chỉ có số liệu Tool mà có ánh xạ bí danh cũng bị hạ một bậc theo mã. **Chưa chạy** ca này.

**Q4. Hai việc nhỏ cần quyết.**

- Có chặn chữ nhìn giống (Kirin) ở N2 không.
- Ánh xạ sai đã gỡ: email công ty của K **đang làm** từng bị gán nhầm cho Lan, IT gỡ và chưa gán lại. Đã chạy: dọn 30/10 xóa ngày dùng 20/08 của K. Đúng chữ SPEC (_lấy ánh xạ kết thúc sau cùng_), nhưng là mất số liệu người đang làm. Đề xuất: bỏ qua định danh trùng email công ty của nhân viên khác chưa nghỉ.

### Optional

- **O1. Kiểm lại bản xem trước khi chỉ mất một phần dòng:** đã chạy, xóa 1/3 dòng rồi gọi `preview-refreshes` thì **200**, `totalRows` 3 thành 2, phiên bản 2. Lô 5.000 dòng trải qua nhiều lượt nhập nên lúc giữa hai lô có thể gặp. So `rows.length < summary.totalRows` là đủ.
- **O2. `VD-N7` và kỳ kế còn nháp:** `suspendedByVendor` thành `false` khi có kỳ kế `DRAFT` (`renewedById !== null`), trong khi N15 cùng nhánh chỉ tính kỳ `ACTIVE`. SPEC N7 ghi _chưa có kỳ kế_, đọc được hai nghĩa. Chưa chạy.
- **O3. Nhập báo cáo cũ rồi xem tổng quan trước lượt dọn kế (tối đa 1 giờ):** `v_observed` không cắt ở mốc, nên có thể hiện `activeDays > 0` với `coveredDays 0`. Đọc mã, chưa chạy.
- **O4. Gỡ ánh xạ sau khi số liệu đã dọn:** `identity.repo.ts` `reopenAfterEnd` không tìm thấy ngày nào thì thoát, định danh không quay lại hàng chờ tới báo cáo kế. Đọc mã, chưa chạy.

### Nit

- **Test `assignmentCount(subscriptionId)` trong `provisioning-k1-other-email.integration-spec.ts` luôn bằng 0.** Ghế `K1` lưu `subscription_id` là `null` (đã chạy: cấp thành công 201 vẫn đếm 0). Vế _không có quyền mới_ chỉ còn `taskCount` giữ.
- `VD-N7b` lặp `for … expect(false)` trên danh sách mà không đòi danh sách khác rỗng.
- `grantStatusOfSeats` nằm trong `transfer-old-rights.service.ts` nhưng lớp đó không dùng; nên tách tệp riêng.
- Chú thích `heldSinceBeforeCutoff` ở `assessUsage` còn ghi _a usable source_, trái `D02-17`.
- Hai bảng độ yếu của cách khớp khác nhau: `WEAKNESS` (usage) và `METHOD_STRENGTH` (optimization). Chỉ ảnh hưởng nhãn.
- `personalVendorUsage` dự phòng cứng `'Asia/Ho_Chi_Minh'` khi không có tổ chức.
- `VD-N20a` không so tiền. Tiền lớn hơn 0 chỉ được so ở `VD-N4a`.
- Không thấy `PROGRESS` của gói này trong nhánh hay worktree `be-d7-no-may-chu`, nên chưa đối chiếu được bảng GAP. Tôi không mở `NOTE MD`.

### Đã soi, không thấy lỗi

- **Xóa nhầm hoặc sót:** hai người cùng nghỉ dùng chung hộp thư. 30/10 giữ đủ 20/09, 10/10, 20/10; 14/11 xóa 20/09 và 10/10, giữ 20/10. Đúng SPEC.
- **Nghỉ rồi vào lại:** `organization_change_announcements` duy nhất theo `(kind, subject_id)`, và không thấy đường nào đưa `TERMINATED` về `ACTIVE`.
- **Đồng thời:** 3 lượt dọn song song trên 12.000 dòng, cùng lúc xác nhận một báo cáo. Xóa hết, nhật ký 5000 + 5000 + 2000, xác nhận 200, không khóa chết.
- **`preview-refreshes` chạy cùng lượt dọn:** đọc mã và unit `onLock`, không dựng đua thật. Khóa đúng thứ tự.
- **N20:** ghế đã cấp, ghế `IN_PROGRESS`, ghế `FAILED`. Danh sách xem trước trùng tác vụ thu hồi thật (dựng ghế đã cấp bằng SQL). Tiền hai bên đều rỗng trong ca này nên không chứng minh gì về tiền. Mã: hai nơi dùng cùng `planTransferRelease` và cùng tập quyền. Ghế nhóm và kỳ kế chỉ đọc mã.

## (b) Đột biến (tôi tự chạy, không trùng danh sách coder)

| #        | Đột biến                                  | Kết quả                                                                                                            |
| -------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| M1       | Ánh xạ đã kết thúc: lấy cái cũ nhất       | **Sống** 14/14                                                                                                     |
| M2       | `ACTIVE_IN_WINDOW` xét ngày cuối          | Đỏ `VD-N1w`                                                                                                        |
| M3       | Bỏ `coverage_from <= left_on`             | Đỏ `VD-N1p`, `VD-N1w`                                                                                              |
| M4       | Dòng người nghỉ: bỏ _đã đóng_             | **Sống** 14/14                                                                                                     |
| M5       | `min_day` không cộng 1                    | Đỏ `VD-N17c`                                                                                                       |
| M6       | Nhận cả `AUTH_ONLY`                       | Đỏ `VD-N17a`                                                                                                       |
| M7       | Bỏ `superseded IS NULL` ở tệp cá nhân     | **Sống** 3/3                                                                                                       |
| M8       | Bỏ `COMPLETED` ở `reportedUntil`          | **Sống** 3/3                                                                                                       |
| M9       | Bỏ mốc thay thế `cutoff − 1`              | Đỏ `VD-N1i`; unit 92/92 xanh                                                                                       |
| M10      | Mốc phủ định theo hôm nay                 | **Sống** 8/8, 92/92 unit, thêm 47/47                                                                               |
| M11, M12 | Tổng quan vẫn đọc Tool, vẫn lấy `holders` | Xanh, nhưng mỗi cái riêng là tương đương (che lẫn nhau). Chưa chạy cả hai cùng lúc; `VD-N1r` không có số liệu Tool |
| M13      | `isLeaverBy` bỏ `TERMINATED`              | **Sống** 14/14, khó xảy ra thật                                                                                    |
| M14      | Bỏ kiểm dưới khóa ở `refresh`             | Đỏ 2 unit; integration xanh                                                                                        |
| M15      | Bỏ `purgedSoftware`                       | Đỏ `VD-N1k`                                                                                                        |
| M16      | `ranges` lấy cả khoảng cũ                 | Đỏ unit `VD-N1u`/`v`; integration xanh                                                                             |
| M17      | Bỏ `>= usableOn`                          | **Sống** 8/8, 92/92 unit, thêm 47/47                                                                               |
| M18      | Bỏ điều kiện `G4` ở `reactionToActivity`  | Đỏ unit `VD-N1s`                                                                                                   |

## (c) Từng mã VD

| VD         | Test                                | Có kiểm đúng không                                                      |
| ---------- | ----------------------------------- | ----------------------------------------------------------------------- |
| N1a, h     | `vendor-usage-retention`            | Đúng                                                                    |
| N1b        | như trên                            | Đúng, đủ 400 và nhật ký                                                 |
| N1c, d     | như trên                            | Đúng. N1d dựng `ACTIVE` kèm thông báo nghỉ bằng SQL                     |
| N1e        | như trên                            | Đúng                                                                    |
| N1f        | `ghost-seat-retention`              | Đúng, cùng người, có dòng bị xóa                                        |
| N1g        | `employee-import-retention`         | Đúng                                                                    |
| N1i        | `ghost-seat-retention`              | Đúng cho một ca; thiếu hai ca R1                                        |
| N1j        | `vendor-usage-retention`            | Đúng cho nhánh 6 tháng; thiếu nhánh người nghỉ                          |
| N1k        | như trên                            | Đúng                                                                    |
| N1l, m     | như trên                            | Đúng; N1m chỉ có một ánh xạ                                             |
| N1n, o     | `ghost-seat-retention`              | Đúng; không có ghế cấp sau mốc                                          |
| N1p, w     | `vendor-usage-retention`            | Đúng                                                                    |
| N1q        | `employee-import-retention` và unit | Đúng; không có ca mất một phần                                          |
| N1r        | `vendor-usage-retention`            | Đúng cho hãng; không có Tool                                            |
| N1s        | `ghost-seat-retention` và unit      | Đúng hai ca; không giữ _ngày lập đề nghị_                               |
| N1t, u     | `ghost-seat-retention`              | Đúng                                                                    |
| N1v        | như trên                            | Đúng                                                                    |
| N1x        | hai tệp                             | Đúng, 5000 + 1                                                          |
| N2a, c, e  | `provisioning-k1-other-email`       | Đúng mã lỗi; vế đếm ghế xanh giả; N2e chỉ có U+200B                     |
| N2b, d     | như trên                            | Đúng                                                                    |
| N4a        | `mf3-transfer.flow`                 | Đọc, chưa chạy. So tiền lớn hơn 0 với DB                                |
| N4b        | như trên                            | Đọc, chưa chạy. Đúng                                                    |
| N4c        | `mf2-abrupt-departure.flow`         | Đọc, chưa chạy. Đúng: còn 1 tác vụ thì mở, xong thì tự đóng             |
| N4d        | như trên                            | Đọc, chưa chạy. Đúng                                                    |
| N7a, b     | `vendor-suspension`                 | Đúng; N7b có vòng lặp có thể rỗng                                       |
| N7c, d     | unit, thêm integration cho c        | Đúng                                                                    |
| N16a, b, c | unit, N16a thêm integration         | Đúng; kỳ vọng trong test khớp SPEC. Unit và integration N16 tôi chỉ đọc |
| N17a, b    | `personal-data`                     | Đúng; thiếu dòng bị thay và báo cáo chưa xác nhận                       |
| N17c, d    | như trên                            | Đúng, có ca giờ Việt Nam                                                |
| N20a       | `transfer-impact`                   | Đúng về danh sách; không so tiền                                        |

## (d) Sổ tệp `src` (không tính test)

**Đọc hết:** `vendor-usage-retention/*`; `usage-retention.policy`; `usage-employee.repo`; `usage-overview.repo`; `usage-overview-query.service`; `usage-employee-view.service`; `usage-overview-scope.service`; `usage-evidence.{service,repo,policy}`; `usage-evidence.{api,types}`; `usage-rules-seat.service`; `usage-negation.service`; `usage-assessment.policy`; `employee-import-preview.service`; `employee-import/retention/*`; `transfer-{impact,revocation,closure,old-rights}.service`; `transfer-sweep.policy`; `provisioning-holder.service`; `version-form-check.policy`; `vendor-suspension/*`; `person-id.dto`.

Đọc hết thêm, ngoài diff: `confidence.policy`, `usage-gates.policy`, `evidence-workspace.policy`, `usage-rules-context.service`, `usage-evidence-snapshot.policy`, `account-identifier.policy`, `core/email`, `transfer-effects.service`, `transfer-release.policy`.

**Một phần (chỉ đọc diff):** `requests-spend.messages`; `audit-action-catalog-core.types`; `version-form-warnings.json`; `version-form.types`; `subscription.repo`; `manager-dashboard.{controller,service}`; `personal-data{-facts.service,.controller,.service}`; `data-import.module`; `employee-imports.controller`; `assignment-list.service`; `department-tools.{controller,service}`; `license-keys.controller`; `licensing.module`; `my-software.{repo,service}`; `provisioning.http-errors`; `provisioning-grant-writer.service`; `provisioning-tasks.controller`; `licensing.{errors,types}`; `notification-texts-budget.types`; `parameter-definitions.policy`; `announcement.repo`; `organization-change.service`; `organization-read.api`; `spend-decision.policy`; `collector-retention.{service,policy}`; ba README (`data-import`, `licensing`, `usage`).

42 tệp `*.dto.ts` đổi: đa số chỉ lọc các dòng khác `personId()`/`z.uuid()`, không đọc từng ngữ cảnh.

**Chưa đọc:** diff của `usage.module.ts` (chỉ biết job có đăng ký qua unit `is registered as a provider` và `security-jobs.md`). Nhánh không đổi `prisma/`.

## (e) Chưa làm

- Không chạy hai tệp flow, `test/http`, kiểm kiểu, lint, các gate, CI, nightly.
- Không chạy mã `origin/dev` thật; Q3 dùng cách chặn lời gọi, phần còn lại so bằng đọc diff.
- Chưa dựng ca N20 có tiền lớn hơn 0, ghế nhóm, kỳ kế; chưa dựng đua thật cho `preview-refreshes`.
- Chưa kiểm N3, N5, N6, N8–N15 ngoài việc lướt diff.
- Chưa đối chiếu từng quy tắc trong `ARCHITECTURE.md` và `docs/rules/*`; phần kiến trúc dựa trên đọc mã.
