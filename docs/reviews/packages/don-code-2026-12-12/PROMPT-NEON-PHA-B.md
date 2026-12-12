# PROMPT cho Neon — dọn code thừa pha B: xóa cột chết `chore/don-code-drop-columns` (SPEC 2.0 §4.4)

**Chỉ bắt đầu khi** pha A (`chore/don-code`) đã merge vào `dev` **và** bản chứa pha A đã deploy lên VPS (Owner xác nhận). Bản đang chạy phải là pha A hoặc mới
hơn — bản cũ hơn còn đọc các cột này và sẽ lỗi sau migration.

## Đọc trước

`D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/don-code-2026-12-12/SPEC.md` (**SPEC 2.0**, §4.3 danh sách cột, §4.4 pha B, VD-11, VD-16); `docs/guides/containers.md`
mục "Releasing the removal of the approval roles…" (mẫu migration tự từ chối); `AGENTS.md`, `CONTRIBUTING.md`.

## Nhánh và skill

`git fetch origin && git switch -c chore/don-code-drop-columns origin/dev`; không dùng `coord-1204`. Skill: repo `create-migration` (SQL tay), agent
`prisma-migration-reviewer`, `superpowers:test-driven-development` (VD-16 trước), `superpowers:verification-before-completion`.

## Việc

1. Một migration `…_drop_dead_columns`: với mỗi cột SPEC §4.3, `RAISE EXCEPTION … USING ERRCODE = 'P0001'` nếu có dữ liệu thật (giá trị không null; ngoại lệ:
   `spend_decisions.override_years = '{}'` và `organization_change_announcements.announced_at` không tính là dữ liệu — D12-41), nêu bảng/cột/số dòng; rồi
   `DROP COLUMN` kèm chỉ mục, khóa ngoại, `CHECK`, mặc định của cột; xóa kiểu `PaymentFrequency`.
2. Xóa các field `@ignore` tương ứng khỏi `prisma/models/*`.
3. Test VD-16 (mẫu test migration có sẵn trong `test/integration/`), VD-11 (CI `quality`).
4. Thêm mục ngắn vào `docs/guides/containers.md`: điều kiện deploy (bản đang chạy là pha A trở lên), đường quay về, migration tự từ chối.

## LUẬT CỨNG

Không xóa cột nào ngoài §4.3; gặp dữ liệu thật ⟹ dừng, ghi `D-n cần Owner`. Không sửa migration đã merge. Kiểm nhanh: `pnpm prisma:validate` →
`pnpm typecheck` → `pnpm lint` (tệp đã sửa) → `pnpm rules:check` → `pnpm test:gates`. Không chạy `test:integration`/Docker trên máy. Push chỉ nhánh này,
CI đầy đủ sau commit cuối, không mở PR, không push/merge `dev`/`main`. Không secret. Commit không attribution AI. Báo cáo `PROGRESS-PHA-B.md` + một dòng
`D:/FPT/FALL2026/NOTE MD/logs.txt`.
