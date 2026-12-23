# Tổng hợp readiness SPEC tài khoản khẩn cấp 0.5 — điều phối (chat 20) — 22/12/2026

Kết luận `egm/08` (lượt 3/3): **CHƯA SẴN SÀNG**. Theo `D22-10`, dừng và báo Owner; chưa chạy lượt 4, chưa soạn prompt cho Bảo.

Điều phối đã đọc mã tại `origin/dev` `ba9b0165d` cho 6 điểm Critical (kiểm tĩnh, chưa chạy lịch hai connection):

| # | Điểm Codex nêu | Kết quả kiểm | Hướng xử lý |
| --- | --- | --- | --- |
| 1 | Bàn giao IT Admin ↔ ghi kỳ kế tạo vòng chờ | Đúng về khóa, nhưng **có sẵn trên `dev`**: `ItHandoverService.handOver` giữ `employees FOR UPDATE` rồi chờ kỳ; `recordNext` giữ kỳ rồi chèn kỳ kế có FK người phụ trách. Khoảng khẩn cấp không thêm cạnh này. Riêng `WorkspaceRepo.reassignResponsible` còn `FOR UPDATE`, §3.2 chưa liệt kê | SPEC: thêm `reassignResponsible` vào danh sách đổi khóa. Phần còn lại: backlog 147 |
| 2 | PATCH tắt cờ ↔ INSERT khoảng bằng SQL tay | Đúng, nhưng chỉ xảy ra khi có người chèn SQL tay; không đường ứng dụng nào chèn khoảng ngoài writer và `recordNext` | SPEC: mở rộng câu "ngoài phạm vi" cho ca một bên SQL tay |
| 3 | `đỉnh quyền + 1` từ chối thừa | Đúng, chỉ khi ghi kỳ kế **hồi tố** (khoảng bắt đầu sau `startDate`) và có quyền kết thúc trước ngày đó. Sai về phía từ chối, không cấp vượt | Chờ Owner: tính theo ngày, hoặc ghi giới hạn đã biết |
| 4 | Chọn dòng sau khi kỳ kế đã ghi ⟹ khoảng kẹt ở kỳ cũ | **Đúng, chặn.** Cấp quyền thường đã xử lý ca này (`AssignmentService.carryToNextPeriod`, `QĐ-35c`), writer §3.3 thì chưa | Chờ Owner: chuyển tiếp như quyền, hoặc từ chối |
| 5 | T1 đếm khoảng tương lai vào số đã cấp hôm nay | **Đúng.** `occupiedBySubscriptionPlans` dùng `countOccupyingBySubscriptionPlans` (đúng ngày), kết quả là `assignedToday` | SPEC: tách T1, dùng `emergencySeatsOn` |
| 6 | Seed: IT Admin xin seat đang giữ | **Đúng.** `seats.ts:18` cấp Google Workspace cho ITA1, ITA2, ITA3; chỉ ITA3 trả seat (T03) và ITA3 lại nghỉ việc | Chờ Owner chọn cách dựng seed |

Các điểm Required của `egm/08`: mới xác nhận VD-30 bất khả thi (guard bắt workspace của khoảng khớp workspace của dòng; cùng workspace thì vướng EXCLUDE). Các điểm khác sẽ kiểm khi sửa bản 0.6.

## Các lượt sau (22/12/2026)

| Tệp | Bản đọc | Kết quả | Xử lý |
| --- | --- | --- | --- |
| `09` | 0.6 | lượt 4, có Critical | 0.7 |
| `10` | 0.7 | lượt 5 hẹp, có Critical | 0.8, 0.8.1 |
| `11` | 0.8.1 | lượt 6 hẹp, 2 Critical | 0.9 |
| `12` | 0.9 | lượt 7 hẹp: 0 Critical, 6 Required | 0.9.1 (`D22-34`: giao, không thêm lượt) |

Phần sửa 0.9 ⟹ 0.9.1 (cách dựng test, một câu mô tả tiền, bảng giao việc) chỉ có điều phối soát. Chưa có dòng nào được chạy thử trên mã.

## PLAN (22/12/2026)

| Tệp | Bản đọc | Kết quả | Xử lý |
| --- | --- | --- | --- |
| `13` | PLAN 1.0, readiness | có Critical | 1.1 |
| `14`, `15` | PLAN 1.1, đủ 7 vai | 7 Critical | `16` → PLAN 1.2, SPEC 0.9.2 |
| `17` | PLAN 1.2, lượt hẹp 1 | 0 Critical, 3 Required, 2 Nit | sửa cả năm |
| `18` | PLAN 1.2, lượt hẹp 2 | 0 Critical, 2 Required (cách trỏ test vào DB cũ; câu về gói seed) | sửa cả hai |

Phần sửa sau `18` do điều phối kiểm: `prisma migrate deploy --config` với thư mục migration rút gọn đã chạy thật trên Postgres 17; seed gộp hai gói chạy thử, kết quả ghi ở SPEC §8. Migration, writer, khóa và tiền **chưa** chạy thử vì chưa có code.

## Lượt `19` — SPEC 0.9.3, PLAN 1.3 (sửa R1), 23/12/2026

Codex `gpt-6.2-sol` high: 2 Critical, 11 Required, kết luận chưa sẵn sàng. Điều phối kiểm từng điểm trên mã `7f6e2b273`.

| Mã | Xử lý |
| --- | --- |
| A1 | **Không nhận.** Mục tiêu đã khóa bằng 0 mà nay có yêu cầu mới là hành vi có sẵn của gia hạn. Từ chối số 0 trong khi mục tiêu cũng là 0 thì không còn số nào ghi được |
| A2 | Nhận phần làm rõ quyền hết đúng ngày gia hạn. Phần nhánh trễ: hủy khi đó luôn vướng `REDUCTION_AFTER_DEADLINE` trước, giữ nguyên |
| A3 | Nhận: một bộ mục tiêu cho cả ba chỗ, bản đã khóa giữ nguyên, `validateProposeLines` nhận `minimumSeatsTotal` |
| B1 | Nhận: bỏ điều kiện "chưa có kỳ kế", đọc trước khi rút ngắn, gộp theo `id`, khoảng mới để trống ba cột kết thúc |
| B2 | Nhận, không cần migration: **dấu bỏ chọn** là một khoảng rỗng trên dòng cũ. Phần hủy `AS_DECIDED`: kỳ đã hủy không ghi được kỳ kế (`NOT_RENEWABLE` / `CANCELLED`) nên không nối lại được |
| B3 | Có sẵn trên `dev`, không do seat khẩn cấp ⟹ backlog 155 |
| C1 | Nhận: so với workspace hiện tại của dòng cũ, tách trước mọi nhánh |
| D1 | Nhận: `tx` tùy chọn, định nghĩa "giữ hôm nay", thứ tự chọn tác vụ |
| E1, F1 | Nhận |
| P1, P2, P3 | Nhận, trừ ý "prompt tự chặn": prompt chỉ gửi sau khi PR tài liệu vào `dev` |
| VD, MUT | Sửa payload, mốc ngày của VD-40 → 43, 46; barrier và oracle của MUT-54, 56, 58, 60, 63, 64, 66 |

## Lượt `20` — xác nhận hẹp sau khi sửa theo `19`

1 Critical, 6 Required, tất cả là ca biên của phần nối lại hoặc oracle của test.

| Mã | Xử lý |
| --- | --- |
| B2a | Nhận: điều kiện 4 so thêm `created_at`; VD-41(p) |
| B2b | Nhận: `changeIn` ghi dấu bỏ chọn trước khi đổi workspace; VD-41(o) |
| B1/T6 | Nhận: T6 chỉ đếm khi kỳ chưa có kỳ kế; VD-41(q) |
| A2 | Đúng, nhưng có sẵn trên `dev` và chỉ xảy ra với dòng 0 seat ⟹ backlog 156 |
| VD-41b, VD-42(c), MUT-52 | Nhận |

Phần sửa sau `20` do điều phối tự kiểm trên mã, **chưa có người thứ hai đọc** và chưa chạy thử vì chưa có mã. Dừng ở hai lượt: các điểm còn lại đều có VD và đột biến riêng, sai sẽ lộ khi Bảo dựng test. Điều phối soi kỹ R1c khi review.
