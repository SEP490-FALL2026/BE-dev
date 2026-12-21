# Tổng hợp EGM gói Đợt 4 (17/12/2026)

| Lượt       | Bản | Reviewer                                                                                                                                                 | Kết quả                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Tệp                          |
| ---------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| EGM 7 vòng | 0.2 | Codex `gpt-6.2-sol` high (design, codebase-details, implementation-readiness) + Sonnet (zoom-out, inventive-catalyst, comprehension, structural + style) | Cả 7 vòng: chưa giao code. R1–R5: sửa nhỏ (bảng chuỗi R2 đầy đủ, nhãn G1/G2 – G3/G4 riêng, mốc tính hạn theo luồng, T5 đủ tệp, MUT-5/MUT-7 ghim lại). **R9**: Blocker ở mọi vòng Codex — đóng `L` lúc mở tác vụ gây hụt tiền và sót thu hồi khi chờ; bỏ tác vụ thu hồi làm mất đường hoàn cam kết gói cũ; hai thứ tự khóa mâu thuẫn; nhiều đường thất bại / hủy; chưa định danh đúng `L` (chuỗi carry); K2 `MEMBERS` chưa có luật ⟹ trình Owner chọn hướng R9 | `01-…` → `07-…` (nguyên văn) |

Ghi chú: các vòng Sonnet đọc lúc bảng R5 chưa ghi đủ do lỗi thay chuỗi của điều phối (đã sửa ngay); điểm "thiếu R5" trong `04`, `06`, `07` là do lỗi đó.

## EGM 7 vòng bản 0.3 (17/12/2026)

| Lượt | Bản | Reviewer | Kết quả | Tệp |
| --- | --- | --- | --- | --- |
| EGM 7 vòng | 0.3 | Codex `gpt-6.2-sol` high (design `08`, codebase-details `09`, implementation-readiness `10`) + Sonnet (zoom-out `11`, inventive-catalyst `12`, comprehension `13`, structural + style `14`) | Cả 7 vòng: chưa giao code. Hướng C được xác nhận đúng mốc tiền (`L` sống tới `completedOn`, seat-tháng loại `R` chờ). Điểm chặn: (1) `R` chờ lọt vào các tập "quyền đang giữ" — danh sách thu hồi nghỉ việc / điều chuyển, xét seat ít dùng, dự toán baseline (`personalSeatsOf` không lọc `granted_on` — điều phối đã kiểm); (2) vòng chờ khóa hoàn tất ‖ lô thu hồi ghost seat khi khóa trước `REVOKE(L)`; (3) gia hạn kỳ không chặn hết `R` chờ (lọc carry theo ngày kết thúc chạy trước kiểm tác vụ mở); (4) grant thường chen vào cùng người–kỳ sau khi `L` kết thúc ⟹ hoàn tất `23P01`; (5) mốc S2 mở được mà chưa hoàn tất được; (6) `switchSourceAssignmentId` lọt ra wire `AssignmentView` (schema strict) + fixture; (7) VD-9 / VD-17 trái luật rút và mã lỗi route `RETURN`; (8) ngày cấp `grantedOn` của `R` ở Assignment view / My Software suy từ `valid_from`; (9) migration: tệp model thật `prisma/models/licensing.prisma`, giao dịch, FK; (10) cờ tài khoản máy đổi trong lúc chờ, D4-17 phải xét `granted_on ?? valid_from`. Còn nhiều điểm văn bản (chữ ký hàm, bảng khóa, ký hiệu `L1/L2`, `mode`/`outcome`). R1–R5: đúng chuỗi, đủ 33 khóa tham số (28 đổi + 5 giữ), vài sửa nhỏ | `08-…` → `14-…` (nguyên văn) |

## Làn S — SPEC-S 2.0 (21/12/2026, chat 18)

SPEC 1.5 (§4–§24 vá chồng) thay bằng một bản `SPEC-S-2.0.md` + `PROMPT-NEON-S-2.0.md`. Ba vòng mạnh trên Codex `gpt-6.2-sol` high, chỉ đọc, nối tiếp; điều phối kiểm từng điểm trên `8e28d5dc8` trước khi sửa.

| Lượt | Bản | Vai | Kết quả | Tệp | Xử lý |
| --- | --- | --- | --- | --- | --- |
| 30 | 2.0 | design | CHƯA ĐẠT (2 Critical, 4 Required, 1 Minor) | `30-design-s2.0-codex-sol.md` | 2.0.1: MUT-19 chỉ bỏ câu khóa; lịch VD-30(c); `EndInput`; `readSource`; T-1/T-2; ca hoàn tất trước lượt đầu năm ⟹ hỏi Owner (`D21-12` = B) |
| 31 | 2.0.1 | codebase-details | CHƯA ĐẠT (1 Critical, 11 Required, 2 Minor) | `31-codebase-details-s2.0.1-codex-sol.md` | 2.0.3: hoàn tiền gói cũ gọi từ `AccessRequestGrantGate` (tránh vòng capability), kiểu, khóa hai pha, bảng đường đọc, tài liệu sinh, VD-40 |
| 32 | 2.0.3 | implementation-readiness | CHƯA SẴN SÀNG (4 Critical ở §5.10 thiết kế đầu, 7 Required) | `32-readiness-s2.0.3-codex-sol.md` | 2.0.4 sửa Required; Owner giữ B, chọn thiết kế lại ⟹ 2.0.5 §5.10 qua sự kiện bước cuối của lượt |
| 33 | 2.0.5 | readiness đọc riêng phần sửa lớn (§5.10 + 2.0.4) | đang chạy | `33-readiness-s2.0.5-codex-sol.md` | — |

