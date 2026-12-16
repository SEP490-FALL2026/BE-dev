# EGM Đợt 3b — vòng zoom-out (Sonnet) — nguyên văn — 16/12/2026

**Review đơn giản và phạm vi: SPEC/PLAN Đợt 3b (R8), bản 0.1**

Lõi R8 bám đúng D16-I, P, U, Z, AD, AG, AH, AI. Phần phình ra nằm ở lớp quanh lõi: thông báo, nhiều mã lỗi, nhiều field và filter, quá nhiều VD/MUT, một job riêng và quá nhiều tệp. Tôi chỉ đọc SPEC, PLAN và DECISIONS. Tôi chưa đọc nội dung các tệp `egm/07…12`. Chỉ có một lượt grep đếm sơ bộ trong `src`, nên chưa đối chiếu code với các đề xuất tái dùng. Chỗ nào phụ thuộc code chưa kiểm đều ghi "cần xác minh".

**1. Major: Thông báo `ROLE_RIGHT_GRANTED` không có trong quyết định nào**

- Trích: §3.1 bước 11 "Audit `ROLE_RIGHT.GRANTED` … **Thông báo** `ROLE_RIGHT_GRANTED` cho Super Admin"; PLAN T2 "`notifications` mã `ROLE_RIGHT_GRANTED` + chữ".
- D16-P chỉ liệt kê K2, K4, tệp bằng chứng và danh sách.
- Đề xuất: bỏ thông báo, giữ audit. Super Admin đã xem cả công ty qua `GET /role-rights`. Nếu cần thì đưa vào backlog.

**2. Major: `ALREADY_HELD` kéo theo cả một chuỗi cơ chế mà không có Owner decision**

- Trích: §3.1 bước 2 và 7 ("`employees` … `FOR UPDATE` … tuần tự hóa hai lượt ghi cho cùng người (kiểm `ALREADY_HELD` theo gói)").
- Chuỗi kéo theo: bước 7, `role-right.repo.ts`, `role-right.policy.ts`, VD-10, VD-11, MUT-3, MUT-4, và có thể VD-16.
- Không quyết định nào trong D16-I … AI đòi quy tắc "một người một gói". SPEC cũng đã ánh xạ `OVERLAP` và `IDENTIFIER_IN_USE` từ DB sang `ALREADY_HELD`.
- Cần xác minh: ràng buộc chồng ngày của `license_assignments` có tính theo (employee, plan) không.
- Đề xuất:
  - Nếu DB đã chặn, bỏ bước 7, VD-10, VD-11, MUT-3 và chỉ dùng lỗi DB.
  - Nếu Owner vẫn muốn rule này, phải có dòng quyết định riêng.
  - Khi bỏ rule, thử hạ khóa `employees` xuống `FOR SHARE`, theo đúng thứ tự khóa của đổi vai.

**3. Major: Quá nhiều mã lỗi, lại không nhất quán**

- Trích: §3.1 có ít nhất 12 mã: `SOURCE_NOT_FOUND`, `SOURCE_NOT_POOL`, `NOT_SPENDING_APPROVER`, `NOT_ALLOWED`, `EVIDENCE_INVALID`, `NEXT_PERIOD_RECORDED`, `ALREADY_HELD`, `EXPECTED_END_REQUIRED`, `IDENTIFIER_IN_USE`, và `NO_FREE_SEAT` với ba `reason`.
- Không nhất quán: bước 5 và VD-2 ghi `NO_FREE_SEAT` không tiền tố, còn bước 8 ghi `ROLE_RIGHT.NO_FREE_SEAT`.
- Mỗi mã kéo theo thêm openapi example route codes, example messages và manifest.
- Đề xuất:
  - Gộp `NOT_ALLOWED` vào `NOT_SPENDING_APPROVER`, vì Super Admin không giữ vai nên cùng một lỗi (D16-I).
  - Gộp `SOURCE_NOT_FOUND` và `SOURCE_NOT_POOL` thành một mã.
  - Dùng một `ROLE_RIGHT.NO_FREE_SEAT` với `details.reason` cho cả K2 và K4, viết thống nhất.

**4. Major: Quá nhiều tệp trong T2 cho một service `grant`**

- Trích: PLAN T2 liệt kê `controller`, `service`, `policy` (+spec), `dto` (+spec), `errors`, `http-errors`, `repo`.
- Đề xuất:
  - Giữ `controller`, `service` (gồm `grant` và `list`), `dto`, `errors`.
  - Gộp `errors` với `http-errors`.
  - Bỏ `policy` nếu bỏ `ALREADY_HELD`.
  - Không tạo `role-right.repo.ts` riêng. Đặt query danh sách vào `AssignmentRepo`, cùng chỗ với `openRoleRights`.

**5. Major: Job riêng nên gộp vào sweeper hiện có**

- Trích: §3.5 "`RoleRightEndSweeper` + `RoleRightEndService` … theo **đúng** mẫu `ExpiryRevocationSweeper`" và PLAN T4.
- Cách này nhân bản cả cặp job và service, thêm đăng ký trong `licensing.module.ts` và một nhịp 5/60 phút thứ hai. Cả hai đều mở thu hồi qua `RevocationService.open` theo từng hàng.
- Đề xuất: thêm một bước `sweepRoleEnded(now)` vào `ExpiryRevocationService`, chạy cùng nhịp với `ExpiryRevocationSweeper`. Chỉ tách job nếu cần nhịp khác. Cần xem code `expiry-revocation.*` để xác nhận.

**6. Minor: `GET /role-rights` thừa field và filter**

- Trích: §3.2 "`status = ACTIVE | ENDED | ALL`", "`holderStillApprover` (đọc lúc trả)", "tác vụ thu hồi đang mở (`taskId`, `dueOn`)".
- `holderStillApprover` buộc truy vấn thêm bảng vai. Task thu hồi đang mở buộc join thêm bảng tác vụ.
- Đề xuất: bỏ `holderStillApprover`, `taskId`, `dueOn`. Bỏ filter `status`, chỉ giữ "chưa kết thúc". Giữ phân trang chuẩn.

**7. Minor: `note?` thừa**

- Trích: §3.1 body "`note?` (≤ 500)".
- Không quyết định nào yêu cầu. Audit và bằng chứng đã đủ.
- Đề xuất: bỏ `note?`.

**8. Minor: Kiểm IT phụ trách hai lần**

- Trích: §3.1 bước 1 ("403 nếu không phải IT phụ trách") và bước 5 ("Kiểm lại IT phụ trách trên đích đã khóa").
- Đề xuất: chỉ kiểm một lần sau khi khóa nguồn. Bước 1 chỉ cần đọc để biết `planId`/`subscriptionId`.

**9. Minor: `owningDepartmentId` và `grantedOn` có thể thừa**

- Trích: §3.1 bước 8 "`owningDepartmentId` = phòng hiện tại của người nhận hoặc `null`" và "`validFrom = grantedOn = hôm nay`".
- Chi phí đã vào Chưa phân bổ (`costCenterId null`, §3.6), nên phòng không phục vụ chi phí.
- Đề xuất:
  - Ghi `owningDepartmentId = null`, trừ khi báo cáo khác cần cột này (cần xác minh).
  - Bỏ `grantedOn` nếu chỉ lặp `validFrom`, và sắp danh sách theo `valid_from` (cần xác minh).

**10. Major: 27 VD / 11 MUT quá nhiều, nhiều cái chỉ kiểm hành vi có sẵn hoặc chồng nhau**

- Trích: §5 và §6.
- Nên cắt hoặc gộp:
  - VD-25 và VD-26: SPEC tự gọi là "luật có sẵn" và "như hiện có". Chúng kiểm code của Đợt khác. Bỏ cả hai.
  - VD-14: kiểm trigger DB (INV-01), không phải code của gói này. Bỏ.
  - VD-20 và VD-21: gộp thành một test idempotent.
  - VD-23 và VD-24: cùng đọc kết quả carry, gộp.
  - VD-3, VD-7, VD-8, VD-9: chỉ là từ chối đơn giản, chuyển sang http hoặc unit.
  - VD-16: chỉ cần nếu giữ khóa `employees` FOR UPDATE (xem finding 2). Giữ VD-15 vì nó kiểm khóa vai thật.
- MUT:
  - Bỏ MUT-3 và MUT-4 theo finding 2.
  - MUT-7, MUT-8, MUT-11 bắt cùng loại lỗi mà VD đã kiểm, có thể cắt.
  - Giữ khoảng 6: MUT-1, 2, 5, 6, 9, 10. Mỗi MUT là một nhánh CI.
- Mục tiêu: khoảng 15 VD và 6 MUT.

**11. Minor: Migration M2 sao chép CHECK**

- Trích: §4 M2 "mở hai CHECK của `20261222000100_it_evidence_owner` … (chép định nghĩa mới nhất)".
- Sao chép dễ lệch nếu Đợt 3 đổi cùng CHECK.
- Đề xuất: thêm bước "đọc định nghĩa tại thời điểm làm" vào T1. Có thể bỏ CHECK `role_right_lot_id IS NOT NULL ⟹ role_right`, vì guard bất biến đã khóa cột.

**12. Minor: T6 làm quá**

- Trích: PLAN T6 "ví dụ ghi R8 và job quét".
- Đề xuất: chỉ thêm một dòng `app_users` vào bảng tầng của `database-business.md`.

**Nên giữ nguyên:**

- Cờ `role_right` bền (vì `carry` đổi `source` sang `RENEWAL_CARRY`).
- Job quét theo D16-AD, chỉ gộp chỗ chạy.
- Bằng chứng qua route chung và listener theo mẫu `license-key-evidence-read.listener.ts`.
- Q1 từ chối kỳ kế đã ghi (D16-AI).
- Không `takeBack`, không listener đổi vai, không sửa cổng BL-D3-1.

**Verdict:** Lõi R8 đúng phạm vi Owner, nhưng nên bỏ thông báo, bỏ hoặc xác nhận lại `ALREADY_HELD`, gộp mã lỗi và tệp, gộp job vào sweeper hiện có, và giảm xuống khoảng 15 VD / 6 MUT trước khi EGM.
