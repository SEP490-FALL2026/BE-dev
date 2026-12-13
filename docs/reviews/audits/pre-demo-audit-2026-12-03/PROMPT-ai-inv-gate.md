# Prompt — đưa AI đọc hóa đơn `inv-prompt-v4` qua cổng bằng luật BE (ai-inv-gate)

> **Người làm: Owner (qua Codex).** Dán nguyên văn. Phiên bản: **ai-inv-gate 1.1** (đã qua 1 review Opus). Hai repo (BE + AI). Demo 07/12/2026 — BE code + CI **04/12**,
> eval **tối 04/12 hoặc sáng 05/12**, deploy AI **05/12** (sau khi BE đã merge + deploy). Không đạt trước **05/12 tối** ⟹ demo giữ `inv-prompt-v1` (Owner chốt).

Trả lời tiếng Việt; giữ tiếng Anh cho tên file, hàm, lệnh, commit message.

## Đọc trước (bắt buộc)

1. Thiết kế + quyết định: `docs/reviews/audits/pre-demo-audit-2026-12-03/AI-INV-PATH.md` trên `origin/dev` (`git fetch origin` rồi `git show origin/dev:<path>`) — §0 vì sao scorer cũ
   không mô phỏng BE, §1 phân loại ô sai, §2 luật R1–R7, §2.1 điều kiện cổng, §2.3 đáp án D-1. **Owner duyệt 03/12 cả 5 điểm §5:** (1) cổng chấm theo BE kèm
   `downgradedCorrect = 0` + độ phủ `VERIFIED`; (2) EV-11 `header.currency` = `CAD`; (3) làm đủ R1–R7; (4) `outsideSpans` chỉ báo cáo; (5) không đạt tối 05/12 ⟹ giữ v1.
2. Kết quả eval: nhánh AI `origin/feat/inv-prompt-v4` `eval/reports/2026-12-03-inv-v4-run{1,2,3}.*`; báo cáo `D:/FPT/FALL2026/NOTE MD/logs-ai-inv-v4.txt`; D-n
   `docs/OVERNIGHT-DECISIONS-inv-v4.md` trên nhánh đó.
3. BE: `src/modules/ai-assist/invoice-reading/invoice-span.policy.ts` (`spanToValue`, `mapInvoice`), `invoice-reading/prefill/invoice-prefill.policy.ts`,
   `invoice-reading/invoice-reading-run.service.ts`, `invoice-layout.policy.ts`; SPEC hóa đơn `docs/reviews/packages/invoice-one-touch-2026-12-03/SPEC.md` §3.2, §3.7. AI: `eval/eval_invoice_v3.py`,
   `README.md` §5a (app dev).
4. Skill: `superpowers:systematic-debugging`, `superpowers:test-driven-development`, `superpowers:verification-before-completion`; repo BE `be-quick-check`.

## LUẬT CỨNG

1. Không đổi contract BE ↔ AI (schema v2) hay contract API cho FE; luật mới dùng `reason` sẵn có (vd. `AMBIGUOUS`). Không đổi nghiệp vụ ngoài phạm vi dưới đây ⟹ ghi `D-n` vào
   `docs/reviews/audits/pre-demo-audit-2026-12-03/DECISIONS-ai-inv-gate.md` (nhánh BE), giữ hành vi cũ.
2. Không nới test/gate/manifest để qua; không xóa test; test lỗi assert mã; spec cạnh file (BE). Đổi đáp án đã duyệt (D-1) **không phải** nới test — ghi D-n.
3. Kiểm nhanh BE theo `be-quick-check` (+ `pnpm test:scripts` cho script mới); không chạy `pnpm check`/`test:http`/integration đầy đủ local; CI GitHub sau commit cuối. AI:
   `pytest -q`, `ruff check .`, `ruff format --check`.
4. Push nhánh mình; không PR, không push `dev`/`main`; **không `modal deploy` app demo** (chỉ app dev `AI_APP_NAME=saas-sentry-ai-dev`, như `README.md` §5a; thiếu biến này là deploy
   nhầm app demo — cấm). Bí mật không in ra log/báo cáo. Commit nhỏ tiếng Anh có mô tả, không attribution AI.
5. Chạy qua đêm: cần chọn ⟹ phương án an toàn nhất, ghi D-n, làm tiếp; chỉ dừng khi phải xóa test/code, đổi nghiệp vụ, push `dev`/`main`, deploy app demo.

## Phần 1 — BE (nhánh `fix/inv-span-guards` từ `origin/dev`, worktree `D:/FPT/FALL2026/Code/inv-span-guards`)

**Luật R1–R7** (theo `AI-INV-PATH.md` §2), mỗi luật một commit + unit test cạnh file (ca dương + ca âm "không hạ ô đúng"):

- **R1** (`invoice-span.policy.ts`) `unitPrice` trùng chữ `amount` mà số đó **không có lần in riêng** (đếm lần in theo ranh giới số, so với các span tiền khác cùng chữ) ⟹ `unitPrice`
  `NEEDS_CHECK`.
- **R2** (`invoice-span.policy.ts`) `description` là tiền tố bị cắt của chuỗi trên cùng dòng (mất token cuối trước cột số; xét span thô, độc lập OCR) ⟹ `NEEDS_CHECK` reason
  `AMBIGUOUS`; và `invoice-reading-run.service.ts` `matchSubscriptionLine` (~`:343`): ô `description` có reason `AMBIGUOUS` ⟹ trả `null` (không gợi ý `subscriptionLineId`); spec cạnh file.
- **R4** nhãn thuế: bỏ phần thuế suất ở cuối khi so/hiển thị theo §2. **R5** bỏ dòng thuế bằng tổng các dòng thuế còn lại. **R6** `-X` và `(X)` cùng nguyên văn. **R7** số khớp theo
  **ranh giới** (chặn `20` lấy từ `2026`).
- **Prefill** (`invoice-prefill.policy.ts`): thêm cờ nội bộ `needsCheck` vào `unitPrice` của `LayoutResult`, gán ở `deriveUnitPrice` (~~`:177`) và `resolveQuantityAndPrice`
  (~~`:287`); `resolveQtyAndPriceCells` dùng cờ đó ⟹ ô `unitPriceOriginal` thành `CHECK` (không đổi API).
- Export `invoiceLocale` (hiện private, `invoice-reading-run.service.ts:41`) **không đổi hành vi** để script dùng.
- Test HTTP: `test/http/ai-assist/invoice-reading.http-spec.ts` thêm 1 ca câu trả lời AI giả lập có lỗi R1 + R2 ⟹ prefill `CHECK`, không `VERIFIED` sai (chạy trên CI).

**Script chấm theo BE** `scripts/dev/score-invoice-eval.ts` (chạy `pnpm exec ts-node`, cần `prisma:generate`): đọc `*.cases.jsonl` (bỏ dòng `meta` đầu file) +
`test/fixtures/invoice-samples/samples.json`.

- Áp `invoiceLocale` ⟹ báo `droppedByLocale`. Map **cả đáp án lẫn câu trả lời** bằng `mapInvoice(parsed, sample.locale, '2026-12-15', answer.textSource)` (dùng `textSource` của câu
  trả lời).
- Chỉ chấm ô: header `vendorInvoiceNumber`, `issuedOn`, `currency`, `subtotal`, `taxTotal`, `total`; mỗi `lines[i]` 5 ô; mỗi `taxLines[i]` 3 ô; bỏ ô dẫn xuất và ô MANUAL; ghép dòng
  theo chỉ số.
- `verifiedWrong`: ô trả lời `VERIFIED` mà value khác đáp án (đáp án không có ô đó hoặc null cũng tính sai). `downgradedCorrect`: ô đáp án `VERIFIED`, ô trả lời ≠ `VERIFIED` nhưng cùng
  value. Độ phủ = ô `VERIFIED` đúng / ô `VERIFIED` của đáp án. `taxLines` đúng: cùng số dòng, `amount`, `rate` khớp value, `label` khớp sau R4 — tính trên EV-01/02/06/08/12/13.
  Latency = trường `seconds` của cases. `outsideSpans` chỉ báo cáo.
- **Cổng** = 17/17 HTTP 200 và `parseStatus` `OK` **và** `verifiedWrong == 0` **và** `downgradedCorrect == 0` **và** `taxLines` 6/6 **và** latency max < 100 s. Script **thoát mã ≠ 0
  khi trượt**; in danh sách từng ô `verifiedWrong`/`downgradedCorrect` (mẫu, ô, trả lời, đáp án) và SHA BE dùng để chấm.
- **Tự chấm đáp án** (đáp án làm câu trả lời) phải ra `downgradedCorrect = 0`, `verifiedWrong = 0`.
- Test: `scripts/verify/score-invoice-eval.test.mjs` (`pnpm test:scripts`) gọi script trên 2 file jsonl nhỏ (1 đúng, 1 sai), assert JSON xuất ra và mã thoát; thêm 1 dòng vào bảng
  `scripts/README.md`; chạy prettier (`rules:format` kiểm file này).

**D-1:** EV-11 trong `test/fixtures/invoice-samples/samples.json`: `parsed.header.currency.text` = `CAD`, `expected.currency` = `"CAD"`, `expected.layouts` = `["D1","D8"]`
(`warnings` lấy theo kết quả `invoice-layout.policy.ts`), sửa `description`; sửa spec `invoice-layout.policy.spec.ts:137` cho đúng D8; SPEC hóa đơn `:378` và `:660` (EV-11 ⟹ D8, `CAD`).
SHA-256 tính bằng `git show HEAD:<path> | sha256sum` (không tính trên file làm việc vì CRLF).

Chạy script trên 3 file cases v4 lượt 1/2/3 có sẵn ⟹ ghi kết quả (thiết kế dự đoán 0/0/0 sai). CI xanh sau commit cuối ⟹ **báo điều phối** (review + PR).

## Phần 2 — AI (nhánh `feat/inv-prompt-v4`, HEAD `210071e` = prompt lượt 1, worktree `D:/FPT/FALL2026/Code/ai-inv-v4`)

- **Không** đổi prompt (giữ bản lượt 1). D-1: sửa `tests/fixtures/invoice_samples/samples.json` giống **từng byte** bản BE (so SHA bằng `git show HEAD:<path> | sha256sum` ở cả hai repo).
- Ghi trong `README.md` §5a: cổng quyết định bằng script BE `scripts/dev/score-invoice-eval.ts`; scorer Python giữ để tham khảo.
- `eval/smoke_w5.py` còn in cứng `inv-prompt-v3` (D-2) ⟹ lấy nhãn từ câu trả lời.

## Phần 3 — eval (khi nhánh BE phần 1 có CI xanh)

`AI_APP_NAME=saas-sentry-ai-dev uv run modal deploy modal_app.py` ⟹ `/v1/warmup` ⟹ `uv run python -m eval.eval_invoice_v3 --base-url <dev URL> --save-cases
eval/reports/<date>-inv-v4-gate-runN.cases.jsonl --out eval/reports/<date>-inv-v4-gate-runN.md` ⟹ chấm bằng script BE **trên SHA nhánh BE** (ghi SHA) ⟹ `uv run modal app stop
saas-sentry-ai-dev`. Chi tiêu `modal billing summary` trước/sau; dừng và báo nếu vượt $2. Tối đa **3 lượt**. **Đạt = 2 lượt liên tiếp trên cùng commit AI, không sửa gì giữa hai lượt.**
Sau khi BE merge vào `dev`: **chấm lại miễn phí** các file cases đó trên SHA `dev` — con số này mới là kết quả cổng. Đạt ⟹ **dừng, báo** (điều phối review; Owner quyết deploy app
demo từ commit v4 — không phải từ `main` — chỉ sau khi BE đã deploy). Không đạt sau 3 lượt ⟹ dừng, báo; demo giữ v1.

## Báo cáo — ghi đè `D:/FPT/FALL2026/NOTE MD/logs-ai-inv-gate.txt`

Mỗi phần: xong/dở/chặn, hash, file chính, test mới (tên + chứng minh gì), lệnh kiểm + kết quả; CI BE cuối + từng job; kết quả script BE (SHA BE) trên lượt 1/2/3 cũ, trên tự chấm
đáp án, và trên từng lượt eval mới (`verifiedWrong`, `downgradedCorrect`, độ phủ, `taxLines`, `outsideSpans`, `droppedByLocale`, latency, sha commit AI, danh sách ô sai); chi tiêu;
D-n; `git log --oneline` mỗi nhánh.
