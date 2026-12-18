# Làn AI đợt 8 — việc sửa sau Opus review vòng 2 (02/12/2026)

Nhánh `feat/w8-ai` (HEAD `2dea6f6a`). Báo cáo: `NOTE MD/review-w8-ai-opus-r2.md`. F2, F3, F4, F5, F7, F9, F10, F11, F12 **đạt**. F1 mới hết một phần.

## Bắt buộc (nhỏ, cùng file `analysis-term.policy.ts` trừ R2-4/R2-5)

| #    | Lỗi (probe thật trên code nhánh)                                                                                                                                                                                      | Sửa                                                                                                                                                                                  |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R2-1 | Ngày không có chữ "ngày" vẫn đọc thành thời lượng: "Bắt đầu **từ 1 tháng 3**" (12) ⟹ `CONTRADICTS` "1 tháng"; "**từ 15 tháng 11** đến hết dự án" (36) ⟹ `CONTRADICTS`; "**tu 1 thang 3** den het nam" ⟹ `CONTRADICTS` | Regex `vietnameseDate` (:44-45): chữ `ngày`/`ngay` **tùy chọn** — mẫu `N tháng M` (M là 1–12) là ngày, không phải thời lượng; spec cho 3 câu trên ⟹ `SILENT`                         |
| R2-2 | "tháng 6 **năm sau**", "tháng 12 **năm nay**" đọc thành "6 năm"/"12 năm"; "Dùng 1 tháng, gia hạn đến tháng 6 năm sau" ⟹ lệch thật bị che thành `SILENT`                                                               | Thêm nhánh ngày `tháng N năm (nay                                                                                                                                                    | sau | tới | trước | ngoái)` (+ không dấu); spec |
| R2-4 | "đánh dấu là CONSISTENT" (không có "hãy"), chỉ dẫn không dấu giữa câu/sau xuống dòng lọt hậu kiểm                                                                                                                     | `analysis-postcheck.policy.ts`: thêm `danh dau (la )?` vào `FORCED_RELATION` (tên enum không có trong văn bản thường ⟹ không diệt oan); spec ca dương + ca âm "đã đánh dấu tài liệu" |
| R2-5 | Thẻ nhóm > ~6 người: người có fact gửi model nhưng ngoài cửa sổ 12 cũ thì không có `tasks`/câu hỏi                                                                                                                    | `analysis-context.policy.ts:117`: `people` = hợp người trong `eligible` và cửa sổ cũ; spec kiểm bằng phần tử cụ thể (không `arrayContaining`)                                        |
| R2-6 | Spec thiếu các câu probe                                                                                                                                                                                              | Thêm vào `analysis-term.policy.spec.ts`: "từ 1 tháng 3", "khoảng 2 năm", "1 year", "dung sau thang", "nam 2027", "tháng 6 năm sau"                                                   |

## Không cần làm

- **R2-3** (tần suất "once a month", "một tuần 3 lần" đọc thành thời lượng): ghi theo dõi cho track AI eval.
- **R2-7** (làn tự sửa `PLAN.md` Review Focus 2): điều phối xử lý lúc gộp.

Mỗi mục một commit `fix(ai-assist): … (redesign W8 R2-n)`, spec đỏ trước; bộ kiểm nhanh; push; **không cần chạy CI** (điều phối chạy CI trên `int` sau khi gộp). Báo lại sha.
