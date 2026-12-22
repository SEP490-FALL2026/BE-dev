# PROMPT rebase làn A-req lên `dev` sau khi A-cat merge — giao Neon — 18/12/2026

**Thứ tự ưu tiên:** prompt này > SPEC d3-luat-request 1.12 > PLAN > skill. Review đã đạt: `review/REVIEW-A-REQ-2026-12-18.md`, `REVIEW-A-REQ-FIX-2026-12-18.md`; GAP-2 đã duyệt (`D18-B`).

## Điều kiện bắt đầu

- Điều phối báo **A-cat đã squash merge** vào `dev` (PR #258). `git fetch`; ghi SHA `origin/dev` mới vào PROGRESS.
- `origin/feat/d3-a-req` vẫn là `c93041c45`; khác ⟹ dừng, báo.

## Việc

1. Làm trong thư mục BE của A-req hiện có (`D:/FPT/FALL2026/Code/BE-dev-software-license-management`, nhánh `feat/d3-a-req`), `git status` sạch trước khi bắt đầu.
2. `git rebase origin/dev`. 32 tệp chung với A-cat; có tệp A-req xóa mà A-cat sửa.
   - Giải xung đột **giữ đúng hành vi của cả hai làn** theo SPEC 1.12: phần A-cat đã merge là chuẩn cho mục của A-cat; phần A-req là chuẩn cho mục của A-req.
   - Tệp A-req xóa mà A-cat có sửa: đọc phần A-cat sửa; nếu nội dung đó cần sống tiếp ở chỗ khác theo SPEC ⟹ chuyển sang đúng chỗ mới; không chắc ⟹ GAP (vùng nhạy cảm: dừng, báo).
   - Không đổi kỳ vọng test nào để cho qua; xung đột ở test ⟹ giữ cả hai kỳ vọng nếu cùng hợp lệ, mâu thuẫn ⟹ GAP, dừng.
3. **Migration:** M3 `20261231010000_licensing_proposal_new_application`, M4 `20261231010100_requests_drop_new_software` phải xếp **sau** M1 `20261231005800`, M2 `20261231005900` (đã có trên `dev`). Không đổi tên, không sửa nội dung migration đã review; xung đột trong `migration.sql` ⟹ dừng, báo.
4. `pnpm prisma generate`, `pnpm openapi:export` (chỉ được drift ở route của A-req), `pnpm arch:graph`/`arch:routes` nếu tệp sinh xung đột (sinh lại, không sửa tay).

## Cuối

- `be-quick-check` (`pnpm typecheck`, `pnpm arch:check`, `pnpm rules:check`, `pnpm test:gates`); test theo tệp cho mọi spec bị xung đột.
- `git push --force-with-lease origin feat/d3-a-req`.
- CI `gh workflow run ci.yml --ref feat/d3-a-req` + nightly `gh workflow run nightly.yml --ref feat/d3-a-req -f ref=<SHA 40>`; chờ bằng `gh run watch <id> --exit-status`.
- Ghi mục "Rebase sau A-cat (18/12)" vào `PROGRESS-D3-A-REQ.md`: SHA trước/sau, `origin/dev` base, **danh sách từng tệp xung đột + cách giải + lý do**, lệnh + kết quả, link CI/nightly, bảng GAP; một dòng cuối `D:/FPT/FALL2026/NOTE MD/logs.txt`. Không mở PR, không merge.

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

Thêm: chỉ đụng nhánh `feat/d3-a-req`; không đụng làn B của Bảo, không đụng nhánh sửa AI. Không `git stash`. Commit không attribution AI. Ghi `git status` thật trong báo cáo.
