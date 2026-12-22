# egm-style (Sonnet) — D1c 1.4 — 15/12/2026

## Major
- **M1** Ai làm pha 1: SPEC "Pha 1 (Bảo)", PLAN 1.5 Neon + Bảo, PROMPT-1C-NEON "SPEC 1.4 > PLAN 1.5". Sửa thứ tự thắng: SPEC §10 > PLAN "Phân công 1.5" > SPEC khác > PLAN > skill > repo; PLAN tiêu đề còn "1.4", 2 prompt ghi "PLAN 1.4".
- **M2** Điều kiện bắt đầu pha 2 / mốc 22/12 có 3 cách hiểu (SPEC dòng 8 theo "pha 1 merge"; PLAN theo làn Bảo; PROMPT-P2 theo ngày tin nhắn giao việc — không kiểm được bằng lệnh). Sửa: 1 câu: P2-1/P2-2 sau N1 merge; P2-3 → P2-5 sau `feat/d1c-tai-lieu` merge; chưa merge trước 22/12 ⟹ bỏ P2-3 → P2-5; kèm lệnh kiểm.
- **M3** PROMPT-P1-BAO không kiểm N2 đã merge; dải VD/MUT của Bảo chứa ca Neon (C-21 → C-26, C-44 → C-46b, MUT-8, 9, 14, 19); P1-7 không chia tệp. Sửa: liệt kê VD/MUT của Bảo tường minh.
- **M4** Tệp trùng ngoài bảng tệp chung: `cycle.service` (Neon khóa kho; Bảo `HAS_ATTACHMENTS`), `version.repo` (Neon `yearsWithVersionInReview`; Bảo `clearForm`/codec), `cycle.policy`, `cycle.repo`, `budget-harness.ts`, `budget-cycle-lifecycle`, seed.
- **M5** "đề nghị" 3 nghĩa (đề nghị chuyển, `ASK`, cột `Số đề nghị` — kể cả dòng `CS-*`/`CP-*`).
- **M6** `⟹` vừa thứ tự vừa kéo theo; §3.3 bước 2 khó đọc.
- **M7** §0 định nghĩa `VD-n` nhưng bảng dùng `C-n`; §3.4b dùng "VD-1…" của spec test khác; `D-n` trùng dạng `D14-xx`.
- **M8** Chọn sheet: §3.3 (nhiều sheet không khớp ⟹ `NOT_A_FORM`) vs §10.1 (không nói ca đó).
- **M9** "đang chờ duyệt" gồm `APPROVED_AWAITING_ISSUE`; §8 dòng D14-61 chưa sửa theo D15-7.
- **M10** §3.4b câu "Trả về không khóa kỳ — PATCH chỉ có thể gặp 409 muộn" mơ hồ, không kiểm được.
- **M11** Chỗ tự chọn: §10.1 helper "chỉ khi `arch:check` cho phép"; "giữ nguyên mục đó" vs "giữ hành vi hiện có".
- **M12** Chưa gọi tên: "lỗi hiện có" (§10.1), C-36 "như hiện có", `UNKNOWN_LINE_CODE` với dòng ≤ 0, không có lệnh chạy nightly.

## Nit
N1 lịch sử lặp + `c0f2dbaeb` cũ; N2 §8 thiếu D14-57, D15-4, D15-6, D15-12; N3 bảng §5 thiếu C-46b, C-50 → C-57; N4 `FORM_TOO_MANY_LINES` vs `TOO_MANY_LINES`; N5 "kỳ mở/nháp" chưa định nghĩa; N6 "dự phòng" vs "dự phòng kho"; N7 "tệp kỳ" vs "tệp chung"; N8 C-2 viết tắt; N9 "nhỏ, chạy thẳng"; N10 "song song" mơ hồ; N11 C-42/MUT-15 gán P1-6b nhưng tính năng ở P1-5; N12 kênh Owner cho deploy Modal.

Không lỗi: không hyperbole; phép tính C-4, C-8, C-9, C-11 khớp; route `POST /budget-versions/{id}/submission` có thật.
