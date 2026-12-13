# PLAN 1.3 — Đợt 1 `feat/d1-so-lieu` (A, B, C, E, F)

> Theo [SPEC 1.3](SPEC.md). Nhánh từ `origin/dev` **sau khi A1 merge** (D13-7). Làm tuần tự T1 → T9, một phiên Neon. Vòng mỗi task: test `VD-n` trước
> (unit chạy thấy đỏ; http/integration viết, chạy ở CI) ⟹ code ⟹ lệnh SPEC §8 ⟹ commit (thân commit: việc + test đã sửa kỳ vọng theo SPEC) ⟹ một dòng
> `PROGRESS.md`. Tệp mới đặt theo SPEC §4.6. Xử lý lỗi theo SPEC §9.

| Task | SPEC | Việc | VD | MUT | Xong khi |
| --- | --- | --- | --- | --- | --- |
| T1 | §4.4 | E: mặc định 30 % + 5 tệp test + README | VD-42 → VD-44 | — | typecheck, jest các spec đổi |
| T2 | §4.3.1–4.3.4, §4.3.6 | C: `termRuleOf`, `checkNoMonths`, `defaultTermOf`, lưu `expected_end_date`; 6 nơi `termRunOf` nhận `cutOn`; tiếp tục sử dụng (`renewal-request.dto.ts`, `.policy.ts`, `-writer.service.ts`); chữ vi/en, OpenAPI, `analysis-facts`, mẫu BM-10, seed | VD-18 → VD-26b | MUT-11, 12, 13 | typecheck; unit xanh; `openapi:export` |
| T3 | §4.3.5 | Migration `20261231003000_requests_term_no_long_term` + lệnh CLI `requests:reprice-term-cut` | VD-27 → VD-30 | — | `prisma:validate`; test migration viết xong |
| — | **Mốc CI 1** | push, `ci.yml` | — | — | CI xanh hoặc SPEC §9 |
| T4 | §4.1 | A: `readSeatCommitments`, `capReleaseToRemaining`, `previewReleaseForTransfer`, `cancelRefundOf` (gồm dòng nhóm), `released`, `transferImpactShape`, `moneyBack` xem trước + lịch sử + snapshot, trường cũ `deprecated`; registry `api-collection-*-mf3b.ts` | VD-1 → VD-7c | MUT-1 → MUT-4 | typecheck; unit; `openapi:export`; `test:gates` |
| T5 | §4.5 | F: `grantStageOf` (thư mục `requests/grant-stage/`), `GrantQueueRepo` dùng chung, `grantStage` + `grantSummary` | VD-45, VD-46 | MUT-20, 21 | như T4 |
| T6 | §4.2.1–4.2.2 | B: `carriedOverRowsOf` (thư mục `requests/carried-over-rows/`), hàm Cost Center 01/01 dùng chung, `carriedOverOf`/`pendingCarriedOver` từ cùng dòng, trường `pendingCarriedOver` | VD-8 → VD-10, VD-16 | MUT-9, 10 | typecheck; unit |
| T7 | §4.2.3–4.2.4, §5 | B: chặn `BELOW_CARRIED_OVER` ở 4 nơi ghi (gồm phiên bản điều chỉnh); route đối chiếu (thư mục `budgets/carried-over/`); mã lỗi + câu vi/en + OpenAPI | VD-11 → VD-17b | MUT-6, 7, 8 | typecheck; `test:gates`; `openapi:export` |
| T8 | §4.2.5 | B: `ceilingWarning` ở `nextYearBudgetOf`; nâng trần sau hạn có lý do + audit | VD-17c, VD-17d | MUT-14, 15 | typecheck; unit |
| — | **Mốc CI 2** | push, `ci.yml` | — | — | CI xanh hoặc SPEC §9 |
| T9 | §7, §8 | MUT "CI" (nhánh tạm), `openapi:export` cuối, push, `ci.yml` + `nightly.yml -f ref=$(git rev-parse HEAD)`, `PROGRESS.md` | — | MUT CI | CI + nightly xanh trên SHA cuối; 16 MUT ghi kết quả |
