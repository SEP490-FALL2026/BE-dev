# EGM bốn vai nhẹ: Đợt 6 lát J, K, L (Opus, đọc tĩnh, 25/12/2026)

**Đối tượng:** SPEC-D6-JKL 0.5, PLAN-D6-HIJKL 0.10 (phần J), PLAN-D6-KL 0.3.
**Mã đối chiếu:** worktree trùng `origin/dev` `f40d30661`; lát K đọc `origin/feat/ai-g4-fix` `f1254e6fb`.
**Viết tắt:** `M/` = `src/modules/`, `g4:` = nhánh Gói 4, `seed/` = `src/cli/seed/`.

**Kết luận: CHƯA sẵn sàng giao.** 2 Critical, 9 Required, 4 Nit. Mọi điểm sửa được bằng chữ thay bên dưới, không cần hỏi Owner.
- **K 1.2 (#117):** luật mới nhận tiền giảm trừ thành số dương, và làm đỏ hai test đang có.
- **L #102:** chỉ sửa `github` thì seed ngày 15/01 vẫn `partial` vì Jira.
- **J3:** migration và thứ tự kho → DB đúng. Cách chọn phiếu để quét còn hở.

---

## Vai 1: Zoom-out

### Z-1 · Critical · SPEC #102, VD-L1; PLAN-KL L-3 #102: sửa một thuê bao, lỗi nằm ở hai
**Kịch bản:** seed ngày 15/01, coder đặt `startMonthsAgo: 3` cho riêng `github`. Jira vẫn bị kẹp về 01/01 nên chỉ có kỳ tháng 1. Tháng của ngày seed bị loại, Jira không còn kỳ nào ⟹ `partial: … JIRA`. VD-L1 không đạt.

**Bằng chứng:**
- `INVOICE_PERIOD_SEEDS` có cả `github` và `jira`: `seed/fixture/shared-demo-v5/invoice-period.ts:19-22`.
- `selectSeedPeriods` loại `servicePeriodMonth === currentMonth`: `seed/steps/demo-invoice-period.steps.ts`.
- `monthlyDates` kẹp về `yearStart`: `seed/steps/catalog.steps.ts:303-310`.

PLAN cũng chưa nói `startMonthsAgo` thay cho mốc 95 ngày hay cộng thêm.

**Chữ thay (PLAN L-3 #102):**
> Thêm `startMonthsAgo?: number` vào `DemoSubscription`, đặt `3` cho **`github` và `jira`** (hai thuê bao của `INVOICE_PERIOD_SEEDS`). Có trường này ⟹ `startDate` là ngày 1 của tháng cách tháng seed đúng số tháng đó, thay cho mốc 95 ngày, không kẹp về 01/01. Thuê bao khác giữ nguyên. Thêm ca seed trên DB trống ngày 15/01 vào `seed-calendar.integration-spec.ts`: không bước nào có chi tiết bắt đầu bằng `partial`.

### Z-2 · Required · SPEC J3; PLAN J3: lượt quét chọn lại phiếu đã dọn, và có thể lặp mãi
**Kịch bản 1:** phiếu `CLOSED`, `DUPLICATE` không ghi được dấu _đã dọn_ vì trigger cấm sửa. Lấy 500 phiếu cũ nhất mỗi lượt thì sau một thời gian lượt nào cũng gặp đúng 500 phiếu đã hết tệp. Phiếu mới tới hạn không bao giờ được quét.

**Kịch bản 2:** khuôn mẫu `VendorAccountEvidenceRetentionService` lặp `for (;;)` tới khi lô nhỏ hơn `BATCH`. Kho lỗi cả lô thì hàng vẫn `READY`, vòng lặp không dừng.

**Bằng chứng:**
- `M/usage/vendor-account-review/vendor-account-evidence-retention.service.ts`: vòng `for (;;)`, `if (batch < BATCH) return`.
- Trigger `saas_issue_final` (đã nêu ở báo cáo 17, D-3).

PLAN chưa nói một tệp lỗi có chặn tệp sau không, và chưa có tên hành động audit. `DOCUMENT.EXPIRED` đã có trong danh mục (`M/audit/action-catalog/audit-action-catalog-catalog.types.ts:65`).

**Chữ thay (PLAN J3, thêm):**
> Nguồn của lượt quét là **tệp**, không phải phiếu: `CatalogApi.evidenceOwnersWithFiles(input: { kind: 'SAAS_ISSUE'; attachedBefore: Date; afterOwnerId?: string; limit: number }): Promise<string[]>` trả mã phiếu còn tệp `READY`, xếp theo mã. `licensing` lọc phiếu tới hạn rồi gọi `expireEvidence`. Mỗi lượt đi **một vòng** theo `afterOwnerId` (lô 100), hết danh sách thì dừng; không lặp lại lô có lỗi.
> Mỗi tệp một `try/catch`: kho lỗi thì ghi log, sang tệp kế. `expireEvidence` trả số tệp đã chuyển `EXPIRED`. Trong giao dịch đọc lại trạng thái sau khi khóa hàng; không còn `READY` ⟹ bỏ qua, không ghi audit.
> Audit dùng `DOCUMENT.EXPIRED` sẵn có, người làm `SYSTEM`, `before: { status: 'READY' }`, `after: { status: 'EXPIRED', reason: 'SAAS_ISSUE_RETENTION' }`; đổi nhãn hành động thành _Đánh dấu tài liệu hết hạn_.
> Tới hạn: ngày kết thúc theo múi giờ tổ chức + 90 ngày ≤ hôm nay.

### Z-3 · Required · PLAN-KL L-3 #98: thiếu tầng ở giữa
**Kịch bản:** PLAN chỉ đổi `LocalDemoPlacementApi`. Bước seed không gọi thẳng lớp này mà đi qua ba chỗ đang nhận `days: number`, nên coder phải tự đoán chữ ký.

**Bằng chứng:** `M/installation/public/demo-accounts.api.ts:131-155` (audit ghi `after.days`), `seed/demo-run.types.ts:52`, `seed/seed-run.ts:303-304`.

`shared-demo-v5-chatgpt.spec.ts` còn đòi `expected.spentThrough` của FIN bằng 0. Kỳ vọng này sẽ đổi khi mọi người vào phòng từ ngày vào làm.

**Chữ thay (PLAN #98, thêm):**
> Đổi cả đường gọi: `DemoAccountsApi.backdatePlacement(organizationId, employeeCode, startsOn: BusinessDate, attribution)`, kiểu ở `demo-run.types.ts`, chỗ nối ở `seed-run.ts`, spec `demo-accounts.api.spec.ts`, `local-demo-placement.api.spec.ts`. Audit `after` bỏ `days`, giữ `validFrom`, `environment`. Bước vẫn nhận ra việc đã làm bằng audit `PLACEMENT_BACKDATED`, không bằng ngày. Kỳ vọng `spentThrough` bằng 0 của FIN ở `shared-demo-v5-chatgpt.spec.ts` được đổi, kèm phép tính.

---

## Vai 2: Inventive catalyst

### V-1 · Critical · SPEC #117, VD-K6; PLAN-KL 1.2: sửa báo âm nhầm làm mất phép chặn tiền giảm trừ
**Kịch bản:** hóa đơn in `Giảm giá: -100.000`, AI trích `100.000`. Theo luật mới, gạch không ở đầu ô (đứng sau `: ` một khoảng trắng) nên là dương ⟹ ô thành `VERIFIED` +100.000. Hôm nay ô này bị chặn. `Giảm trừ: (100.000)` cũng vậy.

**Bằng chứng:**
- Hai test đang có sẽ đỏ: `g4:M/ai-assist/invoice-reading/invoice-b2-vd.policy.spec.ts:58` (VD-5b, `Giảm giá: -100.000`) và `:130` (VD-5f, `Giảm trừ: (100.000)`). Cả hai đòi `signConflict = true`.
- Hai câu trong 1.2 chọi nhau: _Ngược lại là chú thích, dương_ và _Không phân biệt được ⟹ giữ `signConflict`_.

**Cách gỡ:** phân biệt bằng **gạch dính số** và **trước ngoặc đã có số hay chưa**, không bằng đầu ô.

**Chữ thay (PLAN 1.2, thay ba gạch đầu dòng cuối):**
> - Gạch **dính liền** số hoặc ký hiệu tiền (`-1.250.000`, `−$5`) là dấu âm ở mọi chỗ, trừ khi ngay trước gạch là chữ, số hay một gạch khác.
> - Gạch **cách** số một khoảng trắng là dấu âm chỉ khi ở đầu ô hoặc ngay sau dấu `:`. Còn lại là ô trống, dương.
> - `(số)` hoặc `(số đơn-vị)` là số âm khi sau `)` là hết ô **và** trong ô đó, trước `(`, không có số nào khác. Trước `(` đã có số thì là chú thích, dương.
> - Không thêm trường hợp nào khác. VD-5, VD-5b, VD-5d, VD-5f ở `invoice-b2-vd.policy.spec.ts` giữ nguyên kỳ vọng.

Thêm vào bảng 1.2:
> `Giảm giá: -100.000` ⟹ âm; `Giảm trừ: (100.000)` ⟹ âm

**Chữ thay (SPEC #117):**
> `(1.250.000 VND)` là số âm khi trong ô đó không có số nào đứng trước ngoặc; đứng sau một số khác hay nằm giữa câu thì là chú thích. Dòng kẻ `-----` và ô `-` là trống, không phải âm. Tiền giảm trừ in `-100.000` hay `(100.000)` sau một nhãn vẫn là âm

### V-2 · Required · PLAN J4 #57: gỡ được nguy cơ khóa chéo thay vì dừng mục
**Kịch bản:** PLAN bảo khóa khuyến nghị theo `id`, rồi _thứ tự khóa ngược ⟹ GAP, dừng mục này_. Giao dịch ghi nghỉ việc đã ghi nhân viên và hồ sơ trước, rồi mới tới khuyến nghị. Các đường khác khóa khuyến nghị trước rồi mới gọi `licensing`. Khả năng cao coder dừng.

**Bằng chứng:**
- `GhostSeatRepo.lock` ghi _Services lock it before they call licensing_: `M/optimization/ghost-seat/ghost-seat.repo.ts:187`.
- Đã có lối cho đúng ca này: `GhostSeatRevocationListener` dùng `FOR UPDATE SKIP LOCKED` vì chạy trong giao dịch của module khác, phần bận để lượt quét xử lý (`DA6-23`). `lockOrSkip` có sẵn ở `:196`.

**Chữ thay (PLAN #57, thay _khóa từng khuyến nghị theo thứ tự `id`_ và câu _Trước khi viết…_):**
> khóa từng khuyến nghị bằng `GhostSeatRepo.lockOrSkip` theo thứ tự `id`; giao dịch khác đang giữ ⟹ bỏ qua, lượt quét giờ xử lý (cùng luật `DA6-23`). Đọc lại sau khi khóa: không còn `PAUSED` với `pausedForLeave` ⟹ bỏ qua. Không chờ khóa nên không khóa chéo; không cần GAP.

### V-3 · Required · SPEC #107; PLAN-KL L-3 #107: chuyển seat sang người sắp nghỉ làm mất một ca demo
**Kịch bản:** `NV-FIN2` có hồ sơ nghỉ, ngày cuối sau 10 ngày làm việc. Dòng Microsoft 365 _không dùng 44 ngày_ của `NV-CEO` là ca _IT gửi sớm thứ hai_. Sang `NV-FIN2` thì luật bỏ qua người đang bàn giao, nên không còn khuyến nghị. Hồ sơ nghỉ của `NV-FIN2` lại có thêm ba quyền phải thu hồi.

**Bằng chứng:**
- `seed/fixture/shared-demo-v5/usage.ts:95`, `:178`.
- `M/optimization/usage-rules/usage-gates.policy.ts:69`.
- Seed chạy `PERSONNEL_STEPS` trước `USAGE_STEPS`: `seed/seed-steps.ts`.
- README seed dòng 184, 208 đếm ca này.

Ca `NV-FIN1` · Microsoft 365 (40 ngày) vẫn diễn được đúng đường `NV-ITA2` ⟹ `NV-FINH`.

**Chữ thay (PLAN #107, thêm):**
> `NV-FIN2` đang có hồ sơ nghỉ nên khuyến nghị `G4` của dòng Microsoft 365 44 ngày không còn: bớt một `G4` trong README (dòng 184, 208) và test đếm; ca IT gửi sớm cho `NV-FINH` dùng `NV-FIN1`. Dòng `usage.ts` của `NV-CEO` đổi sang `NV-FIN2`. Hồ sơ nghỉ của `NV-FIN2` có thêm ba quyền phải thu hồi: sửa số đếm liên quan, ghi vào DEMO-DATA-MAP. Dòng định danh Figma không khớp giữ làm ca bẫy, đổi tên người trong README.

### V-4 · Required · SPEC K mở đầu, #11; PLAN-KL 1.4: vừa cấm thêm từ vừa đòi nhận cụm mới, và nguồn mẫu không có
**Bằng chứng:**
- _Không thêm từ vào danh sách từ_ đi cùng yêu cầu nhận `incl. GST`, `including GST` trong `totalMismatch`. Hàm này nay chỉ nhận các ô, không nhận văn bản (`g4:M/ai-assist/invoice-reading/invoice-span.policy.ts`).
- `git grep` trên AI-module không thấy `incl. GST`, `including GST` hay `pcs.` ở tệp nào. `samples.json` không có mẫu nào cho dạng 1 và 2.

**Chữ thay (PLAN 1.4, thay câu _Ba mẫu dựng…_):**
> Ba mẫu tự viết trong spec, vì `samples.json` không có `incl. GST` hay `pcs.`: (1) `Subtotal 118.10`, `GST 5% 5.62`, `Total incl. GST 118.10`; (2) `Description Qty Unit Price Amount`, `Mouse 2 pcs. 10.00 20.00`; (3) `Description Qty Price Tax Amount`, `Mouse 2 10.00 8% 20.00`.
> Hai cụm `incl. GST`, `including GST` là ngoại lệ duy nhất của luật không thêm từ, khai một hằng riêng cạnh `totalMismatch`. `totalMismatch` nhận thêm `totalIncludesTax: boolean`, tính trên dòng gốc có chứa ô tổng.

---

## Vai 3: Comprehension

### H-1 · Required · PLAN-KL 1.1 và 1.2: chỉ mục đã gập không còn thấy ô
**Kịch bản:** 1.1 cho mỗi dòng một chỉ mục trên chuỗi đã gập. 1.2 nhận đầu ô bằng tab hoặc hai khoảng trắng. `fold` đổi mọi `\s+` thành một khoảng trắng, nên trên chỉ mục của dòng không còn ô nào. Coder dùng chỉ mục đó thì luật ô không bao giờ khớp.

**Bằng chứng:** `g4:M/ai-assist/invocation/text-fold.policy.ts`, `.replace(/\s+/gu, ' ')`.

_Kết quả: âm_ cũng đọc được hai nghĩa. `hasNegativeOccurrence` trả `true` thì ô thành `NEEDS_CHECK`, `value: null`, có `signConflict`; nó không trả số âm. VD-K6 ghi _Dương; âm_.

**Chữ thay (PLAN 1.2, thêm trước bảng):**
> Cắt **dòng gốc** thành ô theo `|`, tab, hoặc từ hai khoảng trắng, **rồi** mới gập từng ô và dựng chỉ mục cho ô đó. `hasNegativeOccurrence` xét trên các ô này. Cột _Kết quả_: _âm_ là hàm trả `true`; khi AI trích số dương thì ô ra `NEEDS_CHECK`, `value = null`, có `signConflict`. _Dương_ là hàm trả `false`. `stripSign` không đổi.

**Chữ thay (VD-K6, cột Thì):**
> Câu đầu: `VERIFIED` 1250000, không có `signConflict`; ô bảng: `NEEDS_CHECK`, `signConflict`

### H-2 · Required · PLAN-KL 1.8: _dạng phủ định có dấu đã có trong mã_ không xác định được, và vị trí bị lệch
**Kịch bản:** hàm có hai phép phủ định (`denialBefore`, `denialAfter`), và gọi `stripNegationExceptions` **trước** khi khớp. Hàm đó thay cụm bằng một khoảng trắng, nên vị trí khớp không còn trùng bản còn dấu. Coder bỏ sót `đâu` thì `Em có Canva đâu` thành khẳng định, làm đỏ ca đang có.

**Bằng chứng:** `g4:M/ai-assist/decision-analysis-model/analysis-tool-assertion.policy.ts:3-20`; `analysis-postcheck.policy.spec.ts:126`.

**Chữ thay (PLAN 1.8, thay đoạn cuối):**
> Làm **trước** `stripNegationExceptions`, khi hai bản còn cùng vị trí: với mỗi từ của bản bỏ dấu thuộc `chua, khong, chang, dau, not, no, never`, xem từ cùng vị trí ở bản còn dấu. Giữ là phủ định khi từ đó không có dấu, hoặc đúng `chưa`, `không`, `chẳng`, `đâu`. Còn lại (`nốt`, `chừa`, `nó`, `đầu`) thay bằng chuỗi `x` cùng độ dài rồi mới chạy các phép khớp như nay. Bảng này không phải danh sách từ mới. Test: `Em dùng nốt Canva`, `Em dùng Canva đầu tháng` ⟹ không hạ; `Em chưa dùng Canva`, `Em có Canva đâu`, `Em khong dung Canva` ⟹ vẫn hạ.

### H-3 · Required · SPEC VD-K3, K mở đầu; PLAN-KL 1.1, 1.9: hai số, hai người chạy
- VD-K3 ghi _< 200 ms, unit_, PLAN ghi unit chỉ chặn 1.000 ms. Coder không được sửa kỳ vọng VD nên phải chọn một.
- SPEC đòi _mọi thay đổi chạy lại bộ chấm AI đã khóa_, PLAN 1.9 nói bộ giữ kín chỉ điều phối chạy.

**Chữ thay (VD-K3, cột Thì):**
> Trung vị 5 lần đo < 200 ms, ghi PROGRESS; test unit chặn ở 1.000 ms để không đỏ oan trên CI

**Chữ thay (SPEC lát K, câu hai):**
> Coder chạy lại `tune/`, `tune-2/` bằng bản ghi cũ sau commit cuối; điều phối chạy bộ giữ kín trước khi merge. Tỷ lệ giảm ở ca nào ⟹ dừng, báo.

### H-4 · Nit · PLAN J3: _đọc khóa tệp_
_Khóa_ vừa là `final_object_key` vừa là khóa hàng DB, trong cùng một câu.

**Chữ thay:**
> đọc `final_object_key` → xóa đối tượng ở kho (không có thì coi là xong) → một giao dịch ngắn khóa hàng (`FOR UPDATE`), chuyển `EXPIRED`, ghi audit

### H-5 · Nit · PLAN-KL 1.3: mẫu mới nhận cả `TRANG 1`, `PAGE 1`
Biểu thức chỉ chặn chữ thường. Tiêu đề trang in hoa vẫn khớp, trái ý SPEC #122.

**Chữ thay:**
> `/^[A-Z][A-Z0-9/-]{0,9} \d[\dA-Z/-]{2,}$/` (phần sau khoảng trắng từ ba ký tự). Test thêm: `TRANG 1`, `PAGE 1` ⟹ `null`

---

## Vai 4: Structural và Style

### S-1 · Required · SPEC bảng VD: luật tiền của J2 và phần lớn #11, #109 không có VD
**Kịch bản:** VD-J2 chỉ kiểm hai số đếm. Coder cộng cả `nextYearAmountMinor`, hoặc tính Request của năm khác, test vẫn xanh. Request chưa có giá (`amountMinor` là null, `prisma/models/requests.prisma:163`) chưa nói tính sao. #11 và #109 ý (6) không có VD nào.

**Chữ thay (VD-J2):**
> \| VD-J2 \| 3 Request chờ người gọi: A 1.200.000 đ năm nay và 300.000 đ năm sau, đã quá hạn; B 800.000 đ năm nay; C chưa có giá. 1 Request chờ người duyệt chi khác. 2 phiên bản ngân sách `SENT` \| Người duyệt chi mở tổng quan \| Chờ 3, quá hạn 1, tổng năm nay 2.000.000 đ (C không cộng, vẫn đếm); phiên bản 2; ba mục dẫn `AT_SOURCE`, `count` null \| integration \|

**Chữ thay (thêm VD):**
> \| VD-K8 \| `Subtotal 118.10`, `GST 5% 5.62`, `Total incl. GST 118.10`; và cùng văn bản với tổng 130.00 \| Đọc hóa đơn \| Không có `TOTAL_MISMATCH`; có `TOTAL_MISMATCH` \| unit \|
> \| VD-K9 \| Năm hết hạn giữa lúc AI đọc; ca hai: cùng lúc đó tệp không đọc được \| Lưu kết quả \| Lịch sử ghi `BUDGET.CYCLE_YEAR_PAST` ở cả hai ca \| unit \|

**MUT thêm:**
> \| MUT-J2b \| Cộng cả `nextYearAmountMinor` \| VD-J2 \|
> \| MUT-K6 \| Bỏ luật _không có số trước ngoặc_ \| VD-K6 \|

### S-2 · Nit · PLAN-KL L-3 #92, #83: dữ liệu còn thiếu
- `withReferencePrices` suy giá từ thuê bao, nên gói Premium không có thuê bao sẽ không có giá nếu không khai tay. `k2()` lại mặc định `tier: 'Team'` (`seed/fixture/shared-demo-v5/catalog-kit.ts`).
- #83 ý (b) chỉ ghi _Kiểm sau #98_, không nói làm gì khi chưa đạt.

**Chữ thay (#92, thêm):**
> Gói Premium khai `tier: 'Business'`, `referencePrice: '2595000'`, `referenceCommitmentMonths: 1`

**Chữ thay (#83 (b)):**
> (b) Sau #98 đọc thực chi từng phòng; dưới hai phòng khác 0 ⟹ GAP kèm số đo, không tự thêm hóa đơn

### S-3 · Nit · thứ tự và mục
- PLAN-HIJKL nhảy từ mục 5 sang 7. Đổi `## 7.` thành `## 6.`.
- VD-J1c nằm giữa nhóm K và L. Chuyển lên ngay sau VD-J1b.
- `VD-J6`, `MUT-J6` đã bỏ. Thêm dưới bảng VD: _VD-J6, MUT-J6 đã bỏ cùng J5 (`D25-43`)._
- SPEC-D6 dòng Bản còn ghi _Thêm lát T và J5 (`BUG-08`)_. Thay bằng: _Thêm lát T; J5 (`BUG-08`) bỏ theo `D25-43`._
- SPEC L2 ghi _danh sách tệp ở sổ nợ_, trong khi danh sách đủ nằm ở PLAN L-4. Thay bằng: _danh sách tệp ở PLAN-D6-KL mục L-4_.

---

## Đã kiểm, không có điểm mới
- **J3, migration:** hàm chặn hiện hành ở `20261022130000`, hai CHECK đúng như PLAN mô tả; `owner_state` bản mới nhất do `20261222000100` ghép vào. `listEvidence`, `pageEvidence`, `issueEvidenceLink` đã lọc `READY` nên tự ẩn tệp `EXPIRED`.
- **J3, kho trước DB sau:** đúng hướng. Lỗi giữa chừng thì lượt sau làm lại được.
- **J4 #95:** bốn nơi gọi `visible()` đều là đọc; `canRead` và `scope=assigned` đúng như PLAN nêu.
- **J4 #113:** route khai và hoàn tất đã nhận vai `MANAGER` được cấp mà chưa hiệu lực (`RequireRolesOrGrants`), nên VD-J7 tới được dịch vụ. `headPeriodsFrom` trả `UPCOMING` đúng tên. Điều kiện dựng: Minh phải được cấp sẵn vai `MANAGER`.
- **J2:** ba `operationId` của mục dẫn đều cho `SPENDING_APPROVER` đọc.
- **K #119, #120:** VD-K1, K1b, K5 bắt đúng lỗi.

## Phần chưa kiểm
- Không chạy test, không đo `mapInvoice`, không dựng DB thử migration, không chạy seed.
- Z-1: chưa kiểm seed ngày 15/01 có đủ kỳ ngân sách của năm trước để nộp hóa đơn tháng 10, 11 hay không. Ca seed mới sẽ lộ ra.
- V-2: chưa truy hết mọi khóa của giao dịch ghi nghỉ việc; phương án không chờ khóa nên không phụ thuộc phần này.
- V-3: số `G4` sau khi đổi suy từ mã.
- Chưa kiểm giá ChatGPT trên trang hãng.
- Chưa đối chiếu lại các test còn thiếu ở L-4 và bảy ý L-5 với mã; dựa vào báo cáo 17.
- Chỉ đọc bốn tệp định nghĩa vai mà brief nêu, chưa đọc các tệp persona gốc và chuẩn tài liệu EGM mà chúng trỏ tới; checklist `egm-style` vì vậy chưa áp đủ. Phần Structural và Style làm theo danh sách lỗi trong brief.
