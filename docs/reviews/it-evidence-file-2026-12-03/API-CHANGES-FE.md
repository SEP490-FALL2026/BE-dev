# Tệp bằng chứng IT Admin

Khai tệp qua `POST /api/v1/documents` với mục đích trong bảng. Tải nội dung lên URL trả về rồi gọi `POST /api/v1/documents/{id}/complete`. Gửi ID tài liệu trong thao tác nghiệp vụ. PDF, PNG, JPEG và WebP được hỗ trợ cho các mục đích bằng chứng. `PURCHASE_DOCUMENT` hỗ trợ PDF, PNG và JPEG.

Mỗi thao tác cần từ 1 đến 3 tệp, trừ ca ngoài quy trình có giới hạn 20 tệp tính cả những tệp đã gắn vào ca. Các trường ghi chú bằng chứng là tùy chọn theo từng thao tác. Ca ngoài quy trình vẫn cần `note`.

| `operationId`                        | Trường                            | Mục đích                | Gợi ý hiển thị                                                                                                                                  |
| ------------------------------------ | --------------------------------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `provisioningTaskComplete`           | `evidenceDocumentIds`             | `PROVISIONING_EVIDENCE` | Đính kèm xác nhận đã cấp hoặc gia hạn quyền. Checklist K1 vẫn cần đủ bước và giờ.                                                               |
| `provisioningTaskCompleteRevocation` | `evidenceDocumentIds`             | `PROVISIONING_EVIDENCE` | Đính kèm xác nhận thu hồi. Khi đồng thời cắt truy cập, dùng cùng bộ tệp và gửi `accessCutOn`.                                                   |
| `provisioningTaskRecordAccessCut`    | `evidenceDocumentIds`             | `ACCESS_CUT_EVIDENCE`   | Đính kèm xác nhận đã cắt truy cập.                                                                                                              |
| `accessRequestCancelForDeparture`    | `evidenceDocumentIds`             | `CANCELLATION_EVIDENCE` | Đính kèm xác nhận đã dừng cấp, thu lời mời hoặc kiểm tra với hãng khi có tác vụ cần hủy.                                                        |
| `accessRequestLineCloseForDeparture` | `evidenceDocumentIds`             | `CANCELLATION_EVIDENCE` | Áp dụng điều kiện trên theo dòng.                                                                                                               |
| `outOfProcessCaseClose`              | `documentIds`                     | `PURCHASE_DOCUMENT`     | Khi ghi `REVOKED`, đính kèm chứng từ để xác nhận thu hồi và xác nhận đã hủy gia hạn.                                                            |
| `offboardingCaseRecordAccountLock`   | `evidenceDocumentIds`             | `ACCOUNT_LOCK_EVIDENCE` | Đính kèm xác nhận đã khóa tài khoản.                                                                                                            |
| `offboardingCaseOpenRevocations`     | `accountLock.evidenceDocumentIds` | `ACCOUNT_LOCK_EVIDENCE` | Đính kèm trong khối `accountLock` khi ghi khóa tài khoản cùng lúc mở thu hồi.                                                                   |
| `offboardingCaseRecordMailboxLock`   | `evidenceDocumentIds`             | `MAILBOX_LOCK_EVIDENCE` | Đính kèm khi ghi khóa hộp thư bằng tay. Hồ sơ đã ghi có thể được đọc lại.                                                                       |
| `subscriptionRenewalPropose`         | `evidenceDocumentIds`             | `RENEWAL_EVIDENCE`      | Đính kèm bằng chứng về mức ghế tối thiểu của hãng hoặc kết quả `VENDOR_REFUSED` hay `DIFFERENT`. Dùng chung bộ tệp khi cùng thỏa hai điều kiện. |
| `subscriptionRenewalRecordOutcome`   | `evidenceDocumentIds`             | `RENEWAL_EVIDENCE`      | Đính kèm bằng chứng cho `VENDOR_REFUSED` hoặc `DIFFERENT`.                                                                                      |
| `deviceReturn`                       | `evidenceDocumentIds`             | `DEVICE_EVIDENCE`       | Đính kèm biên bản nhận máy và tình trạng gỡ phần mềm.                                                                                           |
| `deviceReturnTaskComplete`           | `evidenceDocumentIds`             | `DEVICE_EVIDENCE`       | Đính kèm biên bản nhận máy hoặc xác nhận không thu được máy.                                                                                    |
| `deviceReplace`                      | `evidenceDocumentIds`             | `DEVICE_EVIDENCE`       | Đính kèm biên bản cho máy cũ nhận về.                                                                                                           |
| `deviceRetire`                       | `evidenceDocumentIds`             | `DEVICE_EVIDENCE`       | Đính kèm chứng từ thanh lý hoặc xác nhận mất máy.                                                                                               |
| `deviceHolderChange`                 | `evidenceDocumentIds`             | `DEVICE_EVIDENCE`       | Đính kèm biên bản bàn giao.                                                                                                                     |
| `deviceConditionChange`              | `evidenceDocumentIds`             | `DEVICE_EVIDENCE`       | Đính kèm ảnh hoặc biên bản tình trạng máy.                                                                                                      |
| `deviceVoid`                         | `evidenceDocumentIds`             | `DEVICE_EVIDENCE`       | Đính kèm tài liệu xác nhận bản ghi máy bị nhập sai.                                                                                             |
| `saasIssueTransition`                | `evidenceDocumentIds`             | `SAAS_ISSUE_EVIDENCE`   | Đính kèm xác nhận xử lý mỗi lần chuyển sang `RESOLVED`.                                                                                         |
| `saasIssueMarkDuplicate`             | `evidenceDocumentIds`             | `SAAS_ISSUE_EVIDENCE`   | Đính kèm xác nhận cùng sự cố. Tránh chụp dữ liệu cá nhân của người báo khác.                                                                    |
| `licenseKeyUpdate`                   | `evidenceDocumentIds`             | `LICENSE_KEY_EVIDENCE`  | Đính kèm xác nhận nâng trần kích hoạt của hãng.                                                                                                 |
| `subscriptionLineSeatReduction`      | `evidenceDocumentIds`             | `SEAT_CHANGE_EVIDENCE`  | Đính kèm xác nhận hoàn ghế hoặc chứng từ điều chỉnh của hãng.                                                                                   |
| `subscriptionLineSeatPurchase`       | `evidenceDocumentIds`             | `SEAT_CHANGE_EVIDENCE`  | Đính kèm xác nhận đơn hàng của hãng. Nộp hóa đơn riêng qua `purchaseInvoiceSubmit`.                                                             |
| `subscriptionLineSeatCorrection`     | `evidenceDocumentIds`             | `SEAT_CHANGE_EVIDENCE`  | Đính kèm tài liệu xác nhận số ghế đúng.                                                                                                         |

## Phản hồi API

- Với `accessRequestCancelForDeparture`, Request tiếp tục vẫn có thể ở `AWAITING_EXECUTION` khi tác vụ `EXTEND` đã được nhận. Khi tác vụ đang thực hiện, gửi `CANCELLATION_EVIDENCE` như khi hủy tác vụ cấp đang thực hiện.
- `422 EVIDENCE_FILE_REQUIRED` trả `details.field`, `details.purpose` và `details.maxFiles`. Hiển thị lỗi tại ô tải tệp tương ứng.
- `422 EVIDENCE_FILE_INVALID` trả `details.problem`. Khi đóng Request hoặc dòng chưa có tác vụ cần hủy, bỏ trường tệp để tránh `NOT_APPLICABLE`.
- Ba route provisioning giữ `PROVISIONING_TASK.EVIDENCE_FILE_INVALID` cho tệp không hợp lệ. Ca ngoài quy trình dùng `OUT_OF_PROCESS_CASE.DOCUMENT_INVALID`.
- `422 VALIDATION_ERROR` áp dụng cho payload sai cấu trúc, ví dụ trường danh sách tệp là `null`.
- IT Admin phụ trách và Super Admin đọc qua `evidenceFileList` và `evidenceFileLink` với `ownerKind` và `ownerId`. Provisioning tiếp tục dùng `provisioningTaskEvidenceFileList` và `provisioningTaskEvidenceFileLink`. Người báo SaaS dùng `saasIssueEvidenceFileList` và `saasIssueEvidenceFileLink` trên phiếu của mình. Ngoài phạm vi đọc, API trả `404`.

## Phát hành

Phát hành BE và FE cùng đợt. Nếu cần tách đợt, trước tiên triển khai M1–M2 cùng hỗ trợ trường tệp và API đọc, đồng thời giữ luật cũ. Sau khi FE hỗ trợ tệp, áp M3 và bật yêu cầu tệp. Nếu phải quay lui sau khi đã ghi mục đích/chủ mới, khôi phục ứng dụng cùng snapshot DB tương ứng hoặc triển khai bản sửa tiến theo SPEC §6.2. Chuyển `QĐ-EVa` đến `QĐ-EVf` cho điều phối để đánh số chính thức.

## Quyết định chuyển cho điều phối

- `QĐ-EVa` và `QĐ-EVb` quy định loại tệp, giới hạn và mã lỗi chung khi thiếu tệp. Ghi chú bằng chứng được phép bỏ trống.
- `QĐ-EVc` gắn bằng chứng đóng Request hoặc dòng vào Request theo điều kiện hủy tác vụ cấp. `QĐ-EVd` yêu cầu tệp cho `ALREADY_GONE` và cho phép dùng chung tệp khi ghi `CUT` trong lúc hoàn tất thu hồi.
- `QĐ-EVe` áp dụng yêu cầu tệp cho thao tác sửa dữ liệu nhập sai, giữ luật hiện hành cho lý do quyết định trong hệ thống và dừng thu thập. `QĐ-EVf` quy định quyền đọc của người báo SaaS, IT Admin phụ trách, Super Admin và nội dung chuẩn khi phiếu không có ghi chú.
