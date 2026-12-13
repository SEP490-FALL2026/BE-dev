# PROMPT cho Neon — dọn code A2 `chore/don-code-a2`: xóa 14 bảng + giá trị enum (SPEC 3.1 §4, PLAN 3.1)

**Chỉ bắt đầu khi Owner ghi trong tin nhắn giao việc "A1 đã merge dev".** Không có câu đó ⟹ không làm gì, ghi một dòng `logs.txt` (định dạng SPEC §8) rồi dừng.

## Đọc trước

1. SPEC 3.1 `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/don-code-2026-12-12/SPEC.md` — §0, §2, **§4**, §6 (VD-11, VD-12, VD-13, VD-17,
   VD-18), §7, §8. Phụ lục `DDL-APPENDIX.md` cùng thư mục (§A → §D: câu SQL **chép nguyên văn**). PLAN 3.1 bảng A2.
2. Repo BE: `AGENTS.md`, `CONTRIBUTING.md`, `docs/guides/containers.md` mục "Releasing the removal of the approval roles…" (dòng ~588). **SPEC 3.1 §7 thắng skill `be-quick-check`** (không `pnpm lint`);
   `.claude/skills/create-migration/SKILL.md` — **prompt này thắng skill**: viết SQL tay, **không** `pnpm db:migrate:dev`, không `prisma migrate diff`.
3. Mẫu: `prisma/migrations/20261103160200_organization_drop_projects/migration.sql` (từ chối rồi xóa bảng),
   `prisma/migrations/20261110030100_k4_key_pool/migration.sql:36-40` (đổi kiểu enum); test `test/support/migration-history.ts`
   (`deployMigrations`, `migrationBefore`, `migrationEndingWith`, `schemaDrift`), `test/integration/organization/projects-drop-migration.integration-spec.ts`,
   `test/integration/requests/finance-review-retired-migration.integration-spec.ts`.

## Nhánh

`git fetch origin && git switch -c chore/don-code-a2 origin/dev` trong checkout BE của bạn (không `coord-1204`). Tuần tự M1 → M10.

## Skill

`superpowers:executing-plans` (mỗi task); agent repo `prisma-migration-reviewer` — **được** gọi để soát mỗi migration trước commit (ngoại lệ duy nhất của
"không agent con"); `be-quick-check`; `superpowers:verification-before-completion`.

## LUẬT CỨNG

1. Chỉ 8 migration đúng tên thư mục SPEC §4 (đúng thứ tự). Không sửa migration có sẵn, không sửa `scripts/verify/merged-migrations.txt`.
2. Thứ tự trong mỗi migration (SPEC §4.1): `SET LOCAL lock_timeout = '5s';` ⟹ khối từ chối `P0001` ⟹ `DROP`/`ALTER`; `DROP TABLE` không `CASCADE`, thứ tự lá → gốc; xóa hàm trigger mồ côi theo §4.1.
   Không xóa dữ liệu, không `down`.
3. Đối tượng phụ thuộc: chỉ những gì SPEC §4.1 → §4.3 và DDL-APPENDIX §A → §D liệt kê. Gặp đối tượng khác (CHECK, trigger, view, hàm) phụ thuộc cột/kiểu ⟹ **mục bỏ** cho
   migration đó (không commit migration), ghi `D-n`, làm tiếp migration sau nếu không phụ thuộc.
4. Kiểu enum xóa đúng cột "Kiểu enum xóa cùng" của SPEC §4 (đã kiểm sẵn); không xóa kiểu nào khác.
5. Sau mỗi migration: bỏ model/enum/giá trị tương ứng khỏi `prisma/models/*` + trường quan hệ hai phía; `pnpm prisma:validate` → `pnpm prisma:generate` →
   `pnpm typecheck` (SPEC §7).
6. Test: danh sách SPEC §4.3 + luật §8 (a)(b)(c); VD-12, VD-13, VD-17, VD-18 có test (VD-12/13/17 chạy ở CI).
7. Mốc CI 2 sau M6, Mốc CI 3 sau M7; cuối M10: `gh workflow run ci.yml --ref chore/don-code-a2` và
   `gh workflow run nightly.yml --ref chore/don-code-a2 -f ref=$(git rev-parse HEAD)`. CI đỏ ⟹ SPEC §8.
8. Push chỉ nhánh này; không mở PR; không push/merge `dev`/`main`. Không secret. Commit không attribution AI (`refactor(db): …`).

## Báo cáo

`docs/reviews/packages/don-code-2026-12-12/PROGRESS-A2.md` trên nhánh (commit vào nhánh): mỗi task một dòng, bảng `D-n`, link CI + nightly. Một dòng
`"D:/FPT/FALL2026/NOTE MD/logs.txt"`. Không tuyên bố xanh khi chưa có run trên SHA cuối.
