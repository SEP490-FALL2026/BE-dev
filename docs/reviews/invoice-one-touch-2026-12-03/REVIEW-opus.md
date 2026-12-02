# REVIEW (Opus, độc lập, 1 lượt): SPEC/PLAN 1.0 invoice-one-touch

> **Skill đã đọc/dùng:** `agent-skills:code-review-and-quality` (5 trục, nhãn mức, ưu tiên đúng/bảo mật trước),
> `agent-skills:spec-driven-development` (giả định → tiêu chí đo được → ranh giới → câu hỏi mở),
> `superpowers:verification-before-completion` (mọi khẳng định về code đều có `file:line` đã đọc trong lượt này; điều chưa chạy ghi **chưa xác minh**).
> Chỉ đọc tĩnh: không sửa SPEC/PLAN/OPEN-QUESTIONS, không chạy test/DB.
>
> **Revision đã đọc:** BE worktree `specs-1203` = `origin/dev` `2879dc1a5`; nhánh BE `origin/fix/seed-v5-no-tax` (`e4bd93d88`); AI `AI-module-SEP`
> `main` `cd410a1` và `fix/ocr-deskew` `41e300f`; `project-decisions.md` (`QĐ-53a`, `QĐ-103l`, `QĐ-115an`); API docs `flows/ai-assist.md` §9.3, `flows/purchase-invoice.md:153`.
>
> **Nhãn kích hoạt** (luật reachability): _hiện hành_ = xảy ra ngay với luồng sau khi code theo SPEC; _cũ_ = dữ liệu/bản ghi trước gói; _lý thuyết_ = cần điều kiện hiếm.

## Kết luận

**Chưa giao code ngay.** Cần sửa SPEC/PLAN ở **2 Critical + 12 Important** dưới đây (đa số là sửa chữ trong SPEC, không đổi hướng), và Owner chốt Q-1 (đã đổi
bối cảnh do nhánh `fix/seed-v5-no-tax`), Q-7 (rủi ro bảo mật Mailpit), Q-9 (đề xuất phương án mới). Sau đó giao được. Thứ tự khuyến nghị:

1. Sửa C1, C2, I1 (đánh số AI), I3, I5, I6, I8, I12 trong SPEC; I4, I11 trong PLAN.
2. Owner chốt Q-1 (bản viết lại theo I2), Q-7 (I9), Q-9 (I7), Q-3 (I6 thu hẹp phạm vi gộp).
3. Lane BE bắt đầu B1–B3, B6, B11 được ngay **sau khi** SPEC đổi `inv-prompt-v3` (B1 chỉ đụng schema, không đụng prompt).

Phần làm tốt (giữ nguyên): tách `result` ("tệp ghi gì") và `prefill` ("BE gợi ý nộp gì"); khóa mới trong JSON đều tùy chọn; ký không đụng hình `purchase_invoices`
(trigger guard giữ nguyên); bảng bản ghi quyết định chỉ ghi thêm + ma trận vai; mã không lưu thô, HMAC + `timingSafeEqual`, gắn hóa đơn + người ký;
OTP thư `actionTokenHash = null` đúng (A15); câu cam kết là hằng số có phiên bản trong code; nhắc quá hạn dùng `eventKey` + unique `(recipient, eventKey)`.

---

## Kiểm giả định (spot-check)

| #   | Kết quả | Ghi chú |
| --- | ------- | ------- |
| A1, A2 | Đúng | `ai-contract-v2.types.ts:156-184` (strict, `schemaVersion: z.literal('inv-schema-v1')` ở `:180`); AI `contract_v2.py:260-293`. `promptVersion` ở BE là `z.string()` (`ai-contract-v2.types.ts:125`) ⟹ BE **không** kiểm phiên bản prompt |
| A3, A4 | Đúng | `invoice-span.policy.ts:17-19,174-176,256-261,269-270,289-299` |
| A5 | Đúng, **thiếu một hệ quả** | `mapInvoice` không đưa `taxTotal` vào `fields` (`invoice-span.policy.ts:277-302`, `amounts.tax` chỉ dùng cho `checksOf`) ⟹ bản đọc cũ **không có thuế** — xem C2 |
| A6 | Đúng | `invoice-reading.dto.ts:8-14`; `invoice-reading.service.ts:84-101`; gợi ý dòng `invoice-reading-run.service.ts:289-311` |
| A10 | **Lỗi thời** | Trên `fix/seed-v5-no-tax` (`13abb8079`) `DEFAULT_TAX_PROFILE` **bị xóa**, `TaxEstimateBasis = 'PROFILE' \| 'NO_PROFILE'`, `taxProfileOf` trả `MISSING` không kèm hồ sơ mặc định (`finance.api.ts`, `finance.types.ts`, `tax-profile.policy.ts` trên nhánh đó) — xem I2 |
| A11, A12 | Đúng | `purchase-invoice-confirmation.service.ts:47-81,103-114,210-229`; guard mới nhất `20261203000200_w3_license_lots/migration.sql:670-697` — **`submitted_at` nằm trong bộ cột bất biến** (xem I4) |
| A14, A15 | Đúng (đường dẫn A15 là `src/worker/email-dispatch.job.ts`; luật kiểm token ở `email-dispatcher.service.ts:95-99`) | `enqueueEmail` trả `{ id }` (`notifications.api.ts:29`) ⟹ `email_outbox_id` lấy được; không thấy log payload/nội dung thư |
| A17 | Đúng | `identity-access.api.ts:200-205` (đọc **ngoài** tx, không khóa) |
| A18 | Đúng | `core/working-days.ts:29-52`; có sẵn `subtractWorkingDays` `:54` |
| A19, A21 | Đúng | unique `(recipient_employee_id, event_key)` `notifications.prisma:41-58`; mẫu job `licensing/expiry/expiry-reminder.job.ts`. Đường dẫn bảng câu đúng là `notifications/inbox/notification-text/…` (PLAN B12 thiếu `inbox/`) |
| A22, A23 | Đúng | `demo-documents.steps.ts:262`; grep `/confirmation` trong `test/` ra đúng 12 file + manifest như B10. Seed gọi API qua **HTTP** (`demo-api-client.ts:134-137, 293`), cổng `DemoAccountsPort` chạy trong tiến trình |
| A24 | Đúng | `database-role-judgement.ts:14-47`; quyền áp ở `roles/database-role-provisioning.ts:79-80` |
| A25 | Đúng | migration cuối `20261216000000_w8_invoice_reconciliation_snapshot` |

---

## Critical

### C1 — Đếm lần nhập sai ở giao dịch riêng **sau** rollback ⟹ vượt giới hạn 5 lần và lỗi 500 khi gửi song song

- **Vị trí:** SPEC §4.3 dòng "Sai" (`SPEC.md:282`), §4.4 thứ tự kiểm (`:310-314`), §6 CHECK `attempts BETWEEN 0 AND 5` (`:414`); PLAN B8 bước cài
  "lần sai bắt lỗi trong giao dịch ký, ghi `recordWrongAttempt` ở `runner.run` riêng rồi ném lại" (`PLAN.md:218`).
- **Code:** `confirm` chạy trong một `runner.run` và khóa hàng hóa đơn trước (`purchase-invoice-confirmation.service.ts:52-54,127-134`); ném lỗi ⟹ rollback ⟹ nhả khóa.
- **Kích hoạt (_hiện hành_, kẻ có session Finance — đúng mối đe dọa OTP chống):** gửi N request ký song song với N mã đoán. Request 1 khóa hóa đơn, đọc `attempts = 0`, sai ⟹
  rollback (nhả khóa) ⟹ giao dịch riêng tăng `attempts`. Request 2 đang chờ khóa lấy được khóa **trước** khi giao dịch riêng của request 1 commit ⟹ vẫn đọc `attempts` cũ ⟹
  được so mã. Mọi request đều được so ⟹ giới hạn 5 lần không còn. Các giao dịch tăng sau đó vượt 5 ⟹ vi phạm CHECK `…_attempts_check` ⟹ 500, và `attemptsLeft` trả sai.
- **Sửa SPEC:** kiểm mã và ghi lần sai **trong cùng giao dịch, rồi commit**, ném lỗi **sau** commit:
  `const outcome = await runner.run(async tx => { lock hóa đơn; kiểm trạng thái/SAME_PERSON/câu; SELECT … FOR UPDATE challenge; nếu sai: UPDATE attempts = attempts + 1 (+ locked_at khi = 5) và return { kind: 'WRONG', attemptsLeft }; nếu đúng: ký + consume và return { kind: 'SIGNED', row } })`,
  ngoài `run`: `WRONG` ⟹ ném `SIGNING_CODE_INVALID`/`LOCKED`. Một khóa, một giao dịch, không có cửa sổ đua. Audit `SIGNING_CODE_REJECTED` ghi trong cùng giao dịch đó.
  Mã đúng nhưng nghiệp vụ lỗi (`NO_PLACE`) vẫn rollback ⟹ mã không bị tiêu (giữ Review Focus 2).
- **Test cần thêm (integration, CI):** 10 request sai song song cùng một mã ⟹ đúng 5 lần `SIGNING_CODE_INVALID`/`LOCKED` theo thứ tự, không 500, `attempts = 5`, `locked_at` đặt.

### C2 — "Không đọc được thuế ⟹ `review = OK`" làm **thiếu thuế âm thầm** (bản đọc cũ và khi model bỏ sót)

- **Vị trí:** SPEC §3.5 bảng luật ô, hàng `deductibleTax / nonDeductibleTax` (`SPEC.md:211`): "Không đọc được thuế nào ⟹ không có ô thuế, `review = OK` (hóa đơn không thuế)";
  §10.3(5) và Review Focus 5 khẳng định bản đọc cũ vẫn có `prefill`.
- **Code:** bản đọc hiện tại **không lưu** `taxTotal` vào `fields` (`invoice-span.policy.ts:277-302`), nên mọi bản đọc trước gói (seed v5b trên VPS, bản đọc thật đã có) sẽ
  ra `prefill` không thuế với ô xanh `OK`. SPEC tự ghi rủi ro "Model 4B bỏ sót `taxLines`" (`SPEC.md:585`): khi model trả `taxTotal = null`, `taxLines = []` cũng ra "OK".
- **Kích hoạt:** _cũ_ (mọi bản đọc trước deploy) + _hiện hành_ (model bỏ sót). Hóa đơn VND có GTGT 10 % bị nộp với thuế 0 ⟹ thực chi (`net + nonDeductible`) thấp hơn
  thật — trái chính nguyên tắc "ngân sách không bao giờ bị đánh giá thấp" của SPEC (`:221-222`). Giao diện một chạm khiến ô xanh gần như chắc chắn được bấm qua.
- **Sửa SPEC:** không có thuế đọc được ⟹ `review = OK` **chỉ khi** có bằng chứng dương: `subtotal` và `total` cùng có giá trị (không `NEEDS_CHECK`) và bằng nhau.
  Ngược lại ⟹ `review = CHECK`, lý do mới `TAX_NOT_FOUND`. Bản đọc thiếu khóa `taxTotal` (bản cũ) ⟹ `CHECK` + `LEGACY_READING` (hoặc đọc lại tệp, không trừ lượt).
  Thêm 3 ca vào `invoice-prefill.policy.spec.ts`: bản cũ không `taxTotal` ⟹ CHECK; `taxTotal null`, `subtotal 300.000`, `total 330.000` ⟹ CHECK; `subtotal = total` ⟹ OK.

---

## Important

### I1 — Xung đột đánh số phiên bản AI với nhánh `fix/ocr-deskew` (đã yêu cầu kiểm riêng)

- **Sự thật đã đọc:** `fix/ocr-deskew` `41e300f` (chưa merge vào `main` `cd410a1`) đã: đổi tên `prompts/invoice_extraction_v1.py` ⟹ `invoice_extraction_v2.py`,
  `PROMPT_VERSION = "inv-prompt-v2"` (luật `unitPrice` null), sửa import ở `app.py`/`app_v2.py`, `tests/test_prompts.py`, `eval/smoke_w5.py`, và sửa golden
  `tests/fixtures/contract_v2/invoice.response.ok.json` (`promptVersion` v1 ⟹ v2, **giữ** `schemaVersion inv-schema-v1`) + `MANIFEST.sha256` (`6a83…` ⟹ `9429…`).
- **SPEC đụng gì:** §3.2.1–3.2.2 (`SPEC.md:104-127`) và PLAN AI2 (`PLAN.md:344-350`) **tạo mới** `invoice_extraction_v2.py` từ v1 với `PROMPT_VERSION = "inv-prompt-v2"`;
  nhánh AI `feat/inv-schema-v2` từ `main` `cd410a1` (`SPEC.md:13`, `PLAN.md:20`); §3.2.4(3) "giữ bản v1" fixture.
- **Hệ quả:** (a) xung đột merge chắc chắn (cùng tên file, cùng hằng số, cùng golden + manifest, cùng test); (b) nếu cả hai lên Modal, **hai prompt khác nhau cùng nhãn
  `inv-prompt-v2`** ⟹ `promptVersion` lưu ở bản ghi lần gọi AI (`invoice-reading-run.service.ts:96`) không còn phân biệt được prompt nào đọc hóa đơn nào (truy vết `QĐ-102g`,
  báo cáo eval sai); (c) fixture hợp đồng BE `test/fixtures/ai-contract-v2/invoice.response.ok.json` (manifest BE `6a83…`) **đã lệch** bản AI sau deskew — hiện không làm đỏ
  CI vì spec BE chỉ băm bản của BE, nhưng "fixture chung" không còn chung.
- **Sửa SPEC/PLAN:**
  1. AI lane đổi gốc nhánh: từ `fix/ocr-deskew` (hoặc `main` sau khi deskew merge). Prompt mới = **`inv-prompt-v3`**, file `prompts/invoice_extraction_v3.py`
     (giữ luật `unitPrice` của v2 + thêm `taxLines`); schema = `inv-schema-v2` (deskew không đổi schema ⟹ không xung đột tên schema). Smoke report `…-inv-v3-smoke.md`.
  2. §3.2.4 thứ tự deploy viết lại: **(0)** deskew (prompt v2, schema v1) deploy lúc nào cũng được — BE nhận mọi `promptVersion`; **(1)** BE B1 (nhận schema v1|v2) merge + deploy;
     **(2)** AI v3 (`inv-prompt-v3` + `inv-schema-v2`) sau CK-AI. **Rollback ngược thứ tự:** muốn lùi BE về trước B1 thì phải lùi AI về deskew trước, nếu không mọi bản đọc thành
     `COMPLETED + AI.OUTPUT_INVALID` (`invoice-reading-run.service.ts:50-56`, `classify` `:108-110`).
  3. Fixture: đồng bộ BE `invoice.response.ok.json` theo bản deskew (promptVersion v2) trước; thêm `invoice.response.ok.v2.json` (schema v2, prompt v3) ở cả hai repo.
     **Lưu ý gate BE:** `ai-contract-v2.types.spec.ts:28-46` duyệt **hai** thư mục (`test/fixtures/ai-contract-v2` và `docs/reviews/redesign-w5-ai-2026-11-29/contract-v2`)
     với `expect(entries).toHaveLength(15)` dùng chung ⟹ thêm file 16 phải cập nhật cả bản docs hoặc tách số lượng theo thư mục; bảng `it.each` `:17-26` thêm golden v2.
     PLAN B1 phải liệt kê hai việc này.
  4. (Minor) Schema BE nên là hợp hai nhánh: `inv-schema-v1` ⟹ không có `taxLines`; `inv-schema-v2` ⟹ **bắt buộc** `taxLines` (bắt được AI hồi quy), thay vì tùy chọn cho cả hai.

### I2 — Q-1 phải viết lại theo nhánh `fix/seed-v5-no-tax`

- **Vị trí:** SPEC A10 (`SPEC.md:71`), §3.5 luật thuế bước 4 (`:221-223`), §13 QĐ-INV2; OPEN-QUESTIONS Q-1 phương án B (`OPEN-QUESTIONS.md:7`).
- **Code:** trên `fix/seed-v5-no-tax` `13abb8079`: xóa `DEFAULT_TAX_PROFILE` và `defaultProfileView`; `estimateByProfile(null, net)` ⟹ `basis 'NO_PROFILE'`, `group null`,
  thuế 0; `taxProfileOf` trả `MISSING` **không** kèm hồ sơ mặc định; chú thích seed `shared-demo-v5/finance.ts:20-22` đổi thành "không ước tính thuế (Owner 03/12, thay một phần `QĐ-60b`)".
- **Hệ quả:** (a) Q-1 phương án B ("theo `DEFAULT_TAX_PROFILE`") **không còn tồn tại** sau khi nhánh đó merge; (b) A khớp **tinh thần** của nhánh (không đoán) nhưng tạo
  **khoảng lệch có hệ thống**: thẻ duyệt/xem trước ước tính thuế 0 cho nhà cung cấp `NO_PROFILE`, còn hóa đơn một chạm ghi GTGT vào `nonDeductibleTax` ⟹ thực chi = giá + 10 %.
  Với seed v5b (không hồ sơ nào) **mọi** hóa đơn VND có GTGT lệch +10 % so với số đã duyệt; số lệch kho `K2` cộng cả thuế không khấu trừ
  (`purchase-invoice-pool-expectation.policy.ts:215,236`; ngưỡng chỉ so `net` `:230-231` nên không mở hồ sơ, nhưng số "lệch" hiện trên màn).
  (c) B4/B5 tiêu thụ `finance.taxProfileOf` — hình trả về khác giữa `dev` và nhánh no-tax.
- **Sửa:** Q-1 viết lại: **A** (giữ khuyến nghị) "không khấu trừ, tô kiểm — nhất quán với 'không đoán hồ sơ' của nhánh no-tax; hệ quả: thực chi cao hơn ước tính duyệt đúng
  bằng thuế in trên hóa đơn, Owner chấp nhận cho demo"; **B mới** "để trống ô thuế, IT chọn khấu trừ/không (thêm một thao tác)"; bỏ phương án dựa `DEFAULT_TAX_PROFILE`.
  Sửa A10. PLAN: thêm điều kiện "rebase sau khi `fix/seed-v5-no-tax` merge vào `dev`" cho B4/B5 (hoặc ghi rõ dùng hình `MISSING` không có hồ sơ mặc định).
  Tên lý do `NO_TAX_PROFILE` giữ được (trùng nghĩa `NO_PROFILE`).

### I3 — Gửi mã: kiểm hạn mức/60 giây/"thay mã cũ" không khóa ⟹ đua tạo nhiều mã cùng mở

- **Vị trí:** SPEC §4.3 hàng "Gửi lại"/"Hạn mức" (`SPEC.md:284-285`), §4.4 thứ tự kiểm route mới (`:296-297`); PLAN B7 interface `supersedeOpen`, `lastCreatedAt`, `countSince` (`PLAN.md:194`).
- **Kích hoạt (_hiện hành_, hai tab bấm Ký cùng lúc hoặc kẻ gửi dồn):** hai giao dịch cùng đọc `lastCreatedAt` cũ ⟹ cùng qua 60 giây và ≤ 5/giờ ⟹ mỗi bên `supersedeOpen` rồi chèn
  mã của mình; dưới READ COMMITTED mã của bên kia chưa commit nên không bị thay ⟹ **hai mã cùng mở** (phá bất biến "gửi lại thì mã cũ bị thay", Review Focus 1), vượt hạn mức, nhân đôi thư.
  `AccountRateLimiter` (bucket theo tài khoản, `account-rate-limit.ts:15-25`) không chặn được vì không theo hóa đơn.
- **Sửa SPEC:** route gửi mã mở giao dịch bằng `invoices.lock(tx, id)` (cùng khóa hàng hóa đơn như ký, `purchase-invoice.repo.ts:373`) **trước** mọi kiểm; kiểm 60 giây/5 mã
  trong giao dịch đó. Thứ tự khóa thống nhất "hóa đơn ⟹ mã" ở cả gửi và ký (tránh deadlock). Test: hai lần gửi song song ⟹ một 201 + một 429, đúng một mã mở.

### I4 — Seed "lùi `submitted_at`" bị trigger guard chặn và không thuộc loại D-44

- **Vị trí:** SPEC §12 hàng `W8-INV-04` (`SPEC.md:541`); PLAN S1 `backdateInvoiceSubmission(number, workingDays)` (`PLAN.md:311,316`).
- **Code:** `purchase_invoices_guard` so `submitted_at` trong bộ cột bất biến kể cả khi `SUBMITTED` (`20261203000200_w3_license_lots/migration.sql:679-697`) ⟹ UPDATE bị
  `restrict_violation`. D-44 (`docs/reviews/coordinator-2026-12-02/DECISIONS.md:136`) chỉ chấp nhận thao tác vận hành **qua service sở hữu, không SQL thẳng**
  (`lockBudgetCycle`, `markClosedSeatMonths`) — không có service nào được phép sửa `submitted_at`.
- **Sửa:** bỏ việc lùi ngày. Demo "quá hạn ký" bằng tham số: tham số `PURCHASE_INVOICE_CONFIRM_WORKING_DAYS` có `min 1` ⟹ seed chạy ≥ 2 ngày làm việc trước buổi demo,
  hôm demo Finance/Super Admin đặt tham số = 1 (có lý do, `QĐ-115an`) ⟹ hóa đơn seed thành quá hạn, lượt quét kế tiếp ra thông báo. Ca "quá hạn" kiểm tự động để ở integration
  (chèn hàng bằng fixture SQL lúc tạo, không UPDATE). Nếu Owner vẫn muốn seed sẵn: cần Owner duyệt một ngoại lệ trigger — **hỏi trước**.

### I5 — Cờ kiểm số học không đẩy ô sang `CHECK`; thuế từng dòng thiếu tiền bị cộng thiếu

- **Vị trí:** SPEC §3.5 câu đầu luật ô (`SPEC.md:199`: `review = CHECK` chỉ khi ô nguồn `NEEDS_CHECK` hoặc `OCR`), hàng thuế (`:211`), §3.3(4) hai kiểm mới (`:155-157`).
- **Kích hoạt (_hiện hành_):** `TAX_TOTAL_MISMATCH` (Σ `taxLines` ≠ `taxTotal`), `TOTAL_MISMATCH`, `TAX_RATE_MISMATCH` chỉ vào `warnings`; ô thuế/`netAmount` vẫn `OK` xanh trong
  khi BE đã biết số không khớp. Với `taxLines` có dòng `amount = null` (model chép được nhãn, không chép được tiền) mà dòng khác có tiền ⟹ "taxLines có tiền ⟹ từng dòng" cộng
  thiếu thuế.
- **Sửa SPEC:** bảng ánh xạ kiểm ⟹ ô: `TAX_TOTAL_MISMATCH`, `TAX_RATE_MISMATCH` ⟹ hai ô thuế `CHECK`; `TOTAL_MISMATCH` ⟹ `netAmount` + hai ô thuế `CHECK`;
  `LINE_AMOUNT_MISMATCH` ⟹ `quantity`, `unitPriceOriginal` `CHECK`. Nguồn thuế: dùng `taxLines` **chỉ khi mọi dòng có tiền**; có dòng thiếu tiền ⟹ dùng `taxTotal` (nếu có) và
  `CHECK`, không có ⟹ `CHECK` + `TAX_NOT_FOUND` (cùng lý do C2). Khi `taxLines` và `taxTotal` lệch: nêu rõ lấy bên nào (khuyến nghị: số **lớn hơn** vào ô, `CHECK` — an toàn ngân sách).

### I6 — Gộp `quantity = Σ` khi các dòng là **hàng khác nhau** ⟹ ngoại lệ giá/số lượng và hồ sơ sai lệch giả

- **Vị trí:** SPEC §3.1 hàng `quantity` (`SPEC.md:98`), §3.5 hàng `quantity` (`:208`: Σ khi mọi dòng có số nguyên, **không** điều kiện cùng hàng); Q-3.
- **Code:** khớp so `quantity` với `expectedQuantity` (`purchase-invoice-match.policy.ts:32-45`, A8); ký hóa đơn lệch ⟹ mở hồ sơ sai lệch cùng giao dịch
  (`purchase-invoice-confirmation.service.ts:30-31`).
- **Kích hoạt (_hiện hành_):** hóa đơn "gói chính 10 seat + add-on 2 + dòng giảm giá 1" ⟹ `quantity 13` ⟹ `PRICE_QUANTITY_EXCEPTION` ⟹ Finance ký xong là có hồ sơ sai lệch
  mà dữ liệu thật không lệch. SPEC chặn đơn giá khi khác giá nhưng vẫn cộng số lượng.
- **Sửa SPEC:** Σ `quantity` chỉ khi (a) mọi dòng cùng đơn giá + tiền tệ **và** (b) với đích `SUBSCRIPTION`, mọi dòng đã gợi ý được dòng thuê bao; dòng tiền âm/0 (giảm giá, phí 0)
  loại khỏi tổng và gắn `CHECK`. Còn lại ⟹ trống + `MIXED_LINES`. Ghi vào QĐ-INV4.

### I7 — Q-9 "kỳ = tháng của `issuedOn`" sai với hóa đơn xuất sau kỳ, có thể sang **năm** khác

- **Vị trí:** SPEC §3.5 hàng `servicePeriodMonth` (`SPEC.md:207`), Q-9.
- **Code:** chi phí thuộc tháng **và năm** của kỳ (`purchase-invoice.dto.ts:82-85`); biên kiểm chỉ ±12 tháng (`SERVICE_MONTH_OUT_OF_RANGE`) nên tháng lệch 1 luôn qua.
- **Kích hoạt (_hiện hành_):** SaaS tính cước tháng trước, xuất hóa đơn đầu tháng sau (vd kỳ 12/2026, hóa đơn 02/01/2027) ⟹ gợi ý `2027-01` ⟹ chi phí sang năm tài chính 2027.
  Ô có tô `CHECK`, nhưng mục tiêu "chỉ kiểm rồi bấm Nộp" khiến dễ lọt.
- **Sửa:** thêm phương án Q-9 **C (khuyến nghị)**: đích `SUBSCRIPTION`/`REQUEST` ⟹ lấy **kỳ chưa có hóa đơn sớm nhất** của đích (BE đã có luật kỳ thiếu —
  `purchase-invoice-missing-periods.policy.ts`), chỉ rơi về tháng `issuedOn` khi đích không có kỳ chờ; `LICENSE_LOT` ⟹ tháng `issuedOn`. Lý do `FROM_DUE_PERIOD` / `FROM_ISSUE_DATE`.

### I8 — Tiền tệ không đọc được chưa có luật

- **Vị trí:** SPEC §3.5 hàng `netAmount`, thuế, `unitPriceOriginal` (`SPEC.md:209-211`) chỉ nói `VND` và "ngoại tệ".
- **Code:** `currency` có thể `NOT_FOUND`/`NEEDS_CHECK` (`invoice-span.policy.ts:129-139`: ký hiệu `$` nhập nhằng ⟹ `null`); `netAmountOf` trả lại chính ô `currency` khi `value null` (`:257`).
- **Sửa SPEC:** `currency` không có giá trị ⟹ coi như **không phải VND**: `netAmount`, thuế, `unitPriceOriginal` trống, `missing` gồm `netAmount` + `unitPriceOriginal`, lý do
  `CURRENCY_UNKNOWN`. Không bao giờ mặc định VND. `currency` `NEEDS_CHECK` có value (OCR) ⟹ dùng value + `CHECK`. Thêm 2 ca test.

### I9 — Q-7 A (Mailpit trên VPS) mở đường chiếm mọi tài khoản demo

- **Vị trí:** SPEC §4.6 (`SPEC.md:363-365`), Q-7, PLAN I1 (`PLAN.md:300-307`).
- **Hệ quả:** Mailpit hiện **mọi** thư: liên kết đặt lại mật khẩu (`password-reset-mail.service.ts:55`), lời mời, mã ký. Ai có mật khẩu `basic_auth` của Mailpit = có hộp thư của mọi
  tài khoản (kể cả Super Admin, Finance) ⟹ đặt lại mật khẩu ⟹ đăng nhập ⟹ tự nhận OTP. Trên VPS demo, yếu tố "email" của OTP thành vô nghĩa.
- **Sửa:** ghi rõ rủi ro trong Q-7. Nếu chọn A: UI Mailpit chỉ bind `127.0.0.1` (xem qua SSH tunnel) **hoặc** Caddy `basic_auth` mật khẩu mạnh + giới hạn IP; profile `demo-mail`
  không bao giờ bật ở môi trường thật; ghi vào `docs/guides/containers.md`. Mailpit local giữ như SPEC.

### I10 — Đổi email đăng nhập và bằng chứng "mã gửi tới đâu"

- **Vị trí:** SPEC §4.3 hàng "Thư mã" (`SPEC.md:287`), §4.5, §6 bảng `purchase_invoice_decision_records` (`:422-437`).
- **Code:** email đăng nhập đi theo email công việc nhân viên (`account-login-email-follow.service.ts:30-49`), người sửa hồ sơ nhân sự đổi được; có thư báo cho địa chỉ cũ
  (`login-email-change-app-users.service.ts:19-34`). Mã gửi tới địa chỉ **lúc gửi**.
- **Kích hoạt (_lý thuyết_, người có quyền sửa hồ sơ nhân sự):** đổi email Finance sang hộp của mình ⟹ nhận mã. Bản ghi quyết định hiện **không lưu** địa chỉ đã nhận mã ⟹ không
  chứng minh được "cam kết đi kèm email nào" (chính yêu cầu B+ của Owner).
- **Sửa SPEC:** thêm `sent_to` (email đầy đủ, bất biến) vào `purchase_invoice_signing_challenges` và `verified_email` vào bản ghi quyết định (`CONFIRMED`); biên nhận ghi
  "mã xác thực đã gửi tới …". Tùy Owner: từ chối gửi mã nếu email đăng nhập đổi trong 24 giờ (`SIGNING_EMAIL_RECENTLY_CHANGED`) — ghi thành câu hỏi Q-10, không bắt buộc.

### I11 — PLAN: thứ tự B8 ⟹ B10 tạo commit đỏ; thiếu file trong danh sách

- **Thứ tự:** B8 bật "ký phải có body" (`PLAN.md:206-222`) nhưng helper + sửa 12 file test ký ở B10 (`:235-250`), sau B9. Từ commit B8 tới B10, integration/flow/http-thật đỏ ⟹
  trái luật "không commit đỏ" (`PLAN.md:24`) và làm CK-B mất ý nghĩa. **Sửa:** gộp "helper `signPurchaseInvoice` + chuyển 12 file" vào **cùng commit** B8 (hoặc làm helper ngay
  sau B7 và chuyển test trước khi B8 bật yêu cầu); B9 sau đó. Ước lượng B8 + B10 nên ~6–7 giờ thay vì 5,5.
- **File thiếu:** `test/support/openapi-example-route-codes-requests.ts:360-373` (thêm 422/429 mới cho `purchaseInvoiceConfirm`, mục cho operation mới),
  `test/support/openapi-example-messages-purchase-invoice.ts:18-25` (message operation mới); `ai-contract-v2.types.spec.ts` + thư mục docs contract (I1.3); PLAN B12 sửa đường dẫn
  `src/modules/notifications/inbox/notification-text/…`; S1 nếu thêm `readSigningCode` vào cổng thì ghi `docs/rules/operational-commands.md` (theo D-44) và nêu rằng đồ thị CLI
  phải nạp `PayloadCipher` + `OUTBOX_PAYLOAD_KEY` (chú thích ở `login-email-change-app-users.service.ts:9-10`: đồ thị dòng lệnh không nạp notifications).
- **Ước lượng tổng:** BE ~25 giờ là lạc quan cho 2 bảng có trigger, OTP an toàn đua, bộ prefill + thuế, nhắc, 12 file test; thực tế ~32–38 giờ.

### I12 — Phiên bản câu cam kết không đối chiếu với phiên bản **lúc gửi mã**

- **Vị trí:** SPEC §4.3 "Gắn với … phiên bản câu tại lúc gửi" (`SPEC.md:286`) nhưng §4.4 chỉ kiểm `statementVersion ≠ CURRENT` (`:312`).
- **Kích hoạt (_lý thuyết_, deploy đổi câu giữa lúc gửi mã và lúc ký):** mã phát cho câu `PI-SIGN-1`, sau deploy `CURRENT = PI-SIGN-2`, FE gửi `PI-SIGN-2` ⟹ qua kiểm, bản ghi lưu câu
  v2 mà người ký đã xem v1 ở hộp thoại trước (nếu FE không tải lại).
- **Sửa:** điều kiện đủ: `body.statementVersion = challenge.statement_version = CURRENT`; khác ⟹ `STATEMENT_OUTDATED` (cần gửi mã mới). Câu lưu vào bản ghi lấy theo
  `challenge.statement_version`. Thêm 1 ca test.

---

## Minor

| #   | Vị trí SPEC/PLAN | Code | Vấn đề ⟹ cách sửa |
| --- | ---------------- | ---- | ----------------- |
| M1  | §5 query `confirmOverdue?: boolean` (`SPEC.md:393`) | query dùng `z.coerce` (`purchase-invoice.dto.ts:124-125`) | `z.coerce.boolean()` biến chuỗi `"false"` thành `true`. Dùng `z.stringbool()` (zod v4) hoặc `z.enum(['true','false'])`; định nghĩa nghĩa `false` (= `SUBMITTED` chưa quá hạn?) |
| M2  | §5 "nhóm `PURCHASE` hoặc nhóm hiện có" (`:382`) | `PARAMETER_GROUPS` không có `PURCHASE` (`parameter-definitions.policy.ts:6-16`) | Chốt `BUDGET` (hoặc `WORKFLOW`); nêu `owner` (khuyến nghị `SUPER_ADMIN`/mặc định, tránh Finance tự nới hạn của chính mình) |
| M3  | §6 trigger mã (`:420`) + CHECK `locked_check` (`:416`) | — | Lần sai thứ 5 phải **vừa** `attempts 4→5` **vừa** đặt `locked_at` trong một UPDATE; luật trigger "attempts +1 **hoặc** đặt một cột kết thúc" phải cho phép đúng tổ hợp này (và chỉ khi NEW.attempts = 5) |
| M4  | §3.4 "sai cặp ⟹ 422" (`:165`) | thân hiện không ràng `subscriptionId` theo `kind` (`invoice-reading.dto.ts:9-13`) | Chỉ ràng **hai khóa mới**; ràng cả `subscriptionId` sẽ làm gãy FE đang gửi kèm (hiện bị bỏ qua êm, `invoice-reading.types.ts:31-34`) |
| M5  | §3.5 "không kiểm quyền liên kết" (`:177`) | `numberIsOpen` (`purchase-invoice.repo.ts:196`) | `requestId`/`licenseLotId` do client gửi ⟹ `NUMBER_TAKEN` thành "máy dò" số hóa đơn theo nhà cung cấp bất kỳ. Rủi ro thấp (IT Admin), nhưng nên kiểm id thuộc tổ chức + tồn tại, không thì `LINK_UNKNOWN` |
| M6  | §4.6 | `renderEmail` ném `UnknownEmailTemplateError` ⟹ `TEMPLATE_UNKNOWN` vĩnh viễn (`email-dispatcher.service.ts:110-120`) | Deploy `api` và `worker` cùng image (prod compose có `worker` riêng `docker-compose.prod.yml:97`); ghi vào bước deploy, nếu không thư mã đầu tiên hỏng hẳn |
| M7  | §4.3 hàng "Thư mã" | thư `actionTokenHash null` gửi không kiểm (`email-dispatcher.service.ts:95-99`) | Thư mã đã bị thay/hết hạn vẫn gửi khi worker chậm ⟹ Finance nhập mã cũ. Chấp nhận được; FE nói rõ "dùng thư mới nhất", hoặc dispatcher bỏ thư có `payload.expiresAt` đã qua (cần đổi notifications — hỏi trước) |
| M8  | §5 "lùi tối đa 60 ngày lịch" (`:393`) | `getNonWorkingDates(from,to)` | Tham số tới 30 ngày làm việc + Tết dài có thể vượt 60 ngày lịch. Lấy cận `2 × N + 30` ngày; hoặc dùng `subtractWorkingDays` (`working-days.ts:54`) rồi lùi một ngày làm việc |
| M9  | §3.5 `body: Partial<PurchaseInvoiceFormInput>` | thân nộp bắt buộc `documentIds` (`purchase-invoice.dto.ts:105-109`) | Ghi rõ FE thêm `documentIds: [reading.documentId]` khi nộp (hoặc đưa vào `prefill`) |
| M10 | §3.3(4) `TAX_RATE_MISMATCH` | — | Hóa đơn điện tử VN làm tròn thuế theo dòng ⟹ lệch ±1 đồng là bình thường; cho dung sai 1 đơn vị nhỏ nhất/dòng hàng để tránh cờ nhiễu |
| M11 | §4.3 hạn mức tài khoản | `AccountRateLimiter` khóa `ai:${bucket}:…` (`account-rate-limit.ts:17`) | Tên khóa mang tiền tố `ai:` cho việc không phải AI (thẩm mỹ); kho throttler theo tiến trình khi không Redis — hạn mức per-invoice trong DB (I3) mới là chặn chính |
| M12 | §6 `actor_role text` | — | Thêm `CHECK (actor_role = 'FINANCE')` (hoặc enum) — "vai lúc ký" là dữ liệu pháp lý, không để chữ tự do |
| M13 | §3.2.1 `INVOICE_MAX_TOKENS = 1800` | AI `schema_v2.py:76` (1500) | Tăng token ⟹ thời gian đọc tăng trên GPU 4B; smoke AI3 phải ghi thời gian so với v2 (deskew) và so `clients.timeoutMs()` của BE |
| M14 | §4.4 response `confirmation.by` | — | Hóa đơn ký trước gói trả tên **hiện tại** cùng hình với ảnh chụp; thêm cờ `snapshot: boolean` để FE không trình bày tên hiện tại như chữ ký lúc đó |
| M15 | PLAN B11 test `latestOverdueSubmittedOn` | — | Thêm ca biên múi giờ: nộp 23:30 giờ VN (= 16:30 UTC cùng ngày) và 00:30 giờ VN (= 17:30 UTC hôm trước) ⟹ ngày nộp đúng theo múi giờ tổ chức |

---

## Test còn thiếu (thêm vào §10 / task tương ứng)

1. **OTP đua (B8/B10, integration):** 10 lần sai song song (C1); hai lần gửi mã song song (I3); ký đúng mã song song hai tab (đã có).
2. **OTP phiên bản câu:** mã phát ở v1, `CURRENT` = v2 ⟹ `STATEMENT_OUTDATED` (I12).
3. **OTP không lộ mã:** Audit `SIGNING_CODE_SENT`/`REJECTED`/`CONFIRMED` và response 201/422 không chứa chuỗi 6 số của mã (assert trên JSON đã serial hóa); outbox `payload_ciphertext` không chứa mã dạng rõ.
4. **Prefill tiền:** bản cũ không `taxTotal` ⟹ `CHECK` (C2); model bỏ sót thuế ⟹ `CHECK`; `taxLines` thiếu tiền một dòng (I5); `TAX_TOTAL_MISMATCH` ⟹ ô thuế `CHECK`; tiền tệ không đọc được (I8);
   hóa đơn "giá đã gồm thuế" (`subtotal null`, `taxTotal null`, `total` có) ⟹ `netAmount = total`, `CHECK`; nhiều dòng khác hàng ⟹ không cộng `quantity` (I6); kỳ từ kỳ chờ của đích (I7, nếu Owner chọn C).
5. **Tương thích ngược:** `fieldsOf` của JSON v1 thật lấy từ seed v5b (không chỉ JSON tự dựng); phiếu F5 (`invoice-reconciliation.service.ts:66`) của bản đọc v2 có `taxLines` vẫn ra như cũ;
   FE ký cũ (không body) ⟹ 422 `STATEMENT_NOT_ACCEPTED` trong http-spec.
6. **Gate hợp đồng AI:** golden v2 parse; manifest BE và bản docs đều đúng số lượng (I1.3).
7. **Nhắc:** múi giờ (M15); tham số đổi từ 5 xuống 1 ⟹ lượt quét sau ra thông báo cho hóa đơn cũ; không Finance rồi có Finance ⟹ lượt sau báo được.

## Câu hỏi Owner cần chốt thêm / sửa

- **Q-1:** viết lại theo I2 (bỏ phương án `DEFAULT_TAX_PROFILE`, nêu hệ quả thực chi > ước tính duyệt).
- **Q-3:** thu hẹp phần "gộp" theo I6.
- **Q-7:** nêu rủi ro I9; nếu A thì kèm điều kiện bind localhost/IP.
- **Q-9:** thêm phương án C (kỳ chờ của đích) — khuyến nghị.
- **Q-10 (mới, tùy chọn):** chặn gửi mã khi email đăng nhập vừa đổi trong 24 giờ (I10).

## Điều chưa xác minh

- Không chạy test/typecheck nào (đọc tĩnh theo yêu cầu). Không kiểm SMTP VPS. Không đọc mã FE.
- Hành vi đua ở C1/I3 suy từ cấu trúc giao dịch (`purchase-invoice-confirmation.service.ts:52-80`) và mức cô lập mặc định READ COMMITTED của PostgreSQL; chưa chạy thử.

---

## Lượt 2 (SPEC/PLAN/OPEN-QUESTIONS 2.0)

> **Skill:** như lượt 1 (`agent-skills:code-review-and-quality`, `agent-skills:spec-driven-development`, `superpowers:verification-before-completion`). Một Opus, không chia subagent,
> chỉ đọc tĩnh, không sửa SPEC/PLAN. **Đã đọc:** `SPEC.md` 2.0, `PLAN.md` 2.0, `OPEN-QUESTIONS.md` 2.0, `REVIEW-APPLIED.md`, `coordinator-2026-12-03/DECISIONS.md`,
> `NEON-PROMPT-ocr-deskew.md`; code `origin/dev` `2879dc1a5`; AI `origin/fix/ocr-deskew` (vẫn `41e300f`).

### Kết luận lượt 2

**Chưa giao trọn gói.** Còn **1 Critical** (phân loại dòng theo chuỗi con trên chữ đã bỏ dấu ⟹ "thuê bao" thành dòng **thuế**) và **6 Important** (Q-13 không chạy được
vì chuẩn hóa email bỏ `+…`; allowlist theo miền `gmail.com` gần như không chặn gì; tỷ giá `RATE_TABLE` không đối chiếu bảng; `net_original_minor`/`note` không có nguồn;
phí thẻ ngoại tệ; nhiều dòng khớp gói với đích không phải thuê bao). Tất cả là **sửa chữ SPEC** + một câu hỏi mới Q-14.

- **Giao ngay được** (không đụng finding còn mở): B1, B2, B3, B7, B8, B9, B11, B12, AI1–AI2 (sau khi deskew gỡ prompt), I1 phần Mailpit local.
- **Chờ sửa SPEC:** B4 (R2-C1, R2-I6), B5/B10 (R2-I3, R2-I4, R2-I5), S1/I1 phần VPS (R2-I1, R2-I2).
- **Chờ Owner:** Q-10…Q-13 + Q-14 mới (R2-I5). Sau đó giao code được.

### 1. Đóng finding lượt 1 (spot-check)

| Finding | Đóng? | Bằng chứng (2.0) / ghi chú |
| ------- | ----- | -------------------------- |
| C1 | **Đóng** | §4.4 giả mã: một `runner.run`, khóa hóa đơn ⟹ khóa mã, lần sai `UPDATE attempts+1 (+locked_at)` + Audit rồi `return WRONG` (commit), ném ngoài `run`; §6 trigger cho tổ hợp `4→5 + locked_at` (M3); test 10 lần song song (§10.2, PLAN B9). Đúng với cấu trúc `purchase-invoice-confirmation.service.ts:52-80` |
| C2 | **Đóng**, nhưng xem R2-C1 | §3.5 `:243` OK chỉ khi `subtotal = total` cùng có value; `LEGACY_READING`. Luật I5 "lệch ⟹ lấy số lớn hơn" (`:242`) lại **khuếch đại** lỗi phân loại dòng ở R2-C1 |
| I1 | **Đóng có điều kiện** | `inv-prompt-v3` + `inv-schema-v2`, file `invoice_extraction_v3.py`, rollback ngược, ba thư mục fixture + đếm theo thư mục. **Điều kiện:** `origin/fix/ocr-deskew` hiện **vẫn** `41e300f` với `prompts/invoice_extraction_v2.py`, `PROMPT_VERSION = "inv-prompt-v2"` (đã kiểm `git grep`) — việc gỡ nằm trong `NEON-PROMPT-ocr-deskew.md` Việc 1, chưa làm. PLAN Bước 0 có cổng kiểm `main` còn v1 ⟹ đủ |
| I2 | **Đóng** | A9, §3.5 bước 2/4 + đoạn "khoảng lệch", Q-1 viết lại; PLAN Global B sau PR #132 |
| I3 | **Đóng** | §4.3 hàng "Gửi lại", §4.4 route gửi mã một giao dịch khóa hóa đơn; thứ tự khóa thống nhất; test song song |
| I4 | **Đóng** | §12 bỏ lùi `submitted_at`, demo bằng tham số; §10.2 chèn `submitted_at` lúc tạo |
| I5 | **Đóng** (bảng kiểm ⟹ ô) | §3.5 `:224-231`; nguồn thuế `:242`. Xem R2-C1 về "số lớn hơn" |
| I6 | **Thay bằng §3.7** | Σ chỉ khi đích `SUBSCRIPTION` + mọi dòng `PLAN` có gợi ý + cùng giá (`:322`) ⟹ đúng ý I6; phần mới có lỗi riêng (R2-C1, R2-I5) |
| I7 | **Đóng** | §3.5 `servicePeriodMonth`, Q-9 = C |
| I8 | **Đóng** | §3.5 `netAmount`, §3.6(6), Ranh giới |
| I9 | **Đóng theo Owner** (SMTP thật) | rủi ro mới chuyển sang R2-I1, R2-I2 |
| I10 | **Đóng** | `sent_to`, `verified_email` (§4.3, §4.5, §6), biên nhận ghi địa chỉ |
| I11 | **Đóng** | helper ở B8, chuyển 12 file **cùng commit** B9; file registry OpenAPI có trong B8; đường dẫn `inbox/` đúng |
| I12 | **Đóng** | §4.4 `body = challenge.statement_version = CURRENT`; câu theo `challenge.statement_version` |
| M1–M15 | Đóng (M7, M11 ghi nhận) | đã soát từng dòng `REVIEW-APPLIED.md` với SPEC |

### 2. Critical

#### R2-C1 — Loại dòng khớp **chuỗi con trên chữ đã bỏ dấu**: "thuê bao" ⟹ `TAX`, "khoản" ⟹ `CREDIT`, "từ ngày…" ⟹ `PRORATION`

- **Vị trí:** SPEC §3.7.2 bảng `LineKind` (`SPEC.md:309-313`): `TAX` khi mô tả khớp `thue`; `CREDIT` khi có `hoan`; `PRORATION` khi có `days`, `ngay`; `USAGE` khi có `gb`.
  Kết hợp §3.5 nguồn thuế "`taxLines` và `taxTotal` lệch ⟹ lấy **số lớn hơn**" (`:242`).
- **Code:** so khớp trong module này dùng `fold` + `stripMarks` (`ai-assist/invocation/text-fold.policy.ts:15-29`; `invoice-span.policy.ts:58-59,109`), bỏ hết dấu:
  "thuế" và "thuê" đều thành `thue`; "khoản" thành `khoan` (chứa `hoan`); "ngày" thành `ngay`.
- **Kích hoạt (_hiện hành_, bố cục GTGT Việt Nam phổ biến — EV-01/EV-02 chính là dạng này):**
  - Dòng "Phí **thuê** bao Microsoft 365 Business Standard" ⟹ `TAX` ⟹ "chuyển sang thuế" ⟹ Σ thuế từ dòng = tiền gói + GTGT, lớn hơn `taxTotal` ⟹ luật "lấy số lớn hơn" chọn
    **số sai** ⟹ `nonDeductibleTax` ≈ cả tiền gói (thực chi gần **gấp đôi**); `quantity` trống vì không còn dòng `PLAN`. Ô có `CHECK`, nhưng số điền sẵn sai theo hướng ghi chi
    phí khống.
  - "**Khoản** phí dịch vụ…" ⟹ `CREDIT` ⟹ bị bỏ khỏi số lượng. "Microsoft 365 (từ **ngày** 01/12 đến **ngày** 31/12)", "Monthly plan (30 **days**)" ⟹ `PRORATION` ⟹ D3
    "chỉ proration" ⟹ `SEAT_PURCHASE_LIKELY` sai và số lượng lấy theo luật mua thêm seat.
- **Sửa SPEC:**
  1. So khớp theo **từ nguyên vẹn** (ranh giới từ) và với tiếng Việt **giữ dấu** sau `fold` (không `stripMarks`): `thuế`, `gtgt`, `vat`, `gst`, `pst`, `sales tax`, `tax` (từ riêng).
  2. `TAX` chỉ khi **thêm** điều kiện số học: dòng không có `quantity`/`unitPrice` **và** (`amount` = một `taxLines.amount`, hoặc `subtotal + amount = total`). Không thỏa ⟹ giữ là dòng hàng.
  3. Dòng bị chuyển sang `TAX` **không** được dùng làm nguồn khi lệch `taxTotal`: lệch ⟹ dùng `taxTotal`, `CHECK`, `TAX_MISMATCH` (bỏ luật "số lớn hơn" cho trường hợp này; chỉ giữ "số
     lớn hơn" khi cả hai số đều do model đọc ở vùng thuế).
  4. `PRORATION`: chỉ cụm rõ (`prorat*`, `remaining time`, `unused time` ⟹ CREDIT, `partial month`, `tính theo ngày`) **hoặc** `period` là khoảng ngắn hơn chu kỳ; bỏ `days`/`ngay` trần.
     `CREDIT`: dấu âm, hoặc từ riêng `credit`, `refund`, `hoàn tiền`. `USAGE`: bỏ `gb` trần (dùng `GB` sau số, `GiB`, `storage`, `minutes`).
  5. Test bắt buộc (B4): "Phí thuê bao Microsoft 365" ⟹ `PLAN`; "Khoản phí dịch vụ" ⟹ `PLAN`; "Microsoft 365 (từ ngày 01/12 đến ngày 31/12)" ⟹ `PLAN`; "Monthly plan (30 days)" ⟹ `PLAN`;
     "Thuế GTGT 10%" có `amount = taxTotal` ⟹ `TAX`; dòng "Tax" mà `subtotal + amount ≠ total` ⟹ không chuyển.

### 3. Important

#### R2-I1 — Q-13: địa chỉ `+fin`/`+ita2` **trùng nhau** sau chuẩn hóa ⟹ đổi email lần hai bị `TAKEN`; và câu trả lời "có lộ link đặt lại mật khẩu không"

- **Code:** `normalizeEmail` **cắt phần `+…`** (`src/core/email.ts:17-25`: `base = local.split('+')[0]`). Đổi email đăng nhập kiểm trùng theo email đã chuẩn hóa
  (`account-login-email-follow.service.ts:43-46` ⟹ `TAKEN`). `saassentry.demo+fin@gmail.com` và `saassentry.demo+ita2@gmail.com` cùng thành `saassentry.demo@gmail.com`
  ⟹ tài khoản thứ hai **không đổi được** (S1 seed đỏ hoặc conflict).
- **Sửa:** Q-13 đổi khuyến nghị: hai hộp thư thật **khác nhau** (hoặc miền riêng có catch-all/alias: `fin@<miền nhóm>`, `ita2@<miền nhóm>`). Không dùng `+`. (Biến thể dấu chấm Gmail
  không bị chuẩn hóa nhưng là mẹo dựa vào hành vi Gmail — không khuyến nghị.)
- **Lộ link đặt lại mật khẩu:** với luật hủy thư miền dành riêng, mọi tài khoản `@saoviet.example` **không** lộ (thư bị `CANCELLED`, không gửi ra ngoài). Hai tài khoản đổi sang hộp thật thì
  link đặt lại mật khẩu **và** mã ký cùng tới hộp đó ⟹ ai đọc được hộp đó = làm được Finance (đặt lại mật khẩu + nhận OTP). Chấp nhận cho demo **chỉ khi** hộp Finance do Owner giữ
  riêng, có 2FA; ghi rõ vào Q-13 và README seed. Không dùng chung một hộp cho Finance và IT (người nộp không được có hộp của người ký — đúng tinh thần `SAME_PERSON`).

#### R2-I2 — `MAIL_ALLOWED_RECIPIENT_DOMAINS` theo **miền** = `gmail.com` gần như không chặn gì

- **Vị trí:** SPEC §4.6 hàng "Chặn lộ thư" (`SPEC.md:476`), PLAN I1.
- **Vấn đề:** hộp demo là Gmail ⟹ allowlist phải là `gmail.com` ⟹ **mọi** địa chỉ Gmail đều nhận thư. Người sửa hồ sơ nhân sự đặt email công việc của một tài khoản demo thành Gmail
  của mình ⟹ nhận link đặt lại mật khẩu (thư báo đổi email về địa chỉ cũ `.example` lại bị hủy ⟹ không ai được báo). Mặc định "rỗng = mọi miền" ở production cũng mở hết.
- **Sửa:** thêm `MAIL_ALLOWED_RECIPIENTS` (danh sách **địa chỉ** chính xác, so sau `normalizeEmail`) ưu tiên hơn danh sách miền; production bắt buộc đặt một trong hai (env-schema
  `required` khi `NODE_ENV=production`), không có "rỗng = mọi nơi" ở production. So miền: chữ thường, đúng toàn miền sau `@` cuối, không khớp miền con ngầm. Thêm test dispatcher:
  địa chỉ ngoài danh sách cùng miền được phép ⟹ hủy.

#### R2-I3 — Tỷ giá `RATE_TABLE` không đối chiếu bảng; `net_original_minor` và `note` không có nguồn

- **Vị trí:** SPEC §3.6(4)(5) (`:274-280`), §4.4 response `exchange.netOriginal` (`:437`), §6 (`:514-516`); PLAN B10 chỉ kiểm "`RATE_TABLE` không có dòng bảng ⟹ 422".
- **Vấn đề:**
  - Client gửi `source: 'RATE_TABLE'` với `rate` tùy ý ⟹ bản ghi bất biến ghi "lấy từ bảng" mà số không phải số bảng (bằng chứng sai). **Sửa:** BE tra dòng `(org, currency, rateDate)`,
    bắt buộc `rate` bằng đúng `exchange_rates.rate` (so Decimal), gán `exchange_rate_id` từ dòng tra được; khác ⟹ 422 `PURCHASE_INVOICE.EXCHANGE_RATE_NOT_IN_TABLE` (hoặc tự hạ
    `MANUAL` — chọn một, ghi SPEC). Dòng phải cùng tổ chức.
  - `net_original_minor` (bảng) / `netOriginal` (response): thân nộp **không có** số gốc trước thuế (`purchase-invoice.dto.ts:72-99` chỉ có `netAmount` VND và `unitPriceOriginal`);
    suy ngược `netAmount / rate` sai khi IT sửa `netAmount` theo sao kê. **Sửa:** thêm `exchange.netOriginal: { amount }` vào thân (FE lấy từ prefill, IT sửa được; parse theo
    `minorUnit` của tiền tệ) hoặc bỏ cột.
  - `POST /exchange-rates { …, note? }` nhưng bảng **không có cột `note`** (`prisma/models/finance.prisma:30-47`) trong khi §6 ghi "`exchange_rates`: không đổi". **Sửa:** bỏ `note`
    hoặc thêm cột bằng migration (ALTER ADD COLUMN không bị trigger hàng `exchange_rates_immutable` chặn).
- **Thứ tự kiểm ở preview/submit (SPEC chưa ghi):** đề xuất: DTO (hình `exchange`, `rate > 0`, ngày hợp lệ) ⟹ luồng link/plan hiện có ⟹ `EXCHANGE_CURRENCY_MISMATCH` ⟹ `rateDate ≤ issuedOn`
  ⟹ (RATE_TABLE) tra bảng + so rate ⟹ parse tiền ⟹ `NUMBER_TAKEN` như cũ. Ghi vào §3.6(4) và `@ApiErrorResponses`.

#### R2-I4 — Quy đổi theo bảng **thiếu phí thẻ ngoại tệ** ⟹ thực chi ghi thấp có hệ thống

- **Vị trí:** SPEC §3.6(3) (`:272`), QĐ-INV3; `QĐ-111an`/BRD 4.12: số VND nộp = số thẻ thực bị trừ, **gồm phí thẻ và chênh tỷ giá** (`purchase-invoice.dto.ts:19`).
- **Vấn đề:** tỷ giá bảng (bán chuyển khoản) không gồm phí giao dịch ngoại tệ của thẻ (thường vài %). Mục tiêu "không gõ ô nào" ⟹ IT bấm Nộp số quy đổi ⟹ thực chi mọi hóa đơn ngoại tệ thấp
  hơn số thẻ bị trừ — ngược nguyên tắc "ngân sách không bị đánh giá thấp" mà SPEC dùng cho thuế (Q-1).
- **Sửa:** Q-14 mới cho Owner: **A** giữ quy đổi thuần, ô `netAmount` luôn `CHECK` với chữ "ước tính theo tỷ giá, chưa gồm phí thẻ — sửa theo sao kê khi có"; **B** thêm tham số
  `FX_CARD_FEE_PERCENT` (Finance, 0–5 %) cộng vào số quy đổi, ghi vào bản ghi tỷ giá. Ghi hệ quả vào QĐ-INV3.

#### R2-I5 — Nhiều dòng khớp gói khi đích **không phải** thuê bao (M365 credit & rebill, hóa đơn có hai dòng cùng gói)

- **Vị trí:** SPEC §3.7.2 D2 "Đích khác: chỉ dòng khớp gói của đích (tên gói), còn lại bỏ" (`:322`); D3 `SEAT_PURCHASE_LIKELY` (`:323`).
- **Kích hoạt (_hiện hành_, EV-06 với đích `REQUEST`/`LICENSE_LOT`):** dòng "New charges" và dòng rebill "Previous charges" cùng tên gói, cùng giá, `amount > 0` ⟹ cả hai là `PLAN` và cùng khớp
  ⟹ SPEC không nói lấy dòng nào/cộng hay không ⟹ dễ cộng thành số lượng gấp đôi ⟹ `PRICE_QUANTITY_EXCEPTION` + hồ sơ sai lệch (`purchase-invoice-confirmation.service.ts:30-31`).
  (Với đích `SUBSCRIPTION` an toàn nhờ luật §3.4(3) bỏ gợi ý khi hai dòng trỏ một dòng thuê bao ⟹ trống.)
- **Sửa:** "đích khác: **đúng một** dòng `PLAN` khớp ⟹ dùng; ≥ 2 ⟹ trống, `MIXED_LINES`". Dòng có `period` sớm hơn kỳ chính (rebill kỳ trước) ⟹ loại `ADJUSTMENT` (hoặc `PRORATION`), không vào số
  lượng. `SEAT_PURCHASE_LIKELY` chỉ khi đích là `SUBSCRIPTION` (lần mua `MUA-…` chỉ có ở thuê bao/kho).

#### R2-I6 — Số âm chưa đủ đường: nhánh VND và hóa đơn tổng âm

- **Code:** `parse` có nhánh riêng cho tiền VND có dấu chấm (`invoice-span.policy.ts:154-155`, regex `^\d{1,3}(?:\.\d{3})+$` không có dấu) ⟹ `-30.000` / `(30.000)` VND vẫn
  `NEEDS_CHECK null` dù §3.3(3) chỉ sửa `numberOf` (`:117-127`). `netAmount` phải dương (`purchase-invoice-plan.service.ts` `moneyOf`, sàn `POSITIVE`) ⟹ hóa đơn có `subtotal`/`total` ≤ 0
  (credit note) sẽ bị preview 422.
- **Sửa:** §3.3(3) ghi rõ sửa cả nhánh VND; §3.5: `netAmount` ≤ 0 ⟹ không điền, `missing`, lý do `CREDIT_NOTE` (hóa đơn hoàn tiền ngoài phạm vi gói). Thêm 2 ca test B2/B6.

### 4. Minor

| # | Vị trí | Vấn đề ⟹ sửa |
| - | ------ | ------------ |
| R2-M1 | §4.6 Provider | Gửi `From: …@gmail.com` qua Brevo có thể trượt căn chỉnh DMARC ⟹ vào spam/bị từ chối. Khuyến nghị miền riêng (SPF + DKIM) cho `SMTP_FROM`; nếu không có miền, kiểm hộp thư đến thật trước demo (đã có ở "Kiểm trước demo") |
| R2-M2 | §4.6 + §12 | Trên VPS chỉ `NV-FIN1` nhận được mã ⟹ mọi Finance khác (nếu demo đổi người) **không ký được** vì thư bị hủy theo miền. Ghi vào README demo |
| R2-M3 | §3.6(2) | Tỷ giá chọn theo `issuedOn`; Google Workspace/M365 trừ thẻ sau ngày hóa đơn — chấp nhận, nhưng ghi "ngày tỷ giá = ngày hóa đơn, không phải ngày trừ thẻ" trong FE/QĐ-INV3 |
| R2-M4 | §3.6(3) | Ghi rõ tính bằng Decimal (không `number`), làm tròn nửa lên **từng** ô (net, từng dòng thuế); tổng VND có thể lệch `total × rate` 1–2 đồng — không kiểm lệch này |
| R2-M5 | §3.2.3 / PLAN AI3 | "`VERIFIED` sai = 0" cần **đáp án** từng mẫu: thêm tệp kỳ vọng (JSON) cho EV-01…EV-14; một nguồn văn bản mẫu dùng chung AI eval + test BE (B4/B6) + S2 để không trôi |
| R2-M6 | PLAN B1/AI1 | Golden `invoice.response.ok.v2.json` phải **giống từng byte** ở ba thư mục: ghi nguồn gốc (tạo ở B1, AI1 chép nguyên tệp) |
| R2-M7 | PLAN ước lượng | B4 3 h và B6 3 h thấp sau R2-C1/R2-I5 (bộ phân loại + 20+ ca, prefill + thuế + tỷ giá + kỳ chờ): ~5 h mỗi task; tổng BE ~44 h, cả gói ~63 h |
| R2-M8 | PLAN thứ tự | B4 test "theo EV" cần văn bản mẫu trước S2 ⟹ tạo module mẫu chung ở B4, S2 chỉ xuất PDF |
| R2-M9 | §3.5 `cells` | `exchange` nằm trong `PrefillField` nhưng không phải ô của thân cũ; ghi rõ `body.exchange` chỉ có khi ngoại tệ và tỷ giá tìm được |

### 5. PLAN 22 task (~59 h): thiếu / thứ tự

- **Đủ ánh xạ** SPEC ⟹ task (bảng Tự rà khớp). Thứ tự phụ thuộc hợp lý: B9 chuyển test cùng commit (đóng I11); CK-AI chờ eval + B1 deploy.
- **Thiếu:** đối chiếu `rate` với bảng + `exchange.netOriginal` ở B10 (R2-I3); `note` hoặc migration cột (B5/B7); `MAIL_ALLOWED_RECIPIENTS` + bắt buộc ở production (I1, R2-I2);
  test phân loại từ tiếng Việt (B4, R2-C1); nhánh số âm VND + `CREDIT_NOTE` (B2/B6, R2-I6); tệp đáp án eval (AI3, R2-M5).
- **S1** phụ thuộc Q-13 đã sửa (R2-I1) — nếu giữ `+…`, seed sẽ đỏ ở bước đổi email.
- **Ước lượng:** ~63 h sau các sửa trên (R2-M7).

### 6. Câu hỏi Owner (cập nhật)

- **Q-10, Q-11, Q-12:** khuyến nghị trong OPEN-QUESTIONS hợp lý, không chặn.
- **Q-13:** đổi khuyến nghị theo R2-I1 (hai hộp thật khác nhau, không `+…`; hộp Finance do Owner giữ, 2FA).
- **Q-14 (mới, R2-I4):** phí thẻ ngoại tệ — A chỉ cảnh báo / B tham số phí %.

### 7. Chưa xác minh

Không chạy test. Hành vi DMARC của Gmail khi gửi qua Brevo chưa kiểm (R2-M1). Không đọc tài liệu billing của nhà cung cấp (dựa vào §3.7.1 của SPEC).

---

## Lượt 3 (SPEC/PLAN 2.2 — chỉ phần đổi từ 2.1)

> **Skill:** như lượt 1–2. Một Opus, đọc tĩnh, không sửa SPEC/PLAN/prompt. **Đã đọc:** `coordinator-2026-12-03/DECISIONS.md` ("Owner chốt lần 2", "lần 3"), `REVIEW-APPLIED.md`
> (lượt 2 + "Owner chốt lần 2"), SPEC 2.2 §3.5, §3.6, §3.7.3, §4.6, §4.7, §6, §12, §12.1; PLAN 2.2 B5, I1a, I1b, S1, S3, AI3, tổng; `NEON-PROMPT-invoice-one-touch.md`.
> Code: `parameter-definitions.policy.ts:35-46`, `worker/nightly-maintenance.timer.ts`, `audit.types.ts:1`, `core/email.ts:17-25`; grep `saoviet\.example` trong BE (`src`, `test`) và Docs `API-Integration`.

### Kết luận lượt 3

**Gần giao trọn, còn 5 Important cần sửa chữ SPEC/PLAN/prompt (không đổi hướng), 1 câu Owner cần nói rõ (Q-1 lần 3).** Lượt 2 đã đóng (R2-C1, R2-I1…I6, R2-M1…M9 — đối chiếu
`REVIEW-APPLIED.md` với SPEC 2.2, khớp).

- **Dán phần (a) ngay được** cho: B1, B2, B3, B4, B7, B8, B9, B10*, B11, B12, S2, AI1–AI3 (*B10 sau B5).
- **Sửa trước khi Neon làm:** B5 (R3-I1 seed `MANUAL` vs chọn nguồn `VCB`, R3-I2 tham số thập phân không có kiểu), S3 + I1a (R3-I3 thư dội về miền thật, R3-I4 phạm vi Docs thiếu CSV MF-5).
- **Owner:** Q-1 lần 3 (R3-I5) — trước B6 (phần b).

### 1. Job tỷ giá VCB — có hợp với "tỷ giá ≤ 7 ngày trước ngày hóa đơn" cho hóa đơn cũ không?

**Hợp cho luồng thường, không hợp cho ba trường hợp** (đều chỉ làm ô VND trống ⟹ IT nhập — an toàn tiền, không sai số):

1. Tỷ giá được **lưu vĩnh viễn theo ngày** (bảng bất biến), nên hóa đơn nộp muộn (5 ngày làm việc, kể cả hóa đơn seat xuất sau tới 95 ngày — `SEAT_PURCHASE_LATE_INVOICE_DAYS`) vẫn có
   tỷ giá **nếu** job đã chạy trong 7 ngày trước `issuedOn`. Điều kiện đó đúng cho hóa đơn phát hành **sau** ngày job bắt đầu chạy.
2. **Không hợp:** (a) hóa đơn phát hành **trước** ngày job chạy lần đầu (lúc go-live, hoặc sau khi VPS seed lại DB mới ⟹ bảng trống) — mọi hóa đơn ngoại tệ cũ không có tỷ giá;
   (b) **worker tắt > 7 ngày** (VPS đồ án thường tắt giữa các buổi) ⟹ hóa đơn phát hành trong khoảng đó không có; (c) ngày đầu sau seed lại.
3. **Đề xuất (Minor nếu Owner chấp nhận trống, Important nếu muốn demo một chạm ngoại tệ ổn định):** xác minh tham số `date` của JSON VCB (SPEC ghi **chưa xác minh**); nếu dùng được ⟹
   lúc khởi động bù **tối đa 10 ngày thiếu gần nhất**, một request/5 phút, cùng luật an toàn và `ON CONFLICT DO NOTHING`. Không dùng được ⟹ giữ "không bù", ghi rõ ở QĐ-INV3 + README demo
   ("hóa đơn phát hành trước ngày hệ thống bắt đầu lấy tỷ giá ⟹ IT nhập VND").

### 2. Important

#### R3-I1 — Seed ghi tỷ giá `MANUAL` nhưng luật chọn chỉ lấy nguồn `VCB` ⟹ demo quy đổi ngoại tệ **không chạy**

- **Vị trí:** SPEC §3.6(4) "dòng `exchange_rates` cùng tổ chức (**nguồn `VCB`**)"; §12 hàng tỷ giá (`source = MANUAL`); PLAN S1 `finance.recordRates(rows, 'MANUAL')`.
- **Kích hoạt (_hiện hành_):** VPS seed lại ⟹ bảng chỉ có dòng `MANUAL` của seed ⟹ `rateOn` không thấy ⟹ `W9-INV-12` và mọi PDF mẫu USD ra `EXCHANGE_RATE_MISSING`. Thêm: dòng seed
  `(org, USD, hôm nay)` chiếm khóa duy nhất ⟹ job VCB cùng ngày `ON CONFLICT DO NOTHING` ⟹ ngày đó không bao giờ có số VCB.
- **Sửa:** chọn tỷ giá theo **mọi nguồn** của bảng (ưu tiên `VCB` khi cùng ngày không xảy ra vì khóa duy nhất), bản ghi tỷ giá của hóa đơn ghi lại `exchange_rates.source`; seed chỉ ghi
  ngày **trước hôm nay** (để job ghi được hôm nay). Không ghi seed là `VCB` (sai nguồn).

#### R3-I2 — `FX_CARD_FEE_PERCENT` kiểu `decimal 0..5` **không có** trong hệ tham số

- **Code:** `Shape` chỉ có `int`, `enum`, `int-list` (`parameter-definitions.policy.ts:35-46`); `ParameterValue = number | string | number[]` không kiểm số lẻ.
- **Hệ quả:** B5 phải thêm kiểu tham số mới (kiểm, mô tả OpenAPI, màn tham số FE, registry) — ngoài ước lượng, dễ làm lệch hệ tham số.
- **Sửa:** dùng `int` theo **điểm cơ bản**: `FX_CARD_FEE_BP` `0..500` (mặc định 0; 250 = 2,5 %), hoặc `int 0..50` theo phần mười %. `card_fee_percent numeric(5,2)` ở bản ghi giữ được.
  Thân nộp `exchange.cardFeePercent` do client gửi: kiểm `0..5`, ghi đúng số đã dùng (IT sửa được, như tỷ giá `MANUAL`).

#### R3-I3 — Đổi sang miền thật `@saoviet.novaproj.site` làm mất lớp chặn "miền dành riêng" ở **dev/staging**; dội thư về chính miền gửi của Resend

- **Vị trí:** SPEC §4.6 "Chặn lộ thư" (`MAIL_ALLOWED_RECIPIENTS` bắt buộc **chỉ production**, dev/test "rỗng = mọi nơi" — PLAN I1a), §12.1.
- **Kích hoạt (_hiện hành_ khi ai đó chạy local/staging với khóa Resend thật):** seed/flow gửi mời, đặt lại mật khẩu, mã ký tới ~40 địa chỉ `@saoviet.novaproj.site` — miền con của
  `novaproj.site` (miền gửi của Resend). Không có MX ⟹ dội thư hàng loạt ⟹ tỷ lệ bounce cao làm Resend hạn chế/khóa tài khoản ⟹ **thư mã ký trên VPS ngừng** ⟹ Finance không ký được
  (SPEC không có đường vòng). Có MX/catch-all ⟹ thư (gồm link đặt lại mật khẩu) rơi vào hộp người giữ miền. Trước đây `.example` tự bị hủy nên không có rủi ro này.
- **Sửa:** bắt buộc `MAIL_ALLOWED_RECIPIENTS` (hoặc `_DOMAINS`) **mọi khi `SMTP_HOST` không phải máy cục bộ** (`localhost`, `127.0.0.1`, `mailpit`), không chỉ khi `NODE_ENV=production`;
  hoặc mặc định luôn chặn `*.saoviet.novaproj.site` trừ địa chỉ trong danh sách. Thêm test env + dispatcher. Owner xác nhận `saoviet.novaproj.site` **không** có MX (ghi `NOTES.md`).

#### R3-I4 — S3: phạm vi Docs thiếu bộ CSV usage MF-5 ⟹ demo MF-5 khớp danh tính sai

- **Vị trí:** SPEC §12.1, PLAN S3, prompt (a) hàng S3 — Docs chỉ liệt kê `demo/{accounts,README}.md` và `examples/demo-import-vps/**`.
- **Thực tế (grep):** Docs `API-Integration` có **151 lần / 27 tệp**, gồm `examples/mf5-usage-demo/*.csv` (~70 dòng: seat baseline, báo cáo usage Jira/M365/Figma, `make-mf5-demo.mjs`,
  `expected-results.md`), `examples/seat-baseline-k2/seat-baseline-k2-sample.csv`, `flows/ai-assist.md` (6), `mobile-api-map.md`, `reference/auth-session.md`,
  `tools/annotations/auth-session.md`. Usage/seat-baseline import **khớp danh tính theo email** (`licensing/public/account-identifier.policy.ts`, `usage/vendor-import/match/vendor-import-match.policy.ts`)
  ⟹ seed đổi miền mà CSV giữ `.example` ⟹ mọi dòng thành "danh tính lạ" trong buổi demo MF-5.
- BE: 19 tệp (SPEC ghi 18 — thiếu `shared-demo-v5/README.md`); `usage.ts:59` `saoviet-old.example` giữ nguyên là đúng (danh tính cũ cố ý lạ).
- **Sửa:** S3 liệt kê đủ Docs trên (hoặc "mọi tệp trong `API-Integration` trừ `changes/` lịch sử"), sinh lại `make-mf5-demo.mjs` thay vì sửa tay CSV; ghi kiểm tra: import thử bộ MF-5 trên
  DB seed mới ⟹ không dòng "lạ" ngoài dòng cố ý. Ngoài repo: dữ liệu e2e `NOTE MD/e2e-w5/**` và trang đăng nhập FE (nếu gợi ý tài khoản demo) cần điều phối soát. VPS: seed lại **trên DB trống**
  (installation tìm Super Admin theo email cũ — chạy trên DB cũ sẽ xung đột).

#### R3-I5 — Q-1 "Owner chốt lần 3" mâu thuẫn với luật thuế SPEC 2.2

- **Vị trí:** DECISIONS "lần 3": "thuế in trên hóa đơn ⟹ không khấu trừ… (Owner: **không dùng khai báo hồ sơ thuế nhà cung cấp**, thuế chỉ tính sau hóa đơn)". SPEC §3.5 luật thuế vẫn có
  bước 2–3 dùng hồ sơ đã khai (`TAX_PROFILE`, `TAX_PROFILE_UNMATCHED`) và câu "Finance khai hồ sơ là hết lệch"; OPEN-QUESTIONS Q-1 giữ chữ cũ; SPEC không nhắc "lần 3".
- **Hệ quả:** hai cách đọc cho B6: (i) **luôn** không khấu trừ, bỏ bước 2–3 và `basis TAX_PROFILE`; (ii) giữ bước 2–3 khi có hồ sơ. Số tiền khác nhau (GTGT khấu trừ không vào thực chi).
- **Sửa:** Owner nói rõ (i) hay (ii); khuyến nghị **(i)** đúng chữ Owner và đơn giản hơn (bỏ `invoice-tax-classification` bước 1–3, `classifyTaxes` không cần `profile`, xóa
  "Finance khai hồ sơ là hết lệch"). Cập nhật SPEC §3.5, Q-1, QĐ-INV2, test 5 ca thuế. Chặn **B6** (phần b) — không chặn phần (a).

### 3. Minor

| # | Vị trí | Vấn đề ⟹ sửa |
| - | ------ | ------------ |
| R3-M1 | §3.6(1) "BullMQ thử lại 5 lần" + khuôn `nightly-maintenance` | Khuôn này là `setTimeout` trong tiến trình (`worker/nightly-maintenance.timer.ts`), không qua BullMQ; worker chạy chế độ poll (không Redis) thì không có retry BullMQ. Ghi rõ: retry trong tiến trình (10/20/40/80/160 phút), một lượt chạy tại một thời điểm |
| R3-M2 | §3.6(1)(2) | JSON và XML ở **hai host khác** (`www.` và `portal.vietcombank.com.vn`) ⟹ "đúng host cấu hình" cần **hai** biến/host; "mỗi lượt một request" nhưng dự phòng XML là request thứ hai — ghi "tối đa một request mỗi nguồn". `fetch` mặc định theo chuyển hướng ⟹ đặt `redirect: 'error'`; giới hạn 64 KiB phải đọc theo luồng (dừng khi vượt), không đọc hết rồi đo |
| R3-M3 | §3.6(2) XML `DateTime` | `12/2/2026 3:58:02 PM` là **M/d/yyyy** kiểu Mỹ — ghi rõ định dạng, nếu không parse nhầm ngày/tháng (an toàn vì lệch ⟹ bỏ cả lượt, nhưng sẽ hỏng âm thầm mỗi ngày) |
| R3-M4 | §3.6(2) ±20 % | Mốc so là "VCB gần nhất đã lưu": nếu dòng đầu tiên sai (qua được khoảng 1–1 000 000) thì mọi số đúng sau đó bị từ chối mãi. So với **trung vị 5 dòng VCB gần nhất trong 30 ngày**; không có ⟹ chỉ áp khoảng; ≥ 3 lượt liền bị từ chối ⟹ Audit cảnh báo riêng |
| R3-M5 | §3.6(1) | `exchange_rates.organization_id` bắt buộc: job ghi cho **mỗi** tổ chức (một bản cài có một tổ chức — ghi rõ lặp theo tổ chức, Audit `organizationId` theo tổ chức). Chạy lúc khởi động worker mỗi lần deploy/restart: tôn trọng 5 phút/lần bằng mốc lần gọi cuối (đọc từ Audit/bảng), tránh vòng restart |
| R3-M6 | §12 hàng "Email demo thật" | Còn chữ "các tài khoản khác giữ `.example`" — mâu thuẫn §12.1 (đổi miền) |
| R3-M7 | §3.7.3 EV-15…17, §3.2.3 | Mẫu dựng đánh `constructed: true`: báo cáo eval tách số liệu mẫu dựng khỏi mẫu giả lập/thật; ngưỡng deploy tính trên cả hai nhưng ghi riêng. PLAN S2 và §3.2.3 còn ghi "EV-01…EV-14"/"≥ 14" — cập nhật 17 |
| R3-M8 | PLAN S1 Deps `I1b` | S1 chạy trên DB Docker tạm, không cần Owner cấu hình VPS ⟹ bỏ phụ thuộc I1b (giữ S3) để không chặn seed vì việc tay của Owner |
| R3-M9 | PLAN ước lượng | B5 5 h thấp (job + timer + 2 parser an toàn + env + tham số + Audit + integration nguồn giả + migration enum) ⟹ ~7 h; tổng ~69 h |

### 4. `MAIL_ALLOWED_RECIPIENTS` bắt buộc production; giữ Resend; Q-9 = C

- Bắt buộc ở production: đúng (CI chạy `NODE_ENV: development`, `.github/workflows/ci.yml:159` ⟹ không làm đỏ CI). Lệnh CLI trên VPS (seed, migrate, `ops:*`) dùng cùng `.env.app` ⟹ phải có biến
  trước khi chạy bất kỳ lệnh nào — ghi vào `containers.md` (I1b). Mở rộng điều kiện theo R3-I3.
- Giữ Resend: hợp, không đổi code gửi. Hai hộp thật + allowlist địa chỉ ⟹ link đặt lại mật khẩu chỉ tới hai hộp demo; mọi tài khoản khác bị chặn trước khi gửi (không lộ).
- Q-9 = C: SPEC §3.5 `servicePeriodMonth` đúng chữ Owner lần 3 (kỳ chờ sớm nhất ⟹ tháng ngày hóa đơn ⟹ luôn `CHECK`). Không có vấn đề mới.

### 5. PLAN 24 task (~67 h) và prompt Neon

- Ánh xạ đủ; thứ tự đúng (B10 sau B5 + B9; S2 sau B4; AI3 chép mẫu từ B4; CI bốn lượt hợp lý).
- **Prompt (a):** thêm vào trước khi dán — (1) B5 dùng tham số `int` (R3-I2) và chọn tỷ giá mọi nguồn (R3-I1); (2) I1a điều kiện bắt buộc allowlist theo `SMTP_HOST` (R3-I3);
  (3) S3 danh sách Docs đủ (R3-I4) — prompt hiện để Neon "ghi vào báo cáo để điều phối sửa" phần Docs: chấp nhận được, nhưng phải kèm danh sách 27 tệp và việc sinh lại MF-5.
- **Prompt (b):** thêm điều kiện mở **B6**: Owner trả R3-I5 (Q-1 lần 3). S1: bỏ điều kiện I1b (R3-M8).

### 6. Chưa xác minh

Không gọi VCB (tham số `date`, `Content-Type`, giờ cập nhật dựa vào SPEC). Không kiểm DNS/MX của `saoviet.novaproj.site` và chính sách bounce của Resend (R3-I3 nêu theo hành vi
thường gặp của nhà cung cấp thư). Không chạy test.

---

## Lượt 4 (SPEC/PLAN 2.3 — chỉ phần đổi)

> **Skill:** như các lượt trước. Một Opus, đọc tĩnh, không sửa file. **Đã đọc:** `REVIEW-APPLIED.md` (lượt 3 + Owner lần 4), `DECISIONS.md` "Owner chốt lần 4", SPEC 2.3 §3.5 luật thuế,
> §3.6, §4.6, §10.1; PLAN 2.3 Global, Bước 0, B5, B6, I1a, I1b; `NEON-PROMPT-invoice-one-touch.md` (bản trên `docs/specs-2026-12-03` `75e27839b`, đã push); `NEON-PROMPT-no-price-zero.md`;
> code `ai-assist/invoice-reconciliation/reconciliation.policy.ts:25-80`, `requests-invoice-reconciliation.types.ts:3-21`; `origin/fix/seed-v5-no-tax` (vẫn `d758d8888`).

### Kết luận lượt 4

**Phần (a) giao được ngay**, kèm hai dòng chỉnh trong prompt/PLAN (R4-I1). Không còn Critical. R3-I1…I5 và R3-M1…M9 đã đóng đúng (R3-I4 hết đối tượng do Owner giữ
`@saoviet.example`). Còn 1 Important về thứ tự (R4-I1) và 1 Important nhỏ về job bù ngày (R4-I2); phần còn lại Minor, sửa chữ khi tiện.

### 1. Đóng lượt 3

| Finding | Đóng? | Ghi chú |
| ------- | ----- | ------- |
| R3-I1 | Đóng | §3.6(4) chọn **mọi nguồn**, bản ghi hóa đơn lưu `source`; seed `MANUAL` 10 ngày **trước hôm nay** |
| R3-I2 | Đóng | `FX_CARD_FEE_BP` `int 0..500`, công thức `/10000` (xem R4-M3 về đơn vị thân nộp) |
| R3-I3 | Đóng | allowlist bắt buộc khi `SMTP_HOST` không cục bộ, mọi `NODE_ENV`; test env có ca `smtp.resend.com` + `development` (xem R4-M1 về danh sách host) |
| R3-I4 | Hết đối tượng | Owner lần 4 giữ `@saoviet.example`, bỏ S3 |
| R3-I5 | Đóng | §3.5: thuế đọc được **luôn** `nonDeductibleTax`, không đọc `taxProfileOf`, `classifyTaxes(lines)` không nhận hồ sơ, test 4 ca; QĐ-INV2 đúng. Chữ cũ còn sót: R4-M2 |
| R3 §1 | Đóng | `date` VCB đã kiểm (20/11, 02/11); bù tối đa 10 ngày lúc khởi động. Xem R4-I2 |
| R3-M1…M9 | Đóng | khuôn `setTimeout` + retry trong tiến trình; hai host, `redirect: 'error'`, đọc luồng 64 KiB; `M/d/yyyy h:mm:ss tt`; trung vị 5 dòng/30 ngày + `FETCH_REJECTED_REPEATEDLY`; ghi theo tổ chức + mốc 5 phút từ Audit; §12; 17 mẫu; S1 bỏ phụ thuộc I1b; B5 7 h |

### 2. Luật thuế mới — có mâu thuẫn chỗ khác không?

- **Phiếu đối chiếu F5:** không mâu thuẫn. Cột _Tệp ghi_ của hai ô thuế luôn `null` (`fileColumns` không có thuế, `reconciliation.policy.ts:30-40`), cột _Đã duyệt_ thuế cũng `null` (`:58-60`)
  ⟹ F5 chỉ hiện số IT nộp, không có cờ lệch thuế; luật "luôn không khấu trừ" không tạo cờ giả. `net` của tệp chỉ lấy ô `VERIFIED` (`verified(...)`) ⟹ ô `CHECK` giữ value của B2 không lọt vào F5.
- **PR #132 với `NO_PRICE` / `NOT_APPLICABLE` (`NEON-PROMPT-no-price-zero.md`):** chỉ đổi khối hiển thị `costEstimate`/`cost`/`taxEstimate` của 12 operation; B6 không đọc các khối này
  (đọc `vendorOfTarget`, `isNumberOpen`, `earliestDuePeriod`, tỷ giá) ⟹ không va chạm. Hệ quả cần ghi: Request `NO_PRICE` duyệt với ước tính 0 ⟹ hóa đơn một chạm luôn "vượt" về hiển thị — đúng
  luật cũ (`OVER_APPROVED` so số đã duyệt), không đổi.
- **Đoạn "Khoảng lệch duyệt ↔ hóa đơn"** (§3.5): nay lệch áp cho **mọi** nhà cung cấp, kể cả nhà cung cấp **đã khai** GTGT khấu trừ (lúc duyệt ước tính loại phần khấu trừ khỏi chi phí, hóa đơn
  lại ghi toàn bộ thuế vào không khấu trừ). Chữ hiện chỉ nói "nhà cung cấp chưa khai hồ sơ" ⟹ R4-M2.

### 3. Important

#### R4-I1 — PLAN Bước 0/Global còn chặn cả nhánh BE chờ PR #132, mâu thuẫn prompt (a); và B6 không còn cần PR #132

- **Vị trí:** PLAN Global `:19` ("`feat/invoice-one-touch` từ `origin/dev` **sau khi** PR #132 merge"), Bước 0 `:55` ("Xác nhận PR #132 đã merge"), B6 `:121` (Deps PR #132); SPEC `:12`
  cùng ý. Prompt (a) `:36` tạo nhánh từ `origin/dev` **ngay** và bảo Neon đọc PLAN Global + Bước 0.
- **Hệ quả:** Neon làm đúng PLAN sẽ **dừng ở Bước 0** (PR #132 chưa merge — `origin/fix/seed-v5-no-tax` vẫn `d758d8888`). Ngoài ra, từ Owner lần 4, B6 **không** đọc `taxProfileOf` nữa ⟹ lý do
  duy nhất để B6 chờ PR #132 đã mất; giữ cổng chỉ làm B6 trễ theo lịch FE/Mobile của PR #132.
- **Sửa:** PLAN Global/Bước 0 + SPEC `:12`: nhánh từ `origin/dev` hiện tại; rebase khi PR #132 merge (xung đột chỉ ở seed/finance, không ở tệp của gói). Bỏ "PR #132 đã merge" khỏi Deps B6 ⟹
  chuyển **B6 vào phần (a)** (sau B4, B5). Nếu điều phối muốn giữ cổng vì lý do khác, ghi lý do vào PLAN; prompt (a) thêm câu "Bước 0 của PLAN về PR #132 **không** áp cho phần (a)".

#### R4-I2 — Bù ngày: ngày nghỉ/cuối tuần làm lượt bù hỏng lặp lại ở mỗi lần khởi động; ngày lỡ giữa hai lần khởi động không được bù

- **Vị trí:** SPEC §3.6(1) "Bù ngày lúc khởi động" + §3.6(2) "ngày nguồn phải **đúng ngày đã hỏi** (bù)… khác ⟹ bỏ cả lượt".
- **Kích hoạt (_hiện hành_):** cửa sổ 10 ngày luôn chứa thứ Bảy/Chủ nhật/ngày lễ. **Chưa xác minh** VCB trả gì cho ngày không niêm yết: nếu trả `Date` = ngày làm việc trước ⟹ "khác ngày hỏi" ⟹ bỏ ⟹ ngày đó
  **mãi thiếu** ⟹ mỗi lần worker khởi động lại hỏi lại các ngày đó (≥ 5 phút/request ⟹ tới ~50 phút gọi lặp, Audit `FETCH_REJECTED` nhiễu, có thể kích `FETCH_REJECTED_REPEATEDLY` giả).
  Hiệu quả tiền: không sai (luật chọn lấy ngày gần nhất ≤ 7 ngày), chỉ tốn request và nhiễu Audit. Ngoài ra lượt hằng ngày hỏng hết 5 lần thử thì ngày đó chỉ được bù khi worker **khởi động lại**.
- **Sửa:** bỏ qua thứ Bảy/Chủ nhật và ngày nghỉ của lịch (`getNonWorkingDates`) khi chọn ngày bù; nguồn trả `Date` < ngày hỏi (≤ 3 ngày) ⟹ coi là "không niêm yết", không Audit lỗi, không hỏi lại trong
  lượt khởi động sau (đánh dấu bằng Audit `EXCHANGE_RATE.NOT_PUBLISHED` với `rateDate`, đọc lại cùng chỗ với mốc 5 phút). Lượt 17:00 hằng ngày cũng chạy phần bù (không chỉ lúc khởi động).
  Thêm 2 ca test: ngày Chủ nhật; nguồn trả ngày trước ngày hỏi.

### 4. Minor

| # | Vị trí | Vấn đề ⟹ sửa |
| - | ------ | ------------ |
| R4-M1 | §4.6, PLAN I1a — host cục bộ `localhost`, `127.0.0.1`, `::1`, `mailpit` | So **sau chuẩn hóa** (chữ thường, bỏ dấu chấm cuối, bỏ `[...]` của IPv6) — biến thể không có trong danh sách (`127.0.0.2`, `host.docker.internal`) thì **bị đòi** allowlist (fail-closed, đúng). Chỗ lách duy nhất: host cục bộ là **relay chuyển tiếp ra ngoài** (postfix smarthost, tunnel tới Resend) ở môi trường không phải production. Thêm điều kiện: có `SMTP_USER`/`SMTP_PASSWORD` ⟹ cũng bắt buộc allowlist. Production vẫn bắt buộc bất kể host (test `:593` đã có) |
| R4-M2 | SPEC §3.1 hàng thuế `:95` ("phân loại theo hồ sơ thuế, chưa khai ⟹ không khấu trừ (Q-1 = A)"), §3.5 `:173` ("hồ sơ thuế/tỷ giá mới nhập"), đoạn khoảng lệch `:251`; OPEN-QUESTIONS Q-1 `:7` ("Finance khai hồ sơ là hết lệch" ý cũ) | Chữ cũ trước Owner lần 4 — sửa cho khớp "luôn không khấu trừ, mọi nhà cung cấp" để Neon không cài lại bước hồ sơ |
| R4-M3 | §3.6(6) `exchange.cardFeePercent` `0..5` vs tham số `FX_CARD_FEE_BP` `0..500` | Hai đơn vị cho một đại lượng ⟹ dễ lệch ×100. Thân nộp dùng `cardFeeBp` int `0..500`; cột `card_fee_percent numeric(5,2)` đổi `card_fee_bp smallint` |
| R4-M4 | §4.6 hàng "Biến môi trường" `:504` | Còn `EXCHANGE_RATE_SOURCE_URL` — §3.6(1) đã đổi thành `EXCHANGE_RATE_JSON_URL` + `EXCHANGE_RATE_XML_URL` |
| R4-M5 | §3.6(1) mốc 5 phút | Mốc phải tính **mọi** lần gọi ra ngoài (`FETCHED`, `FETCH_FAILED`, `FETCH_REJECTED`, `NOT_PUBLISHED`), không chỉ `FETCHED/FETCH_FAILED` — lượt bị từ chối vẫn là một request |

### 5. Prompt `NEON-PROMPT-invoice-one-touch.md` phần (a)

Giao được: đủ đường đọc (worktree hoặc nhánh `origin/docs/specs-2026-12-03`, đã có trên remote), cổng AI, danh sách task, luật cứng, CI bốn lượt, báo cáo. Thêm trước khi dán:
(1) câu bỏ qua Bước 0 về PR #132 (R4-I1) — và nếu đồng ý, đưa **B6** vào (a); (2) B5 ghi R4-I2 (bỏ ngày nghỉ khi bù, `NOT_PUBLISHED`); (3) B10 dùng `cardFeeBp` (R4-M3);
(4) I1a thêm điều kiện `SMTP_USER` (R4-M1). Các mục (2)–(4) cũng có thể để Neon tự áp nếu SPEC được sửa trước khi Neon tới B5/B10/I1a.

### 6. Chưa xác minh

Phản hồi của API VCB cho ngày cuối tuần/ngày lễ (R4-I2). Không chạy test.
