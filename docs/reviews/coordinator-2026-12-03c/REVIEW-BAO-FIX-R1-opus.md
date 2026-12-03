# REVIEW (Opus, độc lập) — lượt sửa `bao-fix-r1` (bằng chứng IT có tệp + F-1)

> **Skill đã đọc/dùng:** `agent-skills:code-review-and-quality` (5 trục, đọc test trước, nhãn mức), `superpowers:verification-before-completion`
> (mọi khẳng định có `file:line`, `git merge-tree` hoặc `gh run list` chạy trong lượt này; chưa có CI ⟹ ghi **chưa xác minh**).
> Chỉ đọc tĩnh + `git`/`gh`. Không sửa code, không commit, không chạy test. Ngày 03/12/2026, `origin/dev` = `201c71db4` (đã có #145, #146, #147).

| Mục           | A `feat/it-evidence-file-required`                                                                                           | B `fix/f1-boundary-month`                                                           |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| HEAD          | `b58427726` (sau review `424d58a49`)                                                                                         | `70a52f581` (sau review `a457cc329`)                                                |
| Commit sửa    | merge `6bc641a42` (chứa **toàn bộ** A1–A5) + `b58427726` (mô tả 422)                                                         | merge `9798009bd`, `06e4cb644` (code+test), `52b401356` (docs), `70a52f581` (graph) |
| Gộp `dev` mới | **CONFLICT 5 file** (`service.ts`, README seed, `saas-issues.steps.spec.ts`, `shared-demo-v5-devices.spec.ts`, `seed-rerun`) | sạch (`9784e8742`)                                                                  |
| CI sau HEAD   | **không có run** (run cuối `47059123142` trên `2df6b51c7`, trước merge)                                                      | **không có run** (run cuối `47050488897` trên `2a622d5b0`)                          |
| Nightly (A6)  | **không có run** sau sửa (cuối `47051527105` trên `faaf214fe`)                                                               | —                                                                                   |
| Báo cáo Bảo   | `NOTE MD/logs-bao-fix-r1.txt` **không tồn tại** (không có lời khai, không có link CI, không có danh sách A7/B1)              | như A                                                                               |

## Kết luận

- **A — cần sửa (chưa PR).** A1–A5 làm thật và đúng trên nền `dev` cũ (`8c1041a81`). Nhưng #145 đã vào `dev` sau đó ⟹ nhánh giờ xung đột 5 file seed
  và **chắc chắn đỏ** 3 ca `ghost-seat-offboarding` sau gộp (I-A1). Việc "nhánh khác sửa" ở A7 nay rơi về chính nhánh A. CI/nightly chưa chạy (A6 dở).
- **B — gần sẵn sàng; sẵn sàng PR sau CI xanh.** B1–B5 làm thật; phương án C đúng trên code với 3 ca Owner nêu + R2 + S8; có integration thật cho luật tiền mới.
  Còn: CI chưa chạy (B6), một Minor về cột neo (M-B1).

## Phần A — từng mục

| Mục                  | Kết quả                                    | Bằng chứng                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| -------------------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1 gộp `dev`, 492    | **Xong**                                   | `openapi-presentation.http-spec.ts` `// 492 with four evidence-file reads.` + `toHaveLength(492)`; đếm `openapi.json` trên HEAD = 492 operation (đếm bằng node). `routes.md`/`module-graph.md` sinh lại trong merge.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| A2 test SLA kèm tệp  | **Xong**                                   | `step-sla-grant.integration-spec.ts:88-93` `completeGrantTask` gửi `evidenceDocumentIds: [await insertProvisioningEvidenceFor(h, h.it1)]` + `.expect(200)`; `:182`, `:419` gọi lại. Grep các spec `dev` mới (#133–#139): không còn test nào gọi route bắt buộc tệp mà không kèm (các `purchases` ở `invoice-discrepancy`/`vendor-account-review` là hóa đơn mua, không phải mua ghế).                                                                                                                                                                                                                                                                                                                 |
| A3 M-1 thiếu tệp     | **Xong** (chưa xác minh CI)                | `devices-lifecycle.integration-spec.ts:44-64` `it.each` retirements / condition-changes / voids, `evidenceDocumentIds: []` ⟹ 422 `EVIDENCE_FILE_REQUIRED` + `details {field, purpose: DEVICE_EVIDENCE, maxFiles: 3}`. Thứ tự kiểm trong service: trạng thái → quyền → `audit.attach` (`condition.service.ts:58-61`, `retirement.service.ts:80-82`, `void.service.ts:43-45`) ⟹ thiết bị kho mới tạo đi tới bước tệp. Mua ghế nhánh thường: `seat-purchase-concurrency.integration-spec.ts:166-187` (thay cho `seat-purchases.http-spec.ts` — chấp nhận, prompt cho phép "integration/HTTP"). `codeOf`/`detailsOf` có ở `SeatHarness` (`seat-baseline-harness.ts:72-73`), mọi harness dùng đều kế thừa. |
| A4 OpenAPI điều kiện | **Xong**                                   | `condition` truyền ở S1 (`saas-issue.dto.ts:50-54`), G1/G2 (`subscription-renewal.dto.ts:139-143`), G3 (`:75`), B3 (`departure-closure.dto.ts:8`), R1/R2 (`cancellation-fields.dto.ts:10-14`, dùng chung cho `cancellation.dto.ts:7` và `group-decision.dto.ts:98`). `openapi.json` có 6 chuỗi "when …". Mô tả `subscriptionRenewalRecordOutcome` khôi phục đủ (seat > kỳ mới, tiết kiệm, `details.path nextPeriod.unitPrice`); 422 `deviceHolderChange`/`deviceReplace` liệt kê mã (commit `b58427726` bỏ đúng mã `DEVICE.SOFTWARE_REMOVAL_NOTE_REQUIRED` không còn trong `src`). Dòng trống `revocation-tasks.controller.ts:50` đã bỏ.                                                              |
| A5 S09               | **Xong trên nền cũ; phải làm lại khi gộp** | `service.ts:46-52` S09 DES1·Figma `DUPLICATE` trùng S02 (khác S08 ENG1·Slack trùng S01); README, `saas-issues.steps.spec.ts` cập nhật. Đếm `{…DUPLICATE 1}` đúng cho nhánh đơn lẻ; bản gộp phải `{NEW 2, IN_PROGRESS 2, WAITING_PROVIDER 1, RESOLVED 2, DUPLICATE 2}` (I-A1).                                                                                                                                                                                                                                                                                                                                                                                                                         |
| A6 CI + nightly      | **Chưa làm**                               | `gh run list` không có run nào trên `6bc641a42`/`b58427726`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| A7 liệt kê           | **Không có báo cáo**                       | file log không tồn tại.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

## Phần B — từng mục

| Mục                          | Kết quả                                  | Bằng chứng                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ---------------------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B1 giữ `seat-history/` + D-n | **Xong**                                 | `DECISIONS-CODER.md` D-1; xác minh: `git ls-tree origin/dev src/modules/licensing/assignment/` = 25 mục, gate `MAX_FILES_PER_DIRECTORY = 25` (`module-layout.gate-spec.ts:26`). Không có re-export. Danh sách 3 chỗ gãy trên `feat/plan-switch` **chưa báo** (không có log) — tôi xác nhận cả 3 vẫn import `../../assignment/assignment-chain.repo` trên `a304e975f` (`provisioning-holder.service.ts:18`, `provisioning-replacement.service.ts:6`, `revocation-open/live-successor.repo.spec.ts:2`). |
| B2 phương án C               | **Xong, đúng** (chưa xác minh CI)        | xem §B2.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| B3 AC-5                      | **Xong**                                 | `renewal-boundary-month.integration-spec.ts:281-289`: cam kết 2026 rỗng, audit `ACCESS_REQUEST.NO_CURRENT_YEAR_COMMITMENT` với `{year 2026, requestId}`, successor còn hiệu lực 31/12 (`decemberSuccessorInForce`) mà chi phí đang chạy 2026 trước/sau gia hạn đều 0 ⟹ đo được "không đếm record R2".                                                                                                                                                                                                 |
| B4 AC-6 §6.3                 | **Xong (unit)**                          | `year-start-commitments-batch-boundary.service.spec.ts:60-86` quyền cũ hết 01/04 + `EXTEND` đã áp ⟹ 2.400.000, lát T1–T4.                                                                                                                                                                                                                                                                                                                                                                             |
| B5 PROGRESS                  | **Xong**                                 | tên file test sửa (T1, T3), AC-5/AC-6/AC-9 ghi đúng + "chờ CI"; mục "Test cũ đã cập nhật và lý do" (renewal-request 5.000.000→3.000.000, renewal-term-end 2.000.000→1.000.000, batch spec `previousExpectedEndDate`). M-4/S8: integration `:298-318`.                                                                                                                                                                                                                                                 |
| B6 gộp `dev` + CI            | **Gộp xong (`9798009bd`), CI chưa chạy** | merge-tree với `dev` hiện tại sạch.                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

### B2 — kiểm công thức trên code thật

Đường tiền: `grantedSeatsOf` (`year-start-commitments-batch.service.ts:512-515`) đặt `rollingMonthAnchor` cho seat có `kindsByPlan.get(planId) === 'K1'`
= `previousEnd + 1` nếu là Request tiếp tục, ngược lại `rootValidFrom` (`:70-73`) ⟹ `groupSeatByTerm` giữ neo trong khóa nhóm (`policy.ts:241-249`) ⟹
`priceSeatsByEnd` truyền `rollingMonthAnchor` (`:266`) ⟹ `pricedMonthsInYear` = `monthsBeginningIn({ start: anchor, end, year })` (`pricing.policy.ts:192-196`,
`term-limit.ts:224-232`); sàn `max(1, …)` bỏ khi có neo (`:229-232`). Chỉ áp khi **không có số đã lưu** (`keptAmountOf` trả null ⟹ mới vào `groupSeatByTerm`, `policy.ts:316-322`).
`K2` không đổi (`provisioningType 'K2'` ⟹ `calendarMonthsIn`; `countsFrom` chỉ đặt cho `K2`, `batch.service.ts:361`). Lát tháng chỉ dựng cho `K2` (`:295-298`).

| Ca                                 | Tính tay theo code                                                                                                                                               | Test                                                                                                                                                                                            |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| (1) cấp 16/11, 3 tháng, hết 15/02  | tháng cuốn 16/11, 16/12, **16/01**, (16/02 > 15/02 dừng) ⟹ 1 × 600.000 = **600.000** (cũ: 01/01, 01/02 ⟹ 1.200.000)                                              | unit `boundary.service.spec.ts:5-20`; **integration** `year-start-commitments-kept.integration-spec.ts:315-331` (cấp thật qua `grantLine`/`complete` lúc 16/11, xóa số đã lưu, chạy lượt 01/01) |
| (2) cấp 16/10, hết 15/01           | 16/10, 16/11, 16/12, (16/01 > 15/01) ⟹ 0 ⟹ `total 0` ⟹ `NO_SEAT` ⟹ `NOTHING` (`policy.ts:333`) — không cam kết, không audit loại trừ                             | unit `[]`                                                                                                                                                                                       |
| (3) `K1` không thời hạn cấp 20/12  | `endDate null`: năm xét = `startYear` ⟹ `monthsBeginningIn(20/12, null, 2027)` = 20/01…20/12 = 12 ⟹ 7.200.000 (không đổi so với cũ; khớp QĐ-104a/111ak theo D-2) | unit                                                                                                                                                                                            |
| R2 `EXTEND` tháng 12, R1 có số lưu | R1 giữ 600.000 (số lưu, kỳ tới `previousExpectedEndDate` 15/02); R2 neo 16/02, hết 15/04 ⟹ 16/02, 16/03 = 1.200.000 (cũ: 01/01…01/04 = 2.400.000)                | unit `:23-44`                                                                                                                                                                                   |
| S8 R3 sau R2                       | R3 lát T7–T9 = 1.800.000 khi R2 đã giữ T6                                                                                                                        | integration `:298-318`                                                                                                                                                                          |

Dữ liệu neo: **có sẵn**, không cần migration — coder đúng khi không dừng sang phương án A. Repo lấy `root.valid_from` qua `JOIN license_assignments root ON root.id = t.root_id`
(`open-grant-task.repo.ts:218-222`, `:419-422`); trường mới `rootValidFrom` ở hợp đồng public (`licensing-open-grants.types.ts:39-40`).

Test/gate: không `.skip`/`.only`; không test cũ nào đổi số trong lượt này (fixture chỉ thêm `rootValidFrom: '2026-11-01'` — ngày 01 cho kết quả trùng đếm từ 01/01, nên kỳ vọng cũ giữ nguyên là hợp lệ;
`k1-annual` dùng `'2026-11-05'`, kỳ vọng giữ nguyên — **chưa xác minh**, cần CI).

## Phát hiện

### I-A1 · Important · A gộp `dev` hiện tại: 5 xung đột + 3 ca chắc chắn đỏ — **hiện tại** (chặn PR)

- `git merge-tree --write-tree origin/dev origin/feat/it-evidence-file-required` ⟹ CONFLICT `src/cli/seed/fixture/shared-demo-v5/service.ts` (S06–S08 của #145 vs S09),
  `README.md` seed, `src/cli/seed/steps/saas-issues.steps.spec.ts`, `src/cli/seed/fixture/shared-demo-v5-devices.spec.ts:47-56` (tên + mảng `end` 8 phiếu),
  `test/integration/installation/seed-rerun.integration-spec.ts:67-71` (`EXPECTED_COUNTS.saasIssues`).
  Gộp đúng: giữ S06, S07, S08 **và** S09; đếm `{ NEW: 2, IN_PROGRESS: 2, WAITING_PROVIDER: 1, RESOLVED: 2, DUPLICATE: 2 }`; mảng `end` 9 phiếu; tên test "nine".
- Đỏ chắc chắn sau gộp (không xung đột chữ nên git không báo): `test/integration/optimization/ghost-seat-offboarding.integration-spec.ts`
  `:49-51` và `:115-117` `POST /offboarding-cases/{id}/revocations` gửi `accountLock: { note }` không tệp ⟹ 422 `EVIDENCE_FILE_REQUIRED`, `details.field`
  `accountLock.evidenceDocumentIds` (`offboarding-left.service.ts:117-121`, `offboarding-revocation.service.ts:80` trên A); `:83` `POST …/mailbox-lock` `send({})`
  `.expect(200)` ⟹ 422 vì hộp thư chưa được ghi (`mailbox-lock.service.ts:56` trả sớm chỉ khi đã ghi; `:67-71` đòi tệp).
  `w.revoked(...)` ở `:71-73` **an toàn**: `RevocationHarness.revoked` tự chèn tệp và `worldItAdmin` là IT_ADMIN nên đã vào pool (`provisioning-harness.ts:262`).
  Sửa: `accountLock: { note, evidenceDocumentIds: [<ACCOUNT_LOCK_EVIDENCE>] }` và `mailbox-lock` `{ evidenceDocumentIds: [<MAILBOX_LOCK_EVIDENCE>] }`
  (`insertPendingEvidence(w.ctx.sql, { organizationId, appUserId: w.worldItAdmin.account.appUserId, purpose })`, `test/support/evidence-file.ts:28`).
- Vì #145 đã vào `dev`, A7 ("`fix/pre-demo-pass1` cần kèm tệp") nay là việc của **nhánh A** khi gộp.

### I-A2 · Important · Chưa có CI/nightly trên HEAD mới của cả hai nhánh — **hiện tại**

`gh run list --branch feat/it-evidence-file-required -L 3` ⟹ run mới nhất `47059123142` trên `2df6b51c7` (trước merge `6bc641a42`);
`--branch fix/f1-boundary-month` ⟹ `47050488897` trên `2a622d5b0`. Nightly cuối của A `47051527105` trên `faaf214fe`. Mọi kết luận "xanh" trong PROGRESS đều
cho commit cũ; các test mới (device 3 ca, mua ghế, SLA, F-1 AC-5/S8/K1 01/01) **chưa chạy lần nào**.

### M-A1 · Minor · Toàn bộ sửa A nằm trong commit merge (evil merge) — **quy trình**

`6bc641a42` gộp `dev` **và** chứa A2–A5 (17 file, test mới, seed, DTO). Trái luật 7 "commit nhỏ"; khó revert từng phần, `git log -p` mặc định không hiện diff của merge.
Không chặn; lần gộp tới nên tách: merge (chỉ xung đột + file sinh) rồi commit riêng cho sửa test.

### M-B1 · Minor · Neo dùng `root.valid_from` thay vì cột chuẩn `billing_anchor_on` — **lý thuyết / dữ liệu cũ**

`license_assignments.billing_anchor_on` là "ngày tháng cuốn bắt đầu tính" (migration `20261203000300…:7-10`, bất biến, bắt buộc với quyền `K1` mới). Hôm nay
`valid_from == billing_anchor_on` với cấp mới (`provisioning-grant-writer.service.ts:158` và `:397` cùng `today`) và Request tiếp tục dùng `previousEnd + 1` (cùng ngày trong tháng).
Lệch khi: (a) cấp `K1` 12 tháng **thay thế** seat cũ — `billingAnchorOn = replacedTerms.billingAnchorOn` (`:388`) nhưng `valid_from = today`; (b) quyền `K1` cũ trước W3 có
`billing_anchor_on = granted_on` (migration `:100`) có thể khác `valid_from`. Đường kích hoạt: seat như (a)/(b) **và** Request không có số năm sau đã lưu ⟹ lượt 01/01 đếm
ngày cuốn theo `valid_from`, có thể lệch 1 tháng so với `k1PaidThroughOn` (dùng `billingAnchorOn`, `batch.service.ts:64-68`). Không cần sửa trước demo; nếu sửa: chọn
`t."billing_anchor_on"` của đuôi chuỗi (đã có trong CTE `:271-284`) và fallback `valid_from`. Ghi D-n.

### F-1 · FYI · Commit title B gây hiểu nhầm

`06e4cb644` "anchor K1 rolling months **at year start**" — thực tế neo theo ngày bắt đầu seat, không phải đầu năm. Ghi lại trong mô tả PR.

## Việc còn lại cho Bảo

**Nhánh A** (theo thứ tự):

1. `git fetch && git merge origin/dev` (đã có #145): giải 5 xung đột theo I-A1 — giữ S06–S08 và S09, đếm `DUPLICATE 2`, `RESOLVED 2`, `IN_PROGRESS 2`; tên test/mảng 9 phiếu.
2. Sửa `ghost-seat-offboarding.integration-spec.ts:50,83,116` kèm tệp (`accountLock.evidenceDocumentIds` `ACCOUNT_LOCK_EVIDENCE` ×2, `MAILBOX_LOCK_EVIDENCE` ×1) — commit riêng, mô tả lý do.
3. Chạy lại `openapi:export`, `arch:routes`, `arch:graph` nếu gộp đụng file sinh; `be-quick-check`.
4. `gh workflow run ci.yml --ref feat/it-evidence-file-required` + nightly; nightly chỉ được đỏ đúng 7 ca như `47051386855`.
5. Ghi báo cáo `NOTE MD/logs-bao-fix-r1.txt` (A1–A7, link CI từng job, `git log --oneline origin/dev..HEAD`), kèm A7: `feat/plan-switch` cần `new ProvisioningHarness(24)`.

**Nhánh B:**

1. (Khuyến nghị) `git merge origin/dev` lấy #145–#147 (merge-tree sạch), rồi `gh workflow run ci.yml --ref fix/f1-boundary-month`; mọi job xanh.
2. Báo cáo B1–B6 vào cùng log, liệt kê 3 chỗ `feat/plan-switch` gãy (đã xác nhận còn trên `a304e975f`).
3. (Tùy chọn, ghi D-n) M-B1: neo theo `billing_anchor_on`.

**Thứ tự merge gợi ý:** B và A độc lập (chỉ xung đột `docs/generated/module-graph.md` khi gộp nhau — sinh lại). B có thể PR ngay khi CI xanh; A sau khi xong 1–4.
