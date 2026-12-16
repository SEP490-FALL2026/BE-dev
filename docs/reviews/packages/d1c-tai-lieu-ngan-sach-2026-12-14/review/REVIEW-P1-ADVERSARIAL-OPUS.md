# Phản biện độc lập P1 (Bảo, 1c) — phần BM-12/BM-13/seed — Opus, chỉ đọc — nguyên văn — 16/12/2026

Đây là kết quả review đối kháng, chỉ đọc. Phạm vi: `cells.ts`, BM-12/BM-13, seed và các test liên quan, tại `db065c51c`, base `30852d362`. Không có mục Critical. Có 5 mục Required: số 1, 2, 3, 4 (đều cần Owner chốt hướng sửa) và số 5 (thiếu test nghiệp vụ).

**Các phát hiện**

1. **Required: bộ đọc lấy cột theo vị trí, nhưng kiểm tiêu đề không theo vị trí.** Vị trí: `src/modules/budgets/budget-forms/version-form-reader.policy.ts:32-39`, `:41-50`, `:78`.
   - `headerOf` và `MISSING_COLUMN` chỉ kiểm nhãn có mặt ở đâu đó trong A..J. `rowOf` thì cứng cột 1/3/4/9/10 (ô `Số chốt` luôn là cột I).
   - Mật khẩu bảo vệ trống, ô tiêu đề B..J không khóa. Finance bỏ bảo vệ rồi kéo cột `Số hệ thống (VND)` sang sau `Số chốt (VND)`, tức đổi chỗ H và I.
   - Hệ quả: mười nhãn vẫn đủ, không lỗi gì. Bộ đọc lấy số hệ thống làm số chốt. Nếu `base` bằng tổng số hệ thống thì gửi 200, không cảnh báo, `form_lines.finalMinor` ghi sai số Finance đã chốt.
   - Đề xuất: kiểm `header.values[i] === normalizeLabel(layout.columns[i])`, lệch thì báo `MISSING_COLUMN`. SPEC không nói rõ chỗ này nên cần Owner chốt.

2. **Required: bảo vệ sheet làm Finance không xóa được dòng.** Vị trí: `version-form-template.policy.ts:64` (cột A `locked`) và `:106` (`protect('', { insertRows, deleteRows })`).
   - Excel không cho xóa hàng có ô khóa, kể cả khi đã bật `deleteRows`. Cột A khóa nên mọi dòng đều có ô khóa.
   - Bước "xóa dòng" (§4.2, C-8) vì thế không làm được trong Excel nếu không bỏ bảo vệ. Hàng Finance chèn thêm cũng không xóa được.
   - Ngoài ra, chèn hàng ngay trên hàng `Số cơ sở` thì công thức `SUM(I9:I12)` không giãn, Excel hiện tổng sai (bộ đọc bỏ qua ô này, nhưng Finance nhìn số đó để đặt `base`).
   - Test C-8 dùng `spliceRows` của exceljs nên không bắt được. Đây là xung đột ngay trong SPEC §4.1/§4.2, cần Owner chọn: bỏ khóa cột A, hoặc chấp nhận Finance phải bỏ bảo vệ.

3. **Required: mã dòng chạy sang đổi tiền tố khi nhóm đổi.** Vị trí: `version-form-template.policy.ts:41`; `version-form-check.policy.ts:156-159`, `:165`, `:97-100`.
   - Mã là `${CS|CP}-${requestId}`. Một yêu cầu `PENDING_SPEND` được duyệt chi sau khi Finance tải mẫu sẽ đổi mã từ `CP-<id>` thành `CS-<id>`.
   - Tệp còn `CP-<id>` nên ra `UNKNOWN_LINE_CODE` (chặn gửi), kèm `CARRIED_OVER_MISSING` cho `CS-<id>`.
   - Tương tự khi số chạy sang về ≤ 0: dòng bị `carriedFormRows` lọc khỏi tập mã, nên dòng có sẵn trong tệp thành `UNKNOWN_LINE_CODE`.
   - Đúng chữ SPEC ("không thuộc tập mã lúc kiểm"), nhưng một việc bình thường của Người duyệt chi lại chặn Finance phải tải mẫu lại. Cần Owner chọn mã ổn định theo `requestId` hay giữ như SPEC.

4. **Required: một phòng lỗi làm hỏng cả mẫu chung.** Vị trí: `version-form-template.service.ts:61`, `:90`; provider `VERSION_FORM_DEPARTMENT` ở `budgets.module.ts` (~dòng 224-231).
   - `forCycle` chạy `inputOf` cho mọi phiên bản. Chỉ cần một phiên bản có cost center không phải `UNIT`, hoặc phòng ban không đọc được, provider trả `null` rồi ném `BudgetCostCenterNotFoundError`.
   - Hệ quả: `GET /budget-cycles/{year}/form-template` trả 404 cho cả kỳ, Finance không tải được mẫu cho các phòng còn lại. SPEC §4.1 không có lỗi 404 này cho route chung.

5. **Required (độ phủ test): BM-13 lỗi chưa có test tích hợp.** Vị trí: `ceiling-form.service.ts:68-76` và `ceiling-form.policy.ts:19-31`.
   - §4.8 nói mọi lỗi đọc hoặc sai mẫu (thiếu sheet `BM-13`, thiếu nhãn, ô âm, quá cỡ, không phải xlsx) phải lưu `{ unreadable: true }`.
   - Chỉ có unit `readCeilingForm` trả `null`. Không test tích hợp nào xác nhận cột lưu `unreadable: true` và cảnh báo `CEILING_FILE_UNREADABLE` qua `GET` kỳ. Không có dòng C-n nào cho việc này.
   - Nếu `read()` ném lỗi thay vì trả `null` (ví dụ đổi nhánh `catch`) thì không test nào đỏ.

6. **Nit: chuỗi `actual` của vấn đề không cắt độ dài.** Vị trí: `version-form-check.policy.ts:100` (`actual: line.lineCode`), `:61-63`, `:47`; schema ở `budget-forms.dto.ts` (`problemSchema`).
   - BM-10 cắt `actual` 100 ký tự (`proposal-form.policy.ts` `cellProblem`). BM-12 không cắt.
   - Workbook cố ý ghi ô `Mã dòng` dài 32.767 ký tự trên 50 dòng sẽ tạo body lỗi 422 khoảng 1,6 MB (giới hạn giải nén 5 MiB vẫn cho qua).

7. **Nit: cắt chuỗi có thể tách đôi một emoji.** Vị trí: `version-form-check.policy.ts:139-143`.
   - `slice(0, 200)` / `slice(0, 500)` cắt theo đơn vị UTF-16. Nếu emoji nằm đúng ranh giới, ký tự bị cắt đôi.
   - Khả năng xảy ra (chưa thử): Postgres JSONB từ chối `\uD83D` đứng một mình, nên `record` có thể trả 500 khi gửi.

8. **Nit: tải mẫu từng phòng không chặn phiên bản đã tách hoặc `REVISION`.** Vị trí: `version-form-template.service.ts:43`.
   - Gọi `isEditable(version.state)` mà không truyền `detachedAt`, nên phiên bản đã tách vẫn tải được mẫu (gửi thì bị chặn). Phiên bản `REVISION` cũng tải được.
   - SPEC chỉ nói `DRAFT` / `CHANGES_REQUESTED`. Lệch nhẹ so với `prepareForSend`.

9. **Nit: sheet ẩn vẫn được chọn.** Vị trí: `version-form-reader.policy.ts:72-74`.
   - Chọn sheet theo `workbook.worksheets` mà không bỏ sheet ẩn.
   - Một bản cũ `BM-12 ENG` đang ẩn, đứng trước bản đang hiện, sẽ được đọc thay bản Finance thấy. Hệ quả là số Finance thấy khác số được lưu.

10. **Nit: so dự phòng kho dùng số nhập, không dùng số hiệu lực.** Vị trí: `cycle/ceiling-document.policy.ts:35` (`cycle.sharedPoolReserveMinor ?? 0n`).
    - Wire của kỳ hiển thị dự phòng hiệu lực `effectiveReserveOf(entered, poolDelta)`. Cảnh báo BM-13 lại so với số nhập, cũng như `POOL_RESERVE_CHANGED` ở `version-form.service.ts:146`.
    - Sau một lần chuyển kho, Finance thấy hai số khác nhau mà không có cảnh báo tương ứng. SPEC ghi "hiện tại" nên cần Owner chốt nghĩa.

11. **Nit: `ceilingDocument` trả `null` khi đã đính nhưng chưa kiểm.** Vị trí: `cycle/ceiling-document.policy.ts:66-67`.
    - SPEC chỉ nói `null` khi "không đính **và** chưa kiểm". Nếu đọc chữ "và" theo nghĩa hẹp thì code lệch SPEC.

12. **Nit (seed): mỗi lần gửi đều tải lên tệp mới.** Vị trí: `src/cli/seed/steps/budget.steps.ts:94-95` và `budget-files.ts:109`.
    - Bản cũ dùng lại tệp đã có. Bản mới lần nào gọi `sendVersion` cũng tải lên một tệp `VERSION` mới.
    - Một lần gửi lỗi rồi chạy lại seed nhiều lần sẽ cộng dồn tệp (tệp không xóa được), tới `MAX_RECORD_ATTACHMENTS` = 20 thì bị 409 `LIMIT_REACHED`. `seed:reset` vẫn chạy được.
    - Thêm: nếu `baseReason` là chuỗi rỗng, `??` giữ `''` nên dòng "Điều chỉnh" thêm vào sẽ bị `REASON_REQUIRED`.

13. **Nit (test): DDL trên DB dùng chung.** Vị trí: `test/integration/budgets/budget-version-form-template.integration-spec.ts:217-231` (C-63).
    - Test chạy `ALTER TABLE ... DROP/ADD CONSTRAINT budget_versions_initial_only` trên DB của suite. Định nghĩa khôi phục khớp bản migration `NOT VALID`.
    - Nếu suite khác chạy song song trên cùng DB thì sẽ có khoá `ACCESS EXCLUSIVE` và một khoảng không có ràng buộc.

14. **Nit (tên test).**
    - C-41 và C-56 chỉ nằm trong tên test C-40 và C-39 (`budget-cycle-files.integration-spec.ts:54`, `:68`), tên không bắt đầu bằng mã.
    - Test unit C-2 (`version-form-check.policy.spec.ts:63`) không đi qua `writeBuffer`/`load`, nên không chứng minh "tải rồi đọc lại"; C-3 ở mức I mới phủ việc này.

15. **Không thấy lỗi ở các mảng sau.**
    - C-27: các hàm ô chuyển sang `cells.ts` giữ nguyên từng byte, BM-10 chỉ đổi import, spec BM-10 không đổi.
    - Nối vào production: mọi service/route trong phạm vi đều có provider và được gọi ngoài test.
    - Cạnh capability đúng §3.
    - Tiền: dùng `bigint`, nhận 0, chặn số âm, không làm tròn, tổng tính đúng từ các dòng. `BASE_MISMATCH` bị chặn đúng khi có `WRONG_TYPE`/`REQUIRED_EMPTY`. `RESERVE_MISMATCH`, `POOL_RESERVE_CHANGED` đúng §4.3.
    - Đọc lại tệp trong giao dịch, có so cả `finalObjectKey` và `sizeBytes`.
    - Các dòng C-n trong phạm vi (C-1…C-20, C-36, C-38…C-43, C-47, C-63) đều có test với assert đủ chặt (mảng khớp đúng độ dài).
    - Ánh xạ MUT-1…MUT-6, MUT-13, MUT-15, MUT-18, MUT-23 → test: hợp lý khi đọc (chưa tự chạy đột biến).
    - Các kỳ vọng test bị sửa (`ATTACHMENT_REQUIRED` → `VALIDATION_ERROR`, spy `totalsByGroup` → `rowsOf`, test seed) đều có căn cứ ở §4.4/§4.12. Path dạng chuỗi ở http/mf4 đã ghi GAP-1.
    - C-64 thuộc làn P2, không phải làn Bảo, nên ngoài phạm vi.

**Đã xem:** diff `cells.ts`/spec và BM-10 policy; toàn bộ `budget-forms/` (policy, service, repo, json, dto, errors, controller, specs); `cycle/ceiling-document*`; diff `cycle.repo`/`cycle.service`/`package.service`/`cycle.dto`; `version.service.send`; `totalsOfRows`; nguồn `CarriedOverRowsService`; `budgets.module`; seed `budget-files.ts`, `budget.steps.ts` + specs; `test/support/budget-form.ts`; các integration spec send/read/template/cycle-files/ceiling-document; diff các test cũ bị sửa; SPEC §3/§4.1/§4.3/§4.7/§4.8/§4.12/§6/§7; bảng GAP trong `PROGRESS-1C-P1.md`. Chưa chạy test hay đột biến nào; mọi kết luận về hành vi Excel và Postgres (mục 2, 7) dựa trên hiểu biết, chưa thử thực tế.
