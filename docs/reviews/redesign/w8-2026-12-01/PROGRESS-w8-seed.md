# PROGRESS — làn SEED, đợt 8 (shared-demo-v5)

Nhánh `feat/w8-seed` (worktree `D:/FPT/FALL2026/Code/w8-seed`), gốc `origin/int/redesign-w8` `07cd642b6`.
Quy tắc: ERRATA 01/12 thắng mọi tài liệu. Không SQL nghiệp vụ. Không push `int/*`. Full test chỉ chạy trên CI GitHub.

## Ràng buộc bảo vệ máy (Owner 01/12, nới 02/12)

- Không chạy test http/integration/e2e/flows. Được chạy seed thật lên Postgres/MinIO tạm của project Docker `slm-w8seed` (127.0.0.1:55432/59000), lệnh `pnpm seed:local -- --fixture shared-demo-v5 --confirm-reset software_license_management` trên DB mới sau mỗi gói.
- Lint chỉ file đã sửa: `NODE_OPTIONS=--max-old-space-size=4096 pnpm exec eslint <file…>`.
- Jest chỉ spec của file đã sửa: `CI=true pnpm exec jest <spec> --maxWorkers=2`.

## Bảng gói

| Gói                                                                    | Commit                 | Trạng thái                                                                                                                                                                                                       | Kiểm đã chạy                                                                                                                                 |
| ---------------------------------------------------------------------- | ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| S0a khung tổ chức v5 (người, phòng, tài khoản)                         | `0d7f8aef`             | xong một phần (còn lời mời/tích hợp `index`)                                                                                                                                                                     | spec `shared-demo-v5-organization` 7/7; eslint sạch                                                                                          |
| S0b ánh xạ v4→v5, email giữ nguyên                                     | `627a8b8c8`            | xong                                                                                                                                                                                                             | spec `shared-demo-v5-mapping` + S0a 10/10; eslint sạch (đã `--fix`)                                                                          |
| S1a, S1b (tiền thân)                                                   | `bcfcd023`, `770572ae` | xong                                                                                                                                                                                                             | —                                                                                                                                            |
| S1b ghế nền + ngân sách ITO/Y+1 + đăng ký v5 + `--fixture` cho wrapper | `3789a8c3`             | xong                                                                                                                                                                                                             | typecheck, eslint file đổi, arch:check, test:gates, jest `src/cli/seed` 57 suite/514 ca xanh; seed thật `slm-w8seed` exit 0, 142 s gồm build |
| S2a, S2b                                                               | `a522d226`             | xong                                                                                                                                                                                                             |
| S3a                                                                    | `741fec76`             | xong                                                                                                                                                                                                             |
| S3b1                                                                   | `2bcfc6cf`             | xong                                                                                                                                                                                                             |
| S3b2                                                                   | `66eabfe5`             | xong                                                                                                                                                                                                             |
| S6a (`seed:reset`)                                                     | `10e86851`             | xong; nhánh reset DB có dữ liệu chờ Owner (D-31)                                                                                                                                                                 |
| S5 (test sang v5, xóa v4)                                              | `9f7940f3`, `a6843ed4` | xong phần seed; 3 flow còn người đã bỏ, xem D-32                                                                                                                                                                 |
| S6b (docs, README v5)                                                  | `9f7940f3`             | xong; VPS chờ Owner                                                                                                                                                                                              |
| S4 dữ liệu AI                                                          | —                      | **S4 chờ A3S** (kiểm lại 01/12/2026: chưa có). **CHỜ A3S vào `origin/int/redesign-w8`** (ERRATA mục 12; `int` hiện chưa có `src/core/simulated-invoice-marker.ts`; `feat/w8-ai` đang ở `11d9ec70`, chưa vào int) | —                                                                                                                                            |

## Ghi chú

- Lỗi quy trình ghi nhận: ở `dd09d6ff` commit trước khi lint vì echo mã thoát của `tail`; đã `--fix` và amend trước khi push. Từ nay mọi lint dùng `set -o pipefail` hoặc đọc riêng mã thoát.
- Chưa push nhánh sau S0b. CI tay chỉ chạy sau S3b2 và S5 (SPEC §3).

## Số đếm thật (seed `shared-demo-v5` trên DB tạm, D0 = 2026-12-01)

- **S1b ghế nền:** employees 19 · ghế nền theo thuê bao M365 8, GWS 4, Slack 4, Zoom 6, Figma 5, Canva 2, GitHub 4, Adobe 2, Jira 4, ChatGPT 1 (khớp `seats.ts`).
  Ngân sách năm 2026: 4 phiên bản `APPROVED` (ENG/DES/FIN `PROPOSAL`, ITO `BASELINE_NO_PROPOSAL`, D-14). Năm 2027: ENG đề xuất `SUBMITTED`, DES đề xuất `RETURNED`,
  FIN phiên bản `SENT`, ITO phiên bản `SENT` từ baseline. Lượt 1 exit 0.

- **S2a+S2b (ngày 01/12/2026):** Request đơn lẻ theo trạng thái thật: `AWAITING_REQUESTER_REVISION` 3 · `PENDING` 6 (3 của gói này + R48–R50 chờ hủy ở S3a) · `WAITING_CONTROLLED` 3 ·
  `AWAITING_IT_ASSESSMENT` 2 · `IT_REJECTED` 2 · `AWAITING_SPEND_SUBMISSION` 7 (hàng chờ 3, `USES_RESERVE` chờ xác nhận 2, `BLOCKED` 2) · `AWAITING_SPEND_DECISION` 3 ·
  `AWAITING_EXECUTION` 5 · `EXECUTING` 2 · `COMPLETED` 8 · `REJECTED` 2 · `WITHDRAWN` 2 · `FAILED` 2. Nhóm: G01 `COMPLETED`, G02 `AWAITING_SPEND_SUBMISSION`, G03 `AWAITING_SPEND_DECISION`.
  Phiếu 3 (6 mục). Bản nháp: 2 đơn lẻ + 1 nhóm. Audit ghi đè: 5 (D-18). Kiểm ngân sách DES/FIN đúng ý (D-19). Thiếu so với §6: `COMPLETED` +1 (R36, S3b1), `AWAITING_IT_CLOSE` 2 (không dựng được, D-20), `CANCELLED` 3 (S3a).

- **S3a (ngày 01/12/2026):** `CANCELLED` 3 (R48–R50, IT Admin đóng, D-25) · tác vụ thu hồi mở của ENG4 3 (Figma, GitHub, ChatGPT Plus K1) + 1 của FINH·Figma (ân hạn 7 ngày) ·
  nghỉ có báo trước: DES3 và ITA3 `2026-12-04`, FIN2 `2026-12-15` (`HANDING_OVER`) · điều chuyển DES4 → FIN `PENDING` hiệu lực `2026-12-02` · khuyến nghị: G3 ×2, G4 ×3, G2 ×3 (D-24).
  Request đơn lẻ hiện có 47 (thiếu R36 ở S3b1; R46/R47 không dựng được).

- **S3b1 (ngày 01/12/2026):** thiết bị 9 (5 cũ + 4 mới), kích hoạt khóa Office 4, tác vụ trả máy mở 2, yêu cầu dừng `OPEN` 1 · báo lỗi SaaS: NEW 2 / IN_PROGRESS 1 / WAITING_PROVIDER 1 / RESOLVED 1 ·
  hoàn trả: `AWAITING_REVOCATION` 2, `COMPLETED` 1 · gia hạn `OUTCOME_RECORDED` 1 (Zoom, D-29).

- **S3b2 (ngày 01/12/2026):** BM-09: `PENDING_VERIFICATION` 1 / `RECORDED` 1 / `REJECTED` 1 · đề xuất danh sách: `PENDING` 2 / `ACCEPTED` 2 / `REJECTED` 1 · bàn giao IT chưa xác nhận 1 ·
  xác nhận chính sách: 13 tài khoản đã đọc, ENG1 và DES1 còn chờ (D-30).

- **S5 (ngày 01/12/2026):** seed mặc định v5, xóa `shared-demo-v4` (14 tệp fixture, 6 spec cấp fixture, README). 507 test jest trong `src/cli/seed` và hai spec `src` liên quan đều xanh;
  `arch:check`, `test:gates` (371 test), `rules:check`, `typecheck`, eslint các tệp đổi đều xanh. Seed đầy đủ trên DB tạm: exit 0 trong 188 s (99 ghi, 4 đã có), `--continue` exit 2.
  Test tích hợp (`seed`, `seed-rerun`, `seed-calendar`, `seed-bootstrap`, `seed-check-runtime`) đã chuyển sang v5 nhưng không chạy cục bộ (quy tắc không chạy suite integration); CI chạy.

## CI (feat/w8-seed)

- Checkpoint 1: run `46572985473` (head `10e86851b`): 0 tên hỏng mới do lane seed (6 tên mới, đều không liên quan seed, phụ thuộc ngày hoặc không ổn định).
- Checkpoint 2: run `46578316209` (head `9f7940f3d`): 2 tên do seed (`seed-check-runtime`, `seed.integration` dùng phòng OPS) đã sửa; chạy lại ở run `46582061838` (head `142a5d4cd`): 0 tên baseline được sửa thêm, 0 tên mới do seed;
  còn 6 tên mới không thuộc seed (4 `PurchaseInvoiceConfirmationService` lệch ngày 2026-11 và 2026-12, 1 `K2 pool expected figures`, 1 `cost attribution to Units only`: harness tự dựng dữ liệu, không dùng seed).
- Nightly: `gh workflow run nightly.yml --ref feat/w8-seed` chạy mã `dev` (checkout hard-code `ref: dev`), xem D-32.
