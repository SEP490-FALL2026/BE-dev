# Trả nợ test sau review 21/12

- Nhánh `tests/review-1221-debt` (GAP-3).
- Nền `origin/dev` sau fetch: `8e28d5dc84ff8fbadf7216946224b2b8c3cc7b8e`.
- Phạm vi gồm test theo bốn phần A–D và một câu README về `reopenFailedClosedUntil`.

## Ca kiểm thử

| Phần | Ca                     | Phạm vi                                                                                                                                                                            |
| ---- | ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A    | VD-30–VD-34            | Integration PostgreSQL 17. Chọn đúng hàng quyền theo vai, dùng mốc thôi vai phê duyệt chi, phân biệt lý do khác tham chiếu hoặc đã rút, giữ quyền khi người dùng được cấp lại vai. |
| B    | VD-T5-N                | `linesOfMonth` trả `roleRightMinor: null` khi dòng chứa ghế theo vai không có giá.                                                                                                 |
| C    | VD-45b                 | Giữ `CONSISTENT` và cả câu trích khi “không chỉ” đứng sau ChartPulse.                                                                                                              |
| D    | VD-20c, VD-20d, VD-21b | Ghim hai ngoại lệ trong catalog tiếng Việt, nguyên văn sáu khóa AI và câu R5 ở cả hai cận của ba operation usage trong `openapi.json`.                                             |

## Kiểm tra trên máy

| Kiểm tra                                                                             | Kết quả                                                                                                                                                                                      |
| ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm typecheck`                                                                     | Đạt sau khi sửa kiểu fixture B và thu hẹp kiểu tham số OpenAPI.                                                                                                                              |
| Lint                                                                                 | `pnpm lint` dừng vì hết heap Node. `pnpm exec eslint` đạt trên cả sáu tệp test đã sửa hoặc thêm, theo cách chạy nhanh trong hướng dẫn của repo.                                              |
| `pnpm arch:check`, `pnpm rules:check`, `pnpm rules:format`                           | Đạt.                                                                                                                                                                                         |
| `pnpm test:gates --runInBand`                                                        | 376/376 đạt sau khi chuyển spec VD-20c tới `inbox/` (GAP-2).                                                                                                                                 |
| OpenAPI export                                                                       | Trình xuất của repo chạy qua Node 22.15.0 với `--no-experimental-strip-types -r ts-node/register/transpile-only` sau lỗi trên Node 24 ở Windows. `git diff --exit-code -- openapi.json` đạt. |
| Unit các thư mục đã chạm                                                             | 45 suite, 1.188/1.188 đạt. Unit B và VD-20c chạy lại đạt sau chỉnh fixture và chuyển tệp.                                                                                                    |
| `pnpm test:http --runInBand test/http/platform/openapi-descriptions-d4.http-spec.ts` | 19/19 đạt.                                                                                                                                                                                   |
| Integration `role-right*` trên PostgreSQL 17 cô lập                                  | 5 suite, 50/50 đạt.                                                                                                                                                                          |

`pnpm check` và các suite toàn repo được giao cho GitHub Actions. CI chạy trên nhánh này, sau đó nightly nhận đủ 40 ký tự của cùng SHA qua `-f ref`.

## Kết quả MUT

Chạy từng đột biến trên mã thật và hoàn tác ngay sau mỗi lượt. Cả 11 lượt trả exit 1 ở đúng assertion. Sau hoàn tác, diff của mã sản phẩm và `openapi.json` trống.

| MUT      | Ca đỏ          | Assertion bắt khác biệt                                                           |
| -------- | -------------- | --------------------------------------------------------------------------------- |
| MUT-21   | VD-30          | Danh sách ứng viên có thêm hai ghế cá nhân thường.                                |
| MUT-22   | VD-31          | Sweep mở thêm tác vụ sau khi chỉ thôi vai khác.                                   |
| MUT-23   | VD-32          | Có một tác vụ thay vì hai khi lý do cũ trỏ sang tham chiếu khác.                  |
| MUT-24   | VD-33          | Có một tác vụ thay vì hai khi lý do cũ đã rút.                                    |
| MUT-25   | VD-34 và VD-20 | Sweep tạo tác vụ cho người đã được cấp lại vai.                                   |
| MUT-T5-N | VD-T5-N        | `roleRightMinor` thành `0n` thay vì `null`.                                       |
| MUT-44b  | VD-45b         | Quan hệ thành `SILENT` và quote thành `null`.                                     |
| MUT-D4-a | VD-20c         | Catalog có thêm `giảm số chỗ`.                                                    |
| MUT-D4-b | VD-20c         | Nhánh `otherwise` có lại `bị từ chối truy cập từ`.                                |
| MUT-D4-c | VD-20d         | Mô tả `AI_INVOICE_READING_ENABLED` đổi từ `bật` thành `mở`.                       |
| MUT-D4-d | VD-21b         | Sau khi chạy lại trình xuất OpenAPI, `from` của `usageOverviewList` thiếu câu R5. |

## GAP

| Mã    | Mục         | Tệp                                                                                                | Việc thấy                                                                                                                                            | Đề xuất                                                                                                                                                                   |
| ----- | ----------- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GAP-1 | B / VD-T5-N | `src/modules/catalog/subscription-line/subscription-line.types.ts`, `prisma/models/catalog.prisma` | Đề bài dùng `monthlyUnitPriceMinor: null` cho một dòng. Dòng thuê bao lưu trong DB và `SubscriptionLineRecord` đều khai báo giá bắt buộc (`bigint`). | Dựng `null` ở mock test để kiểm đường tính tổng với giá thiếu và giữ nguyên hợp đồng sản phẩm. Điều phối có thể ghi rõ fixture này giả lập dữ liệu tại ranh giới service. |
| GAP-2 | D / VD-20c  | `src/modules/notifications/inbox/notification-text.no-legacy-words.spec.ts`                        | Thư mục `notification-text/` trong đề bài đã có 25 tệp. Đặt spec mới ở đó làm đỏ gate giới hạn số tệp.                                               | Đặt spec mới ngay trong `inbox/`, giữ tên tệp và phạm vi quét.                                                                                                            |
| GAP-3 | Tên nhánh   | `refs/heads/test` trên `origin`                                                                    | GitHub từ chối `test/review-1221-debt` với lỗi `directory file conflict` do đã có nhánh `test`.                                                      | Dùng tiền tố `tests/` như các nhánh kiểm thử hiện có trên `origin`.                                                                                                       |
