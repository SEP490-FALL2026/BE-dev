# PROMPT làn Bảo — Đợt 4: làn T (chữ phía BE, R1–R5) — SPEC 1.4, PLAN 1.4

**Thứ tự ưu tiên khi tài liệu khác nhau:** SPEC 1.4 > PLAN 1.4 > prompt này > skill > tài liệu repo. Trong SPEC: §23 > §22 > §21 > §20 > §19 > §18 > §17 > §16 > §15 > §0–§14 (mục số lớn thắng). Readiness: SPEC `egm/20-readiness-0.9-codex.md`; prompt `egm/21`–`egm/24` (đã sửa ở SPEC §20–§21 và prompt này).

Bạn code **làn T** (task T1 → T5): đổi chữ hiển thị phía BE — nhãn audit (R1), chữ dịch máy và "seat" (R2), nhãn và mô tả tham số vận hành (R3), mô tả OpenAPI (R4), khoảng ngày tối đa 1 năm theo lịch (R5). Neon làm làn S (đổi gói tại chỗ) sau; **làn T merge trước làn S**.

## Điều kiện bắt đầu

Điều phối giao `<SHA_T>` (40 ký tự) và `<N_OPENAPI>` **sau khi Đợt 3b tích hợp đủ** (P1, hai nhánh P2, PR sổ M1/M2) — `D18-AI`, chạy song song gói sửa AI. Sau `git fetch origin` kiểm: `<SHA_T>` là tổ tiên của `origin/dev`; `prisma/migrations/20261231010400_licensing_role_right_values/` và `…010500_licensing_role_right_flag/` có trong cây và hai dòng trong `scripts/verify/merged-migrations.txt`; số operation dưới `paths` của `openapi.json` = `<N_OPENAPI>`; tham số có đúng 33 khóa (SPEC §22.1). Thiếu / lệch ⟹ không tạo nhánh, ghi `<dd/mm hh:mm> feat/d4-chu CHƯA-BẮT-ĐẦU <lý do>` vào dòng cuối `"D:/FPT/FALL2026/NOTE MD/logs.txt"`, dừng.

## Đọc trước

- **SPEC §23 (Sửa 1.4) rồi §22 (Sửa 1.3) trước tiên**; PLAN "Sửa 1.4", "Sửa 1.3". Hai báo cáo `egm/25`, `egm/26`, `egm/27` chỉ là bằng chứng đối chiếu: làm đúng chỉ dẫn nêu đích danh trong §22–§23 (SPEC §23.10).

Trong `docs/reviews/packages/d4-chu-va-doi-goi-2026-12-17/`:

- `SPEC.md`: §0, §1, §2.1, §3 (toàn bộ), §7 (VD-18 → VD-21), §9 (MUT-10, MUT-11), §10, và mọi mục §15–§19 nhắc tới R1–R5 / T1–T5 / VD-18 → VD-21.
- `PLAN.md`: phần đầu, "Bắt đầu", "Làn T", "Rủi ro".

Trong repo BE: `AGENTS.md`, `CONTRIBUTING.md`, `ARCHITECTURE.md`, `docs/rules/module-structure.md`, `docs/rules/api-contract.md`.

## Nhánh và thứ tự

1. `git switch -c feat/d4-chu <SHA bắt đầu>`.
2. Mỗi task một commit (T1 → T5), chỉ sửa tệp ở cột "Tệp được sửa" / "Test được sửa / thêm" của task đó (PLAN "Làn T").
3. Đổi DTO / mô tả ⟹ cùng commit `pnpm openapi:export`. Trên máy `be-quick-check` + `pnpm test:integration -- <spec của task>` trên PostgreSQL 17 cô lập theo `test/README.md` (`D18-AL`).
4. Sau T5: push, `gh workflow run ci.yml --ref feat/d4-chu`; xanh ⟹ nightly trên SHA cuối (`gh workflow run nightly.yml --ref feat/d4-chu -f ref=<SHA 40 ký tự>`).
5. MUT-10, MUT-11 (SPEC §9) trên `mut/d4-10`, `mut/d4-11` từ SHA xanh cuối; sau push mỗi nhánh chạy `gh workflow run ci.yml --ref mut/d4-<n>` (push không tự chạy CI — SPEC §20.3). Chỉ ghi nhận khi đỏ đúng assertion VD đích: MUT-10 ⟹ VD-18 (b), (g) (`ok: true`); MUT-11 ⟹ VD-18 (d) (`RANGE_TOO_LONG`). Ghi link job đỏ và tên test đỏ, rồi xóa nhánh.
6. Ghi `PROGRESS-D4-T.md` trong gói (mỗi task một dòng: commit, lệnh, kết quả; link CI / nightly / MUT; bảng `GAP-n`) và một dòng cuối `logs.txt`, rồi **dừng chờ điều phối review và merge**. Không mở PR, không merge.

## Ghi chú điều phối (kiểm trên SHA bắt đầu)

- **T3 — số khóa tham số (SPEC §20.1):** tập khóa = tập khóa trên SHA bắt đầu (34 khi 1c pha 2 đã merge); `CEILING_AI_TRUSTED` **giữ nguyên** nhãn và mô tả. Khóa chưa được §3.3 (kể cả câu "giữ nguyên" cho `AI_ENABLED`, `AI_PROVIDER_MODE`, 3 khóa `AI_SWITCHES`) hoặc §20.1 quy định ⟹ GAP (d), giữ nguyên khóa đó, làm tiếp.
- **T4 — tệp test VD-21 (SPEC §20.2):** tạo `test/http/platform/openapi-descriptions-d4.http-spec.ts`.
- **T3 — `REVOCATION_DUE_WORKING_DAYS`:** áp câu điều kiện ở §3.3 theo `hasStandardDeadline` trên SHA bắt đầu.
- Số dòng trong SPEC chỉ để tra trên `ff441d1aa`; khớp theo tệp + chuỗi / tên hàm bằng `git grep` trên SHA bắt đầu. Lệch ⟹ GAP (d).

## Kiểm CI và MUT (SPEC §22.9, §23.7, §23.8)

Ghi T0 trước dispatch; lấy run ID mới theo workflow, nhánh, `workflow_dispatch`; đối chiếu `headSha` với SHA vừa push; `gh run watch <ID> --exit-status -i 30`, **một run mỗi lần**. Nightly `-f ref=<SHA 40 ký tự>`. MUT chỉ đạt khi đỏ đúng assertion đích (bảng tiền tố `egm/26` #13) sau khi fixture / barrier hợp lệ; integration ưu tiên chạy máy, hoàn tác ngay. Ghi SHA, run ID, link job, tên test vào `PROGRESS-D4-T.md` trước khi xóa nhánh MUT.

## Skill

- Mỗi task: `superpowers:executing-plans` + `superpowers:test-driven-development`.
- Cuối làn: `superpowers:verification-before-completion`.

## Luật cứng

1. Làm đúng SPEC 1.4 (Đợt 4, làn T). Ghi `GAP-n` vào bảng GAP của `PROGRESS-D4-T.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
5. **Luật của PLAN này:** cần sửa tệp ngoài cột "Tệp được sửa" / "Test được sửa / thêm" của task ⟹ dừng task, ghi GAP, báo.
6. Làn T **không** migration, **không** đụng `src/modules/licensing/`. Chuỗi mô tả / nhãn trong bảng SPEC chép **nguyên văn**; sau khi sửa mọi nhãn tham số vẫn khác nhau.
7. R5 (T5) là validation ngày: chỉ đổi đúng luật "tối đa 1 năm theo lịch" ở §3.5 và VD-18, VD-19; hai kỳ vọng `2025-11-15 → 2026-11-15` sửa với thân commit `SPEC §3.5: 366 ngày ⟹ 1 năm theo lịch`.
8. Push chỉ `feat/d4-chu` và `mut/d4-*`. Không `git stash`, không rebase khi chưa được điều phối báo. Commit không attribution AI. Không sửa `.env`, lockfile, `dist/`, `generated/` (trừ `openapi.json` qua `pnpm openapi:export` và `docs/generated/*` qua lệnh sinh).

## Báo cáo

`PROGRESS-D4-T.md` + một dòng `logs.txt`; trong tin nhắn cuối nêu SHA cuối 40 ký tự, run CI / nightly / MUT, bảng GAP, phần **chưa kiểm**.
