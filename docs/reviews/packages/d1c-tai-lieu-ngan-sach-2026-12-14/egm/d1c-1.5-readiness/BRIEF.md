# Reviewer đọc riêng — gói Đợt 1c SPEC 1.5 / PLAN 1.6 (15/12/2026)

Mode: REVIEW. Chỉ đọc. Trả lời tiếng Việt (giữ tên tệp/hàm/mã lỗi tiếng Anh).

Gói đã qua EGM đầy đủ ở bản 1.4 (báo cáo `D:/FPT/FALL2026/.dev/docs/egm-2026-12-15/d1c-1.4-full/`, tổng hợp `00-TONG-HOP.md`). Bản 1.5 **viết lại gần hết** để sửa các phát hiện đó. Nhiệm
vụ: kiểm bản viết lại có làm được không và có tạo lỗi mới không.

## Tài liệu đích

Worktree `D:/FPT/FALL2026/Code/coord2` (code = `origin/dev` `9eb3017de`), thư mục `docs/reviews/packages/d1c-tai-lieu-ngan-sach-2026-12-14/`: `SPEC.md` (1.5), `PLAN.md` (1.6),
`PROMPT-1C-NEON.md`, `PROMPT-P1-BAO.md`, `PROMPT-P2-NEON.md`. Quyết định Owner: `docs/reviews/coordinator/2026-12-13/DECISIONS.md` D14-51 → D15-31 (không phản biện nghiệp vụ đã chốt).
Code AI: `D:/FPT/FALL2026/Code/AI-module-SEP`.

## Cần kiểm

1. Mọi phát hiện Blocker/Major trong `00-TONG-HOP.md` và 10 báo cáo đã được xử lý trong 1.5 (hoặc chuyển thành quyết định Owner) — liệt kê cái nào **chưa**.
2. Vị trí tệp SPEC §3 (capability `budget-forms`, `cells.ts`, `ask-form.service.ts`, tiêm thuộc tính, tệp kỳ ở `attachment/`) tuân `.dependency-cruiser.cjs`, gate `capability-graph`,
   `module-layout`, `max-params`, `max-lines`, trần 25 tệp — đối chiếu code thật; mọi đường dẫn / tên hàm / mã lỗi / route trong gói tồn tại hoặc được tạo rõ.
3. Người code AI làm được mà không tự chọn: thứ tự task build được ở mọi commit; danh sách tệp mỗi task đủ (gồm tệp test, registry, seed); mỗi `C-n` có tệp test; mỗi `MUT-n` có test
   bắt cụ thể; điều kiện bắt đầu / merge / mốc cắt kiểm được bằng lệnh; bảng tệp chung đủ.
4. Mâu thuẫn mới giữa SPEC 1.5, PLAN 1.6, ba prompt.

## Đầu ra

Danh sách phát hiện: Severity [Blocker | Major | Nit], vị trí (tệp gói + mục; tệp code + dòng), vấn đề, kịch bản sai, đề xuất sửa. Cuối: "đã đọc / chưa đọc". Không có gì ở một mục
sau khi soát kỹ ⟹ nói rõ.
