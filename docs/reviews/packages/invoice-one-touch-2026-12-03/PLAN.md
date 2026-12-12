# PLAN 2.4 — gói "Hóa đơn một chạm + Finance ký có cam kết (OTP email) + nhắc Finance"

> **For agentic workers:** REQUIRED SUB-SKILL: `superpowers:subagent-driven-development` (khuyến nghị) hoặc `superpowers:executing-plans`. Bước dùng `- [ ]`.
> **Skill khi viết:** `superpowers:writing-plans`, `agent-skills:planning-and-task-breakdown`, `agent-skills:spec-driven-development`, `superpowers:verification-before-completion`.
> **Người code** (Neon, theo `coordinator/2026-12-03/DECISIONS.md:3-6`) đọc thêm `superpowers:test-driven-development`, `agent-skills:incremental-implementation`; migration `/create-migration`;
> kiểm nhanh `be-quick-check`; cuối lane **một** reviewer Opus + `agent-skills:security-and-hardening` cho B7–B9 (OTP, tiền) và I1 (thư).

**Goal:** IT nộp hóa đơn chỉ bằng kiểm + bấm Nộp (kể cả ngoại tệ, nhiều dạng dòng); Finance ký có câu cam kết + OTP email thật, bản ghi bất biến, biên nhận; nhắc Finance quá hạn.

**Architecture:** AI `inv-prompt-v3` + `inv-schema-v2` (dòng thuế, số âm, gộp G5). BE phân loại dòng ⟹ dạng hóa đơn ⟹ `prefill` tính lúc đọc; quy đổi bằng bảng `exchange_rates` có sẵn;
ký trong **một giao dịch** khóa hóa đơn ⟹ khóa mã; ba bảng chỉ ghi thêm; thư qua outbox có sẵn + SMTP thật + lọc miền người nhận.

**Tech Stack:** NestJS, Prisma, PostgreSQL, zod; FastAPI, Pydantic, llama.cpp grammar; nodemailer outbox; Brevo SMTP (VPS), Mailpit (local).

**Spec:** [`SPEC.md`](SPEC.md) 2.0. **Review:** [`REVIEW-opus.md`](REVIEW-opus.md), [`REVIEW-APPLIED.md`](REVIEW-APPLIED.md). **Câu hỏi:** [`OPEN-QUESTIONS.md`](OPEN-QUESTIONS.md) 2.0.

## Global Constraints

- BE: `feat/invoice-one-touch` từ `origin/dev` **hiện tại** (PR #132 đã merge vào `dev` 02/12 09:24Z — R4-I1). AI: `feat/inv-prompt-v3` từ `main` **sau khi `fix/ocr-deskew` merge**.
  Push nhánh lane được; **không** push `dev`/`main`; **không** `modal deploy` trước CK-AI.
- Commit: `feat(invoice): … (inv Bn)` · `feat(seed): … (inv Sn)` · `chore(infra): … (inv I1)` · AI `feat(invoice): … (inv AIn)`.
- **LUẬT CỨNG:** không đổi nghiệp vụ ngoài SPEC (lệch ⟹ `D-n cần Owner` trong `NOTES.md`); refactor giữ mọi kiểm tra cũ của ký (khóa hàng, `NOT_SUBMITTED`, `SAME_PERSON`,
  `selfBeneficiary`, bản chụp F5, `settle`, `tell`) và liệt kê trong commit; spec cạnh file, test lỗi assert `error.code`; **không commit đỏ** (đổi hợp đồng và chuyển test cùng commit).
- Kiểm local: `pnpm typecheck` · `pnpm exec eslint <file>` · `pnpm arch:check` · `pnpm rules:check` · `pnpm test:gates` · `pnpm jest <spec>`. Integration/http/flow chỉ CI
  (`gh workflow run ci.yml --ref feat/invoice-one-touch`). AI: `uv run pytest -q --basetemp=./.pytest_temp`, `ruff check`, `ruff format --check`.
- Khóa mới trong JSON bản đọc luôn tùy chọn. Mã OTP thô không vào DB/log/Audit/response. Không bao giờ mặc định VND khi không đọc được tiền tệ.
- Migration `20261221000000_invoice_signing_records` > migration cuối của `dev` lúc rebase; không `GRANT`.

## Review Focus

1. 10 lần nhập mã sai song song không vượt 5 lần, không 500 (B9).
2. Mã đúng mà ký lỗi nghiệp vụ ⟹ mã không bị tiêu; hai tab ⟹ mã cũ hết hiệu lực (B9).
3. Tiền tệ không đọc được ⟹ không thành VND; ngoại tệ không tỷ giá ⟹ ô VND trống (B5, B6).
4. Proration/credit/giảm giá/usage không bị cộng vào số lượng (B4).
5. Bản đọc cũ (JSON v1 từ seed v5b) vẫn ra `result` + `prefill` với thuế `CHECK LEGACY_READING` (B2, B6).

## Đồ thị phụ thuộc

```text
LANE BE                                                            LANE AI                  INFRA/SEED            DOCS
B0 ─┬─ B1 ─ B2 ─┬─ B4 ─┐                                            AI1 ─ AI2 ─ AI3 ─ AI4*   I1a (sau B0), I1b            D1, D2 (sau CK-FINAL)
    ├─ B3 ──────┘      ├─ B6 ── CK-A                                (*deploy sau CK-AI)       S1 (sau B10, B12, B6)
    ├─ B5 (tỷ giá) ────┘                                                                      S2 (sau B4)
    ├─ B7 ─ B8 ─ B9 ─ B10 ── CK-B
    └─ B11 ─ B12 ── CK-C
CK-A + CK-B + CK-C + I1a + I1b + S1 ── B13 ── CK-FINAL
```

- **CK-A:** B1–B6 xanh unit + một lượt CI; `openapi.json` có `prefill`, `exchange`, tỷ giá. **CK-B:** B7–B10 + CI (mọi spec ký qua helper). **CK-C:** B11–B12 + CI.
- **CK-AI:** B1 đã merge + deploy **và** báo cáo eval AI3 đạt ngưỡng SPEC §3.2.3 ⟹ Owner `modal deploy`. **CK-FINAL:** mọi job `ci.yml` xanh, seed xanh trên DB Docker tạm,
  thư thật kiểm trên VPS (I1), review Opus không còn Critical/Important.

## Bước 0

- [ ] `git fetch && git switch -c feat/invoice-one-touch origin/dev` (đã gồm PR #132); ghi sha + `ls prisma/migrations | tail -3` vào `NOTES.md`.
- [ ] `pnpm install --frozen-lockfile && pnpm typecheck` xanh trước khi sửa.
- [ ] AI: xác nhận `fix/ocr-deskew` đã merge, `main` còn `inv-prompt-v1`; `git switch -c feat/inv-prompt-v3 main`; pytest xanh.

---

## LANE BE (13 task, ~44 giờ)

### B1 — Hợp đồng `inv-schema-v1|v2` ở BE, giả lập v2, fixture ba thư mục (S, 2 h) — SPEC §3.2.4, §3.3(7)

**Files:** `src/modules/ai-assist/ai-service/ai-contract-v2.types.ts:156-184` (+ spec `:17-46`), `ai-service-simulated.policy.ts:76-101`, `src/core/simulated-invoice-marker.ts` (mang `taxLines`, dòng âm),
`test/fixtures/ai-contract-v2/invoice.response.ok.v2.json` + `MANIFEST.sha256`, `docs/reviews/redesign/w5-ai-2026-11-29/contract-v2/` (cùng tệp + manifest).
**Produces:** schema hợp hai nhánh theo `schemaVersion` (v2 bắt buộc `taxLines` ≤ 3).

- [ ] Đỏ: v2 có 3 dòng thuế parse; 4 ⟹ lỗi; v2 thiếu `taxLines` ⟹ lỗi; v1 có `taxLines` ⟹ lỗi; v1 thường parse; số tệp fixture đếm **theo thư mục**; golden v2 trong `it.each`.
- [ ] Cài ⟹ `pnpm jest src/modules/ai-assist/ai-service` xanh; typecheck. Commit `feat(invoice): accept inv-schema-v2 (inv B1)`.

### B2 — Ô có lý do, giữ giá trị, số âm, ô thuế, kiểm thuế có dung sai (M, 2.5 h) — SPEC §3.3

**Files:** `invoice-reading/invoice-span.policy.ts` (+ spec).
**Produces:** `fieldSchema.reason?`, `fields.taxTotal?`, `taxLines?`, `checks` ≤ 6 (`TAX_TOTAL_MISMATCH`, `TAX_RATE_MISMATCH`).

- [ ] Đỏ: các ca SPEC §10.1 dòng 1 (gồm `'-12.00'`, `'(12.00)'` ⟹ `-12.00`; **VND `'-30.000'`, `'(30.000)'` ⟹ `-30000` qua nhánh `:154-155`** (R2-I6); `TAX_RATE_MISMATCH` lệch 1 đồng × 2 dòng ⟹ không cờ, lệch 3.000 ⟹ cờ; JSON cũ parse).
- [ ] Cài ⟹ `pnpm jest src/modules/ai-assist` xanh (F5 không đỏ). Commit `(inv B2)`.
      **Deps:** B1.

### B3 — Đích khi đọc + gợi ý dòng (S, 1.5 h) — SPEC §3.4

**Files:** `invoice-reading.dto.ts:8-14`, `invoice-reading.service.ts:37-101`, `invoice-reading.types.ts:31-47`, `invoice-reading-run.service.ts:201-202,289-311`, `requests/public/requests-purchase-invoice-read.api.ts` (`targetExists`).
**Produces:** `targetOf(row)`; body `requestId?`/`licenseLotId?` (chỉ ràng hai khóa mới).

- [ ] Đỏ: `kind REQUEST` + `licenseLotId` ⟹ 422; `subscriptionId` với `kind REQUEST` vẫn nhận (M4); id không thuộc tổ chức ⟹ đích vắng; gợi ý "chứa tên"; hai dòng gói trỏ một dòng ⟹ bỏ.
- [ ] Cài ⟹ xanh. Commit `(inv B3)`. **Deps:** B0.

### B4 — Loại dòng + dạng hóa đơn + bộ mẫu chung (M, 5 h) — SPEC §3.7.2, §3.7.3

**Files:** create `test/fixtures/invoice-samples/` (văn bản EV-01…EV-17 — EV-15…17 mẫu dựng `constructed: true` — + **đáp án JSON** từng mẫu — nguồn chung cho B6, S2, AI3; R2-M5, R2-M8), `invoice-reading/prefill/invoice-layout.policy.ts` (+ spec, so khớp **từ nguyên vẹn, giữ dấu** — R2-C1), `prefill/invoice-prefill.types.ts`.
**Produces:** `classifyLine(line, cycleMonths|null): LineKind`; `layoutOf(lines, target, suggestions): { layout: InvoiceLayout[]; quantity?: number; unitPrice?: {amount; currency}; reasons; warnings }`.

- [ ] Đỏ R2-C1: "Phí thuê bao Microsoft 365", "Khoản phí dịch vụ", "Microsoft 365 (từ ngày 01/12 đến ngày 31/12)", "Monthly plan (30 days)" ⟹ `PLAN`; "Thuế GTGT 10%" có `amount = taxTotal` ⟹ `TAX`; "Tax" không thỏa số học ⟹ không chuyển; "Storage 5 GB" ⟹ `USAGE`, "GBP plan" ⟹ không. R2-I5: rebill kỳ trước ⟹ `ADJUSTMENT`; đích `REQUEST` hai dòng khớp ⟹ trống `MIXED_LINES`; `SEAT_PURCHASE_LIKELY` chỉ với `SUBSCRIPTION`.
- [ ] Đỏ: một ca mỗi dạng D0–D8 theo EV-01…EV-17 (giá trị cụ thể trong spec), EV-06 tổ hợp, EV-05 ⟹ `SEAT_PURCHASE_LIKELY`, dòng thuế lạc trong `lines` ⟹ `TAX`.
- [ ] Cài ⟹ xanh. Commit `(inv B4)`. **Deps:** B2, B3.

### B5 — Tỷ giá VCB: job trong tiến trình + bù 10 ngày, migration enum, route đọc, quy đổi + phí thẻ (M, 7 h) — SPEC §3.6

**Files:** `prisma/migrations/20261221000100_exchange_rate_source_vcb/migration.sql` (chỉ `ALTER TYPE "ExchangeRateSource" ADD VALUE 'VCB'`), `prisma/models/finance.prisma:1-3`;
`src/modules/finance/finance.module.ts:11-14`; create `finance/exchange-rate/{exchange-rate.repo,exchange-rate-sync.service,vcb-json.parser,vcb-xml.parser,bounded-fetch,exchange-rates.controller,exchange-rate.dto}.ts` (+ spec);
`finance/public/finance.api.ts` (`rateOn(currency, onOrBefore, lookbackDays=7)` — **mọi nguồn**, trả kèm `source`; `recordRates(rows, source)` dùng chung cho job và seed);
create `src/worker/exchange-rate-sync.timer.ts` (khuôn **thật** `nightly-maintenance.timer.ts`: `setTimeout` trong tiến trình, không BullMQ — R3-M1), `worker.module.ts`;
`env-schema.ts` (`EXCHANGE_RATE_SYNC_ENABLED`, `EXCHANGE_RATE_JSON_URL`, `EXCHANGE_RATE_XML_URL`, + spec); `parameter-definitions.policy.ts` (**`FX_CARD_FEE_BP`** `int 0..500`, nhóm `BUDGET`, Finance, mặc định 0 — R3-I2);
create `invoice-reading/prefill/invoice-fx.policy.ts` (+ spec); Audit catalog `EXCHANGE_RATE.FETCHED/FETCH_REJECTED/FETCH_REJECTED_REPEATEDLY/FETCH_FAILED/NOT_PUBLISHED`;
integration `test/integration/finance/exchange-rate-sync.integration-spec.ts` (nguồn giả qua HTTP server cục bộ, **không** gọi VCB thật).
**Produces:** `parseVcbJson(body): VcbRate[]`, `parseVcbXml(body): VcbRate[]` (`DateTime` `M/d/yyyy h:mm:ss tt`), `boundedFetch(url, { maxBytes: 65536, timeoutMs: 10000 })` (`redirect: 'error'`, đọc luồng),
`convertToVnd(amountOriginal, rate, minorUnit, cardFeeBp): string`; `exchangeRateList` (chỉ đọc). **Không** có route ghi.

- [ ] Đỏ: các ca `exchange-rate-sync.service.spec.ts` và `invoice-fx.policy.spec.ts` ở SPEC §10.1 (gồm phần "Thêm (R3)": chuyển hướng, luồng 64 KiB, ngày XML, trung vị ±20 %, bù 10 ngày cách ≥ 5 phút,
      khởi động lại không gọi dày, **R4-I2** ngày Chủ nhật/ngày nghỉ không hỏi, nguồn trả ngày sớm hơn ⟹ `NOT_PUBLISHED` không hỏi lại, lượt 17:00 cũng bù, mốc 5 phút tính mọi lần gọi (R4-M5), chọn tỷ giá lấy được dòng `MANUAL`, phí thẻ 250 bp).
- [ ] Integration (CI): job ghi `VCB`; bù ngày thiếu; nguồn lỗi hết lượt thử lại ⟹ `FETCH_FAILED`, không ném ra ngoài; `exchangeRateList` cho `FINANCE`, `IT_ADMIN`; vai khác 403.
- [ ] Cài ⟹ xanh; `pnpm openapi:export`. Commit `(inv B5)`. **Deps:** B0.

### B6 — `prefill` trong `purchaseInvoiceReadingGet` (M, 5 h) — SPEC §3.5, §3.6

**Files:** create `prefill/invoice-prefill.policy.ts`, `invoice-tax-classification.policy.ts`, `invoice-prefill.service.ts` (+ spec); `invoice-reading.service.ts:103-124`, `invoice-reading.dto.ts:24-37`,
`ai-assist.module.ts`, `requests-purchase-invoice-read.api.ts` (`vendorOfTarget`, `isNumberOpen`, `earliestDuePeriod(target)`), integration `invoice-reading.integration-spec.ts`.

- [ ] Đỏ: R2-I6 `subtotal` ≤ 0 ⟹ `missing`, `CREDIT_NOTE`; R2-C1 lệch có dòng chuyển sang thuế ⟹ dùng `taxTotal`; ca C2 (3), I5 (2), I8 (1), Q-9 C (2), "giá gồm thuế", luật thuế: mọi thuế đọc được ⟹ không khấu trừ, không gọi hồ sơ (R3-I5), map kiểm ⟹ ô `CHECK`; integration: EV-01 giả lập ⟹ preview 200; JSON v1 lấy từ seed ⟹ có `prefill`.
- [ ] Cài; `pnpm arch:check`; `pnpm openapi:export`. Commit `(inv B6)`. **Deps:** B4, B5. Không còn cổng PR #132 (đã merge) hay câu hỏi Owner.

### Checkpoint CK-A.

### B7 — Migration ba bảng + ma trận vai (M, 2.5 h) — SPEC §6

**Files:** `prisma/migrations/20261221000000_invoice_signing_records/migration.sql`, `prisma/models/requests.prisma`, `database-role-judgement.ts` (+ spec), integration `purchase-invoice-signing-schema.integration-spec.ts`.

- [ ] Đỏ ma trận; migration (trigger mã cho phép tổ hợp `attempts 4→5 + locked_at` — M3); integration: append-only, CHECK hình, `actor_role`, `verified_email`, bản ghi tỷ giá (`RATE_TABLE` thiếu FK ⟹ 23514, `VND` ⟹ 23514).
- [ ] `pnpm prisma:validate && pnpm prisma:generate && pnpm typecheck`. Commit `(inv B7)`. **Deps:** B0.

### B8 — Câu cam kết, mã OTP, route gửi mã, thư mã, helper test (M, 3 h) — SPEC §4.2–§4.4, §4.6

**Files:** create `purchase-invoice/signing/{signing-statement.policy,signing-code.policy,purchase-invoice-signing.repo,purchase-invoice-signing.service}.ts` (+ spec); `purchase-invoice-decisions.controller.ts`,
`purchase-invoice.errors.ts`, `purchase-invoice.http-errors.ts`, `notifications/public/notifications.types.ts:1-2`, `notifications/email/email-templates.mapper.ts` (+ spec), Audit catalog;
create `test/support/purchase-invoice-signing.ts` (`signPurchaseInvoice(h, id, account)`: gửi mã ⟹ đọc outbox theo `email_outbox_id` ⟹ giải mã ⟹ ký — dùng được ngay khi B9 bật body);
`test/support/openapi-example-route-codes-requests.ts:360-373`, `openapi-example-messages-purchase-invoice.ts:18-25`, `api-coverage-manifest-purchase.ts`.

- [ ] Đỏ: hash vector; `maskEmail`; gửi mã **trong giao dịch khóa hóa đơn**: `SAME_PERSON` không ghi outbox; 60 giây ⟹ 429 `retryAfterSeconds`; 6 mã/giờ ⟹ 429; mã cũ `superseded`; `sent_to` lưu;
      integration: **hai lần gửi song song ⟹ 201 + 429, một mã mở** (I3); Audit không chứa mã.
- [ ] Cài ⟹ xanh. Commit `(inv B8)`. **Deps:** B7.

### B9 — Ký có body trong một giao dịch + bản ghi + biên nhận + chuyển 12 file test (M, 5 h) — SPEC §4.4–§4.7, review C1, I11, I12

**Files:** `confirmation/purchase-invoice-confirmation.service.ts:47-114,210-229` (+ spec), `purchase-invoice-decision.dto.ts`, `purchase-invoice-decisions.controller.ts:80-86`, `purchase-invoice.repo.ts`,
`email-templates.mapper.ts` (biên nhận); **cùng commit** chuyển sang helper: `test/flows/purchase-invoice.flow-spec.ts`, `test/http/requests/purchase-invoice-confirmation.http-spec.ts`,
`test/http/requests/purchase-invoices.http-spec.ts`, `test/integration/ai-assist/invoice-reconciliation.integration-spec.ts`, `test/integration/licensing/realised-saving-on-invoice.integration-spec.ts`,
`test/integration/requests/{invoice-discrepancy,lot-invoice-withdrawal-race,purchase-invoice-decision,purchase-invoice-pool-variance,purchase-invoice-responsible}.integration-spec.ts`,
`test/integration/usage/vendor-account-review.integration-spec.ts`, `test/integration/_serial/database-runtime-role-invoice-write.integration-spec.ts`; create `purchase-invoice-signing.integration-spec.ts`.
**Produces:** `confirm(actor, id, body, reconciliation)` theo giả mã SPEC §4.4 (kết quả `REFUSE | WRONG | SIGNED`, ném sau commit).

- [ ] Đỏ (unit): thứ tự lỗi đủ 7 mã; `STATEMENT_OUTDATED` khi mã phát v1, `CURRENT` v2; lần sai ghi trong **cùng** giao dịch rồi commit; lần 5 ⟹ `LOCKED`; `NO_PLACE` ⟹ mã còn; bản ghi có câu theo
      `challenge.statement_version`, `verified_email`; 2 biên nhận / 1 khi trùng; trả lại ⟹ bản ghi `RETURNED`.
- [ ] Integration: **10 lần sai song song** ⟹ 5 kết quả `INVALID`/`LOCKED`, còn lại `LOCKED`, không 500, `attempts = 5`; đua hai lần ký đúng mã ⟹ 201 + 409.
- [ ] `grep -rn "/confirmation" test/ | grep -i invoice` ⟹ chỉ còn ca 403/422 gọi thẳng. Commit `(inv B9)` (liệt kê kiểm tra cũ giữ). **Deps:** B8.

### B10 — Khối `confirmation`/`returned`/`exchange` + `exchange` ở nộp (M, 2.5 h) — SPEC §3.6(4–5), §4.4

**Files:** `purchase-invoice.dto.ts:72-191`, `purchase-invoice.mapper.ts`, `purchase-invoice-query.service.ts:70-84`, `purchase-invoice-submission.service.ts:85-130` (ghi bản ghi tỷ giá cùng giao dịch),
`purchase-invoice.errors.ts` (`EXCHANGE_CURRENCY_MISMATCH`).

- [ ] Thân `exchange` có `netOriginal { amount }` (parse theo `minorUnit`), `cardFeeBp` (`int 0..500`, R4-M3); bản ghi tỷ giá ghi `net_original_minor`, `card_fee_bp`, `exchange_rate_id` **tra từ bảng** (R2-I3).
- [ ] Thứ tự kiểm (SPEC §3.6(4)): DTO ⟹ link/plan ⟹ `EXCHANGE_CURRENCY_MISMATCH` ⟹ `EXCHANGE_RATE_AFTER_ISSUE` ⟹ `RATE_TABLE` tra bảng + so Decimal ⟹ `EXCHANGE_RATE_NOT_IN_TABLE` ⟹ tiền ⟹ `NUMBER_TAKEN`; ghi vào `@ApiErrorResponses`.
- [ ] Đỏ: `snapshot` true/false; `exchange` VND ⟹ null; `RATE_TABLE` với rate khác số bảng ⟹ 422 `EXCHANGE_RATE_NOT_IN_TABLE`; `rateDate > issuedOn` ⟹ 422 `EXCHANGE_RATE_AFTER_ISSUE`; nộp `exchange.currency ≠ unitPriceOriginal.currency` ⟹ 422; `RATE_TABLE` không có dòng bảng ⟹ 422 `VALIDATION_ERROR` (path `exchange.rateDate`).
- [ ] Cài; `pnpm openapi:export`. Commit `(inv B10)`. **Deps:** B9, B5.

### Checkpoint CK-B.

### B11 — Tham số hạn ký, luật hạn, danh sách + lọc (S, 2 h) — SPEC §5

**Files:** `parameter-definitions.policy.ts` (nhóm `BUDGET`, owner Super Admin) (+ spec, integration tham số), create `confirm-due/purchase-invoice-confirm-due.policy.ts` (+ spec),
`purchase-invoice.dto.ts:117-160` (`z.enum(['true','false'])`), `purchase-invoice.repo.ts:420-440`, `purchase-invoice-query.service.ts:31-59`, `purchase-invoice.mapper.ts:18-41`.

- [ ] Đỏ: ví dụ §5; nộp 23:30 / 00:30 giờ VN (M15); cửa sổ ngày nghỉ `2N + 30` (M8); `confirmOverdue=false` nghĩa đúng. Commit `(inv B11)`. **Deps:** B0.

### B12 — Mã thông báo + quét theo giờ (M, 2 h) — SPEC §5, §8

**Files:** `notifications/public/notifications.types.ts:207-219`, `notifications/inbox/inbox.policy.ts:285`, `notifications/inbox/notification-text/notification-texts-licensing.types.ts`,
`notifications/inbox/notification-text/notification-text.table.spec.ts`; create `confirm-due/purchase-invoice-confirm-overdue.{service,job}.ts` (+ spec), `requests.module.ts`; integration
`purchase-invoice-confirm-overdue.integration-spec.ts` (`submitted_at` đặt lúc **chèn**; tham số 5 ⟹ 1 ⟹ lượt sau báo).

- [ ] Đỏ: 2 quá hạn ⟹ 2, lặp ⟹ 0; không Finance ⟹ 0, có Finance lượt sau ⟹ 1. Commit `(inv B12)`. **Deps:** B11.

### Checkpoint CK-C.

### B13 — CI đủ + review Opus + nghiệm thu (S, 2 h)

- [ ] Rebase; tên migration; `ci.yml` mọi job xanh (link vào `NOTES.md`); một Opus (+ security); `REVIEW-APPLIED` của lane; đối chiếu SPEC §14 từng dòng có bằng chứng.
      **Deps:** CK-A, CK-B, CK-C, I1a, I1b, S1.

---

## LANE INFRA / SEED (4 task, ~8 giờ)

### I1a — Lọc người nhận + Mailpit local (M, 2.5 h) — SPEC §4.6 — **giao ngay**

**Files:** `src/infrastructure/config/env-schema.ts` (`MAIL_ALLOWED_RECIPIENTS`, `MAIL_ALLOWED_RECIPIENT_DOMAINS`; **`MAIL_ALLOWED_RECIPIENTS` bắt buộc mỗi khi `SMTP_HOST` không thuộc `localhost`/`127.0.0.1`/`::1`/`mailpit`** (so sau chuẩn hóa host; **hoặc khi có `SMTP_USER`/`SMTP_PASSWORD`** — R4-M1; mọi `NODE_ENV` — R3-I3); danh sách miền chỉ cho dev/staging) (+ spec),
`.env.example`, `src/modules/notifications/email/email-dispatcher.service.ts` (+ spec: hủy `CANCELLED RECIPIENT_NOT_ALLOWED` cho miền dành riêng và người nhận ngoài danh sách; so địa chỉ sau
`normalizeEmail`, miền so toàn miền), `compose.yaml` (Mailpit profile `mail`, image ghim phiên bản), `docs/guides/chay-local.md`, `README.md:86-90`, mọi spec env production phải đặt biến mới
(`env-schema.spec.ts`, `env-matrix.spec.ts`, `worker.spec.ts`, `database-administration-credentials.spec.ts`, `test-environment-isolation.spec.ts` — kiểm bằng `grep -rln "SMTP_HOST" src test`).

- [ ] Đỏ dispatcher: `.example` ⟹ hủy; địa chỉ ngoài `MAIL_ALLOWED_RECIPIENTS` cùng miền ⟹ hủy; trong danh sách ⟹ gửi; miền con không khớp; `SMTP_HOST=smtp.resend.com` (kể cả `NODE_ENV=development`) thiếu `MAIL_ALLOWED_RECIPIENTS` ⟹ không khởi động; `SMTP_HOST=localhost`/`mailpit` không user ⟹ không bắt buộc; `SMTP_HOST=LOCALHOST.` ⟹ coi là cục bộ; `127.0.0.2` ⟹ bắt buộc; `localhost` + `SMTP_USER` ⟹ bắt buộc; địa chỉ thật ngoài danh sách ⟹ chặn trước khi gửi. Luật hủy `.example` là **lớp chính** (giữ `@saoviet.example`).
- [ ] Local: Mailpit nhận thư đặt lại mật khẩu khi chạy worker (ghi `NOTES.md`). Commit `chore(infra): recipient allowlist for outgoing mail; Mailpit for local (inv I1a)`. **Deps:** B0.

### I1b — Thư trên VPS qua Resend (S, 0.5 h, Owner) — SPEC §4.6 — **giao được**

- [ ] `docs/guides/containers.md`: VPS **giữ Resend** (`SMTP_HOST=smtp.resend.com`, người gửi `@novaproj.site`, SPF/DKIM đã có), thêm `MAIL_ALLOWED_RECIPIENTS` = hai hộp demo (bắt buộc vì SMTP không phải máy cục bộ; mọi lệnh CLI trên VPS dùng cùng `.env.app` nên đặt trước khi chạy bất kỳ lệnh nào),
      `EXCHANGE_RATE_SYNC_ENABLED`; `api` + `worker` cùng image. Không đổi code gửi.
- [ ] **Owner:** điền `.env.app`; gửi thử đặt lại mật khẩu `NV-FIN1` ⟹ `email_outbox.status = SENT`, thư ở hộp đến; thư tới địa chỉ ngoài danh sách ⟹ `CANCELLED RECIPIENT_NOT_ALLOWED`. **Deps:** I1a.

### S1 — Seed v5b: ký qua mã, tỷ giá, hóa đơn mới, hộp thư demo (M, 4 h) — SPEC §12

**Files:** `src/cli/seed/demo-run.types.ts:29-40` (`readSigningCode`), cài đặt cổng + module CLI nạp `PayloadCipher`/`OUTBOX_PAYLOAD_KEY`, `docs/rules/operational-commands.md`,
`steps/demo-documents.steps.ts:249-270`, `fixture/shared-demo-v5/{documents,finance}.ts` (tỷ giá, `W9-INV-11`, `W9-INV-12`), tham số `SEED_DEMO_FINANCE_EMAIL`, `SEED_DEMO_IT_EMAIL` (hai hộp **khác nhau**, không `+alias` — R2-I1; env seed + `seed.arguments.ts`),
`steps/pdf-builders.ts`, `invoice-reading-kit.ts`, README v5 (kịch bản quá hạn bằng tham số, thư), `test/integration/installation/seed-rerun.integration-spec.ts`.

- [ ] Không lùi `submitted_at` (I4). Seed hai lượt xanh trên DB Docker tạm; lượt 2 `present`, không gửi mã mới. Commit `(inv S1)`. **Deps:** B6, B10, B12 (bỏ I1b — seed chạy trên DB Docker tạm, R3-M8). Tỷ giá seed ghi qua `finance.recordRates(rows, 'MANUAL')` trong tiến trình cho 10 ngày **trước hôm nay** (R3-I1; không gọi mạng; job VCB tắt khi seed). Email: mọi tài khoản giữ `@saoviet.example`, chỉ `NV-FIN1`, `NV-ITA2` đổi qua biến seed.

### S2 — PDF mẫu EV-01…EV-17 (S, 1 h) — SPEC §3.7.3, §12

**Files:** `scripts/dev/invoice-samples.mjs`, `package.json` (`seed:invoice-samples`). Mẫu dùng chung cho test BE (B4/B6) và tải lên demo ở `SIMULATED`.

- [ ] Tải EV-01, EV-05, EV-06 ở `SIMULATED` ⟹ `prefill` đúng dạng (ghi `NOTES.md`). Commit `(inv S2)`. **Deps:** B4.

---

## LANE AI-SERVICE (4 task, ~8 giờ)

### AI1 — Contract + schema `inv-schema-v2` (M, 2 h) — SPEC §3.2.1

**Files:** `src/ai_service/contract_v2.py:31,260-293`, `schema_v2.py:72-99` (`taxLines`, số âm/ngoặc cho tiền dòng/`subtotal`/`total`, `INVOICE_MAX_TOKENS = 1800`), `tests/test_schema_v2.py`,
`tests/test_contract_v2.py`, `tests/test_grammar_contract.py`, `tests/fixtures/contract_v2/invoice.response.ok.v2.json` + `MANIFEST.sha256` (giữ golden v1).

- [ ] Golden `invoice.response.ok.v2.json` **chép nguyên tệp** từ BE B1 (giống từng byte, R2-M6), cập nhật MANIFEST.
- [ ] Đỏ ⟹ xanh; grammar llama.cpp chuyển được pattern mới. Commit `(inv AI1)`.

### AI2 — Prompt `inv-prompt-v3` (gộp G5) (M, 2 h) — SPEC §3.2.2

**Files:** create `prompts/invoice_extraction_v3.py`; `app_v2.py:38,148-157`, `app.py` (import), `tests/test_prompts.py`, `tests/test_invoice_app.py`, `eval/smoke_w5.py` (nhãn).

- [ ] Đỏ: `PROMPT_VERSION == 'inv-prompt-v3'`; prompt có `taxLines`, luật dòng âm, `unitPrice` null khi chỉ có thành tiền, luật G5; hai ví dụ (GTGT 2 dòng + thuế; biên lai tiếng Anh gói + proration + credit âm + tax).
- [ ] Xanh. Commit `(inv AI2)`. **Deps:** AI1.

### AI3 — Bộ eval EV-01…EV-17 + báo cáo (tách số liệu mẫu dựng) (M, 3 h) — SPEC §3.2.3, §3.7.3

**Files:** `tests/invoice_samples.py` (+ 17 mẫu: EV-01…EV-14 + EV-15…17 dựng), `eval/` (lệnh eval hóa đơn), `eval/reports/2026-12-xx-inv-v3.md`.

- [ ] Mẫu + **đáp án JSON** chép từ BE `test/fixtures/invoice-samples/` (B4), chấm tự động theo đáp án.
- [ ] pytest xanh; **Owner** chạy eval trên Modal (v1 vs v3): `VERIFIED` sai = 0, `taxLines` ≥ 90 %, thời gian p50/p90; EV-15…17 Zoom/Canva/Adobe là **mẫu dựng** từ bố cục công khai (Q-11), đáp án `constructed: true`. Không đạt ⟹ dừng, `D-n`.
      **Deps:** AI2.

### AI4 — Deploy (S, 0.5 h)

- [ ] **Chỉ sau CK-AI:** Owner `modal deploy modal_app.py`; ghi rollback: lùi AI về v1 **trước** khi lùi BE về trước B1. **Deps:** AI3, B1 đã deploy.

---

## LANE DOCS (2 task, ~3 giờ)

### D1 — Mô tả API (M, 2 h) — SPEC §11. Sau CK-FINAL; sinh lại reference từ clean clone; ghi "phá vỡ `purchaseInvoiceConfirm`"; hàm quy đổi tỷ giá cho FE.

### D2 — QĐ đề xuất + đánh dấu G5 (S, 1 h) — SPEC §13. `DECISIONS-PROPOSED.md` (QĐ-INV1…INV9); ghi vào `packages/ai-upgrade-2026-12-01/PLAN.md` G5 "gộp vào invoice-one-touch AI2".

---

## Tự rà

| SPEC                         | Task                 |
| ---------------------------- | -------------------- |
| §3.2 AI v3, eval, deploy     | AI1–AI4, B1          |
| §3.3 luật ô                  | B2                   |
| §3.4 đích                    | B3                   |
| §3.5 prefill, thuế           | B6                   |
| §3.6 tỷ giá                  | B5, B6, B10          |
| §3.7 dạng hóa đơn, mẫu       | B4, S2, AI3          |
| §4.2–4.4 OTP, ký             | B8, B9               |
| §4.5–4.7 bản ghi, thư, Audit | B7, B8, B9, I1a, I1b |
| §5, §8 nhắc                  | B11, B12             |
| §6 migration                 | B7                   |
| §11 FE + API                 | D1                   |
| §12 seed                     | S1, S2               |
| §13 QĐ                       | D2                   |
| §14 nghiệm thu               | B13                  |

**Tổng: 23 task** (BE 13, infra/seed 4 — I1a, I1b, S1, S2; AI 4; docs 2), ước **~67 giờ** (BE ~48, infra/seed ~8, AI ~8, docs ~3) — lượt 3: B5 5 ⟹ 7 h (bù ngày, đọc luồng, hai parser), bỏ S3 (−2 h, Owner giữ `@saoviet.example`). Khuyến nghị **subagent-driven** cho BE (B7–B10 đụng tiền/xác thực).
