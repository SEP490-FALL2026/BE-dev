# Phản biện đối kháng — `feat/emergency-seat` @ `7f6e2b273` (base `f157091a7`)

Reviewer: Opus 5.6, 23/12/2026. Chỉ đọc; đột biến và test thử chạy trong worktree tạm `adv-es`, đã khôi phục (`git status` sạch). Test tái hiện nằm ở `scratchpad/adv-tests/adv-es*.integration-spec.ts` (chép vào `test/integration/licensing/` để chạy).

## Kết luận

Không tìm thấy đường nào cấp vượt số seat đã mua, nhân đôi quyền, tính sai tổng tiền kho hay nới quyền API. Có **1 lỗi mã làm route trả 500**, **1 mâu thuẫn trong SPEC chặn hủy thuê bao**, **1 màn hình điều chuyển báo sai** do GAP-4 sửa chưa hết, và tài liệu thứ tự khóa bị hỏng chữ. Bốn điểm này nên xử lý trước khi merge. Nhiều VD trong SPEC không có test mà PROGRESS không khai.

## 1. Phát hiện

| Mã | Mức | SPEC | Tệp:dòng | Tình huống | Kết quả thật | Kết quả đúng | Mới / có sẵn | Lỗi mã / SPEC | Cách sửa |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A-01 | **Phải sửa** | §5.1 bước 1–3, §5.2, §2.1 guard | `emergency-seat-renewal.service.ts:48-69` (chèn ở dòng 67) | Kỳ hết 31/12/2027, khoảng mở trên `L1`. 02/01/2028 chuyển thuê bao sang workspace `W2` ⟹ khoảng `[10/01/27, 02/01/28)` `WORKSPACE_CHANGED`. Sau đó IT ghi gia hạn trễ từ 01/01/2028 | **HTTP 500**, `23514 workspace_emergency_seats_line_mismatch`; không ghi được kỳ kế. Cả route một bước và route `/outcome`; đối chứng không đổi workspace ⟹ 200. **ĐÃ TÁI HIỆN** | Ghi được kỳ kế | Mới | Mã; SPEC không nêu ca này | Khoảng có `workspace_id` khác workspace của dòng đích: chỉ rút ngắn về `startDate`, giữ lý do, không chèn sang dòng mới, không tính vào `assertFits`. Tổng `idle + emergencySeat` không đổi. Thêm test |
| A-02 | **Phải sửa — hỏi Owner** | H6, §5.2 "`assertAllTakenBack` không đếm khoảng", VD-16(a) ↔ T6, VD-19b(c) | `renewal-seats-needed.policy.ts:3,105`; `renewal-seats-needed.service.ts:59`; `renewal-record.service.ts` `check` | Thuê bao mua 3, mọi quyền đã thu hồi, chỉ còn khoảng khẩn cấp. (a) IT ghi hủy qua route một bước. (b) Thuê bao 2 dòng, bỏ dòng chỉ còn khoảng (0 seat) | (a) **409 `CANCEL_NOT_ALLOWED`** (`seatsNeeded 1`, `activeSeatsToday 0`), gợi ý `REDUCE`. (b) **422 `LINE_QUANTITY_NOT_TARGET`** (`target 1`). Không khoảng ⟹ cả hai 201. **ĐÃ TÁI HIỆN** | Theo H6: ghi được, khoảng kết thúc `LINE_CLOSED` / `NO_NEXT_LINE`, có thông báo | Mới | SPEC mâu thuẫn; mã theo T6. VD-16(a) chỉ chạy route cũ `/outcome` nên xanh | Khuyến nghị: `cancelProblem` và mục tiêu dòng bằng 0 không tính khoảng khẩn cấp khi không còn nhu cầu nào khác. Phương án khác: giữ chặn, nhưng lỗi phải nói rõ do tài khoản khẩn cấp (`details.emergencySeats`). Hiện IT chỉ thoát được bằng cách tắt chiếm seat trước |
| A-03 | **Phải sửa** | GAP-4, VD-38 | `transfer-old-rights.service.ts:34-46` | `E` điều chuyển 02/01/2028; ghi gia hạn từ 01/01; quét thu hồi mở tác vụ trên bản mang sang | Chi tiết điều chuyển: `phase = REVOKING` nhưng quyền cũ ghi **`ENDED`, `revocation: null`**, trong khi tác vụ đang `QUEUED`. Ghi gia hạn trước ngày bắt đầu: ghi `HELD`, cũng không thấy tác vụ. **ĐÃ TÁI HIỆN** | `REVOKING` kèm `taskId` | Màn hình có sẵn; lệch với tác vụ là mới (base không mở tác vụ nào) | Mã: GAP-4 chỉ sửa 2 trong 3 nơi đọc ảnh chụp | Dùng `renewalCarryChainsOf` ở đây, lấy trạng thái của mắt xích còn hiệu lực cuối. Thêm test |
| A-04 | **Phải sửa** (tài liệu) | §3.2 | `docs/rules/database-business.md:132,142-144` | Đọc luật khóa tầng 7a, L1, L4 | Chữ hỏng thật trong tệp: "sau k?, d?ng v? g?i", "Writer c?a seat kh?n c?p…". L2 (khóa người) và L3 (dòng trước gói) không có trong đoạn này | Đọc được, đủ L1–L4 | Mới | Mã / tài liệu | Viết lại UTF-8. Sửa luôn chú thích còn ghi `FOR UPDATE` ở `workspace-responsible.service.ts:16` |
| A-05 | **Hỏi Owner** | H4 ↔ H6 | `subscription-renewal-auto.service.ts` `markExpired`; `subscription-period-lines.service.ts:116-120` | Kỳ hết 31/12, không tự gia hạn. 02/01 job đánh dấu hết hạn; 03/01 IT ghi gia hạn trễ từ 01/01 | 2 quyền thường sang kỳ kế liền mạch; khoảng khẩn cấp dừng ở 01/01 (`LINE_CLOSED`) và **không** sang. Workspace về `LINE_NOT_CHOSEN`, seat hiện là trống. **ĐÃ TÁI HIỆN** | SPEC đọc được hai nghĩa: H6 "hết hạn không gia hạn" hay H4 "ghi kỳ kế thì chuyển sang" | Mới | SPEC; coder không ghi GAP | Khuyến nghị: khi ghi kỳ kế, coi khoảng `LINE_CLOSED` kết thúc đúng `startDate` như khoảng đang mở. Hoặc giữ như hiện tại, vì đã có thông báo và cờ |
| A-06 | **Hỏi Owner** (GAP bỏ sót) | §4 "nơi khác đếm seat Trống K2 ⟹ GAP, dừng" | `budgets/cycle/baseline.service.ts:203`, `baseline.policy.ts:147` | Mua 3, 2 quyền, 1 khoảng; mở số liệu nền ngân sách năm | `sharedPoolUnallocated.seatsIdle = 1`, 3.720.000 đ/năm, trong khi kho báo trống 0. **ĐÃ TÁI HIỆN** ở tầng hàm (không qua HTTP) | Tiền vẫn phải nằm trong dự phòng kho, nhưng không gọi là seat trống | Chỗ đếm có sẵn; lệch là mới | SPEC sót; coder không ghi GAP | Đừng chỉ cộng khoảng vào `held`, vì dự phòng sẽ thiếu 3,72 triệu. Khuyến nghị tách trường `seatsEmergency` và giữ tổng tiền |
| A-07 | Nhỏ | §3.3 hàng "`OCCUPYING L` gửi `L` ⟹ giữ" | `emergency-seat-writer.service.ts:65-66` | Kỳ hết 31/12, chưa ghi kỳ kế. 05/01 IT đổi `identity`, FE gửi lại nguyên `subscriptionLineId = L` vừa đọc | **422 `EMERGENCY_LINE_NOT_SERVING`**; bỏ trường dòng ⟹ 200. **ĐÃ TÁI HIỆN** | 200, giữ khoảng | Mới | Mã lệch bảng §3.3 | Kiểm `keepsSelection` trước `requireServingLine` |
| A-08 | Nhỏ (backlog) | ngoài SPEC, liên quan GAP-4 | `assignment-end.service.ts` `end` | Ghi gia hạn trước (05/12/27, kỳ kế 01/01/28), `E` đã điều chuyển; IT hoàn tất thu hồi ngay 05/12 | Bản mang sang thành `[01/01, 02/01)`; quyền gốc vẫn hiệu lực tới 01/01/28, nên `E` còn được ghi giữ quyền 27 ngày. **ĐÃ TÁI HIỆN** trên nhánh | Quyền gốc kết thúc khi thu hồi xong | Có sẵn: mã `end` không đổi (SUY LUẬN, không chạy base). Trên base, điều chuyển còn không mở tác vụ | Mã có sẵn | Ghi backlog cho mọi nguồn thu hồi |
| A-09 | Nhỏ (hỏi) | H2 | — | Thuê bao đếm theo thành viên (`MEMBERS`): số seat bằng số quyền đang giữ | Chọn dòng gần như luôn 409 `EMERGENCY_LINE_FULL`, trừ khi IT ghi tăng seat của hãng trước. **SUY LUẬN** | Cần quyết định | Mới | SPEC không nói | Ghi vào tài liệu API, hoặc cho phép tăng 1 seat |
| A-10 | **Phải sửa** (test) | §9, §11 | xem mục 5 | VD bắt buộc không có test; đột biến lọt | — | — | Mới | Mã | Bổ sung test |

## 2. H1 → H13

| # | Kết quả | Chỗ kiểm |
| --- | --- | --- |
| H1 | Đúng | `emergency-seat-writer.service.ts:54-75` |
| H2 | Đúng; mọi đoạn được kiểm trước khi chèn | `:112-133`, `emergency_seat_line_fits` |
| H3 | Đúng; bật / tắt / xóa nhiều lần cùng ngày không chồng khoảng (đã chạy) | `emergency-seat.repo.ts` `end` |
| H4 | Đúng với gia hạn tay, tự động và chuỗi 2 kỳ kế (đã chạy); **lệch ở A-01**, chưa rõ ở A-05 | `emergency-seat-renewal.service.ts:48` |
| H5 | Đúng | `emergency-seat-renewal.service.ts:17` |
| H6 | **Lệch ở route một bước (A-02)**; hết hạn và đổi workspace đúng | `subscription-period-lines.service.ts:86-120` |
| H7 | Đúng | `workspace.mapper.ts:66-71` |
| H8 | Đúng | `plan-workspace.service.ts` |
| H9 | Đúng; ca (a2), (a3) thiếu test | `workspace.mapper.ts:36`, `role-duties.policy.ts` |
| H10 | Đúng tổng tiền, làm tròn, `null`; **số liệu nền ngân sách lệch (A-06)** | `shared-pool-line.policy.ts:191-227` |
| H11 | Đúng | `emergency-seat.policy.ts:32` |
| H12 | Đúng | `assignment.policy.ts:88`, `assignment-carry.repo.ts` |
| H13 | Đúng ở lịch VD-37, VD-38; bước đọc lại người không test nào bảo vệ (C1, C2) | `renewal-people-lock.service.ts` |

## 3. GAP-1 → GAP-5

| GAP | Ý kiến |
| --- | --- |
| 1 | Đồng ý. Thêm mốc `ledger_opened_on` đúng với H2. S1 (quyền thường) vẫn thiếu mốc này, có sẵn trên base ⟹ nên ghi backlog |
| 2 | Đồng ý (thật ra là T11, không phải T3): bản xem trước tính đỉnh nên phải thấy khoảng tương lai |
| 3 | Đồng ý. `carryToNextPeriod` chỉ có `createFromRequest` gọi; mang sang đúng 1 kỳ, như base |
| 4 | Đồng ý hướng, **chưa đủ**: còn A-03. Không thấy thu hồi nhầm: chuỗi chỉ nối `RENEWAL_CARRY`, cùng người, nối ngày; quyền đã có ngày kết thúc bị loại; quét lần hai không tạo thêm |
| 5 | Đồng ý |

**GAP coder không ghi:** A-02, A-05, A-06; và việc bỏ một số VD.

## 4. Đột biến (không trùng MUT-1…50)

| Đột biến | Kết quả |
| --- | --- |
| B2 `seatsToCarry`: `valid_until >=` thay `>` | Bắt được (unit) |
| B4 KPI-4 bỏ lọc theo dòng | Bắt được (unit) |
| B5 tập khóa bỏ người ghi | Bắt được (unit) |
| B6 `NO_PRICE` trả 0 thay `null` | Bắt được (unit) |
| B8 `vacancyOf` không đếm khoảng | Unit lọt, integration bắt được |
| C10 không truyền `carrySeats` sang catalog | Bắt được (VD-14 HTTP) |
| C1 `RenewalRecordService.record` bỏ `confirm` (L2 bước 4) | **LỌT** |
| C2 gia hạn tự động bỏ `confirm` | **LỌT** |
| C3 chuỗi điều chuyển bỏ điều kiện `RENEWAL_CARRY` (sẽ thu hồi cả quyền được tiếp tục bằng Request mới) | **LỌT** ở 3 bộ |
| C5 `occupiedThrough` bỏ kiểm các đoạn liền nhau | **LỌT** ở 2 bộ |
| C6 nhập baseline không lọc theo gói | **LỌT** |
| C7 `lockForwardPeriods` bỏ đọc lại (L4 bước 3) | **LỌT** |
| B9 luồng cấp không thử lại khi kỳ kế đổi | **LỌT** (unit + integration) |
| C9 audit đảo `emergencySeatLineId` before / after | **LỌT** ở 2 bộ |
| B7 nhiều dòng, một dòng `null` ⟹ coi là 0 | **LỌT**, dù VD-10d yêu cầu đúng test này |
| B10 `23514 …_capacity` không ánh xạ 409 | **LỌT** |

Không tính: C4, C8 tương đương về hành vi; B1 gần trùng MUT-38; B3 (bỏ khóa 7a ở writer) chỉ chạy unit, lọt, chưa kết luận.

## 5. Test thiếu hoặc yếu

- **Không có test:** VD-10c, VD-14b, VD-15b, VD-15e, VD-34(c), VD-34(e), VD-34(k) chiều chọn trước rồi ghi, VD-21(a2), VD-21(a3), VD-16(b) qua job, vế `evaluatePeriodCosts` của VD-10d. PROGRESS không khai. Tôi đã tự chạy VD-15e, VD-16(b), VD-34(e): hành vi đúng.
- **Yếu:** VD-16(a) chỉ chạy route cũ, che A-02. VD-13, 13b, 15, 15c, 15d, 35 và nhóm VD-27 gọi thẳng `recordNextPeriod` với `carrySeats` tự dựng, trong khi SPEC §9 bắt VD-13b, 15, 15c, 15d, 35 đi qua `RenewalOutcomeService.record`.
- **Kỳ vọng cũ bị sửa:** số vai 6 → 7, thứ tự khóa thêm `lockLinesOf`, dữ liệu seed: đều có lý do trong SPEC. Không thấy sửa để cho xanh.

## 6. API

Route và vai không đổi. Thứ tự lỗi đúng §3.1 (422 → 404 → 422 → 409), sau kiểm người phụ trách và phiên bản. Không thấy `identity` lộ thêm: audit nghỉ việc chỉ thêm id và tên workspace, thông báo không có `identity`. DTO đọc bằng mắt; độ khớp với `openapi.json` chưa tự sinh lại.

## 7. Chưa kiểm

- Migration trên DB thật, 25 bộ integration, CI / nightly: theo phiên chính, tôi không chạy lại.
- Chỉ đọc lướt diff seed; không chạy seed.
- Không dựng lịch khóa song song mới; phần khóa xét bằng đọc mã.
- Không chạy base để đối chứng A-08. A-06 không gọi qua HTTP.
