# REVIEW — `fix/seed-job-timing` — 22/12/2026

**Kết luận: chưa merge.** Bốn việc của `PROMPT-NEON.md` làm đúng. Còn một Required (R1) do chính prompt viết thiếu; Owner chọn sửa rồi mới merge (`D22-60`). Prompt sửa: `PROMPT-NEON-FIX-R1` (đã dọn, còn trong lịch sử Git).

| #   | Bước                    | Trạng thái | Bằng chứng                                                                                                                                                                                                                   |
| --- | ----------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Skill đã đọc            | [x]        | `code-review-and-quality`, `verification-before-completion`. `security-and-hardening`, `doubt-driven-development` không đọc: diff chỉ có seed demo, script seed và phiên bản thư viện, không chạm tiền / quyền / DB sản phẩm |
| 2   | Nhánh, base, SHA        | [x]        | `3c82b1a44de1df65264cd483256de37de6fdee9a`, base `origin/dev` `a89a1b89e`; 13 tệp, +159 −84; `git merge-tree` với `dev` không xung đột                                                                                       |
| 3   | Đọc toàn bộ diff `src/` | [x]        | `budget-targets.ts`, `usage.steps.ts`, `finance.ts`; đọc cả `seed.sh`                                                                                                                                                        |
| 4   | Diff test, README       | [x]        | Kỳ vọng đổi: `lastClosedMonth('2026-12-31')` 10 ⟹ 11 (Việc 1); `VD-12` so trần thật là số lớn hơn giữa mức sàn và số seed tính (Việc 1). `VD-8` gom hàm: đủ 15 phép kiểm, ngưỡng giữ nguyên                                  |
| 5   | Đối chiếu prompt, GAP   | [x]        | Bảng dưới. GAP-1, GAP-2 Owner duyệt (`D22-61`)                                                                                                                                                                               |
| 6   | Kiến trúc               | [x]        | Không đổi ranh giới module; `quality` (có `arch:check`) xanh ở CI                                                                                                                                                            |
| 7   | Migration               | [-]        | Không có                                                                                                                                                                                                                     |
| 8   | Production wiring       | [x]        | `firstRun` nằm trong `USAGE_STEPS`; nhánh `0:EMPTY` chạy thật trong `seed.sh`. Không route, job mới                                                                                                                          |
| 9   | Bảo mật / quyền         | [x]        | Không route mới; `seed.sh` chỉ thêm lệnh cố định, đầu vào từ `/dev/null`. `pnpm audit --prod --audit-level moderate`: 0                                                                                                      |
| 10  | ≥ 5 đột biến tự chạy    | [x]        | 9 đột biến, bảng dưới                                                                                                                                                                                                        |
| 11  | CI, nightly đúng SHA    | [x]        | CI `51071084454`, nightly `51071094654`: `success`, `headSha` khớp; log `integration (2)` có `PASS seed-rerun`                                                                                                               |
| 12  | Phản biện               | [x]        | Tự phản biện (`D20-1`), không dùng Opus: chèn job ở 4 thời điểm trên Postgres 17 ⟹ ra R1                                                                                                                                     |
| 13  | Tra chéo module         | [x]        | `git grep` trên SHA: mọi nơi dùng `lastClosedMonth`, `currentYearCeilingFor`, năm sweeper liên quan                                                                                                                          |
| 14  | Báo cáo reviewer phụ    | [-]        | Không có reviewer phụ                                                                                                                                                                                                        |
| 15  | Trung thực              | [x]        | Mục "Phần chưa kiểm"                                                                                                                                                                                                         |
| 16  | Sau merge               | [-]        | Chưa merge                                                                                                                                                                                                                   |

## R1 (Required) — job G3/G4 chen vào giữa `usage.imports`

`rules.first-run` coi có khuyến nghị G3/G4 là đã chạy luật. `UsageRulesSweeper` chạy ở phút thứ 5; `seed-rerun` tắt sweeper này nên test không thấy. Cho cả bộ job chạy trước một lần `POST` của seed:

| Thời điểm chèn             | `3c82b1a44`                                                      | Bản thử (nhận theo lượt chạy tay) |
| -------------------------- | ---------------------------------------------------------------- | --------------------------------- |
| Request đầu tiên           | mã 0, số đếm đúng                                                | mã 0, đúng; chạy lại mã 2         |
| Xác nhận nhập usage thứ 3  | mã 4, `ghost.decisions` xung đột, `renewals.adjustments` bị chặn | mã 0, đúng; chạy lại mã 2         |
| Xác nhận nhập usage thứ 7  | mã 0 nhưng thiếu 1 khuyến nghị G3, `seatStates` lệch             | mã 0, đúng; chạy lại mã 2         |
| Xác nhận nhập usage thứ 12 | như trên                                                         | không chạy                        |

Khả năng gặp: `seed.sh` nay khởi động lại API ngay trước seed và tài liệu ghi seed mất 2–3 phút, nên thường xong trước phút thứ 5. Gặp khi máy chậm hoặc khi `--continue` với API đã chạy lâu.

## Đối chiếu

| Việc                                    | Kết quả                   | Chỗ kiểm                                                                                                                                      |
| --------------------------------------- | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 `lastClosedMonth`, trần sàn 150 triệu | Đúng                      | Quét từng ngày 01/12/2026 → 31/12/2027: trần / tổng phân bổ luôn trong [1; 1,2]. `demo.budget-reviews` không chạy ở v5 nên không bị ảnh hưởng |
| 2 `rules.first-run`                     | Đúng prompt, prompt thiếu | R1                                                                                                                                            |
| 3 `seed.sh` nhánh `EMPTY`               | Đúng                      | Cùng ba bước với nhánh `NOT_MIGRATED`; hết giờ thoát 1 trước khi tạo báo cáo hay gọi `apply`                                                  |
| 4 `semver`                              | Đúng                      | Lockfile chỉ đổi `semver`: 6.3.1 ⟹ 6.3.2, 7.8.5 ⟹ 7.8.6; `integrity` khớp npm                                                                 |

## Đột biến

| Đột biến                  | Kết quả                                           |
| ------------------------- | ------------------------------------------------- |
| Trần tháng 10 như cũ      | Đỏ: VD-1                                          |
| Bỏ trừ 1 tháng            | Đỏ: VD-1 và 4 test `expectedOf`                   |
| `first-run` nhận mọi nhóm | Đỏ: VD-3                                          |
| `first-run` chỉ nhận G3   | **Lọt**: VD-4 chỉ thử G3. R1 bỏ hẳn điều kiện này |
| `EMPTY` không tạo lại API | Đỏ: VD-5, VD-6                                    |
| `EMPTY` không chờ ready   | Đỏ: VD-5, VD-6                                    |
| Bỏ `--force-recreate`     | Đỏ: VD-5, VD-6                                    |
| Bỏ `PHASE=ready`          | Đỏ: VD-5 (kiểm tra thêm ở GAP-2)                  |
| Trần sàn về 192 triệu     | Đỏ: VD-12                                         |

## Phần chưa kiểm

- Không chạy `pnpm check` đầy đủ và toàn bộ integration trên máy; dựa vào CI và nightly đúng SHA. MUT-1, MUT-2 ở mức integration dựa vào báo cáo của Neon.
- Không chạy `seed.sh` trên VPS; test dùng `docker` giả. Thời gian seed thật trên VPS chưa đo.
