# Đi qua luồng: hóa đơn từng kỳ và cấu hình kho K2/K4 (04/12/2026)

> **Skill đã đọc/dùng:** `agent-skills:spec-driven-development` (khung hỏi rõ giả định trước khi thiết kế; SPEC tạm hoãn theo lệnh điều phối),
> `agent-skills:planning-and-task-breakdown` (xếp ưu tiên điểm cần chốt; PLAN tạm hoãn),
> `superpowers:verification-before-completion` (mọi câu về code có `file:line` đã đọc; chưa đọc ⟹ ghi **chưa xác minh**).
>
> **Đọc trên:** worktree `coord-1204`, HEAD `77b8efbc2` (= `origin/dev` `154fcff94` + 1 commit tài liệu điều phối). Chỉ đọc, không chạy code/test.
> **Người đọc:** Owner — nắm nghiệp vụ chung, chưa rõ luồng này. Tên route/field chỉ ở cột *Căn cứ*.
> **Nhãn khả năng chạm tới:** **hiện tại** = người dùng làm được ngay qua màn/API trên `dev`; **dữ liệu cũ** = chỉ dữ liệu tạo trước đây mới gặp;
> **lý thuyết** = đúng theo code nhưng cần dữ liệu/ca chưa có trong hệ thống hay seed. Mức: **C** Critical / **I** Important / **M** Minor.
>
> Lệnh điều phối 04/12: **chưa viết SPEC/PLAN**; mục 3 chỉ nêu câu hỏi nghiệp vụ của *tác vụ IT mỗi kỳ*.

---

## 1. Bức tranh một trang

```mermaid
flowchart LR
  subgraph CFG["① Cấu hình kho (IT Admin)"]
    W["Workspace thuộc hãng"] --> S["Thuê bao K2<br/>1..n dòng, giá seat-tháng,<br/>chu kỳ trả, kỳ cam kết,<br/>người phụ trách"]
    S --> L["Sổ số seat theo dòng"]
    K4["Lô khóa K4<br/>mua một lần, kho hoặc cho Request"]
  end
  S --> P["② Kỳ thanh toán<br/>(hệ thống TÍNH mỗi lần đọc,<br/>không lưu)"]
  P --> F["③ Cờ 'kỳ này chưa có hóa đơn'<br/>sau ngày làm việc thứ 5<br/>+ số đếm trên dashboard IT"]
  F -. "không có thông báo" .-> IT
  IT["④ IT phụ trách thuê bao<br/>tải PDF ⟶ AI điền sẵn ⟶ chọn<br/>thuê bao / dòng / tháng ⟶ nộp"]
  K4 --> IT
  IT --> FIN["⑤ Finance đối chiếu<br/>mã OTP email ⟶ ký xác nhận<br/>hoặc trả lại"]
  IT -- "nộp (chưa cần ký)" --> F
  FIN -- "trả lại ⟶ cờ hiện lại" --> F
  FIN --> ACT["⑥ Thực chi<br/>K2: vào dòng kho (không trừ ngân sách phòng)<br/>K4: phân bổ chi phí lô<br/>phòng chịu seat-tháng riêng"]
```

**Ba điều Owner cần nắm trước:**

1. **Kỳ thanh toán không phải một bản ghi.** Hệ thống *tính* các ngày thanh toán từ ngày gia hạn và chu kỳ của thuê bao mỗi khi ai đó mở danh sách; không có bảng "kỳ". Cờ cũng *tính*, không lưu — tắt ngay khi có hóa đơn nộp. (*Căn cứ:* `purchase-invoice-missing-periods-query.service.ts:32-37`, `:92-120`.)
2. **Hôm nay chỉ có cờ, không có thông báo và không có tác vụ** cho kỳ thiếu hóa đơn — trái với sơ đồ `SBF-19` ("cờ … *và nhắc IT nộp*") và `QĐ-114am` (thông báo mỗi kỳ cho `K1`). Chỉ *lần mua thêm seat* mới có nhắc quá hạn.
3. **Hóa đơn thuê bao K2 không trừ ngân sách phòng.** Phòng chịu tiền qua *seat-tháng* (tính từ người giữ seat, độc lập với hóa đơn); hóa đơn K2 chỉ là bằng chứng tiền đã ra của kho.

---

## 2. Từng khúc

### Khúc A — Cấu hình thuê bao K2

#### (a) Hôm nay hệ thống làm gì

| Bước | Ai | Làm gì / dữ liệu | Trạng thái sau | Căn cứ |
| --- | --- | --- | --- | --- |
| Khai hồ sơ workspace của gói | IT Admin | Workspace gắn **một hãng**; tài khoản chủ là email công ty; ≥ 2 IT Admin quản trị | — | `prisma/models/catalog.prisma:643` (`Workspace.vendorId`); seed `catalog.steps.ts:184-247` |
| Tạo thuê bao | IT Admin (người tạo = người phụ trách) | Gói, số seat hoặc nhiều **dòng** (mỗi dòng một gói, giá **seat-tháng**, tối thiểu), chu kỳ trả (`MONTHLY`/`QUARTERLY`/`ANNUAL`/`OTHER`), kỳ cam kết (1 hoặc 12 tháng), ngày bắt đầu/kết thúc/gia hạn, tự gia hạn, cờ *hãng xuất hóa đơn sau* | Nháp ⟶ hoàn tất ⟶ `ACTIVE` | `subscriptions.controller.ts:217-218`, `:298-299`; `catalog.prisma:360-406`, `:696` (dòng, duy nhất (thuê bao, gói)) |
| Sửa thuê bao đang chạy | IT Admin | Đổi được chu kỳ, ngày, giá (trừ khi có dòng), số seat (cần phiên bản) | Giữ `ACTIVE` | `subscriptions.controller.ts:274-296`; `subscription-change.service.ts:83-180` |
| Đổi người phụ trách | **Chỉ Super Admin** | Một thao tác | Việc đang chờ chuyển người mới | `QĐ-118f`; `subscriptions.controller.ts:280` (mô tả route) |
| Sổ số seat | Hệ thống/IT | Mỗi thay đổi seat theo dòng ghi một dòng sổ; mua thêm seat giữa kỳ là *lần mua seat* có hạn hóa đơn riêng | — | `subscription-lines.controller.ts:76-164`; `seat-ledger.policy.ts:10-63` |

**(b) Ví dụ trong seed `shared-demo-v5`.** 10 thuê bao, **tất cả trả tháng**, cam kết 1 tháng, tự gia hạn, **một dòng**, ngày gia hạn = ngày seed + 20 (Zoom + 5), ngày bắt đầu 01/01 (*căn cứ* `catalog.ts:78-97`, `catalog-kit.ts:23-39`, `catalog.steps.ts:310-375`):
M365 Business Standard 320.000đ/seat-tháng — NV-ITA1 (Quân); Figma Professional 375.000đ — NV-ITA2 (Rạng), *tính theo thành viên*, **hãng xuất hóa đơn sau**; ChatGPT Team 625.000đ — NV-ITA1; Google Workspace — NV-ITA3 (Tú, **đang nghỉ việc**). Seed v5 **không có** thuê bao năm, quý, nhiều dòng, hay lần mua seat.

**(c) Chỗ hở.** Không thấy lỗi trong khúc cấu hình. Hai điểm ảnh hưởng các khúc sau: cờ *hãng xuất hóa đơn sau* chỉ dùng cho lần mua seat, **không** dùng cho kỳ (xem F-7); chu kỳ `OTHER` không bao giờ sinh kỳ (F-15).

**(d) Cần Owner kiểm:** không có điểm riêng.

### Khúc B — Lô khóa K4

**(a)** IT Admin tạo lô (gói `K4`, số khóa, giá một khóa, mục đích *kho* hoặc *cho Request*, workspace, hợp đồng tùy chọn); người tạo phụ trách lô; chỉ Super Admin đổi người phụ trách. Lô **mua một lần, không có kỳ**. Mỗi lô nhận **tối đa một hóa đơn còn hiệu lực**.
*Căn cứ:* `licensing/license-lot/license-lot-create.controller.ts:99-105`; `catalog/license-lot/license-lot-create.service.ts:20-26`; `license-lots.controller.ts:143-144`; `catalog.prisma:795-813`; chặn hóa đơn thứ hai `purchase-invoice-pool-expectation.service.ts:352`, chỉ mục duy nhất `purchase_invoices_license_lot_open_key` (migration, dòng 106).

**(b) Ví dụ seed:** lô `m365-office-stock` 8 khóa × 3.500.000đ, kho, NV-ITA1, mua 40 ngày trước — **không có hóa đơn**; lô `m365-visio-stock` 3 khóa × 2.900.000đ — hóa đơn `W8-INV-03` đã ký (*căn cứ* `catalog.ts:101-120`, `documents.ts:64-70`).

**(c) Chỗ hở.**

- **F-9 (I, hiện tại):** lô K4 chưa có hóa đơn **không có cờ, không có nhắc** — danh sách kỳ thiếu hóa đơn chỉ gồm Request `K1` và thuê bao (`purchase-invoice.dto.ts:250` chỉ `REQUEST`/`SUBSCRIPTION`), trong khi `QĐ-103l` yêu cầu IT nộp hóa đơn mọi lần mua `K4` trong 5 ngày làm việc và "quá hạn chỉ nhắc". Đường: tạo lô ⟶ không nộp ⟶ không ai biết. Lô `m365-office-stock` của seed là đúng ca này.

**(d)** → **P-15**.

### Khúc C — Kỳ thanh toán sinh ra thế nào

**(a)** Mỗi lần đọc, hệ thống lấy mọi thuê bao **`TERM`, `ACTIVE`, chưa bị kỳ sau nối tiếp**, có ngày bắt đầu và chu kỳ tháng/quý/năm; ngày thanh toán = ngày gia hạn (không có thì ngày kết thúc, rồi ngày bắt đầu) lặp theo chu kỳ, chỉ lấy các ngày **từ ngày hệ thống biết thuê bao** (ngày tạo bản ghi) tới hôm nay; thuê bao không tự gia hạn dừng ở ngày kết thúc. Mỗi kỳ "phủ" 1/3/12 tháng tính từ tháng của ngày thanh toán.
Gói tháng là **một bản ghi sống nhiều tháng** (không tạo bản ghi mới mỗi tháng); gói năm khi gia hạn tạo **bản ghi kỳ mới** nối vào kỳ cũ.

| Căn cứ | |
| --- | --- |
| Bộ lọc | `subscription.repo.ts:60` (`kind TERM, status ACTIVE, renewedBy null`), `:531-551` |
| Ngày "biết thuê bao" = ngày tạo bản ghi | `subscription-period.service.ts:114-129` (`recordedAt: row.createdAt`); `purchase-invoice-missing-periods-query.service.ts:108-110`, `:188-197` |
| Lưới ngày thanh toán | `purchase-invoice-missing-periods.policy.ts:95-118`; `core/fiscal-year.ts:33-40` |
| Gói tháng một bản ghi | `subscription-obligation.policy.ts:142-178` |
| Gói năm tự gia hạn tạo kỳ mới **sau** ngày gia hạn | `renewal-adjustment-alerts.policy.ts:33-34`, `subscription-renewal-sweep.service.ts:216`, `subscription-renewal-lines.policy.ts:270-294` |

**(b) Ví dụ.** Seed chạy sáng 07/12/2026 (thứ Hai). Slack: ngày gia hạn 27/12/2026 (Chủ nhật) ⟹ kỳ thanh toán đầu tiên mà hệ thống thấy là **27/12/2026**, phủ tháng 12/2026. Ngày 26/11 (lưới tháng trước) nằm trước ngày tạo bản ghi nên **không tính**.

**(c) Chỗ hở.**

- **F-10 (I với demo, hiện tại):** vì chỉ tính kỳ từ *ngày tạo bản ghi* và seed tạo thuê bao qua API ngay hôm seed, **sau `seed:reset` không có kỳ thuê bao nào bị cờ** cho tới khoảng 20 ngày + 5 ngày làm việc. Seed không lùi ngày tạo thuê bao (chỉ lùi ngày xếp phòng: `seed-run.ts:282-283`). Ngày demo 07/12, mục "kỳ chưa có hóa đơn" của thuê bao **trống**; tác vụ mới cũng sẽ trống nếu dùng cùng luật.
- **F-5 (I, hiện tại — chỉ thuê bao năm; seed v5 không có):** gói năm gia hạn (IT ghi kết quả **sau** ngày gia hạn, hoặc hệ thống tự gia hạn — luôn chạy **sau** ngày gia hạn) tạo kỳ mới có ngày tạo > ngày bắt đầu ⟹ **khoản thanh toán đầu kỳ (khoản lớn nhất trong năm) không bao giờ bị cờ**; đồng thời kỳ cũ bị loại khỏi danh sách ngay khi có kỳ nối ⟹ tháng còn nợ hóa đơn của kỳ cũ **mất cờ**. Đường: ghi kết quả gia hạn (`subscription-renewals` → `renewal-outcome.service.ts:301-349`) hoặc lượt quét tự gia hạn ⟶ `recordNext` (`subscription-period.service.ts:241-276`).
- **F-4 (I, hiện tại):** quyết định **hủy** thuê bao ở điểm điều chỉnh (`SBF-20`, ghi kết quả *đúng quyết định*) chỉ **đóng các dòng**; bản ghi thuê bao vẫn `ACTIVE` và vẫn *tự gia hạn* ⟹ kỳ và cờ **tiếp tục sinh mỗi tháng/năm sau khi đã hủy**. *Căn cứ* `renewal-outcome.service.ts:169`, `:183-192`; lưới chỉ dừng khi *không tự gia hạn* (`missing-periods.policy.ts:107`). Chưa thấy chỗ nào đổi *tự gia hạn*/ngày kết thúc khi hủy (grep `autoRenew: false` chỉ ra chú thích).
- **F-15 (M, lý thuyết):** chu kỳ `OTHER` không bao giờ có kỳ/cờ (`subscription.repo.ts:536`).

**(d)** → **P-5**, **P-10**.

### Khúc D — Cờ "kỳ này chưa có hóa đơn" và thông báo

**(a)** Kỳ bị cờ khi **qua ngày làm việc thứ 5** (ngày thanh toán là ngày 1 nếu là ngày làm việc — `QĐ-104k`(2)) mà chưa có hóa đơn còn hiệu lực (đã nộp hoặc đã ký; hóa đơn bị trả lại không tính) **nêu một tháng thuộc kỳ**. 5 ngày là **hằng số trong code**. IT thấy các kỳ của thuê bao mình **đang** phụ trách (và Request `K1` của phòng mình); Finance thấy tất cả. Dashboard IT có ô đếm. **Không có thông báo** nào cho kỳ thiếu hóa đơn; danh sách **chỉ có kỳ đã quá hạn**, IT không có danh sách "sắp tới hạn".

*Căn cứ:* `purchase-invoices.controller.ts:259-280`; `missing-periods-query.service.ts:80-90` (phạm vi), `:98-101`, `:116-119`; `missing-periods.policy.ts:14`, `:33-44`, `:121-129`; `purchase-invoice.repo.ts:326-352`; dashboard `it-admin-dashboard.service.ts:104`, `it-admin-dashboard-facts.service.ts:65`; danh sách mã thông báo `notifications.types.ts` (chỉ có `SEAT_PURCHASE_INVOICE_OVERDUE`, `PURCHASE_INVOICE_*` — không có mã cho kỳ).

**(b) Ví dụ.** Slack kỳ 27/12/2026: ngày làm việc 1 = 28/12, … ngày 4 = 31/12; nếu 01/01/2027 là ngày nghỉ trong lịch thì ngày 5 = 04/01/2027 ⟹ cờ hiện từ **05/01/2027** trên danh sách của NV-ITA1 và Finance, nếu chưa có hóa đơn tháng 12/2026. Hóa đơn `W8-INV-07` của Slack (tháng seed) **bị trả lại** nên không tính.

**(c) Chỗ hở.**

- **F-8 (I, hiện tại):** không có nhắc/thông báo nào cho kỳ thiếu hóa đơn — sơ đồ `SBF-19` (dòng 65 của `.md`: "cờ … và nhắc IT nộp") và `QĐ-103l`/`QĐ-103w` ("quá hạn chỉ nhắc"); `QĐ-114am` (một thông báo mỗi kỳ `K1` cho IT phụ trách, "viết trong spec đợt B3") **chưa có code**.
- **F-2 (I, hiện tại khi có lần mua seat; seed v5 chưa có):** hóa đơn **mua thêm seat** (nhãn *Mua thêm seat*) nêu tháng X **tắt cờ kỳ** của tháng X dù hóa đơn kỳ chưa nộp — vì phép đếm tháng đã có hóa đơn không loại hóa đơn lần mua seat (`purchase-invoice.repo.ts:332-341`, không lọc `seatPurchaseId`).
- **F-3 (I, hiện tại với thuê bao nhiều dòng; seed v5 chưa có):** thuê bao nhiều dòng mà hãng tách hóa đơn theo dòng: **một** hóa đơn cho một dòng đã **tắt cờ cả kỳ** (đếm theo thuê bao + tháng, không theo dòng — `purchase-invoice.repo.ts:326-352`).
- **F-7 (I, hiện tại — Figma):** thuê bao *hãng xuất hóa đơn sau* vẫn bị cờ 5 ngày làm việc sau ngày thanh toán (lúc hãng **chưa** phát hành hóa đơn) — cờ kỳ không đọc cờ này (`missing-periods.policy.ts:95-118` không có tham số; chỉ lần mua seat dùng: `seat-ledger.policy.ts:46-63`). Luật cho lần mua seat có ở `QĐ-117m`; **luật cho kỳ chưa có**.
- **F-14 (M, tài liệu):** `QĐ-111x` nói 5 ngày là "quy tắc cố định, không phải tham số" (code theo); `QĐ-115an` (21/11, sau) nói "hạn nộp/xác nhận hóa đơn 5/5 ngày làm việc là **tham số**". Hạn *ký* của Finance đã là tham số (`purchase-invoice-confirm-due.policy.ts:4`), hạn *nộp* của kỳ thì chưa.
- **F-16 (M, hiện tại — Google Workspace):** thuê bao **không có người phụ trách** hoặc người phụ trách đã nghỉ: không IT nào thấy cờ, không ai nộp được (chỉ người phụ trách nộp — `subscription-link.service.ts:139-142`), chỉ Finance thấy, tới khi Super Admin đổi người. Đúng `QĐ-118f`; cần lưu ý cho tác vụ (P-4). Seed: NV-ITA3 đang nghỉ giữ Google Workspace.
- **F-17 (M, hiện tại):** IT chỉ biết kỳ khi đã **quá hạn** — đây chính là chỗ tác vụ mỗi kỳ lấp.

**(d)** → **P-2**, **P-3**, **P-4**, **P-7**, **P-8**, **P-13**, **P-16**.

### Khúc E — IT nộp hóa đơn (AI đọc PDF, chọn thuê bao/dòng/tháng)

#### (a) Hôm nay hệ thống làm gì

| Bước | Ai | Làm gì | Căn cứ |
| --- | --- | --- | --- |
| Tải tệp, AI đọc | IT Admin | AI đọc PDF/ảnh, điền sẵn số hóa đơn, ngày, số lượng, đơn giá, tiền, thuế, **tháng kỳ dịch vụ**; **IT chọn đích** (Request / thuê bao / lô) — AI không chọn thuê bao | `invoice-reading.controller.ts:38-84`; `invoice-reading.dto.ts:14-30` |
| Tháng kỳ khi PDF không ghi | Hệ thống | Lấy **kỳ thiếu hóa đơn sớm nhất** của đích; không có thì tháng của ngày hóa đơn; luôn tô "cần kiểm" | `invoice-prefill.policy.ts:132-162`; quyết định `coordinator/2026-12-03/DECISIONS.md` Q-9 |
| Xem trước | IT Admin | Nhãn, tháng, khớp số lượng/đơn giá, cờ *vượt* — không lưu | `purchase-invoices.controller.ts:177-196` |
| Nộp | **IT phụ trách thuê bao** (thuê bao, lô kho); IT của phòng (Request) | Kiểm: người phụ trách; tháng trong ±12 tháng quanh ngày hóa đơn; ngày hóa đơn không ở tương lai; số hóa đơn trùng (theo hãng) bị chặn; dòng đã có hóa đơn cùng tháng bị chặn; khóa kỳ khi kiểm. Nhà cung cấp **lấy từ gói của thuê bao**, không lấy từ PDF. Báo Finance. | `purchase-invoices.controller.ts:198-217`; `purchase-invoice-submission.service.ts:53-146`; `subscription-link.service.ts:46-110`, `:139-186`; `purchase-invoice-dates.policy.ts:16-37` |
| Nộp lại sau khi bị trả | IT phụ trách **hiện tại** | Hóa đơn mới trỏ về hóa đơn bị trả | `purchase-invoice-submission.service.ts:58-87` |

Trạng thái: *Đã nộp* (`SUBMITTED`) ⟹ cờ kỳ **tắt ngay** (chưa cần Finance ký).

**(b) Ví dụ.** NV-ITA2 tải PDF Figma tháng seed, chọn thuê bao Figma ⟹ `W8-INV-04` *đã nộp*, 8 seat × 375.000đ. Mọi hóa đơn seed đều nêu **tháng seed** (`demo-documents.steps.ts:154-159`).

**(c) Chỗ hở.**

- **F-1 (I, hiện tại):** **hai hóa đơn "cả kỳ"** (không chọn dòng) cho **cùng thuê bao cùng tháng** đều được nhận — kiểm chỉ chặn khi đã có hóa đơn *theo dòng*, bỏ qua trường hợp đã có hóa đơn *cả kỳ* (`subscription-link.service.ts:166-171`; biến `wholePeriodInvoiced` chỉ dùng ở nhánh có chọn dòng `:178`). Trái `SPEC-B3` N7 ("không chọn dòng ⟹ mọi dòng của kỳ … dòng đã nằm trong hóa đơn kỳ còn hiệu lực cùng tháng ⟹ `LINE_ALREADY_INVOICED`", `redesign/w3-2026-11-22/SPEC-B3.md:415-418`). Không có chỉ mục duy nhất (thuê bao, tháng). Hậu quả: tiền kho ghi hai lần nếu Finance ký cả hai. Đường: `POST /purchase-invoices` hai lần, số hóa đơn khác nhau. Ví dụ: NV-ITA2 nộp thêm một hóa đơn Figma cùng tháng với `W8-INV-04`.
- **F-6 (I, hiện tại) — gắn nhầm thuê bao/kỳ không bị chặn hay gắn cờ:**
  (1) hóa đơn thuê bao nêu **tháng bất kỳ** trong ±12 tháng quanh ngày hóa đơn — kể cả trước khi thuê bao bắt đầu hay sau khi kết thúc — và **không bao giờ** mang cờ *ngoài thời hạn* (nhãn thuê bao luôn `outsideTerm: false`: `purchase-invoice-labels.policy.ts:58-63`);
  (2) nộp được vào **bản ghi kỳ cũ đã gia hạn** cho tháng thuộc kỳ mới ⟹ kỳ mới vẫn cờ, kỳ cũ nhận tiền (`subscription-link.service.ts:57-58` chỉ kiểm tồn tại);
  (3) **không đối chiếu nhà cung cấp** trên PDF với hãng của thuê bao — IT chọn nhầm Slack thay Jira (cùng NV-ITA1) thì chỉ còn cờ lệch số lượng/đơn giá.
  `QĐ-103l` yêu cầu gắn cờ khi "kỳ nằm ngoài thời hạn đã duyệt".
- **F-11 (M, lý thuyết — seed không có gói quý):** thuê bao trả quý nhận hai hóa đơn cho hai tháng khác nhau cùng quý (kiểm trùng theo **đúng tháng**, `purchase-invoice.repo.ts:221-247`), dù cờ coi một hóa đơn bất kỳ tháng nào trong quý là đủ.
- **F-12 (M, hiện tại nhưng hiếm):** một hóa đơn trả gộp nhiều tháng của gói tháng chỉ nêu được **một** tháng ⟹ các tháng còn lại vẫn cờ.

**(d)** → **P-12**, **P-13**, **P-14**, **P-17**.

### Khúc F — Finance đối chiếu, mã OTP, ký hoặc trả lại

**(a)** Finance xin mã (gửi email), nhập mã ⟹ ký xác nhận xuất tiền; người ký phải khác người nộp; mã sai đếm lượt rồi khóa; hoặc trả lại kèm lý do ⟹ cờ kỳ **hiện lại**, IT phụ trách được báo. Quá hạn ký có nhắc Finance (tham số).
*Căn cứ:* `purchase-invoice-decisions.controller.ts:58-200`; `purchase-invoice-confirmation.service.ts:61-163`; `confirm-due/purchase-invoice-confirm-due.policy.ts:4`; người được báo `subscription-link.service.ts:124-137`.

**(b) Ví dụ seed.** `W8-INV-01` (M365) và `W8-INV-02` (Jira, EUR) **đã ký**; `W8-INV-04/05/06` (Figma, Adobe, Canva) **chờ ký**; `W8-INV-07` (Slack) **bị trả lại** (`documents.ts:32-120`).

**(c)** Không thấy lỗi mới trong khúc này (nhánh `fix/invoice-r2` sửa OTP — không review ở đây).

### Khúc G — Thực chi và ngân sách

**(a)** Khi Finance ký:

| Loại | Ghi vào đâu | Căn cứ |
| --- | --- | --- |
| Thuê bao K2 | Ghi một *hóa đơn thực chi* gắn **thuê bao** + **tháng kỳ dịch vụ**, **không** trừ khoản cam kết hay ngân sách phòng nào; dòng kho tính *đã có hóa đơn* theo (thuê bao, tháng); với K2 có số kỳ vọng thì ghi chênh lệch kho | `purchase-invoice-confirmation.service.ts:185-237` (`subscriptionId` của hóa đơn thuê bao); `purchase-invoice-recorder.service.ts:134-181`, chú thích `:160-164`; `shared-pool-line.repo.ts:198-209` |
| Phòng chịu tiền K2 | **Seat-tháng**: tháng đã hết tính theo người giữ seat × giá dòng, độc lập hóa đơn | `seat-month.service.ts:21-27` (không có từ "invoice" trong service/policy) |
| Lô K4 | Ghi chi phí thật của lô, chia vào Cost Center/khoản kho | `purchase-invoice-recorder.service.ts:124-132`; `shared-pool-line/license-lot-cost.policy.ts:89` |
| Năm của chi phí | **Năm của tháng kỳ dịch vụ**, không phải ngày hóa đơn (`R-51`) | `purchase-invoice-labels.policy.ts:44-47` |

**(b) Ví dụ — năm chuyển tiếp.** Hóa đơn Slack kỳ 27/12/2026 nộp ngày 04/01/2027 ⟹ nêu tháng 12/2026 (hợp lệ trong ±12 tháng) ⟹ thực chi năm **2026**, tháng 12 của dòng kho; ngân sách phòng 2026 đã chịu seat-tháng tháng 12 riêng.

**(c) Chỗ hở.**

- **F-13 (M, lý thuyết — seed không có gói năm):** hóa đơn gói năm K2 ghi trọn vào **một tháng** (tháng đầu kỳ) của dòng kho và năm của tháng đó; các tháng sau "không có hóa đơn" trên dòng kho. Theo `R-51` là đúng luật; chỉ ảnh hưởng cách đọc dòng kho theo tháng.

**(d)** → **P-18** (sau demo).

### Khúc H — Các ca biên (tóm tắt)

| Ca | Hôm nay | Phát hiện |
| --- | --- | --- |
| Thuê bao hết hạn, không tự gia hạn | Kỳ dừng ở ngày kết thúc; dòng đóng | đúng |
| Thuê bao bị **hủy** theo quyết định điểm điều chỉnh | Dòng đóng, kỳ vẫn sinh | F-4 |
| **Gia hạn gói năm** (ghi trễ hoặc tự gia hạn) | Kỳ mới mất khoản đầu kỳ; kỳ cũ mất cờ | F-5 |
| **Đổi gói #160** | Đổi gói là của **từng người** (thu hồi gói cũ, cấp gói mới); **không đổi gói trên cùng thuê bao** (`PROVISIONING.SWITCH_SAME_SUBSCRIPTION`) ⟹ kỳ của thuê bao không đổi | không thấy lỗi kỳ (`packages/plan-switch-2026-12-03/FE-NOTES.md` §3) |
| Đổi loại seat/đóng một dòng giữa kỳ | Kỳ vẫn theo thuê bao; cờ không xét dòng | F-3 |
| Đổi người phụ trách | Kỳ chuyển sang người mới ngay (đọc theo người phụ trách hiện tại) | đúng `QĐ-118f` |
| Năm chuyển tiếp | Hóa đơn tháng 12 nộp tháng 1 vẫn vào năm cũ | đúng `R-51` |

**Đã loại trừ (kiểm và thấy không lỗi):** gói tháng tự gia hạn **không** tạo bản ghi mới mỗi tháng (điểm điều chỉnh gói tháng luôn ≥ hôm nay nên nhánh "đã qua ngày gia hạn" không chạy — `subscription-obligation.policy.ts:165-178`), nên cờ gói tháng không bị mất như F-5.

---

## 3. Tác vụ IT mỗi kỳ — Owner đã chọn làm trước demo: câu hỏi nghiệp vụ cần chốt

Owner 04/12 (`coordinator/2026-12-04b/DECISIONS.md`): *mỗi kỳ thanh toán của thuê bao sinh một tác vụ có hạn trong hàng việc IT, đóng khi nộp hóa đơn đúng thuê bao; thông báo + cờ hiện có giữ.*
Lưu ý trước: (1) "thông báo hiện có" cho kỳ **không tồn tại** (F-8); (2) `QĐ-111x` đang ghi "**Gói tháng không có tác vụ gia hạn**" — tác vụ nộp hóa đơn là việc khác, nhưng cần một QĐ mới để tài liệu không mâu thuẫn (P-11);
(3) đã có mẫu tác vụ cùng dáng trên `dev`: *tác vụ tồn kho Trống* (mở cho IT phụ trách, hạn 5 ngày làm việc, mở một lần mỗi (đối tượng, tháng), nhắc quá hạn — `stock-idle-task-opening.service.ts:15-108`, migration `20261224000400_budget_lite_stock_idle_tasks`). Chưa thiết kế bảng/route.

| Mã | Câu hỏi | Phương án | Khuyến nghị | Căn cứ luật |
| --- | --- | --- | --- | --- |
| **P-1** | Tác vụ cho **loại nào**? | A. Chỉ thuê bao (K2, chu kỳ tháng/quý/năm). B. A + kỳ Request `K1` trả tháng. C. A + B + một tác vụ cho mỗi lô `K4` chưa có hóa đơn. | **A** cho demo (đúng lời Owner "kỳ thanh toán của thuê bao"); `K1` giữ cờ + làm thông báo `QĐ-114am` riêng; `K4` → P-15. | `QĐ-103l`, `QĐ-111x`, `QĐ-114am` |
| **P-2** | **Sinh lúc nào** và **hạn**? | A. Sinh **đúng ngày thanh toán**, hạn = ngày làm việc thứ 5 (cùng mốc với cờ). B. Sinh trước N ngày (vd. từ điểm điều chỉnh 7 ngày trước), hạn như A. C. Hạn là tham số mới. | **A**: tác vụ quá hạn đúng ngày cờ hiện, không thêm số mới. | `QĐ-103l`/`QĐ-103w` (5 ngày làm việc từ ngày mua), `QĐ-104k`(2), `QĐ-111x`; xung đột tham số → P-16 |
| **P-3** | **Đóng khi nào**? | A. Khi có hóa đơn *đã nộp* (chưa cần ký) gắn đúng thuê bao, tháng thuộc kỳ; bị trả lại ⟹ **mở lại**. B. Chỉ khi Finance **ký**. Và: hóa đơn *mua thêm seat* có đóng không? Thuê bao nhiều dòng: một dòng đủ hay phải đủ mọi dòng còn sống? | **A**, khớp đúng cờ (việc của IT xong khi đã nộp; Finance có nhắc riêng). Hóa đơn mua seat **không** đóng (sửa luôn F-2). Nhiều dòng: đóng khi **mọi dòng còn sống** của kỳ có hóa đơn (sửa luôn F-3) — nếu muốn đơn giản cho demo: một hóa đơn kỳ bất kỳ (seed v5 không có thuê bao nhiều dòng). | `SBF-19`, `QĐ-111x`, `SPEC-B3` N7, N9 |
| **P-4** | **Ai nhận**? | A. IT phụ trách thuê bao **hiện tại** (đổi người ⟹ tác vụ đang mở đi theo). B. Người phụ trách lúc mở tác vụ, giữ nguyên. Khi thuê bao **không có/không dùng được** người phụ trách: (i) tác vụ chờ, báo Super Admin; (ii) giao Super Admin. | **A + (i)**: đúng `QĐ-118f` ("việc đang chờ của thuê bao chuyển sang người mới"; không làm thay tạm). | `QĐ-118a` (theo lời điều phối), `QĐ-118d`, `QĐ-118f` |
| **P-5** | Thuê bao **ngừng/hủy/gia hạn/đổi gói** giữa kỳ? | Kỳ đã tới ngày thanh toán: A. tác vụ vẫn mở (tiền đã ra); B. tự đóng khi thuê bao kết thúc. Kỳ sau ngày kết thúc/hủy: không sinh. Gia hạn gói năm: tác vụ kỳ cũ còn mở vẫn nhận hóa đơn vào kỳ cũ; kỳ mới sinh tác vụ **từ ngày bắt đầu** (không theo ngày ghi). | **A**; sửa F-4 (hủy ⟹ không sinh kỳ sau) và F-5 (kỳ mới tính từ ngày bắt đầu; kỳ cũ giữ phần chưa có hóa đơn) — nếu không, tác vụ sẽ thừa (F-4) hoặc thiếu (F-5) y như cờ. Đổi gói #160 không ảnh hưởng (theo người). | `SBF-20`, `QĐ-16`; F-4, F-5 |
| **P-6** | **Kỳ quá khứ** khi bật lần đầu? | A. Chỉ kỳ có ngày thanh toán từ ngày bật. B. Tạo tác vụ (đã quá hạn) cho mọi kỳ **đang bị cờ** lúc bật + kỳ mới. C. Lùi N tháng. | **B**: danh sách cờ đã giới hạn (không tính trước ngày biết thuê bao), không làm IT ngập việc, không mất kỳ đang nợ. | — (chưa có luật) |
| **P-7** | **Thông báo** nào? | A. Một thông báo khi mở + một khi quá hạn (như tác vụ tồn kho). B. Chỉ khi quá hạn. C. Không thông báo, chỉ hàng việc. | **A**; đồng thời lấp F-8 (`SBF-19` "nhắc IT nộp"). Thông báo `K1` (`QĐ-114am`) làm riêng hoặc sau demo. | `QĐ-103w`, `QĐ-114am`, `SBF-19` |
| **P-8** | Thuê bao **hãng xuất hóa đơn sau** (Figma)? | A. Hạn = ngày thanh toán **kỳ kế** + 5 ngày làm việc (sau khi kỳ hết). B. Theo `QĐ-117m`: gói tháng ⟹ không tác vụ riêng; gói năm ⟹ 95 ngày. C. Như mọi thuê bao (cờ sớm như hôm nay). | **A** (gói năm: 95 ngày như `QĐ-115p`) — sửa luôn F-7 cho cờ. | `QĐ-117m`, `QĐ-115p` (cho lần mua seat; kỳ chưa có luật) |
| **P-9** | IT **đóng tay không có hóa đơn** (tháng miễn phí, hãng không thu, thuê bao đã hủy ngoài hệ thống)? | A. Không cho (chỉ hóa đơn hoặc thuê bao kết thúc đóng). B. Cho, bắt buộc lý do, ghi Audit Trail. | **A** cho demo (trường tối thiểu); B sau demo nếu GVHD hỏi ca miễn phí. | — |
| **P-10** | **Dữ liệu demo**: sau `seed:reset` không có kỳ nào tới hạn (F-10). | A. Seed lùi *ngày tạo* + ngày gia hạn của 3–4 thuê bao (theo tiền lệ lùi ngày xếp phòng `backdatePlacement`) để có tác vụ **mở trong hạn / quá hạn / đã đóng bằng hóa đơn / mở lại do bị trả**, mỗi trạng thái 2–3. B. Đổi luật "chỉ tính từ ngày biết thuê bao" thành "từ ngày bắt đầu". C. Không có dữ liệu, demo bằng thao tác trực tiếp. | **A** (không đổi luật nghiệp vụ). Chạm seed `catalog.ts`/`catalog.steps.ts` — **chồng** với gói tool-vendor ở `shared-demo-v5/catalog.ts` (Q-3 thêm Claude Team, Q-4 Antigravity) ⟹ cần tách: tool-vendor sửa danh sách ứng dụng/thuê bao, gói này chỉ thêm bước lùi ngày ở file riêng. | quy tắc seed (2–3 bản ghi mỗi trạng thái, ngày tương đối) |
| **P-11** | Ghi **QĐ mới** cho tác vụ (sửa câu "gói tháng không có tác vụ gia hạn" của `QĐ-111x`) và sửa `SBF-19`/`SBF-20`, BRD `FR-5.8`? | A. Ghi ngay cùng gói code. B. Sau demo. | **A** (QĐ mới "tác vụ nộp hóa đơn mỗi kỳ", Owner 04/12, chưa GVHD). | `QĐ-111x` |

---

## 4. Các điểm khác cần Owner chốt (từ phát hiện)

| Mã | Câu hỏi | Phương án | Khuyến nghị |
| --- | --- | --- | --- |
| **P-12** | F-1: hai hóa đơn cả kỳ cùng tháng | A. Chặn (`LINE_ALREADY_INVOICED`) như `SPEC-B3` N7. B. Cho, gắn cờ cho Finance. | **A** — sửa nhỏ, đúng SPEC đã chốt; hóa đơn thứ hai thật sự hợp lệ thì IT nộp theo dòng. |
| **P-13** | F-2, F-3: hóa đơn mua seat / theo dòng tắt cờ kỳ | Gộp vào P-3. | Như P-3. |
| **P-14** | F-6: tháng ngoài kỳ, kỳ cũ đã gia hạn, sai nhà cung cấp | A. **Cờ** *ngoài thời hạn* (không chặn) khi tháng không thuộc kỳ của bản ghi được chọn; cảnh báo khi tên hãng AI đọc khác hãng của thuê bao. B. Chặn. C. Giữ. | **A** — khớp `QĐ-103l` và nguyên tắc "cờ không chặn" của `PI-1`. |
| **P-15** | F-9: lô K4 chưa có hóa đơn | A. Đưa lô quá 5 ngày làm việc từ ngày mua chưa có hóa đơn vào danh sách cờ (không tác vụ). B. Tác vụ một lần cho lô. C. Giữ. | **A** sau demo (lô không có kỳ; luật `QĐ-103l` đã có). Nếu muốn trong demo: lô `m365-office-stock` sẽ hiện ngay. |
| **P-16** | F-14: 5 ngày hằng số hay tham số | A. Giữ hằng số (`QĐ-111x`). B. Theo `QĐ-115an` thành tham số. | **A** cho demo; ghi rõ trong QĐ mới (P-11) để hết mâu thuẫn. |
| **P-17** | F-11, F-12: hóa đơn gói quý / hóa đơn trả gộp nhiều tháng | A. Kiểm trùng theo **cả kỳ** (mọi tháng phủ); cho hóa đơn nêu "từ tháng – tới tháng". B. Giữ. | Sau demo, A phần kiểm trùng (nhỏ); phần "nhiều tháng" chỉ khi có hãng thật cần. |
| **P-18** | F-13: hóa đơn gói năm K2 trên dòng kho theo tháng | A. Giữ theo `R-51`. B. Chia đều 12 tháng khi hiển thị. | **A** (đúng luật; seed không có gói năm). |

---

## 5. Bảng tổng P-n theo ưu tiên

| Ưu tiên | Mã | Một dòng | Gắn phát hiện | Khi nào |
| --- | --- | --- | --- | --- |
| 1 | **P-10** | Dữ liệu demo: không lùi ngày thì cờ/tác vụ trống ngày 07/12 | F-10 (I, hiện tại) | trước demo |
| 2 | **P-3** | Tác vụ đóng khi *đã nộp*, mở lại khi bị trả; hóa đơn mua seat không đóng; nhiều dòng | F-2, F-3 (I) | trước demo |
| 3 | **P-5** | Hủy / gia hạn gói năm giữa kỳ (sửa F-4, F-5 để tác vụ không thừa/thiếu) | F-4, F-5 (I, hiện tại) | trước demo (F-4); F-5 có thể sau (seed không có gói năm) |
| 4 | **P-1** | Phạm vi: chỉ thuê bao; K1, K4 để riêng | F-9 | trước demo |
| 5 | **P-2** | Sinh ngày thanh toán, hạn ngày làm việc thứ 5 | F-17 | trước demo |
| 6 | **P-4** | Người nhận = IT phụ trách hiện tại; không có người ⟹ chờ + báo Super Admin | F-16 | trước demo |
| 7 | **P-7** | Thông báo mở + quá hạn | F-8 (I) | trước demo |
| 8 | **P-12** | Chặn hai hóa đơn cả kỳ cùng tháng | F-1 (I, hiện tại) | trước demo (nhỏ) |
| 9 | **P-14** | Cờ tháng ngoài kỳ / kỳ cũ / sai hãng | F-6 (I, hiện tại) | trước demo phần cờ tháng; phần hãng sau |
| 10 | **P-6** | Kỳ quá khứ khi bật: tạo cho các kỳ đang bị cờ | — | trước demo |
| 11 | **P-8** | Hãng xuất hóa đơn sau (Figma) | F-7 (I, hiện tại) | trước demo nếu seed có tác vụ Figma |
| 12 | **P-11** | QĐ mới + sửa `SBF-19`/`SBF-20`/BRD | — | cùng gói |
| 13 | **P-9** | Không cho đóng tay | — | trước demo (chọn A thì không phải làm gì) |
| 14 | **P-15** | Lô K4 chưa có hóa đơn vào danh sách cờ | F-9 (I, hiện tại) | sau demo |
| 15 | **P-16** | 5 ngày: hằng số | F-14 (M) | ghi trong QĐ |
| 16 | **P-17** | Gói quý, hóa đơn nhiều tháng | F-11, F-12 (M) | sau demo |
| 17 | **P-18** | Hóa đơn gói năm trên dòng kho | F-13 (M) | giữ |

**Đếm phát hiện:** C 0 · I 10 (F-1 → F-10) · M 7 (F-11 → F-17).

## 6. Chồng file với gói tool-vendor (để biết trước khi map/sửa)

- Sửa F-4, F-5 nằm trong `src/modules/licensing/subscription-renewal/*` và cách tính kỳ ở `catalog/subscription/*` — **`licensing` là vùng của tool-vendor** (RE_EXECUTION, thu hồi MF-5); hai gói đụng thư mục khác nhau (`subscription-renewal/` vs `provisioning/`, `revocation*`), cần thống nhất trước nếu chạm `licensing.module.ts`.
- Lượt quét giờ của thuê bao (`subscription-renewal-sweep.service.ts`) là chỗ tự nhiên để mở/nhắc tác vụ — cũng trong `licensing`.
- Seed: `shared-demo-v5/catalog.ts` bị tool-vendor sửa (Q-3, Q-4) ⟹ dữ liệu tác vụ nên đặt ở bước/file riêng.
- Phần còn lại (`requests/purchase-invoice/*`, `dashboards/it-admin/*`, `notifications/*`) không thấy trong danh sách của tool-vendor.

## 7. Chưa xác minh

- Seed `shared-demo-v5/{seats,usage}.ts` có tạo lần mua seat hay dòng thứ hai không (chỉ grep `lines:`/`seatPurchase` ở `catalog.ts`, không thấy; `seats.ts` là file tool-vendor, chưa đọc).
- Ngày nghỉ 01/01/2027 trong lịch tham số của seed (ví dụ khúc D giả định là ngày nghỉ).
- F-4: chưa đọc hết `repo.recordOutcome` của ca gia hạn để chắc không có chỗ nào khác đặt ngày kết thúc/tắt tự gia hạn khi hủy (grep không thấy).
- F-5: chưa chạy thử; suy từ `subscription-renewal-lines.policy.ts:270-276` (kỳ mới bắt đầu = ngày gia hạn) + lượt tự gia hạn chỉ chạy khi `adjustment.end < hôm nay` + `firstGridOffsetFrom` lấy ngày lưới ≥ ngày tạo.
- Màn FE hiện cờ ở đâu ngoài danh sách và dashboard (FE không thuộc repo này).
- Sơ đồ `SBF-20` (`.drawio`) chưa mở; chỉ grep bản `.md`. `QĐ-115*`, `QĐ-116*`, `QĐ-117*` chỉ đọc các mục liên quan (`QĐ-115an`, `QĐ-117m`), chưa rà hết.
- Không chạy test, không gọi API thật; mọi kết luận từ đọc code.
