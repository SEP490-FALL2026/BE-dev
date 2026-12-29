# Review Đợt 6, Neon sửa lượt R1

Ngày 29/12/2026. Người review: chat điều phối 44, thêm hai subagent Opus `high` (Owner cho phép 1 đến 2 trong lượt này).

**Kết luận: CHƯA ĐẠT, cần một lượt sửa nhỏ (R2).** Không có lỗi Critical. Mọi lỗi chính của lượt trước đã sửa đúng. Prompt sửa: `coordinator/2026-12-29/PROMPT-D6-NEON-SUA-R2.md`.

| # | Bước | Trạng thái | Bằng chứng |
| --- | --- | --- | --- |
| 1 | Skill đã đọc | [x] | `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development` |
| 2 | Nhánh, base, SHA cuối | [x] | `int/d6-dev` `286bcfc9fba3c449b178b757fed9edefced46c6e` (base `45fa4e4d3`, 32 tệp, +673 −86); `int/d6` `15cc9defbcb01580247e4c795c62355b6c8278d1` (phần B: 9 tệp, +152 −25); Tool `f4ae070406c5538faf7acf86a447cf374eefa1ca` (base `be2790c`) |
| 3 | Đọc toàn bộ diff `src/`, `prisma/` | [x] | Phiên chính đọc hết phần A, B và mã Tool. `prisma/` không đổi. Ba lần gộp `286bcfc9f`, `da037e701`, `15cc9defb` trùng khít `git merge-tree`, không sửa tay |
| 4 | Diff test, kỳ vọng bị sửa | [x] | Đọc hết. Kỳ vọng cũ bị đổi: `openapi-response-examples` (route trả tệp thô khai `application/json`), `VD-J2` (thứ tự theo `createdAt`), `'600'`, `'125'` ở VD-T2 (thay bằng số trong đúng thẻ). Đều có lý do |
| 5 | Đối chiếu SPEC, GAP | [x] | Mục 1, 2. GAP-I4, GAP-I6 duyệt. Thiếu GAP cho A3, B1, C3 của prompt R2 |
| 6 | Kiến trúc | [x] | `tx` đi hết tới repo ở `organization`, `devices`, `identity-access`; thứ tự khóa A1 đúng PLAN J4 |
| 7 | Migration | [-] | Lượt này không có. Bốn migration của Neon đã kiểm ở lượt trước, tệp không đổi |
| 8 | Production wiring | [x] | Route, provider không đổi. Tool: `purge_unselected`, `seal_stores`, `lock_runtime` được gọi ở app, worker, CLI |
| 9 | Bảo mật, quyền | [x] | Email đồng nghiệp nhóm `COLLEAGUE` đã che; xóa số liệu đúng phạm vi. Còn định danh máy thật trong PROGRESS của Tool (nhánh chưa push) |
| 10 | ≥ 5 đột biến tự chạy | [x] | Máy chủ 19, Tool 19. Mục 3 |
| 11 | CI, nightly đúng SHA cuối | [x] | CI `52415325534` ở `3a63fd380`, `52423820717` ở `f5da9c0af`: 8/8, cây mã giống hệt hai đầu nhánh gộp. Nightly `52422849995` ở `286bcfc9f`, `52431036007` ở `15cc9defb`: 6/6, SHA lấy từ log. MUT CI riêng: không có. Tool không có CI |
| 12 | Phản biện độc lập | [x] | Hai subagent Opus, phiên chính kiểm lại từng Required trên mã hoặc bằng chạy thật. Chạy chéo khác hãng: không đề xuất, lượt sửa nhỏ |
| 13 | `git show`, `git grep` đúng SHA | [x] | Dùng thay Graphify vì đồ thị dựng từ 24/12 |
| 14 | Báo cáo reviewer phụ, nguyên văn | [x] | `REVIEW-BE-R1-ADVERSARIAL-OPUS-2026-12-29.md`, `REVIEW-T-R1-ADVERSARIAL-OPUS-2026-12-29.md`, cùng thư mục |
| 15 | Báo cáo trung thực | [x] | Mục 5 |
| 16 | Sau khi merge | [-] | Chưa merge vào `dev` |

## 1. Các mục của prompt R1

| Mục | Kết quả |
| --- | --- |
| A1, A2 | Đạt |
| A3 | Hành vi xóa đúng. Còn: hai điểm chưa có test, một ca trả nhầm 403 |
| A4 | Đạt, trừ test KPI-1 và test VD-J2 phụ thuộc ngày chạy |
| B1, B2, B4, B5 | Đạt |
| B3 | Test không bắt được lỗi |
| C1, C2, C3, C5 | Đạt |
| C4 | Đạt phần chính; vài vế test còn yếu |
| C6 | Đạt, trừ dòng báo `tool_data_left` và ca bấm _Có_ lúc app bận |
| C7 | Một dòng ghi sai kết quả |

## 2. Required

| Mã R2 | Việc | Độ chắc |
| --- | --- | --- |
| A1 | VD-J2 đỏ khi hôm nay là thứ Bảy hay Chủ nhật | chạy thật: 26/12 đỏ, 28/12 xanh |
| A2 | Lọc lần giữ của chính mình, `tx` ở kiểm quyền: không test nào bắt | đột biến sống |
| A3 | IT phụ trách phòng mình mà nhận 403 khi khoảng chọn trống | đọc mã |
| A4 | Test KPI-1 không dựng lại lỗi thật | đột biến sống |
| A5 | Mốc 90 ngày lệch tới 24 giờ. Lỗi của prompt R1 | đọc mã |
| B1 | VD-13 so hai trường không tồn tại | đột biến sống; in dữ liệu thật |
| C1 | Dữ liệu mẫu ghi cứng 29/11, hết hạn lúc 10:00 ngày 29/12 | chạy thật |
| C2, C3 | Dòng báo còn sót sai lúc; bấm _Có_ lúc bận thì im lặng | đọc mã |
| C4 | Tên máy, tên người dùng, SID trong PROGRESS | `git log -S` |
| C5 | Bảng MUT ghi sai một dòng | chạy thật |
| C6 | Năm đột biến của Tool còn sống | bốn chạy thật, một đọc mã |

## 3. Đột biến

**Máy chủ** (Postgres cục bộ, mã gốc 52/52 xanh ở chín tệp):

- **Bị bắt (13):** tra seat theo `assignmentId`; thêm mã người gửi; không che email; trạng thái cả nhóm; xóa hết mọi người giữ; người làm thay hết hạn vẫn xóa được; giới hạn 367 ngày; báo cả người không bị xóa; hạn hôm nay là quá hạn; xếp theo `assignedAt`; bỏ kiểm tự gỡ định danh; bỏ kiểm tiền KPI-1; bỏ kiểm người phụ trách lô.
- **Sống, phải thêm test (4):** bỏ lọc lần giữ của mình; bỏ `tx`; KPI-1 ném lỗi khi đã có kỳ hoặc trộn tiền; VD-13 bỏ dòng đã chọn ở xem trước. Riêng cái cuối có test khác bắt (`purchase-invoice-line-price`).
- **Sống, chấp nhận (2):** H4 bỏ kiểm vai: Super Admin vẫn 404 nhờ lớp phạm vi phía sau. Bỏ dòng log khi kho ảnh lỗi.
- **Đối chứng:** VD-J2 với ngày thứ Bảy.

Bốn đột biến máy chủ sống ở lượt trước: ba đã bị bắt. Cái thứ tư (H4) không đổi hành vi, như trên.

**Tool:** sáu đột biến sống lượt trước nay đều bị bắt. Bị bắt thêm: lấy ngày cũ nhất, dùng ngày có hai email, bỏ gán bù, HTML không đọc được, bấm _Có_ lúc hook bận, CLI không chuyển dữ liệu cũ, hai dạng của MUT-T2g. Sống: bốn dòng đầu của mục C6.

## 4. Lỗi có sẵn trên `dev`, không phải của Neon

**Hóa đơn của một dòng trong thuê bao nhiều dòng luôn bị xếp lệch số lượng.** `purchase-invoice-subscription-link.service.ts` lấy `expectedQuantity = period.purchasedQuantity`, tức tổng ghế cả thuê bao. Chạy thật: thuê bao 5 Standard và 5 Premium, nộp hóa đơn đúng 5 Premium × 800.000 ⟹ số kỳ vọng 10, Finance ký xong thì mở một phiếu lệch `QUANTITY`, và không ghi tiết kiệm thực của kỳ (`confirmation-settlement.service.ts`). Bằng chứng: `vd13-phieu-lech.json`. Chưa có trong `BACKLOG.md`. **Chờ Owner chốt.**

## 5. Phần đã chạy và chưa làm

- Tool, trọn bộ trừ EXE, ở `f4ae070`: 188 module, 2.048 test. Sản phẩm không lỗi. Bốn ca đỏ: một ca hết hạn ngày (C1), một ca đã biết của desktop ẩn (`test_startup_removed_outside_app…`), hai ca `test_runtime_owner` do khung chạy của điều phối thay khóa gỡ cài đặt; chạy không qua lớp thay đó thì 4/4 xanh. Cấu hình thật của Owner trước và sau: không đổi.
- EXE 1.5.13: 21/22. Ca đỏ là C1. SHA-256 của ZIP khớp số Neon báo.
- Khóa quyền trên 8.000 tệp: lần đầu 380 ms, lần hai 0 ms. Dữ liệu tự tạo, chưa đo trên Git kèm theo thật.
- Chưa chạy trọn bộ test máy chủ trên máy này; dựa vào CI và nightly.
- Chưa thử test mới của máy chủ khi đồng hồ sang năm 2027 (#141 còn mở).
- Chưa thử `exFAT`, đổi mật khẩu Windows, tài khoản Windows thứ hai.
- Chưa review phần của Bảo. Commit Swagger `9aae11db3` của Bảo chỉ xem khi soát lần gộp.
