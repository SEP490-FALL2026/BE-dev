# PROMPT Neon — sửa T5 sau review (Đợt 3b P2-Neon) — 20/12/2026

Review: `review/REVIEW-D3B-P2-NEON-T5-2026-12-19.md`. Mã T5 đúng SPEC; hai đột biến hợp lý chưa có test nào bắt. T5 đã merge vào `dev`. **Pull `origin/dev` mới nhất**, tạo nhánh `fix/d3b-cost-tests` từ đó (dùng lại worktree `be-d3b-cost` được), ghi SHA vào PROGRESS. Không làm tiếp trên `feat/d3b-cost`.

## Việc (chỉ các mục này)

1. **Unit test kỳ bắt đầu giữa tháng** — `shared-pool-line.policy.spec.ts`: `poolPeriodMonthCost`, kỳ `2026-12-11` → `2027-12-11`, mua 2 ghế, giá `3_100_000n`, một ghế `roleRight` từ `2026-12-01` (`heldUntil null`), tháng `2026-12-01` ⟹ `roleRightSeatDays = 21n`, `roleRightMinor = 2_100_000n`, `heldSeatDays = 21n`, `idleCostMinor = 2_100_000n`, `paidMinor = 4_200_000n`.
2. **Unit test thuê bao hai dòng** — `shared-pool-line-facts.service.spec.ts`: hai dòng khác gói, trả cả tháng 12/2026, mỗi dòng mua 1 ghế. Dòng 1 giá `3_100_000n`, ghế thường cả tháng. Dòng 2 giá `6_200_000n`, ghế `roleRight` cả tháng. `linesOfMonth('2026-12-01', subscriptionId)` ⟹ `roleRightMinor = 6_200_000n`, `idleCostMinor = 0n`, `unallocatedMinor = 6_200_000n`.
3. **`unallocatedMinorOf`**: `roleRightMinor` thành bắt buộc (`bigint | null`); thêm `roleRightMinor: 0n` vào các lời gọi trong spec, không đổi kỳ vọng.
4. **`src/modules/budgets/README.md`**: danh sách dòng con của kho (dòng 70) thêm `roleRight`; bảng từ vựng thêm "Quyền theo vai | `roleRight` | tiền ghế cấp theo vai, kho chịu, không tính cho phòng"; câu _Chưa phân bổ — kho_ (dòng 200) nêu cả khoản này.

Không sửa gì khác (không baseline, không màn review: đã ghi backlog 124, 125). Không đổi `openapi.json`, không migration.

## Đột biến (chạy máy, hoàn tác ngay)

| MUT | Đột biến | Test phải đỏ |
| --- | --- | --- |
| MUT-15 | `poolPeriodMonthCost` đếm `roleRightSeatDays` không truyền `period` | mục 1 |
| MUT-16 | `evaluatePeriodCosts` chỉ lấy `roleRightMinor` của dòng đầu | mục 2 |

## Kiểm

`be-quick-check`, `pnpm test:gates`, `pnpm arch:check`, integration `role-right-cost` trên Postgres 17 cô lập; push; CI rồi nightly trên SHA cuối. Ghi mục "Sửa sau review" vào `PROGRESS-D3B-P2-NEON.md` và một dòng `logs.txt` (`<dd/mm hh:mm> fix/d3b-cost-tests <SHA7> CI <xanh|đỏ> <số GAP>`). Không mở PR, không merge. Dừng chờ review.

## Luật cứng

1. Làm đúng SPEC 0.9. Ghi `GAP-n` vào bảng GAP của `PROGRESS-D3B-P2-NEON.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
