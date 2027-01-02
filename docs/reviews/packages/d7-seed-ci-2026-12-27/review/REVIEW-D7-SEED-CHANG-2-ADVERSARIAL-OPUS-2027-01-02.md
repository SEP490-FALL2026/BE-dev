# Soát đối kháng: dữ liệu demo hai năm, `c5dabf64b` so với `9965a9fdf`

**Kết luận:** 0 Critical, 2 Required, 11 Nit, 4 câu hỏi vì SPEC im lặng. Tôi tính lại 10 số chi phòng, 2 số ghế trống và tổng hóa đơn bằng phép tính độc lập, tất cả khớp SPEC. Lỗi đáng sửa nhất là việc rà kho quá hạn tháng 11/2026 của ChatGPT mâu thuẫn với màn rà kho của chính tháng đó.

**Cách làm:** chỉ đọc mã, **không chạy test nào**. Ngoài `git show/diff/log/grep`, tôi dùng thêm ba thứ:

- Một đoạn Python chạy trong bộ nhớ để tính số.
- Một lần `git merge-tree --write-tree`. Lệnh này không đổi nhánh hay worktree nhưng có ghi vài object rời vào kho Git.
- Một lần `gh run view 53188882064`, chỉ đọc.

Hai lệnh sau vượt phạm vi "chỉ dùng git show/diff/log/grep" bạn đặt.

## Sổ tệp

| Tệp                                                                                                                                                                                                       | Mức đọc                                                                                                                                          |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `seat-history.policy.ts`, `history.steps.ts`, `subscription-facts.policy.ts`, `demo-invoice-period.steps.ts`, `demo-run.types.ts` (diff), `fixture/history.ts`, `fixture/documents.ts`, `seed.command.ts` | Hết                                                                                                                                              |
| Ba `local-demo-*.api.ts` mới hoặc sửa, `local-demo-signing-challenge.api.ts` (diff), `demo-accounts.api.ts`, hai `*-local-seed-facade.module.ts` (diff)                                                   | Hết                                                                                                                                              |
| `seat-history.policy.spec`, `history.steps.spec`, `local-demo-history-apis.spec`, `local-demo-history-apis.integration-spec`, `seed-history.integration-spec`                                             | Hết                                                                                                                                              |
| Diff của các spec, gate, `test/support`, `scripts`, `README`, `DEMO-DATA-MAP` còn lại                                                                                                                     | Hết diff                                                                                                                                         |
| `seed-run.ts`, `seed-steps.ts`, `baseline.steps.ts`, `catalog.steps.ts`, `demo-documents.steps.ts`, `pool-reserve.policy.ts`, `invoice-reading-kit.ts`, `demo-fixture.types.ts`                           | Hết diff và vùng quanh; không đọc trọn tệp                                                                                                       |
| `budget-targets.ts`                                                                                                                                                                                       | Hết diff, dòng 1–200 và 480–680; **chưa** đọc 200–480                                                                                            |
| `pdf-builders.ts`                                                                                                                                                                                         | Hết diff, dòng 270–345                                                                                                                           |
| `fixture/catalog.ts`                                                                                                                                                                                      | Phần thuê bao và lô; chưa đọc phần ứng dụng, gói                                                                                                 |
| `ci.yml`, `nightly.yml`                                                                                                                                                                                   | Hết diff và các job liên quan                                                                                                                    |
| `docs/guides/seed.md`                                                                                                                                                                                     | Khoảng 27 KB đầu                                                                                                                                 |
| SPEC, PLAN-SEED                                                                                                                                                                                           | Đủ các mục được giao; phần còn lại chỉ lướt                                                                                                      |
| Gói máy chủ #359                                                                                                                                                                                          | Diff `budgets`, `requests/purchase-invoice`, `spend`, `core`; `ai-assist` chỉ đọc một phần; chưa đọc `licensing`, `organization`, `optimization` |
| `suite-seconds.json`                                                                                                                                                                                      | Chưa đọc (tệp sinh), chỉ xem các dòng seed                                                                                                       |

## Required

### R1. Việc rà kho quá hạn ghi "ChatGPT, tháng 11/2026, trống 40 %" trong khi tháng đó không có ghế trống

- **Nhãn:** HIỆN TẠI
- **Tệp:** `src/cli/seed/steps/budget-lite-stock.steps.ts:147` và `:79`. Tệp không nằm trong diff, nhưng lịch sử số ghế mới làm nó sai.
- **Đường đi:**
  1. Bước này đọc rà soát kho tháng −1 (12/2026) và xếp theo tiền trống giảm dần.
  2. Thứ tự: Google Workspace 2.940.000; Canva và Figma cùng 1.875.000; **ChatGPT 1.298.000**; Microsoft 365 939.000; Jira 636.000; GitHub 200.000.
  3. Phần tử thứ tư (`late`) là ChatGPT ở cả ba ngày đã tính 02, 08 và 31/01.
  4. `overdue()` mở việc cho **tháng −2 (11/2026)** nhưng chép tỷ lệ của tháng −1: (5 − 3) / 5 = 40,00 %.
  5. Theo lịch sử mới, ChatGPT tháng 11/2026 có 3 ghế và 3 người giữ, tức trống 0.
- **Người xem thấy:** `GET /stock-idle-tasks` ghi tháng 2026-11, 40,00 %, quá hạn. Màn `GET /stock-reviews?year=2026&month=11` cùng dòng đó ghi 0 ghế trống, 0 đ, mà vẫn gắn việc đang mở.
- **Trước gói này không lỗi:** ở chặng 1, ChatGPT có 5 ghế từ 10/2026, nên tháng 11 cũng trống 40 %.
- **SPEC:** A3 lý giải mốc "tháng liền trước" cho bước rà kho nhưng chỉ xét tháng −1. VD-7H8 chỉ đếm trạng thái nên không bắt được. Tinh thần A7 (số khớp giữa các màn) bị vi phạm.
- **Hướng sửa gọn:** chọn `late` trong các thuê bao vượt 10 % ở **chính tháng −2** và lấy tỷ lệ tháng đó. Figma đạt: nạp 08/01 thì tháng 11 trống khoảng 29 %, nạp 31/01 khoảng 16 %. Thêm một khẳng định: tỷ lệ của việc bằng tỷ lệ của màn rà kho cùng tháng.

### R2. `--continue` trên DB đã nạp bằng bản chặng 1 trong tháng 1/2027 dừng với lỗi khó hiểu

- **Nhãn:** DỮ LIỆU CŨ. Tôi không biết hiện có DB nào như vậy không.
- **Tệp:** `history.steps.ts:112`, `local-demo-seat-history.api.ts:28-60`.
- **Đường đi:**
  1. DB nạp từ `dev` (#356) có Microsoft 365 mở sổ 01/10/2026 với 12 ghế.
  2. Chạy CLI mới với `--continue`: `oneSubscription` tìm theo gói nên báo `present`.
  3. `history.seats` ghi bước đầu ngày 01/06/2025, trước ngày mở sổ.
  4. Trigger `seat_changes_effective_on_in_service` từ chối thành `SeatLedgerClosedError`. Đây không phải `DemoApiError`, nên bước là `failed`, cả lượt dừng, mã 1.
- **Hậu quả:** không hỏng dữ liệu, vì Microsoft 365 đứng đầu và giao dịch lùi lại. Nhưng `docs/guides/seed.md` hứa `--continue` trả mã 2. API cũng chỉ tìm `note`, không so số ghế đầu kỳ với sổ; lúc này chỉ nhờ trigger và thứ tự thuê bao mà không cộng ghế hai lần.
- **Sửa:** khi sổ mở muộn hơn ngày bắt đầu có lịch sử thì trả `conflict` kèm câu "DB nạp bằng bản không có lịch sử, phải reset". Thêm một dòng vào hướng dẫn. Nếu chắc chắn mọi nơi đều reset thì chỉ cần dòng hướng dẫn.

## Nit

| #   | Nhãn      | Tệp                                                         | Nội dung                                                                                                                                                                                                                                                                                                                       |
| --- | --------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| N1  | HIỆN TẠI  | `DEMO-DATA-MAP.md:48`, `README` mục 14                      | Ghi "hóa đơn **đã ký đủ 138 kỳ**" là sai. Test của chính họ ra 55 + 79 = **134** kỳ đã ký. Bốn kỳ GitHub, Jira 10 và 11/2026 chưa ký: hai đang chờ, một bị trả, một chưa nộp. Đây là tài liệu dùng để diễn                                                                                                                     |
| N2  | HIỆN TẠI  | `ci.yml:333`, `nightly.yml:146`, `test/README.md`           | Đặt `integration-release-clock` 5 phút theo số đo 188 giây. Lượt nghiệm thu cuối của chính họ mất **207 giây**; theo luật "lớn nhất + 50 %" trong README phải là 6 phút. Shard `integration (4)` mất 21 phút 41 giây, lớn hơn số 1.193 giây đang ghi, theo luật là 33 phút thay vì 30                                          |
| N3  | HIỆN TẠI  | `history.steps.ts:328`                                      | Chỉ đánh dấu đã đọc khi lượt này có hóa đơn mới. Nếu lượt trước ký đủ 117 hóa đơn rồi chết giữa lúc đánh dấu (hơn 200 lời gọi, khoảng 2 phút ở hạn 120 yêu cầu/phút) thì chạy lại ra `present`, thông báo cũ nằm chưa đọc mãi. PLAN viết đúng như vậy nên là lỗ của PLAN. Sửa: đánh dấu mỗi khi còn thông báo `HIST-` chưa đọc |
| N4  | HIỆN TẠI  | `docs/rules/operational-commands.md`, `docs/guides/seed.md` | Chưa nhắc hai lớp `LocalDemo…` mới, việc lấy mã ký ngoài hạn 20 mã, hay việc `ops:seed` mặc định nạp hai năm. README vẫn ghi "5–7 phút" dù có thêm khoảng 860 lời gọi, tức thêm khoảng 7 phút ở hạn 120 yêu cầu/phút                                                                                                           |
| N5  | HIỆN TẠI  | `INVOICE_PERIOD_SEEDS` (Jira lùi 80 ngày)                   | Nạp từ **12 đến 31/01**: Jira tháng 10/2026 không có hóa đơn và cũng không nằm trong danh sách kỳ thiếu, vì ngày tạo bị lùi về sau 20/10. Nạp 01 đến 11/01 thì đúng như SPEC                                                                                                                                                   |
| N6  | HIỆN TẠI  | `purchase-invoice.repo.ts:456`                              | Danh sách hóa đơn xếp mới nộp trước, mà 117 hóa đơn `HIST-` nộp **sau** hóa đơn demo. Không lọc thì `W8-`, `W9-INV-11…17` bị đẩy xuống khoảng trang 7 (20 dòng/trang). Kịch bản nên ghi "lọc trạng thái Chờ ký"                                                                                                                |
| N7  | LÝ THUYẾT | `local-demo-past-budget.api.ts:92-93`                       | Nạp sau 29/08/2027: `NV-FINH` vào làm sau 22/12/2024 nên ngày gửi bị kẹp theo ngày vào làm, còn ngày duyệt vẫn 22/12. Kết quả là **duyệt trước khi gửi**. Tháng 1 không dính. Sửa: ngày duyệt lấy muộn nhất gồm cả ngày gửi                                                                                                    |
| N8  | LÝ THUYẾT | `seat-history.policy.ts:79`                                 | Số ghế tính từ ngày chạy, không đọc sổ. Chết ngày 31/01 sau `history.seats` rồi chạy lại 01/02 thì hóa đơn 12/2026 của Microsoft 365 ghi 9 ghế trong khi sổ là 12 (mở phiếu lệch), và dự phòng kho 2026 chỉ 7 triệu so với ghế trống thật khoảng 15,4 triệu                                                                    |
| N9  | LÝ THUYẾT | `local-demo-confirmation-challenge.api.ts:51`               | Chết giữa lúc lấy mã và ký, chạy lại trong 60 giây thì bị `RATE_LIMITED`, lượt `failed`; chờ rồi chạy lại là được                                                                                                                                                                                                              |
| N10 | HIỆN TẠI  | `seed-history.integration-spec.ts:227`, `VD-7H12`           | `if (today !== '2027-01-08') return;` làm ca **báo xanh** ở mọi lượt CI thường dù không kiểm gì. Nên dùng `it.skip` có điều kiện                                                                                                                                                                                               |
| N11 | HIỆN TẠI  | `seed-run.ts`                                               | Chú thích của `runSeed` nay nằm trên `fixtureOf`. `nextMonthOf` chép hai lần (`seat-history.policy.ts:31`, `history.steps.ts:25`)                                                                                                                                                                                              |

## Câu hỏi vì SPEC im lặng

1. Hợp đồng `W8-HD-*` hiệu lực từ D0 − 200 (khoảng 22/06/2026), trong khi Microsoft 365, GitHub, Jira, Figma nay bắt đầu từ 2025 và có hóa đơn từ đó. Có kéo ngày hợp đồng theo thuê bao không? (`demo-documents.steps.ts:42`)
2. Sửa GAP-12 áp cả khi `history: false` (xem câu 3). Có chấp nhận chặng 1 đổi không?
3. Mã lấy im lặng không để lại audit `CONFIRMATION.CODE_SENT`, và `confirmation_uses` trỏ tới một `emailOutboxId` không tồn tại. PLAN quy định vậy; có cần ghi vào bảng dữ liệu demo không?
4. R1: chọn Figma làm việc quá hạn, hay nâng số ghế từ tháng −2?

## Trả lời từng câu

### 1. Bốn số có khớp không

**Có, ở mọi tháng và phòng tôi tính.** Các số dưới đây là tôi tính, không đọc từ DB.

**Hai thuê bao (nạp 08/01/2027):**

- **Microsoft 365:** 6 ghế (01/2025) → 7 (06/2025, DES2) → 8 (08/2025, ITA3) → 9 (11/2025, HCN1) → 12 (12/2026).
- **Jira:** 3 (03/2025: ENGH, ITA1, FIN1) → 4 (04/2025, ITA2) → 5 (11/2025, ENG5) → 8 (12/2026). Vậy hóa đơn 10/2026 ghi 5 ghế là đúng.

**Hai phòng:**

- **HCN 2025:** HCN1 vào làm 24/11. 313.000 × 7/30 = 73.033, cộng tháng 12 là 313.000, ra **386.033**.
- **HCN 2026:** 12 × 313.000 = 3.756.000. Figma của HCN2 từ 08/01: 500.000 × 24/31 = 387.097, cộng 11 × 500.000. Tổng **9.643.097**.
- **ENG 2026:** tháng 1, 2 mỗi tháng 1.737.000; tháng 3 là 2.116.355; chín tháng sau mỗi tháng 2.157.000. Tổng **25.003.355**. Chín tháng đầu **18.532.355**, ba tháng cuối **6.471.000**. Số cơ sở 23.900.000, dự phòng 2.390.000, còn lại 1.286.645.

**Đối chiếu hóa đơn với chi phòng và ghế trống:**

| Năm  | Đủ hóa đơn mọi kỳ | Chi phòng   | Ghế trống  | Chênh           |
| ---- | ----------------- | ----------- | ---------- | --------------- |
| 2025 | 65.575.000        | 62.177.394  | 3.397.605  | 1 đ do làm tròn |
| 2026 | 150.809.000       | 135.857.237 | 14.951.763 | 0               |

- **Năm 2026 thực tế đã ký:** trừ bốn kỳ chưa ký (3.320.000), cộng bốn hóa đơn cố ý lệch (2.194.000), ra 149.683.000. Ô `spendTimingDifference` năm 2026 dự kiến là **−1.126.000 đ**; người diễn nên biết trước.
- **Ca biên:** tháng đầu, tháng cuối, người vào làm giữa tháng, dòng Figma hai gói đều đúng. Canva trả năm không có ghế nên đứng ngoài. Nạp từ 15/02/2027 thì HCN không có ngân sách 2025 (SPEC đã chấp nhận).
- **Chỗ test chưa khóa:** tiền ghế trống trong DB chỉ so "nhỏ hơn dự phòng", không so bằng `idleCostOf`; không ca nào đọc `spendTimingDifference` của năm cũ.

### 2. Ngày nạp và nạp lại

- **02, 08, 31/01 và ngày 1 đầu tháng:** công thức đúng ý SPEC, trừ N5.
- **Nạp lại cùng ngày:** không ghi trùng. `history.seats` mỗi dòng một giao dịch.
- **Chết giữa hai năm ngân sách:** chạy lại tính lại chi phí rồi ghi năm thiếu. Không sinh cảnh báo ngưỡng giả, vì số trước và sau bằng nhau.
- **Chết giữa bước hóa đơn:** hóa đơn `SUBMITTED` được ký tiếp.
- **Ngoại lệ:** N3, N8, N9, R2.

### 3. `history: false` có giống hệt chặng 1 không

**Không.** Các nhánh chung bị đổi:

- `W10-HIST-GITHUB-*` và `W9-INV-GITHUB-*` nay nộp bằng USD kèm tỷ giá `MANUAL`, trước là VND. Trước đây đơn giá VND bị so với giá gốc 4 USD nên ra lệch đơn giá; nay khớp, tức **bớt một phiếu lệch đang mở** ở chặng 1. Đúng nghiệp vụ hơn nhưng trái câu PLAN "chạy đúng như chặng 1", và GAP-12 không nói ra. `seed-rerun` chỉ đòi "ít nhất 2" nên không lộ.
- Hóa đơn lịch sử bỏ qua tháng đã có hóa đơn khác (`monthCoveredByOtherInvoice`).
- Kỳ trong dấu hiệu AI theo tháng dịch vụ (việc 0a); thuế ngoại tệ tính theo xu (0c).
- Thêm sáu mức dự phòng ở cuối danh sách (SPEC yêu cầu).
- `idleCostOf` lấy số ghế từng dòng; với bộ dữ liệu này kết quả không đổi.

### 4. Đường nạp các API `LocalDemo*`

- **Không có đường từ API hay worker.** Các lớp chỉ khai trong `*LocalSeedFacadeModule`, chỉ `SeedCliModule` nạp, không có controller. Gate `module-graph` liệt kê và cấm.
- **`issueQuietly`** chỉ được gọi từ `seed-run.ts:291` và `demo-accounts.api.ts:472`. Muốn dùng phải có shell, DB, Redis và `AUTH_THROTTLE_PEPPER`, tức đúng mức tin cậy của `readSigningCode` đã có.
- **Chạy với cấu hình máy chủ thật, còn chặn:** tên tổ chức phải đúng fixture, mật khẩu Super Admin đúng, API và DB cùng một bản cài, năm bộ dữ liệu trùng năm nay, khóa `apply`, vai runtime ở production, stdin hai mật khẩu. **Không có** chặn riêng theo môi trường trong các lớp mới; `SHARED` được phép theo thiết kế.

### 5. Gói máy chủ trên `origin/dev`

- **Gộp:** xung đột duy nhất là `test/config/suite-seconds.json`, sinh lại là xong.
- **Hành vi:** không thấy bước nào hỏng.
  - Hóa đơn thuê bao vẫn báo người phụ trách; thư biên nhận vẫn tới người nộp còn là IT Admin, nên số 17 và 29 thư giữ nguyên.
  - Giá theo tháng: hiện không có phiếu lệch lịch sử nên không có dòng đổi giá, luật mới không kích hoạt.
  - Trần 20 %: tháng 1 chưa khép tháng nào nên đầu vào ngân sách DES, FIN giống chặng 1. Lưu ý hàm `satisfies` của seed vẫn theo luật cũ, chỉ cộng mục **đứng trước** trong phiếu.
- **Đây là suy luận từ mã.** Cần một lượt CI đầy đủ và `seed-dates` sau khi gộp `dev`.

### 6. Số vô lý khi xem demo

- **Có:** R1, N1, N6, và ngày hợp đồng (câu hỏi 1).
- **Không thấy trong tháng 1:** ký trước nộp, người duyệt chưa vào làm, nhắc đóng quý 4, cảnh báo vượt dự phòng 2026. Nạp từ 15/01 thì người lập ngân sách 2025 là `NV-FINH`, đúng SPEC.
- **Hóa đơn lệch:** chỉ các hóa đơn cố ý.
- **Hộp thư:** thông báo cũ đã đánh dấu đọc nhưng vẫn nằm trong danh sách. Thư tới `.example` bị hệ thống hủy, không đi ra ngoài.
- **Nhật ký:** hóa đơn và seat-tháng năm cũ ghi giờ hôm nay. Khớp câu trả lời "nhập số liệu cũ khi bắt đầu dùng".

### 7. Test theo mã

| Mã                           | Đánh giá                                                                                                              |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| VD-7H1, 7H4, 7H7, 7H10, 7H12 | Kiểm đúng điều SPEC nói                                                                                               |
| VD-7H2                       | Đúng SPEC; không khóa giá trị ghế trống trong DB                                                                      |
| VD-7H3                       | Đếm tổng theo năm, không kiểm từng thuê bao từng tháng. Luật API chặn trùng nên rủi ro thấp                           |
| VD-7H5                       | So số dòng và tổng tiền, không so từng dòng seat-tháng                                                                |
| VD-7H6                       | Chỉ kiểm có ngân sách; "mọi Request đúng kết quả" dựa gián tiếp vào `satisfies`. `VD-7A2` chưa chạy với bộ có lịch sử |
| VD-7H8                       | Chỉ đếm 2 xong, 2 mở. **Không bắt R1**                                                                                |
| VD-7H9                       | Kiểm thật, mã và tham số đúng tên trong hệ thống                                                                      |
| VD-7H11                      | Đủ, nhưng ca đầy đủ chỉ chạy trong tháng 1                                                                            |

| Đột biến     | Theo báo cáo coder (tôi không chạy lại)                                        |
| ------------ | ------------------------------------------------------------------------------ |
| MUT-7H1, 7H4 | Bị bắt ở unit VD-7H1, 7H7, 7H10. Chưa có bằng chứng ở VD-7H2, 7H8 như SPEC ghi |
| MUT-7H2      | Bị bắt ở ca **nạp lại**, không phải VD-7H2                                     |
| MUT-7H3      | Đúng ca VD-7H6                                                                 |
| MUT-7H5      | Đúng ca VD-7H12, có run id                                                     |

## Việc nên làm trước khi gộp

1. Sửa R1 và thêm khẳng định tỷ lệ.
2. Xử lý R2 (mã hoặc hướng dẫn), sửa câu sai N1, nâng giới hạn N2.
3. Gộp `origin/dev`, sinh lại `suite-seconds.json`, chạy CI và `seed-dates` trên SHA mới.
4. Hỏi Owner bốn câu ở trên.
