# Tiến độ Đợt 6 · Lát C

Ứng viên `fe3325b5f` đã xanh trên [CI 52258708439](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52258708439). C được gộp từ nền `46938407a` vào `int/d6` tại `5e2dd50d7`, có cùng cây mã với ứng viên. [CI 52294250804](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52294250804) và [nightly 52294256126](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52294256126) chạy trên commit gộp. Nightly phát hiện hai ca MF-5 còn dùng hợp đồng hủy cũ.

Trên nền A, bộ kiểm tra tại máy qua 95 ca HTTP và 18 ca PostgreSQL về khai thuê bao, đua giữa hai IT Admin và chuyển gói ở mốc đầu năm. OpenAPI có 519 operation sau khi sinh lại.

| VD            | Bằng chứng                                                                                                                                                                                                                                              |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 14–14d        | `subscription-declaration-parity.integration-spec.ts` so dữ liệu gói một dòng với kết quả đã chụp trước khi bỏ nhánh khai cũ. Kiểm giá tháng, giá chu kỳ, mức ghế tối thiểu, sổ ghế và lỗi thiếu giá hoặc số ghế.                                       |
| 14e, 15, 17   | `subscription-duplicate-workspace.integration-spec.ts` kiểm trùng với dòng thứ hai, hai lượt khai có giá hoặc không có giá cùng lúc, chuyển giữa hai bản nháp cùng gói. Ca cạnh tranh xác nhận 409 trả đúng mã thuê bao thắng và DB chỉ có một bản ghi. |
| 19            | Các ca ghi gia hạn và hủy kiểm luồng hủy hiện hành.                                                                                                                                                                                                     |
| 20b, 20c, 20d | `emergency-seat-cancel.integration-spec.ts` gọi route `cancellations` cho hai dòng, gồm ca có mức tối thiểu của hãng, ca không có và ca sau hạn chót.                                                                                                   |
| 20e, 20f      | Cùng tệp trên. VD-20e dùng Request đã duyệt còn chờ cấp. VD-20f có ghế khẩn cấp trên một dòng.                                                                                                                                                          |
| 20, 21, 22    | `subscription-renewals.http-spec.ts` kiểm hợp đồng hủy và route `outcome` đã bỏ. Bộ test hợp đồng Catalog kiểm các trường ngoài `lines` và các trường sửa workspace, số ghế.                                                                            |

| MUT   | Kết quả khi đột biến                                                                              |
| ----- | ------------------------------------------------------------------------------------------------- |
| 6     | Hai bản nháp đều trả 201. VD-15 yêu cầu một 201 và một 409.                                       |
| 6c    | Giá tháng trong DB là `0` ở VD-14b. Kỳ vọng là `null`.                                            |
| 6d    | Mức ghế tối thiểu trên thuê bao là `null` ở VD-14c. Kỳ vọng là `5`.                               |
| 6e    | Dòng thiếu số ghế trả 201. VD-14d yêu cầu 422.                                                    |
| 7, 7b | Ca hủy một dòng và ca hủy nhiều dòng chỉ còn ghế khẩn cấp trả 422. Kỳ vọng là 201.                |
| 7c    | Ca còn nhu cầu thật trả 422 trước khi trả danh sách dòng chặn hủy. Kỳ vọng là 409.                |
| 7d    | VD-20e trả 201 dù còn yêu cầu chờ cấp. Kỳ vọng là 409.                                            |
| 7e    | Ca có ghế khẩn cấp và mức tối thiểu trả 409. Kỳ vọng là 201.                                      |
| 8     | Tắt hai phép kiểm trùng khi chuyển workspace làm nháp chuyển thành công (200). VD-17 yêu cầu 409. |

VD-20d trả 409 khi tắt kiểm tra số ghế tối thiểu sau hạn ở `validateProposeLines`. Ca đúng trả 422 `SUBSCRIPTION_RENEWAL.REDUCTION_AFTER_DEADLINE`.

GAP-C-1 · Khi thử MUT-8 với kỳ đã có dòng, chỉ mục DB vẫn chặn trùng. Bằng chứng chính dùng đúng ca nháp ở VD-17, trước lúc tạo dòng và sổ ghế.

GAP-C-2 · `mf5-rightsizing-edges.flow-spec.ts` còn gọi route ghi gia hạn cho các ca hủy, ngoài danh sách kiểm của PLAN. Theo SPEC C3 và VD-20, chuyển ca hủy sang `/subscription-renewals/cancellations`. Số lượng gửi ngoài schema trả 422 `VALIDATION_ERROR`. Hủy thuê bao còn người dùng vẫn trả 409 `CANCEL_NOT_ALLOWED` kèm số ghế và không tạo hồ sơ. Ca gọi route ghi gia hạn với `choice: CANCEL` kiểm 422 theo hợp đồng mới.

Các kỳ vọng cũ được chuyển theo SPEC C1/C4. Đã chụp bốn ca PostgreSQL trước khi đổi dữ liệu khai thuê bao sang `lines`. C2 kiểm phiên bản, quyền, ngày có hiệu lực, thao tác lặp và trạng thái ghế khẩn cấp khi chuyển workspace. C4 chuyển ca ghế khẩn cấp, chuyển gói hồi tố, chi phí đầu năm và quyền mang sang kỳ sau qua route ghi gia hạn hoặc hủy. Hình cũ lược một dòng bằng cách bỏ dòng đó, còn hợp đồng mới gửi đủ dòng và đặt 0 cho dòng bỏ. Hai ca `ALREADY_PROPOSED` dùng dữ liệu lịch sử `DECIDED` qua harness. OpenAPI có 512 operation trên nền chạy CI 52220435674.
