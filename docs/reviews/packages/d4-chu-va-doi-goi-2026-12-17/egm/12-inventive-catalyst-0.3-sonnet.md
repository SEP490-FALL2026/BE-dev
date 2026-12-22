# EGM Đợt 4 — 12-inventive-catalyst (Sonnet, SPEC/PLAN 0.3) — nguyên văn

# Review R9, vai egm-inventive-catalyst, SPEC/PLAN Đợt 4 bản 0.3

Tôi đã đọc SPEC, PLAN, `egm/05` (bản 0.2), `D16-AW` và `D16-AY` trong DECISIONS. Về code BE, tôi chỉ xem `assignment-chain.repo.ts`, `subscription-renewal-seat.repo.ts` và các spec khóa của `provisioning/tasks`. Checkout BE có thể cũ hơn `ff441d1aa`, nên các `tệp:dòng` bên dưới cần đối chiếu lại trên SHA bắt đầu.

## Mâu thuẫn thật và đánh giá hướng 0.3

Mâu thuẫn là: quyền mới phải giữ seat ngay lúc mở, nhưng không được trùng ngày với quyền cũ `L` cho tới lúc hoàn tất.

Hướng 0.3 giải bằng "giữ chỗ bằng hàng chờ `R`, miễn EXCLUDE khi còn chờ, `L` sống tới `completedOn`". Hướng này loại được P1–P4 của EGM 0.2. Thất bại hoặc hủy chỉ còn là việc hủy `R`, không còn hoàn tác `L`. Hiện không có sự đảo ngược thời gian.

Tuy vậy, mâu thuẫn chỉ được chuyển chỗ chứ chưa mất. Nó từ "hai hàng chồng ngày" sang "bất biến không đơn trị nằm trong biểu thức EXCLUDE". Từ đây trở đi, "mỗi người–kỳ một hàng mỗi ngày" chỉ còn đúng với biểu thức `CASE WHEN switch_source… THEN granted_on`, không còn đúng với cột thô `valid_from`/`valid_until`.

## Blocker

### B1. Miễn EXCLUDE khi chờ để hở cho hàng thường chen vào, rồi hoàn tất vỡ bằng `23P01`

- **Vị trí:** §4.1, §6 bước 5, §4.4 ca (ii), VD-7, VD-16.
- **Vấn đề:**
  - Trong lúc `R` chờ, `R` miễn cả hai EXCLUDE, và EXCLUDE chỉ so `L` với các hàng khác.
  - `L` chỉ chặn hàng thường chừng nào `L` còn sống. Ví dụ: `RETURN` của `L` hoàn tất (ca ii) hoặc `L` bị thu hồi vì nghỉ việc. Sau đó cùng người đó có thể nhận một grant thường `N` trên cùng kỳ `S` bằng gói thứ ba.
  - `N` hợp lệ vì `L` đã kết thúc và `R` được miễn. Cùng cơ chế đó cho phép `N` dùng cùng `normalized_account_identifier` mà `identifier_no_overlap` không chặn.
  - Khi IT hoàn tất `R`, `recordGranted(R)` làm `R` chịu EXCLUDE từ `completedOn`. Nó đụng `N` và nổ `23P01` giữa giao dịch hoàn tất.
  - SPEC chưa có ca nào cho tình huống này. VD-7 chỉ nói "cấp thường 200".
  - Đây là vùng nhạy cảm (quyền và tiền). Lỗi có thể là 500 thô, hoặc làm tác vụ không bao giờ hoàn tất được dù IT đã đổi xong ở hãng.
- **Đề xuất, chọn một trong hai:**
  1. Chặn từ lúc mở. Mọi lần ghi hàng `PERSONAL` trên `(subscription, employee)` hoặc cùng `normalized_account_identifier` phải bị từ chối khi tồn tại `R` chờ, bằng một kiểm trong grant writer dưới khóa nhân viên `FOR SHARE` và khóa kỳ đã giữ.
  2. Thêm EXCLUDE thứ ba cho nhóm "R chờ + hàng thường cùng người–kỳ không phải `L`", tức là so `R` với mọi hàng khác trừ `L`.
- **Bắt buộc kèm theo:** ở cả hai cách, ca hoàn tất phải bắt `23P01` và trả 409 có mã (vd. `SWITCH_SOURCE_CHANGED` `reason = SUPERSEDED`). Thêm VD và MUT cho ca này.
- **Rủi ro kèm theo:**
  - Cách 1 thêm một điều kiện chặn vào luồng cấp chung, nên có nguy cơ hồi quy luồng cấp thường.
  - Cách 2 thêm một chỉ mục EXCLUDE nữa trên bảng nóng và khó đọc.
  - Hai cách đều làm hợp đồng "người nhận không được cấp thứ hai" phức tạp hơn.

## Major

### M1. Đọc "một hàng mỗi người–kỳ mỗi ngày" mà SPEC để coder tự tìm trong `PROGRESS`

- **Vị trí:** §10 "Đọc theo cặp người–kỳ", PLAN Rủi ro dòng 1.
- **Vấn đề:**
  - Đây là vùng tiền và quyền, và SPEC quy định "đổi kết quả ⟹ GAP, dừng". Nếu coder tự dựng danh sách rồi dừng ở nhiều chỗ, Đợt 4 sẽ không chạy trơn được.
  - Ít nhất vài truy vấn đã thấy trên checkout sẽ thấy đủ hai hàng `L` và `R` khi `R` chờ:
    - `SubscriptionRenewalSeatRepo.notEndedBy` (`subscription-renewal-seat.repo.ts:37-53`) không lọc `granted_on`.
    - `countHeldOn` (`:69-79`) đếm theo `valid_from <= day`.
    - `expiry-renewal-window.repo.ts:40` chỉ lọc `valid_until IS NULL`, không lọc `granted_on`.
  - `countHeldOn` đếm `R` từ ngày mở. Sau khi hoàn tất, `R.valid_from` sớm hơn `L.valid_until`, nên đọc theo cột thô vẫn thấy hai hàng chồng nhau vĩnh viễn trong `[ngày mở, completedOn)`. Chỉ `seatHeldRange` và biểu thức EXCLUDE dùng `granted_on`.
- **Đề xuất:**
  - Điều phối chạy `git grep` trên mọi truy vấn có `license_assignments` kèm `(subscription_id, employee_id)`, `valid_from` hoặc `normalized_account_identifier` ngay trước khi giao. Đưa danh sách và quyết định từng truy vấn (đếm `R` hay không) vào SPEC.
  - Khuyến nghị quy ước chung: "hàng chờ có `switch_source_assignment_id` và `granted_on IS NULL` không được tính vào các phép đếm theo người–kỳ". Quy ước này là một hàm hoặc view dùng chung, không phải bộ lọc rải rác.
- **Rủi ro kèm theo:** thêm một helper chung là thêm một điểm phải nhớ gọi. Mỗi truy vấn sót vẫn đếm đôi.

### M2. Dựng lại hai EXCLUDE bằng biểu thức `CASE` đổi ngữ nghĩa của toàn bảng

- **Vị trí:** §6 bước 5.
- **Vấn đề:** Hàng thường dùng `valid_from`, hàng `R` dùng `granted_on`. Từ đây biểu thức chỉ mục và dữ liệu thô tách nhau, và mọi nơi sau này đọc `valid_from` để suy luận "ai giữ gì ngày nào" đều phải biết ngoại lệ.
- **Đề xuất (Cheap Dispensables + giữ nguyên EXCLUDE ngày):**
  - Lúc hoàn tất, thay vì sửa `granted_on` của `R` thành `completedOn` rồi để `valid_from` mãi sớm hơn, ghi một hàng mới `R′` với `valid_from = completedOn`, `granted_on = completedOn`, `predecessor_id = L`.
  - `R` chờ coi như hàng giữ chỗ và được kết thúc rỗng (`valid_until = valid_from`).
  - EXCLUDE chỉ cần thêm vế `WHERE … AND NOT (switch_source_assignment_id IS NOT NULL AND granted_on IS NULL)`, và biểu thức ngày không đổi.
  - Sau hoàn tất mọi cột thô nhất quán, và chuỗi `predecessor_id` vốn có (`liveSuccessorOf`, `forwardSubscriptionsHeldFrom`) tự mô tả `L → R′`.
- **Rủi ro kèm theo:**
  - `provisioning_tasks.assignment_id` phải chuyển sang `R′`, nên ảnh hưởng mọi nơi đọc `task.assignment`. Có thể đụng cả `seat_changes` và audit.
  - Ngữ nghĩa của hàng `R` bị hủy rỗng cần phân biệt với `cancelled_at`, để báo cáo không đếm đây là một lần hủy.
  - Nếu Owner/điều phối thấy rủi ro này lớn hơn M1, giữ hướng 0.3 và chỉ vá M1 bằng quy ước đếm.

### M3. Chốt chặn (iii) khó tới và chỉ được kiểm bằng dữ liệu làm giả

- **Vị trí:** §4.4 bước 2 (iii), VD-14 (c), MUT-6.
- **Vấn đề:**
  - Câu "luồng bình thường không tới được" dựa vào hai chặn: (b2) lúc mở, và `SEATS_HAVE_OPEN_TASKS` lúc ghi kết quả gia hạn. Theo `notEndedBy:47-48`, chặn thứ hai hoạt động vì `R` tự là một seat có tác vụ mở.
  - Chặn này chỉ đúng chừng nào truy vấn đó còn đếm `R`. Nếu M1 làm "`R` chờ không được đếm" thì chính chặn gia hạn có thể bị tắt ngầm.
  - Nhánh (iii) có thể đạt được qua nhiều nguyên nhân khác (`L.valid_until` đặt ở tương lai bởi các đường thu hồi đã mở rồi rút). VD-14 (c) tạo trạng thái đó bằng SQL, không bằng luồng thật.
  - Còn một ca chưa nói: `liveSuccessorOf` đòi `valid_until IS NULL`. Khi `L` đã có `valid_until` tương lai lúc mở, hàm trả `NULL` và điều kiện (b) "L tồn tại" sai. SPEC không nói rõ mã nào trả về.
- **Đề xuất:** giữ nhánh (iii) nhưng (1) ghi rõ trong M1 rằng `R` chờ vẫn phải được đếm trong kiểm `SEATS_HAVE_OPEN_TASKS`; (2) thêm một VD đạt (iii) bằng luồng thật (vd. mở thu hồi nghỉ việc có hạn tương lai rồi rút); (3) ghi rõ mã lỗi cho `L` đã có `valid_until` tương lai lúc mở (đề xuất `SOURCE_ENDING`).
- **Rủi ro kèm theo:** thêm một `reason` mới trong enum lỗi, nên FE phải cập nhật.

### M4. Khóa Request muộn: chứng minh mới ở một đường, chưa đủ cho các đường Requests khác

- **Vị trí:** §8.1 (câu "An toàn vì mọi luồng khóa Request…"), VD-17 (b).
- **Vấn đề:**
  - Hoàn tất khóa `L`/`R` (tầng 8) rồi mới khóa Request (tầng 4) ở `reportOutcome`.
  - Mọi đường Requests-side vừa giữ Request vừa ghi `R` (huỷ do nghỉ việc/điều chuyển trong `beneficiary-gone-cancellation.service.ts` và `departure-cancellation.service.ts`, đường IT hủy) đảo ngược thứ tự này (4 → 8) nếu chúng khóa Request trước rồi gọi `AssignmentService.cancel`.
  - Lập luận của SPEC "chúng khóa tác vụ cấp (3a) trước" chỉ được kiểm bằng VD-17 (b) ở đường người gửi rút. Hai đường nghỉ việc và điều chuyển (VD-15) chạy tuần tự trong test, không tranh khóa.
- **Đề xuất:** thêm VD-17 (c): hoàn tất song song với quét nghỉ việc, và VD-17 (d) với đường hủy của IT. Ghi trong SPEC danh sách từng đường khóa Request cho một Request `GRANT` đang có tác vụ cấp.
- **Rủi ro kèm theo:** VD race tốn thời gian CI và dễ chập chờn nếu không dùng `waitForLockWaiters`.

## Minor

### m1. `R` kế thừa `expected_end_date` của `L`?
- **Vị trí:** §4.3, §4.4.
- **Vấn đề:** SPEC không nêu `R` (quyền có thời hạn) lấy ngày kết thúc từ Request mới hay từ `L`.
- **Đề xuất:** ghi một câu rõ ràng, và một VD với `L` có thời hạn.

### m2. Mốc đồng hồ `GHOST_SEAT_NEW_ASSIGNMENT_GRACE_DAYS`
- **Vị trí:** §3.3, §4.4.
- **Vấn đề:** Ngày bắt đầu dùng của `R` là `granted_on`, nên đồng hồ "chưa xét seat mới cấp" chạy lại từ `completedOn`. Điều này đúng ý nhưng chưa được SPEC khẳng định, và chưa có test.
- **Đề xuất:** thêm một dòng vào VD-2 hoặc VD-10.

### m3. `identifier_no_overlap` không có điều kiện `employee_id`
- **Vị trí:** §6 bước 5.
- **Vấn đề:** Vế miễn dùng chung cho cả hai EXCLUDE. Với hàng `R` chờ, một người khác dùng cùng tài khoản vẫn bị `L` chặn nhưng sau khi `L` kết thúc thì không (cùng cơ chế B1).
- **Đề xuất:** gộp vào cách xử lý B1.

### m4. PLAN thiếu `MUT` cho B1 và M4
- **Vị trí:** §9, PLAN Làn S.
- **Đề xuất:** thêm hai đột biến: "không bắt `23P01` lúc hoàn tất", "đảo thứ tự khóa Request".

## Cách giải khác ít rủi ro hơn

- **Giữ chỗ không có hàng Assignment (B của EGM 0.2, nay là D4-11 B):** an toàn nhất cho đọc thô và EXCLUDE, vì không đổi biểu thức nào. Nhược điểm Owner đã nêu: phải sửa trigger sức chứa và `ProvisioningTask.assignmentId` cho phép rỗng. Owner đã chọn A nên không đề nghị đổi.
- **Biến thể "hàng `R′` lúc hoàn tất" (M2):** giữ ý tưởng hàng chờ nhưng loại biểu thức `CASE`. Đổi lại là rủi ro chuyển `task.assignment_id`.
- **Không giữ chỗ, chỉ kiểm lúc mở rồi cấp lúc hoàn tất:** đơn giản nhất nhưng seat đích có thể bị bán trong lúc IT đã đổi xong ở hãng. Chỉ phù hợp nếu Owner chấp nhận rủi ro đó. Không khuyến nghị.

## Kết luận

Hướng 0.3 giải đúng mâu thuẫn thời gian, nhưng B1 là một lỗ thật trong ràng buộc DB ở vùng nhạy cảm, còn M1 làm SPEC phụ thuộc vào việc coder tự phát hiện. Cần sửa B1 và liệt kê M1 vào SPEC trước khi giao.

Tệp liên quan:
- `D:/FPT/FALL2026/Code/_docs-1217/docs/reviews/packages/d4-chu-va-doi-goi-2026-12-17/SPEC.md`
- `D:/FPT/FALL2026/Code/_docs-1217/docs/reviews/packages/d4-chu-va-doi-goi-2026-12-17/PLAN.md`
- `D:/FPT/FALL2026/Code/BE-dev-software-license-management/src/modules/licensing/subscription-renewal/subscription-renewal-seat.repo.ts`
- `D:/FPT/FALL2026/Code/BE-dev-software-license-management/src/modules/licensing/seat-history/assignment-chain.repo.ts`
- `D:/FPT/FALL2026/Code/BE-dev-software-license-management/src/modules/licensing/expiry/expiry-renewal-window.repo.ts`

**Chưa giao code được**
