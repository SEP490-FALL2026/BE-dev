# REVIEW-CODE — budget-review-v2 (review độc lập, 04/12/2026)

Đối tượng: `origin/feat/budget-review-v2` tip `fdf6be06c0e136dcbacb941ceb158238114a1110`, so với `origin/dev` `9596ccbfb` bằng
`git diff origin/dev...tip` (185 file). Chỉ đọc tĩnh; không chạy test (CI `47196061440` 8/8 xanh là số của coder, tôi không chạy lại).

Skill đã đọc và dùng: `agent-skills:code-review-and-quality` (quy trình 5 trục, nhãn mức độ), `agent-skills:security-and-hardening`
(OTP, quyền, giới hạn tần suất), `superpowers:verification-before-completion` (mỗi kết luận kèm chỗ đã đọc; chỗ chưa kiểm ghi rõ).

## 1. Kết luận

**Mở PR được.** Không có phát hiện Critical hay Important. Có 8 phát hiện Minor/Nit, không cái nào chặn merge; 3 câu cần Owner quyết
(mục 4), cả ba đều có thể quyết sau khi mở PR.

F1-05 (flows nightly) **không phải lỗi tiền trên đường thật**: ca flow tự sửa thẳng `budget_versions` bằng SQL thành trạng thái mà API
không tạo ra được (mục 5). Sửa ở file flow, ngoài gói v2.

## 2. Đã kiểm và thấy đúng (đọc code thật trên tip)

| Trọng tâm | Kết quả | Chỗ đã đọc |
| --- | --- | --- |
| Mã băm OTP | HMAC-SHA256 trên `confirmation:v1:` + purpose + subjectKey + challengeId + code, so bằng `timingSafeEqual` sau khi kiểm độ dài | `identity-access/confirmation/confirmation-code.policy.ts:25-42` |
| Hạn và hạn mức | 10 phút, chờ 60 s, 5 mã/giờ/việc, 20 mã/giờ/tài khoản, 5 lần sai thì khóa | `confirmation-code.policy.ts:4-9, 91-97`; `confirmation-challenge.service.ts:138-159, 187-204` |
| Lần sai được ghi trước khi báo lỗi | `verify` trả `WRONG`, cả ba bên gọi trả kết quả ra khỏi transaction rồi mới ném | `budget-adjustment-create.service.ts:46-54`; `review/budget-review-signature.service.ts` (`sign`); `version/issuance/version-issuance.service.ts:107-130` |
| Mã dùng một lần | `markConsumed` dưới khóa hàng `FOR UPDATE`; hành động lỗi sau mã đúng thì rollback, mã còn dùng được | `confirmation-challenge.service.ts:102-128`; `confirmation-challenge.repo.ts:59-74` |
| Ràng buộc người + mục đích + tổ chức + nội dung | khác người/mục đích/tổ chức ⟹ `CODE_EXPIRED`; khác subjectKey ⟹ `SUBJECT_MISMATCH`, đều trước khi so mã (không lộ gì về mã) | `confirmation-code.policy.ts:58-85` |
| Nội dung _Chuyển_ nằm trong subjectKey | sha256 của năm, nguồn, đích, số tiền, lý do chuyển, id đề nghị, lý do; đổi một trường là mã không dùng được | `adjustment/budget-transfer.policy.ts:25-39` |
| Bảng chỉ ghi thêm | trigger chỉ cho tăng `attempts` và đặt một mốc kết thúc, cấm DELETE/TRUNCATE; role runtime `INSERT, SELECT, UPDATE` | migration `20261225000100_brv2_confirmation_challenges:38-99`; `infrastructure/database/database-role-judgement.ts:55-56` |
| Không lộ mã | mã chỉ đi vào `enqueueEmail` (payload mã hóa bằng `PayloadCipherService`, `notifications/public/notifications.api.ts:31`); audit ghi email đã che, không ghi mã; response không có mã | `confirmation-challenge.service.ts:65-95, 161-185` |
| Tầng module | `budgets` chỉ import `identity-access/public/*` và module facade; gate `module-graph` có dòng export duy nhất `ConfirmationChallengesApi` | `grep "identity-access/" src/modules/budgets` |
| R1 chỉ quý | tháng khác 3/6/9 ⟹ 422 trước mọi kiểm khác; nhắc chỉ ở ngày làm việc thứ 5 của tháng 4/7/10 | `review/budget-review-snapshot.service.ts:47`; `review/budget-review.policy.ts` (`isQuarterMonth`, `reviewReminderFor`) |
| O-1 | tính lại seat-tháng `month−2, month−1, month`, tuần tự, thử cả ba, lỗi thì không đóng kỳ và gộp `subscriptionIds`; mỗi thuê bao một transaction riêng nên chạy lại an toàn | `budget-review-snapshot.service.ts` (`chargeSeatMonths`); `seat-month/seat-month.service.ts:78-120` |
| O-2 | `warnAboutPool`, `warnIdleRatio`, nhắc giải trình vẫn chạy mỗi lượt | `review/reminder/budget-review-reminder.service.ts` |
| R3 chỉ _Chuyển_ | loại khác ⟹ `KIND_RETIRED` trước mọi khóa; `judgeAdjustment`/`shapeRefusalOf` không đổi (diff chỉ thêm `requestMismatchOf`) | `budget-transfer-confirmation.service.ts:76-88`; diff `budget-adjustment.policy.ts` |
| Tổng không đổi | một bản ghi có cả nguồn và đích; nguồn không cho quá số cơ sở hiệu lực (`OVER_BASE`), không xuống dưới dự kiến cuối năm, `COST_CENTER_CHANGE` không quá phần còn lại; kiểm hai lần (trước mã và trong `apply`) dưới khóa kỳ + khóa năm theo id CC tăng | `budget-adjustment.policy.ts:64-102`; `budget-adjustment-lock.service.ts:25-39`; `budget-adjustment-apply.service.ts:35-67` |
| Người duyệt chi mất quyền | `BudgetAdjustmentDecisionService.decide()` chỉ ném `DECISION_RETIRED`; `repo.decide` chỉ còn một nơi gọi là `BudgetAdjustmentCreateService.make` trên bản ghi nó vừa chèn; `lockById` đã gỡ; không có câu `UPDATE budget_adjustments` nào khác | `grep "\.decide(\|budgetAdjustment\.update"` trên `src` |
| R2, O-4 | `GIVE` cần ngân sách hiện hành; `ASK` gọi `requireReceiverReady`; từ chối/chuyển khóa hàng đề nghị nên chỉ một bên thắng | `adjustment-request/budget-adjustment-request.service.ts:133-198`; `budget-adjustment-request-link.service.ts:37-58` |
| R5 | Duyệt ⟹ `APPROVED_AWAITING_ISSUE`; chỗ đọc "hiện hành" vẫn chỉ `APPROVED` hoặc `EXPIRED` không `neverCurrent` (`version.repo.ts:117, 250-263`, `budget-view.repo.ts:26`); chờ ban hành tính vào trần (`allocatedOfYear`, `countedInYear`), chặn phiên bản thứ hai (`inFlight` + index), hết năm ⟹ `EXPIRED neverCurrent` | diff `budget/version.repo.ts`, `budget/budget-facts.repo.ts`, `budget/budget.policy.ts`; migration `…000400` |
| Ban hành | khóa hàng phiên bản theo id ⟹ khóa năm theo id CC ⟹ mã; tất cả hoặc không; cam kết chờ được gắn lúc ban hành | `version-issuance.service.ts:103-140`; `version-issuance-writer.service.ts:37-99` |
| Số route | 8 route mới, 495 ⟹ 503 | diff `docs/generated/routes.md` |
| Seed | `NOT_IN_V5` còn `demo.budget-reviews`; không gọi `noticeDue`; số đếm `seed-rerun` đổi có lý do (5 chuyển `APPROVED`, 6 đề nghị) | `cli/seed/seed-steps.ts:70`; diff `seed-rerun.integration-spec.ts` |
| `POL-MF4` | không còn "mặc định 10 %"; ghi rõ ba việc ký OTP của Finance | diff `policies/initial/pol-mf4.types.ts` |
| Ngoài phạm vi | không file nào dưới `src/modules/requests/**` đổi | `git diff --stat origin/dev...tip -- src/modules/requests` rỗng |

**D-L1-2 (advisory lock thêm), nguy cơ deadlock:** không thấy vòng chờ. Xin mã lấy khóa nghiệp vụ của bên gọi, rồi advisory
`confirmation:<nhân viên>:<mục đích>`, rồi mới chạm hàng mã còn mở. Xác nhận lấy khóa nghiệp vụ rồi chỉ khóa một hàng mã, không lấy
advisory. Giao dịch đang giữ hàng mã không còn chờ thêm khóa nào của bên xin mã, nên bên xin mã chỉ chờ một chiều. _Chuyển_ (khóa kỳ ⟹
khóa năm id tăng) và ban hành (hàng phiên bản ⟹ khóa năm id tăng) cùng lấy khóa năm theo thứ tự tăng; có ca integration cho đúng cặp này.
Dòng 11 và 12 thêm vào `docs/rules/database-business.md` khớp code.

**D-J-3 (bỏ hai ca test):** đúng là luồng đã bỏ. Ca "hai bổ sung quyết cùng lúc" được thay bằng "two transfers made at once never take
the same surplus"; ca seed "hoàn tất quyết định còn treo" không còn đường chạy. Các ca luật tiền còn lại (AC-2, AC-4, sàn dự kiến,
`COST_CENTER_CHANGE`, AD1-01/03/04, R-48, ngưỡng 80/100 %) đều có bản chuyển sang _Chuyển_ trong diff.

**D-L4-6 (spy hạn mức trong helper test):** chấp nhận được. Spy chỉ ở `test/support/budget-issuance.ts` (`issueVersions`), bỏ qua
đúng một lượt 20 mã/giờ; route thật vẫn được đi ở `preparedIssuance`, suite ban hành và suite lõi OTP.

## 3. Bảng phát hiện

| Mã | Mức | Chỗ (trên tip) | Đường kích hoạt, nhãn | Sửa đề xuất |
| --- | --- | --- | --- | --- |
| R-1 | Minor (Owner quyết) | `budgets/version/version-adjustment-creation.service.ts:59-70` | **Hiện hành.** _Chuyển_ vào phòng chưa có ngân sách ⟹ chèn `budget_version_decisions` với `decided_by` = Finance nhưng `decider_role = 'SPENDING_APPROVER'`. Không code nào đọc `decider_role` (`DecisionRepo.latestOf` không lấy cột này, API chỉ trả người quyết), nên màn hình và luật không sai; chỉ sai khi đọc thẳng bảng để kiểm toán. CHECK DB chỉ cho một giá trị (`20261023190000…:75`) | Xem câu Q-1 |
| R-2 | Minor | `test/flows/mf1-request-contract.flow-spec.ts:247-250` | **Hiện hành trên flows nightly, lý thuyết trên đường thật.** Xem mục 5 | Sửa ca flow (mục 5) |
| R-3 | Minor | `identity-access/confirmation/confirmation-challenge.service.ts:138-158` | **Hiện hành.** Hạn mức 20 mã/giờ bị trừ **trước** khi kiểm chờ 60 s, nên lượt xin mã bị từ chối vì chờ 60 s vẫn mất một lượt. Finance bấm gửi lại nhiều lần có thể tự khóa mình một giờ cho cả ba việc ký. `seed:reset` cũng xin 9 mã bằng tài khoản Finance (4 ban hành + 5 chuyển) qua HTTP thật | Chuyển `rateLimiter.consume` xuống sau `resendWaitSeconds`, hoặc giữ nguyên và ghi vào lời dặn demo. Chưa kiểm: `seed:reset` có đổi `appUserId` (đặt lại hạn mức) hay không |
| R-4 | Minor | `adjustment/budget-adjustment-notifier.service.ts:22-31` | **Hiện hành.** Thông báo `BUDGET_ADJUSTMENT_TRANSFERRED` dùng `currentHeadOf`, gồm cả người **sắp** nhận phòng khi phòng chưa có trưởng hôm nay (D-L3-8); thông báo rà soát quý thì chỉ trưởng phòng hôm nay (D-17). Thông báo không có số tiền | Xem câu Q-3 |
| R-5 | Minor | `adjustment/budget-adjustment-decision.service.ts:11-13` | **Dữ liệu cũ.** Điều chỉnh `PENDING` tạo trước v2 không ai quyết được nữa, kể cả từ chối; nó nằm `PENDING` mãi trong `GET /v1/budget-adjustments`. Không ảnh hưởng tiền (chỉ `APPROVED` được tính). `seed:reset` sau deploy xóa hết | Không cần sửa cho demo; ghi vào `DOCS-CHANGES.md` rằng DB không reset sẽ còn bản ghi `PENDING` |
| R-6 | Minor | `policies/initial/pol-mf4.types.ts` (mục ngoại lệ) | **Hiện hành.** Chữ mới "lãnh đạo lấy bớt tiền sau khóa kỳ ⟹ xử lý ngoài hệ thống, tổng ngân sách không đổi trong năm" là câu nghiệp vụ coder tự viết khi bỏ _Giảm Trần năm_ | Xem câu Q-2 |
| R-7 | Nit | `version-adjustment-creation.service.ts:19, 28`; `budget/decision.repo.ts:20` | Comment còn nói Người duyệt chi duyệt điều chỉnh | Sửa comment cùng lúc với R-1 |
| R-8 | Nit | `cli/seed/steps/budget-targets.ts` (D-J-4) | `LAST_MONTH = 10` và comment cũ; bước này không chạy trong v5 | Sửa ở lượt sau |

Không xếp thành phát hiện, ghi để biết:

- Mã ký biên bản quý chỉ ràng buộc id kỳ (đúng SPEC §3.0). Giải trình nộp sau khi xin mã và trước khi ký vẫn nằm trong chữ ký đó.
- Đề nghị `SUBMITTED` của năm đã hết không tự đóng; Finance vẫn từ chối được. Nhãn lý thuyết.
- `issue` trong `_Chuyển_` xác nhận mã trước khi kiểm lại số (`create.service.ts:47-50`): mã đúng mà số không còn đạt thì rollback, mã
  còn dùng được. Đúng SPEC §3.3.

Chưa kiểm: toàn bộ `openapi.json` (chỉ đọc mô tả ở controller và DTO của 8 route mới và 4 route đổi); chữ thông báo in-app; các file
`*.spec.ts` của seed; phép tính trong `BudgetReviewFiguresService.linesOf` (có sẵn, gói này chỉ gọi lại).

## 4. Câu cần Owner quyết

**Q-1 (R-1, D-L3-3) — vai ghi trên quyết định của phiên bản do _Chuyển_ tạo.**

- A. Giữ `SPENDING_APPROVER` như hiện tại. 0 code. Bảng ghi sai vai; audit `BUDGET_ADJUSTMENT.TRANSFERRED` (có `challengeId`, vai của
  người làm) vẫn là bằng chứng đúng.
- B. Migration nới CHECK thành `IN ('SPENDING_APPROVER','FINANCE')`, ghi `'FINANCE'` cho origin `ADJUSTMENT`, sửa kiểu `NewDecision` và
  comment. Khoảng 4 file, một migration expand-only.
- **Khuyến nghị: B, làm sau demo** (không chặn PR). Trước demo giữ A vì không ai đọc cột này.

**Q-2 (R-6) — chữ `POL-MF4` cho ca lãnh đạo lấy bớt tiền sau khóa kỳ.**

- A. Giữ câu "xử lý ngoài hệ thống, tổng ngân sách không đổi trong năm".
- B. Owner cho câu khác.
- **Khuyến nghị: A**, khớp R3 ("Tổng ngân sách không đổi") và §5 SPEC (không tăng/giảm Trần năm sau khóa).

**Q-3 (R-4, D-L3-8) — ai nhận thông báo _Chuyển_ khi phòng chưa có trưởng hôm nay.**

- A. Giữ: báo người sắp nhận phòng.
- B. Chỉ trưởng phòng hôm nay, như D-17.
- **Khuyến nghị: A.** Thông báo không có số tiền, và người sắp nhận phòng là người cần biết ngân sách phòng vừa đổi.

## 5. F1-05 (`mf1-request-contract`, flows nightly)

**Kết luận: dữ liệu của ca flow sai, không phải code tính sai. Đường thật không trả 500.**

Nguyên nhân, đã đối chiếu số:

1. `base_minor` của lần kiểm ngân sách **không** tính bằng "ngân sách − dự phòng". Nó là số cơ sở hiệu lực = `version.baseMinor` + tổng
   điều chỉnh đã duyệt của phòng (`budgets/budget/budget-facts.repo.ts:58-65`); `budget_minor` = số đó + dự phòng
   (`requests/spend/budget-check.policy.ts:159-160`), ghi thẳng không kẹp (`requests/spend/budget-check.repo.ts:125-146`).
2. Ca F1-05 sửa thẳng DB: `UPDATE budget_versions SET base_minor = 1, reserve_minor = total − 1` cho CC-ENG
   (`mf1-request-contract.flow-spec.ts:247-250`). Con số 96.299.999 là do **chính ca test** đặt, không phải Finance nhập.
3. Seed có các lần _Chuyển_ đã duyệt lấy tiền từ ENG. Số cơ sở hiệu lực = 1 − số đã chuyển đi:
   - gốc `a6536ad9f`: ENG→DES 5.000.000 ⟹ 1 − 5.000.000 = **−4.999.999**; budget = −4.999.999 + 96.299.999 = 91.300.000. Khớp log.
   - tip: 5.000.000 + 500.000 (`finance.ts`) + 1.000.000 + 800.000 (`budget-adjustment-requests.steps.ts:35, 44`) = 7.300.000 ⟹
     **−7.299.999**; budget = 89.000.000. Khớp dòng lỗi trong `flows-tip.log:726`.
4. CHECK `request_budget_check_years_levels_check` đòi `base_minor >= 0` (migration `20261109140000…:53-57`) ⟹ lỗi 23514 ⟹ 500.

Trả lời câu của điều phối: dự phòng lớn hơn số cơ sở **không** làm `base_minor` âm. Nếu Finance nhập cơ sở 1 và dự phòng 96 triệu mà
phòng chưa chuyển đi đồng nào thì `base_minor` = 1, hợp lệ; đó chính là trạng thái ca test muốn dựng. Tôi chưa kiểm B1 có chặn dự phòng
so với số cơ sở hay không, vì nó không liên quan tới lỗi này.

Đường thật có tới được không: **lý thuyết.** Số cơ sở hiệu lực chỉ âm khi tiền chuyển đi lớn hơn số cơ sở của phiên bản. `judgeAdjustment`
chặn bằng `OVER_BASE` trên số hiệu lực (`budget-adjustment.policy.ts:82-84`), dưới khóa kỳ; phiên bản đã gửi không sửa được số
(`canEdit` chỉ `DRAFT`/`CHANGES_REQUESTED`). Chỉ SQL tay mới tạo ra trạng thái này. Ca này đỏ từ khi seed có lần _Chuyển_ ENG→DES, trước v2.

Sửa đề xuất (ngoài gói v2, file flow):

- Trong F1-05, đọc tổng đã chuyển đi của CC-ENG rồi đặt `base_minor = 1 + đã_chuyển_đi − đã_nhận`, `reserve_minor = total − base_minor`, để
  số cơ sở hiệu lực đúng bằng 1 như ý ca test. Chưa chạy thử; sau khi sửa cần xem ca còn qua trần rút dự phòng 20 % (Q-9) hay không.
- Tùy chọn, không cần cho demo: `BudgetCheckService` gặp số cơ sở âm thì ném lỗi nghiệp vụ có mã thay vì để DB trả 500.

F1-02 và 5 ca `mf4-budget` tôi không điều tra (ngoài yêu cầu).
