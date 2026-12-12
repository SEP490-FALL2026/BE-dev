# PLAN 2.0 — Dọn code thừa (làm trước Đợt 1)

> Theo [SPEC 2.0](SPEC.md). **Pha A:** một nhánh `chore/don-code` từ `origin/dev`, một chat Neon, làm **tuần tự**. **Pha B:** nhánh `chore/don-code-drop-columns`
> từ `dev` **sau khi** pha A đã merge **và deploy lên VPS** (prompt riêng `PROMPT-NEON-PHA-B.md`). Đợt 1 (`feat/d1-so-lieu`) tách từ `dev` sau khi pha A merge.
> Mỗi task: xóa ⟹ tự đọc diff ⟹ kiểm nhanh ⟹ commit (message liệt kê thứ đã xóa) ⟹ một dòng `PROGRESS.md`.

| Task | Mã SPEC | Việc | VD |
| --- | --- | --- | --- |
| R1 | X-3 | 7 câu thông báo lỗi | VD-9 |
| R2 | X-2 | 6 hành động audit | VD-7 |
| R3 | X-1 | 15 loại thông báo | VD-8 |
| R4 | X-4, X-5 | Route duyệt điều chỉnh + nhánh 3 kiểu đã nghỉ | VD-1 → VD-3 |
| R5 | X-6 | Nợ 7 ngày của hàng hết hạn | VD-4, VD-5 |
| R6 | X-7, X-8 | `loginEmail`, `RE_EXECUTION` | VD-6 |
| R7 | X-10, X-11, X-13 | 4 lớp lỗi, 2 tệp mồ côi | VD-10 |
| R8 | X-14 | 4 tham số vận hành | VD-14 |
| R9 | X-9 | 65 export (đọc từng `TEST-ONLY`) | — |
| R10 | X-12, X-16 | Trạng thái ma + migration giá trị enum (§4.2) | VD-13, VD-11 |
| R11 | X-15 | 5 migration xóa 14 bảng (§4.1) | VD-12, VD-11 |
| R12 | X-17 pha A | `@ignore` các cột chết (§4.3) | VD-15 |
| R13 | §6 | `openapi:export`, push, CI đầy đủ + nightly, báo cáo | — |

Pha B (sau deploy pha A): B1 migration `…_drop_dead_columns` + bỏ field + kiểu `PaymentFrequency` (VD-16, VD-11); B2 CI, báo cáo.
