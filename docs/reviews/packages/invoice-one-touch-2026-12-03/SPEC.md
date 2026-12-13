# SPEC 2.4 — gói "Hóa đơn một chạm + Finance ký có cam kết (OTP email) + nhắc Finance" (invoice-one-touch)

> **Skill Preflight (đã đọc đủ `SKILL.md`):** `superpowers:writing-plans`, `agent-skills:spec-driven-development`, `agent-skills:planning-and-task-breakdown`,
> `superpowers:verification-before-completion` (mọi khẳng định về code có `file:line` đã đọc; điều chưa chạy ghi **chưa xác minh**). Mapping `CLAUDE.md`: hàng
> _Spec/plan cho wave mới_. Chỉ đọc tĩnh: **không sửa code, không commit, không chạy test/DB**.

| Mục             | Giá trị                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thay thế        | SPEC 2.0 (và 1.0). Bảng xử lý review: [`REVIEW-APPLIED.md`](REVIEW-APPLIED.md) (lượt 1: C1, C2, I1–I12, M1–M15; lượt 2: R2-C1, R2-I1…I6, R2-M1…M9)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Quyết định gốc  | Owner 03/12 (giáo viên): **A** nhập hóa đơn một chạm; **B** ký xong hiện thông tin + chữ ký, ký là chịu trách nhiệm; **B+** cam kết đi kèm **email** (OTP + biên nhận); **C** nhắc Finance quá 5 ngày làm việc. Owner chốt 03/12 (`coordinator/2026-12-03/DECISIONS.md:15-20`): **Q-2** hệ thống **tự quy đổi** hóa đơn ngoại tệ sang tiền tệ hệ thống; **Q-3** luật theo **dạng hóa đơn của từng nhà cung cấp**; **Q-7** **SMTP thật** trên VPS, không Mailpit trên VPS; câu còn lại theo khuyến nghị đã qua review. **Owner chốt lần 2 (03/12 chiều, `DECISIONS.md` mục "Owner chốt lần 2")**: tỷ giá **tự lấy từ Vietcombank** bằng job nền, không màn nhập tỷ giá; Q-11 mẫu dựng; Q-12 **giữ Resend**; Q-13 hai hộp thật + allowlist địa chỉ; Q-14 = B; **đổi miền email seed `@saoviet.example` ⟹ `@saoviet.novaproj.site`** |
| Revision đã đọc | BE `specs-1203` = `origin/dev` `2879dc1a5`; BE `origin/fix/seed-v5-no-tax` `d758d8888` (PR #132, **đã merge vào `dev`** 02/12 09:24Z); AI `AI-module-SEP` `main` `cd410a1`, `origin/fix/ocr-deskew` `41e300f`; SPEC `ai-upgrade-2026-12-01` (G5/A3); tài liệu billing công khai của nhà cung cấp (§3.7)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Nhánh           | BE: `feat/invoice-one-touch` từ `origin/dev` **hiện tại** (PR #132 đã merge — R4-I1). AI: `feat/inv-prompt-v3` từ `main` **sau khi** `fix/ocr-deskew` merge (deskew giữ `inv-prompt-v1`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Câu hỏi Owner   | [`OPEN-QUESTIONS.md`](OPEN-QUESTIONS.md) bản 2.3 (Owner chốt lần 4, `coordinator/2026-12-03/DECISIONS.md`: thuế luôn không khấu trừ; **giữ `@saoviet.example`**) — **mọi câu đã chốt** (Q-1…Q-14)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Kế hoạch        | [`PLAN.md`](PLAN.md) 2.0                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Mã QĐ           | Tạm `QĐ-INV1…INV9` (§13); Owner đánh số `QĐ-121+` ở lượt tài liệu cuối                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

---

## 1. Mục tiêu và phạm vi

### 1.1. Mục tiêu (đo bằng §14)

1. **Một chạm (A):** IT tải PDF/ảnh ⟹ BE trả `reading.prefill` = thân `purchaseInvoicePreview/Submit` gợi ý, điền **mọi ô đọc được**, theo **dạng hóa đơn** (§3.7):
   dòng gói, add-on, proration, giảm giá/credit, usage, thuế; hóa đơn ngoại tệ **tự quy đổi sang VND** theo tỷ giá đã ghi (§3.6). Hóa đơn đúng dạng chuẩn ⟹ IT
   **không gõ ô nào**, chỉ kiểm rồi bấm **Nộp**. Hệ thống **không tự nộp**.
2. **Ký có cam kết (B):** Finance bấm _Ký_ ⟹ mã 6 số gửi **email công ty** qua **SMTP thật** ⟹ tick câu cam kết + nhập mã ⟹ `CONFIRMED`; bản ghi **bất biến** (câu nguyên
   văn + phiên bản, người ký, mã NV, vai, thời điểm, **email đã nhận mã**); **email biên nhận**; khối `confirmation` / `returned` trong response.
3. **Nhắc Finance (C):** `SUBMITTED` quá **5 ngày làm việc** ⟹ **một** thông báo `PURCHASE_INVOICE_CONFIRM_OVERDUE`; danh sách có `confirmDueOn`/`confirmOverdue` + bộ lọc.

### 1.2. Ngoài phạm vi (có lý do)

| Mục                                                                         | Lý do                                                                                                                                                               |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tự nộp hóa đơn                                                              | Owner 03/12: vẫn cần IT bấm Nộp (`QĐ-115ai`)                                                                                                                        |
| Lưu **từng dòng** hóa đơn và khớp theo dòng (bảng `purchase_invoice_lines`) | Đổi luật khớp/số kỳ vọng (`R-44`, `QĐ-115p`); luật theo dạng ở §3.7 điền đúng hai ô `quantity`/`unitPriceOriginal` hiện có — Q-3 đã chốt theo dạng, không theo dòng |
| Màn nhập tỷ giá cho Finance                                                 | Owner lần 2: không ai nhập tỷ giá; nhập tay khi thiếu ngày là tùy chọn sau                                                                                          |
| Finance **sửa dòng thuế** lúc ký (`FR-5.13`(3))                             | Lệch có sẵn; Finance trả lại nếu sai                                                                                                                                |
| Chữ ký số/CA                                                                | `QĐ-53a`; OTP email là xác thực người ký                                                                                                                            |
| OTP cho **trả lại**                                                         | Trả lại không ghi tiền (`purchase-invoice-confirmation.service.ts:103-114`)                                                                                         |
| Hạn IT nộp "từ ngày mua" (phần IT của lệch `SBF-19` §4)                     | Lệch khác (`purchase-invoice-missing-periods.policy.ts:5-14`)                                                                                                       |
| Cột _Tệp ghi_ thuế ở phiếu F5                                               | F5 giữ nguyên (`invoice-reconciliation.service.ts:66`)                                                                                                              |
| Mailpit trên VPS                                                            | Owner Q-7: SMTP thật; Mailpit chỉ local (review I9: Mailpit = hộp thư của mọi tài khoản)                                                                            |
| Mobile, XML hóa đơn điện tử, gợi ý `seatPurchaseId` tự động                 | `QĐ-115ai`; mobile không có hóa đơn; bản đọc không biết lần mua (chỉ cảnh báo `SEAT_PURCHASE_LIKELY`, §3.7)                                                         |

### 1.3. Lane

| Lane           | Repo / nhánh                          | Phần SPEC               |
| -------------- | ------------------------------------- | ----------------------- |
| **BE**         | BE `feat/invoice-one-touch`           | §3.3–§3.8, §4–§10, §12  |
| **AI-SERVICE** | `AI-module-SEP` `feat/inv-prompt-v3`  | §3.2 (deploy sau CK-AI) |
| **INFRA**      | BE (compose, env, docs) + VPS (Owner) | §4.6                    |
| **DOCS**       | Docs repo + BE `docs/`                | §11, §13                |

Mọi việc code giao Neon theo prompt (`coordinator/2026-12-03/DECISIONS.md:3-6`).

---

## 2. Giả định (đã kiểm, sửa nếu sai)

| #   | Giả định                                                                                                                                                                                                                                                                                                                                       | Căn cứ                                                                                                                                                                            |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1  | Model chỉ chép đoạn nguyên văn; header có `taxTotal`, `subtotal`, `total`, `sellerName`; dòng có `description/quantity/unitPrice/period/amount`; **không có dòng thuế**; mẫu số **không nhận dấu âm** ⟹ dòng credit/giảm giá không chép được tiền                                                                                              | AI `contract_v2.py:260-283`, `schema_v2.py:72-99`; BE `ai-contract-v2.types.ts:156-173`                                                                                           |
| A2  | BE parse strict; `schemaVersion` là literal `inv-schema-v1`; `promptVersion` là chuỗi tự do (BE **không** kiểm phiên bản prompt)                                                                                                                                                                                                               | `ai-contract-v2.types.ts:125,156,177-184`; `invoice-reading-run.service.ts:50-56,108-110`                                                                                         |
| A3  | Ô `PDF_TEXT` cần kiểm luôn `value = null`; chỉ OCR giữ value; ngày tương lai, `netAmount` lệch tổng mất value; **`taxTotal` không được lưu vào `fields`** (chỉ dùng cho `checksOf`) ⟹ bản đọc cũ không có thuế                                                                                                                                 | `invoice-span.policy.ts:17-19,165-177,220-234,256-261,269-302`                                                                                                                    |
| A4  | `deductibleTax`, `nonDeductibleTax`, `paymentSource` luôn `MANUAL_ONLY`; nhiều dòng ⟹ `quantity`/`unitPriceOriginal` `MANUAL_ONLY`; ngoại tệ ⟹ `netAmount` `MANUAL_ONLY`; tiền tệ không đọc được ⟹ `netAmount` = chính ô `currency` (rỗng)                                                                                                     | `invoice-span.policy.ts:129-139,236-261,289-301`                                                                                                                                  |
| A5  | Kết quả đọc lưu JSON `purchase_invoice_readings.fields`, đọc bằng schema **strict** ⟹ khóa mới phải **tùy chọn**; `fieldsOf` xóa `subscriptionId`, `textSource`                                                                                                                                                                                | `ai-assist.prisma:107-128`; `invoice-reading.types.ts:40-47`; `invoice-reconciliation.service.ts:66`                                                                              |
| A6  | Thân `purchaseInvoiceReadingCreate` chỉ có `documentId`, `kind`, `subscriptionId?` (không ràng theo `kind`); gợi ý dòng chỉ khớp đúng tên gói                                                                                                                                                                                                  | `invoice-reading.dto.ts:8-14`; `invoice-reading.types.ts:31-34`; `invoice-reading-run.service.ts:289-311`                                                                         |
| A7  | Một `PurchaseInvoice` có **một** `quantity` + **một** `unitPriceOriginal` + `netMinor` VND; khớp so `expectedQuantity`/giá gốc; lệch ⟹ ký mở hồ sơ sai lệch cùng giao dịch                                                                                                                                                                     | `requests.prisma:1264-1321`; `purchase-invoice-match.policy.ts:32-45`; `purchase-invoice-confirmation.service.ts:30-31`                                                           |
| A8  | Thuê bao: một dòng một gói (`@@unique([subscriptionId, planId])`), giá tháng riêng                                                                                                                                                                                                                                                             | `catalog.prisma:675-707`                                                                                                                                                          |
| A9  | **Sau PR #132** (`fix/seed-v5-no-tax`): xóa `DEFAULT_TAX_PROFILE`; nhà cung cấp chưa khai ⟹ ước tính thuế `basis 'NO_PROFILE'`, thuế **0**; `taxProfileOf` trả `MISSING` không kèm hồ sơ mặc định; seed v5b không khai hồ sơ nào                                                                                                               | `origin/fix/seed-v5-no-tax:src/modules/finance/public/finance.types.ts:28,58`, `finance.api.ts:92`; `shared-demo-v5/finance.ts:20-22`                                             |
| A10 | **Bảng `exchange_rates` còn nguyên nhưng không dùng** (`QĐ-111an`): `(organization, currency, rateDate)` duy nhất, `rate` = số VND cho 1 đơn vị, `source` enum chỉ `MANUAL`, **bất biến** (trigger), cấm ghi tiền tệ báo cáo (VND)                                                                                                             | `finance.prisma:1-3,30-47`; migration `20261020100000_finance_money_and_exchange_rates/migration.sql:33-73`, `20261020100500_exchange_rates_immutable`; `finance.module.ts:11-14` |
| A11 | Tiền tệ có `minorUnit` (bảng `currencies`), đọc qua `finance.findCurrency`                                                                                                                                                                                                                                                                     | `finance.prisma:6-27`; `purchase-invoice-query.service.ts:74`                                                                                                                     |
| A12 | `purchaseInvoiceConfirm` không có body; ghi `decided*` lên hàng `purchase_invoices`; khóa hàng bằng `invoices.lock`; trigger guard: hóa đơn không đổi cột nói-gì (**kể cả `submitted_at`**) và bất biến sau khi quyết                                                                                                                          | `purchase-invoice-decisions.controller.ts:80-86`; `purchase-invoice.repo.ts:373,387-417`; `20261203000200_w3_license_lots/migration.sql:670-697`                                  |
| A13 | Hạ tầng email có sẵn: outbox mã hóa, worker nodemailer, poll hoặc BullMQ; template union đóng (4 mẫu); `actionTokenHash` khác null ⟹ hỏi `isActionLinkUsable` (hash lạ ⟹ hủy thư); template lạ ⟹ `TEMPLATE_UNKNOWN` vĩnh viễn                                                                                                                  | `notifications.api.ts:29-46`; `notifications.types.ts:1-18`; `email-dispatcher.service.ts:95-120`; `mail-transport.ts:27-58`; `queue-registry.ts:3`                               |
| A14 | SMTP: biến `SMTP_HOST/PORT/USER/PASSWORD/FROM/TLS`, bắt buộc ở production; VPS **đang dùng Resend** (`SMTP_HOST=smtp.resend.com`, người gửi `@novaproj.site`, SPF/DKIM đã có — Owner 03/12); compose local không có SMTP sink; prod compose có `worker` riêng; email demo hiện `@saoviet.example` (`shared-demo-v5/index.ts:30` `emailDomain`) | `.env.example:147-174`; `env-schema.ts:116-132`; `README.md:86-90`; `docker-compose.prod.yml:97-121`; DECISIONS lần 2                                                             |
| A15 | Email đăng nhập đọc qua `findLoginEmailOfEmployee` (đọc ngoài tx); email đăng nhập đi theo email công việc, người sửa hồ sơ nhân sự đổi được                                                                                                                                                                                                   | `identity-access.api.ts:200-205`; `account-login-email-follow.service.ts:30-49`                                                                                                   |
| A16 | Lịch ngày làm việc `addWorkingDays`/`nthWorkingDayFrom`/`subtractWorkingDays`; ngày nghỉ `getNonWorkingDates(from,to)`                                                                                                                                                                                                                         | `working-days.ts:29-56`; `operating-parameters.api.ts:94-95`                                                                                                                      |
| A17 | Mẫu nhắc: `eventKey` + unique `(recipient, eventKey)`; quét theo giờ; tham số trong code; nhóm tham số **không có** `PURCHASE`                                                                                                                                                                                                                 | `seat-purchase-invoice-due.service.ts:15-108`; `notifications.prisma:41-58`; `expiry-reminder.job.ts:5-7`; `parameter-definitions.policy.ts:6-16,327-338`                         |
| A18 | Seed gọi API qua HTTP; cổng `DemoAccountsPort` chạy trong tiến trình (có DB); đồ thị CLI **không nạp** notifications/`PayloadCipher`; thao tác vận hành seed chỉ qua service sở hữu (D-44)                                                                                                                                                     | `demo-api-client.ts:134-137`; `demo-run.types.ts:29-40`; `login-email-change-app-users.service.ts:9-10`; `coordinator/2026-12-02/DECISIONS.md:136`                                |
| A19 | ~12 file test gọi ký không body; gate hợp đồng AI duyệt **hai** thư mục fixture (`test/fixtures/ai-contract-v2`, `docs/reviews/redesign/w5-ai-2026-11-29/contract-v2`) với số tệp chung                                                                                                                                                        | `grep "/confirmation" test/`; `ai-contract-v2.types.spec.ts:17-46`                                                                                                                |
| A20 | AI: `fix/ocr-deskew` (`41e300f`, chưa merge) từng đổi prompt thành `inv-prompt-v2`; điều phối 03/12 **gỡ** thay đổi prompt khỏi nhánh (giữ `inv-prompt-v1`, chỉ deskew). Tên `inv-prompt-v2` đã được SPEC `ai-upgrade-2026-12-01` G5/A3 **giữ chỗ**; G5 **chưa làm** (`main` `cd410a1` còn `inv-prompt-v1`)                                    | `coordinator/2026-12-03/NEON-PROMPT-ocr-deskew.md` (Việc 1); `packages/ai-upgrade-2026-12-01/PLAN.md:129-134`, `SPEC.md:180`; `git log origin/main`                                        |

---

## 3. Phần A — Nhập hóa đơn một chạm

### 3.1. Hiện trạng ⟹ đích

| Ô form                               | Hiện trạng (A3, A4)      | Sau gói (qua `prefill`)                                                                                                             |
| ------------------------------------ | ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| `vendorInvoiceNumber`, `issuedOn`    | chỉ khi `VERIFIED`       | mọi giá trị đọc được; ngày tương lai vẫn điền, tô kiểm                                                                              |
| `servicePeriodMonth`                 | chỉ hóa đơn một dòng     | theo dạng (§3.7); không in kỳ ⟹ **kỳ chưa có hóa đơn sớm nhất của đích**, rồi mới tới tháng `issuedOn` (Q-9 = C)                    |
| `quantity`, `unitPriceOriginal`      | chỉ một dòng             | theo **dạng hóa đơn** (§3.7): chỉ dòng gói/seat; proration, credit, giảm giá, usage không cộng vào số lượng                         |
| `netAmount`                          | chỉ VND, không lệch tổng | VND ⟹ tiền trước thuế của hóa đơn; ngoại tệ ⟹ **quy đổi** theo tỷ giá (§3.6); tiền tệ không đọc được ⟹ **không bao giờ** coi là VND |
| `deductibleTax` / `nonDeductibleTax` | nhập tay                 | từ dòng thuế/tổng thuế (quy đổi nếu ngoại tệ), **luôn không khấu trừ**, mọi nhà cung cấp, không dùng hồ sơ thuế (Owner lần 4)       |
| `paymentSource`                      | nhập tay                 | `COMPANY_CARD`                                                                                                                      |
| `link` (+ `subscriptionLineIds`)     | IT chọn                  | theo đích gửi khi đọc (§3.4); dòng thuê bao gợi ý                                                                                   |
| `exchange` (mới)                     | —                        | `{ currency, rate, rateDate, source }` khi ngoại tệ (§3.6), IT sửa được                                                             |

### 3.2. AI-SERVICE: `inv-prompt-v3` + `inv-schema-v2` (gộp G5)

**Đánh số (review I1, A20):** `inv-prompt-v2` đã có chủ (G5 giữ chỗ, và từng dùng trên `41e300f` chưa deploy) ⟹ gói này dùng **`inv-prompt-v3`** + **`inv-schema-v2`**.
G5 **chưa làm** ⟹ **gộp nội dung G5/A3 vào v3** (ví dụ nhiều dòng, bố cục GTGT Việt Nam, không chép "bằng chữ" vào ô số, "Tổng cộng tiền thanh toán"/"Amount due" là `total`);
SPEC `ai-upgrade-2026-12-01` G5 đánh dấu "gộp vào invoice-one-touch AI2" (D2). Luật "dòng chỉ có thành tiền ⟹ `unitPrice` null" (gỡ khỏi `fix/ocr-deskew`) chuyển vào v3.

#### 3.2.1. Schema trả về (`inv-schema-v2`)

```text
header: { vendorInvoiceNumber, issuedOn, sellerName, currency, subtotal, taxTotal, total,     // như v1
          taxLines: [ { label, rate, amount } ] (0..3) }                                        // MỚI, bắt buộc có mảng
lines:  [ { description, quantity, unitPrice, period, amount } ] (≤ 10)                         // như v1
```

- Mẫu số (`schema_v2.py:72-75`) cho `amount`, `unitPrice` **của dòng** và `subtotal`, `total`: cho phép **dấu âm đầu** (`-` hoặc `−`) hoặc **ngoặc** `(…)` để chép dòng credit/giảm giá
  (A1). `quantity`, `rate`, ô thuế: không âm. `contract_v2.py`: `TaxLine(_Strict)`, `InvoiceHeader.taxLines: list[TaxLine]` (`max_length=3`), literal `inv-schema-v2`.
  `INVOICE_MAX_TOKENS` 1500 ⟹ 1800 (M13: smoke đo thời gian so với v1 và so `AI_SERVICE_TIMEOUT_MS` của BE).

#### 3.2.2. Luật prompt (`invoice_extraction_v3.py`, `PROMPT_VERSION = "inv-prompt-v3"`)

Giữ luật v1 (`invoice_extraction_v1.py:14-41`), thêm:

1. **taxLines:** mỗi dòng thuế in trên hóa đơn ("Thuế GTGT 10%", "VAT (10%)", "GST", "Sales tax"), tối đa 3; `label` tên thuế như in; `rate` phần số của tỷ lệ, null nếu
   không in; `amount` tiền thuế. Chỉ có "Tổng thuế" ⟹ một phần tử. Không có ⟹ `[]`. Không tự tính thuế. Dòng thuế **không** đưa vào `lines`.
2. **Dòng hàng:** mỗi dòng in là một phần tử, kể cả dòng proration ("Prorated…", "Remaining time…", khoảng ngày), credit ("Unused time…", "Credit"), giảm giá
   ("Discount", "Promo"), usage ("Actions minutes", "Storage"). Tiền âm chép kèm dấu như in. Dòng chỉ có thành tiền (không in đơn giá riêng) ⟹ `unitPrice` null.
3. **G5/A3:** "Tổng cộng tiền thanh toán"/"Amount due"/"Total due" là `total`; "Cộng tiền hàng"/"Subtotal" là `subtotal`; không chép "Số tiền viết bằng chữ"; kỳ chép nguyên văn.
4. Ví dụ: một hóa đơn GTGT Việt Nam hai dòng + "Tiền thuế GTGT 10%"; một biên lai tiếng Anh có dòng gói, dòng proration có khoảng ngày, dòng credit âm và "Tax 10%"
   (văn bản tự viết, không trùng bộ eval).

#### 3.2.3. Eval bắt buộc trước deploy

Bộ mẫu §3.7.3 (17 mẫu: 14 giả lập + 3 **mẫu dựng** Zoom/Canva/Adobe; báo cáo **tách số liệu mẫu dựng**, ngưỡng tính trên cả hai nhưng ghi riêng — R3-M7). Báo cáo `eval/reports/2026-12-xx-inv-v3.md` (Owner chạy trên Modal):
mỗi mẫu — số ô `VERIFIED` đúng/sai, `taxLines` đúng, dòng âm đúng dấu, thời gian p50/p90 so v1. **Ngưỡng deploy:** `VERIFIED` sai = 0; `taxLines` đúng ≥ 90 % mẫu có thuế;
không mẫu nào chậm hơn `AI_SERVICE_TIMEOUT_MS` − 20 s. Không đạt ⟹ không deploy, ghi `D-n`.

#### 3.2.4. Thứ tự deploy và rollback

0. `fix/ocr-deskew` (prompt v1, schema v1) deploy lúc nào cũng được.
1. BE B1 (nhận schema v1 **và** v2) merge + deploy.
2. **CK-AI:** báo cáo eval đạt ⟹ Owner `modal deploy` AI v3.

- **Rollback ngược thứ tự:** muốn lùi BE về trước B1 ⟹ phải lùi AI về v1 **trước**, nếu không mọi bản đọc thành `COMPLETED + AI.OUTPUT_INVALID` (A2).
- **Fixture hợp đồng:** thêm `invoice.response.ok.v2.json` (schema v2, prompt v3) vào **cả** AI `tests/fixtures/contract_v2/` **và** BE `test/fixtures/ai-contract-v2/`
  - `docs/reviews/redesign/w5-ai-2026-11-29/contract-v2/` (A19), cập nhật **ba** `MANIFEST.sha256`; golden v2 **giống từng byte** ở ba thư mục — tạo ở BE B1, AI1 chép nguyên tệp (R2-M6); gate BE `ai-contract-v2.types.spec.ts` đếm số tệp **theo thư mục**
    (thay `toHaveLength(15)` dùng chung) và thêm golden v2 vào `it.each`.

### 3.3. BE — bản đọc (`result`): luật ô

Tệp: `invoice-span.policy.ts`, `ai-contract-v2.types.ts`, `ai-service-simulated.policy.ts`.

1. `fieldSchema` thêm `reason?`: `NOT_VERBATIM` · `AMBIGUOUS` · `FUTURE_DATE` · `SUM_MISMATCH` · `OCR` · `MULTI_LINE` · `FOREIGN_CURRENCY` · `ALWAYS_MANUAL`.
2. **Giữ giá trị khi BE chuyển được:** không nguyên văn ⟹ `NEEDS_CHECK`, `null`, `NOT_VERBATIM` (giữ chặn bịa `QĐ-115ai`); hai cách đọc ⟹ `null`, `AMBIGUOUS`;
   ngày tương lai ⟹ **giữ value**, `FUTURE_DATE` (`:296`); `netAmount` lệch tổng ⟹ **giữ value**, `SUM_MISMATCH` (`:259`); OCR ⟹ như hiện tại + `OCR`.
3. **Số âm:** `numberOf` (`:117-127`) **và** nhánh tiền VND có dấu chấm (`:154-155`, regex hiện không có dấu) nhận dấu âm đầu (`-`, `−`) và dạng ngoặc ⟹ `'-30.000'`, `'(30.000)'` VND ⟹ `-30000`; `'(1.00)'` ⟹ `-1.00`; `quantity` âm ⟹ `NEEDS_CHECK`, `null` (R2-I6).
4. **Ô thuế mới (tùy chọn ở schema, mapper luôn ghi):** `fields.taxTotal`; `result.taxLines[]` (`label`, `rate`, `amount`).
5. **Kiểm:** `checks.max(6)` thêm `TAX_TOTAL_MISMATCH` (Σ `taxLines.amount` ≠ `taxTotal`), `TAX_RATE_MISMATCH` (một dòng thuế, |`subtotal × rate/100` − `amount`| >
   **1 đơn vị nhỏ nhất × số dòng hàng** — dung sai làm tròn theo dòng của hóa đơn điện tử VN, M10). `TOTAL_MISMATCH` dùng `taxTotal`, trống thì Σ `taxLines`.
   `LINE_AMOUNT_MISMATCH` (`:210-218`) bỏ qua dòng `unitPrice` null.
6. `deductibleTax`, `nonDeductibleTax`, `paymentSource` giữ `MANUAL_ONLY` + `ALWAYS_MANUAL` (bản đọc = "tệp ghi gì").
7. **Tương thích (I1.4):** `invoiceExtractionResponseV2Schema` là **hợp hai nhánh**: `inv-schema-v1` ⟹ `header` không có `taxLines`; `inv-schema-v2` ⟹ `taxLines`
   **bắt buộc** (bắt AI hồi quy). Giả lập (`ai-service-simulated.policy.ts:76-101`) trả v2, chép `taxLines`/dòng âm từ dấu hiệu PDF khi có. Bản đọc cũ vẫn parse (A5).

### 3.4. BE — đích liên kết khi đọc và gợi ý dòng

- Thân đọc thêm `requestId?` (chỉ `kind = REQUEST`), `licenseLotId?` (chỉ `LICENSE_LOT`) — **chỉ ràng hai khóa mới**; `subscriptionId` giữ như cũ (M4). Lưu trong `fields` JSON,
  `fieldsOf` xóa thêm hai khóa; `targetOf(row)` thay `subscriptionOf`. Đích phải **tồn tại và thuộc tổ chức** (đọc qua public API), không thì đích coi như vắng + `LINK_UNKNOWN` (M5).
- Gợi ý `subscriptionLineId`: (1) đúng tên gói; (2) đúng một dòng sống mà tên gói nằm trong mô tả (gấp dấu) hoặc ngược lại; (3) hai dòng **gói** trỏ cùng một dòng thuê bao ⟹
  bỏ cả hai. Chỉ gợi ý cho dòng loại `PLAN` / `PRORATION` (§3.7.1).

### 3.5. BE — khối `prefill`

`result` = "tệp ghi gì"; `prefill` = "BE gợi ý nộp gì". Tính ở `purchaseInvoiceReadingGet` khi `COMPLETED` (khác ⟹ `null`), **không lưu**, nên bản đọc cũ cũng có và
tỷ giá mới lấy có hiệu lực ngay.

```ts
type PrefillField =
  | 'link'
  | 'vendorInvoiceNumber'
  | 'issuedOn'
  | 'servicePeriodMonth'
  | 'quantity'
  | 'unitPriceOriginal'
  | 'netAmount'
  | 'deductibleTax'
  | 'nonDeductibleTax'
  | 'paymentSource'
  | 'exchange';
interface InvoicePrefill {
  body: Partial<PurchaseInvoiceFormInput>; // body.exchange chỉ có khi ngoại tệ và tìm được tỷ giá (R2-M9)
  // hình thân preview/submit; FE tự thêm documentIds: [reading.documentId] khi nộp (M9)
  layout: InvoiceLayout; // §3.7.2
  cells: Record<
    PrefillField,
    { origin: 'READ' | 'DERIVED' | 'DEFAULT' | 'CONVERTED' | 'NONE'; review: 'OK' | 'CHECK'; reasons: PrefillReason[] }
  >;
  missing: PrefillField[];
  lines: Array<{
    kind: LineKind;
    description;
    quantity;
    unitPrice;
    amount;
    servicePeriodMonth;
    subscriptionLineId: string | null;
    review;
  }>;
  taxes: Array<{
    label;
    ratePercent;
    amountOriginal: string;
    amountVnd: string | null;
    deductible: boolean;
    basis: 'SAFE_DEFAULT';
    review;
  }>;
  exchange: { currency: string; rate: string; rateDate: string; source: 'RATE_TABLE' } | null;
  warnings: Array<'NUMBER_TAKEN' | 'SEAT_PURCHASE_LIKELY' | ReadingCheck>;
}
```

`PrefillReason`: `NOT_VERBATIM`, `AMBIGUOUS`, `FUTURE_DATE`, `SUM_MISMATCH`, `OCR`, `FROM_DUE_PERIOD`, `FROM_ISSUE_DATE`, `MIXED_PERIODS`, `MIXED_LINES`, `PRORATION`,
`CREDIT_LINES`, `USAGE_LINES`, `LINES_NOT_MATCHED`, `CURRENCY_UNKNOWN`, `FX_CONVERTED`, `EXCHANGE_RATE_MISSING`, `TAX_NOT_DEDUCTIBLE_DEFAULT`,
`TAX_ARITHMETIC`, `TAX_NOT_FOUND`, `TAX_MISMATCH`, `LEGACY_READING`, `CREDIT_NOTE`, `FX_CARD_FEE`, `LINK_UNKNOWN`, `DEFAULT_PAYMENT_SOURCE`.

**Luật chung:** `review = CHECK` khi ô nguồn `NEEDS_CHECK`, bản đọc OCR, ô `DERIVED`/`CONVERTED`, **hoặc** một kiểm số học chạm ô đó (I5):

| Kiểm                                      | Ô bị đẩy `CHECK`                    |
| ----------------------------------------- | ----------------------------------- |
| `TAX_TOTAL_MISMATCH`, `TAX_RATE_MISMATCH` | `deductibleTax`, `nonDeductibleTax` |
| `TOTAL_MISMATCH`, `SUBTOTAL_MISMATCH`     | `netAmount`, hai ô thuế             |
| `LINE_AMOUNT_MISMATCH`                    | `quantity`, `unitPriceOriginal`     |
| `FUTURE_ISSUE_DATE`                       | `issuedOn`                          |

**Luật từng ô** (luật số lượng/đơn giá theo dạng ở §3.7):

| Ô                                    | Luật                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `link`, `subscriptionLineIds`        | như §3.4; tập gợi ý = mọi dòng sống ⟹ bỏ `subscriptionLineIds` (cả kỳ); có dòng `PLAN` chưa khớp ⟹ không gửi, `LINES_NOT_MATCHED`                                                                                                                                                                                                                                                                                                                                                                                                  |
| `vendorInvoiceNumber`, `issuedOn`    | value của ô                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `servicePeriodMonth`                 | dòng `PLAN` có kỳ chung ⟹ đó; khác kỳ ⟹ trống `MIXED_PERIODS`; không kỳ ⟹ **(Q-9 = C)** đích `REQUEST`/`SUBSCRIPTION` có kỳ chưa có hóa đơn ⟹ **kỳ sớm nhất** (`purchase-invoice-missing-periods.policy.ts`, `FROM_DUE_PERIOD`); không có ⟹ tháng `issuedOn` (`FROM_ISSUE_DATE`); `LICENSE_LOT` ⟹ tháng `issuedOn`. Luôn `CHECK` khi suy                                                                                                                                                                                           |
| `quantity`, `unitPriceOriginal`      | theo §3.7.2                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `netAmount`                          | tiền **trước thuế của cả hóa đơn** (gồm proration, credit, giảm giá, usage — đúng số bị trừ): `subtotal`; không có ⟹ `total − thuế` (`TAX_ARITHMETIC`); không thuế, không `subtotal` ⟹ `total` (`DERIVED`). VND ⟹ value; ngoại tệ ⟹ quy đổi §3.6; tiền tệ không có value ⟹ trống, `missing`, `CURRENCY_UNKNOWN` (I8). `currency` `NEEDS_CHECK` có value (OCR) ⟹ dùng value + `CHECK`. **Kết quả ≤ 0** (credit note) ⟹ không điền, `missing`, `CREDIT_NOTE` (hóa đơn hoàn tiền ngoài phạm vi; sàn `POSITIVE` của `moneyOf`) (R2-I6) |
| `deductibleTax` / `nonDeductibleTax` | **Nguồn thuế (I5):** `taxLines` **khi mọi dòng có tiền**; có dòng thiếu tiền ⟹ `taxTotal` (`CHECK`); `taxLines` và `taxTotal` lệch ⟹ nếu có dòng hàng **được chuyển sang thuế** (§3.7.2) ⟹ dùng `taxTotal`; chỉ khi cả hai số đều do model đọc ở vùng thuế mới lấy **số lớn hơn**; luôn `TAX_MISMATCH`, `CHECK` (R2-C1). Phân loại theo luật thuế. Ngoại tệ ⟹ quy đổi. Ô bằng 0 bỏ khỏi `body`                                                                                                                                     |
| — không có thuế đọc được (C2)        | **OK chỉ khi có bằng chứng dương:** `subtotal` và `total` cùng có value (không `NEEDS_CHECK`) và **bằng nhau**. Ngược lại ⟹ hai ô thuế `CHECK`, `TAX_NOT_FOUND`. Bản đọc **thiếu khóa `taxTotal`** (trước gói) ⟹ `CHECK` + `LEGACY_READING`                                                                                                                                                                                                                                                                                        |
| `paymentSource`                      | `COMPANY_CARD`, `DEFAULT`, `OK`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `exchange`                           | §3.6                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

**Luật thuế (`invoice-tax-classification.policy.ts`, thuần) — Q-1, Owner chốt lần 4 (R3-I5):** mọi thuế AI đọc được trên hóa đơn ⟹ **không khấu trừ**
(`basis = SAFE_DEFAULT`, `review = CHECK`, lý do `TAX_NOT_DEDUCTIBLE_DEFAULT`), **bất kể** hồ sơ thuế của nhà cung cấp (không đọc `finance.taxProfileOf`; thuế chỉ tính sau hóa đơn).
`classifyTaxes(lines)` không nhận hồ sơ. IT/Finance thấy ô tô kiểm; nếu GTGT thật sự được khấu trừ thì IT chuyển số sang `deductibleTax` trước khi nộp (hoặc Finance trả lại).
**Khoảng lệch duyệt ↔ hóa đơn (chấp nhận), áp cho MỌI nhà cung cấp (R4-M2):** lúc duyệt Request, ước tính thuế là **0** với nhà cung cấp chưa khai hồ sơ (`NO_PROFILE`) và **loại phần khấu trừ** với nhà cung cấp đã khai; còn hóa đơn một chạm ghi **toàn bộ** thuế in vào
`nonDeductibleTax` ⟹ thực chi = giá + thuế, **cao hơn số đã duyệt đúng bằng thuế in (hoặc phần khấu trừ)** (seed v5b: +8–10 % với hóa đơn VND có GTGT). Hóa đơn kho `K2`: số lệch trên màn cộng cả thuế không
khấu trừ (`purchase-invoice-pool-expectation.policy.ts:215,236`), ngưỡng mở hồ sơ chỉ so `net` (`:230-231`) nên **không** mở hồ sơ sai lệch giả.

**Cảnh báo:** `warnings` = `result.checks` + `NUMBER_TAKEN` (nhà cung cấp xác định và số đã mở, `purchase-invoice.repo.ts:196`) + `SEAT_PURCHASE_LIKELY` (§3.7.2).

### 3.6. Quy đổi ngoại tệ (Q-2 Owner: hệ thống tự quy đổi)

**Nguồn tỷ giá (Owner lần 2): job nền lấy tỷ giá BÁN công khai của Vietcombank vào bảng `exchange_rates` có sẵn** (A10), nguồn `VCB`. Không ai nhập tỷ giá,
không có màn nhập cho Finance. Kiểm qua agent web-fetch: **JSON** `https://www.vietcombank.com.vn/api/exchangerates?date=YYYY-MM-DD`
(`{ Count, Date, UpdatedDate, Data: [{ currencyCode, cash, transfer, sell, … }] }`, số dạng `"26370.00"`, thiếu ⟹ `"0.00"`) — **tham số `date` dùng được** (kiểm 02/12: `date=2026-11-20` và
`2026-11-02` trả `Date` đúng ngày hỏi, EUR bán 29 037,28 vs 29 603,42); **XML** `https://portal.vietcombank.com.vn/Usercontrols/TVPortal.TyGia/pXML.aspx` (chỉ hôm nay;
`<DateTime>12/2/2026 3:58:02 PM</DateTime>` là **M/d/yyyy h:mm:ss tt** kiểu Mỹ; `<Exrate CurrencyCode="USD" … Sell="26,370.00"/>`; "Only one request every 5 minutes"). Hai nguồn ở **hai host khác**.

1. **Job `exchange-rate-sync`** theo **khuôn thật** của `nightly-maintenance` — hẹn giờ `setTimeout` **trong tiến trình worker** (`worker/nightly-maintenance.timer.ts`), không qua BullMQ (R3-M1);
   logic ở `finance/exchange-rate/exchange-rate-sync.service.ts`. Một lượt tại một thời điểm. Chạy: lúc khởi động worker (trễ 1 phút) và **mỗi ngày 17:00 giờ VN**.
   - **Lượt hằng ngày:** lấy JSON `date = hôm nay`; JSON lỗi hình/mạng ⟹ XML dự phòng (tối đa **một request mỗi nguồn** mỗi lượt, R3-M2).
   - **Bù ngày (R3 §1, R4-I2)** — chạy **cả** lúc khởi động **và** sau lượt 17:00: tìm các ngày trong 10 ngày gần nhất **chưa có dòng nào** của tổ chức, **bỏ qua thứ Bảy, Chủ nhật và
     ngày nghỉ của lịch** (`getNonWorkingDates`) **và** ngày đã có Audit `EXCHANGE_RATE.NOT_PUBLISHED` ⟹ lấy JSON `date = ngày đó`, **cách nhau ≥ 5 phút**, cũ nhất trước; tối đa 10 request.
     Nguồn trả `Date` **sớm hơn** ngày hỏi (≤ 3 ngày) ⟹ ngày đó "không niêm yết": Audit `EXCHANGE_RATE.NOT_PUBLISHED` (`rateDate` = ngày hỏi), **không** coi là lỗi, **không** hỏi lại.
     **Mốc 5 phút tính mọi lần gọi ra ngoài** — đọc lần gọi cuối từ Audit `FETCHED`, `FETCH_FAILED`, `FETCH_REJECTED`, `NOT_PUBLISHED` (R4-M5) — nên worker khởi động lại liên tục cũng
     không gọi dày hơn 5 phút (R3-M5).
   - **Lỗi:** thử lại trong tiến trình sau 10/20/40/80/160 phút; hết lượt ⟹ log + Audit `EXCHANGE_RATE.FETCH_FAILED`, **không chặn gì** (hóa đơn chỉ thiếu gợi ý VND).
   - Công tắc `EXCHANGE_RATE_SYNC_ENABLED` (mặc định bật ở production, tắt ở test/seed), `EXCHANGE_RATE_JSON_URL`, `EXCHANGE_RATE_XML_URL` (mỗi nguồn một host cho phép).
   - Ghi cho **mỗi tổ chức** của bản cài (thực tế một), Audit có `organizationId` (R3-M5).
2. **An toàn đọc dữ liệu ngoài:** chỉ HTTPS tới đúng host của biến tương ứng; `fetch` với `redirect: 'error'` (không theo chuyển hướng); timeout 10 s; **đọc theo luồng, dừng khi vượt 64 KiB**
   (không đọc hết rồi đo); `Content-Type` đúng loại (R3-M2). JSON ⟹ `JSON.parse` + **zod strict** (khóa thiếu/lạ ⟹ bỏ cả lượt). XML ⟹ **không** dùng parser có DTD/entity: chỉ nhận đúng mẫu
   thẻ tự đóng `<Exrate … />` với 5 thuộc tính, regex neo, mọi thứ khác bỏ qua; `DateTime` parse đúng mẫu `M/d/yyyy h:mm:ss tt` (R3-M3). Mỗi số: mẫu `^\d{1,7}(\.\d{1,4})?$` (XML bỏ dấu
   phẩy nghìn trước), > 0, **khoảng hợp lý**: (a) 1–1 000 000 VND/đơn vị; (b) lệch ≤ **20 %** so **trung vị 5 dòng `VCB` gần nhất trong 30 ngày** của cùng tiền tệ (không có ⟹ chỉ (a)) (R3-M4).
   Vi phạm ⟹ bỏ **tiền tệ đó** + Audit `EXCHANGE_RATE.FETCH_REJECTED` (`currency`, lý do, không lưu số ngoài); ≥ 3 lượt liền bị từ chối cùng tiền tệ ⟹ Audit
   `EXCHANGE_RATE.FETCH_REJECTED_REPEATEDLY` (cảnh báo). Chỉ tiền tệ có trong bảng `currencies`, khác VND; `"0.00"`/`"-"` ⟹ bỏ. Ngày tỷ giá = `Date`/`DateTime` của nguồn quy về
   ngày VN, phải **đúng ngày đã hỏi** (bù; sớm hơn ≤ 3 ngày ⟹ `NOT_PUBLISHED` như trên) hoặc trong `[hôm nay − 3, hôm nay]` (hằng ngày); khác ⟹ bỏ cả lượt.
3. **Ghi:** tỷ giá **bán** (`sell`/`Sell`); `INSERT … ON CONFLICT (organization_id, currency, rate_date) DO NOTHING` (bảng bất biến); `source = 'VCB'` (migration riêng
   `ALTER TYPE "ExchangeRateSource" ADD VALUE 'VCB'`). Audit `EXCHANGE_RATE.FETCHED` (`actorKind SYSTEM`, `organizationId`, `rateDate`, số tiền tệ ghi/bỏ). Route đọc
   `GET /exchange-rates?currency&from&to` (`FINANCE`, `IT_ADMIN`); **không** có route ghi.

4. **Chọn tỷ giá:** `currency` của hóa đơn có value và ≠ VND ⟹ dòng `exchange_rates` **cùng tổ chức, mọi nguồn** (`VCB` hoặc `MANUAL` của seed — khóa duy nhất theo ngày nên một ngày chỉ có một dòng; R3-I1) có `rateDate ≤ issuedOn` gần nhất trong **7 ngày lịch**. Ngày tỷ giá theo
   **ngày hóa đơn**, không theo ngày thẻ bị trừ (M365/GWS trừ sau ngày hóa đơn — chấp nhận, ghi ở FE và QĐ-INV3, R2-M3). Không có ⟹ `exchange = null`, `netAmount`/thuế trống,
   `missing ['netAmount']`, `EXCHANGE_RATE_MISSING`. Bản ghi tỷ giá của hóa đơn ghi lại `exchange_rates.source` (R3-I1).
5. **Quy đổi:** tính bằng **Decimal** (không `number`), **làm tròn nửa lên từng ô** tới đồng: `netAmount = round(netOriginal × rate × (1 + FX_CARD_FEE_BP/10000))`, từng dòng thuế
   như vậy; tổng VND có thể lệch `total × rate` 1–2 đồng — **không** kiểm lệch này (R2-M4). `origin = CONVERTED`, `review = CHECK`, lý do `FX_CONVERTED` (+ `FX_CARD_FEE` khi phí lớn hơn 0).
   **Phí thẻ ngoại tệ (Q-14 = B, R3-I2):** tham số **`FX_CARD_FEE_BP`** kiểu `int` (hệ tham số chỉ có `int`/`enum`/`int-list`, `parameter-definitions.policy.ts:35-46`), **điểm cơ bản 0..500**
   (250 = 2,5 %), nhóm `BUDGET`, Finance sửa, mặc định 0. Công thức dùng `FX_CARD_FEE_BP / 10000`. Ô luôn ghi "ước tính theo tỷ giá + phí thẻ — sửa theo sao kê khi có".
   `unitPriceOriginal` **giữ tiền gốc** (`R-44`).
6. **IT thấy và sửa trước khi nộp:** loại tiền do AI chọn sẵn (ô `currency` của bản đọc), IT sửa được nếu sai. Thân preview/submit/resubmit thêm
   `exchange?: { currency, rate, rateDate, source: 'RATE_TABLE' | 'MANUAL', netOriginal: { amount }, cardFeeBp }` (`cardFeeBp` `int 0..500`, cùng đơn vị tham số `FX_CARD_FEE_BP`, do client gửi, ghi đúng số đã dùng — R3-I2, R4-M3) — `netOriginal` lấy từ prefill (tiền trước thuế gốc), IT sửa được,
   parse theo `minorUnit` của tiền tệ (R2-I3). IT sửa tỷ giá ⟹ FE tính lại bằng hàm thuần (mô tả API) và gửi `source: 'MANUAL'`; IT sửa thẳng `netAmount` theo sao kê ⟹ vẫn gửi `exchange`,
   BE **không** ép `netAmount = gốc × tỷ giá` (số đúng là số thẻ bị trừ, `QĐ-111an`).
   **Thứ tự kiểm (preview/submit/resubmit, R2-I3):** DTO (hình `exchange`, `rate > 0`, ngày hợp lệ) ⟹ luồng link/plan hiện có ⟹ 422 `PURCHASE_INVOICE.EXCHANGE_CURRENCY_MISMATCH`
   (`exchange.currency ≠ unitPriceOriginal.currency` hoặc = VND) ⟹ 422 `PURCHASE_INVOICE.EXCHANGE_RATE_AFTER_ISSUE` (`rateDate > issuedOn`) ⟹ (`RATE_TABLE`) tra dòng
   `(org, currency, rateDate)`: không có hoặc `rate` khác đúng số bảng (so Decimal) ⟹ 422 `PURCHASE_INVOICE.EXCHANGE_RATE_NOT_IN_TABLE` (**không** tự hạ `MANUAL`: bằng chứng phải đúng
   nguồn), có ⟹ gán `exchange_rate_id` từ dòng tra được ⟹ parse tiền ⟹ `NUMBER_TAKEN` như cũ.
7. **Ghi vào hóa đơn:** bảng mới **chỉ ghi thêm** `purchase_invoice_exchange_records` (một dòng mỗi hóa đơn, cùng giao dịch nộp; **không** đổi `purchase_invoices`, guard giữ):
   `currency`, `rate`, `rate_date`, `source`, `exchange_rate_id` (FK, bắt buộc khi `RATE_TABLE`), `net_original_minor` (từ `exchange.netOriginal`), `card_fee_bp`.
   Response có khối `exchange` (null với VND). Finance thấy tỷ giá + nguồn + ngày + phí ở chi tiết và phiếu F5 (dòng chữ dưới bảng).
8. **Không bao giờ mặc định VND** khi không đọc được tiền tệ (I8).

### 3.7. Dạng hóa đơn theo nhà cung cấp (Q-3 Owner)

#### 3.7.1. Nghiên cứu (tài liệu billing công khai, đọc 03/12/2026 qua agent web-fetch)

Nhà cung cấp lấy từ `shared-demo-v5/catalog.ts:21-45,80-94`: Microsoft 365, Google Workspace, Slack, Zoom, Figma, Canva, GitHub, Adobe, Atlassian Jira, OpenAI ChatGPT.

| Nhà cung cấp       | Đã đọc được (nguồn)                                                                                                                                                                                                                                                                                                                                                | Dạng chính                   |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------- |
| Microsoft 365      | Hóa đơn PDF ≥ 2 trang; trang 2 nhóm theo **sản phẩm + kỳ dịch vụ**: _New charges_ (số license, giá/license, số ngày), _Previous charges_ (credit **và** rebill kỳ trước), thay đổi giữa kỳ **chia theo ngày**; trang 1 tổng _Charges, Discounts, Credits, Tax, Total_; người trả thẻ bị trừ ngày sau ngày hóa đơn (learn.microsoft.com/…/understand-your-invoice2) | D2, D3, D4, D6               |
| Google Workspace   | Gói linh hoạt: tính **tháng trước vào đầu tháng sau**, "7 users × $8.40"; thêm/bớt user giữa tháng **chia theo ngày**; add-on (vd AI) tính theo license, bỏ giữa tháng vẫn tính đủ tháng; credit trả trước ghi vào tài khoản (knowledge.workspace.google.com/admin/billing/flexible-plan)                                                                          | D1, D2, D3; kỳ = tháng trước |
| Slack              | Tính theo thành viên đang hoạt động; thêm giữa kỳ **chia theo ngày** ($8.75 ÷ 30 × 20); gỡ thành viên ⟹ **credit tài khoản** (không phải dòng âm, không hoàn tiền); trả tháng: thành viên mới tính vào tháng sau (slack.com/help/articles/218915077)                                                                                                               | D1, D3                       |
| Figma              | Seat thêm giữa kỳ vào **hóa đơn kế**, chia theo ngày ("$1.50 … 3 days"); nâng loại seat ⟹ **credit** phần chưa dùng; trả năm: seat thêm thành **thuê bao tháng riêng** (help.figma.com/hc/en-us/articles/360041061034)                                                                                                                                             | D3, D4                       |
| OpenAI ChatGPT     | Chỉ thẻ; tăng seat ⟹ **thu ngay** phần chia theo ngày (20/30 × $200); giảm seat từ kỳ sau; VAT: nhập mã số thuế doanh nghiệp ⟹ **miễn VAT** (không dòng thuế) (help.openai.com/en/articles/8792536)                                                                                                                                                                | D1, D3 (hóa đơn riêng), D6-0 |
| Atlassian          | Nâng bậc user giữa kỳ **chia theo ngày** tới hết kỳ; tiền tệ **USD/AUD/JPY**; thuế nhiều dòng theo vùng (GST + PST); giảm giá theo % (atlassian.com/licensing/purchase-licensing)                                                                                                                                                                                  | D3, D5, D6 nhiều dòng, D8    |
| GitHub             | Ba loại: **gói** (cố định/tháng), **subscription** add-on (cố định/sản phẩm), **metered usage** (biến đổi, theo tháng lịch) — biên lai theo tài khoản (docs.github.com/en/billing/managing-your-billing/about-billing-on-github)                                                                                                                                   | D1, D2, D7                   |
| Zoom, Canva, Adobe | Trang billing trả 403/không đúng chủ đề ⟹ **Q-11 (Owner): dựng mẫu từ bố cục công khai** (ảnh/hướng dẫn trên trang hỗ trợ, diễn đàn); bộ eval ghi rõ **"mẫu dựng, không phải hóa đơn thật"**                                                                                                                                                                       | giả định D1/D3               |
| Mua qua đại lý VN  | Hóa đơn GTGT điện tử VND, "Cộng tiền hàng", "Tiền thuế GTGT (8 %/10 %)", "Tổng cộng tiền thanh toán" (theo G5/A3 `packages/ai-upgrade-2026-12-01/SPEC.md:180`)                                                                                                                                                                                                              | D1/D2 + D6 VND               |

Không trang nào nói **VND** được hỗ trợ trực tiếp ⟹ hóa đơn hãng nước ngoài mặc định ngoại tệ (thường USD), cần §3.6.

#### 3.7.2. Phân loại dòng và luật prefill theo dạng (`invoice-layout.policy.ts`, thuần)

**Loại dòng (`LineKind`)**, xét theo thứ tự. **So khớp theo từ nguyên vẹn (ranh giới từ), chữ thường; tiếng Việt GIỮ dấu** (`fold` không `stripMarks`) — vì
"thuê"/"thuế", "khoản"/"hoàn", "ngày" trùng nhau khi bỏ dấu (`text-fold.policy.ts:15-29`) (R2-C1):

| Loại         | Nhận ra khi                                                                                                                                                                                                                                                               |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TAX`        | mô tả có từ `thuế`, `gtgt`, `vat`, `gst`, `pst`, `tax`, cụm `sales tax` **và** điều kiện số học: dòng không có `quantity`/`unitPrice` **và** (`amount` = một `taxLines.amount`, hoặc `subtotal + amount = total`) ⟹ chuyển sang thuế. Không thỏa ⟹ xét tiếp như dòng hàng |
| `CREDIT`     | `amount < 0`, hoặc từ `credit`, `refund`, cụm `hoàn tiền`, `unused time`                                                                                                                                                                                                  |
| `DISCOUNT`   | từ `discount`, `promo`, `coupon`, cụm `giảm giá`, `chiết khấu` (âm hoặc dương)                                                                                                                                                                                            |
| `ADJUSTMENT` | `period` của dòng **sớm hơn** kỳ chính của hóa đơn (rebill kỳ trước, M365 _Previous charges_) — không vào số lượng (R2-I5)                                                                                                                                                |
| `PRORATION`  | cụm rõ `prorat*`, `remaining time`, `partial month`, `tính theo ngày` **hoặc** `period` là khoảng ngày **ngắn hơn** chu kỳ (< 28 ngày với gói tháng). **Không** dùng `days`/`ngày` trần                                                                                   |
| `USAGE`      | `quantity` không nguyên, hoặc từ `minutes`, `storage`, `metered`, `usage`, `GiB`, hoặc `GB` đứng ngay sau một số. **Không** dùng `gb` trần                                                                                                                                |
| `PLAN`       | còn lại, `quantity` nguyên ≥ 1, `amount > 0` (gói hoặc add-on có seat)                                                                                                                                                                                                    |

Test bắt buộc (B4): "Phí thuê bao Microsoft 365" ⟹ `PLAN`; "Khoản phí dịch vụ" ⟹ `PLAN`; "Microsoft 365 (từ ngày 01/12 đến ngày 31/12)" ⟹ `PLAN`; "Monthly plan (30 days)" ⟹ `PLAN`;
"Thuế GTGT 10%" có `amount = taxTotal` ⟹ `TAX`; dòng "Tax" mà `subtotal + amount ≠ total` và không trùng `taxLines` ⟹ không chuyển; "Hoàn tiền seat" ⟹ `CREDIT`; "Storage 5 GB" ⟹ `USAGE`;
"GBP plan" ⟹ không `USAGE`.

**Dạng hóa đơn (`InvoiceLayout`)** = tổ hợp loại dòng ⟹ luật `quantity` / `unitPriceOriginal` / cảnh báo:

| Dạng | Mô tả (ví dụ hãng)                                                                               | `quantity`, `unitPriceOriginal`                                                                                                                                                                                                                                                                                                                                                                         | `review` / lý do        |
| ---- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| D0   | Không có dòng nào (biên lai chỉ có tổng)                                                         | trống                                                                                                                                                                                                                                                                                                                                                                                                   | `missing`               |
| D1   | Một dòng `PLAN` (Slack, Zoom, Canva, ChatGPT kỳ, GWS một gói, GTGT một dòng)                     | `quantity` = dòng; đơn giá = dòng, trống thì `amount / quantity` (`DERIVED`, chỉ khi chia hết tới đơn vị nhỏ nhất)                                                                                                                                                                                                                                                                                      | `OK` nếu `READ`         |
| D2   | ≥ 2 dòng `PLAN` (gói + add-on, nhiều gói: M365, GWS+AI, GitHub gói+add-on)                       | **đích `SUBSCRIPTION`**: mọi dòng `PLAN` có gợi ý dòng thuê bao **và cùng đơn giá + tiền tệ** ⟹ Σ số lượng, đơn giá chung (I6); ngược lại trống. **Đích khác**: **đúng một** dòng `PLAN` khớp gói của đích ⟹ dùng; ≥ 2 dòng khớp ⟹ trống, `MIXED_LINES` (R2-I5)                                                                                                                                         | `MIXED_LINES` khi trống |
| D3   | Có dòng `PRORATION` (Slack/Figma/ChatGPT/Atlassian/M365 giữa kỳ)                                 | **Chỉ proration** (không dòng `PLAN`) ⟹ đây là hóa đơn **mua thêm seat**: `quantity` = số seat của dòng proration, đơn giá = đơn giá tháng in (nếu in) — cảnh báo `SEAT_PURCHASE_LIKELY` **chỉ khi đích là `SUBSCRIPTION`** (lần mua `MUA-…` chỉ có ở thuê bao/kho, R2-I5); đích khác ⟹ `CHECK`, `PRORATION`. Có cả `PLAN` ⟹ số lượng/đơn giá chỉ từ dòng `PLAN`, proration **không** cộng vào số lượng | `CHECK`, `PRORATION`    |
| D4   | Có dòng `CREDIT`/`ADJUSTMENT` (M365 credit & rebill, Figma credit seat)                          | bỏ dòng credit/rebill khỏi số lượng/đơn giá; `netAmount` đã gồm credit (lấy `subtotal`)                                                                                                                                                                                                                                                                                                                 | `CHECK`, `CREDIT_LINES` |
| D5   | Có dòng `DISCOUNT` hoặc đơn giá thấp hơn giá in (Atlassian %, coupon)                            | như D4 cho dòng giảm giá; đơn giá lấy **giá in của dòng `PLAN`** (khớp giá gốc), giảm giá chỉ vào `netAmount`                                                                                                                                                                                                                                                                                           | `CHECK`, `CREDIT_LINES` |
| D6   | Có thuế: một dòng (GTGT VN, VAT), nhiều dòng (GST+PST), không thuế do mã số thuế (ChatGPT, D6-0) | luật thuế §3.5; D6-0: `subtotal = total` ⟹ không thuế, `OK` (bằng chứng dương C2)                                                                                                                                                                                                                                                                                                                       | theo §3.5               |
| D7   | Có dòng `USAGE` (GitHub Actions/Storage)                                                         | bỏ usage khỏi số lượng; `netAmount` gồm usage                                                                                                                                                                                                                                                                                                                                                           | `CHECK`, `USAGE_LINES`  |
| D8   | Ngoại tệ (USD/AUD/JPY/EUR…)                                                                      | §3.6                                                                                                                                                                                                                                                                                                                                                                                                    | `CHECK`, `FX_CONVERTED` |

Một hóa đơn có thể mang nhiều dạng (vd D2 + D3 + D6 + D8): `layout` là tập các dạng; lý do cộng dồn. Luật không đổi so khớp (`R-44`): ô điền sẵn là **số gói in trên
hóa đơn**, nên hóa đơn đúng với thuê bao sẽ `MATCHED`, hóa đơn có proration/credit không bị cộng thành số lượng giả (I6).

#### 3.7.3. Bộ hóa đơn mẫu cho eval (bắt buộc trước deploy AI, §3.2.3) và test BE

| Mã       | Dạng           | Nội dung (giả lập, văn bản tự viết)                                                                                                                                                                   |
| -------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| EV-01    | D1+D6 VND      | GTGT VN một dòng, "Tiền thuế GTGT 10%", "Tổng cộng tiền thanh toán", có dòng "bằng chữ"                                                                                                               |
| EV-02    | D2+D6 VND      | GTGT VN hai gói (M365 Business Standard + Visio) qua đại lý, thuế 8 %                                                                                                                                 |
| EV-03    | D1+D8          | Slack Pro USD một dòng, không thuế                                                                                                                                                                    |
| EV-04    | D2+D8          | Google Workspace + add-on AI, USD, kỳ là tháng trước                                                                                                                                                  |
| EV-05    | D3+D8          | Slack/ChatGPT chỉ một dòng proration "20 days remaining", USD                                                                                                                                         |
| EV-06    | D2+D3+D4+D6+D8 | M365 tiếng Anh: New charges + Previous charges credit âm + rebill, Tax                                                                                                                                |
| EV-07    | D5+D8          | Atlassian Jira: dòng gói + "Discount −10%", AUD                                                                                                                                                       |
| EV-08    | D6 nhiều dòng  | GST 5 % + PST 7 % (USD)                                                                                                                                                                               |
| EV-09    | D1+D6-0        | ChatGPT Business, mã số thuế, VAT 0 / không dòng thuế                                                                                                                                                 |
| EV-10    | D2+D7          | GitHub Team + Actions minutes (usage, số lượng không nguyên)                                                                                                                                          |
| EV-11    | D1+D8 CAD      | chữ `CAD` chỉ rõ tiền tệ bên cạnh `$` ⟹ `CAD`, D8 (D-1 được Owner duyệt 03/12)                                                                                                                        |
| EV-12    | D1+D6 EUR      | VAT 21 %, EUR                                                                                                                                                                                         |
| EV-13    | OCR            | ảnh chụp nghiêng của EV-01                                                                                                                                                                            |
| EV-14    | D3 Figma       | seat thêm giữa kỳ "$1.50 – 3 days" + credit nâng loại seat                                                                                                                                            |
| EV-15…17 | mẫu dựng       | Zoom Workplace (USD, seat + add-on), Canva Teams (USD/VND, seat), Adobe CC for teams (USD, license thêm giữa kỳ chia theo ngày) — dựng từ bố cục công khai, đánh dấu `constructed: true` trong đáp án |

**Một nguồn mẫu dùng chung (R2-M5, R2-M8):** module `test/fixtures/invoice-samples/` (BE) giữ văn bản + **tệp đáp án JSON** từng mẫu (ô kỳ vọng, `LineKind` từng dòng, `layout`, `prefill.body` kỳ vọng); AI eval chép nguyên tệp; S2 chỉ xuất PDF từ đây. "`VERIFIED` sai = 0" chấm theo đáp án.

Dấu hiệu giả lập của seed/test (`SLM-SIM-INVOICE:v1:`) mang được dòng âm và `taxLines` để BE test các dạng mà không cần Modal.

### 3.8. Luồng FE "một chạm"

```text
documentComplete ─(tự động)─► purchaseInvoiceReadingCreate { documentId, kind, requestId|subscriptionId|licenseLotId }
  ─► poll ─► COMPLETED ─► form := prefill.body (+ exchange) ; ô CHECK tô vàng kèm lý do, missing tô đỏ, bảng lines theo kind, khối tỷ giá sửa được
  ─► (missing rỗng) tự gọi purchaseInvoicePreview ─► IT kiểm ─► bấm **Nộp** (thêm documentIds)
```

---

## 4. Phần B — Finance ký có cam kết, OTP email, biên nhận

### 4.1. Luồng

```mermaid
sequenceDiagram
  actor FN as Finance
  participant BE
  participant MAIL as Outbox → worker → SMTP thật
  FN->>BE: POST /purchase-invoices/{id}/confirmation-challenges
  BE->>MAIL: PURCHASE_INVOICE_SIGNING_CODE (cùng giao dịch)
  BE-->>FN: 201 { challengeId, expiresAt, resendAvailableAt, sentTo (che), statement {version, text} }
  FN->>BE: POST /purchase-invoices/{id}/confirmation { challengeId, code, statementVersion, statementAccepted: true }
  BE->>BE: một giao dịch: khóa hóa đơn → khóa mã → kiểm → ký + bản ghi + consume (hoặc ghi lần sai rồi commit)
  BE->>MAIL: PURCHASE_INVOICE_SIGNED_RECEIPT (người ký + người nộp)
  BE-->>FN: 201 hóa đơn CONFIRMED + confirmation
```

### 4.2. Câu cam kết (Q-6 = A)

`signing-statement.policy.ts`: `SIGNING_STATEMENTS = { 'PI-SIGN-1': 'Tôi đã đối chiếu hóa đơn này với chứng từ kèm theo và chịu trách nhiệm xác nhận khoản chi này.' }`,
`CURRENT_SIGNING_STATEMENT_VERSION = 'PI-SIGN-1'`. Văn bản pháp lý tiếng Việt, lưu nguyên văn; FE hiển thị đúng chữ BE trả. Đổi câu = phiên bản mới qua review + deploy.

### 4.3. Mã OTP (mọi lần ký — Q-4 = A)

| Luật         | Giá trị                                                                                                                                                                                                |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Mã           | 6 chữ số, `crypto.randomInt(0, 1_000_000)` đệm 0                                                                                                                                                       |
| Lưu          | `code_hash = HMAC-SHA256(AUTH_THROTTLE_PEPPER, "purchase-invoice-signing:v1:" + challengeId + ":" + code)`, so `timingSafeEqual`; mã thô chỉ trong payload outbox mã hóa                               |
| Hạn          | 10 phút                                                                                                                                                                                                |
| Sai          | tối đa 5 lần; lần thứ 5 **vừa** `attempts 4→5` **vừa** đặt `locked_at` trong một UPDATE (M3)                                                                                                           |
| Một lần dùng | `consumed_at` trong cùng giao dịch ký; ký lỗi nghiệp vụ ⟹ hoàn tác ⟹ mã còn dùng được                                                                                                                  |
| Gửi lại      | mã mới ⟹ mã mở trước bị `superseded`; cách lần trước ≥ 60 giây; ≤ 5 mã/(hóa đơn, người ký)/giờ — kiểm **trong giao dịch có khóa hàng hóa đơn** (I3); ≤ 20 mã/tài khoản/giờ (`AccountRateLimiter`, phụ) |
| Gắn với      | hóa đơn + người ký + **phiên bản câu lúc gửi** + **email đã gửi** (`sent_to`, đầy đủ, bất biến — I10)                                                                                                  |
| Thư mã       | `actionTokenHash = null` (A13); người nhận = email đăng nhập lúc gửi; thư mã cũ có thể tới sau khi bị thay (worker chậm) ⟹ FE nói "dùng mã trong thư mới nhất" (M7)                                    |

**Thứ tự khóa thống nhất ở cả gửi và ký: hàng hóa đơn (`invoices.lock`, `purchase-invoice.repo.ts:373`) ⟹ hàng mã** (tránh deadlock, I3).

### 4.4. API

**Mới — `POST /api/v1/purchase-invoices/{id}/confirmation-challenges`** (`purchaseInvoiceConfirmationChallengeCreate`, `FINANCE`, không body):
201 `{ challengeId, expiresAt, resendAvailableAt, sentTo, statement: { version, text } }`. **Một giao dịch:** khóa hóa đơn ⟹ 404 `NOT_FOUND` ⟹ 409 `NOT_SUBMITTED`
⟹ 409 `SAME_PERSON` ⟹ 429 `SIGNING_CODE_RATE_LIMITED` (60 giây / 5 mã, `Retry-After` + `details.retryAfterSeconds`) ⟹ thay mã cũ, chèn mã, outbox, Audit. Hạn mức tài khoản
kiểm trước giao dịch.

**Đổi — `POST /api/v1/purchase-invoices/{id}/confirmation`** — body `{ challengeId?, code?, statementVersion?, statementAccepted? }` (tùy chọn ở schema để trả mã nghiệp vụ rõ).
**Một giao dịch, ném lỗi sau commit (C1):**

```text
outcome = runner.run(tx => {
  lock hóa đơn → NOT_FOUND / NOT_SUBMITTED / SAME_PERSON
  statementAccepted !== true                           → return REFUSE STATEMENT_NOT_ACCEPTED
  thiếu challengeId|code                                → return REFUSE SIGNING_CODE_REQUIRED
  SELECT challenge FOR UPDATE; không có / khác hóa đơn / khác người / hết hạn / consumed / superseded → return REFUSE SIGNING_CODE_EXPIRED
  locked                                                → return REFUSE SIGNING_CODE_LOCKED
  body.statementVersion ≠ challenge.statement_version hoặc ≠ CURRENT (I12) → return REFUSE STATEMENT_OUTDATED (details.currentVersion)
  mã sai → UPDATE attempts+1 (+locked_at khi =5), Audit SIGNING_CODE_REJECTED → return WRONG(attemptsLeft)   // commit
  mã đúng → luồng ký hiện có (lỗi nghiệp vụ ném ⟹ rollback, mã không bị tiêu) + bản ghi + consume + biên nhận → return SIGNED(row)
})
ngoài run: REFUSE ⟹ ném mã tương ứng (422); WRONG ⟹ SIGNING_CODE_INVALID (attemptsLeft > 0) hoặc SIGNING_CODE_LOCKED
```

Câu lưu vào bản ghi lấy theo `challenge.statement_version`. Giữ mọi bước cũ của `confirm` (khóa, `selfBeneficiary`, bản chụp F5, `settle`, `tell`).

**Đổi — `POST …/return`:** body giữ; ghi bản ghi `RETURNED`; không OTP.

**Response hóa đơn** (`detailSchema` `purchase-invoice.dto.ts:163-191`) thêm:

```ts
confirmation: { by: { employeeId, fullName, employeeCode, role: 'FINANCE' }, snapshot: boolean, at, statement: string|null,
                statementVersion: string|null, verifiedVia: 'EMAIL_OTP'|null, verifiedEmail: string|null } | null,
returned: { by: { employeeId, fullName, employeeCode, role }, snapshot: boolean, at, reason } | null,
exchange: { currency, rate, rateDate, source, netOriginal, cardFeeBp, exchangeRateId } | null,           // §3.6
```

`snapshot = false` ⟹ hóa đơn quyết trước gói, tên đọc hiện tại (M14). `decidedBy`, `decidedAt`, `returnReason` giữ.

**Mã lỗi mới** (`purchase-invoice.errors.ts:6-25`, HTTP `purchase-invoice.http-errors.ts:12-31`):

| Mã                           | HTTP | `details`                           |
| ---------------------------- | ---- | ----------------------------------- |
| `STATEMENT_NOT_ACCEPTED`     | 422  | —                                   |
| `STATEMENT_OUTDATED`         | 422  | `currentVersion`                    |
| `SIGNING_CODE_REQUIRED`      | 422  | —                                   |
| `SIGNING_CODE_INVALID`       | 422  | `attemptsLeft`                      |
| `SIGNING_CODE_EXPIRED`       | 422  | —                                   |
| `SIGNING_CODE_LOCKED`        | 422  | —                                   |
| `SIGNING_CODE_RATE_LIMITED`  | 429  | `retryAfterSeconds` + `Retry-After` |
| `EXCHANGE_CURRENCY_MISMATCH` | 422  | `currency`, `invoiceCurrency`       |
| `EXCHANGE_RATE_AFTER_ISSUE`  | 422  | `rateDate`, `issuedOn`              |
| `EXCHANGE_RATE_NOT_IN_TABLE` | 422  | `currency`, `rateDate`, `tableRate` |

### 4.5. Bản ghi quyết định bất biến

`purchase_invoice_decision_records` (một dòng/hóa đơn, cùng giao dịch `markConfirmed`/`markReturned`): `decision`, người (employee, account, `actor_role` **CHECK = 'FINANCE'** — M12,
họ tên + mã NV chụp lúc quyết), `decided_at`, `statement` + `statement_version` + `signing_challenge_id` + `verified_via = 'EMAIL_OTP'` + **`verified_email`** (I10) khi `CONFIRMED`;
`return_reason` khi `RETURNED`. Hóa đơn quyết trước gói: không viết bù.

### 4.6. Email — SMTP thật (Q-7 Owner)

**Mẫu thư** (thêm vào hạ tầng có sẵn, A13): `PURCHASE_INVOICE_SIGNING_CODE` (mã, hạn, số hóa đơn, nhà cung cấp, số VND, "không chia sẻ mã") và `PURCHASE_INVOICE_SIGNED_RECEIPT`
(tóm tắt hóa đơn + tỷ giá nếu có, câu nguyên văn + phiên bản, người ký, mã NV, vai, thời điểm, "mã xác thực đã gửi tới {verifiedEmail}", liên kết `APP_PUBLIC_URL`).
Người nhận biên nhận: người ký + người nộp (bỏ trùng; Q-5 = A).

**Hạ tầng SMTP thật trên VPS:**

| Hạng mục        | Đề xuất                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Provider        | **Giữ Resend** đang dùng (Owner Q-12): `SMTP_HOST=smtp.resend.com`, người gửi `@novaproj.site`, nodemailer SMTP chung — **không đổi code gửi**, không thêm provider                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Biến môi trường | `.env.app` VPS đã có `SMTP_*`; thêm `MAIL_ALLOWED_RECIPIENTS` (hai hộp demo), `EXCHANGE_RATE_SYNC_ENABLED`, `EXCHANGE_RATE_JSON_URL`, `EXCHANGE_RATE_XML_URL` (tùy chọn, mặc định nguồn VCB — R4-M4)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Miền gửi        | SPF/DKIM `novaproj.site` đã có (Owner)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **Chặn lộ thư** | **`MAIL_ALLOWED_RECIPIENTS`** (đúng địa chỉ, so sau `normalizeEmail`) **bắt buộc mỗi khi `SMTP_HOST` không phải máy cục bộ** (`localhost`, `127.0.0.1`, `::1`, `mailpit`, so **sau chuẩn hóa**: chữ thường, bỏ dấu chấm cuối, bỏ `[...]` IPv6; biến thể khác ⟹ bắt buộc) **hoặc khi có `SMTP_USER`/`SMTP_PASSWORD`** (host cục bộ là relay ra ngoài — R4-M1) — không chỉ production (R3-I3; env-schema kiểm). Dispatcher **chặn trước khi gửi** (`CANCELLED`, `RECIPIENT_NOT_ALLOWED`, không bounce) mọi người nhận ngoài danh sách. **Lớp chính vẫn là luật hủy miền dành riêng** (`.example`, `.test`, `.invalid`, `.localhost`) — Owner lần 4 **giữ `@saoviet.example`**. `MAIL_ALLOWED_RECIPIENT_DOMAINS` chỉ cho dev/staging |
| Hộp thư demo    | **Q-13 (Owner):** chỉ `NV-FIN1` (Owner giữ, 2FA) và `NV-ITA2` đổi sang **hai hộp thư thật khác nhau** qua biến seed `SEED_DEMO_FINANCE_EMAIL`, `SEED_DEMO_IT_EMAIL`; `MAIL_ALLOWED_RECIPIENTS` = đúng hai địa chỉ. Không `+alias` (`normalizeEmail` cắt `+…`, `src/core/email.ts:17-25`). Mọi tài khoản demo khác giữ `@saoviet.example` ⟹ thư bị hủy ⟹ chỉ `NV-FIN1` ký được trên VPS (README demo)                                                                                                                                                                                                                                                                                                                              |
| Kiểm trước demo | Owner gửi thử: đặt lại mật khẩu tài khoản Finance demo ⟹ thư tới hộp Finance demo; ký thử một hóa đơn ⟹ thư mã + biên nhận tới; xem `email_outbox.status = SENT`, không `FAILED`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Deploy          | `api` và `worker` **cùng image** (M6: worker cũ gặp mẫu thư mới ⟹ `TEMPLATE_UNKNOWN` vĩnh viễn)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Local           | Mailpit (`compose.yaml` profile `mail`, SMTP 1025 khớp mặc định `env-schema.ts:129`, UI 8025) — **chỉ local**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

### 4.7. Audit

| Hành động                                                                   | `after`                                                                                    |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `PURCHASE_INVOICE.SIGNING_CODE_SENT` (mới)                                  | `challengeId`, `expiresAt`, `statementVersion`, `sentToMasked`                             |
| `PURCHASE_INVOICE.SIGNING_CODE_REJECTED` (mới)                              | `challengeId`, `outcome` (`INVALID`/`LOCKED`), `attemptsLeft` — cùng giao dịch ghi lần sai |
| `PURCHASE_INVOICE.CONFIRMED` (đổi)                                          | thêm `decisionRecordId`, `statementVersion`, `statement`, `verifiedVia`, `challengeId`     |
| `PURCHASE_INVOICE.RETURNED` (đổi)                                           | thêm `decisionRecordId`                                                                    |
| `EXCHANGE_RATE.FETCHED` / `FETCH_REJECTED` / `FETCH_FAILED` (mới, hệ thống) | `rateDate`, số tiền tệ ghi/bỏ; tiền tệ + lý do; mã lỗi mạng (không chép thân phản hồi)     |

Không Audit/response/log nào chứa mã 6 số.

---

## 5. Phần C — Nhắc Finance

- Tham số `PURCHASE_INVOICE_CONFIRM_WORKING_DAYS`: nhóm **`BUDGET`** (M2; không có nhóm `PURCHASE`), `int 1..30`, mặc định 5, người sửa **Super Admin** (Finance không tự nới hạn của mình).
- `confirmDueOn = addWorkingDays(businessDateAt(submittedAt, tz), N, nonWorking)` (không đếm ngày nộp; Q-8 = A); quá hạn khi `SUBMITTED ∧ today > confirmDueOn`.
  Nộp T5 03/12/2026 ⟹ hạn T5 10/12 ⟹ quá từ T6 11/12.
- Quét theo giờ (5 phút đầu, 60 phút/lượt), một thông báo/hóa đơn (`eventKey = PURCHASE_INVOICE_CONFIRM_OVERDUE:<id>`), Finance dùng được; không có ⟹ không ai;
  lượt sau có Finance ⟹ báo được. Đổi tham số áp ngay.
- Danh sách: `confirmDueOn`, `confirmOverdue`; query `confirmOverdue` = `z.enum(['true','false'])` (M1; `false` = `SUBMITTED` chưa quá hạn). Lọc bằng ngưỡng ngày nộp,
  lùi `subtractWorkingDays` rồi đọc ngày nghỉ trong cửa sổ `2 × N + 30` ngày lịch (M8). Ngày nộp tính theo **múi giờ tổ chức** (M15).

## 6. Data model

`prisma/migrations/20261221000000_invoice_signing_records/migration.sql` (đổi ngày nếu `dev` đã có migration lớn hơn; không `GRANT`):

- `purchase_invoice_signing_challenges`: như bản 1.0 + **`sent_to text NOT NULL`**; CHECK `attempts 0..5`, tối đa một trong `consumed/superseded/locked`, `locked_at` ⟹ `attempts = 5`;
  trigger: không DELETE/TRUNCATE; UPDATE chỉ cho (a) `attempts` +1, (b) đặt **một** cột kết thúc từ NULL, (c) **(a)+(b)** khi `NEW.attempts = 5` và cột là `locked_at` (M3);
  các cột khác bất biến.
- `purchase_invoice_decision_records`: như bản 1.0 + **`verified_email`** (bắt buộc khi `CONFIRMED`), CHECK `actor_role = 'FINANCE'`; append-only; unique `purchase_invoice_id`.
- `purchase_invoice_exchange_records` (mới, §3.6): `purchase_invoice_id` unique FK, `currency char(3)` FK `currencies`, `rate numeric(20,10) > 0`, `rate_date date`, `source`
  (`RATE_TABLE`/`MANUAL`), `exchange_rate_id` FK `exchange_rates` (bắt buộc khi `RATE_TABLE`, null khi `MANUAL`), `net_original_minor bigint` (từ `exchange.netOriginal`), `card_fee_bp smallint NOT NULL DEFAULT 0 CHECK (card_fee_bp BETWEEN 0 AND 500)`; CHECK `currency <> 'VND'`; append-only. `exchange_rates` **không đổi** (bỏ `note`).
- `exchange_rates`: không đổi cột; enum `ExchangeRateSource` thêm `VCB` (migration riêng `…_exchange_rate_source_vcb`, chỉ `ALTER TYPE … ADD VALUE`, tách khỏi migration bảng vì PostgreSQL không cho dùng giá trị enum mới trong cùng giao dịch).
- `database-role-judgement.ts` `RUNTIME_TABLE_EXCEPTIONS`: `purchase_invoice_decision_records`, `purchase_invoice_exchange_records`: `['INSERT','SELECT']`;
  `purchase_invoice_signing_challenges`: `['INSERT','SELECT','UPDATE']`; `exchange_rates` — kiểm ma trận hiện hành, thêm `['INSERT','SELECT']` nếu chưa có.
- Không đổi `purchase_invoices` (guard giữ, A12).

## 7. Tổng hợp API

| Operation                                          | Đổi                                                                                                     |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `purchaseInvoiceReadingCreate`                     | body `requestId?`, `licenseLotId?`                                                                      |
| `purchaseInvoiceReadingGet`                        | `result.fields.*.reason?`, `fields.taxTotal?`, `result.taxLines?`, 2 mã `checks`; **`reading.prefill`** |
| `purchaseInvoicePreview/Submit/Resubmit`           | body `exchange?`; 422 `EXCHANGE_CURRENCY_MISMATCH`                                                      |
| `exchangeRateList` (mới, chỉ đọc)                  | §3.6; không có route ghi                                                                                |
| `purchaseInvoiceConfirmationChallengeCreate` (mới) | §4.4                                                                                                    |
| `purchaseInvoiceConfirm`                           | body (**phá vỡ** FE cũ ⟹ phát hành cùng FE)                                                             |
| `purchaseInvoiceReturn`, `Get`, kết quả ghi        | `confirmation`, `returned`, `exchange`                                                                  |
| `purchaseInvoiceList`                              | `confirmDueOn`, `confirmOverdue`; query `confirmOverdue`                                                |
| `operatingParameterList/Set`                       | `PURCHASE_INVOICE_CONFIRM_WORKING_DAYS`                                                                 |
| `inboxList`                                        | `PURCHASE_INVOICE_CONFIRM_OVERDUE`                                                                      |

`openapi.json`; `test/support/api-coverage-manifest-purchase.ts`; `test/support/openapi-example-route-codes-requests.ts:360-373`; `test/support/openapi-example-messages-purchase-invoice.ts:18-25` (I11).

## 8. Thông báo

`PURCHASE_INVOICE_CONFIRM_OVERDUE` — Finance — `purchaseInvoiceId`, `linkKind`, `servicePeriodMonth`, `dueOn` — đích `purchaseInvoiceGet` qua `subject` — "**Hóa đơn chờ ký quá hạn** —
Hóa đơn mua hàng {linkKind:enum} kỳ {servicePeriodMonth} đã quá hạn ký xác nhận chi ({dueOn:date}). Vui lòng đối chiếu và ký hoặc trả lại." Sửa `notifications.types.ts:207-219`,
`inbox/inbox.policy.ts:285`, `inbox/notification-text/notification-texts-licensing.types.ts` (sau `:295`), `notification-text.table.spec.ts`.

## 9. Audit — §4.7.

## 10. Test (spec cạnh file, assert `error.code`)

### 10.1. Unit (tóm tắt; chi tiết từng ca trong PLAN)

- `invoice-span.policy.spec.ts`: giữ value `FUTURE_DATE`/`SUM_MISMATCH`; `NOT_VERBATIM`/`AMBIGUOUS` null; số âm `-12.00`, `(12.00)`; `taxLines`; `TAX_RATE_MISMATCH` có dung sai;
  v1 không `taxLines`; JSON cũ parse.
- `ai-contract-v2.types.spec.ts`: hợp hai nhánh (v1 không `taxLines`, v2 bắt buộc `taxLines`); 4 dòng thuế ⟹ lỗi; số tệp fixture theo thư mục.
- `invoice-layout.policy.spec.ts` (mới): mỗi dạng D0–D8 một ca (theo EV-01…EV-17), tổ hợp D2+D3+D4+D6+D8 (EV-06), `SEAT_PURCHASE_LIKELY` (EV-05), D2 khác giá ⟹ trống `MIXED_LINES`, dòng `TAX` trong `lines` chuyển sang thuế.
- `invoice-prefill.policy.spec.ts`: C2 (bản cũ không `taxTotal` ⟹ `CHECK LEGACY_READING`; `taxTotal null`, `subtotal 300.000`, `total 330.000` ⟹ `CHECK TAX_NOT_FOUND`; `subtotal = total` ⟹ `OK`);
  I5 (`taxLines` thiếu tiền một dòng ⟹ dùng `taxTotal`, `CHECK`; lệch ⟹ số lớn hơn); I8 (tiền tệ null ⟹ `missing ['netAmount','unitPriceOriginal']`, không VND); "giá gồm thuế"
  (`subtotal`, `taxTotal` null, `total` có ⟹ `netAmount = total`, `CHECK`); Q-9 C (kỳ chờ sớm nhất của đích; không có ⟹ tháng `issuedOn`).
- `exchange-rate-sync.service.spec.ts` (mới, nguồn giả): JSON mẫu (USD `sell 26370.00`) ⟹ ghi `VCB` 26370; khóa lạ ⟹ bỏ cả lượt; `"0.00"` ⟹ bỏ; lệch 25 % so lần trước ⟹ `FETCH_REJECTED`; `Date` cũ 5 ngày ⟹ bỏ cả lượt; thân > 64 KiB / timeout ⟹ lỗi, thử lại; XML dự phòng `Sell="26,370.00"` ⟹ 26370; XML có `<!DOCTYPE`/entity ⟹ không phân giải; chạy lại cùng ngày ⟹ no-op. **R4-I2:** ngày bù rơi vào Chủ nhật ⟹ không hỏi; nguồn trả `Date` sớm hơn ngày hỏi ⟹ `NOT_PUBLISHED`, lần khởi động sau không hỏi lại; lượt 17:00 cũng bù; mốc 5 phút tính cả lần bị từ chối. **Thêm (R3):** chuyển hướng 302 ⟹ lỗi (không theo); thân luồng vượt 64 KiB ⟹ dừng đọc; XML `DateTime` `12/2/2026 3:58:02 PM` ⟹ 2026-12-02 (không phải 12/02 kiểu ngày/tháng); ±20 % so **trung vị 5 dòng gần nhất** (một dòng sai trước đó không khóa mãi); 3 lượt liền bị từ chối ⟹ `FETCH_REJECTED_REPEATEDLY`; bù: thiếu 3 ngày trong 10 ⟹ 3 request cách ≥ 5 phút, ngày nguồn khác ngày hỏi ⟹ bỏ; khởi động lại liên tục ⟹ không gọi dày hơn 5 phút; dòng `MANUAL` cùng ngày ⟹ không ghi đè; chọn tỷ giá lấy được dòng `MANUAL` (R3-I1).
- `invoice-fx.policy.spec.ts` (mới): USD 20.00 × 26 350,5 ⟹ 527 010 đ (làm tròn nửa lên); không tỷ giá trong 7 ngày ⟹ `EXCHANGE_RATE_MISSING`; tỷ giá ngày sau `issuedOn` không dùng;
  JPY (minorUnit 0) đúng.
- `invoice-tax-classification.policy.spec.ts`: nhãn "VAT (10%)", "Thuế GTGT", thuế không nhãn (chỉ `taxTotal`), nhiều dòng GST+PST ⟹ **mọi** dòng `deductible false`, `SAFE_DEFAULT`, `CHECK`, `TAX_NOT_DEDUCTIBLE_DEFAULT`; không gọi hồ sơ thuế (R3-I5).
- `signing-code.policy.spec.ts`, `purchase-invoice-signing.service.spec.ts`, `purchase-invoice-confirmation.service.spec.ts`: như bản 1.0 + `STATEMENT_OUTDATED` khi mã phát ở v1 mà
  `CURRENT` = v2 (I12); `verified_email` lưu; mã không xuất hiện trong JSON Audit/response (assert chuỗi).
- `email-dispatcher.service.spec.ts`: thư tới `@saoviet.example` ⟹ hủy; địa chỉ thật ngoài allowlist ⟹ `CANCELLED RECIPIENT_NOT_ALLOWED` (chặn trước khi gửi); env: `SMTP_HOST=smtp.resend.com` + `NODE_ENV=development` thiếu `MAIL_ALLOWED_RECIPIENTS` ⟹ không khởi động; `SMTP_HOST=localhost` ⟹ không bắt buộc; địa chỉ ngoài `MAIL_ALLOWED_RECIPIENTS` **cùng miền** với địa chỉ được phép ⟹ hủy; trong danh sách ⟹ gửi; miền con `a.gmail.com` không khớp `gmail.com`; env-schema: production thiếu cả hai biến ⟹ không khởi động (R2-I2).
- `invoice-layout.policy.spec.ts`: các câu R2-C1 ("Phí thuê bao…", "Khoản phí…", "từ ngày…", "(30 days)"), rebill kỳ trước ⟹ `ADJUSTMENT`, đích `REQUEST` hai dòng khớp ⟹ trống, `SEAT_PURCHASE_LIKELY` chỉ với `SUBSCRIPTION` (R2-I5).
- `invoice-span.policy.spec.ts` + `invoice-prefill.policy.spec.ts`: `-30.000`/`(30.000)` VND; `subtotal` ≤ 0 ⟹ `CREDIT_NOTE` (R2-I6). `invoice-fx.policy.spec.ts`: phí thẻ 250 bp ⟹ 527 010 × 1,02 làm tròn từng ô; nộp `RATE_TABLE` sai số bảng ⟹ `EXCHANGE_RATE_NOT_IN_TABLE`; `rateDate > issuedOn` ⟹ `EXCHANGE_RATE_AFTER_ISSUE` (R2-I3, R2-I4).
- `purchase-invoice-confirm-due.policy.spec.ts`: ví dụ §5; nộp 23:30 và 00:30 giờ VN (M15).

### 10.2. Integration (CI)

- Ký: đường đủ; **10 lần sai song song** ⟹ đúng 5 `INVALID`/`LOCKED`, không 500, `attempts = 5`, `locked_at` đặt (C1); **hai lần gửi mã song song** ⟹ 201 + 429, đúng một mã mở (I3);
  đua hai lần ký đúng mã ⟹ 201 + 409; append-only; CHECK hình bản ghi.
- Tỷ giá: nhập tỷ giá ⟹ prefill quy đổi; nộp có `exchange` ⟹ bản ghi tỷ giá; `currency` lệch ⟹ 422.
- Bản đọc: JSON v1 **lấy từ seed v5b** ⟹ có `result` + `prefill`; F5 của bản đọc v2 không đổi.
- Nhắc: `submitted_at` đặt lúc **chèn** fixture (không UPDATE, I4); tham số 5 ⟹ 1 ⟹ lượt sau ra thông báo.
- Helper `signPurchaseInvoice` chuyển 12 file ký cũ **cùng commit** bật body (I11).

### 10.3. Ca biên (Review Focus)

1. Hai tab ký ⟹ mã cũ `SIGNING_CODE_EXPIRED`.
2. Mã đúng + `NO_PLACE` ⟹ mã không bị tiêu.
3. Lần sai đồng thời không vượt 5 (C1).
4. Tiền tệ không đọc được không bao giờ thành VND; hóa đơn ngoại tệ không có tỷ giá ⟹ ô VND trống.
5. Hóa đơn có proration/credit không bị cộng thành số lượng giả (I6).

## 11. Tác động FE và mô tả API

- **Form IT:** tự đọc sau `documentComplete`; `form = prefill.body`; ô `CHECK` vàng + câu lý do; `missing` đỏ; bảng `lines` có cột **loại dòng**; khối **tỷ giá** (tiền tệ, tỷ giá,
  ngày, nguồn) sửa được ⟹ tính lại VND bằng hàm thuần trong mô tả API, gửi `source: 'MANUAL'`; cảnh báo `NUMBER_TAKEN`, `SEAT_PURCHASE_LIKELY` (mở chọn lần mua); tự Xem trước khi
  `missing` rỗng; khi nộp thêm `documentIds`. Bỏ `prefillFromReading` (§9.3 tài liệu cũ).
- **Finance:** xem tỷ giá đã lấy (chỉ đọc, nguồn VCB) và đặt `FX_CARD_FEE_BP` ở màn tham số; hộp thoại ký (câu đúng chữ BE, tick, mã, gửi lại theo `resendAvailableAt`, 10 mã lỗi); khối xác nhận (người, mã NV, vai,
  thời điểm, câu, "xác thực qua email {verifiedEmail}", `snapshot=false` ⟹ "ký trước khi có cam kết"); khối tỷ giá ở chi tiết; huy hiệu/lọc "Quá hạn ký".
- **Phát hành:** FE ký cùng đợt BE.
- **Mô tả API (Docs repo):** `flows/purchase-invoice.md`, `flows/ai-assist.md` §5.3/§5.7/§9.3, `reference/*` sinh lại, `catalog/errors.md`, `catalog/notifications.md`, `enums.md`
  (`LineKind`, `InvoiceLayout`, `PrefillReason`), `reference/settings-and-money.md` (tỷ giá), `changes/2026-12-xx-invoice-one-touch.md`, `demo/scenarios.md`.

## 12. Seed demo v5b

| Việc                                                                                                                                                                                                                                                              | Ghi chú                                                                    |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Ký `W8-INV-01/02/03/09` qua đường mới: cổng `DemoAccountsPort.readSigningCode(challengeId)` đọc dòng outbox theo `email_outbox_id` và giải mã — đồ thị CLI phải nạp `PayloadCipher` + `OUTBOX_PAYLOAD_KEY` (A18); ghi `docs/rules/operational-commands.md` (D-44) | thư mã/biên nhận của seed tới địa chỉ ngoài allowlist ⟹ chặn trước khi gửi |
| Tỷ giá USD/EUR/AUD/JPY cho 10 ngày **trước hôm nay** (không ghi hôm nay để job ghi được, R3-I1): cổng trong tiến trình gọi **cùng service ghi của job** với dữ liệu fixture, `source = MANUAL` (không ghi `VCB` — sai nguồn); `FX_CARD_FEE_BP` giữ 0              | job VCB tắt khi seed                                                       |
| `W9-INV-11` (VND, GTGT 10 %, `SUBMITTED`) và `W9-INV-12` (USD, gói + proration, `SUBMITTED`, có `exchange`)                                                                                                                                                       | demo `prefill` + F5 + khối tỷ giá                                          |
| **Không** lùi `submitted_at` (trigger guard, I4): demo "quá hạn ký" bằng tham số — seed ≥ 2 ngày làm việc trước demo, hôm demo Super Admin đặt tham số = 1 (có lý do)                                                                                             | kịch bản ghi ở README                                                      |
| Email demo thật: `NV-FIN1` ⟹ `SEED_DEMO_FINANCE_EMAIL`, `NV-ITA2` ⟹ `SEED_DEMO_IT_EMAIL` (hai hộp **khác nhau**, không `+alias`; Q-13)                                                                                                                            | mọi tài khoản khác giữ `@saoviet.example` (Owner lần 4)                    |
| `pnpm seed:invoice-samples` xuất PDF mẫu EV-01…EV-17 (dấu hiệu giả lập) để IT tải lên ở `SIMULATED`                                                                                                                                                               | demo một chạm không cần Modal                                              |

VPS: deploy ⟹ seed lại; bật SMTP theo §4.6.

## 13. QĐ mới (tạm; Owner đánh số `QĐ-121+`)

| Tạm     | Nội dung                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Sửa/làm rõ                             |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| QĐ-INV1 | Nhập một chạm: BE trả khối gợi ý; điền mọi ô đọc được; kỳ suy từ kỳ chờ của đích rồi tới ngày hóa đơn; nguồn tiền mặc định _Thẻ công ty_; IT vẫn bấm Nộp                                                                                                                                                                                                                                                                                                                                                          | làm rõ `QĐ-115ai`                      |
| QĐ-INV2 | Thuế AI đọc trên hóa đơn **luôn** ghi không khấu trừ, tô kiểm, không dùng hồ sơ thuế nhà cung cấp (Owner lần 4); chấp nhận lệch với ước tính thuế 0 lúc duyệt                                                                                                                                                                                                                                                                                                                                                     | làm rõ `FR-5.13`(3); cạnh QĐ no-tax    |
| QĐ-INV3 | **Tự quy đổi ngoại tệ**: job nền lấy tỷ giá **bán** công khai Vietcombank mỗi ngày + bù tối đa 10 ngày thiếu lúc khởi động (nguồn `VCB`, kiểm khoảng hợp lý, Audit); tỷ giá mọi nguồn ≤ 7 ngày trước **ngày hóa đơn**; không có ⟹ ô VND trống; cộng phí thẻ `FX_CARD_FEE_BP` (Finance, mặc định 0); ghi tỷ giá + nguồn + ngày + phí vào hóa đơn; `RATE_TABLE` phải đúng số bảng; IT sửa được; không màn nhập tỷ giá. Giới hạn: hóa đơn phát hành hơn 10 ngày trước lần đầu job chạy không có tỷ giá ⟹ IT nhập VND | **sửa `QĐ-111an`**, **sửa `QĐ-115ai`** |
| QĐ-INV4 | Luật theo **dạng hóa đơn** (§3.7): số lượng/đơn giá chỉ từ dòng gói; proration/credit/giảm giá/usage chỉ vào tiền; lưu từng dòng để sau                                                                                                                                                                                                                                                                                                                                                                           | làm rõ `QĐ-115p`, `QĐ-115am`           |
| QĐ-INV5 | Ký có cam kết + OTP email mọi lần ký; bản ghi bất biến gồm email đã nhận mã; biên nhận email; trả lại không OTP                                                                                                                                                                                                                                                                                                                                                                                                   | sửa `QĐ-53a`, `QĐ-111u`                |
| QĐ-INV6 | Câu cam kết là hằng số có phiên bản                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | mới                                    |
| QĐ-INV7 | Nhắc Finance: tham số 5 ngày làm việc (Super Admin sửa), không đếm ngày nộp, một thông báo/hóa đơn                                                                                                                                                                                                                                                                                                                                                                                                                | thực hiện `QĐ-115an`, `QĐ-103w`        |
| QĐ-INV8 | Thư qua Resend (`@novaproj.site`); `MAIL_ALLOWED_RECIPIENTS` bắt buộc mỗi khi SMTP không phải máy cục bộ, chặn trước khi gửi; giữ email seed `@saoviet.example` (thư bị hủy), chỉ hai tài khoản demo có hộp thật khác nhau (Finance 2FA)                                                                                                                                                                                                                                                                          | mới (vận hành)                         |
| QĐ-INV9 | Prompt hóa đơn `inv-prompt-v3` gộp G5; deploy AI chỉ khi eval đạt ngưỡng                                                                                                                                                                                                                                                                                                                                                                                                                                          | thay G5 của `ai-upgrade-2026-12-01`    |

## 14. Tiêu chí nghiệm thu

1. EV-01 (`PDF_TEXT`): `prefill.missing = []`, preview 200 không sửa.
2. Job VCB (nguồn giả lập trong test) ghi tỷ giá `VCB`; EV-03 ⟹ `netAmount` quy đổi đúng, `exchange.source = RATE_TABLE`; không tỷ giá trong 7 ngày ⟹ `missing ['netAmount']`; phản hồi ngoài khoảng hợp lý ⟹ không ghi, Audit `FETCH_REJECTED`.
3. EV-05 ⟹ `SEAT_PURCHASE_LIKELY`; EV-06 ⟹ số lượng chỉ từ New charges; EV-11 ⟹ D8, `CAD` (D-1 được Owner duyệt 03/12).
4. Schema v1 và v2 đều parse; eval v3 đạt ngưỡng §3.2.3 (**chưa xác minh** tới khi có báo cáo).
5. Ký không body ⟹ 422 `STATEMENT_NOT_ACCEPTED`; 10 sai song song không vượt 5, không 500; ký đúng ⟹ `confirmation` đủ + `verifiedEmail`.
6. VPS: thư mã + biên nhận tới hộp thư demo (`email_outbox.status = SENT`); thư tới `.example` `CANCELLED`.
7. Quá hạn ⟹ `confirmOverdue true`, 1 thông báo sau 2 lượt quét.
8. Mọi job `ci.yml` xanh; seed chạy lại xanh trên DB Docker tạm.

## 15. Ranh giới

- **Luôn:** assert `error.code`; giữ mọi kiểm tra cũ của ký; khóa JSON mới tùy chọn; không ghi mã OTP vào log/Audit/response; khóa hóa đơn trước mã; quick-check trước commit.
- **Hỏi trước:** đổi luật khớp/số kỳ vọng; lấy tỷ giá từ mạng ngoài; đổi hình `purchase_invoices`; seed ghi thẳng DB ngoài §12; gửi thư tới miền ngoài danh sách.
- **Không:** tự nộp; mặc định VND khi không đọc được tiền tệ; ghi mã thô; Mailpit/gom thư trên VPS; push `dev`/`main`; nới gate; integration local khi chưa được phép.

## 16. Rủi ro

| Rủi ro                                                | Mức | Giảm                                                                                                        |
| ----------------------------------------------------- | --- | ----------------------------------------------------------------------------------------------------------- |
| AI v3 lên trước BE B1 / rollback sai thứ tự           | Cao | §3.2.4; CK-AI                                                                                               |
| FE ký cũ gãy                                          | Cao | phát hành cùng FE                                                                                           |
| Thư không tới / vào spam trên VPS                     | Cao | provider + SPF/DKIM; kiểm thử trước demo (§4.6)                                                             |
| Model 4B bỏ sót `taxLines`/dòng âm                    | TB  | C2 đẩy `CHECK`; eval có ngưỡng; `taxTotal` dự phòng                                                         |
| Luật dạng sai với Zoom/Canva/Adobe (chưa có tài liệu) | TB  | Q-11 hóa đơn thật; ô `CHECK` khi có dòng không phải `PLAN`                                                  |
| Nguồn VCB đổi hình/ngừng, hoặc trả số sai             | TB  | zod strict + khoảng hợp lý + XML dự phòng; thiếu tỷ giá ⟹ ô VND trống, IT nhập theo sao kê; Audit `FETCH_*` |
| Lệch thực chi vs duyệt do thuế (`NO_PROFILE`)         | TB  | chấp nhận (§3.5, Owner lần 4); IT chuyển sang khấu trừ khi chắc chắn                                        |
