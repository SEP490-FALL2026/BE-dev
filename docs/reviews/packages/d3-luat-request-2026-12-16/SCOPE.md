# Đợt 3 (Đ3): luật Request, danh mục, gói. Nháp phạm vi, 16/12/2026

Nguồn: BE `docs/reviews/backlog/TONG-HOP-VIEC.md` §3 Đ3 (thứ tự Owner duyệt 12/12) + `NOTE MD/bugsBE.txt`. Code kiểm trên `origin/dev` `95b87a1f5`.

## Owner chốt ngày 16/12 (sẽ ghi `DECISIONS.md` mã D16-n khi mở PR tài liệu)

| Mục             | Quyết định                                                                                                                                                                                                                                                                                           |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FB-13           | Gỡ hẳn kiểm `REQUEST_OPEN_NEW_LIMIT` và tham số này. Đã chốt từ trước (D14-7). Code hiện còn: `request-limits.service.ts`, `parameter-definitions.policy.ts`.                                                                                                                                        |
| BUG-15 / BL-#76 | Chặn trộn tier: thêm tier vào Plan; một thuê bao chỉ gồm các dòng cùng tier.                                                                                                                                                                                                                         |
| BUG-01          | Bỏ `dataLossOnRemoval` khỏi API tạo/sửa gói, mặc định `false`, giữ cột DB.                                                                                                                                                                                                                           |
| BUG-07          | Case B (phần mềm chưa có trong danh mục) chỉ người đang làm trưởng phòng gửi. Cần QĐ mới và sửa Docs (BRD, US, MF-1, SBF-15).                                                                                                                                                                        |
| BUG-14          | Giữ chức năng "Ghi suất sử dụng theo nhà cung cấp", đổi tên cho dễ hiểu.                                                                                                                                                                                                                             |
| BUG-08          | Trưởng phòng đọc danh sách kỳ + trạng thái, hạn nộp, hạn duyệt, trạng thái phiên bản của phòng mình. Không thấy Trần, dự phòng kho hay số của phòng khác.                                                                                                                                            |
| BUG-06          | Owner chọn 3 ý: "đã đủ nhờ 1c", "rà soát ngân sách quý", "chuyển tiền phòng ⇄ kho". Cách hiểu (chờ xác nhận): phần tài liệu đã đủ nhờ 1c, **trừ** rà soát quý. Đ3 thêm (a) tệp ở rà soát quý, (b) luồng chuyển tiền phòng ⇄ kho dùng chung (vấn đề 2 trong `shared-pool-budget-gaps-2026-12-05.md`). |
| BL-#44          | Super Admin không cần phần mềm; chỉ làm cho Người duyệt chi. **Chọn A (16/12): quyền theo vai.** IT cấp thẳng từ ghế còn trống trong kho, căn cứ = vai, có audit, báo Super Admin; kho hết ghế ⟹ IT mua theo luồng kho, Finance xác nhận hóa đơn (`QĐ-121b`, lý do `ROLE_RIGHT` đã có trong code).   |
| NEW-12          | Bỏ khỏi Đ3, làm sau.                                                                                                                                                                                                                                                                                 |
| BL-#52          | **Phương án B (16/12):** khối gọn `planSwitch { fromAssignmentId, fromPlan { id, name } } \| null` trên 4 danh sách (`need-decision-queue`, `spend-approvals`, `grant-queue`, `request-history`), nạp theo lô.                                                                                       |

## Chưa chốt

- Rà soát quý: tệp gì, ai nộp, có bắt buộc không.
- Chuyển tiền phòng ⇄ kho: chiều, ai đề nghị, ai duyệt, OTP, ràng buộc sàn.
- (đã chốt B) BL-#52 = D-7 của gói đổi gói (`packages/plan-switch-2026-12-03`). SPEC §5 đòi khối `planSwitch` ở các màn đọc Request; Owner 03/12 chọn A (chỉ màn chi tiết cho demo), phương án B vào backlog (`coordinator/2026-12-03d/DECISIONS.md:14`). Code `dev` hiện không có `planSwitch` ở 4 danh sách: `need-decision-queue` (trưởng phòng), `spend-approvals` (Người duyệt chi), `grant-queue` (IT cấp), `request-history` (của tôi). Chờ Owner chọn làm phương án B (khối gọn) hay C (đủ khối) trong Đ3.
- BL-#96 (hóa đơn K2 theo `requestId` không bị chặn khi Request không mua ghế): là bug rõ, đề xuất sửa (chặn 422).

## Phân tích 16/12 (chờ Owner chốt)

### Rà soát quý (R)

- Hiện có: Finance đóng quý (`budgetReviewPeriodClose`), hệ thống tự lập số liệu. Trưởng phòng của phòng Vàng/Đỏ/Dưới mức giải trình 4 trường + `knownNeedsToYearEnd` (số tiền + ghi chú) (`budgetReviewLineExplain`). Finance ký mã email, sau đó kỳ bất biến. Không có tệp.
- D14-37 (14/12) đã chốt "R không tài liệu". Ngày 16/12 Owner muốn xem lại.
- Đề xuất R-1: `knownNeedsToYearEnd > 0` ⟹ bắt buộc 1 tệp `.xlsx` mẫu BM-10, đọc bằng bộ đọc Đợt 1b; Tổng ≠ số ⟹ 422. Bằng 0 ⟹ không cần tệp. Thêm 0–5 tệp minh chứng tùy chọn, hệ thống không đọc.
- Tùy chọn R-2: Finance tải biên bản quý đã ký (xlsx).

### Chuyển phòng ⇄ kho (C)

- Đã có (#177, SPEC `docs/reviews/budget-pool-2026-12-05`): Finance tạo `TO_SHARED_POOL` / `FROM_SHARED_POOL`, có lý do + mã email. Kiểm sàn dự kiến cuối năm của phòng nguồn; rút kho tối đa = dự phòng hiệu lực − kho đã tiêu (chỉ tính các tháng đã hết). Kho không trả lời được đề nghị của trưởng phòng.
- Hở 1: `ASK` của trưởng phòng không được đáp từ kho. Đề xuất: `FROM_SHARED_POOL` nhận `adjustmentRequestId` của `ASK`, đóng đề nghị.
- Hở 2: `GIVE` không cho kho làm nơi nhận. Đề xuất: `GIVE` chọn kho ⟹ Finance đáp bằng `TO_SHARED_POOL`.
- Hở 3: kho đã tiêu chỉ tính các tháng đã hết, không tính tháng đang chạy (giới hạn ghi ở #177).
- Người quyết: giữ Finance (`QĐ-122`), không thêm Người duyệt chi.

## Owner chốt sau EGM 0.2 (16/12/2026)

| Mã    | Quyết định                                                                                                                                                                                                                                                                               |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D16-O | Phần mềm nội bộ sau R12: đi qua đề xuất của trưởng phòng (R2). IT tạo ứng dụng nội bộ K5 bằng `applicationCreate`, chấp nhận đề xuất ⟹ vào danh sách phòng ⟹ nhân viên gửi Request case A nội bộ miễn phí. Không thêm route mới; sửa `US-05-20` ở Docs.                                  |
| D16-P | R8: **Owner chưa trả lời.** Điều phối tạm theo khuyến nghị: bản gọn chỉ K2. Gồm dấu "quyền theo vai" lưu trên quyền, ghi chú thay cho tệp bằng chứng, thôi vai ⟹ thu hồi `ROLE_ENDED`, chi phí vào _Chưa phân bổ_, khóa chung với đổi vai. Bỏ K4 và route GET riêng. Chờ Owner xác nhận. |
| D16-Q | R12: migration có precheck "còn dữ liệu case B ⟹ dừng, không đổi gì". Deploy Đợt 3 = Owner reset DB bằng `seed.sh --confirm-reset`, tức xóa DB, migrate trên DB trống rồi seed. Không để CD migrate trên dữ liệu cũ.                                                                     |
| D16-R | R2: không đính tệp. Thay bằng ô `referenceUrl` (https, tùy chọn).                                                                                                                                                                                                                        |

## Owner chốt sau review 0.3 (16/12/2026)

| Mã    | Quyết định                                                                                                                                      |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| D16-P | **R8 làm đầy đủ** (Owner 16/12, thay bản tạm "chỉ K2").                                                                                         |
| D16-S | Deploy Đợt 3 theo runbook: backup ⟹ dừng api/worker ⟹ xóa và tạo lại DB trống (psql) ⟹ CD deploy Đợt 3 ⟹ `seed.sh` (DB trống) ⟹ điều phối kiểm. |
| D16-T | R2: khi chấp nhận, ứng dụng IT chọn phải khớp tên (searchKey) hoặc tên miền trang chủ với đề xuất; không khớp ⟹ 422.                            |
| D16-U | R8: chỉ lấy ghế _Trống_ của thuê bao mua cố định và khóa còn trống của lô K4; thuê bao tính theo thành viên ⟹ 409.                              |
