# PROMPT sửa sau review — Gói sửa AI, Gói 1 — giao Neon — 18/12/2026

**Thứ tự ưu tiên:** prompt này > SPEC 0.4 > PLAN 0.4 > skill. Review: `review/REVIEW-AI-FIX-G1-2026-12-18.md`, phản biện Opus `review/REVIEW-AI-FIX-G1-ADVERSARIAL-OPUS-2026-12-18.md` (BE `docs/reviews/packages/ai-fix-2026-12-18/review/` khi PR tài liệu merge; trước đó Owner gửi kèm). Mục **F6** dưới là **sửa SPEC §5.1 bước 5** (`D18-AB`, Owner 18/12) — thay câu tương ứng của SPEC 0.4.

## Nhánh

Tiếp trên `fix/ai-fix-1218` hai repo: BE (SHA đã review `5eb9fd011`, HEAD `3a8467cd3`), AI-module `2622e5d` (không phải sửa gì ở AI-module trong prompt này). `git fetch`; HEAD khác ⟹ dừng, báo. Không rebase. `git status` sạch.

## Việc (mỗi mục một commit; tên test bắt đầu bằng mã)

1. **F1 — VD-16, VD-16b không chạy được (R-1).** `test/integration/ai-assist/ceiling-document-reading.integration-spec.ts`: `const reqA = aiCheck(year)` là supertest lười, chưa gửi request ⟹ `await aStarted` treo tới timeout (máy và CI `50272580171`). Gửi ngay (vd. `const reqA = aiCheck(year).then((r) => r)`), cuối kiểm `expect((await reqA).status).toBe(200)`. Không đổi kỳ vọng phần PDF. Cả hai test phải xanh, và **MUT-8 phải làm cả hai đỏ** (chạy Postgres cục bộ; lần trước "đỏ" là do timeout, không tính).
2. **F2 — prefill khi `signConflict` trên đường production (R-2, tiền).** Hiện chỉ đối số `signConflictOf(row)` ở `invoice-reading.service.ts` chặn prefill; nhánh `input.result.signConflict` trong `invoice-prefill.policy.ts` không bao giờ tới (`fieldsOf` đã xóa cờ). Test **VD-5e** (U, qua `InvoiceReadingService`, không gọi thẳng `buildInvoicePrefill`): bản đọc `COMPLETED` có `fields.signConflict = true` ⟹ prefill không có `netAmount`, không có thuế, cờ cần xem; cùng bản đọc không có cờ ⟹ prefill như cũ. Bỏ nhánh chết `input.result.signConflict` (chỉ còn một nguồn: đối số). **MUT-20:** bỏ đối số `signConflictOf(row)` ⟹ VD-5e đỏ.
3. **F3 — số hóa đơn (R-3).** `verifyVendorInvoiceNumberText` (`invoice-description-evidence.policy.ts`):
   - Bước 2 so nhãn trên `stripMarks(fold(…))` (như bước 1), không dùng lớp dấu cứng; cắt nhãn khỏi chuỗi **gốc** theo đúng số ký tự khớp. Nhãn: như SPEC §4.1 + `so hd`, `so (no.)`, `so (no)`, `no.`.
   - Thêm bước 3b: giá trị sau bước 2 chứa khoảng trắng, `(`, `)` hoặc `:` ⟹ `NEEDS_CHECK` (`AMBIGUOUS`), `value null` (số hóa đơn thật không có các ký tự này; chặn mọi nhãn lạ còn sót).
   - Test **VD-2c** (U): `Số hoá đơn: 0000123`, `Hoá đơn số: 0000123`, `Số HĐ: 0000123`, `Số (No.): 0000123` ⟹ `VERIFIED` `"0000123"`; `Ký hiệu hoá đơn 1C26TAA` ⟹ `NEEDS_CHECK` `null`; span `ABC 123` (không nhãn) ⟹ `NEEDS_CHECK` `null`. VD-2, VD-2b giữ xanh. **MUT-21:** bỏ bước 3b ⟹ VD-2c đỏ.
4. **F4 — câu hỏi không được tự nâng (R-4).** `affirmedToolQuote` (`analysis-tool-assertion.policy.ts`): tách **câu** trước (ranh giới `.`, `!`, `?`, `;`, xuống dòng, giữ ký tự kết thúc), bỏ qua cả câu kết thúc bằng `?`; trong câu còn lại mới tách mệnh đề như hiện tại. Test **VD-30b** (U): fact `SAME_GROUP_HELD` `Canva`, `reason` "Em đang dùng Canva à?" ⟹ `SILENT`; "Em đang dùng Canva à? Em cần thêm Figma." ⟹ `SILENT`. VD-30 giữ xanh. **MUT-22:** bỏ điều kiện câu hỏi ⟹ VD-30b đỏ.
5. **F5 — `quality` đỏ (R-5).** Đọc log job `quality` của run `50272580171`: 5 test `scripts/verify/score-invoice-eval.test.mjs` đỏ (52, 53, 54, 56 + 1). Sửa theo đúng thay đổi SPEC (vd. §4.6 `textSource` bắt buộc ở v2 ⟹ fixture v2 thêm `textSource`; §4.4 bảng locale). **Không nới ngưỡng / kỳ vọng chấm.** Mỗi kỳ vọng đổi ghi GAP + thân commit `SPEC <mục>: <cũ> ⟹ <mới>`. Không giải thích được bằng SPEC ⟹ dừng, báo.
6. **F6 — phủ định (sửa SPEC §5.1 bước 5, `D18-AB`).** `analysis-postcheck.policy.ts`:
   - Thay `’` bằng `'` trước mọi so khớp phủ định.
   - Mệnh đề lấy trên `fold(…)` (**giữ dấu**), cùng ranh giới: `.`, `;`, `,`, xuống dòng, liên từ đứng riêng `nhưng`/`nhung`/`but`/`tuy nhiên`/`tuy nhien`/`however`.
   - Dấu phủ định (từ đứng riêng) trên chữ **giữ dấu**: `chưa`, `không`, `chẳng`, `thiếu`, `not`, `no`, `don't`, `do not`, `doesn't`, `haven't`, `never`, `without`, `lack`. Ngoại lệ không tính là phủ định: `không gian`.
   - Dạng không dấu `chua`, `khong`, `chang`, `thieu` **chỉ** được tính khi nguồn (`reason` hoặc `replyNote` đã chọn ở bước 2) không có ký tự tiếng Việt có dấu nào (`stripMarks(fold(s)) === fold(s)`); khi đó ngoại lệ thêm `khong gian`, `toi thieu`.
   - Test **VD-24b** (U): `reason` "Thư mục Figma của phòng chứa toàn bộ thiết kế", model `CONTRADICTS` quote cả câu ⟹ `SILENT`. **VD-24c**: "Em làm nốt báo cáo bằng Figma của phòng" model `CONSISTENT` ⟹ `CONSISTENT`; "Em thiết kế không gian trưng bày bằng Figma" model `CONSISTENT` ⟹ `CONSISTENT`. **VD-24d**: "I don’t use Figma" (nháy cong) model `CONSISTENT` ⟹ `SILENT`. **VD-24e**: "Em chua duoc cap Figma" (không dấu) model `CONTRADICTS` ⟹ `CONTRADICTS`. VD-20, 24, 25, 30 giữ xanh. **MUT-19** (bỏ bước 5) vẫn làm VD-24 đỏ; **MUT-23:** so phủ định trên `stripMarks` như cũ ⟹ VD-24b đỏ.
7. **F7 — ba luật chưa có test (R-7).**
   - **VD-19c** (I): như VD-19b nhưng provider trả `DOCUMENT_UNREADABLE` sau khi sweep đã chuyển `FAILED` ⟹ 503 `AI.PROVIDER_UNAVAILABLE`, không ghi phần PDF, không audit hoàn tất. **MUT-24:** bỏ kiểm `isRunning` ở nhánh unreadable ⟹ VD-19c đỏ.
   - **VD-5f** (U): `currency VND` `VERIFIED`; nguồn `Giảm trừ: (100.000)` và `Thành tiền: 100.000`; model `lines[0].amount` span `100.000` ⟹ `NEEDS_CHECK`, `value null`, `signConflict`. **MUT-25:** bỏ luật ngoặc ⟹ VD-5f đỏ.
   - **VD-17c** (U): breaker đang mở (hoặc đang có lượt thăm dò); một lượt `CLOSED` cấp trước đó về muộn báo lỗi rồi báo thành công ⟹ `pausedUntil`, `trial`, `failures` không đổi. **MUT-26:** bỏ chặn ở nhánh `CLOSED` của `recordFailure` ⟹ VD-17c đỏ.

Không sửa (ghi nhận, không làm): Opus mục 7 (ngoặc có `VND`, dòng kẻ `-----`), 8, 9, 10, 12 — điều phối đưa vào backlog.

## Cuối

- BE `be-quick-check`; unit theo tệp; integration `ceiling-document-reading` + `invoice-reconciliation` trên Postgres cục bộ (đủ VD-16, 16b, 18, 19, 19b, 19c, 27, 28 xanh).
- MUT-8, MUT-12, MUT-19 → MUT-26: áp tay, chạy test đích, ghi test đỏ + dòng assertion (đỏ do assertion, không do timeout/biên dịch), hoàn tác ngay. Integration chạy Postgres cục bộ; không được thì nhánh `mut/ai-fix-<MUT>` rồi xóa nhánh. Xóa luôn `mut/ai-fix-MUT-8`, `mut/ai-fix-MUT-12` cũ.
- CI `gh workflow run ci.yml --ref fix/ai-fix-1218` + nightly `gh workflow run nightly.yml --ref fix/ai-fix-1218 -f ref=<SHA 40>`. **Theo dõi một run mỗi lần** (`gh run watch <id> --exit-status -i 30`) để không chạm giới hạn API như lần trước. Cả 8 job CI + 6 job nightly xanh.
- Cập nhật `PROGRESS-AI-FIX-G1.md` mục "Sửa sau review (18/12)": commit từng mục, lệnh + kết quả, link CI/nightly, bảng MUT, bảng GAP; một dòng cuối `logs.txt`. Không mở PR, không merge, không deploy.

## Luật cứng

1. Làm đúng SPEC 0.4 (đã sửa §5.1 bước 5 bằng F6). Ghi `GAP-n` vào bảng GAP của `PROGRESS-AI-FIX-G1.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
   - (a) SPEC **chưa nói** ⟹ giữ hành vi hiện có, ghi GAP, làm tiếp.
   - (b) SPEC **đọc được hai nghĩa** (hai câu / hai bước cho kết quả khác nhau ở cùng một ca), theo mức rủi ro (D16-AF):
     - **Vùng thường** (chữ, hiển thị, validation, đọc / lọc dữ liệu): tự phân tích code + nghiệp vụ, chọn cách hiểu hợp lý nhất, làm tiếp; ghi GAP gồm cả hai cách hiểu, cách đã chọn và lý do. Điều phối duyệt khi review.
     - **Vùng nhạy cảm** (tiền, quyền, thu hồi, khóa DB / thứ tự khóa, migration, hợp đồng API / mã lỗi): ghi GAP nêu cả hai cách hiểu, **dừng task đó**, báo điều phối; làm task khác không phụ thuộc trong lúc chờ.
   - (c) Viết test có **kỳ vọng không nằm trong bảng VD/MUT** (ca lai, ca biên tự nghĩ ra) ⟹ ghi GAP kèm tên test và kỳ vọng để điều phối duyệt; không tự coi đó là luật.
   - (d) SPEC lệch code thật (tên hàm, tệp, dòng không đúng) ⟹ ghi GAP; lệch làm đổi hành vi ⟹ dừng task, báo.
   - GAP chặn task thì dừng và báo.
2. Mỗi `VD-n` có ít nhất 1 test; tên test bắt đầu bằng mã VD. Không sửa kỳ vọng VD.
3. Test cũ chỉ đổi kỳ vọng khi SPEC đổi đúng hành vi đó; ghi lý do trong thân commit `SPEC <mục>: <cũ> ⟹ <mới>`.
4. Lựa chọn chưa có trong SPEC: vùng thường được tự chọn sau khi phân tích (ghi GAP, lý do); vùng nhạy cảm không tự quyết — đi qua GAP và dừng task đó (D16-AF).

Thêm: mã `VD-2c`, `5e`, `5f`, `16`, `16b`, `17c`, `19c`, `24b`…`24e`, `30b`, `MUT-20`…`MUT-26` đóng vai `VD-n`/`MUT-n` của prompt này. Chỉ sửa tệp nêu ở "Việc", test của chúng, `scripts/verify/score-invoice-eval*` (F5) và `PROGRESS-AI-FIX-G1.md`; cần tệp khác ⟹ dừng, báo. Không migration; không xem / dùng `holdout/`; không ghi token, URL Modal. Push chỉ `fix/ai-fix-1218` và `mut/ai-fix-*`. Không `git stash`. Commit không attribution AI. Ghi `git status` thật của cả hai worktree.
