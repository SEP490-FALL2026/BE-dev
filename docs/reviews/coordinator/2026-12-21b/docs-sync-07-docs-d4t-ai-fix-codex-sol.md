Đã xử lý toàn bộ điểm Required và Minor sau khi đối chiếu BE `origin/dev` tại `8e28d5dc8`. Docs vẫn ở `main`, trùng `origin/main`. Biên bản `Requiments/REVIEW 3/NoteGhiAm.md` giữ nguyên. Không pull, push, commit hay reset.

### Câu cũ ⟹ câu mới

| Mục                 | Thay đổi                                                                                                                                                                                                                                               |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Thông báo nghỉ việc | “trước `{revocationDueOn:date}`” ⟹ “chậm nhất trong ngày `{revocationDueOn:date}`” cho cả `IT_ADMIN` và `SUPER_ADMIN_AND_IT_ADMIN`. Ngày đó vẫn nằm trong hạn.                                                                                         |
| Phân tích AI        | “`quote` lấy từ lý do” ⟹ Với `relations`, BE tìm khớp nguyên văn trong `reason` rồi `replyNote`, sau đó mới thử lại với nháy cong và thẳng được coi như nhau. Đoạn trả về giữ nguyên ký tự của nguồn. `readings` và `pairs` vẫn dùng lý do.            |
| Ngày ký Trần        | “Có thể thiếu chữ ‘ngày’” ⟹ Đoạn AI trích được bỏ chữ “ngày” nếu PDF nguồn có cụm ngày ký hợp lệ. Nếu PDF chỉ ghi “Hà Nội, 12 tháng 01 năm 2027”, BE trả `NEEDS_CHECK` và giữ `2027-01-12`.                                                            |
| Audit và thông báo  | Bỏ lần lặp “(dữ liệu cũ)” trong nhãn và câu mẫu `DEPARTMENT_TRANSFER.GRACE_OPENED`. Đổi “chỗ/ghế” thành `seat` trong phần diễn giải liên quan. Giữ nguyên “ngân sách giữ chỗ” và các nhãn audit ghost seat theo BE.                                    |
| Lỗi gia hạn         | “Chưa đến thời gian gia hạn…” ⟹ “Chưa đến thời gian được gửi yêu cầu gia hạn.” Chuyển phần nhắc ngày `opensOn` sang hướng dẫn FE.                                                                                                                      |
| Usage và ngân sách  | “Tối đa 366 ngày” ⟹ tối đa một năm theo lịch trên cả ba route đọc usage, gồm ca 29/02 ⟹ 28/02 năm sau. Giữ `USAGE_OVERVIEW.RANGE_INVALID` với `RANGE_TOO_LONG` và ghi nguồn #281 ở bảng lỗi sinh từ snapshot cũ. `openedAt` là `null` khi kỳ còn nháp. |

### Tệp trong diff

Cả 19 tệp đều dưới `Figma UI-UX/API-Integration/`.

- `README.md`
- `catalog/` — `audit-actions.md`, `errors.md`, `notifications.md`
- `flows/` — `ai-assist.md`, `ghost-seat-reclaim.md`
- `reference/` — `ai-assist.md`, `budgets.md`, `personnel-offboarding-notices.md`, `personnel-transfers-leaves.md`, `settings-and-money.md`, `usage-ghost-seats.md`
- `roles/` — `super-admin.md`
- `tools/annotations/` — `ai-assist.md`, `settings-and-money.md`, `usage-ghost-seats.md`
- `tools/` — `build-api-docs.mjs`, `glossary/fields.json`, `test/reference.test.mjs`

### Kiểm chứng

- `git diff --check` sạch. `git diff --exit-code -- 'Requiments/REVIEW 3/NoteGhiAm.md'` trả mã 0.
- `node --test --test-reporter=tap 'Figma UI-UX/API-Integration/tools/test/*.test.mjs'` đạt **73/73** trên snapshot `main` ghi trong manifest. Trên BE `origin/dev` đạt **68/73**. Test ba route usage đạt ở cả hai. Đối chiếu với Docs `HEAD` trên cùng đầu vào `dev` xác nhận không phát sinh lỗi annotation, glossary, field hoặc anchor.
- `buildModel`/`render` sinh lại đúng **30 tệp cho 505 operation** trên snapshot công bố, với 0 lỗi liên kết, 0 field thiếu mô tả và 0 cảnh báo. `node ../Code/BE-dev-software-license-management/scripts/check-rules.mjs --workspace` báo 0 lỗi cho phần BE mà cấu hình hiện tại kiểm tra.

Tôi giữ nhãn `SEAT_LEDGER.VENDOR_RECORDED` vì khớp BE hiện hành. Nhãn này đã có ở commit cha của #281.

**AI chưa deploy.** Docs ghi ngưỡng `D21-5` là ≥90% ở cả ca thuận và ca lỗi cho mọi tính năng AI cùng BE trước lần deploy duy nhất. Kết quả giữ kín ngày 21/12 của Hóa đơn và Phân tích được ghi theo thông tin bạn cung cấp. Tôi chưa xác minh độc lập lần chấm đó.
