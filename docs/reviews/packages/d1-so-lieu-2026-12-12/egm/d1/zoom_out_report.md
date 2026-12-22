# Stage 5 — Initial Zoom Out Review — Đợt 1 (d1-so-lieu-2026-12-12)

Target: `TARGET-d1-so-lieu-2026-12-12.md` (SPEC 1.2 + PLAN 1.2 + PROMPT). Reviewers: `egm-inventive-catalyst` (REVIEW), `egm-zoom-out`.

## A. Inventive Catalyst (REVIEW)

Có false compromise: 5 Major, 2 Nit. Không phải false compromise: §4.6 gạch 2 (xem trước ngày D khác lịch sử nếu dữ liệu đổi giữa hai lúc).

### 1. Major — Xem trước và hiệu lực vẫn tính khác nhau ở "Request bị hủy" (dòng Request nhóm)
- §4.1 bước 1–2; §4.6 gạch 3 ("phần của một người trong cam kết nhóm không tách được … — giữ").
- Lúc hiệu lực `BeneficiaryGoneClosing.cancelLine` gọi `grants.release(…, 'REQUEST_CANCELLED')` (`src/modules/requests/cancellation/beneficiary-gone-closing.service.ts:104-106`) ⟹ `shareToRelease(amounts.of(requestId, employeeId))` (`group-grant.service.ts:94-111`) — **có** tách phần một người. Xem trước chỉ cộng `heldByRequests(whole)`, `whole = wouldCancel.filter(item => !item.line)` (`beneficiary-gone-cancellation.service.ts:93-95`). Thêm `released` từ đường ghi ⟹ lịch sử có phần dòng nhóm, xem trước không ⟹ FB-20 lặp lại ở dữ liệu VD-1 → VD-7 không phủ. Nguyên tắc "một phép tính" chỉ áp `unusedRightMonths`, `cancelledRequests` vẫn hai đường.
- Đề xuất: hàm thuần "tiền sẽ trả khi hủy" cho từng mục (Request nguyên + dòng nhóm), preview và cancel cùng gọi; thêm VD dòng nhóm; bỏ câu "không tách được".

### 2. Major — Danh sách đối chiếu chuyển năm không thể "bằng" `carriedOverNextYear` (§4.2.2–4.2.3, VD-10, VD-16)
- `carriedOverOf` cộng theo Cost Center của phòng chịu chi vào 01/01 (`year-start-commitments.policy.ts:372-386, 395-406`); `keptOfRequests` theo Cost Center lúc duyệt (`year-start-carried-over.service.ts:14, 88-94`). Người đã điều chuyển (ca A của đợt này) ⟹ `totals.approved ≠ carriedOverNextYear`.
- `pendingCarriedOver` dùng `next_year_amount_minor` lúc định giá; sau duyệt, số chuyển năm tính theo luật lượt 01/01 (seat, phần từng người nhóm, cắt hợp đồng) ⟹ VD-10 chỉ đúng ca đơn giản.
- Đề xuất: một lần chạy thử trả dòng theo Request, mỗi dòng **một** Cost Center chốt (Owner chọn); tổng = cộng các dòng; khoản chờ tính cùng luật giả định đã duyệt, hoặc ghi rõ có thể lệch.

### 3. Major — Chặn gửi/ký ban hành khi còn khoản chờ (C-13, §4.8)
- (a) "Đang chờ" của `queryPending` gồm `AWAITING_SPEND_SUBMISSION` + `USES_RESERVE` (`budget-check.repo.ts:290-293`) = việc của **trưởng phòng** ⟹ Finance/Người duyệt chi không gỡ được.
- (b) Không điểm dừng: Request mới có phần năm Y chặn lại cả ký ban hành (VD-49).
- (c) Duyệt xong khoản chờ ⟹ vào `carriedOver`, phiên bản có thể dưới sàn, nhưng gửi/ban hành không kiểm lại sàn (`version.service.ts:81` chỉ `requireWithinAnnualCeiling`). C-2 và C-13 ngược chính sách cho cùng hiện tượng. NoteGhiAm.md:96 không được bảo đảm.
- Đề xuất: sàn xấu nhất `base + reserve ≥ carriedOver + pendingCarriedOver` ở gửi và ký; kiểm lại sàn `carriedOver` ở gửi/ký (như trần năm lúc duyệt, `version-decision-judge.service.ts:35,56-57`). Hoặc chốt danh sách chờ tại mốc gửi + loại nhánh `AWAITING_SPEND_SUBMISSION`. Cần Owner đổi D12-22/D12-23.

### 4. Major — Sàn chuyển năm cứng + trần năm cứng + trần khóa sau hạn nộp ⟹ có thể bế tắc
- Sửa phiên bản chặn khi < `carriedOver`; gửi/duyệt chặn khi vượt trần (`version.service.ts:81`, `version-decision-judge.service.ts:80`); sau hạn nộp trần khóa (`budget-cycles.controller.ts:154`). Σ `carriedOver` > trần ⟹ bế tắc. Không VD.
- Đề xuất: khi duyệt Request có phần năm sau, kiểm/cảnh báo chỗ trống dưới trần năm sau; lối thoát sửa trần sau hạn chỉ khi thiếu do chuyển năm (lý do + audit); thêm VD.

### 5. Major — "Mặc định tới hết năm tài chính" mâu thuẫn cách tính hạn bằng số tháng
- Luật hạn: "A right is not cut at the end of the calendar year: its last day is the day before the same day `months` later" (`src/core/term-limit.ts:4-7, 19-20`, `QĐ-104a`). VD-19: 15/06 + 7 tháng ⟹ hết **14/01** năm sau, `next_year_amount_minor` = 0 ⟹ seat-tháng tháng 1 năm sau trừ phòng không có khoản giữ (`calendarMonthsIn`, `term-limit.ts:239-251`); Request tiếp tục bắt đầu 15/01 lệch năm tài chính mãi.
- Migration §4.3 bước 4: `expected_end_date = 31/12` nhưng `term_months = 13 − tháng(granted_on)` ⟹ VD-27 (10/10, 3 tháng ⟹ luật hạn 09/01) — một quyền hai ngày kết thúc.
- Đề xuất: biểu diễn mặc định bằng **ngày kết thúc 31/12**, cắt hạn cuối năm tài chính như R-38 cắt ngày hết hợp đồng (`termRunOf`, `cutAt`, `term-limit.ts:191-205`); cần Owner sửa `QĐ-104a`.

### 6. Nit — SPEC lệch D12-3b về tiền
- D12-3b: "tính lại tổng tiền theo số tháng đó"; SPEC §4.3 bước 4: "**Không** đụng cam kết năm nay đã giữ", §3 C: Request không hạn "chỉ giữ 1 tháng năm nay" ⟹ sau migration Request N tháng, cam kết 1 tháng. Chưa kiểm đường định giá (`monthsBeginningIn` với `end = null`, `term-limit.ts:224-232`). Đề xuất ghi rõ theo D12-3b hay lệch có lý do; VD-27 kiểm "tiền Request = cam kết năm nay".

### 7. Nit — BM-10 bắt nhập một con số ở hai nơi
- Đã đọc `formTotal` mà vẫn bắt gõ số đề nghị rồi chặn khi lệch (NoteGhiAm.md:69, 75). Đề xuất cho trống `amount` ⟹ lấy `formTotal`; lệch chữ D12-4, cần Owner.

## B. Zoom Out

Kết luận reviewer: **chưa nên giao Neon**; 1 Blocker, 9 Major. Đủ ngữ cảnh; phạm vi vừa; A và E đúng gốc, tối giản.

### Blocker
1. **Request nhóm: xem trước và lịch sử chắc chắn lệch, §4.6 lại "chấp nhận"** — `cancelLine` trả phần người đó qua `grants.release(…, 'REQUEST_CANCELLED')` (`beneficiary-gone-closing.service.ts:104-106`, `group-grant.service.ts:94-106` `shareToRelease`); xem trước chỉ tính Request nguyên (`beneficiary-gone-cancellation.service.ts:93-95`) ⟹ trái D12-1. Sửa: xem trước đọc `amounts.of` + `shareToRelease` chỉ đọc; `GroupGrantService.release` trả số tiền vào `released`; bỏ gạch §4.6; thêm VD dòng nhóm. (Trùng Catalyst #1.)

### Major
2. **Danh sách đối chiếu không chắc = `carriedOverNextYear`; ba cách gán Cost Center**: `carriedOverOf` theo phòng chịu chi 01/01 (`year-start-commitments-batch.service.ts:288`); `keptOfRequests` theo Cost Center lúc duyệt (`year-start-carried-over.service.ts:14, 86`); khoản chờ theo `latest.cost_center_id` (`budget-check.repo.ts:271`). Người chuyển phòng làm VD-16 sai. Một nguồn theo Request (requestId, Cost Center lượt 01/01 ghi, nhóm APPROVED/PENDING, số tiền) suy ra cả 4 thứ. SPEC để coder chọn "`CarriedOverContribution` (hoặc một điểm mới cùng kiểu)" — repo đã có `PendingSpendContributions` (`budgets.extension-points.ts:14-49`, `pending-spend.listener.ts`) ⟹ phải chốt, không để coder chọn (trái DECISIONS §3). (Trùng Catalyst #2.)
3. **FB-06 chưa giải thích "62 − 3 ≠ 55"** (NoteGhiAm dòng 96): nếu 55 triệu ≈ khoản chờ thì màn phiên bản đã hiện khoản chờ, nhưng `carriedOverNextYear` không gồm Request chờ; DTO budget-view không có trường năm sau ⟹ "62 triệu trên màn ngân sách 2026" là trường nào chưa rõ. TONG-HOP-VIEC dòng 61 dặn kiểm 55.036.000 trên VPS trước SPEC — chưa làm. Cần: mỗi màn hội đồng thấy dùng trường API nào, câu giải thích, VD tái hiện. *(chưa kiểm chứng)*
4. **Cổng FB-07 cho gửi/ban hành phiên bản thấp hơn số chuyển năm** (C-2, C-13, §4.8, VD-48) — trái D12-2. Thêm kiểm `base + reserve < carriedOver` ở gửi/ký. Phiên bản điều chỉnh (`version-adjustment-creation.service.ts:49-50`) chưa nói có chịu `BELOW_CARRIED_OVER`. (Trùng Catalyst #3.)
5. **BM-10 chưa định nghĩa "tệp BM-10"**: 1–10 tệp; VD-37 `.xlsx` thiếu cột = `FORM_INVALID`; VD-35/36 `MISSING`/`DUPLICATE` ⟹ bảng tính minh chứng khác bị chặn oan; Thầy 1 muốn giữ sheet chi tiết, đọc sheet tổng hợp (NoteGhiAm 75). Đề xuất nhận diện bằng dấu hiệu mẫu (tên sheet/khóa trong `BUDGET_PROPOSAL_TEMPLATE`); nói rõ sheet nào.
6. **BM-10 quá nhiều mã lỗi, mâu thuẫn "gom hết lỗi trả một lần"**: một 422 chỉ một `code`. Gộp `LINE_MISMATCH`/`TOTAL_ROW_MISMATCH`/`TOTAL_MISMATCH` thành `BUDGET.PROPOSAL_FORM_INVALID` + `details.problems[]` (cùng hình `form-check`).
7. **BM-10 không nhắc chốt an toàn có sẵn**: zip bomb/mã hóa/ZIP64 ở `employee-import-xlsx.service.ts` (`MAX_UNCOMPRESSED_ZIP_BYTES` dòng 8, `assertZipUncompressedSize` dòng 119). PLAN T6 "tái dùng thư viện đọc của `data-import`" mơ hồ; `budgets` import `data-import` có thể phạm `arch:check`. Dời chốt sang `core`/`infrastructure`.
8. **A: "một phép tính" nằm ở hai module, PLAN T4 chỉ liệt kê tệp `requests`**: `afterTransferEffective` đọc cam kết qua `budgets.lockSeatCommitments` (có khóa); giới hạn "không trả quá số còn giữ" ở `budgets.releaseForRequest` → `commitments.release` (`seat-release.service.ts:286, 300`; `budgets.api.ts:82-93`). Cần hàm đọc không khóa + giới hạn thuần phía `budgets`. `currentYear` theo ngày gọi (`seat-release.service.ts:285`) ⟹ xem trước cuối 12 cho hiệu lực đầu 1 khác năm.
9. **C: mặc định số tháng bỏ qua người có hạn hợp đồng (INV-07)**: hiện `TERM_REQUIRED` (`term-limit.ts:66-69`); SPEC tự điền `13 − tháng` có thể vượt ngày hết hợp đồng. Cần chốt.
10. **C: migration đổi số tháng nhưng giữ cam kết, mâu thuẫn D12-3b** (`pricing.policy.ts:229-233` không hiển nhiên ra 1 tháng với `endDate` null) ⟹ ~50 Request lệch màn chi phí và màn ngân sách. (Trùng Catalyst #6.)
11. **F (FB-19): không có Hiện trạng chứng minh "1 so với 2"**: TONG-HOP-VIEC nghi màn thành viên phòng (`department-member-query.service.ts:59`); D12-21 chọn hàng việc IT, mặc định liệt kê cả `DONE` (`grant-queue.dto.ts:19`). `OpenRequestImpact` dùng chung với nghỉ việc (`departure-impact.service.ts:48-49`) — `grantStage` có lan sang không?

### Nit
- C-7/VD-6: ca demo `484936e9…` sẽ hiện "—" ở 2/3 dòng ⟹ phụ thuộc seed Đ7.
- E: `src/modules/budgets/README.md:226` còn 25 %; nếu VPS đã có giá trị đặt thì đổi mặc định không tác dụng *(chưa kiểm)*; FE có viết cứng 30 %?
- C-10 cảnh báo seat vượt số người phòng: không ai yêu cầu, cần cách đọc số người mới — YAGNI (Owner đã chốt).
- FB-07 có thể kẹt sát 31/12; sau 01/01 có thể đếm trùng: `queryPending` dồn năm trước vào năm hiện tại `GREATEST(y.year, cur.year)` (`budget-check.repo.ts:272`) trong khi `pendingCarryOf` cộng `next_year_amount_minor`.
- Thứ tự mục 4.5 → 4.7 → 4.8 → 4.6; đầu SPEC ghi `cd7b42952`.

### Phần đạt
A (gom `moneyBack` 3 dòng), C (bỏ lâu dài, mặc định tới hết năm), E (một mặc định) đúng góp ý, không tối ưu sớm.
