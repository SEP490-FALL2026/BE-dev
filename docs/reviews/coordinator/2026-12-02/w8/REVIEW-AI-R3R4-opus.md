# Review độc lập làn AI R3 + R4 (Opus), 02/12/2026

**Skill đã đọc/dùng:** `agent-skills:code-review-and-quality` (review 5 trục, nhãn Critical/Required/Optional/Nit/FYI). Cách kiểm cuối:
`superpowers:verification-before-completion`, áp theo tinh thần (mọi kết luận có `file:line` hoặc lệnh git đã chạy). Không tạo subagent.
Không chạy test, CI hay DB. Các probe là **lần tay** trên regex và code của nhánh, không thực thi. Không sửa code, không commit.

**Phạm vi**

- BE `origin/fix/w8-ai-r3` @ `0a3c5db5a`. Diff `817c93fad..0a3c5db5a` gồm 51 file, +1054/−147, 14 commit (docs R3, R3-1…R3-7, R4-1…R4-6).
- AI-SERVICE `origin/fix/w8-ai-r4` @ `419f4e6` so với `origin/main` @ `ef26a38`. Gồm 2 commit (R4-3, R4-6), 23 file.

**Căn cứ:** AI-FIX-R3/R4, REVIEW-R3-opus, report E2E đợt 8, BRD 6.4, QĐ-115ai/115ak, DECISIONS 02/12, seed v5 `catalog.ts`.

---

## 1. Kết luận

**Chưa nên mở PR vào `dev` ngay.** Code rõ ràng tốt hơn R3 và mọi probe trong AI-FIX-R4 đều được xử lý, nhưng còn 3 việc phải làm trước:

1. **Rebase nhánh lên `dev`** (R-0, quy trình). PR thẳng `fix/w8-ai-r3 → dev` sẽ **xung đột 30 file**.
2. **Sửa 2 lỗ tất định mới** (R-1, R-2) mà danh mục **seed v5** chạm được. Cả hai sinh "kết quả sai có trích dẫn" bằng chính code, không cần model sai.
   Đây đúng loại lỗi mà mục tiêu "0 kết quả sai mà chắc chắn" nhắm tới.
3. **Chốt thứ tự deploy** BE ↔ Modal (R-4). Nếu `modal deploy` bản AI R4 chạy trước khi BE R4-6 lên môi trường đó, mọi lần đọc hóa đơn MODEL
   sẽ ra `AI.OUTPUT_INVALID`.

Phần AI-SERVICE (R4-6 OCR) an toàn về dữ liệu: chạy cục bộ trong front Modal, cô lập tiến trình, có deadline. Nhưng có một rủi ro nghiệm thu
cho C-OCR: ảnh chụp từ iPhone (4032 px) và Pixel (4080 px) bị từ chối (R-3). Thêm vào đó, độ trễ và bộ nhớ khi OCR trên `cpu=0.5, memory=1024`
chưa được đo.

---

## 2. Bảng từng mục

| #       | Kết luận                          | Bằng chứng (nhánh)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R3-1    | **Đạt**                           | `analysis-facts.service.ts:59-77`: mỗi `heldPlans` thành một fact, có `planId`, `groupName`, `toolName`. Spec `facts/analysis-facts.service.spec.ts` dựng facts qua `collect` thật ⟹ `DUP_HELD_UNUSED`/`ASK_MORE` (đỏ trên base vì fact thiếu `planId`).                                                                                                                                                                                                                                                                                                                                                            |
| R3-2    | **Đạt** (R4-1/R4-2 thay thế)      | `analysis-postcheck.policy.ts:80-94` `correctedRelation` + `analysis-tool-names.policy.ts:28-50` `quotesTool` (neo theo biên chữ, có bỏ dấu). Ca âm N33/S05/O04/Slackware và ca dương N25 "M365" có trong `analysis-postcheck.policy.spec.ts:87-105`. Lỗ còn lại: R-1.                                                                                                                                                                                                                                                                                                                                              |
| R3-3    | **Đạt** (đã sửa tiếp ở R4-4/R4-5) | `analysis-held-tool.policy.ts` chạy cả khi AI tắt (`analysis-findings.policy.ts:44`). Lưu `deterministic: true` (`analysis-readings.policy.ts:7-21,44-47`) và lọc khỏi view model (`analysis-model-view.service.ts:82`). Lỗ còn lại: R-2.                                                                                                                                                                                                                                                                                                                                                                           |
| R3-4    | **Đạt**                           | `analysis-term.policy.ts:43-71` (`approximate`, `durationScale`, `quoteOf`). Spec gồm "khoảng một tuần"/9 ⟹ CONTRADICTS, "khoảng 2 năm"/60 ⟹ SILENT, "ít nhất một tuần" ⟹ SILENT. M-4 giữ theo chữ spec.                                                                                                                                                                                                                                                                                                                                                                                                            |
| R3-5    | **Đạt**                           | `analysis-sentences.policy.ts:40,49` + spec mới. Nguồn lỗi E2E (câu do model viết) được xử lý ở R4-3.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| R3-6    | **Đạt**                           | `ai-service-client.service.ts:127-135` đọc `combined.reason` (DOMException `TIMEOUT_ERR`). Spec `invoice-reading-run.service.spec.ts` dùng client HTTP thật, fetch treo ⟹ `AI.PROVIDER_TIMEOUT`.                                                                                                                                                                                                                                                                                                                                                                                                                    |
| R3-7    | **Đạt**                           | `analysis-run.job.ts:122-125` ⟹ `invoice-reading-run.service.ts:154-158` (`runWithOpenCircuit`) ⟹ `invoice-reading.repo.ts:115-120` (`failPendingModelReadings`). SIMULATED vẫn chạy (`claimNextSql(..., providerMode)`, `ai-job-queue.repo.ts:30-36`). Spec ở job và run service. M-5 có ghi `D-16`.                                                                                                                                                                                                                                                                                                               |
| R4-1    | **Đạt một phần**                  | Chọn phương án an toàn hơn: chỉ nâng SILENT khi mệnh đề **bắt đầu** bằng `em/tôi/mình (đã/đang) có/dùng/sử dụng/giữ` hoặc `I have/use/hold` (`analysis-tool-assertion.policy.ts:3-4,21-39`). CONSISTENT do model trả bị hạ khi có phủ định hoặc chủ ngữ bên thứ ba (`:6-19`). Quote lấy nguyên văn (M-8). **Lỗ:** tên gói chung ("Team", "Pro", "Teams") cũng là đích để nâng hạng ⟹ R-1a.                                                                                                                                                                                                                          |
| R4-2    | **Đạt một phần**                  | Mọi probe trong bảng đều có spec dương (`analysis-postcheck.policy.spec.ts:126-147`). Neo thêm tên gói, tên rút gọn, họ bí danh (`analysis-tool-names.policy.ts:3-8,52-69`). Tách các gói anh em cùng app (`analysis-postcheck.policy.ts:134-152`). **Lỗ:** tên gói trần được dùng làm neo. Trong v5 nhiều tên gói chung và trùng với gói đang xin ⟹ R-1b.                                                                                                                                                                                                                                                          |
| R4-3    | **Đạt**                           | AI: `access_request_analysis_v2.py:51-59`, `PROMPT_VERSION = "ara-prompt-v2"`, test `test_prompts.py`. BE: `APPROVAL_STATUS` (`analysis-postcheck.policy.ts:11-12,75`). Câu model bị loại ⟹ câu mẫu T03 thay vào (`decision-analysis.service.ts:111-121`). Cần `modal deploy` (xem R-4). Báo động giả nhẹ: O-3.                                                                                                                                                                                                                                                                                                     |
| R4-4    | **Đạt một phần**                  | Cả 4 câu trong bảng ra CONSIDER (`analysis-findings.policy.spec.ts:147-159`). Lọc chủ ngữ ở `analysis-held-tool.policy.ts:50-51`, lọc mục đích "để/phù hợp/khác/ngoài" ở `:52-53`. **Lỗ mới:** định ngữ "nào **của** X", và tầm phủ định dừng trước chữ số ("thiết kế **3D**") ⟹ R-2.                                                                                                                                                                                                                                                                                                                               |
| R4-5    | **Đạt**                           | `chưa (từng\|bao giờ) dùng` (`analysis-held-tool.policy.ts:8`), `normalize('NFC')` (`:65`). Spec NFC/NFD có trong `analysis-findings.policy.spec.ts:161-169`.                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| M-3     | **Đạt**                           | `analysis-findings.policy.ts:45` (`partiallyCovered`), `D-15`, spec "two held plans".                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| M-5     | **Đạt** (chấp nhận)               | `D-16`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| M-6     | **Đạt**                           | Mục "Review vòng 4" trong `FIX-TEST-w8-ai.md` và `PROGRESS-w8-ai.md`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| M-7     | **Đạt**                           | Nhãn câu hỏi gồm nhãn wire và tên gói (`analysis-postcheck.policy.ts:189`), có spec "Office Home & Business 2024".                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| M-8     | **Đạt**                           | Quote nâng hạng là đoạn cắt từ lý do (spec `cAnVa`, `CANVA`, `Canva Pro`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| R4-6 BE | **Đạt**                           | Nhận PDF/PNG/JPEG (`document.service.ts:402`, `contract.policy.ts:60-68`). Gửi `mediaType` thật (`invoice-reading-run.service.ts:234`). Ảnh mà thiếu `textSource=OCR` ⟹ `AI.OUTPUT_INVALID` (`:58-68` `readInvoiceForDocument`). Ô OCR bị chặn ở `NEEDS_CHECK`, áp cho **mọi** ô kể cả `netAmount` suy ra (`invoice-span.policy.ts:263-305`). Lưu `textSource` trong JSON và trả qua GET (`invoice-reading.service.ts:95-98,120`). F5 bỏ bản đọc OCR (`invoice-reconciliation.service.ts:61`), `D-17`. Test: unit 3 loại tệp, unit fail-closed, integration PNG 202 / GIF 404 / OCR không có `VERIFIED`, F5 bỏ OCR. |
| R4-6 AI | **Đạt một phần**                  | Đủ theo thiết kế: `pypdfium2` tối đa 3 trang ở 200 dpi, Tesseract `vie+eng`, worker cô lập có deadline 20 s, kill cả process group (`pdf_isolated.py:44-69`), giới hạn 12 000 ký tự, OCR trống ⟹ `DOCUMENT_UNREADABLE`, `apt_install` trong `modal_app.py:48`. Chưa ổn: R-3 (ảnh cạnh > 4000 px bị từ chối), R-4 (thứ tự deploy), O-6 (thiếu Tesseract thì lỗi im lặng), độ trễ và bộ nhớ chưa đo (§5).                                                                                                                                                                                                             |

**Test đỏ khi bỏ fix:** mọi mục đều có spec nằm cạnh file, chạy đúng hàm sản xuất và assert giá trị hoặc mã lỗi, không chỉ kiểm "không throw".
Lập luận cho từng spec: bỏ fix thì nhánh code cũ trả giá trị khác với kỳ vọng.

- R3-1: fact thiếu `planId` ⟹ CONSIDER.
- R4-1: logic R3 dùng chuỗi con của nhãn ⟹ "Em chưa dùng Canva" ra CONSISTENT.
- R4-2: R3 không neo "Copilot".
- R4-4: R3 bắn cho câu "Khách hàng…".
- R4-6: `mapInvoice` không có `review` ⟹ ô `VERIFIED`.

Chưa có spec cho các ca ở R-1/R-2 (xem §6).

---

## 3. Phát hiện Critical / Required

Không có **Critical**: không lần được đường nào dẫn tới mất dữ liệu, lộ dữ liệu hay tự duyệt.

### R-0 (Required, quy trình) — PR thẳng vào `dev` xung đột 30 file

- **Trigger:** `merge-base(origin/dev, fix/w8-ai-r3) = 7deb4c24e`, vì `dev` nhận đợt 8 qua **squash** #120. Chạy
  `git merge-tree --write-tree origin/dev origin/fix/w8-ai-r3` ra exit 1, kèm `CONFLICT` ở 30 file (`analysis-postcheck.policy.ts`,
  `invoice-reading-run.service.ts`, …). Nhãn: **current**.
- Nội dung `817c93fad` bằng `dev` trừ 3 file docs. File `AI-FIX-R3.md` giống hệt ở hai bên, hai file notify-clarity thì nhánh không chạm.
  Chạy `git merge-tree --write-tree --merge-base 817c93fad origin/dev origin/fix/w8-ai-r3` ra exit 0, sạch.
- **Sửa:** `git rebase --onto origin/dev 817c93fad fix/w8-ai-r3`. Commit `c9b58ecad` (AI-FIX-R3) sẽ thành rỗng và bị bỏ. Sau đó
  `push --force-with-lease`, chạy lại `ci.yml` trên head mới rồi mới mở PR.

### R-1 (Required) — Tên gói chung làm neo tên công cụ, sinh CONSISTENT sai có trích dẫn

**Vị trí:**

- `analysis-tool-names.policy.ts:64-67`: `names.push(planName, …)` đẩy tên gói trần.
- `analysis-tool-assertion.policy.ts:21-39`: nâng hạng theo đích này.
- `analysis-postcheck.policy.ts:92-93`: giữ CONSISTENT của model khi quote chứa neo.
- `analysis-postcheck.policy.ts:134-152`: không loại các tên trùng với **gói/app đang xin**.

**Dữ liệu thật (seed v5, `shared-demo-v5/catalog.ts`):**

- Tên gói rất chung: GitHub **Team**, ChatGPT **Team**/**Plus**, Slack **Pro**, Zoom **Workplace Pro**, Figma **Professional**,
  Canva **Teams**, Jira **Standard**.
- M365 và Google Workspace **cùng** tên gói **Business Standard** và cùng nhóm "Văn phòng & cộng tác".

**R-1a — đường tất định, không cần model sai.** Nhãn: **current**.

Ca: người xin giữ GitHub (gói Team), xin Jira (cùng nhóm "Lập trình & kỹ thuật"). Lý do: **"Em có team 6 người, cần Jira để quản lý sprint."**

Lần tay:

1. Nhãn wire `GitHub (plan: Team)` ⟹ `toolNamesOf` trả `[GitHub, Team, GitHub Team]`.
2. Model trả SILENT ⟹ `affirmedToolQuote`. Tiền tố "em co" khớp `applicantUse`, nên ứng viên đầu là "team". Ứng viên này nằm trong targets,
   và phần theo sau là "6 nguoi…", không phải phủ định ⟹ trả **CONSISTENT «team»**.
3. `heldFinding` (`analysis-findings.policy.ts:44-46`) ra CONSIDER thay vì ASK_MORE, kèm trích dẫn sai ("team" ở đây là nhóm người).

Cùng kiểu: "Em dùng Teams để họp…" khi giữ Canva Teams; "Em có Pro…" khi giữ Slack Pro.

**R-1b — đường model sai.** Loại lỗi này đã thấy thật ở E2E: O04, S05, N33. Nhãn: **current**.

Ca 1: giữ Slack (gói Pro), xin Zoom (Workplace Pro). Lý do: "Em cần Zoom Workplace Pro để họp với khách". Model gán CONSISTENT cho fact Slack
với quote "Zoom Workplace Pro":

- neo "pro" nằm trong quote;
- `allowsHeldConsistency` không thấy phủ định hay chủ ngữ bên thứ ba;
- ⟹ **giữ CONSISTENT**. R3-2 vốn được thiết kế để chặn đúng ca này.

Ca 2: giữ M365 (Business Standard), xin GWS (Business Standard), lý do nhắc "Business Standard". Kết quả tương tự.

Ca 3: giữ Canva Teams, xin Adobe ("Creative Cloud for **teams**"). Kết quả tương tự.

**Đề xuất sửa** (trong `analysis-tool-names.policy.ts` / `analysis-postcheck.policy.ts`):

```ts
const TIER_WORDS =
  /^(?:(?:team|teams|pro|professional|standard|business|plus|enterprise|basic|starter|premium|workplace|for|all|apps|\(|\)) ?)+$/u;
// toolNamesOf: chỉ đẩy plan trần khi plan không phải toàn từ hạng gói; luôn giữ `${name} ${plan}`;
// với plan chung thì neo bằng "gói|goi|plan|ban <plan>" (giữ được "Gói Professional" của R4-2).
// relationToolNames: bỏ mọi tên mà normalizedToolName trùng hoặc nằm trong (theo biên chữ) softwareName / planName /
// `${softwareName} ${planName}` của chính request (context.requests.find(r => r.ref === fact.requestRef)).
```

**Test cần thêm** (postcheck spec):

1. `["GitHub (plan: Team)", "Em có team 6 người, cần Jira…"]`, model SILENT ⟹ SILENT.
2. Fact `Slack (plan: Pro)`, request `Zoom/Workplace Pro`, model CONSISTENT với quote "Zoom Workplace Pro" ⟹ SILENT.
3. M365 BS ↔ GWS BS ⟹ SILENT.
4. "Gói Professional hiện tại không đủ" vẫn CONSISTENT. Ca dương R4-2 giữ nguyên.

### R-2 (Required) — Luật phủ định R3-3/R4-4 còn bắn CONTRADICTS oan

Vị trí: `analysis-held-tool.policy.ts:6-13,50-53`. Luật này **ghi đè** đọc của model (`analysis-findings.policy.ts:44`,
`analysis-readings.policy.ts` `overridden`). Vì vậy một lần bắn oan là kết quả sai tất định, kể cả khi model đúng.

**R-2a — định ngữ sở hữu/nguồn sau "nào".** Nhãn: **current** (seed v5 có cặp M365 ↔ GWS cùng nhóm).

Ca: giữ M365, xin GWS. Lý do: **"Em chưa từng dùng phần mềm nào của Google nên cần làm quen."**

Lần tay:

1. `vietnameseUse` khớp "chưa từng dùng phần mềm nào", scope rỗng.
2. Chủ ngữ là "em". Phần theo sau "cua google…" không có trong danh sách loại trừ.
3. `appliesToHolding('')` gặp generic ⟹ **CONTRADICTS «chưa từng dùng phần mềm nào»**. Sai: người xin nói chưa dùng phần mềm của Google,
   còn thứ họ đang giữ là M365.

Cùng kiểu: "Em chưa dùng công cụ thiết kế nào **của Adobe**" (giữ Canva, xin Adobe); "chưa dùng ứng dụng nào **trên** điện thoại".

**R-2b — scope sở hữu dừng trước chữ số.** Nhãn: **current**.

Ca: giữ Canva/Figma, xin Adobe. Lý do: **"Em không có công cụ thiết kế 3D nên cần Adobe."**

Lần tay:

1. `vietnamesePossession` cho scope tham lam `(?:\s+\p{L}+){0,8}` dừng ở "3D" (chữ số đầu từ) ⟹ scope "thiết kế".
2. Phần theo sau "3d nen…" không bị loại ⟹ **CONTRADICTS «không có công cụ thiết kế»**.
3. Câu "…thiết kế vector" (toàn chữ cái) thì không bắn. Kết quả lệch nhau chỉ vì từ định ngữ bắt đầu bằng chữ số.

**Đề xuất sửa** (trong `applicantDenials`):

```ts
const following = normalized(clause.slice(match.index + match[0].length));
if (/^,?\s*(?:khac|ngoai|except|other than|phu hop|dap ung|de|to)\b/u.test(following)) continue;
// R-2b: định ngữ dính liền (chữ số / ký hiệu) ⟹ phạm vi chưa hết, không kết luận
if (/^[\p{N}(\/+&-]/u.test(following)) continue;
// R-2a: "nào của/of/from/trên/on/như/like X" ⟹ chỉ bắn khi X là tên/bí danh của công cụ đang giữ
const owner = /^(?:cua|of|from|tren|on|nhu|like|thuoc)\s+(.+?)(?=[,.;!?]|\s+(?:nen|va|nhung|de|can)\b|$)/u.exec(
  following,
);
if (owner && !holdings.some((held) => appliesToHolding(owner[1], held))) continue;
```

Muốn vậy thì cần truyền `holdings` vào hàm, hoặc trả `owner` ra để `heldToolReadingOf` kiểm.

**Test cần thêm** (findings spec, giữ M365 hoặc Canva):

- Ra CONSIDER:
  - "Em chưa từng dùng phần mềm nào của Google nên cần làm quen."
  - "Em chưa dùng công cụ thiết kế nào của Adobe."
  - "Em không có công cụ thiết kế 3D nên cần Adobe."
- Ra ASK_MORE:
  - Ca dương "Em chưa dùng công cụ thiết kế nào của Canva" (giữ Canva).

### R-3 (Required trước E2E C-OCR, cần Owner chọn) — Ảnh chụp điện thoại phổ biến bị từ chối

- **Vị trí:** `AI-module-SEP/src/ai_service/invoice_ocr.py:44-45`. Ảnh có `max(image.size) > 4000` ⟹ `None` ⟹ `DOCUMENT_UNREADABLE` ⟹ BE
  `NOT_READABLE`.
- Code đúng chữ AI-FIX-R4 ("cạnh dài ≤ 4000 px"). Nhưng ảnh JPEG gốc từ iPhone là 4032×3024 và từ Pixel là 4080×3072, cả hai đều ≤ 5 MiB nên
  BE nhận. Nhóm C-OCR dự kiến có "3–5 ảnh chụp hóa đơn", nên khó đạt ≥ 90 %. Nhãn: **current**.
- **Đề xuất:** thu nhỏ thay vì từ chối. Ví dụ `image.draft('L', …)` cho JPEG, rồi `image.thumbnail((3300, 3300))` (≈ 300 dpi cho A4). Đồng thời
  đặt trần pixel (ví dụ `Image.MAX_IMAGE_PIXELS = 40_000_000`, quá trần thì từ chối) để chống ảnh bomb.
- Việc này đổi chữ spec, cần Owner duyệt (ghi `D-n`). Sửa xong thì cập nhật README, `ai-features-usage.md` và test `4001 px`.
- Phụ: JPEG kiểu MPO (nhiều khung) cũng bị loại vì `n_frames != 1`. Nên đọc khung 0 cho JPEG, chỉ loại PNG động.

### R-4 (Required, quy trình deploy) — Hợp đồng v2 thêm trường bắt buộc nhưng không bump version

- **Vị trí:**
  - `AI-module-SEP/src/ai_service/contract_v2.py:286`: `textSource: InvoiceTextSource` là **bắt buộc**, luôn có, kể cả `PDF_TEXT`.
  - BE trên `dev` hiện tại: `invoiceExtractionResponseV2Schema` là `strictObject` và chưa có `textSource`.
- **Trigger:** Owner `modal deploy` bản AI R4 (để có prompt R4-3) trong khi BE đang chạy `dev` (chưa có R4-6). Khi đó mọi phản hồi hóa đơn bị
  từ chối vì có khóa lạ ⟹ `AiServiceAnswerInvalidError` ⟹ `COMPLETED + AI.OUTPUT_INVALID`, mọi ô `NOT_FOUND`. F4 MODEL hỏng trên toàn bộ
  môi trường đó. Nhãn: **current**, tùy thứ tự deploy.
- Chiều ngược lại an toàn: BE mới + Modal cũ. PDF vẫn chạy vì `textSource` là optional ở BE. Ảnh bị Modal cũ từ chối 422 ⟹ `FAILED`, và lỗi
  này không bị tính vào breaker.
- **Sửa:** ghi rõ trong PR hai repo: _merge + deploy BE trước, `modal deploy` sau_. Nếu cần prompt R4-3 sớm thì tách commit R4-3 thành PR AI
  riêng. Tùy chọn: ghi changelog hợp đồng (trường mới, BE cũ không đọc được).

### R-5 (Required, tài liệu — không chặn PR code) — R4-6 trái BRD 6.4 / QĐ-115ai / QĐ-115ak

- BRD 6.4 ghi "ảnh/scan ngoài phạm vi" (`QĐ-115ai`) và "Hoãn: … ảnh/scan" (`QĐ-115ak`). Bảng vai trò ghi IT Admin "chỉ PDF có lớp chữ".
  Luồng `SBF-19` ghi "IT Admin tải PDF".
- Quyết định gộp OCR của Owner (02/12) hiện chỉ nằm trong `AI-FIX-R4.md`.
- **Sửa:** ghi một QĐ mới ở lượt tài liệu cuối (QĐ-121+) sửa QĐ-115ai/115ak, cập nhật BRD 6.4 (5 chỗ), US/SBF-19, và ghi rõ luật "ô OCR tối đa
  `NEEDS_CHECK`, F5 bỏ bản đọc OCR".

---

## 4. Probe tay (tóm tắt)

| Luật       | Câu                                                                   | Kỳ vọng     | Kết quả lần tay                                                |
| ---------- | --------------------------------------------------------------------- | ----------- | -------------------------------------------------------------- |
| R4-1 nâng  | "Em chưa dùng Canva bao giờ, cần Figma" (giữ Canva)                   | SILENT      | SILENT: tiền tố không khớp `applicantUse` ✓                    |
| R4-1 nâng  | "Em có Canva đâu, cần Figma"                                          | SILENT      | SILENT: theo sau là "dau" ✓                                    |
| R4-1 nâng  | "Em đã có Canva Teams nhưng cần Figma"                                | CONSISTENT  | CONSISTENT «Canva Teams» (ứng viên dài nhất) ✓                 |
| R4-1 nâng  | "Hiện em đang dùng Canva"                                             | CONSISTENT  | SILENT: tiền tố "hien em…" (bỏ sót, an toàn)                   |
| R4-1 nâng  | **"Em có team 6 người, cần Jira"** (giữ GitHub Team)                  | SILENT      | **CONSISTENT «team»** ✗ R-1a                                   |
| R4-1 model | "Khách hàng dùng Canva để vẽ" + CONSISTENT                            | SILENT      | SILENT: `otherSpeaker` ✓                                       |
| R4-1 model | "Khách hàng **của em** dùng Canva" + CONSISTENT                       | SILENT      | CONSISTENT: `otherSpeaker` cần động từ ngay sau (Optional O-2) |
| R4-1 model | "I don't use Canva" + CONSISTENT                                      | SILENT      | CONSISTENT: `denialBefore` không có `don't` (O-2)              |
| R4-2       | "Office365", "MS365", "G-Suite", "Jira" (app "Jira Software"), "Zoom" | CONSISTENT  | ✓, có spec                                                     |
| R4-2       | **"Zoom Workplace Pro"** cho fact `Slack (plan: Pro)`                 | SILENT      | **CONSISTENT** ✗ R-1b                                          |
| R4-2       | Câu NFD "M365 của em…"                                                | CONSISTENT  | ✓: `fold` chạy NFKC trước `stripMarks`                         |
| R4-4       | "Khách hàng không có công cụ thiết kế…"                               | không bắn   | ✓ (chủ ngữ)                                                    |
| R4-4       | "Không phải em chưa dùng công cụ thiết kế nào"                        | không bắn   | ✓                                                              |
| R4-4       | "Em không có công cụ để vẽ sơ đồ mạng"                                | không bắn   | ✓ ("de")                                                       |
| R4-4       | "Em không có công cụ thiết kế nên cần Figma" (giữ Canva)              | CONTRADICTS | ✓                                                              |
| R4-4       | **"Em chưa từng dùng phần mềm nào của Google…"** (giữ M365)           | không bắn   | **CONTRADICTS** ✗ R-2a                                         |
| R4-4       | **"Em không có công cụ thiết kế 3D nên cần Adobe"** (giữ Canva)       | không bắn   | **CONTRADICTS** ✗ R-2b                                         |
| R4-4       | "Trước đây em chưa từng dùng công cụ thiết kế nào"                    | CONTRADICTS | không bắn: chủ ngữ "truoc day em" (bỏ sót, an toàn)            |
| R4-5       | "Em chưa bao giờ dùng công cụ thiết kế nào" NFC/NFD                   | CONTRADICTS | ✓ (spec)                                                       |
| R4-5       | "Em chưa sử dụng **bất kỳ** công cụ thiết kế nào"                     | CONTRADICTS | không bắn (bỏ sót; hậu kiểm vẫn hạ CONSISTENT sai của model)   |
| R4-3       | "…công cụ khác đang chờ duyệt?"                                       | loại        | loại ✓                                                         |
| R4-3       | "Bạn cần công cụ này để kiểm tra trình duyệt nào?"                    | giữ         | giữ ✓ (`(?<!trinh )`)                                          |
| R4-3       | "Bạn **cần duyệt** tài liệu thiết kế bằng công cụ nào?"               | giữ         | **loại** (báo động giả nhẹ, thay bằng câu mẫu, O-3)            |
| R4-3       | "…khi Request khác **đang chờ xử lý**?"                               | loại?       | giữ (ngoài phạm vi chữ "duyệt", O-3)                           |

---

## 5. OCR R4-6 — an toàn

| Mục                        | Đánh giá                                                                                                                                                                                                                                                                                                                                                             |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loại MIME                  | BE: chỉ `application/pdf`, `image/png`, `image/jpeg` (`contract.policy.ts:60-68`), có kiểm chữ ký lúc upload (`contentMatchesType`). AI: `Image.open(formats=[...])` chỉ nhận đúng định dạng khai báo. GIF giả PNG hay PNG giả JPEG ⟹ 422 (có test).                                                                                                                 |
| Kích thước                 | 5 MiB ở cả BE (`INVOICE_MAX_BYTES`) và AI (`contract_v2.py`). Ảnh ≤ 4000 px (R-3). Ảnh bomb: 4000² gray/RGBA ≤ 64 MB, dưới `RLIMIT_AS` 1 GiB.                                                                                                                                                                                                                        |
| Số trang                   | PDF scan ≤ 3 trang (`invoice_ocr.py:61-62`), có test 4 trang ⟹ 422. PDF có lớp chữ > 3 trang ⟹ pypdf báo lỗi như cũ.                                                                                                                                                                                                                                                 |
| Cô lập                     | Worker riêng cho mỗi lần đọc, tối đa 2 đồng thời. `start_new_session` + `killpg` diệt cả Tesseract (`pdf_isolated.py:44-69`), có test POSIX. Có `asyncio.shield` + trả slot khi khách ngắt. Stderr ⟹ DEVNULL, lỗi bị nuốt, không lộ nội dung.                                                                                                                        |
| Review-only                | Mọi ô OCR, kể cả `netAmount` suy ra, tối đa `NEEDS_CHECK`. F5 bỏ bản đọc OCR. `checks` số học và gợi ý `subscriptionLineId` chỉ là gợi ý. Không có chỗ nào khác đọc `fields`. ✓                                                                                                                                                                                      |
| Lỗi/timeout                | OCR trống, ảnh hỏng hoặc quá deadline ⟹ `DOCUMENT_UNREADABLE` ⟹ BE `NOT_READABLE`. Breaker coi lỗi này là thành công nên không mở mạch. Thiếu Tesseract cũng ra `DOCUMENT_UNREADABLE`, im lặng (O-6).                                                                                                                                                                |
| Lộ dữ liệu (QĐ-102)        | OCR chạy trong front Modal của nhóm. Tesseract và pdfium chạy cục bộ, không gọi ra ngoài. ✓                                                                                                                                                                                                                                                                          |
| Dependency                 | `pypdfium2 5.15.2` (Apache-2.0/BSD-3), `pillow 12.3.0` (MIT-CMU), `tesseract-ocr` + `-vie` (Apache-2.0) qua apt, không ghim phiên bản (O-7). Image tăng khoảng 30–50 MB. Repo AI không có CI. Test route OCR tự `skipUnless` khi máy không có Tesseract, nên cần bằng chứng đã chạy khi có Tesseract.                                                                |
| Hiệu năng (theory, cần đo) | Front chỉ có `cpu=0.5, memory=1024`, `INVOICE_WORKERS=2`, `OMP_THREAD_LIMIT=1`. OCR `vie+eng` cho 3 trang ở 200 dpi trên 0,5 vCPU có thể vượt deadline chung 20 s ⟹ `NOT_READABLE`. Hai OCR ảnh 12 MP đồng thời có thể đẩy RSS sát 1 GiB, làm chết cả front, kéo theo các lần phân tích đang chạy. Bản đọc tiếng Anh gọi OCR **hai lần** (locale `en` xác nhận lại). |

**Hợp đồng BE ↔ AI:**

- Khớp: `mediaType` enum giống nhau, `textSource` `PDF_TEXT|OCR`. Fixture `invoice.response.ok.json` giống từng byte ở hai repo (`cmp` = IDENTICAL,
  cùng sha `6a833036…`).
- `contractVersion` vẫn là `"2"`; xem R-4.
- Nhãn fact có thêm "(aliases: …)", vẫn ≤ 500 ký tự, đúng giới hạn `AnalysisFact.label` của AI.

---

## 6. OpenAPI BE đổi — cập nhật mô tả API cho FE

1. **`purchaseInvoiceReadingCreate`** (`POST /purchase-invoice-readings`):
   - summary đổi thành "Read a purchase invoice PDF or PNG/JPEG image";
   - mô tả 202 và 404 đổi;
   - tin nhắn lỗi `INVOICE_READING.DOCUMENT_NOT_FOUND` (vi: "Không tìm thấy tệp hóa đơn đã tải lên.") và `INVOICE_READING.FILE_TOO_LARGE`
     ("Tệp hóa đơn vượt quá 5 MiB.") đổi;
   - **mã lỗi và HTTP status không đổi**;
   - FE cho chọn ảnh PNG/JPEG đã upload với `purpose=PURCHASE_DOCUMENT`.
2. **`purchaseInvoiceReadingGet`**: `reading.textSource` là **trường mới, bắt buộc, nullable**, enum `PDF_TEXT | OCR | null`.
   - `OCR`: FE điền sẵn giá trị `NEEDS_CHECK` và hiện "Đọc từ ảnh — kiểm lại từng ô".
   - `PDF_TEXT`: giữ như cũ, chỉ điền ô `VERIFIED`.
   - Bản đọc cũ đã COMPLETED trả `PDF_TEXT`; bản lỗi trả `null`.
3. Mô tả 403 đổi thành "invoice files". Hướng dẫn `docs/guides/ai-features-usage.md` §2.3 đã cập nhật.

---

## 7. Optional / Nit / FYI

- **O-1 (Optional)** `genericSuffixes` (`analysis-tool-names.policy.ts:52`) cắt "Teams" khỏi app "Microsoft Teams" thành neo "Microsoft".
  "Em dùng Microsoft 365" sẽ thành CONSISTENT cho fact Teams. Nhãn: theory với v5, legacy với v4. Không nên tạo tên rút gọn khi phần còn lại chỉ
  là tên hãng.
- **O-2 (Optional)** `allowsHeldConsistency` (`analysis-tool-assertion.policy.ts:10-12`) chưa bắt `don't/doesn't/haven't`. `otherSpeaker` cần
  động từ ngay sau chủ ngữ ("khách hàng **của em** dùng" lọt). Chỉ ảnh hưởng đường model sai.
- **O-3 (Optional)** `APPROVAL_STATUS` loại cả "cần duyệt / xét duyệt tài liệu" theo nghĩa _xem lại_. Câu mẫu thay vào nên không sai, chỉ mất
  câu hỏi hay. "đang chờ xử lý" chưa bị bắt.
- **O-4 (Optional)** R4-5 bỏ sót "chưa sử dụng **bất kỳ**…", "chưa có công cụ … nào", mệnh đề có trạng từ đứng trước chủ ngữ ("Hiện tại em…").
  Bỏ sót theo hướng an toàn; hậu kiểm neo tên vẫn hạ CONSISTENT sai.
- **O-5 (Optional)** Nhóm "Liên lạc (email, chat, họp)": `appliesToHolding` coi từ con "chat" hay "email" là cả nhóm. "Em chưa dùng ứng dụng chat
  nào, cần Slack" khi giữ Zoom sẽ ra CONTRADICTS (còn tranh cãi).
- **O-6 (Optional)** Thiếu Tesseract hoặc gói `vie` (image deploy sai) ⟹ mọi ảnh hoặc scan ra `NOT_READABLE`, không có tín hiệu vận hành.
  Nên trả `model_error` (500) khi `FileNotFoundError`, hoặc báo `ocr: false` ở `/healthz`.
- **O-7 (Optional)** Ghim `pypdfium2`/`pillow` bằng `==` như `pypdf` (hiện là khoảng, uv.lock đã ghim). Ghim phiên bản apt `tesseract-ocr` để
  tái lập được.
- **O-8 (Optional)** Lưu `textSource` trong JSON `fields`, cạnh `subscriptionId`. Theo `database-business.md` thì metadata của bản đọc nên là
  cột riêng (enum) để lọc F5 bằng SQL. Hiện lọc trong bộ nhớ sau `completedByDocumentIds`.
- **O-9 (Optional)** Khi tiếp tục sửa, không có câu "Em có Pro/Teams/team…" trong ca E2E nên R-1 không lộ ra trong bộ hiện tại. Cần thêm ca (§8).
- **FYI** Phiên bản ngữ cảnh lên `analysis-context-v4`: sau deploy, mọi thẻ đang mở sẽ được model soạn lại một lượt, tốn chi phí Modal một lần.
- **FYI** Lý do NFD vẫn làm TERM bỏ sót (`analysis-term.policy.ts` không NFC), có từ trước. Quote tất định ở R4-5 là dạng NFC, nên với lý do gốc
  NFD, so khớp "quote ⊂ nguồn" theo byte có thể báo trượt trong harness.
- **FYI** PDF "có thể tìm kiếm" (máy scan tự gắn lớp chữ OCR) vẫn vào đường `PDF_TEXT` và có thể thành `VERIFIED`. Chuyện này có từ trước R4-6.

---

## 8. Điều kiện trước E2E MODEL (B, C, C-OCR, E; mục tiêu ≥ 90 %)

1. Sửa R-1 và R-2, kèm spec ở §3. Rebase (R-0), CI xanh trên head mới.
2. Môi trường E2E: deploy **BE R4 trước**, rồi `modal deploy` bản AI R4 (R-4). Kiểm `/healthz` ra `promptVersions.analysis = ara-prompt-v2`,
   và trong front có `tesseract --list-langs` gồm `vie`, `eng`.
3. Owner chốt R-3 (thu nhỏ ảnh hay giữ ≤ 4000 px). Nếu giữ, bộ ảnh C-OCR phải ≤ 4000 px và ghi rõ giới hạn trong báo cáo.
4. Đo trên Modal trước khi chấm: một PDF scan 3 trang, một ảnh 4000×3000, và 2 OCR đồng thời. Ghi độ trễ và bộ nhớ front. Nếu vượt 20 s hoặc sát
   1 GiB thì tăng `cpu`/`memory` của front hoặc giảm `INVOICE_WORKERS` cho OCR.
5. Harness map lại sang seed v5. N10 dựng lại bằng ChatGPT/"Trợ lý AI".

**Ca E2E nên thêm**

- **B (ca âm):**
  - "Em có team 6 người, cần Jira" (giữ GitHub Team);
  - Slack Pro ↔ Zoom Workplace Pro, lý do nhắc "Pro";
  - M365 BS ↔ GWS BS, lý do nhắc "Business Standard";
  - Canva Teams ↔ Adobe "for teams";
  - "Em chưa từng dùng phần mềm nào của Google" (giữ M365);
  - "Em không có công cụ thiết kế 3D" (giữ Canva);
  - "Khách hàng/Đối tác…", "Không phải em chưa…".
- **B (ca dương):**
  - "MS365", "G-Suite", "đã có Adobe", "Gói Professional";
  - "Em chưa bao giờ dùng công cụ thiết kế nào" (cả bản NFD).
- **B (T03):** model bật, câu hỏi không có "duyệt".
- **C-OCR:**
  - 2 PDF scan (`real-invoices/scanned-*`);
  - PNG chụp màn hình, JPEG chụp điện thoại 4000×3000, JPEG có EXIF xoay;
  - ảnh 4032×3024 (kỳ vọng theo quyết định R-3);
  - scan 3 trang (đo thời gian), scan 4 trang ⟹ `NOT_READABLE`, ảnh hỏng ⟹ `NOT_READABLE`;
  - GIF ⟹ 404, ảnh > 5 MiB ⟹ 422;
  - kỳ vọng: **0 ô `VERIFIED`**, ô đọc được là `NEEDS_CHECK` có giá trị, `textSource=OCR`.
- **D/F5:** hóa đơn chỉ có ảnh OCR ⟹ không có cột "tệp ghi", không tô lệch. Hóa đơn có cả PDF lẫn ảnh ⟹ dùng PDF.
- **E:**
  - mạch mở ⟹ F4 `FAILED AI.PROVIDER_UNAVAILABLE` ngay;
  - hai OCR song song không làm chết front;
  - timeout ⟹ `AI.PROVIDER_TIMEOUT`;
  - BE mới + Modal cũ: ảnh ⟹ `FAILED`, PDF vẫn chạy.
