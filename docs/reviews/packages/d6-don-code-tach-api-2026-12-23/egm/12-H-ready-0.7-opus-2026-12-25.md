# Readiness xác nhận — Đợt 6 lát H (SPEC 0.7, PLAN 0.8) — Opus 5.6, chỉ đọc, 25/12/2026

**Kết luận: CHƯA GIAO NGUYÊN BẢN NÀY. 0 Critical, 3 Required.** Cả ba sửa bằng chữ ở PLAN và một dòng VD, không đổi thiết kế hay nghiệp vụ. Chép đủ ba chỗ **chữ thay** dưới đây là giao được.

Đối chiếu trên `f40d30661` (`src/`, `prisma/`, `test/` không lệch). H2 đối chiếu thêm `origin/feat/ai-g4-fix` `f1254e6fb`. Đường dẫn mã tính từ `src/modules/` nếu không ghi khác.

---

## 1. Phát hiện

### R-1 · Required — H2: PLAN cho hai cách nối `InvoiceSellerNameHook`, một cách làm gate đỏ, một cách che gate

**Vị trí:** PLAN dòng 22 (_"cần thêm thì tách dịch vụ con hoặc inject thuộc tính"_), dòng 45 và 54.

**Kịch bản.** `PurchaseInvoiceSubmissionService` đã đủ 8 tham số, nên coder phải chọn một trong hai cách của dòng 22:

- **Tách dịch vụ con** nhận hook qua constructor, khai trong `RequestsModule`. Tiến trình `RecordSuperAdminEventCliModule` nạp `UsageModule` → `RequestsModule` nhưng không có `AiAssistModule`. Gate `extension-wiring` thấy lớp dùng hook mà thiếu listener ⟹ **đỏ**. Muốn thêm ngoại lệ thì phải được Owner đồng ý.
- **Inject thuộc tính.** Gate chỉ đọc tham số constructor nên không thấy ⟹ xanh, nhưng phép kiểm nối dây bị vô hiệu cho hook này.

Luồng ký đã tránh đúng chỗ này: controller giữ hook rồi truyền vào hàm. PLAN bảo _theo mẫu_ `PurchaseInvoiceReconciliationSnapshotHook` nhưng không nói ra điểm đó.

**Bằng chứng**
- `test/gates/extension-wiring.gate-spec.ts:194–195`: chỉ đọc `design:paramtypes`. Phép kiểm cho từng tiến trình là ca `it.each(PROCESS_GRAPHS)`. Chú thích trên `GRAPH_WIRING_EXCEPTIONS` ghi _"An entry needs the Owner's agreement"_.
- `test/support/process-graphs.ts:29`; `src/cli/record-super-admin-event/record-super-admin-event-cli.module.ts` (import `UsageModule`); `usage/usage.module.ts:99` (import `RequestsModule`).
- `requests/requests.module.ts`: `PurchaseInvoiceSubmissionService` nằm trong `HTTP_FACING_SERVICES`, được khai làm provider của `RequestsModule`, nên có mặt ở cả tiến trình CLI đó.
- Mẫu đúng: `requests/purchase-invoice/purchase-invoice-decisions.controller.ts:55,160` và `confirmation/purchase-invoice-confirmation.service.ts:69`.
- `requests/purchase-invoice/purchase-invoices.controller.ts` mới có 3 tham số constructor, còn chỗ. Controller này chỉ nằm trong `RequestsHttpModule`.
- `test/gates/module-graph.gate-spec.ts:265`: hook xuất ra ngoài phải có trong danh sách hợp đồng công khai.

**Chữ thay** (thêm vào PLAN H2, sau gạch đầu dòng `PurchaseInvoiceSubmissionService.preview…`):

> Hook nối đúng như luồng ký: `PurchaseInvoicesController` nhận `InvoiceSellerNameHook` qua constructor rồi truyền vào tham số cuối của `preview`, `submit`, `resubmit`. **Không** inject hook vào dịch vụ nào của `RequestsModule`, kể cả inject thuộc tính, vì tiến trình `RecordSuperAdminEventCliModule` có `RequestsModule` mà không có `AiAssistModule`. Khai và export hook ở `RequestsModule`, thêm dòng `RequestsModule: InvoiceSellerNameHook` vào danh sách của `module-graph.gate-spec.ts`. Không thêm ngoại lệ vào `extension-wiring.gate-spec.ts`.

---

### R-2 · Required — H1: làm đúng chữ PLAN thì hai dịch vụ phụ thuộc vòng

**Vị trí:** PLAN dòng 26 và dòng 37.

**Kịch bản.** Dòng 26 bảo `unpaid-lots.service.ts` dùng _phép đọc của `lotCoverage`_, mà hàm này nằm trong `PurchaseInvoiceCoverageService`. Dòng 37 bảo chính `PurchaseInvoiceCoverageService` thêm `unpaidLots` để bên ngoài gọi, và `lotCoverage` là đường duy nhất. Làm đúng cả hai câu thì hai lớp inject lẫn nhau: luật `no-circular` đỏ, và Nest không dựng được provider.

PLAN đã cảnh báo vòng qua `INVOICE_PERIOD_SOURCE` nhưng bỏ sót vòng này. Coder tự gỡ bằng cách đọc thẳng repo thì lại tạo đường đọc độ phủ thứ hai, đúng điều Z-3 của báo cáo 10 muốn tránh.

**Bằng chứng**
- `requests/purchase-invoice/period-coverage/purchase-invoice-period-coverage.service.ts`: `lotCoverage` là hàm của lớp này; constructor nhận `PurchaseInvoiceCoverageRepo`, `LicenseLotApi`.
- `.dependency-cruiser.cjs:46–50`: `no-circular`, mức `error`.

**Chữ thay** (PLAN dòng 26, thay cụm _"dùng `LicenseLotApi`, `OperatingParametersApi` và phép đọc của `lotCoverage`"_):

> `UnpaidLotsService` nhận `PurchaseInvoiceCoverageRepo`, `LicenseLotApi`, `OperatingParametersApi`. **Chuyển thân hàm `lotCoverage` vào lớp này**, trả thêm các lô đã đọc. `PurchaseInvoiceCoverageService` inject `UnpaidLotsService`; hai hàm `lotCoverage` và `unpaidLots` của nó chỉ gọi chuyển tiếp. `UnpaidLotsService` không inject ngược `PurchaseInvoiceCoverageService`. Kiểu `UnpaidLot` khai ở `invoice-task/invoice-period-source.types.ts`. Test cũ bị chạm thêm: `purchase-invoice-period-coverage.service.spec.ts`.

---

### R-3 · Required — VD-H4c: _"bằng chứng cấp quyền"_ đọc được hai nghĩa; một nghĩa không ra cột _Thì_ và để lọt đột biến quyền

**Vị trí:** SPEC dòng 99 (VD-H4c), dòng 112 (MUT-H4).

**Kịch bản.** Hệ thống có hai loại chứng từ đều gọi như vậy:

- `PROVISIONING_EVIDENCE` (hoàn tất tác vụ cấp). Loại này có route riêng `/provisioning-tasks/{id}/evidence-files/{fileId}/links`, chỉ cho `IT_ADMIN`, `SUPER_ADMIN`. Finance gọi nhận **403** vì sai vai, không phải _như khi không thấy tệp_. H4 không sửa route này, nên đột biến _mở quyền Finance cho mọi loại chứng từ_ vẫn xanh.
- `ROLE_RIGHT_EVIDENCE` (chủ sở hữu `LICENSE_ASSIGNMENT`). Loại này đi qua `/evidence-files`, đúng chỗ H4 thêm `FINANCE`. Finance nhận **404**, và đột biến bị bắt.

Đây là test duy nhất giữ ranh giới quyền của Finance, nên phải nêu đích danh loại chứng từ.

**Bằng chứng**
- `licensing/provisioning/evidence-files/provisioning-evidence-files.controller.ts:72`: route link chỉ cho `IT_ADMIN`, `SUPER_ADMIN`.
- `catalog/public/catalog.types.ts`: `EVIDENCE_OWNER_KINDS` không có tác vụ cấp, nên `/evidence-files` không nhận loại đầu.
- `catalog/contract/evidence/contract-evidence-query.service.ts`: `requireVisibleOwner` ném `EvidenceFileNotFoundError` khi listener từ chối.
- `licensing/role-right/role-right-evidence-read.listener.ts`: `canRead` trả `false` khi người gọi không có `IT_ADMIN` hay `SUPER_ADMIN`.

**Chữ thay** (cả dòng VD-H4c):

> | VD-H4c | Phiếu của VD-H4 đã đóng; một quyền theo vai có tệp `ROLE_RIGHT_EVIDENCE` | (a) IT không nộp hóa đơn đó, không phụ trách phòng của Request, lấy link tệp của phiếu; (b) Finance gọi `POST /evidence-files/{fileId}/links` với `ownerKind = LICENSE_ASSIGNMENT` và đúng mã quyền, đúng mã tệp | Cả hai 404, cùng mã lỗi như khi không thấy tệp; không có audit `DOCUMENT.LINK_ISSUED` | integration |

---

## 2. Các phát hiện cũ đã đóng chưa

**Báo cáo 08**

| Điểm | Kết quả kiểm |
| --- | --- |
| D-01, D-02, C-01, C-09 (H2) | Đóng về thiết kế: BE tra theo tệp, có cột `seller_name`, hai trần cờ dùng một hằng, trường `optional` để đọc bản cũ. Còn cách nối hook, xem R-1 |
| D-03, C-03 (H3) | Đóng. Xem trước đang ném lỗi khi ứng dụng nghỉ, nên 409 đúng khuôn; phiếu nhiều gói 422 có lý do từng dòng |
| C-02 (H3) | Đóng theo hướng ngược lại (V-1, `QĐ-129f`). `RequestResubmissionService` không gọi `assess`, nên không sửa gì là đúng VD-H3e |
| D-04 (H1) | Đóng. Bảng `invoice_tasks` không có trigger hay CHECK chặn `ENDED` → `OPEN` |
| C-04, C-05, C-06, D-05 (H4) | Đóng. Bảy listener sẵn có tôi đã đọc (`ACCESS_REQUEST`, `LICENSE_ASSIGNMENT`, thiết bị, khóa bản quyền, phiếu SaaS, dòng mua seat, gia hạn, nghỉ việc) đều đòi `IT_ADMIN` hoặc `SUPER_ADMIN`, nên thêm `FINANCE` ở controller không mở loại khác |
| C-07 (H1) | Đóng phần giá và vòng qua `INVOICE_PERIOD_SOURCE`; còn một vòng khác, xem R-2 |
| C-08, C-10, C-11, I-01 → I-05 | Đóng |

**Báo cáo 10**

| Điểm | Kết quả kiểm |
| --- | --- |
| V-1, Z-1 (Critical) | Đóng. `attachRequiredEvidence` đổi đủ bốn lỗi gắn tệp thành `EvidenceFileInvalidError` |
| Z-2, Z-4, V-2 → V-5, H-1 → H-4, H-6, S-1 → S-5 | Đóng |
| Z-3 | Đóng về ý, câu chữ gây R-2 |
| H-5 | Đóng về luật, ca kiểm còn mơ hồ, xem R-3 |

---

## 3. Bốn phần brief yêu cầu soát kỹ

- **Tên hãng từ bản đọc AI tới ký.** Đường dữ liệu đủ: `header.sellerName` có trong hợp đồng AI của Gói 4; phép kiểm nguyên văn trả `VERIFIED` hoặc `NEEDS_CHECK`; bộ chọn bản đọc tách được khỏi `readFile`; cờ lưu lúc nộp; ảnh chụp lúc ký lấy `invoice.flags` đã lưu. Bản `purchase_invoices_guard` mới nhất là `20261203000200_w3_license_lots`; PLAN chỉ đúng cách sửa (thêm cột vào cả hai vế).
- **Mọi route của H3.** Chỉ có bốn nơi gọi `RequestFactsService.assess`: gửi đơn, xem trước, nhóm, tiếp tục dùng; PLAN nêu đủ cả bốn. Mapper nhóm và duyệt chi đều đi qua `toAccessRequestApiException`. Đổi `K1` năm sang `K2` không vướng trigger `plans_keep_children_valid`.
- **Quyền đọc chứng từ và hai migration H4.** Phạm vi đọc khớp `scopeWhere` của phiếu. Thứ tự khóa phiếu → `markClosed` → tệp theo mã tăng dần không ngược luồng nào tôi đọc. Hai phiếu tranh một tệp: bên sau thấy tệp `READY`, trả `ALREADY_ATTACHED`, hoàn tác cả giao dịch, đúng VD-H4d.
- **Mở lại tác vụ lô.** `nextState`, `listToReconcile`, `reopen` và audit đều được nêu. Đường nộp hóa đơn (`afterInvoiceChanged`) lọc bỏ tác vụ `ENDED`, nên chỉ lượt quét mở lại, đúng VD-H1g.

---

## 4. Từng VD: làm đúng chữ có ra cột _Thì_ không

| VD | Kết quả |
| --- | --- |
| H1, H1b, H1c, H1d, H1e, H1f, H1g | Ra đúng, sau khi sửa R-2. Cần đặt đồng hồ giả; repo đã có mẫu trong test integration |
| H2, H2c, H2e, H2f, H2g | Ra đúng, sau khi sửa R-1. Dựng bản đọc AI bằng cách ghi thẳng DB |
| H2b, H2d | Ra đúng. Cặp `OpenAI Inc.` và `OpenAI LLC` bắt được MUT-H2b |
| H3, H3b, H3c, H3d, H3e | Ra đúng. Gói `K1` năm phải dựng thẳng trong DB |
| H4, H4b, H4d | Ra đúng |
| H4c | **Chưa chắc**, xem R-3 |
| H5, H5b | Ra đúng theo `termRunWithFlagOf`: hợp đồng hết 14/12 cho `cutAt = 2026-12-14`; hết 31/01/2027 cho `null`; dùng tới cuối năm cho `null`. Request `RENEWAL` có `expectedEndDate` nên đi nhánh riêng, không bị phép tính mới chạm |

Ngoài R-3, không có VD nào thiếu dữ kiện tới mức không dựng được.

**Ghi chú, không tính là phát hiện:** nộp _tiếp tục dùng_ **sau** ngày hết quyền sẽ thành Request mới qua `submitWithin`, nên bị 409 `PLAN_NOT_OFFERED` theo PLAN (`access-request.service` truyền `false`). PLAN nói rõ kết quả, nhưng chưa có VD nào khóa ca này.

---

## 5. Phần chưa kiểm

- Không chạy test, gate, lint, đột biến, `replay.sh`, migration hay Postgres. R-1 và R-2 kết luận bằng đọc mã gate và cấu hình, chưa chạy ra lỗi thật.
- Lát F chưa có trong mã: `listSeatTermsOfRequests` chỉ đối chiếu với PLAN-D6-F, chưa kiểm hành vi.
- AI Gói 4 đọc trên nhánh, chưa biết bản cuối khi vào `dev`.
- Chưa kiểm va chạm với Đợt 5B: mục đích tệp hoặc CHECK mới, số tệp mỗi thư mục, số dòng.
- Không rà hết mọi test cũ sẽ đổi kỳ vọng; chỉ đối chiếu danh sách trong PLAN với hai báo cáo trước và một lượt tìm `K1` năm trong `test/`.
- Số đếm câu SQL ở #12 và hiệu năng `DISTINCT ON` ở #13 chưa đo.
