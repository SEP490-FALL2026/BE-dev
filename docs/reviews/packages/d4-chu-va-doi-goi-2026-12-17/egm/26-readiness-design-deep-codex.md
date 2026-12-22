# Codex (gpt-6.2-sol, high, chỉ đọc) — Đợt 4 implementation-readiness + design (tiền/quyền/khóa) trên b3879371e — 18/12/2026 — NGUYÊN VĂN

Đối chiếu read-only SPEC 1.2, PLAN, hai prompt và các quyết định Owner trên `origin/dev` tại `b3879371e85790173b6ac4513e4a11a4973b2c3f`. Các nhận định về Đợt 3b dựa trên SPEC 0.8 và PLAN Sửa 0.9/1.0 vì phần triển khai chưa có trên SHA này.

## Critical

1. **Làn S · E3 bỏ sót đường cấp quyền theo vai K2.** Sau khi mở `N` và thu hồi xong `L`, một Người duyệt chi khác E có thể được cấp quyền theo vai trên cùng kỳ với tài khoản chuẩn hóa của `N`. Đường 3b chỉ kiểm người nhận trên cùng gói. EXCLUDE của D4 bỏ qua `N` đang chờ. Quyền theo vai có thể được ghi thành công, rồi lần hoàn tất `N` trả `SUPERSEDED`. Đây là hệ quả tĩnh của hai thiết kế khi chạy chung. `D4 SPEC §6, §15.1, §21.1` · `D3b SPEC §3.1:99–118` · `20261113000600_licensing_machine_account_flag/migration.sql:34–54`.

   **Thêm vào SPEC §15.1 và allowlist S2:** “Cấp quyền theo vai K2 cũng chạy E3 dưới khóa kỳ, sau `ALREADY_HELD` theo gói và trước `INSERT`. Kiểm trùng người–kỳ trước, trả `409 ROLE_RIGHT.ALREADY_HELD`; sau đó kiểm trùng tài khoản chuẩn hóa, trả `409 ROLE_RIGHT.IDENTIFIER_IN_USE`. `personalOfPlan` giữ predicate 3b. S2 được sửa `role-right-grant.service.ts`. VD integration dùng người nhận A khác E, cho `L` kết thúc, thử cấp quyền theo vai với tài khoản của `N`, assert 409, rồi hoàn tất `N` và assert 200.”

2. **Làn S · Hai thời điểm hoàn tất có thể cho hai năm hoàn cam kết.** Licensing dùng `context.now` để tính `completedOn`. Requests tạo `new Date()` khi nhận outcome, sau đó `give` lấy năm của thời điểm mới. Nếu `L` kết thúc ngày 31/12 nhưng listener tới bước hoàn tiền ngày 01/01, cam kết tháng 12 có thể bị bỏ qua. Với giá 310.000 VND/tháng và đủ số dư, hai cách đọc SPEC cho kết quả **10.000 VND hoặc 0 VND**. `SPEC §4.4–§4.5, §17.5, §21.2` · `provisioning-task-frame.service.ts:73–91` · `provisioning-grant-completion.service.ts:77–111` · `access-request-grant.listener.ts:104–130` · `seat-release.service.ts:223–232`.

   **Thay câu lấy năm trong §4.5 và §21.2:** “`afterInPlaceSwitch` truyền `currentYear = fiscalYearOf(endedOn)` vào `give`, với `endedOn = completedOn` đã ghi cho `L`. `now` là timestamp ghi sổ. Các caller hiện tại giữ cách lấy năm của mình. VD kiểm `completedOn = 31/12/Y`, listener chạy `01/01/Y+1`, cam kết tháng 12 còn giữ 310.000 VND, sổ ghi `REVOKED` 10.000 VND cho năm Y.”

3. **Làn S · VD-30 chưa khóa được cuộc đua với lô cam kết đầu năm.** Giả thuyết tĩnh cần kiểm bằng hai giao dịch. Lô khóa `RQ-A` và đọc `L` còn mở, trong một batch chưa chứa `RQ-B`. Hoàn tất khóa `RQ-B`, đóng `L` và tìm cam kết của `RQ-A` khi khoản năm mới chưa tồn tại. Lô sau đó có thể ghi đủ 1.860.000 VND từ dữ kiện đã đọc mà lần hoàn tất vừa bỏ qua. Khóa các dòng cam kết hiện có không bảo vệ dòng chưa được chèn. `SPEC §4.5, §8.1, §21.4–§21.6` · `year-start-commitments.repo.ts:175–215` · `year-start-commitments-batch.service.ts:133–147,263–303` · `seat-release.service.ts:223–232` · `commitment.repo.ts:147–171`.

   **Thêm vào §8.1 và §21.6:** “Với đổi tại chỗ, sau khi khóa tác vụ cấp và xác thực actor, Requests khóa một lượt theo `id` tăng các Request thuộc phạm vi hoàn của `L` cùng `RQ-B`, trước khi Licensing khóa kỳ. Đọc lại dưới khóa. `reportOutcome` dùng lại khóa đã giữ. Thêm VD-30(c) 2C với `RQ-A` và `RQ-B` ở hai batch khác nhau. Giữ lô sau khi đọc `L`, cho hoàn tất xếp hàng, rồi nhả lô. Sau cả hai giao dịch, `RQ-A` còn giữ đúng 40.000 VND cho 01–04/01.” Ghi cổng Requests và các tệp liên quan vào allowlist S2/S4. Cùng lúc sửa lịch §8.1 để ghi đầy đủ tầng `3c`, `4`, `9` và `9b` theo `database-business.md:120–135`.

4. **Làn S · Đường khôi phục có thể chọn image cũ sau khi D4 đã ghi `N`.** Image cũ gọi `recordGranted(N)` khi `L` còn mở. Với schema mới, thao tác có thể gặp `23P01`. Đường đọc thu hồi của image cũ cũng chưa loại `N` đang chờ. Runbook hiện dùng nhãn image và các dạng dữ liệu đã đăng ký để quyết định khôi phục. D4 chưa đăng ký dạng dữ liệu này. `SPEC §6` · `PLAN:49` · `provisioning-grant-completion.service.ts:92–111` · `revocation-read.repo.ts:53–70` · `deploy-release.sh:560–574,673–674` · `migration-preflight.repo.ts:61–95`.

   **Thêm vào SPEC §6 và PLAN S1:** “Đăng ký `license-assignment-in-place-switch` trong recovery preflight và nhãn runtime `Dockerfile`. Đếm hàng có `switch_source_assignment_id IS NOT NULL`, trả 0 khi cột chưa tồn tại. Kiểm image thiếu nhãn qua preflight trước khi ghi hàng D4 đầu tiên và bị từ chối sau khi ghi. Sau mốc đó dùng image có nhãn hoặc roll-forward.” Bổ sung allowlist cho `Dockerfile`, `recovery-target.policy.ts`, `migration-preflight.repo.ts`, hai spec recovery và mục runbook liên quan.

5. **Cả hai làn · Điều kiện giao trái D18-V.** Prompt Bảo cho bắt đầu sau Đợt 3 B. Prompt Neon chỉ chờ Đợt 3b. Cả hai đều có thể bắt đầu khi gói sửa AI còn mở, hoặc khi mới squash P1 của 3b. `PLAN:3,9–14` · `PROMPT-BAO:9` · `PROMPT-NEON:9` · `DECISIONS.md:383` · `D3b PLAN:129–154` · `scripts/verify/merged-migrations.txt:370–373`.

   **Thay điều kiện ở cả ba tệp:** “Chỉ tạo nhánh sau khi điều phối xác nhận Đợt 3b đã tích hợp P1 và cả hai nhánh P2, đồng thời gói sửa AI đã hoàn tất theo D18-V. Giao `<SHA_T>` hoặc `<SHA_S>` đủ 40 ký tự và `<N_OPENAPI>` trên chính SHA đó. Kiểm SHA chứa các commit tích hợp BE được giao, hai migration M1/M2 của 3b đã có trong cây và sổ, và tập `(method, path, operationId)` khớp baseline. Làn S nhận thêm `<MIGRATION_D4>`, lớn hơn migration cuối trên SHA bắt đầu và sau M2 `20261231010500_licensing_role_right_flag`. Thiếu hoặc lệch điều kiện thì ghi `CHƯA-BẮT-ĐẦU` và dừng.” Baseline kiểm tại `b3879371e` là **509** operation. D4 giữ delta **0** so với SHA được giao. Mốc **+2** thuộc 3b. `openapi-presentation.http-spec.ts:322`.

6. **Làn T · T3 yêu cầu dịch một khóa đã bị xóa.** `REQUEST_OPEN_NEW_LIMIT` vẫn có trong bảng §3.3. Nếu coder khôi phục khóa để đạt 34, test hồi quy Đợt 3 sẽ đỏ vì đang yêu cầu khóa vắng và cập nhật trả 404. Trên SHA pin có **33 khóa**, đã gồm `CEILING_AI_TRUSTED`. `SPEC §3.3:151, §20.1:715` · `PROMPT-BAO:31` · `parameter-definitions.policy.ts:115–134,375–391` · `operating-parameters-http.integration-spec.ts:653–659`.

   **Xóa hàng §3.3:151, thay §20.1 và ghi chú T3:** “Lấy tập khóa thực tế trên SHA bắt đầu. `b3879371e` có 33 khóa, gồm `CEILING_AI_TRUSTED`. Dịch 27 khóa trong bảng và giữ sáu khóa AI hiện có trên SHA này. `REQUEST_OPEN_NEW_LIMIT` đã bị Đợt 3 R1 loại. Giữ assertion khóa vắng và cập nhật trả `404 PARAMETER.NOT_FOUND`.”

## Required

7. **Làn S · Chốt quyền trước khi trả lý do nghiệp vụ và bổ sung ca người ngoài phạm vi.** Các VD hiện dùng X hợp lệ. Nếu coder đưa kiểm `SWITCH_SOURCE_BUSY` lên `beforeLock`, IT ngoài phạm vi có thể nhận `sourceAssignmentId` và `revocationTaskId` thay cho 403. Code hiện phân biệt task thiếu 404 và task có thật nhưng IT ngoài phạm vi 403. Đường cancellation hiện kiểm vai `IT_ADMIN`, nguyên nhân, trạng thái và bằng chứng theo cổng riêng. `SPEC §4.2, §4.4, §4.6, §5` · `provisioning-grant-writer.service.ts:57–68,167–175` · `provisioning-task-frame.service.ts:73–91` · `provisioning.http-errors.ts:148–149,212–215` · `departure-cancellation.service.ts:69–108`.

   **Thêm vào §4.2–§4.6:** “Mở và hoàn tất giữ cổng acting IT hiện có, gồm người thay thế hoặc designee khi cổng hiện có áp dụng. Chỉ kiểm và trả chi tiết R9 sau authorization. `beforeLock` của nhánh tại chỗ chỉ khóa nhân viên. Kiểm integration actor ngoài phạm vi nhận 403 `PROVISIONING.NOT_IN_CHARGE` dù `REVOKE(L)` sống, task không tồn tại nhận 404 `PROVISIONING_TASK.NOT_FOUND`, cả hai response vắng chi tiết R9. Hủy tiếp tục qua cổng cancellation hiện hành. Kiểm người thiếu vai nhận 403, id Request thiếu nhận 404 `ACCESS_REQUEST.NOT_FOUND` và chỉ `N` thay đổi khi hủy hợp lệ.”

8. **Làn S · Cờ tài khoản máy của `N` đang chờ chưa có luật.** VD-24 chỉ đổi cờ trên `L`. Nếu E là IT Admin, route `licenseAssignmentSetMachineAccount` hiện có thể bật cờ trên `N` đang chờ. Sau đó §4.4 chỉ kiểm cờ của `L`, nên có thể đóng quyền cá nhân cũ và cấp `N` đã mang cờ máy. Đây là kịch bản tĩnh cần Owner chốt kết quả. `SPEC §4.4, §20.4` · `machine-account.policy.ts:29–40` · `machine-account.service.ts:55–70` · `machine-account.controller.ts:37,57–67`.

   **Đề xuất thêm vào §4.7 và S3:** “Khi `N` đang chờ, `licenseAssignmentSetMachineAccount` trả `409 LICENSE_ASSIGNMENT.NOT_OPEN` theo predicate dùng chung. Sau khi `N` được cấp, áp luật tài khoản máy hiện hành. VD integration sau VD-1 dùng người hưởng là IT Admin, bật cờ trên `N`, assert 409 và `N.is_machine_account = false`.” Nếu chốt hướng này, thêm service, spec và mô tả OpenAPI của route vào allowlist.

9. **Làn S · S1 có chỉ dẫn tạo migration từng thất bại, S2 thiếu một tệp test khóa.** Skill tạo migration hướng dẫn `migrate dev`, trong khi lịch sử repo đã ghi nhận `P3006` trên shadow DB và migration cũ vẫn đọc `_prisma_migrations`. Riêng S2, hai probe cũ không có `switchSourceAssignmentId`. Với phép `!== null` trong SPEC, fixture bị nhận nhầm là đổi tại chỗ và mất assertion khóa 3b của luồng cũ. `SPEC §4.4 bước 1, §6` · `PLAN:35–36` · `PROMPT-NEON:33–37` · `.claude/skills/create-migration/SKILL.md:20` · `20261029100800_change_announcements_zone_and_yearly_counters/migration.sql:17,27,36` · `OVERNIGHT-DECISIONS-L1a.md:3–4` · `provisioning-complete-lock.service.spec.ts:33–37,69–76,120–122`.

   **Thay chỉ dẫn S1 và bổ sung S2:** “Viết SQL §6 trực tiếp vào `prisma/migrations/<MIGRATION_D4>/migration.sql`. Áp checklist DB-05/15/16 và kiểm `migrate deploy` cùng `migrate diff` trên DB sạch ở CI. S2 thêm `provisioning-complete-lock.service.spec.ts` vào allowlist, đặt `switchSourceAssignmentId: null` cho hai probe cũ và thêm probe tại chỗ xác nhận khóa nhân viên, không gọi khóa tác vụ thu hồi.” Khi review DDL, đối chiếu guard sau M2 và đủ ba cột bất biến `role_right`, `role_right_origin_id`, `role_right_lot_id`.

10. **Làn T · Hai chuỗi R3 mô tả sai ngày bắt đầu tính hạn hóa đơn.** Hạn thường bắt đầu từ ngày mua seat tính theo ngày làm việc. Hạn hóa đơn xuất sau dùng ngày mua thêm đối với thuê bao không trả theo tháng, và ngày thanh toán đối với kỳ thuê bao năm. Hai câu SPEC hiện nêu đầu tháng, ngày duyệt hoặc sau khi đóng tháng. `SPEC §3.3:162–163` · `seat-ledger.policy.ts:41–63` · `seat-ledger.service.ts:416–437` · `purchase-invoice-missing-periods-query.service.ts:285–305` · `purchase-invoice-missing-periods.policy.ts:34–53`.

    **Thay hai mô tả:**

    - `SEAT_PURCHASE_INVOICE_DUE_WORKING_DAYS` — “Số ngày làm việc để nộp hóa đơn mua thêm seat theo hạn thường. Tính từ ngày mua nếu đó là ngày làm việc, hoặc từ ngày làm việc kế tiếp.”
    - `SEAT_PURCHASE_LATE_INVOICE_DAYS` — “Số ngày lịch tính từ ngày mua thêm seat để nộp hóa đơn xuất sau cho thuê bao không trả theo tháng. Với hóa đơn xuất sau của kỳ thuê bao năm, tính từ ngày thanh toán của kỳ.”

11. **Làn T · R5 thiếu cận năm 9999 và ghi mơ hồ cách sửa hai fixture.** DTO nhận ngày thật có năm bốn chữ số. `oneYearLater('9999-06-01')` vượt miền đó, trong khi `addDays` dựng và cắt ISO theo ngày bốn chữ số. Khoảng cùng ngày còn hợp lệ trên SHA pin có thể thành lỗi hoặc bị từ chối. `SPEC §3.5:189` · `PLAN:24` · `PROMPT-BAO:56` · `business-date.dto.ts:16–28` · `business-date.ts:44–49` · `usage-overview.policy.spec.ts:32–38` · `usage-overview.integration-spec.ts:285–294`.

    **Bổ sung SPEC và thay câu về fixture:** “Khi `from` có năm 9999, cận so sánh là `9999-12-31`. Giữ năm bốn chữ số khi dựng mốc năm sau. VD-18(h), unit, `9999-06-01 → 9999-06-01` hợp lệ. Hai ca cũ kiểm khoảng hợp lệ dùng `from=2025-11-15,to=2026-11-14`. VD-18(g) kiểm riêng khoảng đến `2026-11-15` trả `RANGE_TOO_LONG`.”

12. **Cả hai làn · Một số VD chưa ghim được assertion theo nhánh sản phẩm.** VD-3 kế thừa “seat trống −1” từ VD-1 dù bắt đầu hết seat và vừa mua vừa giữ một seat. VD-20 yêu cầu cả nhãn audit và thông báo lỗi R2 nhưng allowlist T2 chỉ cấp các test notification. VD-21 phần S có thể xanh khi runtime trả `IN_PLACE` nhưng thiếu mô tả trong OpenAPI. Ngoài ra chuỗi `en` của `SWITCH_SAME_SUBSCRIPTION` vẫn nói tính năng chưa được hỗ trợ. `SPEC §5, §7 VD-3/20/21, §20.2` · `PLAN:20–23,36` · `provisioning-grant-writer.service.ts:179–217` · `audit-action-catalog.policy.spec.ts:5–13` · `requests-spend.messages.ts:216–223` · `access-request.dto.ts:202–214`.

    **Thay hoặc bổ sung các hàng liên quan:**

    - “VD-3 (I). Cho dòng đích còn 0 seat trống. Khi mở với `purchase: {}` thì 201, số seat mua và số seat giữ cùng tăng một, `freeToday` vẫn bằng 0, đúng một `TOP_UP` trên dòng đích và `L` vẫn mở.”
    - “VD-20 (U, thêm I cho hợp đồng tham số). T2 thêm `audit-action-catalog.policy.spec.ts` để kiểm §3.2 #10–18 và `src/app/messages/requests-spend.messages.spec.ts` để kiểm bản `vi` của #19. T3 cập nhật các literal nhãn và mô tả đang ghim trong hai spec tham số đã liệt kê.”
    - “VD-21(T, HTTP) theo operation → schema → property. Kiểm `groundsNote` trên các body nghỉ dài, nghỉ việc và điều chuyển, gồm preview. Kiểm ba property kỳ ngân sách trên `budgetCycleCreate/List/Get/Update/Open`. VD-21(S, I + HTTP) kiểm outcome khi GET Request, enum và mô tả `IN_PLACE` trong OpenAPI. S2 được thêm test HTTP tương ứng.”
    - “Bản `en` của `PROVISIONING.SWITCH_SAME_SUBSCRIPTION` là `An in-place plan switch within the same subscription is unavailable for this case. See the reason in the error details.`”

13. **Cả hai làn · Chuẩn hóa tên test MUT và bằng chứng trên SHA bàn giao.** SPEC đã ánh xạ đủ 13 MUT còn hiệu lực tới VD. Các assertion ở MUT-14 cần phân biệt lỗi pha dựng barrier với kết quả nghiệp vụ. Prompt Neon còn bàn giao rồi mới rebase, chỉ yêu cầu CI lại, nên nightly và MUT trong PROGRESS có thể trỏ về SHA trước khi hợp nhất hai tệp chung. `SPEC §9, §16.3, §18.4, §20.3, §21.5` · `PROMPT-NEON:23–31` · `PROMPT-BAO:22–27` · `transaction-runner.ts:28–46,119–135` · `.github/workflows/ci.yml:97–99,264–271` · `.github/workflows/nightly.yml:9–15,52`.

    **Thêm vào cả hai prompt:** “Đặt tên `it` bằng mã VD và hậu tố ca ở bảng dưới. MUT chỉ đạt khi đúng assertion đỏ sau khi fixture và barrier hợp lệ. Ghi T0 trước dispatch, lấy run ID mới theo workflow, branch và `workflow_dispatch`, đối chiếu `headSha` với SHA vừa push, rồi `gh run watch <ID> --exit-status -i 30`, mỗi lần một run. Nightly truyền `-f ref=<SHA 40 ký tự>`. Ghi SHA, run ID, link job và tên đầy đủ test vào `PROGRESS-D4-<làn>.md` trước khi xóa nhánh MUT.”

    | MUT        | Tiền tố test và assertion phải đỏ                                                                                                                      |
    | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
    | 1, 2, 3    | `VD-6` mã 409 BUSY · `VD-2` hoàn tất 200 · `VD-10` `L` giữ 19 ngày                                                                                     |
    | 5, 6, 8    | `VD-11` `REVOKED` 120.000 · `VD-14(c)` `ENDS_LATER` · `VD-16(b)` `23P01` đúng EXCLUDE cá nhân                                                          |
    | 10, 11     | `VD-18(b)` và `(g)` đều `RANGE_TOO_LONG` · `VD-18(d)` hợp lệ                                                                                           |
    | 12, 13     | `VD-15` tập `assignmentId` từ `/rights` bằng `[L.id]` · `VD-22` 422 và `conflictingAssignmentId = N.id`                                                |
    | 14, 15, 16 | `VD-17(c) lượt 2` cả hai trả trong hạn, lô 2xx và hoàn tất 409 BUSY · `VD-28` vắng khoản `planSwitchInPlace:*` · `VD-31` gói đích có `[]`, `0` khi chờ |

    **Thay bước bàn giao Neon:** “Ghi bằng chứng sơ bộ khi chờ T merge. Khi điều phối báo T đã merge, rebase, giữ cả khóa `RENEWAL_REQUEST.WINDOW_NOT_OPEN` của T và các khóa `PROVISIONING.*` của S trong `requests-spend.messages.ts`, rồi sinh lại `openapi.json`. Chạy CI và nightly trên SHA cuối, chạy lại MUT có đường mã hoặc assertion đổi sau rebase. Ghi một dòng `logs.txt`, bàn giao SHA cuối và phần chưa kiểm. Coder dừng ở bàn giao, điều phối phụ trách PR và merge.” Các khóa chung nằm cạnh nhau tại `requests-spend.messages.ts:216–223`.

14. **Cả hai prompt · Ghi rõ phạm vi của D18-AG.** D18-AG cấp ngoại lệ PostgreSQL cục bộ **cho gói 3b**. Áp thẳng sang D4 sẽ đổi phạm vi quyết định Owner. `DECISIONS.md:394` · `D3b PLAN:156` · `D4 PLAN:4` · `PROMPT-BAO:24` · `PROMPT-NEON:31`.

    **Câu đưa vào PLAN và hai prompt:** “D18-AG cho phép integration trên PostgreSQL cục bộ trong Đợt 3b. Với Đợt 4, dùng `be-quick-check` trên máy và chạy HTTP, integration, nightly, MUT trên CI. Nếu Owner mở rộng ngoại lệ sang D4, ghi quyết định trong điều kiện giao và dùng PostgreSQL riêng theo `test/README.md`.”

## Optional

15. **Làn S · Khóa thêm hai assertion tiền theo nguồn.** VD-10 khớp 19 ngày `L` và 12 ngày `N`. VD-30 khớp khoản hoàn `RQ-A` **1.820.000 VND** dưới trần **1.860.000 VND**. Một fixture chỉ kiểm `RQ-B` vắng `REVOKED` vẫn xanh nếu làm mất `LATE_GRANT`. `SPEC §7 VD-10/11, §21.6` · `assignment-seat-month.repo.ts:139–154` · `year-start-commitments.policy.ts:410–432` · `seat-release.policy.ts:167–217,265–275` · `commitment.service.ts:76–98`.

    **Bổ sung VD-30:** “Trước hoàn tất, assert `RQ-B` ở `EXECUTING` và cả hai cam kết có nguồn `YEAR_START`. Đặt hạn `RQ-B` và `N` đúng 30/06, chưa áp hay hoàn tháng nào. Sau hoàn tất, `RQ-B` có `LATE_GRANT` **80.000 VND** cho 01–04/01. Assertion SQL của khoản `REVOKED` đọc mã tham chiếu từ `reason_text`.”

## Nit

16. **Đồng bộ phần đọc và allowlist trong prompt.** Hai khối GAP đã khớp template sau khi thay placeholder. Mục đọc của Bảo dừng ở §19 dù §20.1–§20.3 điều khiển T3, T4 và MUT. PLAN đầu tệp chỉ nêu cột tệp sản phẩm, còn hai prompt cho phép cả cột test. `PROMPT-CODER-LUAT-CUNG.md:6–16` · `PROMPT-BAO:15,43–54` · `PROMPT-NEON:53–67` · `PLAN:5`.

    **Thay hai câu:** “Bảo đọc thêm §20.1–§20.3.” “Cần sửa tệp ngoài hai cột ‘Tệp được sửa’ và ‘Test’ của task thì dừng task, ghi GAP và báo điều phối.”

R1 và các chuỗi cũ trong bảng R2 khớp theo nội dung trên SHA pin. Năm spec notification trong allowlist chứa các kỳ vọng chuỗi tương ứng. Giữ các quyết định đã chốt cho VD-30/31, `GET /license-assignments`, `heldSeatsOfRequests` và tài khoản cũ ở D16-BA. Đã rà các VD đang hiệu lực và các MUT bắt buộc. Bằng chứng trong báo cáo là đối chiếu tĩnh. Chưa chạy build, PostgreSQL, CI hay mutation, và không sửa tệp, commit hoặc push.

**Chưa sẵn sàng — sửa E3 với Đợt 3b, cách khóa và tính năm hoàn cam kết, recovery migration, điều kiện giao và các kỳ vọng T3 trước khi điền SHA.**
