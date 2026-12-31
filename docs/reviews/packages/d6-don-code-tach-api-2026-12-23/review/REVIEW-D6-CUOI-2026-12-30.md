# Review Đợt 6 — Bảo, gói AI, Tool R3 (30/12/2026)

Phần Neon lát M, M6: [REVIEW-D6-NEON-M-M6](REVIEW-D6-NEON-M-M6-2026-12-30.md).

**Kết luận: chưa đạt.** Prompt sửa đã soạn cho Bảo, Neon AI, Neon Đợt 6.

| # | Bước | Trạng thái | Bằng chứng |
| --- | --- | --- | --- |
| 1 | Skill đã đọc | [x] | Bốn skill bắt buộc |
| 2 | Nhánh, base, SHA | [x] | `int/d6` `8a47609b4`; E2 `a814b69f6`; `feat/ai-90` `df0bc7469`; AI P `96d75b7`, T `4e25ed1`; công cụ chấm `d209aa9e1`; Tool `70d26e3` → `6760544` |
| 3 | Đọc diff | [x] | Ba subagent Opus đọc; phiên chính tự đọc F14, phần trả tiền theo ngày, Tool, và mã của mọi lỗi Required. Phần đầu ra bị cắt ghi ở mục 6 của báo cáo F, G |
| 4 | Test, kỳ vọng bị đổi | [x] | Mục 5, 6 của ba báo cáo |
| 5 | Đối chiếu SPEC, GAP | [x] | Bốn câu hỏi Owner ⟹ `D30-1` → `D30-4` |
| 6 | Kiến trúc, khóa | [x] | Ba báo cáo |
| 7 | Migration | [x] | E2 thử trên Postgres 17: so hàm, trigger, CHECK, index, 5 ca dữ liệu cũ |
| 8 | Nối vào sản phẩm | [x] | Route so với `openapi.json`, job đồng hồ nằm trong `needs` của `deploy` |
| 9 | Quyền | [x] | Ba báo cáo; GAP-G2 ⟹ `D30-1` |
| 10 | ≥ 5 đột biến | [x] | F, G 13; A → L 12; AI 11; Tool 8 (7 đỏ; `local-report` sống ở giờ thật vì chỉ đỏ từ 18/01/2027) |
| 11 | CI, nightly | [-] | `feat/ai-90` **đỏ** (`52513335604`); E2 xanh, không thấy nightly; `int/d6` không có lượt riêng nhưng cây trùng `89b435f87` đã xanh |
| 12 | Phản biện | [x] | Ba subagent (Owner cho phép 1 đến 3), phiên chính dựng lại lỗi |
| 13 | Tra chéo | [x] | `git grep` đúng SHA |
| 14 | Lưu nguyên văn | [x] | Ba tệp `*-ADVERSARIAL-OPUS-2026-12-30.md` |
| 15 | Trung thực | [x] | Mục _Đã dựng lại, chưa dựng lại_ |
| 16 | Sau merge | [-] | Chưa merge |

## Từng phần

| Phần | Kết luận |
| --- | --- |
| G1, F3, A, D1, D5, E1, I1, I3, L, L98, #141, gộp 5B | Đạt |
| F1, F2, G2 | Chưa đạt: bốn lỗi, thiếu 20 VD, năm đột biến sống |
| C | Mã đúng, thiếu VD-20b, 20c, 20d |
| D2 → D4 | `POL-MF4` chữ cũ, NEW-05 chưa làm |
| E2 | Migration đạt; phải đổi mốc và bỏ ca trả quý trước khi dùng |
| Hóa đơn AI, chặn lệnh, lát K | Chưa đạt: CI đỏ, sáu lỗi. Điểm chấm lại 93,7 %, _đã xác minh_ sai 0 ở `holdout-2` |
| AI-module P, T; công cụ chấm | Đạt |
| Tool R3 | Chưa đạt: một lỗi. Trọn bộ lệch 60 ngày 2.070 test, 11 đỏ đều là nhiễu đã biết của khung |

## Đã dựng lại, chưa dựng lại

- **Phiên chính đã tự chạy ra lỗi:** gia hạn trễ mất cam kết năm sau; trả bù sai ngày; bốn lỗi luật 5; chặn lệnh xóa nhầm; Tool tắt giữa lúc xóa; `openapi.json` lệch; bỏ phép kiểm hủy trễ mà 40 test vẫn xanh.
- **Mới đọc mã:** xem trước tiền trả của Request nhóm; dự báo quyền theo vai.
- **Chưa làm:** chạy `int/d6` ở đồng hồ 2027 sau lát M; đếm dữ liệu VPS; AI thật.
