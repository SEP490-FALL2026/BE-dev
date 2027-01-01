# Soát đủ việc Đợt 6 (Opus, 31/12/2026)

**Kết luận:** 291 dòng gốc: 241 đủ, 33 đang sửa hoặc đã có chỗ, **1 sót**, **4 khác điều đã duyệt** (hai việc, mỗi việc nằm ở hai dòng), 12 chưa kiểm được. Không việc nào trong năm dòng này làm sai tiền, sai quyền hay chặn việc gộp Đợt 6. Cả ba việc cần Owner chọn, xem mục 4.

- **SÓT:** Finance tráo mã hai dòng cùng số tiền trong tệp ngân sách, hệ thống không cảnh báo (nợ 104).
- **KHÁC:** tệp _dữ liệu của tôi_ thiếu số liệu dùng do hãng báo (nợ 45).
- **KHÁC, nhẹ:** người nghỉ dài bị ghi nghỉ việc có bàn giao, đề nghị thu hồi chưa đóng ngay (nợ 57).

**Cách đọc bảng.** _Dòng_ có chữ `T` là dòng _Thiết kế_ (ví dụ `G-T3`), chữ số là dòng nợ. Bản mã: `d6` = `origin/int/d6`, `h2` = `fix/d6-h2-r2`, `ai` = `8512a0ac9`, `e2` = nhánh E2, `tool` = 1.5.18. _ĐANG SỬA_ gồm cả việc đã có người và chỗ nhận (FE, nhóm, Đợt 7, 8). Không chạy test.

## 1. Từng dòng danh sách gốc

### Phần 1.1 — mười một điểm thiết kế

| Số | Dòng | Việc | SPEC | Bằng chứng mã | Kết luận |
| --- | --- | --- | --- | --- | --- |
| 1 | P1-1 | Lan được duyệt 3 tháng từ tháng 11, tới **05/01** IT mới cấp. Quyền chạy tháng 1, 2, 3 nhưng… | F14 | d6 `settled-next-year.policy.ts`; seat chưa cấp giữ đủ số tháng đã duyệt, không kiểm lại ngân sách; danh sách chuyển năm ở `carried-over.service.ts:79`. Bảo R2 việc 1 sửa nốt dòng hiện thừa | ĐANG SỬA (Bảo) |
| 2 | P1-2 | Phòng mới chưa có mã chi phí nên không thể có ngân sách | F5 | như F-T8 | ĐỦ |
| 3 | P1-3 | Lan làm ngày cuối 05/12, IT thu hồi luôn hôm đó | G1b | như G-T2 | ĐỦ |
| 4 | P1-4 | IT đã thu Figma của Lan, rồi hồ sơ nghỉ bị hủy vì Lan ở lại | G1c | như G-T3: không có mã cấp lại quyền đã thu | ĐỦ |
| 5 | P1-5 | Lan đang bị thu hồi thì thuê bao tự sang kỳ mới, sau đó lý do thu hồi bị rút | G §3.1 (7) | như G-T10 | ĐỦ |
| 6 | P1-6 | Lô khóa nhận miễn phí, giá 0 | H1 | như H-T2 | ĐỦ |
| 7 | P1-7 | Công ty có hai workspace Figma: _Thiết kế_ và _Sản phẩm_ | I1 | như I-T1 | ĐỦ |
| 8 | P1-8 | IT Quân nhập báo cáo hãng, trong đó có một tài khoản chưa biết của ai | I7 | như I-T13 | ĐỦ |
| 9 | P1-9 | Nhân viên tải tệp dữ liệu của mình | J1 | `personal-data.service.ts`: `PERSONAL_DATA_EXPORT_LIMIT = 5`, cửa sổ 24 giờ | ĐỦ |
| 10 | P1-10 | IT Quân đang xử lý phiếu báo lỗi của Lan thì Lan chuyển phòng | J4 | như J-T5 | ĐỦ |
| 11 | P1-11 | Hóa đơn ghi _Figma, Inc._ nhưng thuê bao là Canva | H2 | như H-T3; IT không gửi được tên hay cờ (thân `strictObject` không có ô đó) | ĐANG SỬA (điều phối gộp) |

### Phần 1.2 — năm dòng nợ chưa ai nhận

| Số | Dòng | Việc | SPEC | Bằng chứng mã | Kết luận |
| --- | --- | --- | --- | --- | --- |
| 12 | P1-31 | Tool lưu email tài khoản AI của Lan trên máy Lan ở dạng đọc được, chưa mã hóa | T1, T2 | tool `runtime_acl.py` (chỉ còn người dùng, SYSTEM, Administrators), gọi ở `desktop.py:235`, `desktop_worker.py:881,1074`, `__main__.py:127`; `local_seal.py` dùng DPAPI, gọi ở đủ năm nơi lưu email | ĐỦ |
| 13 | P1-37 | Lan bỏ chọn Claude nhưng số liệu Claude cũ vẫn nằm trên máy; còn một phần cũ không dùng… | T3, T4 | tool `tool_data.py` xóa theo công cụ bỏ chọn, gọi ở `desktop.py`, `desktop_worker.py:902,1185`, `__main__.py:617`; không còn tệp `claude_enterprise.py` | ĐỦ |
| 14 | P1-30 | Tool lưu từng lần gọi AI kèm giờ chính xác, thay vì gộp theo ngày | không | để sau, nay bỏ hẳn, đã báo Owner (`D30-25`) | ĐỦ |
| 15 | P1-34 | Bảng trên máy còn hiện tên gói và tổng token cả đời | không | bỏ (`D25-38`); `report_html.py:636` vẫn hiện tổng trọn đời, đúng ý _bỏ, không làm_ | ĐỦ |
| 16 | P1-BUG-08 | Trưởng phòng xem được ngân sách phòng mình theo **từng năm** nhập vào, nhưng không có danh… | J5, D25-43 | không thêm API; `department-cycles.controller.ts:24` (`GET /departments/{id}/budget-cycles`) trả các năm. FE có dòng việc ở `FE-HANDOFF.md` | ĐỦ |

### Nhóm G — dòng _Thiết kế_

| Số | Dòng | Việc | SPEC | Bằng chứng mã | Kết luận |
| --- | --- | --- | --- | --- | --- |
| 17 | G-T1 | Khóa tài khoản, thu hồi ngay trong ngày cuối; 06/12 mới chặn đăng nhập | G §1 G1 | d6 `offboarding.policy.ts:293` cho thu hồi khi hôm nay ≥ ngày làm việc cuối; gọi ở `offboarding-revocation.service.ts:63` và `offboarding-left.service.ts` (`recordAccountLock`); chặn đăng nhập vẫn theo `isBlocked` | ĐỦ |
| 18 | G-T2 | Hộp thư chỉ khóa từ 06/12 | G1b | d6 `departure-closure.policy.ts:52` đòi `blocked`; `mailbox-lock.service.ts` xét cả ghi tay lẫn hệ thống ghi | ĐỦ |
| 19 | G-T3 | Hủy hồ sơ nghỉ trong ngày cuối: việc chưa làm tự hủy, việc đang làm báo IT đóng tay, đã thu… | G1c | d6 `offboarding-cancel-takeback.service.ts:52` rút lý do không phụ thuộc mốc chặn; `:112` báo IT mở lại tài khoản | ĐỦ |
| 20 | G-T4 | Đã bắt đầu thu hồi thì không dời ngày cuối (D24-39) | G1d | d6 `offboarding.policy.ts:217` trả `REVOCATION_STARTED`; số đọc trong giao dịch ở `offboarding-change-judge.service.ts` | ĐỦ |
| 21 | G-T5 | Thu hồi tất cả: một chuỗi gia hạn = một seat, một việc; K1 chạy nốt thì bỏ qua | G2 | d6 `offboarding.policy.ts:385` chỉ chọn quyền còn mở; `offboarding-revocation.service.ts` (`rightsOf`) quy quyền gốc về quyền mang sang | ĐỦ |
| 22 | G-T6 | Thu hồi sau khi ghi gia hạn sớm: quyền hết 05/12, quyền kỳ mới hủy, trả cả phần năm sau | G3 | d6 `revocation-ending.service.ts:138` hủy quyền chưa bắt đầu, mở lại rồi kết thúc quyền đang chạy; `revocation-completion.service.ts` phát `AFTER_WORK` với `endedOn` mới | ĐỦ |
| 23 | G-T7 | Gia hạn ghi trễ: quyền kỳ mới từ ngày cấp thật | G §2 | d6 `assignment-carry.repo.ts:28` lấy ngày muộn nhất của đầu kỳ, bắt đầu, cấp thật; hàm TypeScript cùng luật ở `assignment.policy.ts:87` | ĐỦ |
| 24 | G-T8 | Tự gia hạn: vẫn 5 seat, 4 người sang, seat Lan trống, IT được báo | G §3.1 | d6 `subscription-renewal-auto.service.ts:195` cho để lại quyền đang thu hồi; `:364` gửi số quyền; câu báo ở `notification-texts-subscription.types.ts:156` | ĐỦ |
| 25 | G-T9 | Việc thu hồi vẫn phải làm, hồ sơ nghỉ vẫn chưa xong | G §3.1 (5)(6) | d6 `revocation-ending.policy.ts` (`ENDED_ALREADY`, bốn điều kiện); hồ sơ đếm theo `countPersonalSeatsWithoutCompletedTaskOf` | ĐỦ |
| 26 | G-T10 | Lý do thu hồi bị rút: quyền không tự sống lại | G §3.1 (7) | d6 `endUncarriedOn` (`assignment-carry.repo.ts:54`) đặt ngày hết; rút lý do chỉ đổi tác vụ, không có mã mở lại quyền | ĐỦ |
| 27 | G-T11 | Ghost seat: hạn hồ sơ hoặc 5 ngày làm việc; mỗi việc một nơi nhắc | G4 | d6 `decision-reclaim.service.ts:69`, gọi ở `board-reclaim.service.ts:65`; nhường nhắc ở `revocation-overdue-people.service.ts:28`, `DepartureReminderListener` khai ở `personnel.module.ts:237` | ĐỦ |
| 28 | G-T12 | Khóa chéo: tự làm lại một lần, có test không ghi/gửi trùng | G §3.2 | d6 `retry-once-on-deadlock.ts`; bọc ở 8 lệnh của bảng SPEC (đã đối chiếu từng nơi gọi) | ĐỦ |

### Nhóm G — _Từng dòng nợ_

| Số | Dòng | Việc | SPEC | Bằng chứng mã | Kết luận |
| --- | --- | --- | --- | --- | --- |
| 29 | G-123 | Lan làm ngày cuối 05/12, hạn thu hồi cũng là 05/12, nhưng tới 06/12 IT mới bấm được | G1 | như G-T1, G-T2, G-T3 | ĐỦ |
| 30 | G-158 | Một người có quyền đã có sẵn ngày kết thúc (vd. IT vừa ghi gia hạn sớm). IT bấm "Thu hồi tất… | G2 | như G-T5 | ĐỦ |
| 31 | G-154 | IT đã ghi gia hạn sớm rồi mới thu hồi người đó: quyền tháng này vẫn sống tới hết kỳ, phòng… | G3 | như G-T6; trả tiền ở `seat-release.service.ts` (`afterRevocation`) | ĐỦ |
| 32 | G-148 | Gia hạn ghi trễ: người được cấp muộn bị tính tiền từ đầu kỳ thay vì từ ngày cấp | G §2 | như G-T7 | ĐỦ |
| 33 | G-149 | Gia hạn ghi trễ: quyền mở sau ngày đầu kỳ mới có thể nằm lại ở kỳ cũ | G §2 | `assignment.policy.ts:99` mang cả quyền mở từ sau ngày đầu kỳ | ĐỦ |
| 34 | G-155 | Hai thuê bao trùng gói cùng hết hạn, ghi gia hạn trễ cái thứ hai thì lỗi | G §2 #155 | d6 `subscription-period-lines.service.ts:187` hỏi trước khi chèn; `renewal-outcome.service.ts:351` trả `PLAN_ALREADY_SERVED` | ĐỦ |
| 35 | G-156 | Thuê bao năm có gói 0 seat, quá hạn vẫn hủy được dù còn Request mở | SPEC-D6 C3 | xem C-T10; ca Request thật có ở `emergency-seat-cancel.integration-spec.ts:122`. Ca hủy trễ nhiều dòng còn thiếu test, đã giao Bảo R2 việc 3 | ĐỦ |
| 36 | G-99 | Người đã nghỉ vẫn giữ seat. IT mở thu hồi từ bảng ghost seat thì việc đó không có hạn | G4 | như G-T11 | ĐỦ |
| 37 | G-128 | Quyền theo vai đang chờ thu hồi làm cả thuê bao không tự gia hạn | G §3.1, §3.3 | như G-T8; gom lỗi theo mã ở `role-right-end.service.ts:85` | ĐỦ |
| 38 | G-101 | Hai IT mở thu hồi cùng một seat đúng cùng lúc: một người bị báo lỗi | G §3.2 | `offboarding-revocation.service.ts:116`, `transfer-revocation.service.ts:76,105`, `board-reclaim.service.ts:49` | ĐỦ |
| 39 | G-135 | Cùng loại với dòng 101, ở một bước khác | G §3.2 | như G-101, `revocation-completion.service.ts:63`, `provisioning-tasks.service.ts:178` | ĐỦ |
| 40 | G-150 | Bàn giao IT Admin đúng lúc người khác cấp quyền: một bên bị báo lỗi | G §3.2 | `it-handover.service.ts:109`, `provisioning-grant.service.ts:52` | ĐỦ |
| 41 | G-143 | Nghi ngờ thứ tự khóa dữ liệu ở phần cam kết chưa đúng | G §3.3 | test hai chiều `commitment-month-repo.integration-spec.ts:56`; thứ tự khóa sửa ở `database-business.md:135,148` | ĐỦ |
| 42 | G-153 | Kiểm số seat trước ngày mở sổ chưa chặt | G §3.3 | migration `20261231011100` dòng 86–88 thêm mốc mở sổ vào các ngày được đếm | ĐỦ |

### Nhóm F — dòng _Thiết kế_

| Số | Dòng | Việc | SPEC | Bằng chứng mã | Kết luận |
| --- | --- | --- | --- | --- | --- |
| 43 | F-T1 | Tính lại tháng cũ: phòng và kho cùng giá đúng tháng | F1 | d6 `seat-month-subscription.service.ts:146` lấy giá đúng tháng, cùng hàm `lineMonthPrice` với dòng kho | ĐỦ |
| 44 | F-T2 | Ngày không thuộc phòng: kho chịu, dòng Chưa phân bổ, chỉ tháng đã chốt | F2 | d6 `shared-pool-line-facts.service.ts:277` tính theo từng quyền, chỉ thuê bao đã có lượt chốt tháng; cộng vào kho ở `shared-pool-line.policy.ts` | ĐỦ |
| 45 | F-T3 | Chuyển kho sang phòng: trừ phần kho chịu của tháng đang chạy | F12 | d6 `budget-adjustment-judge.service.ts:83` trừ ước tính tháng đang chạy; `running-month-pool-estimate.service.ts` gồm cả dòng chưa ai giữ | ĐỦ |
| 46 | F-T4 | Cấp trễ vắt năm: dồn sang năm sau, không vượt số duyệt | F14 | d6 `settled-next-year.policy.ts` `max(0, min(T − N, S))`; ghi `year_start_seat_holds` | ĐỦ |
| 47 | F-T5 | Cấp 05/01: tự tăng phần giữ dù thiếu ngân sách, Finance thấy ở danh sách chuyển năm | F14 | d6 `settled-next-year.service.ts` seat chưa cấp thì N = 0, không kiểm lại ngân sách; danh sách ở `carried-over.service.ts:79`. Danh sách còn hiện người đã thôi được giữ: Bảo R2 việc 1 | ĐANG SỬA (Bảo) |
| 48 | F-T6 | Thuê bao năm gia hạn trễ: nhắc đúng khoản đầu kỳ | F3 | d6 `purchase-invoice-missing-periods.policy.ts:87` tính từ ngày đầu kỳ; `subscription.repo.ts:522` không bỏ kỳ đã có kỳ kế | ĐỦ |
| 49 | F-T7 | Bộ lọc trả được | F4 | d6 `commitment.service.ts:471` loại Request chưa kết thúc trước khi phân trang | ĐỦ |
| 50 | F-T8 | Phòng chưa có mã: bỏ qua khi xét | F5 | d6 `cycle.policy.ts:13` bỏ qua phòng không có mã | ĐỦ |
| 51 | F-T9 | Seat theo vai: khoản riêng, kho chịu | F6 | d6 `baseline.service.ts:191,201`; tháng chốt bỏ quyền theo vai ở `seat-month-seat-facts.service.ts` | ĐỦ |
| 52 | F-T10 | Dự báo cuối năm của kho cộng seat theo vai | F7 | d6 `role-right-forecast.service.ts`, trả ở `budget-table-view.service.ts:175` thành trường riêng `roleRightForecast` (kho vốn không có con số dự báo để cộng vào) | ĐỦ |
| 53 | F-T11 | Rà soát quý hiện riêng theo vai và chưa phân bổ | F8 | d6 `budget-review-pool-watch.service.ts:59,60`; ba cột ở migration `20261231013000`; kỳ cũ để trống | ĐỦ |
| 54 | F-T12 | Thu hồi 02/01 trước hay sau lượt đầu năm cùng số | F9 | d6 `year-start-catch-up.listener.ts` trả bù cho cả bốn loại sau lượt đầu năm; phát ở `year-start-commitments.service.ts` | ĐỦ |
| 55 | F-T13 | Finance tự quyết lệnh chuyển: ghi đúng Finance | F10 | d6 `budget-adjustment-apply.service.ts:52` ghi `FINANCE`; dữ liệu cũ sửa theo audit ở migration `20261231013000` | ĐỦ |
| 56 | F-T14 | Không làm: hoàn tiền hãng, đổi mã chi phí giữa năm (giữ chặn) | F11, F13 | không có mã hoàn tiền (`invoice_allocations.kind = REFUND` không tồn tại), giữ chặn đổi mã | ĐỦ |

### Nhóm F — _Từng dòng nợ_

| Số | Dòng | Việc | SPEC | Bằng chứng mã | Kết luận |
| --- | --- | --- | --- | --- | --- |
| 57 | F-1 | Thuê bao trả theo năm, IT ghi gia hạn trễ: kỳ mới không được nhắc nộp hóa đơn đầu kỳ | F3 | như F-T6 | ĐỦ |
| 58 | F-5 | Figma tăng giá từ tháng 11. Tính lại tháng 10 thì phòng bị tính giá mới, kho tính giá cũ, cộng… | F1 | như F-T1 | ĐỦ |
| 59 | F-10 | Finance tự quyết lệnh Chuyển ngân sách nhưng hệ thống lưu là "Người duyệt chi quyết" | F10 | như F-T13 | ĐỦ |
| 60 | F-14 | Thuê bao thiếu ngày hoặc chu kỳ thì chênh lệch hóa đơn tính bằng cả hóa đơn | F §4, E §2 | 0 dòng trên máy chủ; CHECK `subscriptions_active_complete` đã chặn; bản gọn và chặn `OTHER` ở e2 `20261231021000/migration.sql:616,622` | ĐANG SỬA (Bảo, E2) |
| 61 | F-15 | Người giữ seat có những ngày không thuộc phòng nào: tiền các ngày đó không phòng nào chịu, kho… | F2 | như F-T2 | ĐỦ |
| 62 | F-16 | Finance muốn trả lại tiền còn giữ phải bấm từng khoản mới biết trả được không | F4 | như F-T7 | ĐỦ |
| 63 | F-17 | Trưởng phòng muốn biết Request nào đang giữ tiền năm sau | F §4 | test trưởng phòng đọc phòng khác bị 403 ở `test/http/budgets/budget-carried-over.http-spec.ts:41` | ĐỦ |
| 64 | F-77 | Chuyển tiền từ kho sang phòng chỉ trừ các tháng đã qua, chưa trừ tháng đang chạy | F12 | như F-T3 | ĐỦ |
| 65 | F-78 | Một phòng chưa có mã chi phí thì kỳ ngân sách không bao giờ được coi là duyệt đủ | F5 | như F-T8 | ĐỦ |
| 66 | F-124 | Seat cấp theo vai (vd. cho Super Admin) bị tính vào phòng của người giữ khi lập ngân sách năm… | F6 | như F-T9 | ĐỦ |
| 67 | F-125 | Màn rà soát quý gộp chung tiền quyền theo vai, không hiện riêng | F8 | như F-T11 | ĐỦ |
| 68 | F-126 | Dự báo cuối năm chưa cộng tiền quyền theo vai của các tháng còn lại | F7 | như F-T10 | ĐỦ |
| 69 | F-132 | Request duyệt cho tháng 11, 12, 1 nhưng tới 10/12 mới cấp: quyền chạy sang tháng 2 mà năm sau… | F14 | như F-T4; danh sách còn sửa ở F-T5 | ĐANG SỬA (Bảo) |
| 70 | F-142 | Thu hồi ngày 01/01 trước khi lượt đầu năm chạy: vẫn giữ tiền cả năm cho người đã mất quyền | F9 | như F-T12 | ĐỦ |
| 71 | F-58 | Hãng hoàn tiền khi Request thất bại nhưng chưa có chỗ ghi | F11 | không làm, đúng điều đã chốt | ĐỦ |
| 72 | F-87 | Đổi mã chi phí giữa năm | F13 | không làm, đúng điều đã chốt | ĐỦ |

### Nhóm H — dòng _Thiết kế_

| Số | Dòng | Việc | SPEC | Bằng chứng mã | Kết luận |
| --- | --- | --- | --- | --- | --- |
| 73 | H-T1 | Lô khóa chưa có hóa đơn hiện ở màn thiếu hóa đơn cho IT và Finance | H1 | h2 `purchase-invoice-missing-periods-query.service.ts` (`overdueLotsOf`): Finance thấy hết, IT chỉ thấy lô mà tác vụ sẽ giao cho họ; dùng chung hàm tìm lô với lượt quét | ĐỦ |
| 74 | H-T2 | Lô giá 0 không nhắc, việc đang mở tự đóng | H1 | h2 `lotInvoiceStateOf` trả không nợ khi giá 0; `invoice-task.policy.ts:23` mở lại tác vụ khi sửa giá khác 0 | ĐỦ |
| 75 | H-T3 | Tên hãng khác: cảnh báo IT và Finance, không chặn, OpCo = OpenAI, IT không tắt được | H2 | h2 `purchase-invoice-submission.service.ts:178` gắn cờ ở xem trước, nộp, nộp lại; `purchase-invoice-seller-name.policy.ts` bỏ `opco`, `llc`; cờ lưu cùng hóa đơn nên IT không tắt được. Bản sửa nằm ở `fix/d6-h2-r2`, chờ gộp vào `int/d6` | ĐANG SỬA (điều phối gộp) |
| 76 | H-T4 | Gói K1 năm sót: không xin mới, danh mục tự ẩn, người đang dùng tiếp tục được | H3 | h2 `request-facts.service.ts:176` chặn Request mới, trừ tiếp tục dùng; `requestable-software.repo.ts:34` ẩn khỏi danh mục và khỏi số gói | ĐỦ |
| 77 | H-T5 | Chặn đổi kiểu cấp K1 năm khi còn người dùng | H3 | h2 `plan.service.ts:349` | ĐỦ |
| 78 | H-T6 | Đóng hồ sơ hóa đơn lệch đính kèm tới 3 tệp | H4 | h2 `invoice-discrepancy-closure.service.ts` gắn tệp trong cùng giao dịch, tối đa 3 ở `invoice-discrepancy.dto.ts:34` | ĐỦ |

### Nhóm H — _Từng dòng nợ_

| Số | Dòng | Việc | SPEC | Bằng chứng mã | Kết luận |
| --- | --- | --- | --- | --- | --- |
| 79 | H-2 | Lô khóa bản quyền chưa có hóa đơn: vẫn có việc nhắc IT nhưng màn "thiếu hóa đơn" không hiện | H1 | như H-T1, H-T2 | ĐỦ |
| 80 | H-4 | Tên hãng trên hóa đơn khác nhà cung cấp thì chưa cảnh báo | H2 | như H-T3 | ĐANG SỬA (điều phối gộp) |
| 81 | H-8 | Chặn xin mới gói mua riêng trả theo năm | H3 | như H-T4 | ĐỦ |
| 82 | H-9 | Đổi loại gói trả theo năm khi còn người dùng | H3 | như H-T5 | ĐỦ |
| 83 | H-88 | Đóng phiếu hóa đơn lệch không đính được tệp | H4 | như H-T6 | ĐỦ |
| 84 | H-12 | Đọc danh sách việc nộp hóa đơn chậm khi có hàng nghìn dòng | H5 | h2 `invoice-task-recipient.service.ts:98` đọc một lần cho cả danh sách; `subjectWhere` ở `invoice-task.repo.ts` còn tối đa ba nhánh | ĐỦ |
| 85 | H-13 | Đọc lịch sử giá chậm khi lịch sử rất dài | H5 | h2 `subscription-line.repo.ts` (`pricesOfMonth`) dùng `DISTINCT ON` | ĐỦ |
| 86 | H-19 | Hợp đồng nhân sự còn đúng một tháng: nhãn ghi thừa một tháng | H5 | h2 `request-cost-view.service.ts` (`termCutAtOf`) tính cùng hàm với xem trước | ĐỦ |

### Nhóm I — dòng _Thiết kế_

| Số | Dòng | Việc | SPEC | Bằng chứng mã | Kết luận |
| --- | --- | --- | --- | --- | --- |
| 87 | I-T1 | Từ hai workspace IT phải chọn, một thì tự chọn, chỉ K2 | I1 | d6 `shared-pool.service.ts:297` ném `WorkspaceChoiceRequiredError` khi có từ hai workspace; `K4` đi nhánh riêng trước đó | ĐỦ |
| 88 | I-T2 | Cấp theo Request cho người đã có seat cùng gói ở workspace khác: cảnh báo | I2 | d6 `provisioning-grant.service.ts` (`writeWithRetry`) hỏi `OtherWorkspaceSeatsService`, trả `SAME_PLAN_OTHER_WORKSPACE` | ĐỦ |
| 89 | I-T3 | Cấp theo vai vẫn chặn | I2 | xem I-24 | ĐỦ |
| 90 | I-T4 | Nhập danh sách: chọn workspace, chỉ xét người của workspace đó | I3 | d6 `import-workspace.policy.ts` bắt buộc chọn; `evidence-workspace.policy.ts:5` lọc theo workspace của seat, gọi ở `usage-rules-seat.service.ts:118` | ĐỦ |
| 91 | I-T5 | Người dùng K1 không bị danh sách kết luận | I3 (4) | `evidence-workspace.policy.ts:14`: seat `K1` có workspace trống nên tệp có workspace không khớp, `canConcludeAbsence` thành sai | ĐỦ |
| 92 | I-T6 | Tệp mới của Thiết kế không làm dữ liệu cũ của Sản phẩm thành còn mới | I3 (4)(7) | độ mới tính lại theo từng workspace (`vendorWithWindows`); lời nhắc theo workspace ở `usage-stale-notice.service.ts:33` | ĐỦ |
| 93 | I-T7 | Trần 50.000 lượt, 20 tỷ token; vượt thì loại riêng ngày | I4 | d6 `ai-usage-day.policy.ts:11,12,93` từ chối riêng ngày đó | ĐỦ |
| 94 | I-T8 | IT phụ trách xóa số liệu kèm lý do; không sửa số; không xóa của mình | I4 | d6 `usage-correction.service.ts`: kiểm số liệu của chính mình trước, rồi phạm vi, bắt buộc lý do, audit, báo người giữ máy; route `POST /devices/{id}/usage-corrections` | ĐỦ |
| 95 | I-T9 | Bản Tool mới (chịu được lý do từ chối lạ) phát hành trước | I4, SPEC-D6-T | tool `be_uploader.py:26,28` coi `VALUE_OUT_OF_RANGE` là ngày đã xong, không dừng cả lượt; Tool 1.5.18 đã gộp `main` của Tool (theo ghi chú điều phối). Phát EXE trước khi API lên máy chủ là việc 6 của handoff 48 | ĐỦ |
| 96 | I-T10 | Người giữ máy nghỉ việc: xóa sau 30 ngày (đã sang Đợt 5) | I5 | đã chuyển sang Đợt 5 (`D25-19`), không thuộc mã Đợt 6; thư mục `usage/collector-retention/` có trên `int/d6` | ĐỦ |
| 97 | I-T11 | KPI-1 tự tính (công thức nay theo D27-5) | I6 | d6 `kpi1.policy.ts` tính P ÷ (P + C + K); gọi ở `super-admin-dashboard.service.ts:77`, chỉ vai Super Admin. Công thức đã đổi theo `D27-5`, không còn 100 % | ĐỦ |
| 98 | I-T12 | Đề nghị thu hồi ghi rõ tiết kiệm từ kỳ sau | I7 #25 | d6 `potential-saving.policy.ts` trả ngày và loại mốc; FE `manager-ghost-saving.tsx` đã hiện _Có thể tiết kiệm từ {ngày}_ | ĐỦ |
| 99 | I-T13 | Người nhập tệp không tự gắn định danh của mình | I7 #38 | d6 `identity.service.ts:28,97,103` chặn cả gắn lẫn gỡ | ĐỦ |

### Nhóm I — _Từng dòng nợ_

| Số | Dòng | Việc | SPEC | Bằng chứng mã | Kết luận |
| --- | --- | --- | --- | --- | --- |
| 100 | I-20 | Công ty có hai workspace Figma. IT không chọn thì hệ thống tự lấy seat ở bất kỳ bên nào | I1 | như I-T1 | ĐỦ |
| 101 | I-21 | Hết seat thì hệ thống mua thêm vào gói tạo sớm nhất, có thể nhầm workspace | I1, D25-40 | như I-T1; chỗ trống khi mua thêm xét theo workspace ở `shared-pool.service.ts:475-496` | ĐỦ |
| 102 | I-24 | Một người giữ cùng gói ở hai workspace thì tiền có thể đếm hai lần | I2 | như I-T2; quyền theo vai bị chặn ở `role-right-grant.service.ts:84`, xét cùng gói ở mọi workspace | ĐỦ |
| 103 | I-22 | Nhập danh sách thành viên của workspace A thì người ở workspace B bị coi là vắng | I3 | như I-T4 → I-T6 | ĐỦ |
| 104 | I-157 | Tool gửi số sai quá lớn thì máy chủ giữ luôn số đó, chưa có trần và chưa xóa được | I4 | như I-T7, I-T8 | ĐỦ |
| 105 | I-43 | KPI-1 (tỷ lệ chi đi qua hệ thống) chưa tự tính | I6 | như I-T11 | ĐỦ |
| 106 | I-25 | Đề nghị thu hồi chưa ghi rõ "tiết kiệm từ kỳ sau" khi hãng không hoàn tiền giữa kỳ | I7 | như I-T12 | ĐỦ |
| 107 | I-38 | Người nhập tệp có thể tự gắn định danh cho chính mình | I7 | như I-T13 | ĐỦ |
| 108 | I-33 | Người giữ máy nghỉ việc: số liệu dùng của họ chưa tự xóa sau 30 ngày | I5 | như I-T10 | ĐỦ |

### Nhóm J — dòng _Thiết kế_

| Số | Dòng | Việc | SPEC | Bằng chứng mã | Kết luận |
| --- | --- | --- | --- | --- | --- |
| 109 | J-T1 | Tải dữ liệu của tôi, không có nhận xét người duyệt, 5 lần/ngày | J1 | d6 `personal-data-facts.service.ts` đủ hồ sơ, quyền, Request, máy; **số liệu dùng chỉ có phần Tool**, xem mục 4, việc 2 | **KHÁC ĐIỀU ĐÃ DUYỆT** |
| 110 | J-T2 | Tổng quan Người duyệt chi | J2 | d6 `spending-approver-dashboard.service.ts` đủ bốn số và ba mục dẫn | ĐỦ |
| 111 | J-T3 | Tệp minh chứng xóa sau 90 ngày kể từ lần đóng cuối | J3 | d6 `saas-issue-evidence-retention.service.ts` tính từ `closedAt`, phiếu _Trùng_ từ lúc đánh dấu; job khai ở `licensing.module.ts:370` | ĐỦ |
| 112 | J-T4 | Ghi nghỉ việc cho người nghỉ dài: đóng đề nghị thu hồi ngay | J4 #57 | d6 `leaver-recommendation.listener.ts` chỉ chạy khi hồ sơ sang _đã nghỉ_, không chạy lúc ghi hồ sơ; xem mục 4, việc 3 | **KHÁC ĐIỀU ĐÃ DUYỆT** |
| 113 | J-T5 | IT được giao đọc được phiếu, không ghi được | J4 #95 | d6 `saas-issue-evidence-read.listener.ts` cho người được giao đọc tệp; lệnh ghi vẫn qua `requireActing` | ĐỦ |
| 114 | J-T6 | Trưởng phòng sắp nhận tải trước tệp nháp | J4 #113 | d6 `budget-facts.service.ts` (`requireHeadOrFutureHeadOfAnyUnit`), chỉ dùng ở khai và hoàn tất tệp đề xuất; route nhận quyền trực tiếp `MANAGER` nên người chưa nhận phòng gọi được | ĐỦ |
| 115 | J-T7 | Phiếu xin sửa dữ liệu cá nhân: sau demo | J1 | không có mã, đúng điều đã chốt | ĐỦ |

### Nhóm J — _Từng dòng nợ_

| Số | Dòng | Việc | SPEC | Bằng chứng mã | Kết luận |
| --- | --- | --- | --- | --- | --- |
| 116 | J-45 | Nhân viên chưa tải được tệp dữ liệu của chính mình | J1 | như J-T1 | **KHÁC ĐIỀU ĐÃ DUYỆT** |
| 117 | J-49 | Màn tổng quan riêng cho Người duyệt chi | J2 | như J-T2 | ĐỦ |
| 118 | J-51 | Tệp minh chứng của phiếu báo lỗi chưa tự xóa sau 90 ngày | J3 | như J-T3 | ĐỦ |
| 119 | J-57 | Người đang nghỉ dài bị ghi nghỉ việc: đề nghị thu hồi đang tạm dừng đóng chậm tối đa một giờ | J4 | như J-T4 | **KHÁC ĐIỀU ĐÃ DUYỆT** |
| 120 | J-95 | IT được giao phiếu báo lỗi, rồi người báo chuyển phòng: IT bấm thông báo thì ra "không tìm… | J4 | như J-T5 | ĐỦ |
| 121 | J-113 | Người sắp làm trưởng phòng chưa tải trước được tệp nháp ngân sách | J4 | như J-T6 | ĐỦ |

### Nhóm K — dòng _Thiết kế_

| Số | Dòng | Việc | SPEC | Bằng chứng mã | Kết luận |
| --- | --- | --- | --- | --- | --- |
| 122 | K-T1 | Dòng đã gồm thuế, cột thuế suất không bị nhầm là tiền | K #11 | ai `invoice-span.policy.ts` (`totalLineIncludesTax`): tổng ghi _incl. GST_ thì không cộng thuế lần nữa; bậc thuế qua `mapTaxLines` | ĐỦ |
| 123 | K-T2 | Số trong ngoặc chỉ âm khi đúng dạng kế toán | K #117, INV-90 luật 5, D31-3 | ai `invoice-sign.policy.ts`, `invoice-money-role.policy.ts:34`. Luật nay là phải có chữ hoàn tiền (`D31-3`); bản R5 còn chờ phản biện độc lập và CI | ĐANG SỬA (điều phối) |
| 124 | K-T3 | Năm trong số hiệu văn bản không thành năm của Trần | K #119 | ai `ceiling-span.policy.ts` (`documentNumberSpans`) loại năm nằm trong số hiệu | ĐỦ |
| 125 | K-T4 | "Em dùng nốt Canva" không bị hiểu là phủ định | K #121 | ai `analysis-tool-assertion.policy.ts:15` (`maskFalseNegations`) xét chữ còn dấu | ĐỦ |
| 126 | K-T5 | Bộ chấm giảm ở ca nào thì dừng, báo | K 1.9 | việc chấm điểm, không phải mã. Báo cáo của điều phối ghi 93,7 %; tôi không chạy lại | CHƯA KIỂM ĐƯỢC |
| 127 | K-T6 | AI Phân tích v5 là gói riêng | ai-phan-tich-v5 | gói riêng, đúng như đã ghi; phần chặn chèn lệnh đã có trên `feat/ai-90`, phần đo chưa làm | ĐANG SỬA (điều phối) |

### Nhóm K — _Từng dòng nợ_

| Số | Dòng | Việc | SPEC | Bằng chứng mã | Kết luận |
| --- | --- | --- | --- | --- | --- |
| 128 | K-11 | AI đọc chưa tốt vài dạng hóa đơn: dòng "đã gồm thuế", cột "pcs." | K #11 | như K-T1; cột `pcs` ở `repair/invoice-row.policy.ts:66`; mẫu trống ra `emptyInvoice()`, không ném lỗi | ĐỦ |
| 129 | K-109 | Đọc văn bản giao Trần: hai lỗi nặng đã sửa, còn vài câu lỗi và test | K #109 | ai `ceiling-document-reading.service.ts:60` kiểm kỳ trước hạn mức; `errorCodeOfSaved:30`; `ceiling-document.controller.ts:29` có `details.year`; câu 429 ở `ai-assist.messages.ts:12` | ĐỦ |
| 130 | K-117 | AI hiểu nhầm số trong ngoặc hoặc dòng kẻ là số âm | K #117 | ai `invoice-number.policy.ts` (`withoutDashCells`) bỏ dòng kẻ và ô một gạch; phần ngoặc như K-T2 | ĐANG SỬA (điều phối) |
| 131 | K-119 | Năm trong số hiệu văn bản (`05/2027/QĐ`) có thể bị lấy làm năm của Trần | K #119 | như K-T3 | ĐỦ |
| 132 | K-120 | Hai lượt dọn nền của AI chạy chung, một bên lỗi kéo theo bên kia | K #120 | ai `analysis-invocation.service.ts:134` hai giao dịch riêng, ném lại lỗi đầu | ĐỦ |
| 133 | K-121 | "Em dùng nốt Canva" bị hiểu nhầm nên AI để trống | K #121 | như K-T4 | ĐỦ |
| 134 | K-122 | Số hóa đơn có dấu cách (`INV 001`) bị bắt kiểm lại | K #122, D30-2 | ai `invoice-description-evidence.policy.ts:116`; `verifyInvoiceNumber` chỉ _đã xác minh_ khi đứng sau nhãn số hóa đơn | ĐỦ |
| 135 | K-152 | Hóa đơn rất dài toàn số làm máy chủ chậm 2–4 giây | K #152 | ai `invoice-number.policy.ts` (`numberIndexOf`) quét một lần; thời gian dưới 0,2 giây tôi không đo | ĐỦ |

### Nhóm L — dòng _Thiết kế_

| Số | Dòng | Việc | SPEC | Bằng chứng mã | Kết luận |
| --- | --- | --- | --- | --- | --- |
| 136 | L-T1 | Sửa 42 chỗ ghi cứng ngày 12/2026 trước 01/01/2027 | L #141 | `dev` `d91cbb7f5` (#349) đã có bản sửa trước 01/01; `ci.yml:338` chạy riêng các suite phải ở năm 2026 | ĐỦ |
| 137 | L-T2 | Dữ liệu mẫu: ChatGPT Plus, hai phòng có thực chi, CEO không phòng, ChatGPT Business hai gói | L1, D27-26 | d6 `organization.ts:66` CEO không phòng; `catalog.ts:79-82` hai gói ChatGPT Business; hai ca `L #83` ở `seed.integration-spec.ts:277,301` | ĐỦ |
| 138 | L-T3 | Bổ sung test thiếu, lỗi nhỏ như tên rỗng 500 | L2, L3 | xem các dòng L dưới; tên rỗng ra 422 ở `department-software.dto.ts` | ĐỦ |

### Nhóm L — _Từng dòng nợ_

| Số | Dòng | Việc | SPEC | Bằng chứng mã | Kết luận |
| --- | --- | --- | --- | --- | --- |
| 139 | L-141 | Một số test ghi cứng ngày tháng 12/2026 | L #141 | như L-T1 | ĐỦ |
| 140 | L-83 | Lần kiểm 06/12, thực chi của cả bốn phòng là 0 đồng. Cần kiểm lại trước khi sửa | L #83 | như L-T2: ChatGPT Plus, hai phòng có chi, Canva năm, một `K5` | ĐỦ |
| 141 | L-107 | CEO đang thuộc phòng Tài chính, trái luật bạn đã chốt. CEO giữ 3 seat, một seat đang dùng để… | L #107 | `organization.ts:66` phòng của `NV-CEO` là `null` | ĐỦ |
| 142 | L-92 | Giá và tên gói ChatGPT Business trong dữ liệu mẫu khác trang của hãng | L #92 | `catalog.ts:79-82,150`: Standard 649.000, Premium 2.595.000 | ĐỦ |
| 143 | L-97 | Đặt email thật cho Finance (để nhận mã ký) thì lệnh cài dữ liệu mẫu báo lỗi, thiếu vài đề nghị… | Đợt 5 | ca Debt 97 ở `baseline.steps.spec.ts`; tệp dữ liệu dùng email công ty, không dùng email đăng nhập đã đổi | ĐỦ |
| 144 | L-98 | Dữ liệu mẫu xếp mọi người vào phòng từ đúng ngày cài, nên hôm đó không ghi được điều chuyển có… | L #98 | `local-demo-placement.api.ts:28` dời kỳ đầu về ngày vào làm | ĐỦ |
| 145 | L-102 | Cài dữ liệu mẫu đầu năm thì thiếu kỳ hóa đơn GitHub | L #102 | `catalog.ts:144,149` GitHub, Jira bắt đầu ba tháng trước. Nạp trọn ở năm 2027 còn thuộc 7A chặng 1 | ĐỦ |
| 146 | L-104 | Gộp nhiều lỗi nhỏ ở phần tệp ngân sách | D2, L3 (chỉ bảy ý) | xem mục 4, việc 1 | **SÓT** |
| 147 | L-110 | Nhập tên phần mềm toàn ký tự lạ thì lỗi 500 | L3 | d6 `department-software.dto.ts`: chuẩn hóa, dài quá hoặc rỗng ra lỗi nhập liệu | ĐỦ |
| 148 | L-79 | Một test thông báo so thứ tự ngẫu nhiên nên lúc xanh lúc đỏ | L #79 | `beneficiary-gone-cancellation.integration-spec.ts:145,366,394` so theo tập đã sắp | ĐỦ |
| 149 | L-40 | Thiếu test cho quyền nhập tệp của hãng | L #40 | `subscription-granting.repo.spec.ts:77` | ĐỦ |
| 150 | L-41 | Thiếu test cho phần nhắc hạn thu hồi | L #41 | ba tệp `ghost-seat-revocation-overdue.*.spec.ts`, `decision-transfer.service.spec.ts` | ĐỦ |
| 151 | L-42 | Vài đường chỉ có test chậm, chưa có test nhanh | L #42 | `vendor-import.service.spec.ts`, `vendor-source.service.spec.ts`, `decision-follow-up.service.spec.ts` | ĐỦ |
| 152 | L-115 | Thiếu test khi gửi lại đúng bậc gói cũ | L #115 | `plan-tier-update.service.spec.ts:12` | ĐỦ |
| 153 | L-116 | Thiếu test cho tệp giải trình đang gắn ở dòng khác | L #116 | `review-explanation-attachment.service.spec.ts:8` | ĐỦ |
| 154 | L-145 | Thiếu test cho thuê bao đã đóng khi xét admin workspace | L #145 | `workspace-admin-gate.integration-spec.ts:249` thuê bao có `closed_at` | ĐỦ |
| 155 | L-137 | Vài test phụ chưa chặt | L #137 | `role-right-end-again.integration-spec.ts:224` giữ khóa bằng kết nối thứ ba để hai lượt quét tranh nhau thật | ĐỦ |
| 156 | L-136 | Giờ có thể lệch khi chạy nhiều máy chủ | L #136 | `docs/rules/security-jobs.md:63` | ĐỦ |
| 157 | L-82 | Đăng nhập lỗi 500 đúng một lần, đầu tháng 12 | L #82 | bộ lọc lỗi đã ghi tên lỗi và stack (`http-exception.filter.ts:147`); PROGRESS ghi 200 lần không gặp, tôi không chạy lại | ĐỦ |
| 158 | L-18 | Một chú thích sai trong mã | F §4 | không còn chú thích đó trong `budgets.extension-points.ts` | ĐỦ |
| 159 | L-151 | Công cụ phát triển còn 4 cảnh báo bảo mật mức vừa | không | không làm, đúng điều đã chốt | ĐỦ |

### Nhóm A — dòng _Thiết kế_

| Số | Dòng | Việc | SPEC | Bằng chứng mã | Kết luận |
| --- | --- | --- | --- | --- | --- |
| 160 | A-T1 | 2 API thành 9 | D6 §4.1 | d6 chín route: năm ở `grant-completion-tasks.controller.ts:67-133`, bốn ở `revocation-tasks.controller.ts:79-133`; hai route cũ không còn | ĐỦ |
| 161 | A-T2 | Cấp K1: checklist email công ty, không xác thực máy cá nhân | D6 §4.1 | `grant-completion.dto.ts`: `k1Checklist` bắt buộc | ĐỦ |
| 162 | A-T3 | Cấp K2, gồm cả đổi gói: chỉ bằng chứng | D6 §4.1 | `SeatGrantCompletionBodyDto` chỉ có bằng chứng; đổi gói đi cùng route | ĐỦ |
| 163 | A-T4 | Cấp K4: chọn khóa trong kho | D6 §4.1 | `KeyGrantCompletionBodyDto`: `licenseKeyId` bắt buộc | ĐỦ |
| 164 | A-T5 | Cấp K5: chỉ bằng chứng | D6 §4.1 | `InternalGrantCompletionBodyDto` | ĐỦ |
| 165 | A-T6 | Tiếp tục dùng quyền sắp hết | D6 §4.1 | `extension-completion`, không phụ thuộc kiểu cấp (`completion-route.policy.ts`) | ĐỦ |
| 166 | A-T7 | Thu hồi K1: đã trả tới ngày nào, cắt ngay hay hết kỳ, checklist | D6 §4.1 | `revocation-completion.dto.ts`: ngày đã trả, cách cắt, checklist đều bắt buộc | ĐỦ |
| 167 | A-T8 | Thu hồi K2: vừa gỡ hay đã mất từ trước | D6 §4.1 | `outcome` bắt buộc: vừa gỡ hoặc đã mất từ trước | ĐỦ |
| 168 | A-T9 | Thu hồi K4: về kho hay loại kèm lý do | D6 §4.1 | `keyDisposition`, `withdrawalReason`; còn giữ khóa mà thiếu thì `planKeyReturn` từ chối | ĐỦ |
| 169 | A-T10 | Thu hồi K5: chỉ bằng chứng | D6 §4.1 | `InternalRevocationBodyDto` | ĐỦ |
| 170 | A-T11 | Gọi nhầm: kiểm phụ trách phòng trước, rồi chỉ đúng API, không ghi gì, tệp dùng lại được | D6 §4.2 | kiểm trong `write`, sau khi khung đã xét người phụ trách; trước khi gắn tệp (`revocation-completion.service.ts` hàm `open`, `provisioning-grant-completion.service.ts`) | ĐỦ |
| 171 | A-T12 | Không đổi ai được làm, tính tiền, ngày kết thúc | D6 §4.3 | service cũ giữ nguyên, chỉ thêm `expected` | ĐỦ |

### Nhóm B — dòng _Thiết kế_

| Số | Dòng | Việc | SPEC | Bằng chứng mã | Kết luận |
| --- | --- | --- | --- | --- | --- |
| 172 | B-T1 | 2 API thành 8 (4 loại x xem trước, nộp) | D6 §5 | h2 `purchase-invoice-submissions.controller.ts:73-225` tám route; `POST /purchase-invoices` cũ không còn | ĐỦ |
| 173 | B-T2 | Hóa đơn cho Request: như nay | D6 §5 | route `request`; quyền theo phòng của Request như cũ | ĐỦ |
| 174 | B-T3 | Hóa đơn thuê bao: IT phụ trách | D6 §5 | `purchase-invoice-subscription-link.service.ts:178` chỉ người phụ trách | ĐỦ |
| 175 | B-T4 | Hóa đơn mua thêm seat: IT phụ trách và người đã ghi lần mua | D6 §5 | cùng hàm, dòng 190: thêm người đã ghi lần mua | ĐỦ |
| 176 | B-T5 | Hóa đơn lô khóa: như nay | D6 §5 | route `license-lot` | ĐỦ |
| 177 | B-T6 | Xem trước và nộp cùng số tiền, cùng cảnh báo | D6 §5 | xem trước và nộp cùng gọi `plans.plan` và `withSellerName` (`purchase-invoice-submission.service.ts`) | ĐỦ |
| 178 | B-T7 | K2 mua vì Request không đi đường Request | D6 §5 | `purchase-invoice-plan.service.ts:294` trả `SEAT_PURCHASE_REQUIRED` | ĐỦ |

### Nhóm C — dòng _Thiết kế_

| Số | Dòng | Việc | SPEC | Bằng chứng mã | Kết luận |
| --- | --- | --- | --- | --- | --- |
| 179 | C-T1 | Khai thuê bao luôn gửi danh sách gói | D6 C1 | d6 `subscription.service.ts` (`declare`) chỉ còn đường danh sách gói | ĐỦ |
| 180 | C-T2 | Một gói thiếu giá hoặc seat: bản nháp (sửa bởi D26-1) | D6 C1, D26-1 | `subscription-lines.service.ts` (`assertRequiredLineFields`): thiếu giá ra bản nháp, thiếu số ghế bị từ chối (đúng câu sửa của Owner) | ĐỦ |
| 181 | C-T3 | Từ hai gói thiếu: từ chối (D24-3) | D6 C1 | cùng hàm: từ hai gói mà thiếu thì từ chối, không ghi | ĐỦ |
| 182 | C-T4 | Thuê bao chỉ nhận K2 | D6 C1 | `declareIn`: gói khác `K2` bị từ chối | ĐỦ |
| 183 | C-T5 | Hai IT khai trùng cùng lúc: một người thành công | D6 C1 | `declareIn` khóa workspace trước, `assertNoLiveDuplicate` sau; có chỉ mục DB chặn thêm | ĐỦ |
| 184 | C-T6 | Đổi workspace tách riêng, cùng hãng, đích đã có gói thì từ chối | D6 C2 | `subscriptions.controller.ts:262`; `subscription-change.service.ts:165-211` từ chối khi workspace đích đã có gói | ĐỦ |
| 185 | C-T7 | Gia hạn: giữ nguyên, giảm, tăng | D6 C3 | `subscription-renewals.controller.ts:192` | ĐỦ |
| 186 | C-T8 | Hủy: xác nhận đã xuất dữ liệu, đã chuyển quyền quản trị | D6 C3 | route `cancellations`, hai xác nhận bắt buộc khi hãng làm đúng ý | ĐỦ |
| 187 | C-T9 | Hủy nhiều gói: chỉ bấm hủy, mọi gói về 0 (D24-1) | D6 C3, D24-1 | `renewal-record.service.ts` (`checkLineProposal`) tự đưa mọi gói về 0 | ĐỦ |
| 188 | C-T10 | Còn người cần seat: từ chối và nêu gói | D6 C3 | `checkLineCancellation` trả `CANCEL_NOT_ALLOWED` kèm từng dòng còn người cần. Test ca hủy trễ nhiều gói: Bảo R2 việc 3 | ĐỦ |
| 189 | C-T11 | API ghi kết quả gia hạn cũ bị xóa | D6 C4 | không còn route `subscription-renewals/{id}/outcome` | ĐỦ |
| 190 | C-T12 | A–D và phần xóa code E ở nhánh gộp riêng, chưa vào dev | D6 §9 | `origin/dev` chưa có route mới; A–E1 ở `int/d6` | ĐỦ |

### Nhóm D — dòng _Thiết kế_

| Số | Dòng | Việc | SPEC | Bằng chứng mã | Kết luận |
| --- | --- | --- | --- | --- | --- |
| 191 | D-T1 | Hơn 500 API gom 12 nhóm, tên mục giữ nguyên | D6 D1 | d6 `openapi-tag-groups.ts` đủ 12 nhóm, không đổi tên tag; gắn ở `configure-application.ts:83` | ĐỦ |
| 192 | D-T2 | Ba luồng phụ nằm ở nhóm Luồng phụ | D6 D1 | nhóm _Luồng phụ_ có đúng ba tag | ĐỦ |
| 193 | D-T3 | Chép lại bộ chính sách mới từ Docs | D6 D2 #130 | `policies/initial/` còn chữ _chưa code_ và `POL-MF4` cũ: Bảo R2 việc 5 | ĐANG SỬA (Bảo) |
| 194 | D-T4 | Bỏ bước Đánh giá phần mềm mới (D23-4) | D6 D4 | không còn mã bước `1.3` trong `src/` ngoài test | ĐỦ |

### Nhóm D — _Từng dòng nợ_

| Số | Dòng | Việc | SPEC | Bằng chứng mã | Kết luận |
| --- | --- | --- | --- | --- | --- |
| 195 | D-130 | Màn Chính sách còn ghi các luật đã bỏ, vd. "Ân hạn 5 ngày làm việc", "Dùng lâu dài" | D6 D2 | như D-T3 | ĐANG SỬA (Bảo) |
| 196 | D-103 | Lúc tắt máy chủ có dòng cảnh báo Redis dễ hiểu nhầm | D6 D2 | `redis-client.factory.ts` (`closeRedisClient`, `watchConnection`): đóng chủ động thì không cảnh báo | ĐỦ |
| 197 | D-146 | Vài câu mô tả trong mã bị chép nhiều nơi | D6 D2 | `usage-overview.types.ts` một hằng `RANGE_BOUND_DESCRIPTION` dùng chung | ĐỦ |

### Nhóm E — dòng _Thiết kế_

| Số | Dòng | Việc | SPEC | Bằng chứng mã | Kết luận |
| --- | --- | --- | --- | --- | --- |
| 198 | E-T1 | Xóa 48 tên không dùng, 59 tên chỉ test dùng, ba tên đã đọc kỹ | E1 | đã tìm lại cả hai nhóm tên trong `src/` của `int/d6`: không còn; giữ hai tên lát H, I dùng lại, có ghi lý do | ĐỦ |
| 199 | E-T2 | Bỏ hai thông báo chưa bao giờ gửi (D24-40) | E1, D24-40 | ba mã thông báo không còn trong `src/`, `prisma/` | ĐỦ |
| 200 | E-T3 | Test tự báo đỏ khi có mã thừa mới | E3 | `test/gates/dead-code.gate-spec.ts` | ĐỦ |
| 201 | E-T4 | DB: xóa giá trị mua vĩnh viễn, chu kỳ quý, K3; còn dữ liệu thì dừng | E2 | e2 `20261231021000/migration.sql` đếm từng giá trị cũ, còn dữ liệu thì dừng; phải đổi mốc và bỏ ca trả quý (`NHAP-BAO-E2-SAU-CUNG.md`) | ĐANG SỬA (Bảo, E2) |
| 202 | E-T5 | Điều kiện chạy phần DB (D30-26 đã sửa) | E2, D30-26 | điều kiện đã đổi theo câu mới của Owner: đi cùng lượt phát hành Đợt 6 | ĐANG SỬA (Bảo, E2) |

### Nhóm E — _Từng dòng nợ_

| Số | Dòng | Việc | SPEC | Bằng chứng mã | Kết luận |
| --- | --- | --- | --- | --- | --- |
| 203 | E-89 | IT đổi kiểu cấp làm mất số tháng của Request mà người xin không được báo; luồng này nay thành… | E1 | không còn mã `REQUEST_TERM_MONTHS_CLEARED` | ĐỦ |

### Phần 3.5 — nợ đã đóng

| Số | Dòng | Việc | SPEC | Bằng chứng mã | Kết luận |
| --- | --- | --- | --- | --- | --- |
| 204 | 3.5-69 | 10 câu hỏi bạn về User Story | không | câu trả lời ngày 05/12 có trong sổ quyết định; chỉ là tài liệu | ĐỦ |
| 205 | 3.5-70 | Ngưỡng 10 % là số cứng hay chỉnh được | không | mã dùng số cứng 10 % (`license-lot-cost.policy.ts:190`, `shared-pool-line-label.policy.ts:180`) | ĐỦ |
| 206 | 3.5-71 | BRD lệch mã về trạng thái cấp quyền và nghỉ việc | không | BRD dẫn `QĐ-139b`; hồ sơ tự sang đã nghỉ ở `departure-closure.job.ts` | ĐỦ |
| 207 | 3.5-75 | BRD ghi sai tình trạng vài nợ | không | **Chưa xong như đã báo:** BRD 10.4 còn dòng SD-12, SD-14 cũ (dòng 2278, 2280). Sổ nợ đã mở lại, xếp Đợt 8 | ĐANG SỬA (điều phối, Đợt 8) |
| 208 | 3.5-81 | User Story điều chuyển ghi sai luật hủy Request | không | `US-03-01` AC-6 đã theo `QĐ-110o` | ĐỦ |
| 209 | 3.5-44 | Đã xong, xác nhận trên mã 24/12 | không | d6 `licensing/role-right/` còn đủ route cấp, lượt quét thôi vai | ĐỦ |
| 210 | 3.5-46 | Đã xong, xác nhận trên mã 24/12 | không | `device-return-task.dto.ts:73` có `transferId` | ĐỦ |
| 211 | 3.5-47 | Đã xong, xác nhận trên mã 24/12 | không | `revocation-open.policy.ts:6` bốn nguồn có hạn thường | ĐỦ |
| 212 | 3.5-48 | Đã xong, xác nhận trên mã 24/12 | không | không còn mã nhắc lời mời nhà cung cấp | ĐỦ |
| 213 | 3.5-50 | Đã xong, xác nhận trên mã 24/12 | không | không còn `DEBT_AFTER_DAYS` | ĐỦ |
| 214 | 3.5-52 | Đã xong, xác nhận trên mã 24/12 | không | `planSwitch` có ở cả bốn danh sách | ĐỦ |
| 215 | 3.5-54 | Đã xong, xác nhận trên mã 24/12 | không | không còn `RE_EXECUTION`, `ACCOUNT_COUNT` | ĐỦ |
| 216 | 3.5-55 | Đã xong, xác nhận trên mã 24/12 | D6 D2 | đã đóng, không có việc mã | ĐỦ |
| 217 | 3.5-56 | Đã xong, xác nhận trên mã 24/12 | không | `DepartureLeftSweepService` chạy trong `departure-closure.job.ts` | ĐỦ |
| 218 | 3.5-76 | Đã xong, xác nhận trên mã 24/12 | không | `plan.policy.ts:217` và phép kiểm bậc gói khi khai thuê bao | ĐỦ |
| 219 | 3.5-105 | Đã xong, xác nhận trên mã 24/12 | không | như 3.5-44 | ĐỦ |
| 220 | 3.5-106 | Đã xong, xác nhận trên mã 24/12 | không | `purchase-invoice-subscription-link.service.ts:190` | ĐỦ |
| 221 | 3.5-108 | Đã xong, xác nhận trên mã 24/12 | không | đổi gói tại chỗ: `provisioning-grant-writer.service.ts:71` | ĐỦ |
| 222 | 3.5-112 | Đã xong, xác nhận trên mã 24/12 | không | migration đã gộp, không được sửa | ĐỦ |
| 223 | 3.5-114 | Đã xong, xác nhận trên mã 24/12 | không | khóa ngoại ở `20261231010300/migration.sql:12` | ĐỦ |
| 224 | 3.5-127 | Đã xong, xác nhận trên mã 24/12 | không | `provisioning-revocation-opening-query.service.ts:40` | ĐỦ |
| 225 | 3.5-134 | Đã xong, xác nhận trên mã 24/12 | không | `usage-evidence.service.ts:143`: chỉ ngày có dùng | ĐỦ |
| 226 | 3.5-3 | Gói quý, hóa đơn trả gộp nhiều tháng | không | không làm; E2 bỏ hẳn chu kỳ quý | ĐỦ |
| 227 | 3.5-6 | Dòng thuế, phí ước tính của kho; ghi giấy báo có trừ vào hóa đơn sau | không | không làm | ĐỦ |
| 228 | 3.5-7 | Ba ca hiếm của khóa bản quyền: khóa có kỳ hạn, bảo trì theo năm | không | không làm | ĐỦ |
| 229 | 3.5-23 | Phí ngoài seat (theo mức dùng, credit, API) chưa có dòng chi phí | không | không làm | ĐỦ |
| 230 | 3.5-93 | AI tự điền cả ô chưa chắc, IT chỉ xác nhận | không | không làm; ô chưa chắc vẫn để trống | ĐỦ |
| 231 | 3.5-118 | Hóa đơn có dòng khuyến mãi trùng số tiền thì AI để trống | không | không làm | ĐỦ |
| 232 | 3.5-159 | Thuê bao nhiều dòng: IT hủy hoặc giảm mà hãng vẫn gia hạn khác đi thì không ghi được số thật | D6 C3 | không làm; `renewal-outcome.service.ts` (`assertLineQuantitiesFit`) vẫn từ chối như trước | ĐỦ |

### Phần 3.6 — góp ý hội đồng

| Số | Dòng | Việc | SPEC | Bằng chứng mã | Kết luận |
| --- | --- | --- | --- | --- | --- |
| 233 | FB-01 | Nộp đúng tệp, đúng mục trên EduNext | không | nhóm tự nộp, không nằm trong mã | CHƯA KIỂM ĐƯỢC |
| 234 | FB-02 | Slide: _User Classes_ thành _Actor_; gọi tính năng nhất quán | không | slide của nhóm | CHƯA KIỂM ĐƯỢC |
| 235 | FB-03 | Slide: _User Classes_ thành _Actor_; gọi tính năng nhất quán | không | slide của nhóm | CHƯA KIỂM ĐƯỢC |
| 236 | FB-04 | Số trên tệp Excel dự toán phải hiện lên màn và khớp số khai | không | d6 đọc tệp mẫu và so số: `version-form-check.policy.ts` | ĐỦ |
| 237 | FB-05 | Số trên tệp Excel dự toán phải hiện lên màn và khớp số khai | không | như FB-04; mẫu Trần ở `budget-forms.controller.ts:167` | ĐỦ |
| 238 | FB-06 | Cam kết chuyển năm phải tự tính, có màn đối chiếu | F14 | `carried-over.controller.ts:27` | ĐỦ |
| 239 | FB-07 | Cam kết chuyển năm phải tự tính, có màn đối chiếu | F14 | như FB-06 | ĐỦ |
| 240 | FB-08 | Đổi chữ trên màn: hạn nộp, _Gói Team_, nút _Thu hồi_, _Mã quyết định_… | không | còn màn FE, đã nằm trong `TIN-GUI-FE.md` | ĐANG SỬA (FE) |
| 241 | FB-09 | Đổi chữ trên màn: hạn nộp, _Gói Team_, nút _Thu hồi_, _Mã quyết định_… | không | như FB-08 | ĐANG SỬA (FE) |
| 242 | FB-17 | Đổi chữ trên màn: hạn nộp, _Gói Team_, nút _Thu hồi_, _Mã quyết định_… | không | như FB-08 | ĐANG SỬA (FE) |
| 243 | FB-18 | Đổi chữ trên màn: hạn nộp, _Gói Team_, nút _Thu hồi_, _Mã quyết định_… | không | như FB-08 | ĐANG SỬA (FE) |
| 244 | FB-10 | Quá hạn nộp mà phòng chưa nộp thì sao | không | `version-baseline-creation.service.ts:17` Finance lập từ số liệu nền | ĐỦ |
| 245 | FB-11 | Bỏ _dùng lâu dài_ để tính được tổng tiền | không | máy chủ đã bỏ; chữ cũ ở FE đã nằm trong `TIN-GUI-FE.md` | ĐỦ |
| 246 | FB-12 | Hiện lý do và hạn thu hồi ở kho dùng chung | không | máy chủ trả nguồn và hạn thu hồi; FE chưa hiện, đã nằm trong `TIN-GUI-FE.md` | ĐANG SỬA (FE) |
| 247 | FB-13 | Bỏ giới hạn 10 Request mỗi tuần | không | `request-limits.policy.ts:5` chỉ còn luật _đang có Request mở_ | ĐỦ |
| 248 | FB-14 | Khoảng ngày _tối đa 366 ngày_ khó hiểu | không | `MAX_RANGE_DAYS = 366`; chữ FE và dữ liệu mẫu đã có chỗ | ĐANG SỬA (FE, 7A) |
| 249 | FB-15 | Cảnh báo khi thu hồi chưa đủ | G | `offboarding-detail.policy.ts:51`; dòng 123, 158, 99 đã làm ở nhóm G | ĐỦ |
| 250 | FB-16 | Danh sách người kế nhiệm quá rộng; ngày không nhất quán | không | route `successor-candidates` có; FE chưa gọi, đã nằm trong `TIN-GUI-FE.md` | ĐANG SỬA (FE) |
| 251 | FB-19 | Số Request chờ cấp lệch giữa hai màn | không | cần so số trên dữ liệu thật giữa hai màn; 7A Task 5 nhận | CHƯA KIỂM ĐƯỢC |
| 252 | FB-20 | Tiền trả lại khi điều chuyển lệch giữa hai màn | không | `transfer.dto.ts` có `moneyBack` ba dòng; FE chưa hiện đủ | ĐANG SỬA (FE) |
| 253 | FB-21 | Thống nhất _hạn_ và _ân hạn_ | không | không còn mã ân hạn điều chuyển | ĐỦ |
| 254 | FB-22 | Thống nhất _hạn_ và _ân hạn_ | không | như FB-21 | ĐỦ |
| 255 | FB-23 | Cột _Thao tác_ trống ở lịch sử điều chuyển | không | màn FE của Super Admin phải bấm thử | CHƯA KIỂM ĐƯỢC |
| 256 | FB-24 | Mã OTP chuyển sang Redis | không | `redis-confirmation-code-store.ts` chọn ở `confirmation-code-store.module.ts:51`; phần chạy trên máy chủ tôi không kiểm | ĐỦ |
| 257 | FB-25 | Vẽ lại Context Diagram, Feature Tree | không | hình vẽ, tôi không mở | CHƯA KIỂM ĐƯỢC |
| 258 | FB-26 | Sơ đồ kiến trúc, Use Case | không | hình vẽ, tôi không mở | CHƯA KIỂM ĐƯỢC |
| 259 | FB-27 | Sơ đồ kiến trúc, Use Case | không | hình vẽ, tôi không mở | CHƯA KIỂM ĐƯỢC |
| 260 | FB-28 | Test Report: tên sheet theo tính năng, ba vòng test thật | không | `Docs/Reports/*Test_Report.xlsx` vẫn là bản 08/12 | ĐANG SỬA (nhóm, Đợt 7) |
| 261 | FB-29 | Test Report: tên sheet theo tính năng, ba vòng test thật | không | như FB-28 | ĐANG SỬA (nhóm, Đợt 7) |
| 262 | FB-30 | Kịch bản demo, demo AI, dữ liệu đủ | không | chưa có kịch bản; dữ liệu ở 7A | ĐANG SỬA (nhóm, Đợt 7) |

### Phần 3.7 — bug Owner tự tìm

| Số | Dòng | Việc | SPEC | Bằng chứng mã | Kết luận |
| --- | --- | --- | --- | --- | --- |
| 263 | BUG-01 | Bỏ ô _thu hồi làm mất dữ liệu_ khi tạo gói | không | không còn `dataLossOnRemoval` trong mã | ĐỦ |
| 264 | BUG-02 | Tách API gộp cho rõ | D6 | nhóm A, B, C ở trên | ĐỦ |
| 265 | BUG-03 | Gói theo tháng, theo năm, bỏ _lâu dài_ | không | như FB-11 | ĐỦ |
| 266 | BUG-04 | Bỏ nhắc lời mời của nhà cung cấp | không | như 3.5-48 | ĐỦ |
| 267 | BUG-05 | Nhắc khi cấp quyền quá hạn | không | `step-sla.policy.ts:205` mã `GRANT_SLA_REMINDER` | ĐỦ |
| 268 | BUG-06 | Tài liệu khi rà soát quý; chuyển tiền giữa phòng và kho | F12 | `budget-adjustment.types.ts:2` đủ ba chiều chuyển; tệp giải trình ở `review/explanation/` | ĐỦ |
| 269 | BUG-07 | Chỉ trưởng phòng đề xuất phần mềm mới | không | `department-software-proposals.controller.ts:54` chỉ Trưởng phòng gửi | ĐỦ |
| 270 | BUG-08 | Trưởng phòng xem các năm tài chính | J5 | như P1-BUG-08 | ĐỦ |
| 271 | BUG-09 | Ẩn luồng ngoài quy trình | D1 | nhóm _Luồng phụ_ có; phần ẩn ở FE đã ghi trong `FE-HANDOFF.md` | ĐANG SỬA (FE) |
| 272 | BUG-10 | Ngưỡng dự phòng kho 25 % thay vì 30 % | không | `parameter-definitions-budget.types.ts`: `SHARED_POOL_RESERVE_CAP_PERCENT` mặc định 30 | ĐỦ |
| 273 | BUG-11 | Dọn mã thừa | E | E1 xong, E2 còn | ĐANG SỬA (Bảo, E2) |
| 274 | BUG-12 | Hóa đơn kho nộp nhầm theo Request | B | như B-T7 | ĐỦ |
| 275 | BUG-13 | Kho dùng chung: dự phòng, chuyển tiền | F5, F12 | như F-T3, F-T8 | ĐỦ |
| 276 | BUG-14 | _Ghi suất sử dụng theo nhà cung cấp_ có thừa không | không | nhãn nay là _Đối chiếu số seat với nhà cung cấp_ (`audit-action-catalog-catalog.types.ts:150`) | ĐỦ |
| 277 | BUG-15 | Một thuê bao trộn gói khác bậc | không | `subscription-lines.service.ts:149` chặn trộn bậc | ĐỦ |

### Phần 3.8 — việc phát hiện thêm

| Số | Dòng | Việc | SPEC | Bằng chứng mã | Kết luận |
| --- | --- | --- | --- | --- | --- |
| 278 | NEW-01 | Ngưỡng dự phòng kho | không | như BUG-10 | ĐỦ |
| 279 | NEW-02 | Việc thu hồi do hoàn trả không ai nhắc | không | như 3.5-47 | ĐỦ |
| 280 | NEW-03 | Chạy thật từ Tool tới màn trưởng phòng | không | Owner chạy thật từ Tool tới màn trưởng phòng; tôi không kiểm được | CHƯA KIỂM ĐƯỢC |
| 281 | NEW-04 | Vài liên kết dữ liệu chéo giữa các phần của máy chủ | D6 D2 | không làm, đúng như đã ghi; phần còn lại gate đang chặn phát sinh thêm | ĐỦ |
| 282 | NEW-05 | Dọn một báo cáo cũ, sửa hướng dẫn quy trình code | D6 D2 | `FLOWS-V4-REPORT.md` đã xóa; `quy-trinh-code-ai.md` còn chữ _SONNET-PROMPT_, _Gemini_: Bảo R2 việc 6 | ĐANG SỬA (Bảo) |
| 283 | NEW-06 | Test dữ liệu mẫu lệch theo ngày | L #141 | như L-T1, L-102 | ĐANG SỬA (7A) |
| 284 | NEW-07 | Vòng test cuối trên máy chủ | không | vòng test cuối trên máy chủ, chưa tới lượt | ĐANG SỬA (nhóm, Đợt 7) |
| 285 | NEW-08 | Vài mục tài liệu còn mở | không | mục tài liệu Đợt 8, tôi không rà | CHƯA KIỂM ĐƯỢC |
| 286 | NEW-09 | Vài mục tài liệu còn mở | không | như NEW-08 | CHƯA KIỂM ĐƯỢC |
| 287 | NEW-10 | Bỏ test thừa cho CI nhanh hơn | 7B | CI nhanh hơn, đã duyệt làm (`D31-6`) | ĐANG SỬA (7B) |
| 288 | NEW-11 | Mỗi API một việc | D6 | như BUG-02 | ĐỦ |
| 289 | NEW-12 | Rà lại luồng workspace, gói | I, M, M6 | workspace ở nhóm I; mua gộp, nâng loại ghế ở lát M, M6 | ĐỦ |
| 290 | NEW-13 | Hoàn thiện AI | K, v5 | như K-T6; phần xếp hạng câu lệnh bỏ (`D29-18`) | ĐANG SỬA (điều phối) |
| 291 | NEW-14 | Góp ý mentor: bỏ ân hạn, bỏ giới hạn Request, quy định tài liệu ngân sách | không | như FB-13, FB-21; tệp tài liệu ngân sách như FB-04 | ĐỦ |

## 2. `QĐ-155a` → `QĐ-155r` và các mã D bổ sung

### 2.1. `QĐ-155`

| Mã | Việc | SPEC | Bằng chứng mã | Kết luận |
| --- | --- | --- | --- | --- |
| a | Cấp trễ vắt sang năm mới | F14 | F-T4, F-T5 | ĐANG SỬA (Bảo, chỉ phần danh sách) |
| b | Ngày giữ seat chưa xếp phòng, kho chịu | F2 | F-T2 | ĐỦ |
| c | Kiểm số kho khi _Chuyển_ | F12 | F-T3 | ĐỦ |
| d | Bỏ qua phòng chưa có mã | F5 | F-T8 | ĐỦ |
| e | Thu hồi từ ngày làm việc cuối | G1 → G1d | G-T1 → G-T4 | ĐỦ |
| f | Tự gia hạn khi còn thu hồi | G §2, §3.1 | G-T7 → G-T10 | ĐỦ |
| g | Hạn thu hồi từ bảng ghost seat | G4 | G-T11 | ĐỦ |
| h | Lô khóa giá 0 | H1 | H-T2 | ĐỦ |
| i | Đổi loại gói `K1` năm cũ | H3 | H-T5 | ĐỦ |
| j | Tên bên bán trên hóa đơn | H2 | H-T3 | ĐANG SỬA (điều phối gộp) |
| k | Chọn workspace khi cấp `K2` | I1 | I-T1, I-21 | ĐỦ |
| l | Cảnh báo trùng gói khác workspace | I2 | I-T2, I-24 | ĐỦ |
| m | Nhập danh sách theo workspace; không tự gắn định danh | I3, I7 | I-T4 → I-T6, I-T13 | ĐỦ |
| n | Trần và xóa số liệu Tool | I4 | I-T7, I-T8 | ĐỦ |
| o | KPI-1 tự tính | I6 | I-T11 | ĐỦ |
| p | Tải dữ liệu cá nhân, gồm _số liệu dùng_ | J1 | J-T1 | **KHÁC** (việc 2, mục 4) |
| q | Phiếu _Trùng_; quyền đọc của IT được giao | J3, J4 | J-T3, J-T5 | ĐỦ |
| r | Tổng quan Người duyệt chi | J2 | J-T2 | ĐỦ |

18 mã: 15 đủ, 2 đang sửa, 1 khác.

### 2.2. Mã D bổ sung sau 25/12 có liên quan Đợt 6

| Mã | Việc | Bằng chứng | Kết luận |
| --- | --- | --- | --- |
| D25-36 → 39 | Duyệt trọn, 11 điểm, 5 dòng nợ, ba dòng bỏ | bảng 1 | như bảng 1 |
| D25-40 | Mua thêm xét chỗ trống theo workspace | `shared-pool.service.ts:475-496` | ĐỦ |
| D25-41 | `K1` trả tháng cũng tính cấp trễ | `settled-next-year.policy.ts` (`approvalMonthsOfK1`), `seat-release.service.ts` (`afterK1Grant`) | ĐỦ |
| D25-43 | Bỏ `BUG-08` khỏi Đợt 6 | không thêm route | ĐỦ |
| D25-44, 45 | Tệp phiếu _Trùng_; ba mục dẫn | J-T3, J-T2 | ĐỦ |
| D26-1 | Thiếu số ghế thì từ chối | `assertRequiredLineFields` | ĐỦ |
| D26-2, 3 | Thứ tự làm, H2 và K làm cuối | nhánh hiện có | ĐỦ |
| D27-5 | Công thức KPI-1 mới | `kpi1.policy.ts` | ĐỦ |
| D27-7, 8, 9 | Test năm 2027, job CI riêng | `ci.yml:338`, #349 | ĐỦ; sửa seed trọn năm ở 7A |
| D27-10, 11 | Ghi `QĐ-155` vào `Docs` | `project-decisions.md` có đủ a → r | ĐỦ; nhãn _chưa code_ phải gỡ sau khi đạt |
| D27-13, 26 | #83, #92, #98, #102, #107 | L-83 → L-102 | ĐỦ |
| D27-15 | Số điện thoại, ảnh, quyền gắn máy | `personal-data-facts.service.ts` | ĐỦ |
| D28-5 | Năm chỗ không sửa mã | không kiểm lại từng câu chữ `Docs` | CHƯA KIỂM ĐƯỢC |
| D28-6, D29-6 | Mua gộp ghế, mở luôn việc cấp | `seat-purchase-route.service.ts` (`splitItems`, `openTasks` cùng giao dịch) | ĐỦ |
| D28-7 | Lô dự trữ kèm Request | `license-lot.policy.ts:32` | ĐỦ |
| D28-8 | IT phòng khác không nhắn được | `saas-issue.service.ts:131` | ĐỦ |
| D28-9 | Báo người giữ máy khi có thông báo mới | `notice.service.ts:62`, `notice.repo.ts:93` | ĐỦ |
| D29-1, 2 | Che email đồng nghiệp; trạng thái riêng | `maskColleagueEmails`; `my-requests.repo.ts:145` | ĐỦ |
| D29-3, 5, 11 | So ghế theo sổ, đúng ngày thanh toán; bỏ trống đơn giá | `subscription-billing.policy.ts`, `seatsOfSelectedLines` | ĐỦ |
| D29-7 | AI Gói 4 vào `dev` | `bc2ee9132` (#344) | ĐỦ |
| D29-9, 12, 13, 14 | Nâng loại ghế ghi một lần; ghi trễ vẫn tính đúng | `seat-upgrade.service.ts`; `replacedNotYetReducedOn` | ĐỦ |
| D29-10 | Thêm loại ghế: tính từ ngày mua | không đổi mã, đúng câu chốt | ĐỦ |
| D29-16 | Tool tự xóa lại báo cáo | tool `tool_data.py:203`, gọi trước khi đóng bộ nhận | ĐỦ |
| D29-17, D31-3 | Khi nào coi cả hóa đơn là số âm | `invoice-sign.policy.ts` | ĐANG SỬA (điều phối: phản biện R5, CI) |
| D29-20 | Báo lời nhắn | `saas-issue-notifier.service.ts:95` | ĐỦ |
| D30-1, 13 | Thôi vai thì không gửi tiếp tục dùng | `renewal-seat-facts.service.ts:64`; kiểm lại ở `assignment-renewal.service.ts:65` | ĐỦ; còn sửa chữ `FE-HANDOFF`, Bảo R2 việc 6 |
| D30-2 | Số hóa đơn có khoảng trắng | `hasInvoiceNumberLabelBefore` | ĐỦ |
| D30-3, 14 | Chặn chèn lệnh có dấu `;` | `analysis-instruction.policy.ts` (`joinedFieldCommandEnd`): chỉ xóa khi vế sau chỉ là một giá trị nội bộ | ĐỦ |
| D30-4 | Danh sách cấp trễ sau 01/01 | mới bỏ người thu hồi xong, dòng hủy | ĐANG SỬA (Bảo R2 việc 1) |
| D30-12 | Bỏ giới hạn 60 ngày cho thuê bao tháng | `renewal-adjustment-alerts.policy.ts:8` còn 60 cho mọi loại | ĐANG SỬA (Bảo R2 việc 2) |
| D30-15 | Đuôi pháp nhân | h2 `purchase-invoice-seller-name.policy.ts`, đủ mọi đuôi | ĐANG SỬA (điều phối gộp) |
| D30-25, 26 | Bỏ việc sau bảo vệ; E2 đi cùng Đợt 6 | E-T4, E-T5 | ĐANG SỬA (Bảo, E2) |
| D31-2 | Cập nhật mô tả API khi đạt review | chưa tới lượt | ĐANG SỬA (điều phối) |

Không tính ở đây: `D27-1` → `D27-4`, `D27-18` → `D27-24`, `D28-1` → `D28-4` (Tool Đợt 5); `D30-5` → `D30-9`, `D30-16` → `D30-24` (Đợt 7); `D30-10`, `D30-11`, `D31-1` (cách làm việc, CI).

## 3. Điểm Critical, Required của các báo cáo review

| Báo cáo | Điểm | Trạng thái trên mã hiện nay |
| --- | --- | --- |
| BAO-FG | C1 gia hạn trễ mất cam kết năm sau | Đã sửa: `renewal-carry-chain.repo.ts` giữ gốc đã hủy khi có quyền nối |
| BAO-FG | R1 trả bù sai ngày | Đã sửa: `ordinary-completed-tasks.repo.ts` lấy ngày kết thúc đã ghi |
| BAO-FG | R2 xem trước tiền trả của nhóm | Đã sửa: `beneficiary-gone-cancellation.service.ts` (`previewAmountsOf`) |
| BAO-FG | R3 dự báo theo vai | Đã sửa: `role-right-forecast.service.ts` lấy ngày cuối của chuỗi |
| BAO-FG | R4 thiếu test | Điều phối đã kiểm mã VD; tôi không làm lại |
| BAO-ACDEIL | R1 test hủy | Đã có VD-20b, 20c, 20d. Ca hủy trễ nhiều gói: Bảo R2 việc 3 |
| BAO-ACDEIL | R2 `POL-MF4` | Đã giao: Bảo R2 việc 5 |
| BAO-ACDEIL | R3 NEW-05, chú thích _case B_ | Tệp cũ đã xóa, chú thích đã hết; hướng dẫn: Bảo R2 việc 6 |
| BAO-ACDEIL | R4, R5 E2 | Đã giao trong `NHAP-BAO-E2-SAU-CUNG.md` việc 2, 3 |
| BAO-SUA-R1 | R1 → R5 | Đã giao đủ: Bảo R2 việc 1, 2, 3, 5 |
| BE-R1, NEON R1 | test VD-J2, VD-13; quyền xóa số liệu; mốc 90 ngày | Mã đã sửa: `usage-correction.service.ts` (`assertAllowed`), `saas-issue-evidence-retention.service.ts`. Test tôi chỉ thấy có, không chạy |
| J-I2 | J-R1 tra seat theo chuỗi; J-R2 email; I2-R1 cùng giao dịch | Đã sửa trên mã |
| J-I2 | J-R4 sổ nợ nội dung phiếu 12 tháng | Có: nợ 165, nay bỏ theo `D30-25` |
| NEON 29/12 | B1 mất dòng `FE-HANDOFF.md` | Bản trên `int/d6` đủ dòng. Xem lưu ý 1 cuối mục 4 |
| NEON M, M6 | Không có Required | — |
| H2, Tool R4 | R-1 Tool; R-2 test H2 | R-1: 1.5.18 ghi dấu ngay sau khi lưu lựa chọn. R-2: test có ở `fix/d6-h2-r2` |
| Tool R5 | R-1 | Như trên |
| T | R1 email mất ở ngày cũ; R2 hướng dẫn thiếu câu gửi email | Đã sửa: `validation.py` (`day_emails_by_day`), `USER_GUIDE_VI.md:43` |
| NEON-R2-ADV | T-1, T-2, T-3 báo dữ liệu sót | Đã sửa: `desktop.py:2327` tính lại từ tệp thật, câu báo ghép vào câu đang hiện; `_book_has_data` coi sổ hỏng là còn dữ liệu |
| NEON-R2-ADV | T-4 tên user Windows trong tài liệu | Đã bỏ ở tệp Đợt 6; còn ở hai tệp Đợt 5. Xem lưu ý 5 cuối mục 4 |
| T, T-R1, NEON-R2-ADV | Các điểm về test và PROGRESS của Tool (R3 → R5, T-5) | **Chưa đối chiếu** |

**Không thấy điểm Critical hay Required nào của máy chủ chưa sửa mà cũng chưa giao.** Phần Tool: lỗi mã đã sửa; các điểm về test và tài liệu tiến độ tôi chưa đối chiếu.

## 4. Việc SÓT và KHÁC

### Việc 1. SÓT — nợ 104: Finance tráo mã hai dòng cùng số tiền, hệ thống không cảnh báo

- **Đã duyệt:** _Sửa từng ý trong dòng này_. SPEC chỉ nhận một phần: `SPEC-D6-JKL` L3 ghi _chỉ làm bảy ý, ý khác giữ ở sổ nợ_; `SPEC-D6` D2 ghi ý này _hỏi Owner_. Handoff 47 nhắc lại _hỏi Owner_, handoff 48 không còn. Tôi không thấy câu hỏi hay câu trả lời nào trong sổ quyết định.
- **Chuyện gì:** `version-form-check.policy.ts` chỉ so mã dòng và số tiền; tên phần mềm lấy thẳng từ tệp (`checkLine`). Dữ kiện của máy chủ còn không mang tên phần mềm (`version-form.types.ts:111`).
- **Ví dụ:** Figma và Canva cùng 36.000.000 đ. Finance dán nhầm mã của hai dòng. Kiểm tệp báo sạch, Người duyệt chi thấy tên Figma gắn vào Request của Canva.
- **Không làm thì sao:** tổng tiền vẫn đúng, chỉ sai tên. Hiếm gặp. Nhưng sổ nợ đang ghi dòng 104 _đã code_, nên sẽ bị đóng mà không ai biết.
- **Ai:** điều phối hỏi Owner. Làm thì thêm một cảnh báo khi tên trong tệp khác tên hệ thống, đưa vào 7C. Không làm thì ghi _bỏ_.
- **Cùng dòng, tôi thấy còn nguyên:** đề nghị xin thêm ngân sách kiểm tệp trước khi kiểm người gửi có phải trưởng phòng không (`budget-adjustment-request.service.ts`, `submit`). Nợ 110 cũng chỉ làm bảy ý; các ý còn lại chưa từng hiện trong danh sách Owner duyệt.

### Việc 2. KHÁC — tệp _dữ liệu của tôi_ thiếu số liệu dùng do hãng báo (J-T1, J-45, `QĐ-155p`)

- **Đã duyệt:** tệp có _số liệu dùng của chính mình_.
- **Chuyện gì:** `collectedDaysOf` (`ai-usage-query.service.ts`) chỉ đọc số do Tool thu. Ngày hoạt động nhập từ tệp của hãng nằm ở bảng `usage_activity_days` và không vào tệp.
- **Ví dụ:** IT nhập báo cáo Figma, hệ thống biết Lan không dùng Figma từ 01/11 và dựa vào đó đề nghị thu hồi. Lan tải dữ liệu của mình thì không thấy dòng nào về Figma. IT thì xem được (`usage-employee.repo.ts:79`).
- **Không làm thì sao:** hội đồng hỏi _nhân viên có xem được dữ liệu công ty giữ về mình không_ thì câu trả lời là chưa đủ. SPEC J1 chỉ liệt kê cột của Tool và không ghi là đã bỏ phần này.
- **Ai:** Owner chọn. Làm thì thêm một phần _ngày dùng theo hãng_, nên đi cùng 7C việc N1 vì cùng bảng dữ liệu. Không làm thì ghi rõ trong `QĐ-155p`.

### Việc 3. KHÁC, nhẹ — người nghỉ dài bị ghi nghỉ việc: đề nghị tạm dừng chưa đóng ngay (J-T4, J-57, `QĐ-131m`)

- **Đã duyệt:** _Đóng ngay khi ghi nghỉ việc_.
- **Chuyện gì:** `leaver-recommendation.listener.ts` chỉ chạy ở `onLeft`; `onRecorded` để trống. Nghỉ đột ngột thì đóng ngay, đúng ý. Nghỉ có bàn giao thì đề nghị nằm _tạm dừng_ tới hết ngày làm việc cuối.
- **Ví dụ:** Lan đang nghỉ dài, ngày 05/12 ghi nghỉ việc, ngày cuối 20/12. Đề nghị thu hồi Figma còn _tạm dừng_ tới khi Lan chuyển sang _đã nghỉ_.
- **Không làm thì sao:** không thu hồi nhầm: trong lúc bàn giao, đề nghị không quay lại hàng đợi của trưởng phòng (`decision-leave.service.ts`, `resume`). `Docs` đã ghi _chưa đóng ngay_ (SD-24), còn sổ nợ ghi _đã code_ và không gói nào nhận.
- **Ai:** đề xuất **không sửa mã**, vì loại thay thế (`G2`) chỉ dành cho người đã nghỉ. Điều phối xin Owner chốt, rồi sửa chữ `QĐ-131m`, SD-24.

### Lưu ý, không tính vào số dòng

1. **Có hai bản `FE-HANDOFF.md`.** Bản ở `int/d6` có thêm các dòng của lát M, M6, `D30-1` và bảng tên route; bản ở nhánh tài liệu (`docs/d7-seed-plan`) là bản cũ, còn ghi _chưa code_. Gửi FE hoặc chép vào `Docs` thì lấy bản `int/d6`. Git không ghi đè, vì nhánh tài liệu không sửa tệp này so với `dev`.
2. **`dev` chưa gộp vào `int/d6`.** Thử gộp (không ghi vào nhánh nào) ra năm xung đột: bốn tệp test và `PROGRESS-D6-L1.md`, đều do #349. Tôi không thấy prompt nào giao việc này.
3. Thử gộp AI (`8512a0ac9`) và E2 với bản có H2: không xung đột chữ. Hàm đọc tên hãng của H2 vẫn khớp cách gọi mới của lát K. Chưa biên dịch.
4. Nợ 75 từng báo Owner là _đã xong_, thật ra BRD 10.4 còn hai dòng cũ. Đã xếp Đợt 8.
5. Tên user Windows thật còn trong `PROGRESS-5A-T.md` và `PROGRESS-DOT-5-TOOL.md` của repo Tool, nay đã ở `main`. Review 29/12 ghi _cần Owner quyết riêng_; tôi không thấy câu trả lời. Repo riêng tư, mức thấp.

## 5. Đếm

| Phần | ĐỦ | ĐANG SỬA | SÓT | KHÁC | CHƯA KIỂM | Tổng |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1.1 | 9 | 2 | 0 | 0 | 0 | 11 |
| 1.2 | 5 | 0 | 0 | 0 | 0 | 5 |
| G thiết kế | 12 | 0 | 0 | 0 | 0 | 12 |
| G nợ | 14 | 0 | 0 | 0 | 0 | 14 |
| F thiết kế | 13 | 1 | 0 | 0 | 0 | 14 |
| F nợ | 14 | 2 | 0 | 0 | 0 | 16 |
| H thiết kế | 5 | 1 | 0 | 0 | 0 | 6 |
| H nợ | 7 | 1 | 0 | 0 | 0 | 8 |
| I thiết kế | 13 | 0 | 0 | 0 | 0 | 13 |
| I nợ | 9 | 0 | 0 | 0 | 0 | 9 |
| J thiết kế | 5 | 0 | 0 | 2 | 0 | 7 |
| J nợ | 4 | 0 | 0 | 2 | 0 | 6 |
| K thiết kế | 3 | 2 | 0 | 0 | 1 | 6 |
| K nợ | 7 | 1 | 0 | 0 | 0 | 8 |
| L thiết kế | 3 | 0 | 0 | 0 | 0 | 3 |
| L nợ | 20 | 0 | 1 | 0 | 0 | 21 |
| A thiết kế | 12 | 0 | 0 | 0 | 0 | 12 |
| B thiết kế | 7 | 0 | 0 | 0 | 0 | 7 |
| C thiết kế | 12 | 0 | 0 | 0 | 0 | 12 |
| D thiết kế | 3 | 1 | 0 | 0 | 0 | 4 |
| D nợ | 2 | 1 | 0 | 0 | 0 | 3 |
| E thiết kế | 3 | 2 | 0 | 0 | 0 | 5 |
| E nợ | 1 | 0 | 0 | 0 | 0 | 1 |
| 3.5 | 28 | 1 | 0 | 0 | 0 | 29 |
| 3.6 | 11 | 11 | 0 | 0 | 8 | 30 |
| 3.7 | 13 | 2 | 0 | 0 | 0 | 15 |
| 3.8 | 6 | 5 | 0 | 0 | 3 | 14 |
| **Tổng** | **241** | **33** | **1** | **4** | **12** | **291** |

Tổng bằng số dòng trong `danh-sach.csv` (291).

## 6. Phần chưa kiểm được

- **12 dòng** trong bảng 1: `K-T5` (chấm điểm AI, phải chạy), `FB-01`, `FB-02`, `FB-03` (nhóm nộp bài, slide), `FB-19` (so số trên dữ liệu thật), `FB-23` (bấm thử màn), `FB-25` → `FB-27` (hình vẽ), `NEW-03` (Owner chạy thật), `NEW-08`, `NEW-09` (tài liệu Đợt 8).
- **Không chạy test nào**, theo brief. _ĐỦ_ nghĩa là mã đọc được làm đúng điều đã duyệt, không phải đã chạy đúng.
- Số đo thời gian (`K-152`), 200 lần đăng nhập (`L-82`), số dòng trên máy chủ (`F-14`): chỉ thấy trong báo cáo, không đo lại.
- FE: chỉ tra vài chỗ bằng `git grep`, không rà màn.
- Nhánh `fix/d6-bao-r2`, `fix/d6-bao-r2-api` chưa có trên GitHub lúc soát, nên phần của Bảo xét theo prompt.
- Phản biện bằng ngữ cảnh mới hoặc chạy chéo hãng: không làm được trong lượt này. Tôi tự đọc lại để tìm lỗi; coi đây là mức thấp hơn phản biện độc lập.

## 7. Sổ tệp

`d6` = `origin/int/d6` `e0a3368d0`; `h2` = `a6a57f7e9`; `ai` = `8512a0ac9`; `e2` = `a814b69f6`; `tool` = `265e091`. Tệp in ra màn có cắt đuôi dòng quá dài (chú thích, mô tả), không cắt dòng mã nào tôi dựa vào.

**Đọc hết**

- Nguồn: `DOT-6-TAT-CA-DE-DUYET.md`; `QĐ-155a` → `r`; `DECISIONS.md` từ `D25-24` tới `D31-12`; `SPEC-D6`, `-E`, `-G`, `-I`, `-JKL`, `-T`; `FE-HANDOFF.md` (hai bản); `PROMPT-BAO-SUA-R2.md`, `NHAP-BAO-E2-SAU-CUNG.md`, `VIEC-CHUA-CO-CHO.md`, `TIN-GUI-FE.md`, `HANDOFF-CHAT-48.md`, `GHI-CHU-CHAT-48.md`.
- d6, thu hồi, nghỉ việc: `offboarding-revocation.service.ts`, `offboarding-left.service.ts`, `mailbox-lock.service.ts`, `departure-closure.policy.ts`, `offboarding-cancel-takeback.service.ts`, `offboarding-cancel-writer.service.ts`, `offboarding-change-judge.service.ts`, `revocation-ending.service.ts`, `revocation-ending.policy.ts`, `revocation-completion.service.ts`, `decision-reclaim.service.ts`, `board-reclaim.service.ts`, `ghost-seat-revocation-overdue.service.ts`, `revocation-overdue-people.service.ts`, `departure-reminder.listener.ts`, `retry-once-on-deadlock.ts`.
- d6, gia hạn: `assignment-carry.repo.ts`, `renewal-outcome.service.ts`, `subscription-renewal-auto.service.ts`, `renewal-carry-chain.repo.ts`; migration `20261231011100`, `20261231013000`.
- d6, tiền: `seat-month-subscription.service.ts`, `seat-month-seat-facts.service.ts`, `running-month-pool-estimate.service.ts`, `role-right-forecast.service.ts`, `shared-pool-line-cost.policy.ts`, `settled-next-year.policy.ts`, `settled-next-year.repo.ts`, `year-start-commitments.service.ts`, `year-start-carried-over.service.ts`, `year-start-catch-up.listener.ts`, `subscription-billing.policy.ts`.
- d6, còn lại: `completion-route.policy.ts`, `personal-data-facts.service.ts`, `personal-data.service.ts`, `spending-approver-dashboard.service.ts`, `saas-issue-evidence-retention.service.ts`, `leaver-recommendation.listener.ts`, `decision-leave.service.ts`, `usage-correction.service.ts`, `evidence-workspace.policy.ts`, `import-workspace.policy.ts`, `kpi1.policy.ts`, `version-form-check.policy.ts`.
- h2: `purchase-invoice-seller-name.policy.ts`, `invoice-seller-name.policy.ts`. ai: `ceiling-span.policy.ts`.

**Đọc một phần** (đúng hàm nêu ở bảng)

- d6: `offboarding.policy.ts` (tới hàm chọn quyền), `seat-release.service.ts` (trừ phần đầu tệp), `settled-next-year.service.ts`, `shared-pool.service.ts`, `provisioning-grant.service.ts`, `provisioning-grant-completion.service.ts`, `transfer-revocation.service.ts`, `role-right-end.service.ts`, `it-handover.service.ts`, `role-right-grant.service.ts`, `renewal-record.service.ts`, `subscription.service.ts`, `subscription-lines.service.ts`, `subscription-change.service.ts`, `seat-purchase-route.service.ts`, `seat-upgrade.service.ts`, `purchase-invoice-pool-expectation.service.ts`, `shared-pool-line-facts.service.ts`, `commitment.service.ts`, `budget-facts.service.ts`, `internal-rules-g2.service.ts`, `beneficiary-gone-cancellation.service.ts`, `ordinary-completed-tasks.repo.ts`, `openapi-tag-groups.ts`, các DTO và controller nêu ở bảng.
- h2: `purchase-invoice-submission.service.ts`, `purchase-invoice-missing-periods-query.service.ts`, `invoice-discrepancy-closure.service.ts`, `request-cost-view.service.ts`.
- ai: `invoice-span.policy.ts`, `invoice-number.policy.ts`, `invoice-money-role.policy.ts`, `ceiling-document-reading.service.ts`, `analysis-invocation.service.ts`, `analysis-tool-assertion.policy.ts`, `analysis-instruction.policy.ts`.
- e2: 60 dòng đầu và phần CHECK của migration. tool: `runtime_acl.py`, `local_seal.py`, `tool_data.py`, `desktop.py`, `validation.py`.
- Tài liệu: `SPEC-D6-F` (trừ bảng VD, MUT), `SPEC-D6-H` (trừ bảng MUT), `SPEC-D6-M` (phần luật), `PLAN-D6-KL`, `PROGRESS-D6-L`, `PROGRESS-D6-L1`, mười bảy báo cáo review (phần Critical, Required), `BACKLOG.md` (các dòng liên quan), BRD mục 10.4.

**Chưa đọc**

- `invoice-sign.policy.ts` (lượt R5 đang có phản biện riêng), phần còn lại của migration E2, ba migration `20261231012000`, `14000`, `15000`, `SPEC-D6-M6`, `SPEC-INV-90`, các PLAN còn lại, thân phần lớn tệp test. Dòng nào dựa vào các tệp này đều chỉ ghi _ĐANG SỬA_ hoặc nêu tệp khác làm bằng chứng.
