# Progress — invoice-one-touch (SPEC 2.4 / PLAN 2.4)

- **BE branch:** `feat/invoice-one-touch` (base `origin/dev` `84282c356`)
- **AI branch:** `feat/inv-prompt-v3` (base `origin/main` `eb70e53`, đã có PR #5 `fix/ocr-deskew`)

## Bảng trạng thái task

| Task | Nhánh | Trạng thái | Ghi chú kiểm chứng |
| :--- | :--- | :--- | :--- |
| B1 | `feat/invoice-one-touch` | DONE (`d375e0bae`) | `inv-schema-v2` + `taxLines` (max 3), golden v2 SHA-256 khớp AI |
| B2 | `feat/invoice-one-touch` | DONE (`7b7dbbd1d`) | `fieldSchema.reason?`, giữ value `FUTURE_DATE`/`SUM_MISMATCH`/`OCR`, số âm/ngoặc đơn, `TAX_TOTAL_MISMATCH`/`TAX_RATE_MISMATCH` |
| B3 | `feat/invoice-one-touch` | DONE (`5db8a7192`) | `requestId?`/`licenseLotId?`, gợi ý dòng theo accent-folded containment |
| I1a | `feat/invoice-one-touch` | DONE (`f786148be`) | `MAIL_ALLOWED_RECIPIENTS` allowlist + Mailpit profile `mail` trong `compose.yaml` |
| I1b | `feat/invoice-one-touch` | DONE (`52c9bba2c`) | Tài liệu Resend allowlist & exchange rate sync trong `docs/guides/containers.md` |
| B7 | `feat/invoice-one-touch` | DONE (`4b00d61b8`) | Migration `20261221000000_invoice_signing_records`, 3 bảng + trigger append-only/attempts |
| B8 | `feat/invoice-one-touch` | DONE (`b2769ab4d`) | `POST /purchase-invoices/:id/confirmation-challenges`, OTP HMAC-SHA256, `PI-SIGN-1`, email templates |
| B9 | `feat/invoice-one-touch` | DONE (`8108c6bb6`) | Ký 1 giao dịch + 12 file test chuyển đổi + concurrency integration spec + sửa gate `api-collection-contract` |
| B11 | `feat/invoice-one-touch` | DONE (`e9b00d113`) | `PURCHASE_INVOICE_CONFIRM_WORKING_DAYS`, `confirmDueOn`/`confirmOverdue` + filter |
| B12 | `feat/invoice-one-touch` | DONE (`ac3685b50`) | Thông báo `PURCHASE_INVOICE_CONFIRM_OVERDUE` + sweeper mỗi giờ |
| B4 | `feat/invoice-one-touch` | DONE (`aa7fba20b`) | `invoice-layout.policy.ts` (giữ dấu tiếng Việt, D0–D8) + `samples.json` EV-01..17 |
| S2 | `feat/invoice-one-touch` | DONE (`3876c2848`) | `pnpm seed:invoice-samples` xuất 17 PDF mẫu giả lập |
| B5 | `feat/invoice-one-touch` | DONE (`5652d7d63`) | VCB JSON/XML sync + `boundedFetch` + `GET /exchange-rates` + `FX_CARD_FEE_BP` + `convertToVnd` |
| B6 | `feat/invoice-one-touch` | DONE (`51c4cb381`) | `prefill` trong `purchaseInvoiceReadingGet`, thuế luôn `SAFE_DEFAULT`/`CHECK` |
| B10 | `feat/invoice-one-touch` | DONE (`5b6de2fc4`) | Khối `confirmation`/`returned`/`exchange` trên detail + validate & lưu `exchange` đúng thứ tự SPEC §3.6(6) |
| S1 | `feat/invoice-one-touch` | DONE (`cf0050787`) | Seed demo v5b: ký OTP qua `readSigningCode`, 40 tỷ giá `MANUAL` 10 ngày trước hôm nay, `W9-INV-11`/`12`, `SEED_DEMO_*_EMAIL` |
| AI1 | `feat/inv-prompt-v3` | DONE (`48d0cea`) | `inv-schema-v2` + `taxLines`, golden v2 SHA-256 khớp BE (244 passed, ruff clean) |
| AI2 | `feat/inv-prompt-v3` | DONE (`0716463`) | `inv-prompt-v3` gộp G5 + taxLines (245 passed, ruff clean) |
| AI3 | `feat/inv-prompt-v3` | DONE (`f60b30f`) | Canonical `samples.json` khớp SHA-256 BE + `eval/eval_invoice_v3.py` + 11 unit tests (256 passed, ruff clean, `--dry-run` PASS) |
| AI4 | — | SKIPPED (Owner deploy) | Không chạy `modal deploy` theo chỉ đạo |
| B13 / D1 / D2 | — | SKIPPED | Dành cho điều phối / phiên Docs riêng theo chỉ đạo |
