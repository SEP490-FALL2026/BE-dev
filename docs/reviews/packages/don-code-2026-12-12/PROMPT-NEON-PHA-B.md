# PROMPT cho Neon — dọn code pha B `chore/don-code-drop-columns`: xóa 30 cột chết (SPEC 3.0 §5, PLAN 3.0)

**Owner giao prompt này chỉ khi A1 đã deploy lên VPS** (bản đang chạy không còn đọc 30 cột). Bạn không tự kiểm deploy được: nếu Owner chưa ghi trong
tin nhắn giao việc "A1 đã deploy VPS" ⟹ không làm gì, báo một dòng `logs.txt`.

## Đọc trước

1. SPEC 3.0 `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/don-code-2026-12-12/SPEC.md` — §0, **§5** (bảng 30 cột và vị từ), §6 (VD-11, VD-16,
   VD-19, VD-20), §7, §8. `DDL-APPENDIX.md` §E (CHECK tạo lại — chép nguyên văn). PLAN 3.0 bảng pha B.
2. `docs/guides/containers.md` mục "Releasing the removal of the approval roles…"; mẫu `prisma/migrations/20261103160200_organization_drop_projects/migration.sql`;
   `test/support/migration-history.ts`. Prompt này thắng skill `create-migration` (SQL tay, không `db:migrate:dev`).

## Nhánh

`git fetch origin && git switch -c chore/don-code-drop-columns origin/dev`; không `coord-1204`. Tuần tự B1 → B4.

## Skill

`superpowers:executing-plans`; `superpowers:test-driven-development` (viết VD-16 trước, chạy ở CI); agent repo `prisma-migration-reviewer` (được gọi);
`be-quick-check`; `superpowers:verification-before-completion`.

## LUẬT CỨNG

1. Một migration `20261231002000_drop_dead_columns`: khối kiểm **từng bảng** theo vị từ SPEC §5
   (`RAISE EXCEPTION '<bảng>.<cột>: % dòng', n USING ERRCODE = 'P0001';`) **trước** mọi `DROP`; rồi `DROP COLUMN`; tạo lại CHECK theo DDL-APPENDIX §E;
   `DROP TYPE "PaymentFrequency"`. **Không** đụng `organization_change_announcements.announced_at` (giữ — D13-18).
2. Bỏ field tương ứng (đang `@ignore`) khỏi `prisma/models/*`; `pnpm prisma:validate` → `pnpm prisma:generate` → `pnpm typecheck`.
3. B2: sửa SQL thô trong test chạm 30 cột (SPEC §8 b — giữ kỳ vọng). Không xóa cột nào ngoài §5; điều SPEC chưa nói ⟹ mục bỏ, `D-n`.
4. B3: mục ngắn trong `docs/guides/containers.md` (điều kiện deploy: bản chạy ≥ A1; không đường quay về; tự từ chối `P0001`).
5. Lệnh SPEC §7; không `test:integration`/Docker trên máy. CI cuối: `gh workflow run ci.yml --ref chore/don-code-drop-columns` và
   `gh workflow run nightly.yml --ref chore/don-code-drop-columns -f ref=$(git rev-parse HEAD)`; CI đỏ ⟹ SPEC §8.
6. Push chỉ nhánh này; không mở PR; không push/merge `dev`/`main`. Không secret. Commit không attribution AI.

## Báo cáo

`docs/reviews/packages/don-code-2026-12-12/PROGRESS-PHA-B.md` trên nhánh (commit vào nhánh): mỗi task một dòng, bảng `D-n`, link CI + nightly. Một dòng
`"D:/FPT/FALL2026/NOTE MD/logs.txt"`.
