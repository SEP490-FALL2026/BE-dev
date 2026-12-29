# REVIEW — `fix/deps-mysql2` (Neon) — 22/12/2026

Người review: chat điều phối 22. Đề bài: `PROMPT-NEON.md` bản 2 (`D22-21`). Owner báo Neon xong 22/12.

| # | Bước | Trạng thái | Bằng chứng |
| --- | --- | --- | --- |
| 1 | Skill đã đọc | [x] | `code-review-and-quality`, `verification-before-completion`, `security-and-hardening` |
| 2 | Nhánh, base, SHA | [x] | `52ef875cabd33d9ecccf3a8f0330a1f0200c73f3`, base `b254d92d6`; 2 tệp +11/−68 |
| 3 | Diff `src/` + `prisma/` | [-] | Không có |
| 4 | Diff tệp khác | [x] | Đọc hết. `pnpm-workspace.yaml`: `mysql2: '-'` + một dòng chú thích. Lockfile: mất đúng `mysql2` và 6 gói chỉ nó dùng, bỏ hậu tố `(@types/node@…)` ở khóa `prisma` / `@prisma/client` / `@nestjs/terminus`; không gói nào đổi phiên bản |
| 5 | Đối chiếu đề bài, GAP | [x] | Đủ 5 bước; bảng GAP "Không có", không thấy ca phải ghi |
| 6 | Kiến trúc | [-] | Không đổi mã |
| 7 | Migration | [-] | Không có |
| 8 | Production wiring | [x] | `prisma/build/cli.js` chỉ `import("mysql2/promise")` động trong executor MySQL của Studio. Image `production-dependencies` tự dựng: 0 gói `mysql2`; `prisma migrate deploy` + `migrate status` trên PostgreSQL 17 trống đạt |
| 9 | Bảo mật | [x] | Tự chạy `pnpm audit --prod --audit-level high`: exit 0, còn 2 moderate |
| 10 | Đột biến | [-] | Không có logic để đột biến |
| 11 | CI đúng SHA | [x] | `50960005479`, `headSha` khớp: select, quality, integration-inband, e2e-smoke, http-contract, integration 1–3 đều `success`. Nightly không chạy (chỉ đổi phụ thuộc) |
| 12 | Phản biện | [x] | Điều phối tự làm (`D20-1`): tìm chỗ nạp tĩnh `mysql2` và đường migrate trong image |
| 13 | git / Graphify | [x] | `git grep mysql2`: chỉ còn `pnpm-workspace.yaml` và mục `overrides` của lockfile |
| 14 | Báo cáo phụ | [-] | Không dùng reviewer phụ |
| 15 | Trung thực | [x] | **Chưa** dựng được trọn image `runtime` trên máy: bước `pnpm build` trong container hết bộ nhớ heap (exit 134). Chưa so với `dev` nên chưa khẳng định nguyên nhân; `pnpm build` ngoài container đạt theo CI |
| 16 | Sau merge | [-] | Chưa merge; điền sau |

**Kết luận: Đạt.** Chờ Owner mở PR và merge vào `dev`.
