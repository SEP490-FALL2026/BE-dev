# Review code — `fix/pre-demo-pass1` (Opus, độc lập)

- Nhánh: `origin/fix/pre-demo-pass1` HEAD `1a0b34300`, so với `origin/dev` `8c1041a81` (`git merge-tree` sạch, 0 xung đột).
- Prompt: `PROMPT-fix-pass1.md` 1.1; audit `AUDIT-PASS1.md`; D-n: `DECISIONS-pass1.md` trên nhánh; báo cáo coder `NOTE MD/logs-pre-demo.txt`.
- Skill: `agent-skills:code-review-and-quality` (5 trục, nhãn mức độ), `superpowers:verification-before-completion` (mọi kết luận
  dưới đây có lệnh/đọc code kèm theo; không chạy test local theo yêu cầu).
- CI: `gh run view 47065452811` ⟹ `conclusion: success`, `headSha 1a0b34300ae7…`, 8 job success, deploy skipped. Log job
  `integration (2)` xác nhận `PASS seed-rerun.integration-spec.ts (327.469 s)` và `PASS ghost-seat-offboarding.integration-spec.ts (11.333 s)`.

## Kết luận

**Bản thân nhánh: sẵn sàng PR vào `dev`** — không Critical, không Important trong code của nhánh. F1–F4 đúng prompt, không đổi
policy/nghiệp vụ, không đổi contract API (`openapi.json` không nằm trong diff), kiến trúc giữ ADR-0019.

**Nhưng nếu `feat/it-evidence-file-required` merge trước (như kế hoạch), nhánh này phải rebase một vòng có sửa nội dung** — 2 Important
về tương tác (I-1, I-2 bên dưới), không chỉ giải xung đột chữ.

## 1. F1–F4 so với prompt

| Mục                        | Kết quả                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Bằng chứng                                                   |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| F1 W9-INV-11               | Đúng: quantity 6, reading '6', amount '2.400.000', `nonDeductibleTaxAmount` '240000', note 2.640.000; giá 400.000 giữ.                                                                                                                                                                                                                                                                                                                                                                               | diff `documents.ts`                                          |
| F1 W9-INV-12               | Đúng: quantity 8, `unitPriceAmount` '3.75', `netOriginalAmount` '30.00', reading 8/3.75/30.00, bỏ proration; `unitPrice` 100000 VND giữ; `catalog.ts` thêm `originalPrice {3.75 USD}`.                                                                                                                                                                                                                                                                                                               | diff `catalog.ts`, `documents.ts`                            |
| F1 nơi đọc `originalPrice` | Chỉ 3 nơi đọc ngoài catalog: `purchase-invoice-pool-expectation.service.ts:357`, `purchase-invoice-plan.service.ts:240`, `purchase-invoice-subscription-link.service.ts:89` (đều là kỳ vọng đơn giá hóa đơn). Ngân sách, ước tính chi phí (`assessment/quote.service.ts` dùng `quote.originalPrice` người nhập), seat-tháng, kho **không** đọc giá gốc thuê bao. Request seed có hóa đơn (R25/R39) là `chatgpt-plus`, không phải `github-team` ⟹ cờ `UNIT_PRICE` không xuất hiện trong dữ liệu seed. | `git grep getPlanOriginalPrice/getSubscriptionOriginalPrice` |
| F1 test                    | `documents.spec.ts` lấy số mua = ghế nền + `freeAfterBaseline`, giá từ fixture; gọi policy thật qua harness. Integration `seed-rerun` kiểm DB thật: `match_result = MATCHED`, không `OVER_APPROVED`, 0 phiếu cho 11/12.                                                                                                                                                                                                                                                                              | spec + CI                                                    |
| F2                         | Xem §2.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |                                                              |
| F3 README                  | Đủ: biến môi trường FIN1/ITA2 + `MAIL_ALLOWED_RECIPIENTS`, `seed:reset` sáng demo + mốc tương đối, `originalPrice` chỉ sau reset, cờ `UNIT_PRICE` hóa đơn Request VND `github-team`, mô tả W9-INV-13 hai lý do.                                                                                                                                                                                                                                                                                      | diff README                                                  |
| F4 W9-INV-13               | Đúng ví dụ prompt (google-workspace 11 vs 10, CONFIRMED, không có hóa đơn khác cùng thuê bao). **Hai lý do `QUANTITY` + `EXPECTED_AMOUNT` là đúng luật hiện hành**: `confirmation-settlement.service.ts:30-34` thêm `EXPECTED_AMOUNT` khi `exceedsPoolThreshold` (10 % > ngưỡng 5 %). D-12 hợp lệ.                                                                                                                                                                                                   | đọc code                                                     |
| F4 S06–S08, N04            | Đúng số lượng/trạng thái prompt yêu cầu; đi qua bước seed/API có sẵn (`duplicateOf` đã có trên `dev`).                                                                                                                                                                                                                                                                                                                                                                                               | diff `service.ts`, `notices.ts`                              |
| F4 `EXPECTED_COUNTS`       | 6 số đổi khớp bản ghi thêm: notices PENDING 1→2 (N04), SaaS IN_PROGRESS 1→2 (S06), RESOLVED 1→2 (S07), DUPLICATE 0→1 (S08), invoices CONFIRMED 4→5 và snapshot 4→5 (W9-INV-13). Không đổi số khác.                                                                                                                                                                                                                                                                                                   | diff `seed-rerun.integration-spec.ts`                        |

Lưu ý nhỏ: W9-INV-13 được ký ⟹ `BudgetsApi.recordPurchaseInvoice` ghi chi thực 3.960.000 VND (net) vào trung tâm chi phí của
pool Google Workspace (`purchase-invoice-confirmation.service.ts:199`). Prompt yêu cầu bản ghi này nên hợp lệ; chỉ lưu ý màn ngân sách
khi demo hiện con số đã tiêu cao hơn trước 3,96 triệu (FYI).

## 2. F2 — listener + `lockUnclosedG2OfChain`

Đã đọc `ghost-seat-revocation.listener.ts`, `ghost-seat.repo.ts`, `RevocationRecorder.record` (nơi phát `OPENED`),
`BoardReclaimService`, `InternalRulesG2Service.apply`, `internal-rules.policy.ts` (`alreadyRecommended`).

- **Chỉ G2, đúng chain, `SKIP LOCKED`:** SQL `seat_chain_id = $chain AND group='G2' AND state='OPEN' AND revocation_task_id IS NULL … FOR UPDATE SKIP LOCKED` — đúng
  điều kiện `alreadyRecommended` (`state === 'OPEN'` + chưa có task). Chain lấy từ `listSeatsForRules({employeeIds:[task.employeeId]})`
  lọc `assignmentId === task.assignmentId` ⟹ `chainRootId`; không có seat ⟹ return. Test G3/G4 không bị gắn có trên CI.
- **Bỏ bản ghi MF-5 tham chiếu (D-5):** literal `'GHOST_SEAT_RECOMMENDATION'` **trùng giá trị** `RECLAIM_REFERENCE_KIND` (`board-reclaim.service.ts:24`)
  và `DECISION_REFERENCE_KIND` (`decision-reclaim.service.ts:17`). Không lệch. Cùng transaction: board đã `FOR UPDATE` bản ghi nên
  `SKIP LOCKED` của chính transaction đó vẫn trả bản ghi ⟹ phép loại theo `referencedIds` là cần và đúng; integration xác nhận đúng 1
  audit `RECLAIM_OPENED` có `byInCharge`.
- **Actor null ⟹ SYSTEM:** `event.actor ? USER : SYSTEM`; `RevocationRecorder` đặt `actor: isSystemActor(actor) ? null : actor`. Đúng.
- **Guard cũ (commit `1b26b1d16`):** `AFTER_WORK` cần `COMPLETED`, chỉ `AFTER_WORK`/`CLOSED_FAILED` đi settle, loại G1, return khi rỗng,
  đọc lại seat/standings sau khóa, actor/time — đối chiếu diff: nhánh cũ **không đổi một dòng**, chỉ thêm `if (OPENED) return linkOpenedG2`
  ở đầu. `BEFORE_WORK`/`REASON_WITHDRAWN` vẫn rơi vào `return`.
- **Đường kích hoạt thật:** `POST /offboarding-cases/{id}/revocations` ⟹ `openRevocation` ⟹ `RevocationRecorder.record` ⟹
  `RevocationListeners.emit({moment:'OPENED'})` ⟹ listener. Integration CI đi đúng đường HTTP này (kịch bản README dòng 181: ENG6 G2 ×2
  `OPEN`, "IT mở khi demo").
- **Rủi ro đóng nhầm:** `OPENED` phát cho **mọi nguồn** thu hồi (hết hạn K1, đổi gói, an ninh…), nên G2 sẽ gắn với task của bất kỳ
  nguồn nào. Đây **không** phải hành vi mới: worker hằng ngày `alreadyRecommended` ⟹ `LINK_TASK` đã gắn G2 `OPEN` vào bất kỳ
  `liveRevocation` của seat; F2 chỉ làm sớm hơn. Đóng chỉ xảy ra ở `AFTER_WORK` + `COMPLETED` + seat hết (`SEAT_ENDED`) — đúng.
  Task bị hủy (`REASON_WITHDRAWN`, `cancelled`) ⟹ listener bỏ qua, G2 ở `RECLAIM_DECIDED` tới lượt settle hằng ngày mở lại
  (`ghost-seat-state.policy.ts:81` coi `CANCELLED` như thất bại) — giống đường worker hiện có. Nhãn: lý thuyết, nhất quán luật cũ.
- **Lock order / deadlock với board reclaim:** board: khóa recommendation ⟹ `openRevocation` (khóa assignment/task). Offboarding: khóa
  case/assignment/task ⟹ listener khóa recommendation **SKIP LOCKED** (không bao giờ chờ). Không có chu trình chờ. Board chờ offboarding
  commit rồi tái dùng task, `OPENED` lần hai loại bản ghi của board theo `referencedIds`, board tự gắn — đúng. Ngược lại (offboarding gắn
  trước) ⟹ board gặp `GhostSeatNotReclaimableError` như hiện nay.
- **Worker `InternalRulesG2Service.apply` (D-14):** worker đọc `existing` trước, rồi `repo.lock` (chờ) và chỉ chặn `CLOSED` ⟹ nếu listener
  vừa gắn, worker gọi `markReclaimDecided` lần nữa với cùng task ⟹ thêm 1 audit `RECLAIM_OPENED` actor SYSTEM. Không sai trạng thái,
  chỉ trùng audit; race này đã tồn tại với board reclaim. Nhãn: lý thuyết, Minor; D-14 đã ghi, đồng ý để sau demo.
- **Test SKIP LOCKED:** `ctx.sql` là `pg.Client` đơn (`http-test-app.ts:26,90`) ⟹ `BEGIN`/`FOR UPDATE`/`ROLLBACK` cùng connection — test hợp lệ.

## 3. Test/gate đổi

- **D-16 (`UsageRulesSweeper` → `{}` trong `seed-rerun`):** sửa nợ test theo giờ, **không** che lỗi của nhánh. Lý do: `UsageRulesSweeper`
  chạy lần đầu sau 5 phút (`usage-rules.job.ts:6`), test nay chạy 327 s; các gate usage (`usage-gates.policy.ts`) đọc `exemptUntil`,
  `liveRevocation`, nghỉ dài, bàn giao — **không** đọc SaaS issue/notice/hóa đơn ⟹ bản ghi F4 không thể gây trôi INACTIVE 5→3 / EXCLUDED 20→22.
  Không nới assert (số 5/20 giữ), production scheduler không đổi (`optimization.module.ts` không trong diff), có tiền lệ
  `test/support/flows/flow-template.ts:53-70` (`SWEEPER_OVERRIDES` cùng kiểu `useValue: {}`).
  **FYI (dữ liệu, hiện tại trên VPS, có từ trước nhánh):** trên server demo, lượt sweeper đầu (≤1 giờ sau seed, hoặc 5 phút sau khi
  khởi động lại API) sẽ đổi trạng thái ghế thành `INACTIVE` 3 / `EXCLUDED` 22, khác README dòng 186 (5/20). Đề xuất lượt 2: hoặc
  seed chạy luật usage sau cùng, hoặc ghi chú README. Không chặn PR.
- **D-17 (`BlockAnnouncementService.announce()`):** thêm bước thật vào setup test mới của chính F2, assert `{announced:1, failed:0}`, giữ
  `closed === true` và guard `blockAnnouncedAt`. Không nới.
- **D-15 (`test/support/purchase-invoice-policy-harness.ts`):** re-export 2 policy private cho spec trong `src/cli`. Rule
  `composition-root-public-door` không miễn spec ở `cli/` (khác `module-boundary` có "specs may look inside"); harness đi vòng qua
  `test/support` — cùng tiền lệ `test/support/ghost-seat-world.ts` import nội bộ module. Không đổi gate, không vào production path.
  Chấp nhận; **Consider** sau demo: chuyển spec F1 sang `test/` hoặc cho rule miễn `\.spec\.ts$` để khỏi cần harness.
- **`shared-demo-v5-devices.spec.ts`:** chỉ đổi tiêu đề và thêm `DUPLICATE`, `IN_PROGRESS`, `RESOLVED` vào danh sách kỳ vọng; phép kiểm
  "người báo đang giữ ghế" giữ nguyên.
- Không xóa test, không thêm skip.

## 4. Kiến trúc (ADR-0019) / production path

Listener chỉ import `licensing/public/*`, `organization/public/*` và file cùng capability `ghost-seat`; repo mới trong module mình.
D-5 tránh import `board` từ `ghost-seat` là đúng. **Consider (Nit, sau demo):** chuyển hằng xuống `ghost-seat` (board đã phụ thuộc
ghost-seat) để có một nguồn duy nhất thay 3 bản literal (`board`, `decision`, listener) — không tạo vòng.

## 5. Tương tác nhánh khác (`git merge-tree --write-tree`)

| Nhánh                                      | Kết quả với pass1                                                                                                                                                                                                                         | Ghi chú                                                                                                                                                                                                     |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `origin/dev`                               | sạch                                                                                                                                                                                                                                      |                                                                                                                                                                                                             |
| `feat/it-evidence-file-required`           | xung đột 5 file seed của pass1: `service.ts`, `saas-issues.steps.spec.ts`, `shared-demo-v5-devices.spec.ts`, `README.md`, `seed-rerun.integration-spec.ts` (generated docs/openapi-presentation là xung đột evidence↔dev, không do pass1) | xem I-1, I-2                                                                                                                                                                                                |
| `feat/plan-switch`                         | sạch                                                                                                                                                                                                                                      | cùng sửa `EXPECTED_COUNTS` khác dòng (Requests COMPLETED 9→11, EXCLUDED 20→22 của riêng plan-switch); cộng dồn được. R55 để lại tác vụ `PLAN_SWITCH` mở cho ENG5 (nghỉ dài, không có G2) ⟹ F2 không gắn gì. |
| `fix/f1-boundary-month`                    | không file trùng                                                                                                                                                                                                                          | xung đột `module-graph.md` là với `dev`, không do pass1                                                                                                                                                     |
| `feat/budget-lite-b`, `feat/budget-lite-c` | sạch                                                                                                                                                                                                                                      | không file trùng; lưu ý FYI ngân sách W9-INV-13 ở §1 khi rebase các gói này                                                                                                                                 |
| `feat/provisioning-evidence-files`         | xung đột với `dev` (nhánh cũ, có vẻ bị thay bởi `it-evidence-file-required`)                                                                                                                                                              | không liên quan pass1                                                                                                                                                                                       |

**Important I-1 — test F2 sẽ đỏ sau khi evidence merge (hiện tại sau merge; CI sẽ bắt).** Trên evidence,
`accountLockBodySchema` thêm `evidenceDocumentIds` và `OffboardingFrame.attachLockEvidence` gọi `requireEvidenceFiles`; mailbox-lock
cũng vậy. `ghost-seat-offboarding.integration-spec.ts` gửi thẳng `accountLock: { note }` (dòng 50 và 116) và
`mailbox-lock` `{}` (dòng 83) ⟹ 422. (`w.revoked` thì không sao: `RevocationHarness` trên evidence tự gắn tệp.) Sửa khi rebase: tạo
tệp chờ bằng `insertPendingEvidence` (`test/support/evidence-file.ts` của evidence) cho `ACCOUNT_LOCK_EVIDENCE`/`MAILBOX_LOCK_EVIDENCE`
và gửi `evidenceDocumentIds`.

**Important I-2 — hai nhánh cùng thêm một phiếu SaaS `DUPLICATE` (dữ liệu, xung đột ngữ nghĩa).** Evidence thêm `S06` ENG1·Slack
`DUPLICATE` của S01; pass1 thêm `S06` DES2·Slack `IN_PROGRESS`, `S07` ENG2·Slack `RESOLVED`, `S08` ENG1·Slack `DUPLICATE` của S01 (cùng
kịch bản). Không có `S09` trên evidence (khác mô tả trong yêu cầu review). Giải xung đột kiểu "giữ cả hai" sẽ sinh trùng khóa `S06` hoặc
2 phiếu trùng. Cách đúng: giữ `S06` DUPLICATE của evidence, đổi pass1 thành `S07` DES2 `IN_PROGRESS`, `S08` ENG2 `RESOLVED`, bỏ phiếu
trùng của pass1 và test "marks S08 as a duplicate" (chuyển sang S06 hoặc bỏ vì evidence đã kiểm `duplicateOf`). `EXPECTED_COUNTS.saasIssues`
giữ `{ NEW 2, IN_PROGRESS 2, WAITING_PROVIDER 1, RESOLVED 2, DUPLICATE 1 }`, tổng 7 (không phải 8); sửa README, tiêu đề spec, D-7…D-9.
Lưu ý thêm: evidence yêu cầu tệp cho chuyển trạng thái phiếu SaaS — S07/S08 mới đi qua cùng bước seed nên kỳ vọng tự có tệp; CI sau rebase xác nhận.

## 6. Contract API

Không đổi: diff không chạm controller/DTO/`openapi.json`; báo cáo coder `openapi:export` không drift; job `quality` CI success.

## Phát hiện khác (Minor / FYI)

- Minor (lý thuyết): trùng audit `RECLAIM_OPENED` khi worker G2 và listener cùng gắn (§2, D-14).
- FYI: N04 đặt thông báo nghỉ việc chờ xác minh cho DES2 — người là requester nhiều Request demo. Nếu người demo lỡ ghi nhận N04, kịch bản
  của DES2 sẽ đổi; nên nhắc trong kịch bản demo "không xử lý N04" (hoặc dùng làm minh họa ở cuối).
- FYI: số trạng thái ghế trên server demo trôi sau sweeper (§3), có từ trước nhánh.

## Thứ tự merge đề xuất

1. `feat/it-evidence-file-required` (theo kế hoạch).
2. `fix/pre-demo-pass1` rebase lên `dev` mới: sửa I-1 (tệp cho account/mailbox lock trong spec F2) và I-2 (gộp phiếu SaaS như trên, số đếm,
   README, D-n), chạy lại CI đầy đủ rồi mới PR/merge.
3. `feat/plan-switch`, `feat/budget-lite-*`, `fix/f1-boundary-month`: không file trùng/không xung đột với pass1; thứ tự tự do, ai sau rebase
   theo `dev` (plan-switch cộng dồn `EXPECTED_COUNTS` khác dòng).

Nếu muốn ít rủi ro hơn cho demo: merge pass1 **trước** evidence (pass1 sạch với `dev` ngay bây giờ, CI đã xanh) và giao I-1/I-2 cho nhánh
evidence khi rebase — nhánh nào merge sau thì nhận phần sửa.
