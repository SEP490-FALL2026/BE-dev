# Claude Opus 5.6 (medium, chỉ đọc) — readiness hẹp lượt 6, SPEC-5A 0.9 (`D22-37`; thay Codex vì hết credit, `D22-38`) — 22/12/2026 — NGUYÊN VĂN

# Readiness hẹp lượt 6: SPEC-5A 0.9 (`D22-37`), reviewer Claude Opus 5.6 thay Codex

**Phạm vi đã đọc**
- SPEC ở commit `458db8f83`, diff từ `2ab75e7ab`, `egm/07`, PROMPT-NEON-B.
- BE `origin/dev` `92e03ab4c`. `src/modules/{usage,devices,optimization}` không khác `b254d92d6` mà SPEC ghim.
- Tool-SEP `origin/main` `8d6283879`.
- Chỉ dùng `git show`, `git diff`, `git grep`. Không ghi tệp, không chạy test. Không nạp skill nào; làm theo vai trong đề.

**Tóm tắt:** không có Critical. Có 6 Required, đều sửa bằng một hoặc hai câu, và 7 Nit. Hướng "BE giữ mức lớn nhất + kiểm mốc dưới khóa" đúng trên mã thật.

"SPEC:n" là số dòng của `SPEC-5A.md` tại `458db8f83`.

## 1. Chín phát hiện của `egm/07`

| # | Phát hiện 0.8 | Kết quả | Bằng chứng |
|---|---|---|---|
| 1 | Critical: Tool mất mức bảo vệ sau nâng cấp | **ĐÃ** | SPEC:195, 264–273, VD-12g. Khóa dòng vẫn theo `registration_id` (`ai-usage.repo.ts:77`), nên cấp lại credential không hạ số |
| 2 | Critical: mốc đổi giữa GET và POST | **ĐÃ** về luật | SPEC:196, 275. `lockIntakeFacts` dùng `FOR SHARE OF r` và trả `acknowledged_from` (`credential.repo.ts:61–67`, hàm `lockIntakeFacts`). Còn lỗi ở VD-27e(g), xem R5 |
| 3 | Trạng thái gửi bất định | **ĐÃ** | Không cần đối soát nữa: gửi lại không hạ số (SPEC:195) |
| 4 | `NOT_SENT` cần bằng chứng pha lỗi | **ĐÃ** (bỏ hẳn) | `NOT_SENT` chỉ còn ở mục Lịch sử, SPEC:442–443 |
| 5 | `max` bị reset hoặc mất | **MỘT PHẦN** | `max` đã bỏ. Phần "ghi bền trước POST" vẫn hở ở `counted` (R1). Phần "mốc sàn 6 tháng trôi mỗi GET" vẫn hở ở `epoch` (R2) |
| 6 | `done` quá sớm | **ĐÃ** | `UNCHANGED` giờ nghĩa là BE giữ ít nhất số vừa gửi (SPEC:195). Việc BE bỏ riêng một công cụ đã nêu ở SPEC:194 |
| 7 | Timestamp tương lai tự giữ | **ĐÃ** | Không còn `lastGeneratedAt`. BE không xét thứ tự `generated_at` khi gộp (SPEC:264, 273) |
| 8 | Điểm hoàn tất ghi danh | **ĐÃ** | SPEC:159, 169: `kindConfirmed` là lần ghi cuối. VD-8f cắt trước lần ghi này |
| 9 | Gắn lại khi dọn lỗi | **ĐÃ** | SPEC:171, VD-8e(c)(d) |

## 2. Trọng tâm §4.3

**Bảng gộp: phủ đủ, không phụ thuộc thứ tự đến.**
- Bốn hàng phủ mọi cặp (response, token).
- Số cuối là mức lớn nhất của từng trường.
- Mức bao phủ cuối là mức mạnh nhất trong các bản gửi **đúng bằng** số cuối. Không bản nào bằng thì là `PARTIAL`.
- `NOT_OBSERVABLE` chỉ đi với (0, 0), nên không vi phạm CHECK `ai_usage_days_counts` (migration `20261107000300`).

**`ON CONFLICT`: gộp được, nhưng không gói hết trong một câu** (R6).
- *Enum:* `UsageCoverage` khai theo thứ tự `COVERED, PARTIAL, NOT_OBSERVABLE` (migration dòng 5). "Mạnh hơn" là `LEAST`, không phải `GREATEST` (N1).
- *`content_hash`:* `encode(sha256(convert_to(coverage::text || '|' || responses || '|' || total_tokens, 'UTF8')), 'hex')` khớp `contentHashOf` (`ai-usage-day.policy.ts:52–53`). Token tối đa là `MAX_SAFE_INTEGER`, nên JS không in dạng số mũ.
- *Hai lô song song:* runner chạy Read Committed (`transaction-runner.ts:110`), nên `ON CONFLICT` đọc bản mới nhất sau khi có khóa. Hàng có `WHERE` sai vẫn bị khóa. Dòng đã sắp thứ tự cố định (`ai-usage.repo.ts:62–64`). Không thấy vòng chờ.

**Các đường ghi `acknowledged_from`: phép so đúng ở mọi đường.**

| Đường | Mã | Kết quả |
|---|---|---|
| Xác nhận | `registry.repo.ts:330–335` (`COALESCE`) | Đang `ACTIVE` thì không xác nhận lại được (`acknowledgement.policy.ts:32`), nên mốc không đổi |
| Dừng thu | `registry.repo.ts:341–346` | Đặt null; lô nhận 403 |
| Thông báo phiên bản mới | `notice.repo.ts:87`, khóa `FOR UPDATE` | Đặt null, rồi mốc mới sau khi xác nhận lại |
| Đổi người giữ | đăng ký mới; credential gắn đăng ký cũ | 401, không tới bước so mốc |
| Seed lùi mốc | `collector-backdate.repo.ts:35` | Chỉ lùi về sớm hơn, không gây 409 |

- *Mili giây:* cột `timestamptz(3)`, GET trả `toISOString()` (`device-session.controller.ts:45`), nên so bằng `getTime()` là chính xác.
- *Mức sàn 6 tháng:* giá trị GET trả luôn ≥ `acknowledged_from`, nên không có 409 giả.

**Nơi dựa vào thứ tự `generated_at`:** ngoài upsert chỉ có seed (`collector.steps.ts:104, 187`, lấy max), màn hiển thị và `evaluateDays`. Không nơi nào hỏng. Các lượt lịch sử của seed không trùng ngày nhau.

**Phần khác**
- *Retention:* chỉ xóa theo `usage_date`, không bị ảnh hưởng.
- *Sự kiện §4.2:* phát đúng theo `changed`. Đổi riêng mức bao phủ cũng phát, vô hại.
- *Gửi thử thân `{}`:* vẫn 422, vì guard và pipe chạy trước service.

## 3. Phát hiện Required

### R1. §3.4: `counted` chỉ được ghi sau biên nhận, trái với VD-12c(b)(c)
- **Ca:** Tool dựng 5/500 và POST. FakeBe ngắt trước biên nhận. Log còn 3, chạy lại.
- **Sai ở đâu:** SPEC:190 ghi cả checkpoint, gồm `counted`, "**sau** biên nhận hợp lệ của từng lô". Vì vậy `counted` chưa có số 5: số 3 không bị coi là vơi và không vào `missing`. VD-12c (SPEC:317) đòi có `missing` ở cả (b) và (c). SPEC:195 lại định nghĩa `counted` là "mức lớn nhất Tool **từng dựng**".
- **Hậu quả ngoài test:** với ngày hôm qua, Tool gửi `COVERED` 3 rồi đánh `done`; nhân viên không được báo ngày thiếu (trái P14).
- **Câu sửa:** "`counted` được ghi bền ngay sau khi dựng số, **trước** POST đầu tiên của lượt, kể cả khi lượt không gửi được; chỉ `done` và `lastResult` chờ biên nhận."

### R2. §2, §3.1: đăng ký quá 6 tháng thì mỗi GET sinh `epoch` mới
- **Nguyên nhân:** quá 6 tháng, BE trả `acceptFromAt = now − 6 tháng`, khác nhau ở mỗi lần gọi (`credential-session.policy.ts:31–35`). SPEC:47 sinh `epoch` mới khi `acceptFromAt` khác bản đang lưu. App khay GET mỗi 5 phút (SPEC:83).
- **Ca 1:** một lượt gửi đang thu thì app khay GET. Vé cũ bị `DENY` ở điểm K (SPEC:81, 99) và cả lượt bị bỏ.
- **Ca 2:** hộp xác nhận 17:00 mở quá 5 phút thì đồng ý bị hủy và hỏi lại, lặp mãi (SPEC:221, VD-18b(b)).
- **Phạm vi:** mọi nhân viên giữ máy quá 6 tháng. `egm/07` đã nêu mốc trôi cho `max`; bản 0.9 còn sót ở `epoch`.
- **Câu sửa:** "`acceptFromAt` đổi mà cả giá trị cũ và mới đều cũ hơn 31 ngày (dài hơn mọi cửa sổ đọc) ⟹ cập nhật trường, **không** sinh `epoch` mới." Thêm một ca vào VD-1g: `acknowledged_from` 8 tháng trước, hai lần GET, vé cũ vẫn `ALLOW`.

### R3. §3.4 với §3.5: sau 409, đồng ý của lượt còn hiệu lực không (đọc được hai nghĩa)
- **Ca:** người dùng đồng ý một lượt ở `epoch` E1. Lô nhận 409, `verify_now()` nhận mốc B, `epoch` thành E2.
- **Hai nghĩa:** SPEC:196 và VD-12f(a) bắt dựng và gửi lại ngay. SPEC:221 gắn đồng ý với `epoch`, và VD-18b(b) nói `epoch` khác tại chỗ dùng đồng ý ⟹ "không đọc, không gửi; hỏi lại".
- **Vì sao chặn:** đây là quyền thu dữ liệu; theo luật GAP, coder phải dừng task.
- **Câu sửa (khuyến nghị):** "Đồng ý được kiểm một lần khi lượt bắt đầu. Lần dựng lại sau 409 thuộc cùng lượt, không hỏi lại, nếu `enrollmentId` không đổi và tập công cụ không rộng hơn; khác ⟹ dừng lượt, hỏi lại." Điều phối nên cho Owner xác nhận câu này.

### R4. §6: nửa sau của MUT-10e không bị test nào bắt
- **Ca:** đột biến "không hạ `COVERED` khi log vơi" được giao cho VD-12c. VD-12c dùng **hôm nay** (SPEC:317), mà hôm nay luôn bị hạ xuống `PARTIAL` bởi luật ngày biên (SPEC:188). Bỏ luật log vơi thì VD-12c vẫn xanh.
- **Câu sửa:** thêm ca (d) vào VD-12c: "21/12 lúc 17:00 đã gửi 5/500 `PARTIAL` và được nhận; 22/12 log của 21/12 còn 3/300, nguồn báo `full` ⟹ gửi 21/12 `PARTIAL` 3/300, cặp vào `missing`, không vào `done`". Trỏ nửa sau MUT-10e vào (d).

### R5. §5: VD-27e(g) có kỳ vọng sai và không bắt chắc MUT-20
- **Kỳ vọng sai:** đăng ký đang `ACTIVE` ở mốc A không thể xác nhận lại trực tiếp; `acknowledgementBlock` trả `ALREADY_ACKNOWLEDGED` (`acknowledgement.policy.ts:32`, `acknowledgement.service.ts:66`). Phải dừng hoặc ra thông báo mới trước, tức `acknowledged_from` về null. Lô mang A tới giữa hai bước nhận **403**. Đây là trạng thái thứ ba hợp lệ mà VD nói là không có.
- **Không bắt chắc:** chạy đua không có barrier thì đột biến "kiểm ngoài khóa đăng ký" thường vẫn xanh.
- **Câu sửa:** "(g) đăng ký đang dừng. Connection thứ hai mở giao dịch, đặt `acknowledged_from` = B và xóa `collection_stopped_at`, chưa COMMIT. Gửi lô mang A, xác nhận lô đang chờ khóa đăng ký, rồi COMMIT ⟹ 409, không hàng nào được ghi. Chiều ngược: lô mang A giữ `FOR SHARE` trước ⟹ lệnh dừng phải chờ, lô được nhận." Nếu cần bắt cả bản đọc mốc trước khóa, đặt mốc cũ là A (`ACTIVE`) và cho connection thứ hai đổi thẳng A thành B bằng SQL.

### R6. §4.3 mục 1: không làm hết được "trong câu `INSERT … ON CONFLICT`"
- **Ca:** VD-26(a) với `generatedAt` mới hơn. Số không đổi nên phải là `UNCHANGED` (không được `RETURNING`), nhưng `generated_at` phải tăng.
  - Cho hàng qua `WHERE` để tăng giờ thì `RETURNING` trả hàng đó, thành `ACCEPTED`.
  - Chặn ở `WHERE` thì giờ không tăng.
  - Postgres 17 (`compose.yaml:7`, `ci.yml:126`) chưa có `RETURNING OLD/NEW`.
- **Câu `UPDATE` thứ hai hiện có không đủ:** nó chỉ tăng giờ khi `content_hash` bằng nhau (`ai-usage.repo.ts:86–93`), nên bỏ sót đúng ca (a).
- **Câu sửa:** "Hai câu trong cùng giao dịch: (1) `ON CONFLICT DO UPDATE … WHERE` số hoặc mức bao phủ đổi, `RETURNING`; (2) giữ câu `UPDATE` thứ hai nhưng **bỏ** điều kiện `content_hash`, tăng `generated_at` cho mọi cặp trong lô đang có giờ nhỏ hơn." Câu (1) đã khóa mọi hàng nên câu (2) không thêm nguy cơ vòng chờ.

## 4. Nit

| # | Mục | Ca và bằng chứng | Câu sửa |
|---|---|---|---|
| N1 | §4.3 | Viết `GREATEST(coverage)` sẽ ra mức **yếu** nhất vì thứ tự khai enum. VD-26(d)(e) bắt được | Ghi "`LEAST` theo thứ tự khai enum" |
| N2 | §4.3 mục 3 | Danh sách nơi dựng thân chưa đúng. **Thừa:** `api-coverage-manifest.ts:360` chỉ là tên route. **Thiếu:** thân viết tay ở `usage-intake.integration-spec.ts:211, 221, 230` và `devices-stop-request.integration-spec.ts:269–272`; phiên giả không có `acceptFromAt` ở `collector.steps.spec.ts:243`. `usage-intake…:129–134` dựng lô **trước** khi xác nhận rồi gửi lại sau, nên nếu harness mặc định lấy giờ hiện tại sẽ nhận 409 | Sửa danh sách; harness nhận mốc từ `GET /device-session` |
| N3 | §4.3 mục 2 | Mã 409 còn phải khai ở `intake-gate.errors.ts`, `intake-gate.http-errors.ts:25–54`, `ai-usage.controller.ts:58–77`, `openapi-example-route-codes-devices.ts:66–69`. Câu "build made last wins" còn ở `prisma/models/usage.prisma:90`. Tool còn ghi luật cũ ở `be-integration/spec.md:97` | Liệt kê các chỗ này |
| N4 | §3.4, SPEC:207 | "Cặp cần gửi, ngày trước hôm nay, mà … hoặc thấp hơn `counted`": không rõ "trước hôm nay" có áp cho vế sau. VD-12c (hôm nay) cho thấy là không | Tách thành hai câu |
| N5 | §3.4, SPEC:195 | Khi `since` là 00:00 của (hôm nay − 13), ngày đầu cửa sổ luôn "chứa `since`" dù trọn ngày. `counted` 5 mà log còn 3 ở ngày đó thì gửi `COVERED` 3 và không báo thiếu | "ngày mà `since` rơi vào **giữa** ngày" |
| N6 | §3.4, VD-12f | `be_uploader.py:200` đang định dạng giờ bằng `timespec="seconds"`. Chép mẫu này cho `acceptFromAt` sẽ mất mili giây, nhỏ hơn mốc BE, và 409 mãi. Fixture hiện có không có mili giây (`test_be_uploader.py:20`) nên không lộ | "Gửi nguyên chuỗi GET trả"; mốc trong VD-12f có `.123Z` |
| N7 | VD-12f, MUT-10i | Nếu FakeBe đổi mốc lúc **nhận** POST, đột biến "đọc lại mốc lúc gửi" vẫn đọc A và vẫn xanh | "FakeBe đổi mốc ngay sau khi thu xong, trước mọi lời gọi tiếp theo"; ghi rõ đột biến là **GET lại** ngay trước POST |

## 5. Kiểm VD và MUT được giao

| VD / MUT | Kết luận |
|---|---|
| VD-12c, MUT-10e | (a) dựng được. (b)(c) đỏ nếu làm đúng chữ SPEC:190 (R1). Nửa đầu MUT-10e đỏ đúng ca; nửa sau không ca nào bắt (R4) |
| VD-12e, MUT-10f | Dựng được. MUT-10f đỏ ở (a). Ở (b) chỉ đỏ sau khi sửa R1, vì trước đó `counted` có thể trống |
| VD-12f, MUT-10i | Dựng được với fixture ở N7. Nửa "gửi lại quá một lần" đỏ ở (b). Vướng R3 về đồng ý |
| VD-12g | Dựng được |
| VD-26, MUT-19 | Dựng được, cả bốn đột biến đỏ đúng ca. Ca `COVERED` cần ngày đã hết và `generatedAt` sau cuối ngày đó, vì `upper` lấy theo `generatedAt` (`ai-usage-day.policy.ts:65, 78`); chọn giờ "cũ hơn hàng" vẫn phải sau 00:00 hôm sau |
| VD-26b | Dựng được, không thấy đường tới `40P01` |
| VD-26c | Dựng được sau việc 2 của prompt; PROMPT-NEON-B đã ghi đúng thứ tự |
| VD-27e, MUT-20 | (a)–(e) dựng được; MUT-20 phần 1 và 2 đỏ ở (b) và (d). (g) phải viết lại (R5) |

## 6. Phần chưa kiểm
- Chưa chạy câu SQL nào trên Postgres; kết luận về `ON CONFLICT`, khóa và `sha256` dựa trên đọc mã và ngữ nghĩa PG 17.
- Chưa chạy unittest, integration, đột biến hay thử tiến trình Windows.
- §4.1, §4.2, VD-20 → VD-24 chỉ đọc phần giao với §4.3, không đối chiếu lại mã `optimization`.
- §3.1, §3.2, §3.5 chỉ xét chỗ chạm `epoch`, `acceptFromAt` và đồng ý.
- PROMPT-NEON-T chỉ tìm từ khóa, không đọc trọn. Chưa kiểm repo Docs (`QĐ-101a`, `QĐ-131l`).

**Kết luận: coder chưa bắt đầu được với bản 0.9. Sửa R5, R6 là làn B bắt đầu được §4.3; sửa R1–R4 (R3 cần Owner xác nhận) là làn T bắt đầu được. Không phải đổi thiết kế.**
