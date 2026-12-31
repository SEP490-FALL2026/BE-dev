# EGM gói 7C, ba vòng chính, bản 0.3

- **Người soát:** subagent Opus (`claude-opus-5-6`), 31/12/2026, thay Codex theo yêu cầu của phiên điều phối.
- **Tài liệu:** `SPEC.md` 0.3 và `PLAN.md` 0.3 của `packages/d7-no-may-chu-2026-12-30/`, đọc trọn.
- **Mã:** `origin/int/d6` = `e0a3368d0a20276954b8f552d0a8de3721586752`, đọc bằng `git show`, `git grep`. Không sửa mã, không chạy test dự án. Có chạy một tệp thuần (`analysis-term.policy.ts`) ở thư mục tạm.

## Kết luận từng vai

| Vai | Kết luận | Critical | Required | Nit |
| --- | --- | --- | --- | --- |
| egm-design | **CHƯA ĐẠT** | 1 | 7 | 1 |
| egm-codebase-details | **CHƯA ĐẠT** | 0 | 8 | 3 |
| egm-implementation-readiness | **CHƯA ĐẠT** | 0 | 7 | 4 |

Hướng chung của gói đúng. Phần lớn lỗi sửa được bằng chữ trong SPEC và PLAN. Ba nhóm phải sửa trước khi giao code: xóa số liệu (N1), giá gốc và hợp đồng của kỳ kế (N11, N12), báo cáo tiết kiệm (R1).

Đường dẫn viết tắt: `usage/` là `src/modules/usage/`, tương tự với module khác.

---

## Vai 1. egm-design

### D-1 | Critical | SPEC N1, dòng 47: _Đề nghị thu hồi seat không đổi: ngưỡng dài nhất là 90 ngày_

Câu này sai với mã, và nằm ở vùng thu hồi.

- **Sai thứ nhất: nhóm khuyến nghị đổi.** Quy tắc đọc mọi ngày dùng từ lúc seat dùng được, không giới hạn 90 ngày. `assessUsage` (`optimization/usage-rules/usage-assessment.policy.ts`): không có ngày nào và `appeared` sai thì trả `NEVER_ACTIVE` (nhóm `G3`); còn một ngày cũ thì là `INACTIVE` (nhóm `G4`).
- **Ví dụ.** Lan giữ Figma từ 01/2026, dùng lần cuối 10/02/2026. Lượt quét 01/09: trước khi có dọn là `G4`, có ngày dùng cuối 10/02. Sau khi dọn (mốc 01/03) ngày 10/02 mất, thành `G3`. Trưởng phòng đọc _chưa từng dùng_, là sai sự thật.
- **Thêm:** ứng dụng còn một định danh chưa khớp đang mở thì `unmatchedGateOf` (`usage-gates.policy.ts`) bỏ luôn seat này vì `appeared` sai. Trước khi dọn thì có khuyến nghị, sau khi dọn thì không.
- **Sai thứ hai: ngưỡng không phải tối đa 90.** 90 chỉ là mặc định. `parameter-definitions.policy.ts:270` cho tới 365; ngưỡng riêng của ứng dụng cũng tới 365 (`threshold/usage-rules-threshold.dto.ts:5`). Khoảng bao phủ bị cắt còn khoảng 184 ngày, nên ngưỡng 200 không bao giờ tới. `usage/README.md:47` đã khuyên _nên dùng ngưỡng ≤ 180_.
- `VD-N1f` chỉ thử 75 ngày nên không bắt được.

**Chữ thay** (dòng 47; cần Owner chọn, xem O-1):

> Đề nghị thu hồi: người có ngày dùng cuối **trong** 6 tháng thì nhóm, số ngày và tiền không đổi. Người dùng lần cuối **trước** mốc thì ngày đó đã bị xóa, nên không được kết luận _chưa từng dùng_. Luật: seat dùng được từ trước mốc 6 tháng mà không còn ngày dùng nào ⟹ `INACTIVE` (`G4`), `lastActiveDate` là `null`, số ngày không dùng là số ngày được bao phủ kể từ mốc. `G3` chỉ dùng cho seat dùng được **từ mốc trở đi**. Cổng định danh chưa khớp vẫn dùng dấu hiệu thật, không dùng dấu hiệu suy ra này. Ngưỡng thu hồi trên 180 ngày không bao giờ đạt được; mô tả tham số và `README` ghi rõ.

Thêm VD và MUT:

> `VD-N1i` | Lan giữ Figma từ 01/2026, dùng lần cuối 10/02 | Quét 01/09 trước và sau khi dọn | Cả hai lần `G4`, cùng bậc, cùng tiền; sau khi dọn `lastActiveDate` là `null` | integration
> `MUT-N1d` | Bỏ luật _seat có trước mốc_ | `VD-N1i`

PLAN Task 1 thêm tệp `optimization/usage-rules/usage-assessment.policy.ts` và `usage-rules-seat.service.ts`.

### D-2 | Required | SPEC N1, dòng `usage_import_rows`

_Lượt nhập có `coverage_to` trước mốc: xóa mọi dòng_ sẽ xóa cả lượt **đang xem trước**, chưa xác nhận.

- Mã nhận báo cáo cũ: `coverage-window.policy.ts` chỉ chặn quá 366 ngày và ngày ở tương lai, không chặn khoảng đã quá 6 tháng. Bản xem trước sống 24 giờ (`vendor-import.service.ts:35`).
- **Ví dụ.** IT tải báo cáo tháng 01 vào ngày 02/09, xem trước 300 dòng. Job mỗi giờ xóa 300 dòng. IT bấm xác nhận: `VendorImportWriteService.verify` đọc 0 dòng, so 0 dòng, **không báo lỗi**, ghi `COMPLETED` với 0 ngày. IT tưởng đã nhập xong.

**Chữ thay:**

> `usage_import_rows` | Chỉ xét lượt nhập **đã đóng**: đã xác nhận, đã hủy, hoặc `PREVIEW` đã quá `expires_at`. Có `coverage_to` trước mốc 6 tháng: xóa mọi dòng. Của người nghỉ: xóa dòng có định danh của họ. Lượt đang xem trước còn hạn: không đụng.

Thêm `VD-N1j`: _tải báo cáo tháng 01, chạy dọn, rồi xác nhận ⟹ đủ số dòng như bản xem trước_. MUT: bỏ điều kiện đã đóng.

### D-3 | Required | SPEC N1, _Chỗ dễ sai nhất_: thiếu người đã nghỉ

SPEC chỉ sửa khoảng bao phủ theo mốc 6 tháng. Người nghỉ bị xóa số liệu ở **trong** 6 tháng.

- IT vẫn mở được màn của người đã nghỉ: `usage-overview-scope.service.ts` `employeeInScope` dùng `getLastPlacement` (_the last one they were placed in, if they left_).
- **Ví dụ.** Lan nghỉ 30/09, dọn 30/10. IT xem Lan, tháng 07: báo cáo của hãng phủ đủ 31 ngày, ngày dùng 0, hiện `HAS_DATA`, 0 ngày dùng. Đây đúng là lỗi mà SPEC muốn tránh.
- Màn tổng theo phòng không bị: danh sách người lấy theo người đang ở phòng hôm nay.

**Chữ thêm sau dòng 46:**

> Người đã tới hạn xóa (`leaverCutoff`): màn theo người (`employees/:id/usage-software`) trả `NO_DATA`, 0 ngày có số liệu, ở cả danh sách và chi tiết, cho mọi khoảng ngày. Không đọc khoảng bao phủ của ứng dụng cho họ.

Thêm `VD-N1k`: _Lan nghỉ 30/09, đã dọn 30/10; IT xem tháng 07 ⟹ `NO_DATA`, không phải `HAS_DATA` 0 ngày_. PLAN Task 1 thêm `usage-employee-view.service.ts`.

### D-4 | Required | SPEC N11: chu kỳ trả đổi mà giá tháng giữ nguyên

`originalPrice` là giá **theo chu kỳ trả**, không phải giá tháng: DTO tả nó _kept beside the price in dong_, mà giá đồng là _for the billing cycle_ (`subscription.dto.ts:32–42`). Hóa đơn so thẳng số này (`purchase-invoice-match.policy.ts`).

- Kỳ kế cho đổi chu kỳ (`nextPeriod.billingCycle`, `subscription-renewal.dto.ts:44`).
- **Ví dụ.** GitHub trả tháng 4 USD, 100.000 đ. Kỳ kế trả năm, giá tháng vẫn 100.000 đ. Theo SPEC thì mang 4 USD sang. Hóa đơn đúng là 48 USD bị báo lệch `UNIT_PRICE`.

**Chữ thay cho gạch đầu dòng thứ nhất và thứ hai của N11:**

> - **Ghi kỳ kế:** mang `originalPrice` sang khi đủ cả: `billingCycle` kỳ mới bằng kỳ cũ; số dòng còn ghế bằng đúng số dòng cũ; mọi dòng có đơn giá tháng bằng đúng dòng cũ. Thiếu một điều kiện ⟹ để trống. Áp cho cả IT ghi và hệ thống tự ghi.
> - **Sửa thuê bao** mà không gửi giá gốc: đơn giá theo chu kỳ đổi (do sửa giá **hoặc** đổi chu kỳ; trong mã là `samePrice` sai) ⟹ xóa giá gốc. **Sửa giá tháng của dòng** thật sự khác giá cũ ⟹ xóa giá gốc của kỳ.

Thêm `VD-N11e`: _GitHub trả tháng 4 USD, ghi kỳ kế trả năm, giá tháng giữ 100.000 đ ⟹ giá gốc trống; hóa đơn 48 USD không lệch đơn giá_. MUT: bỏ điều kiện chu kỳ.

### D-5 | Required | SPEC N12, PLAN Task 8 bước 3: thứ tự khóa để coder tự chọn

PLAN viết _đọc cách `link` khóa hợp đồng rồi chọn thứ tự_. Đây là vùng khóa, phải chốt sẵn. Đã kiểm:

- `link`, `unlink`, sửa hợp đồng đều khóa `contracts FOR UPDATE` **trước** (`contract-subscription.service.ts:47, 90`; `contract.service.ts:113`). Riêng `link` sau đó chèn dòng nối, nên lấy `KEY SHARE` trên thuê bao qua khóa ngoại.
- Kỳ kế giữ `subscriptions FOR UPDATE` trước. Nếu khóa hợp đồng sau thì ngược chiều với `link`.
- Bảng thứ tự khóa trong `database-business.md` chưa có `contracts`.
- Còn một lỗi đua: đọc liên kết xong, `unlink` chen vào, rồi mới khóa hợp đồng ⟹ kỳ mới gắn lại hợp đồng vừa bị gỡ.

**Chữ thay cho PLAN Task 8 bước 3:**

> `carryTo` chạy sau khi kỳ mới đã chèn. Thứ tự chốt: **thuê bao (6) → dòng (6c) → gói (7) → hợp đồng (7c, mới)**. (1) Đọc `contract_id` của kỳ cũ, không có thì dừng. (2) Khóa hợp đồng `FOR UPDATE`. (3) **Đọc lại** liên kết của kỳ cũ dưới khóa; không còn hoặc đổi hợp đồng ⟹ không gắn. (4) Xét `contractStatusOf(contract, startDate)`. (5) Chèn liên kết, ghi nhật ký. Sửa `link` khóa thuê bao `FOR KEY SHARE` **trước** khi khóa hợp đồng để cùng chiều; `unlink` không cần đổi. Thêm tầng 7c vào bảng khóa. Test hai kết nối: gia hạn cùng lúc `link`, cùng lúc `unlink`, cùng lúc sửa hợp đồng; không `40P01`, và gỡ xong thì kỳ mới không gắn.

### D-6 | Required | SPEC R1, dòng `KPI-3`: năm nào cũng ra số của hôm nay

`plan_usage_rates` chỉ giữ lượt quét cuối: `replaceAll` xóa hết rồi ghi lại (`plan-usage.repo.ts`). SPEC ghi _không theo `year`_ cho _có thể tiết kiệm_ nhưng không ghi cho `KPI-3`. Người duyệt chi chọn năm 2025 sẽ thấy tỷ lệ của hôm nay và tưởng là của 2025.

**Chữ thêm vào ô cách tính:** _Là số của lượt quét gần nhất, **không** theo `year`; mô tả API nói rõ. Trả kèm `assessedOn`._ PLAN: `getUsageRates()` trả thêm `assessedOn` (cột đã có), `kpi3` thêm `assessedOn`.

### D-7 | Required | SPEC R1, dòng _Có thể tiết kiệm_: tập khuyến nghị chưa rõ

- `evidence.potentialSaving` chỉ có ở `G3`, `G4`. Bằng chứng `G1`, `G2` không có trường này (`ghost-seat-evidence.json.ts:7–24`).
- `K4` có trường nhưng số tiền là `null` vì **không** tiết kiệm được (`NEVER`), không phải _chưa biết giá_.
- Bậc `MONITOR` chỉ IT theo dõi, chưa hỏi trưởng phòng (`usage-rules-seat.service.ts`, chú thích `activeAgain`).
- Đọc như SPEC thì `unpricedCount` gồm cả `G1`, `G2`, `K4`: con số sai nghĩa. Người nghỉ còn giữ ghế (`G2`) lại không có tiền.
- `realisableOn` đóng băng lúc tạo khuyến nghị. Khuyến nghị tháng 9 có ngày 01/10, đọc ngày 31/12 sẽ hiện _từ 01/10_, là ngày đã qua.

**Chữ thay** (vế `MONITOR` cần Owner chọn, O-2):

> Khuyến nghị `G3`, `G4` chưa đóng, bậc `REVIEW` hoặc `ACTION`, tổng `amountAtPointMinor`. `G1`, `G2` không có số tiền trong bằng chứng nên **không** tính và không đếm; mô tả API nói rõ. `realisableAt` là `NEVER` (`K4`) ⟹ bỏ qua, không đếm vào _chưa biết giá_. `potentialSaving` là `null` ⟹ đếm vào `unpricedCount`. `earliestOn` là ngày nhỏ nhất **từ hôm nay trở đi**; mọi ngày đã qua hoặc trống ⟹ `null`.

### D-8 | Required | SPEC N8: việc rà kho vẫn kẹt khi thuê bao đã đổi người trước đó

Lý do của N8 là _người cũ nghỉ thì không ai đóng được việc_. `VD-N8b` lại giữ nguyên một phần đúng tình trạng đó.

- Chỉ người được giao mới đóng được việc (`stock-idle-task.service.ts:49`).
- Route đổi người phụ trách từng thuê bao (`subscriptionResponsibleItAdminChange`) không chạm việc rà kho.
- **Ví dụ.** A phụ trách Figma, có việc rà kho mở. Tuần trước Super Admin đổi Figma sang C bằng route lẻ. Nay A bàn giao rồi nghỉ. Việc Figma vẫn của A, không ai đóng được.

Khuyến nghị (Owner chọn, O-3), theo `D22-13`:

> Bàn giao xong, **mọi** việc rà kho còn mở của người cũ đổi người: việc thuộc thuê bao, lô vừa chuyển ⟹ người mới; việc thuộc thuê bao, lô đang do người khác phụ trách ⟹ chính người đang phụ trách đó. Việc đã xong không đổi.
> `VD-N8b` | A có việc mở của thuê bao nay do C phụ trách | Bàn giao cho B | Việc đó sang **C**, không sang B

### D-9 | Nit | SPEC N1: chưa nói số cũ mất hẳn

`QĐ-01` nói số so sánh theo kỳ dùng bảng tổng hợp phi định danh giữ 24 tháng. Schema chưa có bảng này cho số liệu dùng. Sau lượt dọn đầu tiên, biểu đồ quá 6 tháng không khôi phục được. Thêm một dòng: _Bảng tổng hợp 24 tháng của `QĐ-01` chưa có và không làm trong gói; `Docs` ghi là chưa làm._ (Phần dữ liệu Tool đã xóa theo cách này từ trước.)

### Đã soi, không thấy vấn đề
Không đổi route cũ, không migration: hợp lý. Xóa theo lô kèm nhật ký cùng giao dịch: theo đúng mẫu `collector-retention`. Chọn ánh xạ đang hiệu lực, rồi ánh xạ kết thúc sau cùng: đúng cách màn hình gắn số liệu với người. Hai luồng chính của R1 (`avoided`, `realised`) lấy đúng bảng gốc.

---

## Vai 2. egm-codebase-details

### C-1 | Required | SPEC N14, bảng mục 1 và `VD-N14a`: ví dụ chính không xảy ra trong mã

Đã chạy `termRelationOf` nguyên bản với 12 tháng:

| Câu | Kết quả hiện tại |
| --- | --- |
| _họp mỗi tháng một lần_ | `SILENT` (không báo) |
| _Họp nhóm mỗi tháng một lần_ | `SILENT` |
| _Review once a month with the design team_ | `CONTRADICTS`, trích _a month_ |
| _một tuần 3 lần_ | `CONTRADICTS`, trích _một tuần_ |
| _mot tuan 3 lan_ | `CONTRADICTS` |
| _một tuần ba lần_ | `CONTRADICTS` |
| _Dự án cho khách hàng 3 tháng_ | `CONTRADICTS`, trích _3 tháng_ (**đúng**, phải giữ) |
| _Dự án kéo dài 3 tháng, họp mỗi tuần một lần_ | `CONTRADICTS`, trích _3 tháng_ (đã đúng sẵn) |
| _Dự án 3 tháng, họp một tuần 2 lần_ | `SILENT` (**bỏ sót**) |

Lỗi có thật, nhưng ở câu tiếng Anh và câu _một tuần 3 lần_, không ở câu đã nêu cho Owner. `VD-N14b` xanh sẵn nên không chứng minh bản sửa.

**Chữ thay ở bảng mục 1:** _`Review once a month` và _một tuần 3 lần_ bị báo mâu thuẫn với Request 12 tháng_. Trong `VD-N14a` giữ câu _mỗi tháng một lần_, ghi là ca giữ nguyên. `VD-N14b` thêm câu _Dự án 3 tháng, họp một tuần 2 lần_ ⟹ mâu thuẫn, trích _3 tháng_ (hiện đỏ).

### C-2 | Required | SPEC N14, danh sách từ: `hàng`, `hằng` làm mất cảnh báo đúng

_Ngay trước có `hàng`_ khớp với _khách **hàng** 3 tháng_, _đơn **hàng** 6 tháng_. Cảnh báo đúng sẽ mất. Ngược lại _hàng tháng_, _hàng tuần_ không có số nên phép tìm vốn không bắt; hai từ này không đem lại gì. Danh sách cũng thiếu chữ không dấu, trong khi mã nhận _mot_, _tuan_, _thang_; và _ba_ không có trong bảng số.

**Chữ thay:**

> - ngay trước là một từ trọn: `once`, `twice`, `times`, `every`, `each`, `per`, `mỗi`, `moi`, `lần`, `lan`;
> - hoặc ngay sau là _số + `lần`/`lan`_ (số viết bằng chữ số, hoặc `một` … `mười` có dấu hay không dấu, kể cả `ba`), hay `/ lần`, `/lan`.
>
> Không dùng `hàng`, `hằng`.

Thêm vào `VD-N14b`: _Dự án cho khách hàng 3 tháng_ ⟹ vẫn mâu thuẫn. Vào `VD-N14a`: _mot tuan 3 lan_, _một tuần ba lần_. MUT: thêm lại `hàng`.

### C-3 | Required | SPEC `VD-R1f`: 16,67 % khác hàm có sẵn

`kpi3Percent` (`catalog/plan/plan.policy.ts:144`) làm tròn **một** chữ số: 2/12 ra 16,7. Các màn khác đang dùng hàm này.
**Chữ thay:** _`KPI-3` 40 %; từng ứng dụng 75 % và **16,7 %** (dùng lại `kpi3Percent`)_.

### C-4 | Required | SPEC R1, _Số gói cá nhân đã hủy_: đếm tác vụ hoàn tất sẽ đếm cả gói tự hết hạn

SPEC viết _quyền `K1` tự hết hạn không đếm_. Nhưng quyền cá nhân hết hạn cũng được hệ thống mở tác vụ thu hồi, nguồn `TIME_LIMITED_EXPIRY`, áp cho mọi quyền `PERSONAL`, gồm `K1` (`licensing/expiry/expiry-revocation.repo.ts`). IT hoàn tất là thành một tác vụ `REVOKE`, `COMPLETED`. PLAN chỉ nói đếm tác vụ hoàn tất ⟹ `VD-R1h` ra 3, không phải 2. Đổi gói (`PLAN_SWITCH`) cũng vậy, mà `FR-4.15` nói đổi gói không ghi tiết kiệm vào KPI (`QĐ-127h`).

**Chữ thay:**

> Đếm tác vụ `REVOKE` `COMPLETED` của gói `K1` có `completed_at` trong năm theo ngày của tổ chức, **trừ** `revocation_source` là `TIME_LIMITED_EXPIRY` hoặc `PLAN_SWITCH`.

`VD-R1h` thêm: _gói hết hạn có tác vụ thu hồi `TIME_LIMITED_EXPIRY` đã hoàn tất; một gói đổi sang gói khác_ ⟹ vẫn 2. MUT: bỏ điều kiện nguồn.

### C-5 | Required | SPEC `VD-N15a`, N15: tình huống _nháp vì thiếu giá_ khó dựng như đã viết

- Khi không gửi `lines`, `unitPrice` là bắt buộc. Khi gửi `lines` mà thiếu giá, mã lấy giá dòng cũ (`resolveInputLines`). Thiếu `endDate`, `renewalDate` cũng không làm thành nháp (`missingData` chỉ xét số lượng, ngày bắt đầu, chu kỳ, giá).
- Đường tôi tìm được: gửi `lines` với `billingCycle` là `OTHER`. Khi đó không tính được giá theo chu kỳ nên kỳ mới là `DRAFT`.
- Kỳ mới nháp mà còn người phải mang sang thì bị từ chối (`renewal-outcome.service.ts`: `PERIOD_REFUSED`, `DRAFT`). Vậy 10 ghế trong ví dụ phải là ghế **không ai giữ**, và tiền nằm ở dòng _Chưa phân bổ, kho dùng chung_, không ở phòng nào.

**Chữ thay:**

> `VD-N15a` | Figma hết 31/12/2026, 10 ghế × 500.000 đ, **không ai giữ ghế**; kỳ 2027 ghi với chu kỳ trả _Khác_ nên là `DRAFT` | Đọc số liệu nền năm 2027 | Dòng kho dùng chung vẫn tính 12 tháng, 60.000.000 đ | integration

Trong luật N15: _kỳ kế còn `DRAFT` (chưa tính được giá theo chu kỳ)_ thay cho _(thiếu giá hoặc ngày)_. Vế _gợi ý gia hạn_ (`suggestRenewal`) chỉ có ở dòng của phòng, nên thử ở unit của `shouldSuggestRenewal`.

### C-6 | Required | SPEC `MUT-N13`, vế _thêm cả khi duyệt_: `VD-N13b` không bắt được

`entryOf` chỉ đọc `after.reason` cho các loại trong `REASON_KINDS`; `SPEND_APPROVED` không có trong đó (`request-events.policy.ts`). Thêm `reason` khi duyệt thì lịch sử vẫn trả `null`: đột biến sống.
**Chữ thay ở bảng MUT:** _Bỏ `reason` khi từ chối; thêm cả khi duyệt | VD-N13a; unit `spend-decision.policy.spec.ts` (ca duyệt, so nguyên `detail`)_.
PLAN Task 11 bước 1: ca từ chối ở tệp này dùng `toMatchObject` nên **không phải** đổi kỳ vọng; chỉ thêm `reason: 'Không cần nữa'`. Bỏ câu _đổi kỳ vọng_.

### C-7 | Required | SPEC N2, PLAN Task 2: sai tên route

Tài khoản được chọn ở `provisioningTaskGrant` (thân có `accountIdentifier`), lúc **bắt đầu** cấp. Route _hoàn tất_ (`provisioningTaskCompletePersonal`) không nhận tài khoản. PLAN đang bảo sửa _mô tả lỗi của route hoàn tất cấp_, và `VD-N2a` ghi _tác vụ còn nguyên_ trong khi lúc này chưa có tác vụ.

**Chữ thay:** SPEC N2: _Khi IT cấp gói `K1` cho một người (`provisioningTaskGrant`, nơi ghi tài khoản), …_. `VD-N2a`: _422 cả hai lần; Request vẫn chờ cấp, không có tác vụ hay quyền mới_. PLAN: _mô tả lỗi của `provisioningTaskGrant`_.

### C-8 | Required | PLAN Task 3 bước 1: lệnh tìm bỏ sót trường đầu vào

`git grep -nE "[eE]mployeeId: z\.uuid\(\)"` cho 139 dòng, nhưng:

- bỏ sót `primaryOwnerEmployeeId` của `setWorkspaceAdmins` vì `z` và `.uuid()` khác dòng (`workspace.dto.ts:79`);
- bỏ sót mảng: `employeeIds` (`profile.dto.ts:18`), `dropEmployeeIds` (`spend-submission.dto.ts:71`). Trường này có phép kiểm _mỗi người một lần_ bằng `new Set`, viết hoa một bản là lách được;
- phần lớn 139 dòng là schema trả lời.

SPEC N3 giới hạn _chỉ một người_ nên hai mảng bị loại, không có lý do.

**Chữ thay SPEC N3:** _Mọi trường **đầu vào** chứa mã người (`employeeId`, `…EmployeeId`, mảng `…EmployeeIds`, tham số `:id` và `:employeeId` của route nhân viên) …_
**PLAN:** _tìm bằng `git grep -nE "[eE]mployeeIds?: ?z" -- 'src/modules/*.dto.ts'`; `personId()` đặt **trước** phép `refine` kiểm trùng. Test gate khớp `/^employeeIds?$|EmployeeIds?$/`. Tham số `:id` không nhận ra được theo tên: gate dùng danh sách DTO ghi tay (`EmployeeIdParamDto`, tham số của `employees/:id/usage-software`)._

### C-9 | Nit | N3: mã tài khoản cũng so bằng `===`

`isSelfChange(actor.appUserId, appUserId)` (`account-administration.policy.ts:31`) có cùng lỗi với `:id` của route tài khoản (khóa, mở khóa, đổi vai, gửi lại lời mời). Hiện không lách được gì thật vì Super Admin còn bị chặn bằng luật khác, nhưng mã lỗi trả ra khác. Nên đổi luôn hai `appUserIdParamSchema` (`account-management.dto.ts:26`, `profile.dto.ts:21`).

### C-10 | Nit | N1: `usage_activity_days` không có chỉ mục bắt đầu bằng tổ chức và ngày

Chỉ có `(application_id, …)` và `(source_id, activity_date)`. Job mỗi giờ sẽ quét cả bảng. Dữ liệu hiện nhỏ, chấp nhận được; ghi vào `README`.

### C-11 | Nit | `VD-N1b`

Lượt dọn 6 tháng cũng chạy ngày 30/10. Ghi rõ _400 dòng đều từ 30/04 trở đi_, nếu không thì số của hai nhánh lẫn nhau.

### Đã kiểm và ĐÚNG

- `collectorCutoff`, `leaverCutoff` có thật; 02/09 cho mốc 02/03; 30/10 cho 30/09. `employeesLeftBy` đòi `TERMINATED` và thông báo `EMPLOYEE_LEFT`, nên hủy bàn giao thì không xóa (`VD-N1d`).
- `usage_activity_days_guard` chỉ `BEFORE UPDATE`; không thấy trigger trên ba bảng còn lại. Vai chạy API có `DELETE` trên cả bốn bảng: không bảng nào nằm trong `RUNTIME_TABLE_EXCEPTIONS`. Bước kiểm quyền của PLAN sẽ qua.
- Ba nơi đọc khoảng bao phủ đúng là ba repo SPEC nêu. Thông báo nhân viên nói 6 tháng (`TRACKING_RETENTION_MONTHS`).
- N2: `personal` có hai nơi gọi, dòng 188 và 507; `getEmployeesByWorkEmails` gồm người đã nghỉ; `normalizeEmail` bỏ khoảng trắng, hạ chữ và bỏ phần `+tag`.
- N3: `role-right.dto.ts` đang dùng `.toLowerCase()`; các phép so tự làm cho mình đều là `===`.
- N4: đúng 9 `it.skip` (4 ở `MF-3`, 5 ở nghỉ đột ngột); `NV-ENG2` là Hoàng Văn Em, `NV-DES1` là Đỗ Thị Lan.
- N5, N6: chữ và `notAvailable('FINANCE_FIGURES_NOT_DELIVERED')` đúng như SPEC tả; `budgetMine` có thật.
- N9: `licenseKeyImport` ném lỗi lô không tồn tại, tài liệu đang ghi `SUBSCRIPTION.NOT_FOUND`.
- N10: `candidateNotices` đã nhận `autoRenew`, chỉ chưa dùng cho `KEPT`.
- N11: `recordNext` đang ghi `originalPrice: null`. N12: không nơi nào mang liên kết sang; `linked_by_app_user_id` bắt buộc.
- N13: `detail` không có `reason`, `SPEND_REJECTED` có trong `REASON_KINDS`. N15: `hasSuccessor: row.renewedBy !== null`, chỉ module ngân sách đọc.
- `VD-R1a`: bốn tổng cấm đúng (88,5; 84; 66; 27 triệu). `VD-R1d`: 10 × 250.000 × 12 = 30.000.000.
- Bốn route đọc và các `operationId` đều có thật. `personnel` (T6) được import `budgets` (T5).

---

## Vai 3. egm-implementation-readiness

### R-1 | Required | PLAN Task 10: kiểu dữ liệu không đủ để ra câu trả lời

`yearFigures` trả một mảng `realised` với một `count`, còn câu trả lời cần `renewalCount` và `cancellationCount` riêng. SPEC và bước 2 bảo đếm khoản khác đồng tiền, thiếu giá, thiếu độ dài kỳ vào `unpricedCount`, nhưng `avoided` và `realised` không có trường này.

**Chữ thay:**

> `LicensingSavingsApi.yearFigures(year, today): Promise<{ avoided: PlanAmount[]; reduced: PlanAmount[]; cancelled: PlanAmount[]; unpriced: { avoided: PlanCount[]; realised: PlanCount[] }; reclaimedSeats: PlanCount[]; cancelledPersonalPlans: PlanCount[] }>`
> Trả lời: `avoided: { amountMinor, grantCount, unpricedCount }`, `realised: { amountMinor, renewalCount, cancellationCount, unpricedCount }`.
> `renewalCount` chỉ đếm lần có số giảm **lớn hơn 0** (mã ghi cả lần giảm 0 đồng: `computeRealisedSaving` chặn số âm về 0).

Quy khoản về ứng dụng: _phần giảm là một số cho cả kỳ, gắn vào gói của kỳ (`subscriptions.plan_id`); phần hủy hẳn gắn theo gói của từng dòng_.

### R-2 | Required | PLAN Task 10 bước 2: ngày kết thúc và số ghế của kỳ đã hủy

_Kỳ đã kết thúc trước hôm nay_ chưa nói lấy ngày nào. Thuê bao tháng có thể không có `endDate`; khi hủy, mã đóng dòng ở ngày tính riêng (`closeLinesIfCancelled`). `seatsOnDays` cần đúng ngày.

**Chữ thay:**

> Phần hủy hẳn: `state` `OUTCOME_RECORDED`, `outcome` `AS_DECIDED`, **`decided_choice` `CANCEL`**, `next_subscription_id` trống. Ngày kết thúc của từng dòng là `closed_on` với `closed_reason` `ENDED`; số ghế là `seatsOnDays` tại đúng ngày đó; bỏ dòng `REMOVED`. Tính khi `closed_on` **trước** hôm nay, thuộc năm của `closed_on` + 1 ngày. Kỳ cũ không có dòng: dùng `endDate` và `purchasedQuantity`; thiếu ⟹ `unpriced`.

Thêm VD thuê bao **tháng** bị hủy, không có `endDate`, và ca hết 31/12/2026 tính vào năm 2027.

### R-3 | Required | PLAN Task 1: ca cắt khoảng bao phủ chưa đủ để viết

- `greatest(coverage_from, mốc)` với báo cáo đã cũ hẳn cho ngày đầu **sau** ngày cuối. Ở `usage-overview` thì tự mất dòng; ở `usage-employee` (nối `LEFT JOIN`) vẫn trả `updatedAt` của báo cáo đã hết giá trị; ở `usage-evidence` cho khoảng ngược, chép vào bằng chứng khuyến nghị.
- Bỏ hẳn báo cáo cũ ở `usage-evidence` cũng sai: nguồn biến mất, kết luận đổi từ `STALE` sang `NO_DATA`, và `USAGE_SOURCE_STALE` không còn gửi cho IT.
- `vendorSources` chưa nhận ngày nào.

**Chữ thay cho bước 5:**

> `usage-overview` và `usage-employee`: chỉ nối lượt nhập có `coverage_to >= mốc`, khoảng bắt đầu từ `greatest(coverage_from, mốc)`. `usage-evidence`: `vendorSources(applicationId, asOf, tx)`; trong `windows` bỏ khoảng có `to` trước mốc, khoảng còn lại cắt `from` ở mốc; **nguồn không còn khoảng nào** thì giữ đúng khoảng cuối cùng, nguyên ngày, để vẫn là `STALE` và vẫn nhắc IT. Có test: nguồn có báo cáo cuối cách đây 8 tháng vẫn gửi `USAGE_SOURCE_STALE`.

### R-4 | Required | Bảng VD của N1 không có ca nào cho `usage_import_rows`, và thiếu hai nhánh xóa dữ liệu cá nhân

`VD-N1a` → `h` chỉ thử `usage_activity_days` và `employee_import_rows`. Bỏ hẳn phần xóa `usage_import_rows` thì mọi test vẫn xanh. Nhánh _định danh không còn ánh xạ hiệu lực thì lấy ánh xạ kết thúc sau cùng_ cũng không có ca nào.

**Thêm:**

> `VD-N1l` | Lượt nhập đã xác nhận, phủ tháng 01, có 3 dòng; lượt phủ tháng 08 có dòng của Lan (đã nghỉ) và của Minh | Chạy 30/10 | Lượt tháng 01 hết dòng; lượt tháng 08 mất dòng của Lan, còn của Minh; hai `usage_imports` và số tổng còn | integration
> `VD-N1m` | IT đã gỡ ánh xạ của Lan, email chưa giao cho ai; Lan nghỉ 30/09 | Chạy 30/10 | Hết dòng của email đó | integration
> `VD-N1g` thêm: một lượt **hủy** 01/11, một lượt **hết hạn xem trước** 01/11, cùng kết quả; một lượt đang xem trước còn hạn không bị đụng.
> `MUT-N1e` | Bỏ lệnh xóa `usage_import_rows`; bỏ nhánh ánh xạ kết thúc sau cùng | `VD-N1l`; `VD-N1m`

### R-5 | Required | PLAN Task 1, phần _Tạo ra_: thiếu repo của tệp nhập nhân viên và mốc 30 ngày

Chưa có chữ ký `EmployeeImportRetentionRepo`. Chưa nói _quá 30 ngày_ tính theo thời điểm hay theo ngày. Hai bảng dòng nhập có khóa chính kép (`import_id`, `line_number`), không có `id`, nên câu mẫu `WHERE id IN (…)` không dùng được.

**Chữ thêm:**

> `EmployeeImportRetentionRepo.deleteClosedBefore(tx, organizationId, cutoff: BusinessDate, timeZone): Promise<number>`. Ngày đóng là ngày của tổ chức ứng với `confirmed_at`, `cancelled_at`, hoặc `expires_at` khi còn `PREVIEW`. Xóa khi ngày đóng **trước** hôm nay − 30 (đóng 01/11: còn tới hết 01/12, mất từ 02/12). Hai bảng dòng xóa bằng `(import_id, line_number) IN (SELECT … ORDER BY import_id, line_number LIMIT 5000 FOR UPDATE SKIP LOCKED)`.

### R-6 | Required | PLAN Task 8: thiếu tệp, thiếu phần phải đổi

- `lockPeriod` nằm ở `subscription-line.repo.ts` và chỉ có hai chế độ `UPDATE`, `SHARE`. PLAN không liệt kê tệp này. `subscription-line.service.spec.ts:275–276` đang đòi `'SHARE'`, phải đổi kỳ vọng.
- _Giá tháng đổi_ không phủ thuê bao mua đứt (giá tháng luôn `null`) và ca đổi chu kỳ. SPEC lại viết _đơn giá thật sự đổi_.
- Nhật ký sửa **dòng** hiện chỉ có giá tháng và số tối thiểu, chưa có giá gốc như SPEC đòi. Nhật ký sửa thuê bao đã có sẵn.

**Chữ thay bước 2:**

> `recordNext`: dùng `carriedOriginalPrice(previous, nextBillingCycle, pairs, sameLineCount)`. `subscription-change`: `originalPrice === undefined && !samePrice` ⟹ `null`. `updateLineIn`: thêm chế độ `'NO KEY UPDATE'` cho `lockPeriod` ở `subscription-line.repo.ts`, dùng ngay từ đầu; giá tháng khác giá cũ và kỳ đang có giá gốc ⟹ đặt hai cột về `NULL`, nhật ký `SUBSCRIPTION_LINE.UPDATED` thêm `originalPrice` trước và sau. Đổi kỳ vọng `'SHARE'` ở `subscription-line.service.spec.ts`, lý do `SPEC N11`.

### R-7 | Required | PLAN: khung chung chưa theo kịp ba việc thêm

- _Đóng 12 việc nợ_: nay là 15. _Hai nhánh_ và _Nhánh nợ (Task 1 → 9)_: Task 11 không thuộc nhánh nào, và bước 3 của nó là nhánh thứ ba, tách từ `dev`. Phần _Thứ tự_ không nhắc Task 11.
- _Task 10 không chạm tệp nào của các task kia_: sai. Task 6 cần khai `VendorSuspensionService` trong `licensing.module.ts` (PLAN cũng quên liệt kê), Task 10 cũng sửa tệp này; cả hai sửa `openapi.json` và `FE-HANDOFF.md`.
- `feat/ai-90` hiện **chưa** gộp vào `dev` (đã kiểm bằng `git merge-base`).

**Chữ thay:**

> Mục tiêu: đóng **15** việc nợ. **Ba** nhánh: `fix/d7-no-may-chu` (Task 1 → 9 và Task 11 bước 1, 2), `feat/d7-bao-cao-tiet-kiem` (Task 10), `fix/d7-ai-tan-suat` (Task 11 bước 3, tách từ `dev`, PR vào `dev`). Thứ tự: 1, 2, 3, 8, 11 bước 1 và 2, rồi 4 → 7, 9. Task 10 chạy song song được; ba tệp chung `licensing.module.ts`, `openapi.json`, `FE-HANDOFF.md` thì nhánh gộp sau sinh lại hoặc gộp tay. `feat/ai-90` chưa gộp trước 04/01/2027 ⟹ báo điều phối, không tự làm trên nhánh khác.

### R-8 | Nit | PLAN Task 7
`ItHandoverService.move` chỉ trả **số lượng**, không trả mã thuê bao và lô. Ghi: _`move` trả thêm `subscriptionIds`, `licenseLotIds` từ `transferResponsibilities`_.

### R-9 | Nit | Bảng MUT N2
Thiếu đột biến _áp cho cả `K2`_; `VD-N2d` bắt được. Thêm _bỏ điều kiện `K1` | VD-N2d_.

### R-10 | Nit | PLAN Task 5
`notification-text.wording.spec.ts:85` đang thử câu này cho cả tham số mới và cũ. Thêm `VD-N5` cạnh đó, giữ cả hai dạng `[ của {costCenterId:name}]` và `[ cho {costCenterCount} Cost Center]`.

### R-11 | Nit | SPEC R1, _số lần cấp từ kho đã ghi tiền_
`US-12-04` AC-14 nói lần cấp không có cam kết vẫn tăng _số lần cấp lại từ kho_. SPEC chỉ đếm lần có ghi tiền. Mô tả API nên nói rõ là đếm lần **đã ghi tiền**.

### Đủ để làm ngay
Task 4, Task 5, Task 6 (trừ việc khai module), Task 9, Task 11 bước 1 và 2 sau khi sửa VD.

---

## Chỗ cần Owner chọn

| Mã | Câu hỏi | Khuyến nghị |
| --- | --- | --- |
| O-1 (D-1) | Người giữ phần mềm hơn 6 tháng, dùng lần cuối 7 tháng trước. Ngày đó đã bị xóa theo hạn giữ. Khuyến nghị thu hồi ghi gì? (a) _Không dùng trong 6 tháng gần nhất_. (b) Vẫn xếp _chưa từng dùng_ | **(a)**: tiền và mức xử lý theo ngưỡng mặc định như nhau, và không nói sai về người đó |
| O-2 (D-7) | _Có thể tiết kiệm_ có tính ghế mới ở mức _theo dõi_ (30 đến 59 ngày, chỉ IT thấy) không? | **Không**: chưa ai được hỏi có thu hồi hay không |
| O-3 (D-8) | Người nghỉ còn việc rà kho của phần mềm đã đổi sang người khác từ trước. Chuyển cho ai? (a) Người đang phụ trách phần mềm đó. (b) Để nguyên như SPEC | **(a)**: để nguyên thì không ai đóng được |

Nên báo lại Owner khi hỏi: câu ví dụ _họp mỗi tháng một lần_ đã dùng để chốt `D31-11` không gây lỗi trong mã; lỗi thật ở _once a month_ và _một tuần 3 lần_. Quyết định sửa vẫn đúng.

## Phần chưa kiểm được

- Không chạy test, không dựng PostgreSQL. Kết luận về khóa (D-5) là đọc tĩnh, chưa dựng được `40P01`.
- `VD-N1f`, `VD-N7a`: chưa kiểm job hết hạn có đóng quyền hay dòng thuê bao trước lúc đọc nhãn vào ngày 01/10.
- N4: chưa đọc từng bước của hai luồng, chưa chắc bản xem trước tiền trả về và số thật khớp nhau trên bộ dữ liệu mẫu.
- N3: không đọc hết 139 dòng để tách đầu vào và trả lời; chưa kiểm `personId()` có giữ nguyên `openapi.json` không (chỉ thấy `role-right.dto.ts` đã dùng cách này).
- C-5: đường `billingCycle` là `OTHER` suy ra từ mã, chưa chạy thật. Có thể còn đường khác tới `DRAFT` tôi chưa thấy.
- N9: chỉ kiểm nơi ném lỗi, chưa gọi route.
- Nhánh R2 của Bảo và phần B của Neon chưa gộp; số dòng và một số tệp có thể đổi.
