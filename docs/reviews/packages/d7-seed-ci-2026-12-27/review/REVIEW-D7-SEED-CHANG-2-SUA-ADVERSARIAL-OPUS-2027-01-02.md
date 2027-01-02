# Soát đối kháng lượt sửa 7A chặng 2, `f226dbc5a..24dfc0089`

**Kết luận:** 0 Critical, 2 Required (đều nhỏ), 9 Nit.

- Ba lỗi bắt buộc của lượt trước đã sửa đúng. R1 và phần ngày hợp đồng: tôi tính lại bằng script riêng. R2: đọc mã và ca unit.
- Không ngày nạp nào làm bước rà kho trả `conflict`, kể cả khi tắt lịch sử.
- Chỗ đáng lo nhất là N8: lượt nạp đứt giữa chừng rồi `--continue` ở ngày khác ra số sai mà vẫn thoát mã 0. Không tin nào giao việc này cho coder, cũng chưa ai quyết bỏ.

Skill đã đọc trước khi soát: `code-review-and-quality`, `doubt-driven-development`, `security-and-hardening`. Không chạy chéo hãng.

---

## Required

### RQ1. Nạp đứt giữa chừng, `--continue` ngày khác: hóa đơn lệch sổ ghế, mã thoát 0 (N8, chưa sửa)

- **Nhãn:** LÝ THUYẾT, chỉ xảy ra khi lượt nạp đứt. Chặng 1 không có lỗi này vì số ghế là hằng số. Các con số dưới đây là tính bằng hàm thuần, chưa chạy trên DB.
- **Chỗ:** `seat-history.policy.ts:54-90`, `history.steps.ts:214-216`, `local-demo-seat-history.api.ts:44`.
- **Đường đi:** `history.seats` ghi sổ theo ngày A. Chạy lại ngày B thì sổ đã có `note` nên trả `present`. Nhưng hóa đơn và dự phòng kho lại tính số ghế từ ngày B, không đọc sổ.

| Đứt ngày → chạy tiếp                        | Kết quả                                                                                         |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| 31/01 → 01/02                               | 7 hóa đơn lệch sổ. Ví dụ Microsoft 365 12/2026 ghi 9 ghế, sổ 12; ChatGPT 11/2026 ghi 3, sổ 5    |
| 31/01 → 01/02 (đứt trước `history.budgets`) | Dự phòng kho 2026 chỉ khoảng 9 triệu, trong khi ghế trống thật 16.673.339 đ ⟹ báo vượt dự phòng |
| 04/01 → 05/01                               | Lệch 3 tháng: Google 02/2026, GitHub và Jira 10/2025                                            |
| 09→10, 14→15, 16→17, 21→22, 26→27           | Lệch 1 tháng mỗi cặp                                                                            |
| 28→29, 30→31                                | Lệch 2 tháng mỗi cặp                                                                            |
| 07→08, 08→09 và các cặp còn lại             | Không lệch hóa đơn                                                                              |

- **Người dùng thấy:** ngoài hai phiếu lệch cố ý còn có phiếu lệch mở lạ, trái SPEC A3 _"không hóa đơn lịch sử nào mở phiếu lệch"_. `docs/guides/seed.md:281` lại hứa `--continue` chạy được _"kể cả qua nửa đêm giữa hai lượt"_.
- **Sửa gọn nhất:** thêm một câu vào `seed.md` và README: _"Lượt nạp chưa xong mà đã sang ngày khác thì xóa và nạp lại, không `--continue`"_. Sửa trọn: `history.invoices` lấy số ghế từ `GET /subscription-lines/:id/seat-changes`. Nếu Owner chấp nhận rủi ro thì ghi quyết định.

### RQ2. Nightly `integration-inband` chưa theo luật "lớn nhất + 50 %" (GAP-19)

- **Chỗ:** `nightly.yml:94` vẫn 16 phút. Lượt cuối `53228701486` đo 697 giây × 1,5 = 17,4 ⟹ phải là **18 phút**.
- Việc 5 của đề bài ghi _"lượt cuối có số lớn hơn thì dùng số đó"_. Hậu quả thấp, vì còn dư khoảng 38 %.
- **Sửa:** `nightly.yml` và bảng trong `test/README.md`. `check-script-order.test.mjs` không có sàn cho job này, nên thêm.

---

## Nit

| #   | Chỗ                                                        | Nội dung                                                                                                                                                                                                                                                                                                                                                                                                         | Sửa                                    |
| --- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| 1   | `DEMO-DATA-MAP.md:48`, README mục 14                       | Chỉ đúng khi nạp 01 đến 11/01. Nạp **12 đến 31/01** thì Jira trả tiền từ 11/2026, hóa đơn chờ ký là `W9-INV-JIRA-202611`. Jira 10/2026 không có hóa đơn và không nằm trong danh sách thiếu                                                                                                                                                                                                                       | Thêm một câu; không chỉ để ở kịch bản  |
| 2   | `seed.md:142`, README:9, `operational-commands.md:60`      | _"Lâu hơn 7 phút vì 120 yêu cầu/phút"_ sai cơ sở. Hạn này tính **theo từng route và IP** (`throttler.guard.js:148`, `runtime-details.md:28`), không phải tổng. Nếu tính tổng thì 3.033 lời gọi đã là 25 phút, mâu thuẫn luôn với _"12–15 phút"_. Số đo thật chỉ thêm 75 giây. Route dễ chạm hạn nhất là `POST /notifications/:id/read` (khoảng 234 lời gọi), tôi ước thêm 1–2 phút. Lỗi này có từ PLAN và đề bài | Ghi số đo thật, bỏ phép chia           |
| 3   | README:10 và :255, `operational-commands.md`               | _"Sẽ dừng ở bước `history.seats`"_, _"không chạy tiếp"_: không đúng. 86/130 bước bị chặn, **43 bước khác vẫn chạy**, gồm `demo.contracts`, `collector.*`, `budget.next-year`. DB cũ nạp dở thì các bước này vẫn ghi thêm. Mã 4 là đúng                                                                                                                                                                           | Sửa chữ                                |
| 4   | `seat-history.policy.spec.ts:138`                          | Tên ca ghi _"40% idle"_ nhưng chỉ kiểm 5 ghế, không kiểm 3 người giữ, tỷ lệ, hay ChatGPT đứng thứ tư. SPEC đòi unit đúng mọi ngày tháng 1                                                                                                                                                                                                                                                                        | Thêm số người giữ và thứ hạng          |
| 5   | `history.steps.spec.ts`, `budget-lite-stock.steps.spec.ts` | Chế độ `--dry-run` không có ca nào giữ: M4 và M8 ở dưới đều sống. GAP-17 nói _"báo sớm cả khi dry-run"_ nhưng không có test                                                                                                                                                                                                                                                                                      | Thêm hai ca `mode: 'plan'`             |
| 6   | `suite-seconds.json`                                       | Sinh từ CI `53225658645`, lượt này **đỏ** ở `quality`. `test/README.md` ghi phải lấy từ _"lượt xanh đầy đủ"_. Bốn nhóm integration của lượt đó xanh nên số vẫn dùng được                                                                                                                                                                                                                                         | Ghi GAP hoặc sinh lại từ `53228101091` |
| 7   | `test/README.md` bảng giờ                                  | `http-contract` ghi 419, lượt cuối 430; `release-clock` ghi 216, nightly cuối 219. Giới hạn 11 và 6 phút vẫn đúng                                                                                                                                                                                                                                                                                                | Cập nhật số                            |
| 8   | VD-7H15                                                    | SPEC: _"lượt thứ ba không gọi gì thêm"_. Mã vẫn đọc 4 đến 12 trang thông báo, test chỉ cấm POST. Hợp lý nhưng chưa ghi GAP                                                                                                                                                                                                                                                                                       | Sửa chữ SPEC thành "không ghi gì thêm" |
| 9   | PLAN-SEED Task 9 bước 2                                    | Còn câu _"chỉ khi vừa ghi hóa đơn mới"_, trái SPEC 1.3                                                                                                                                                                                                                                                                                                                                                           | Điều phối sửa PLAN                     |

---

## Bảng mục cũ

| Mục           | Trạng thái                   | Bằng chứng                                                                                                                                           |
| ------------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1            | **Đã sửa**                   | `budget-lite-stock.steps.ts:144-163`. ChatGPT hạng 4, đúng 40,00 % ở cả hai tháng, 731/731 ngày của 2027, 2028                                       |
| R2            | **Đã sửa**                   | `history.steps.ts:125`. Câu chữ tài liệu còn sai (Nit 3)                                                                                             |
| N1            | **Đã sửa**                   | 134 = 55 + 79, đúng mọi ngày tháng 1. Còn Nit 1                                                                                                      |
| N2            | **Một phần**                 | CI đúng; nightly inband còn thiếu (RQ2)                                                                                                              |
| N3            | **Đã sửa**                   | `history.steps.ts:329-334`                                                                                                                           |
| N4            | **Đã sửa**, còn câu sai      | Nit 2, 3                                                                                                                                             |
| N5            | **Chưa sửa**, điều phối nhận | Mã không đổi; tài liệu repo sai cho 12 đến 31/01                                                                                                     |
| N6            | **Chưa sửa**, điều phối nhận | Kịch bản: lọc _Chờ ký_                                                                                                                               |
| N7            | **Đã sửa**                   | `local-demo-past-budget.api.ts:91-93`                                                                                                                |
| N8            | **Chưa sửa, không ai quyết** | RQ1. ChatGPT đủ ghế sớm làm thêm một tháng bị lệch                                                                                                   |
| N9            | **Chưa sửa**                 | `local-demo-confirmation-challenge.api.ts:69`: `RATE_LIMITED` vẫn làm lượt `failed`. Chờ 60 giây rồi chạy lại là được, nên ghi một câu vào `seed.md` |
| N10           | **Đã sửa**                   | 02 và 31/01: 2 skipped; 08/01: 37/37                                                                                                                 |
| N11           | **Đã sửa**                   | `seed-run.ts:59-71`, một `nextMonthOf`                                                                                                               |
| Ngày hợp đồng | **Đã sửa**                   | `seat-history.policy.ts:165`                                                                                                                         |

---

## Mục 2. Tính lại độc lập

Chạy cho 31 ngày tháng 1/2027 và 28/02, 01/03, 31/05, 31/12/2027, 31/01, 29/02, 31/03/2028.

- **Ghế trống:** công thức tự viết khớp `idleCostOf` ở cả 38 ngày. 08/01: 3.397.605 và 16.249.763.
- **Dự phòng kho đổi theo ngày nạp:** cặp _5 và 20 triệu_ trong SPEC là của 08/01. Nạp 01, 02, 05, 06, 07/01 ra **4 và 20**; 17, 18/01 ra 5 và 19; 25, 26/01 ra 6 và 20; 31/01 ra 4 và 21. Tỷ lệ tháng 1 cao nhất 12,4 %, dưới 15 %.
- **Hóa đơn:** không cặp thuê bao và tháng nào thiếu hay thừa. Tháng 1 luôn 55 + 79, trong đó 117 `HIST-`. Số ghế bằng sổ, trừ bốn hóa đơn cố ý lệch `W9-INV-13` đến `16`.
- **Hợp đồng:** ngày hiệu lực không sau thuê bao và không sau ngày mua lô (D0 − 40) ở mọi ngày; không có lịch sử thì đúng D0 − 200. Cả 5 hợp đồng hết hạn 22/06/2027 trong khi thuê bao tới 31/12/2027: đúng SPEC (_giữ nguyên_), nhưng người xem có thể hỏi.
- **Rà kho, bật và tắt lịch sử:** 731/731 ngày đủ 5 thuê bao trên 10 %, không ngày nào `conflict`.

| Nạp 08/01, tháng 12/2026 | Tiền trống | Tỷ lệ      |
| ------------------------ | ---------- | ---------- |
| Google Workspace         | 2.940.000  | 70 %       |
| Figma, Canva (bằng nhau) | 1.875.000  | 44 %, 50 % |
| **ChatGPT, hạng 4**      | 1.298.000  | 40 %       |
| Microsoft 365            | 939.000    | 25 %       |

Figma và Canva bằng tiền nên thứ tự 2, 3 theo id ngẫu nhiên; không ảnh hưởng việc quá hạn.

## Mục 3. Nạp lại và `--continue`

Mô phỏng bằng hàm thuần, không có DB.

| Tình huống                        | Kết quả                                                                                                                          |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Cùng ngày, hôm sau (08→09, 11→12) | Hai bước hóa đơn không ghi thêm, khớp mã 2. Cùng ngày: nightly xác nhận ở ba ngày. Hôm sau: chưa có lượt thật với bản có lịch sử |
| Nạp xong 31/01 → 01/02            | `history.invoices` ghi thêm đúng một: `HIST-JIRA-202610` (5 ghế, khớp sổ) ⟹ mã 0, không phải 2. Vô hại                           |
| Nạp xong 31/01 → 01/03            | Ghi thêm 4 hóa đơn, khớp sổ                                                                                                      |
| Đứt giữa chừng, sang ngày khác    | RQ1                                                                                                                              |
| DB nạp bằng bản cũ                | `conflict`, mã 4                                                                                                                 |
| DB nạp bằng `c5dabf64b`           | Không bị chặn, nhưng giữ số cũ (việc quá hạn sai, hợp đồng D0 − 200). Muốn số mới phải nạp lại                                   |

- **Nhánh `conflict` không chặn nhầm DB đúng:** ngày bắt đầu bằng nhau thì qua; danh sách thuê bao xếp `createdAt` tăng dần nên gia hạn lúc diễn không đổi dòng được đọc.
- **Đọc thông báo mỗi lượt:** thêm 4 lời gọi khi mỗi người một trang, 12 khi ba trang. Không còn gì chưa đọc thì trả `present`, mã 2 giữ nguyên.

## Mục 4. ChatGPT đủ ghế sớm một tháng

- **Phiếu lệch:** không thêm. Hóa đơn `W10-HIST-CHATGPT-202611` tăng 3 lên 5 ghế, khớp sổ.
- **Chênh thực chi 2026:** không đổi, vì hóa đơn và ghế trống cùng tăng 1.298.000 đ.
- **Dự phòng kho năm Y:** tháng 1 vẫn 34 triệu. Mốc 28/02 giữ 10.053.323; 30/06 và 31/12 tăng 1.298.000 đ, đúng SPEC.
- **A15:** không đổi, vì ENG không giữ ChatGPT. Đèn đúng (ENG vàng, bốn phòng xanh) ở cả 31 ngày tháng 1, nhưng **số tiền đổi theo ngày nạp**:

| Nạp   | Chi T1–T9  | Còn lại   |
| ----- | ---------- | --------- |
| 02/01 | 18.618.000 | 1.201.000 |
| 07/01 | 18.545.903 | 1.273.097 |
| 08/01 | 18.532.355 | 1.286.645 |

`DEMO-DATA-MAP` đã ghi _"số chuẩn ở mốc 08/01"_; nạp ngày khác thì kịch bản phải đổi số.

## Mục 5. Test

| Mã                                        | Đánh giá                                                                         |
| ----------------------------------------- | -------------------------------------------------------------------------------- |
| 7H1, 7H2, 7H3, 7H4, 7H7, 7H9 → 7H12, 7H16 | Đủ chữ SPEC; 7H2 so đúng số, 7H3 in tên cặp thiếu hoặc thừa                      |
| 7H5                                       | Yếu hơn: seat-tháng chỉ so số dòng và tổng theo năm                              |
| 7H6                                       | Yếu hơn: chỉ kiểm có ngân sách; _"mọi Request đúng kết quả"_ dựa vào `satisfies` |
| 7H8                                       | Chỉ đếm 2 xong, 2 mở, không kiểm thuê bao dưới ngưỡng. Nay có 7H13 bù            |
| 7H13                                      | Integration đủ; unit yếu (Nit 4)                                                 |
| 7H14                                      | Integration dùng `<=`; unit khóa đúng từng ngày                                  |
| 7H15                                      | Nit 8                                                                            |

- **Skip đúng chỗ.** Ca tháng 1 sẽ bỏ qua ở CI thường từ 01/02.
- **Kỳ vọng bị nới:** không thấy. `"2026-11-01"` thành `"2026-11"` là sửa đúng dạng API trả.

**Đột biến tự chạy** trên bản sao ở scratchpad, chỉ ca unit; bản gốc 31/31 xanh:

| Đột biến                                   | Kết quả                                             |
| ------------------------------------------ | --------------------------------------------------- |
| M1 hợp đồng luôn lấy ngày thuê bao         | Đỏ                                                  |
| M2 rào `history.seats` đổi `>` thành `!==` | Sống, không đổi hành vi với DB hiện có              |
| M3 rào chặn cả DB đúng (`>=`)              | Sống ở unit; theo mã thì lượt nạp integration sẽ đỏ |
| M4 đánh dấu đã đọc cả khi dry-run          | **Sống**                                            |
| M5 đánh dấu mọi thông báo hóa đơn          | Đỏ                                                  |
| M6 việc quá hạn ghi vào tháng −1           | Đỏ                                                  |
| M7 bỏ kiểm 10 % của tháng −2               | Đỏ                                                  |
| M8 dry-run không báo conflict              | **Sống**                                            |
| M9 thêm một người giữ ChatGPT              | Đỏ                                                  |
| M10 ChatGPT đủ ghế từ tháng −3             | Đỏ                                                  |

**Giờ CI** (giây, số lớn nhất trong bốn lượt được giao; `release-clock` và `quality` kèm số README):

| Job                          | Lớn nhất                         | × 1,5     | Đặt | Đúng luật |
| ---------------------------- | -------------------------------- | --------- | --- | --------- |
| `integration`                | 1361                             | 34,0 phút | 35  | Có        |
| `integration-inband` CI      | 581                              | 14,5      | 15  | Có        |
| `integration-inband` nightly | 697                              | 17,4      | 16  | **Không** |
| `release-clock`              | 219                              | 5,5       | 6   | Có        |
| `http-contract`              | 430                              | 10,75     | 11  | Có        |
| `quality`                    | 1122 (README; bốn lượt này 1012) | 28,1      | 29  | Có        |

Hai lượt cuối xanh đúng SHA `24dfc0089`. `53222672824` đỏ vì kỳ vọng tháng; `53225658645` đỏ vì lỗi kiểu ở test.

## Mục 6. Lớp `LocalDemo…` và tài liệu

- Bốn module chứa lớp này chỉ được `seed-cli.module.ts` nạp. Không controller, không đường từ API hay worker. Lượt sửa không đổi route, `prisma/` hay biến môi trường.
- Cờ `history: true` có thật ở `seed.command.ts`.
- Câu sai so với mã: Nit 1, 2, 3.

**Phần gộp `f226dbc5a`:** đúng. Cây gộp tự động của hai cha giống hệt commit này, chỉ khác `suite-seconds.json`, và tệp đó bằng nguyên bản `dev`.

## Mục 7. GAP

| GAP | Ý kiến                                                           |
| --- | ---------------------------------------------------------------- |
| 16  | Duyệt. Chỗ đặt hàm hợp lý, không tạo vòng                        |
| 17  | Duyệt cách làm; cần thêm test dry-run (Nit 5)                    |
| 18  | Duyệt                                                            |
| 19  | Duyệt phần CI 35 và 15 phút; **không để lại** phần nightly (RQ2) |

**Làm khác mà không ghi GAP:** lượt thứ ba vẫn đọc thông báo (Nit 8); `suite-seconds.json` lấy từ CI đỏ (Nit 6).

---

## Sổ tệp, trọn gói 59 tệp

| Tệp                                                                                                                                                                                                                                               | Mức đọc                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| `src/cli/seed/`: `demo-run.types`, `seed-run`, `seed-steps`, `seed.command`                                                                                                                                                                       | Hết                                                   |
| `fixture/`: `demo-fixture.types`, `history.ts`                                                                                                                                                                                                    | Hết                                                   |
| `steps/`: `baseline`, `budget-lite-stock`, **`budget-targets` (cả dòng 200 đến 480)**, `catalog`, `demo-documents`, `demo-invoice-period`, `history`, `invoice-reading-kit`, `pdf-builders`, `pool-reserve`, `seat-history`, `subscription-facts` | Hết                                                   |
| `src/modules/`: `local-demo-past-budget`, `local-demo-seat-history`, `local-demo-confirmation-challenge`, `local-demo-signing-challenge`, `demo-accounts`, hai `*-local-seed-facade.module`, `audit-action-catalog-core.types`                    | Hết                                                   |
| `seed-history.integration-spec`                                                                                                                                                                                                                   | Hết                                                   |
| `local-demo-history-apis.integration-spec`                                                                                                                                                                                                        | Một phần: dòng 265–479; phần dựng dữ liệu chưa đọc    |
| `seat-history.policy.spec`, `history.steps.spec`, `local-demo-history-apis.spec`                                                                                                                                                                  | Một phần: hết diff lượt sửa; phần cũ chỉ đọc một đoạn |
| Các spec, gate, `test/support`, `check-script-order.test.mjs` còn lại                                                                                                                                                                             | Hết diff; `seed-demo-people` chỉ xem dòng đổi         |
| `DEMO-DATA-MAP.md`                                                                                                                                                                                                                                | Hết                                                   |
| README seed, `seed.md`, `operational-commands.md`, `test/README.md`                                                                                                                                                                               | Một phần: hết diff và đoạn liên quan                  |
| `ci.yml`, `nightly.yml`                                                                                                                                                                                                                           | Một phần: hết diff và `timeout-minutes`               |
| `module-graph.md`                                                                                                                                                                                                                                 | Hết diff                                              |
| `suite-seconds.json`                                                                                                                                                                                                                              | Một phần: các dòng seed và số đếm 808                 |

Ngoài diff, để đối chiếu: `seed-runner`, `demo-step-kit`, `demo-dates`, `fixture/documents`, `fixture/seats`, `invoice-period`, và phần rà kho, kỳ hóa đơn thiếu của máy chủ.

## Chưa làm và cần biết

- Không dựng DB nên chưa thấy tận mắt: phiếu lệch thật của RQ1, lượt `--continue` hôm sau với bản có lịch sử, và DB nạp bằng bản cũ.
- Không chạy `tsc`, `eslint`, gate; dựa vào CI. Đã chạy: 5 spec unit liên quan, 37/37 xanh; `check-script-order`, 9/9 xanh.
- Chỉ đối chiếu `AGENTS.md` gốc; **chưa đọc trọn** `ARCHITECTURE.md` và `docs/rules/*` của repo BE, chỉ đọc đoạn đổi trong `operational-commands.md`.
- **Dấu vết để lại:** chạy Jest làm bộ ghi giờ cập nhật `reports/test-timings/unit.json` trong `rv-d7m2` (tệp bị Git bỏ qua; `git status` sạch). Lệnh `git merge-tree --write-tree` ghi vài object rời vào kho Git chung, không đổi nhánh.
- Script ở `C:/Users/Asus/AppData/Local/Temp/claude/s/991994955035/scratchpad/opusA/`: `stock.js`, `inv.js`, `rerun.js`, `shift.js`, `q3.js`, `jira.js`, `wiring.js`, `mut.py`. Bản sao mã dùng cho đột biến đã xóa.
