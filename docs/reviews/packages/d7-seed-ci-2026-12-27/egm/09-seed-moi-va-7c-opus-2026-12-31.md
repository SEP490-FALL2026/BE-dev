# Soát phần mới gói 7A và xác nhận gói 7C

## 1. Model, ngày, SHA, sổ tệp

- **Model:** Claude Opus 5.6 (`claude-opus-5-6`), một lượt, đóng lần lượt ba vai _design_, _codebase details_, _implementation readiness_. **Ngày:** 31/12/2026.
- **SHA:** `origin/int/d6` `53900c9be`, `origin/dev` `c0765cf00`, `origin/int/d6-dev` `f93655835`, tài liệu `docs/d7-seed-plan` `edcf3717f`. FE `b14d852a`, Tool `origin/main` (1.5.18).
- **Đã chạy ở thư mục tạm** (không phải test dự án, đã xóa): hàm `sellerNameMatches`, `readPageOf`, `mapInvoice`, `sellerNameField` trên mọi hóa đơn mẫu có bản đọc; đo bề rộng chữ PDF bằng font thật; tính lại seat-tháng 2025, 2026 bằng một chương trình riêng.
- Hai worktree dùng để chạy hàm: `be-int-d6` (HEAD `7f5ad7db2`, phần `ai-assist` và `cli/seed` không khác `53900c9be`) và `be-ai-90` (hai phần đó giống `dev`).

| Mức | Tệp |
| --- | --- |
| Đọc hết | Brief; 7A `SPEC.md`, `PLAN-SEED.md`, hai `PROMPT-D7-SEED-CHANG`; 7C `SPEC.md`, `PLAN.md`; 7D `PLAN.md`; ba persona. Mã: `devices.ts`, `pdf-builders.ts`, `invoice-reading-kit.ts`, `demo-documents.steps.ts`, `demo-invoice-period.steps.ts`, `collector.steps.ts`, `documents.ts`, `DEMO-DATA-MAP.md`, `seed-notice-upgrade.integration-spec.ts`, `purchase-invoice-seller-name.policy.ts`, `policy-cross-check.service.ts`, `renewal-adjustment-alerts.policy.ts`, `budget-review.policy.ts`, `budget-review-snapshot.service.ts`, `budget-review-figures.service.ts`, `shared-pool-line-alert.service.ts` |
| Đọc một phần | 7D `SPEC.md` (luật S1 → S15, VD từ S5h, MUT; **chưa đọc** VD-S1 → S5g); hai prompt 7C, prompt 7D; `devices.steps.ts`, `catalog.steps.ts`, `renewals.steps.ts`, `seed-rerun.integration-spec.ts`, `seed-v6-queries.ts`, README của bộ dữ liệu, `seed.md`, các tệp gia hạn, hóa đơn, rà soát quý khác; `VIEC-CON-LAI.md`, `PROMPT-B4` |
| Chưa đọc | `PLAN-CI.md`, `PROMPT-D7-CI.md`, các báo cáo `egm/` cũ (chỉ tìm chữ), phần lớn mã Tool và FE |

## 2. Kết luận

| Gói | Kết luận | Critical | Required | Nit |
| --- | --- | --- | --- | --- |
| **7A chặng 1** | **Chưa giao được.** Sửa A-3 → A-6 rồi giao | 0 | 4 | 6 |
| **7A chặng 2** | **Chưa giao được.** `VD-7H12` không thể xanh | 1 | 1 | 0 |
| **7C** | Luật, tên tệp, hàm, dòng còn đúng sau R2. Phải sửa prompt theo cách chia người mới | 0 | 1 | 4 |

## 3. Phát hiện

### A-1. Critical. Rà soát quý 3/2026 không có phòng nào phải giải trình

**Chỗ:** SPEC A3 dòng _Ngân sách_, A15, `VD-7H12`; PLAN Task 10.

**Bằng chứng:**

- Chỉ dòng **không** xanh mới được hỏi: `budget-review-explanation.policy.ts`, `initialExplanationStatus` trả `NOT_REQUIRED` khi `light === 'GREEN'`.
- Dòng không được hỏi mà gửi giải trình thì 422 `BUDGET_REVIEW.EXPLANATION_NOT_REQUIRED` (`budget-review.http-errors.ts:70–73`).
- Ngân sách năm cũ bằng thực chi × 1,15 nên phòng nào cũng xanh. Tôi tính lại ra đúng cả mười số của `VD-7H1`, rồi tính đèn khi đóng quý 3/2026 ngày 08/01/2027:

| Phòng | Thực chi 2026 | Số cơ sở | Dự báo ÷ cơ sở | Nhịp chi tới tháng 9 | Đèn |
| --- | --- | --- | --- | --- | --- |
| ENG | 25.003.355 | 29 triệu | 86,2 % | 85,2 % | xanh |
| ITO | 55.864.785 | 65 triệu | 85,9 % | 84,6 % | xanh |
| FIN | 23.195.000 | 27 triệu | 85,9 % | 85,1 % | xanh |
| DES | 22.151.000 | 26 triệu | 85,2 % | 84,4 % | xanh |
| HCN | 9.643.097 | 12 triệu | 80,4 % | 80,0 % | xanh |

Vàng cần trên 100 % hoặc nhịp trên 110 %; _dùng ít_ cần dưới 70 %.

**Ví dụ:** Finance đóng quý 3, trưởng phòng ENG mở màn thì không có gì để giải trình; gọi API thì 422. Cảnh _đóng quý, giải trình, ký_ không diễn được.

**Chữ thay** (phương án khuyến nghị, xem câu hỏi 2). SPEC A3, dòng _Ngân sách_, thêm sau câu _số cơ sở bằng thực chi × 1,15…_:

> **Ngoại lệ: phòng Kỹ thuật (ENG) năm Y−1** có số cơ sở bằng thực chi ÷ 1,05, làm tròn lên trăm nghìn, dự phòng 10 %. Phòng này vượt số cơ sở nhưng còn trong dự phòng, nên đèn vàng khi đóng quý và trưởng phòng phải giải trình (A15). Nạp 08/01/2027: số cơ sở 23.900.000 đ, dự phòng 2.390.000 đ, còn lại 1.286.645 đ.

PLAN Task 9, bước `history.budgets`, thêm:

> Số cơ sở lấy từ hàm thuần `pastBaseOf(department: string, yearsAgo: 1 | 2, spent: number): number` ở `history.steps.ts`: `ENG` với `yearsAgo = 1` theo ngoại lệ của SPEC A3, còn lại × 1,15. Unit: `('ENG', 1, 25_003_355)` ra 23_900_000; `('ENG', 2, 13_368_047)` ra 16_000_000; `('FIN', 1, 23_195_000)` ra 27_000_000.

### A-2. Required. Số tiền trong `VD-7H12` so sai: dòng biên bản là lũy kế từ đầu năm

**Chỗ:** SPEC `VD-7H12`: _thực chi bằng tổng ba tháng 7, 8, 9/2026_.

**Bằng chứng:** `BudgetReviewFiguresService.linesFor` đọc `spentOf(pairs, tx, from)` với `from` là 01/10, **không** có mốc đầu quý. Mô tả API cũng ghi _through the end of the month closed_ (`budget-review.dto.ts`, trường `spent`). ENG: ba tháng là 6.471.000 đ, còn `spent` trả 18.532.355 đ.

**Chữ thay** cho cả dòng `VD-7H12` (đủ năm cột):

> | VD-7H12 | Nạp có lịch sử ngày 08/01/2027 | Finance `POST /budget-review-periods` `{ year: 2026, month: 9 }`; `NV-ENGH` gửi `PUT …/lines/:costCenterId/explanation`; Finance xin mã rồi ký | Dòng ENG: đèn `YELLOW`, `spent` 18.532.355 đ (lũy kế tháng 1 tới 9, bằng tổng seat-tháng đó trong DB), `spentAfterMonth` 6.471.000 đ, giải trình từ `PENDING` sang `EXPLAINED`; bốn phòng còn lại `GREEN`, `NOT_REQUIRED`; kỳ ở `SIGNED` | integration |

PLAN Task 10 bước 1, thay câu _Đi qua ba route thật; lấy mã ký như `VD-7H11`_:

> Đi qua bốn route: đóng kỳ, giải trình, `POST …/confirmation-challenges`, `POST …/signature`. Thân giải trình: `cause`, `persistence: 'ONGOING'`, `action`, `knownNeedsToYearEnd: { amount: { amount: '0' }, note }`. Số khác 0 thì API đòi tệp `BM-10`. Đọc mã bằng `DemoAccountsApi.readConfirmationCode(challengeId)`. Hạn mã ký quý (`confirmation-code`) tách khỏi hạn ký hóa đơn (`purchase-invoice-signing-code`), nên chạy sau `VD-7H11` vẫn xin được mã.

Thêm đột biến:

> | MUT-7H5 | Số cơ sở ENG năm Y−1 về × 1,15 | VD-7H12 |

### A-3. Required. Hóa đơn Bình Minh chưa nói thuê bao, tháng, số tiền, và phải có bản đọc

**Chỗ:** SPEC A13; PLAN Task 4b bước 4.

**Bằng chứng:**

- Mỗi thuê bao mỗi tháng chỉ một hóa đơn còn hiệu lực, trùng thì `LINE_ALREADY_INVOICED` (`purchase-invoice-subscription-link.service.ts`, `validateLineSelection`). Tháng hiện tại đã có hóa đơn: M365, Figma, Claude, Canva, GitHub.
- Google Workspace trống nhưng bị test khóa: `documents.spec.ts` đòi thuê bao này chỉ có `W9-INV-13`.
- Không có `reading` thì `sellerName` là `null`, không có cờ (`purchase-invoice-submission.service.ts`, `withSellerName`).
- Kỳ vọng sẽ đỏ mà PLAN không kể: `demo-documents.steps.spec.ts` (danh sách 16 số, nhóm `SUBMITTED`, danh sách bản đọc); `seed-rerun` `purchaseInvoices.SUBMITTED: 10`, `invoiceReadingsByFile.COMPLETED: 8`.
- `invoicePdf` không có tham số người bán (`InvoiceSpec`); mã số thuế và địa chỉ đang là của Nova Việt.

Chạy thử bằng hàm thật với Jira 8 ghế: tên `VERIFIED`, không khớp `Atlassian`, mọi ô tiền `VERIFIED`.

**Chữ thay** SPEC A13, câu _Thêm **một** hóa đơn…_:

> Thêm **một** hóa đơn `W9-INV-17`: thuê bao Jira, tháng hiện tại, 8 ghế × 212.000 đ = 1.696.000 đ, đích `SUBMITTED`, `unrelatedSeller: true`, có `reading` `OK` (`VND`, `{today}`, `{month}`, `8`, `212.000`, `1.696.000`). Người bán in _Công ty TNHH Thương mại Bình Minh (giả định, dữ liệu demo)_, mã số thuế `0109998873`, địa chỉ _Số 5, Phố Demo Bình Minh, Long Biên, Hà Nội_. Dùng để diễn cảnh báo khác tên hãng.

PLAN Task 4b, _Tạo ra_, thêm:

> `InvoiceSpec.seller?: { name: string; taxCode: string; address: string }`; không có thì là Nova Việt với tên `demoSellerName(vendorName)`. `readPageOf` nhận `facts.seller: string`, dùng cho dòng người bán và `header.sellerName`.

Bước 4, thêm:

> Kỳ vọng cũ đổi, lý do `SPEC A13`: `demo-documents.steps.spec.ts` (17 hóa đơn, `SUBMITTED` thêm `W9-INV-17`, 11 bản đọc); `seed-rerun` `SUBMITTED` 10 ⟹ 11, `COMPLETED` 8 ⟹ 9; README mục 10.

Mã số thuế trên là số đề xuất; điều phối kiểm không trùng doanh nghiệp thật trước khi dán.

### A-4. Required. Nhánh gốc của 7A trái với quyết định mới

**Chỗ:** PLAN _Ràng buộc chung_, Task 4b bước 2 và 4; hai prompt chặng 1, 2.

**Bằng chứng:**

- 7A tách từ `origin/int/d6-dev`. `PROMPT-B4-GOP-DEV-VAO-D6.md` ghi _Mọi luồng Đợt 7 tách từ bản này_, tức `int/d6` sau khi gộp `dev`.
- `int/d6-dev` không có `sellerNameMatches`, không có route `/purchase-invoices/subscription`. `demo-documents.steps.ts`, `demo-invoice-period.steps.ts` ở hai nhánh **khác nhau**; cả hai là tệp 7A phải sửa. Hai nhánh lệch 623 tệp.

**Ví dụ:** coder sửa `invoiceDocument` trên bản cũ, khi đưa sang `int/d6` phải gộp tay đúng chỗ dựng hóa đơn. `W9-INV-17` lại chỉ có ở `int/d6`, nên chặng 2 tách từ `int/d6-dev` không thấy hóa đơn này.

**Chữ thay** PLAN _Ràng buộc chung_, gạch đầu dòng thứ nhất:

> Nhánh `fix/d7-seed` tách từ `origin/int/d6` **sau khi** `dev` đã gộp vào (việc B4); gộp lại vào `int/d6`. Kiểm trước khi bắt đầu: `git grep -n creditPaper origin/int/d6 -- src` và `git grep -n sellerNameMatches origin/int/d6 -- src` đều có kết quả. Chặng 2 ở nhánh `feat/d7-seed-history`, tách từ `int/d6` sau khi chặng 1 đã gộp.

- Task 4b bước 2: bỏ câu _Nhánh chưa có `sellerNameMatches`…_.
- Bước 4, thay câu đầu: _Hóa đơn Bình Minh và `VD-7A15`, làm liền sau bước 3._
- Prompt chặng 1, ba chỗ: _Chỉ bắt đầu khi điều phối báo `dev` đã gộp vào `int/d6`_; _tách từ `origin/int/d6`_; bỏ câu _Bước 4 của task này chờ điều phối báo_.
- Prompt chặng 2: đổi hai chỗ `int/d6-dev` thành `int/d6`.

### A-5. Required. Cờ `includesToolStatus`: tắt cờ mà không sửa bước thu thập thì lượt nạp hỏng

**Mọi nơi đọc cờ** (`53900c9be`):

| Nơi | Việc |
| --- | --- |
| `credential.repo.ts:371`, `credential-session.service.ts:123` | Ra `toolStatusAcknowledged` của phiên thiết bị |
| `intake-gate.policy.ts:17` | Cờ tắt ⟹ `POST /ai-tool-status-snapshots` bị 403 `DEVICE.TOOL_STATUS_NOT_ACKNOWLEDGED`. Số lượt dùng (`AI_USAGE_BATCH`) **không** bị chặn |
| `notice.policy.ts:14` | Chỉ _tắt sang bật_ mới bắt xác nhận lại; _bật sang tắt_ không ràng buộc |
| Database | `BOOLEAN NOT NULL`; không thấy ràng buộc khóa giá trị `true` |
| FE `monitoring-notice-content.tsx:22` | In _Có thu thập trạng thái đăng nhập và hạn mức công cụ: Có_ |

**Lỗi nếu chỉ đổi cờ:** `collector.steps.ts:88–93` và `185–190` luôn gửi trạng thái; bị 403 thì hai bước `collector.demo-account-history` và `devices.collector` dừng. Ngoài ra `historyComplete` (dòng 209) đòi đủ trạng thái, nên lượt hai không bao giờ là `present`.

**Test khóa giá trị `true`:** `shared-demo-v5-notices.spec.ts:14`; `devices.steps.spec.ts:87, 132` (bản hiện hành). Dòng 155 và `seed-notice-upgrade.integration-spec.ts:20` là bản cũ, **giữ `true`**.

**Chữ thay cho phương án tắt cờ.** SPEC A12, thay câu _Cờ `includesToolStatus` và dữ liệu trạng thái mẫu giữ nguyên…_:

> - `collected`, câu _Bộ thu thập gửi mỗi ngày lúc 17:00 (tối đa 14 ngày gần nhất) và có thể sửa cấu hình…_ thay bằng: _Bộ thu thập gửi khi bạn đồng ý từng lượt; khi bạn bật tự gửi, bộ thu thập gửi mỗi ngày lúc 17:00 (tối đa 14 ngày gần nhất). Bộ thu thập có thể sửa cấu hình của Claude Code và Antigravity để đếm lượt dùng._
> - Bản mới có `includesToolStatus: false`. Các bản cũ trong danh sách nâng cấp giữ `true`.
> - Bộ dữ liệu **không gửi** trạng thái đăng nhập và hạn mức nữa: máy chủ từ chối khi cờ tắt. Số lượt và tổng token theo ngày giữ nguyên. Màn trạng thái công cụ của máy demo sẽ trống, đúng với Tool 1.5.18.

PLAN Task 4b, thêm vào bước 1:

> Đổi cờ thành `false`. `collector.steps.ts`: bỏ hai lời gọi `/ai-tool-status-snapshots`, `statusSnapshotsBody`, `snapshotsComplete`, `StatusRow`, lượt đọc `/devices/:id/tool-status`; `historyComplete` chỉ xét số ngày dùng và `lastAcceptedAt`. `collector-history.policy.ts`: bỏ `historySnapshotsBody`, `QUOTAS`. Spec của hai tệp này và ba chỗ `includesToolStatus: true` của bản hiện hành đổi theo, lý do `SPEC A12`. `seed-notice-upgrade` thêm ca _bản ngay trước_ được nâng cấp. README của bộ dữ liệu, đoạn _Kênh Tool_, bỏ phần trạng thái.

`VD-7A13`, cột _Thì_, thêm: _`includesToolStatus` là `false`; bảng `tool_status_snapshots` không có dòng nào; số dòng dùng theo công cụ không đổi_. MUT-7A8 thêm: _để cờ `true`_ ⟹ VD-7A13; _giữ lời gọi gửi trạng thái_ ⟹ lượt nạp đỏ 403.

Nếu Owner **giữ cờ** thì chỉ dùng gạch đầu dòng thứ nhất. Khi đó FE vẫn in _Có_, trái với đoạn chữ ngay bên trên.

### A-6. Required. `R21` bị 422 khi Người duyệt chi bấm duyệt mà không xác nhận

**Bằng chứng, đi theo mã:**

- `R21`: `NV-ENGH`, gói Claude Team (Premium), nhóm _Trợ lý AI_ (`requests.ts:190`, `catalog.ts`).
- `NV-ENGH` đang giữ ChatGPT Business từ `R55` (`COMPLETED`), cùng nhóm. `R54` (ChatGPT Plus) đang chờ thu hồi.
- `readSimilarPlanIds` so theo `functional_group_id`, không cần cùng ứng dụng. `R21` không phải đổi gói nên `excludeSwitchPlans` không loại gì.
- `findMismatches` khác rỗng ⟹ `PolicyCrossCheckUnconfirmedError` ⟹ 422 `POLICY.CROSS_CHECK_UNCONFIRMED` ở câu `1.7-08`.

Đây là kết luận từ mã, chưa gọi API thật.

**Chữ thay** PLAN Task 4 bước 2, sau _Sửa `R21`, `R25`…_:

> Dòng `R21`: cột ghi chú thao tác là _Trưởng phòng tự gửi, đi thẳng bước duyệt chi. Người duyệt chi phải xác nhận đối chiếu: `NV-ENGH` đang giữ ChatGPT Business, cùng nhóm Trợ lý AI; không xác nhận thì hệ thống báo chưa duyệt được_.

Bước 4, thêm:

> `VD-7A16`: `NV-CEO` duyệt chi `R21` không kèm `confirmations` ⟹ 422 `POLICY.CROSS_CHECK_UNCONFIRMED`, `mismatches[0].questionCode` là `1.7-08`, `heldPlans` có ChatGPT Business; `R21` vẫn `AWAITING_SPEND_DECISION`.

SPEC, bảng ví dụ:

> | VD-7A16 | Seed xong | Người duyệt chi duyệt `R21`, rồi `R22`, không xác nhận đối chiếu | Cả hai 422 `POLICY.CROSS_CHECK_UNCONFIRMED`, không đổi trạng thái | integration |

### Nit của 7A

| Mã | Chỗ, bằng chứng | Chữ thay |
| --- | --- | --- |
| A-7 | Task 4b thiếu tệp: `pdf-builders.spec.ts:19` đòi tên người bán cũ; README của bộ dữ liệu dòng 88 ghi tên cũ | Thêm vào **Tệp**: `pdf-builders.spec.ts`, `demo-documents.steps.spec.ts`, `documents.ts`, `demo-fixture.types.ts`, `shared-demo-v5/README.md` (dòng 88, 212, mục 10) |
| A-8 | _Mọi chỗ in người bán_ đọc được là cả hợp đồng: `contractPdf` in _Nhà cung cấp_ | Thêm: _Hợp đồng giữ nguyên tên hãng ở dòng **Nhà cung cấp**; chỉ hóa đơn đổi_ |
| A-9 | `VD-7A14` chỉ so chữ in. Dấu hiệu mô phỏng ghi riêng tên hãng thì test vẫn xanh | Thêm: _và `header.sellerName` của dấu hiệu mô phỏng bằng đúng chữ in ở dòng **Đơn vị bán hàng**_ |
| A-10 | Ký hiệu hóa đơn cứng `1C26TNV` (`pdf-builders.ts:14`), trong khi hóa đơn đề ngày 2025, 2027 | Thêm: _Hai số năm trong ký hiệu lấy theo năm của `issuedOn`: `1C25TNV`, `1C27TNV`_ |
| A-11 | Bốn dòng `VD-7A13`, `7A14`, `7A15`, `7H12` thiếu cột _Test_ | `7A13`: _unit, integration_; `7A14`: _unit_; `7A15`, `7H12`: _integration_ |
| A-12 | Chỉ đọc _Công ty TNHH Nova Việt_ rồi dừng ở dấu phẩy thì hàm trả **không khớp** (đã chạy). AI thật có thể cắt như vậy | A14, bước cuối thêm: _đọc thử một hóa đơn Figma, kiểm tên người bán đủ chữ_ đại lý Figma _và không có cảnh báo khác tên hãng_ |

### C-1. Required. Prompt 7C chưa theo cách chia người, và thiếu điều kiện gộp `dev`

**Chỗ:** PLAN 7C _Ràng buộc chung_; hai prompt 7C.

**Bằng chứng:**

- `PROMPT-D7-NO-MAY-CHU.md` giao một người làm Task 1 → 12 trên một nhánh `fix/d7-no-may-chu`. Nay Bảo làm Task 8, 9, 7 và Neon làm phần còn lại. Gửi nguyên văn cho hai người thì cả hai cùng làm Task 8 (tiền, khóa) và cùng đẩy một nhánh.
- Điều kiện bắt đầu chỉ có R2 và phần B của Neon, trong khi 7D đòi thêm `dev` đã gộp vào `int/d6`.

**Chữ thay** PLAN _Ràng buộc chung_, gạch đầu dòng thứ nhất:

> | Nhánh | Người | Task | Tách từ |
> | --- | --- | --- | --- |
> | `fix/d7-no-gia-han` | Bảo | 8 → 9 → 7 | `origin/int/d6` |
> | `fix/d7-no-may-chu` | Neon, luồng 4 | 1 → 2 → 3 → 11 → 12 → 4 → 5 → 6 | `origin/int/d6` |
> | `feat/d7-bao-cao-tiet-kiem` | Neon, luồng 4 | 10 | `origin/int/d6` |
> | `fix/d7-ai-tan-suat` | Neon, luồng 1 | 13, cùng Task 1 của 7D | `origin/dev`, PR vào `dev` |
>
> Ba nhánh đầu bắt đầu khi điều phối báo `dev` đã gộp vào `int/d6`; kiểm bằng `git grep -n creditPaper origin/int/d6 -- src`. Mỗi người chỉ làm task của mình; thấy cần sửa tệp của người kia ⟹ GAP. Tới hết 05/01/2027: Neon bỏ Task 6, Bảo bỏ Task 7.

Prompt vá nợ tách làm hai bản: bản Bảo giữ cảnh báo của Task 8, bản Neon giữ cảnh báo của Task 1 và 3. Mỗi bản một tệp tiến độ: `PROGRESS-D7-NO-BAO.md`, `PROGRESS-D7-NO-NEON.md`.

### Nit của 7C

| Mã | Chỗ, bằng chứng | Chữ thay |
| --- | --- | --- |
| C-2 | N17 và Task 12 nhắc `aggregateCounts` và chú thích _seven sections_: không có trong mã. Mã thật: khối `after` của `PERSONAL_DATA.EXPORTED` (`personal-data.service.ts`), chú thích _the seven allow-listed personal-data sections_ (`personal-data-facts.service.ts:49`) | _Khối `after` của nhật ký `PERSONAL_DATA.EXPORTED` thêm `vendorUsage`: số dòng của mục này_ |
| C-3 | Đầu SPEC, PLAN còn ghi mã đối chiếu `e0a3368d0` | `origin/int/d6` `53900c9be` |
| C-4 | Task 9, 13 còn chờ `fix/d6-bao-r2`, `feat/ai-90`: cả hai đã gộp (`git grep` thấy `isPastRenewalDay` ở `int/d6`, `creditPaper` ở `dev`) | Bỏ hai câu chờ; Task 13 làm được ngay |
| C-5 | Chỉ 7D nói cách làm khi 7C gộp **trước**. Nếu 7D gộp trước thì route sửa ngày vào làm chưa dùng `personId()` | PLAN 7C Task 3 bước 3 thêm: _`int/d6` đã có `POST /employees/:id/hire-date-corrections` thì đổi `:id` của route này và thêm vào danh sách ghi tay_ |

### 7C và 7D có trái luật nhau không

Không thấy chỗ nào trái. Ba chỗ gần nhau đã đọc:

- **N11 và S9:** N11 xóa giá gốc khi giá dòng đổi, S9 thôi so giá gốc khi giá của kỳ khác giá hiện tại. Cùng chiều.
- **N8 và S14:** cùng thư mục `shared-pool-line` nhưng hai tệp khác nhau.
- **N5 và S4:** một bên là câu nhắc _chưa ban hành_ của năm sau, một bên là đếm phòng _chưa nộp_. Hai thông báo khác nhau.

## 4. Tệp hai luồng cùng sửa

Ký hiệu: **B** Bảo (7C Task 8, 9, 7); **L1** (7C Task 13, 7D Task 1); **L2** 7A; **L3** 7D còn lại; **L4** 7C Task 1 → 6, 11, 12, 10.

| Tệp | Luồng | Cách xử lý |
| --- | --- | --- |
| `openapi.json` | L3, L4 | Không gộp tay; nhánh sau chạy `pnpm openapi:export` |
| `FE-HANDOFF.md` | L3 (Task 3, 9), L4 (Task 1, 10, 11) | Giữ cả hai phần |
| `test/gates/policy-ownership.gate-spec.ts` | L3 (Task 10), L4 (Task 1) | Hai mục riêng, giữ cả hai |
| `audit-action-catalog-core.types.ts` | L2 (chặng 2 Task 8), L4 (Task 1) | L4 thêm mã xóa dữ liệu cạnh `COLLECTOR_DATA.PURGED:302`, L2 cạnh `DEMO_DATASET…:332`; giữ cả hai |
| `test/gates/audit-action-catalog.gate-spec.ts`, `module-graph.gate-spec.ts` | L2 (Task 8); L4 **có thể** (hàm ghi nhật ký, API mới của Task 10) | Kiểm khi gộp |
| `test/support/api-coverage-manifest*.ts`, `openapi-example-*.ts` | L3 (hai route mới), L4 (một route mới) | PLAN hai gói không kể; thêm vào danh sách tệp |
| README của `organization`, `budgets` và danh mục nhật ký khác | L2, L3, L4, B tùy task | Giữ cả hai phần |
| `src/cli/seed/**` | L2; L4 chỉ khi Task 2 bước 3 thấy dữ liệu cấp `K1` sai email | L4 thấy cần sửa ⟹ GAP, để L2 sửa |
| `ci.yml`, `nightly.yml`, `test/README.md` | L2 (Task 0, 6) và gói 7B đang chạy | 7B gộp trước; L2 gộp `int/d6` vào nhánh mình rồi mới sửa |

Không trùng tệp nhưng phụ thuộc kết quả: `mf3-transfer.flow-spec.ts` và `mf2-abrupt-departure.flow-spec.ts` (L4 Task 4) chạy trên dữ liệu và `flow-template.ts` của L2.

**Thứ tự gộp nên theo:** B4 → 7B → 7A chặng 1 → Bảo → L4 vá nợ → L3 → báo cáo tiết kiệm → 7A chặng 2. Thứ tự L4 trước L3 đúng với câu đã viết trong PLAN 7D. L1 vào `dev` **trước** B4 thì khỏi gộp `dev` lần hai; không kịp thì phải gộp `dev` vào `int/d6` thêm một lần.

## 5. Câu cần Owner chọn

1. **Cờ trạng thái công cụ trong thông báo mẫu.**
   - (a) **Tắt**, bộ dữ liệu thôi gửi trạng thái đăng nhập và hạn mức. Khuyến nghị: khớp Tool 1.5.18, FE in _Không_. Đổi lại, màn trạng thái công cụ của máy demo trống.
   - (b) Giữ bật: màn có dữ liệu, nhưng thông báo tự mâu thuẫn.
2. **Diễn giải trình quý 3/2026.**
   - (a) **Cho phòng Kỹ thuật năm 2026 vượt số cơ sở khoảng 5 %, vẫn trong dự phòng.** Khuyến nghị: có cảnh _đèn vàng, giải trình, ký_ thật.
   - (b) Giữ mọi phòng xanh: chỉ diễn _đóng quý rồi ký_, bỏ phần giải trình khỏi `VD-7H12`.

## 6. Đã kiểm và thấy đúng

**7A**

- **Tên hãng (`D31-32`).** Chạy hàm thật cho tám hãng: chuỗi mới khớp cả tám; Bình Minh không khớp hãng nào; chuỗi cũ của Nova Việt không khớp hãng nào, nên `VD-7A14` **đỏ trước khi sửa**.
- Tám hóa đơn mẫu có bản đọc `OK`: đổi người bán không làm đổi ô nào của `mapInvoice`, trên mã `int/d6` và cả mã `dev`. Tên đều `VERIFIED`.
- Dòng _Đơn vị bán hàng_ rộng 372 tới 389 trên 499 điểm, không bị xuống dòng. **Chưa mở PDF bằng mắt.**
- `VD-7A13` đỏ trước khi sửa. `VD-7A15` đỏ vì chưa có hóa đơn khác hãng. MUT-7A8 cả hai vế bị bắt.
- **Luật bắt kịp của R2 không đụng dữ liệu mẫu.** Mọi thuê bao tháng tự gia hạn có `renewalDate` là ngày nạp + 5 hoặc + 20 (`catalog.ts`), nên không kỳ nào đã hết hạn. Thêm lịch sử chỉ đổi `startDate`. GitHub, Canva (+ 5 ngày) đã ghi kết quả gia hạn nên `candidateNotices` trả rỗng. Gói năm của Canva là `autoRenew: false`.
- **Số liệu:** mười số của `VD-7H1` tính lại đúng từng đồng; 55 + 83 = 138 kỳ khớp prompt chặng 2. Phần thêm 31/12 dùng ngày tương đối, không có ngày cứng làm hỏng lượt nạp sau 01/01/2027.
- Bốn tên biến hộp thư có thật; `seed.md` hiện đúng là chỉ nói `SEED_SUPER_ADMIN_EMAIL`. README của bộ dữ liệu đã ghi vai của từng hộp thư, chép lại được.
- Câu _gỡ cài đặt luôn xóa dữ liệu_ đúng với mã Tool (`desktop_uninstall.py` bỏ qua `delete_data`).

**7C**

- Từ `e0a3368d0` tới `53900c9be` chỉ 22 tệp đổi trong `src`, `prisma`, `test/flows`, `test/support`, `test/gates`, `.github`. Trong các tệp 7C sửa, chỉ `renewal-adjustment-alerts.policy.ts` và một chú thích của `catalog.api.ts` đổi. Điều kiện `KEPT` của Task 9 còn nguyên trong `candidateNotices`, hàm đã nhận sẵn `autoRenew`.
- Mọi tệp PLAN ghi là đang có đều tồn tại; tệp không thấy đều là tệp sẽ tạo.
- Số dòng còn đúng: `provisioning-grant-writer.service.ts` 188 và 507; `subscription-line.service.spec.ts:275`; `spend-decision.policy.ts` 91–102; `request-events.policy.ts:84`; `subscription.repo.ts` 466, 485; đủ chín ca `it.skip`.
- Cột _Nay_ của N5, N6, N8, N9, N10, N11, N13, N15 còn đúng trên mã.
- `dev` không đổi tệp `src` nào 7C sửa, ngoài nhóm `ai-assist`.

**Chưa kiểm**

- Chưa chạy lượt nạp thật, integration hay CI.
- Câu _bộ thu thập dừng ghi tại máy và xóa dữ liệu chờ gửi_ khi IT dừng thu: `RUNBOOK-IT.md` của Tool chỉ ghi _không đọc, không gửi, không tạo HTML mới_, có hiệu lực trong 5 tới 15 phút. Điều phối nên đối chiếu với người làm Tool trước khi dán đoạn `stopRight`.
- Cột _Nay_ của các việc 7C còn lại chỉ dựa vào việc tệp không đổi sau lượt soát trước.
