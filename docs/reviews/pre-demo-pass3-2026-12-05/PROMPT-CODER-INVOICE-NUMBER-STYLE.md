# PROMPT coder (Codex hoặc Neon) — bộ đọc hóa đơn AI: hóa đơn VND viết số kiểu Anh (06/12/2026, prompt 1.0, cỡ S–M)

Một coder. Nhánh **`fix/invoice-number-style`** từ `origin/dev` (`dcaa2693d`), worktree `D:/FPT/FALL2026/Code/fix-invoice-style`. Log
`D:/FPT/FALL2026/NOTE MD/logs-invoice-style.txt`. Chạy **song song** được với gói `fix/pre-demo-audit-r1` của Neon (gói đó không đụng `src/modules/ai-assist/**`).
Hạn: `PACKAGE READY` trước 06/12 21:00.

Skill: `superpowers:test-driven-development`, `superpowers:systematic-debugging`, repo `be-quick-check`, `superpowers:verification-before-completion`.

## Lỗi (current, điều phối + agent đã tái hiện)

Hóa đơn thật ChatGPT Business (`NOTE MD/Invoice-FF3VTYG0-0001-redacted.pdf`, bản đã che thông tin cá nhân): **VND nhưng viết số kiểu Anh** — văn bản dịch vụ
AI rút ra (pypdf): `5 ₫649,000 ₫3,245,000`, `Subtotal ₫3,245,000`, `5 Standard seats free for 1 month -₫3,245,000`, `Total ₫0`. Trên VPS, đơn giá/thành tiền
`NOT_VERBATIM`, tiền tệ/tổng phụ/tổng null ⟹ FE "Chưa có thông tin", IT phải nhập tay.

Nguyên nhân (file:dòng trên `dcaa2693d`):
1. `src/modules/ai-assist/invoice-reading/invoice-reading-run.service.ts:41-45` `invoiceLocale` chọn kiểu số theo **tiền tệ**: VND hoặc không có ⟹ `vi`; chỉ tiền
   khác VND mới đọc lại với `en` (`:255-260`). Với `vi`, prompt AI (`AI-module-SEP/src/ai_service/prompts/invoice_extraction_v4.py:9-26`) bắt viết số kiểu Việt
   ⟹ mô hình đổi `649,000` thành `649.000` (không có trong văn bản ⟹ `NOT_VERBATIM`) và để null ô đầu hóa đơn.
2. Ép `en` vẫn chưa đủ: `invoice-span.policy.ts:143-164` `numberOf` từ chối nhóm nghìn đơn `\d{1,3}[.,]\d{3}` (mơ hồ với tiền có số lẻ); nhánh VND ở `parse`
   chỉ nhận dấu chấm (`vndDotNumberOf`) ⟹ `649,000` VND vẫn `AMBIGUOUS`.
3. Số âm có ký hiệu tiền chen giữa (`-₫3,245,000`): nhánh `equivalentNegative` của `spanToValue` (`invoice-span.policy.ts` ~`:205-210`) chỉ thử `-x`, `−x`, `(x)`
   ⟹ `NOT_VERBATIM`; dòng giảm giá mất số nên `classifyLine` (`prefill/invoice-layout.policy.ts:153-163`) xếp nhầm là `PLAN`.

## Hành vi đúng (chỉ BE, không đổi dịch vụ AI)

1. **Kiểu số theo văn bản:** `invoiceLocale` xét `sourceText`: có ≥ 1 nhóm nghìn kiểu Anh `\d{1,3}(?:,\d{3})+(?:\.\d+)?` và **không** có nhóm kiểu Việt
   `\d{1,3}(?:\.\d{3})+(?:,\d+)?` ⟹ `en` (kể cả tiền tệ VND hoặc null). Không có nhóm nghìn nào ⟹ như hiện nay. Đọc lại lần 2 với `en` như luồng hiện có.
2. **VND không có số lẻ:** khi tiền tệ là VND, `^\d{1,3}(,\d{3})+$` là nhóm nghìn (song song với `vndDotNumberOf` cho dấu chấm). **Chỉ** áp cho VND.
3. **Số âm có ký hiệu tiền:** `equivalentNegative` thử thêm `-{ký hiệu}x`, `−{ký hiệu}x`, `({ký hiệu}x)` với ký hiệu từ `currencySymbols` (`invoice-span.policy.ts:36-40`).
4. Không đổi: luật nguyên văn (không khớp "gần đúng"), kỳ không bắt đầu ngày 1 vẫn null (luật có test chủ đích), không suy tiền tệ khi mô hình trả null.

## Ví dụ nghiệp vụ (`VD-n`) — test, không sửa kỳ vọng

| # | Đầu vào | Kết quả đúng |
| --- | --- | --- |
| VD-1 | `sourceText` như trên; mô hình (lần đọc `en`) trả `649,000`, `3,245,000`, currency `₫` | đơn giá `649000`, thành tiền `3245000`, tiền tệ `VND`, đều `VERIFIED` |
| VD-2 | Cùng nguồn; dòng 2 mô hình trả `-3,245,000` | `-3245000` `VERIFIED`; dòng 2 phân loại `CREDIT` (không phải `PLAN`) |
| VD-3 | `Total ₫0` | `total` = `0` |
| VD-4 | `invoiceLocale` với `sourceText` hóa đơn GTGT seed v6 (`1.234.000`, `Mã số thuế`) | `vi`, chỉ 1 lần gọi AI (giữ test `invoice-reading-run.service.spec.ts:188-189`) |
| VD-5 | Tiền USD, ô `1,234` ở `en` | vẫn `AMBIGUOUS` (giữ test hiện có `invoice-span.policy.spec.ts` ~`:104`) |
| VD-6 | VND `649,5` hoặc `1.5` | vẫn `AMBIGUOUS` |
| VD-7 | VND kiểu Việt `649.000` ở `vi` | `649000` (giữ nguyên) |

Đột biến: MUT-1 bỏ nhận diện kiểu Anh trong `invoiceLocale` ⟹ VD-1 đỏ; MUT-2 cho `,` là nhóm nghìn với mọi tiền tệ ⟹ VD-5 đỏ; MUT-3 bỏ dạng có ký
hiệu trong `equivalentNegative` ⟹ VD-2 đỏ; MUT-4 nhận diện `en` khi văn bản có cả nhóm chấm ⟹ VD-4 đỏ.

## Ghi nhận thêm (không phải VD, chỉ ghi log)

Chạy luồng điền sẵn (`prefill/invoice-prefill.policy.ts`) với kết quả đọc mới của hóa đơn này (thuê bao ChatGPT Business 5 seat của seed v6) và ghi vào log
trạng thái từng ô đầu form: số lượng, đơn giá gốc, số tiền trước thuế, liên kết dòng thuê bao. Dự kiến vẫn còn `CHECK` ở "số tiền trước thuế" vì tổng = 0
(`CREDIT_NOTE`, `invoice-prefill.policy.ts:242` — đúng luật, không sửa) và có thể ở số lượng/đơn giá nếu dòng không liên kết được với dòng thuê bao
(`invoice-layout.policy.ts:194-207`). **Không** đổi các luật đó trong gói này; chỉ báo kết quả để điều phối quyết.

## LUẬT CỨNG

1. Chỉ sửa `src/modules/ai-assist/invoice-reading/**` (+ spec). Không đổi dịch vụ AI, không đổi contract/OpenAPI shape.
2. Giữ mọi test hiện có của `invoice-span.policy.spec.ts`, `invoice-reading-run.service.spec.ts`, `prefill/*.spec.ts`; không nới; test lỗi assert mã/lý do.
3. Mỗi `VD-n` là test có mã trong tên; chạy 4 `MUT-n` trên worktree tách, ghi bảng vào log.
4. `be-quick-check` xanh; push nhánh; `gh workflow run ci.yml --ref fix/invoice-number-style` (không deploy). Không mở PR, không push `dev`/`main`, không
   VPS/`.env*`, không gọi dịch vụ AI thật, không agent con. Không chép thông tin cá nhân của hóa đơn vào test (chỉ dùng các dòng số ở trên).
5. Cần chọn ⟹ an toàn nhất, ghi `D-n` vào log, làm tiếp.

## Bàn giao

`PACKAGE READY — fix/invoice-number-style @ <SHA>`: VD-1…7 ⟹ file › tên test; bảng MUT-1…4; CI run id; `D-n`. Sau merge + deploy: Owner nộp lại hóa đơn
trên VPS để kiểm với mô hình thật (lần đọc `en` có trả `₫` và số nguyên văn không).
