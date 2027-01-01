# Review lượt 2, gói 7D: 12 việc sửa (Opus, 01/01/2027)

- Phạm vi: `git diff 2fb85392c 545d5dd2a`, SHA `545d5dd2a6a3e299c4a86e605c23c973ad695695`, 22 tệp. SPEC 0.7. Worktree `rv-d7m2`, xong việc `git status` sạch.
- Skill đã đọc: `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development` (chạy trong subagent nên phần phản biện là tự phản biện, không có lượt đọc độc lập).

## 1. Kết luận

**Chưa đạt: 2 Required, 1 chỗ cần Owner chốt.** Không có Critical. Không thấy lộ hóa đơn cho IT phòng khác: mã đúng, nhưng test hiện có không giữ được điều đó. 10/12 việc đúng trọn; việc 3 (ô tháng) mới đúng một phần, việc 4 (quyền xem) đúng mã mà thiếu test.

## 2. Lỗi

| Mã | Mức | Chỗ | Chuyện gì | Bằng chứng | Đề xuất |
| --- | --- | --- | --- | --- | --- |
| R1 | **Required** | `prefill/invoice-prefill.policy.ts` `prorationPeriodOf` (135-145), gốc ở `repair/invoice-date.policy.ts` `rangeMonthOf` | Ô tháng chỉ lấy được tháng in khi kỳ **bắt đầu từ ngày 1**. `period.value` của _15/12/2026 – 31/12/2026_ là `null`, nên vẫn rơi về tháng còn nợ. Đây lại là dạng thường gặp nhất của mua ghế giữa kỳ, và là ví dụ gốc của S11. `D01-14`: _điền tháng in trên hóa đơn_. SPEC vừa ghi _in cùng một tháng_ vừa ghi _`period.value` giữ như nay_; coder không ghi GAP | Chạy hàm thật, Request còn nợ 2026-11: _15/12/2026 – 31/12/2026_ ⟹ `2026-11`, `DERIVED`, `FROM_DUE_PERIOD`; _Dec 15 – Dec 31, 2026_ ⟹ cũng `2026-11`; _01/12/2026 – 15/12/2026_ ⟹ `2026-12`, `READ`. Cùng gốc: hai dòng _Prorated_ kỳ _01/01/2027 – 15/01/2027_ và _15/12/2026 – 31/12/2026_ ⟹ điền `2027-01`, `READ`, dù hai dòng in hai tháng khác nhau | Giữ `period.value`; lúc đánh dấu `partialPeriod` lưu thêm tháng của khoảng khi hai đầu cùng tháng (trường tùy chọn). `prorationPeriodOf` dùng tháng đó; dòng nào không rõ tháng, hoặc khác tháng, thì không lấy. Thêm VD: 15/12 – 31/12, còn nợ tháng 11 ⟹ 2026-12 |
| R2 | **Required** (test quyền) | `test/integration/requests/purchase-invoice-responsible.integration-spec.ts`, `VD-S16i` | `itOther` **không phụ trách phòng nào**, nên `requestIdsInDepartments([])` trả rỗng ngay và ca 404 đúng dù lọc phòng bị bỏ. Lỗi lộ hóa đơn lô cho mọi IT có phòng sẽ không test nào thấy. Đột biến M5 của coder chỉ sửa `scopeWhere`, không chạm hai câu đọc này | I1 (bỏ `departmentId` ở `requestIdsInDepartments`) và I2 (bỏ `requestId` ở `idsForRequests`) **đều sống**. Tôi thêm vào ca tạm một phòng thứ hai có Request do `itOther` phụ trách: bản hiện tại xanh, I1 và I2 **đều đỏ** | Cho `itOther` phụ trách một phòng khác có Request. Kèm một ca người làm thay đọc được (tôi chạy thử: 200) |
| Q1 | **Cần Owner chốt** (tiền) | `requests/spend/budget-check.repo.ts` `otherTicketItemsCost` (343-344) | Mã đúng chữ `D01-13`. Nhưng mục duyệt tháng 12 **chưa cấp** thì lượt 01/01 tạo cam kết năm nay cho chính nó (`QĐ-100n`, `QĐ-104a`). Số còn lại của năm nay bị trừ, còn trần không cộng mục ấy: cùng một phiếu lấy 30 triệu dự phòng năm nay, trần 20 triệu, không bị chặn | Chạy thật `YearStartCommitmentsService`: mục 1 có `2027 HELD APPROVAL 15.000.000` và `2028 HELD YEAR_START 15.000.000`; kiểm mục 2 năm 2028: số cơ sở còn −15.000.000, `USES_RESERVE`, `draw` 15.000.000. Với thời hạn 2 tháng: cam kết 30.000.000, còn −30.000.000, `draw` vẫn 15.000.000. Giá tháng của mục 1 do tôi đặt 15 triệu bằng SQL | Hai cách hiểu. (a) Cam kết 01/01 là chi phí đang chạy, không xét trần: giữ mã, ghi rõ vào SPEC. (b) Mục **chưa cấp** đã sang ngân sách năm nay thì cộng phần cam kết năm nay. Khuyến nghị **(a)**: `BR-MF1-09e` cho cam kết 01/01 không duyệt, không kiểm ngân sách, và `D01-13` là quyết định mới nhất |
| O1 | Optional | `spend-budget-check-reserve-cap.integration-spec.ts` `VD-S6m` | Ca dựng số cơ sở **−15 triệu** (`spent: 215`), không phải _còn 0_ như bảng VD, và không ghi GAP. Với đúng số 0 thì bản cũ cũng ra `draw = min(30, 15) = 15`, không bị chặn: bảng VD sai số, coder chỉnh đúng hướng nhưng phải báo | `budget-check.policy.ts` `judgeReserveCap`; chú thích trong ca | Sửa VD-S6m: số cơ sở còn −15 |
| O2 | Optional (test tiền) | cùng tệp | `VD-S6m` chỉ có `AWAITING_EXECUTION`; `VD-S6l` chỉ có mục đang trình lại. Luật _mục còn chờ quyết từ năm trước vẫn tính_ không có ca nào | I3 (bỏ `EXECUTING`, `COMPLETED`) và I4 (đưa `AWAITING_SPEND_DECISION`, `WAITING_CONTROLLED` vào nhánh năm gốc) **đều sống**, 23/23 xanh | Thêm ca mục 1 đang chờ Người duyệt chi từ năm trước ⟹ `draw` 30; ca mục 1 `COMPLETED` năm trước ⟹ 15 |
| O3 | Optional | `invoice-date.policy.ts` `PARTIAL_MON_RANGE_RE` | Phần neo cuối chỉ cho **một** ký tự trước chữ số. (i) _Dec 15 – Dec 31, 26_ vẫn bị đánh dấu, trái luật _kể cả năm in hai chữ số_ (kết quả ngắn hạn vẫn đúng nên ít hại). (ii) _Nov 1 – Nov 2 100.000_ hay xuống dòng rồi tới số thì mất đánh dấu, trong khi ba mẫu kia không mất | Chạy thật, xem mục 4. U7 (bỏ neo) sống | Neo `(?!,?\s*\d{2}(?!\d))(?!\d)`; thêm một ca chữ tháng vào `VD-S11i` |
| O4 | Optional (hiệu năng) | `purchase-invoice-query.service.ts` `scopeOf` | Mỗi lần IT mở danh sách **và** chi tiết đều đọc hết id Request của các phòng, mọi trạng thái, mọi loại, rồi gửi vào `IN (...)` | `getLotIdsForRequests`: 1.000 id 8 ms; 30.000 id 180 ms; 40.000 id **lỗi Prisma** (quá số tham số) ⟹ API 500. Quy mô đồ án không tới | Đảo chiều: lấy lô `REQUEST` (ít) trước, rồi lọc Request của lô theo phòng |
| O5 | Optional | `purchase-invoices.controller.ts` mô tả `purchaseInvoiceList`; chú thích `PurchaseInvoiceScope`, `PurchaseInvoiceQueryService` | Chưa nói IT phụ trách phòng đọc được hóa đơn lô mua cho Request. `FE-HANDOFF.md` có ghi, `openapi.json` thì không | Đọc mã | Thêm một câu, sinh lại `openapi.json` |
| O6 | Optional | `w6-core.messages.ts` | `EMPLOYEE.SELF_CHANGE_FORBIDDEN` cũng trả ở route xếp phòng lần đầu và sửa xếp phòng, mà `profile-correct` **không** đổi được phòng: câu chỉ sai chỗ. Câu tiếng Anh gốc đã vậy từ trước, nay câu tiếng Việt lặp lại. `UPDATE_EMPTY` bản `en` khi ngày mới trùng ngày cũ: _Name at least one official field_, không khớp việc; bản `vi` đúng | `employee-first-placement.service.ts:39`, `record-super-admin-event.arguments.ts:48-51` | Câu chung: _dùng quy trình ngoài ứng dụng_, giữ lệnh cho phần hồ sơ |
| O7 | Nit | `purchase-invoice.repo.ts` `requestIdsInDepartments` | Gần trùng `InvoiceTaskRepo.requestIdsOfDepartments` (chỉ khác bỏ `DRAFT`) | `invoice-task.repo.ts:162` | Dùng lại một hàm |

## 3. Luật và VD ⟹ mã ⟹ test

| Việc | Mã | Test | Kết quả |
| --- | --- | --- | --- |
| 1, S7m | `boundedTaxLines`, dùng ở cả hai nhánh | `VD-S7m` | **Đúng.** Một nguồn, hai nguồn, ngoại tệ (gộp rồi mới đổi tiền và làm tròn một lần), thiếu tỷ giá, thuế âm: đã chạy. `taxTotalOriginal` chỉ trống khi không có dòng thuế. `D01-4` giữ nguyên: thuế âm sáu dòng ⟹ tiền hàng trống, `AMBIGUOUS` |
| 2, S11i | bốn mẫu có neo | `VD-S11i`, `VD-S11b` | Đúng với hai chuỗi của VD; hở dạng chữ tháng (O3) |
| 3, S11i | `prorationPeriodOf` | `VD-S11i` | **Lệch một phần** (R1) |
| 4, S16i | `scopeOf`, `scopeWhere`, `getLotIdsForRequests` | `VD-S16i` | Mã đúng, test yếu (R2) |
| 5, S16l | `receiptItAdminIdsOf` | unit và integration `VD-S16l` | Đúng |
| 6, S6m | `CASE WHEN r.state IN (…)` | `VD-S6m`, `VD-S6l` | Đúng chữ `D01-13` (Q1, O1, O2) |
| 7, S12h | không đổi mã | `VD-S12h` | Đúng: kiểm mã lỗi, số dòng ghi và hồ sơ không đổi |
| 8, S16k | bỏ `= []` | `VD-S16k` trong ca `S16a` | Đúng, đọc `email_outbox` sau khi ký thật. Nơi gọi duy nhất trong `src` có truyền `recipients` |
| 9 | chữ trợ giúp, chú thích | — | Khớp `planProfileCorrection` |
| 10 | năm câu | cổng `user-messages` (theo CI) | Đúng (O6) |
| 11 | `FE-HANDOFF.md` | — | Khớp mã: `AI.DISABLED` 403, `expectedTotal`. Tiêu đề mục chưa thêm `S16` |
| 12 | — | ba ca mới | Ba ca dựng đúng tình huống. Chưa tự chạy lại ba đột biến này |

**Câu hỏi trong đề bài**

- **Nơi khác dùng quyền đọc hóa đơn.** `PurchaseInvoiceScope` chỉ dùng ở `page` và `readableBy`; `total` cùng điều kiện với danh sách nên số đếm khớp. Kỳ còn thiếu hóa đơn có phạm vi riêng, không đổi. Danh sách hồ sơ chênh lệch (`InvoiceDiscrepancyAccessService`) **không** mở cho lô của Request; SPEC chỉ nói danh sách và chi tiết nên không tính lỗi, nhưng khác hóa đơn Request thường.
- **Người làm thay** đọc được: chạy thật, 200. IT phòng khác có Request riêng: 404 và không thấy trong danh sách.
- Phòng không có IT dùng được thì mọi IT đọc được (hàng chờ chung), giống hóa đơn Request thường.
- **Mục duyệt một phần:** trần lấy tiền của lần kiểm mới nhất, như trước. `WAITING_CONTROLLED` từ năm trước còn bước duyệt chi vẫn cộng. Phần này chỉ đọc mã.
- **`spend-batch-ticket-order` §7.7(b):** nâng dự phòng **không** che lỗi. Cả phiếu lấy 1,5 + 2,5 − 2,3 = 1,7 triệu; trần cũ 0,2 chặn đúng luật S6, đã có `VD-S6d` giữ; trần mới 2 để ca kiểm tiếp phần _còn lại_. Kỳ vọng không đổi, có ghi `GAP-6`.

## 4. So mẫu ngày, bản `fc556a050` với `545d5dd2a`

1.260.000 chuỗi sinh tự động (10 dạng ngày, 10 dấu nối, 25 kiểu chữ đứng sát), 26 giây, test tạm đã xóa.

- Năm hai chữ số dạng `dd/mm/yy`: bản cũ đánh dấu, bản mới không. Đúng ý.
- Dấu chấm cuối câu, ngoặc, phẩy, chấm phẩy, khoảng trắng lạ, xuống dòng, ` - 2 seats`: không mất, trừ dạng chữ tháng ở O3.
- Mất khi chữ dính liền **trước** ngày bằng `-`, `.`, `/`: _Pro-01/11/2026 – 15/11/2026_, _No.01/11…_. Ô kỳ AI trả thường chỉ có khoảng ngày nên ít gặp; không tính lỗi.
- Năm chuỗi của `VD-S11b` còn nguyên.

## 5. Đột biến tự chạy (12, `git diff --stat` in trước mỗi lượt)

| Mã | Đột biến | Kết quả |
| --- | --- | --- |
| U1 | `> 4` thành `> 5` | **Đỏ**: `VD-S7m collapses >4 tax lines…` |
| U2 | Thiếu tỷ giá: không gộp dòng thuế | Sống, 57/57. Chỉ ảnh hưởng danh sách thuế hiển thị; thiếu ca |
| U3 | Nhiều tháng vẫn lấy tháng đầu | Sống, **tương đương**: dòng có tháng sớm hơn đã thành `ADJUSTMENT` trước khi tới đây |
| U4 | Còn dòng gói không có tháng vẫn lấy tháng `PRORATION` | Sống: thiếu ca cho _không còn dòng gói nào_ |
| U5 | Lấy tháng của mọi loại dòng | Sống: thiếu ca |
| U6, U8 | Bỏ neo cuối mẫu ISO, mẫu dấu chấm | Sống; năm đã bắt buộc bốn chữ số nên gần như tương đương |
| U7 | Bỏ neo mẫu chữ tháng | Sống: thiếu ca (O3) |
| I1 | `requestIdsInDepartments` bỏ lọc phòng | **Sống** với `VD-S16i`; **đỏ** khi IT kia có phòng (R2) |
| I2 | `idsForRequests` bỏ lọc Request | **Sống** với `VD-S16i`; **đỏ** khi IT kia có phòng (R2) |
| I3 | Chỉ `AWAITING_EXECUTION` so năm gốc | Sống, 23/23 (O2) |
| I4 | Thêm mục chờ quyết vào nhánh năm gốc | Sống, 23/23 (O2) |

## 6. Sổ tệp

- **Đọc hết phần đổi, và cả tệp hoặc đoạn quanh chỗ đổi:** 12 tệp `src` không phải test, 3 tệp test trong `src`, 4 tệp integration, `user-messages-scope.ts`, `FE-HANDOFF.md`.
- **Kiểm bằng script, không đọc từng dòng:** `test/config/suite-seconds.json` (tệp sinh).

## 7. Chưa làm

- Không chạy lại CI, nightly, `tsc`, lint, cổng; phần này dựa vào CI của coder và phiên chính.
- `ARCHITECTURE.md` chỉ tra theo từ khóa, không đọc trọn; ranh giới module dựa vào cổng `architecture-boundaries`.
- Không tự chạy lại các đột biến coder đã báo đỏ (M1 → M12).
- Chưa chạy thật nhánh duyệt một phần của nhóm và `WAITING_CONTROLLED` qua năm.
