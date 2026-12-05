# Overnight Decisions — `feat/tv-all`

| ID | Mốc | Quyết định | Lý do / Bằng chứng |
| --- | --- | --- | --- |
| D-1 | TV-S merge (`5fded9d1f`) | TV-S nới gate `module-layout` cho tên `<lệnh>-graph.module.ts` + sửa `module-structure.md` — thay đổi luật gate có chủ ý (không đổi gì thêm). | Theo `PROMPT-NEON-TV-ALL.md` Bước 5 dòng 70. |
| D-2 | Step 4 merge `origin/dev` (`1d051faa5`) | Gộp nguyên vẹn 2 test trong `notification-text.tv-control.spec.ts` vào `notification-text.ops.spec.ts` (xóa file thừa, giữ đủ 100% ca test) để `modules/notifications/inbox/notification-text` không vượt giới hạn 25 file của `module-layout.gate-spec.ts` khi gộp cả PR #170 (`notification-text.invoice-task.spec.ts`) và TV-B (`notification-text.tv-control.spec.ts`). | `test/gates/module-layout.gate-spec.ts` báo 26/25 files sau merge. |
