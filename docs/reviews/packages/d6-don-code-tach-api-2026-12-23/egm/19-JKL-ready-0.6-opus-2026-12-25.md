# EGM readiness: Đợt 6 lát J, K, L (Opus, đọc tĩnh, 25/12/2026)

**Đối tượng:** SPEC-D6-JKL 0.6, PLAN-D6-HIJKL 0.11 (phần J), PLAN-D6-KL 0.4.
**Mã đối chiếu:** worktree (`f40d30661`); lát K đọc `origin/feat/ai-g4-fix` `f1254e6fb`.
**Viết tắt:** `M/` = `src/modules/`, `g4:` = nhánh Gói 4, `seed/` = `src/cli/seed/`.

**Kết luận: CHƯA giao được.** 1 Critical, 4 Required.

| Lát | Giao được chưa |
| --- | --- |
| J | Được, sau khi sửa một câu ở R-5. J3 và J4 #57 đúng với trigger, CHECK và thứ tự khóa |
| K | Chưa: R-1 (#117). Bảy nợ còn lại được |
| L | Chưa: R-2 (#102), R-3 (#98 kéo theo #83), R-4 (#107). #141 tách nhánh riêng, giao được ngay |

---

## Critical

### R-1 · Critical · SPEC #117, VD-K6, MUT-K6; PLAN-KL 1.2: tiền giảm trừ trong ngoặc thành số dương `VERIFIED`

**Kịch bản.** Tôi viết lại hàm cũ và luật mới thành một đoạn script ngắn, rồi thử chuỗi ngoài bảng. AI trích số dương `100.000` hoặc `100.00`:

| Dòng trên hóa đơn | Hôm nay | Theo luật 0.6 | Vì sao |
| --- | --- | --- | --- |
| `Discount ($100.00)` | âm, bị chặn | **dương** | Luật chỉ nhận `(số)`, `(số đơn-vị)`, và _không thêm trường hợp nào khác_ |
| `Discount 10% (100.00)`, `Giảm giá 10%: (100.000)` | âm | **dương** | `10` là _số đứng trước `(`_ |
| `Giảm trừ: (100.000) VND`, `Giảm trừ: (100.000) đ` | âm | **dương** | Sau `)` chưa hết ô |
| `Refund 1 (10.00) (10.00)` (cột cách một khoảng trắng) | âm | **dương** | Ngoặc đầu chưa hết ô, ngoặc sau có số đứng trước |

Ô ra `VERIFIED` với số dương, không có `signConflict`, nên được điền sẵn vào hóa đơn. V-1 của báo cáo 18 mới đóng cho `(100.000)` trần sau nhãn.

**Bằng chứng:**
- Hàm hiện tại nhận ký hiệu tiền ở cả hai phía: `PAREN_OPEN_TAIL`, `PAREN_CLOSE_HEAD` ở `g4:M/ai-assist/invoice-reading/invoice-money-role.policy.ts:14-15`.
- Mã đã coi `($100)` là dạng âm có thật: `(${symbol}${unsigned})` ở `g4:M/ai-assist/invoice-reading/invoice-span.policy.ts:146`.
- `hasNegativeOccurrence` là phép chặn duy nhất: `invoice-span.policy.ts:457`.

**Chữ thay (PLAN 1.2, thay gạch đầu dòng thứ ba):**
> - Số trong ngoặc: trong `(` và `)` chỉ có số đó, có thể kèm ký hiệu hoặc mã tiền ở **trước hoặc sau** số (`(100.000)`, `($100.00)`, `(100.000 đ)`, `(VND 100.000)`). Là số **âm**, trừ hai ca chú thích sau thì dương:
>   1. Ngay trước `(` (bỏ qua khoảng trắng, ký hiệu và mã tiền) là **cùng số đó**, hoặc là một số ghi **loại tiền khác** với trong ngoặc (`50 USD (1.250.000 VND)`).
>   2. Sau `)` trong ô đó còn chữ không phải mã hay ký hiệu tiền (`Phí (1.250.000 VND) cho tháng 11`).
>
>   Số khác đứng trước (`10%`, số lượng `1`) không làm ngoặc thành chú thích.

Giữ nguyên câu _Không thêm trường hợp nào khác…_. Thêm vào _bốn dòng_ của bảng:
> `Discount ($100.00)`, `Giảm giá 10%: (100.000)`, `Giảm trừ: (100.000) VND`, `Refund 1 (10.00) (10.00)` ⟹ âm; `50 USD (1.250.000 VND)`, `Phí (1.250.000 VND) cho tháng 11` ⟹ dương

**Chữ thay (SPEC #117, câu đầu):**
> `(1.250.000 VND)` là số âm, trừ khi nó chú thích cho chính số đó hoặc cho số tiền loại khác đứng ngay trước ngoặc, hoặc nằm giữa câu

**Chữ thay (VD-K6):** cột Cho thêm
> (d) `Discount ($100.00)`; (e) `Giảm giá 10%: (100.000)`; (f) `Giảm trừ: (100.000) VND`

Cột Thì, thay `(b), (c)` bằng
> (b) → (f) `NEEDS_CHECK`, `signConflict`

**Chữ thay (MUT-K6):**
> Bỏ ca chú thích _cùng số đứng ngay trước ngoặc_ / coi mọi số đứng trước ngoặc là chú thích / coi gạch dính số sau nhãn là dương | VD-K6 (a) / VD-K6 (e) / VD-K6 (c)

---

## Required

### R-2 · Required · SPEC #102, VD-L1; PLAN-KL L-3 #102: `startMonthsAgo` không hết được `partial` của GitHub, VD-L1 không thể xanh

**Kịch bản, seed ngày 15/01/2027, đã đặt `startMonthsAgo: 3`:**
- GitHub gia hạn sau 5 ngày ⟹ các ngày trả tiền là 20/12, 20/11, 20/10.
- Kỳ 12/2026 đã có hóa đơn `W10-HIST-GITHUB` (tháng −1) ⟹ không còn thiếu.
- Ngày tạo thuê bao chỉ lùi 80 ngày, tới 27/10 ⟹ kỳ 20/10 bị loại.
- Chỉ còn kỳ tháng 11. GitHub cần hai kỳ (P3 và P2) ⟹ vẫn `partial: … GITHUB`.

Lỗi này không riêng tháng 1. Seed ngày 16/12: 21/11 đã có hóa đơn, 21/09 nằm trước mốc 27/09, chỉ còn 21/10. Khớp đúng dòng nợ gốc (_16/12, thiếu kỳ P2/P3 cho GitHub_). Vậy nguyên nhân chính là **cửa sổ 80 ngày cộng hóa đơn lịch sử**; kẹp về 01/01 là nguyên nhân thứ hai.

**Bằng chứng:**
- `INVOICE_PERIOD_BACKDATE_DAYS = 80`: `seed/fixture/shared-demo-v5/invoice-period.ts:2`. GitHub có cả `p3Target` lẫn `p2Target`.
- Kỳ chỉ tính từ ngày hệ thống biết thuê bao: `notBefore: knownOn` trong `unpaidOfSubscription`, `M/requests/purchase-invoice/purchase-invoice-missing-periods-query.service.ts`; `subscriptionPaymentPeriods` ở `purchase-invoice-missing-periods.policy.ts`.
- Hóa đơn lịch sử GitHub tháng −1, trạng thái `CONFIRMED`: `historicalInvoiceSpecs`, `seed/steps/demo-documents.steps.ts`.
- `renewalInDays: 5` của `github`: `seed/fixture/shared-demo-v5/catalog.ts`. Thiếu P2 thì trả `null`: `selectSeedPeriods`, `seed/steps/demo-invoice-period.steps.ts`.

Hai kỳ cần có rơi vào tháng −2 và −3, xa nhất khoảng 118 ngày (seed ngày 27 của tháng 31 ngày). Lùi 120 ngày là đủ. Kỳ cũ hơn bị `startDate` (đầu tháng −3) chặn.

**Chữ thay (PLAN L-3 #102, thêm sau câu _Thuê bao khác giữ nguyên._):**
> Nguyên nhân thứ hai: ngày tạo thuê bao chỉ lùi 80 ngày, còn kỳ tháng −1 của GitHub đã có hóa đơn `W10-HIST`, nên GitHub luôn chỉ còn một kỳ thiếu. Thay hằng `INVOICE_PERIOD_BACKDATE_DAYS` bằng trường `backdateDays` của `InvoicePeriodSeedSpec`: `github` 120, `jira` 80. `isAlreadyBackdated`, `readBackdateNeeded` và lời gọi `backdateSubscription` đọc theo từng thuê bao. Giữ hóa đơn `W10-HIST`. Sửa chữ _80 ngày_ ở chi tiết của bước, README seed (mục _Lùi ngày tạo thuê bao_) và `demo-invoice-period.steps.spec.ts`. Thêm unit chạy `subscriptionPaymentPeriods` thật cho mọi ngày của năm 2027: trừ tháng hiện tại và tháng −1, GitHub luôn còn đúng hai kỳ.

**Chữ thay (VD-L1, cột Cho):**
> Seed trên DB trống, rồi chạy lại; thêm một lượt với ngày seed 15/01 và một lượt với ngày seed 28 của một tháng

### R-3 · Required · PLAN-KL L-3 #98, #83 (b), (e): bước seed ghi dấu _tháng đã tính_ với 0 đồng, nên thực chi vẫn bằng 0; sửa số theo PLAN thì ngân sách chặt sai

**Kịch bản:**
1. #98 đưa mọi người vào phòng từ ngày vào làm. PLAN nói _tiền seat các tháng trước sẽ đổi_.
2. Bước ngân sách năm vẫn gọi `markClosedSeatMonths`: ghi `seat_month_runs` cho mọi tháng đã đóng với `rows: 0` và `completedAt`.
3. Lượt quét giờ bỏ qua thuê bao đã có dấu. Bước `demo.budget-reviews`, bước duy nhất tính lại, không chạy trong v5. ⟹ Thực chi mọi phòng vẫn 0, #83 (b) luôn ra GAP.
4. Coder làm theo PLAN, đổi kỳ vọng `spentThrough` khác 0 ở `budget-targets.ts`. Với phòng `tight` (DES, FIN), ngân sách = chi ước tính + chỗ trống. DB không có khoản chi đó ⟹ chỗ trống rộng thêm đúng bằng `spentThrough` ⟹ Request phải bị chặn lại qua ⟹ seed đỏ.

**Bằng chứng:**
- `M/budgets/public/local-demo-budget-cycle.api.ts:35-56`; nơi gọi `seed/steps/budget.steps.ts:395-411`.
- Bỏ qua khi đã có dấu: `M/budgets/seat-month/seat-month.service.ts` (`charge`, `onlyMissing`); `seat-month.repo.ts:110`.
- `NOT_IN_V5` có `demo.budget-reviews`: `seed/seed-steps.ts:78`.
- Luật cứng _xếp phòng từ ngày seed_: `held.from = granted > today ? granted : today` trong `spentThrough`, `seed/steps/budget-targets.ts`. PLAN không nêu tệp này.
- `base = seats + room`: `tightPlanFor`, cùng tệp.

**Chữ thay (PLAN L-3 #98, thay câu _Tiền seat các tháng trước sẽ đổi…_ tới hết ô):**
> Tiền seat các tháng trước phải là số thật, sửa **cùng commit** ở hai nơi:
> 1. `LocalDemoBudgetCycleApi.markClosedSeatMonths` đổi thành `chargeClosedSeatMonths(year, upToMonth)`: gọi `SeatMonthService.chargeMonth` cho từng tháng từ 1 tới `upToMonth`, không ghi dấu `rows: 0` nữa. Vẫn chạy ở cuối bước ngân sách năm, trước Request đầu tiên. `BudgetsLocalSeedFacadeModule` khai thêm đúng các provider cần, **không** khai `SeatMonthSweeper`. Đồ thị seed không nạp được (`arch:check`, `module-graph`) ⟹ GAP, dừng nợ này.
> 2. `spentThrough` ở `steps/budget-targets.ts`: `held.from` là `granted` (`grantedOnOf` đã chặn theo ngày vào làm và ngày bắt đầu thuê bao), bỏ mốc _từ ngày seed_ và chú thích của nó.
>
> Giải thích từng số đổi ở `budget-targets.spec.ts` (ca _charges no seat for a month that ended before the day of the seed_) và `shared-demo-v5-chatgpt.spec.ts`. Test tích hợp: sau seed, tổng `seat_month_charges` của DES và FIN bằng `expectedOf(…).spentThrough`. Sửa đoạn _chi của các tháng đó bằng 0_ ở `operational-commands.md` và mục _Hạn chế đã biết_ ở `docs/guides/seed.md`.

**Chữ thay (PLAN #83 (e)):**
> (e) `seat_month_runs` tới hết tháng đã kết thúc gần nhất, do `chargeClosedSeatMonths` của #98 ghi; kiểm có dòng tiền thật, không chỉ có dấu

### R-4 · Required · PLAN-KL L-3 #107: ba chỗ ngoài fixture còn dựa vào `NV-CEO` thuộc FIN hay giữ seat

**Kịch bản:** coder sửa đúng danh sách tệp của PLAN. Bộ flow MF-5 và test ghế khẩn cấp đỏ.

**Bằng chứng:**
- `test/support/flows/flow-annual-subscription.ts:32`: `NV-CEO` là một người giữ seat của thuê bao năm. `holdSeat` ném `NV-CEO has no department in the dataset` khi phòng là `null` ⟹ mọi flow gọi `buildAnnualSubscription` hỏng.
- `test/integration/installation/seed-emergency-seat.integration-spec.ts:158-165`: danh sách người giữ Google Workspace có `NV-CEO`, xếp theo mã.
- `seed/fixture/shared-demo-v5/usage.ts`: chú thích _to the queue of the head of Finance_ và khối mô tả đầu tệp còn ghi `CEO`; `seats.ts` ghi `CEO·Figma`.

Ngoài ba chỗ này, tôi tìm `NV-CEO` trong `src/`, `test/`, `docs/rules`, `docs/guides`: phần còn lại chỉ dùng người này để duyệt chi, không phụ thuộc phòng.

**Chữ thay (PLAN L-3 #107, thêm sau `shared-demo-v5-usage.spec.ts`):**
> , `test/support/flows/flow-annual-subscription.ts` (`HOLDERS`: `NV-CEO` đổi thành `NV-ITOH`, giữ `endInDays: 30`), `seed-emergency-seat.integration-spec.ts` (danh sách người giữ Google Workspace: bỏ `NV-CEO`, thêm `NV-ITOH` ở cuối), chú thích ở `usage.ts` và `seats.ts`. Chạy `pnpm test:flows` trước khi báo xong.

Bảng tệp ở README seed: dòng G4 của Microsoft 365 nay vào hàng chờ của chính `NV-ITOH`, IT gửi là IT phụ trách ITO (`NV-ITA3`), không phải `NV-ITA2` ⟹ `NV-FINH`.

### R-5 · Required · SPEC J1; PLAN-HIJKL J1: `AccountRateLimiter` không tính _24 giờ kể từ lần đầu_

**Kịch bản:** An tải 5 lần lúc 0 giờ, gọi lần sáu lúc 23 giờ. SPEC: sau 1 giờ nữa tải lại được. Mã: lần sáu mở một khóa **mới** 24 giờ, An phải chờ tới giờ thứ 47. VD-J1c không bắt.

**Bằng chứng:** `consume` truyền `input.windowMs` cho cả `ttl` lẫn `blockDuration` (`src/infrastructure/security/account-rate-limit.ts`). Khi vượt hạn, kho đặt khóa đủ `blockDuration` tính từ lúc đó (script Lua của `throttler-storage-redis`; bản bộ nhớ của `@nestjs/throttler` cũng vậy).

Khuyến nghị sửa chữ cho khớp cơ chế sẵn có, không đổi lớp dùng chung với AI và ký hóa đơn.

**Chữ thay (SPEC J1, câu _Tối đa 5 lần…_):**
> Tối đa 5 lần trong 24 giờ kể từ lần đầu. Lần thứ sáu ⟹ 429 `PERSONAL_DATA.RATE_LIMITED` và chặn 24 giờ kể từ lần đó (cách chạy sẵn có của `AccountRateLimiter`); `details.retryAfterSeconds` là số giây còn lại của lần chặn.

---

## Phát hiện cũ đã đóng chưa

| Nhóm | Kết quả |
| --- | --- |
| Báo cáo 17: D-1 → D-7, C-1 → C-4, C-7 → C-12, C-15, C-16, I-1 → I-4, I-6, I-7 | Đóng |
| C-5, H-1, H-3 (#152) | Đóng trên giấy; mốc 200 ms chưa đo |
| C-6, V-1 (#117) | **Chưa hết**, R-1 |
| C-13, Z-1 (#102) | **Chưa hết**, R-2. Bằng chứng mới: cửa sổ 80 ngày |
| C-14, Z-3 (#98) | Chữ ký đóng; phần tiền **chưa**, R-3 |
| I-5, V-3 (#107) | Chọn `NV-ITOH` hợp lý; danh sách tệp **thiếu**, R-4 |
| Z-2, H-4 (J3), V-2 (#57), V-4, H-2, H-5, S-1 → S-3 | Đóng |

## Đã kiểm, không có điểm mới

- **J3:** hàm chặn hiện hành ở `20261022130000`, hai CHECK đúng như PLAN. `listEvidence`, `pageEvidence`, `issueEvidenceLink` đều lọc `READY`; `mayOpen` ẩn tệp `EXPIRED` ở route chung dù `final_object_key` còn giá trị. VD-J3 → J3d dựng được; mốc 88 ngày của MUT-J3 bị bắt.
- **J4 #57:** `lockOrSkip`, `decideG2`, `supersede` khớp CHECK và khóa ngoại hoãn kiểm; `optimization` đã nhập `PersonnelModule`; `onLeft` chạy trong giao dịch ghi nghỉ việc.
- **J4 #95, #113; J2:** hàm, bộ lọc và chữ ký đúng tên trên mã.
- **K 1.8:** `quotesTool` có sẵn `marked`, `aligned`. Phép kiểm phủ định khác trong `analysis-postcheck` đã phân biệt chữ có dấu, nên VD-K2 đạt được.
- **K 1.3:** biểu thức cho đúng mọi ca của VD-K7.

## Phần chưa kiểm

- Không chạy test, seed hay migration; không đo `mapInvoice`. R-1 kiểm bằng mô phỏng luật, không chạy mã thật.
- R-2: chưa kiểm việc ký hóa đơn `W10-HIST` của tháng 12/2026 khi seed tháng 1/2027, vì DB không có kỳ ngân sách 2026. Ca seed 15/01 sẽ lộ ra.
- R-3: chưa kiểm đồ thị lệnh seed nạp được `SeatMonthService` tới mức nào, nên chữ thay có lối GAP.
- R-4: chưa soát flow MF-5 _không có trưởng phòng_ (gỡ trưởng phòng ITO) có bị khuyến nghị mới của `NV-ITOH` chen vào không.
- Chưa kiểm lại từng dòng L-4, bảy ý L-5, K 1.6, K 1.7 trên mã; dựa vào báo cáo 17, 18.
- Chưa kiểm giá ChatGPT trên trang hãng. Chưa đọc tệp persona EGM; làm theo brief.
