# EGM — egm-structural + style (Sonnet) — SPEC/PLAN 0.2 sửa AI — 18/12/2026 — nguyên văn

# Review cấu trúc + văn phong: SPEC 0.2 và PLAN 0.2 (ai-fix-2026-12-18)

Phạm vi: `D:/FPT/FALL2026/.dev/docs/ai-fix-2026-12-18/SPEC.md` và `PLAN.md`. Chỉ đọc, không sửa. Chỉ có persona `structural.md`, không có tiêu chuẩn bổ sung. "SPEC chuẩn" lấy theo prompt: mục tiêu, hiện trạng, luật, VD, MUT, quyết định, lịch sử, boundaries.

## Critical

**C1. SPEC chứa người làm, thứ tự và cách vận hành, trái nguyên tắc "PLAN là nguồn duy nhất".**

- Vị trí:
  - SPEC §9 `D18-N` (dòng 138): "Neon làm cả gói; thứ tự làn…; hai worktree; Bắt đầu sau Y4 của A-cat".
  - §7 tiêu đề "(Neon)" (dòng 107) và dòng 115 "Chạy… Dừng app sau mỗi lượt".
  - §9 `D18-M` (dòng 137) "Neon tra SPEC/QĐ cũ".
  - §3.3 #15 (dòng 55) "ghi số đo vào PROGRESS".
- Vấn đề: PLAN đã lặp các nội dung này nên hai nơi sẽ lệch. Đã lệch ở một chỗ: `D18-M` yêu cầu "dừng mục đó, hỏi", còn PLAN B7 chỉ ghi "ghi GAP". "Y4" và "A-cat" không được định nghĩa trong cả hai file.
- Sửa:
  - `D18-N` trong SPEC chỉ còn "Phạm vi: một gói sửa AI gộp; thứ tự và người làm xem PLAN".
  - Bỏ "(Neon)" khỏi tiêu đề §7. Chuyển "Chạy" và "Dừng app" sang PLAN mục Kiểm định lại.
  - Chuyển quy trình `D18-M` sang PLAN B7, giữ nguyên "dừng mục đó, hỏi".
  - PLAN ghi định nghĩa Y4 hoặc dẫn tới tài liệu định nghĩa.

**C2. Luật nằm trong §9 (quyết định), còn §4 và §5 chỉ trỏ sang. Danh mục quyết định không đầy đủ.**

- Vị trí:
  - §4 #7 (dòng 64) và §5 "Câu hỏi (#3)" (dòng 73) chỉ có "`D18-L` (§9)" và "`D18-K` (§9)".
  - Nội dung luật (`providerMode`, `fileSource`, đọc `null`, `openapi:export`, test "Vì sao phòng đã hủy…") nằm ở dòng 135–136.
  - `D18-H`, `D18-I`, `D18-J` được dùng ở dòng 4, 36, 68 nhưng không có trong §9.
  - `D17-D/E`, `D18-A/C` không có đường dẫn.
- Vấn đề: người đọc phải nhảy trang để biết luật Trần #7 và #3. `D18-I/J` nằm rải trong tiêu đề mục. `D18-H` (quy ước nhãn) là chuẩn chấm ở §1 và §7 nhưng không được định nghĩa trong SPEC.
- Sửa:
  - Đưa luật của `D18-K` vào §5 và luật của `D18-L` vào §4.
  - §9 thành bảng `Mã | Quyết định | Lý do / phương án đã loại | Nguồn`, gồm `D18-H` đến `D18-N`. Với `D17-*` và `D18-A/C`, ghi đường dẫn.

**C3. Bảng VD không phủ hết luật. Bảng MUT chỉ phủ 10 trên 23 VD và bỏ nhiều luật quan trọng.**

- Luật không có VD:
  - Ngoặc kế toán `( )` (§3.2 #1, dòng 45).
  - Điều kiện "lượt hai chỉ thay lượt một khi giữ ≥ số ô tiền `VERIFIED`" (#6, dòng 47).
  - Hậu kiểm số hóa đơn: nhánh `invoice`/`receipt`/`bien lai`/`phieu thu`.
  - Ký tự `|`/tab trong mô tả (VD-3 chỉ có `|`, không có tab).
  - `D18-K`: test được mô tả ở dòng 135 nhưng không có `VD-n`.
  - `D18-L`: `SIMULATED` ⟹ `CEILING_NEEDS_CHECK`, và bản ghi cũ đọc là `null`.
  - `readings` chỉ dựa `reason` (§5.4).
  - Quote kiểm riêng từng nguồn, không nối (§5.1).
  - `ANALYSIS_CONTEXT_VERSION` v6.
  - `replyNote` rỗng hoặc `null`.
  - #15 và hai prompt (§3.3).
- MUT thiếu:
  - VD-2, VD-3, VD-7, VD-9, VD-11, VD-12, VD-13, VD-15, VD-17, VD-18, VD-19, VD-22, VD-23.
  - Nên có MUT cho `#10` (không `cancelTrial`), `#11` (không sweep), `#13`, `#14` và VD-22 (`return null` thay vì `SILENT`).
- Sửa:
  - Thêm VD cho từng luật ở trên.
  - Thêm cột "Luật/§" vào bảng MUT.
  - Thêm bảng truy vết `# lỗi → § → VD → MUT → Task PLAN` ở cuối §6. Hiện không có cách nào kiểm tra đủ 16 lỗi.
  - Với phần không có test tự động (#15, prompt), ghi rõ "không có VD, đo bằng E".

**C4. PLAN "Review Focus" mâu thuẫn với SPEC và chứa luật nằm ngoài SPEC.**

- Vị trí: PLAN dòng 54–58.
- Vấn đề:
  - Mục 2 (`Gói 5 người dùng`, SL 5 ⟹ không hạ) mâu thuẫn §3.1 dòng 40. Số `5` là "token riêng" khớp span `quantity` nên sẽ bị hạ `NEEDS_CHECK`. Đây là lỗi luật, không phải việc review.
  - Mục 1 (`Hóa đơn số 0000123` "phải tách đúng") nói "tách", nhưng SPEC không có luật tách. §3.1 chỉ hạ khi không có chữ số.
  - Mục 3 là ca biên Trần chưa có VD, kết bằng "nếu Owner muốn khác" (kỳ vọng chưa chốt).
  - Mục 4 và 5 là yêu cầu hành vi (không lỗi khi `null`, không 500) nhưng không có VD.
  - PLAN không được chứa luật hành vi.
- Sửa:
  - Biến 1–5 thành `VD-25` đến `VD-29` trong SPEC §6, mỗi VD có kỳ vọng rõ.
  - Với mục 2, hoặc sửa §3.1 (ví dụ "token riêng đứng ở ô cột, không nằm giữa các từ của tên") hoặc đổi kỳ vọng.
  - PLAN "Review Focus" chỉ còn danh sách trỏ tới VD, hoặc xóa.

**C5. §3.1 dòng 38: vế thứ hai của điều kiện là dư thừa nên luật tiêu đề không có tác dụng.**

- Vấn đề: câu viết "không có chữ số nào, **hoặc** … là dòng tiêu đề (bắt đầu bằng `hoa don`… **và không chứa chữ số**)". Vế sau đã nằm trong vế đầu nên chỉ vế đầu có hiệu lực. Tiêu đề có chữ số, như `Hóa đơn GTGT (bản thể hiện) 2026`, không bị bắt. Nếu ý muốn bắt các ca đó thì câu hiện tại sai.
- Sửa: chọn một trong hai.
  - (a) "Hạ khi không có chữ số."
  - (b) "Hạ khi không có chữ số, hoặc khi sau `fold` chuỗi bắt đầu bằng … và phần còn lại sau tiền tố không chứa token mã số nào", kèm VD cho từng nhánh.

## Required

**R1. Thứ tự task trong PLAN thiếu phụ thuộc.**

- A4 (chỉnh prompt trên bộ chỉnh) đứng trước A5 (tạo bộ chỉnh), nên A4 không làm được.
- A3 cần PDF scan nặng từ A5.
- A4 cần scorer B6 (làn BE) để đo, nhưng PLAN không khai báo phụ thuộc chéo làn.
- Sửa: thêm cột "Phụ thuộc" hoặc đổi thứ tự thành A5 → A1/A2 → A3 → A4. Ghi "A4 ⟵ B6, A5".

**R2. PLAN tự mâu thuẫn về merge.**

- Dòng 20: "Thứ tự merge: … ⟹ main … ⟹ dev". Dòng 50: "Không mở PR, không merge". Không nêu ai merge.
- "review đạt" (dòng 18) không nói review nào (EGM 7 vòng? Y4?).
- Sửa: "Neon không mở PR/merge; điều phối merge theo thứ tự …". Nêu rõ "review" là gì.

**R3. Mức test `H` được dùng mà không định nghĩa.**

- PLAN B5 (dòng 38) viết "test H mô tả trường". §0 chỉ có U, I, P, E.
- Sửa: thêm mức vào §0 hoặc đổi thành `U`/`I`.

**R4. Thuật ngữ không nhất quán.**

- "Lượt" dùng cho năm khái niệm:
  - lượt chạy chấm (§1 "3 lượt");
  - lượt gọi hóa đơn (§3.2 "lượt một/lượt hai");
  - lượt kiểm Trần (§4 #9);
  - lượt thăm dò (#10);
  - lượt claim (§5 #12).
- "Kiểm định lại" (PLAN) và "chạy lại" (SPEC §7) cùng chỉ một việc.
- Các cặp tên lẫn: "Hậu kiểm" và `postCheck`; "Phân tích", "Phân tích Request" và `ACCESS_REQUEST_ANALYSIS`; "thẻ" và "thẻ duyệt".
- Các từ chưa định nghĩa: "cặp chèn lệnh", "bản 4", "Codex egm/10", "QĐ". Ngoài ra §0 định nghĩa `GAP-n` nhưng cả hai file chỉ dùng "GAP".
- Sửa:
  - Thêm vào §0: "Lượt chạy chấm", "Lượt gọi", "Lượt kiểm", "Lượt thăm dò".
  - Thay các chỗ dùng cho đồng nhất.
  - Định nghĩa "cặp chèn lệnh A = B" và "GAP".

**R5. SPEC thiếu mục Boundaries / Ngoài phạm vi và Rủi ro.**

- Ràng buộc nằm ở PLAN "Global constraints" (không đổi hợp đồng, không migration, không dữ liệu cá nhân) và rải rác trong §9.
- Khẳng định "các trường mới nằm trong cột JSON sẵn có" (PLAN dòng 8) chưa được chứng minh ở SPEC.
- `CEILING_AI_TRUSTED` chỉ xuất hiện ở PLAN.
- Sửa:
  - Thêm §"Phạm vi và ràng buộc" vào SPEC, đặt sau §2. Gồm: không làm, không đổi hợp đồng, không migration (kèm bằng chứng), điều kiện bật `CEILING_AI_TRUSTED`.
  - PLAN giữ ràng buộc về cách làm, dẫn SPEC cho luật.

**R6. Thứ tự mục SPEC không nhất quán.**

- §0 và §1 liệt kê Trần → Hóa đơn → Phân tích. Nhưng §3 Hóa đơn đứng trước §4 Trần, và VD bắt đầu bằng Hóa đơn.
- §7 (dữ liệu) chen giữa VD (§6) và MUT (§8), trong khi MUT bám sát VD.
- §9 quyết định đứng sau nơi chúng được trích dẫn.
- Sửa: dùng một thứ tự tính năng ở mọi mục. Thứ tự mục đề xuất: Thuật ngữ, Mục tiêu, Hiện trạng, Phạm vi, Luật (3 tính năng), Quyết định, VD, MUT, Dữ liệu kiểm, Lịch sử.

**R7. Số lỗi kiểm chứng không khớp.**

- Dòng 4 viết "16 Required … 10 đúng, 3 đúng một phần (7, 14, 15), 0 sai". 10 + 3 = 13, còn 3 lỗi không được kể.
- Sửa: ghi đủ 16 hoặc giải thích 3 lỗi còn lại.

**R8. Header SPEC (dòng 3–5) quá dày và trộn nhiều loại thông tin.**

- Trạng thái, căn cứ, SHA, quy ước đường dẫn viết gộp trong blockquote dài. Dòng 4 chứa hơn 10 mã quyết định và kết quả kiểm chứng.
- Sửa:
  - Tách thành bảng nhỏ "Trạng thái / Căn cứ / Quy ước đường dẫn".
  - Chuyển SHA và kết quả kiểm chứng sang §2 Hiện trạng.
  - Bỏ "Opus", "Codex" nếu không cần.

**R9. §1 lặp §7, và cổng chưa đủ rõ.**

- Dòng 26 và dòng 116 cùng nói "toàn bộ test BE và AI-module xanh".
- Cổng "Ngoại lệ AI-module … 100 % (như kiểm định bản 4, Phần C/D/E)" dẫn vào tài liệu không có đường dẫn.
- Sửa: giữ ở §1, xóa ở §7. Thêm đường dẫn `REVIEW-AI-AUDIT-2026-12-18.md` hoặc chép tiêu chí ra.

**R10. Không có quy tắc khi bộ giữ kín đã "lộ".**

- PLAN dòng 44: lượt dưới cổng ⟹ quay lại bộ chỉnh, rồi chạy lại holdout. Holdout đã bị nhìn thấy lỗi nên không còn giữ kín.
- Sửa: thêm vào SPEC §7 "Sau khi holdout fail, bổ sung mẫu holdout mới hoặc đánh dấu kết quả là không độc lập; ghi vào báo cáo". PLAN trỏ SPEC.

**R11. PLAN và SPEC lặp nội dung chi tiết.**

- A1 và A2 lặp §3.3 (#13, #14; ví dụ "trả `None`").
- A5 thêm `MANIFEST.sha256`, `tune/`, `holdout/` mà SPEC §7 không có, nên PLAN đang đặt luật.
- B6 lặp phần chấm.
- Sửa:
  - Task PLAN chỉ gồm mã #, § SPEC, VD, sản phẩm nộp.
  - Chuyển `MANIFEST.sha256`, `tune/`, `holdout/` vào SPEC §7.

**R12. PLAN mơ hồ về vị trí báo cáo.**

- "PROGRESS" ở A3 (dòng 28) và `PROGRESS-AI-FIX.md` (BE, dòng 44, 50) có thể là hai file khác nhau.
- `eval/reports/...` không nói repo nào.
- `<tính năng>` và `2026-12-xx` chưa có giá trị cụ thể.
- Sửa: ghi rõ đường dẫn PROGRESS của AI-module và của BE. Liệt kê tên tệp thật.

**R13. Bảng VD (§6) không đồng nhất.**

- Ô mã "VD-24 →" có ký tự thừa.
- VD-24 không theo cấu trúc Cho/Khi/Thì ("Bộ giữ kín…" ở cột Cho không phải điều kiện cho).
- VD-10 đặt "tắt `AI_ENABLED`" ở cột Cho trong khi đó là hành động.
- VD-3 có `\|` trong ô bảng, dễ lỗi render.
- Sửa:
  - Xóa "→".
  - Chuyển VD-24 ra ngoài bảng thành "Cổng E".
  - Thống nhất "Cho = dữ liệu/trạng thái, Khi = hàm/hành động, Thì = kết quả".

**R14. Tên "Làn" dễ nhầm.**

- PLAN dùng "Làn AI / Làn BE", trong khi dự án đang dùng "lane A / lane B / A-cat / A-req".
- "Worktree riêng" cho hai repo khác nhau (PLAN dòng 17, `D18-N`) là không cần thiết.
- Sửa: đổi thành "Gói AI-module" / "Gói BE". Chỉ nói worktree khi cùng repo.

## Optional

**O1. Văn phong.**

- **Ký hiệu `⟹`:** bị dùng cho quá nhiều nghĩa (ví dụ "Thấy cần migration ⟹ dừng, GAP"). Quy ước ở §0 là chỉ dùng cho "điều kiện ⟹ hậu quả".
- **Dấu khoảng:** dùng "đến" hoặc "–" cho khoảng. Hiện lẫn `→` (`D18-K` → `D18-N`, `VD-1` → `VD-4`) và `–` ("17–18/12").
- **Câu dài, nhiều mệnh đề:** §3.1 dòng 38 và 40, §3.2 #6 dòng 47, §4 #10 dòng 62, §4 #11 dòng 63. Tách mỗi điều kiện thành một gạch đầu dòng.
- **Cách mở đầu bullet:** đang dùng `**#13 Hết slot:**`, `**Prompt hóa đơn** \`inv-prompt-v5\`:`và`**Hậu kiểm quan hệ (\`D18-J\`, #4)** —`. Chọn một dạng: `**#N Tên:**`.
- **Chữ thừa:** "Dẫn **tên hàm**; số dòng chỉ để tìm nhanh" (dòng 5), "kiểm chứng lại trên code (Opus, chỉ đọc, …)" (dòng 4), "Đồng thời:" (dòng 26).
- **Từ Anh–Việt lẫn:** `slot`, `sweep`, `breaker`, `prefill`, `worktree`. Giữ tiếng Anh cho tên kỹ thuật và định nghĩa một lần ở §0.
- **Lỗi nhỏ:** PLAN dòng 26 có khoảng trắng thừa cuối câu. Danh sách PLAN vừa đánh số `1.` vừa có mã `A1 —`, dư thừa.
- **Tiêu đề:** "§3.3 AI-module (đọc PDF)" chứa cả prompt nên đổi thành "AI-module". "§7 … và chạy lại" nên đổi thành "§7 Dữ liệu kiểm và cách chạy".

**O2. §10 Lịch sử quá sơ sài.**

- Dòng "sửa … vị trí luật mô tả" khó hiểu. PLAN không có lịch sử hay dòng trạng thái.
- Sửa: dùng bảng `Bản | Ngày | Thay đổi (mục §) | Người`. Thêm "Trạng thái" và "Lịch sử" ngắn vào PLAN.

**O3. Cột "Người" trong bảng làn của PLAN.**

- Cả ba hàng đều là "Neon". Xóa cột, ghi "Người làm: Neon" một lần trên đầu bảng.

**O4. §3.3 #13 lẫn phần AI-module và phần BE.**

- "BE: `AI.PROVIDER_UNAVAILABLE`, `FAILED`, thử lại; không giữ chỗ `NOT_READABLE`" là hành vi BE nhưng nằm trong mục AI-module. PLAN B2 phải lấy nó làm "phần BE".
- Sửa: tách thành hai gạch đầu dòng `[AI]` và `[BE]`, hoặc chuyển phần BE sang §3.2.

**O5. §2 Hiện trạng không đồng đều.**

- Hóa đơn và Phân tích có hiện trạng, Trần chỉ có "Trần đạt".
- Sửa: thêm một dòng cho Trần, hoặc ghi "Trần: chỉ có lỗi #2, #9, #10, #11 (xem §4)".

**O6. Bảng cổng §1.**

- Hàng Hóa đơn có cả "0 `VERIFIED` sai" và "số tiền/ngày/kỳ 0 `VERIFIED` sai", trùng ý.
- Hàng Phân tích nhồi 5 tiêu chí vào một ô. Tách thành danh sách trong ô hoặc nhiều hàng.
