# PLAN 1.2 — Đợt 1b `feat/d1b-bm10-fb07`

> Theo [SPEC 1.2](SPEC.md). Nhánh từ `origin/dev` **sau khi Đợt 1 merge**. Tuần tự U1 → U8, một phiên. Vòng mỗi task: test `VD-n` (unit thấy đỏ; http/integration viết, chạy CI) ⟹
> code ⟹ lệnh SPEC Đợt 1 1.5 §8 ⟹ MUT "máy" của task ⟹ commit ⟹ một dòng `PROGRESS.md`. Lỗi theo SPEC Đợt 1 1.5 §9. Đặt tệp theo SPEC §8.

| Task | SPEC | Việc | VD | MUT | Xong khi |
| --- | --- | --- | --- | --- | --- |
| U1 | §3.1.1 | `src/infrastructure/spreadsheet/` (zip guard, `openWorkbook`, lỗi trung lập); data-import bọc lỗi | VD-39d | — | typecheck; `arch:check`; spec import nhân sự giữ kỳ vọng |
| U2 | §3.1.2 | `readObject` + `ObjectTooLargeError` + fake + mock `upload-inspection.spec.ts` | — | — | typecheck; spec adapter (đọc đủ, quá cỡ, không có) |
| U3 | §3.1.4–3.1.5 | `budgets/proposal/form/` đọc + kiểm; lỗi `BudgetProposalFormInvalidError` | VD-31 → VD-39g | MUT-1 → 4 (máy) | unit xanh |
| U4 | §5 | Helper `test/support/bm10-file.ts`; sửa setup test + seed theo SPEC §5 | — | — | typecheck; spec seed xanh |
| U5 | §3.1.3, §3.1.6, §3.1.8, §3.1.9, §4 | `formAttachmentId`; thứ tự nộp/nộp lại; migration `20261231004000_budgets_proposal_form_lines`; `formLines`/`formTotalMinor`/`formLineCount`; gate `api-collection`; registry; chữ | VD-36, VD-41, VD-41b | MUT-9 (CI) | typecheck; `test:gates`; `openapi:export` |
| U6 | §3.1.7 | Route `form-check` + registry | VD-40 → VD-40c | MUT-5 (CI) | như U5 |
| — | **Mốc CI 1** | `git push`; `gh workflow run ci.yml --ref feat/d1b-bm10-fb07` | — | — | CI xanh hoặc §9 |
| U7 | §3.2 | Sàn đệm ở gửi; `warnings` ở ký ban hành; mô tả cờ đỏ | VD-47 → VD-51 | MUT-6 → 8 (CI) | typecheck; `openapi:export` |
| U8 | — | MUT CI (`mut/d1b-<MUT>`), `openapi:export` cuối, push, `ci.yml` + `nightly.yml -f ref=$(git rev-parse HEAD)`, `PROGRESS.md` | — | MUT CI | CI + nightly xanh trên SHA cuối; 9 MUT ghi kết quả |
