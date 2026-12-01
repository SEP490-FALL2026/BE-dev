# PROGRESS — làn SEED, đợt 8 (shared-demo-v5)

Nhánh `feat/w8-seed` (worktree `D:/FPT/FALL2026/Code/w8-seed`), gốc `origin/int/redesign-w8` `07cd642b6`.
Quy tắc: ERRATA 01/12 thắng mọi tài liệu. Không SQL nghiệp vụ. Không push `int/*`. Full test chỉ chạy trên CI GitHub.

## Ràng buộc bảo vệ máy (Owner 01/12)
- Không chạy test http/integration/e2e/flows, Docker, DB, seed thật trên máy.
- Lint chỉ file đã sửa: `NODE_OPTIONS=--max-old-space-size=4096 pnpm exec eslint <file…>`.
- Jest chỉ spec của file đã sửa: `CI=true pnpm exec jest <spec> --maxWorkers=2`.

## Bảng gói

| Gói | Commit | Trạng thái | Kiểm đã chạy |
|---|---|---|---|
| S0a khung tổ chức v5 (người, phòng, tài khoản) | `0d7f8aef` | xong một phần (còn lời mời/tích hợp `index`) | spec `shared-demo-v5-organization` 7/7; eslint sạch |
| S0b ánh xạ v4→v5, email giữ nguyên | `627a8b8c8` | xong | spec `shared-demo-v5-mapping` + S0a 10/10; eslint sạch (đã `--fix`) |
| S1a–S3b2, S5, S6a, S6b | — | chưa làm | — |
| S4 dữ liệu AI | — | **CHỜ A3S vào `origin/int/redesign-w8`** (ERRATA mục 12; `int` hiện chưa có `src/core/simulated-invoice-marker.ts`; `feat/w8-ai` đang ở `11d9ec70`, chưa vào int) | — |

## Ghi chú
- Lỗi quy trình ghi nhận: ở `dd09d6ff` commit trước khi lint vì echo mã thoát của `tail`; đã `--fix` và amend trước khi push. Từ nay mọi lint dùng `set -o pipefail` hoặc đọc riêng mã thoát.
- Chưa push nhánh sau S0b. CI tay chỉ chạy sau S3b2 và S5 (SPEC §3).
