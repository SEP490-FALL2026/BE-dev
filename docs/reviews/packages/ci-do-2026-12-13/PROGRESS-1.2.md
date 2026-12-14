# PROGRESS 1.2 — `fix/pdf-text-stream-end` (`ci-do-1.2`)

- **Nhánh:** `fix/pdf-text-stream-end` (tách từ `origin/dev` `5f995f783`)
- **Phạm vi sửa code:** `src/cli/seed/steps/pdf-builders.ts`, `src/cli/seed/steps/pdf-builders.spec.ts`
- **Commit code:** `1cc66d043d5b3b39e0a83ad53abc42ed65bc5471` (`fix(seed): slice PDF stream bytes by direct /Length in extractPdfText`)
- **Số mục bỏ (`D-n`):** `0`

## Bảng thực hiện

| Bước | Việc | Lệnh kiểm | Kết quả |
| --- | --- | --- | --- |
| V1 (TDD) | Thêm `it.each` 3 tổ hợp luồng kết thúc bằng `\r` (`2026-12-01 W9-INV-FIGMA-202609`, `2026-12-10 W9-INV-FIGMA-202609`, `2026-12-26 W9-INV-GITHUB-202609`) vào `pdf-builders.spec.ts` | `pnpm exec jest src/cli/seed/steps/pdf-builders.spec.ts` | **RED** (3/3 ca mới trả chuỗi rỗng `""`) |
| V2 | Sửa `extractPdfText` trong `pdf-builders.ts` dùng `readPdfStreams`: cắt luồng theo `/Length <n>` trực tiếp sau `stream\r?\n` (fallback `endstream` khi không có `/Length` trực tiếp); giữ nguyên `decodePdfStream`, `parseToUnicodeCMap`, `extractTextOperators`, `render`, `invoicePdf` | `pnpm exec jest src/cli/seed/steps/pdf-builders.spec.ts` | **PASS** (5/5) |
| V3 | Kiểm trên máy đầy đủ theo prompt | `pnpm typecheck`; `pnpm exec eslint src/cli/seed/steps/pdf-builders.ts src/cli/seed/steps/pdf-builders.spec.ts`; `pnpm exec jest src/cli/seed/steps/pdf-builders.spec.ts`; `pnpm arch:check`; `pnpm rules:check`; `pnpm test:gates` | **PASS** 6/6 (`pdf-builders.spec.ts` 5/5; `test:gates` 19/19 suites, 375/375 tests) |
| V4 | Push nhánh và chạy `ci.yml` + `nightly.yml` trên SHA `1cc66d043d5b3b39e0a83ad53abc42ed65bc5471` | `gh workflow run ci.yml --ref fix/pdf-text-stream-end`; `gh workflow run nightly.yml --ref fix/pdf-text-stream-end -f ref=1cc66d043d5b3b39e0a83ad53abc42ed65bc5471` | **CI xanh 8/8** + **Nightly xanh 6/6** |

## Kết quả CI & Nightly (SHA `1cc66d043d5b3b39e0a83ad53abc42ed65bc5471`)

| Workflow | Kết luận | Link | Chi tiết |
| --- | --- | --- | --- |
| **Backend CI** | **Xanh (8/8)** | https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49180910292 | `select`, `quality`, `http-contract`, `e2e-smoke`, `integration-inband`, `integration (1)`, `integration (2)` (gồm `seed-rerun` VD-4/VD-5), `integration (3)` đều `success`; `Deploy to VPS` `skipped`. |
| **Backend nightly** | **Xanh (6/6)** | https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49180913703 | `flows`, `mutation`, `integration-inband`, `integration (1)`, `integration (2)`, `integration (3)` đều `success`. |

## Mục bỏ (`D-n`)

Không có (`0 D-n`).
