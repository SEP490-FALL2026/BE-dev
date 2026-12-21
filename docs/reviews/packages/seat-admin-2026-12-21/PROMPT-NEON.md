# PROMPT Neon — Seat admin workspace, phương án S (backlog 129) — SPEC 1.3 — 21/12/2026

**Ưu tiên:** SPEC **1.3** (`docs/reviews/packages/seat-admin-2026-12-21/SPEC.md` — kiểm dòng tiêu đề ghi `1.3`; `SPEC-0.1-A1.md` là bản cũ, bỏ qua) > prompt này > skill > tài liệu repo.

Gói nhỏ: (T1) không mở hồ sơ `MEMBER` cho admin workspace đã khai **còn làm việc** chỉ có tên trong danh sách thành viên (SPEC §2–§3); (T2) seed: chỉ đổi ca demo `NV-ITA2` sang nhân viên thường (SPEC §4.1–§4.2; phần trưởng phòng IT + Request admin hoãn, §4.3 — không làm). Không migration, không route mới, không đổi `openapi.json`.

## Bắt đầu

`git fetch origin`; tạo `fix/seat-admin-s` từ `origin/dev` mới nhất (ghi SHA 40 ký tự vào PROGRESS). Đọc SPEC/PROMPT **trên `origin/dev`** (sau khi PR tài liệu chứa gói này merge) — kiểm tiêu đề SPEC ghi `1.3`. Log máy: `%TEMP%/seat-admin-s/` (ghi đường dẫn vào PROGRESS). Đọc: SPEC toàn bộ; `AGENTS.md`, `ARCHITECTURE.md`, `docs/rules/module-structure.md`, `src/modules/usage/README.md`, `src/modules/catalog/README.md`, `docs/guides/seed.md`, `src/cli/seed/fixture/shared-demo-v5/README.md`.

## Task

- **T1 (TDD)** — được sửa: `src/modules/catalog/plan/plan-usage.repo.ts`, `src/modules/catalog/plan/plan-usage.repo.spec.ts`, `src/modules/catalog/plan/plan-facts.service.ts` (+ spec nếu có), `src/modules/catalog/public/catalog.api.ts`, `src/modules/usage/vendor-import/confirmation/vendor-import-people.policy.ts`, `vendor-import-people.policy.spec.ts`, `vendor-import-people.service.ts`, `test/integration/usage/vendor-import-confirm.integration-spec.ts` hoặc tệp mới `test/integration/usage/vendor-import-declared-admin.integration-spec.ts` (VD-1 → VD-6; VD-5 repo trên DB thật), `src/modules/catalog/README.md`, `src/modules/usage/README.md`. `pnpm arch:docs:check` báo drift ⟹ được sinh lại `docs/generated/*` (commit riêng). VD-1, VD-3 viết test đỏ trước.
- **T2** — được sửa: `src/cli/seed/fixture/shared-demo-v5/usage.ts`, `README.md`, `DEMO-DATA-MAP.md` (cùng thư mục), `src/cli/seed/fixture/shared-demo-v5-usage.spec.ts`, `src/cli/seed/fixture/shared-demo-v5-chatgpt.spec.ts`, `test/integration/installation/seed-rerun.integration-spec.ts`, `test/support/seed-demo-v5-states.ts`. Chạy `seed:reset` cục bộ rồi `--continue` trên cùng DB (VD-7: exit `2`), ghi kết quả.
- Cần tệp khác ⟹ GAP, dừng task đó.

## Kiểm

`be-quick-check`, `pnpm test:gates`, `pnpm arch:check`, unit hai module, integration VD-1 → VD-7 trên PostgreSQL 17 cô lập (`test/README.md`); đủ bảng MUT (chạy máy, hoàn tác ngay, ghi lệnh + assertion đỏ); push; CI `gh workflow run ci.yml --ref fix/seat-admin-s` (push nhánh không tự chạy CI), rồi nightly `gh workflow run nightly.yml --ref fix/seat-admin-s -f ref=<SHA 40 ký tự>`; đối chiếu `headSha` của từng run với SHA cuối. Ghi `docs/reviews/packages/seat-admin-2026-12-21/PROGRESS-SEAT-ADMIN.md` (SHA, lệnh, kết quả, MUT, run ID, **bảng GAP**) và một dòng `NOTE MD/logs.txt`. Không mở PR, không merge. Dừng chờ review.

## Skill

`superpowers:executing-plans` + `superpowers:test-driven-development` mỗi task; cuối `superpowers:verification-before-completion`.

## Luật cứng

1. Làm đúng SPEC 1.3. Ghi `GAP-n` vào bảng GAP của `PROGRESS-SEAT-ADMIN.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
