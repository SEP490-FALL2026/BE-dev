Vai: kiến trúc sư nghiên cứu cho Đợt 5 của đồ án SaaS-Sentry: nối bộ thu thập trên máy (Tool) với Backend cho MF-5 (thu hồi seat ít dùng). CHỈ ĐỌC. Trả lời tiếng Việt, rõ, có bằng chứng tệp:dòng. Đây là nghiên cứu để viết SPEC, CHƯA viết SPEC, không tự chốt nghiệp vụ.

Không đọc .env, không đọc hồ sơ người dùng thật (~/.claude, ~/.codex, ~/.gemini), không chạy bộ thu thập.

Nguồn (đọc code thật trước, tài liệu sau; lệch nhau thì ghi rõ):

- Tool: D:/FPT/FALL2026/Code/Tool-SEP, đọc tại origin/main (git show / git grep): be_batch.py, be_client.py, be_credential.py, be_status.py, be_uploader.py, contract.py, storage, reader, adapters, các tệp account (claude_accounts, codex_account_snapshots, agy__), desktop__, spec.md, be-integration/, USER_GUIDE_VI.md, tests.
- BE: D:/FPT/FALL2026/Code/BE-dev-software-license-management tại origin/dev: src/modules/devices, src/modules/usage (gồm ai usage, sources, ghost seat evidence), src/modules/optimization, guards thiết bị, openapi.json, prisma/models, docs/rules.
- Gói cũ: BE docs/reviews/packages/tool-vendor-2026-12-02/ và v2/ (AUDIT-TOOL-DATA, FLOWS-WALKTHROUGH, ERRATA-2.3, OPEN-QUESTIONS, PROMPT-TV-T-tool, SPEC/PLAN mới nhất); BE docs/reviews/backlog/TONG-HOP-VIEC.md bảng Đ5 (BL-#22, #27–#43, #57, NEW-03) và BACKLOG.md cùng số.
- Nghiệp vụ: D:/FPT/FALL2026/Docs: Decisions/project-decisions.md, BRD (FR-4.x, FR-10.x, ADR-10, ADR-13, BR-45.x), Requiments/mainflows.md phần MF-5, Diagrams/specs/MF-5.json, SBF-04/04a/09/10 nếu còn, EP-10, EP-11, EP-13 và Epic thiết bị.

Trả lời đủ:

1. TOOL ĐANG LÀM GÌ: từng công cụ AI (Codex, Claude Code, Antigravity, khác), từng nguồn (IDE, CLI, extension, desktop): thu được gì, độ tin cậy, đơn vị (ngày, token, phiên, tài khoản), định danh tài khoản có hay không, bằng chứng trong code/test. Cái gì chỉ chạy thử với fixture.
2. LUỒNG GỬI HIỆN CÓ: ghi danh máy, xác nhận của người giữ máy, phiên, lô dữ liệu, gửi lại, trùng lặp, thu hồi, ngắt mạng, đổi người giữ máy; payload THẬT tool dựng (trường, kiểu, ví dụ JSON lấy từ code/fixture) đối chiếu từng trường với DTO BE. Bảng: trường | Tool gửi | BE nhận | khớp/lệch | hậu quả.
3. NGHIỆP VỤ CẦN GÌ: MF-5 cần bằng chứng nào để kết luận một seat ít dùng; dữ liệu từ Tool dùng được tới đâu, không dùng được vì sao (tài khoản cá nhân, nhiều máy, máy dùng chung, không có máy, dùng web không qua CLI, múi giờ, thiếu dữ liệu không được hiểu là không dùng). Quy tắc trộn với báo cáo của nhà cung cấp.
4. KHOẢNG TRỐNG: bảng từng mục BL-#22, #27–#43, #57, NEW-03: còn đúng không (kiểm code hôm nay), thuộc Tool / BE / Docs, bắt buộc cho chạy thử đầu–cuối hay để sau, cỡ việc S/M/L, phụ thuộc.
5. PHƯƠNG ÁN KIẾN TRÚC: ít nhất 2 phương án cho kênh dữ liệu theo tài khoản (mở rộng hợp đồng lô hiện có so với route mới ai-account-usage-batches…): hợp đồng, bảng, khóa chống trùng, tương thích ngược, quyền riêng tư, khối lượng, rủi ro. Khuyến nghị một, nêu điều kiện sai.
6. QUYỀN RIÊNG TƯ VÀ AN TOÀN: dữ liệu cấm, xác nhận, quyền rút, thời hạn giữ, token thiết bị, giả mạo số liệu.
7. LÁT CẮT NHỎ NHẤT chạy được đầu–cuối trước 30/12/2026 và phần để sau; chia làn code song song (Tool / BE) không đụng tệp nhau, và có đụng Đợt 4 (làn T sửa usage/usage-overview, làn S sửa licensing) không.
8. CÂU HỎI CHO OWNER: mỗi câu có phương án + khuyến nghị + hệ quả; chỉ câu thật sự làm đổi thiết kế.
9. Danh sách tệp đã đọc, điều chưa kiểm được.
