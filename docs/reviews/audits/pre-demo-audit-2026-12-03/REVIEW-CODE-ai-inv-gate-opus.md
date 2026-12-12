# Review code — ai-inv-gate 1.1 (Opus, độc lập, 03/12/2026)

Skill đã đọc/dùng: `agent-skills:code-review-and-quality` (5 trục, nhãn mức độ), `agent-skills:security-and-hardening`
(đầu ra LLM là dữ liệu không tin cậy, regex dựng từ span AI, bí mật khi eval), `superpowers:verification-before-completion`
(mọi kết luận dưới đây có lệnh/đọc code kèm theo; không tin lời khai coder).

Phạm vi: đọc tĩnh + `git`/`gh`. Không chạy test, không chạy script chấm, không gọi Modal, không sửa code, không commit.

- BE `origin/fix/inv-span-guards` `1b107f24c` (19 commit trên `201c71db4`), diff `origin/dev...` 16 file +1087/−19.
- AI `origin/feat/inv-prompt-v4` `d3f6db1` (3 commit trên `210071e`).
- Đối chiếu: `PROMPT-ai-inv-gate.md` 1.1, `AI-INV-PATH.md` (trên `origin/dev`), `DECISIONS-ai-inv-gate.md` D-1…D-9, AI `OVERNIGHT-DECISIONS-inv-v4.md` D-9…D-11,
  `NOTE MD/logs-ai-inv-gate.txt`, `NOTE MD/ai-inv-gate/*`.

## Kết luận

- **BE: sẵn sàng tạo PR vào `dev`.** Code sản phẩm đúng thiết kế R1–R7 + prefill + `matchSubscriptionLine`; không tìm thấy đường nào làm ô sai thành
  `VERIFIED` mới (không mở lỗ). Khuyến nghị sửa **I-1** (1 dòng + 1 assert, script dev) ngay trong PR; **I-2** là quyết định của Owner (chấp nhận hoặc thu hẹp R2 sau).
- **AI: sẵn sàng deploy app demo từ `d3f6db1` (src giống `94be282` và `210071e`)** sau khi BE merge + deploy và chấm lại hai file cases trên SHA `dev`
  (nếu I-1 chưa sửa: kiểm tay `droppedByLocale = []` trong JSON).
- Kết quả hai lượt cổng **có thật**: tôi so từng span câu trả lời với đáp án và lần theo code BE ⟹ 0 `verifiedWrong`, 0 `downgradedCorrect`, độ phủ 244/246 khớp `.be.json`.

## Đã tự kiểm (bằng chứng)

| Mục                 | Cách kiểm                                                                                   | Kết quả                                                                                                                                                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Gộp vào `dev`       | `git merge-tree --write-tree origin/dev origin/fix/inv-span-guards`                         | sạch (`6035e99c7`). `dev` đã đi tới `2f4e4f99d` (#148, requests/licensing), không chạm file hóa đơn trừ 1 spec purchase-invoice                                                                                           |
| CI                  | `gh run view 47101840134`                                                                   | `headSha` `1b107f24c`, mọi job success (Deploy skipped). Log: `invoice-span-guards.policy.spec.ts` PASS (quality), `invoice-reading.http-spec.ts` PASS (http-contract), `test:scripts` 324 pass/0 fail trong `pnpm check` |
| D-1 fixture         | `git show <ref>:<path> \| sha256sum` hai repo                                               | BE = AI = `0f3ebfc8…8dd8826`; `dev` cũ `6e71e52d…9344` (đúng là đã đổi). EV-11 `CAD`, `["D1","D8"]`, `warnings: []`; spec layout `:137` thêm assert CAD/D8; SPEC `:378`, `:660` sửa                                       |
| Prompt AI không đổi | `git diff 7a4e1b5 210071e -- src`, `git diff 210071e d3f6db1 -- src pyproject.toml uv.lock` | rỗng cả hai. `709699f` chỉ ghép dòng (ruff); `94be282` = fixture, README §5a, `smoke_w5` nhãn prompt, test. `app.py`/`app_v2.py` import `invoice_extraction_v4` ⟹ `/healthz` `inv-prompt-v4`; `origin/main` là ancestor   |
| Contract            | diff stat                                                                                   | `openapi.json` không đổi; schema v2 và enum `reason` giữ nguyên (`AMBIGUOUS` sẵn có); `needsCheck` chỉ trong `LayoutResult`                                                                                               |
| Test không bị nới   | `git diff --numstat`                                                                        | mọi spec có sẵn chỉ **thêm** dòng; không xóa test; spec span cũ không đổi (ca `$` + `Currency AUD` vẫn `AMBIGUOUS`)                                                                                                       |
| Vận hành eval       | `NOTE MD/ai-inv-gate/*`                                                                     | deploy đúng `saas-sentry-ai-dev`; app demo vẫn deployment 17/11; token sinh trong process, log thay `[REDACTED]`                                                                                                          |

### Chấm lại độc lập hai lượt cổng (không chạy script, lần theo code)

So `answer.parsed` với `sample.parsed` (script tạm ở scratchpad): `sourceText` **trùng từng ký tự** với `samples.json` ở cả 17 mẫu, hai lượt giống nhau; chỉ 5 chỗ lệch:

| Mẫu          | Ô                      | Trả lời / đáp án              | Luật BE xử lý (đã lần code)                                                              | Tính                        |
| ------------ | ---------------------- | ----------------------------- | ---------------------------------------------------------------------------------------- | --------------------------- |
| EV-02        | `lines[1].description` | `Visio Plan` / `Visio Plan 2` | R2: token giữa mô tả và `400.000` = `2 2`, bỏ quantity còn `2` ⟹ `NEEDS_CHECK AMBIGUOUS` | khác value ⟹ chỉ mất độ phủ |
| EV-06        | `lines[2].unitPrice`   | `6.25` / null                 | R1: `6.25` in 1 lần, span khác cùng chữ = 1 (amount) ⟹ hạ                                | không sai                   |
| EV-06        | `lines[3].amount`      | `-15.00` / `(15.00)`          | R6 ⟹ cả hai `VERIFIED -15`                                                               | đúng                        |
| EV-06        | `taxLines[0].label`    | `Tax 10` / `Tax`              | R4 (rate `10`) ⟹ `Tax`                                                                   | đúng                        |
| EV-11        | `header.total`         | null / `50.00`                | `NOT_FOUND`                                                                              | mất độ phủ                  |
| EV-14, EV-17 | `lines[1].unitPrice`   | `1.50`, `45.00` / null        | R1 (mỗi số in 1 lần)                                                                     | không sai                   |

Dòng rebill EV-06 `1 12.50 12.50` giữ `VERIFIED` (in 3 lần, 2 span khác). Độ phủ 244/246 = EV-02 −1, EV-11 −1, khớp `.be.json`.
Mẫu số đáp án `VERIFIED` = 246 = 247 span khác null − 1 (EV-10 `0.008`, `AMBIGUOUS` có từ trước) ⟹ **luật mới không hạ ô nào của đáp án**
(tự chấm 232/232 vì EV-13 tự chấm dùng `OCR`; lượt live EV-13 trả `PDF_TEXT` ⟹ +14 ô).

## Phát hiện

### Important

**I-1 — Script cổng cho qua ca bị loại cả bài (`droppedByLocale`) và ô mất giá trị; độ phủ chỉ báo cáo.**
`scripts/dev/score-invoice-eval.ts:123-131`, `:173-180`. Ca bị `droppedByLocale` ⟹ `mapped = emptyInvoice()` ⟹ mọi ô null ⟹ không vào `verifiedWrong`
(không `VERIFIED`) cũng không vào `downgradedCorrect` (khác value) ⟹ cổng vẫn PASS nếu ca đó không thuộc 6 ca thuế. Bằng chứng thật: lượt v4 run1 cũ
(`logs-ai-inv-gate.txt`) có `droppedByLocale: EV-11` mà gate `PASS`. Mô phỏng cũng lệch sản phẩm: production gọi `vi` trước, chỉ loại khi lượt `en` xác nhận
lệch; mẫu `vi` mà câu trả lời đọc ra tiền ngoại sẽ được map bằng `en` ở production (có thể `currency` `VERIFIED` sai) nhưng script bỏ qua.
Tương tự, câu trả lời `OCR` hoặc ô bị hạ về null (`NOT_VERBATIM` của R7) không bao giờ làm trượt cổng — chỉ thấy ở `coverage`.
Đây là khe của prompt (cổng §Phần 1 không có hai điều kiện này), coder làm đúng chữ prompt; Owner duyệt §5(1) "kèm … độ phủ".
Nhãn: **lý thuyết với 2 lượt cổng** (0 drop, độ phủ 99,19 %), **đã xảy ra** ở run1 cũ.
Sửa đề xuất: thêm `droppedByLocale.length === 0` vào `passed` (+ 1 assert trong `score-invoice-eval.test.mjs` cho ca chỉ có drop);
cân nhắc sàn độ phủ (vd. ≥ 0,95). Cả hai không đổi kết quả 2 lượt hiện có.

**I-2 — R2 hạ nhầm mô tả đúng khi giữa tên và số lượng có cột chữ (đơn vị tính, kỳ in trước số lượng).**
`invoice-span.policy.ts` `truncatedDescription`: chỉ bỏ 1 token = quantity, dấu, mã/ký hiệu tiền. Hóa đơn GTGT VN chuẩn có cột "Đơn vị tính" giữa
"Tên hàng hóa, dịch vụ" và "Số lượng" (đã thấy ở `NOTE MD/e2e-w5/real-invoices/vi-template-gtgt-blank-01.pdf`). Dòng pypdf dạng
`1 Microsoft 365 Business Standard Người dùng 10 300.000 3.000.000` ⟹ còn `người`, `dùng` ⟹ `AMBIGUOUS` ⟹ `matchSubscriptionLine` trả null ⟹ prefill
`LINES_NOT_MATCHED` `CHECK` (`invoice-prefill.policy.ts:106`) — mất gợi ý dòng thuê bao, đúng phần "one-touch". Cũng xảy ra với `10 hrs`, `Dec 2026 10 …`.
Hướng an toàn (không tạo `VERIFIED` sai) nhưng là hồi quy UX so với `dev`; 17 mẫu không có cột này nên cổng không thấy. Gốc ở thiết kế R2 (`AI-INV-PATH.md` §2), không phải lỗi coder.
Nhãn: **dữ liệu thật — chưa xác nhận** (chưa có PDF VN đã điền để xem pypdf có gộp hàng trên 1 dòng).
Đề xuất cho Owner: (a) chấp nhận cho demo nếu hóa đơn demo là mẫu EV/không có cột ĐVT, ghi D-n; hoặc (b) follow-up nhỏ: bỏ thêm token thuộc span `period` của dòng và chỉ
coi là "bị cắt" khi token còn lại chứa chữ số (đúng lớp lỗi đã quan sát: `Visio Plan 2`) hoặc dính chữ — giữ ca `Discount applied` thì cần thêm điều kiện riêng.
Nên chạy pypdf trên 1 hóa đơn VN thật đã điền trước 07/12.

### Minor

- **M-1 R5 bỏ nhầm dòng thật khi `[X, X, 0]`** (`removeAggregateTaxLine`): X·2 = tổng ⟹ bỏ dòng X đầu dù không phải dòng tổng (vd. GTGT nhiều thuế suất có dòng 0).
  Tự lộ qua `TAX_TOTAL_MISMATCH` nếu có `taxTotal`; thuế luôn `CHECK`. Lý thuyết. Gợi ý: chỉ bỏ khi `amount > 0` và (nếu có) bằng `taxTotal`.
- **M-2 R7 coi chữ cái dính số là cùng token**: `50.00USD`, `300.000VND`, `Rs.100` nay `NOT_VERBATIM` (test `['20','20USD',null]` cố ý). Hướng an toàn, mất độ phủ; nếu gặp
  hóa đơn thật in liền mã tiền thì nới lookahead cho `[A-Za-z]{3}`. Lý thuyết.
- **M-3 `resolveTargetD2` (đích `REQUEST`, `targetPlanName`) vẫn so `includes` với mô tả `AMBIGUOUS`**: `visio plan` (bị cắt) khớp đích `Visio Plan 1` ⟹ có thể lấy
  qty/giá của dòng khác với ô `OK`. Có từ trước, ngoài phạm vi prompt (chỉ nêu `matchSubscriptionLine`); đưa backlog.
- **M-4 `contentTokens` coi từ 3 chữ trùng mã ISO là tiền** (`All`, `Top`, `Cup`, `Try` …) ⟹ tên bị cắt đúng một token như vậy không bị R2 bắt. Lý thuyết.

### FYI

- D-7 (fallback khi thiếu cặp cột tiền) hợp lý, có `shortcut:` và test; giới hạn còn lại: `Storage 100 1 100` chép thành `Storage` không bị bắt. Chấp nhận.
- D-8 `textSource` mặc định `PDF_TEXT` = đúng `textSourceOf` production và là hướng **chặt hơn** (nhiều ô `VERIFIED` hơn để bắt sai); hai lượt cổng đều ghi `PDF_TEXT` tường minh ⟹ không che OCR.
- Follow-up coder tự thêm (số thuộc tên thuế `Tax1`, `VNĐ/đ/Đ`, footer cùng dòng, dấu nhân `x` theo golden, D7): đều là sửa **hạ nhầm** của R2/R4, có test đỏ→xanh và ca đối chứng; không đổi nghiệp vụ, không vượt phạm vi.
- R6 lấy bằng chứng dấu âm trên toàn văn bản (giống mô hình verbatim sẵn có cho mọi ô) — không phải lỗ mới.
- Eval gửi `locale` của mẫu; production với hóa đơn ngoại gọi `vi` trước rồi mới `en` ⟹ lượt `vi` đầu không được đo (có từ trước, không thuộc gói).
- Kiến trúc: `invoiceLocale` export chỉ để script; script ở `scripts/dev` import từ `src` (typecheck bao `scripts`, CI xanh) — chấp nhận theo prompt. Regex dựng từ span AI đã escape đủ; `taxLabelOf` có `\s+\(?\s*` (backtracking đa thức nhẹ, nhãn bị giới hạn độ dài) — Nit.
- HTTP spec R1+R2 dùng `mapInvoice` trong stub `findOwned` (không qua worker) — đủ cho yêu cầu prompt; wiring production qua `completedReading` → `mapInvoice` đã đọc.

## Việc tiếp theo

1. (Khuyến nghị) I-1 trong cùng PR; chạy lại CI.
2. Tạo PR `fix/inv-span-guards` → `dev`; Owner merge; deploy BE.
3. Trên checkout SHA `dev`: `pnpm prisma:generate`, chấm lại `2026-12-03-inv-v4-gate-run{1,2}.cases.jsonl`, ghi SHA; kiểm `gate.passed`, `droppedByLocale = []`.
4. Owner quyết I-2 (chấp nhận + D-n, hoặc follow-up) và deploy app demo từ `d3f6db1`.
