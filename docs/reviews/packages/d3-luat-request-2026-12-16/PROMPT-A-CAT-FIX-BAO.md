# PROMPT sửa sau review — làn A-cat (Đợt 3) — giao **Neon** (Bảo đang làm làn B) — 18/12/2026

**Thứ tự ưu tiên:** prompt này > SPEC 1.12 > PLAN > skill > tài liệu repo. Review: `review/REVIEW-A-CAT-2026-12-18.md`, phản biện Opus `review/REVIEW-A-CAT-ADVERSARIAL-OPUS-2026-12-18.md` (Required 1, 2). Quyết định Owner: `D18-D`.

## Nhánh

Tiếp trên nhánh của Bảo `feat/d3-a-cat` (SHA đã review `627b1b88e`). Không rebase. Owner giao Neon vì Bảo đang làm làn B (`D18-E`).

- Làm ở **thư mục riêng** (`git worktree add ../be-d3-a-cat-fix origin/feat/d3-a-cat` rồi `git switch feat/d3-a-cat` trong đó), không dùng chung thư mục với chat A-req / kiểm định AI của Neon hay thư mục của Bảo.
- Trước khi bắt đầu: `git fetch` và kiểm `origin/feat/d3-a-cat` vẫn là `627b1b88e`; khác ⟹ dừng, báo (Bảo có thể đã push thêm).
- Không đụng làn B của Bảo.

## Việc (mỗi mục một commit; tên test bắt đầu bằng mã)

1. **Y1 — mô tả 201 của nộp lại hóa đơn (R13, SPEC §12.16.7 / §12.17.7)** (`requests/purchase-invoice/purchase-invoices.controller.ts`, `openapi.json`):
   - Mô tả 201 của `purchaseInvoiceResubmit` ghi đủ ai được nộp lại theo code hiện có: IT phụ trách thuê bao / lô hiện tại; với hóa đơn gắn lần mua seat bị Finance trả lại (`RETURNED`) thì **cả người đã nộp hóa đơn đó** (`RETURNED_INVOICE_SUBMITTER`). Viết cùng giọng với mô tả 201 của nộp (`purchaseInvoiceSubmit`) đã sửa ở R13.
   - Không đổi hành vi. `pnpm openapi:export` cùng commit.
   - Test **Y1-a** (http): mô tả 201 của `purchaseInvoiceResubmit` trong `openapi.json` có nhắc người nộp hóa đơn bị trả lại.
2. **Y2 — thứ tự lỗi khi đổi kiểu gói (SPEC §11.1.5 "các lỗi cũ của việc đổi kiểu giữ nguyên")** (`catalog/plan/plan.service.ts`):
   - Kiểm `PLAN.TIER_IN_USE` (bất biến tier của các kỳ) **chỉ** khi gói là K2 **cả trước và sau** lần sửa (đổi tier của gói K2). Đổi kiểu K2 ⟹ kiểu khác (hoặc ngược lại) **không** chạy kiểm này; các lỗi cũ của việc đổi kiểu (trigger `plans_keep_children_valid` ⟹ `PLAN.IN_USE_BLOCKS_CHANGE`, `PlanWorkspaceProfileBlocksTypeChangeError`, …) quyết định như trước R3.
   - Khóa / thử lại của §11.1.3 giữ nguyên cho ca đổi tier.
   - Test **Y2-a** (integration, PostgreSQL): gói K2 `P` có dòng chạy chung kỳ với gói `Q` tier khác (fixture kỳ trộn cũ), và `P` có thuê bao làm trigger chặn đổi kiểu ⟹ `PATCH` `P` sang K4 (`tier: null`) trả **409 `PLAN.IN_USE_BLOCKS_CHANGE`** (không phải `TIER_IN_USE`). **Y2-b**: đổi tier của `P` (vẫn K2) sang tier khác `Q` ⟹ vẫn 409 `PLAN.TIER_IN_USE` (giữ VD-24/25).
3. **Y3 — Nit (cho phép):** sửa tên test `parameter-definitions.policy.spec.ts:63-70` cho đúng 5 khóa; cập nhật bảng MUT trong `PROGRESS-D3-A-CAT.md` bằng kết quả thật (MUT-4a ⟹ VD-23, MUT-5 ⟹ VD-30, MUT-30 ⟹ VD-60, MUT-31 ⟹ VD-61, MUT-32 ⟹ VD-63/VD-66, MUT-33 ⟹ VD-64, MUT-34 ⟹ phân loại P2002, MUT-35 ⟹ VD-63; link job đỏ).

## Cuối

- `be-quick-check`; CI (`gh workflow run ci.yml --ref feat/d3-a-cat`) + nightly (`gh workflow run nightly.yml --ref feat/d3-a-cat -f ref=<SHA 40>`) trên SHA cuối.
- Đột biến, hoàn tác ngay sau mỗi cái (`git checkout -- <tệp>`, `git status` sạch): **MUT-Y2** chạy kiểm `TIER_IN_USE` cả khi đổi kiểu ⟹ Y2-a đỏ (CI, nhánh `mut/d3-Y2`, sau push chạy `gh workflow run ci.yml --ref mut/d3-Y2`, xóa nhánh sau khi ghi link).
- Ghi mục "Sửa sau review (18/12)" vào `PROGRESS-D3-A-CAT.md` (commit, lệnh, kết quả, link CI/nightly/MUT, bảng GAP) và một dòng cuối `D:/FPT/FALL2026/NOTE MD/logs.txt`. Không mở PR, không merge.

## Luật cứng

1. Làm đúng SPEC 1.12. Ghi `GAP-n` vào bảng GAP của `PROGRESS-D3-A-CAT.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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

Thêm: mã `Y1-*`, `Y2-*` đóng vai `VD-n` của prompt này. Chỉ sửa tệp nêu ở mục "Việc", test của chúng, `openapi.json`, `PROGRESS-D3-A-CAT.md`; cần tệp khác ⟹ dừng, báo. Push chỉ `feat/d3-a-cat` và `mut/d3-*`. Không `git stash`. Commit không attribution AI.
