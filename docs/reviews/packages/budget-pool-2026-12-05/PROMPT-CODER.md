# PROMPT coder (Neon hoặc Codex) — gói `budget-pool`: dự phòng kho dùng chung (05/12/2026, SPEC 1.0, prompt 1.0)

Người làm: **một** chat coder (Neon hoặc Codex — Owner dán). Không chạy song song hai coder trên gói này.
Hạn: `PACKAGE READY` **trước 06/12 12:00**. Nếu tới 06/12 10:00 chưa xong Task 4: dừng ở Task 3 xanh, push, báo trong log (điều phối sẽ tách).

## 0. Skill Preflight (ghi đầu log)

Đọc đủ `SKILL.md` của: `superpowers:executing-plans`, `superpowers:test-driven-development`, `agent-skills:incremental-implementation`,
repo `be-quick-check`, repo `create-migration`, `superpowers:verification-before-completion`, cuối gói `agent-skills:code-review-and-quality`.
Không có skill nào thì dùng tương đương gần nhất và ghi mapping.

## 1. Đọc trước khi code

1. `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/budget-pool-2026-12-05/SPEC.md` — **hành vi đúng**, 15 `VD-n`, 6 `MUT-n`.
2. `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/budget-pool-2026-12-05/PLAN.md` — 5 task, file, chữ ký hàm, Review Focus.
3. Repo `AGENTS.md`, `docs/guides/quy-trinh-code-ai.md` (bước 1 bảng `VD-n`, bước 5 mutation).

## 2. Môi trường

- Worktree mới `D:/FPT/FALL2026/Code/budget-pool`, nhánh `fix/budget-pool` từ `origin/dev` (hiện `6831c3448`). **Không** làm trong `seed-v6`
  hay `coord-1204`. Seed v6 (`fix/seed-demo-v6`) không chạm file của gói này; nếu seed v6 merge vào `dev` trước khi bạn push ⟹ `git rebase origin/dev`.
- Docker: project compose riêng `budget-pool`, cổng khác các stack đang chạy (seed-v6 dùng 55448/56388/59008/59018).
- Log tiến độ: `D:/FPT/FALL2026/NOTE MD/logs-budget-pool.txt` — **ghi sau mỗi task** (việc đã xong, lệnh kiểm + kết quả, quyết định D-n).

## 3. LUẬT CỨNG

1. Không đổi hành vi nghiệp vụ ngoài SPEC (§3, §4). Thấy cần đổi ⟹ ghi `D-n "cần Owner"` vào log, giữ hành vi cũ, làm tiếp.
2. Sửa service có sẵn: giữ **mọi** phép kiểm cũ (guard, đọc lại sau khóa, mã lỗi); liệt kê trong commit message những phép kiểm đã giữ.
3. Test unit đặt cạnh file nó kiểm; test lỗi assert **mã lỗi** (`code`), không chỉ HTTP status. Mỗi `VD-n` là một test có mã `VD-n` trong tên;
   **không sửa kỳ vọng** của `VD-n`. Số tiền chính xác ở test unit; integration được đổi số nhưng phải chạm đúng biên (SPEC §5 cuối).
4. Không nới test/gate/manifest để xanh. Test cũ về "khóa dự phòng" chỉ đổi kỳ vọng theo `budget-pool O-1` (PLAN Task 2), không xóa ca.
   Gói hỏng ⟹ lưu patch WIP, khôi phục đúng file của gói; không commit code đỏ; không `git stash` qua worktree.
5. Tự đọc `git diff` các file nghiệp vụ và đối chiếu từng mục SPEC §4 + từng `VD-n` trước khi ghi một task là xong; không ghi xong khi còn sót.
6. Kiểm local: skill `be-quick-check` (+ chạy đúng file integration của task). Suite đầy đủ chạy trên CI của nhánh. Push **nhánh của bạn**;
   không mở PR, không push `dev`/`main`, không đụng VPS/`.env*` (không đọc, không in giá trị).
7. Làm không người trông: cần chọn ⟹ chọn phương án an toàn nhất khớp SPEC, ghi `D-n` (quyết định, lý do, cách đảo lại) và làm tiếp. Chỉ dừng
   khi: phải xóa test/code chưa được duyệt, đổi nghiệp vụ ngoài SPEC, push `dev`/`main`, thao tác dữ liệu phá hủy.
8. Không tạo agent con/fork. Không thêm dependency.
9. Phiên bản: SPEC 1.0 / prompt 1.0 — ghi đúng trong log và mô tả commit cuối.

## 4. Việc

Làm PLAN Task 1 → 5 theo thứ tự, TDD (test đỏ ⟹ code ⟹ xanh), **một commit mỗi task**, message tiếng Anh dạng `feat(budgets): ...` như PLAN.
Migration theo skill `create-migration` (SQL tay, chỉ đổi `budget_adjustments_kind_check`); `pnpm prisma:validate` xanh.

## 5. Đột biến (Task 5)

Chạy đủ 6 `MUT-n` của SPEC §6 trên **worktree tách riêng** (vd `D:/FPT/FALL2026/Code/budget-pool-mut`): mỗi đột biến sửa một chỗ ⟹ chạy test
liên quan ⟹ phải **đỏ** ⟹ hoàn nguyên. Đột biến nào vẫn xanh ⟹ thêm test bịt rồi chạy lại. Ghi bảng `MUT-n | file:dòng | lệnh | đỏ/xanh | test bịt`
vào log.

## 6. Bàn giao

Log kết thúc bằng:

```
PACKAGE READY — fix/budget-pool @ <SHA>
- Task 1..5: xong (commit SHA từng task)
- VD-1..VD-15: test tương ứng (file › tên)
- MUT-1..MUT-6: bảng kết quả
- be-quick-check: <kết quả>; CI nhánh: <run id + kết luận>
- D-n: <danh sách, mục "cần Owner" nếu có>
```

Điều phối review (đọc diff, tự chạy lại 3–5 đột biến), rồi mới mở PR vào `dev`.
