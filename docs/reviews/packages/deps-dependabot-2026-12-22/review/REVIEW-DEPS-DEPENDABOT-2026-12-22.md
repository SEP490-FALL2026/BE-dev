# Review `fix/deps-dependabot` — 22/12/2026 — **Đạt**

Coder: Neon. Điều phối review (chat 25 đọc diff và lockfile, chat 26 kiểm lại audit, CI, nightly). Owner chọn merge bản này.

| # | Bước | Trạng thái | Bằng chứng |
| --- | --- | --- | --- |
| 1 | Skill đã đọc | [x] | `code-review-and-quality`, `verification-before-completion` |
| 2 | Nhánh, base, SHA | [x] | `fix/deps-dependabot`, base `657c21167884de49c31ec08663d165c5287da033`, cuối `73ca376e0821a07497202c6bbce665471736eaec`; 5 tệp, +68 / −638 |
| 3 | Diff `src/`, `prisma/` | [x] | Không có thay đổi |
| 4 | Diff test, README, tệp sinh | [x] | Không đụng test. Hai README sửa đúng việc 1 của prompt; lockfile đọc toàn bộ diff |
| 5 | Đối chiếu prompt, GAP | [x] | Năm việc, mỗi việc một commit, đúng phiên bản trong bảng. GAP-1, GAP-2, GAP-3 xử lý ở dưới |
| 6 | Kiến trúc | [-] | Không có mã sản phẩm |
| 7 | Migration | [-] | Không có |
| 8 | Production wiring | [x] | Bản chạy thật chỉ đổi `cron-parser`, `semver` dưới `bullmq`; gói gỡ (`@huggingface/transformers`) không có chỗ dùng trong `src`, `scripts`, `test` (`git grep`) |
| 9 | Bảo mật | [x] | 8 bản mới khớp mã băm trên npm, không script cài đặt, không gói ngoài registry |
| 10 | Đột biến | [-] | Không có mã sản phẩm để đột biến. Thay bằng `pnpm audit` trên lockfile của từng commit: 45 → 19 → 16 → 11 → 10 → 6, mỗi commit đóng đúng nhóm của nó, không phát sinh cảnh báo mới |
| 11 | CI, nightly đúng SHA | [x] | CI `51044492633` xanh. Nightly `51051660579` lượt 2 xanh đủ các phần |
| 12 | Phản biện | [x] | Điều phối tự làm: tìm gói mới lạ, script cài đặt, phiên bản tụt, chỗ còn dùng gói đã gỡ. Không chạy chéo hãng vì không có mã sản phẩm |
| 13 | `git grep` đúng SHA | [x] | Tên các gói bị gỡ hoặc nâng |
| 14 | Báo cáo reviewer phụ | [-] | Không dùng |
| 15 | Trung thực | [x] | Mục *Chưa kiểm* |
| 16 | Sau merge | [-] | Làm sau khi merge: so patch trên `dev` |

## Kết quả audit tại SHA cuối (chạy lại 22/12, 20:15)

- `pnpm audit`: 6 moderate, 0 high, 0 critical.
- `pnpm audit --prod`: 1 moderate, `semver` 7.8.5 qua `jsonwebtoken`. Gói này chỉ dùng `semver` để so phiên bản Node, không nhận dữ liệu người dùng nên không khai thác được.

## GAP

| GAP | Quyết định |
| --- | --- |
| GAP-1, GAP-2 (`semver` 7.8.5 và 6.3.1) | Đã ghép vào việc 4 của `seed-vps-timing-2026-12-22/PROMPT-NEON.md`, làm sau khi nhánh này merge |
| GAP-2 (`glob`, `minimatch`, 4 cảnh báo) | Chỉ trong công cụ phát triển. Muốn hết phải lên `@nestjs/cli` 12; ghi backlog 151, sau demo |
| GAP-3 (hai cách đếm) | Ghi nhận, không cần làm gì |

## Điều cần biết

Nightly lượt 1 đỏ ở phần 2, test `seed-rerun`: `Connection terminated unexpectedly` tại bước `org.accounts`. Lượt seed kế tiếp trong cùng test chạy trọn, và lượt 2 của nightly xanh trên cùng SHA. Nhánh này không đụng `pg` hay seed. Chưa tìm nguyên nhân gốc.

## Chưa kiểm

Image production dựng từ nhánh này chưa chạy trên VPS. `pnpm build` trên Windows không chạy được vì lỗi symlink; CI Linux đã build.
