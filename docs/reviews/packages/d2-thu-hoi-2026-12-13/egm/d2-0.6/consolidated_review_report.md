# EGM đầy đủ — Đợt 2 SPEC/PLAN 0.6 — kết quả (14/12/2026)

8 reviewer Sonnet: zoom-out, inventive-catalyst, comprehension, design, codebase-details, structural, style, implementation-readiness (từng tệp trong thư mục này).
Điều phối kiểm lại các mục critical trên code: design C2 / codebase C2 (2 hàm trigger đọc cột bị xóa) ĐÚNG; codebase C1 (CHECK revocation_due > last_working_day) ĐÚNG;
codebase C5 (guard GH-4 trong provisioning-replacement.service.ts) ĐÚNG; codebase M9 (seed:reset chỉ local; VPS = scripts/ops/seed.sh) ĐÚNG; design C1 listener khóa ngược — chấp nhận.

Owner chốt: D14-28 (bộ quét bắt quyền cấp muộn), D14-29 (chấp nhận khoảng trống), D14-30 (thông báo trong giao dịch hiệu lực), D14-31 (B làm đủ), D14-32 (giữ tạm dừng ghost
seat, TRANSFER_REVOKING), D14-33 (bộ mặc định kỹ thuật 7 điểm). Không chấp nhận: zoom-out "cắt B", inventive "cho xin lại khi đang thu", "báo lúc ghi điều chuyển".

Đã giải trong SPEC/PLAN 0.7 (BE docs/reviews/packages/d2-thu-hoi-2026-12-13/): migration tạo lại 2 hàm + CHECK >=; bỏ claim; snapshot luôn ghi; requestsToCheckIds; liveTaskStatus đọc
sau khóa; danh sách R-49 đủ (SQL thô, k1-annual-confirmation, term-limit, reportRightReplaced, replacedFromAssignmentId); RevocationSource; ghost seat; /me; SLA dueOn theo lý do;
seed theo tệp thật; đóng băng 0.5 + bảng ánh xạ VD; MUT CI rút gọn; thứ tự task (xóa tham số + cột cuối); quy tắc danh sách tệp + grep; thuật ngữ; chữ vi/en đầy đủ; bỏ "hoặc".
Còn lại cho Đ8/FE: tài liệu API, BRD.
