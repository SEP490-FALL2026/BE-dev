# PROMPT làn Neon — Đợt 4: làn S (đổi gói tại chỗ trong cùng thuê bao, R9) — SPEC 1.5, PLAN 1.4

> **21/12/2026 — prompt này hết hiệu lực; dùng `PROMPT-NEON-S-2.0.md`.**


> **Giao 21/12/2026 (SPEC §24 — đọc TRƯỚC mọi mục khác):** `<SHA_S>` = `8e28d5dc84ff8fbadf7216946224b2b8c3cc7b8e`, `<N_OPENAPI>` = 511 (so **tập** operation), `<MIGRATION_D4>` = `20261231010600_licensing_in_place_plan_switch`, `<SHA_T>` = `ae8d5b0cd`. Ưu tiên: **§24 > §23 > §22 > …**. Allowlist dùng **§24.6** (một bản duy nhất); roster MUT dùng **§24.10**; MUT integration chạy máy, không push nhánh `mut/` (trừ khi máy không chạy được). Bước 5 và bước 7 dưới đây được §24.10 / §24.1 thay.

**Thứ tự ưu tiên khi tài liệu khác nhau:** SPEC 1.5 > PLAN 1.4 > prompt này > skill > tài liệu repo. Trong SPEC: §24 > §23 > §22 > §21 > §20 > §19 > §18 > §17 > §16 > §15 > §0–§14 (mục số lớn thắng mục số nhỏ; một câu ở §15–§19 thay câu tương ứng ở §0–§14). Readiness: SPEC `egm/20-readiness-0.9-codex.md`; prompt `egm/21`–`egm/24` (đã sửa ở SPEC §20–§21 và prompt này).

Bạn code **làn S** (task S1 → S4): đổi gói K2 sang một dòng khác của **cùng kỳ thuê bao** — quyền mới `N` ghi lúc mở tác vụ cấp, giữ seat đích qua cột `switch_source_assignment_id`, đổi xảy ra **lúc hoàn tất** (kết thúc `L` ở `completedOn`, hoàn cam kết gói cũ). Đây là **vùng nhạy cảm** (tiền, quyền, thu hồi, khóa DB, migration, hợp đồng lỗi). Làn T (Bảo) merge trước; làn S rebase lên `dev` sau khi T merge và sinh lại `openapi.json`.

## Điều kiện bắt đầu

Điều phối giao `<SHA_S>` (40 ký tự), `<N_OPENAPI>`, `<MIGRATION_D4>` **sau khi Đợt 3b tích hợp đủ và làn T đã merge**, khi bạn xong phần code Gói 2 sửa AI (`D18-AI`; Gói 2 vẫn ưu tiên). Sau `git fetch origin` kiểm trên `<SHA_S>` (SPEC §22.9, §23.7, §23.8): M1/M2 của 3b trong cây và sổ; `AssignmentRecord.roleRight` được map; `hasStandardDeadline` nhận `ROLE_ENDED`; DTO có `sharedPoolLines.roleRight`; `<MIGRATION_D4>` xếp sau migration cuối của sổ; số operation = `<N_OPENAPI>`. Thiếu / lệch ⟹ không tạo nhánh, ghi `<dd/mm hh:mm> feat/d4-doi-goi CHƯA-BẮT-ĐẦU <lý do>` vào dòng cuối `"D:/FPT/FALL2026/NOTE MD/logs.txt"`, dừng. Bước "rebase sau khi T merge" trong prompt này bỏ (bắt đầu sau T).

## Đọc trước

- **SPEC §23 (Sửa 1.4) rồi §22 (Sửa 1.3) trước tiên**; PLAN "Sửa 1.4", "Sửa 1.3". Hai báo cáo `egm/25`, `egm/26`, `egm/27` chỉ là bằng chứng đối chiếu: làm đúng chỉ dẫn nêu đích danh trong §22–§23 (SPEC §23.10).

Trong `docs/reviews/packages/d4-chu-va-doi-goi-2026-12-17/`:

- `SPEC.md`: **toàn bộ** trừ §3 (làn T). Đọc §15 → §19 **trước** khi code từng task, vì chúng thay câu ở §4–§9.
- `PLAN.md`: toàn bộ (đặc biệt "Làn S", mốc CI, allowlist từng task).
- `egm/20-readiness-0.9-codex.md`.

Trong repo BE: `AGENTS.md`, `CONTRIBUTING.md`, `ARCHITECTURE.md`, `docs/rules/module-structure.md`, `docs/rules/database-business.md` (thứ tự khóa), `docs/rules/api-contract.md`, `docs/rules/security-jobs.md`, `src/modules/licensing/README.md`.

## Nhánh và thứ tự

1. `git switch -c feat/d4-doi-goi <SHA bắt đầu>`.
2. **S1** (migration + cột + wire): commit, push, CI (`gh workflow run ci.yml --ref feat/d4-doi-goi`) — mốc 1.
3. **S2** rồi **S3**: commit từng task, **không chạy CI giữa S2 và S3**; sau S3 push, CI — mốc 2 chung (SPEC §15.2).
4. **S4** (test race 2 connection): commit, push, CI — mốc cuối; xanh ⟹ nightly trên SHA cuối (`gh workflow run nightly.yml --ref feat/d4-doi-goi -f ref=<SHA 40 ký tự>`).
5. MUT-1, 2, 3, 5, 6, 8, 12, 13 (bảng SPEC §9) và **MUT-14, MUT-15, MUT-16** (MUT-16 ở §21.5; MUT-14, 15 thêm ở §15.11 / §16.3 / §16.7 / §18.4 — MUT-14 bắt VD-17 (c) lượt 2, MUT-15 bắt VD-28) — đúng danh sách PLAN "Làn S"; MUT-10, 11 thuộc làn T — trên `mut/d4-<n>` từ SHA xanh cuối; sau push mỗi nhánh chạy `gh workflow run ci.yml --ref mut/d4-<n>` (push không tự chạy CI — SPEC §20.3); chỉ ghi nhận khi đỏ đúng assertion VD đích; ghi link job đỏ và **tên test đỏ** (phải là VD đích ở cột "VD phải đỏ"), rồi xóa nhánh.
6. Ghi `PROGRESS-D4-S.md` trong gói (mỗi task một dòng: commit, lệnh, kết quả; link CI / nightly / MUT; bảng `GAP-n`) và một dòng cuối `logs.txt`, rồi **dừng chờ điều phối review và merge**. Không mở PR, không merge.
7. (Bỏ theo SPEC §22.9: làn S bắt đầu sau khi T đã merge nên không rebase theo T. `dev` đổi trong lúc làm ⟹ hỏi điều phối trước khi rebase.)

Đổi DTO / mô tả / mã lỗi ⟹ cùng commit `pnpm openapi:export`; đổi route → controller → service ⟹ `pnpm arch:routes` và `docs/generated/routes.md`. Trên máy `be-quick-check` + `pnpm test:integration -- <spec của task>` trên PostgreSQL 17 cô lập theo `test/README.md` (`D18-AL`).

### Migration (S1)

- Dùng **đúng tên** điều phối ghi ở PLAN "Bắt đầu". Một migration, một giao dịch, `SET LOCAL lock_timeout = '5s'` (SPEC §6).
- `license_assignment_reject_change()` và hai EXCLUDE: chép **định nghĩa mới nhất trên SHA bắt đầu** (sau Đợt 3b), chỉ đổi đúng chỗ SPEC §6 nói. Mô tả PROGRESS có diff định nghĩa hàm và hai EXCLUDE cũ / mới.
- Skill `.claude/skills/create-migration/SKILL.md` + agent `prisma-migration-reviewer`. Gate `migration-order` đỏ ⟹ dừng, báo; không tự đổi tên.

## Ghi chú điều phối (kiểm trên SHA bắt đầu)

- Số dòng trong SPEC chỉ để tra trên `ff441d1aa`; khớp theo tệp + chuỗi / tên hàm bằng `git grep` trên SHA bắt đầu. Đợt 3 / 3b có thể đổi `provisioning-grant-writer`, guard bất biến, helper chờ khóa, `hasStandardDeadline` — lệch làm đổi hành vi ⟹ GAP (d), dừng task đó.
- `ProvisioningGrantCompletion` giữ 8 dependency (`eslint.config.mjs`): `InPlaceSwitchCompletion` thay `OrganizationReadApi` (SPEC §15.3, §17.2).
- **S3 — bảng đường đọc đầy đủ = §4.7 + §20.4 + §21** (Loại / Giữ / không áp dụng). SPEC §4.7: thấy **bất kỳ** đường đọc nào khác ngoài ba bảng đó lọc `license_assignments` theo người–kỳ hoặc tài khoản trên SHA bắt đầu ⟹ GAP vùng nhạy cảm, dừng task đó (không cần chứng minh nó thấy `N`).

## Kiểm CI và MUT (SPEC §22.9, §23.7, §23.8)

Ghi T0 trước dispatch; lấy run ID mới theo workflow, nhánh, `workflow_dispatch`; đối chiếu `headSha` với SHA vừa push; `gh run watch <ID> --exit-status -i 30`, **một run mỗi lần**. Nightly `-f ref=<SHA 40 ký tự>`. MUT chỉ đạt khi đỏ đúng assertion đích (bảng tiền tố `egm/26` #13) sau khi fixture / barrier hợp lệ; integration ưu tiên chạy máy, hoàn tác ngay. Ghi SHA, run ID, link job, tên test vào `PROGRESS-D4-S.md` trước khi xóa nhánh MUT.

## Skill

- Mỗi task: `superpowers:executing-plans` + `superpowers:test-driven-development`.
- S1: thêm `create-migration` + `prisma-migration-reviewer`.
- Cuối làn: `superpowers:verification-before-completion`.

## Luật cứng

1. Làm đúng SPEC 1.4 (Đợt 4, làn S). Ghi `GAP-n` vào bảng GAP của `PROGRESS-D4-S.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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

Test cũ đã biết phải đổi (SPEC §10): AC-11 `plan-switch-provisioning.integration-spec.ts` (409 ⟹ 201 theo VD-1) và `provisioning-switch-same-sub.service.spec.ts` (thêm `reason`) — sửa **cùng mốc CI** S2/S3.

5. **Luật của PLAN này:** cần sửa tệp ngoài cột "Tệp được sửa" / "Test" của task ⟹ dừng task, ghi GAP, báo.
6. Thứ tự khóa đúng SPEC §8.1 (đã sửa ở §16.5); thứ tự ghi lúc mở theo §16.1, §16.9, §17.1; không thêm khóa, không đổi thứ tự. Mã lỗi, `details.reason`, HTTP status đúng bảng §5 (+ §18.1, §19.3), gồm `SWITCH_SOURCE_BUSY`, `SWITCH_SOURCE_CHANGED`; không tạo mã ngoài bảng §5.
7. Không backfill. Không sửa migration đã merge. `AssignmentCarryRepo.carry` không đổi (hàng chép có cột `NULL`).
8. Push chỉ `feat/d4-doi-goi` và `mut/d4-*`. Không `git stash`. Commit không attribution AI. Không sửa `.env`, lockfile, `dist/`, `src/generated/` tay (dùng `prisma generate`), `openapi.json` / `docs/generated/*` chỉ qua lệnh sinh.

## Báo cáo

`PROGRESS-D4-S.md` + một dòng `logs.txt`; trong tin nhắn cuối nêu SHA cuối 40 ký tự, run CI (3 mốc) / nightly / MUT, bảng GAP, phần **chưa kiểm**.
