# PLAN 1.5 — Đợt 1 `feat/d1-so-lieu` (A, B, C, E, F)

> Theo [SPEC 1.5](SPEC.md). Nhánh từ `origin/dev` **sau khi A1 merge** (D13-7). Làm tuần tự T1 → T9, một phiên Neon. Kiểm điều kiện bắt đầu theo SPEC §8. Vòng mỗi task: test `VD-n` trước
> (unit chạy thấy đỏ; http/integration viết, chạy ở CI) ⟹ code ⟹ lệnh SPEC §8 ⟹ commit (thân commit: việc + test đã sửa kỳ vọng theo SPEC) ⟹ một dòng
> `PROGRESS.md`. Tệp mới đặt theo SPEC §4.6. Xử lý lỗi theo SPEC §9.

| Task | SPEC | Việc | VD | MUT | Xong khi |
| --- | --- | --- | --- | --- | --- |
| T1 | §4.4 | E: mặc định 30 % + test khóa mặc định (`budget-cycle-reserve-share.integration-spec.ts:12,43`, `operating-parameters-http.integration-spec.ts:225-231`) + README | VD-42 → VD-44 | — | typecheck, jest các spec đổi |
| T2 | §4.3.1–4.3.5, §4.3.7 | C: `termRuleOf`, `checkNoMonths`, cờ `termUntilYearEnd` (Prisma + lưu khi gửi/nháp/nhóm), `termOf` thay `termRunOf` ở 6 nơi (giữ nhánh `expectedEndDate`), tiếp tục sử dụng, IT đánh giá; chữ vi/en, OpenAPI 6 DTO, `analysis-facts`, seed; test bị ảnh hưởng (`term-limit.spec.ts`, `pricing.policy.spec.ts`, `request-facts.service.spec.ts`, `renewal-request*.spec.ts`, integration preview) | VD-18 → VD-26b | MUT-11 (máy), 12 (CI), 13 (máy), 23 (CI) | typecheck; unit; `openapi:export` |
| T3 | §4.3.6 | Migration `prisma/migrations/20261231003000_requests_term_until_year_end/migration.sql` (cột cờ đi cùng T2 — tạo migration ở T2 cho cột, thêm phần dữ liệu ở T3 vào **cùng** tệp) | VD-27 → VD-30 | — | `prisma:validate`; `test:gates`; test migration viết xong |
| — | **Mốc CI 1** | `git push`; `gh workflow run ci.yml --ref feat/d1-so-lieu` | — | — | CI xanh hoặc SPEC §9 |
| T4 | §4.1 | A: `readSeatCommitments` + đọc tháng không khóa, `planTransferRelease`, `previewReleaseForTransfer` (thứ tự (1)→(2)), `cancelRefundOf` (dòng nhóm + `holdsMoney`, chung nghỉ việc), kiểu trả `released`, `transferImpactShape`, `moneyBack` xem trước + lịch sử + snapshot, trường cũ `deprecated`; registry `api-collection-*-mf3b.ts`; test bị ảnh hưởng (`transfer-impact`, `departure-impact`, `impact-preview` http) | VD-1 → VD-7e | MUT-1, 2, 22 (máy), 3, 4 (CI) | typecheck; unit; `openapi:export`; `test:gates` |
| T5 | §4.5 | F: bảng quy tắc + `grantStageOf` (`requests/grant-stage/`), hằng số trạng thái export từ `grant-queue.repo.ts`, test khóa đối chiếu, `grantStage` + `grantSummary` | VD-45, VD-46 | MUT-20, 21 (máy) | như T4 |
| T6 | §4.2.1–4.2.2 | B: `carriedOverRowsOf` (`requests/carried-over-rows/` + repo), hàm Cost Center 01/01 dùng chung (batch import), `pendingSpendCondition` tách từ `queryPending`, `carriedOverOf`/`pendingCarriedOver` từ cùng dòng, trường `pendingCarriedOver` | VD-8 → VD-10, VD-16 | MUT-9, 10 (CI) | typecheck; unit |
| T7 | §4.2.3–4.2.4, §5 | B: chặn `BELOW_CARRIED_OVER` (tạo, từ số liệu nền, `PUT` sửa qua `patchOf`, phiên bản điều chỉnh); route đối chiếu (`budgets/carried-over/`); mã lỗi theo quy ước budgets + OpenAPI | VD-11 → VD-17b | MUT-6, 7 (máy), 8 (CI) | typecheck; `test:gates`; `openapi:export` |
| T8 | §4.2.5 | B: màn duyệt chi nguồn chung + `ceilingWarning`, `BudgetsReadApi.cycleCeilingOf`; nâng trần vượt `LOCKED` | VD-17c, VD-17d | MUT-14 (máy), 15, 24 (CI) | typecheck; unit |
| — | **Mốc CI 2** | `git push`; `gh workflow run ci.yml --ref feat/d1-so-lieu` | — | — | CI xanh hoặc SPEC §9 |
| T9 | §7, §8 | MUT CI theo SPEC §8, `openapi:export` cuối, push, `ci.yml` + `nightly.yml -f ref=$(git rev-parse HEAD)`, `PROGRESS.md` | — | MUT CI | CI + nightly xanh trên SHA cuối; 19 MUT ghi kết quả |
