# Review gói gia hạn (7C Task 8, 9, 7) — Bảo, 01/01/2027

**Kết luận: CHƯA ĐẠT, cần một lượt sửa nhỏ.** Ba task đúng SPEC 0.7. Không thấy lỗi sai tiền, quyền hay thứ tự khóa. Còn một ca nghiệp vụ SPEC của điều phối bỏ sót (Owner đã chốt), hai luật giá chưa có test giữ, và nightly chưa chạy.

## Checklist 16 dòng

| #   | Bước                               | Trạng thái | Bằng chứng                                                                                                                                                                                                                          |
| --- | ---------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Skill đã đọc                       | [x]        | `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development`                                                                                                                   |
| 2   | Nhánh, base, SHA                   | [x]        | `fix/d7-no-gia-han` `7fbad4411159685a08030006f9079a7632ca5d6e`, base `9965a9fdf`; 24 tệp, +1.002 −68. Gộp thử với `dev` `718eb705e` và `fix/d7-viec-may-chu` `e81b11a46`: không xung đột                                            |
| 3   | Đọc toàn bộ diff `src/`, `prisma/` | [x]        | 13 tệp mã, đọc hết (sổ tệp ở dưới). Không có `prisma/`                                                                                                                                                                              |
| 4   | Đọc diff test, README, tệp sinh    | [x]        | 2 spec tích hợp mới, 4 spec unit. Hai kỳ vọng cũ đổi: `SHARE` ⟹ `NO KEY UPDATE` (SPEC N11), `remindOverdue` thêm tập rỗng (GAP-5). Không ca nào bị xóa                                                                              |
| 5   | Đối chiếu SPEC, PLAN, GAP          | [x]        | Bảng ở dưới. Ca coder không ghi: kỳ cũ và kỳ mới khác người phụ trách ⟹ hỏi Owner, `D01-18`. GAP-1 ghi _người giao đã chốt_ mà sổ chưa có ⟹ hỏi lại, `D01-19`                                                                       |
| 6   | Kiến trúc, khóa                    | [x]        | `budgets` gọi `catalog` qua `public/`; không có vòng; lớp đủ 8 phụ thuộc. Thêm tầng 7c vào `database-business.md`. Khóa: kỳ (6) → dòng (6c) → gói (7) → ghế khẩn cấp (7a) → hợp đồng (7c) → quyền (8)                               |
| 7   | Migration, trigger                 | [-]        | Không có                                                                                                                                                                                                                            |
| 8   | Chạy thật ngoài test               | [x]        | `recordNextPeriod` là cửa duy nhất gọi `recordNext`, IT ghi và hệ thống tự ghi đều đi qua (`renewal-outcome.service.ts:341`). Soát việc nằm trong lượt giờ của `BudgetReviewReminderService`. Lớp đã khai trong `catalog.module.ts` |
| 9   | Bảo mật, quyền                     | [x]        | Không route mới. Đóng việc vẫn đòi đúng người được giao; Super Admin gọi được route này. SQL có tham số, kiểu khóa lấy từ bảng hằng                                                                                                 |
| 10  | Ít nhất 5 đột biến tự chạy         | [x]        | 20 đột biến trên đúng SHA, bảng ở dưới                                                                                                                                                                                              |
| 11  | CI, nightly đúng SHA cuối          | [ ]        | CI `53149836564` xanh đủ trên `7fbad4411`. Nightly chưa bấm. Sẽ kiểm trên SHA sau lượt sửa                                                                                                                                                |
| 12  | Phản biện độc lập                  | [ ]        | Điều phối đã tự phản biện. Owner chọn thêm một subagent Opus, chỉ đọc, phần giá và khóa, sau lượt sửa (`D01-21`)                                                                                                                    |
| 13  | Tra chéo module                    | [x]        | `git grep` đúng SHA: mọi nơi ghi giá dòng, giá ngoại tệ, liên kết hợp đồng, khóa kỳ                                                                                                                                                 |
| 14  | Báo cáo reviewer phụ               | [-]        | Chưa dùng ai                                                                                                                                                                                                                        |
| 15  | Báo cáo trung thực                 | [x]        | Mục _Đã làm, chưa làm_                                                                                                                                                                                                              |
| 16  | Sau khi gộp                        | [ ]        | Chưa gộp                                                                                                                                                                                                                            |

## Phải sửa

1. **Việc rà kho không theo người mới khi thuê bao đã sang kỳ.** Việc của tháng 12 gắn với kỳ tháng 12. Đổi người trên kỳ tháng 1 thì lượt giờ vẫn đọc người ghi ở kỳ tháng 12. Gói trả theo tháng mỗi tháng một kỳ, nên đây là ca thường gặp. Đã dựng ca thử trên Postgres thật: việc ở lại người cũ. Lúc **mở** việc cũng đọc kỳ cũ (đọc mã, chưa chạy). Bảo làm đúng SPEC 0.7; SPEC thiếu ca. Chốt `D01-18`, SPEC 0.8, `VD-N8d` → `f`.
2. **Hai luật giá không test nào giữ.** Mã đúng, nhưng bỏ đi thì mọi test vẫn xanh: kỳ kế phải giữ đủ số dòng; sửa giá VND của thuê bao không có dòng thì xóa giá ngoại tệ. Thêm `VD-N11f`, `VD-N11g`.

## Việc nhỏ

- Điều kiện _người cũ_ ở `StockIdleTaskRepo.reassign` chưa có test.
- Hai suite mới chưa có số đo trong `suite-seconds.json`.

## Đối chiếu SPEC

| Mục                                                       | Mã                                                                                                   | Kết quả                                                                        |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| N8 soát trước khi nhắc, đổi người, nhật ký, báo người mới | `shared-pool-line-alert.service.ts`, `stock-idle-task-opening.service.ts`, `stock-idle-task.repo.ts` | Đúng SPEC 0.7; thiếu ca sang kỳ                                                |
| N10 `KEPT` chỉ khi tự gia hạn                             | `renewal-adjustment-alerts.policy.ts`                                                                | Đúng. Nhắc điểm điều chỉnh không đổi                                           |
| N11 mang giá gốc                                          | `subscription.policy.ts`, `subscription-period.service.ts`                                           | Đúng đủ ba điều kiện; kỳ không có dòng thì trống                               |
| N11 xóa giá gốc khi sửa                                   | `subscription-change.service.ts`, `subscription-line.service.ts`                                     | Đúng. Nhật ký có giá trước và sau                                              |
| N12 mang liên kết hợp đồng                                | `contract-subscription.service.ts`, `subscription-period.api.ts`                                     | Đúng: khóa, đọc lại, xét hiệu lực ở ngày bắt đầu, người gắn lấy từ liên kết cũ |

## Đột biến tự chạy

Các đột biến nhắm ca khác nhau được gộp chung lượt. Mỗi chuỗi sửa được kiểm khớp đúng một chỗ trước khi chạy, và tệp được trả lại sau mỗi lượt. Lượt gốc: 15/15 ca tích hợp, 65/65 unit.

| Đột biến                               | Ca bắt                                                                                                                                    |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Luôn mang giá gốc dù giá tháng đổi     | `VD-N11b`                                                                                                                                 |
| Không xóa giá gốc khi sửa giá dòng     | `VD-N11c`                                                                                                                                 |
| Bỏ điều kiện chu kỳ khi ghi kỳ         | `VD-N11e`                                                                                                                                 |
| Bỏ điều kiện chu kỳ khi sửa            | `GAP-1`                                                                                                                                   |
| Luôn để trống giá gốc                  | `VD-N11a`                                                                                                                                 |
| Bỏ kiểm hiệu lực hợp đồng              | `VD-N12b`                                                                                                                                 |
| Dùng liên kết đọc trước khi khóa       | `VD-N12c` (gỡ)                                                                                                                            |
| Không mang liên kết hợp đồng           | `VD-N12a`, `VD-N12c`                                                                                                                      |
| Soát cả việc đã xong                   | `VD-N8a`                                                                                                                                  |
| Không báo người mới                    | `VD-N8a`                                                                                                                                  |
| Bỏ luật _còn dùng được_                | `VD-N8c`                                                                                                                                  |
| Nhắc trước khi soát                    | `VD-N8b`, `GAP-5`                                                                                                                         |
| Vẫn nhắc việc đổi lỗi                  | `GAP-5`                                                                                                                                   |
| Một việc lỗi làm dừng cả lượt          | `GAP-5`                                                                                                                                   |
| `KEPT` không xét tự gia hạn            | `VD-N10`                                                                                                                                  |
| Khóa `SHARE` khi sửa dòng              | unit `updateLine`                                                                                                                         |
| **Bỏ điều kiện đủ số dòng**            | **Sống** ⟹ `VD-N11f`                                                                                                                      |
| **Sửa giá VND vẫn giữ giá gốc**        | **Sống** với test của nhánh; ca thử của điều phối bắt được ⟹ `VD-N11g`                                                                    |
| **Bỏ điều kiện người cũ khi đổi việc** | **Sống** ⟹ việc nhỏ                                                                                                                       |
| Bỏ khóa kỳ khi gắn tay                 | Sống. Không dựng được ca sai: chưa gắn thì gia hạn không khóa hợp đồng, đã gắn thì gắn tay bị từ chối. Giữ khóa theo SPEC, không đòi test |

## Đã làm, chưa làm

- **Tự chạy trên đúng SHA:** kiểm kiểu toàn repo, lint và định dạng các tệp đổi, 7 spec unit, 2 spec tích hợp, 20 đột biến, 2 ca thử riêng.
- **Dựa vào CI:** trọn bộ unit, gate, tích hợp còn lại, luồng, hợp đồng HTTP.
- **Chưa làm:** nightly; soát độc lập; ca thử lúc mở việc và ca kỳ sau ghi trước.
- **Sổ tệp (đọc hết):** `audit-action-catalog-budgets.types`, `shared-pool-line-alert.service`, `stock-idle-task-opening.service`, `stock-idle-task.repo`, `contract-subscription.repo`, `contract-subscription.service`, `subscription-period.api`, `subscription-line.repo`, `subscription-line.service`, `subscription-period.service`, `subscription-change.service`, `subscription.policy`, `renewal-adjustment-alerts.policy`.
