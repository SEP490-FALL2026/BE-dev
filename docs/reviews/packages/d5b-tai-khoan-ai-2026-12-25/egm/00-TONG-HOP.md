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

## EGM lại trên bản 0.8 — ba vòng chính (06)

Codex `gpt-6.3-astra` high, một lượt, chỉ đọc. Bản 0.8 được soát lại nghiệp vụ nên chạy EGM lại từ đầu theo yêu cầu của Owner. Phiên chính kiểm lại trên BE `369d98dcb` và Tool `98e45fe`.

| Mã | Xử lý ở SPEC 0.9, PLAN B 3.1, PLAN T 1.1 |
| --- | --- |
| DS-1, RN-1, RN-19, RN-20 | Nhận, nặng nhất: bằng chứng và sự kiện chỉ nói tới _chủ_ nên bỏ sót người nhận ra nhờ ánh xạ hay email công việc. Mọi nơi dùng **người được tính**. VD-14f, VD-5h sửa dữ kiện |
| DS-2, HO-1 | Giữ mọi ánh xạ đang hiệu lực, viết rõ lý do: ánh xạ chỉ sinh ra từ báo cáo của hãng (kiểm trên `identity.service.ts`, `vendor-import-people.service.ts`), tức là tài khoản công ty |
| HO-2, RN-21 | Nhận: IT đã gỡ thì không tự khớp lại, theo `FR-4.6` và `judgeIdentity`. VD-5j |
| HO-3, §1.2 của báo cáo | Bỏ câu _hai nơi không kết luận khác nhau_; ghi rõ ba điểm cố ý khác |
| DS-3, HO-5, RN-3 | Owner chốt `D25-21`: chờ lượt quét tuần. VD-14h |
| DS-4, HO-4 | Owner chốt `D25-22`: xóa hết |
| DS-10, HO-10 | Owner chốt `D25-23`: giữ bản xác nhận |
| DS-5, DS-6, DS-7, DS-8, DS-9, DS-11, DS-12, DS-16, HO-6, HO-8, HO-9, HO-12 | Sửa chữ cho đúng hành vi. Không đổi luật Owner đã chốt; phạm vi xem của IT giữ như hiện nay |
| HO-7 | Không đổi: MF-5 đang tính ngày dùng theo người và ứng dụng cho mọi nguồn, 5B giữ nguyên |
| DS-13, CD-32, RN-11 | Nhận: định nghĩa mốc trên khoảng đã lưu, thêm giờ _mất lịch sử_. VD-33g |
| DS-14, DS-15, RN-12, RN-13 | Nhận: hai email một `ref`, email sai dạng thì gửi `null`; `ref` dùng mã công cụ gửi máy chủ. VD-32c |
| CD-1 → CD-20, RN-4, RN-5, RN-7 | Nhận, đưa vào từng task của PLAN B. RN-7: bỏ _số người_ khỏi nhật ký, BRD chỉ đòi số bản ghi và thời điểm. CD-19: dòng từ chối không gắn đăng ký để nhánh 6 tháng xóa |
| RN-6 | Nhận: lấy ngày nghỉ ở `organization_change_announcements` (`EMPLOYEE_LEFT`), có cho cả người chưa xếp phòng. Cách này lấy từ thiết kế I5 của Đợt 6. VD-19c |
| CD-21 → CD-25, RN-8, RN-9, HO-11 | Nhận. Cách sửa nợ số 97 gọn hơn đề xuất: seat mẫu ghi email công ty của fixture, hộp thư thật chỉ để đăng nhập |
| CD-27, CD-28, RN-10, RN-37 | Nhận: cờ gắn với số thứ tự lần hỏi phiên; chưa có cờ thì không mở sổ. VD-30b |
| CD-29, CD-30, CD-31, RN-38 | Nhận: ba đường đọc tài khoản Codex, lấy mã người dùng trước khi loại vì thiếu email. VD-33h |
| CD-33 → CD-41, RN-14, RN-39 | Nhận, đưa vào từng task của PLAN T. VD-36c |
| CD-42, RN-26, RN-40 | Nhận: HTML dựng từ các lô đã nhận. Thêm vế HTML vào VD-35b |
| CD-43, RN-15, RN-16, RN-17 | Nhận phần chữ; RN-15 và RN-17 SPEC §6, §7 đã nói |
| RN-22, RN-23, RN-27, RN-28 | Nhận 22, 23, 28: VD-5k, 16d, 36c. RN-27 đã có ở VD-7b và ca cuối PLAN B §4 |
| RN-24, RN-25 | Đã có: VD-14 đọc Minh trên máy Lan; VD-35b(a) và bước đầu của U1 |
| RN-29 → RN-36, RN-41, RN-42 | Nhận: dời phần kiểm về đúng task; làn T chờ làn B qua điểm dừng 4 |
| RN-18 | Đúng, hết khi PR tài liệu được merge |

## Bốn vòng nhẹ trên bản 0.9 (07)

Codex `gpt-6.2-sol` high, một lượt, chỉ đọc. Phiên chính kiểm trên mã; xử lý ở SPEC 0.10, PLAN B 3.2, PLAN T 1.2.

| Mã | Xử lý |
| --- | --- |
| IC-1 | Nhận, bằng cách gọn hơn đề xuất: số ngày lưu ở cột riêng `other_account_days`, không thêm khóa vào JSON. Kiểm trên `ghost-seat-evidence.json.ts`: khuôn là `strictObject`, còn `labels` là danh sách chữ tự do. Quay lui BE không còn làm hỏng bảng đề nghị |
| IC-2 | Nhận: cổng so lại cờ của vé đang giữ. Kiểm trên `check_cached`: hiện chỉ so `epoch` và ghi danh. VD-30b, MUT-20 |
| IC-3 | Nhận: quyết gửi bổ sung sau khi cắt 20. VD-36c(c) |
| ZO-1 | Nhận: VD-41, đi từ bản EXE tới màn trưởng phòng |
| ZO-2 | Nhận: T14 thuộc phần bắt buộc, kiểm sớm VD-2b sau T11, dựng DB trên `LOCAL_TEST` |
| ZO-3 | Không đổi: PLAN đã dùng chung một chỗ nhận biên nhận (`_record_batch` và `on_days_accepted`) |
| CO-1 → CO-3 | Nhận: chốt mốc khi không có khoảng trước, so theo cặp mã, dùng giờ đọc cuối. VD-33i, 33j |
| CO-4 → CO-7 | Nhận: điền dữ kiện còn thiếu cho VD-5h, 5k, 6c, 14f, 14g, 16d, 19c, 32c, 35b, 36c; thêm mã 7 vào bảng HTML |
| CO-8 | Không đổi: khối luật cứng chép nguyên từ mẫu chung, theo `AGENTS.md` §4. Thêm liên kết SPEC-5A |
| ST-1 → ST-4, ST-6 → ST-8 | Nhận: điều kiện bắt đầu, chủ của từng phần VD, biến ZIP cho test EXE, phạm vi chạy trên máy, người làm `Docs` |
| ST-5 | Nhận một phần: dời các vế chưa chạy được ở task đang ghi. MUT-9 giữ ở T12 vì VD-14 chỉ chạy trọn ở đó |
| ST-9, ST-10 | Nhận phần chữ và quy ước tên test |

## Readiness lượt 1 trên bản 0.10 (08)

Codex `gpt-6.2-sol` high. Xử lý ở SPEC 0.11, PLAN B 3.3, PLAN T 1.3.

| Mã | Xử lý |
| --- | --- |
| RX-1 | Nhận: mọi lần ghi sổ và tra email đi qua cổng với vé của lượt. VD-30b phần sổ |
| RX-2 | Nhận: khoảng phân biệt theo cả mã người dùng và `ref`. VD-33k |
| RX-3 | Nhận, bằng cách không thêm trường: `ref` có hai email thì không gửi, lượt thành chưa gắn; luật _phần chưa gắn tăng thì gửi lại_ lo ngày đã xong. VD-32c(a) |
| RX-4 | Phần `origin/dev` hết khi merge PR tài liệu. Mốc mở làn T: làn B xong hết |
| RX-5 | **Không đổi luật.** Câu Owner chọn ghi rõ _một công cụ trong một ngày trên một máy_; bảng §9 và sổ quyết định viết tắt nên gây hiểu nhầm, đã viết lại |
| RX-6 | Ghi vào §7, không thêm cơ chế: chỉ xảy ra khi quay lui kéo dài qua một lượt quét tuần, và số này không quyết thu hồi |
| RX-7, RX-8, RX-14, RX-15, RX-16, RX-17, RX-18 | Nhận: sửa tệp, chữ ký, dữ kiện VD. Email cá nhân mẫu dùng tên miền `.example` để không trùng hộp thư thật |
| RX-9, RX-10, RX-11, RX-12, RX-21 | Nhận: VD-5l, 6f, 12b, `ref` đối chứng ở VD-7b, ca đổi tên miền ở T7 |
| RX-13 | Không thêm ca: `D25-21` đã nhận lượt tuần bù. VD-14h chứng minh lượt tuần xử đúng theo ánh xạ mới |
| RX-19, RX-20, RX-22, RX-23 | Nhận: giao từng vế MUT và từng phần VD về đúng task |
| RX-24, RX-25 | Nhận: Neon không tự ghi đạt VD-40, 41; mã làn B chỉ merge khi `QĐ` mới đã ở `Docs` |

## Readiness lượt 2 trên bản 0.11: chưa có kết quả

25/12: Codex hết credit giữa lượt, không có báo cáo. Phiên chính tự kiểm: chạy mô phỏng thuật toán mốc đổi tài khoản cho VD-33, 33b, 33e, 33g, 33i, 33j, 33k và ba ca biên, phép gộp của VD-32c(a), tất cả đúng kỳ vọng; đối chiếu bằng script mọi VD và từng vế MUT đều có task nhận. Owner chọn giao **làn B** trước. Lượt 2 chạy lại khi Codex có credit, **trước khi giao làn T**.

## Readiness lượt 2 trên bản 0.11 bằng Opus (09)

Opus `medium` thay Codex đang hết credit, theo lời Owner ngày 25/12. 0 Critical, 4 Required; phiên chính kiểm trên mã, cả bốn đều đúng. Xử lý ở SPEC 0.12, PLAN B 3.4, PLAN T 1.4.

| Mã | Xử lý |
| --- | --- |
| RY-1 | Nhận: Owner chọn trả đủ mọi tài khoản của ngày, không trần (`D25-25`). Khai vào sổ của gate |
| RY-2 | Nhận: email công việc chuẩn hóa bằng `normalizeEmail`, khớp cột DB |
| RY-3 | Nhận: `AiUsageRepo` mở giao dịch `RepeatableRead` nhận `work(tx)` |
| RY-4 | Nhận: Tool dùng đúng mẫu email của `openapi.json`. Đã chạy `z.email()`: `rd/lan@…`, `lan&minh@…`, `a..b@…` đều bị từ chối |

Phần sửa sau lượt này do phiên chính tự kiểm, chưa có lượt độc lập thứ ba.

## Gộp thành một bộ (25/12, `D25-26`)

Owner muốn một SPEC, một PLAN cho mọi việc còn lại của Đợt 5. Các báo cáo ở trên nhắc tên tệp cũ:

| Tệp cũ | Nay ở |
| --- | --- |
| `SPEC-5B.md` 0.12 | `SPEC-DOT-5.md` §0 → §11 |
| gói T3 của `SPEC-5A` §3.5 | `SPEC-DOT-5.md` §12 |
| `PLAN-5B.md`, `PLAN-5B-T.md` | `PLAN-DOT-5.md` Phần 1, Phần 3; Phần 2 viết mới |
| `PROMPT-5B-B.md`, `PROMPT-5B-T.md` | `PROMPT-DOT-5.md` |

§12 và Phần 2 của PLAN phiên chính viết theo mã `98e45fe` (luật gốc đã qua EGM của `SPEC-5A`), soát độc lập ở mục dưới.

## Soát độc lập phần lịch, tự gửi trên bản 1.0 (10)

Opus `medium` thay Codex. 2 Critical, 8 Required; phiên chính kiểm trên mã `98e45fe`, nhận cả mười. Xử lý ở SPEC 1.1, PLAN 1.1.

| Mã | Xử lý |
| --- | --- |
| LX-1 | Bỏ tự gửi không đi qua cổng quyền thu, làm được cả khi mất mạng. VD-52b |
| LX-2 | Định nghĩa phép so cho từng loại lượt; lượt tự gửi còn xem `autoSend`. Bỏ giữa lượt thì dừng trước lô kế. VD-53d |
| LX-3, LX-4 | Ô chờ riêng, tự duyệt ở `tick()`, dấu `scheduled` đi trọn đường, tệp trạng thái theo yêu cầu của lịch |
| LX-5 | Chỉ đòi công cụ của lượt sẵn sàng. VD-53 |
| LX-6 | Chép lại định nghĩa tập công cụ của lượt; truyền công cụ người dùng đã chọn, không phải tập đã lọc. VD-51(b) |
| LX-7 | Chọn ô tự gửi thì hợp với `tools` cũ. VD-53(b) |
| LX-8 | Chạy lại sau khi gắn bản cài giữ nguyên lời đồng ý. VD-53e |
| LX-9 | Thêm danh sách ngày định gửi; mã 6 thì app nhận báo cáo mới. VD-54 |
| LX-10 | Thêm câu email được đọc và lưu tại máy; thêm màn ghi danh vào L4 |
| Nút _Tạm dừng lịch_ | Owner chọn: tạm dừng thì không tự gửi (`D25-27`) |
| Bản nguồn, công cụ mới | Bỏ qua và ghi vào tệp trạng thái, theo đúng hướng _không hỏi được thì không gửi_ của khoản 4 |

Chưa soát lại bản 1.1.
