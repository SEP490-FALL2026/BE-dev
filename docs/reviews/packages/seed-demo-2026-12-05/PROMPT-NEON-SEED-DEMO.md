# PROMPT chat Neon — làm lại seed demo `shared-demo-v5` cho buổi hội đồng 07/12 (05/12/2026, bản 1)

Người làm: **một chat Neon** (Owner dán). Căn cứ: audit `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/seed-demo-2026-12-05/SEED-AUDIT.md`
(đọc hết trước khi làm) và quyết định Owner 05/12 (mục 1). Mục tiêu: dữ liệu demo **giống thực tế > 90 %**, số liệu nhất quán, **không
còn số âm**, hóa đơn có file PDF thật có nội dung. Hạn: `PACKAGE READY` **trước 06/12 12:00**.

## 0. Skill Preflight (ghi đầu log)

`superpowers:executing-plans`, `superpowers:test-driven-development`, `agent-skills:incremental-implementation`, repo `be-quick-check`,
`superpowers:verification-before-completion`. Đọc đủ `SKILL.md`.

## 1. Quyết định Owner 05/12 (không đổi)

1. **Ngân sách:** đề xuất năm sau (Y+1) của **mọi phòng** tính từ ghế đang giữ như FIN (`fromBaselineSeats`) **cộng dự phòng 10 %**;
   bỏ số gõ cứng (DES 60 tr) và sửa ITO số chạy sang = 0. **Dịch ngày bắt đầu thuê bao** về gần ngày seed (khoảng D0−100, đầu tháng)
   và seed **đủ hóa đơn từng kỳ** từ ngày bắt đầu tới D0 ⟹ không còn chênh lệch chi tiêu cấp công ty do thiếu hóa đơn tháng 1–11.
2. **Hóa đơn:** do **một nhà phân phối giả định** phát hành (tên công ty, mã số thuế, địa chỉ đều giả định và ghi rõ là dữ liệu demo,
   vd "Công ty TNHH Giải pháp Phần mềm Nova Việt"); **không** đứng tên hay giả mạo hóa đơn của chính hãng. Mẫu **hóa đơn GTGT** đầy đủ:
   người bán/người mua, số và ký hiệu hóa đơn, ngày, bảng hàng (tên sản phẩm thật + gói, kỳ, số lượng, đơn giá, thành tiền), cộng tiền hàng,
   VAT 10 %, tổng thanh toán. PDF **có lớp chữ tiếng Việt đúng dấu** (font Unicode nhúng, giấy phép mở — vd Noto Sans/DejaVu, đặt trong repo
   kèm file giấy phép) để AI đọc hóa đơn đọc được. **Số lượng và tiền trong file khớp đúng DB.**
3. **Tổ chức:** giữ 4 phòng, ~21 người, **giữ nguyên mã nhân viên** (test dùng); thêm chức danh, ngày vào làm rải đều thực tế, tên tiếng
   Việt tự nhiên. Email giữ `@saoviet.example` (biến `SEED_DEMO_*_EMAIL` vẫn đè được).
4. **Phần mềm (8 ứng dụng có thuê bao):** ChatGPT Business (kèm Codex), **Claude** (mới: **Claude Team** một workspace, một thuê bao
   **2 dòng Standard/Premium** giá khác nhau, một hóa đơn nhiều dòng; giữ Claude Code K1 cho bộ thu thập), Figma, Canva, Google Workspace,
   Microsoft 365, Jira, GitHub. **Bỏ** Slack, Zoom, Adobe (cả thuê bao, ghế, Request, hóa đơn liên quan — dọn sạch, không để mồ côi).
   Antigravity chỉ còn là công cụ của bộ thu thập. **Giữ nguyên** mọi bẫy và số đo MF-5/TV-S (`SEED-RUN.md`): T1 Jira, T2 M365, T3 Figma,
   ChatGPT Members/Leaderboard, 6 máy collector, đúng 2 `NO_ASSIGNMENT`.
5. **Giá:** giá niêm yết công khai của hãng (USD/ghế/tháng, theo kỳ năm hoặc tháng đúng gói) × **tỷ giá cố định 25.000 đ/USD**, làm tròn
   nghìn đồng. Bảng giá + URL nguồn ghi trong `src/cli/seed/fixture/shared-demo-v5/README.md`; giá không tra được nguồn chính hãng ghi
   "giá tham khảo". (Nếu không có công cụ web: dùng giá trong audit mục giá, ghi "chưa đối chiếu", báo điều phối.)
6. **Trạng thái:** mỗi luồng **2–3 bản ghi mỗi trạng thái** (luật seed). Bù các chỗ audit báo thiếu: hoàn trả `COMPLETED`, thông báo nhân
   sự `RECORDED`/`REJECTED`, khuyến nghị `CLOSED`/`WAITING_FOR_HEAD`, điều chuyển `PENDING`/`EFFECTIVE`, MF-2 hồ sơ đã đóng, phiên bản
   ngân sách Y+1 (`SENT`, `DRAFT`, `CHANGES_REQUESTED`…), gia hạn (≥ 2 trạng thái), phiếu lệch hóa đơn, khóa `ASSIGNED`. Không tạo gói
   `K1` năm. Ngày tương đối D0.

## 2. Ví dụ nghiệp vụ — bắt buộc thành assertion trong `seed-rerun.integration-spec.ts` (hoặc spec seed tương ứng), không sửa kỳ vọng

| Mã | Kiểm (sau `seed:local` trên DB rỗng) | Kỳ vọng |
| --- | --- | --- |
| VD-1 | Còn lại ngân sách năm D0 của từng phòng | ≥ 0 cho cả 4 phòng |
| VD-2 | Đề xuất/duyệt Y+1 của từng phòng so với chi phí năm của ghế đang giữ | ≥ chi phí đó (và ≈ chi phí × 1,1) |
| VD-3 | Chênh lệch chi tiêu cấp công ty (`spendTimingDifference` hoặc số tương đương trên dashboard Finance) | trị tuyệt đối ≤ 5 % tổng thực chi |
| VD-4 | Mỗi hóa đơn `CONFIRMED`/`SUBMITTED`: đọc lớp chữ PDF | có số lượng, tổng thanh toán, tên sản phẩm khớp DB (gồm INV-01 = 12 ghế, INV-08 = 5 ghế) |
| VD-5 | Lớp chữ PDF | chứa nguyên văn "Hóa đơn giá trị gia tăng" và "Mã số thuế" (đúng dấu) |
| VD-6 | Danh mục | đúng 8 ứng dụng có thuê bao ở mục 1.4; không còn Slack, Zoom, Adobe ở mọi bảng |
| VD-7 | Claude Team | 1 workspace, 1 thuê bao, 2 dòng Standard/Premium khác giá; 1 hóa đơn 2 dòng |
| VD-8 | Mỗi trạng thái liệt kê ở mục 1.6 | ≥ 2 bản ghi |
| VD-9 | MF-5 | `NO_ASSIGNMENT:OPEN` = 2 (ENG1, ITA2); T1–T3 0 khuyến nghị; số đo khác của `SEED-RUN.md` §2 giữ nguyên trừ thay đổi do mục 1 (ghi D-n) |
| VD-10 | Chạy lại | `pnpm seed:local -- --continue` exit 2; `seed:reset` chạy lại được |
| VD-11 | Nhân sự | 0 người trùng ngày vào làm quá 3 người; 100 % có chức danh |

## 3. Đột biến bắt buộc (bạn chạy, ghi bảng vào log)

| Mã | Đổi tạm | Assertion phải đỏ |
| --- | --- | --- |
| MUT-1 | đề xuất Y+1 của DES về 60.000.000 | VD-2 |
| MUT-2 | bỏ hóa đơn một kỳ giữa của một thuê bao tháng | VD-3 |
| MUT-3 | số lượng trong PDF INV-01 về 10 | VD-4 |
| MUT-4 | dùng font không có dấu tiếng Việt | VD-5 |
| MUT-5 | thêm lại một thuê bao Zoom | VD-6 |
| MUT-6 | Claude Team chỉ 1 dòng | VD-7 |

## 4. LUẬT CỨNG

1. Nhánh mới `fix/seed-demo-v6` từ `origin/dev` (`6831c3448` trở lên), worktree mới `D:/FPT/FALL2026/Code/seed-v6`. Chỉ push nhánh này,
   không PR, không push `dev`/`main`, không đụng VPS, không mở/đọc `.env*` thật (tạo `.env.seed.local` riêng từ example, không commit).
2. DB local riêng: `POSTGRES_PORT=55448 REDIS_PORT=56388 MINIO_PORT=59008 docker compose -p seed-v6 --profile storage up -d --wait`
   (+ bucket bằng `scripts/dev/create-local-bucket.mjs`, MinIO user/password local tự đặt).
3. **Không đổi luật nghiệp vụ trong code sản phẩm** (`src/modules/**`) — chỉ seed (`src/cli/seed/**`), fixture, file PDF/font, test seed,
   tài liệu seed. Nếu thấy số âm do **luật code** chứ không do seed ⟹ dừng, ghi `WAITING code-rule` + bằng chứng, báo điều phối.
4. Đổi kỳ vọng test seed có sẵn ⟹ `D-n` kèm nguyên nhân truy được (như D-3 của gói tool-vendor). Số MF-5 đổi ngoài lý do mục 1 ⟹ `WAITING`.
5. Commit tiếng Anh, không attribution; không thêm dependency npm. Repo đã có `pdf-lib` + `@pdf-lib/fontkit` và `src/cli/seed/steps/pdf-builders.ts`, thư mục font `src/cli/seed/assets/fonts/` (đọc README đó; hóa đơn hiện mất dấu có thể do dùng font chuẩn Latin-1 — dùng font Unicode nhúng qua fontkit). Nếu
   không có thì dừng, báo điều phối, không tự cài).
6. Quick check (typecheck, lint file sửa, `arch:check`, `rules:check`, `arch:docs:check`, `test:gates`, `test:scripts`, unit seed) +
   chạy `pnpm seed:local` thật trên DB rỗng và `--continue` ⟹ ghi bảng số đo trước/sau vào `docs/reviews/packages/seed-demo-2026-12-05/SEED-RUN-V6.md`
   (ngân sách từng phòng năm D0 và Y+1, chênh lệch cấp công ty, số hóa đơn, số theo trạng thái, MF-5). Cập nhật README fixture khớp số đo.
7. Push ⟹ `gh workflow run ci.yml --ref fix/seed-demo-v6` ⟹ xanh đủ job ⟹ log `D:/FPT/FALL2026/NOTE MD/logs-seed-v6.txt`:
   `PACKAGE READY sha=… ci=… mut=<n>/<n> killed`. Giả định trong prompt sai với code ⟹ dừng, `WAITING` + file:dòng.
