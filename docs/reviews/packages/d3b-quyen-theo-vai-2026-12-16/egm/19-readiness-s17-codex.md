# Readiness SPEC 1.0 §17 — Codex `gpt-6.2-sol` high, chỉ đọc — 20/12/2026

> Nguyên văn hai lượt. Điều phối xử lý: lượt 1 ⟹ chuyển phép so thời gian vào cổng sau khóa, chốt luật mốc bằng nhau và phạm vi theo hàng, mở allowlist; lượt 2 ⟹ sửa VD-29f, thêm VD-29g, VD-29h. Không chạy lượt 3 (chỉ còn bổ sung ca kiểm).

## Lượt 1

- **Blocker — [SPEC.md:493–497](C:/Users/Asus/AppData/Local/Temp/claude/s/062263264091/scratchpad/wt-docs/docs/reviews/packages/d3b-quyen-theo-vai-2026-12-16/SPEC.md:493), `provisioning-revocation-opening-query.service.ts:29–47`.** Hai lượt quét cùng chọn hàng. Lượt B đọc T1 đã đóng và tính `reopen = true`. Lượt A mở T2, rồi IT đóng lỗi T2 trước khi B lấy khóa. B vẫn có thể mở T3 dù A chưa thôi vai thêm lần nào. Sửa §17 và allowlist để cổng so với lần đóng lỗi mới nhất **sau khi lấy khóa hiện hành**, giữ ưu tiên cho tác vụ sống, kể cả `DEPARTURE`. Thêm VD hai lượt quét xen với đóng lỗi.

- **Required — `SPEC.md:488, 495–497`, `provisioning-task-frame.service.ts:75–91`, `account-status.service.ts:126–135`.** `closedAt` lấy trước khi khóa tác vụ, còn `revokedAt` lấy sau khi khóa tài khoản. HTTP đóng lỗi có thể bắt đầu trước lần thôi vai thứ hai nhưng ghi sau, khiến phép `>` vẫn mở lại. Hai sự kiện cùng mili giây cũng bị coi là chưa có lần thôi vai mới. Sửa SPEC để chốt thứ tự nào có hiệu lực và kỳ vọng khi hai mốc bằng nhau. Thêm VD thôi lại trước khi đóng lỗi và VD hai mốc bằng nhau.

- **Required — `SPEC.md:488–492`, `subscription-renewal-seat.repo.ts:19–22, 43–48`, `renewal-outcome.service.ts:308–315`.** P1 có `ROLE_ENDED` đã đóng lỗi vẫn được carry sang P2. P2 có ID mới nên truy vấn §17.2 trả `null` và sweep mở tác vụ dù A chưa thôi vai lần nữa. Sửa SPEC để chốt hiệu lực của lần đóng lỗi là theo hàng hay theo chuỗi `role_right_origin_id`, rồi thêm VD P1 đóng lỗi → carry → sweep P2.

- **Required — `SPEC.md:515`, `account.builder.ts:140–148`, `pretend-today.ts:11–12`, `failure.policy.ts:72–74`.** Sao chép fixture cũ sẽ gọi service đổi vai trực tiếp và chỉ giả lập ngày nghiệp vụ. VD-29 cần điều khiển hai timestamp do ứng dụng ghi. Sửa SPEC để chỉ rõ `PUT /api/v1/app-users/:id/role`, chuỗi HTTP `claim → report-failure → close-failed`, và đồng hồ chỉ giả lập `Date` với bước mili giây xác định. Assert thứ tự `revoked_at` và `closed_at` đã lưu trước khi quét.

- **Required — [PROMPT-BAO-P2-FIX.md:9, 18–25](C:/Users/Asus/AppData/Local/Temp/claude/s/062263264091/scratchpad/wt-docs/docs/reviews/packages/d3b-quyen-theo-vai-2026-12-16/PROMPT-BAO-P2-FIX.md:18), `role-right.integration-spec.ts:762–798`, `test-size.gate-spec.ts:11`.** VD-29b/d đã có hành vi kỳ vọng ở nền, còn VD-29c cần tạo được T2 trước khi kiểm. MUT-17 không bị bắt bởi fixture hiện tại vì lý do trên tác vụ lỗi mang đúng ID và tác vụ sống chưa có lý do sai ID. Sửa SPEC/prompt để VD-29 đỏ ở kỳ vọng tạo T2, ghi rõ tiền đề VD-29c, và chèn lý do `ROLE_ENDED` còn đứng mang ID khác ngay trên `DEPARTURE` sống trước assertion B.4. Cho phép chuyển cả VD-25 sang tệp mới để giữ trần 800 dòng.

- **Required — `SPEC.md:490–491`, `PROMPT-BAO-P2-FIX.md:11`, `account-record.service.ts:33–37`, `assignment.repo.ts:158–183`, `eslint.config.mjs:54–57`.** Đường đọc hiện tại đi qua `RoleGrantService`, tệp ngoài allowlist. `AssignmentRepo` đã ở trần 500 dòng code và §17 yêu cầu thêm truy vấn vào đó. Sửa SPEC/prompt để cho phép `RoleGrantService` chuyển tiếp qua dependency hiện có và đặt truy vấn lần đóng lỗi cạnh `findClosedFailedRevocationFor` trong `revocation-read.repo.ts`. Giữ đường gọi liên module qua `IdentityAccessApi`.

Đối chiếu tĩnh tại `f5da6d1d1a4abc05d1c0d7e420347ecf49a6067b`. Chưa chạy HTTP, PostgreSQL hoặc mutation.

**Chưa sẵn sàng**

## Lượt 2

**Chưa sẵn sàng.** Thiết kế đã đưa phép so sánh vào sau khóa. Bộ VD còn thiếu ca đồng thời và ca gia hạn từ hàng đã đóng lỗi.

**Xác nhận từng điểm lượt trước**

1. **CHƯA — Hai lượt quét xen đóng lỗi.** Cổng đã đọc lần đóng lỗi mới nhất sau khóa, nhưng VD-29 và VD-29c chỉ quét nối tiếp (`SPEC.md:493`, `:503–505`).
2. **ĐÃ XỬ LÝ — Thứ tự timestamp.** VD-29, VD-29c và VD-29e bao phủ các nhánh so sánh đã chốt (`SPEC.md:503–507`).
3. **CHƯA — Gia hạn sau đóng lỗi.** §17 đã chốt luật nhưng thiếu VD dựng P1 `CLOSED_FAILED` → carry → quét P2 (`SPEC.md:496`, `:503–508`).
4. **CHƯA — Fixture timestamp.** Chuỗi HTTP và assert DB đã rõ, nhưng request nối tiếp với đồng hồ thật chưa bảo đảm hai mốc cách nhau ít nhất 1 ms (`SPEC.md:518`, `account-status.service.ts:128`, `provisioning-task-frame.service.ts:75`).
5. **ĐÃ XỬ LÝ — VD đỏ và fixture MUT-17.** Đã chỉ rõ assertion tạo T2, tiền đề của VD-29c, lý do sai ID trên `DEPARTURE` sống và quyền chuyển nguyên VD-25 sang tệp mới (`SPEC.md:505`, `:510`, `PROMPT-BAO-P2-FIX.md:15`, `:24`).
6. **ĐÃ XỬ LÝ — Allowlist.** Đủ cho thay đổi mã và các VD hiện ghi, gồm đường qua `RoleGrantService`, truy vấn trong `RevocationReadRepo`, unit test đặt cạnh cổng và các tệp ở mục B (`PROMPT-BAO-P2-FIX.md:11–24`).

**Required mới — VD-29f chưa bắt được lỗi đảo ưu tiên.** Với dữ liệu ở `SPEC.md:508`, cổng vẫn có thể trả `pending` kèm tác vụ sống dù xét tác vụ đóng lỗi trước. Đặt `noReopenAfterFailure: true` và dùng `reopenFailedClosedUntil = t − 1 ms` để lần đóng lỗi có thể chặn nếu cổng xét sai thứ tự (`provisioning-revocation-opening-query.service.ts:35–47`).

**MUT-17–20 khớp khi đối chiếu tĩnh:** MUT-17 → VD-25(b), assertion ứng viên trước `sweep`. MUT-18 → VD-29, thiếu T2. MUT-19 → VD-29b và VD-29e, ca `t − 1 ms`. MUT-20 → VD-29e, ca `t` (`PROMPT-BAO-P2-FIX.md:24–31`, `SPEC.md:507`, `:514–516`).

Chỉ đọc tài liệu và mã tại `efe5e9587`. Chưa chạy HTTP, PostgreSQL hay mutation.

