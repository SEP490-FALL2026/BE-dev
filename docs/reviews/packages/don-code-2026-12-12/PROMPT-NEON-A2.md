# PROMPT cho Neon — dọn code A2 `chore/don-code-a2`: xóa 14 bảng + giá trị enum (SPEC 3.0 §4, PLAN 3.0)

**Chỉ bắt đầu khi A1 (`chore/don-code-a1`) đã merge vào `dev`** — kiểm: `git log origin/dev --oneline | grep -i "don-code-a1\|dọn code A1"` hoặc Owner báo.
Chưa merge ⟹ không làm gì, báo một dòng `logs.txt`.

## Đọc trước

1. SPEC 3.0 `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/don-code-2026-12-12/SPEC.md` — §0, §2, **§4**, §6 (VD-11, VD-12, VD-13, VD-17,
   VD-18), §7, §8. Phụ lục `DDL-APPENDIX.md` cùng thư mục (§A → §D: câu SQL **chép nguyên văn**). PLAN 3.0 bảng A2.
2. Repo BE: `AGENTS.md`, `CONTRIBUTING.md`, `docs/guides/containers.md` mục "Releasing the removal of the approval roles…" (dòng ~588);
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
2. Mỗi migration mở đầu bằng khối từ chối `P0001` (SPEC §4) **trước** mọi `DROP`/`ALTER`; migration đổi kiểu có `SET LOCAL lock_timeout = '5s';`.
   Không xóa dữ liệu, không `down`.
3. Đối tượng phụ thuộc: chỉ những gì DDL-APPENDIX §A → §D liệt kê. Gặp đối tượng khác (CHECK, trigger, view, hàm) phụ thuộc cột/kiểu ⟹ **mục bỏ** cho
   migration đó (không commit migration), ghi `D-n`, làm tiếp migration sau nếu không phụ thuộc.
4. Kiểu enum "chỉ chúng dùng": xóa khi grep `prisma/models` + `src` không còn nơi dùng; còn ⟹ giữ, ghi `D-n`.
5. Sau mỗi migration: bỏ model/enum/giá trị tương ứng khỏi `prisma/models/*` + trường quan hệ hai phía; `pnpm prisma:validate` → `pnpm prisma:generate` →
   `pnpm typecheck` (SPEC §7).
6. Test: luật SPEC §8 (a)(b)(c); M6 sửa 35 tệp test dùng 14 bảng; VD-12, VD-13, VD-17, VD-18 có test (VD-12/13/17 chạy ở CI).
7. Mốc CI 2 sau M6; cuối M10: `gh workflow run ci.yml --ref chore/don-code-a2` và
   `gh workflow run nightly.yml --ref chore/don-code-a2 -f ref=$(git rev-parse HEAD)`. CI đỏ ⟹ SPEC §8.
8. Push chỉ nhánh này; không mở PR; không push/merge `dev`/`main`. Không secret. Commit không attribution AI (`refactor(db): …`).

## Báo cáo

`docs/reviews/packages/don-code-2026-12-12/PROGRESS-A2.md` trên nhánh (commit vào nhánh): mỗi task một dòng, bảng `D-n`, link CI + nightly. Một dòng
`"D:/FPT/FALL2026/NOTE MD/logs.txt"`. Không tuyên bố xanh khi chưa có run trên SHA cuối.
