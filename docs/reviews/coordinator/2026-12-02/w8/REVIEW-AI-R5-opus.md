# Review độc lập vòng AI R5 (Opus), 02/12/2026

**Skill đã đọc/dùng:** `agent-skills:code-review-and-quality` (đọc đủ `SKILL.md`): review 5 trục, nhãn Critical/Required/Optional/FYI.
Kiểm trước khi kết luận theo tinh thần `superpowers:verification-before-completion` (không có skill đó trong cache addy, dùng equivalent):
mọi kết luận đều có `file:line`, lệnh git/gh đã chạy hoặc trace tay. Không dùng subagent. Không chạy test/CI/DB/Modal. Không sửa code, không commit.
Mọi probe là **lần tay** trên regex/code tại `47a4f3ce5` / `56d7618`, không thực thi.

**Phạm vi**

- BE `fix/w8-ai-r5` @ `47a4f3ce5` (= `origin/fix/w8-ai-r5`) = `origin/dev` `242759a6b` + 13 commit R3/R4 + 3 commit R5
  (`0912ffd37` R5-1, `34fd9721e` docs, `47a4f3ce5` R5-2). Diff R5: 8 file, +212/−15.
- AI-SERVICE `fix/w8-ai-r5` @ `56d7618` (= remote) = `origin/fix/w8-ai-r4` `419f4e6` + R5-3. PR so với `origin/main` `ef26a38`: 3 commit, 23 file.

---

## 1. Kết luận

| Repo           | Kết luận                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **BE**         | **Chưa mở PR ngay — cần một lượt nhỏ R6** (3 mục Required, cùng 2 file policy cộng spec, ước chừng 40–60 dòng). Rebase đúng, CI đúng kỳ vọng, R-1/R-2 của vòng trước đã sửa đúng ý. Nhưng còn 3 lỗ **tất định** chạm được trên seed v5: một do lệch `names[0]` (R5-B), một do chính R5-1 sinh ra (R5-C), một là phần còn lại của R-2 (R5-A). Nếu Owner chấp nhận ghi chúng là giới hạn đã biết thì PR mở được ngay; khi đó E2E B phải loại các câu ở §4 khỏi phép chấm. |
| **AI-SERVICE** | **Mở PR được** (R4 + R5-3). R5-3 sửa đúng R-3: ảnh điện thoại được thu nhỏ, trần 50 MP kiểm trước khi decode, MPO đọc khung đầu, APNG vẫn bị từ chối. Điều kiện kèm PR (không phải sửa code): (a) deploy **BE trước, `modal deploy` sau** (R-4 vòng trước vẫn đúng); (b) dán bằng chứng `uv run pytest` đã chạy cục bộ vì repo AI không có CI; (c) đo bộ nhớ front (§5).                                                                                                |

---

## 2. Bằng chứng quy trình

### 2.1 Rebase (R-0 vòng trước) — **Đạt**

`git range-diff 817c93fad..origin/fix/w8-ai-r3 242759a6b..fix/w8-ai-r5`:

- 13/13 commit R3-1…R4-6 đều là `=` (nội dung giống hệt, chỉ khác SHA).
- `c9b58ecad docs(w8): AI fix list R3…` là `<` (rỗng, đã bỏ) ✓.
- 3 commit R5 là `>` (mới).
- `git merge-tree --write-tree origin/dev HEAD` ra exit 0, không xung đột.

### 2.2 CI BE run `46721668688` — **Đạt**

- `headSha = 47a4f3ce5d402ae3aec51890cdc8ceff9e812cad` ✓.
- Job `quality` success, **mọi bước** success, gồm "Run local quality gate" (unit, lint, typecheck, arch), "Check Prisma schema…", "Verify OpenAPI export", "Audit production dependencies". `http-contract` và `e2e-smoke` cũng success.
- Integration: `integration (1|2|3)` và `integration-inband` đỏ. Tôi lấy tên test đỏ từ `--log-failed` của run R5 và run `dev` `46703128977` (headSha `242759a6b`), lọc dòng `● … › …`: **17 tên ở mỗi run, `diff` = rỗng** (seed ops/bootstrap ×8, commitments 01/01 ×7, group edges T-R38 ×1, department effective year ×1). Bộ đếm `Tests:` của 4 shard cũng khớp (1 / 2 / 13 / 1 failed).
- ai-assist: **16/16** file `test/integration/ai-assist/*.integration-spec.ts` có dòng `PASS`, 0 dòng `FAIL … ai-assist`.

### 2.3 Di chuyển `analysis-tool-names.policy.ts` → `decision-analysis/` — **Đạt**

- Dời sang `decision-analysis/` để `analysis-held-tool.policy.ts` (tầng luật, chạy cả khi AI tắt) dùng được mà không phải import ngược vào `decision-analysis-model/`.
- Hướng phụ thuộc: `decision-analysis-model → decision-analysis` (đã có sẵn: facts types, questions policy). Grep `decision-analysis/` không có import nào tới `decision-analysis-model`. Các capability mà `decision-analysis` import (`invocation`, `ai-service`) cũng không import ngược ⟹ không có vòng (ADR-0019 R6, S5 cho phép import giữa capability cùng module).
- `decision-analysis/` có 20 file, dưới trần 25 (ADR-0019 mục 3). Gate arch nằm trong bước quality gate, đã xanh.
- Nit: không có spec cạnh file `analysis-tool-names.policy.ts`; được phủ gián tiếp qua spec của postcheck và findings (O-4).

### 2.4 Contract BE ↔ AI-SERVICE — **Đạt**

- `invoice.response.ok.json` có sha256 `6a833036…a42c` ở cả `w8-ai-r5/test/fixtures/ai-contract-v2/` và `AI-module-SEP-r5/tests/fixtures/contract_v2/`. `MANIFEST.sha256` của cả hai repo cũng ghi đúng sha này.
- `textSource`: AI dùng `Literal["PDF_TEXT","OCR"]`, khóa bắt buộc (`contract_v2.py:229,288`). BE dùng `z.enum(['PDF_TEXT','OCR']).optional()` (`ai-contract-v2.types.ts:174,181`). `mediaType` hai bên cùng 3 giá trị.
- R5 không đổi contract. `contractVersion` vẫn là `"2"`, nên thứ tự deploy ở R-4 vòng trước vẫn áp dụng.
- FYI: bản thứ ba `docs/reviews/redesign/w5-ai-2026-11-29/contract-v2/invoice.response.ok.json` (sha `76d79644…`) là ảnh chụp lịch sử, thiếu `textSource`. Không có code nào đọc file này.

---

## 3. R-1 / R-2 / R-3 của review R3R4

| #                                                   | Kết luận         | Bằng chứng                                                                                                                                                                                                                                                                           |
| --------------------------------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R-0                                                 | **Đạt**          | §2.1                                                                                                                                                                                                                                                                                 |
| R-1a (tên gói chung nâng hạng SILENT)               | **Đạt**          | `analysis-tool-names.policy.ts:13-31,71-74,104-106`: gói toàn từ hạng (`Team`, `Pro`, `Business Standard`, `Workplace Pro`…) không còn là neo trần, chỉ còn `App Plan` và `gói/plan/bản Plan`. Spec `analysis-postcheck.policy.spec.ts:181-191`. Nhưng tiền tố mới sinh lỗ R5-C.     |
| R-1b (model CONSISTENT trích sản phẩm/gói đang xin) | **Đạt một phần** | `withoutRequestedNames` (`analysis-tool-names.policy.ts:81-88`), gọi từ `analysis-postcheck.policy.ts:144-149`. Bỏ alias/gói trùng với `softwareName`, `planName` và `software plan` của Request. Spec 5 ca (`:193-229`). **Ngoại lệ `index === 0`** để lại lỗ cùng-ứng-dụng (R5-B). |
| R-2a (`nào của X`)                                  | **Đạt một phần** | `analysis-held-tool.policy.ts:18-19,48-54,76,88-89`: `ownerPhrase` + `ownsTool`. Thêm từ dừng `của/trên/như/thuộc` cho scope sở hữu (`:12`). Spec 7 ca âm, 5 ca dương (`analysis-findings.policy.spec.ts`). Phần còn lại: định ngữ không bắt đầu bằng giới từ (R5-A).                |
| R-2b (scope dừng trước chữ số)                      | **Đạt**          | `unfinishedScope = /^[\p{N}(/+&-]/u` (`:20,75`). Spec "3D" và "đồ họa 2D".                                                                                                                                                                                                           |
| R-3 (ảnh điện thoại)                                | **Đạt**          | §5.                                                                                                                                                                                                                                                                                  |
| R-4 (thứ tự deploy)                                 | Còn hiệu lực     | Không phải việc code. Ghi vào mô tả PR của cả hai repo.                                                                                                                                                                                                                              |
| R-5 (BRD/QĐ cho OCR)                                | Còn mở           | Lượt tài liệu cuối. Không chặn PR code.                                                                                                                                                                                                                                              |

---

## 4. Phát hiện Critical / Required

**Critical: không có.** Không lần được đường nào dẫn tới mất dữ liệu, lộ dữ liệu hay tự duyệt.
Cả 3 mục dưới đây đều làm thẻ ra **sai tất định** (code tự sinh, không cần model sai), đúng loại lỗi mà mục tiêu "0 kết quả sai mà chắc chắn" nhắm tới.

### R5-A (Required) — Luật "chưa dùng … nào" bắn CONTRADICTS khi sau "nào/tools" là mệnh đề định ngữ

- **Vị trí:** `src/modules/ai-assist/decision-analysis/analysis-held-tool.policy.ts:73-76` (và `englishDenial` ở `:15-16`).
  `vietnameseUse` khớp tới chữ "nào" rồi bỏ qua phần sau. R5-2 mới chỉ chặn khi phần sau bắt đầu bằng giới từ sở hữu
  (`của/of/from/trên/như/thuộc/by`) hoặc ký tự số/ký hiệu.
- **Trigger (current, seed v5: DESH/ITA2 giữ Canva, xin Adobe hoặc Figma; cùng nhóm "Thiết kế & sáng tạo"):**
  1. "Em chưa dùng phần mềm nào **hỗ trợ dựng video 3D** nên cần Adobe."
     - `match` = "chưa dùng phần mềm nào", scope rỗng, chủ ngữ "em".
     - `following` = "ho tro dung video 3d nen…": không vào danh sách loại trừ; `unfinishedScope` thấy "h" nên không chặn; `ownerPhrase` = null.
     - `appliesToHolding('')` là generic ⟹ **CONTRADICTS «chưa dùng phần mềm nào»**, ghi đè đọc của model (`analysis-findings.policy.ts:44`).
  2. "Em chưa dùng ứng dụng nào **tốt như** Figma." ⟹ CONTRADICTS. `ownerPhrase` đòi `nhu` đứng đầu, ở đây đứng đầu là "tot".
  3. "I have never used any design tools **that support** 3D." ⟹ scope "design" ánh xạ sang "thiet ke" ⟹ CONTRADICTS.
  4. Cùng kiểu: "…nào chuyên về…", "…nào có tính năng…", "…nào thay cho Canva…".
- **Sửa:** cho luật bắn **chỉ khi** phần sau là hết mệnh đề hoặc một liên từ, tức dùng danh sách cho phép (fail-closed) thay vì danh sách chặn:

  ```ts
  const clauseEnd =
    /^(?:$|[,.;!:)]|(?:ca|het|nen|vi|va|nhung|ma|do|bao gio|truoc day|so|and|but|yet|before)(?!\p{L}))/u;
  // trong applicantDenials, sau unfinishedScope:
  const owner = ownerPhrase.exec(following)?.groups?.owner ?? null;
  if (owner === null && !clauseEnd.test(following)) continue;
  denials.push({ match, owner });
  ```

  Ca dương vẫn bắn: "…nào nên cần Figma", "…nào cả", "…nào.", "…tools and need one". Scope sở hữu tham lam vốn ra phần sau rỗng
  hoặc bắt đầu bằng từ dừng, nên không đổi.

- **Spec cần thêm** (`analysis-findings.policy.spec.ts`, giữ Canva): ba câu ở trên ⟹ `CONSIDER`. Ca dương "Em chưa dùng phần mềm nào cả." ⟹ `ASK_MORE`.

### R5-B (Required) — Lệch `names[0]`: Request cùng ứng dụng, khác gói, bị hạ ASK_MORE xuống CONSIDER

- **Vị trí:** `analysis-tool-names.policy.ts:84-86` (`index === 0 ||`) và `analysis-postcheck.policy.ts:146-149`.
- **Vì sao chạm được:** `SAME_GROUP_HELD` gồm cả gói khác của **cùng ứng dụng**. Bằng chứng: `similarPlanIdsOf(…, { includeSameApplication: true })`
  ở `requests-decision-facts.api.ts:112` và `policy-cross-check.service.ts:45`. Lọc ở `policy-cross-check.policy.ts:22` chỉ loại đúng `planId` đang xin.
- **Rủi ro trên catalogue seed v5:**
  - Tên ứng dụng v5 không trùng nhau theo biên chữ. Ca "Zoom Meetings ↔ Zoom Workplace" không có trong v5, và nếu có thì `withoutRequestedNames`
    cũng không bỏ "Zoom Meetings" vì tên này không nằm trong "zoom workplace".
  - Vì vậy lệch `names[0]` chỉ còn tác dụng ở các cặp **cùng ứng dụng**: ChatGPT **Team ↔ Plus** và Microsoft 365 **Business Standard ↔ Office Home & Business 2024 / Visio Standard 2024**.
  - Với ChatGPT, tên sản phẩm luôn có trong lý do. Sau seed: ITA1 giữ ChatGPT Team (`seats.ts:34`), ENG4 giữ ChatGPT Plus (R39 COMPLETED), ENG2 sắp giữ Plus (R25).
- **Trigger (current):** ITA1 (giữ ChatGPT Team) xin ChatGPT Plus, lý do "**Em dùng ChatGPT Plus để soạn tài liệu.**", model trả SILENT:
  1. names = [ChatGPT, ChatGPT Team, gói/plan/bản Team]. Requested = chatgpt / plus / chatgpt plus ⟹ chỉ bỏ được cái không trùng; "ChatGPT" giữ nhờ `index === 0`.
  2. `affirmedToolQuote`: tiền tố "em dung" khớp `applicantUse`; ứng viên "ChatGPT" có trong targets; phần sau "plus de…" không phủ định ⟹ **CONSISTENT «ChatGPT»**.
  3. `heldFinding` (`analysis-findings.policy.ts:44-46`) bỏ qua đọc CONSISTENT ⟹ `DUP_HELD` ra **CONSIDER** thay vì ASK_MORE.
     Đây đúng là ca trùng điển hình (đang có Team, xin thêm Plus) nhưng thẻ lại hạ mức.
  4. Đường model sai: model trả CONSISTENT với quote "ChatGPT Plus". Neo "chatgpt" nằm trong quote ⟹ giữ CONSISTENT.
- **Sửa:** khi fact có gói (`label` chứa `' (plan: '`) và `normalizedToolName(names[0]) === normalizedToolName(request.softwareName)`,
  chỉ giữ các neo **có tên gói đang giữ**: `ChatGPT Team`, `gói Team`, và tên gói trần nếu không phải từ hạng. Bỏ tên app và họ bí danh.
  Fixture `wire` cũ (label `'Writer'`, không có plan) không đổi, nên các spec hiện có vẫn xanh. Phác thảo:

  ```ts
  export function withoutRequestedNames(names, requested, heldPlan?: string) {
    const sources = requested.map(normalizedToolName).filter(Boolean);
    const sameApp = heldPlan !== undefined && sources[0] === normalizedToolName(names[0]);
    return names.filter((name, index) => {
      const n = normalizedToolName(name);
      if (sameApp && !n.includes(normalizedToolName(heldPlan))) return false;
      return (index === 0 && !sameApp) || !sources.some((s) => namePattern(withoutPlanPrefix(n)).test(s));
    });
  }
  ```

- **Spec:** `ChatGPT (plan: Team)`, request `ChatGPT/Plus`:
  - "Em dùng ChatGPT Plus để soạn tài liệu.", model SILENT ⟹ SILENT;
  - model CONSISTENT với quote "ChatGPT Plus" ⟹ SILENT;
  - "Em đang dùng ChatGPT Team nhưng cần Plus." ⟹ CONSISTENT «ChatGPT Team».
- Ghi quyết định vào `OVERNIGHT-DECISIONS-w8-ai.md` (D-n). Hiện lệch này chưa được ghi ở đâu trong repo.

### R5-C (Required, nhỏ) — Neo tiền tố `goi/ban/plan` mất dấu, trùng "gọi", "bạn", "plan"

- **Vị trí:** `analysis-tool-names.policy.ts:31,105` (`planPrefixes = ['goi','plan','ban']`). So khớp đi qua `normalizedToolName`,
  hàm này `stripMarks`, nên "gói/gọi/gối" đều thành `goi` và "bản/bạn/bàn/bán" đều thành `ban`. Lỗ này do **chính R5-1 sinh ra**.
- **Trigger (current, đường tất định `affirmedToolQuote`, `analysis-tool-assertion.policy.ts:21-39`):**
  1. GitHub Team (ENGH/ENG4/ENG5/ITA1) xin Jira, lý do "**Em có bạn team** lead đã dùng Jira nên cần để phối hợp." ⟹ ứng viên "bạn team" thành `ban team`, có trong targets ⟹ **CONSISTENT «bạn team»**.
  2. Canva Teams (DESH/ITA2) xin Figma, lý do "**Em có gọi Teams** với khách nhưng cần Figma để…" ⟹ CONSISTENT «gọi Teams».
  3. GitHub Team xin Jira, lý do "**Em có plan team** building cuối sprint…" ⟹ CONSISTENT «plan team».

  Cả ba hạ `DUP_HELD` từ ASK_MORE xuống CONSIDER.

- **Sửa (3–5 dòng):** bỏ `plan` và `ban` khỏi `planPrefixes`. Ở `affirmedToolQuote`, khi target khớp là dạng tiền tố thì kiểm thêm
  `/^(?:gói|bản)\s/u.test(fold(candidate, true))`, tức giữ dấu: `fold` chạy NFKC nên chuỗi NFD cũng được ghép lại.
  Cũng có thể giữ `bản` nếu kiểm dấu như vậy. Đường model sai (`quotesTool`) có thể để nguyên vì cần model sai trước.
- **Spec:** ba câu trên ⟹ SILENT; "Em đang dùng gói Team…" (cả bản NFD) vẫn CONSISTENT.

---

## 5. R-3 OCR (AI-SERVICE R5-3) — an toàn

Code: `src/ai_service/invoice_ocr.py:49-68`, hằng số ở `contract_v2.py:23-25`.

| Mục                                 | Đánh giá                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Trần 50 MP trước decode             | `Image.open` chỉ đọc header. `width*height > 50_000_000` ⟹ `None` (`:51-53`) trước khi `thumbnail`/`convert` gọi `load()` ✓. Biên đúng 50 MP vẫn đọc (test 10000×5000) ✓.                                                                                                                                                                                                                                                                                               |
| `DecompressionBombError`            | Pillow tự ném lỗi này trong `Image.open` khi ảnh > 2×`MAX_IMAGE_PIXELS` (≈179 MP). Lỗi là `Exception`, nên `pdf_worker.py:48` bắt ⟹ `{"ok": false}` ⟹ `pdf_isolated.py:108-112` ⟹ `DOCUMENT_UNREADABLE` (422) ⟹ BE `NOT_READABLE` ✓. Từ 89 MP đến 179 MP Pillow chỉ cảnh báo (stderr đã DEVNULL), sau đó luật 50 MP vẫn từ chối ✓. Chưa có test riêng (O-5).                                                                                                            |
| Thứ tự thu nhỏ rồi `exif_transpose` | `thumbnail((3300, 3300))` dùng khung **vuông**, nên cạnh dài ≤ 3300 bất kể xoay. `thumbnail` giữ `image.info["exif"]`, nên `exif_transpose(in_place=True)` sau đó vẫn xoay đúng. Test 4080×3072, orientation 6 ⟹ (2485, 3300) ✓. Với JPEG, `thumbnail` dùng `draft` (ít tốn bộ nhớ hơn). Ảnh PNG kiểu "P" bị Pillow ép resample NEAREST (FYI, hiếm).                                                                                                                    |
| MPO / APNG                          | `formats=["JPEG"]` vẫn trả `MpoImageFile`. Bỏ kiểm `n_frames` cho JPEG, không `seek` ⟹ đọc khung 0 ✓ (test pixel khung đầu trắng). PNG nhiều khung ⟹ `None` ✓ (test).                                                                                                                                                                                                                                                                                                   |
| Giữ nguyên                          | 5 MiB (`INVOICE_MAX_BYTES`), MIME và chữ ký (`Image.open(formats=[…])`, test GIF giả PNG / PNG giả JPEG), PDF scan ≤ 3 trang, render ≤ 3999 px (`:82`), deadline 20 s chung, `killpg` (`pdf_isolated.py:61-69`), `RLIMIT_AS` 1 GiB mỗi worker: diff R5 không chạm các phần này ✓.                                                                                                                                                                                       |
| Bộ nhớ (theory, cần đo)             | Ca xấu nhất là PNG RGBA trắng 50 MP: nén < 5 MiB, decode ≈ 200 MB, bước resize LANCZOS trung gian ≈ 66 MB ⟹ khoảng 300 MB mỗi worker, vẫn dưới `RLIMIT_AS` 1 GiB (vượt thì `MemoryError` ⟹ 422). Hai worker cùng lúc cộng tiến trình FastAPI ≈ 0,7–0,85 GiB. `memory=1024` (`modal_app.py:240`) là **request** của Modal, không phải hard limit, nên khó bị OOM-kill nhưng có thể sát. Ảnh điện thoại 12 MP chỉ khoảng 36 MB, không đáng lo. Chỉ IT Admin gửi được ảnh. |
| Tài liệu                            | README AI và `docs/guides/ai-features-usage.md:84,178` (BE) đã đổi sang 50 MP / 3300 px ✓. Chưa có D-n ghi Owner duyệt đổi chữ spec "≤ 4000 px" (O-3).                                                                                                                                                                                                                                                                                                                  |

---

## 6. Probe tay (≥ 3 câu mỗi luật)

### R-1 (hậu kiểm neo tên, `postCheck`)

| Ca (giữ → xin)                  | Câu / model                                                     | Kỳ vọng    | Kết quả tay                                                           |
| ------------------------------- | --------------------------------------------------------------- | ---------- | --------------------------------------------------------------------- |
| GitHub Team → Jira              | "Em có team 6 người, cần Jira…" / SILENT                        | SILENT     | SILENT ✓ (spec)                                                       |
| Slack Pro → Zoom Workplace Pro  | "Em cần Zoom Workplace Pro…" / CONSISTENT «Zoom Workplace Pro»  | SILENT     | SILENT ✓ (spec)                                                       |
| M365 BS → GWS BS                | CONSISTENT «Business Standard» và «gói Business Standard»       | SILENT     | SILENT ✓ (spec)                                                       |
| Canva Teams → Adobe "for teams" | CONSISTENT «Creative Cloud for teams»                           | SILENT     | SILENT ✓ (spec)                                                       |
| GitHub Team → Jira              | "Em đang dùng gói Team…" (bản NFD) / SILENT                     | CONSISTENT | CONSISTENT «gói Team» ✓ (`fold` NFKC)                                 |
| Figma Professional → Jira       | "Gói Professional hiện tại không đủ." / CONSISTENT              | CONSISTENT | ✓ (spec)                                                              |
| M365 → Writer                   | "MS365", "Office365", "G-Suite"                                 | CONSISTENT | ✓ (spec R4-2 vẫn xanh)                                                |
| **ChatGPT Team → ChatGPT Plus** | "Em dùng ChatGPT Plus để soạn tài liệu." / SILENT               | SILENT     | **CONSISTENT «ChatGPT»** ✗ R5-B                                       |
| **ChatGPT Team → ChatGPT Plus** | CONSISTENT «ChatGPT Plus»                                       | SILENT     | **CONSISTENT** ✗ R5-B                                                 |
| **GitHub Team → Jira**          | "Em có bạn team lead đã dùng Jira…" / SILENT                    | SILENT     | **CONSISTENT «bạn team»** ✗ R5-C                                      |
| **Canva Teams → Figma**         | "Em có gọi Teams với khách…" / SILENT                           | SILENT     | **CONSISTENT «gọi Teams»** ✗ R5-C                                     |
| M365 BS → GWS BS                | "Em đang dùng gói Business Standard của Microsoft" / CONSISTENT | CONSISTENT | SILENT (bỏ sót, an toàn: neo gói trùng với gói đang xin nên đã bị bỏ) |

### R-2 (luật phủ định tất định, `heldToolReadingOf`)

| Giữ         | Câu                                                                        | Kỳ vọng     | Kết quả tay                                           |
| ----------- | -------------------------------------------------------------------------- | ----------- | ----------------------------------------------------- |
| M365        | "Em chưa từng dùng phần mềm nào của Google nên cần làm quen." (NFC và NFD) | không bắn   | không bắn ✓ (owner "google")                          |
| M365        | "I have never used any software of Google."                                | không bắn   | không bắn ✓                                           |
| M365        | "Em chưa dùng phần mềm nào của Microsoft."                                 | CONTRADICTS | CONTRADICTS ✓ ("microsoft" nằm trong "microsoft 365") |
| Canva       | "Em chưa dùng công cụ thiết kế nào của Canva."                             | CONTRADICTS | ✓ (spec)                                              |
| Canva       | "Em không có công cụ thiết kế 3D nên cần Adobe." / "…thiết kế/đồ họa 2D…"  | không bắn   | không bắn ✓ (spec)                                    |
| Canva       | "Em không có công cụ thiết kế nên cần Figma."                              | CONTRADICTS | ✓ (scope dừng ở "nên", owner null)                    |
| Canva       | "Em không có công cụ thiết kế của riêng mình…"                             | ?           | không bắn (bỏ sót, an toàn)                           |
| **Canva**   | "Em chưa dùng phần mềm nào **hỗ trợ** dựng video 3D nên cần Adobe."        | không bắn   | **CONTRADICTS** ✗ R5-A                                |
| **Canva**   | "Em chưa dùng ứng dụng nào **tốt như** Figma."                             | không bắn   | **CONTRADICTS** ✗ R5-A                                |
| **Canva**   | "I have never used any design tools **that support** 3D."                  | không bắn   | **CONTRADICTS** ✗ R5-A                                |
| Canva       | "Em chưa dùng công cụ thiết kế nào của hãng khác ngoài Canva."             | không bắn   | CONTRADICTS (owner chứa "canva") ✗ O-1                |
| GitHub Team | "Em chưa dùng phần mềm nào của team nên cần Jira."                         | mơ hồ       | CONTRADICTS ("team" nằm trong "github team") O-1      |

### R-3 (OCR): xem §5. Đã trace 8 ca: 4032×3024, 4080×3072 có EXIF 6, 8000×7000, 10000×5000, >179 MP, MPO, APNG, GIF giả PNG.

---

## 7. OpenAPI đổi so với `dev` (cho mô tả API FE)

R5 **không** đổi OpenAPI. Toàn bộ thay đổi so với `dev` nằm ở R4-6 (`git diff 242759a6b 47a4f3ce5 -- openapi.json`):

1. **`purchaseInvoiceReadingCreate`** (`POST /purchase-invoice-readings`):
   - summary đổi thành "Read a purchase invoice PDF or PNG/JPEG image";
   - mô tả 202 đổi thành "Queues the uploaded PDF or PNG/JPEG image…"; 404 đổi thành "The uploaded invoice file is unavailable…";
   - tin nhắn `INVOICE_READING.DOCUMENT_NOT_FOUND`: vi "Không tìm thấy tệp hóa đơn đã tải lên.", en "There is no such uploaded invoice file.";
   - tin nhắn `INVOICE_READING.FILE_TOO_LARGE`: vi "Tệp hóa đơn vượt quá 5 MiB.", en "The invoice file exceeds 5 MiB.";
   - **mã lỗi và HTTP status không đổi**. FE cho chọn PNG/JPEG đã upload với `purpose=PURCHASE_DOCUMENT`.
2. **`purchaseInvoiceReadingGet`**: `reading.textSource` là **trường mới, bắt buộc, nullable**, enum `PDF_TEXT | OCR | null` ("Review all OCR fields").
   - `OCR`: mọi ô tối đa `NEEDS_CHECK`, FE hiện "Đọc từ ảnh — kiểm lại từng ô".
   - Bản đọc cũ COMPLETED trả `PDF_TEXT`, bản lỗi trả `null`.
3. 403 của GET đổi thành "Only IT administrators can read invoice files."
4. Giới hạn hiển thị cho FE (từ R5-3): ảnh ≤ 50 MP (ảnh lớn hơn 4000 px được thu nhỏ). PDF ≤ 3 trang. ≤ 5 MiB.

---

## 8. Ca E2E nên thêm

- **B (ca âm, sau R6):**
  - ITA1 (ChatGPT Team) xin ChatGPT Plus với "Em dùng ChatGPT Plus để…"; ENG4 (Plus sau R39) xin Team ⟹ `DUP_HELD` **ASK_MORE**;
  - GitHub Team xin Jira với "Em có bạn team…" / "Em có plan team…";
  - Canva Teams xin Figma với "Em có gọi Teams…";
  - Canva xin Adobe với "Em chưa dùng phần mềm nào hỗ trợ dựng video 3D", "…ứng dụng nào tốt như Figma", "never used any design tools that support 3D";
  - giữ các ca R-1/R-2 đã liệt kê ở review R3R4 (§8).
- **B (ca dương):**
  - "Em đang dùng ChatGPT Team nhưng cần Plus" ⟹ CONSISTENT;
  - "Em chưa dùng phần mềm nào của Microsoft" (giữ M365) ⟹ CONTRADICTS;
  - "Em chưa dùng phần mềm nào cả" ⟹ CONTRADICTS;
  - "Em đang dùng gói Team" (bản NFD).
- **C-OCR:**
  - JPEG iPhone 4032×3024 và Pixel 4080×3072 có EXIF xoay ⟹ đọc được, **0 ô `VERIFIED`**, `textSource=OCR`;
  - ảnh MPO (iPhone "Portrait") ⟹ đọc được;
  - PNG > 50 MP (≤ 5 MiB) ⟹ `NOT_READABLE`.
- **E:** hai ảnh 50 MP gửi đồng thời ⟹ front không chết. Ghi RSS của front trên Modal.

---

## 9. Optional / FYI

- **O-1 (Optional)** `ownsTool` (`analysis-held-tool.policy.ts:48-54`):
  - so cả các neo gói (`goi teams`, `github team`), nên owner là từ hạng ("của team", "của bạn") vẫn bắn;
  - owner chứa "khác/ngoài" ("của hãng khác ngoài Canva") cũng bắn.
  - Sửa: chỉ so owner với tên app và họ bí danh; nếu owner khớp `/\b(?:khac|ngoai|other|except)\b/` thì bỏ.
- **O-2 (Optional)** `escapeRegExp` + `within` (`:51-58`) gần như lặp `namePattern` (`analysis-tool-names.policy.ts:41-45`). Nên export một helper
  `containsName(outer, inner)` từ tool-names để dùng chung (skill: "reuse the canonical helper").
- **O-3 (Optional, tài liệu)** R5 chưa ghi vào `OVERNIGHT-DECISIONS-w8-ai.md` / `PROGRESS-w8-ai.md` / `FIX-TEST-w8-ai.md`. Cần ghi D-n cho
  "50 MP + thu nhỏ 3300 px" (Owner duyệt đổi chữ spec 4000 px) và cho lệch `names[0]`, hoặc ghi việc bỏ lệch này nếu sửa theo R5-B.
- **O-4 (Optional)** Thêm `analysis-tool-names.policy.spec.ts` cạnh file (theo quy ước "spec beside file"). Spec nên phủ `toolNamesOf`
  (gói từ hạng và gói không phải từ hạng) và `withoutRequestedNames`.
- **O-5 (Optional)** Test AI cho header > 179 MP ⟹ `DOCUMENT_UNREADABLE` (đường `DecompressionBombError`). Test PNG nhiều khung đã có.
- **O-6 (vẫn mở từ R3R4)** Thiếu Tesseract hoặc gói `vie` ⟹ mọi ảnh/scan ra `NOT_READABLE`, không có tín hiệu vận hành. Nên báo `ocr` ở `/healthz`.
- **FYI** `ANALYSIS_CONTEXT_VERSION` vẫn là `analysis-context-v4`, trong khi R5 đổi luật diễn giải. `dev` đang ở v2 nên không cần bump. Riêng môi trường E2E
  nào đã chạy bản R4 thì xóa thẻ cũ hoặc bump lên v5 để thẻ được soạn lại theo luật R5.
- **FYI** Fact `SAME_GROUP_HELD` không có `toolName` (danh sách tương tự bị cắt ≥ 500, hoặc bản ghi cũ chỉ có `heldPlanName`) thì `names[0]` là tên gói trần,
  ví dụ "Business Standard", và vẫn được giữ. Nhãn: theory/legacy.
- **FYI** PNG xám 16-bit (`I;16`) khi `convert("L")` có thể bị kẹp trắng. Có từ R4, hiếm gặp.
