# Phản biện chéo Codex gpt-6.3-astra — 01-qd-cross-review-astra — 18–19/12/2026 — NGUYÊN VĂN (phần kết quả)

**Quy ước dẫn chứng:** `Docs` là `Decisions/project-decisions.md` trong working tree. `D12` và `D13+` lần lượt là `docs/reviews/coordinator/2026-12-12/DECISIONS.md` và `2026-12-13/DECISIONS.md` trên BE `origin/dev`. Đường dẫn code tính từ `src/modules/` của BE. Các SPEC tính từ `docs/reviews/packages/`.

## Blocker

1. **Blocker — QĐ-138a, QĐ-139b — Docs:646, 619, 595, 597, 603, 945. Hạn nghỉ việc có thể đã quá ngay lúc IT được phép mở tác vụ.**

   `D13+:188,204–205` chốt hạn đúng ngày cuối và không chặn thu sớm. SPEC `d2-thu-hoi-2026-12-13/SPEC.md:95–98` cũng cho IT mở và hoàn thành trong thời gian bàn giao. Nhưng code thực tế yêu cầu đã chặn truy cập.

   - `personnel/offboarding/offboarding-handover.service.ts:26–33` đặt `blockedFrom = addDays(lastWorkingDay, 1)`.
   - `personnel/offboarding/offboarding-revocation.service.ts:54–74` kiểm `blocked`.
   - `personnel/offboarding/offboarding.policy.ts:284,353` trả `CASE_NOT_BLOCKED` nếu chưa chặn.
   - `personnel/offboarding/offboarding.policy.ts:247–248` còn chặn Super Admin ghi _đã nghỉ việc_ trước ngày cuối.

   Ví dụ ngày cuối 19/12, không có thao tác ghi _đã nghỉ việc_ thủ công. Job tự chuyển từ 20/12 nhưng hạn vẫn là 19/12. Câu “IT thu hồi sớm hơn ngày cuối vẫn được, không chặn” sai với code.

   **Sửa thành** “Hạn thu hồi là ngày làm việc cuối, tính theo ngày lịch. Owner cho phép thu hồi sớm. BE hiện chỉ cho mở tác vụ khi hồ sơ đã `LEFT` hoặc mốc chặn đã tới. Với nghỉ việc có báo trước, mốc chặn là ngày kế tiếp ngày cuối. Super Admin ghi `LEFT` được từ ngày cuối, hệ thống tự ghi sau ngày cuối. Còn lệch giữa quyết định và hiện thực về khả năng thu hồi sớm.”

2. **Blocker — QĐ-139a, QĐ-121e, QĐ-116q — Docs:618, 818, 810. Áp sai hạn 5 ngày cho `PLAN_SWITCH`.**

   `licensing/provisioning/revocation-open.policy.ts:6–16` chỉ áp hạn thường cho `RETURN`, `MANAGER_NOT_NEEDED`, `TIME_LIMITED_EXPIRY`. `requests/plan-switch/plan-switch-revocation.service.ts:17,81–84,102` đặt riêng `grantedOn + 2 ngày làm việc`. Chính `QĐ-127d`, Docs:564 cũng ghi đúng hạn này.

   `D13+:94` đưa `PLAN_SWITCH` vào **bộ nhắc**, không đưa vào nhóm tính hạn thường.

   **Sửa thành** “Hạn thường mặc định 5 ngày làm việc áp cho `RETURN`, `MANAGER_NOT_NEEDED`, `TIME_LIMITED_EXPIRY`, tính từ ngày mở tác vụ. `PLAN_SWITCH` có hạn riêng bằng ngày cấp gói mới + 2 ngày làm việc theo `QĐ-127d`. Điều chuyển và nghỉ việc theo `QĐ-138a`, ghost seat theo `QĐ-131f`. Bộ nhắc quá hạn phủ cả nguồn có hạn riêng theo quy tắc dưới đây.”

3. **Blocker — QĐ-138b, QĐ-111bg, QĐ-110r — Docs:647, 640, 639. Luật tiền K1 năm sau khi bỏ R-49 vẫn sai.**

   Diff xóa ngoại lệ cũ rồi khẳng định cam kết quyền cũ giải phóng ngay ngày hiệu lực. Nhưng `requests/grant/transfer-release.policy.ts:121–129` bỏ qua `K1` có `personalCommitmentMonths === 12`. SPEC `d1-so-lieu-2026-12-12/SPEC.md:273`, VD-5, xác nhận không có tiền loại này trong `unusedRightMonths`.

   Đồng thời `QĐ-120h` và `QĐ-125c` tại Docs:643,645 vẫn bắt chuyển tiền và ghi bù trừ sang phòng mới, trái `D13+:211,283` và SPEC Đợt 2:488.

   **Sửa thành** “Cam kết của quyền cũ được giải phóng theo phần tháng chưa dùng tại ngày hiệu lực, trừ `K1` cam kết năm đã trả trước. `K1` năm cũ không trả phần tiền này khi điều chuyển, không chuyển phần kỳ đã trả sang phòng mới và không ghi dòng bù trừ do xin lại.”

   Chuyển `QĐ-120h`, `QĐ-125c` xuống §5, trỏ tới `QĐ-138b`. Cập nhật §2, §6, §7 tương ứng.

4. **Blocker — QĐ-140c, QĐ-140d — Docs:582–583, 515. Sổ vẫn quy định hai đường đưa phần mềm mới vào danh mục.**

   `QĐ-110t`, Docs:515, vẫn ghi nguyên văn “Request phần mềm mới như cũ (trưởng phòng duyệt ⟹ IT đánh giá mức kiểm soát `SBF-15` ⟹ ngân sách ⟹ Người duyệt chi)”.

   `D13+:312–316` (`D16-L`, `D16-2`, `D16-N`, `D16-O`, `D16-Q`) bỏ đường này. Migration `prisma/migrations/20261231010100_requests_drop_new_software/migration.sql:58–59` đã xóa cả hai bảng `access_request_assessments`, `access_request_proposals`.

   **Sửa QĐ-110t thành** “Chỉ trưởng phòng đề xuất bổ sung phần mềm cho phòng. Ứng dụng đã có trong danh mục dùng `CATALOG`, chưa có dùng `NEW_APPLICATION`. IT Admin phụ trách phòng xét theo `QĐ-140c`. Việc đưa ứng dụng vào danh mục không qua Người duyệt chi theo `QĐ-140d`.”

5. **Blocker — QĐ-142a, QĐ-142c — Docs:759, 761. Các luật hiện hành vẫn cấm đọc dòng ngân sách.**

   - `QĐ-93j`, Docs:683, ghi hệ thống không đọc nội dung thành dòng.
   - `QĐ-101n(2)`, Docs:696, vẫn ghi “`BM-10` không còn dòng”, mặc dù chính `QĐ-142a` tuyên bố đã sửa mã này.
   - `QĐ-82d`, Docs:660, ghi cả `BM-10` và phiên bản không còn dòng.
   - `QĐ-82a`, `QĐ-94g`, `QĐ-103i`, Docs:658,684,698, vẫn dùng “≥ 1 file theo mẫu”.

   Mâu thuẫn với `D12:12,61`, `D13+:54–56,244–246` và `budgets/proposal/form/proposal-form.policy.ts:79–101,136–152`.

   **Sửa các vế tương ứng thành** “Đề xuất có đúng một tệp mẫu `BM-10` được hệ thống đọc và kiểm từng dòng, một số tiền đề nghị, ghi chú tùy chọn và có thể có tệp minh chứng khác. Finance gửi phiên bản bằng `BM-12`. Hệ thống lưu bản đọc và tệp gốc. Kiểm ngân sách Request vẫn theo tổng ngân sách phòng, không gắn Request với dòng kế hoạch.”

6. **Blocker — QĐ-142b — Docs:760, 707, 685. Bỏ sót sàn chặn khi tạo và sửa phiên bản.**

   `QĐ-111ac`, Docs:707, vẫn ghi thấp hơn số chạy sang chỉ bật cờ đỏ, không chặn. `QĐ-97a`, Docs:685, ghi không còn sàn cam kết chuyển tiếp.

   Code có ba thời điểm kiểm khác nhau.

   - `budgets/version/version-figures.service.ts:28–32,52,69` chặn tạo/sửa nếu cơ sở + dự phòng thấp hơn số chuyển năm đã duyệt.
   - `budgets/version/version.service.ts:93–96` và `budgets/budget/budget.policy.ts:217–228` chặn gửi nếu không đủ cả số chuyển năm và khoản chờ duyệt chi.
   - `budgets/version/issuance/version-issuance.service.ts:160–168` chỉ cảnh báo khi ban hành.

   **Sửa thành** “Khi tạo hoặc sửa phiên bản, cơ sở + dự phòng phải đủ số chuyển năm đã duyệt. Khi gửi phiên bản không phải điều chỉnh, phải đủ thêm khoản đang chờ duyệt chi. Thiếu tại hai cửa này thì chặn và báo số thiếu. Khi ký ban hành, hệ thống tính lại sàn đệm và chỉ cảnh báo.”

7. **Blocker — QĐ-142g, QĐ-103z, QĐ-122c — Docs:765, 699, 735. Quy định quỹ dự phòng chung tự mâu thuẫn.**

   `QĐ-103z(1)` vừa được sửa nhưng vẫn khẳng định “số kiểm soát, không phải quỹ”. `QĐ-111ag`, `QĐ-122b` tại Docs:711,734 chỉ cho chuyển giữa phòng và khẳng định tổng ngân sách các phòng không đổi. `QĐ-122j`, Docs:741, chỉ cho `ASK` từ phòng khác.

   SPEC `d3-luat-request-2026-12-16/SPEC.md:22,367–368,445–447` xác định rõ quỹ dự phòng chung, `FROM_SHARED_POOL`, `TO_SHARED_POOL`. VD-53 làm ngân sách phòng tăng 5 triệu và dự phòng hiệu lực giảm 5 triệu.

   **Sửa thành** “Dự phòng kho dùng chung là số dự phòng đầu kỳ của quỹ dự phòng chung. Dự phòng hiệu lực bằng dự phòng đầu kỳ cộng khoản chuyển vào và trừ khoản chuyển ra. Finance được chuyển giữa các phòng hoặc giữa phòng và quỹ. `ASK` được đáp từ phòng khác hoặc quỹ, `GIVE` không được đáp bằng `FROM_SHARED_POOL`. Phần Trần năm chưa phân bổ vẫn không dùng trong năm.”

   Sửa đồng thời các vế “không phải quỹ” ở Docs:658,684,685,698.

## Major

8. **Major — QĐ-139a — Docs:618. Sai đơn vị báo cáo SLA.**

   `D13+:99` ghi một tác vụ một đơn vị cho **nguồn mới**. `dashboards/revocation-sla/revocation-sla.policy.ts:5–7,17` xác định ba loại đơn vị. Một hồ sơ nghỉ việc có ba tác vụ không được tính thành ba đơn vị SLA.

   **Sửa thành** “SLA tính mỗi hồ sơ nghỉ việc là một đơn vị `OFFBOARDING`, mỗi lần điều chuyển là một đơn vị `TRANSFER`, mỗi tác vụ thu hồi độc lập là một đơn vị `TASK`. Hạn của `TRANSFER` lấy hạn sớm nhất của các lý do điều chuyển chưa rút, kể cả tác vụ đã đóng thất bại.”

9. **Major — QĐ-139a — Docs:618. Sai người nhận nhắc và ngoại lệ tác vụ nhiều lý do.**

   `D13+:129` (`D13-63`) quy định tác vụ có lý do nghỉ việc cộng lý do khác vẫn chỉ nhắc theo hồ sơ. `licensing/provisioning/revocation-due/ghost-seat-revocation-overdue.repo.ts:20` loại mọi tác vụ có lý do nghỉ việc chưa rút.

   `revocation-overdue-recipient.policy.ts:6–10` ưu tiên người nhận tác vụ, kế đến IT phụ trách, cuối cùng toàn bộ IT Admin dùng được. `ghost-seat-revocation-overdue.service.ts:74–88` dùng chung cách chọn này.

   **Sửa thành** “Mỗi ngày làm việc, tác vụ quá hạn được nhắc cho người đã nhận việc còn dùng được, nếu không có thì IT Admin phụ trách, sau đó là mọi IT Admin dùng được. Tác vụ có bất kỳ lý do nghỉ việc chưa rút nào chỉ nhắc theo hồ sơ nghỉ việc. Ghost seat dùng mã nhắc riêng.”

10. **Major — QĐ-138c, QĐ-90b, QĐ-103h — Docs:648, 629, 634. Hủy Request nhóm bị mô tả thành hủy cả Request.**

    SPEC Đợt 2:133–140,300, VD A-11, chỉ hủy dòng của người chuyển, hai dòng khác giữ nguyên. `requests/cancellation/beneficiary-gone-cancellation.service.ts:187–201,224` phân biệt hủy Request và `cancelLine`.

    `QĐ-28d`, Docs:453, vẫn giao IT đóng toàn bộ phần chưa cấp. `QĐ-110o`, Docs:637, chưa phân biệt tác vụ xếp hàng với tác vụ đã làm dở.

    **Sửa thành** “Tác vụ cấp hoặc gia hạn `QUEUED` bị hệ thống hủy cùng Request cá nhân hoặc riêng dòng của người chuyển trong Request nhóm. Các dòng khác giữ nguyên. Trả phần giữ chỗ tương ứng, báo IT, người yêu cầu, người chuyển và Finance khi có tiền trả về. Tác vụ đã làm dở đi nhánh IT xử lý.”

11. **Major — QĐ-138b — Docs:647, 407, 543. R-49 còn sống trong hai luật định giá.**

    `QĐ-115n`, Docs:407, vẫn cho Request `K4` xin lại đúng nguồn quyền có số tiền 0. `QĐ-116d`, Docs:543, vẫn tính `K1` năm theo số tháng còn lại của kỳ đã trả khi xin lại. Trái `D13+:189,211,283` và `QĐ-106d`, Docs:504.

    **Sửa** bằng cách xóa hai ngoại lệ này. Giữ “Request `K4` mang giá một license theo `QĐ-116am`” và “Request tiếp tục của quyền `K1` năm cũ có thời gian dùng cố định 12 tháng, số tiền bằng giá tháng × 12”. Thêm `sửa bởi QĐ-138b` vào cả hai mã.

12. **Major — QĐ-138d — Docs:649. Khẳng định lịch sử luôn trả đủ ba dòng tiền vượt phạm vi đọc.**

    SPEC `d1-so-lieu-2026-12-12/SPEC.md:99–102,275` và `personnel/transfer-money/transfer-money.policy.ts:77–85` trả `moneyBack: null` cho IT Admin ở bản tối giản và điều chuyển chưa hiệu lực. Ảnh chụp cũ thiếu `requestsReleased` thì cả `cancelledRequests` lẫn `total` đều `null`.

    **Sửa thành** “Xem trước và lịch sử có quyền đọc đầy đủ hiển thị ba dòng `moneyBack`. Điều chuyển chưa hiệu lực hoặc bản lịch sử tối giản cho IT Admin trả `moneyBack: null`. Ảnh chụp cũ thiếu tiền hủy Request thì dòng đó và tổng đều hiện _—_.”

13. **Major — QĐ-140a, QĐ-104a, QĐ-111i — Docs:580, 499, 518. K1 tháng vẫn bị ghi bắt buộc nhập số tháng.**

    `src/core/term-limit.ts:97–122,156–157` cho phép bỏ trường số tháng đối với `K1` tháng. `requests/access-request/request-facts.service.ts:282–294` đặt cờ mặc định khi trường bị bỏ. SPEC Đợt 1:144–149 giữ ngoại lệ `K1` năm.

    **Sửa thành** “`K1` tháng, `K2`, `K5` nhập 1–12 tháng hoặc bỏ trống để dùng tới cuối năm. Không chấp nhận giá trị _Dùng lâu dài_. `K1` năm cũ tiếp tục cố định 12 tháng. `K4` không hỏi thời hạn.”

    Bỏ cả cụm “không có trần 12 tháng” tại `QĐ-103u(3)`, Docs:497.

14. **Major — QĐ-140a — Docs:580. Gộp sai đối tượng migration quyền và migration tiền.**

    Migration `prisma/migrations/20261231003000_requests_term_until_year_end/migration.sql` cho thấy:

    - Dòng 46–52 chọn Request chưa kết thúc thuộc `K1/K2/K5`, loại `K1` năm.
    - Dòng 62–79 đặt hạn cho Assignment đủ điều kiện, loại cả `K1` năm và tài khoản máy.
    - Dòng 86–99,113–128 sửa thời hạn và tiền trên Request đủ điều kiện.
    - Dòng 137–148 xóa dòng tiền nhóm năm 2027 chưa giữ.

    `D13+:152–157` cũng phân biệt các trường hợp này. Câu hiện tại gắn việc đưa phần năm sau về 0 cho mọi quyền `K1/K2`.

    **Sửa thành** “Migration đặt hạn 31/12/2026 cho quyền `K1` tháng và `K2` đang chạy không hạn đủ điều kiện, loại `K1` năm, `K5` và ghế tài khoản máy. Request chưa kết thúc đủ điều kiện được điền số tháng và cờ cuối năm, đưa phần tiền năm sau đã lưu về 0, xóa dòng tiền nhóm 2027 chưa giữ. Không tính lại cam kết năm nay. Request `COMPLETED` giữ nguyên.”

15. **Major — QĐ-22, QĐ-103u, QĐ-140a — Docs:451, 497, 580. Công thức tiền cũ chưa được gỡ.**

    `QĐ-22` vẫn ghi mọi Request trả phí có tiền bằng giá tháng × số tháng còn lại của năm hiện tại. `QĐ-103u(3)` cũng giữ công thức này. Trái `QĐ-103f(1)`, `QĐ-111j`, `QĐ-106d` tại Docs:493,519,504.

    Ví dụ xin `K2` hai tháng từ tháng 3 với giá 100.000 đồng/tháng. Công thức tại dòng 451 cho 1.000.000 đồng, luật thời hạn cho 200.000 đồng.

    **Sửa thành** “Số tiền Request `K1` tháng và `K2` bằng đơn giá tháng × số tháng được định giá theo thời hạn, tách phần năm nay và năm sau. `K4` tính giá mua một license. Chi tiết theo `QĐ-103f`, `QĐ-111i`, `QĐ-116ah`.”

16. **Major — QĐ-140c — Docs:582, 517, 456. Nhầm thời điểm tạo danh mục và chấp nhận đề xuất.**

    SPEC Đợt 3:227–235 quy định IT tạo ứng dụng/gói **trước** khi chấp nhận. Nếu IT tạo xong rồi từ chối, ứng dụng vẫn nằm trong danh mục. `licensing/department-tools/department-software-proposal.service.ts:264–289` kiểm mục đã tồn tại trước khi ghi quyết định.

    **Sửa thành** “IT tạo ứng dụng và gói trong danh mục trước bằng thao tác hiện có. Khi chấp nhận `NEW_APPLICATION`, IT phải chọn ứng dụng và gói đang dùng được, khớp đề xuất. Hệ thống ghi quyết định và bổ sung mục vào danh sách phòng. Từ chối đề xuất không tự xóa ứng dụng đã tạo.”

    Bổ sung “Cả hai loại đề xuất đều bắt buộc lý do”, theo `department-software.dto.ts:90–109`. Diff đã bỏ yêu cầu này khỏi `QĐ-111c`.

17. **Major — QĐ-140c, QĐ-140d — Docs:582–583. Nhiều điều kiện case B vẫn được viết như luật hiện hành.**

    Ngoài `QĐ-110t` ở finding 4, các dòng dưới đây còn đòi xử lý case B dù `D13+:312–318` đã bỏ hẳn.

    | Mã và dòng Docs                          | Văn bản cần sửa                                                                                    |
    | ---------------------------------------- | -------------------------------------------------------------------------------------------------- |
    | `QĐ-111ap`:186                           | Bỏ “IT đánh giá case B” khỏi danh sách checklist và khỏi nhánh _Trả về_ Request.                   |
    | `QĐ-118g`:253                            | Đổi “IT đánh giá Request case B” thành “IT xét đề xuất `NEW_APPLICATION` của phòng”.               |
    | `QĐ-113a`:387                            | Xóa vế định giá riêng “Case B: báo giá đã duyệt…”                                                  |
    | `QĐ-114ae`:393                           | Xóa kiểm 422 dựa trên bản đánh giá case B khi gắn `K4`.                                            |
    | `QĐ-49h`:455, `QĐ-53c`:460, `QĐ-82d`:660 | Thay cổng Request `OUT_OF_CATALOG` bằng xét đề xuất `NEW_APPLICATION` theo `QĐ-140c`.              |
    | `QĐ-111bc`:526                           | Đổi “Request trả phí và Request case B” thành “Request trả phí của phần mềm đã có trong danh mục”. |
    | `QĐ-114r`:532, `QĐ-116c`:542             | Xóa ngoại lệ phải qua bước IT đánh giá 1.3 trước khi chuyển Request một bước.                      |
    | `QĐ-115aa`:535                           | Xóa `case B` khỏi danh sách loại Request nằm ngoài phiếu.                                          |

    Giữ các luật khác của từng mã, thêm dẫn chiếu `QĐ-140c` vào ngoặc cuối dòng theo Docs:8.

18. **Major — QĐ-141b — Docs:443, 395. Cột `dataLossOnRemoval` vừa được giữ vừa bị xóa.**

    `QĐ-114ah`, Docs:395, ghi “giữ cột dữ liệu”. `D13+:306` (`D16-M`) đã thay lựa chọn này. Migration `prisma/migrations/20261231005800_catalog_drop_data_loss/migration.sql:7` thực hiện `DROP COLUMN "data_loss_on_removal"`.

    **Sửa QĐ-114ah thành** “Gói bỏ `dataLossOnRemoval` khỏi API và cơ sở dữ liệu. Giữ ô tùy chọn `revocationNote` và hiển thị khi thu hồi `SBF-18` (`QĐ-141b`).”

19. **Major — QĐ-142a — Docs:759. Sai ranh giới dòng trống, giới hạn tệp và số lỗi trả về.**

    - `budgets/proposal/form/proposal-form-reader.policy.ts:25–43` quét tối đa 200 hàng của sheet, gồm tiêu đề và Tổng.
    - `proposal-form.policy.ts:108–114` bỏ qua dòng trống đầu/cuối, chỉ báo dòng trống xen giữa.
    - `proposal-form.policy.ts:148–149`, `proposal-form.types.ts:5` chỉ trả tối đa 50 lỗi.
    - SPEC `d1b-bm10-fb07-2026-12-13/SPEC.md:69–77,87` quy định thêm trường phần mềm bắt buộc, seat và giá nguyên dương, tiền tệ báo cáo khác VND dùng lỗi riêng.

    **Sửa thành** “Quét tối đa 200 hàng × 20 cột từ đầu sheet `BM-10`, phải tìm thấy dòng Tổng trong giới hạn đó. Chỉ dòng trống xen giữa dữ liệu là lỗi. Phần mềm bắt buộc, seat và đơn giá là số nguyên dương, tháng 1–12. Lỗi nội dung mẫu trả `BUDGET.PROPOSAL_FORM_INVALID` với tối đa 50 vấn đề và cờ `truncated`. Tiền tệ báo cáo khác VND trả `BUDGET.CURRENCY_NOT_REPORTING`.”

20. **Major — QĐ-142a — Docs:759. Route kiểm trước không có cùng điều kiện với nộp.**

    `budgets/proposal/form/proposal-form.service.ts:52–64` kiểm Cost Center, kỳ mở hoặc quyền nộp lại khi nộp. Dòng 68–77 của cùng file chỉ yêu cầu người gọi là trưởng phòng của một đơn vị, VND và tệp thuộc người gọi khi xem trước. SPEC Đợt 1b:98–99 còn trả 404 nếu tệp không thuộc người gọi.

    **Sửa thành** “Kiểm trước dành cho trưởng phòng với tệp do mình tải lên, số đề nghị có thể bỏ trống. Khi nộp hoặc nộp lại, hệ thống kiểm thêm quyền trên Cost Center, trạng thái đề xuất và kỳ nộp tương ứng.”

21. **Major — QĐ-142c — Docs:761. Cụm “chặn hoặc cảnh báo như BM-10” làm mất luật riêng của BM-12.**

    SPEC `d1c-tai-lieu-ngan-sach-2026-12-14/SPEC.md:157–178` phân biệt rõ lỗi và cảnh báo. `budgets/budget-forms/version-form-check.policy.ts:92,115,123,184,193,208` hiện thực hai nhóm khác nhau.

    **Sửa thành** “Gửi phiên bản không phải điều chỉnh bắt buộc chọn `BM-12` một phòng hoặc tệp chung kỳ. Chặn khi sai thông tin phiên bản, mã dòng lạ/trùng, tổng số chốt lệch số cơ sở, ô dự phòng lệch dự phòng phiên bản hoặc thiếu lý do khi đổi số dòng `BM-10` hay thêm dòng mới. Cảnh báo khi dòng chuyển năm đổi/thiếu, dòng `BM-10` đổi/bị cắt, Finance thêm dòng hoặc số hợp lệ tại `Kho!B3` lệch dự phòng kho. Thiếu sheet `Kho` hoặc `B3` sai kiểu không tự gây lỗi hay cảnh báo.”

22. **Major — QĐ-142d, QĐ-122g — Docs:762, 739. Luật khóa Trần và dự phòng còn ba phiên bản trái nhau.**

    `QĐ-97a`, Docs:685, cấm đổi Trần sau hạn. `QĐ-111z`, Docs:705, cho phép chỉ giảm. `QĐ-111ag`, Docs:711, khóa cả dự phòng kho cùng Trần. `QĐ-122g` chỉ nói ngoại lệ chờ duyệt, thiếu trạng thái đã duyệt chờ ban hành.

    `D13+:61,274,294,326` và `budgets/cycle/cycle.policy.ts:184–211` xác định đầy đủ điều kiện.

    **Sửa thành** “Sau khi khóa kỳ, Finance chỉ được nâng riêng Trần năm khi tổng chuyển năm đã duyệt cộng dự phòng kho vượt Trần hiện tại, tối đa tới tổng đó, có lý do. Chỉ sửa riêng dự phòng kho kèm lý do khi chưa phải mọi phòng đều đã duyệt và không có phiên bản chưa tách ở `SENT` hoặc `APPROVED_AWAITING_ISSUE`. Sửa dự phòng kèm trường khác bị `BUDGET_CYCLE.LOCKED`.”

23. **Major — QĐ-144a, QĐ-144b — Docs:1023–1024. Cổng AI thiếu điều kiện nghiệp vụ và áp sai độ phủ cho hóa đơn OCR.**

    SPEC `ai-fix-2026-12-18/SPEC.md:61–64` yêu cầu độ phủ ≥ 80% của hóa đơn trên **mẫu không OCR**, còn mẫu OCR không ô nào được `VERIFIED`. Phân tích còn có cổng đúng nhãn quan hệ ≥ 90%. `D13+:371,376` xác nhận các ngưỡng này.

    Ngoài ra `D13+:361` và `ai-assist/ceiling-document/ceiling-span.policy.ts:20,214–217` hạ số Trần dưới 1.000.000 đồng xuống `NEEDS_CHECK`. `budgets/cycle/ceiling-document.policy.ts:40–54` buộc kiểm thủ công cả khi nguồn không phải `MODEL`.

    **Sửa thành** “Số Trần dưới 1.000.000 đồng phải kiểm thủ công. Kết quả mô phỏng hoặc không xác định nguồn không được tin cậy dù bật `CEILING_AI_TRUSTED`. Cổng hóa đơn yêu cầu độ phủ `VERIFIED` ≥ 80% trên mẫu không OCR, mẫu OCR không có ô `VERIFIED`. Phân tích phải đúng nhãn quan hệ ≥ 90%, recall từng loại ≥ 80%, không khẳng định quan hệ sai hoặc trích dẫn không nguyên văn. Đây là tiêu chí nghiệm thu, chưa phải kết quả kiểm định Gói 2.”

## Minor

24. **Minor — QĐ-103x, QĐ-104k — Docs:635, 501, 122, 1428. Đã thay hết sáu vế nhưng vẫn tính là mã hiện hành.**

    Ngay tại dòng 635, vế (1)–(4) đã bị `QĐ-110p` thay, vế (5) bị `QĐ-110m` thay, vế (6) nay bị `QĐ-138a` thay. Dòng 1428 lại nói giữ phần còn lại. `QĐ-104k(2)` tiếp tục lấy vế (6) làm ví dụ đếm ngày làm việc, trái `D13+:204`.

    **Sửa** bằng cách chuyển sang §5 với dòng “`QĐ-103x` → thay bởi `QĐ-110m`, `QĐ-138a`, `QĐ-138b` (điều chuyển và tài khoản dịch vụ)”. Đổi đếm `QĐ-103` tại dòng 122 từ `25 / 0 / 3` thành `24 / 0 / 4`. Xóa ví dụ `QĐ-103x(6)` ở dòng 501.

25. **Minor — QĐ-138a, QĐ-139c — Docs:646, 620, 644. Thiếu ngoại lệ ngày nghỉ của hạn thu máy PC và dẫn chiếu mã đã hết hiệu lực.**

    `personnel/transfer/transfer-settlement.service.ts:66–71` gọi `nthWorkingDayFrom(effectiveOn, 1, nonWorking)` và giao **phòng cũ**. `src/core/working-days.ts:46–51` chuyển tới ngày làm việc kế tiếp nếu ngày hiệu lực là ngày nghỉ. Trong khi thu hồi quyền phần mềm giao phòng mới tại `personnel/transfer-effect/transfer-revocation.service.ts:171–180`.

    `QĐ-138a` còn dẫn `QĐ-106f` làm căn cứ thôi vai, mặc dù mã này đã bị thay tại Docs:1314.

    **Sửa thành** “Thu máy `PC` giao IT Admin phòng cũ, hạn là ngày làm việc đầu tiên tính từ ngày hiệu lực, kể ngày hiệu lực nếu là ngày làm việc. Thu hồi quyền phần mềm giao IT Admin phòng mới, hạn theo ngày lịch. Thôi vai theo `QĐ-121b`, không phải điều chuyển.”

26. **Minor — QĐ-140b — Docs:492, 496, 497, 655. Ký hiệu giới hạn chưa thống nhất.**

    Dòng 492 mở đầu bằng “ký hiệu GH-1, GH-2”, sau đó tuyên bố GH-2 đã bỏ và vẫn có GH-4. Hai dòng 496–497 chỉ còn GH-1. `D13+:186,304` đã gỡ GH-2. `QĐ-127a`, Docs:561, vẫn giữ GH-4.

    **Sửa thành** “Các giới hạn hiện hành theo người thụ hưởng gồm GH-1 chống trùng gói và GH-4 giới hạn gói trả phí cùng ứng dụng. GH-2 và GH-3 đã bỏ.” Tại `QĐ-57c`, đổi “giới hạn số Request theo người” thành “quy tắc chống trùng Request theo người”.

27. **Minor — QĐ-145a, QĐ-121m — Docs:934, 819, 200. Mô tả nợ dọn code đã lỗi thời.**

    `QĐ-121m` vẫn viết `DEBT_AFTER_DAYS` còn trong code và sẽ gỡ sau demo. SPEC `don-code-2026-12-12/SPEC.md:49` đưa nó vào X-6. `licensing/expiry/expiry.policy.ts:3–40,96–100` hiện chỉ giữ các mốc nhắc/hết hạn. `git grep -n DEBT_AFTER_DAYS origin/dev -- src/modules/licensing/expiry` không có kết quả.

    `QĐ-130a` còn ghi code `COLLECTOR_UNLISTED` giữ tới gói gỡ sau demo, trái lựa chọn giữ code của `D12:55–56`.

    **Sửa** “Đã gỡ mốc nợ 7 ngày `DEBT_AFTER_DAYS`. Hạn thu hồi quyền hết hạn theo `QĐ-139a`.” Tại `QĐ-130a`, đổi vế về `COLLECTOR_UNLISTED` thành “Giữ code và route, ẩn khỏi phạm vi tài liệu, không sinh seed theo `QĐ-145a`.”

28. **Minor — §2, QĐ-77/90/96/103/114 — Docs:96, 109, 115, 122, 133. Cột “Sửa mới nhất bởi” không khớp nội dung đã sửa.**

    Docs:16 quy định ghi quyết định mới nhất đã sửa nhóm. Đối chiếu trực tiếp các ngoặc cuối dòng cho kết quả sau.

    | Nhóm     | Đang ghi | Sửa thành                       | Bằng chứng Docs |
    | -------- | -------- | ------------------------------- | --------------- |
    | `QĐ-77`  | `QĐ-118` | `QĐ-138`                        | 595             |
    | `QĐ-90`  | `QĐ-132` | `QĐ-138`                        | 629             |
    | `QĐ-96`  | `QĐ-130` | `QĐ-138`                        | 597             |
    | `QĐ-103` | `QĐ-140` | `QĐ-142`                        | 699             |
    | `QĐ-114` | `QĐ-138` | `QĐ-141` sau khi sửa finding 18 | 721, 395, 443   |

    Nếu thực hiện finding 3, đổi thêm `QĐ-120` tại dòng 139 thành `15 / 0 / 1` và `QĐ-125` tại dòng 144 thành `14 / 0 / 1`.

29. **Minor — §2, §6, QĐ-139/140 — Docs:130, 135–136, 1430. Tóm tắt vẫn trình bày luật đã bỏ và sai khoảng ngày quyết định.**

    Dòng 130 còn “GH-2 theo tuần”, dòng 135–136 còn case B, đúng nguồn quyền, _Dùng lâu dài_ mà không ghi trạng thái lịch sử. `rules/authoring.md:26` yêu cầu tách hiện hành với lịch sử.

    Dòng 1430 ghi toàn nhóm `QĐ-139` chốt ngày 12–13/12 nhưng `QĐ-139a` tại dòng 618 dùng cả `D15-19`, `D15-20` ở `D13+:286–287`.

    **Sửa** các cụm thành “GH-2 đã bỏ (`QĐ-140b`)”, “case B đã bỏ (`QĐ-140c`)”, “xin lại đúng nguồn quyền đã bỏ (`QĐ-138b`)”, “_Dùng lâu dài_ đã bỏ (`QĐ-140a`)”. Đổi ghi chú nhóm thành “Owner chốt từ 12–15/12/2026, gồm `D12-37`, các quyết định `D13-*`, `D15-19`, `D15-20`.”

30. **Minor — §7 và quy ước độ dài — Docs:5, 8, 759–765, 1444–1457. Lịch sử vượt số lượt tự công bố.**

    §7 ghi “5 lượt gần nhất” nhưng thực tế có 10 dòng lịch sử từ 1448 đến 1457. `QĐ-100f`, Docs:1117, yêu cầu sổ hiệu lực viết ngắn. Các mục như `QĐ-142c` đang gộp nhiều luật, chi tiết API và nguồn PR vượt quy ước 1–4 câu tại dòng 5.

    **Sửa** bằng cách giữ năm lượt tại dòng 1448–1452, bỏ khỏi phần hiển thị năm lượt cũ hơn. Rút gọn các mục mới theo luật nghiệp vụ, giữ mã quyết định và liên kết SPEC cho chi tiết kỹ thuật.

---

**Phạm vi kiểm chứng:** Đã chạy `git diff`, `git diff --check`, đọc quyết định BE, các SPEC và code liên quan bằng Git object trên SHA nêu trên. Đếm trực tiếp §3–§5 cho thấy 28 mã mới có phân bố `4+4+4+4+7+2+2+1`, số đếm hiện có khớp cách phân loại đang ghi. Finding 24 là lỗi phân loại hiệu lực. Không tìm thấy mã con `QĐ` mới dẫn tới mã hoàn toàn không tồn tại. Chưa thấy diff đưa R8, đổi gói tại chỗ hoặc kết quả đạt kiểm định AI Gói 2 thành luật đã hiện thực.

Không sửa tệp, commit, push, fetch hay chạy test. Đây là review tĩnh trên `origin/dev` cục bộ, không xác minh trạng thái deploy thực tế.

Chưa đạt — sửa các mâu thuẫn về hạn thu hồi, tiền điều chuyển, case B, thời hạn Request, ngân sách, cổng AI và chỉ mục hiệu lực trước khi commit.
