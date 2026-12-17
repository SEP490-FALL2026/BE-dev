# EGM Đợt 4 — 25-readiness xác nhận SPEC/PLAN 1.2 + prompt (Codex `gpt-6.2-sol` high qua agent bọc Sonnet, thread `01a28451-e944-7862-815b-7f3f43b2d8e9`, BE `d8fe98702`) — nguyên văn

| Mục kiểm                                | Kết quả                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Blocker, Major và Minor của `egm/24` | **Đã xử lý đúng.** VD-30 có kỳ phục vụ qua năm và assertion tháng trước khi hoàn tất. VD-31 có kỳ vọng theo kiểu trả về của từng đường đọc, gồm assertion lúc chờ cho MUT-16. PLAN và prompt Neon thống nhất phạm vi S3 là §4.7 + §20.4 + §21. Hai prompt cùng trỏ SPEC/PLAN 1.2. `egm/24-readiness-1.1-confirm-codex.md:11,15,19`, `SPEC.md:765–768`, `PLAN.md:1,37,48`, `PROMPT-NEON.md:1–3,27,43`, `PROMPT-BAO.md:1–3`.                                                                                                                                                                                                                                                                                                                                          |
| 2. Tự tính VD-30 trên `origin/dev`      | **Đã xử lý đúng.** Kỳ `S` trả theo năm, ở trạng thái `ACTIVE`, với hai dòng phục vụ qua 05/01 và `renewedById` rỗng, qua được cả hai cổng `TARGET_NOT_SERVING` và `NEXT_PERIOD_RECORDED`. Lô 01/01 nhận cả `L` đã cấp và `N` có tác vụ cấp mở, rồi gắn cam kết vào ngân sách VND đã ban hành của Cost Center. Để ra đúng tháng 01–06, dựng `L.expected_end_date = 30/06/Y+1` và giữ `L.valid_until = NULL` trước hoàn tất. Lô lấy mốc cuối từ quyền, nên riêng ngày hết kỳ `S` chưa đủ để sinh sáu tháng. `SPEC.md:249–256,529–532,767`, `subscription-line.policy.ts:28–35`, `open-grant-task.repo.ts:185–223`, `year-start-commitments-batch.service.ts:263–303,470–476,502–508`, `year-start-commitments.policy.ts:75–85,410–432`, `commitment.repo.ts:249–269`. |

**Phép tính VD-30.** Cam kết mới của `RQ-A` giữ `6 × 310.000 = 1.860.000 VND`. Từ 01–04/01 đã dùng `roundHalfUp(310.000 × 4 / 31) = 40.000 VND`. Tháng 1 hoàn `270.000 VND`, tháng 2–6 hoàn `5 × 310.000 = 1.550.000 VND`. Khoản `REVOKED` là `min(1.820.000, 1.860.000) = 1.820.000 VND`. `RQ-B` không có khoản `REVOKED` theo §15.7. `seat-month-cost.ts:18–33`, `seat-release.policy.ts:167–193`, `SPEC.md:551–554,767`.

## Blocker

Không có.

## Major

Không có.

## Minor

Không có.

Đối chiếu tĩnh SPEC/PLAN 1.2, hai prompt và `egm/24` trong working tree tài liệu với BE `origin/dev` tại `d8fe98702` qua `git show` và `git grep`. Phạm vi gồm các điểm sửa của `egm/24` và fixture VD-30. Không rà lại đường đọc, không sửa tệp, không đọc working tree BE, không chạy test hay build. Khi giao việc, điều phối vẫn cần điền SHA bắt đầu và tên migration cho làn S theo `PLAN.md:9–14`.

Giao code được
