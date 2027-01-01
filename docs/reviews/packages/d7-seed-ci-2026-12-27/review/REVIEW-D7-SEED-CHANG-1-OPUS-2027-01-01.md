# Review gói 7A chặng 1, dữ liệu demo (Opus, 01/01/2027)

Nhánh `fix/d7-seed`, SHA `496054151577e6e80be4251f0060791725b328d2`, base `f2b594163`, 38 tệp, +1478 / −479, không tệp nào trong `src/modules/`, không migration.

## 1. Kết luận

**Mã seed chạy đúng. Chưa gộp được**, vì còn 5 chỗ Required (ba chỗ là hướng dẫn và bảng demo ghi sai, một chỗ thiếu test, một việc CI chưa ai liệt kê) và phần Task 0, Task 6 chưa làm. Không có Critical.

- Nạp thật với **cả đồng hồ ứng dụng lẫn DB** dời tới ngày cần thử (cách làm ở mục 7):

| Ngày giả lập | Suite | Kết quả |
| --- | --- | --- |
| 02/01/2027 | `seed-rerun` (mã 0 rồi mã 2) | 23/23 xanh |
| **08/01/2027** | `seed-rerun`; `seed`; `seed-demo-people` kèm một ca đọc số liệu của tôi | 23/23; 10/10; 8/8 xanh |
| 31/01/2027 | `seed-rerun` | 23/23 xanh |
| 15/02/2027 | `seed-rerun` | nạp mã 0, nạp lại mã 2; 22/23, đỏ `VD-7A8 / VD-3` (O10), không liên quan tháng 1 |

- Công thức Dự phòng kho khớp `poolPeriodMonthCost` của sản phẩm ở 1.462 phép so (731 ngày của 2027, 2028, bộ dữ liệu gốc và bộ có ghế kết thúc giữa chừng): lệch 0.
- Chữ thông báo theo dõi đúng nguyên văn SPEC A12; bản cũ đưa vào danh sách nâng cấp giống hệt bản ở `f2b594163`. Không có email hay dữ liệu cá nhân thật trong diff: mọi địa chỉ ở `saoviet.example` hoặc `mailboxes.example`.

## 2. Lỗi

### Required

| # | Chỗ | Lỗi và cách thấy | Đề xuất sửa |
| --- | --- | --- | --- |
| R1 | `docs/guides/seed.md:113` | Ghi _đổi `AI_PROVIDER_MODE` trên dịch vụ API/worker và khởi động lại_. **Sai**: đây là tham số vận hành trong DB, đọc bằng `parameters.getValue('AI_PROVIDER_MODE')` (`invocation/provider-mode.service.ts:16`, `decision-analysis.service.ts:264`), không có biến môi trường nào tên này. Làm theo hướng dẫn thì AI vẫn giả lập, màn vẫn hiện _Giả lập, không phải AI_ ngay hôm bảo vệ. `docs/guides/ai-features-usage.md` §3 đã ghi cách đúng | Super Admin gọi `PUT /operating-parameters/AI_PROVIDER_MODE` `{ "value": "MODEL", "reason": "…" }`, không khởi động lại; điều kiện trước: env `AI_SERVICE_BASE_URL`, `AI_SERVICE_TOKEN` |
| R2 | `docs/guides/seed.md:96-107` | Mục bốn hộp thư nằm trong phần VPS, ngay dưới `.env.seed`, nhưng không nói đặt biến ở **tệp nào**. Đặt vào `.env.seed` thì `seed.sh:56` từ chối. Chạy thử đúng hàm `read_settings`: `REFUSED: unknown seed configuration key`, mã 3. Lệnh seed chạy trong container `api`, chỉ nhận env từ `.env.app` (`docker-compose.prod.yml:82-83`). Ngoài ra hai mục mới chen vào giữa câu hướng dẫn và khối lệnh `chmod 600 … seed.sh`, nên lệnh nạp nay nằm dưới mục _Bước kiểm tra cuối … sau khi nạp xong_ | Ghi rõ: VPS đặt ở `/opt/slm/backend/.env.app`, máy local ở `.env.seed.local`, không đặt ở `.env.seed`. Đưa hai mục mới xuống sau khối lệnh và phần reset |
| R3 | `DEMO-DATA-MAP.md:17` | Dòng kho K4 mới ghi lô `m365-office-stock` có `ASSIGNED` (2). DB sau khi nạp: Office 2024 `IN_STORE` 8, `ASSIGNED` **0**; hai khóa `ASSIGNED` thuộc lô **Visio** (R56, R57). Lỗi sinh ra khi tách dòng, và SPEC A5 coi bảng này là nguồn duy nhất. Test không bắt vì chỉ kiểm dòng Request | Lô `m365-office-stock`: `IN_STORE` (8). Lô `m365-visio-stock`: `ASSIGNED` (2) |
| R4 | `demo-documents.steps.ts` `invoiceSeller`, `invoiceDocument` | Chỗ nối dây của A13 không có test. Hai đột biến **sống**: U10 (tệp `W9-INV-17` in Nova Việt thay vì Bình Minh), U9 (dấu hiệu mô phỏng ghi riêng tên hãng, trái SPEC A13 và `VD-7A14`). `VD-7A14` tự gọi `invoicePdf`, `readPageOf`; `VD-7A15` chỉ đọc cờ, mà cờ lấy từ dấu hiệu chứ không từ chữ in. Mã hiện đúng, tôi đã mở tệp thật | Trong `VD-4 & VD-5` của `seed-rerun`: tệp `W9-INV-17` chứa `UNRELATED_DEMO_SELLER.name`, mọi tệp khác chứa `, đại lý `; trong `VD-7A15`: `sellerName` của bản đọc `W9-INV-17` và một hóa đơn thường bằng đúng dòng _Đơn vị bán hàng_ |
| R5 | Việc còn lại của Task 6, chưa có trong PROGRESS lẫn PLAN | `seed-check-runtime` rời đồng hồ giả thì chạy ở `integration-inband`. `dev` `645413adf` đặt job này **8 phút** (`ci.yml:283`; 10 ở `nightly.yml:87`). Số đo trên GitHub: in-band 237 giây (`52970542993`), lớn nhất 314; suite này 209 và 195 giây. Cộng lại 446 tới 523 giây, quá 480 thì job bị hủy, và `deploy` cần job này xanh | Khi rebase lên `dev`: nâng `timeout-minutes` của `integration-inband` theo quy tắc _đo lớn nhất + 50 %_, khoảng 14 phút, ở cả hai workflow và bảng trong `test/README.md` (`check-script-order.test.mjs` bắt ba chỗ phải bằng nhau) |

### Optional

| # | Chỗ | Nội dung |
| --- | --- | --- |
| O1 | `W9-INV-12`, `demo-documents.steps.ts:294` | **Có từ trước gói này**, nhưng nằm trong dòng demo _Finance kiểm tra PDF … ngoại tệ_: PDF in `SL: 8 \| Đơn giá: 4.00 VND \| Thành tiền: 800.000 VND`. Bước nạp không truyền `currency`. Hội đồng mở tệp sẽ thấy sai, AI thật đọc cũng lệch. Nên sửa cùng lượt này |
| O2 | `finance.steps.ts:101-111` | Nối dây A11 không có test: U6 (năm nay vẫn gửi 34 triệu) và U7 (năm sau cũng tính theo ngày nạp) đều sống, 695/695 xanh. Tháng 1 không đổi số nên không chặn buổi bảo vệ. Một ca unit gọi bước `budget.cycles` ở `2027-02-15`, so thân `POST /budget-cycles` của hai năm, là đủ |
| O3 | `seed-demo-people…:244-245` | `VD-7A11` kiểm _có trường điền sẵn_ bằng `Object.keys(prefill).length > 0`. Đối tượng này luôn có `body`, `cells`, `layout`…, nên không bao giờ đỏ. Kiểm `prefill.body.quantity`, `netAmount` |
| O4 | `demo-data-map.ts` | Unit chỉ thử sai **gói**. Bỏ phép so người (U11) hoặc trạng thái (U12) thì 695/695 vẫn xanh. Thêm hai dòng vào `VD-7A5b`. Dòng Request viết sai mẫu bị bỏ qua im lặng, chỉ có sàn 11 dòng chặn. Phép đo cũ đòi đúng một Request mỗi mã, bản mới gộp trùng bằng `Map` |
| O5 | `seed-rerun` `VD-3`, `VD-12` | `companySpent?.amount ?? 0` và `poolSpent ?? 0`: API trả `null` cũng xanh ở tháng 1. Ngày 08/01 API trả `"0"` thật, nên hiện không sai |
| O6 | `docs/guides/seed.md:5` | Ghi ba ngày _do job `seed-dates` xác minh_; job này chưa tồn tại ở SHA này. Đúng khi Task 0 xong |
| O7 | `pdf-builders.ts` | Hóa đơn Bình Minh mang ký hiệu `1C27TNV`, đuôi của Nova Việt. SPEC chỉ nói hai số năm |
| O8 | `pool-reserve.policy.ts:62` | Dòng thuê bao không ghi `quantity` sẽ lấy tổng cả thuê bao. Bộ dữ liệu hiện không có dòng nào như vậy; chặng 2 nên dùng `lineQuantityOf` |
| O9 | Khác | `budget-targets.ts` và `demo-documents.steps.ts` đều 494/500 dòng, `RESERVE_PERCENTS` bọc `...[…]` để né định dạng; chặng 2 phải tách tệp. `seed-rerun` bỏ 12 chú thích giải thích số đếm, không cần thiết. Commit `43e22f8bd` thiếu thân _SPEC A8: cũ ⟹ mới_. Không ca nào tên bắt đầu bằng `VD-7A1`. Bảng mới trong README không theo Prettier (không nằm trong phạm vi cổng) |
| O10 | `seed-rerun` `VD-7A8 / VD-3`, **chỉ nạp trong tháng 2** | Ngày 15/02: chênh 2.194.000 đ, ngưỡng 5 % là 1.200.800 đ (thực chi công ty 24.016.000 đ), tức 9,1 %. Giải thích ở mục 3.7. Không phải lỗi mã seed hay cách dời đồng hồ. Từ 01/02/2027, CI giờ thật sẽ đỏ ở ca này |

## 3. Trả lời các điểm được giao soi

1. **Dự phòng kho, ngân sách.** Tháng 1 (`lastClosedMonth = 0`) giữ 34 triệu, tiền ghế trống 0, không chia cho 0. Ghế kết thúc giữa tháng và trước tháng tính đúng như sản phẩm. Số: 01/02/2027 là 10,8 triệu, 28/02 11,2, 31/03 22,7, 03/05 44,0. Trần năm dùng cùng số. ITO 88 triệu ở 01, 02, 08 và 31/01.
2. **`activityDayOf`.** Quét mọi ngày 2026, 2027, 2028: 0 dòng rơi vào tương lai, 0 dòng vào đúng ngày nạp, 0 dòng trước ngày cấp. Chỉ **một** người bị kẹp, `NV-ITA2` trên Jira (93 ngày thành 89 tới 92), 60 ngày trong ba năm. Ghế này bị loại là tài khoản máy nên không đổi mức khuyến nghị. Lỗi 01/01 sửa đúng gốc; đồng ý GAP-2.
3. **Dữ liệu trạng thái công cụ bị bỏ.** Trong `src/`, `tool_status_snapshots` chỉ được đọc ở màn trạng thái công cụ của máy và job xóa theo hạn. Thẻ AI của trưởng phòng, ghost seat, tổng quan không đọc bảng này. Lịch sử số lượt dùng giữ nguyên, `VD-7A9` và `B14` xanh. Hai tệp `collector-history.policy` **không bị xóa**, chỉ bỏ phần hạn mức.
4. **Kỳ vọng bị sửa.** Mọi chỗ có lý do đúng SPEC A8, A11, A12, A13. Phép loại `K1` chỉ bỏ đúng `R39`, `R51`, `R54` (xem DB ngày 08/01). Chỗ lỏng hơn trước: O4, O5.
5. **Đồng hồ giả.** Năm suite gỡ ra vẫn chạy trong CI: bốn suite ở `integration`, `seed-check-runtime` ở `integration-inband`, vì `TEST_SKIP_RELEASE_CLOCK` bỏ qua theo chính danh sách này. Coder **chưa chạy** ba suite (`seed-bootstrap`, `seed-emergency-seat`, `seed-check-runtime`) ở giờ thật. Tôi chạy hai suite đầu: 3/3 xanh ở giờ thật 01/01/2027. `seed-check-runtime` cần superuser và Redis nên chỉ kiểm được trên GitHub.
6. **PDF.** Mở `W8-INV-04`, `W9-INV-12`, `W9-INV-17` và đọc chữ của 5 tệp khác: dấu tiếng Việt đủ, tổng tiền và thuế đúng, tên hãng đúng. Ba mã số thuế đều sai số kiểm tra. Sai duy nhất là O1.

7. **Ca đỏ ngày 15/02 (O10).** Chênh 2.194.000 đ bằng đúng tổng phần ghi dư của bốn hóa đơn cố ý lệch số ghế, kỳ tháng trước: Google Workspace dư 1 ghế 420.000, Canva 625.000, Figma 500.000, ChatGPT 649.000.
   - `companySpent` tính hóa đơn theo **kỳ dịch vụ** (`seat-month.repo.ts:256`), nên bảy hóa đơn kỳ tháng 1 vào ngay: 24.016.000 đ.
   - Phần chênh của kho lại ghi vào **tháng ký** (`purchase-invoice-confirmation.service.ts:163`), là tháng 2, chưa khép, nên chưa nằm trong _Chưa phân bổ_. Tiền ghế cộng ghế trống tháng 1 là 21.822.000 đ. Hiệu hai số ra đúng 2.194.000 đ.
   - Ngày 26/12 xanh vì trong năm có nhiều tháng hóa đơn, cùng khoản dư này nhỏ hơn 5 %. Tháng 2 chỉ có một tháng làm mẫu số, nên đỏ cả tháng. Tính tay cho tháng 3: chênh khoảng −302.000 đ trên 43.342.000 đ, trong ngưỡng.
   - Nguồn là **SPEC A8**: câu _từ tháng 2 giữ ngưỡng, nhờ A11_ chỉ đúng với Dự phòng kho, không đúng với chênh thực chi. Đây là ca SPEC sai mà coder không ghi GAP, vì chưa ai nạp ở tháng 2.
   - **Không ảnh hưởng buổi bảo vệ 08/01/2027**: hóa đơn kỳ tháng 12 thuộc năm 2026, nên cả hai số năm 2027 bằng 0, đã thấy ở DB ngày 08/01. Nếu sau này cần CI xanh ở tháng 2: trừ phần chênh đã ký mà tháng ký chưa khép ra khỏi phép so, không nới ngưỡng 5 %. Cần điều phối chốt lại SPEC.

## 4. Việc còn lại trước khi gộp

Coder ghi đúng phần đang chờ, nhưng **thiếu mục 4, 5, 8**:

1. `nightly.yml`: job `seed-dates` (ba ngày, `fail-fast: false`, 40 phút), input `seed_dates_only`, `if` cho mọi job khác.
2. `nightly.yml` và `ci.yml`: bỏ hai bước đổi giờ của job `flows`.
3. `test/README.md`: dòng 15, 41, 166 tới 171 còn ghi _15 suite_, _tạm chạy 5 suite seed_.
4. Nâng hạn giờ `integration-inband` (R5), và kiểm lại hạn của `integration`: bốn suite seed thêm khoảng 1.183 giây, `seed-rerun` một mình 628 giây, chưa kể hai suite mới.
5. Sửa `scripts/verify/check-script-order.test.mjs`: bản ở `dev` ghi cứng các bước có `if` của từng job, gồm `Restore the runner clock` của `flows` (mục 2 bỏ bước này).
6. `pnpm ci:suite-seconds`: bốn suite seed và hai suite mới chưa có số, bộ chia coi là trung vị 10,9 giây.
7. MUT-7A4 trên GitHub (đã có bằng chứng local, mục 6), CI đủ, nightly, ba ngày `seed-dates` đúng SHA cuối.
8. R1 tới R4.

Gói CI nhanh **đã vào `dev`** ở `645413adf` (PR #355). Gộp thử `fix/d7-seed` với `origin/dev` không xung đột, nhánh 7D cũng không. Vậy không còn lý do chờ: coder làm được ngay các mục trên.

## 5. SPEC và VD ⟹ mã ⟹ test

| Mục | Mã | Test | Kết quả |
| --- | --- | --- | --- |
| A1, `VD-7A1` | toàn seed, `vendor-files.ts:66` | `seed`, `seed-rerun` | Đúng ở các ngày trong mục 1; còn lượt GitHub |
| A2, `VD-7A2`, `2b`, `2c` | `budget-targets.ts:395` | `budget-targets.spec.ts` | Đúng, đủ mốc, quét hai năm |
| A5, `VD-7A5`, `5b` | `demo-data-map.ts`, bảng | `seed-rerun`, `demo-data-map.spec.ts` | Dòng Request đúng; R3, O4 |
| A6, `VD-7A4` | `reportEmailOf` | `seed-real-mailboxes` | Đọc mã test: đúng. Lượt chạy là của coder |
| A7, `VD-7A6`, `6b` | không sửa mã | `seed-demo-people` | Đúng, xanh ngày 08/01. Đồng ý GAP-3 |
| A8, `VD-7A8`, `VD-7A3` | `seed-year-start.ts` | `seed-rerun`, unit | Đúng; O5 |
| A9, `VD-7A9` | không sửa mã | `seed-demo-people` | Đúng |
| A10, `VD-7A10`, `7A11`, `7A16` | bảng demo | `seed-demo-people` | Đúng. DB: `NV-DES1` giữ ChatGPT, Figma; `NV-ENG2` giữ Claude, Google Workspace, Jira. O3 |
| A11, `VD-7A12` | `pool-reserve.policy.ts`, `finance.steps.ts` | `pool-reserve.policy.spec.ts` | Công thức đúng; nối dây không có test (O2) |
| A12, `VD-7A13` | `devices.ts`, `collector.steps.ts` | unit, `seed-notice-upgrade`, `seed-rerun` | Đúng. Tôi chạy `seed-notice-upgrade`: xanh |
| A13, `VD-7A14`, `7A15` | `pdf-builders.ts`, `demo-documents.steps.ts` | unit, `seed-demo-people` | Mã đúng; R4, O1, O7 |
| A14 | `docs/guides/seed.md` | không | **Lệch**: R1, R2 |
| B6 | `release-clock-suites.cjs` | `check-script-order.test.mjs` | Phần local đúng; workflow chưa làm; R5 |

GAP: đồng ý GAP-1, 2, 3, 4. GAP-5 đúng nhưng thiếu việc (mục 4). Ngoài chỗ SPEC A8 sai ở O10, không thấy ca hai nghĩa nào bị bỏ sót.

## 6. Đột biến tự chạy

Nền: 695/695 xanh. Mỗi đột biến chạy toàn bộ unit `src/cli/seed/`.

| Mã | Đột biến | Kết quả | Dòng đỏ |
| --- | --- | --- | --- |
| U1 | Kho: bỏ dòng bỏ qua ghế hết hạn trước tháng | Đỏ | `Expected: 300903 / Received: 164617` |
| U2 | Kho: tính cả tháng đang mở | Đỏ | `Expected: >= 0.85 / Received: 0.4588…` |
| U3 | Kho: dòng thuê bao nào cũng trừ ghế | Đỏ | `Expected: 10053323 / Received: 9678323` |
| U4 | Kho: bỏ ngày cấp ghế | Đỏ | `Expected: 10053323 / Received: 9263000` |
| U5 | Bỏ kẹp ngày hoạt động | Đỏ | `Expected: "2026-10-01" / Received: "2026-09-30"` |
| U6 | Năm nay vẫn gửi 34 triệu | **Sống** | O2 |
| U7 | Năm sau cũng tính theo ngày nạp | **Sống** | O2 |
| U8 | Năm trong ký hiệu hóa đơn viết cứng | Đỏ | `Expected substring: "1C25TNV"` |
| U9 | Dấu hiệu mô phỏng ghi riêng tên hãng | **Sống** | R4 |
| U10 | `W9-INV-17` in Nova Việt | **Sống** | R4 |
| U11 | So bảng demo: bỏ so người | **Sống** | O4 |
| U12 | So bảng demo: bỏ so trạng thái | **Sống** | O4 |
| U13 | Lịch sử thiếu ngày vẫn coi là đủ | Đỏ | 6 ca của `collector historical HTTP flow` |
| U14 | Ngân sách: bỏ biên 1,2 của dự báo | Đỏ | `Expected: "GREEN" / Received: "RED"` |
| U15 | Trần không cộng Dự phòng kho | Đỏ | `Expected: >= 321131666 / Received: 319000000` |
| MUT-7A4 | `monthlyDates` kẹp về 01/01, nạp ở đồng hồ 02/01/2027 | Đỏ, 4/10 ca | `cần 5 thuê bao vượt 10 %, có 0`; `ghost.decisions` xung đột; nạp lại `Expected: 2 / Received: 4` |

MUT-7A1, 2, 3, 5, 6, 7, 8 là số của coder; tôi không chạy lại nguyên bản.

## 7. Cách dời đồng hồ trên máy

Windows không dời được giờ riêng cho PostgreSQL, nên tôi dựng một DB mẫu riêng từ mẫu đã migrate: schema `clock` có `now()`, `clock_timestamp()`… cộng số ngày, 169 giá trị mặc định của cột đổi sang hàm này, `search_path` đặt `clock` trước `pg_catalog`; `Date` trong tiến trình test cộng cùng số ngày. Giờ **chạy**, không đứng. Lượt đầu DB chưa dời thì gặp đúng bẫy SPEC B6 (_9 thẻ phân tích còn tạm thời sau 180 s_); dời đủ thì hết. Không sửa tệp nào trong repo. Cách này không thay job `seed-dates`, vốn đổi giờ cả máy trên Linux.

## 8. Checklist 16 dòng

| # | Trạng thái | Bằng chứng |
| --- | --- | --- |
| 1 | [x] | Bốn skill ở đầu việc |
| 2 | [x] | SHA, base, 38 tệp |
| 3 | [x] | Sổ tệp mục 9 |
| 4 | [x] | Mục 3.4 |
| 5 | [x] | Mục 5 |
| 6 | [x] | ESLint 0 lỗi trên mọi tệp `.ts` đã đổi; `arch:check` là số của coder |
| 7 | [-] | Không có migration |
| 8 | [x] | `poolReserveFor`, `activityDayOf`, `invoiceSeller` được bước nạp gọi; `W9-INV-17` có trong DB và hàng chờ |
| 9 | [x] | Không route mới; không lộ email thật, secret |
| 10 | [x] | 15 đột biến unit, 1 integration |
| 11 | [ ] | **Chưa có CI nào** đúng SHA này, nên chưa được ghi Đạt |
| 12 | [x] | Báo cáo này; chạy chéo hãng khác: để điều phối hỏi Owner |
| 13 | [x] | `git grep`, `git show` đúng SHA |
| 14 | [x] | Tệp này |
| 15 | [x] | Mục 10 |
| 16 | [-] | Chưa gộp |

## 9. Sổ tệp

**Đọc hết diff cả 38 tệp.** Đọc thêm trọn tệp gốc: `pool-reserve.policy.ts`, `vendor-files.ts`, `collector.steps.ts`, `collector-history.policy.ts`, `baseline.steps.ts`, `demo-data-map.ts`, `seed-year-start.ts`, `release-clock-suites.cjs`, `run-release-clock.cjs`, `usage.ts`, `seats.ts`. Đọc tệp gốc quanh chỗ đổi: `budget-targets.ts`, `demo-documents.steps.ts`, `pdf-builders.ts`, `documents.ts`, `devices.ts`, `finance.steps.ts`, `demo-fixture.types.ts`, `invoice-reading-kit.ts`, `seed-v6-queries.ts`, `seed-historical-spend.ts`, `seed-rerun`, `seed.md`, README; với các tệp test còn lại thì phần đổi là toàn bộ nội dung cần xét. Không tệp nào chưa đọc.

## 10. Chưa làm, hoặc chỉ dựa vào coder

- CI, nightly, `seed-dates` trên GitHub: chưa ai chạy ở SHA này.
- `seed-check-runtime` ở giờ thật: chưa chạy.
- `seed-real-mailboxes`, `typecheck`, `test:gates`, `arch:check`, `build`: dựa vào số của coder.
- Không thử với AI thật, không chạy trên VPS.
- Ngày 15/02 chỉ chạy `seed-rerun`; các tháng sau chưa nạp thật, số ở O10 cho tháng 3 là tính tay.
- Dọn dẹp: worktree `rv-d7s` sạch ở `496054151`. Tệp tạm nằm trong `scratchpad/clock`.
