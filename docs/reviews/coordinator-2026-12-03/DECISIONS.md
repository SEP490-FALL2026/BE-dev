# Quyết định điều phối 03/12/2026

## Cách làm từ 03/12 (Owner)

- **Mọi việc code giao Neon** bằng prompt trong thư mục này (`NEON-PROMPT-*.md`). Claude chỉ viết SPEC/PLAN, review độc lập (1 Opus/lượt), verify, tìm lỗi, mở PR khi CI xanh.
- Gói *bằng chứng IT Admin có tệp* làm **ngay**, Owner giao người khác code.

## PR đã mở

| PR | Nhánh | Trạng thái |
| --- | --- | --- |
| #132 | `fix/seed-v5-no-tax` | CI nhánh `46820951348` xanh mọi job trên `d758d8888`; review Opus đã áp — chờ Owner accept |
| #133 | `fix/ai-dept-equivalent-postcheck` | CI chạy theo PR; chạy lại nhóm B E2E (Neon, `NEON-PROMPT-e2e-rerun-b.md`) trước khi accept |

## Owner chốt 03/12 — gói hóa đơn một chạm + Finance ký (`../invoice-one-touch-2026-12-03/`)

- **Q-2 hóa đơn ngoại tệ:** AI đọc tiền tệ + số tiền; hệ thống **tự quy đổi sang tiền tệ hệ thống** (hiện VND). SPEC đề xuất nguồn tỷ giá, ghi tỷ giá đã dùng, IT thấy và sửa được trước khi nộp. *(Diễn giải của điều phối — Owner xác nhận khi đọc SPEC 2.0.)*
- **Q-3 hóa đơn nhiều dòng:** Owner hỏi SPEC đã xử lý theo từng loại hóa đơn của từng nhà cung cấp chưa ⟹ **chưa** (SPEC 1.0 xử lý chung kiểu gộp dòng). SPEC 2.0 phải nghiên cứu bố cục hóa đơn của các nhà cung cấp trong danh mục/seed (dòng gói, add-on, giảm giá, proration, thuế, tiền tệ) và đề xuất luật theo từng dạng.
- **Q-7 thư:** gửi **mail thật** (SMTP thật), không dùng Mailpit trên VPS.
- Các câu còn lại: **theo khuyến nghị đã qua review Opus** (`REVIEW-opus.md`).

## Owner chốt 03/12 — F-1 phương án B (`../f1-boundary-month-2026-12-03/`)

- Q-1…Q-7: **theo khuyến nghị**, sau khi Opus review xong SPEC (review đang chạy lại).

## Owner chốt 03/12 — bằng chứng IT Admin có tệp (`../it-evidence-file-2026-12-03/`)

- **Mọi chỗ IT Admin ghi bằng chứng đều bắt buộc tệp**, không chia pha: làm cả Pha A và Pha B ngay.
- Q-1 `ALREADY_GONE`: bắt buộc tệp. Q-2 `CUT`: bắt buộc tệp. Q-3 khóa tài khoản/hộp thư: bắt buộc tệp. Q-4 gia hạn: bắt buộc tệp.
- **Q-5 nhận máy và Q-6 đóng phiếu SaaS: cũng bắt buộc tệp** (đổi so với khuyến nghị "không đổi").
- Ô chữ không bắt buộc ở mọi chỗ.
