# EGM đầy đủ — gói Đợt 1c 1.4 (15/12/2026)

Mode: REVIEW. Chỉ đọc. Trả lời tiếng Việt (giữ tên tệp/hàm/mã lỗi tiếng Anh).

## Tài liệu đích (gói SPEC/PLAN)

Thư mục: `D:/FPT/FALL2026/Code/BE-dev-software-license-management/docs/reviews/packages/d1c-tai-lieu-ngan-sach-2026-12-14/`
- `SPEC.md` bản 1.4 — **§10 thắng mọi chỗ khác khi khác nhau**.
- `PLAN.md` bản 1.5 — mục "Phân công 1.5" thắng cột / tên người ở trên.
- `PROMPT-1C-NEON.md`, `PROMPT-P1-BAO.md`, `PROMPT-P2-NEON.md` — prompt giao người code (Neon, Bảo là AI code theo prompt; không được tự chọn phương án).

Quyết định của Owner đã chốt (không phản biện lại nghiệp vụ đã chốt, chỉ báo nếu mâu thuẫn hoặc không làm được trên code):
`D:/FPT/FALL2026/Code/BE-dev-software-license-management/docs/reviews/coordinator/2026-12-13/DECISIONS.md` các mục D14-51 → D14-61 và D15-1 → D15-12.

## Code thật để đối chiếu

- Backend: `D:/FPT/FALL2026/Code/BE-dev-software-license-management` (nhánh `dev`, code = `origin/dev` `9eb3017de`). Đọc `AGENTS.md`, `ARCHITECTURE.md`, `docs/rules/*.md` (module-structure, api-contract, database-business, security-jobs).
- AI service (pha 2): `D:/FPT/FALL2026/Code/AI-module-SEP`.
- Đồ thị code (tùy chọn): `graphify explain|callers|callees "<symbol>" --graph D:/FPT/FALL2026/graphify-out/graph.json`.
- Lưu ý: từ lúc gói viết, `dev` có thêm Đợt 2 nhánh A (#236): xóa `InvoiceAllocationTransferService`, `BudgetsApi.transferK1AnnualAllocations`, sửa `budgets.module.ts`, `budgets.api.ts`. Nhánh B Đợt 2 (migration `…6200`, `…6300`) sẽ merge trước gói này; gói dùng migration `…7000`, `…7100`.

## Chuẩn đích (Target Standard)

1. Mỗi hành vi trong SPEC có `VD-n` (ví dụ nghiệp vụ → test) và có task trong PLAN với danh sách tệp đúng đường dẫn thật.
2. Không có chỗ để người code tự chọn ("hoặc", "tùy", "nếu cần"); chỗ chưa biết phải là mục bỏ `D-n`.
3. Tên hàm / bảng / cột / mã lỗi / route nhắc trong gói tồn tại trên code (hoặc được tạo rõ trong gói).
4. Migration SQL tay đúng quy ước (DB-15, `SET LOCAL lock_timeout`, trigger/CHECK đọc bản mới nhất), thứ tự khóa theo `docs/rules/database-business.md`, module chỉ gọi nhau qua `public/` (ADR-0019).
5. Hai làn (Neon / Bảo) không sửa chồng tệp ngoài bảng "tệp chung"; mỗi commit build được.

## Đầu ra

Danh sách phát hiện: Severity [Blocker | Major | Nit], vị trí (tệp gói + mục/dòng; tệp code + dòng nếu có), vấn đề, kịch bản sai cụ thể, đề xuất sửa. Cuối cùng: "đã đọc / chưa đọc". Không tìm thấy gì ở một mảng sau khi soát kỹ ⟹ nói rõ.
