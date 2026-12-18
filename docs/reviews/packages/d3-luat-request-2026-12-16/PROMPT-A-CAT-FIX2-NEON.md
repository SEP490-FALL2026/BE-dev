# PROMPT sửa sau review lần 2 — làn A-cat (Đợt 3) — giao Neon — 18/12/2026

**Thứ tự ưu tiên:** prompt này > SPEC 1.12 > PLAN > skill > tài liệu repo. Review: `review/REVIEW-A-CAT-FIX-2026-12-18.md` (mục Y4).

## Nhánh

Tiếp trên `feat/d3-a-cat` ở worktree `D:/FPT/FALL2026/Code/be-d3-a-cat-fix`. Trước khi bắt đầu: `git fetch`, kiểm `origin/feat/d3-a-cat` vẫn là `a5f29141f`; khác ⟹ dừng, báo. Không rebase, không đụng làn B của Bảo.

## Việc (một commit, chỉ test)

1. **Y4 — giữ nhánh `provisioningType: 'K2'` của khóa đổi tier** (`test/integration/catalog/subscription-tier.integration-spec.ts`):
   - Test **Y2-c** (integration, PostgreSQL): gói K2 `P` và `Q` cùng tier chạy chung một kỳ (dùng `plansAtOneVendor` + `create` như `Y2-b`); `PATCH /api/v1/plans/P` với body `{ provisioningType: 'K2', tier: 'Enterprise' }` ⟹ **409 `PLAN.TIER_IN_USE`**.
   - Không sửa `src/`.

## Cuối

- `be-quick-check`; CI (`gh workflow run ci.yml --ref feat/d3-a-cat`) trên SHA cuối. Không cần nightly (chỉ thêm test).
- Đột biến, hoàn tác ngay (`git checkout -- <tệp>`, `git status` sạch): **MUT-Y4** đổi đối số thứ 3 của `lockTierUpdate` trong `plan.service.ts` thành `input.tier !== undefined && input.provisioningType === undefined` ⟹ `Y2-c` đỏ. Chạy trên máy bằng Postgres cục bộ nếu có (`TEST_DATABASE_ADMIN_URL=... npx jest -c test/config/jest.integration.cjs test/integration/catalog/subscription-tier.integration-spec.ts`), không có thì nhánh `mut/d3-Y4` trên CI rồi xóa nhánh.
- Ghi vào mục "Sửa sau review (18/12)" của `PROGRESS-D3-A-CAT.md` (commit, lệnh, kết quả, link CI, MUT-Y4, bảng GAP) và một dòng cuối `D:/FPT/FALL2026/NOTE MD/logs.txt`. Không mở PR, không merge.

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

Thêm: mã `Y2-c` đóng vai `VD-n` của prompt này. Chỉ sửa tệp test nêu trên, `PROGRESS-D3-A-CAT.md`; cần tệp khác ⟹ dừng, báo. Push chỉ `feat/d3-a-cat` và `mut/d3-*`. Không `git stash`. Commit không attribution AI.
