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

## Soát lại phần lịch, tự gửi trên bản 1.1 (11)

Opus `medium` thay Codex (`D25-24`). **Chưa sẵn sàng:** 2 Critical, 10 Required, 8 Nit. Phiên chính kiểm trên mã `98e45fe` hai Critical và RD-3, RD-5, RD-10(a)(d): đúng cả. Phần còn lại nhận theo lập luận của báo cáo. Xử lý ở SPEC 1.2, PLAN 1.2.

| Mã | Xử lý |
| --- | --- |
| RD-1 | Tách phép kiểm trước khi chạy và trong khi chạy; trong khi chạy không so `epoch`; so với tập đã đồng ý. VD-51b, 51c |
| RD-2, RD-3 | Thêm phạm vi hỏi `scope` và chỗ chờ thứ ba. VD-53f |
| RD-4 | Lý do dừng riêng `auto_send_off`, `paused`, không bật hộp hỏi. VD-53d |
| RD-5 | Tạo lại tối đa một lần. VD-53g |
| RD-6 | Tách `from_schedule` và `auto` |
| RD-7 | Bảng `result`, mã thoát, `awaitingTools` |
| RD-8 | `on` hỏi phiên trước; bản EXE chỉ nhận `off`; ô chỉ ở lượt gửi (`D25-28`) |
| RD-9 | Ngày bị từ chối luôn nằm trong _ngày chưa_. VD-54(e) |
| RD-10 | Đúng thư mục trạng thái; làm xong mới lưu câu trả lời; gỡ ghi danh xóa lịch (`D25-29`); `_ready()` theo tập |
| RD-11, RD-12 | Nguồn của _tạm dừng_; chữ của VD-50 |
| RD-N1 → N8 | Vào PLAN L1 → L4 và SPEC khoản 4, 7 |

## Soát prompt, PLAN, SPEC bản 1.2 và bản vá R10 (12)

Opus `medium` thay Codex (`D25-24`). **Chưa sẵn sàng:** 1 Critical, 18 Required, 8 Nit. Phiên chính đối chiếu từng điểm trên mã `98e45fe`: nhận cả 27. N-02 còn chạy lại trên đường thật; N-03 đo lại khi dựng bản vá mới. Xử lý ở SPEC 1.3, PLAN 1.3, `SPEC-5A` 0.9.19.

| Mã | Xử lý |
| --- | --- |
| N-01, N-27 | Kiểm lại đúng một lần, không bao giờ chờ người đăng nhập; công cụ chưa sẵn sàng bị loại khỏi lượt, công cụ còn lại vẫn gửi (`D25-33`). Thêm hạn chờ 10 phút, báo cáo không nêu: cửa sổ đăng nhập không có giới hạn giờ nên lượt vẫn có thể treo. VD-53g, 53i |
| N-02 | VD-118b dựng có `desktop-agents.json`, ra `tool_not_allowed`. Phát hiện thêm: nạp `desktop_agents` sai chỗ làm test đọc nhầm thư mục, ghi thành bẫy ở §10.11 |
| N-03, N-04 | Bước đổi về CRLF và lệnh kiểm ở F3; mã lỗi mới vào cả `WORKER_ERRORS` |
| N-05, N-08, N-16 | L3b: dựng lại cấu hình tạm; `refresh` theo tập đã đồng ý; `epoch` khác vé thì dựng lại. VD-51b(c), 51c, 51d |
| N-06, N-07 | `consume` trả lý do; quyền chạy lại mang dấu `resumed`. VD-53d, 53e |
| N-09 | `on_days_planned([])`, câu báo cáo dùng chung. VD-54(f) |
| N-10 | Khác đề xuất: sửa ngay trong `rebind_if_needed`, nơi mọi đường gắn lại đi qua. VD-53j |
| N-11 | `schedule_root`; thêm: `_load_preferences` đang bỏ mọi khóa lạ nên phải sửa cả ở đó. VD-55b |
| N-12 | Một nơi duy nhất gọi PowerShell cho lịch, bộ chặn trong `_profile_guard` làm trước tiên |
| N-13, N-15, N-17, N-26 | Thứ tự kiểm ở bản nguồn, bảng kết quả, VD-53h; `D25-34` |
| N-14 | Lượt có `scope` không gộp, chỉ đòi công cụ của nó. VD-53k |
| N-18, N-20 | Tách L3a → L3d; task Phần 1 đổi tên thành B1 → B15 |
| N-19 | Gắn lại trong cùng lần ghi danh ghi giờ mất lịch sử. VD-33l |
| N-21 → N-25 | SPEC §9, khoản 7; prompt |

## Soát bản 1.3 (13)

Opus `medium`, chỉ đọc (`D25-35`). **0 Critical, 12 Required, 6 Nit**; 27 điểm của lượt 12: 24 đóng, ba điểm (N-10, N-11, N-13) chưa đóng hẳn. Phiên chính kiểm trên mã, nhận cả 18. Xử lý ở SPEC 1.4, PLAN 1.4, `SPEC-5A` 0.9.20 và bản vá R10.

| Mã | Xử lý |
| --- | --- |
| S-01 | `RunConsent.excluded`; cách viết payload |
| S-02 | Bước `latest_upload` chuyển lên L3a, chỉ chặn lượt có `scope` |
| S-03 | Mã `binding_mismatch`, không xếp lại |
| S-04 | Nói rõ hàm cổng của bản nguồn và cách đọc từng kết quả |
| S-05, S-10 | Tệp hỏng ⟹ app coi là đang dừng; app mở lúc tạm dừng không tự hỏi |
| S-06 | `install(previous_root)` |
| S-07, S-08, S-09, S-16 | Nêu đích danh test cũ được đụng tới và phạm vi được đổi |
| S-11 | Lượt tự gửi không bị `selection_pending` chặn |
| S-12, S-17 | Sửa trong bản vá, có test: VD-115d, 119(b2) |
| S-13, S-14, S-15, S-18 | Sửa chữ |

Đã qua bốn lượt soát. **Không soát thêm**; các chỗ sửa ở 1.4 phiên chính tự đối chiếu với mã, chưa có người khác đọc.

## Lượt 14 — readiness bản 1.4, Codex `gpt-6.2-sol` high, 25/12/2026

[Báo cáo](14-readiness-1.4-codex-sol-2026-12-25.md): 2 Critical, 14 Required. 18 điểm của lượt 13: 17 đóng hoặc đóng phần chính. Phiên chính kiểm từng điểm trên mã.

| Điểm | Kết quả kiểm | Xử lý ở 1.5 |
| --- | --- | --- |
| S2-5 Critical | Đúng: `_save()` nuốt lỗi; gắn lại xóa tệp rồi mới ghi | Ghi dấu dừng **trước** khi xóa và chừa tệp đó; ghi lỗi thì chưa gắn lại. `_save` báo lỗi, thử lại mỗi nhịp |
| S2-13 Critical | **Hạ xuống Required.** Bộ test EXE chỉ xóa lịch trỏ đúng thư mục tạm, nên không đụng lịch thật. Đúng ở chỗ khác: prompt chưa cho sẵn khối hồ sơ giả, và EXE hỏi Windows thư mục hồ sơ | Khối lệnh đặt hồ sơ giả ở đầu mục An toàn; so mã băm cấu hình thật trước và sau mỗi lượt test EXE |
| S2-1, S2-16 | Đúng. Nguồn gốc là cho công cụ được thêm vào lượt đang chạy | Đơn giản hóa: tập của lượt chỉ thu hẹp; công cụ có thêm thì lịch kế gửi bù |
| S2-2, S2-10 | Đúng | L3a dùng worker giả, phần gửi thật sang L3b; app ghép `skippedTools` |
| S2-3 | Đúng: `may_record` từ chối khi ghi danh đã đổi | Chỉ trả cho người gọi, không ghi tệp của lần ghi danh mới |
| S2-4 | Một nửa. Bản nguồn vốn không kiểm tài khoản, giữ nguyên | Ghi rõ; EXE in đúng lý do khi bị từ chối trước lúc xếp hàng |
| S2-6 → S2-9 | Đúng | Bước chuyển lịch khi mở app; cờ `--scheduled`; `check_only`; bộ đếm 10 phút |
| S2-11, S2-12 | Đúng, có test tái hiện | Sửa bản vá, VD-115f, VD-119(d) |
| S2-14 | Không phải lỗi: tài liệu có trên `origin/dev` sau khi merge #328, prompt đã bắt kiểm trước khi làm. SHA của máy chủ thì cũ thật | Đổi SHA |
| S2-15 | Đúng | Ghi rõ chỗ được merge, VD mức W/E, đường dẫn skill |

## Lượt 15 — soát hẹp bản 1.5, Codex `gpt-6.2-sol` high, 25/12/2026

[Báo cáo](15-readiness-1.5-codex-sol-2026-12-25.md): 2 Critical, 7 Required. Bảy điểm S2 đóng, chín điểm còn sót một phần. Đã sửa ngay trong 1.5.

| Điểm | Kết quả kiểm | Xử lý |
| --- | --- | --- |
| S3-1 Critical | Đúng về mâu thuẫn, **không mất dữ liệu**: từng lô đã ghi checkpoint trước khi tiến trình bị đóng | VD cho phép `days` trống; hàm dừng riêng, không gọi `close()` |
| S3-2 Critical | **Không nhận mức.** Bộ gỡ chỉ đọc danh sách lịch, chỉ xóa lịch trỏ đúng thư mục tạm. Bộ test này đã chạy như vậy suốt 5A. Không có máy Windows thử riêng | Ghi rõ là có liệt kê lịch; thêm `GEMINI_CLI_HOME`; vẫn so mã băm |
| S3-3 | Đúng | Mọi lần tính lại đều giao với tập đã đồng ý và `autoSend.tools` đang lưu |
| S3-4 | Giữ cách kiểm chung của app, chỉ kết quả xét theo lượt; `check_only` được khẳng định trong VD | Sửa câu ở SPEC cho khớp PLAN |
| S3-5, S3-6 | Đúng | Thêm ba mã; tách kết quả gắn lại và kết quả của lịch |
| S3-7, S3-8 | Đúng, có test tái hiện | Sửa bản vá: cắt hai đầu cửa sổ; `rebuild_failed` chỉ trong lúc dựng lại |
| S3-9 | Như S2-14: đúng sau khi merge #328 | Không đổi |

Dừng soát ở đây: ba lượt gần nhất chỉ còn ca hiếm, và mỗi lần sửa chữ lại mở ra câu chữ mới. Các chỗ sửa sau lượt 15 chỉ có phiên chính đọc; `PATCH-R10.diff` có test và đột biến.

## Lượt sửa R1 sau review code (27/12/2026), SPEC §13

| Lượt                                                                            | Bản | Kết quả                                | Xử lý                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------------- | --- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [16](16-readiness-1.6-sua-R1-codex-sol-2026-12-27.md), Codex `gpt-6.2-sol` high | 1.6 | chưa sẵn sàng, 27 điểm                 | sửa ở 1.7. Bỏ: khóa liên tiến trình và so SID cho lịch (quá hiếm); tự chuyển lịch của bản nguồn (làm tay theo runbook)                                                                                                                                                    |
| [17](17-readiness-1.7-sua-R1-codex-sol-2026-12-27.md), như trên                 | 1.7 | chưa sẵn sàng, 11 điểm còn, 9 điểm mới | nhận hết, sửa ở 1.8. Điểm 12: không lưu thêm thư mục trạng thái, vì xóa lịch không cần so thư mục đó                                                                                                                                                                      |
| [18](18-readiness-1.8-sua-R1-codex-sol-2026-12-27.md), như trên, lượt cuối      | 1.8 | chưa sẵn sàng, 3 điểm còn, 3 điểm mới  | sửa 5 điểm ở 1.9, chỉ phiên điều phối đọc lại. **Không nhận** điểm _Critical_ ở VD-83(a): máy chủ giữ email cũ của `ref` nên đồng nghiệp được tính thêm một ngày dùng. Hướng này giữ seat, không thu hồi oan (`D25-8`), đúng thiết kế ở §6; sửa thì phải đổi hợp đồng API |
| [19](19-readiness-1.9-sua-R1-codex-sol-2026-12-27.md), như trên, Owner yêu cầu thêm | 1.9 | 5 điểm sửa đã đóng; không có ca phản chứng cho điểm không nhận ở VD-83(a); 3 điểm mới, đều ở Tool | sửa ở 1.10. Điểm _bấm tạm dừng lúc lô cuối_: chốt ngược đề xuất, giữ `COMPLETE`, vì mọi ngày đã gửi xong và báo _đã dừng_ là sai. VD-75 C: cho EXE đọc lịch thật khi máy không có lịch, không thêm cửa sau cho test |

## Lượt sửa R2 sau review R1 (27/12/2026), SPEC §14

Cả ba lượt chạy Codex `gpt-6.2-sol` high, chỉ đọc.

| Lượt | Bản | Kết quả | Xử lý |
| --- | --- | --- | --- |
| [20](20-readiness-1.11-sua-R2-codex-sol-2026-12-27.md) | 1.11 | chưa giao được, 22 điểm | viết lại §14 ở 1.12. Không nhận R-22 (phân loại lỗi SQLite theo mã): sau `D27-18` không còn đổi ngày được gửi. Chủ của thư mục cũ đã có luật ở §12.1 khoản 7, không hỏi lại Owner |
| [21](21-readiness-1.12-sua-R2-codex-sol-2026-12-27.md) | 1.12 | 6 điểm đóng, 4 Critical, 12 Required | nhận hết, sửa ở 1.13 |
| [22](22-readiness-1.13-sua-R2-codex-sol-2026-12-27.md), lượt cuối | 1.13 | 4 Critical, 8 Required, đều có câu thay ngắn | áp hết ở 1.14, chỉ phiên điều phối đọc lại, chưa soát độc lập. VD-74(b) ở §13 đổi mã lỗi vì mã cũ không có trong sản phẩm |
| [23](23-readiness-1.15-sua-R2-codex-sol-2026-12-27.md), soát hẹp, Owner cho thêm | 1.15 | 11/12 điểm cũ đóng; 1 Critical, 4 Required, đều ở câu chữ | áp hết ở 1.16; coder nhận bằng tin bổ sung vì đang làm theo 1.14 |

## Soát §15 (lượt sửa R3), 27/12/2026

Codex `gpt-6.2-sol` high, chỉ đọc.

| Lượt | Bản | Kết quả | Xử lý |
| --- | --- | --- | --- |
| [24](24-readiness-1.17-sua-R3-codex-sol-2026-12-27.md) | 1.17 | 9 Required | nhận hết, sửa ở 1.18 |
| [25](25-readiness-1.18-sua-R3-codex-sol-2026-12-27.md) | 1.18 | 7/9 điểm cũ đóng phần luật; còn 10 Required, đều có câu thay ngắn | áp hết ở 1.19, chỉ phiên điều phối đọc lại, chưa soát độc lập |

## Soát §16 (lượt sửa R4), 27/12/2026

Codex `gpt-6.2-sol` high, chỉ đọc.

| Lượt | Bản | Kết quả | Xử lý |
| --- | --- | --- | --- |
| [26](26-readiness-1.20-sua-R4-codex-sol-2026-12-27.md) | 1.20 | 1 Critical, 10 Required | R-01 không nhận: prompt ghi 1.21 vì đó là bản sẽ vào `dev`. Mười điểm còn lại nhận hết, sửa ở 1.21 |
| [27](27-readiness-1.21-sua-R4-codex-sol-2026-12-27.md) | 1.21 | 5/10 điểm cũ đóng hẳn, 6 Required, đều có câu thay ngắn | áp hết ở 1.22, chỉ phiên điều phối đọc lại, chưa soát độc lập |
