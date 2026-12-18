# PROMPT — Đợt 3 làn B — đưa `dev` vào nhánh, chạy CI — giao Bảo — 18/12/2026

**Thứ tự ưu tiên:** prompt này > SPEC 1.12 > PLAN > skill. Review phần sửa Z1–Z7: `review/REVIEW-B-FIX-2026-12-18.md` (đạt về nội dung; còn thiếu bước này). Owner chốt GAP-12, GAP-13 chấp nhận (`D18-AC`, `D18-AD`), Bảo làm bước này (`D18-AE`).

## Nhánh

`feat/d3-b`, SHA đã review `5eed8bc0b`. `git fetch`; `origin/feat/d3-b` khác `5eed8bc0b` ⟹ dừng, báo. `git status` sạch trước khi bắt đầu. **Merge** (không rebase, không squash) `origin/dev` (tại lúc làm, ≥ `1dd6bc908`) vào `feat/d3-b`.

## Việc

1. `git merge origin/dev`. Xung đột đã biết (điều phối thử `git merge-tree`):
   - `test/http/platform/openapi-presentation.http-spec.ts`: giữ cả hai dòng chú thích (A-req bỏ 10 route ⟹ 507; D3-B thêm 2 route) và đặt kỳ vọng = **số operation thật sau khi sinh lại** (điều phối tính được **509**; khác 509 ⟹ dừng, báo kèm danh sách route lệch).
   - `docs/generated/routes.md`: không sửa tay — sinh lại.
   - Xung đột ngoài hai tệp trên ⟹ dừng, báo (không tự giải trong `src/` hay `prisma/`).
2. Sinh lại tệp sinh: `pnpm prisma generate`, `pnpm openapi:export`, `pnpm arch:graph`, `pnpm arch:routes`. Diff `openapi.json` so với `origin/dev` chỉ được có các path làn B (danh sách cũ của làn B); khác ⟹ báo.
3. Kiểm migration sau merge: thư mục `prisma/migrations` có đủ M1–M4 của `dev` và M5 `20261231010200`, M6 `20261231010300` của làn B, tên tăng dần, không đổi nội dung.
4. Commit merge (message `merge: origin/dev into feat/d3-b`), commit tệp sinh riêng nếu cần.

## Cuối

- `be-quick-check`; `pnpm test:gates`; 3 HTTP spec OpenAPI (`openapi-response-examples`, `openapi-presentation`, `new-software-retired`); integration 4 tệp làn B đã sửa (Postgres cục bộ).
- `gh auth login` trước (lần trước lỗi exit 4 do chưa đăng nhập). CI `gh workflow run ci.yml --ref feat/d3-b` + nightly `gh workflow run nightly.yml --ref feat/d3-b -f ref=<SHA 40>`; chờ `gh run watch <id> --exit-status -i 30` (một run mỗi lần để tránh chạm giới hạn API). Đỏ ⟹ đọc log, sửa nếu nằm trong phạm vi tệp trên, không thì báo.
- Ghi mục "Merge dev (18/12)" vào `PROGRESS-D3-B.md`: SHA trước/sau, tệp xung đột + cách giải, lệnh + kết quả, link CI/nightly, bảng GAP. Một dòng cuối `logs.txt`. Không mở PR, không merge.

## Luật cứng

1. Làm đúng SPEC 1.12. Ghi `GAP-n` vào bảng GAP của `PROGRESS-D3-B.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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

Thêm: chỉ sửa các tệp nêu ở mục "Việc", tệp sinh và `PROGRESS-D3-B.md`. Push chỉ `feat/d3-b`. Không `git stash`. Commit không attribution AI. Ghi `git status` thật trong báo cáo.
