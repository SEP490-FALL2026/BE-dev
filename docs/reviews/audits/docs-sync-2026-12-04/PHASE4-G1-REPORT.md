# PHASE4-G1-REPORT — Context diagram + FDD (04/12/2026)

Skill đã dùng: tuân brief PHASE4-BRIEF; verification-before-completion (chạy checker thật, mở PNG bằng Read). Không commit/push.

## File đã sửa
- `Docs/Diagrams/specs/CTX.json` (v9.0), `context-diagram/tools/build_context_diagram.py` (chữ sinh md), `context-diagram/index.md` + `.drawio` + `.drawio.png` (sinh lại).
- `functional-decomposition-diagram/function-tree.json` (viết lại, v9.0), `fdd-code-map-v8.json` (ánh xạ 115 mã v8.1 -> mã mới), `build_fdd.py` (bố cục vòng 7 nhánh, bỏ vị trí kéo tay, viết lại `guide()`), `functional-decomposition-guide.md`, `.drawio`, `.drawio.png` (sinh lại).

## Context diagram
- Luật áp: QĐ-128d (tỷ giá), QĐ-130a/b/c (bỏ Shadow IT), QĐ-131a/c/h/l (tệp ChatGPT Members + leaderboard, collector allowlist, gửi hằng ngày), QĐ-122a-e (bỏ chốt số tháng, Người duyệt chi không duyệt điều chỉnh, Finance ký mã email), QĐ-135n.
- Thay đổi: thêm tác nhân E14 "Vietcombank Rate Source" + G55 Public Exchange Rates, G56 Exchange Rate Queries; đổi nhãn G23 -> Budget Transfers, Reviews & Sign-offs, G28 -> Spending & Budget Decisions, G49 -> Account & Sign-off Emails; sửa mô tả E3/E4/E11/E12, G03, G13, G14, G17, G22, G23, G25, G26, G28, G30, G31, G49; bỏ BM-07/ngoài quy trình/sai lệch số seat. Nay 10 tác nhân, 51 luồng. Có mục 7 lịch sử v9.0 và sửa dòng "tỷ giá đã bỏ" ở mục 6.
- PNG: `Docs/Diagrams/context-diagram/SaaS-Sentry-Context-Diagram.drawio.png`
- Tự kiểm 6 điểm: (1) dây đạt, không cắt nhau; (2) khối không chồng, căn lưới đạt; (3) chữ đạt, nhãn E14 đã rút ngắn để khỏi chạm viền; (4) không ký tự lạ (grep `&#` = 0); (5) đúng chuẩn Context DFD (1 tiến trình, tác nhân ngoài, luồng nhãn danh từ); (6) đã mở PNG xem.
- Checker: `build_context_diagram.py --check` -> `ok CTX entities=10 flows=51 size=2480x1588`.

## FDD
- Luật áp: QĐ-135m / M-10 (7 nhánh, 26 lá), QĐ-135n, QĐ-105d (động từ + đối tượng tiếng Anh).
- 7 nhánh: 1 Access Requests & Provisioning (4 lá) · 2 Offboarding & Revocation (3) · 3 Department Transfers (3) · 4 Annual Budget (4) · 5 Usage Review & Optimization (4) · 6 Catalog, Subscriptions & Invoices (4) · 7 Administration & Support (4). Tổng 26 lá.
- Mã đánh lại hoàn toàn; guide mục 3.1 + `fdd-code-map-v8.json` ánh xạ. Lá cũ bỏ hẳn (null): 10.1, 10.3, 10.4 (Shadow IT/sao kê), 11.8 (digest Người duyệt chi), 15.2 (bản nháp diễn giải). Lá mới 3.3 không có mã cũ tương ứng 1-1.
- PNG: `Docs/Diagrams/functional-decomposition-diagram/saas-sentry-functional-decomposition.drawio.png` (1876x732).
- Tự kiểm 6 điểm: (1) đạt; (2) khối không chồng; căn lưới chỉ tương đối (danh sách cột trái lệch mép trái nhau vì độ rộng chữ khác nhau — kém nhẹ); (3) đạt, không bị cắt; (4) đạt; (5) đúng cây phân rã; (6) đã mở PNG.
- Checker: `build_fdd.py --check` -> `ok FDD features=7 functions=26 size=1876x732`.

## Còn mở / cần Owner xem
- "Classify Communication Services" (cũ 2.6) gộp vào 6.1, chưa kiểm xem còn trong QĐ-115ae không.
- Guide FDD mục lịch sử cũ (v2.x-v8.1) bị cắt gọn, trỏ git history; nếu Owner muốn giữ nguyên văn thì lấy lại từ git.
- `index.md` của Docs/Diagrams (bảng truy vết chức năng -> UC, `use-case-function-trace.json`) còn dùng mã FDD 15 nhánh: thuộc nhóm khác, cần nhóm UC/index đồng bộ sang mã mới (dùng `fdd-code-map-v8.json`).
- Context: G13 "Usage Files & Identity Matches" giữ nhãn, chỉ đổi mô tả; chưa thêm luồng riêng cho Tool-vendor (collector vẫn trong ranh giới theo QĐ-74).
