# PROMPT Bảo — sửa P2 sau review (Đợt 3b T3, T4, T6) — 20/12/2026

Review: `review/REVIEW-D3B-P2-BAO-2026-12-19.md`. Mã T3, T4, T6 đúng SPEC, đột biến bị bắt đủ. Còn thiếu các chỗ đăng ký mà repo đòi với mọi job mới. Tiếp trên `feat/d3b-role-right-2` (từ `a5727efc3`), không rebase.

## Việc (chỉ các mục này)

1. **`test/support/flows/flow-template.ts`**: thêm `RoleRightEndSweeper` (import từ `licensing/role-right/role-right-end.job`) vào `SWEEPER_OVERRIDES`, cạnh `ExpiryRevocationSweeper`. Thiếu dòng này thì job chạy thật trong test luồng có đồng hồ giả.
2. **`docs/rules/security-jobs.md`**: sau đoạn `ExpiryRevocationSweeper` thêm một đoạn tiếng Anh cùng kiểu cho `RoleRightEndSweeper`: mỗi giờ một lượt, lượt đầu 5 phút sau khi khởi động, timer `unref`, chạy ở API; quét quyền theo vai còn mở của người không còn giữ `SPENDING_APPROVER` và hỏi cổng `RevocationService.open` với nguồn `ROLE_ENDED`; không mở lại khi IT đã đóng lỗi; chạy tay bằng `RoleRightEndService.sweep(now)`.
3. **`src/modules/licensing/README.md`**: thêm mục ngắn về job thôi vai và listener đọc bằng chứng `LICENSE_ASSIGNMENT`.
4. **VD-25 (a)**: thêm một assertion — lý do `ROLE_ENDED` có `reference_id` khác id của hàng thì `openRoleRights` **vẫn trả** hàng đó. Không đổi kỳ vọng hiện có. Tệp test không vượt giới hạn dòng của gate.

Không sửa mã sản phẩm, không migration, không `openapi.json`. Cần tệp khác ⟹ GAP, dừng.

## Đột biến (chạy máy, hoàn tác ngay)

| MUT | Đột biến | Test phải đỏ |
| --- | --- | --- |
| MUT-17 | `openRoleRights` bỏ `reason.reference_id = seat.id` | VD-25 (a), assertion mới |

Sửa trên **mã sản phẩm thật** trong worktree rồi hoàn tác, không dựng bản giả trong fixture.

## Kiểm

`be-quick-check`, `pnpm test:gates`, `pnpm arch:check`, `pnpm arch:docs:check`, integration 2 spec role-right trên Postgres 17 cô lập; push; CI rồi nightly trên SHA cuối. Ghi mục "Sửa sau review" vào `PROGRESS-D3B-P2-BAO.md` và một dòng log. Không mở PR, không merge. Dừng chờ review.

## Luật cứng

1. Làm đúng SPEC 0.9. Ghi `GAP-n` vào bảng GAP của `PROGRESS-D3B-P2-BAO.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
