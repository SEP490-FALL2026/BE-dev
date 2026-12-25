# EGM SPEC-5B — tổng hợp

| Lượt | Vai | Model | Bản SPEC | Báo cáo | Kết quả |
| --- | --- | --- | --- | --- | --- |
| 1 | design, codebase-details, implementation-readiness | Codex `gpt-6.3-astra` high | 0.1 | [01](01-main-3-roles-0.1-codex-astra-2026-12-25.md) | 47 điểm: 12 Critical, 33 Required, 2 Optional. Đã xử lý trong 0.2 |
| 2 | zoom-out, inventive-catalyst, comprehension, structural + style | Codex `gpt-6.2-sol` high | 0.2 | [02](02-light-4-roles-0.2-codex-sol-2026-12-25.md) | 23 điểm: 4 Critical, 15 Required, 3 Optional, 1 Nit. Đã xử lý trong 0.3 |
| 3 | readiness lượt 1 | Codex `gpt-6.2-sol` high | 0.3 | [03](03-readiness-0.3-codex-sol-2026-12-25.md) | Chưa sẵn sàng: 17 điểm, 4 Critical, 13 Required. Đã xử lý trong 0.4 |
| 4 | readiness lượt 2 | Codex `gpt-6.2-sol` high | 0.4 | [04](04-readiness-0.4-codex-sol-2026-12-25.md) | 10 điểm: 3 Critical, 7 Required. Đồng ý việc bác RD-12. Đã xử lý trong 0.5 |
| 5 | readiness lượt 3 (cuối), gồm PLAN 1.1 và PROMPT | Codex `gpt-6.2-sol` high | 0.5 | [05](05-readiness-0.5-codex-sol-2026-12-25.md) | 9 điểm: 4 Critical, 5 Required. Nhận 8, bác RF-1. Đã xử lý trong SPEC 0.6, PLAN 1.2; **chưa có lượt kiểm sau đó** |

## Xử lý lượt 1

Cột _Kiểm_: **mã** = phiên chính đã đọc đúng chỗ đó trên `origin/dev` hoặc Tool `52abe45`; **lý lẽ** = suy ra từ phép tính hay từ chính SPEC.

| Mã | Kiểm | Xử lý ở 0.2 |
| --- | --- | --- |
| D-01, IR-04 | lý lẽ | Lưu phần chưa gắn tài khoản theo **từng lần gửi**, giữ mức lớn nhất (§4). VD-8b, 8c |
| D-02, D-07, IR-02 | mã | Xét chủ tài khoản trước, email công việc sau; nhiều chủ thì tính cho mọi chủ; khoảng `[validFrom, validUntil)`; tài khoản máy không tính cho ai. VD-5b → 5d, 6, 6b |
| D-03 | mã | Bỏ ca IT sửa tài khoản đã cấp: trigger `license_assignment_reject_change` cấm. Không mở nghiệp vụ sửa hồi tố |
| D-04, CB-04, IR-03 | mã | Trạng thái và cờ đọc trong một câu SQL; khóa đăng ký khi nhận lô. VD-11b, 11c |
| D-05 | mã | Xử như 409: chỉ dựng lại khi phiên mới `ACTIVE`, chung một lần dựng lại. VD-35, 35b |
| D-06, IR-11 | mã | `ref` gồm mã người dùng và workspace. VD-31b |
| D-08 | lý lẽ | Hai email khác nhau ⟹ bỏ email, coi là không rõ. VD-7b |
| D-09, IR-08 | mã | Sự kiện theo cặp (ứng dụng, người), một lần mỗi lô. VD-14c, 14d |
| D-10 | mã | Bớt ngày dùng không mở lại đề nghị đã đóng, lượt quét tuần lo (§1 khoản 8) |
| D-11, IR-09 | lý lẽ | Ngày `COLLEAGUE` không vào `otherAccountDates`. VD-5, 16 |
| D-12 | — | Owner chốt `D25-14` |
| D-13, IR-14 | mã | §7 Tương thích. VD-4, 8c, 18, 30 |
| CB-01 | mã | Hàm đọc mới ở `LicensingUsageApi` |
| CB-02, IR-07 | mã | Đọc thêm dòng theo email của người đang xét. VD-14 |
| CB-03 | mã | Giữ dòng có giải thích dù `appeared = false` |
| CB-05 | mã | Chỉ ghi theo `verdict.rows`. VD-17 |
| CB-06, IR-05 | mã | `ACCEPTED` xét cả phần tài khoản; câu gộp ngày giữ nguyên. VD-7, 8, 8d, 8e |
| CB-07 | mã | Rollback như 409, không ghi `intake_rejections` |
| CB-08, IR-10 | mã | Hợp đồng GET ở §3, bảng quyền xem ở §1. VD-12, 13 |
| CB-09 | mã | Owner chốt `D25-15` |
| CB-10, CB-11 | mã, trừ `confidence.policy.ts` | §5 |
| CB-12 | mã | Câu trong fixture đúng là hứa không gửi email; §2 và §10 bắt sửa cùng lúc bật cờ |
| CB-13 | mã | `NV-FIN1`, `SV-LT-009` là ứng viên; `dayValue` đang ép `NOT_OBSERVABLE`. Chưa chạy thử |
| CB-14 | — | §10 |
| CB-15 | mã | Checkpoint nhớ `ref` còn thiếu email. VD-36 |
| CB-16, IR-12 | mã | Sổ Claude thêm khóa ghép cùng cách băm với log. VD-32, 32b |
| CB-17 | mã | §6, dòng Codex và Antigravity. VD-34 |
| CB-18 | lý lẽ | §6 Hiển thị. VD-39 |
| CB-19 | mã | Cam kết 6 tháng chỉ cho DB đang chạy và dữ liệu tại máy; bản sao lưu theo chính sách riêng |
| CB-20 | — | Không đổi KPI-5 |
| IR-01 | mã | Tách VD-2a → 2d |
| IR-06 | — | VD-9 thêm mức HTTP |
| IR-13 | lý lẽ | HTML hiện phần đã đưa vào request; VD-40 so JSON trên đăng ký mới |

## Xử lý lượt 2

| Mã | Xử lý ở 0.3 |
| --- | --- |
| ZO-1 | Bước 0 tách ra làm ngay, không chờ T3 |
| ZO-2 | Chốt một cảnh demo: `NV-FIN1`, `G4` bậc `REVIEW`, 75 ngày (§10). Suy từ mã và số liệu mẫu, chưa chạy |
| ZO-3 | Nhận: bảng con bỏ cột tổ chức |
| ZO-4 | Không nhận: phần SQL ở §4 giữ trong SPEC vì đó là chỗ dễ làm sai mức bao phủ, có VD-8e canh |
| IC-1 | Nhận phần nói rõ: các số không cam kết cộng lại bằng tổng (§3). Không nhận phương án "một lần quan sát": phải chọn bản nào là đúng, trái phép giữ mức lớn nhất của `QĐ-148a` |
| IC-2 | **Đúng, VD-14 cũ tự mâu thuẫn.** Sửa VD-14, thêm VD-14e |
| IC-3 | Một hàm chung trả nhóm và người được tính; thêm VD-5e, sửa VD-5d |
| IC-4 | Định nghĩa lại `otherAccountDates`, đổi câu hiển thị; VD-16c |
| IC-5 | Không thêm lần hỏi máy chủ trước mỗi lô: giữ mức tin 15 phút của 5A (P18), máy chủ vẫn từ chối và không lưu. VD-35b viết lại cho đúng khả năng của Tool |
| IC-6 | `ref` chỉ hết chờ khi đúng `ref` đó được nhận kèm email; VD-36b. Không làm API bổ sung riêng |
| IC-7 | Lưu và trả email đã chuẩn hóa; VD-7c |
| CO-1 → CO-7 | §0 Thuật ngữ, bảng chuyển phiên bản thông báo, khuôn dữ liệu đầy đủ, bối cảnh chung có ngày cụ thể, bảng đầu vào của `ref`, bảng nội dung HTML |
| ST-1 → ST-5 | Tách VD-8b và VD-8f, thêm ca cho MUT thiếu chỗ đỏ, JSON mẫu chạy được, chú giải mức test |
| Kiểm lại lượt 1 | Phần còn hở đã vào các mục trên; thêm VD-17b (rollback khi lỗi dòng con), VD-18b, VD-11d, dòng quay lui ở §7 |

## Xử lý readiness lượt 1

| Mã | Xử lý ở 0.4 |
| --- | --- |
| RD-1 | Nhận. Con số 75 ngày đúng; năm ngày Gmail phải nạp trước lượt quét đầu (§10) |
| RD-2 | Nhận, kiểm trên ràng buộc DB: quyền chuyển gói tính từ `grantedOn`. VD-6d |
| RD-3 | Nhận: thêm dòng tài khoản máy vào bảng nhóm, trước email công việc |
| RD-4 | Giữ nguyên phép so hiện có, tính cả ngày cuối. VD-6e |
| RD-5 | Nhận, kiểm trên `deploy-release.sh`: BE cũ có thể chạy lại trên schema mới. Cột cho phép `NULL`, đọc là bằng `responses`. VD-8g |
| RD-6, RD-7, RD-10, RD-11, RD-17 | Nhận: chốt đơn vị của trần 20, bảng chuyển phiên bản, dữ kiện VD, mã trả theo vai, ưu tiên của HTML |
| RD-8 | Nhận: thêm VD-11e cho lỗi đọc cờ trước khi khóa |
| RD-9 | Nhận: VD-14c kiểm số sự kiện và đúng tập cặp |
| RD-12 | **Không nhận.** Danh sách cho phép của một ngày đã qua không đổi. Công cụ bị bỏ khi gửi bổ sung nghĩa là hoặc ngày đó chưa từng có dòng của công cụ này, hoặc dòng cũ giữ `ref` không email, tức vẫn giữ seat. Không kết luận nào sai, nên không cần thêm trường vào biên nhận |
| RD-13 | Nhận: chỉ cờ đổi thì dùng chung một lần dựng lại với 409 |
| RD-14 | Nhận: chốt mốc đổi tài khoản. VD-33, 33b |
| RD-15, RD-16 | Nhận: sổ Claude lưu `ref` lúc nhận; Antigravity ghép theo `(store, event_id)` trên lượt đã đếm |

## Xử lý readiness lượt 2

Nhận cả mười điểm.

| Mã | Xử lý ở 0.5 |
| --- | --- |
| RE-1 | Đổi cột từ _chưa gắn_ sang _đã gắn_: BE cũ tăng số thì phần tăng tự thành chưa gắn. Phiên chính thử vét cạn 3375 bộ ba lần gửi, mọi thứ tự, và 3375 ca chen một lần ghi của BE cũ: không ca nào sai. VD-8h |
| RE-2, RE-3, RE-4, RE-5, RE-8 | Sửa chữ và dữ kiện của bảng thông báo, VD-11, 11c, 11d, 14c, 32, 37 |
| RE-6 | Mỗi `account/read` hợp lệ là một lần đọc, kể cả khi lượt thăm dò bị bỏ. VD-33c |
| RE-7 | Lịch đọc giữ tới khi gỡ ghi danh, không xóa theo ngày. VD-33d |
| RE-9 | Antigravity lấy email từ nhãn đã đối soát. Thêm ca vào VD-34 |
| RE-10 | HTML ghi _đã gửi trong yêu cầu_; VD-40 ghim Codex có trong danh sách cho phép |

## Xử lý readiness lượt 3

| Mã | Xử lý |
| --- | --- |
| RF-1 | **Không nhận** (Owner chốt `D25-17`). Ca nêu ra: BE 5B đã ghi 8 lượt đều gắn Gmail, rồi BE cũ nhận lại 8 lượt không kèm tài khoản. Tám lượt đó đã được quan sát là của Gmail, nên kết luận không giữ seat là **đúng**, không phải oan. Chỉ sai nếu log bị thay bằng lượt khác, đúng số hoặc ít hơn, đúng ngày đó, đúng lúc đang quay lui. Chặn BE cũ nhận dữ liệu thì mất đường khôi phục khi deploy hỏng, thiệt hơn nhiều |
| RF-2 | Nhận: câu mở đầu prompt viết thiếu nhóm đồng nghiệp; nghiệp vụ theo SPEC trước prompt |
| RF-3 | Nhận: thấy người dùng khác là đủ làm mốc, dù thiếu workspace. VD-33e |
| RF-4 | Nhận: phần chưa gắn tăng thì gửi lại cả ngày đã xong. VD-33f |
| RF-5 | Vắng cờ mới coi là `false` (`D25-16`); luật tắt → bật áp từng cờ. VD-11f |
| RF-6 | Viết đủ hai lô, tập cặp từng lô và trạng thái cuối của VD-14c |
| RF-7, RF-8, RF-9 | PLAN: trọn migration ở B1, liệt kê từng VD và vế MUT, cho sửa nơi gọi `snapshotOf`, tách cả chuỗi bước của máy `SV-LT-009` |

Đã đủ ba lượt readiness (`AGENTS.md` §4). Phần sửa sau lượt 3 do phiên chính tự kiểm.

## Sau readiness

- 25/12: Bước 0 của làn T đạt (SPEC §6).
- 25/12: PLAN viết lại thành bản 2.0 theo skill `writing-plans`, `planning-and-task-breakdown`: 14 task nhỏ, chữ ký giao giữa các task, năm điểm dừng, mục rủi ro. PLAN 1.x viết khi **chưa** nạp hai skill này. SPEC 0.7 thêm tiêu chí xong, giả định, ngoài phạm vi theo `spec-driven-development`.
