# REVIEW Đợt 3b P1 — phản biện đối kháng Opus (D18-F) — nguyên văn — 19/12/2026

> Subagent Opus, chỉ đọc qua `git show`/`git grep` trên `2b78c3d63ac29789dcd46f02dcf422b973f553b1`. Điều phối lưu nguyên văn; phần kiểm lại của điều phối ở `REVIEW-D3B-P1-2026-12-19.md`.

Báo cáo phản biện đối kháng làn P1 gói 3b (`b3879371e..2b78c3d63`, chỉ `src`, `prisma`, `test`)

Mọi kết luận dưới đây đã kiểm trên đúng SHA `2b78c3d63ac29789dcd46f02dcf422b973f553b1` bằng `git show`/`git grep`. Tôi không chạy test, không sửa gì.

## Phát hiện

### R-1 — Required (cần Owner quyết, vì SPEC thiếu và coder không ghi GAP): không chặn người nhận đã nghỉ, bị chặn truy cập, chưa vào làm hoặc đã hết hợp đồng

- **Tệp:dòng:** `src/modules/licensing/role-right/role-right-grant.service.ts:97-106` (`lockBeneficiary`). Hàm chỉ khóa `employees` rồi hỏi vai; không đọc `status`, `isAccessBlocked`, `hireDate`, `contractEndDate`.
- **Kịch bản:**
  - (a) Người duyệt chi A có hồ sơ nghỉ việc đã tới mốc chặn: `status = ACTIVE`, `isAccessBlocked = true`, vai `SPENDING_APPROVER` vẫn còn. IT gọi `POST /role-rights` ⟹ 201, ghế mới `valid_from = hôm nay`. Vòng thu hồi nghỉ việc đã mở tác vụ cho các ghế có lúc chặn, nên ghế mới lọt.
  - (b) A là `CONTRACTOR` có `contractEndDate` < hôm nay, gửi `expectedEndDate` ≥ hôm nay ⟹ 201. Trigger DB chỉ đòi có ngày kết thúc, không so với hạn hợp đồng.
  - (c) `hireDate` > hôm nay ⟹ ghế bắt đầu trước ngày vào làm.
  - (d) `status ≠ ACTIVE` mà dòng grant vai chưa gỡ ⟹ 201.
- **Luật vi phạm (thẩm quyền cao hơn SPEC):** `QĐ-77f`, `QĐ-110d`, `INV-07`/R-38. Luồng cấp hiện có áp đủ các luật này ở `provisioning/tasks/provisioning-holder.service.ts:127-139` (`requireCanBegin`, `ProvisioningBeneficiaryNotStartedError`, `ProvisioningContractEndedError`) và `provisioning-grant.policy.ts:32` (`beneficiaryGrantRefusal`).
- **Vì sao Required:** SPEC §3.1 không nói tới các ca này. Theo `PROMPT-CODER-LUAT-CUNG` (SPEC lệch code thật, vùng quyền/thu hồi), coder phải ghi `GAP` và dừng. Bảng GAP không có ⟹ hỏi Owner trước khi merge.

### R-2 — Required (cần Owner quyết): `accountIdentifier` không kiểm tên miền công ty và lưu nguyên chuỗi chưa trim

- **Tệp:dòng:**
  - `role-right-grant.service.ts:56` ghi `accountIdentifier: input.accountIdentifier` nguyên văn.
  - `role-right.dto.ts:15-19` chỉ kiểm 1–320 ký tự và chuỗi không rỗng sau chuẩn hóa.
- **Kịch bản:**
  - `accountIdentifier = "ceo@gmail.com"` ⟹ 201. Luồng cấp Request trả `PROVISIONING.PERSONAL_ACCOUNT` qua `chooseAccount` (`provisioning/provisioning.policy.ts:134-144`). `FREE_MAIL_DOMAINS` và luật `FR-2.9` nằm ngay trong `account-identifier.policy.ts`, tệp mà service đã import.
  - `"  ceo@acme.vn "` ⟹ `account_identifier` lưu cả khoảng trắng, trong khi `normalized_account_identifier` đã trim. Luồng Request trim trước khi ghi. Hệ quả: hiển thị và bước cấp tay ở nhà cung cấp dùng chuỗi bẩn.
- **Luật vi phạm:** `FR-2.9`, `US-07-01` AC-9. SPEC §3.1 Body im lặng ⟹ là ca "SPEC lệch code thật", phải có GAP.

### O-1 — Optional: nguồn K2 không chặn ứng dụng đã `RETIRED`, nguồn K4 thì có

- **Tệp:dòng:** `role-right-source.service.ts:64-88`. Nhánh K2 không đọc `target.applicationStatus`; nhánh K4 kiểm ở dòng 111.
- **Kịch bản:** ứng dụng đã `RETIRED` nhưng thuê bao `FIXED` vẫn `ACTIVE` và còn phục vụ ⟹ 201. Các luồng khác đều từ chối ca này:
  - Request: `requests/access-request/request-facts.service.ts:168`.
  - Baseline: `assignment/baseline-target.policy.ts:44`.
- **Đánh giá:** SPEC §3.1 bước 6 không liệt kê ca này (bước 7 có cho K4) ⟹ SPEC không nhất quán. Đề nghị hỏi Owner: thêm `SOURCE_NOT_POOL` `reason` mới hay dùng `LINE_NOT_SERVING`.

### O-2 — Optional (vùng quyền): nhánh 403 của K4 không có test nào

- **Tệp:dòng:** `role-right-source.service.ts:110`.
- **Kịch bản:** VD-9 chỉ dùng nguồn K2 (`role-right.integration-spec.ts:287-294`). Đột biến xóa dòng 110 sẽ sống: IT không phụ trách lô vẫn cấp được K4 mà không test nào đỏ. Điều phối chỉ chạy đột biến "remove K2 FORBIDDEN check".
- Nhánh `applicationStatus !== 'APPROVED'` ở dòng 111 cũng không có test (VD-7b chỉ phủ `keyBinding`).
- **Đề nghị:** thêm một ca VD-9 cho K4 (ngoài bảng VD ⟹ ghi `GAP` hoặc được điều phối duyệt).

### O-3 — Optional: thuê bao chưa biết số ghế trả sai mã lỗi

- **Tệp:dòng:** `assignment/assignment-conflicts.repo.ts:20` (`isCheckViolation(error, 'seats of the subscription')`), dùng ở `role-right-grant.service.ts:133-136`.
- **Kịch bản:** dòng hoặc kỳ chưa biết số ghế ⟹ trigger `license_assignment_check_capacity` báo "The number of seats of the subscription is not known". Chuỗi này khớp cùng từ khóa với "hết ghế" ⟹ API trả 409 `ROLE_RIGHT.NO_FREE_SEAT` `reason NO_FREE_SEAT`, dù không phải hết ghế. Luồng Request có mã riêng `SUBSCRIPTION_QUANTITY_UNKNOWN`. Hợp đồng lỗi §4 không có ca này.

### O-4 — Nit/vận hành: tách pha tạo cửa sổ dữ liệu hỏng không sửa được

- Nếu `dev` sau P1 được deploy, hoặc chạy demo gia hạn, trước khi P2 merge:
  - `assignment-carry.repo.ts:34` chèn hàng `RENEWAL_CARRY` với `role_right = false`. CHECK `role_right_shape` cho qua (nhánh ELSE).
  - Trigger `license_assignment_reject_change` (đã thêm 3 cột) cấm sửa lại sau đó ⟹ chuỗi quyền theo vai đứt vĩnh viễn.
  - Ghế quyền theo vai của người có placement còn bị tính seat-tháng cho phòng (T5 chưa có).
- Không phải báo "thiếu T4/T5". Đề nghị ghi rõ trong handoff: **không phát hành `dev` → `main` và không ghi gia hạn thật giữa P1 và P2**.

### O-5 — Nit: test migration chưa bắt nhánh `kind = 'PERSONAL'` của CHECK

- **Tệp:** `test/integration/licensing/role-right-migration.integration-spec.ts`. Mọi insert đều cứng `'PERSONAL'`.
- Đột biến bỏ `"kind" = 'PERSONAL'` khỏi `license_assignments_role_right_shape` (M2 dòng 26) sẽ sống.
- CHECK cũng không ràng buộc `role_right_origin_id` trỏ tới một hàng `ROLE_RIGHT` cùng người và cùng gói: một hàng `RENEWAL_CARRY` gắn gốc tùy ý vẫn được DB nhận. Đúng chữ SPEC, nhưng toàn vẹn chuỗi chỉ dựa vào code.

### O-6 — Nit: VD-1 không kiểm nội dung `after` của audit

- **Tệp:dòng:** `role-right.integration-spec.ts:185-190` chỉ kiểm `action` và `actor`. SPEC §3.1 bước 11 liệt kê các trường của `after`.
- Code ghi `source: input.source` (cả object) ở `role-right-grant.service.ts:~85` ⟹ khớp SPEC, nhưng không test nào giữ.

### O-7 — Nit: thiếu vài ca validation mà SPEC §9 liệt kê

- `test/http/licensing/role-right.http-spec.ts` thiếu ca "thiếu `source`" và ca "`evidenceDocumentIds` > 3".
- Ca trùng id chỉ có ở unit `role-right.dto.spec.ts`, không qua pipe HTTP.

### Ngoài ra

- Tôi **không tìm thấy** lỗi cụ thể ở các phần sau: thứ tự khóa ghi theo §8; thứ tự ưu tiên mã lỗi theo các bước §3.1; `personalOfPlan` (`HOLDING` đã gồm hàng chưa bắt đầu); `lockFreeOfLot` (alias `subscription_id` nhất quán với `lock`); truy vấn danh sách (chọn hàng hiện tại trước khi lọc phạm vi IT, `chain_open`, phân trang, thứ tự sắp); các field không lọt ra wire qua `toAssignmentWire`; các enum nguồn viết tay; hàm guard M2 (diff với `20261231005200` chỉ thêm 3 cột).
- `LicenseKeyAssignmentService.assign` khóa lại lô (6a) và key (7b) sau khi đã chèn Assignment (8). Các khóa này đã giữ sẵn trong cùng transaction nên không phải vi phạm thứ tự thật.

## Đã soi

- Toàn bộ diff `src`, `prisma`, `test` giữa hai SHA (43 tệp).
- Đọc thêm tại SHA: `assignment.repo.ts`, `assignment-conflicts.repo.ts`, `license-key.repo.ts`, `license-key-assignment.service.ts`; `seat-target.service.ts`, `subscription-line.policy.ts`, `subscription-granting.repo.ts` (`notTakenOverOn`); `provisioning-holder.service.ts`, `provisioning-grant.policy.ts`, `provisioning.policy.ts` (`chooseAccount`), `account-identifier.policy.ts`; `account-record.service.ts` (`lockSpendingApproverAmong`), `contract-evidence-query.service.ts`, `catalog.extension-points.ts`.
- Trigger DB: `license_assignment_check_rules`, `license_assignment_check_capacity`, `license_assignments_k1_terms`, trigger gắn key của lô (`20261203000200`).
- `docs/rules/database-business.md` (bảng tầng khóa).
- SPEC 0.8 (§0–§15) và PLAN "Sửa 0.9", "Sửa 1.0" trên `origin/docs/coordinator-2026-12-18d`.
