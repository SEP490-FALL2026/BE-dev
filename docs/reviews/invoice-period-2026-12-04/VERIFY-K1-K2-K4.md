# Verify K1 · K4 · K2 (hóa đơn lần mua seat) · luồng tiền Request cấp từ kho — 04/12/2026

> Reviewer độc lập (Opus), chỉ đọc. Code đọc theo `origin/main` = `86d075778` (production) bằng `git show`/`git grep`; luật đọc ở Docs `Requiments/BRD…md`, `Decisions/project-decisions.md`, `Diagrams/supporting-business-flows/SBF-19*.md`, `SBF-20*.md`. Không sửa code, không chạy test, không commit.

**Skill đã đọc và dùng**

| Skill | Dùng để |
| --- | --- |
| `agent-skills:code-review-and-quality` | Quy trình review, gắn mức Critical/Important/Minor cho từng phát hiện |
| `agent-skills:source-driven-development` | Dữ kiện hãng/thị trường chỉ lấy từ trang chính thức, ghi URL và trích nguyên văn; không có nguồn thì ghi "chưa tìm được nguồn" |
| `superpowers:verification-before-completion` | Mỗi khẳng định về code có `file:line` đã đọc; điều chưa đọc thì ghi rõ "chưa xác minh" |

Nhãn reachability: **hiện tại** = production chạm được qua API hôm nay · **chỉ dữ liệu cũ** · **lý thuyết** = code có lỗ nhưng seed/cấu hình hiện tại không đi tới.

---

## A. K1 (gói cá nhân): đề xuất "đăng ký năm nhưng công ty trả theo tháng"

### A.1 Thực tế hãng

| Hãng / gói | Có gói năm? | Năm rẻ hơn | Hủy giữa kỳ | Có "cam kết năm, trả theo tháng"? | Nguồn (trích nguyên văn) |
| --- | --- | --- | --- | --- | --- |
| ChatGPT Plus (OpenAI) | **Không** | — | Dùng tới hết kỳ, không tự hoàn | Không | <https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus>: "$20/month (billed monthly)" · "we do not support annual billing or the option to pay for multiple months in advance for ChatGPT Plus subscriptions." · <https://help.openai.com/en/articles/7232927-how-do-i-cancel-my-chatgpt-plus-subscription>: "paid features remain available until the end of the current billing period." · "Canceling stops future renewals. It does not automatically refund previous charges." |
| ChatGPT Pro | Chưa tìm được nguồn về gói năm (bài hủy ở trên áp cho "personal ChatGPT subscriptions") | — | như trên | — | chưa tìm được nguồn riêng cho Pro |
| Claude Pro (Anthropic) | **Có**, trả trước cả năm | $200/năm so với $240 (12 × $20): rẻ khoảng 16,7 % | Chưa đọc trang hủy của Pro | Không thấy | <https://claude.com/pricing>: "Per month with annual subscription discount ($200 billed up front)" ($17) · "$20 if billed monthly." · <https://support.claude.com/en/articles/8325606-what-is-the-pro-plan>: "Annual subscriptions are billed once yearly at a discounted rate." |
| GitHub Copilot Pro | Có chu kỳ năm (đổi được tháng/năm) | Giá năm **chưa xác minh** (trang chỉ hiện "$10 USD" một tháng) | "The cancellation will take effect at the end of your current billing cycle." Không có hoàn tiền khi tự hủy | Không thấy | <https://docs.github.com/en/copilot/concepts/billing/billing-for-individuals>. Câu "You can change to a monthly or yearly billing cycle at any time…" chỉ thấy trong kết quả tìm kiếm của <https://docs.github.com/en/copilot/how-tos/manage-your-account/view-and-change-your-copilot-plan>, chưa mở trang |
| Figma Professional | Có | Research 25/11 ghi $16 năm và $20 tháng nhưng **chưa xác định** mức nào (Docs `Research-AI/vendors/doi-chieu-mo-hinh-kho-voi-hang-2026-11-25.md` dòng 111) | Không hoàn tiền | Không thấy | <https://www.figma.com/pricing-faq/>: "Payments for Figma subscriptions are non-refundable." |
| Adobe Creative Cloud (cá nhân) | Có ba kiểu: tháng, năm trả trước, **năm trả theo tháng** | chưa lấy được bảng giá (helpx trả 403) | Năm trả theo tháng: hủy sau 14 ngày thì **phạt 50 % phần nghĩa vụ còn lại**; năm trả trước: không hoàn sau 14 ngày; tháng: không hoàn, dùng tới hết tháng | **Có**, nhưng vẫn là cam kết năm | <https://www.adobe.com/legal/subscription-terms.html>: "Should you cancel after 14 days, you'll be charged a lump sum amount of 50% of your remaining contract obligation" (annual, billed monthly) · "Should you cancel after 14 days, your payment is non-refundable" (annual, prepaid) · "your payment is non-refundable, and your service will continue until the end of that month's billing period." (month to month) |
| Microsoft 365 (gói doanh nghiệp, đối chiếu) | Có năm trả trước và năm trả theo tháng | Năm trả theo tháng đắt hơn năm trả trước 5 % từ 04/2025 | Năm trả theo tháng: hủy thì **vẫn bị thu các tháng còn lại** | **Có**, nhưng vẫn là cam kết năm | Trích lại từ research 25/11 (chưa mở lại hôm nay): <https://learn.microsoft.com/en-us/microsoft-365/commerce/subscriptions/cancel-your-subscription> "If you have an annual subscription and are paying monthly, you're charged each month for the remainder of your subscription term." · <https://techcommunity.microsoft.com/t5/microsoft-365-blog/flexible-billing-for-microsoft-365-copilot-pricing-updates-for-annual/ba-p/4288536> "a 5%* price update to the monthly billing plans for annual subscriptions" |
| Microsoft 365 Personal | Có tháng/năm | chưa lấy giá | Hoàn lần thu gần nhất nếu hủy trong 30 ngày (một lần) | — | Chỉ thấy qua kết quả tìm kiếm, **chưa mở trang**: <https://support.microsoft.com/en-US/accounts-billing/subscriptions/microsoft-subscription-refund-policy> ("entitled to a refund of your most recent recurring billing charge if you cancel your subscription within 30 days after payment") |
| JetBrains (cá nhân) | Có tháng/năm | chưa lấy giá | Xin hoàn trong 30 ngày (năm), 7 ngày (tháng), tùy JetBrains duyệt | — | Chỉ thấy qua kết quả tìm kiếm, **chưa mở trang**: <https://sales.jetbrains.com/hc/en-gb/articles/115000913704> |
| Canva Pro | Có tháng/năm | chưa lấy giá | Dùng tới hết kỳ; hoàn tiền "thường không" | — | Chỉ thấy qua kết quả tìm kiếm, **chưa mở trang**: <https://www.canva.com/en/help/subscription-refunds/> |

**Kết luận A.1.** Đề xuất "đăng ký gói năm nhưng công ty trả theo tháng" **không làm được ở hầu hết gói cá nhân**:

- ChatGPT Plus không có gói năm. Claude Pro chỉ có năm trả trước. Copilot và Figma chỉ có chọn chu kỳ tháng hoặc năm.
- Ở hai hãng có "năm, trả theo tháng" (Adobe, Microsoft), kiểu này **vẫn là cam kết năm**. Thu hồi giữa kỳ thì Adobe phạt 50 % phần còn lại, còn Microsoft vẫn thu các tháng còn lại. Kiểu này **không tránh được** khoản mất khi thu hồi, là đúng điều Owner lo.
- Cách duy nhất để thu hồi mà không mất tiền là **đăng ký gói tháng** (giá tháng, hủy gia hạn bất cứ lúc nào).

Vậy đề xuất này, xét theo tác dụng thật, là "**K1 chỉ còn gói tháng**".

**Điểm hòa vốn (ví dụ Claude Pro):** gói năm $200 tương đương 10 tháng của gói tháng ($20). Dùng từ 10 tháng trở lên thì gói năm rẻ hơn kể cả khi bị thu hồi. Thu hồi trước tháng thứ 10 thì gói tháng rẻ hơn. Rủi ro của gói năm vì vậy chỉ bằng phần chênh dưới 10 tháng, không phải "mất cả năm".

### A.2 Các hệ thống SaaS management xử lý license cá nhân / chi bằng thẻ nhân viên thế nào

- **Zylo**: khuyến nghị gom về hợp đồng tổ chức và hạn chế cho nhân viên tự chi. <https://zylo.com/blog/fewer-employees-expense-software-saas-management>: "find applications for which an enterprise agreement already exists." · "By consolidating these purchases under the existing contract, you can leverage volume discounts" · "Companies significantly reduce rogue spending by setting clear boundaries around what can and cannot be expensed." Bài này **không** nói tới theo dõi hóa đơn từng kỳ hay nhắc nộp hóa đơn.
- **Torii, Zluri**: phát hiện chi tiêu cá nhân **bằng cách kéo dữ liệu từ hệ thống chi phí/thẻ** (Expensify, Ramp, Navan, Coupa…) rồi khớp với ứng dụng; không có tác vụ nhắc nộp biên lai. Phần này chỉ thấy qua kết quả tìm kiếm: <https://support.toriihq.com/hc/en-us/articles/27029413893275> trả 403; <https://www.zluri.com/blog/how-zluri-helps-with-saas-spend-management> chưa mở. Coi là **chưa xác minh nguyên văn**.
- **Productiv, Vendr, Snow/Flexera, ServiceNow SAM**: **chưa tìm được nguồn** về tác vụ nhắc nộp hóa đơn từng kỳ cho license cá nhân.
- **Nhận xét:** các hệ thống này coi license cá nhân là **chi tiêu cần gom lại** (đề xuất chuyển sang gói tổ chức), không coi là một luồng có tác vụ nộp hóa đơn từng kỳ. Hướng `QĐ-103d` của mình (ba người cùng dùng K1 thì gợi ý K2) khớp với hướng đó. Trong code, gợi ý này có ở `catalog/catalog-entry/application-view.service.ts:35-41`.

### A.3 Code và luật hiện tại

| Điểm | Luật | Code `origin/main` |
| --- | --- | --- |
| Thời gian dùng | `QĐ-111i`, `QĐ-115m`: K1 tháng 1–9 tháng; K1 năm cố định 12 tháng | `core/term-limit.ts:38-42` (`K1_TERM_LIMIT_MONTHS = 9`, `K1_ANNUAL_COMMITMENT_MONTHS = 12`), `:59-64` `termRuleOf`, `:127-139` `checkK1AnnualTerm` (`K1_ANNUAL_TERM_FIXED`, `K1_ANNUAL_CONTRACT_TOO_SHORT`). K1 năm hay tháng do gói quyết (`referenceCommitmentMonths` 1 hoặc 12, `term-limit.ts:70-71`; `prisma/models/catalog.prisma:247`) — **khớp** |
| Hợp đồng dưới 12 tháng | `QĐ-116al`: chặn K1 năm | `term-limit.ts:132-135` — **khớp** |
| Số tiền Request / cam kết | `QĐ-104a`, `QĐ-115m`: giá tháng × số tháng; K1 năm = giá tháng × 12 | Cam kết giữ lúc duyệt chi theo snapshot năm (`requests/spend-effects/spend-effects.service.ts:42-93`). Phần tính giá × tháng: chưa đọc từng dòng |
| Hóa đơn K1 năm | `QĐ-116ad`: một hóa đơn, chia đều 12 tháng | `budgets/invoice/invoice-allocation.policy.ts:59-60` `splitK1AnnualInvoice`; `purchase-invoice-recorder.service.ts:58`, `:252-278` — **khớp** |
| Thu hồi K1 | `QĐ-115m`: thu hồi = hủy gia hạn, dùng tới hết kỳ đã trả; K1 năm không giải phóng | `licensing/provisioning/revocation.policy.ts:164-211` (`paidThroughOn`, `UNTIL_PAID_END`); `requests/grant/seat-release.service.ts:71-80` (K1 năm: giải phóng 0 cho các năm ≤ năm của `paidThroughOn`) — **khớp** |
| Cờ *kỳ chưa có hóa đơn* | `QĐ-111x` | `requests/purchase-invoice/purchase-invoice-missing-periods-query.service.ts:122-152` (Request K1 đã cấp xong, còn giữ seat) + `purchase-invoice-missing-periods.policy.ts:75-88` (mỗi tháng tính từ ngày cấp) + hạn 5 ngày làm việc (`:14`, `:33-44`). Chỉ là danh sách đọc (`GET /purchase-invoices/missing-periods`, `purchase-invoices.controller.ts:260-280`) và số đếm trên dashboard IT (`requests/public/requests-dashboard.api.ts:40-42`). IT thấy kỳ của **các phòng mình phụ trách** (`missing-periods-query.service.ts:80-90`) = đúng "IT phụ trách phòng" như Owner muốn |
| Thông báo mỗi kỳ K1 | `QĐ-114am`: "gửi **một thông báo mỗi kỳ** cho IT Admin phụ trách" | **Không có code**: không có mã thông báo nào cho kỳ thiếu hóa đơn (`notifications/public/notifications.types.ts:228-242` chỉ có `PURCHASE_INVOICE_*` và `SEAT_PURCHASE_INVOICE_OVERDUE`). Walkthrough F-8 cũng ghi như vậy |
| Seed | — | Chỉ có **một** gói K1 (`chatgpt-plus`, `referenceCommitmentMonths: 1`, `cli/seed/fixture/shared-demo-v5/catalog.ts:52-61`); **không có gói K1 năm** |

**Phát hiện**

- **A-F1 (Important, hiện tại): thiếu `QĐ-114am`.** Kỳ K1 quá hạn chỉ có cờ trong danh sách; không có thông báo hay tác vụ. Đường: Request K1 tháng cấp xong → quá 5 ngày làm việc sau ngày trả mà chưa có hóa đơn → chỉ hiện ở `GET /purchase-invoices/missing-periods` và số đếm dashboard. Seed có R39/R54 (K1, 3 tháng, đã cấp), nên trong demo chạm được.
- **A-F2 (Minor, lý thuyết): hóa đơn duy nhất của K1 năm không bao giờ bị cờ.** `completedTermGrants` lọc `termMonths: { lte: maxTermMonths }` với `maxTermMonths = K1_TERM_LIMIT_MONTHS = 9` (`purchase-invoice.repo.ts:302`; `missing-periods-query.service.ts:128-132`). Request K1 năm có `termMonths = 12` nên bị loại: không nộp hóa đơn K1 năm thì không ai biết. Hiện là lý thuyết vì seed không có gói K1 năm. Nếu giữ K1 năm thì nên sửa: khoảng 1–2 giờ, kèm test.
- **Đối chiếu với hiểu của Owner:**
  - "Gói năm trả một lần ⟹ không cần tác vụ": đúng với luật (`QĐ-116ad`), nhưng vẫn cần cờ cho **lần nộp hóa đơn đầu** (A-F2).
  - "Nhiều tháng ⟹ mỗi tháng có tác vụ nộp hóa đơn, báo IT phụ trách phòng": hiện mới có cờ đọc. `DECISIONS.md` P-1 đã chọn "K1 giữ cờ" cho demo.

### A.4 Câu hỏi cho Owner (A)

**A-Q1. Có giữ K1 năm không?**

| Phương án | Ưu | Nhược | Khối lượng sửa |
| --- | --- | --- | --- |
| **A1. Chỉ cho K1 tháng** ở cấu hình gói mới (chặn `referenceCommitmentMonths = 12` cho K1 ở `plan.service.ts` `assertReferenceCommitmentMonths`; giữ nguyên code K1 năm, ngủ yên) | Đúng mục tiêu "thu hồi không mất tiền"; làm được ở mọi hãng (ChatGPT Plus vốn chỉ có tháng); seed không phải đổi | Đắt hơn khoảng 15–17 % nếu người dùng thật sự dùng đủ năm (Claude Pro); dùng trên 9 tháng phải gửi Request tiếp tục hoặc chuyển K2 | **S, khoảng 2–3 giờ**: `catalog/plan/plan.service.ts` (chặn), 1–2 spec, mô tả OpenAPI của plan, thêm QĐ mới + BRD `FR-1.3`(7) + `SBF-19` dòng 13 |
| A2. Giữ K1 năm như hiện tại, chỉ cho chọn khi Finance/Owner chấp nhận rủi ro (luật, không code), và sửa A-F2 | Không đổi luồng; rẻ nhất khi dùng đủ năm | Thu hồi sớm thì mất phần đã trả (đã ghi trong `QĐ-116ad`) | **S, khoảng 1–2 giờ** (chỉ A-F2) |
| A3. "K1 năm nhưng trả theo tháng" làm thành mô hình trong hệ thống | — | Không có thật ở đa số hãng (A.1); ở Adobe/Microsoft vẫn mất tiền khi thu hồi; phải đổi cách chia hóa đơn K1 năm, cờ kỳ, thu hồi và thêm chu kỳ trả cho gói K1 (migration) | **L, khoảng 2–3 ngày**: `budgets/invoice/*` (k1Annual), `purchase-invoice-missing-periods*`, `seat-release.*`, `term-limit.ts`, `catalog.prisma` + migration, khoảng 30 file spec có `k1Annual`, seed, BRD/QĐ/SBF-19 |
| (Không khuyến nghị) Gỡ hẳn code K1 năm | Gọn code | 36 file src và 31 file spec chạm `k1Annual`/`K1_ANNUAL`; bảng `invoice_allocations` vẫn phải giữ vì lô K4 cũng dùng (`license-lot-invoice-ledger.service.ts`) | **L, 2–3 ngày**, rủi ro hồi quy trước demo |

**Khuyến nghị: A1** (cộng ghi rõ "≥ 3 người cùng dùng ⟹ K2", vì `QĐ-103d` và gợi ý K2 đã có). Nếu Owner muốn giữ cửa K1 năm thì làm **A2**. **Không làm A3.**

**A-Q2. Nhắc nộp hóa đơn K1 tháng: thông báo hay tác vụ?**

| Phương án | Ưu / nhược | Khối lượng |
| --- | --- | --- |
| B1. Làm đúng `QĐ-114am`: một thông báo mỗi kỳ quá hạn cho IT phụ trách phòng. Job ngày đọc `missing()` phần `REQUEST`, `eventKey` theo Request + tháng | Nhỏ; dùng lại cờ có sẵn | **S–M, khoảng 4–6 giờ**: mã thông báo mới (`notifications.types.ts`, `inbox.policy.ts`, `notification-target.policy.ts`, văn bản VI/EN), job, spec |
| B2. Tác vụ nộp hóa đơn K1 mỗi tháng (như tác vụ kỳ thuê bao của gói invoice-period đang làm) | Đúng lời Owner "mỗi tháng có tác vụ"; nặng hơn, phải chờ hạ tầng tác vụ kỳ của thuê bao | **M, khoảng 1 ngày** sau khi gói thuê bao merge |
| B3. Giữ cờ như hiện tại (P-1) | 0 giờ; vẫn lệch `QĐ-114am` | 0 |

**Khuyến nghị: B1 sau demo** (trước demo giữ B3 như P-1). Nếu chọn A1 thì K1 chỉ còn kỳ tháng, B1 đủ dùng.

---

## B. K4 (lô khóa mua đứt)

### B.1 Code thật so với hiểu của Owner

| Hiểu của Owner | Code `origin/main` | Kết luận |
| --- | --- | --- |
| K4 chỉ quản lý license **vĩnh viễn** | `QĐ-103d`: "`K4` khóa bản quyền **vĩnh viễn**… khóa có kỳ quản lý như thuê bao `K2`"; `QĐ-115q`: thuê bao có kỳ bán theo máy không hỗ trợ. Lô không có kỳ hay ngày gia hạn (BRD `FR-1.3`(8)); Request K4 không hỏi thời gian dùng (`term-limit.ts:59`) | **Đúng** |
| IT phụ trách tạo lô nhiều key và phụ trách lô | `POST /license-lots` (`licensing/license-lot/license-lot-create.controller.ts:103-105`), chỉ cần vai `IT_ADMIN`. Lô **`STOCK`**: **mọi IT Admin** tạo được, không kiểm phòng (`licensing/license-lot/license-lot-create.service.ts:31`). Lô **`REQUEST`**: chỉ IT phụ trách phòng của người thụ hưởng, và tác vụ cấp phải còn mở, đúng gói (`:40-49`). Người tạo trở thành người phụ trách lô (`catalog/license-lot/license-lot-create.service.ts:71`); chỉ Super Admin đổi được (`QĐ-118f`). Lô `REQUEST` chỉ cho gói `ACCOUNT`; lô `STOCK` cho `ACCOUNT` hoặc `DEVICE_KEY`; `DEVICE_BUNDLED` không có lô (`catalog/license-lot/license-lot.policy.ts:19-31`). Key nhập riêng sau khi tạo lô (`licensing/license-key/license-lot-keys.controller.ts`) | **Đúng một phần**: lô kho do *bất kỳ* IT Admin tạo, không phải riêng "IT phụ trách" |
| Request ⟹ IT phụ trách phòng lấy key trống cho dùng | Tác vụ cấp đi qua `ProvisioningTaskFrame.work` → `requireActingItAdmin` theo phòng người thụ hưởng (`provisioning-task-frame.service.ts:63-88`); K4 bắt buộc chọn key (`provisioning.policy.ts:118` `KEY_REQUIRED`); lô do hệ thống chọn (`shared-pool.service.ts:284-285`, `chooseK4AccountLot`) hoặc IT chỉ định, có chặn giữ chỗ cho lô của Request khác (`:301-310`) | **Đúng** |
| Hết key ⟹ IT phụ trách phòng mua thêm và nộp hóa đơn lần đầu | Có cửa "mua khi cấp" `KEY_PURCHASE`, chỉ khi kho hết (`shared-pool.policy.ts:26-39`). Đi kèm, IT **tạo lô `REQUEST` gắn Request** (chỉ IT phụ trách phòng, xem trên), nhập key, rồi cấp (`provisioning-grant-writer.service.ts:258-273`, `:331-353`). Request mang **giá một license** (`QĐ-106d`, `QĐ-115n`), không duyệt lại. Hóa đơn lô `REQUEST` do **IT của phòng của Request** nộp (`requests/purchase-invoice/pool-expectation/purchase-invoice-pool-expectation.service.ts:29-30`). Hóa đơn lô `STOCK` chỉ người phụ trách lô nộp, sai người thì `NOT_RESPONSIBLE` (`:31-32`). Mỗi lô tối đa một hóa đơn (`:352` `LOT_ALREADY_INVOICED`) | **Đúng** (người tạo lô `REQUEST` cũng là người phụ trách lô và người nộp hóa đơn) |
| Chưa có tác vụ/nhắc nộp hóa đơn lần mua đầu của lô | Danh sách kỳ thiếu hóa đơn chỉ có `linkKind: REQUEST | SUBSCRIPTION` (`purchase-invoice.dto.ts:250`). Request K4 không có `termMonths` nên không lọt vào nhánh K1 (`purchase-invoice.repo.ts:302`). Không có mã thông báo cho lô (`notifications.types.ts:228-242`). Lô chưa có hóa đơn chỉ thấy khi mở chi tiết lô (`invoiceActual: null`, `catalog/license-lot/license-lot.mapper.ts:26`) | **Đúng: chưa có**, cho cả lô `STOCK` lẫn lô `REQUEST` |
| Gắn máy | `DEVICE_KEY`: IT kích hoạt lên máy, không Request (`QĐ-115r`); khi máy đang giao, người làm là IT phụ trách phòng của người giữ máy (`devices/activation/activation.service.ts:195-215`; `activation.controller.ts:52`). Nhánh máy nằm kho: **chưa đọc** | Khớp luật |

### B.2 Phát hiện

- **B-F1 (Important, hiện tại) = walkthrough F-9.** Lô K4 chưa nộp hóa đơn thì không có cờ, nhắc hay tác vụ, trái `QĐ-103l` ("nộp… trong 5 ngày làm việc từ ngày mua… quá hạn chỉ nhắc"). Đường: `POST /license-lots` → không `POST /purchase-invoices` gắn lô → không chỗ nào báo.
- **Mức lộ ra trong demo:** thấp.
  - Lô `m365-office-stock` (8 × 3.500.000 đ, `catalog.ts:101-110`) chưa có hóa đơn, nhưng màn hình **không báo lỗi**. Chi phí lô vẫn tính theo giá một license khi chưa có hóa đơn (`budgets/shared-pool-line/license-lot-cost.policy.ts:156-157`).
  - Chỉ lộ nếu người xem hỏi "vì sao lô mua 40 ngày chưa có hóa đơn mà không ai bị nhắc".
  - Seed còn R26 (K4 Visio, `AWAITING_EXECUTION`, "IT mua và nhập khóa khi cấp", `requests-extra.ts:161-170`). Nếu demo làm trọn ca này thì lô `REQUEST` mới cũng sẽ không có nhắc.

### B.3 Câu hỏi cho Owner (B)

| Phương án | Ưu / nhược | Khối lượng |
| --- | --- | --- |
| **C1. Đưa lô chưa có hóa đơn quá 5 ngày làm việc từ `purchasedOn` vào danh sách cờ** (P-15 A): thêm `linkKind: LICENSE_LOT`; phạm vi: lô `STOCK` → người phụ trách lô, lô `REQUEST` → IT phòng của Request | Đúng `QĐ-103l`; đổi enum của DTO là đổi hợp đồng API (FE phải biết) | **S–M, khoảng 3–4 giờ**: `purchase-invoice-missing-periods-query.service.ts`, `purchase-invoice.dto.ts`, `purchase-invoice.mapper.ts`, `purchase-invoice.types.ts`, đọc lô qua `LicenseLotApi`, spec, mô tả OpenAPI |
| C2. C1 cộng một thông báo quá hạn mỗi lô | Có nhắc thật | thêm khoảng 2–3 giờ (mã thông báo + job) |
| C3. Giữ, chỉ thêm hóa đơn cho lô `m365-office-stock` trong seed | Che lỗ trong demo, lỗ vẫn còn | khoảng 0,5 giờ |

**Khuyến nghị: C1 sau demo** (giống P-15). Không cần sửa gấp trước demo vì không có lỗi hiện ra màn hình. Nếu Owner muốn có câu trả lời ngay trong demo thì làm C1 trước demo (3–4 giờ), **không làm C3**. Các ca K4 khác (key có kỳ theo người ⟹ K2; key có kỳ theo máy: không hỗ trợ; bảo trì năm) để sau demo là hợp lý: luật đã ghi giới hạn (`QĐ-115q`).

---

## C. K2: ai nộp hóa đơn của lần mua thêm seat

### C.1 Code thật

1. **Ghi lần mua:** `POST /subscription-lines/:id/purchases` (`licensing/seat-purchase/seat-purchases.controller.ts:24`). Mỗi mục phải do IT phụ trách phòng của người thụ hưởng ghi, sai người thì 403 `SEAT_PURCHASE.NOT_IN_CHARGE` (`seat-purchase-route.service.ts:358-380`). Lối tắt "mua 1 khi cấp" cũng do IT đang cấp ghi (`provisioning-grant-writer.service.ts:337-338`, `:355-369`). Người ghi được lưu là `recordedByEmployeeId = actor` (`catalog/subscription-line/purchase/seat-purchase.service.ts:92`, `:137`).
2. **Nộp hóa đơn có `seatPurchaseId`:** `factsOf` gọi `requireResponsible` **trước** mọi kiểm tra khác, với mọi hóa đơn gắn thuê bao, có hay không `seatPurchaseId` (`requests/purchase-invoice/subscription-link/purchase-invoice-subscription-link.service.ts:45-59`). Ai không phải IT phụ trách thuê bao thì 403 `PURCHASE_INVOICE.NOT_RESPONSIBLE` (`:139-142`). Nộp lại cũng chỉ người phụ trách hiện tại (`:114-121`, `:128-137`). Đây là cài đặt có chủ ý theo handoff 28/11 (`docs/reviews/coordinator-2026-11-28/HANDOFF-CHAT.md:36`: "Mọi hóa đơn gắn thuê bao (kỳ, gia hạn, **mua seat**, chọn dòng) chỉ IT phụ trách thuê bao").
3. **Nhắc quá hạn:** `SubscriptionRenewalSweepService` gọi `SeatPurchaseInvoiceDueService.remindOverdue` (`subscription-renewal-sweep.service.ts:83`). Người nhận là **người ghi lần mua + IT phụ trách thuê bao**; nếu IT phụ trách không dùng được thì Super Admin (`seat-purchase.policy.ts:140-157`; `seat-purchase-invoice-due.service.ts:43-64`). Thông báo dẫn tới `subscriptionGet` (`notification-target.policy.ts:116`).

### C.2 Luật

- BRD `FR-1.12`(8) và `QĐ-115h`: "IT Admin đang cấp ghi lần mua, hệ thống báo IT Admin phụ trách thuê bao; màn mua hiện admin của workspace". Hai chỗ này **không nói** ai nộp hóa đơn lần mua.
- `QĐ-117m`, `QĐ-103w`(4): chỉ nói hạn (5 ngày làm việc từ ngày hiệu lực dòng `TOP_UP`, hoặc theo cờ *Hãng xuất hóa đơn sau*).
- `QĐ-115p`: "Hóa đơn `K2` có ba loại… hóa đơn lần nâng (theo mã lần mua)". Không nói người nộp.
- `QĐ-118d`: "Việc theo thuê bao… (gia hạn, điều chỉnh seat, ghi kết quả gia hạn, **hóa đơn gia hạn**…) thuộc **IT Admin phụ trách thuê bao**". Chỉ nêu đích danh hóa đơn gia hạn; việc gộp hóa đơn lần mua vào đây là diễn giải ngày 28/11.
- `SBF-20` bước 7: "IT Admin nộp hóa đơn `K2` gắn thuê bao — hóa đơn kỳ, **hóa đơn lần nâng**…". Bảng vai của `SBF-20` dòng 21 giao "nộp hóa đơn kỳ" cho IT phụ trách thuê bao.
- `QĐ-118a` (bỏ hàng đợi hai làn) **không** liên quan tới hóa đơn. Prompt dẫn nhầm; QĐ đúng là `QĐ-118d`/`QĐ-118f`.

### C.3 Thực tế hãng

- **Người bấm mua seat ở hãng phải có vai billing.** Microsoft: "you must be a Billing account owner or contributor, or a Billing profile owner or contributor" (MCA) · "you must be at least a Billing Administrator" (MOSA) — <https://learn.microsoft.com/en-us/microsoft-365/commerce/licenses/buy-licenses>.
- **IT phụ trách phòng thường không mua trực tiếp được.** Họ không chắc là admin/billing của workspace; vì thế `QĐ-115h` mới cho "màn mua hiện admin của workspace". Workspace có ít nhất 2 IT Admin là admin hãng (`QĐ-110k`).
- **Hóa đơn lần mua đi theo tài khoản thanh toán của workspace, không theo người bấm mua:**
  - Microsoft: "Licenses added in the middle of your billing period appear on your next invoice. If you pay annually, you're invoiced within a month for these changes." (cùng trang). Hóa đơn nằm ở billing account. Email nào nhận hóa đơn: **chưa tìm được nguồn** (trang invoice-recipients trả 404).
  - Claude Team (research 25/11): "New seats are prorated based on your billing cycle and charged immediately." — <https://support.claude.com/en/articles/12004354-purchase-and-manage-seats-on-team-plans>.
  - Figma Professional tháng (research 25/11): "New seats will be added to your next invoice." — <https://help.figma.com/hc/en-us/articles/360041061034-Manage-billing-on-the-Professional-plan>.
- Tức là có hãng xuất hóa đơn ngay, có hãng gộp vào hóa đơn kỳ sau (đúng chỗ cờ *Hãng xuất hóa đơn sau* xử lý). Trong cả hai trường hợp, chứng từ nằm ở **tài khoản billing của workspace**, nơi IT phụ trách thuê bao (người giữ workspace) truy cập tự nhiên.

### C.4 Phát hiện

- **C-F1 (Important, hiện tại về code; trong demo khó lộ): người được nhắc không nộp được hóa đơn.**
  - Khi người ghi lần mua ≠ IT phụ trách thuê bao, nhắc `SEAT_PURCHASE_INVOICE_OVERDUE` gửi cho người ghi. Người ghi mở hóa đơn thì bị 403 `PURCHASE_INVOICE.NOT_RESPONSIBLE`.
  - Đường: `POST /subscription-lines/:id/purchases` (IT phòng A) → quá hạn → sweep gửi nhắc → IT phòng A gọi `POST /purchase-invoices` với `seatPurchaseId` → 403.
  - Reachability: seed **không có** lần mua seat ("no Request of the dataset buys seats", `cli/seed/fixture/shared-demo-v5/documents.ts:10`). Nhắc chỉ bắn sau hạn 5 ngày làm việc, nên trong demo trực tiếp **không lộ**. Sau demo, khi dùng thật, thì gặp ngay.

### C.5 Câu hỏi cho Owner (C)

| Phương án | Ưu | Nhược | Khối lượng |
| --- | --- | --- | --- |
| **A. Người ghi lần mua nộp hóa đơn lần mua** (đúng ý Owner); hóa đơn kỳ vẫn do IT phụ trách thuê bao nộp | Một người lo trọn lần mua mình ghi | Trái thực tế: người ghi thường không phải người mua ở hãng, cũng không giữ tài khoản billing nhận hóa đơn. Với *Hãng xuất hóa đơn sau* + trả tháng, lần mua nằm trong hóa đơn kỳ, nên vẫn là việc của IT phụ trách thuê bao: luật thành hai người cho cùng một chứng từ. Trái handoff 28/11 | **S, khoảng 3–4 giờ**: `purchase-invoice-subscription-link.service.ts` (`factsOf` nhánh `seatPurchaseId`, `requireToResubmit`, `recipientOf`), cần `recordedByEmployeeId` qua `PurchaseInvoicePoolService.findSeatPurchase`, spec, mô tả OpenAPI, QĐ mới |
| **B. Chỉ IT phụ trách thuê bao nộp; bỏ người ghi khỏi danh sách nhắc** (hoặc đổi thành tin báo, không phải nhắc) | Khớp `QĐ-118d`/`118f` và quyết định 28/11; khớp thực tế (hóa đơn về billing của workspace); sửa nhỏ nhất | Người ghi không còn được nhắc; nếu chính họ cầm biên lai thì phải chuyển cho người phụ trách ngoài hệ thống | **XS–S, khoảng 1–1,5 giờ**: `seat-purchase.policy.ts:140-157` (bỏ `recorder`), `seat-purchase-invoice-due.service.ts:43-64`, spec của hai file, văn bản thông báo nếu nhắc tới người ghi |
| C. Cả hai được nộp (người ghi hoặc IT phụ trách thuê bao), giữ nhắc cả hai | Linh hoạt, ai cầm chứng từ thì nộp | Hai người cùng chịu một việc (đúng kiểu "làm thay" mà `QĐ-118d` đã bỏ); khó quy trách nhiệm khi trễ | **S, khoảng 2–3 giờ** (như A nhưng cho phép thêm, không thay) |

**Khuyến nghị: B** (1–1,5 giờ, có thể làm trước demo vì nhỏ và không đổi API). Lý do: đúng thực tế hãng, đúng luật đã chốt (`QĐ-118d`, `QĐ-118f`, 28/11) và xóa mâu thuẫn C-F1. Nếu Owner vẫn muốn A thì ghi QĐ mới sửa `QĐ-118d` cho riêng hóa đơn lần mua, và quyết thêm: với *Hãng xuất hóa đơn sau* + trả tháng thì không có hóa đơn lần mua riêng.

---

## D. Luồng tiền của Request cấp từ kho, so với BRD `FR-5.8`(1)(2)(5)

| # | BRD | Code `origin/main` | Kết luận |
| --- | --- | --- | --- |
| (1) | Cam kết tạo lúc Người duyệt chi duyệt: phần năm nay; phần năm sau lưu trên Request, tự tạo ngày 01/01 (`FR-5.8`(1), `QĐ-104a`, `QĐ-111k`) | `SpendEffectsService.hold` giữ **một** cam kết cho đúng một năm của snapshot (`requests/spend-effects/spend-effects.service.ts:42-93`); năm nay = 0 thì ghi audit, không giữ (`:64-77`). Phần năm sau qua `holdYearStart` (`requests/year-start-commitments/year-start-commitments-batch.service.ts:142`). Request từ kho vẫn giữ đủ số tiền (không có nhánh riêng cho kho trong `hold`) | **Khớp** |
| (2) | K2 cấp từ seat Trống: cam kết giữ, thành chi phí theo seat-tháng đã gán; ghi *tránh được* một lần; không mua thêm | `releasesAllOnPoolGrant` chỉ áp cho K4, K2 không giải phóng lúc cấp (`requests/grant/pool-grant-release.policy.ts:11-18`); *tránh được* ghi một lần cho K2 = cam kết năm ÷ số seat (`:39-46`; `grant-settlement.service.ts:130-147`); không mua khi kho còn Trống (`shared-pool.policy.ts:34` `PurchaseNotAllowedError`). Chi phí seat-tháng dồn tích: chưa đọc tới chỗ ghi thực chi theo tháng | **Khớp** (riêng phần seat-tháng dồn tích chưa xác minh dòng) |
| (3) | K4 cấp khóa **đã có phòng chịu** ⟹ giải phóng toàn bộ (`QĐ-106d`); license dư của lô chưa phòng nào chịu, cấp lần đầu ⟹ thành chi phí 1 license × giá lô (`QĐ-117n`) | `planLotExcessCharge` (`budgets/shared-pool-line/license-lot-cost.policy.ts:139-154`): khóa của chính lô Request → giữ tới hóa đơn (`OWN_REQUEST`); `keyCostBorneBeforeGrant` → `releaseCommitmentAll: true` (`ALREADY_BORNE`) → `releaseCommitmentOnReclaimedKey` (`grant-settlement.service.ts:184-200`); còn lại → `EXCESS_LICENSE`, giá = giá lô khi chưa có hóa đơn, có hóa đơn thì giá thực/license, phần lệch dồn vào license dư cuối (`:156-170`), thực chi cam kết qua `settleExcessGrantCommitment` (`license-lot-cost.service.ts:53-71`). Đường cũ không có lô: `releasesAllOnPoolGrant` (`pool-grant-release.policy.ts:11-18`) | **Khớp**. Ghi chú: lô `STOCK` chưa có hóa đơn (seed `m365-office-stock`) tính theo giá lô, nên báo cáo không vỡ dù thiếu hóa đơn (liên quan B-F1) |
| (4a) | Thu hồi K2: seat về Trống; tháng sau giải phóng ngay, tháng đang chạy giải phóng phần vượt seat-ngày thực (`QĐ-114w`, `QĐ-116ac`); chi phí seat Trống vào *Chưa phân bổ — kho dùng chung* | Giải phóng theo ngày: tháng kết thúc giữ số ngày đã dùng, phần còn lại của tháng và các tháng sau trả lại; chỉ K1/K2 (`requests/grant/seat-release.policy.ts:14-23`; `seat-release.service.ts:56-85`). Dòng *Chưa phân bổ* có chi phí seat Trống (`budgets/shared-pool-line/shared-pool-line.policy.ts:225-235` `unallocatedMinorOf`, `idleCostMinor`) | **Khớp**. Brief của coordinator ghi "cam kết tháng sau giải phóng"; BRD và code đều giải phóng **cả phần còn lại của tháng đang chạy** theo seat-ngày. Không phải lỗi, chỉ là brief nói gọn |
| (4b) | K1 năm thu hồi không giải phóng (`QĐ-116ad`) | `seat-release.service.ts:71-80` | **Khớp** |
| (4c) | K1 tháng: tính tới hết kỳ đã trả rồi giải phóng phần sau | `k1RevocationOutcome`: `endsOn = paidThroughOn + 1` (`seat-release.policy.ts:116-135`), rồi giải phóng theo ngày như (4a) | **Khớp** |
| (5) | Ai thu hồi: IT phụ trách phòng của người giữ (hoặc người được chỉ định làm thay tạm), cho mọi nguồn | Mọi tác vụ thu hồi, bất kể nguồn, hoàn thành qua `ProvisioningTaskFrame.work` → `requireActingItAdmin(beneficiaryEmployeeId = người giữ)` (`provisioning-task-frame.service.ts:63-88`; `revocation-completion.service.ts:56`, `:131`). Nguồn có trong `RevocationSource` (`prisma/models/licensing.prisma:230-249`): `DEPARTURE`/`ABRUPT_DEPARTURE` (MF-2), `RETURN` (MF-3), `MANAGER_NOT_NEEDED`/`GHOST_SEAT`… (MF-5), `TRANSFER`/`TRANSFER_REVIEW`/`POST_SETUP_REVIEW` (SBF-03a), `TIME_LIMITED_EXPIRY` (hết hạn), `PLAN_SWITCH` | **Khớp** về người hoàn thành tác vụ. Chưa đọc từng đường **mở** tác vụ theo nguồn. Luật đúng là `QĐ-118d` (brief ghi nhầm `QĐ-118a`) |

Không thấy chỗ lệch BRD ở D.

---

## Chưa xác minh

- Giá năm của Copilot Pro, Figma Professional (năm hay tháng), Adobe, Canva, JetBrains, Microsoft 365 Personal. Trang Adobe helpx, Canva và Torii trả 403/404; JetBrains, Canva, Microsoft 365 Personal, Zluri chỉ thấy qua kết quả tìm kiếm.
- Email nhận hóa đơn mặc định của Microsoft và Google (trang invoice-recipients 404).
- Productiv, Vendr, Snow/Flexera, ServiceNow SAM: chưa tìm được nguồn về nhắc nộp hóa đơn cho license cá nhân.
- Code: cách tính số tiền Request K1 (giá × tháng) ở `request-submission`; ghi thực chi seat-tháng K2 dồn tích; đường mở tác vụ thu hồi theo từng nguồn; nhánh kích hoạt `DEVICE_KEY` cho máy nằm kho.
