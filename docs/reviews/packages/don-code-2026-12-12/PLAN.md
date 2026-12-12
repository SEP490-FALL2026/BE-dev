# PLAN 1.1 — Dọn code thừa, lượt 1

> Theo [SPEC 1.1](SPEC.md). Một nhánh `chore/don-code-r1` từ `origin/dev`, một người code (Neon chat thứ hai — **khác** chat đang làm Đợt 1), tuần tự.
> Mỗi task: xóa ⟹ tự đọc diff ⟹ kiểm nhanh ⟹ commit (message liệt kê thứ đã xóa) ⟹ một dòng `PROGRESS.md`.

| Task | Mã SPEC | Việc | VD |
| --- | --- | --- | --- |
| R1 | X-3 | 7 câu thông báo lỗi | VD-9 |
| R2 | X-2 | 6 hành động audit | VD-7 |
| R3 | X-1 | 15 loại thông báo | VD-8 |
| R4 | X-4, X-5 | Route duyệt điều chỉnh + nhánh 3 kiểu đã nghỉ | VD-1 → VD-3 |
| R5 | X-6 | Nợ 7 ngày của hàng hết hạn | VD-4, VD-5 |
| R6 | X-7, X-8 | `loginEmail`, `RE_EXECUTION` | VD-6 |
| R7 | X-9 | 46 export (đọc từng `TEST-ONLY`) | — |
| R7b | X-10, X-11 | 3 lớp lỗi, 2 tệp mồ côi | VD-10 |
| R8 | §6 | `openapi:export`, push, CI đầy đủ + nightly, báo cáo | — |

Trước khi merge (Owner): nếu `feat/d1-so-lieu` đã vào `dev` trước, rebase `origin/dev` rồi chạy lại `pnpm openapi:export`, commit `openapi.json`.
