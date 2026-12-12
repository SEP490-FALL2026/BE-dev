# Prompt — Neon, vòng sửa 2 nhánh budget-audit (sau review sâu 02/12)

Dán vào phiên Neon. Tiếng Việt; giữ tiếng Anh cho tên file, hàm, lệnh, mã lỗi, code. Làm tuần tự, không dừng để hỏi.

**Nhánh mới:** `fix/w8-budget-audit-dev` (= nhánh cũ `fix/w8-budget-audit` đã rebase lên `origin/dev`; nhánh cũ bỏ, không dùng nữa).

```bash
cd D:/FPT/FALL2026/Code/w8-budget-audit
git fetch origin && git switch -C fix/w8-budget-audit-dev origin/fix/w8-budget-audit-dev
```

Đọc: `docs/reviews/audits/budget-audit-2026-12-02/REVIEW-CODE-DEEP-opus.md` (review sâu, đủ file:line), SPEC/PLAN cùng thư mục, `AGENTS.md`.
Điều phối **đã sửa** I1 (sinh lại `module-graph.md`), M5 (mô tả `servicePeriodMonth`), N1 (ví dụ sàn 110/90) — commit `ee8e7e9be` trở về trước.
**Lưu ý:** lần trước báo "0 tên đỏ mới" là sai vì gate `capability-graph` đỏ che mất `arch:docs:check`. Lần này phải chạy `pnpm arch:docs:check` ở máy
trước khi push và đọc **mọi bước** của job `quality` trên CI.

## Việc (mỗi mục một commit `fix(budgets|requests): … (budget-audit R2-n)`, test đỏ trước)

| #   | Việc                                                                                                                                                                                             |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| M1  | `commitment-month-settlement.service.ts:244-249`: dòng warn khi tháng 12 năm trước chưa đủ ghi **số và id subscription còn thiếu** (S3).                                                         |
| M2  | `budget-check.repo.ts:182-191,254-279`: docblock `queryPending` ghi giả định "một lần kiểm = một dòng năm" (lần kiểm cũ trước `843cf143f` có thể 2 dòng).                                        |
| M3  | `budget-year-end.integration-spec.ts:166-194`: test T5 phải **đỏ khi bỏ fix** — đẩy bản số 1 ra sau (`UPDATE budget_versions SET expired_at = expired_at` …) hoặc thêm unit test kiểm `orderBy`. |
| M4  | `commitment.service.ts:171-194` `releaseRemainder` (Finance nhả tay) cũng nhả phần dư khi slice lệch/rỗng như T6 + spec.                                                                         |
| M7  | U5: test chứng minh "đọc cơ sở **sau** điều chỉnh" (không chỉ không deadlock); U4(a) assert `budgetYear = Y+1` sau định giá lại.                                                                 |
| N2  | spec ngày hóa đơn không cố định `2026-11-30` (dùng ngày nghiệp vụ giả `pretendBusinessToday`); thêm ca nộp lại (resubmission).                                                                   |
| N3  | http-contract: `issuedOn = 1999-12-31` ⟹ 422 `VALIDATION_ERROR` path `issuedOn`.                                                                                                                 |
| N4  | U6 dựng `issuedOn` hợp lệ theo luật mới; U7 không tự gán tháng 12.                                                                                                                               |

Không làm M6 (ghi QĐ — điều phối). Không đổi nghiệp vụ ngoài SPEC; không nới test/gate; không `skip/only`; `logger.error` không nhận Error.

## Kiểm và CI

Ở máy: `pnpm typecheck`; lint file sửa (`NODE_OPTIONS=--max-old-space-size=4096`); `pnpm arch:check`; **`pnpm arch:docs:check`**; `pnpm rules:check`;
`pnpm test:gates`; `pnpm openapi:export` + `git diff --exit-code -- openapi.json`; `pnpm jest <spec sửa>` (`CI=true --maxWorkers=2`). Không chạy
integration/Docker ở máy. Push `origin fix/w8-budget-audit-dev`; `gh workflow run ci.yml --ref fix/w8-budget-audit-dev --repo SEP490-FALL2026/BE-dev`;
yêu cầu **mọi job xanh** (kể cả `quality` chạy hết các bước). Báo cáo ghi đè `D:/FPT/FALL2026/NOTE MD/logsNeon.txt`.
