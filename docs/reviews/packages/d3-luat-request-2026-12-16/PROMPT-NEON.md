# PROMPT làn Neon — Đợt 3: làn A-req rồi làn C — SPEC 1.5, PLAN 1.5

**Thứ tự ưu tiên khi tài liệu khác nhau:** SPEC 1.5 > PLAN 1.5 > prompt này > skill > tài liệu repo. Trong SPEC: §12.13 > §12.12 > §12.11 > §12.10 > §12.9 > §12.1–§12.8 > §11 > §1–§10; trong PLAN: "Sửa 1.5" > "Sửa 1.4" > "Sửa 1.3" > "Sửa 1.2" > "Sửa 1.1" > "Sửa 0.5" > "Sửa 0.4" > phần trên.

- Trong SPEC: §12 thắng §11, §11 thắng §1–§10.
- Trong PLAN: mục "Sửa 0.5" thắng "Sửa 0.4", "Sửa 0.4" thắng phần trên.

Bạn code hai làn của Neon, làm lần lượt:

1. **A-req.**
   - R2: phần mềm mới đi bằng đề xuất `NEW_APPLICATION` của trưởng phòng, kèm phiếu xét của IT.
   - R12: gỡ hẳn luồng case B cũ.
2. **C.** R8: quyền theo vai cho Người duyệt chi, làm đầy đủ.

Bảo làm các làn A-cat và B song song.

## Điều kiện bắt đầu

Như prompt của Bảo. Sau `git fetch origin`, phải đủ **cả hai**:

- (a) Đợt 1c đã merge hết làn Bảo và N2: `git ls-tree origin/dev` có `src/modules/budgets/budget-forms/ceiling-form.policy.ts` **và** `src/modules/budgets/proposal/ask-form.service.ts`.
- (b) Có `prisma/migrations/20261231005700_ai_assist_ceiling_feature`, **hoặc** điều phối đã ghi trong tin nhắn giao việc là bỏ phần BE pha 2 của 1c.

Thiếu điều nào thì không tạo nhánh. Ghi `<dd/mm hh:mm> feat/d3-a-req CHƯA-BẮT-ĐẦU <lý do>` vào dòng cuối `"D:/FPT/FALL2026/NOTE MD/logs.txt"`, rồi dừng.

Làn C chỉ bắt đầu khi A-req **đã merge** vào `dev`. Chưa merge thì ghi `… feat/d3-c CHỜ-A-REQ` rồi dừng.

## Đọc trước

Trong `docs/reviews/packages/d3-luat-request-2026-12-16/`:

- `SPEC.md`: §0 (thuật ngữ), §1, §2, §3 phần R2, R8, R12, §4, §5, §6, §7, §8, và §11, §12 phần tương ứng. Đọc kỹ §11.2–§11.4, §12.2–§12.5, §12.9–§12.13.
- `PLAN.md`: phần "Ràng buộc chung", các task R2, R12, C1, mục "Sửa 0.4", "Sửa 0.5", "Sửa 1.1", "Sửa 1.2", "Sửa 1.3", "Sửa 1.4", "Sửa 1.5", bảng "VD → test", bảng "Tệp chung".
- `R12-INVENTORY.md`.

Trong repo BE: `AGENTS.md`, `CONTRIBUTING.md`, `ARCHITECTURE.md`, `docs/rules/module-structure.md`, `docs/rules/database-business.md` (thứ tự khóa), `docs/rules/api-contract.md`, `docs/rules/security-jobs.md`.

## Nhánh và thứ tự

### Làn A-req

1. `git switch -c feat/d3-a-req origin/dev`.
2. Commit task R2, push, chạy CI (mốc 1).
3. Commit task R12.
   - Liệt kê trước vào PROGRESS: danh sách tệp xóa, sửa và schema đích của test migration lịch sử.
   - Sau đó chạy xóa ⟹ `pnpm typecheck` ⟹ sửa ⟹ migration M4.
4. Cuối làn: CI, rồi nightly (`gh workflow run nightly.yml --ref feat/d3-a-req -f ref=<SHA 40 ký tự>`), rồi MUT CI.
5. Ghi `PROGRESS-D3-A-REQ.md` và `logs.txt`, rồi **dừng chờ điều phối review và merge**.

### Làn C

1. Khi A-req đã merge: `git switch -c feat/d3-c origin/dev`.
2. Làm task C1 (M7, M8, code, test).
3. Cuối làn: CI, nightly, MUT.
4. Ghi `PROGRESS-D3-C.md` và `logs.txt`, rồi dừng.

### Migration

Dùng đúng tên ở SPEC §4:

- A-req: M3 `…010000`, M4 `…010100`.
- C: M7 `…010400`, M8 `…010500`.

Gate `migration-order` đỏ ⟹ dừng phiên, báo điều phối. Không tự đổi tên.

## Skill

- Mỗi task: `superpowers:executing-plans` + `superpowers:test-driven-development`.
- Task có migration: thêm `.claude/skills/create-migration/SKILL.md` và chạy agent `prisma-migration-reviewer`. Đây là ngoại lệ duy nhất của luật 8.
- Cuối làn: `superpowers:verification-before-completion`.

## Luật cứng

1. Giống luật 1–3 và 5–8 của `PROMPT-BAO.md`.
   - Ở luật 8: push chỉ `feat/d3-a-req`, `feat/d3-c`, `mut/d3-*`.
2. Chỉ sửa tệp trong task của làn mình và phần của mình trong bảng "Tệp chung". R12 được sửa mọi tệp theo `R12-INVENTORY.md` và mọi tệp do `pnpm typecheck` báo sau khi xóa thư mục.
3. **Tiền, quyền, thu hồi (R8):**
   - Giữ đúng thứ tự khóa ở SPEC §11.4.1, §12.9.1, §12.10.2, §12.11.3; cổng mở thu hồi không đổi (§12.13.1).
   - Thu hồi khi thôi vai **chỉ** qua job `RoleRightEndSweeper` gọi `RevocationService.open` từng hàng (§12.12.1, §12.13.1); không thêm listener đổi vai, không gọi `takeBack`.
   - Không tự đặt thứ tự khóa khác.
4. **R12:**
   - Không xóa chỗ nào là `NEW_APPLICATION` của R2.
   - Không xóa `CatalogApi.findCatalogEntryOfSoftware` cùng helper của nó.
   - Test của case A trong tệp ghép phải giữ.
5. Runbook deploy (SPEC §11.3.5, §12.2) là việc của điều phối và Owner, không thuộc phạm vi code.

## Báo cáo

Như `PROMPT-BAO.md`: tệp `PROGRESS-D3-<LÀN>.md` và một dòng vào `logs.txt`.
