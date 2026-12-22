# PROMPT Bảo — sửa sau review P2 + thôi vai lần nữa (Đợt 3b) — SPEC 1.0 §17 — 20/12/2026

Review: `review/REVIEW-D3B-P2-BAO-2026-12-19.md`. P2 của bạn đã merge vào `dev`. **Pull `origin/dev` mới nhất**, tạo nhánh `fix/d3b-role-right-end` từ đó (ghi SHA vào PROGRESS). Không làm tiếp trên `feat/d3b-role-right-2`.

**Ưu tiên:** SPEC 1.0 (§17 thắng §3.5, §11.5) > prompt này > skill.

## A. Thôi vai lần nữa (SPEC §17) — vùng thu hồi

TDD theo §17: VD-29, VD-29e, VD-29f trước, rồi sửa mã theo mục 1–6, thêm VD-29b, VD-29c, VD-29d, VD-29g, VD-29h, đổi VD-25 (a) đúng như §17.

Được sửa:
- `identity-access/accounts/role-grant.repo.ts`, `identity-access/accounts/role-grant.service.ts`, `identity-access/accounts/account-record.service.ts`, `identity-access/public/identity-access.api.ts`;
- `licensing/public/licensing.types.ts` (chỉ trường mới), `licensing/provisioning/revocation-read.repo.ts`, `licensing/provisioning/revocation-opening-query/provisioning-revocation-opening-query.service.ts`;
- `licensing/assignment/assignment.repo.ts` (chỉ `openRoleRights`), `licensing/role-right/role-right-end.service.ts`;
- spec unit của các tệp trên; `role-right.integration-spec.ts` (chỉ VD-25; tệp chạm trần 800 dòng thì chuyển nguyên VD-25 sang tệp mới); tệp mới `role-right-end-again.integration-spec.ts`; `docs/generated/*` nếu gate đòi (commit riêng).

Không migration, không `openapi.json`. Cần tệp khác ⟹ GAP, dừng.

## B. Chỗ đăng ký còn thiếu

1. `test/support/flows/flow-template.ts`: thêm `RoleRightEndSweeper` vào `SWEEPER_OVERRIDES`, cạnh `ExpiryRevocationSweeper`. Thiếu dòng này thì job chạy thật trong test luồng có đồng hồ giả.
2. `docs/rules/security-jobs.md`: sau đoạn `ExpiryRevocationSweeper` thêm đoạn tiếng Anh cùng kiểu cho `RoleRightEndSweeper` (mỗi giờ, lượt đầu 5 phút sau khởi động, timer `unref`, chạy ở API; hỏi cổng `RevocationService.open` nguồn `ROLE_ENDED` cho quyền theo vai còn mở của người không còn giữ vai; luật mở lại §17; chạy tay bằng `RoleRightEndService.sweep(now)`).
3. `src/modules/licensing/README.md`: mục ngắn về job thôi vai và listener đọc bằng chứng `LICENSE_ASSIGNMENT`.
4. VD-25 (b): chèn vào tác vụ `DEPARTURE` **đang sống** một lý do `ROLE_ENDED` còn đứng mang `reference_id` khác id hàng, rồi assert `openRoleRights` **vẫn trả** hàng đó, trước khi `sweep`. Các kỳ vọng khác của (b) giữ nguyên.

## Đột biến (trên mã sản phẩm thật, chạy máy, hoàn tác ngay)

| MUT | Đột biến | Test phải đỏ |
| --- | --- | --- |
| MUT-17 | `openRoleRights` bỏ `reason.reference_id = seat.id` | assertion B.4 |
| MUT-18, MUT-19, MUT-20 | SPEC §17 | SPEC §17 |

## Kiểm

`be-quick-check`, `pnpm test:gates`, `pnpm arch:check`, `pnpm arch:docs:check`, mọi spec integration `role-right*` trên Postgres 17 cô lập; push; CI rồi nightly trên SHA cuối. Ghi `PROGRESS-D3B-P2-BAO.md` mục "Sửa sau review" và một dòng log. Không mở PR, không merge. Dừng chờ review.

## Luật cứng

1. Làm đúng SPEC 1.0. Ghi `GAP-n` vào bảng GAP của `PROGRESS-D3B-P2-BAO.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
