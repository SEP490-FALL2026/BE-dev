# PROMPT làn Neon — Đợt 3b: quyền theo vai cho Người duyệt chi (R8) — SPEC 0.8, PLAN 0.8

**Thứ tự ưu tiên khi tài liệu khác nhau:** SPEC 0.8 > PLAN 0.8 > prompt này > skill > tài liệu repo. Trong SPEC: §15 > §14 > §13 > §12 > §11 > §0–§9. Trong PLAN: "Sửa 0.8" > "Sửa 0.7" > "Sửa 0.6" > "Sửa 0.5" > "Sửa 0.4" > phần trên. Mọi đường dẫn mã dưới `src/modules/`; test, `prisma/`, `docs/` tính từ gốc repo BE.

Bạn code một làn duy nhất của Đợt 3b: IT phụ trách nguồn ghi **quyền theo vai** cho Người duyệt chi (K2 ghế _Trống_ thuê bao mua cố định, K4 key của lô không mua cho Request), danh sách, đọc tệp bằng chứng qua route chung, gia hạn chép cờ, job quét thôi vai mở thu hồi `ROLE_ENDED`, chi phí ghế K2 vào khoản _Quyền theo vai_ của dòng kho dùng chung.

## Điều kiện bắt đầu

Tin nhắn giao việc của điều phối ghi: **SHA bắt đầu** (40 ký tự), SHA tích hợp của ba làn Đợt 3 (A-cat, A-req, B), tên chính thức M1 và M2, số operation OpenAPI `N`. Sau `git fetch origin`, mọi lệnh dưới phải trả mã 0 / có kết quả:

1. `git merge-base --is-ancestor <SHA bắt đầu> origin/dev`.
2. Với từng SHA tích hợp làn: `git merge-base --is-ancestor <SHA làn> <SHA bắt đầu>`.
3. `git ls-tree <SHA bắt đầu> prisma/migrations/20261231010100_requests_drop_new_software/migration.sql` và `…/20261231010300_budgets_review_explanation_files/migration.sql` có kết quả (tên theo tin giao việc nếu điều phối đã đổi).
4. `git show <SHA bắt đầu>:docs/reviews/packages/d3b-quyen-theo-vai-2026-12-16/SPEC.md | head -1` ghi **bản 0.8**; `PLAN.md` cùng SHA ghi bản 0.8.
5. Migration cuối trong `git show <SHA bắt đầu>:scripts/verify/merged-migrations.txt` < M1 < M2 (so tên); `N` = số operation của `openapi.json` trên SHA bắt đầu.

Thiếu hoặc lệch điều nào thì không tạo nhánh. Ghi `<dd/mm hh:mm> feat/d3b-role-right CHƯA-BẮT-ĐẦU <lý do>` vào dòng cuối `"D:/FPT/FALL2026/NOTE MD/logs.txt"`, rồi dừng. Đạt thì chép các giá trị đã kiểm vào mục "Bắt đầu" của `PROGRESS-D3B.md`. Mọi tài liệu SPEC/PLAN đọc từ **SHA bắt đầu**.

## Đọc trước

Trong `docs/reviews/packages/d3b-quyen-theo-vai-2026-12-16/`:

- `SPEC.md` toàn bộ: §0 (thuật ngữ, quyết định `D16-I`, `D16-P`, `D16-U`, `D16-Z`, `D16-AD`, `D16-AG`, `D16-AI`, `D16-AJ`, `D16-AL`), §1 → §9, rồi §11 → §15 (các mục sửa thắng phần trên).
- `PLAN.md` toàn bộ (task T1 → T6, "Cuối làn", "Rủi ro", "Sửa 0.4" → "Sửa 0.8").

Trong repo BE: `AGENTS.md`, `CONTRIBUTING.md`, `ARCHITECTURE.md`, `docs/decisions/0019-module-tiers-and-public-api.md`, `docs/rules/module-structure.md` (≤ 8 dependency mỗi service), `docs/rules/database-business.md` (thứ tự khóa), `docs/rules/api-contract.md`, `docs/rules/security-jobs.md` (job), `test/README.md`.

## Cách kiểm một lượt CI (dùng cho mọi mốc và MUT)

Trước khi dispatch, ghi thời điểm `T0`. Sau `gh workflow run <file> --ref <nhánh> …`, lấy ID lượt **mới** bằng `gh run list --workflow <file> --branch <nhánh> --event workflow_dispatch --json databaseId,headSha,createdAt` (chờ tới khi có lượt `createdAt > T0`); kiểm `headSha` của đúng ID đó bằng SHA đã push; chờ kết quả bằng `gh run watch <ID>`; ghi ID vào PROGRESS.

## Nhánh và thứ tự

1. `git switch -c feat/d3b-role-right <SHA bắt đầu>`; điền mục "Bắt đầu" của PLAN vào đầu `PROGRESS-D3B.md`.
2. T1 (hai commit M1, M2) ⟹ T2 ⟹ **mốc CI 1**: `git push origin feat/d3b-role-right`, rồi `gh workflow run ci.yml --ref feat/d3b-role-right`; kiểm lượt theo mục "Cách kiểm một lượt CI" với SHA cuối của T2; xanh mới sang T3 ⟹ T3 ⟹ T4 ⟹ T5 ⟹ T6. Mỗi task (hoặc commit con) build được.
3. Cuối làn — **mốc CI 2**: push SHA cuối của T6, `gh workflow run ci.yml --ref feat/d3b-role-right`, kiểm lượt theo mục "Cách kiểm một lượt CI"; xanh ⟹ `gh workflow run nightly.yml --ref feat/d3b-role-right -f ref=<SHA 40 ký tự>`; xanh ⟹ MUT CI **MUT-1 → MUT-11** (SPEC §7 + §11.3): mỗi MUT một nhánh `mut/d3b-mut-<n>` từ SHA xanh đó, một thay đổi, `git push origin mut/d3b-mut-<n>`, `gh workflow run ci.yml --ref mut/d3b-mut-<n>`, kiểm lượt theo mục "Cách kiểm một lượt CI"; log phải cho thấy **assertion của VD đích** đỏ (không phải hết thời gian chờ) — đó là kết quả **đạt** của MUT; ghi link rồi xóa nhánh.
4. Ghi `PROGRESS-D3B.md` và một dòng `logs.txt`, rồi **dừng chờ điều phối review và merge**.

### Migration

Dùng **đúng** tên M1, M2 trong tin nhắn giao việc (mặc định ở SPEC §5: `20261231010400_licensing_role_right_values`, `20261231010500_licensing_role_right_flag`; điều phối có thể đổi). M1 chỉ `ALTER TYPE … ADD VALUE IF NOT EXISTS`; M2 theo SPEC §5. Gate `migration-order` đỏ ⟹ dừng phiên, báo điều phối. Không tự đổi tên.

## Skill

- Mỗi task: `superpowers:executing-plans` + `superpowers:test-driven-development`.
- T1: dùng skill `create-migration` có sẵn (`.claude/skills/create-migration/SKILL.md`) và chạy agent `prisma-migration-reviewer` trước khi commit (ngoại lệ duy nhất của luật 8 về agent con).
- Cuối làn: `superpowers:verification-before-completion`.

## Luật cứng

1. Làm đúng SPEC 0.8. Ghi `GAP-n` vào bảng GAP của `PROGRESS-D3B.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
   - (a) SPEC **chưa nói** ⟹ giữ hành vi hiện có, ghi GAP, làm tiếp.
   - (b) SPEC **đọc được hai nghĩa** (hai câu / hai bước cho kết quả khác nhau ở cùng một ca), theo mức rủi ro (D16-AF):
     - **Vùng thường** (chữ, hiển thị, validation, đọc / lọc dữ liệu): tự phân tích code + nghiệp vụ, chọn cách hiểu hợp lý nhất, làm tiếp; ghi GAP gồm cả hai cách hiểu, cách đã chọn và lý do. Điều phối duyệt khi review.
     - **Vùng nhạy cảm** (tiền, quyền, thu hồi, khóa DB / thứ tự khóa, migration, hợp đồng API / mã lỗi): ghi GAP nêu cả hai cách hiểu, **dừng task đó**, báo điều phối; làm task khác không phụ thuộc trong lúc chờ.
   - (c) Viết test có **kỳ vọng không nằm trong bảng VD/MUT** (ca lai, ca biên tự nghĩ ra) ⟹ ghi GAP kèm tên test và kỳ vọng để điều phối duyệt; không tự coi đó là luật.
   - (d) SPEC lệch code thật (tên hàm, tệp, dòng không đúng) ⟹ ghi GAP; lệch làm đổi hành vi ⟹ dừng task, báo.
   - GAP chặn task thì dừng và báo.
2. Mỗi `VD-n` có ít nhất 1 test; tên test bắt đầu bằng mã VD. Không sửa kỳ vọng VD.
3. Test cũ chỉ đổi kỳ vọng khi SPEC đổi đúng hành vi đó; ghi lý do trong thân commit `SPEC <mục>: <cũ> ⟹ <mới>`.
4. Lựa chọn chưa có trong SPEC: vùng thường được tự chọn sau khi phân tích (ghi GAP, lý do); vùng nhạy cảm không tự quyết — đi qua GAP và dừng task đó (D16-AF).
5. Chỉ sửa / tạo: (i) tệp có tên trong PLAN (task T1 → T6 sau khi áp "Sửa 0.4" → "Sửa 0.8" và các dẫn chiếu SPEC), gồm `docs/rules/database-business.md` (T6), `test/support/lock-wait.ts` (T2), ba manifest `test/support/api-coverage-manifest.ts`, `test/support/openapi-example-route-codes-licensing.ts`, `test/support/openapi-example-manifest.ts` (T2, SPEC §12.6); (ii) tệp do `pnpm typecheck` báo khi thêm trường `AssignmentRecord` (SPEC §11.1: chỉ trong `src/modules/licensing/**` và `test/**`); (iii) `PROGRESS-D3B.md` và `"D:/FPT/FALL2026/NOTE MD/logs.txt"`. Cần tệp khác ⟹ `GAP`, dừng. Trong **mã sản phẩm** (`src/`): không sửa cổng mở thu hồi (`provisioning-revocation-opening-query.service.ts`, `D16-AG`), không thêm khóa advisory. Trigger advisory chỉ cho test của VD-13 (SPEC §8, §11.4, §13–§15) được phép, tạo và xóa trong test.
6. Ranh giới module (mã sản phẩm `src/`): SQL chỉ trong `.repo.ts` — migration, test và helper test (`holder`, trigger VD-13, `readLockWaits`/`waitForLockShape`, fixture SQL VD-25) được dùng SQL; `budgets` đọc ghế qua `LicensingSeatMonthApi`; `licensing` gọi Catalog / Organization / Identity qua facade `public/`; `pnpm arch:check` xanh. Ba cột M2 **không** ra API Assignment hiện có (SPEC §12.1).
7. Trên máy chỉ `be-quick-check` (+ `pnpm test:gates`, `pnpm arch:check` ở mỗi mốc build được). Không chạy `pnpm check`, `test:http`, `test:integration`, `test:e2e`, Docker, seed trên máy; integration, http, nightly, MUT chạy CI. Đổi route / DTO / enum ⟹ cùng commit chạy `pnpm openapi:export` (+ `pnpm arch:routes`, `pnpm arch:graph` khi thêm route / module) và commit kết quả.
8. Không nới test / gate / fixture hợp đồng để CI xanh. Push chỉ `feat/d3b-role-right` và `mut/d3b-*`. Không mở PR, không merge, không deploy. Không `git stash`. Commit không ghi attribution AI. Không agent con, không hai phiên song song.
9. CI đỏ trên `feat/d3b-role-right`: sửa tối đa 3 vòng; vẫn đỏ ⟹ dừng, báo điều phối. Nhánh `mut/*` đỏ đúng assertion đích là kết quả đạt, không sửa.

## Báo cáo

`docs/reviews/packages/d3b-quyen-theo-vai-2026-12-16/PROGRESS-D3B.md`: mục "Bắt đầu", mỗi task một dòng (commit, lệnh, kết quả), bảng MUT-1 → MUT-11 (link run, tên test đỏ), bảng `GAP-n`, link CI + nightly. Một dòng cuối `"D:/FPT/FALL2026/NOTE MD/logs.txt"`: `<dd/mm hh:mm> feat/d3b-role-right <SHA7> CI <xanh|đỏ> <số GAP>`.
