# Ghi chú API cho F-1 tháng ranh giới

## Request tiếp tục

Cập nhật `flows/renewal-request.md` ở phần báo giá. Với `K2`, nếu quyền hiện tại đã tính tháng chứa ngày hết hạn, kỳ tiếp tục bắt đầu tính tiền từ ngày 1 tháng kế tiếp hoặc từ ngày bắt đầu nếu muộn hơn. Nếu quyền hiện tại chưa tính tháng đó, kỳ tiếp tục tính từ ngày bắt đầu. Ngày kết thúc vẫn dựa trên ngày nối tiếp quyền và thời hạn được duyệt.

`pricing.months`, `pricing.amount`, `pricing.nextYearAmount` và `cost.currentYear.months` phản ánh các tháng được tính tiền. Kỳ nằm trọn trong tháng đã được tính có giá 0 đ và vẫn đi qua Người duyệt chi. Có thể dùng nhãn tĩnh “Nếu quyền hiện tại đã tính tháng hết hạn, kỳ tiếp tục tính tiền từ tháng sau”.

## Ngân sách năm sau

Cập nhật `flows/annual-budget.md` ở phần cam kết đầu năm. Khi Request tiếp tục đã áp, lượt 01/01 giữ phần của quyền cũ đến ngày hết hạn cũ và phần của quyền tiếp tục từ tháng tính tiền đầu tiên. Màn duyệt chi dùng cùng kết quả cho `nextYearBudget` tại `GET /spend-approvals`, `GET /access-requests/{id}/spend-approval` và `GET /access-requests/{id}/budget-check`.

## Thực chi và dòng kho

Record nối tiếp tham gia tính seat-tháng theo ngày, chi phí đang chạy, dòng kho và `KPI-4`. Nếu Request tiếp tục có lát cam kết trong tháng đó, chi phí áp vào lát của nó. Khi thiếu lát, phần của record nối tiếp dùng lát tháng tương ứng của Request trước nếu có và trong giới hạn của lát.
