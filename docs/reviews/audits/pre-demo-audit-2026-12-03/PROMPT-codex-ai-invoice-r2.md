# Prompt Codex — AI hóa đơn lượt 2: bộ hóa đơn thật dùng lâu dài + dọn nợ nhỏ (I-2, M-1…M-4, OTP hóa đơn, OCR)

> Phiên bản 1.2 — 04/12/2026 (1.0 + review Opus: B1 ràng buộc an toàn, B2/B4/B5/B6 đúng code `origin/dev`, Phần C thêm công cụ đo bộ thật vì
> `eval_invoice_v3.py` và scorer BE chỉ nhận EV-01…EV-17, lệnh PowerShell/`uv run`, mốc dừng qua đêm). Owner muốn **không còn nợ nhỏ** ở đường hóa đơn một chạm trước demo 07/12, và một **bộ hóa đơn thật lưu lâu dài** để cả nhóm
> test về sau. Căn cứ: `audits/pre-demo-audit-2026-12-03/REVIEW-CODE-ai-inv-gate-opus.md` (I-2, M-1…M-4), `packages/budget-review-v2-2026-12-03/REVIEW-CODE.md` (R-3),
> log Phần 2 `NOTE MD/logs-codex-fix-I1.txt` (EV-06 `outsideSpans`, chưa thử OCR). Owner dán nguyên khối dưới vào Codex (chat mới).

---

Bạn làm lượt 2 cho đường **hóa đơn một chạm** của SaaS-Sentry (BE NestJS + AI-SERVICE Python trên Modal). Trả lời tiếng Việt; commit/code tiếng Anh. Làm theo thứ tự
Phần A → D; chạy qua đêm được (cần chọn ⟹ phương án an toàn nhất, ghi `D-n` vào log, làm tiếp).

**Repo/nhánh**

- BE `D:/FPT/FALL2026/Code/BE-dev-software-license-management`: tạo worktree mới `D:/FPT/FALL2026/Code/inv-r2` nhánh **`fix/invoice-r2`** từ `origin/dev` (đang `4f3f5d957`
  hoặc mới hơn). KHÔNG checkout/đổi nhánh thư mục BE chính (chat khác dùng). Worktree mới: `pnpm install --frozen-lockfile` + `pnpm prisma:generate`
  trước mọi check/scorer.
- AI `D:/FPT/FALL2026/Code/ai-inv-v4` (đang detached ở `d3f6db1` = `origin/main`, đã có v4 qua AI PR #7): **deploy luôn từ checkout sạch `origin/main`**
  (ghi SHA). Code mới duy nhất được phép ở AI là công cụ đo Phần C1 (`eval/`), nhánh **`feat/inv-r2`**; không đổi `src/`, prompt, `modal_app.py`.
- Shell là PowerShell: biến môi trường đặt kiểu `$env:AI_APP_NAME='saas-sentry-ai-dev'` (cú pháp `VAR=x cmd` của bash KHÔNG chạy); mọi lệnh Modal qua `uv run modal …`.

**Mốc dừng qua đêm:** Phần A tối đa ~3 giờ tìm/tải — chưa đạt chỉ tiêu thì ghi thiếu bao nhiêu, làm tiếp với số đã có. Phần B không phụ thuộc A (làm
song song/được trước). Thiếu Modal token (`uv run modal token info` lỗi/sai workspace) hoặc Secret dev ⟹ bỏ Phần C2–C4, ghi `INCONCLUSIVE`, vẫn làm D.

## Phần A — Bộ hóa đơn thật dùng lâu dài (dữ liệu, không code sản phẩm)

Nền có sẵn: `D:/FPT/FALL2026/NOTE MD/e2e-w5/real-invoices/` (16 PDF + `SOURCES.md` + `truth-draft.json`): 3 mẫu GTGT VN **trống**, chưa có hóa đơn VN có số, chưa có
hóa đơn SaaS thật kiểu nhà cung cấp phần mềm, chỉ 2 bản scan.

1. Tìm thêm trên web **chỉ nguồn công khai, cho phép tải để thử**: mẫu/ví dụ hóa đơn điện tử GTGT VN **có điền số** (nhà cung cấp HĐĐT như MISA/Viettel/VNPT/BKAV thường đăng
   bản mẫu; ưu tiên bản có cột **"Đơn vị tính"**, nhiều thuế suất 0/5/8/10 %, dòng chiết khấu), hóa đơn/receipt mẫu của nhà cung cấp SaaS (USD/EUR, theo ghế/tháng),
   bản scan/chụp (nghiêng, mờ, có dấu mộc). Mục tiêu tổng ≥ 40 file, trong đó **≥ 10 hóa đơn VN có số**, **≥ 8 SaaS**, **≥ 6 scan/ảnh**.
2. **Không** lấy hóa đơn thật của người/công ty có dữ liệu riêng tư chưa công bố; không đăng nhập, không vượt paywall/captcha; tôn trọng robots/terms. Nguồn không rõ quyền ⟹
   chỉ giữ ở thư mục local, ghi rõ "chỉ dùng nội bộ". Không tự tạo hóa đơn giả mang tên/logo công ty thật. Bản mẫu có tên/SĐT/email/MST của **cá nhân**
   thật ⟹ bỏ. Không đưa file nào của bộ này vào repo (BE/AI/Docs).
   **Tải an toàn:** tải vào thư mục con mới, rỗng `ai-real-invoices/_incoming/`; chỉ nhận PDF/PNG/JPEG, kiểm magic bytes (`%PDF-`, PNG, JPEG) và ≤ 10 MB,
   loại mọi thứ khác (zip, docx, exe, html); không mở bằng trình xem, không chạy gì trong thư mục dữ liệu. Đọc lớp chữ bằng pypdf qua `python -I <script>`
   với script để ngoài thư mục dữ liệu (vd. scratchpad), đường dẫn file truyền làm tham số. Kiểm xong mới chuyển từ `_incoming/` sang thư mục chính.
3. Lưu: file vào `D:/FPT/FALL2026/NOTE MD/ai-real-invoices/` (thư mục mới, giữ lâu dài), mỗi file một dòng trong `SOURCES.md` (URL, nhà phát hành, ghi chú quyền, ngôn
   ngữ, `locale` gửi AI (`vi`/`en`), tiền tệ, có lớp chữ không, ngày tải, sha256). Chép 16 file cũ sang (giữ tên). Tạo `truth.json` = đáp án đúng từng ô theo
   **giá trị đã chuẩn hóa như đầu ra `mapInvoice`** (số dạng `3000000`/`50.5`, ngày ISO `YYYY-MM-DD`, mã tiền ISO, kỳ `YYYY-MM`; ô `header.*`, `lines[i].*`,
   `taxLines[i].*` cùng tên ô với `scripts/dev/score-invoice-eval.ts`) — điền bằng đọc thủ công/đối chiếu lớp chữ, ô không chắc ghi `"uncertain": true`;
   mẫu trống/placeholder ghi `"blank": true` (đo khả năng không bịa); ghi người/cách đối chiếu.
4. Viết `README.md` trong thư mục: cách chạy bộ này bằng công cụ Phần C1 (lệnh đúng tham số thật), cách thêm file mới. Ghi rõ: `eval/eval_invoice_v3.py` và
   `scripts/dev/score-invoice-eval.ts` **chỉ** chạy/chấm EV-01…EV-17 (nạp `tests.invoice_samples.EVAL_SAMPLES` / `test/fixtures/invoice-samples/samples.json`,
   bắt buộc đủ 17 ca) — không dùng được cho bộ này.

## Phần B — BE: dọn nợ của đường hóa đơn (nhánh `fix/invoice-r2`)

Mọi file B1–B5 ở `src/modules/ai-assist/invoice-reading/`; spec cạnh file (`invoice-span-guards.policy.spec.ts`, `prefill/invoice-layout.policy.spec.ts`).
Lưu ý chung: `fold()` (`invocation/text-fold.policy.ts`) **hạ chữ thường** (không bỏ dấu; bỏ dấu là `stripMarks`) ⟹ sau `fold` không còn phân biệt hoa/thường.

1. **I-2:** `invoice-span.policy.ts` `truncatedDescription` (R2): mô tả đúng bị hạ `AMBIGUOUS` khi giữa tên và số lượng có **cột chữ** (đơn vị tính
   "Người dùng", "Tháng", "user", "seat", "hrs", kỳ "Dec 2026"…). Sửa hẹp, **chỉ** trong nhánh "còn token thừa" (giữ nguyên kiểm dính chữ ở hai đầu và mọi luật khác):
   - Hằng số `INVOICE_UNIT_PHRASES` (danh sách đóng, có test): ĐVT VN (`người dùng`, `tháng`, `năm`, `gói`, `bộ`, `cái`, `tài khoản`, `giấy phép`…) và EN số
     ít/nhiều (`user`, `seat`, `license`, `month`, `hr`/`hrs`…; không đưa từ hay gặp trong tên gói như `hours`, `pro`, `plus`, `phone`). So sánh sau `fold` + `stripMarks` cả hai phía (pypdf có thể ra `Nguoi dung`).
   - Sau khi bỏ quantity như hiện nay, chỉ coi là không cắt khi **toàn bộ** token còn lại là **đúng một** cụm đơn vị **liền kề** quantity (ngay trước hoặc
     ngay sau), và/hoặc đúng chữ (đã fold) của span `period` của chính dòng đó khi ô `period` `VERIFIED` (không dùng danh sách tên tháng). Còn bất kỳ token
     nào khác (chữ số, chữ khác, hai cụm đơn vị) ⟹ vẫn `AMBIGUOUS` như cũ.
   - Không đổi `firstLineMoney`, `contentTokens` (việc của B5), R1/R3–R7.
     Test đỏ→xanh: `1 Microsoft 365 Business Standard Người dùng 10 300.000 3.000.000` ⟹ `VERIFIED`; `Consulting 10 hrs 150.00 1500.00` ⟹ `VERIFIED`;
     kỳ `Dec 2026` trùng span `period` ⟹ `VERIFIED`. Đối chứng giữ `AMBIGUOUS`: `Visio Plan` vs in `Visio Plan 2 2 400.000 …` (ca EV-02), `Microsoft 365 Business`
     vs in `Microsoft 365 Business Standard Người dùng 10 …`, `Zoom Pro` vs in `Zoom Pro Annual user 10 …`, và kỳ có trong dòng nhưng span `period` null.
2. **M-1:** `removeAggregateTaxLine` hiện bỏ dòng có `amount×2 = tổng` khi ≥ 3 dòng. Sửa: truyền `amounts.tax.value` vào; chỉ bỏ khi `amount > 0` và, nếu
   `taxTotal` khác null, `amount = taxTotal`. Không có `taxTotal` ⟹ giữ hành vi cũ (ghi ca giới hạn vào `D-n`). Test: `[X, X, 0]` + `taxTotal = 2X` ⟹ giữ đủ 3 dòng;
   `[0, 0, 0]` ⟹ giữ 3 dòng; hồi quy `[5, 5, 10]` + `taxTotal = 10` ⟹ bỏ dòng `10` (như cũ).
3. **M-2:** `numberPattern` lookahead `(?![\w]|[.,]\d)` làm `50.00USD`, `300.000VND` thành `NOT_VERBATIM`. Sửa: cho phép số ngay sau là **đúng 3 chữ cái** thuộc
   `currencyCodes` (so dạng đã fold) rồi tới ranh giới không phải chữ/số. Ca cũ `['20','20USD',null]` (`invoice-span-guards.policy.spec.ts:359`) được **đổi kỳ vọng**
   thành `'20'` — đây là thay đổi chủ đích của mục này (ghi lý do trong commit, không tính là nới test); thêm ca âm giữ `null`: `20USDX`, `20ABC`, `20kg`, `20usd5`.
   Chạy lại gate 17 mẫu (Phần D) vì `numberPattern` dùng ở R1/R2/R6.
4. **M-3:** `prefill/invoice-layout.policy.ts` `resolveTargetD2` so `includes` cả với mô tả `AMBIGUOUS`. Sửa: bỏ qua dòng có `description.reason === 'AMBIGUOUS'`
   (cùng cách `matchSubscriptionLine` ở `invoice-reading-run.service.ts` đang làm); **không** loại ô `NEEDS_CHECK OCR` (đổi nghiệp vụ hóa đơn scan). Test: `Visio Plan`
   `AMBIGUOUS` + đích `Visio Plan 1` ⟹ không lấy qty/giá (`mixed`); cùng dòng nhưng `VERIFIED` ⟹ như cũ.
5. **M-4:** `contentTokens` gọi `currencyOf(token, '')` (viết hoa token) nên `all`/`top`/`cup`/`try`/`php`/`pen` trong tên bị coi là mã tiền và bỏ qua. Vì `fold` đã hạ
   chữ thường, xét hoa/thường **trên dòng gốc chưa fold** (cùng dòng của `sourceText`): token chữ 3 ký tự chỉ là mã tiền nếu dòng gốc có đúng mã đó viết HOA đứng riêng;
   ký hiệu (`$`, `₫`, `€`…) giữ như cũ. Hướng chặt hơn (bắt thêm tên cắt), không tạo `VERIFIED` mới. Test: in `Office All 2 5.00 10.00`, AI trả `Office` ⟹ `AMBIGUOUS`;
   `… 10 USD 5.00 50.00` vẫn bỏ `USD`.
6. **OTP ký hóa đơn (như R-3 của v2):** `src/modules/requests/purchase-invoice/signing/purchase-invoice-signing.service.ts` — hiện `issueChallenge` gọi
   `rateLimiter.consume` **trước** transaction, `enforceInvoiceRateLimits` (chờ `SIGNING_CODE_RESEND_COOLDOWN_MS` + `SIGNING_CODE_HOURLY_PER_INVOICE_LIMIT`) chạy sau.
   Sửa theo mẫu `identity-access/confirmation/confirmation-challenge.service.ts` `enforceLimits`: chuyển `consume` vào trong `runner.run`, **sau**
   `enforceInvoiceRateLimits`, trước `createAndNotifyChallenge`; giữ `lock`, `NOT_FOUND`/`NOT_SUBMITTED`/`SAME_PERSON`, mã `SIGNING_CODE_RATE_LIMITED`,
   `retryAfterSeconds`, bucket, hằng số. Test (spec cạnh file): gọi lại trong thời gian chờ ⟹ `SIGNING_CODE_RATE_LIMITED` + `consume` **không** được gọi; vượt hạn mức
   theo hóa đơn ⟹ như trên; hạn mức tài khoản hết ⟹ `SIGNING_CODE_RATE_LIMITED` (retryAfter từ quota), không tạo challenge, không gửi mail. Ghi trong log:
   thứ tự lỗi đổi (hạn mức tài khoản hết + hóa đơn sai trạng thái nay trả `NOT_SUBMITTED`) — giống R-3.
7. EV-06 `outsideSpans` `lines[3].amount '-15.00'`: PDF in `(15.00)`; `outsideSpansOf` của scorer so `sourceText.includes(span.text)` thô, còn sản phẩm (R6
   `equivalentNegative`) chấp nhận `-x`/`−x`/`(x)` ⟹ `VERIFIED -15` đúng (review gate). Xác nhận lại bằng test/đọc code; nếu đúng thế thì **chỉ ghi kết luận**
   (AI chuẩn hóa ngoặc đơn thành dấu âm; đếm của scorer), không sửa sản phẩm, không sửa scorer gate.

## Phần C — Chạy bộ thật end-to-end (đo, không deploy demo)

1. **Công cụ đo bộ thật** (dev tooling, không phải sản phẩm; gate 17 mẫu giữ nguyên, không sửa `eval_invoice_v3.py`/`score-invoice-eval.ts`):
   - AI `feat/inv-r2`: `eval/eval_invoice_real.py` — tham số `--dir <thư mục bộ>`, `--sources <SOURCES.md hoặc manifest.json>` (lấy `locale`/mediaType từng file),
     `--base-url`, `--save-cases <out.jsonl>`, `--timeout-s` (mặc định 180, E5); token đọc từ env `AI_SERVICE_TOKEN`; gửi `/v2/extractions/invoice` đúng payload
     như `_run_live` (`mediaType` `application/pdf`/`image/png`/`image/jpeg`); dòng cases cùng dạng `{case, status, seconds, answer}` + dòng `meta` đầu (gồm
     `promptVersion`, AI SHA). Test pytest không gọi mạng (mặc định `-m 'not modal'`), `ruff` sạch.
   - BE `fix/invoice-r2`: `scripts/dev/score-invoice-real.ts` (+ `scripts/verify/score-invoice-real.test.mjs`) — vào: cases.jsonl + `truth.json`; mỗi ca
     `mapInvoice(answer.parsed, locale, businessDate, answer.textSource)`; ô `VERIFIED` khác `truth` (bỏ ô `uncertain`) ⟹ `verifiedWrong`; ô đúng giá trị nhưng
     không `VERIFIED` (trừ lý do `OCR`) ⟹ `downgradedCorrect`; mẫu `blank` có ô `VERIFIED` ⟹ `verifiedWrong`. Ra JSON theo nhóm + liệt kê từng ô.
     Lệnh: `pnpm exec ts-node scripts/dev/score-invoice-real.ts <cases.jsonl> <truth.json>` (chạy ở gốc worktree BE).
2. Deploy **app dev** (README §5a), PowerShell, từ checkout sạch `origin/main` của AI:
   `$env:AI_APP_NAME='saas-sentry-ai-dev'; uv run modal deploy modal_app.py` — trước khi deploy in `$env:AI_APP_NAME` để chắc đúng `saas-sentry-ai-dev`; output
   deploy phải ghi app `saas-sentry-ai-dev`. **Cấm** deploy khi biến rỗng, cấm `modal secret create saas-sentry-ai` (Secret demo), cấm `modal app stop saas-sentry-ai`.
   `uv run modal app list` trước/sau: app demo `saas-sentry-ai` giữ nguyên thời điểm deploy. Token dev: như lượt gate 03/12 — sinh trong process
   (`secrets.token_urlsafe(48)`), tạo lại Secret `saas-sentry-ai-dev` từ JSON tạm (xóa ngay) với `--force`, rồi mới deploy; không in token (log thay `[REDACTED]`).
   `POST <dev URL>/v1/warmup`, kiểm `/healthz` prompt `inv-prompt-v4`.
3. Chạy `eval_invoice_real.py` trên **toàn bộ bộ Phần A** (scan/ảnh ⟹ đường OCR thật, ghi `textSource` từng ca), lưu `*.cases.jsonl` vào
   `NOTE MD/ai-real-invoices/runs/<ngày>-run<n>.cases.jsonl`; chấm bằng `score-invoice-real.ts` trên SHA `fix/invoice-r2` (ghi SHA). `uv run modal app stop
saas-sentry-ai-dev` sau mỗi lượt. Chi phí: `uv run modal billing summary` trước/sau; tổng vượt **$3** ⟹ dừng gọi Modal, báo.
4. Báo cáo theo nhóm (VN có số / SaaS / scan-ảnh / mẫu trống / 16 file cũ): tỷ lệ ô đúng trên ô có đáp án, `verifiedWrong` (**mục tiêu 0**), `downgradedCorrect`,
   p50/max giây, số lỗi HTTP/parse, phân bố `textSource`. Có ô `VERIFIED` sai = **Critical**: chạy nốt lượt đang chạy (không chạy lượt mới), **không** tự sửa
   luật/prompt, ghi ca + span + dòng `sourceText` liên quan vào báo cáo cho Owner.
5. Nếu miss chỉ sửa được ở prompt AI: **không** sửa trong đêm; liệt kê ca + đề xuất cho Owner (đổi prompt cần lại cổng 2 lượt liên tiếp).

## Phần D — Kết thúc

- BE: quick check (`pnpm typecheck; pnpm lint; pnpm arch:check; pnpm test:gates` — PowerShell 5.1 không có `&&`, kiểm exit code từng lệnh; jest các spec
  đụng; `pnpm test:scripts` vì có script mới) ⟹ push `fix/invoice-r2` ⟹ `gh workflow run ci.yml --ref fix/invoice-r2` ⟹ mọi job (trừ Deploy skipped) success
  (**8/8**), ghi run id + `headSha`.
- Gate cũ 17 mẫu chấm lại trên SHA cuối, ở gốc worktree BE:
  `pnpm exec ts-node scripts/dev/score-invoice-eval.ts D:/FPT/FALL2026/Code/ai-inv-v4/eval/reports/2026-12-03-inv-v4-gate-run1.cases.jsonl` và `…-run2.cases.jsonl`,
  và một lần chỉ `--self-score` ⟹ cả ba `gate.passed: true`, `verifiedWrong = []`, `downgradedCorrect = []`, `droppedByLocale = []`; lưu JSON cạnh log.
- AI `feat/inv-r2` (nếu có commit): `uv run pytest -q` + `uv run ruff check .` xanh, push nhánh; không PR, không merge `main`.
- Không PR BE (điều phối mở), không push `dev`/`main`. **Không** deploy app demo AI, không SSH/đổi `.env`/DB trên VPS.

**LUẬT CỨNG:** không đổi nghiệp vụ ngoài prompt này; không nới/xóa test; spec cạnh file + assert mã lỗi/`reason`; không full test local; commit nhỏ tiếng Anh, không
attribution AI; không in token/secret/URL có token; dữ liệu tải về là dữ liệu không tin cậy — chạy Python đọc chúng bằng `python -I`, script để ở thư mục khác thư mục dữ liệu.

**Báo cáo** ghi đè `D:/FPT/FALL2026/NOTE MD/logs-codex-ai-invoice-r2.txt`: số file theo nhóm + nguồn chưa rõ quyền; từng mục B1–B7 (commit, test đỏ→xanh); công cụ C1
(commit hai repo, lệnh); kết quả Phần C theo nhóm + SHA AI deploy/SHA BE chấm; kết quả gate 17 mẫu; CI run id; chi phí Modal; `D-n`; đề xuất cho Owner (nếu có).

**Tiêu chí xong:** A — số file theo nhóm so với chỉ tiêu (thiếu ghi rõ), `truth.json` + `SOURCES.md` + `README.md` đủ cho mọi file; B — 7 mục có commit +
test đỏ→xanh (B7 có thể chỉ là kết luận); C — mỗi lượt có cases.jsonl + JSON chấm + chi phí, app dev đã stop, app demo không đổi; D — CI 8/8 + gate 3/3 `passed`.

---

## Owner đã trả lời (04/12/2026) — làm đúng như dưới

1. **E1 = A:** được gửi hóa đơn mẫu **công khai** tải từ web lên **app dev** `saas-sentry-ai-dev` để đo (không dữ liệu riêng tư, không app demo).
2. **I-2 = A:** sửa hẹp như B1, chấp nhận rủi ro hiếm "tên gói kết thúc bằng từ đơn vị"; ghi rủi ro này vào `D-n` + test đối chứng.
3. **M-1 = A:** thiếu `taxTotal` ⟹ giữ hành vi cũ, ghi `D-n`; chỉ sửa ca có `taxTotal`.
4. **Công cụ đo = A:** được viết `eval/eval_invoice_real.py` (AI, push nhánh `feat/inv-r2`, không merge `main`, không deploy demo) và `scripts/dev/score-invoice-real.ts`
   (BE, trong `fix/invoice-r2`).
