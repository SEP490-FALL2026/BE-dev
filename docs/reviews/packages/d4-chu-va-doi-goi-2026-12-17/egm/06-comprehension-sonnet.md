# EGM Đợt 4 — 06-comprehension (Sonnet, SPEC/PLAN 0.2) — nguyên văn

> Ghi chú điều phối: lượt này đọc bản 0.2 khi các dòng bảng R5 (§1, VD-13, MUT-6/7, làn T, PLAN T5) **chưa** được ghi do lỗi thay chuỗi của điều phối; đã ghi bổ sung ngay sau. Điểm M7 dưới đây phần lớn do lỗi đó.

REVIEW egm-comprehension: SPEC.md và PLAN.md Đợt 4, bản 0.2

Giới hạn của lần review: tôi chỉ đọc SPEC.md và PLAN.md. Tôi không tra repo, nên không kiểm được các số dòng hay tên tệp trích dẫn. PLAN.md dẫn tới `PROMPT-CODER-LUAT-CUNG.md`. Tôi chưa đọc tệp này, vì chỉ được nhận hai tệp trong task.

## What this proposes

Đợt 4 có hai làn việc.

- **Làn T (Bảo, chỉ đổi chữ phía BE):**
  - Đổi nhãn audit "Mở tác vụ thu hồi" thành "Tạo tác vụ thu hồi" (R1).
  - Sửa 19 chuỗi dịch máy trong thông báo, audit và message (R2).
  - Việt hóa nhãn và mô tả tham số theo một mẫu, kèm mô tả mới cho `REVOCATION_DUE_WORKING_DAYS` (R3).
  - Thêm mô tả OpenAPI (R4).
  - Đổi luật khoảng ngày báo cáo usage từ "tối đa 366 ngày" sang "tối đa 1 năm theo lịch" (R5).
- **Làn S (Neon, R9):** cho phép đổi gói ngay trong cùng một thuê bao.
  - Khi mở tác vụ cấp, hệ thống kết thúc quyền cũ `L` vào hôm nay. Sau đó nó ghi quyền mới trên dòng gói mới, với `valid_from` là hôm nay.
  - Không mở tác vụ thu hồi.
  - Nếu tác vụ cấp thất bại hoặc bị hủy, `L` được mở lại, trừ khi dòng cũ đã hết seat.
  - Khi đổi tại chỗ, hoàn tất ghi `mode = IN_PLACE`.
  - Mã lỗi `SWITCH_SAME_SUBSCRIPTION` bị gỡ nếu các ca của R9.1 phủ đủ.

## How the existing system works, per this document

- Request đổi gói là một request `GRANT` cá nhân khai "thay cho" một quyền đang giữ. Hiện nay:
  - Đổi sang thuê bao khác thì cấp quyền mới trước, rồi mở tác vụ thu hồi `L` với hạn là ngày cấp cộng 2 ngày làm việc.
  - Đổi trong cùng thuê bao bị chặn bằng 409 `SWITCH_SAME_SUBSCRIPTION`, vì một ràng buộc EXCLUDE ở DB cấm hai quyền cá nhân chồng ngày trên cùng thuê bao.
- Assignment của tác vụ cấp được ghi ngay lúc mở tác vụ. Hoàn tất thì ghi `granted_on`. Thất bại hoặc hủy thì đặt `failed_at` hoặc `cancelled_at`.
- Sau khi cấp xong, `afterGrantCompleted` tìm quyền nguồn còn sống. Nếu không có, nó ghi `NOTHING_TO_REVOKE`.
- Tiền tính theo seat-tháng của từng dòng.

Tôi paraphrase được mọi mục. Không có mục nào phải xếp Blocker vì không viết lại được. Nhưng có những chỗ coder phải đoán, nêu dưới đây.

## Findings

### Blocker

**B1. R9.5: không rõ "mở lại L" xảy ra ở đâu khi tác vụ cấp hủy/thất bại, và "audit bước 3" tìm bằng cách nào.**

- Vị trí: SPEC §R9.5, PLAN S3.
- Vấn đề: điều kiện mở lại là "`L.valid_until` vẫn là ngày do bước 3 ghi và audit bước 3 cùng `planSwitchRequestId`".
  - Chưa nói cách xác định các điều sau:
    - Tác vụ cấp A nay thất bại thì tìm ra `L` thế nào. Request đổi gói và Assignment mới đang lưu `switchFromAssignmentId` hay một liên kết khác?
    - Cách đọc audit `ENDED` ra `planSwitchRequestId`: audit là log, không rõ có truy vấn được trong cùng giao dịch hay không.
    - "Ngày do bước 3 ghi" so với cái gì. `valid_until` hiện tại so với `hôm nay` lúc ghi thì cần biết ngày lúc ghi, mà bước 3 không lưu lại ngoài audit.
  - Guard DB (§2) cho đổi `valid_until` của hàng chưa failed/cancelled, kể cả đặt lại NULL. Chưa nói guard này có cho phép bước mở lại hay không, hoặc cần đổi gì.
  - Coder sẽ phải tự thiết kế phần cốt lõi của R9.5.
- Đề xuất viết lại, thêm một mục R9.5a:
  > "Cách tìm `L` khi tác vụ cấp thất bại/hủy: dùng `<cột/quan hệ cụ thể>` của Request đổi gói. Điều kiện 'do bước 3 ghi' kiểm bằng `<cột hoặc truy vấn audit cụ thể>`. Guard DB `20261231005200` cho phép/không cho phép bước này vì `<lý do>`; nếu không cho phép, S3 gồm việc sửa guard và cần migration."
- Nếu §4 "Không có migration" phụ thuộc vào điều này thì phải xác nhận lại.

**B2. R9.2(a) và §0 "Đổi tại chỗ": "`valid_from < hôm nay`" cộng "hôm nay" theo múi giờ nào, và VD-1 vs quyền tạo chính hôm nay.**

- Vị trí: SPEC §R9.2(a), VD-5, MUT-5.
- Vấn đề: "hôm nay" không được định nghĩa. Nó là ngày theo múi giờ nghiệp vụ hay UTC? Có hàm dùng chung (kiểu `businessDate`) hay không? Coder có thể dùng nhầm giờ máy chủ. R5 còn nhắc `src/core/business-date.ts`, tức là có khái niệm này, nhưng R9 không dẫn tới nó.
- Đề xuất viết lại: thêm vào §0 "hôm nay = `<hàm/giá trị cụ thể trong repo>` (ngày theo múi giờ nghiệp vụ), lấy một lần ở đầu giao dịch mở tác vụ".

### Major

**M1. Thứ tự thực hiện (b) và khóa (R9.2 và R9.7) có vẻ tự mâu thuẫn.**

- Vị trí: SPEC §R9.2 (a)(b) so với §R9.7.
- Vấn đề:
  - §R9.2 liệt kê (a) khóa `L` `FOR UPDATE` trước, rồi (b) kiểm tác vụ `REVOKE` sống của `L`.
  - §R9.7 nói thứ tự khóa là nhân viên, rồi tác vụ thu hồi sống của `L`, rồi Request, thuê bao, dòng, plan, Assignment (`L` rồi Assignment mới).
  - Tức là tác vụ thu hồi bị khóa trước `L`. Còn thứ tự điều kiện ở R9.2 là (a) rồi (b).
  - Chưa rõ "khóa" ở (b) là `SELECT … FOR UPDATE` của hàng tác vụ `REVOKE` hay chỉ là truy vấn không khóa. Cũng chưa rõ nếu không có hàng thì khóa cái gì.
  - Đặt ở đây, §R9.2 nói "điều kiện kiểm theo thứ tự" còn §R9.7 nói thứ tự khóa khác, và một coder cẩn thận sẽ không biết nên theo thứ tự nào.
- Đề xuất viết lại: gộp thành một bảng 'bước ⟹ khóa ⟹ kiểm gì', ví dụ:
  > "1. Khóa nhân viên. 2. Truy vấn `<bảng tác vụ>` where assignment=`L` and type=REVOKE and not terminal (có `FOR UPDATE` hay không: …). 3. … 7. Khóa `L`, kiểm (a)."
- Hoặc đổi thứ tự các điều kiện (a) và (b) cho khớp.

**M2. "Tác vụ `REVOKE` sống (mọi nguồn)" và `revocationTaskId` chưa định nghĩa.**

- Vị trí: SPEC §R9.2(b), §0.
- Vấn đề: "sống" nghĩa là các trạng thái nào (open, in progress, …)? "Mọi nguồn" nghĩa là các nguồn nào (`RETURN`, `PLAN_SWITCH`, `DEPARTURE`, `TRANSFER`, … theo §2 và VD)? Không có danh sách trạng thái hay enum. Coder không biết bỏ qua tác vụ nào (đã xong, đã hủy).
- Đề xuất viết lại:
  > "Tác vụ REVOKE sống = tác vụ có `status ∈ {…}` và `assignmentId = L.id`, bất kể `source` (`RETURN`, `PLAN_SWITCH`, `DEPARTURE`, `TRANSFER`, …)."

**M3. Cụm "dòng" (line) và "thuê bao" (subscription) và tier dùng lẫn.**

- Vị trí: SPEC §0, §R9.1, §R9.2(d), §5.
- Vấn đề:
  - §0 định nghĩa "đổi tại chỗ" là "cùng thuê bao… hai dòng khác nhau, cùng tier — R3 Đợt 3".
  - Đây là một dependency vào tài liệu khác (R3 của Đợt 3), mà không có link hay tóm tắt. "Dòng" không được định nghĩa ở §0.
  - R9.2(d) viết "(GH-1 đã bảo đảm khác gói)". GH-1 chưa được định nghĩa ở đâu.
  - Tôi không biết GH-1 là gì và nó cũng không có trong §0. Cũng không rõ "tier" (Organization) là khái niệm gì, và quan hệ thuê bao, dòng, gói, plan là gì: §R9.7 liệt kê 'thuê bao → dòng → plan', nhưng ví dụ §5 lại nói 'dòng L1 (gói "Org – Collab")'.
- Đề xuất viết lại: thêm vào §0 các hàng
  > "Dòng = …; Gói/plan = …; Tier = …; GH-1 = quy tắc `<mô tả một câu>` (tại `<tệp/QĐ>`)".
- Giải thích cả vì sao (d) vẫn cần kiểm khi GH-1 đã đảm bảo (hoặc bỏ (d) nếu thừa).

**M4. `forwardSubscriptionsHeldFrom(switchFrom)` và `liveSuccessorOf` chưa giải thích.**

- Vị trí: SPEC §0, §R9.1, §R9.8.
- Vấn đề:
  - Hàm `forwardSubscriptionsHeldFrom` được dùng làm điều kiện chính của R9.1 nhưng không nói trả về gì. Là các thuê bao mà chuỗi quyền của `switchFrom` đang giữ hoặc sắp giữ? Gồm cả quyền chuỗi chưa bắt đầu không?
  - Ghi chú R9.8 "hàng chuỗi chưa bắt đầu, ghế dịch vụ" cho thấy phạm vi chưa rõ.
  - "chuỗi quyền" (assignment chain) cũng chưa được định nghĩa: quyền kế nhiệm kiểu gì? Với "Quyền nguồn L = hàng đang sống của chuỗi", `L` có thể không phải là assignment mà `switchFromAssignmentId` trỏ tới.
  - Điều này ảnh hưởng đến R9.2(a): coder có `switchFromAssignmentId` nhưng phải dùng `liveSuccessorOf` để ra `L`, và `L` có thể ở thuê bao khác với assignment được khai.
- Đề xuất viết lại: thêm một câu mô tả cho mỗi hàm: đầu vào, đầu ra, ví dụ nhỏ (chuỗi A→B→C, gọi với A trả về gì).

**M5. R9.8 giao việc cho EGM nhưng cũng giao cho coder ("EGM kiểm có ca cùng thuê bao nào nằm ngoài R9.1 không; có thì giữ mã").**

- Vị trí: SPEC §R9.8, D4-9, PLAN S5.
- Vấn đề: PLAN S5 nói "gỡ… theo D4-9" mà không nói ai kiểm và lúc nào. Coder không biết lúc code đã được quyết hay còn treo. Quyết định D4-9 là điều kiện ("nếu phủ đủ"), nên bản giao coder vẫn còn mở.
- Đề xuất viết lại: sau EGM, chốt một trong hai và xóa chữ "EGM kiểm":
  > "Gỡ hẳn mã" hoặc "Giữ mã cho ca X, Y" (liệt kê).
- Nếu chưa chốt thì để Blocker trước khi giao.

**M6. R5: `lastDayOfYearSpan` nói hai nghĩa về 29/02.**

- Vị trí: SPEC §R5.1.
- Vấn đề:
  - "(ngày cùng tháng–ngày của năm sau; nếu `from` là 29/02 thì 01/03 năm sau) − 1 ngày".
  - Với `from = 29/02/2028`, năm sau 2029 không nhuận, nên kết quả = 01/03/2029 − 1 = 28/02/2029.
  - Còn năm nhuận thì: `from = 01/03/2027` ⟹ 01/03/2028 − 1 = 29/02/2028.
  - Nhưng "ngày cùng tháng–ngày của năm sau" khi năm sau là nhuận và `from` là 28/02 thì không có vấn đề.
  - Tuy nhiên chưa có ví dụ số, và "nếu `from` là 29/02 thì 01/03" có thể bị đọc là áp cho cả trường hợp năm sau cũng nhuận (không xảy ra, vì năm cách nhau 1 không cùng nhuận). Chấp nhận được, nhưng thiếu bảng test.
  - Điều kiện so sánh là `to > lastDayOfYearSpan(from)`, còn mô tả OpenAPI nói "ngày kết thúc không quá ngày bắt đầu + 1 năm − 1 ngày". Hai câu khớp nhau, nhưng "+1 năm" của 29/02 không được nêu trong câu OpenAPI.
- Đề xuất viết lại: thêm bảng ca biên (mỗi dòng: `from` ⟹ ngày `to` lớn nhất hợp lệ):
  - 01/01/2027 ⟹ 31/12/2027
  - 29/02/2028 ⟹ 28/02/2029
  - 01/03/2027 ⟹ 29/02/2028
  - 15/06/2026 ⟹ 14/06/2027
- Đồng thời liệt kê VD cho R5 trong §5 (xem M7).

**M7. §5, §6 và PLAN không bao phủ R5 mà MUT-6/MUT-7 xuất hiện chỉ trong PLAN.**

- Vị trí: SPEC §5 (VD-1..12), §6 (MUT-1..5), PLAN dòng "MUT-6, MUT-7 (R5)".
- Vấn đề:
  - SPEC không có `VD` hay `MUT` nào cho R5, nhưng PLAN tham chiếu MUT-6, MUT-7 "(R5)" mà không nơi nào định nghĩa chúng. Coder không biết đột biến là gì.
  - PLAN cũng không có task cho R5: bảng làn T chỉ có T1..T4, mà R5 là code thật (đổi `resolveRange`), không phải chữ. Mốc CI viết "sau T5" nhưng không có T5.
  - R5 có ghi trong §1 (phạm vi) là một mục, nhưng bảng §1 liệt kê R1, R2, R3, R4, R9 mà thiếu R5, và R6, R7, R8 không tồn tại (nhảy số).
- Đề xuất viết lại:
  - Thêm R5 vào bảng §1 (làn T, FB-14, không migration).
  - Thêm task T5 trong PLAN (SPEC R5, tệp `usage-overview.policy.ts`, `usage-employee.dto.ts`, `openapi.json`, test `usage-overview.policy.spec.ts`).
  - Thêm VD-13.. cho R5 (4 ca biên ở M6) và định nghĩa MUT-6 (đổi `>` thành `>=`), MUT-7 (bỏ ngoại lệ 29/02).
  - Giải thích hoặc bỏ việc nhảy số R5→R9.

**M8. R2 #19 không đủ cụ thể để làm.**

- Vị trí: SPEC §3.R2 hàng 19, D4-3.
- Vấn đề:
  - "'ghế', 'chỗ' ⟹ 'seat' trong mọi chữ thông báo". Nhưng vị trí chỉ liệt kê vài dòng ("`:326`", "`:191-215, 238`").
  - "Mọi chữ thông báo" rộng hơn các dòng đó. Coder không biết có thay hết trong các tệp `notification-texts-*.types.ts` hay chỉ vài dòng nêu ra. Từ "chỗ" cũng có nghĩa khác ("chỗ nào", "nơi") nên thay máy móc sẽ hỏng chữ.
  - Cũng không nói về các từ ghép như "ghế ít dùng", "ghost seat" ở R3 (nhãn `:318` tạo "Số ngày báo trước khi thu hồi ghế ít dùng" vẫn giữ "ghế"). Điều này mâu thuẫn với D4-3 nếu phạm vi chỉ là thông báo, nhưng R3 là nhãn tham số, nên cần nói rõ ranh giới.
  - R3 dùng "ghế ít dùng" ở cả nhãn tham số (`:318`) và mô tả `REVOCATION_DUE_WORKING_DAYS`, trong khi D4-3 muốn "seat" ở thông báo. Chưa rõ nhãn tham số có theo D4-3 không.
- Đề xuất viết lại:
  > "Phạm vi #19: chỉ các tệp `notification-texts-*.types.ts`. Thay 'ghế' khi nghĩa là một đơn vị bản quyền; không thay 'chỗ' nghĩa chung. Danh sách bắt buộc: dòng a, b, c… Nhãn tham số và audit: <giữ 'ghế' / đổi thành 'seat'> (chọn một)."
- Rồi coder chạy `git grep -n -E 'ghế|chỗ'` trong thư mục đó và đối chiếu danh sách.

**M9. R2: quy tắc "chuỗi cũ theo research; lệch thì `GAP` vùng thường" chưa định nghĩa.**

- Vị trí: SPEC §3.R2 đoạn mở đầu.
- Vấn đề:
  - "`GAP` vùng thường" là thuật ngữ nội bộ chưa có định nghĩa trong hai tài liệu, và cũng không nói coder làm gì khi gặp (dừng? ghi chú? tự quyết?). Có thể nằm trong `PROMPT-CODER-LUAT-CUNG.md`, nhưng không có link ở SPEC (PLAN có link đến mẫu, không nêu GAP).
  - Một số "Cũ" có dấu "…" (hàng 12, 13, 14, 16), tức là chuỗi cắt ngắn. Coder không biết phần còn lại.
  - Hàng 17 "giữ, thêm hậu tố" vì sao thay nhãn nhưng cột Cũ và Mới đều không đầy đủ.
  - Hàng 4: chuỗi nằm ở 6 vị trí trong 2 tệp, kể cả `subscription.types.ts:8` mà hàng 2 cũng nêu `:8`. Dòng 8 là hai mục khác nhau trong cùng dòng, nhưng không nói thứ tự thay hay cùng một lần.
- Đề xuất viết lại:
  > "GAP = ghi vào mục 'Lệch' trong thân commit và dừng việc đó, hỏi điều phối". Rồi dùng chuỗi đầy đủ có `…` mở rộng, hoặc ghi 'giữ phần còn lại'. Hàng 17 viết hẳn chuỗi mới.

**M10. R3: mẫu mô tả quá chung, và "Việt hóa toàn bộ" thiếu danh sách.**

- Vị trí: SPEC §R3 điểm 1 và 3, D4-2.
- Vấn đề:
  - Mẫu "<Việc gì> — <đơn vị> — <tính từ mốc nào> — <áp cho ai/luồng nào>." nhưng ví dụ duy nhất (`REVOCATION_DUE_WORKING_DAYS`) không theo đúng mẫu, vì nó là một câu văn xuôi dài. Coder sẽ tự diễn giải mẫu.
  - Số tham số cần dịch không được nêu: "mọi label và description" nhưng chỉ liệt kê 8 nhãn. Nhãn ở `:199` ("Hạn thu hồi thường") không có trong danh sách đổi, nên không rõ giữ hay đổi.
  - "Ân hạn" bỏ khỏi nhãn (§1 R3 nói "bỏ chữ Ân hạn") nhưng ghi chú dòng 17 của R2 ("Mở thời gian ân hạn… sau chuyển phòng ban", giữ) còn "ân hạn". Hợp lý vì là dữ liệu cũ, nhưng cần nói rõ ngoại lệ.
  - "Ghim ở … spec": coder phải sửa test, nhưng spec ghim ở các dòng 102, 230-260, 327, 341-343, 352 mà không nói cách xử lý (sửa kỳ vọng, hay thêm cái mới).
  - Tính "tiếng Việt": thuật ngữ như "ghost seat", "collector", "credential" có giữ tiếng Anh không (R2 #15 dịch "credential collector" thành "khóa truy cập… của collector", nên 'collector' giữ)? Không có quy tắc chung.
- Đề xuất viết lại:
  - Thêm một ví dụ hoàn chỉnh theo mẫu cho một tham số ngắn, thí dụ: "Số ngày chưa xét ghế mới cấp — ngày — tính từ ngày cấp — mọi ghế mới cấp."
  - Đính kèm danh sách khóa tham số cần Việt hóa (hoặc nói 'coder liệt kê hết theo `git grep description`').
  - Thêm glossary: giữ nguyên `seat`, `collector`, `ghost seat`/dịch thành…

**M11. R9.3: "thay cho việc ném lỗi" nhưng thứ tự bước 3 có hai pha mà chưa định thời điểm audit và id.**

- Vị trí: SPEC §R9.3.
- Vấn đề:
  - `AssignmentEndService.end` hiện nhận `{ assignment, until, taskId }`; R9.3 yêu cầu "mở rộng nhận nguyên nhân `{ planSwitchRequestId }` thay `taskId`".
  - Hợp đồng mới chưa rõ: tham số là một union (taskId hoặc planSwitchRequestId)? Audit hiện có `revocationTaskId`; khi dùng `planSwitchRequestId`, trường này vắng. Người dùng audit (FE, báo cáo) có đọc `revocationTaskId` bắt buộc không?
  - "Seat của `L` về Trống ở dòng cũ từ hôm nay" nhưng seat Trống được tính thế nào (đếm hay cột)? Có trigger sức chứa. Phải nói chỉ là hệ quả của `valid_until`, hay có bước phải ghi.
  - "giữ chỗ / mua seat" gọi là `reserveSeat`/`takeFreeSeat` ở PLAN nhưng SPEC nói "giữ chỗ / mua seat". Hai tên khác nhau, chưa ánh xạ.
- Đề xuất viết lại:
  > "Chữ ký mới: `end(tx, actor, { assignment, until, cause: { kind: 'TASK', taskId } | { kind: 'PLAN_SWITCH', planSwitchRequestId } })`. Audit `ENDED.after` khi PLAN_SWITCH: `{…}`; `revocationTaskId` vắng."
- Thống nhất tên hàm giữa SPEC và PLAN.

**M12. VD thiếu ca quan trọng.**

- Vị trí: SPEC §5.
- Vấn đề: không có VD cho:
  - (c) `ROLE_RIGHT` (có trong R9.2(c) nhưng không có VD nào)
  - (a) `NOT_OPEN`
  - Hoàn tất thất bại một lần rồi đổi lại
  - Phục hồi khi `L` kết thúc vì lý do khác (rủi ro trong PLAN)
  - Lỗi chồng ngày của MUT-2 ("VD-1 (lỗi chồng ngày)") là kết quả gián tiếp, mà VD-1 không nói đến lỗi nào.
  - PLAN gán test VD-3, VD-4, VD-5 cho S1 nhưng không gán VD-5/`ROLE_RIGHT`.
  - Cũng có "Mức" I/U ở bảng VD, mà không giải thích chữ I, U ở đâu (I = integration, U = unit?).
- Đề xuất viết lại: thêm VD-13 (`NOT_OPEN`), VD-14 (`ROLE_RIGHT`), VD-15 (mở lại sai hàng không xảy ra). Ghi chú ở đầu §5: "Mức: I = integration, U = unit".

### Minor

**N1. Tiêu đề và ghi chú nền:** `origin/dev 787e8af0f` là hash rút gọn; dòng 4 "Điều kiện code: làn T sau Đợt 3 làn B merge" nhưng không nói làn B là gì (mô tả ở tài liệu Đợt 3). Thêm một câu nhắc hoặc link tới tài liệu Đợt 3. Thuật ngữ `QĐ-127b`, `QĐ-127c`, `QĐ-127d`, `QĐ-127e`, `QĐ-115j`, `D16-AN/AS/AT/AU/AV`, `BACKLOG 108`, `FB-n`, `BUG-09` được dùng nhiều mà không có link/chỉ mục. Đề xuất thêm một dòng "Tra cứu mã" ở §0 trỏ tới tệp chứa chúng.

**N2. Từ "Làn B Đợt 3" và "Đợt 3b" ở §7 và đầu tài liệu:** hai điều kiện khác nhau (T sau 3B-làn B, S sau 3b) nhưng "Đợt 3 làn B" và "Đợt 3b" dễ nhầm. Thêm bảng liên kết một dòng mỗi cái.

**N3. R4:** `openedAt` mô tả "Thời điểm Finance mở kỳ". Finance chưa định nghĩa (vai trò?). `Trần`, `dự phòng hiệu lực` dùng ở R4 và §2 mà chưa có định nghĩa ở §0. Thêm vào §0.

**N4. R1 "6 vị trí §2":** §2 liệt kê `audit-action-catalog-licensing.types.ts:229`, `personnel.types.ts:56,177`, `devices.types.ts:120,138`, `optimization.types.ts:78`, tức là 1+2+2+1 = 6. Đúng, nhưng coder phải đếm. Ghi "6 vị trí (1+2+2+1)". Lưu ý PLAN T1 nói thêm "ca VD-11 (nhãn mới, mã cũ)" nhưng spec hiện có chỉ kiểm nhãn không rỗng, nên 'ca VD-11' cần nội dung kiểm cụ thể (so từng mã với nhãn mới).

**N5. §2 "Chi phí K2 tính theo seat-ngày… (seat-tháng)":** K2 chưa định nghĩa (là "ghế cá nhân K2" ở R9.1). Thêm một dòng: "K2 = loại quyền…".

**N6. PLAN:**

- "Mốc CI: sau T5 (`gh workflow run ci.yml --ref feat/d4-chu`)" dùng tên nhánh `feat/d4-chu`, trong khi làn S có nhánh nào? Hai làn có hai nhánh hay một? Cần quy ước tên (ví dụ `feat/d4-chu` cho T, `feat/d4-doi-goi` cho S).
- Rủi ro bảng PLAN nhắc "`takeFreeSeat`" nhưng SPEC dùng "giữ chỗ / mua seat" và PLAN S1 dùng `reserveSeat`. Ba tên cho một việc (xem M11).
- "MUT-1 → MUT-5 (`mut/d4-<n>`)": `<n>` chưa nói là số thứ tự MUT hay số thứ tự khác.
- PLAN S4 "không sửa mã tiền" nhưng vẫn có VD-10; ai viết test VD-10 và đặt ở tệp nào (chỉ S1 có tệp test được nêu).
- S5 sửa `provisioning-switch-same-sub.service.spec.ts`: nếu gỡ lỗi thì spec này bị xóa hay viết lại? Nên nói rõ "xóa" hoặc "đổi thành spec đổi tại chỗ".

**N7. Chữ "bản 0.2 (Owner đã chốt §9; trước EGM)" và "Chưa chạy EGM":** coder nhận tài liệu cần biết nó đã sẵn sàng code chưa. PLAN nói "chưa giao code: chờ EGM 7 vòng" nên coder chỉ nên bắt đầu khi trạng thái đổi. Thêm một dòng trạng thái ở đầu SPEC "Chưa giao code".

## Tóm tắt ưu tiên

Cần xử lý trước khi giao code:

- B1: cách tìm `L` và kiểm "audit bước 3" khi thất bại/hủy, kèm việc đối chiếu guard DB và lời khẳng định "không migration".
- B2: định nghĩa "hôm nay".
- M1, M2, M3, M4: khóa, trạng thái tác vụ REVOKE, định nghĩa dòng/GH-1/tier, hai hàm lõi.
- M5: chốt D4-9.
- M7: thêm R5 vào phạm vi, T5, VD và MUT-6/7 (hiện PLAN tham chiếu T5 và MUT-6/7 không có định nghĩa).
- M8 và M9: R2 #19 và `GAP`.
