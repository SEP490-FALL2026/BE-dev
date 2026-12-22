# EGM Đợt 4 — 11-zoom-out (Sonnet, SPEC/PLAN 0.3) — nguyên văn

**EGM zoom-out (đơn giản, phạm vi) — SPEC/PLAN Đợt 4 bản 0.3**

Đã đọc SPEC.md, PLAN.md, egm/04-zoom-out-sonnet.md (bản 0.2) và D16-AS → D16-AY. Có dùng code BE ở `D:/FPT/FALL2026/Code/BE-dev-software-license-management`. Checkout này có thể cũ hơn `origin/dev`. Mọi chỗ dựa vào code đều ghi rõ bên dưới. Không đề xuất lật quyết định Owner nào.

**Kết luận tóm tắt.** Phạm vi khớp D16-AS, không thiếu mục nào. Làn T không thừa so với D16-AU/AV. R9 hướng C đúng D16-AW/AY. Phần có thể gọn là lớp phòng thủ quanh R9: tách `reason`, ca chốt chặn, MUT và VD trùng nhau. Có một việc thiết kế chưa làm, xem Major 1.

## Blocker
Không có.

## Major

**1. §10, dòng "Đọc theo cặp người–kỳ" và PLAN S4: việc kiểm hệ quả của thiết kế bị đẩy sang coder.**
- *Vấn đề.* Thiết kế A cho phép `L` và `R` cùng người, cùng kỳ, cùng tài khoản, trùng ngày. Giả định "một hàng mỗi người–kỳ mỗi ngày" vì thế bị phá. SPEC bắt coder tự liệt kê các truy vấn bị ảnh hưởng và dừng bằng GAP nếu thấy đổi tiền, quyền hay thu hồi. Đây là vùng nhạy cảm. Nếu khảo sát thấy ảnh hưởng thì coder dừng sau khi đã làm S1–S3, và thiết kế phải làm lại.
- *Căn cứ code.* Grep nhanh ở checkout cho thấy 8 tệp non-spec có cặp `employeeId` + `subscriptionId`: `assignment.repo.ts`, `assignment.service.ts`, `revocation-read.repo.ts`, `purchase-invoice-query.service.ts`, `budgets/cycle/baseline.policy.ts`, `license-key-evidence-read.listener.ts`, `vendor-source-responsibility.service.ts`, `subscription-responsible.service.ts`. Số này nhỏ, điều phối khảo sát được ngay.
- *Đề xuất.* Điều phối hoặc EGM codebase-details làm bảng này trong SPEC trước khi giao code. Mỗi truy vấn ghi một dòng: có đếm hàng chờ `R` không, và hậu quả. Việc của coder chỉ còn xác nhận lại trên SHA bắt đầu. Cách này rẻ hơn nhiều so với phát hiện muộn.

**2. §4.2 và §5: tám mã `reason` của `SWITCH_SAME_SUBSCRIPTION` cộng hai mã 409 mới có hai reason mỗi mã. Tách quá mịn.**
- *Vấn đề.*
  - Chín `reason` kéo theo chín nhánh, chín bản dịch và tối thiểu chín ca test.
  - Điều kiện `ROLE_RIGHT` phụ thuộc cờ `roleRight` của Đợt 3b. Cờ này chưa có trong `prisma/schema.prisma` ở checkout (grep không thấy). Nếu 3b đổi tên hoặc cách biểu diễn thì (d) sai.
  - `SOURCE_NOT_STARTED` và `SOURCE_STARTED_TODAY` là cùng một luật (D4-17: `valid_from ≥ today`). Hai `reason` cho cùng cách xử lý của FE.
  - `SWITCH_SOURCE_CHANGED` gồm `CARRIED` và `ENDS_LATER`. Thêm một mã lỗi mới ở sáu tệp (`licensing.errors.ts`, `provisioning.http-errors.ts`, controller, messages, example codes, `openapi.json`). Chính SPEC §4.4 thừa nhận "luồng bình thường không tới được".
- *Đề xuất (giữ nguyên hành vi D16-AY).*
  - Gộp `SOURCE_NOT_STARTED` và `SOURCE_STARTED_TODAY` thành `SOURCE_NOT_STARTED_BEFORE_TODAY` hoặc một tên tương đương.
  - Cân nhắc gộp `NOT_K2`, `MEMBERS_COUNTING` và `MACHINE_ACCOUNT` thành `TARGET_NOT_SUPPORTED` hoặc `SOURCE_NOT_SUPPORTED`, vì FE không phân biệt cách xử lý.
  - Có thể dùng `SWITCH_SOURCE_BUSY` với `reason = CHANGED` thay cho mã `SWITCH_SOURCE_CHANGED` riêng. Nếu Owner muốn giữ tên mã đã nêu ở D16-AY thì chỉ cần bỏ phân biệt `CARRIED` / `ENDS_LATER` (ghi vào `details` bằng log, không bằng enum).
  - Việc phân reason chi tiết phục vụ chủ yếu cho test, không phải FE.

**3. §9: 9 MUT cho làn S, trong đó nhiều MUT chỉ kiểm lại một VD đã có.**
- *Vấn đề.* MUT-7 (bỏ kiểm `ROLE_RIGHT`) và MUT-9 (bỏ kiểm `NEXT_PERIOD_RECORDED`) chính là "xóa guard một dòng rồi xem VD-5(b) và VD-14(b) đỏ". VD đó đã đủ để bắt lỗi, nên MUT chỉ lặp lại. MUT-4 (không gửi `inPlaceSwitch` sang Requests) cũng thế vì VD-2 đã ghim `IN_PLACE`. Mỗi MUT tốn một nhánh `mut/d4-<n>`, một lần chạy CI và ghi link vào PROGRESS.
- *Đề xuất.* Chỉ giữ MUT ở nơi có tiền, khóa hoặc ràng buộc DB:
  - MUT-1, MUT-2, MUT-3 (đóng `L` lúc hoàn tất, ngày kết thúc)
  - MUT-5 (hoàn cam kết)
  - MUT-6 (ca iii)
  - MUT-8 (EXCLUDE miễn mãi)
  - MUT-10 và MUT-11 của R5 (ngày biên, rẻ)
  Bỏ MUT-4, MUT-7, MUT-9. Làn S còn 6 MUT thay vì 9.

## Minor

**4. §4.4, ca (ii) và (iii) ("chốt chặn").**
- Ca (ii) tới được trong luồng thường: `RETURN` mở sau `R` rồi hoàn tất trước khi IT hoàn tất cấp (VD-7). Nên giữ.
- Ca (iii) (`CARRIED` / `ENDS_LATER`): với (b2) và `SEATS_HAVE_OPEN_TASKS` hầu như không tới được; VD-14(c) phải giả lập bằng SQL. Nên giữ guard ở code (vùng tiền, quyền) nhưng chỉ một test duy nhất (VD-14(c)) và một MUT (MUT-6). Không thêm test phân biệt hai reason, xem Major 2.

**5. §4.2 (g) và §4.4 bước 2 kiểm `REVOKE` sống hai lần.** §4.2 (g) báo sớm lúc mở, chỉ là đọc không khóa và không có hiệu lực. Nó thêm một nhánh, một `reason` và VD-4. Có thể bỏ ở lúc mở, vì hoàn tất vẫn chặn và là kiểm có hiệu lực. Cái mất là UX báo sớm. Nếu giữ để IT khỏi mở tác vụ vô ích thì ghi rõ lý do đó trong SPEC. D4-7 chỉ yêu cầu chặn, không nói phải chặn ở cả hai nơi.

**6. §6 bước 2 (CHECK `license_assignments_switch_source_check`).** Điều kiện `kind='PERSONAL'` và `<> id` là phòng thủ cho trường chỉ ghi từ một đường code. Vế `valid_until >= granted_on` là quan trọng cho EXCLUDE. Có thể rút còn vế này nếu muốn giảm bề mặt. Đây là tùy chọn, không bắt buộc.

**7. §6 bước 3 (chỉ mục duy nhất "một `R` chờ mỗi `L`") cùng `23505` ⟹ `SWITCH_PENDING`.** Thêm một `reason` và VD-16(c). Cần hơn mức trông có: vì EXCLUDE đã miễn, không có gì khác chặn hai `R` đồng thời. Nên giữ, nhưng gộp `SWITCH_PENDING` vào `SWITCH_SOURCE_BUSY` (đã vậy) là đúng hướng.

**8. §3.5 R5: hàm `lastDayOfYearSpan`.**
- `core/fiscal-year.ts` đã có `addMonths(date, 12)`. Nó kẹp 29/02 về 28/02, trái luật D16-AV (mốc 01/03). Vì vậy hàm mới là hợp lý; không phải phát minh lại.
- Chỉ cần ghi chú thêm rằng đã xem `addMonths` và vì sao không dùng được, để coder khỏi tái dùng nhầm. SPEC đang mô tả chi tiết (cả ca 29/02) ở mức triển khai nhưng với D16-AV thì ca đó là luật nên có mặt là đúng.

**9. §3.2 R2 và §3.3 R3 (làn T).**
- Đã gọn hơn bản 0.2, chuỗi cụ thể, và `#20` có `git grep` kiểm. Không thừa so với D16-AU (D4-2, D4-3).
- Hai điểm còn đáng hỏi lại Owner, không thuộc phạm vi D16-AS/AU:
  - `#18` thêm hậu tố "(dữ liệu cũ)" cho `GRACE_OPENED`. Đó là trình bày, không phải sửa chữ dịch máy. Có thể bỏ.
  - `#11` và `#19` đổi nghĩa ("cửa sổ" ⟹ "thời gian được gửi").
- Bảng R3 phủ toàn bộ khóa là đúng theo D4-2, không cắt.

**10. VD trùng nhau.**
- VD-3 (`purchase` top-up) chạy qua `reserveSeat` hiện có. Có thể gộp vào VD-1 như một biến thể, hoặc xem là hồi quy.
- VD-8 và VD-9 (thất bại / hủy) đi qua code không đổi và cùng kiểm "`R` nhả seat, `L` nguyên". Có thể một test tham số hóa. Hai VD vẫn đáng giữ vì S4 chỉ kiểm hành vi nhả seat dựa vào đường code cũ.
- VD-12 là hồi quy và hợp lý.
- Không cắt VD-17 (hai connection) vì đó là kiểm khóa ở vùng nhạy cảm.

**11. Việc FE ở §1 và §12.** Bảng "Phần FE" dài nhưng cần cho §11 sau merge. Không phải lỗi, chỉ nên rút gọn nếu muốn gọn hơn.

## Phạm vi so với D16-AS

- **Có đủ:** FB-08 (R4/D4-1), FB-09 (R4), FB-14 (R5), FB-17 (R1), FB-18 (R2/R4), FB-23 (FE, route đã có), BACKLOG 108 (R9). BUG-09 dời Đợt 6 theo D16-AU nên không thiếu.
- **Ngoài chữ D16-AS nhưng Owner đã duyệt qua D16-AU:** R3 (FB-22) và seat hóa chữ thông báo. Không phải phạm vi thừa.
- **Không thấy mục nào làm rộng sang ngoài danh sách.** Phần "Ngoài phạm vi" rõ.

## Có cách gọn hơn đạt cùng mục tiêu không

- **Hướng R9 A là bắt buộc theo Owner.** Trong khung đó, cách gọn nhất là cắt lớp phòng thủ (Major 2, 3; Minor 4, 5), không phải đổi cơ chế.
- **Không có tái dùng lớn bị bỏ sót.** Code BE có sẵn `AssignmentEndService.end`, `liveSuccessorOf`, `hasLiveRevocation`, `lockPlanSwitchSource`, `AssignmentChainRepo.liveSuccessorOf`, `SeatReleaseService.afterRevocation`. SPEC đã tái dùng chúng.
- **`SeatReleaseService.afterInPlaceSwitch` là hàm mới nhưng cùng phép tính với `afterRevocation`.** Nếu cùng phép tính thì nên là tham số hóa `afterRevocation` (tham chiếu và lý do), không phải hàm song song. PLAN S3 nên ghi: ưu tiên tái dùng `revocationBreakdown`, chỉ khác tham chiếu và `endedOn`. Mức Minor.

## Điều kiện giao code

Major 1 là điều kiện duy nhất cần xong trước khi giao. Major 2 và 3 là gọn, không chặn. Ngoài ra vẫn cần SHA bắt đầu của điều phối sau Đợt 3 làn B và Đợt 3b (PLAN "Bắt đầu" còn trống), và `ROLE_RIGHT` phải đối chiếu lại với 3b.

Chưa giao code được
