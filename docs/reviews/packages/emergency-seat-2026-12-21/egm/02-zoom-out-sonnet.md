# EGM zoom-out (Sonnet) — SPEC tài khoản khẩn cấp 0.2 — 22/12/2026 — NGUYÊN VĂN

Review SPEC 0.2 (vai simplicity & scope). Kết luận: ĐẠT SAU KHI SỬA.

Phạm vi kiểm: đọc SPEC đầy đủ, đối chiếu DECISIONS.md D21-13/14/15 và D22-5…D22-8. Không mở DESIGN-0.1, egm/01, CODE-MAP; không kiểm lại số dòng mã SPEC trích. Căn cứ là dòng SPEC. Lệch quyết định Owner: không thấy (H2…H8 khớp D22-5, D21-13, D21-14, D21-15, D22-7, D22-6; lịch Bảo sau S khớp D22-8).

| Mức | Mục SPEC | Vấn đề | Đề xuất |
| --- | --- | --- | --- |
| Required | §2.1 dòng 55 vs §2.2 S3 dòng 66, VD-24 | Guard bất biến chỉ cho valid_until giảm hoặc NULL→ngày, nên khoảng không bao giờ dài ra. Nhánh "AFTER UPDATE OF valid_until khi dài ra" của S3 là mã chết, không VD/MUT nào phủ. | S3 chỉ AFTER INSERT; bỏ cụm "như license_assignments_capacity_on_extend". |
| Required | §3.2 dòng 86-96 | Bảng chuyển trạng thái thiếu hàng chính: LINE_NOT_CHOSEN (occupiesSeat=true) rồi IT chọn dòng; đây là đường thoát duy nhất khỏi H4/H5/H6/H7. Thiếu cả LINE_NOT_CHOSEN với occupiesSeat=false. Không VD nào xuất phát từ LINE_NOT_CHOSEN (VD-1 xuất phát từ "chưa chiếm"). | Thêm hàng và VD tương ứng. |
| Required | §9 VD-15, §10 MUT-8, MUT-7 | MUT-8 trỏ "VD-15 biến thể khác workspace" nhưng VD-15 không có; ca "kỳ kế khác workspace" của H4 (dòng 29) không VD. MUT-7 ghi "VD-13 hoặc VD-14", mơ hồ. | Thêm VD-15b; chốt một VD cho MUT-7. |
| Required | §9 vs H5, §5 dòng 118-119 | Thiếu VD: kỳ hết hạn không gia hạn (closeExpiredLines), kỳ kế DRAFT, chọn dòng không phải K2 (VD-4 có 4 ca, MUT-12 chỉ bắt workspace_id). | Thêm VD cho 3 ca; thêm MUT bỏ kiểm K2 ở service và MUT bỏ closeExpiredLines. |
| Required | §5 dòng 120, VD-17/18 | SPEC khẳng định assertNotBelowOccupied đã cộng khoảng qua T1, nhưng không VD nào kiểm giảm purchasedQuantity dưới (quyền+khoảng). | Thêm ca vào VD-17 hoặc bỏ khẳng định. |
| Required | §11 E1-E3 | Không nêu thứ tự phụ thuộc; nếu E2 (ghi khoảng) merge trước E3 (đọc nhóm A) sẽ có khoảng mà chỗ đọc chưa trừ (vùng sức chứa nhạy cảm). | Ghi thứ tự E1→E3→E2→E4/E5→E6, hoặc E2+E3 cùng PR; mỗi task đạt CI độc lập. |
| Required | §11 E3, §4 dòng 108 | E3 gom ~15 điểm chạm (T1,T2,T3,T4,T6,T7,T9,T11, licensing-pool-stock.api, G1, stock summary) mà chỉ 3 VD (VD-1, 14, 19); MUT-4 chỉ bắt SharedPoolCapacityRepo; T3,T4,T9,T11 không MUT. Rủi ro phạm vi. | Tách E3a (T1,T2,T3, đủ cho VD-1) và E3b (phần còn lại); thêm MUT cho T3/T9/T11. |
| Required | §11 E4 | E4 gồm 3 sự kiện khác bản chất (recordNext có carry; đóng dòng + đổi workspace; thông báo + EMERGENCY_HOLDER). subscription-period.service.ts đã 518 dòng (trần 500). EMERGENCY_HOLDER (VD-21) độc lập chuyển kỳ. | Tách E4a (recordNext, VD-13..15), E4b (đóng dòng/đổi workspace, VD-16,17), E4c (thông báo+duty, VD-21; hoặc sang E2). |
| Optional | §2.1 dòng 47 | subscription_id, plan_id chép từ dòng + trigger guard = nguồn sự thật thứ hai, trái dòng 57. Lý do chỉ là "như license_assignments". | Bỏ 2 cột và guard; S1/S2/S3/EmergencySeatApi JOIN subscription_lines. Nếu giữ, ghi lý do hiệu năng. |
| Optional | §2.1 dòng 50 | end_reason 7 giá trị + CHECK đối ngẫu; 3 giá trị do IT (LINE_CHANGED, TURNED_OFF, ACCOUNT_REMOVED) đã có trong audit WORKSPACE.UPDATED. | Rút còn nhóm do hệ thống + BY_USER. |
| Optional | §3.2 dòng 100 | Hai action audit mới MOVED/ENDED trùng end_reason + thông báo §6; phải thêm danh mục + chữ tiếng Việt. | Một action EMERGENCY_SEAT_CHANGED kèm reason, hoặc bỏ audit hệ thống (lịch sử đã bất biến trong bảng). |
| Optional | §3.2 dòng 99 | Tầng khóa 6e khóa mọi khoảng của workspace; EXCLUDE đã chặn chồng, S3 khóa dòng, PATCH đã có 5b. 6e thực chất chỉ cần cho recordNext (không khóa workspaces). | Nêu rõ 6e chỉ phục vụ recordNext, hoặc để EXCLUDE làm chốt và ánh xạ 23P01. |
| Optional | §2.2 S3 dòng 66 | k2_only trùng kiểm service EMERGENCY_LINE_NOT_SERVING, không VD DB-level. | Giữ nếu có VD insert thẳng dòng K4 bị từ chối; không thì bỏ. |
| Optional | §9 | VD-11 là tập con VD-6(a)+VD-10; VD-9 tầm thường; VD-12 chồng ca rỗng của VD-5/6; VD-20 gộp ~6 nơi nhóm B nên khó thấy ca nào đỏ. | Gộp VD-11 vào VD-10, VD-9 vào VD-4; tách VD-20 theo từng nơi ở E6. |
| Optional | §3.1 dòng 78 | Quy tắc chọn subscriptionLine hiển thị (phủ hôm nay, không thì tương lai sớm nhất) thêm nhánh logic chỉ cho trạng thái trung gian, không VD. | Thêm VD hoặc đơn giản hóa. |
| Optional | §7 dòng 132-135, nhiều nơi | Rơi vào chi tiết thi công: công thức roundHalfAway, số dòng mã dày đặc sẽ lệch sau khi S merge (SPEC tự nhận dòng 9). | Giữ công thức tiền (hành vi); bỏ số dòng, chỉ để tên tệp/hàm. |
| Optional | §7 dòng 135 | emergencySeat là trường bắt buộc mới trong sharedPoolLinesSummarySchema = đổi hợp đồng API, SPEC không nhắc FE/tương thích. | Ghi rõ additive và báo FE, hoặc nullable ở bản chuyển tiếp. |
| Optional | §8 dòng 139 | Preflight/DATA_REPRESENTATIONS/Dockerfile data-reads làm E1 nặng (migration, S1, S2, S3, enum, guard, model). | Tách E1b nếu vượt sức một PR. |

Kết luận cuối: ĐẠT SAU KHI SỬA. Lõi thiết kế gọn và đúng quyết định Owner; cần sửa 8 điểm Required trên (bỏ nhánh UPDATE S3, thêm hàng chuyển trạng thái từ LINE_NOT_CHOSEN, sửa MUT-7/8 và VD thiếu, VD giảm purchasedQuantity, chốt thứ tự E1→E3→E2, tách E3 và E4) trước khi giao Bảo.
