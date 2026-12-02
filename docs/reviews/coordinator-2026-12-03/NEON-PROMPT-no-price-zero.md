# Prompt cho Neon — gói chưa có giá trả 0 + cờ `NO_PRICE` (thêm vào PR #132)

> **Người làm: Owner (qua Neon)**

> Owner dán nguyên văn phần dưới vào Neon.

---

Repo BE NestJS/Prisma đồ án SaaS-Sentry. Trả lời tiếng Việt; tên file/hàm/commit giữ tiếng Anh.

## Quyết định Owner 03/12

PR #132 (`fix/seed-v5-no-tax`) đã đổi "nhà cung cấp chưa có hồ sơ thuế" ⟹ thuế 0 + `NO_PROFILE`. Còn một chỗ `null`: khi **gói chưa có giá** hoặc **phần mềm nội bộ không có nhà cung cấp**, cả khối `taxEstimate` (thuê bao) / `costEstimate`/`cost` (Request) trả `null`. **Owner chọn: trả 0 + cờ `NO_PRICE`** để FE không xử lý null. FE phải đọc cờ để hiện "Chưa có giá" (không hiện "miễn phí").

## Làm việc ở đâu

Worktree `D:/FPT/FALL2026/Code/seed-notax` (nhánh `fix/seed-v5-no-tax`). `git pull` trước. Đọc `D:/FPT/FALL2026/Code/seed-notax/docs/reviews/no-tax-zero-2026-12-03/CHANGES.md` và `REVIEW-opus.md`.

## Việc

1. Liệt kê mọi chỗ khối ước tính đang `null` vì chưa có giá/không nhà cung cấp (13 operation trong `CHANGES.md` và chỗ dựng view: `subscription-view.service.ts`, `pricing-view.service.ts`, `vendor-tax`…).
2. Đổi: khối luôn có mặt; mọi số tiền = 0 (đúng kiểu tiền đang dùng); `basis`/`label` = `NO_PRICE` (thêm giá trị enum, khác `NO_PROFILE`); `group`/`taxGroup` null như `NO_PROFILE`. Nếu một view có cả hai lý do thì `NO_PRICE` thắng (chưa có giá thì không có gì để ước tính).
3. **Không** đổi kiểm ngân sách, cam kết, KPI, hóa đơn: số 0 này chỉ hiển thị. Kiểm lại không đường nào đọc số này vào tiền thật (grep nơi dùng).
4. TDD: unit cho từng view (chưa có giá ⟹ 0 + `NO_PRICE`; nội bộ không nhà cung cấp ⟹ 0 + `NO_PRICE`); sửa integration đang kỳ vọng `null` (liệt kê trong báo cáo, không nới assertion khác).
5. OpenAPI: bỏ `nullable` của khối, mô tả "0 khi `NO_PRICE`/`NO_PROFILE`"; `pnpm openapi:export`, commit `openapi.json`. Cập nhật `CHANGES.md` (mục cho FE).
6. Kiểm nhanh: typecheck, eslint theo file, `rules:check`, `arch:check`, `test:gates`, jest các spec liên quan. Không full suite local.
7. Commit nhỏ tiếng Anh, không attribution; push nhánh (PR #132 tự cập nhật, CI chạy). Không merge.

## Báo cáo cho điều phối (Claude)

Hash, danh sách operation đổi, test đổi, kết quả kiểm, run CI của PR #132.
