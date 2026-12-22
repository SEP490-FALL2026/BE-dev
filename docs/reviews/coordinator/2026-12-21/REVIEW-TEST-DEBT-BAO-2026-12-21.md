# Review — Bảo trả nợ test (`tests/review-1221-debt`) — 21/12/2026

| #   | Bước | Trạng thái | Bằng chứng |
| --- | --- | --- | --- |
| 1 | Skill đã đọc | [x] | `code-review-and-quality`, `verification-before-completion`. Lượt chỉ thêm test |
| 2 | Nhánh, SHA | [x] | `tests/review-1221-debt` (GAP-3: `test/` trùng nhánh `test`) từ `8e28d5dc8`; SHA cuối `b5248e2b63e940dc588bdb258476dab51e043260`; 8 tệp +281/−28 |
| 3 | Diff `src/` + `prisma/` | [x] | Không có mã sản phẩm; `src/` chỉ có 4 tệp spec + 1 câu README licensing (đề bài cho phép) |
| 4 | Test | [x] | A `role-right-end-again.integration-spec.ts` VD-30..34; B `shared-pool-line-facts.service.spec.ts` VD-T5-N (gộp `it.each`, kỳ vọng MUT-16 cũ giữ nguyên); C `analysis-postcheck-g3.policy.spec.ts` VD-45b; D `notification-text.no-legacy-words.spec.ts` VD-20c, `parameter-ai-keys.policy.spec.ts` VD-20d, `openapi-descriptions-d4.http-spec.ts` VD-21b. Không kỳ vọng cũ nào bị bỏ |
| 5 | Đối chiếu đề bài, GAP | [x] | Đủ A–D theo `PROMPT-BAO-TEST-DEBT-2026-12-21.md`. GAP-1 (giá `null` ở mock vì DB bắt buộc giá — test ở ranh giới service) — **duyệt**; GAP-2 (spec VD-20c đặt ở `inbox/` vì trần 25 tệp) — **duyệt**; GAP-3 tên nhánh — **duyệt** |
| 6 | Kiến trúc | [x] | Không đổi mã; `arch:check` xanh trong CI |
| 7 | Migration | [-] | Không có |
| 8 | Wiring | [-] | Không mã mới |
| 9 | Bảo mật | [-] | Không mã mới |
| 10 | ≥ 5 đột biến tự chạy | [x] | B1 `roleRightMinor` so `undefined` thay `null` ⟹ đỏ VD-T5-N; B2 bỏ "không chỉ" khỏi `analysis-negation.policy.ts` ⟹ đỏ VD-45b; B3 đổi mô tả `AI_INVOICE_READING_ENABLED` ⟹ đỏ VD-20d; B4 "giữ chỗ" ⟹ "giữ ghế" ⟹ đỏ VD-20c; B5 `openRoleRights` bỏ `seat.role_right` ⟹ đỏ VD-30 (integration Postgres 17 cục bộ, gốc 12/12) |
| 11 | CI + nightly | [x] | CI `50785611713`, nightly `50791287260` xanh, `headSha` `b5248e2b6` |
| 12 | Phản biện | [x] | Tự phản biện: kiểm mỗi VD bắt đúng đích (5 đột biến trên), không có kỳ vọng ngoài đề bài; không Opus, không chạy chéo (chỉ test) |
| 13 | Tra code | [x] | `git diff origin/dev...origin/tests/review-1221-debt` |
| 14 | Reviewer phụ | [-] | Không dùng |
| 15 | Trung thực | [x] | Đọc toàn bộ diff, chạy unit 4 tệp (20/20) + integration A (12/12) + 5 đột biến cục bộ; HTTP VD-21b dựa CI |
| 16 | Sau merge | [ ] ⟹ làm khi merge | Kiểm `dev` chứa đúng patch |

**Kết luận:** Đạt, merge được. Đóng backlog 138, 139, 140.
