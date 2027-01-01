# Review phần Neon, lượt R2 và lượt sửa R3 (31/12/2026)

> **Trạng thái 31/12, 13:10.** Cả ba phần **đạt và đã gộp**: Tool vào `main` của repo Tool, tên hãng vào `int/d6` `f5a735604`, AI hóa đơn vào `dev` `c0765cf00`. Còn đọc hóa đơn bằng AI thật và bộ kiểm kín, làm ở gói AI.

Lượt R2 (Neon) chưa đạt ở AI và Tool. Owner giao ba subagent Sonnet 5.6 sửa (R3). Báo cáo này là review của điều phối trên SHA R3. Báo cáo đối kháng của Opus cho R2: [AI](../../ai-hoa-don-90-2026-12-29/review/REVIEW-AI-R2-OPUS-2026-12-31.md), [Tool](REVIEW-TOOL-R5-OPUS-2026-12-31.md).

| Phần | Nhánh, SHA | Base của lượt sửa | Kết luận |
| --- | --- | --- | --- |
| A. AI hóa đơn | `feat/ai-90` `fd46f4d20` (R7) | `7b6b3f631` | Mã và test **đạt**; gộp PR #351 khi dòng 11 xanh |
| B. Tên hãng (H2) | `fix/d6-h2-r2` `a6a57f7e9` (R4) | `9ebd1a0d4` | Mã và test **đạt**; gộp khi dòng 11 xanh |
| C. Tool 1.5.18 | `feat/d6-tool-local-data` `265e091` (mã `edba56b41`), chỉ trên máy | `63aee71` | **Đạt.** Một việc nên làm, không chặn (O-C1) |

## Checklist 16 dòng

| # | Bước | A. AI | B. H2 | C. Tool |
| --- | --- | --- | --- | --- |
| 1 | Skill đã đọc | [x] `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development` | [x] như A | [x] như A |
| 2 | Nhánh, base, SHA, stat | [x] R3 9 tệp, R4 8 tệp, R5 13 tệp, R6 và R7 đọc trọn diff | [x] 3 tệp, +114 −25 | [x] 5 tệp, +168 −8 |
| 3 | Đọc toàn bộ diff `src/` | [x] ba tệp mã, tự đọc trọn (cả bản R2) | [x] không đổi mã sản phẩm; R2 đọc trọn | [x] `desktop.py`, `runtime.py`; đọc trọn `_commit_agent_selection`, `_purge_reports`, `purge_unselected` |
| 4 | Diff test, kỳ vọng cũ đổi | [x] không kỳ vọng nào đổi; `money-role.spec` chỉ đổi dòng import | [x] một: ca D-87, lỗi ngày của test, đã chứng minh ở 31/12 | [x] không |
| 5 | Đối chiếu SPEC, GAP | [x] SPEC-INV-90 1.9 luật 5; GAP R3-1 → R7-1 duyệt | [x] SPEC-D6-H mục 3; GAP-9, 10 duyệt | [x] SPEC-D6-T T3 khoản 5 (đã thêm bước ghi dấu); GAP-94, 95 duyệt |
| 6 | Kiến trúc | [x] tệp trong trần 500, 400; thư mục 25/25; bỏ xuất lại; dependency-cruiser và gate 43/43 điều phối tự chạy | [x] hai dòng `README` điểm mở đúng mẫu | [x] |
| 7 | Migration, trigger | [-] không có | [-] không có | [-] không có |
| 8 | Nối vào chạy thật | [x] `mapInvoice` ⟵ `completedReading` ⟵ dịch vụ đọc hóa đơn | [x] hook gọi từ hai controller, kiểm ở R2 | [x] gọi từ `_handle_tool_purge_action` và `_select_agents` |
| 9 | Bảo mật, quyền | [x] lỗi treo máy chủ (PDF của người ngoài) đã hết: 98 giây còn dưới 0,6 giây | [x] không route mới | [x] báo cáo có email không còn sót khi tắt app lúc đóng bộ nhận |
| 10 | ≥ 5 đột biến tự chạy | [x] 12 trên R5, đỏ cả 12; 10 trên `fd46f4d20`: 9 đỏ, một sống (`> 0` thành `>= 0`) gần tương đương vì giấy không có ô tiền dương thì không có gì để điền | [x] 7 đuôi pháp nhân đều đỏ; 8 integration đều đỏ ở R2 | [x] Trên 1.5.18: điều phối 6 (năm đỏ, Z6 sống), Opus 9 (bảy đỏ; P6 gần tương đương, P8 sống). Điều phối chạy lại 29 ca tắt app: đỏ đúng hai ca khe đã chấp nhận |
| 11 | CI, nightly đúng SHA | [x] Chạy trên nhánh tạm `6aa4560d0` = `dev` `d91cbb7f5` + `fd46f4d20`, đồng hồ CI đặt 02/01/2027; ngoài `.github` trùng cây sau gộp. CI `52907936069` xanh ở lần chạy thứ hai (lần một đỏ ca đo giờ `VD-K3`: 1,36 giây so với trần 1 giây; trên máy 0,2 giây), nightly `52907939892` xanh | [x] Nhánh tạm `5cea16eb5` = `a6a57f7e9`, đồng hồ CI 02/01/2027, chỉ khác `.github`: CI `52902052440`, nightly `52902056487` xanh | [-] repo không có CI. Trọn bộ 188 module, 2.081 ca: 3 đỏ đều do khung chạy (một của desktop ẩn, hai của `iso.py`; chạy thường thì 4/4 xanh). 22/22 test EXE xanh |
| 12 | Phản biện | [x] Opus soi R2 → R6 ([R5](../../ai-hoa-don-90-2026-12-29/review/REVIEW-SONNET-R5-OPUS-2026-12-31.md), [R6](../../ai-hoa-don-90-2026-12-29/review/REVIEW-SONNET-R6-OPUS-2026-12-31.md)); R7 chỉ đổi một phép kiểm theo đúng bản thử của Opus, điều phối tự phản biện | [x] Opus soi R3 (báo cáo R3, phần B); điều phối tự phản biện R4 | [x] Opus soi R5 và soi lại 1.5.18: [báo cáo R3](../../ai-hoa-don-90-2026-12-29/review/REVIEW-SONNET-R3-OPUS-2026-12-31.md) phần C; tự phản biện R6 |
| 13 | Tra mã đúng SHA | [x] `git show`, `git grep` | [x] | [x] |
| 14 | Lưu báo cáo nguyên văn | [x] | [x] | [x] |
| 15 | Trung thực | [x] mục _Chưa làm_ | [x] | [x] |
| 16 | Sau merge | [x] Squash PR #351, `dev` `c0765cf00`; cây tệp trùng bản đã test. Không migration | [x] `int/d6` `f5a735604` (`--no-ff`); nội dung trùng `a6a57f7e9`. Migration `20261231050000` thêm vào `merged-migrations.txt` khi `int/d6` vào `dev` | [x] PR #7 vào `main` của repo Tool, `7468369` (Owner cho phép 31/12); nội dung `main` trùng `265e091` |

## A. AI hóa đơn

| Lượt | SHA | Kết quả |
| --- | --- | --- |
| R3 | `9850469ee` | Hết năm lỗi của R2. Opus ([báo cáo](../../ai-hoa-don-90-2026-12-29/review/REVIEW-SONNET-R3-OPUS-2026-12-31.md)) tìm bốn lỗi mới, điều phối dựng lại cả bốn: không đạt |
| R4 | `a0f7e9228` | Hết bốn lỗi đó. Điều phối tìm thêm lỗi khoảng trắng NBSP; Opus ([báo cáo](../../ai-hoa-don-90-2026-12-29/review/REVIEW-SONNET-R4-OPUS-2026-12-31.md)) tìm bốn lỗi cùng gốc: không đạt |
| R5 | `23389b138` | Đổi luật theo `D31-3`: cả hóa đơn chỉ là số âm khi có chữ hoàn tiền. Xóa phần đoán: `invoice-sign.policy.ts` 463 còn 262 dòng, xóa `invoice-item-row.policy.ts` |

Điều phối tự chạy trên `23389b138`:

| Kiểm | Kết quả |
| --- | --- |
| Đọc | trọn `invoice-sign.policy.ts`, diff `invoice-number.policy.ts`, tệp test mới, diff test cũ, PROGRESS §12 |
| Điểm, không gọi AI | `holdout-2` 990/1057 = **93,7 %**, `VERIFIED` sai **0**; `tune-2` 94,2 %, sai 2 (kỳ và mô tả) |
| 6.444 hóa đơn dương có quy đổi | ra âm **0** |
| 9.462 kiểu in dấu | hoàn tiền ra dương 0, dương ra âm 0; 36 ca dương mất tiền (`US$` dính sau số) có từ trước |
| 278 định dạng âm thật của `Intl` | ra dương 0 |
| Văn bản 12.000 ký tự | chậm nhất 546 mili giây |
| 95 hóa đơn mẫu | 5 hóa đơn hoàn tiền đều có chữ hoàn tiền; 90 hóa đơn kia không có |
| Kiểm kiểu, ESLint, Prettier, dependency-cruiser, gate `module-layout` | sạch; 43/43 |
| Unit `ai-assist` | 1.869/1.869 ở `8512a0ac9` |
| 12 đột biến riêng | đỏ cả 12. K4 từng sống; `8512a0ac9` thêm hai ca _hai dòng giảm, một dòng in không sạch_, chạy lại đỏ 2 |

Lượt R6, R7 (`D31-13`: giấy hoàn tiền in số trơn không tự điền tiền), điều phối tự chạy trên `fd46f4d20` hoặc `2bee54275` (sau đó chỉ đổi test):

| Kiểm | Kết quả |
| --- | --- |
| Điểm, không gọi AI | `holdout-2` **93,7 %**, `VERIFIED` sai 0; `tune-2` 94,2 %, sai 2 |
| 6.444 hóa đơn dương; 9.462 kiểu in; 278 định dạng âm | ra âm 0; hoàn tiền ra dương 0; 0 |
| Giấy _Credit note_ với tổng 66, 0.00, −66, thiếu tổng | không tự điền tiền; hóa đơn thường vẫn điền 1.500.000 đ |
| Unit `ai-assist`; gate; kiểm kiểu; ESLint; dependency-cruiser | 1.900/1.900; 376/376; sạch; sạch; sạch |
| Văn bản 12.000 ký tự | chậm nhất 636 mili giây |

**GAP R5-1 → R5-9:** duyệt. R5-1, R5-2: hóa đơn thường có câu như _Hoàn tiền trong 30 ngày_, số gốc in trơn không kèm loại tiền, số quy đổi trong ngoặc ⟹ hiện số âm; không tự điền tiền. Chấp nhận.

## B. Tên hãng

R2: mã đạt, năm đuôi pháp nhân không có test giữ, CI đỏ ở test ngoài phạm vi. R3 và R4 chỉ thêm và sửa test. Ở `a6a57f7e9`: unit 33/33, integration 9/9 trên Postgres cục bộ, chạy đúng ngày 31/12; bốn đột biến điều phối tự đặt đều đỏ.

Ca D-87 đỏ vì test cấp và thu quyền trong **cùng ngày** 31/12: quyền dài ít nhất một ngày nên hết `2027-01-01`, không còn gì để hoàn, phần mềm trả rỗng là đúng. Quyền cấp từ trước, thu ngày 31/12 thì trả lại 32.258 đ; nay có ca ghim cho cả hai.

## C. Tool 1.5.18

Khoảng từ lúc lưu lựa chọn tới lúc ghi dấu: 1.5.17 đo 50 mili giây tới 3,2 giây; 1.5.18 đo 0,0 mili giây, cộng 4 tới 6 mili giây ghi tệp. Khe này chấp nhận. Cả ba EXE khớp mã đã commit (79/79 module), `MANIFEST` 677 dòng không lệch, SHA-256 của ZIP `acf21e1c2afa525b4920840611943b13a1e164c10eb8bf4c8d3bdf82c416741a`.

## Chưa làm

- A: bộ kín `holdout-3`, đọc PDF thật qua API và AI thật (cần Owner cho phép).
- C: test native `agy`; lệch giờ 60 ngày; thao tác tay trên EXE; không diễn tay VD-T2, VD-T3.
- A: CI và nightly xanh trên bản cuối. Phản biện chéo khác hãng không làm: Owner chọn Opus (31/12).
