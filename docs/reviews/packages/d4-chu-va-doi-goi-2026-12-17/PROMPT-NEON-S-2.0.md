# PROMPT Neon — Đợt 4 làn S: đổi gói tại chỗ trong cùng kỳ thuê bao (R9) — SPEC-S 2.0.10 — 21/12/2026

**Thứ tự ưu tiên:** `SPEC-S-2.0.md` > prompt này > skill > tài liệu repo. `SPEC.md` 1.5, `PLAN.md`, `PROMPT-NEON.md` cũ và `egm/01` → `egm/29` là **lịch sử**, không dùng để code (chỉ đọc khi SPEC-S 2.0 dẫn tới để truy nguồn).

Bạn code làn S (task S1 → S4): đổi gói K2 sang dòng khác của **cùng kỳ thuê bao**. Quyền mới `N` ghi lúc mở tác vụ cấp và giữ seat đích qua cột `switch_source_assignment_id`; đổi xảy ra **lúc hoàn tất** (kết thúc `L` ở `completedOn`, hoàn cam kết gói cũ). Đây là **vùng nhạy cảm** (tiền, quyền, thu hồi, khóa DB, migration, hợp đồng lỗi).

**Chỉ bắt đầu khi điều phối báo gói seat admin (`fix/seat-admin-s`) của bạn đã merge.**

## Bắt đầu

1. `git fetch origin`. Kiểm theo SPEC-S 2.0 §12 "Bộ giao": SHA bắt đầu `8e28d5dc84ff8fbadf7216946224b2b8c3cc7b8e` là tổ tiên của `origin/dev`; các SHA tích hợp là tổ tiên của SHA bắt đầu; M1/M2 trong cây và `scripts/verify/merged-migrations.txt`; `AssignmentRecord.roleRight`, `ROLE_ENDED` trong `hasStandardDeadline`, `sharedPoolLines.roleRight` có; `openapi.json` có **511** operation. Thiếu / lệch ⟹ không tạo nhánh, ghi `<dd/mm hh:mm> feat/d4-doi-goi CHƯA-BẮT-ĐẦU <lý do>` vào dòng cuối `"D:/FPT/FALL2026/NOTE MD/logs.txt"`, dừng.
2. `git switch -c feat/d4-doi-goi 8e28d5dc84ff8fbadf7216946224b2b8c3cc7b8e`. Ghi SHA 40 ký tự và tập `(method, path, operationId)` của `openapi.json` vào `docs/reviews/packages/d4-chu-va-doi-goi-2026-12-17/PROGRESS-D4-S.md`. Không rebase giữa làn; `dev` có commit mã mới ⟹ hỏi điều phối.
3. Đọc: `SPEC-S-2.0.md` **toàn bộ**; trong repo `AGENTS.md`, `ARCHITECTURE.md`, `docs/rules/module-structure.md`, `docs/rules/database-business.md` (thứ tự khóa), `docs/rules/api-contract.md`, `src/modules/licensing/README.md`, `src/modules/requests/README.md`, `test/README.md`.

## Task

Làm đúng §11 của SPEC-S 2.0 (allowlist từng task, đường dẫn repo-relative). Tóm tắt:

- **S1** (§3, §4; VD-16, VD-36): migration viết SQL trực tiếp, **không** chạy `pnpm db:migrate:dev`; khôi phục deploy; kiểu và wire. Commit, push, CI — **mốc 1**.
- **S2** (§5.1 → §5.5, §5.7, §5.9, §6; VD-1 → VD-8, VD-5(e), VD-10 → VD-14, VD-21, VD-22 → VD-24, VD-27 → VD-29, VD-32, VD-34, VD-35, VD-37, VD-38): commit, **không** chạy CI.
- **S3** (§5.6, §5.10; VD-15, VD-25, VD-26, VD-30, VD-31, VD-33, VD-39, VD-40, VD-41, VD-42): commit, push, CI — **mốc 2 chung S2+S3**.
- **S4** (§9.1, §9.2; VD-17, VD-30(c)): commit, push, CI — **mốc cuối**; xanh ⟹ nightly `gh workflow run nightly.yml --ref feat/d4-doi-goi -f ref=<SHA 40 ký tự>`.
- **MUT** (§10): MUT-1, 2, 3, 5, 6, 8, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21 chạy **trên máy**, hoàn tác ngay; ghi SHA gốc, lệnh, tên test đầy đủ, assertion đỏ, kết quả hoàn tác. Chỉ khi máy không chạy được mới dùng nhánh `mut/d4-<n>` (+ `gh workflow run ci.yml --ref mut/d4-<n>`; ghi T0, `headSha`, run ID, job trước khi xóa nhánh).

Mỗi mốc trên máy: S1 chạy `pnpm prisma:generate` trước; `be-quick-check`; `pnpm test:integration -- <tệp test của task>` trên PostgreSQL 17 cô lập (`test/README.md`); `pnpm arch:check`; đổi DTO / mô tả / mã lỗi ⟹ cùng commit `pnpm openapi:export`; S2, S3 chạy `pnpm arch:graph` + `pnpm arch:docs:check` và cập nhật README module (SPEC §11, §12). CI: `gh workflow run ci.yml --ref feat/d4-doi-goi` (push không tự chạy CI); ghi T0 trước dispatch, lấy run ID mới theo workflow + nhánh + `workflow_dispatch`, đối chiếu `headSha` với SHA vừa push, `gh run watch <ID> --exit-status -i 30`, một run mỗi lần.

Hồi quy #282 chạy theo **tệp + tên đầy đủ** (SPEC-S 2.0 §11 "Giữ nguyên hành vi #282").

## Ghi chú điều phối

- `ProvisioningGrantCompletion`, `AccessRequestGrantGate`, `InPlaceSwitchCompletion` đều ≤ 8 dependency (`eslint.config.mjs`); không thêm dependency ngoài SPEC §5.3, §5.7.
- Thứ tự khóa đúng §7. Không thêm khóa, không đổi thứ tự. Không thêm mã lỗi ngoài §6. Chuỗi `vi`/`en` chép **nguyên văn** bảng §6.
- Đường đọc `license_assignments` theo người–kỳ / tài khoản không có trong ba nhóm của §5.6 ⟹ GAP vùng nhạy cảm, dừng task đó.
- VD-30(c) và VD-34 phải theo đúng lịch §9.2, §9.3 (barrier `holdYearStart`, kiểm `NOWAIT` lô giữ `RQ-A` / không giữ `RQ-B`, chờ theo `batchPid`, deadline 2.000 ms; assert HTTP 200 trước rồi mới tới số dư; hai pha ngày bằng spy, không dùng `pretendBusinessToday` cho VD-34).

## Skill

Mỗi task: `superpowers:executing-plans` + `superpowers:test-driven-development`. S1 thêm `.claude/skills/create-migration/SKILL.md` (chỉ làm checklist) + agent `prisma-migration-reviewer`. Cuối làn: `superpowers:verification-before-completion`.

## Luật cứng

1. Làm đúng SPEC-S 2.0. Ghi `GAP-n` vào bảng GAP của `PROGRESS-D4-S.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
5. Cần sửa tệp ngoài allowlist §11 của task ⟹ dừng task, ghi GAP, báo.
6. Không backfill. Không sửa migration đã merge. `AssignmentCarryRepo.carry` không đổi.
7. Push chỉ `feat/d4-doi-goi` (và `mut/d4-*` khi bắt buộc). Không `git stash`. Commit không attribution AI. Không sửa `.env`, lockfile, `dist/`, `src/generated/` bằng tay; `openapi.json`, `docs/generated/*` chỉ qua lệnh sinh.

## Báo cáo

`PROGRESS-D4-S.md` (mỗi task một dòng: commit, lệnh, kết quả; link CI 3 mốc + nightly; bảng MUT; bảng GAP; tập operation đầu / cuối) + một dòng `logs.txt`. Tin nhắn cuối: SHA cuối 40 ký tự, run ID CI / nightly, kết quả MUT, bảng GAP, phần **chưa kiểm**. Dừng chờ điều phối review. Không mở PR, không merge.
