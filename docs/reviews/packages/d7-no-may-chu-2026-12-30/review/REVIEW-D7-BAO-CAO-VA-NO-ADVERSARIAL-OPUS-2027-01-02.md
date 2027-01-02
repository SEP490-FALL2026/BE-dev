# Review đối kháng gói 7C (Neon): R1 và các nợ N2, N3, N4, N5, N6, N9, N13, N15, N16

SHA đã soi: R1 `04f0c79e4`; vá nợ `72ec01aa5`; gốc `167b668ad`. Skill đã đọc: `code-review-and-quality`, `doubt-driven-development`, `security-and-hardening` (đầu ra lệnh bị cắt ở phần cuối; tôi chỉ đọc phần hiện ra).

## Kết luận nhanh

| Phần  | Critical | Required                                           | Nit |
| ----- | -------- | -------------------------------------------------- | --- |
| R1    | 0        | 2 (1 lỗi chạy, 1 thiếu test)                       | 7   |
| Vá nợ | 0        | 3 (1 test xanh giả, 1 thiếu cắt chữ, 1 thiếu test) | 7   |

- **Công thức tiền của R1 không sai đồng nào** trong 39 tình huống tôi chạy.
- **Lỗi nặng nhất là R1-1**: một ứng dụng có KPI-3 trên 100 % làm **cả báo cáo** trả lỗi 500. Ca này gặp được trong tháng 12 hằng năm.
- **Chưa nên gộp R1 khi chưa sửa R1-1.** Nhánh vá nợ nên sửa NO-1 và NO-2 trước khi gộp; cả hai sửa nhỏ.

---

# PHẦN A. BÁO CÁO TIẾT KIỆM (R1)

## A1. Required

### R1-1. KPI-3 trên 100 % làm cả báo cáo trả 500 (hồi quy, do gói sinh ra)

- **Chỗ sai:** `savings-summary.dto.ts:79`, `percent: z.number().min(0).max(100)`. Interceptor `ZodSerializerInterceptor` kiểm câu trả lời lúc chạy, nên một dòng quá 100 là cả route hỏng.
- **Vì sao vượt 100:** tử số và mẫu số chụp ở hai thời điểm khác nhau.
  - Tử số `activeSeats` là số của lượt quét tuần.
  - Mẫu số tính lúc đọc, là ghế **cuối kỳ của kỳ kế** (`plan-usage.repo.ts:191-192`, `renewedBy: { is: null }`).
- **Tái hiện:**
  1. Figma gói năm có 10 ghế, cả 10 người đang dùng. 4 người có quyền hết hạn 31/12 (Request không ghi thời hạn mặc định tới 31/12, nên rất thường gặp).
  2. 05/12 IT ghi gia hạn giảm còn 6 ghế. Hệ thống cho phép vì 4 ghế kia không chuyển sang kỳ mới. Kỳ 2027 được tạo ngay, `ACTIVE`.
  3. Lượt quét tuần vẫn đếm 10 ghế hoạt động trên kỳ cũ. Mẫu số đã là 6, nên KPI-3 = 166,7 %.
  4. Finance mở báo cáo: **500**, kéo dài tới hết 31/12.
- **Ca ngắn hơn:** thu hồi và giảm ghế giữa hai lượt quét thì 500 tới lượt quét kế.
- **Bằng chứng:** tôi cho 10/6 và 1/50 đi qua đúng DTO trả lời. Tổng toàn công ty là 19,6 %, nhưng vẫn bị từ chối: `data.byApplication[0].kpi3.percent: expected number to be <=100`. Ca đối chứng 6/6 thì qua. Chưa chạy trên database thật; đường tới 10/6 là đọc mã.
- **Đã có tiền lệ đúng trong repo:** `budgets/cycle/cycle.dto.ts:130` để `kpi3: z.number().min(0)`, không có trần.
- **Hướng sửa:** bỏ `.max(100)`, sinh lại `openapi.json`, thêm test 10/6 qua DTO. Muốn hiện tối đa 100 % là luật mới, phải hỏi Owner.

### R1-2. Nhiều luật của R1 không có test nào giữ

Đột biến tôi tự chạy trên `savings-summary.policy.spec.ts` (bản gốc xanh, 12 đột biến: 3 đỏ, 9 sống):

| Đột biến                                                | Unit     | Integration có bắt không (đọc mã) |
| ------------------------------------------------------- | -------- | --------------------------------- |
| Bỏ bậc `REVIEW`                                         | đỏ       |                                   |
| `NEVER` tính vào `unpricedCount`                        | đỏ       |                                   |
| `assessedOn` lấy ngày cũ nhất                           | đỏ       |                                   |
| `earliestOn` lấy ngày **lớn nhất**                      | **sống** | không                             |
| `earliestOn` bỏ ngày hôm nay (`>=` thành `>`)           | **sống** | không                             |
| Bỏ `unpriced.realised` (hủy mà thiếu giá thì không đếm) | **sống** | không                             |
| Bỏ `unpriced.avoided`                                   | **sống** | không; mảng này luôn rỗng         |
| `reclaimedSeats` không cộng vào từng ứng dụng           | **sống** | không, VD-R1c chỉ xem tổng        |
| Đảo thứ tự tên ứng dụng                                 | **sống** | không                             |
| Cắt còn 2 ứng dụng thay vì 200                          | **sống** | không                             |
| Bỏ lọc mẫu số 0                                         | **sống** | không                             |
| Đếm `K1` gấp đôi                                        | **sống** | có, VD-R1h                        |

Thêm bốn lỗ hổng:

- **`CatalogApi.getUsageRates` không có test nào chạy với dữ liệu thật.** VD-R1e chỉ đi qua bảng trống, VD-R1f tự đưa số vào hàm thuần. Commit `04f0c79e4` vừa sửa ngay chỗ này.
- **Năm lớn hơn năm nay (`?year=2028`) không có test.** Ca http giả lập service, nên bỏ điều kiện `year > currentYear` vẫn xanh. Mã hiện đúng.
- **VD-R1k chỉ cộng hai số đã tính sẵn.** Chỗ tách thuê bao thành từng dòng (`collectEndedLines`) không được chạy với hai dòng ở test nào. Dòng `REMOVED` cũng không có test.
- **Ranh giới múi giờ của `realised_savings_recorded_at` và `completed_at` không có test** (31/12 17:30 UTC là 01/01 giờ Việt Nam). Câu SQL đọc thấy đúng.

**Hướng sửa:** một unit cho `LicensingSavingsApi` (hai dòng, `REMOVED`, thiếu giá, thiếu độ dài kỳ) và một integration có `plan_usage_rates`.

## A2. Nit

1. **Hủy gói tháng có ngày kết thúc xa thì tiết kiệm hiện rất muộn (có sẵn, mã đúng chữ SPEC, nên hỏi Owner).** `renewal-outcome.service.ts:188` đóng dòng tại `endDate` nếu có. Ví dụ Jira tháng 8 ghế × 212.000 đ, hủy từ kỳ 02/2027, `endDate` 30/12/2027: báo cáo ghi 0 đ suốt tới 31/12/2027 rồi mới hiện 1.696.000 đ. Dữ liệu demo có `endDate` kiểu này cho thuê bao tháng.
2. **Kỳ cũ không dòng, thiếu `endDate` bị bỏ im lặng** (`licensing-savings.api.ts:269`). SPEC ghi _thiếu ⟹ `unpricedCount`_. Ví dụ 4 ghế × 100.000 đ: mất 400.000 đ mà `unpricedCount` vẫn 0. Thực tế gần như không gặp, vì chỉ `K2` ghi hủy được và `K2` luôn có dòng. Coder có ghi GAP-4.
3. **Dòng giá 0 đ bị đếm là _chưa có giá_** (`:252`). Hợp lý vì mã cũ ghi 0 khi chưa biết giá, nhưng khác SPEC mà không ghi GAP.
4. **Trên 200 ứng dụng thì tổng dòng khác tổng đầu.** 201 ứng dụng × 1.000.000 đ: đầu 201.000.000 đ, dòng 200.000.000 đ. SPEC tự mâu thuẫn, coder không ghi GAP.
5. **Mô tả API sai:** `dto.ts:87` viết _never 0_, nhưng 0/10 ghế trả đúng 0 %. Nên sửa: _null khi không gói nào có số liệu; 0 nghĩa là có số liệu mà không ai dùng_.
6. **Hiệu năng:** `cancelledRenewals` đọc mọi lần hủy từ trước tới nay, không lọc năm; `priceEndedLines` gọi sổ ghế một lần cho mỗi ngày đóng khác nhau (`:241`). Quy mô hiện tại chưa đáng ngại.
7. **Kiểu viết:** `plan.policy.ts:140` đặt `import` giữa tệp và bọc một hàm trùng tên.

## A3. Đối chiếu từng dòng bảng SPEC

| Dòng SPEC           | Kết quả                                                                     |
| ------------------- | --------------------------------------------------------------------------- |
| Có thể tiết kiệm    | Đúng. Dùng chung điều kiện _chưa đóng_ với `countUnclosed`                  |
| Đã tránh mua        | Đúng. So `recorded_on` kiểu ngày                                            |
| Giảm ghế            | Đúng. Ranh giới năm theo giờ tổ chức; chỉ đếm lần lớn hơn 0; gắn gói của kỳ |
| Hủy hẳn             | Đúng, trừ Nit 2 và 3                                                        |
| Ghế thu hồi `K2`    | Đúng. Đếm mọi nguồn, đúng chữ SPEC                                          |
| KPI-3               | Công thức đúng, **hỏng ở DTO (R1-1)**                                       |
| Không có tổng ba số | Đúng. Không trường nào                                                      |
| `byApplication`     | Đúng tới 200 dòng                                                           |
| Gói cá nhân đã hủy  | Đúng. Loại `TIME_LIMITED_EXPIRY`, `PLAN_SWITCH`                             |
| Quyền đọc           | Đúng. Finance, Người duyệt chi, IT Admin                                    |

Trả lời các câu hỏi cụ thể:

- **Tính hai lần:** không. Giảm 10 xuống 6 ghế (12.000.000 đ) rồi hủy 6 ghế còn lại (18.000.000 đ) ra 30.000.000 đ, hai khoản khác nhau. Mỗi thuê bao hủy chỉ lấy một lần (`distinct`).
- **Giá dòng đổi giữa kỳ:** dùng giá hiện tại của dòng cho cả kỳ, giống cách `computePerLineRealisedSaving` đang làm. Không coi là lỗi.
- **Số lớn vượt Number:** đúng, dùng `bigint` và trả chuỗi.
- **Ứng dụng đã ngừng:** hàm lấy tên ứng dụng không lọc trạng thái. `getPlanSummaries` tôi chưa đọc tới câu SQL.
- **Màn cũ:** `ghost-seat.repo`, `plan-usage.repo`, `plan.policy` chỉ tách hàm và thêm cột đọc, kết quả màn cũ không đổi.

## A4. Script tính tay

24 tình huống cho `summarizeSavings` và 15 cho `LicensingSavingsApi` (kho giả, không database), ở `C:/Users/Asus/AppData/Local/Temp/claude/s/991994955035/scratchpad/opusF/t/savings.t.ts` và `lic.t.ts`. Vài kết quả:

| Tình huống                                       | Kết quả                                   |
| ------------------------------------------------ | ----------------------------------------- |
| 10 ghế × 250.000 × 12, đọc 31/07 và 01/08        | 0 đ; 30.000.000 đ                         |
| Đóng 31/12/2026, đọc 2026 và 2027 vào 02/01/2027 | 0; 30.000.000 đ                           |
| Thêm một dòng `REMOVED` 5 ghế                    | vẫn 30.000.000 đ                          |
| Hai dòng: 2 × 50.000 × 12 và 3 × 100.000 × 12    | 1.200.000 đ và 3.600.000 đ, mỗi gói đếm 1 |
| Thiếu độ dài kỳ                                  | 0 đ, `unpricedCount` 1                    |
| Khoản USD                                        | 0 đ, `unpricedCount` đúng ô               |
| `year` là `99999`                                | DTO cho qua, service chặn 422             |
| `year` là `0x7EA`                                | được đọc là 2026, vô hại                  |

## A5. VD và MUT của R1

| Mã            | Nhận xét                                                                                    |
| ------------- | ------------------------------------------------------------------------------------------- |
| VD-R1a        | Đạt. Dữ liệu chèn bằng SQL                                                                  |
| VD-R1b        | Đạt                                                                                         |
| VD-R1c        | Đạt. Chỉ xem tổng, không xem theo ứng dụng                                                  |
| VD-R1d        | Đạt phần tính. Dòng đóng bằng SQL, không qua luồng hủy thật                                 |
| VD-R1e        | Đạt                                                                                         |
| VD-R1f        | Đạt ở unit. Không có ca đọc database                                                        |
| VD-R1g        | **Yếu:** test tự `UPDATE … 'CLOSED'`, không chứng minh thu hồi xong thì khuyến nghị tự đóng |
| VD-R1h, i     | Đạt                                                                                         |
| VD-R1j        | Đạt                                                                                         |
| VD-R1k        | **Yếu:** xem R1-2                                                                           |
| MUT-R1, 6 mục | Cả sáu có test bắt được. Tôi không chạy lại các đột biến cần database                       |

PLAN Task 10 bước 4 yêu cầu tạo dữ liệu qua luồng thật khi có bộ dựng. Các ca dùng SQL thẳng mà không ghi GAP.

**GAP của R1:** duyệt 1, 2, 3, 5, 6. GAP-4 duyệt cách làm nhưng cần sửa chữ SPEC cho khớp.

## A6. Sổ tệp R1

- **Đọc hết (src, không phải spec):**
  - `licensing-savings.api.ts`, `savings-facts.repo.ts`
  - 5 tệp `savings-summary/*`
  - `plan-usage.repo.ts`, `kpi3.policy.ts`
  - phần đổi của `plan-facts.service.ts`, `plan.policy.ts`, `catalog.api.ts`, `catalog.types.ts`, `ghost-seat.repo.ts`, `w6-core.messages.ts`, hai tệp module
- **Đọc hết (test, tài liệu):** ba tệp test R1, phần đổi của `test/support`, `test/gates`, `openapi-presentation`, README hai module, `FE-HANDOFF.md`, `docs/generated`.
- **Đọc một phần:** `openapi.json` (chỉ kiểm không xóa dòng nào).

---

# PHẦN B. VÁ NỢ

## B1. Required

### NO-1. VD-N4c xanh giả ở vế _còn tác vụ thì không đóng được hồ sơ_

- **Chỗ sai:** `mf2-abrupt-departure.flow-spec.ts:121-124` chạy lượt đóng rồi khẳng định `closure` là `null`.
- **Vì sao giả:** lượt đóng chỉ lấy hồ sơ **đã ghi khóa hộp thư** (`departure-closure.repo.ts:61`, và `departure-closure.service.ts:52`). Test không hề ghi khóa hộp thư, nên hồ sơ không được xét tới. Xóa hẳn luật _còn quyền thì không đóng_, test vẫn xanh.
- `blockers.PERSONAL_RIGHTS_OPEN` chỉ kiểm số đếm hiển thị, không kiểm việc đóng.
- **Hướng sửa:** làm cho khóa hộp thư đã được ghi, còn đúng một tác vụ `K2`, chạy lượt đóng thì vẫn mở; hoàn tất tác vụ đó thì hồ sơ tự đóng. Vế thứ hai là đối chứng. Lưu ý còn quyền `K1` thì chưa ghi được khóa hộp thư.
- Sản phẩm không sai, chỉ test sai. Coder không ghi GAP.

### NO-2. N16 không cắt 200 ký tự (hồi quy nhỏ, khác PLAN)

- **Chỗ sai:** `version-form-check.policy.ts:142-143`. PLAN ghi _so trước, cắt 200 ký tự sau_. Mã so đúng nhưng không cắt.
- **Đo được:** ô tên và ô gói mỗi ô 30.000 ký tự thì `actual` dài **60.003 ký tự**. Chuỗi này vào cột `form_warnings` và màn của người duyệt chi. Cột `lines` cùng tệp thì có cắt.
- GAP-5 của coder nhắc tới việc cắt, trong khi mã không cắt.
- **Hướng sửa:** `.slice(0, 200)` cho cả hai trường, thêm một ca.

### NO-3. Test N16 không giữ các luật mà tên test nói

Đột biến tôi chạy trên unit N16 (6 đột biến, 1 đỏ, 5 sống):

| Đột biến                                                          | Kết quả                               |
| ----------------------------------------------------------------- | ------------------------------------- |
| Bỏ so **gói** (`Figma Pro` đổi thành `Figma Team` không cảnh báo) | **sống**                              |
| Bỏ so **tên phần mềm**                                            | **sống**                              |
| Bỏ chặn dòng trùng mã                                             | **sống**                              |
| Bỏ chặn mã lạ                                                     | **sống**                              |
| Bỏ chặn ô tên trống                                               | đỏ                                    |
| Chỉ bỏ `!line.lineCode`                                           | **sống**, vì mã lạ vẫn bị chặn sau đó |

- Tên VD-N16b ghi _skips … unknown, duplicate_ nhưng không có dòng nào thử hai ca này.
- Dòng cuối trùng đúng mô tả của coder ở `MUT-N16 (1)`: _bỏ `!line.lineCode`_, ghi là `KILLED_RED`. Tôi **không tái hiện được**. Cần hỏi coder đã đột biến thế nào.
- Mã hiện đúng: chỉ khác gói hoặc chỉ khác tên đều ra 1 cảnh báo; trùng mã và mã lạ ra 0.

## B2. Nit

1. **N2 lọt khi email có ký tự ẩn hoặc chữ toàn khổ.** `provisioning-holder.service.ts:187` dùng `normalizeEmail`, còn lúc lưu dùng `normalizeAccountIdentifier` (có NFKC).
   - `ｂinh@co.vn` (chữ b toàn khổ) qua được kiểm tra, rồi được lưu thành đúng `binh@co.vn` của Bình.
   - `binh@co.vn` dán từ nơi khác kèm ký tự U+200B cũng lọt.
   - Chỉ IT Admin gây ra được. Việc nhận ký tự ẩn là có sẵn.
   - Sửa: chuẩn hóa NFKC và từ chối ký tự ẩn bằng `hasInvalidCharacters` sẵn có trước khi so.
2. **VD-N4a yếu về tiền.** `mf3-transfer.flow-spec.ts:100` so bản xem trước với bản ghi, nhưng không đòi số tiền lớn hơn 0 và không đối chiếu cam kết trong database.
3. **VD-N4b không chứng minh chữ _sau khi thu hồi xong_.** Request mới xin Canva; tôi không thấy luật nào trong `requests` chặn Canva khi đang thu hồi, nên có thể gửi được từ trước. Test chỉ kiểm Cost Center, không kiểm cam kết đang giữ và số tiền.
4. **`FE-HANDOFF.md` thiếu N2 (mã lỗi mới) và N6 (ô chi tiêu có nguồn).** PLAN yêu cầu mỗi đổi API một dòng. N17 cũng không có, báo cho người review phần đó.
5. **N16 cảnh báo nhầm khi chữ tiếng Việt khác dạng Unicode.** _Bảng vẽ_ gõ trên máy Mac (NFD) ra 1 cảnh báo dù nhìn giống hệt. SPEC bắt dùng `normalizeLabel` nên không phải lỗi của coder.
6. **`congestion.dto.ts:18` dùng `personId()` ở phần trả lời.** SPEC chỉ nói đầu vào. Không đổi kết quả.
7. **VD-N15a chưa giống luồng thật:** test tạo kỳ kế nháp nhưng không đóng dòng cũ, còn luồng thật luôn đóng dòng `RENEWED`. Tôi lần theo mã: dòng đã đóng vẫn được tính, nên kết quả vẫn 60.000.000 đ.

## B3. Trả lời mục 3: N2

| Đường cấp `K1`                           | Kết quả                                              |
| ---------------------------------------- | ---------------------------------------------------- |
| Cấp đơn, cấp từng người của Request nhóm | Cùng đi qua `holders.personal`, **có chặn**          |
| Đổi gói tại chỗ                          | Chỉ `K2`, không áp, đúng SPEC                        |
| Gia hạn quyền                            | Dùng lại tài khoản cũ, không áp                      |
| Nhập hàng loạt ghế ban đầu               | Chỉ `K2`                                             |
| Sửa bằng chứng                           | DTO không nhận tài khoản                             |
| Quyền theo chức danh                     | Nguồn là lô khóa hoặc dòng thuê bao, không phải `K1` |
| Seed                                     | Không thấy ca nào cấp sai; CI của nhánh xanh         |

| Email nhập                     | Kết quả                             |
| ------------------------------ | ----------------------------------- |
| `binh@co.vn`, `  BINH@co.vn  ` | chặn                                |
| `binh+ai@co.vn`                | chặn, hợp lý vì là hộp thư của Bình |
| `b.inh@co.vn`, `an.ai@co.vn`   | nhận, đúng SPEC                     |
| Của chính người nhận           | nhận                                |
| Của người đã nghỉ              | chặn                                |
| Của Super Admin                | chặn, vì cũng là nhân viên          |

- **Lộ thông tin:** câu lỗi chỉ nhắc lại email IT vừa gõ, không có tên hay mã. Đạt.
- **Ghi dở:** không. Kiểm nằm trong giao dịch, trước khi ghi quyền.
- **Đua:** không khóa người giữ email. Nếu Super Admin gán email đó cho người khác đúng lúc cấp thì lọt; cửa sổ rất hẹp.

## B4. Trả lời mục 4: N3

- **Không còn đầu vào nào sót** theo lượt dò `*.dto.ts` và controller của tôi. Mọi `z.uuid()` còn lại của mã người tôi thấy đều ở phần trả lời. `EmployeeDirectoryIdParamDto` không có trong danh sách ghi tay nhưng dùng chung schema nên đã được hạ chữ.
- **Luật tự duyệt** so `===` ở tầng policy và service, giữa mã trong token và mã từ DTO. Hạ chữ ở DTO là đủ.
- **Đổi kết quả ngoài ý muốn:** không thấy. Ca duy nhất đổi thành 422 là danh sách có cùng một người viết hai kiểu chữ, đúng VD-N3e.
- **Khóa bản quyền:** không bị hạ chữ; VD-N3d nhập rồi đọc lại đúng chữ hoa.

## B5. Trả lời mục 5

| Việc | Kết quả                                                                                    |
| ---- | ------------------------------------------------------------------------------------------ |
| N4   | Mã sản phẩm không đổi. Một vế xanh giả (NO-1), hai chỗ yếu (Nit 2, 3). Không còn `it.skip` |
| N5   | Đúng chữ SPEC, cả hai tiếng, cả hai dạng tham số                                           |
| N6   | Đúng. `budgetMine` có chi tiêu và cam kết                                                  |
| N9   | Đúng. `licenseKeyList` không bị sửa                                                        |
| N13  | Đúng. Chỉ thêm `reason` khi từ chối                                                        |
| N15  | Đúng. Không nơi nào khác dùng `baselineRows` theo nghĩa cũ                                 |
| N16  | Đúng phần so và không chặn gửi; thiếu cắt chữ (NO-2)                                       |

## B6. VD và MUT phần vá nợ

| Mã                   | Nhận xét                                            |
| -------------------- | --------------------------------------------------- |
| VD-N2a → d           | Đạt                                                 |
| VD-N3a, b, c, e      | Đạt, kèm gate quét mọi route                        |
| VD-N3d               | Đạt                                                 |
| VD-N4a               | Đạt, yếu về tiền. Loại quyền đang cấp dở (GAP-7)    |
| VD-N4b               | Đạt chữ VD, yếu hơn câu luật                        |
| VD-N4c               | **Một vế xanh giả**                                 |
| VD-N4d               | Đạt                                                 |
| VD-N5, N6, N9        | Đạt. N6 và N9 chạy http với nguồn giả               |
| VD-N13a, b           | Đạt                                                 |
| VD-N15a, b           | Đạt                                                 |
| VD-N16a              | Đạt                                                 |
| VD-N16b              | **Yếu** (NO-3)                                      |
| MUT-N2, N3, N13, N15 | Đọc thấy test bắt được. Tôi không chạy lại          |
| MUT-N16              | (1) không tái hiện; (2), (3) hợp lý, không chạy lại |

**GAP của vá nợ:** duyệt 2, 3, 4, 5 (phần định dạng), 8.

**GAP-7 cần điều phối quyết:** bản xem trước điều chuyển liệt kê cả quyền **đang cấp dở** là sẽ thu hồi, còn lúc chạy thật thì bỏ qua (`transfer-impact.service.ts:44` không truyền trạng thái cấp). Super Admin thấy số quyền thu hồi nhiều hơn thực tế. Lỗi có sẵn, nằm đúng luồng `MF-3`, và test đã thu hẹp kỳ vọng để né.

## B7. Sổ tệp vá nợ

- **Đọc hết phần đổi (src, không phải spec):**
  - N2: `provisioning-holder`, `provisioning-grant-writer`, `provisioning.http-errors`, `provisioning-tasks.controller`, `licensing.errors`, câu lỗi
  - N3: `person-id.dto.ts` và mọi `*.dto.ts` trong commit `dfe5fcded`
  - N5, N6, N9: câu nhắc, ba tệp `manager-dashboard`, `license-keys.controller`
  - N13, N15, N16: `spend-decision.policy`, `subscription.repo`, ba tệp `version-form*`
- **Đọc hết (test):** hai flow, `person-id-lowercase`, `provisioning-k1-other-email`, phần đổi của `test/support`.
- **Đọc một phần:** `openapi.json`, `license-key.http-spec.ts`.
- **Chưa đọc (ngoài phần giao):** tệp của N1, N7, N17.

---

# PHẦN C. GỘP NHÁNH (`git merge-tree`)

| Cặp                                       | Kết quả                                                                                                             |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| R1 × vá nợ                                | **Xung đột 4 tệp:** `licensing.module.ts`, `licensing/README.md`, `FE-HANDOFF.md`, `docs/generated/module-graph.md` |
| R1 × `fix/d7-no-gia-han` (`b6428dec2`)    | Sạch                                                                                                                |
| R1 × `feat/d7-seed-history` (`abcdcea8b`) | Sạch                                                                                                                |
| R1 × `fix/d7-ai-tan-suat` (`db438d44f`)   | Sạch, không chung tệp                                                                                               |
| Vá nợ × ba nhánh trên                     | Sạch                                                                                                                |

- **Xung đột chỉ là hai bên cùng thêm dòng**, giữ cả hai. Không đổi hành vi.
- `FE-HANDOFF.md` sẽ có **hai mục số 6**, phải đánh số lại.
- `openapi.json` tự gộp được và đọc được (531 route), nhưng vẫn nên sinh lại theo PLAN. `module-graph.md` phải sinh lại.
- **Seed-history × R1:** số demo trong PROGRESS (2.823.000, 68.748.000, 0 đ) phải đo lại sau khi gộp.

---

# PHẦN D. CHƯA LÀM VÀ LƯU Ý

- Không chạy integration, http, flow (bị cấm database). Nhận xét về các test này là đọc mã. Riêng hai lượt CI `53235601303` và `53213136127` tôi đã kiểm: thành công, đúng SHA. **Nightly chưa kiểm.**
- Không chạy lại đột biến cần database của coder.
- Chưa đo kế hoạch truy vấn SQL.
- `git merge-tree` chỉ thấy xung đột chữ. Tôi chưa biên dịch bản gộp.
- **Một việc ngoài yêu cầu:** tôi đã chạy `git fetch` trong repo BE chính để lấy nhánh mới nhất. Lệnh này chỉ cập nhật tham chiếu `origin/*`, không đổi tệp làm việc. Hai worktree vẫn sạch.
- Tệp tạm còn ở `C:/Users/Asus/AppData/Local/Temp/claude/s/991994955035/scratchpad/opusF/` (script đột biến: `mut.mjs`).

# Việc đề nghị gửi Neon

| Thứ tự | Việc                                                | Chặn gộp      |
| ------ | --------------------------------------------------- | ------------- |
| 1      | R1-1: bỏ trần 100 của KPI-3, thêm test 10/6         | Có            |
| 2      | NO-1: sửa VD-N4c để thật sự kiểm luật đóng hồ sơ    | Có            |
| 3      | NO-2: cắt 200 ký tự                                 | Có            |
| 4      | R1-2, NO-3: bổ sung test                            | Nên cùng lượt |
| 5      | N2 Nit 1, mô tả `never 0`, hai dòng `FE-HANDOFF.md` | Nên cùng lượt |

**Hỏi Owner:** (a) hủy gói tháng có `endDate` xa thì tính tiết kiệm từ kỳ trả kế hay từ `endDate`; (b) GAP-7 sửa luôn hay ghi sổ nợ.
