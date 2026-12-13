# PROMPT cho Neon — dọn code pha B `chore/don-code-drop-columns`: xóa 30 cột chết (SPEC 3.1 §5, PLAN 3.1)

**Chỉ bắt đầu khi Owner ghi trong tin nhắn giao việc "A1 đã deploy VPS và A2 đã merge dev"** (D13-28). Không có câu đó ⟹ không làm gì, ghi một dòng `logs.txt` (định dạng SPEC §8) rồi dừng.

> **13/12 khuya (D13-79):** gói này được giao **qua** `../ci-do-2026-12-13/PROMPT-NEON.md` (Phần 2) — prompt đó thay điều kiện bắt đầu và nhánh gốc. Nhận riêng tệp này mà không có câu trên ⟹ dừng như trên.

## Đọc trước

1. SPEC 3.1 `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/don-code-2026-12-12/SPEC.md` — §0, **§5** (bảng 30 cột và vị từ), §6 (VD-11, VD-16,
   VD-19 → VD-23), §7, §8. `DDL-APPENDIX.md` §E (CHECK tạo lại) và §F (3 hàm trigger viết lại) — chép nguyên văn. PLAN 3.1 bảng pha B.
2. `docs/guides/containers.md` mục "Releasing the removal of the approval roles…"; mẫu `prisma/migrations/20261103160200_organization_drop_projects/migration.sql`;
   `test/support/migration-history.ts`. SPEC §7 thắng skill `create-migration` và `be-quick-check` (SQL tay, không `db:migrate:dev`, không `pnpm lint`).

## Nhánh

`git fetch origin && git switch -c chore/don-code-drop-columns origin/dev`; không `coord-1204`. Tuần tự B1 → B4.

## Skill

`superpowers:executing-plans`; `superpowers:test-driven-development` (viết VD-16 trước, chạy ở CI); agent repo `prisma-migration-reviewer` (được gọi);
`be-quick-check`; `superpowers:verification-before-completion`.

## LUẬT CỨNG

1. Một migration `20261231002000_drop_dead_columns`: khối kiểm **từng bảng** theo vị từ SPEC §5
   (`RAISE EXCEPTION '<bảng>.<cột>: % dòng', n USING ERRCODE = 'P0001';`) **trước** mọi `DROP`; rồi viết lại 3 hàm (DDL §F); rồi `DROP COLUMN`; tạo lại CHECK theo DDL-APPENDIX §E;
   `DROP TYPE "PaymentFrequency"`. **Không** đụng `organization_change_announcements.announced_at` (giữ — D13-18).
2. Bỏ field tương ứng (đang `@ignore`) khỏi `prisma/models/*`; `pnpm prisma:validate` → `pnpm prisma:generate` → `pnpm typecheck`.
3. B2: sửa test theo SPEC §5 "Test pha B" (luật §8 b — giữ kỳ vọng); test VD-16, VD-19 → VD-23. Không xóa cột nào ngoài §5; điều SPEC chưa nói ⟹ mục bỏ, `D-n`.
4. B3: mục ngắn trong `docs/guides/containers.md` (điều kiện deploy: bản chạy ≥ A1; không đường quay về; tự từ chối `P0001`).
5. Lệnh SPEC §7; không `test:integration`/Docker trên máy. CI cuối: `gh workflow run ci.yml --ref chore/don-code-drop-columns` và
   `gh workflow run nightly.yml --ref chore/don-code-drop-columns -f ref=$(git rev-parse HEAD)`; CI đỏ ⟹ SPEC §8.
6. Push chỉ nhánh này; không mở PR; không push/merge `dev`/`main`. Không secret. Commit không attribution AI.

## Báo cáo

`docs/reviews/packages/don-code-2026-12-12/PROGRESS-PHA-B.md` trên nhánh (commit vào nhánh): mỗi task một dòng, bảng `D-n`, link CI + nightly. Một dòng
`"D:/FPT/FALL2026/NOTE MD/logs.txt"`.
