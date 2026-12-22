# EGM Đợt 4 — 05-inventive-catalyst (Sonnet, SPEC/PLAN 0.2) — nguyên văn

# Review R9 — SPEC/PLAN Đợt 4 bản 0.2 (egm-inventive-catalyst, REVIEW)

Tôi không sửa tệp nào. Các điểm dưới đây chỉ dựa trên các tệp đã đọc, gồm SPEC, PLAN, migration `20261113000600`, `assignment-end.service.ts`, `provisioning-replacement.service.ts`, `forwardSubscriptionsHeldFrom` và trigger ở `20261231005200`. Chỗ nào chưa xác minh được, tôi ghi rõ.

## 1. Mâu thuẫn thật và hướng SPEC chọn

**Mâu thuẫn.** Ràng buộc EXCLUDE `personal_no_overlap` (`COALESCE(subscription_id, plan_id)`, `employee_id`, `daterange(valid_from, valid_until, '[)')`) đòi mỗi người chỉ có một quyền cá nhân tại mỗi thời điểm trên mỗi thuê bao. Luồng cấp lại đòi quyền mới tồn tại ngay lúc mở tác vụ, tức trước khi IT làm xong và trước khi quyền cũ được thu hồi.

**Hướng SPEC chọn** là tách theo thời gian. Quyền cũ `L` kết thúc ngay lúc mở tác vụ, và nếu tác vụ thất bại hoặc bị hủy thì `L` được mở lại. Xung đột với ràng buộc biến mất, không cần migration. Hướng này đúng ở mặt kỹ thuật. Failure ghi `valid_until = valid_from` (`assignment.repo.ts:156`) nên hàng thất bại là khoảng rỗng, không chồng ngày với `L` khi mở lại. Lệnh `UPDATE` trong `assignment-carry.repo.ts:86` làm giống vậy.

Rủi ro của hướng này nằm ở khoảng thời gian giữa lúc mở tác vụ và lúc hoàn tất, ở đường hoàn tác, và ở việc sổ sách được ghi trước khi thực tế xảy ra. Các điểm dưới đây xoay quanh ba chỗ đó.

## 2. Các điểm review

### P1. Hoàn tác có thể chặn chính đường hủy và thất bại — **Major**

- **Vị trí:** SPEC §R9.5, VD-8, quyết định D4-8.
- **Vấn đề:** Hết seat ở dòng cũ thì trả 409 `SWITCH_RESTORE_NO_SEAT` và "tác vụ giữ nguyên trạng thái". Hàng seat `Trống` của `L1` bị bán trong lúc tác vụ chờ, nên VD-8 sẽ xảy ra thường xuyên, không phải ca hiếm. Hậu quả là:
  - Đường hủy Request không chạy được. Đây là đường hệ thống và quy trình khác cũng gọi, ví dụ nhân viên nghỉ việc hoặc hết hạn xử lý.
  - Tác vụ treo, không thể thất bại cũng không thể hoàn tất.
  - Trạng thái bị kẹt, và chỉ IT Admin mới gỡ được bằng cách tay mua hoặc giải phóng seat.
- **Đề xuất (Blessing in Disguise):** Thất bại và hủy không bao giờ được bị chặn. Khi không còn seat:
  - Vẫn đóng tác vụ và hàng mới (`failed_at` hoặc `cancelled_at`).
  - Để `L` ở trạng thái đã kết thúc.
  - Ghi audit `LICENSE_ASSIGNMENT.RESTORE_SKIPPED`.
  - Gửi thông báo cho IT phụ trách và chủ quyền.
  - Giữ `SWITCH_RESTORE_NO_SEAT` làm cảnh báo, không làm lỗi chặn.
- **Rủi ro kèm theo:** Có thể có người mất quyền cũ do đổi gói thất bại. Cần kèm thông báo bắt buộc và một đường cấp lại có kiểm soát.

### P2. Hủy do nghỉ việc hoặc điều chuyển có thể mở lại `L` cho người đã rời đi — **Major** (chưa xác minh trong code)

- **Vị trí:** SPEC §R9.5, PLAN S3.
- **Vấn đề:** Bước 5 mở lại `L` bất kể vì sao tác vụ cấp bị hủy. Nếu lý do hủy là nghỉ việc hoặc chuyển phòng, thì:
  - `L` quay lại trạng thái mở, `valid_until = NULL`.
  - Việc tạo tác vụ `REVOKE` đã chạy trước hoặc đã bỏ qua `L` vì lúc đó `L` đã đóng. Tức là một seat sống của người đã rời đi mà không có tác vụ thu hồi nào.
- **Đề xuất:** Làm một trong hai việc:
  - Chỉ mở lại khi lý do hủy là "Request bị hủy hoặc từ chối". Với nghỉ việc hoặc điều chuyển, mở lại rồi tạo luôn tác vụ `REVOKE` đúng hạn theo `departure-deadline.policy` và `transfer-effect.policy`, trong cùng giao dịch.
  - Thêm VD và test cho hai luồng này. PLAN S3 hiện chỉ có VD-6 đến VD-8.
- **Cách xác minh:** Cần đọc `provisioning-cancellation.service.ts` và các luồng gọi hủy. Tôi chưa đọc hết.

### P3. Quyền cũ đóng sớm hơn thực tế vận hành — **Major**

- **Vị trí:** SPEC §R9.3, tác vụ mở rồi mới hoàn tất.
- **Vấn đề:** Từ ngày mở tác vụ, sổ sách ghi `L` đã hết, trong khi người dùng vẫn đang dùng quyền cũ ở hãng và gói mới chưa được cấp. Tác vụ có thể kéo dài nhiều ngày. Trong thời gian đó:
  - Seat cũ báo `Trống` và có thể bán cho người khác.
  - Seat-tháng, báo cáo sử dụng và việc phát hiện ghế ít dùng nhìn thấy `L` đã đóng và hàng mới đang chờ.
  - Nếu thất bại thì `L` được mở lại, ghi đè ngược lịch sử.
- **Đề xuất (Preliminary Action):** Giữ nguyên việc kết thúc `L` ở thời điểm mở, nhưng ghi rõ trong SPEC cách đọc hai hàng này. Hàng mới chưa có `granted_on` là trạng thái "đang chờ". Báo cáo seat-tháng, usage và ghost-seat phải coi `L` còn hiệu lực cho tới khi hàng mới có `granted_on`.
- **Rủi ro kèm theo:** Đụng nhiều báo cáo. Cần liệt kê những đường đọc này trong PLAN. Hiện chỉ có VD-10, ở trường hợp đã hoàn tất.

### P4. Điều kiện "mở lại đúng hàng" dựa vào audit — **Major**

- **Vị trí:** SPEC §R9.5 "audit bước 3 cùng `planSwitchRequestId`", PLAN Rủi ro dòng 2.
- **Vấn đề:** Dùng bảng audit để quyết định trạng thái nghiệp vụ rất dễ vỡ. Audit có thể bị cắt, phân vùng hoặc ghi bất đồng bộ, và việc truy vấn chéo module tăng độ phức tạp.
- **Đề xuất (Self-Service):** Kiểm theo cấu trúc dữ liệu, không theo audit. Điều kiện là:
  - hàng mới có `predecessor_id = L`;
  - `L.valid_until = hàng mới.valid_from`.

  Hai điều kiện này tự nhận diện đúng hàng và đúng lần kết thúc. Audit chỉ để đọc lại về sau.

- **Cần xác minh:** Hàng cấp có đặt `predecessor_id` hay không. Hiện `forwardSubscriptionsHeldFrom` đi theo `predecessor_id` nên khả năng cao là có, nhưng tôi chưa thấy nơi ghi.

### P5. Gỡ `SWITCH_SAME_SUBSCRIPTION` và khả năng sai ngoài chuỗi chuyển tiếp — **Minor**

- **Vị trí:** SPEC §R9.8, D4-9, PLAN S5.
- **Vấn đề:**
  - `forwardSubscriptionsHeldFrom` chỉ đi theo chuỗi chuyển tiếp từ `switchFrom`.
  - Một quyền cá nhân khác của cùng người trên cùng thuê bao nhưng ngoài chuỗi vẫn gây 23P01 từ DB. Đó là lỗi 500 hoặc lỗi mơ hồ, không phải 409 có mã.
  - Chuỗi chỉ trả các thuê bao có `valid_until IS NULL OR > today`. Hàng chưa bắt đầu (`valid_from` ở tương lai) không bị loại, nhưng nếu `L` đã kết thúc `today` thì không còn trong danh sách, và luồng đi vào đường cấp thường.
- **Đề xuất:** Thêm test cho hàng ngoài chuỗi. Đảm bảo 23P01 chuyển thành lỗi nghiệp vụ có mã, không rò ra dạng 500.

### P6. `STARTED_TODAY` và khóa chặn phía người dùng — **Minor**

- **Vị trí:** SPEC §R9.2(a), VD-5.
- **Vấn đề:**
  - `L` mới bắt đầu hôm nay thì không đổi tại chỗ được. Lý do kỹ thuật là khoảng `[hôm nay, hôm nay)` rỗng. Hợp lý, nhưng người dùng nhận 409 và phải đợi sang ngày hôm sau.
  - Nhật ký có thể ghi hai lần đổi trong cùng một ngày.
- **Đề xuất:** Giữ chặn, nhưng ghi rõ trong tài liệu API cho FE kèm hướng dẫn xử lý.

### P7. PLAN thiếu kiểm thử đồng thời và phối hợp với hủy — **Minor**

- **Vị trí:** PLAN §Làn S, MUT-1 đến MUT-5.
- **Vấn đề:**
  - Không có đột biến cho hoàn tác sai hàng (mở lại hàng không phải do bước 3 ghi).
  - Không có test song song giữa "thất bại hoặc hủy" và "cấp seat dòng cũ cho người khác".
  - Không có test cho đường hoàn tất sau khi `L` đã đóng. S2 có VD-2 và VD-9 nhưng thiếu ca hoàn tất ở ngày muộn hơn ngày mở.
- **Đề xuất:** Thêm `MUT-6`: mở lại không kiểm điều kiện. Thêm VD đồng thời và VD hủy do nghỉ việc.

## 3. Cách giải mâu thuẫn khác, không cần migration

| #   | Cách                                                                                                                                                             | Loại                                      | Ưu                                                                                                                                                          | Nhược / rủi ro                                                                                                                                                                                                                                                                                                                                                            |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A   | **SPEC hiện tại**: kết thúc `L` lúc mở tác vụ, mở lại khi thất bại.                                                                                              | Thời gian                                 | Ít thay đổi; không migration                                                                                                                                | Xem P1 đến P4: kẹt hủy, lịch sử bị ghi đè, báo cáo lệch trong lúc chờ                                                                                                                                                                                                                                                                                                     |
| B   | **Hoãn ghi quyền mới tới lúc hoàn tất.** Lúc mở tác vụ chỉ giữ chỗ (seat ledger hoặc tác vụ). Lúc hoàn tất, trong cùng giao dịch, kết thúc `L` rồi ghi hàng mới. | Thời gian + cấu trúc (Preliminary Action) | Thất bại hoặc hủy chỉ việc nhả chỗ giữ, không phải hoàn tác. Không cần mở lại, không cần `RESTORE_NO_SEAT`, không có cửa sổ lệch báo cáo. Loại bỏ P1 đến P4 | Phải tách "giữ chỗ" khỏi "hàng Assignment". Hiện `createGrantAssignment` ghi hàng lúc mở, dùng chung mọi luồng cấp, và trigger sức chứa đếm theo hàng. Cần đọc lại mới biết có giữ chỗ không cần hàng được không. `valid_from` của hàng mới thành ngày hoàn tất, nên chi phí K2 tính từ đó; lệch so với hiện hành. Đụng vùng Đợt 3b. **Rủi ro cao nhất, nhưng sạch nhất** |
| C   | **Hàng bù (append-only)** thay cho mở lại: khi thất bại, thêm một hàng mới trên dòng cũ, `predecessor_id = L`, từ ngày thất bại.                                 | Cấu trúc                                  | Không đổi `valid_until` ngược; hợp với tinh thần bất biến của trigger                                                                                       | Có khoảng hở quyền từ lúc mở tới lúc thất bại. Ngày cấp mới làm đồng hồ "chưa xét ghế mới cấp" (tham số `:294`) chạy lại. Vẫn cần seat, nên vẫn dính P1. Khớp với cách làm hiện tại của chuỗi quyền                                                                                                                                                                       |
| D   | **Dùng `is_machine_account`** để loại hàng khỏi ràng buộc.                                                                                                       | Điều kiện                                 | Không cần ngày kết thúc                                                                                                                                     | **Loại bỏ**: migration định nghĩa cờ này kèm ghi chú bắt buộc và chỉ cho `kind = 'PERSONAL'`. Gắn cờ sai nghĩa làm sai báo cáo máy-tài-khoản và vô hiệu INV-02 cho hàng đó vĩnh viễn                                                                                                                                                                                      |
| E   | **Giữ chặn cùng thuê bao**, hướng dẫn đổi qua hai bước thủ công (thu hồi rồi cấp).                                                                               | Không đổi                                 | Không đụng gì                                                                                                                                               | Chính là hiện trạng; không đáp ứng yêu cầu Owner (D16-AT)                                                                                                                                                                                                                                                                                                                 |

**Kết luận so sánh.** Phương án B dứt điểm mâu thuẫn nhất vì chỉ thay đổi thời điểm ghi, nhưng phụ thuộc vào việc seat ledger có giữ chỗ được mà không cần hàng Assignment hay không. Nếu không, A là phương án khả thi duy nhất không migration, và cần vá P1 đến P4. Tôi khuyến nghị:

- Trước khi giao code, kiểm tra xem B có khả thi không (đọc `reserveSeat`, `takeFreeSeat` và trigger sức chứa).
- Nếu không khả thi, giữ A và nhận các sửa P1 (không chặn hủy), P2 (hủy do nghỉ việc), P3 (quy ước đọc hai hàng trong lúc chờ), P4 (kiểm theo cấu trúc, không theo audit).

## 4. Kết luận

Có mâu thuẫn thật giữa ràng buộc DB và luồng cấp-trước-thu-hồi-sau. Hướng A của SPEC giải được ở mặt kỹ thuật. Điểm yếu lớn nhất là P1: đường hoàn tác có thể chặn việc hủy, nên cần sửa trước khi giao.

Tệp liên quan:

- `D:/FPT/FALL2026/Code/_docs-1217/docs/reviews/packages/d4-chu-va-doi-goi-2026-12-17/SPEC.md`
- `D:/FPT/FALL2026/Code/_docs-1217/docs/reviews/packages/d4-chu-va-doi-goi-2026-12-17/PLAN.md`
- `D:/FPT/FALL2026/Code/_docs-1217/prisma/migrations/20261113000600_licensing_machine_account_flag/migration.sql`
- `D:/FPT/FALL2026/Code/_docs-1217/prisma/migrations/20261231005200_personnel_drop_transfer_grace/migration.sql`
- `D:/FPT/FALL2026/Code/_docs-1217/src/modules/licensing/assignment/assignment-end.service.ts`
- `D:/FPT/FALL2026/Code/_docs-1217/src/modules/licensing/provisioning/tasks/provisioning-replacement.service.ts`
- `D:/FPT/FALL2026/Code/_docs-1217/src/modules/licensing/seat-history/assignment-chain.repo.ts`
