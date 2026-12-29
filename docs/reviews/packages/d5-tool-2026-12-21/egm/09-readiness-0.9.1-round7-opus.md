# Claude Opus 5.6 (medium, chỉ đọc) — readiness hẹp lượt 7, SPEC-5A 0.9.1 (`D22-40`; thay Codex, `D22-38`) — 22/12/2026 — NGUYÊN VĂN

# Readiness hẹp lượt 7: SPEC-5A 0.9.1 (`D22-40`), reviewer Claude Opus 5.6

**Phạm vi:** diff `458db8f83` → `08cea3e46`, `D22-39` trong DECISIONS, và mã liên quan ở BE `origin/dev`, Tool-SEP `origin/main`. Chỉ đọc; không chạy test hay SQL. "SPEC:n" là số dòng tại `08cea3e46`.

**Tóm tắt:** 0 Critical, 3 Required (đều ở làn T, mỗi cái sửa một câu), 3 Nit. Cả 13 điểm của lượt 6 đã được xử lý.

## 1. Đối chiếu lượt 6

| Mã | Kết quả | SPEC |
|---|---|---|
| R1 `counted` ghi trước POST | **ĐÃ** | 190, 317 (b)(c), 322, 389 |
| R2 `epoch` trôi sau 6 tháng | **ĐÃ** về luật; còn thiếu test chiều ngược (F2) | 47, 291 (g) |
| R3 đồng ý sau 409 | **MỘT PHẦN**: đã theo `D22-39`, nhưng "tập công cụ" còn hai nghĩa (F1) | 196, 319 (c)(d) |
| R4 MUT-10e | **ĐÃ**: VD-12c(d) dùng ngày hôm qua nên bắt được | 317, 389 |
| R5 VD-27e(g) | **ĐÃ**: dựng được, bắt chắc MUT-20 | 347, 393 |
| R6 hai câu SQL | **ĐÃ** | 264 |
| N1 `LEAST` | **ĐÃ** | 269 |
| N2 nơi dựng thân | **ĐÃ** | 276 |
| N3 nơi khai mã 409, câu luật cũ | **ĐÃ** | 275, 276 |
| N4 tách câu `missing` | **ĐÃ** | 207 |
| N5 "giữa ngày" | **ĐÃ** | 195, 390 |
| N6 nguyên chuỗi mốc | **ĐÃ** về luật; test chưa bắt (F3) | 196, 319 |
| N7 lúc FakeBe đổi mốc | **ĐÃ** | 319, 391 |

## 2. Các câu hỏi trọng tâm

**Ngoại lệ 31 ngày có mở đường thu trước mốc không? Không.**
- `verify_now()` luôn cập nhật `acceptFromAt` và cấp vé mang mốc mới, dù `epoch` giữ nguyên.
- Vé cũ chỉ dùng được khi lần xác minh gần nhất chưa quá 15 phút (SPEC:81). Lệnh xác nhận lại thật luôn đặt mốc sát hiện tại, nên rơi ngoài ngoại lệ và sinh `epoch` mới.
- Máy tắt lâu, lỡ một lần xác nhận lại đã quá 31 ngày: lượt kế phải xác minh trước và nhận đúng mốc mới.
- Lý do "dài hơn mọi cửa sổ đọc" không đúng tuyệt đối: cấu hình tổng hợp cho đặt `since` tuyệt đối trong quá khứ (`report.py:642–645`). Kết luận trên không dựa vào lý do này.

**Hai câu SQL có đúng cho mọi hàng của bảng gộp không? Đúng.**

| Hàng | Câu (1) | Câu (2) |
|---|---|---|
| lớn hơn ở ít nhất một trường, không thấp hơn | ghi, `RETURNING` | chỉ chạm khi giờ còn nhỏ hơn |
| bằng cả hai, bao phủ mạnh hơn | ghi, `RETURNING` | như trên |
| bằng cả hai, bao phủ không mạnh hơn | `WHERE` sai, chỉ khóa | tăng giờ nếu cũ hơn |
| một lớn, một thấp | ghi, `PARTIAL`, `RETURNING` | như trên |
| còn lại | `WHERE` sai, chỉ khóa | tăng giờ nếu cũ hơn |

Câu (1) phải ghi `generated_at` bằng mức lớn hơn, không phải giá trị gửi lên; SPEC:273 đã nói và VD-26(b)–(d) với giờ cũ hơn bắt được.

**"Không hỏi lại" có hở với P9 / VD-18b không?** Không gửi thừa công cụ nào. Đồng ý đang chờ vẫn bị hủy khi `epoch` đổi. Chỗ còn lại là F1.

## 3. Phát hiện mới

### F1. Required, làn T: "tập công cụ không rộng hơn" đọc được hai nghĩa
- **Ca:** tự gửi bật, chỉ có Codex. Giữa lượt, mốc đổi và phiên cho thêm Claude. BE trả 409.
- **Nghĩa 1 (tập của phiên, `allowedTools`):** rộng hơn ⟹ dừng và hỏi lại. VD-12f(d) (SPEC:319, "phiên mới cho thêm Claude ⟹ dừng lượt") theo nghĩa này. Lịch 17:00 không có người bấm thì Codex không được gửi.
- **Nghĩa 2 (tập của lượt, đã được đồng ý):** vẫn chỉ Codex ⟹ gửi tiếp. SPEC:221 và VD-18 theo nghĩa này: gửi Codex không hỏi, chỉ hỏi riêng Claude.
- **Vì sao chặn:** hai nghĩa đều không gửi Claude khi chưa đồng ý, nhưng đây là vùng quyền thu, nên coder phải ghi GAP và dừng.
- **Câu sửa (SPEC:196):** "Tập công cụ là tập **của lượt** = công cụ được phép ∩ công cụ người dùng chọn (hoặc `autoSend.tools`)."
- **Sửa VD-12f(d):** "người dùng đã chọn cả Codex và Claude, lúc đồng ý phiên chỉ cho Codex; phiên mới cho thêm Claude ⟹ dừng, hỏi lại". Thêm vế: "tự gửi chỉ có Codex ⟹ gửi tiếp Codex, không hỏi".

### F2. Required, làn T: không test nào giữ phần còn lại của luật `epoch`
- **Ca:** coder viết ngoại lệ quá rộng: `acceptFromAt` đổi thì **không bao giờ** sinh `epoch` mới. VD-1g(g) vẫn xanh. VD-1g(b) chỉ đổi `allowedTools`. VD-12f chỉ đi đường 409. MUT-1e cũng chỉ có vế `allowedTools` (SPEC:358).
- **Hậu quả:** app khay đã nhận mốc B, nhưng vé mang mốc A vẫn được `ALLOW`. Báo cáo HTML tại máy có thể ghi số đếm trước B. BE không chặn được vì bản này không gửi đi.
- **Câu sửa:** thêm VD-1g(h): "vé mang mốc 20/12; GET mới trả mốc 22/12 09:00 ⟹ `epoch` mới, vé cũ `DENY`". Thêm vào MUT-1e: "không sinh `epoch` khi `acceptFromAt` đổi / bỏ ngoại lệ 31 ngày" ⟹ VD-1g (h) / (g).

### F3. Required, làn T: đột biến "định dạng lại mốc tới giây" không đỏ ở VD-12f(a)
- **Ca:** SPEC:319 chỉ đòi mốc **A** có `.123Z`. POST đầu mang A luôn nhận 409, dù A có bị cắt mili giây hay không. POST thứ hai mang B; nếu B tròn giây, bản cắt bằng đúng B và được nhận. Đột biến vẫn xanh.
- **Câu sửa:** "mốc A **và B** đều có mili giây khác 0 (B có `.456Z`)". Khi đó B bị cắt nhỏ hơn mốc thật, POST thứ hai nhận 409 và test đỏ.

### Nit

| # | Mục | Ca | Câu sửa |
|---|---|---|---|
| F4 | VD-12f(c)(d), SPEC:319, 424–425 | Hai ca này cần đồng ý gắn với `enrollmentId`, `epoch` và tập công cụ, thứ T3 mới dựng (§3.5), nhưng VD ghi gói T2. Mỗi gói phải xanh hết mới sang gói sau | Ghi gói "T2 (a)(b), T3 (c)(d)"; thêm "12f (T3)" vào dòng T3 ở §7 |
| F5 | §3.4 với điểm K, SPEC:99, 196 | Mốc đổi, nhưng app khay GET thấy trước POST: `epoch` mới, `check_cached` trả `DENY`, lượt bị bỏ. Không có 409 nên không có lần dựng lại, người dùng phải bấm và đồng ý lại. An toàn, nhưng khác tinh thần `D22-39` | "`check_cached` từ chối trước khi gửi chỉ vì `acceptFromAt` đổi ⟹ xử lý như 409, tính chung **một** lần dựng lại" |
| F6 | VD-27e(h), SPEC:347 | Chưa nói cách giữ lô đứng yên khi đang cầm khóa đăng ký | "connection khác giữ khóa hàng `ai_usage_days` của ngày đó để lô dừng sau khi đã khóa đăng ký" |

## 4. Phần chưa kiểm
- Chưa chạy SQL, integration, unittest hay đột biến.
- Không đọc lại các mục không đổi giữa 0.9 và 0.9.1, trừ chỗ phần sửa trỏ tới.
- Hai tệp PROMPT không đổi trong diff này; chưa soát lại nội dung.

## Kết luận
- **Làn B: bắt đầu được** (sau khi làn S merge). Không còn Required; F6 sửa kèm nếu tiện.
- **Làn T: bắt đầu được ngay khi sửa F1, F2, F3** theo câu ở trên. Không đổi thiết kế; theo tôi không cần thêm lượt readiness, điều phối tự soát ba câu sửa là đủ.
