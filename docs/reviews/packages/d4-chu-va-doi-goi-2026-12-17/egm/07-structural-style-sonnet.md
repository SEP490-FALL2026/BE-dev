# EGM Đợt 4 — 07-structural + style (Sonnet, SPEC/PLAN 0.2) — nguyên văn

> Ghi chú điều phối: lượt này đọc bản 0.2 khi các dòng bảng R5 (§1, VD-13, MUT-6/7, làn T, PLAN T5) **chưa** được ghi do lỗi thay chuỗi của điều phối; đã ghi bổ sung ngay sau. Điểm B1 và m7 dưới đây phần lớn do lỗi đó.

Kết quả review SPEC.md và PLAN.md Đợt 4 (bản 0.2), theo vai egm-structural cộng checklist egm-style. Tôi đã đọc cả hai tệp, gói mẫu SPEC d3b và hai persona. Tôi không đọc PLAN d3b, nên phần PLAN chỉ đối chiếu với SPEC D4.

Đường dẫn gốc: `D:/FPT/FALL2026/Code/_docs-1217/docs/reviews/packages/d4-chu-va-doi-goi-2026-12-17/`. Gọi tắt: SPEC = `SPEC.md`, PLAN = `PLAN.md`.

Về mức độ: egm-structural và egm-style dùng "Nit", yêu cầu của bạn dùng "Minor". Tôi ghi "Minor".

Kết luận: chưa đủ để giao code. Có 3 Blocker (B1–B3). Bốn việc cần làm trước:

1. Đưa R5 vào đủ bộ: phạm vi, VD, MUT, task.
2. Lập bảng mã lỗi và chốt chỗ lưu `mode = IN_PLACE`.
3. Chốt ca (d) và cơ chế nhận biết "đổi tại chỗ" khi hoàn tất cấp.
4. Bỏ các chỗ "hoặc" và "EGM kiểm" mà coder phải tự chọn.

## Blocker

**B1. R5 có luật nhưng thiếu ở mọi nơi khác, và PLAN tham chiếu cái không có.**

- Vị trí: SPEC §1 (bảng phạm vi chỉ có R1–R4, R9), §2 (heading "R1–R4" và "R9"), §3.R5, §5 (VD-11, VD-12 chỉ phủ R1–R4), §6 (MUT-1..5), §7. PLAN dòng 16 ("sau T5", "MUT-6, MUT-7 (R5)"), PLAN §Làn T (T1–T4).
- PLAN nhắc "T5", "MUT-6", "MUT-7" nhưng SPEC không có MUT-6/7 và PLAN không có T5.
- R5 sửa logic `resolveRange` nên cần test ngày biên, nhưng không có VD nào.
- Các biên tối thiểu cần có VD: `from` = 29/02 (năm nhuận), `to` = ngày cuối cùng được phép, `to` = ngày cuối + 1, và `from` = 01/03.
- Đề xuất: thêm R5 vào §1 và §2; thêm VD-n và MUT-6/7 vào SPEC; thêm task T5 (R5) vào PLAN; nhắc VD-12 là R4 chứ không phải R5.
- Đề xuất thêm: giải thích vì sao đánh số nhảy từ R5 sang R9, hoặc đánh số lại.

**B2. Thiếu bảng mã lỗi, và chỗ lưu kết quả/audit mới mâu thuẫn với "không migration".**

- Vị trí: SPEC §3.R9.2–R9.5, §4, §5 (d3b có §4 "Bảng mã lỗi").
- Ba mã mới nằm rải rác trong văn xuôi: `SWITCH_IN_PLACE_NOT_READY`, `SWITCH_SOURCE_BUSY`, `SWITCH_RESTORE_NO_SEAT`. Chưa có HTTP status, `details` ghi từng phần.
- `details.reason` có 3 giá trị `NOT_OPEN`, `STARTED_TODAY`, `ROLE_RIGHT` nằm ở hai điểm (a) và (c). Chỉ 2 trong 3 giá trị có VD (VD-5 phủ `STARTED_TODAY`; VD-4 phủ `SWITCH_SOURCE_BUSY`). `NOT_OPEN` và `ROLE_RIGHT` không có VD.
- R9.4 ghi "kết quả `mode = 'IN_PLACE'`" nhưng không nói lưu ở đâu, kiểu gì.
- Nếu đó là enum Prisma/Postgres thì cần migration, trái với §4 "Không có". Audit action `LICENSE_ASSIGNMENT.REOPENED` mới cũng cần nói rõ có chạm enum DB hay không.
- Đề xuất: thêm bảng mã lỗi (HTTP | Mã | `details` | Khi) như d3b §4, kèm thứ tự ưu tiên. Ghi rõ kiểu lưu của `mode` và `REOPENED`, hoặc sửa §4. Thêm VD cho `NOT_OPEN` và `ROLE_RIGHT`.

**B3. R9 có ca không xử lý được và cơ chế mơ hồ ở vùng nhạy cảm (tiền, quyền, thu hồi, khóa).**

- Vị trí: SPEC §3.R9.2(d), R9.4, R9.5, R9.8.
- (d) "Dòng của gói mới khác dòng của L (GH-1 đã bảo đảm khác gói)". Câu mở đầu R9.2 nói vi phạm ⟹ 409, nhưng (d) không có mã lỗi. "GH-1" không định nghĩa trong SPEC.
- R9.4: "quyền nguồn đã kết thúc bởi chính Request này" — không nói bằng cách nào `afterGrantCompleted` nhận ra. Nếu đọc audit thì có thể gây khớp nối module; nếu dùng cột thì liên quan B2.
- R9.5: nêu điều kiện "chỉ khi `valid_until` vẫn là ngày do bước 3 ghi…" nhưng không nói khi không thỏa thì làm gì (bỏ qua, báo lỗi hay ghi log).
- R9.8: "EGM kiểm có ca cùng thuê bao nào nằm ngoài §R9.1 không … có ⟹ giữ mã". Đây là việc của reviewer đẩy sang coder, nên không xác định được code cuối. §9 D4-9 có điều kiện tương tự ("nếu … EGM kiểm"). S5 trong PLAN dựa vào điều kiện đó.
- Đề xuất: ghi mã lỗi cho (d). Định nghĩa GH-1 hoặc thay bằng tham chiếu cụ thể. Chốt cơ chế nhận biết ở R9.4, và chốt hành vi khi R9.5 không thỏa. Điều phối chạy kiểm R9.8 trước khi giao (liệt kê ca ngoài R9.1: hàng chuỗi chưa bắt đầu, ghế dịch vụ…) rồi ghi kết quả vào SPEC dưới dạng khẳng định, không để mệnh đề điều kiện.

## Major

**M1. Thiếu khối vùng nhạy cảm, luật cứng và "số dòng chỉ để tra".**

- Vị trí: SPEC phần đầu (blockquote), §2.
- d3b nói rõ gói thuộc vùng nhạy cảm, số dòng chỉ để tra nhanh, và coder tìm lại theo tên hàm. D4 có rất nhiều `file:line`, nhưng khối đầu SPEC không có lời nhắc này (luật cứng chỉ ở PLAN).
- R2 dùng "GAP vùng thường", cụm "vùng thường" không định nghĩa, trong khi R9 là vùng nhạy cảm.
- Đề xuất: thêm vào blockquote đầu SPEC "Luật cứng", "vùng nhạy cảm (R9) / vùng thường (R1–R5)", và "số dòng chỉ để tra nhanh".

**M2. SPEC thiếu §khóa/lịch test, §kiểm-dừng và §lịch sử, nên R9 không có test đua khóa.**

- Vị trí: SPEC §3.R9.7, §5, §6; PLAN §Rủi ro dòng 34.
- d3b §8 có thứ tự khóa và lịch test 2 connection, §9 "Kiểm, dừng", §10 "Lịch sử". D4 chỉ có thứ tự khóa trong R9.7, không có VD đua khóa nào.
- Rủi ro đầu của PLAN ("Hai đường ghi seat cùng dòng") ghi biện pháp "VD-8", nhưng VD-8 là ca hết seat khi mở lại `L`, không phải ca đua khóa.
- Rủi ro thứ hai của PLAN ("Mở lại `L` sai hàng") nói giảm bằng điều kiện R9.5, nhưng không có VD hay MUT nào kiểm điều kiện đó.
- Đề xuất: thêm VD đua khóa (hai Request cùng dòng, đổi tại chỗ song song với cấp khác), thêm VD và MUT cho điều kiện `planSwitchRequestId` của R9.5. Thêm §Kiểm/dừng và §Lịch sử đúng thứ tự mục d3b (mục 0–10).

**M3. Cột "Mức" của bảng VD không có chú giải, và VD-11/VD-12 không đúng khuôn Cho/Khi/Thì.**

- Vị trí: SPEC §5.
- Giá trị `I`, `U`, `U (drift)` không được giải thích. Bảng VD của d3b không có cột "Mức"; nếu giữ cột này, cần chú giải.
- VD-11 và VD-12 có "Cho" là tên mục (`R1–R3`, `R4`), không phải trạng thái dữ liệu.
- VD-9 có "Cho" là một hành động ("Đổi gói sang gói ở thuê bao khác `S2`").
- Đề xuất: thêm một dòng chú giải ngay dưới bảng (`I` = integration, `U` = unit, drift = kiểm OpenAPI). Viết lại VD-9/11/12 theo đúng khuôn. Tách VD-11 thành VD riêng cho R1, R2, R3 để mỗi VD một assertion rõ.

**M4. Thuật ngữ trùng ký hiệu, nhiều thuật ngữ chưa định nghĩa.**

- Vị trí: SPEC §0, §3.R9, §5.
- Ký hiệu `S` được dùng cho "làn S", "thuê bao `S`" (§5 mặc định) và "thuê bao đích `S`" (R9.1). Ký hiệu `L` là "quyền nguồn L", nhưng §5 dùng `L1`, `L2` làm tên dòng thuê bao. Một người mới đọc §5 sẽ nhầm `L1` với `L`.
- Chưa có trong §0: K2, seat-tháng, "Trống" (trạng thái seat), tác vụ sống, Request đổi gói, `forwardSubscriptionsHeldFrom`, FB-n, BACKLOG 108, GH-1, EGM.
- §0 định nghĩa "Đổi tại chỗ" bằng "R3 Đợt 3", trùng tên với R3 của SPEC này (tham số).
- Đề xuất: đặt tên khác cho dòng thuê bao (`D1`, `D2` hoặc `LINE-A`, `LINE-B`) và cho thuê bao (`TB`). Bổ sung các thuật ngữ trên vào §0. Đổi "R3 Đợt 3" thành "R3 của SPEC Đợt 3".

**M5. Dùng "seat" / "ghế" không nhất quán, trái D4-3.**

- Vị trí: SPEC §3.R2 dòng 19, §3.R3 (dòng 88 và 89), §3.R9.
- D4-3 quy định "seat" mọi nơi trong chữ thông báo. Nhưng nhãn mới ở R3 vẫn dùng "ghế" ("Số ngày chưa xét ghế mới cấp", "thu hồi ghế ít dùng"). R9 dùng "Seat của `L` về _Trống_" và "dòng cũ hết seat".
- Chưa nói rõ D4-3 chỉ áp cho chữ thông báo hay cả nhãn tham số và audit. Lõi vấn đề là phạm vi quy tắc chưa nêu.
- Đề xuất: ghi vào §0 hoặc R2 rằng D4-3 áp cho (liệt kê) chữ thông báo, nhãn audit, nhãn tham số. Rà lại R3 theo đó.

**M6. Mẫu mô tả tham số ở R3 không khớp ví dụ chính của chính nó.**

- Vị trí: SPEC §3.R3 dòng 87–88.
- Mẫu: "<Việc gì> — <đơn vị> — <tính từ mốc nào> — <áp cho ai/luồng nào>." Mô tả `REVOCATION_DUE_WORKING_DAYS` ở dòng 88 là câu văn xuôi, không theo mẫu, và dùng placeholder "X".
- Hai tham số (`:330`, `:345`) được gán cùng một nhãn "Lịch chạy quy tắc phát hiện lãng phí (dữ liệu sử dụng)" nên không phân biệt được.
- Nhãn `:199` "Hạn thu hồi thường" xuất hiện ở §2 nhưng §3 không nêu sửa hay giữ.
- Đề xuất: viết lại mô tả `REVOCATION_DUE_WORKING_DAYS` đúng bốn thành phần của mẫu. Đặt nhãn phân biệt cho `:330` và `:345`. Ghi `:199` "giữ".

**M7. Chỗ "hoặc" hoặc ra lệnh mâu thuẫn để coder tự chọn.**

- Vị trí: SPEC §3.R5.2; §3.R2 (đoạn mở đầu); PLAN S3; PLAN S1.
- R5.2: "cùng tệp policy hoặc `src/core/business-date.ts` nếu dùng chung — chọn tệp policy, không đụng `core`". Câu tự mâu thuẫn. Chỉ giữ vế quyết định: đặt trong tệp policy.
- R2: "coder đối chiếu bằng `git grep` … lệch ⟹ GAP". Đây là luật mở, nhưng nguồn chuỗi cũ là "theo research" (không kiểm).
- PLAN S3: "luồng thất bại (`assignment.service.ts:344-355` và nơi gọi)" — "nơi gọi" không xác định. PLAN S1 "thay ném lỗi bằng nhận biết đổi tại chỗ + điều kiện" chưa nêu tệp helper nào mới.
- Đề xuất: bỏ vế "hoặc". Liệt kê rõ tệp cho S3 theo `git grep` trước khi giao. Đánh dấu từng chuỗi cũ của bảng R2 là đã kiểm trên `787e8af0f` (hoặc nêu số chuỗi chưa kiểm).

**M8. Tham chiếu chéo trỏ vào mục không tồn tại, và heading không đánh số.**

- Vị trí: SPEC dòng 61 ("bảng §3.R2"), dòng 87 ("§9 D4-2" ổn), dòng 119 ("§R9.1", "§R9.1–R9.3"), dòng 148 ("§R9.2 b"); PLAN ("SPEC §3.R2", "R9.1–R9.3, R9.7", "SPEC R2 #n").
- Heading H3 của §3 là "R1 — …" không có số, nên không có "§3.R2" hay "§R9.1". d3b dùng "3.1.", "3.2." và tham chiếu "§3.1 bước 3". Heading H3 của §2 ("R1–R4", "R9") cũng khác kiểu với §3.
- Đề xuất: đánh số H3 theo mẫu d3b (3.1 R1, … 3.6 R9) và thống nhất cách tham chiếu ("§3.6 bước 2(b)"). Sửa các chỗ tham chiếu trong SPEC và PLAN.

**M9. PLAN thiếu các khối đã có trong gói mẫu và vài task trống.**

- Vị trí: PLAN toàn tệp.
- Không có mục "Bắt đầu" (SHA, tên nhánh, người nhận). SPEC ghi nền `787e8af0f` nhưng điều kiện bắt đầu là sau Đợt 3/3b merge, SHA sẽ cũ.
- Nhánh: chỉ nêu `feat/d4-chu` cho lane T; lane S không có nhánh. MUT dùng chung `mut/d4-<n>` giữa hai lane.
- Không có allowlist tệp theo task (d3b có, cho vùng nhạy cảm). Cột "Tệp" của lane S đang gần như allowlist nhưng không nói là allowlist; lane T dùng ký hiệu `{...}` và "các tệp ở bảng".
- S4 là task "không sửa mã tiền" (không phải việc làm). S5 cột Test là "—" dù SPEC yêu cầu sửa spec. S2, S3 không nêu tệp test.
- Không có task cập nhật tài liệu §8 SPEC (tài liệu API cho FE, QĐ mới thay `QĐ-127e`, sửa `QĐ-115j`).
- Bảng Rủi ro chỉ có lane S; lane T (đổi chuỗi hàng loạt làm vỡ 6 spec) không có.
- Đề xuất: thêm mục "Bắt đầu" và allowlist; đặt tên nhánh cho lane S; gộp S4 vào mô tả VD-10; thêm task tài liệu; thêm rủi ro lane T.

## Minor

- **m1. Tiêu đề H1 quá dài** (SPEC dòng 1). Nó chứa tên, bản, trạng thái, ngày và trích dẫn quyết định. Đề xuất: giữ tên + bản + ngày; chuyển trạng thái xuống blockquote.
- **m2. Thiếu §Lịch sử, và chuỗi "bản 0.1…" như d3b** (SPEC cuối). Khối trạng thái đầu SPEC chỉ nói "bản 0.2". Đề xuất: thêm mục lịch sử cuối tệp.
- **m3. Đường dẫn không đầy đủ trong bảng R2.** Dòng 2, 10, 11, 14 dùng "cùng tệp", và dòng 1 dùng `notifications/…/` có dấu "…". Dòng 4 gộp 6 vị trí ở hai tệp. Đề xuất: ghi đường dẫn đầy đủ hoặc tách thành các hàng riêng.
- **m4. Chuỗi cũ có dấu "…" trong ô.** Hàng 12, 13, 14, 16 của bảng R2 ("Mở sai lệch đối soát hóa đơn…", "Thay thế đề xuất… bởi hồ sơ mới hơn"). Coder không thể khớp chính xác (`git grep` cần chuỗi đầy đủ). Đề xuất: ghi nguyên chuỗi.
- **m5. Hàng 14 và hàng 17 của bảng R2 pha trộn nhiều chuỗi hoặc ghi chú trong một ô.** Hàng 17 là "giữ, thêm hậu tố". Hàng 19 gộp nhiều tệp và không có chuỗi cũ. Đề xuất: mỗi hàng một chuỗi cũ và một chuỗi mới, quy tắc chung đặt ở đoạn trên bảng.
- **m6. Tên nhãn R2 #17 giữ "ân hạn"** trong khi R3 nêu "bỏ chữ Ân hạn" (phạm vi dòng 24). Ghi rõ ngoại lệ này là dữ liệu cũ.
- **m7. R4 trong §1 liệt kê `MAX_RANGE_DAYS`** nhưng §3 xử lý `MAX_RANGE_DAYS` ở R5. Sửa §1 cho khớp §3.
- **m8. Cụm từ không nhất quán cho R5:** "khoảng ngày tối đa 1 năm theo lịch", "một năm lịch", "1 năm", "tối đa 1 năm". Chọn một cụm chuẩn.
- **m9. VD-7 (hủy) chỉ ghi "như VD-6".** Thiếu biến thể hết seat khi hủy (R9.5 áp cho cả hủy). Thêm VD hoặc ghi rõ VD-8 áp cho cả hai.
- **m10. Câu "một báo cáo của hãng phủ tối đa 1 năm tính cả năm nhuận" (SPEC §2 dòng 41).** Đây là lời giải thích về `MAX_RANGE_DAYS`, không có nguồn đo. Đề xuất: hoặc dẫn nguồn, hoặc xóa.
- **m11. Mốc nguồn** "Nguồn research: `.dev/docs/d4-…/RESEARCH-OPUS-CHU-MAN-HINH.md` (subagent Opus…)" — đường dẫn tương đối, người ngoài đọc không biết là tệp có trong repo hay không. Ghi rõ vị trí tệp (hoặc đưa vào tài liệu).
- **m12. "Đ4" viết tắt trong tiêu đề** và `D4-n` ở §9 không nêu liên hệ với mã `D16-AU`/`D16-AV` (D4-4 ↔ `D16-AV`?). Thêm cột "Mã quyết định gốc" vào bảng §9 hoặc ghi chú.
- **m13. "A:", "C:"** ở D4-1 và D4-4 tham chiếu phương án không có trong tài liệu. Ghi rõ nội dung phương án đã chọn (D4-4 đã có nội dung đủ; D4-1 thì chỉ nhắc "A:").
- **m14. D4-7 viết "tác vụ thu hồi khác"**, trong khi R9.2(b) viết "mọi nguồn". Thống nhất thành "mọi nguồn".
- **m15. §1 bảng phạm vi cột "Migration" chỉ chứa "không"** (trùng §4). Có thể bỏ cột.
- **m16. Đoạn "Không có phần BE" (SPEC dòng 28) quá dài**, nhiều ý ngăn bằng dấu `;`. Chuyển thành bảng nhỏ (FB | Việc | Ghi chú).
- **m17. Thứ tự mục khác gói mẫu:** d3b đi 0 Thuật ngữ → 1 Phạm vi → 2 Hiện trạng → 3 Luật → 4 Mã lỗi → 5 Migration → 6 VD → 7 MUT → 8 Khóa/lịch → 9 Kiểm → 10 Lịch sử. D4 bỏ mục mã lỗi, khóa, kiểm, lịch sử; thêm "7 Làn", "8 Sau merge", "9 Quyết định". Đề xuất: xếp lại theo mẫu và chuyển bảng quyết định lên §0.2 (như d3b), để các mã D4-n được định nghĩa trước khi dùng ở §1.

## Điểm đạt (không cần sửa)

- Phân cấp H1/H2 liên tục, không nhảy cấp.
- Bảng đóng đúng viền, số cột nhất quán.
- Bảng MUT có cột "VD phải đỏ" như d3b.
- Câu ngắn, dùng "⟹" nhất quán với d3b.
- PLAN ghi rõ "SPEC thắng PLAN" và liên kết luật cứng.
