# PROMPT sửa sau review — làn A-req (Đợt 3: R2 + R12) — Neon — 18/12/2026

**Thứ tự ưu tiên:** prompt này > SPEC 1.12 > PLAN > skill > tài liệu repo. Review: `review/REVIEW-A-REQ-2026-12-18.md`, phản biện Opus `review/REVIEW-A-REQ-ADVERSARIAL-OPUS-2026-12-18.md` (R-1, R-2). GAP-2 (M4 không có `BEGIN … COMMIT`) đã được Owner duyệt (`D18-B`) — **không** sửa M4.

## Nhánh

Tiếp trên `feat/d3-a-req` (SHA đã review `897c90ad2`). Không rebase trừ khi điều phối báo.

## Việc (mỗi mục một commit; tên test bắt đầu bằng mã)

1. **X1 — R-1, hợp đồng body chấp nhận đề xuất** (`licensing/department-tools/department-software-proposals.controller.ts`, `department-software.dto.ts`, `openapi.json`):
   - `POST /api/v1/department-software-proposals/{id}/acceptance`: trong OpenAPI `requestBody.required = false`; schema mô tả **đúng** body `NEW_APPLICATION` (`applicationId`, `planId`, `review` bắt buộc, như `newApplicationAcceptanceBodySchema`) và mô tả ghi: "Chỉ dùng cho đề xuất `NEW_APPLICATION`; đề xuất `CATALOG` không cần body, mọi body gửi kèm bị bỏ qua." Bỏ nhánh `z.record(...)` khỏi schema công bố.
   - Lúc chạy: đề xuất `CATALOG` bỏ qua **mọi** body JSON (kể cả mảng, chuỗi, số); `NEW_APPLICATION` vẫn kiểm bằng `newApplicationAcceptanceBodySchema` trong service như hiện có (sai / thiếu ⟹ 422 `VALIDATION_ERROR`). Không đổi thứ tự kiểm, mã lỗi nào khác.
   - Test: **X1-a** (http) `CATALOG` chấp nhận không body ⟹ thành công như trước; **X1-b** `CATALOG` chấp nhận với body `[]` ⟹ thành công; **X1-c** `NEW_APPLICATION` không body ⟹ 422 `VALIDATION_ERROR`; **X1-d** `openapi.json`: `requestBody.required` của operation này là `false` và schema có `required` gồm `applicationId`, `planId`, `review`.
   - `pnpm openapi:export` cùng commit.
2. **X2 — R-2, gỡ phần case B còn sót ở `catalog`** (R12.1 "Phần đăng ký phần mềm nội bộ của luồng cũ bị gỡ"):
   - Xóa `CatalogApi.adoptPlanQuotePrice` và `PlanFactsService.adoptQuotePrice` (`catalog/plan/plan-facts.service.ts`), `CatalogApi.registerInternalSoftware`, capability `catalog/internal-software-registration/` (service, provider trong module, kiểu chỉ phục vụ nó), cùng test chỉ của chúng.
   - Sửa `catalog/README.md` bỏ các dòng mô tả cửa case B / `adoptPlanQuotePrice` / `registerInternalSoftware`.
   - **Giữ** `CatalogApi.findCatalogEntryOfSoftware` và helper (§11.3.2), `getVendorName` (còn caller).
   - Trước khi xóa: `git grep` từng tên trên SHA bắt đầu, ghi kết quả (0 caller ngoài định nghĩa / test riêng) vào PROGRESS. Thấy caller còn sống ⟹ dừng mục đó, ghi GAP, báo.
   - `pnpm arch:graph` / `docs/generated/*` nếu đổi.

## Cuối

- `be-quick-check`; CI (`gh workflow run ci.yml --ref feat/d3-a-req`) + nightly (`gh workflow run nightly.yml --ref feat/d3-a-req -f ref=<SHA 40>`) trên SHA cuối.
- Đột biến máy, hoàn tác ngay sau mỗi cái (`git checkout -- <tệp>`, `git status` sạch): **MUT-X1a** trả lại `required: true` / nhánh `z.record` ⟹ X1-d đỏ; **MUT-X1b** cho `CATALOG` kiểm body ⟹ X1-b đỏ.
- Ghi mục "Sửa sau review (18/12)" vào `PROGRESS-D3-A-REQ.md` (commit, lệnh, kết quả, link CI/nightly, bảng GAP) và một dòng cuối `D:/FPT/FALL2026/NOTE MD/logs.txt`. Không mở PR, không merge.

## Luật cứng

1. Làm đúng SPEC 1.12. Ghi `GAP-n` vào bảng GAP của `PROGRESS-D3-A-REQ.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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

Thêm: mã `X1-*` đóng vai `VD-n` của prompt này. Chỉ sửa tệp nêu ở mục "Việc" và test của chúng; cần tệp khác ⟹ dừng, báo. **Nhắc (D18-B):** lệch SPEC ở vùng migration / hợp đồng API mà không ghi GAP là vi phạm — lần sau phải ghi GAP và dừng. Push chỉ `feat/d3-a-req`. Không `git stash`. Commit không attribution AI.
