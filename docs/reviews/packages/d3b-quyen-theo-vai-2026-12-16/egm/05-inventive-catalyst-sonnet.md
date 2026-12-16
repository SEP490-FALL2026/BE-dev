# EGM Đợt 3b — vòng inventive-catalyst (Sonnet) — nguyên văn — 16/12/2026

# Đánh giá egm-inventive-catalyst (REVIEW) — SPEC/PLAN Đợt 3b, quyền theo vai R8 (0.1)

Phạm vi: tôi đọc SPEC, PLAN và các dòng D16-I/P/U/Z/AD/AG/AH/AI trong DECISIONS. Tôi chưa mở `src/`, nên không kiểm được các trích dẫn code của SPEC (số dòng, tên hàm, trigger DB). Phát hiện 5 và 6 phụ thuộc vào những điều SPEC không nêu rõ về code và DB.

Các quyết định Owner (D16-AD không dùng listener, D16-AG chấp nhận rủi ro cổng thu hồi, D16-AI Q1, D16-Z) là ràng buộc. Tôi không đề nghị đảo chúng. Tôi chỉ đề nghị chuyển đổi để loại bỏ mâu thuẫn bên trong phạm vi các quyết định đó.

## Phát hiện

**1. Major — Quyền phải đi theo vai ngay, nhưng không được khóa trong giao dịch đổi vai**

- Trích SPEC §1 "Không làm: listener đổi vai trong giao dịch đổi vai" và §3.5 "chờ 5 phút, lượt kế 60 phút sau khi lượt trước xong". D16-AD thêm hạn `REVOCATION_DUE_WORKING_DAYS`.
- Mâu thuẫn: người đã thôi vai vẫn giữ ghế và tài khoản khoảng 60 phút cộng thời gian lượt quét, rồi thêm N ngày làm việc tới hạn thu hồi. Muốn rút ngắn thì phải nhúng vào giao dịch đổi vai, mà SPEC đã bỏ đường này vì vòng chờ khóa (`egm/11`). Cửa sổ lộ quyền là cái giá của việc dùng polling thay cho sự kiện.
- Chuyển đổi: **Intermediary + Segmentation (outbox).**
  - Giao dịch đổi vai chỉ `INSERT` một dòng `role_change_outbox(employee_id, at)`, không khóa thêm bảng licensing nào.
  - `RoleRightEndSweeper` đọc outbox sau commit và xử lý các `employee_id` đó trước. Lượt quét toàn bảng 60 phút giữ vai trò lưới an toàn.
  - `holderStillApprover` đã được đọc lúc trả (§3.2), nên "quyền hiệu lực" có thể coi là giá trị suy diễn lúc đọc, tách khỏi ghế vật lý đã thu hồi.
- Phí phụ: thêm một bảng outbox, cần idempotency (VD-20 đã có) và dọn dòng cũ. Thu hồi vẫn bất đồng bộ nên cửa sổ rút xuống gần 0 nhưng không bằng 0.

**2. Major — Thu hồi phải hoàn tất, nhưng một dòng `ROLE_ENDED` chặn cả gia hạn thuê bao**

- Trích SPEC §3.4 "Ghế có tác vụ thu hồi mở (kể cả `ROLE_ENDED`) ⟹ gia hạn trả 409 `SEATS_HAVE_OPEN_TASKS`", VD-26.
- Mâu thuẫn: việc thôi vai của một người (Super Admin quyết định, ngoài tầm IT) làm 409 cả đợt gia hạn của thuê bao cho mọi người khác, trong tối đa N ngày làm việc. Hai quy trình độc lập bị buộc vào nhau.
- Chuyển đổi: **Segmentation + Taking Out.**
  - Hàng có tác vụ `ROLE_ENDED` sống không được tính vào tập carry nên không chặn gia hạn.
  - Hàng cũ đóng theo kỳ, tác vụ `REVOKE` vẫn chạy trên ghế vật lý.
  - Hoặc thu hẹp điều kiện chặn thành "chỉ chặn khi tác vụ thuộc nguồn khác `ROLE_ENDED`".
- Phí phụ: `carry` phải đọc trạng thái tác vụ (thêm join và nhánh test). Cần xem lại chỗ nào của gia hạn giả định ghế đã trống.

**3. Major — Quyền cấp hôm nay phải còn sau gia hạn, nhưng Q1 buộc IT chờ qua kỳ**

- Trích SPEC §3.1 bước 6 "409 `ROLE_RIGHT.NEXT_PERIOD_RECORDED`", Q1 "IT cấp sau khi kỳ mới bắt đầu".
- Mâu thuẫn: Người duyệt chi cần quyền ngay. Cấp ngay thì phải xử lý ghế kỳ kế (khóa kỳ kế, mã hết ghế kỳ kế), đúng thứ Owner đã bỏ vì phức tạp. Hệ quả là quyền bị từ chối từ lúc ghi kỳ kế tới ngày bắt đầu kỳ, có thể dài.
- Chuyển đổi: **Preliminary Action.**
  - Cấp bình thường ở kỳ hiện tại, rồi để bước bù carry idempotent theo cờ `role_right` chạy khi kỳ kế bắt đầu (cờ đã chép vô điều kiện ở §3.4).
  - Vì Q1 đã chốt, đây chỉ là phương án nếu Owner mở lại. Nếu giữ Q1, thêm `details.retryAfter = nextPeriodStart` vào lỗi 409 để IT biết ngày cấp lại được.
- Phí phụ: bước bù carry là một đường ghi ngoài giao dịch gia hạn. Phương án giữ Q1 chỉ thêm một trường trả về.

**4. Major — Bằng chứng phải đọc được khi khóa K4 đã về kho, nhưng ACL đọc dựa vào người phụ trách hiện tại**

- Trích SPEC §3.3 "dùng `role_right_lot_id` nên vẫn đúng sau khi khóa đã về kho", VD-18.
- Mâu thuẫn: `role_right_lot_id` đã bỏ phụ thuộc vào khóa, nhưng ACL vẫn tính IT phụ trách hiện tại của lô hoặc thuê bao.
  - Nếu phụ trách đổi người, IT đã ký bằng chứng mất quyền đọc tệp của chính mình. Người mới lại đọc được bằng chứng cấp trước khi họ nhận.
  - Nếu `findLot(role_right_lot_id)` trả rỗng (lô xóa mềm hoặc xóa), bằng chứng bị khóa vĩnh viễn.
- Chuyển đổi: **Preliminary Action (chụp ảnh lúc cấp).**
  - Ghi `granted_by_employee_id` và bản chụp `responsible_it_admin_employee_id` bất biến lúc cấp.
  - ACL = Super Admin ∪ IT phụ trách hiện tại ∪ IT đã cấp.
  - FK lô dùng `ON DELETE RESTRICT`.
- Phí phụ: thêm cột bất biến vào `license_assignments` (đưa vào guard M2). Q3 phải nới nhẹ, vì Owner chốt "Super Admin + IT phụ trách nguồn" nên "IT đã cấp" cần xin chốt.

**5. Minor — Ghế phải đếm đủ, nhưng không được đếm kép: cột `role_right_lot_id` chép qua gia hạn trong khi K4 "không có kỳ"**

- Trích SPEC §3.1 bước 6 "(K4 không có kỳ.)", §3.4 "chép thêm `role_right` và `role_right_lot_id` vô điều kiện", VD-23 "cùng `role_right_lot_id`".
- Mâu thuẫn nội tại:
  - Nếu hàng K4 có `subscriptionId = null` thì không đi qua `carry` theo thuê bao, và VD-23 chỉ đúng cho K2 (khi đó cột lô luôn null).
  - Nếu K4 có carry qua đường nào đó thì "không có kỳ" sai, và một khóa có thể bị đếm kép trên hai Assignment.
- Chuyển đổi: **Segmentation theo nguồn.**
  - Làm rõ trong SPEC carry áp dụng cho K2, K4 hay cả hai.
  - Nếu có K4 carry, chặn đếm kép ở DB bằng partial unique `license_key_assignments(license_key_id) WHERE released_at IS NULL`, và tách VD-23 thành hai VD.
- Phí phụ: cần xác nhận với code `AssignmentCarryRepo` (tôi chưa mở). Đây là vùng nhạy cảm nên theo D16-AF coder sẽ dừng và hỏi.

**6. Minor — Phải tuần tự hóa hai lượt cấp cùng gói, nhưng DB đã chặn chồng ngày nên `employees FOR UPDATE` có thể quá nặng**

- Trích SPEC §3.1 bước 2 "tuần tự hóa hai lượt ghi cho cùng người (kiểm `ALREADY_HELD` theo gói)", bước 8 "`OVERLAP` ⟹ 409 `ALREADY_HELD`".
- Mâu thuẫn: `OVERLAP` do DB chặn, nên nếu ràng buộc đó phủ (employee, plan) thì cặp "kiểm tra + khóa ứng dụng" ở bước 2 là thừa.
  - Khóa `employees FOR UPDATE` giữ suốt giao dịch (tệp, lô, khóa license), chặn mọi sửa hồ sơ nhân viên và mọi khóa `FOR SHARE` khác.
  - Nếu ràng buộc DB chỉ phủ trong cùng thuê bao (VD-10 gợi ý cần kiểm tay khi khác thuê bao) thì khóa là cần.
- Chuyển đổi: **Extraction vào DB.**
  - Dùng exclusion constraint hoặc partial unique `(employee_id, plan_id) WHERE kind='PERSONAL' AND failed_at IS NULL AND cancelled_at IS NULL`.
  - Hạ khóa xuống `FOR NO KEY UPDATE` hoặc `FOR SHARE`.
  - MUT-4 chuyển thành "bỏ ràng buộc DB".
- Phí phụ: thêm một migration (vùng nhạy cảm), cần chắc hàng cũ không vi phạm. Nếu giữ thiết kế hiện tại thì phải làm rõ trong SPEC phạm vi thật của ràng buộc `OVERLAP`.

**7. Minor — Thu hồi phải kịp thời, nhưng vai bật/tắt làm mất quyền oan**

- Trích SPEC §3.5 bước 1 "Còn giữ vai ⟹ bỏ qua"; VD-21 chỉ phủ trường hợp "được cấp lại trước lượt quét".
- Mâu thuẫn: nếu A được cấp lại vai sau khi sweep đã mở `ROLE_ENDED`, tác vụ vẫn chạy tới hạn và thu quyền của người đang là Người duyệt chi. VD-25 chỉ nói chuyện lý do `DEPARTURE` bị hủy.
- Chuyển đổi: **Blessing in Disguise + Self-Service.**
  - Cùng sweeper chạy hai chiều: gặp hàng có lý do `ROLE_ENDED` mà holder lại giữ vai thì rút lý do đó. Tác vụ hết lý do thì hủy.
  - Hoặc thêm đệm ngắn ("vai mất liên tục ≥ N giờ") trước khi mở.
- Phí phụ: thêm luật rút lý do trong `RevocationService` (vùng dùng chung BL-D3-1). Đệm làm tăng cửa sổ ở phát hiện 1, nên chọn một trong hai.

**8. Minor — Hai đường lấy khóa K4 phải song song, nhưng `ORDER BY id LIMIT 1 FOR UPDATE` có thể trả rỗng giả khi tranh chấp**

- Trích SPEC §3.1 bước 5 "`lockFreeOfLot` … `ORDER BY id LIMIT 1 FOR UPDATE`".
- Mâu thuẫn: ở READ COMMITTED, nếu một giao dịch khác đang giữ khóa dòng đó thì truy vấn đợi rồi đánh giá lại, có thể trả 0 dòng dù lô còn khóa khác. Khóa lô (6a) hiện tuần tự hóa nên rủi ro chỉ có nếu tồn tại đường lấy khóa không qua `lockLot`.
- Chuyển đổi: **Dynamics.** Dùng `FOR UPDATE SKIP LOCKED` và thêm test chứng minh mọi đường lấy khóa đều qua `lockLot`.
- Phí phụ: `SKIP LOCKED` có thể trả `NO_FREE_KEY` khi khóa duy nhất đang bị giữ tạm. Nên coi là lỗi thử lại chứ không phải lỗi nghiệp vụ.

**9. Minor — Chi phí phải có chủ, nhưng "Chưa phân bổ" vĩnh viễn nên quyền theo vai thành khoản ẩn**

- Trích SPEC §3.6 "`costCenterId = null` khi `roleRight` — mọi ngày của đoạn, kể cả sau thôi vai chờ thu hồi", VD-27.
- Mâu thuẫn: ghế K2 là tiền thật nhưng không thuộc phòng nào, ghế K4 không tính gì (D16-Z). Báo cáo chi phí không lọc được "ghế nào là quyền theo vai". Quyết định phân bổ đã chốt (D16-P), nên ở đây chỉ nêu rủi ro quan sát.
- Chuyển đổi: **Segmentation (nhãn thay vì phòng).** Giữ `costCenterId = null` và thêm chiều `allocation_reason = 'ROLE_RIGHT'` cho dòng seat-month, không đổi số tiền hay ngân sách.
- Phí phụ: thêm một cột hoặc chiều ở `SeatToCharge` và seat-month, tăng phạm vi T5.

## Không thấy mâu thuẫn giả

- Thứ tự khóa `employees → app_users → …` giải đúng mâu thuẫn "tuần tự hóa" với "tránh vòng chờ" (SPEC §3.1 bước 2, §7), ngoài độ nặng ở phát hiện 6.
- `role_right_lot_id` là cách giải đúng cho "đọc bằng chứng sau khi khóa về kho", ngoài ACL ở phát hiện 4.
- Sức chứa K2 do DB giữ, không đếm lại ở ứng dụng (§2): tránh đếm kép đúng cách.

## Kết luận

SPEC 0.1 mới giải một nửa số mâu thuẫn: phát hiện 1–4 (cửa sổ lộ quyền, gia hạn bị chặn, Q1, ACL bằng chứng) nên xử lý trước EGM, và phát hiện 5 phải làm rõ trước khi giao code.
