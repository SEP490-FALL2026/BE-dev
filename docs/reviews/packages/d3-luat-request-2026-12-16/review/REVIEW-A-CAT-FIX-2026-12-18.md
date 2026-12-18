# REVIEW — làn A-cat, phần sửa sau review Y1–Y3 (Neon) — 18/12/2026

Nhánh `feat/d3-a-cat`, SHA đã review trước `627b1b88e`, SHA mới `a5f29141f` (code cuối `f8f2262555b15c2a597e007718759df5a5b3d0d1`). Prompt: `PROMPT-A-CAT-FIX-BAO.md` (giao Neon, `D18-E`).

| #   | Bước                                | Trạng thái | Bằng chứng                                                                                                                                                                                                 |
| --- | ----------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Skill đã đọc                        | [x]        | `code-review-and-quality`, `verification-before-completion`, `doubt-driven-development` (đọc trước khi review); `security-and-hardening` không cần — phần sửa không đổi quyền/route                        |
| 2   | Nhánh, base, SHA                    | [x]        | `git diff --stat 627b1b88e a5f29141f`: 7 tệp, +99/−37. Nhánh sau `origin/dev` `d89923b08` 2 commit (#256 docs, #257 ai-assist); `git merge-tree` sạch                                                      |
| 3   | Đọc toàn bộ diff `src/` + `prisma/` | [x]        | `plan.service.ts` (+13/−2), `purchase-invoices.controller.ts` (1 dòng mô tả), `parameter-definitions.policy.spec.ts` (tên test). Không có `prisma/`                                                        |
| 4   | Diff test/tệp sinh; kỳ vọng sửa/xóa | [x]        | Thêm `Y1-a` (http), `Y2-a`, `Y2-b` (integration); `openapi.json` 1 dòng; không kỳ vọng cũ nào bị sửa/xóa                                                                                                   |
| 5   | Đối chiếu prompt/SPEC; GAP          | [x]        | Y1 đúng §12.16.7/§12.17.7 (nêu `RETURNED_INVOICE_SUBMITTER`); Y2 đúng §11.1.5 + `D18-D` (chỉ kiểm tier khi K2 trước và sau); Y3 đúng. Bảng GAP "Không có" — không thấy ca hai nghĩa hay kỳ vọng ngoài bảng |
| 6   | Kiến trúc                           | [x]        | Sửa nằm trong `PlanService.update`; khóa/thử lại §11.1.3 giữ cho ca đổi tier; không thêm phụ thuộc                                                                                                         |
| 7   | Migration                           | [-]        | Phần sửa không chạm `prisma/`; M1 `20261231005800`, M2 `20261231005900` đã review ở vòng 1, xếp sau `20261231005700` (mới nhất trên `dev`)                                                                 |
| 8   | Production wiring                   | [-]        | Không có route/provider/job mới                                                                                                                                                                            |
| 9   | Bảo mật / quyền                     | [-]        | Không đổi quyền; mô tả OpenAPI khớp code hiện có                                                                                                                                                           |
| 10  | ≥ 5 đột biến tự chạy                | [x]        | 7 đột biến trên Postgres 17 cục bộ (bảng dưới)                                                                                                                                                             |
| 11  | CI + nightly + MUT đúng SHA         | [x]        | CI `50197519309` success 8/8 trên `f8f2262…`; nightly `50197524610` success 6/6 cùng SHA; MUT-Y2 `50197588689` đỏ đúng `Y2-a` (đọc log). Commit cuối `a5f29141f` chỉ sửa `PROGRESS-D3-A-CAT.md`            |
| 12  | Phản biện độc lập                   | [-]        | Phần sửa nhỏ, chỉ đúng R-1/R-2 của Opus ⟹ theo `D18-F` không chạy lại. Đã hỏi Owner chạy chéo khác hãng: Owner chọn **không** (18/12); Owner chọn gửi Y4 cho Neon trước merge                              |
| 13  | `git show`/`git grep` đúng SHA      | [x]        | `git show 3ccd0e160` (MUT-Y2 = hoàn nguyên đủ 2 chỗ), `git show origin/dev:scripts/verify/merged-migrations.txt`                                                                                           |
| 14  | Báo cáo reviewer phụ                | [-]        | Không dùng reviewer phụ                                                                                                                                                                                    |
| 15  | Báo cáo trung thực                  | [x]        | Mục "Chưa làm" dưới                                                                                                                                                                                        |
| 16  | Sau merge                           | [x]        | Squash merge #258 ⟹ `dev` `9ee0ed600`; `git diff d89923b08 9ee0ed600` trùng patch `merge-base..8947cff2c` (bỏ dòng `index`); PR #259 `merged-migrations.txt` M1, M2 ⟹ `3263bdb5a`                          |

## Đột biến tự chạy (`TEST_DATABASE_ADMIN_URL` Postgres 17 cục bộ, worktree tạm ở `a5f29141f`)

Baseline `subscription-tier.integration-spec.ts`: 9/9 xanh.

| Mã  | Đột biến                                                               | Kết quả                                                                                                                                                                                                |
| --- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| M1  | Đối số khóa về cũ `input.tier !== undefined` (giữ điều kiện K2 ở `if`) | Sống — điều kiện `if` vẫn chặn (hai lớp chặn trùng)                                                                                                                                                    |
| M2  | Bỏ `current.provisioningType === 'K2'`                                 | Sống — K4 ⟹ K2 không có test; trigger đổi kiểu chặn trước                                                                                                                                              |
| M3  | Bỏ `next.provisioningType === 'K2'`                                    | Sống — đối số khóa đã chặn (không đọc dòng ⟹ `lines` rỗng)                                                                                                                                             |
| M4  | Đối số khóa = `false`                                                  | **Chết** — 3 test đỏ (VD-24/25, Y2-b)                                                                                                                                                                  |
| M5  | Bỏ `next.tier !== current.tier` (có từ vòng 1)                         | Sống — không có test gửi lại đúng tier cũ trên kỳ trộn lịch sử                                                                                                                                         |
| M6  | Đối số khóa chỉ khi `input.provisioningType === undefined`             | **Sống** với bộ test hiện có. Test dò thêm (PATCH `{ provisioningType: 'K2', tier: 'Enterprise' }` trên gói K2 chung kỳ): code đúng ⟹ 409 `PLAN.TIER_IN_USE`; dưới M6 ⟹ **200** (bất biến tier bị phá) |
| M7  | Bỏ câu người nộp hóa đơn bị trả lại khỏi `openapi.json`                | **Chết** — `Y1-a` đỏ                                                                                                                                                                                   |

## Phát hiện

- **Y4 (Required nhỏ, chỉ test):** nhánh `input.provisioningType === 'K2'` của đối số khóa (code mới ở Y2) không có test nào giữ. FE gửi cả form khi sửa gói (kèm `provisioningType: 'K2'`) là ca thường gặp; nếu ai đó rút gọn điều kiện về `=== undefined`, đổi tier sẽ lọt bất biến tier mà CI vẫn xanh. Thêm test `Y2-c`: gói K2 `P` chung kỳ với `Q`, PATCH `P` `{ provisioningType: 'K2', tier: <khác> }` ⟹ 409 `PLAN.TIER_IN_USE`. Đã chứng minh test này bắt M6 (dò trên máy).
- **FYI M1/M3:** hai lớp chặn trùng (đối số khóa và `if`) — không lỗi, chỉ là mỗi lớp riêng không có test giữ; `Y2-a` bắt khi bỏ cả hai (MUT-Y2).
- **FYI M5 (có từ vòng 1, ngoài phạm vi sửa):** gửi lại đúng tier cũ trên kỳ trộn lịch sử không có test; đưa vào backlog.

## Chưa làm

- Chưa chạy lại CI trên kết quả merge với `dev` (#257 chạm `ai-assist`, không liên quan catalog; CI của PR sẽ chạy trên merge ref).
- Bước 16 (sau merge).

## Kết luận

**Chưa đạt — chờ Y4** (Owner chọn gửi Y4, `D18-G`).

## Bổ sung sau Y4 (18/12)

- Neon `94acefd1d` thêm `Y2-c` (11 dòng test, không sửa `src/`), PROGRESS `8947cff2c`. CI `50221651391` success 8/8 đúng SHA; MUT-Y4 `50221744920` đỏ đúng `Y2-c` (1/2184).
- Điều phối chạy lại M6 trên Postgres cục bộ ở `94acefd1d`: base 10/10 xanh; M6 ⟹ 1 test đỏ (trước đây sống).
- **Kết luận: Đạt** — merge #258.
