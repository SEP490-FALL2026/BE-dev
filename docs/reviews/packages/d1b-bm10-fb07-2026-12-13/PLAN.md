# PLAN 1.0 — Đợt 1b `feat/d1b-bm10-fb07`

> Theo [SPEC 1.0](SPEC.md). Nhánh từ `origin/dev` **sau khi Đợt 1 merge**. Tuần tự U1 → U7, một phiên. Vòng mỗi task như PLAN Đợt 1 1.3.

| Task | SPEC | Việc | VD | MUT | Xong khi |
| --- | --- | --- | --- | --- | --- |
| U1 | §3.1.1 | Dời đọc `.xlsx` an toàn sang `src/infrastructure/spreadsheet/`; `data-import` gọi lại | VD-39d | — | typecheck; `arch:check`; test import nhân sự giữ kỳ vọng |
| U2 | §3.1.2 | `ObjectStoragePort.readObject` + adapter thật + adapter test | — | — | typecheck; unit adapter |
| U3 | §3.1.4–3.1.5 | Hàm đọc + kiểm BM-10 (`budgets/proposal/form/`) | VD-31 → VD-39c | MUT-1 → 4 | unit xanh |
| U4 | §3.1.3, §3.1.6, §3.1.8, §4 | `formAttachmentId`, kiểm ở nộp/nộp lại ngoài giao dịch + etag, migration `20261231004000_budgets_proposal_form_lines`, `formLines`, mã lỗi + câu + OpenAPI | VD-36, VD-41 | — | typecheck; `test:gates`; `openapi:export` |
| U5 | §3.1.7 | Route `form-check` | VD-40, VD-40b | MUT-5 | như U4 |
| — | **Mốc CI 1** | push, `ci.yml` | — | — | CI xanh hoặc §9 |
| U6 | §3.2 | Sàn đệm ở `send`, `issueCode`, `issue` + mã lỗi | VD-47 → VD-51 | MUT-6 → 8 | typecheck; `openapi:export` |
| U7 | §7 | MUT CI, `openapi:export` cuối, push, `ci.yml` + `nightly.yml -f ref=$(git rev-parse HEAD)`, `PROGRESS.md` | — | MUT CI | CI + nightly xanh trên SHA cuối |
