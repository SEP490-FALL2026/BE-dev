# EGM Đợt 4 — 13-comprehension (Sonnet, SPEC/PLAN 0.3) — nguyên văn

**What this proposes**

Hiện tại, đổi gói A sang gói B trong cùng một kỳ thuê bao bị chặn bằng 409 `SWITCH_SAME_SUBSCRIPTION`. R9 bỏ chặn này cho một nhóm ca hẹp: K2, `FIXED`, cùng tài khoản, quyền nguồn `L` đã chạy từ trước hôm nay và không có tác vụ thu hồi sống.

- **Lúc mở tác vụ cấp:** hệ thống ghi hàng chờ `R` trên dòng gói mới. `R` giữ một seat trống của dòng đích từ ngày mở. `L` giữ nguyên, vẫn tính tiền và vẫn chiếm seat dòng cũ.
- **Lúc IT bấm hoàn tất:** trong một giao dịch, hệ thống kiểm lại `L` dưới khóa, kết thúc `L` vào `completedOn`, gán `granted_on` của `R` bằng `completedOn` và hoàn cam kết ngân sách còn lại của gói cũ. Kết quả là `IN_PLACE`, không có tác vụ thu hồi.
- **Thất bại hoặc hủy:** chỉ `R` bị hủy, `L` không bị chạm.
- **Cơ chế phụ trợ:** một migration thêm cột `switch_source_assignment_id` và dựng lại hai EXCLUDE, để `R` và `L` cùng người, cùng kỳ, cùng tài khoản tồn tại song song trong lúc chờ.

**How the existing system works, per this document**

- Mỗi lần cấp tạo một hàng `license_assignments` ngay lúc mở. Trigger sức chứa đếm hàng đó từ `valid_from`, còn tiền tính từ `granted_on`.
- Guard bất biến không cho đổi `valid_from`.
- Hai EXCLUDE cấm trùng ngày cho cùng người, cùng kỳ hoặc cùng định danh tài khoản.
- Đổi gói khác thuê bao hiện cấp gói mới trước, rồi mở tác vụ `REVOKE` cho `L` hạn +2 ngày làm việc.
- Gia hạn kỳ bị chặn khi còn tác vụ mở.

Tôi viết lại được cả hai phần. Phần "làm gì" và "khi nào" rõ nhờ §4 mở đầu và ví dụ Figma. Phần "vì sao" chỉ hiểu một nửa (Major M1).

## Blocker

**B1. §4.4 bước 2 và §0, ký hiệu `liveSuccessorOf` bị mô tả hai kiểu.**
- §0 định nghĩa `L` là "hàng" và gọi `liveSuccessorOf(switchFromAssignmentId, employeeId)`. §4.4 viết `liveSuccessorOf(L.id) = L.id`, chỉ một tham số, và so với id.
- Trong BE, hàm là `liveSuccessorOf(tx, assignmentId, employeeId): Promise<string | null>`, trả về id chứ không trả hàng (`revocation-view.service.ts:187`).
- Coder phải đoán: tải hàng bằng gì, khóa lúc nào, và `employeeId` lấy từ đâu ở bước hoàn tất.
- Vùng nhạy cảm nên coder phải ghi GAP và dừng.
- Viết lại: "`L` = hàng có id `R.switch_source_assignment_id`. `successorId = AssignmentChainRepo.liveSuccessorOf(tx, L.id, R.employeeId)` (trả id hoặc null). Ca (i): `L.validUntil IS NULL` và `successorId = L.id`. Ca (ii): `L.validUntil ≤ completedOn` và `successorId IS NULL`. Ca (iii): mọi trường hợp còn lại, với `CARRIED` nếu `successorId` khác null và khác `L.id`, ngược lại `ENDS_LATER`."
- Ca `L.validUntil IS NULL` nhưng `successorId` khác `L.id` hiện rơi vào "còn lại" mà không nói rõ. Ca `L.validUntil ≤ completedOn` mà còn successor sống cũng vậy.

**B2. §4.4 bước 3, 4, 5: `AssignmentEndService.end`, `RightChain` và `afterInPlaceSwitch` không đủ thông tin để cài.**
- Bước 3: §2.2 nói `end` nhận `{ …, until, taskId }` và `taskId` là tác vụ thu hồi. Bước 3 đòi truyền "nguyên nhân `{kind:'IN_PLACE_SWITCH', …}`" mà không nói chữ ký mới trông thế nào. Không nói `taskId` có còn bắt buộc không. Không nói kiểu cũ của nguyên nhân là gì (S3 chỉ ghi "nguyên nhân có kiểu").
- Bước 4: "`source` dựng như `RevocationAftermath.completedOf` dựng cho thu hồi" bắt coder tự đọc code khác rồi suy ra từng trường (`grantRequestId`, `chainAssignmentIds`, `grantedStartDate`, `grantedEndDate`, `endedOn`).
- Bước 5: `afterInPlaceSwitch` "cùng phép tính với `afterRevocation`, bỏ qua cam kết đã trả lúc điều chuyển, K1 không áp". "Cam kết đã trả lúc điều chuyển" và "quy tắc K1" không được định nghĩa ở đâu trong gói. Ví dụ số duy nhất là VD-11, và nó chỉ có một tháng.
- Viết lại: thêm khối chữ ký TypeScript cho `end(...)`, `GrantOutcomeFacts.inPlaceSwitch` và `afterInPlaceSwitch(...)`. Liệt kê từng trường của `RightChain` và nguồn của nó. Thêm một câu định nghĩa "cam kết đã trả lúc điều chuyển" và "K1".

**B3. §8.1 chứa ghi chú chưa quyết, mà §8.1 là phần điều khiển khóa, vùng sát deadlock.**
- Câu "`lockPlanSwitchSource` lấy 3b trước 3a, ngược câu bảng tầng… EGM kiểm" là một phát hiện còn mở nằm trong SPEC giao cho coder. Coder không biết nên giữ nguyên hay sửa thứ tự.
- Các số tầng 1, 3a, 3b, 4, 6, 6c, 7, 8, 9 chỉ trỏ tới `docs/rules/database-business.md` mà không chép bảng. Coder chưa đọc tệp đó không kiểm được thứ tự. "Cam kết 9 bên Requests" cũng không rõ nghĩa.
- Viết lại: chép bảng tầng liên quan (khoảng 6 dòng) vào SPEC. Đổi ghi chú thành quyết định: "Giữ nguyên thứ tự hiện có (3b rồi 3a). Không sửa." Hoặc nói rõ nếu muốn sửa.

## Major

**M1. Thiếu "vì sao" ở §1 và §4.**
- Không chỗ nào giải thích vì sao đổi gói cùng thuê bao bị chặn từ trước (hai EXCLUDE chặn hai hàng cùng người, cùng kỳ chồng ngày). Không giải thích vì sao đổi khác thuê bao thì không cần cơ chế này.
- "Hướng C", `D16-AW`, "hướng A/B" chỉ hiểu qua đối chiếu với bản 0.1 ở §14.
- Người mới sẽ không hiểu vì sao cần cột mới và đổi EXCLUDE thay vì cứ kết thúc `L` lúc mở.
- Đề xuất: thêm đoạn "Bối cảnh" 4 dòng đầu §4.
  1. Chặn hiện tại và lý do kỹ thuật (hai EXCLUDE).
  2. Nhu cầu nghiệp vụ: người dùng được đổi gói trong cùng thuê bao.
  3. Vì sao không kết thúc `L` ngay lúc mở: sẽ hụt tiền và sót thu hồi nếu IT chưa đổi xong trên hãng.
  4. Hệ quả: `R` và `L` tồn tại song song, nên cần cột mới và đổi EXCLUDE.

**M2. Ký hiệu trùng nhau, đọc được hai nghĩa.**
- `R` vừa là hàng chờ (§0, VD), vừa là mã việc R1–R9 (§1).
- `L` là quyền nguồn, nhưng VD mặc định đặt tên `L1`, `L2` cho hai dòng của kỳ. §8.1 viết "hai dòng `L1`, `L2`" rồi "`L`, `R` theo id". VD-1 "`L2` trống −1, `L1` không đổi" dễ bị đọc là `L` rồi số.
- `S` là kỳ thuê bao, `S′` là kỳ sau, và "Làn S" là làn Neon.
- "Dòng" là `subscription_lines`, còn "hàng" là row DB, dễ lẫn khi nói "dòng đích".
- Đề xuất: đổi `L1`, `L2` thành `DC` (dòng Collab) và `DF` (dòng Full). Đổi `R` thành `Rc` hoặc `HC`. Đổi "Làn S" thành "Làn Neon".

**M3. Thuật ngữ dự án chưa định nghĩa hoặc chỉ có tên.**
- **Mã chưa tra được:** `GH-1` (§4.2 dòng cuối), `QĐ-115j`, `QĐ-127c/d/e`, `D16-AN/AS/AT/AU/AV/AW/AY`, `FB-nn`, "mẫu D3b §8". Mỗi mã cần một câu hoặc đường dẫn.
- **Thuật ngữ nghiệp vụ không có trong §0:** "cam kết" (ngân sách), "hoàn cam kết", "kết quả `IN_PLACE`", "khóa K4", "quyền theo vai (`roleRight`)", "Đợt 3b" (dùng như điều kiện kỹ thuật ở §4.2 d), "Request" so với "tác vụ", "IT Admin phụ trách".
- **Giá trị hoặc tên không giải thích:** `POOL_TOP_UP`, `REDUCE` / `TOP_UP`, `seat_changes`, `freeToday`, `pretendBusinessToday`, `NEEDS_IT_CHECK`, `releaseOnLateGrant`, tên lỗi `license_assignments_immutable` (VD-16 d), `55000` / `23P01` / `23505`.
- **`roleRight` và `isMachineAccount`:** ghi là "cờ Đợt 3b" nhưng `ff441d1aa` có thể chưa có `roleRight`. Nếu chưa có thì §4.2 d chưa cài được.
- Đề xuất: thêm bảng ký hiệu vào §0 hoặc Phụ lục A. Với `roleRight`, ghi "có trên SHA bắt đầu (kiểm bằng `git grep`) hay không".

**M4. §4.2, bảng điều kiện, cột "Điều kiện" và "Vi phạm" đọc được hai chiều.**
- Cột "Điều kiện" ghi điều phải đúng để tiếp tục. Dòng (b) vi phạm thì `SOURCE_ON_OTHER_PERIOD`. Nhưng "L tồn tại" sai (chuỗi đã kết thúc hẳn) cũng rơi vào đúng mã này. Chưa nói chuyện đó có chủ ý không.
- Dòng (c) ghi `L.validFrom < today`, còn vi phạm tách hai mã theo `>` và `=`.
- Thứ tự kiểm (a→h) quyết định mã trả về khi vi phạm hai điều kiện cùng lúc. Dòng "kiểm theo thứ tự" nằm ngoài bảng, dễ bỏ sót.
- Đề xuất: đổi tiêu đề cột thành "Phải đúng để tiếp tục" và "Nếu sai thì". Thêm một dòng cho "`L` không tồn tại" với mã riêng hoặc ghi rõ dùng `SOURCE_ON_OTHER_PERIOD`.

**M5. §4.1 và §6.5, điều kiện EXCLUDE mới viết ngắn, coder phải tự ráp.**
- §4.1: "bỏ qua hàng có `switch_source…` khi `granted_on IS NULL`… và với hàng đã cấp thì xét khoảng ngày từ `granted_on`".
- §6.5 viết mệnh đề WHERE và biểu thức ngày, nhưng phần giữ nguyên (`COALESCE(subscription_id, plan_id)`, `employee_id`, `normalized_account_identifier`, `USING gist`) chỉ trỏ "cùng tên".
- Khoảng ngày `daterange(CASE … ELSE granted_on END, valid_until)` có cận dưới NULL khi `granted_on` NULL. Điều đó chỉ an toàn vì WHERE loại hàng đó, và SPEC không nói.
- §6 bước 5 nói bản mới nhất của EXCLUDE là `20261113000600`, còn guard thì "lấy bản mới nhất trên SHA bắt đầu". Với EXCLUDE, SPEC không nói Đợt 3b có thể đã đổi.
- Đề xuất: viết đủ DDL cho cả hai EXCLUDE, hoặc nói "sao chép từ migration mới nhất đụng EXCLUDE trên SHA bắt đầu và chỉ đổi hai chỗ sau". Thêm một câu giải thích vì sao cận dưới NULL không xảy ra.

**M6. §4.4 bước 1 và 2 và §8.1, ranh giới giữa "hiện có" và "mới" không rõ.**
- §2.2 nói `frame.work` đã khóa nhân viên, tác vụ `REVOKE`, tác vụ cấp. §8.1 nói thêm kỳ, hai dòng, hai plan, `L`, `R`. Bước 1 §4.4 chỉ ghi "Khóa theo §8.1".
- Không nói khóa mới nằm trong `frame.work` hay trong `ProvisioningGrantCompletion.write`. S3 chỉ nói "helper khóa mới trong `provisioning/tasks/`".
- Hai dòng và hai plan khóa "một câu theo id". Không nói vì sao phải khóa cả dòng cũ, và ca (ii) có cần khóa này không.
- Đề xuất: ghi rõ "chèn sau `lockPlanSwitchSource` / khóa tác vụ cấp, trong cùng `frame.work`, trước `ProvisioningGrantCompletion.write`", và nói mục đích mỗi khóa mới bằng một câu.

**M7. §4.4 ca (ii), "cấp thường" và `switch_source_assignment_id`.**
- Bước 4 nói ca (ii) không có `inPlaceSwitch`. VD-7 nói "không hoàn cam kết lần hai cho `L`".
- Nhưng ca (ii) đi đường "kết quả đổi gói như hiện có (`NOTHING_TO_REVOKE`)" mà `R.switch_source_assignment_id` vẫn có giá trị. `afterGrantCompleted` hiện có có đọc cột này không? SPEC chưa nói.
- Đề xuất: thêm một dòng nói ca (ii) giữ nguyên cột trên `R`, và nhánh hiện có trả `NOTHING_TO_REVOKE` vì `L` đã kết thúc hẳn.

**M8. VD-11, cách tính hoàn tiền.**
- "Cam kết 2026 của `RQ-A` theo tháng 310 000" không nói cam kết tính từ ngày nào đến ngày nào, và hoàn "phần còn lại của tháng" hay "phần còn lại của cả kỳ".
- Con số 120 000 (12 ngày × 310 000/31) chỉ khớp nếu cam kết bắt đầu 01/12 và kết thúc 31/12.
- Đề xuất: thêm ngày bắt đầu và kết thúc của cam kết `RQ-A` vào VD mặc định.

**M9. §8.2 và VD-17, tính xác định của lịch 2 connection.**
- "Chờ 1" và "chờ 2" dựa vào thứ tự xếp hàng khóa. §8.2 nhắc `waitForLockWaiters` theo mẫu D3b, nhưng mẫu đó không đi kèm gói này.
- Với (a), `holder` khóa hàng `L`, nằm sau nhiều khóa khác của hoàn tất. Không nói `RETURN` chạm `L` ở bước thứ mấy. Nếu hai request chờ ở hai khóa khác nhau thì lượt 1 không còn xác định.
- Đề xuất: ghi cho mỗi bên "chặn ở khóa nào, thứ tự khóa trước đó của mỗi bên", hoặc dẫn đường dẫn tệp mẫu D3b.

**M10. §3.3, kiểm tra "đủ khóa" không có số đối chiếu.**
- §3.3 nói bảng "đủ từng khóa" nhưng không ghi tổng. §2.1 viết 24 khóa + 5 + 3 AI. Tôi đếm 28 hàng trong bảng §3.3. Tôi không đối chiếu được với code vì SPEC không nói 5 khóa ngân sách nằm ở hàng nào.
- Đề xuất: ghi "Bảng này có đúng N khóa; test kiểm số khóa bằng N" hoặc thêm cột "Nguồn" (policy / budget / AI).

**M11. Trạng thái tài liệu mâu thuẫn.**
- Header ghi "Owner đã duyệt… Chờ EGM 7 vòng. Chưa giao code". §14 dòng 0.3 ghi "D4-11 → D4-19 chờ Owner" trong khi §12 ghi "Owner chọn A".
- PLAN ghi "chờ EGM 7 vòng, readiness, prompt" và phần "Bắt đầu" còn `(điền)`.
- Đề xuất: sửa §14 và đặt một dòng trạng thái duy nhất ở đầu.

## Minor

- **§3.2 #18** thêm "(dữ liệu cũ)" vào nhãn `DEPARTMENT_TRANSFER.GRACE_OPENED` mà không nói vì sao. R3 nói "bỏ chữ Ân hạn" còn #18 giữ "ân hạn", đọc được hai nghĩa. Thêm một câu giải thích và nói R3 chỉ áp cho nhãn tham số.
- **§3.2 #10 so với §3.1:** #10 cũng đổi "Mở" thành "Tạo" nhưng nằm ở R2, không nằm trong "đúng 6 nhãn" của R1. Ghi rõ "#10 thuộc R2".
- **§3.2 #20, lệnh grep:** `git grep "chỗ\|Ghế\|ghế"` phân biệt hoa thường. Ghi cách kiểm số dòng còn lại bằng `| wc -l`.
- **§6.2, ràng buộc CHECK:** thêm một câu giải thích điều kiện `valid_until >= granted_on` (để hàng thất bại `valid_until = valid_from` với `granted_on` NULL vẫn qua).
- **§4.2 dòng cuối, "GH-1":** không có chú thích (nằm trong M3) và đây là điều kiện loại trừ có hệ quả. Dẫn tới chỗ GH-1 được kiểm.
- **§4.3, "nếu bước tạo Assignment hiện có ghi audit thì…":** "nếu" là chỗ coder phải đoán. Kiểm `git grep` và ghi có hay không.
- **§4.4 bước 5, `PLAN_SWITCH_OLD_PLAN_REVOKING`:** ghi "không gửi" nhưng không nói thông báo này hiện gửi ở đâu.
- **§3.5, `oneYearLater`:** nên nói rõ quy tắc 01/03 chỉ áp cho `from` = 29/02, cho khỏi đọc là mọi năm nhuận.
- **VD-16 (b):** không nói `UPDATE granted_on` dùng SQL thường qua guard hay phải tắt trigger.
- **VD-17 (b):** "rút xong và hoàn tất báo tác vụ không còn hoàn tất được" không nêu mã HTTP và mã lỗi.
- **PLAN S3:** gộp quá nhiều tệp (Licensing và Requests, hơn 10 tệp) trong một task. Nên chia S3a (Licensing) và S3b (Requests), mỗi nhánh có mốc CI riêng.
- **PLAN "Bắt đầu":** SHA và tên migration còn trống. Hợp lý vì điều phối điền sau, nhưng mục Rủi ro dựa vào chúng.

Giao code được cho làn T (R1–R5) sau khi sửa M3 (thuật ngữ) và M10 (số khóa). Với làn S (R9), tôi chưa giao được, vì B1, B2, B3 buộc coder phải ghi GAP ở vùng nhạy cảm.

**Chưa giao code được**
