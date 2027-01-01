# Xác nhận bốn chỗ sửa của 7A chặng 2: PLAN-SEED 0.7, SPEC `VD-7H3`, `VD-7H11` (Opus thay Codex, `D25-24`)

**Cách kiểm.** Chỉ đọc, đối chiếu `origin/int/d6` `e0a3368d0`. Không nạp seed, không chạy test hay cổng. Chỉ soát R-1 → R-4, N-1 → N-7.

## Kết luận: ĐẠT

Bốn Required đã sửa đúng, tên khớp mã. Còn 3 Nit, không chặn giao code.

| Mã | Kết quả | Bằng chứng |
| --- | --- | --- |
| R-1 | Đủ | "Ràng buộc chung", Task 8 và bảng tệp đều cho sửa `audit-action-catalog-core.types.ts`. Đủ bốn trường `action`, `label`, `module`, `resourceTypes` của `AuditActionEntry`; `module: 'installation'` giống `DEMO_DATASET.SUBSCRIPTION_BACKDATED` |
| R-2 | Đủ | `subscriptionFacts` hôm nay lấy `purchasedQuantityOf` (8); PLAN đổi sang `seatsInMonth`. `match_result` ghi ngay lúc nộp (`purchase-invoice-submission.service.ts:218`), nên `VD-7H3` đo được cả hóa đơn chưa ký và bị trả. GitHub có 6 người giữ, Jira 5 (`seats.ts`) |
| R-3 | Đủ ở sổ ghế | `SeatLedgerRepo.ofLine(lineId, tx)` có thật, trả cả `note`. Có test chạy lại với bước của tháng sau. Vế hóa đơn còn hẹp: xem X-1 |
| R-4 | Đủ | Ký hóa đơn dùng nhóm đếm riêng `purchase-invoice-signing-code`, không lẫn với mã ban hành ngân sách. 6 hóa đơn mẫu cộng 11 `W10`, `L98` là 17, thêm 3 là 20, lần thứ tư bị chặn |
| N-1, N-2, N-3, N-4, N-6, N-7 | Đủ | Khóa bước `budget.year`, `finance.cost-centers`, `org.approval-roles`, `demo.purchase-invoices`, `catalog.subscriptions` đều có thật |
| N-5 | Đủ | Đường dẫn hai lớp mới khớp giữa Task 8 và bảng tệp |

## Nit còn lại

### X-1. Câu bỏ qua hóa đơn chỉ nhận mã `W9-INV-`

**Chỗ:** PLAN Task 9 bước 1, "`history.invoices` bỏ qua tháng đã có hóa đơn `W9-INV-<APP>-<YYYYMM>`".

**Vì sao:** sang tháng khác thì tháng của `W10-HIST`, `L98-HIST` và hóa đơn mẫu cũng dời, nên kỳ đã trả dưới mã cũ bị nộp lại dưới mã mới. API từ chối bằng `422 LINE_ALREADY_INVOICED` (`validateLineSelection`), không ký trùng.

**Vì sao không chặn:** lỗi này có sẵn, không do lịch sử. Hôm nay nạp 31/01 rồi `--continue` 01/02 đã hỏng ở `demo.purchase-invoices`: kỳ −2 của ChatGPT là 12/2026, đã có `W9-INV-15`. Bước này đứng trước `history.invoices`. Chạy lại trong cùng tháng không bị.

**Chữ thay:**
> "`history.invoices` và `historicalInvoiceSpecs` bỏ qua tháng mà thuê bao đó đã có hóa đơn khác `RETURNED`, so theo `subscriptionId` và `servicePeriodMonth` của `GET /purchase-invoices`, không so theo mã; `history.invoices` bỏ qua cả tháng đã có `W9-INV-<APP>-<YYYYMM>` bị trả về. Hóa đơn đã có đúng số của mình thì vẫn đi theo `invoiceMove` như nay."

### X-2. Bảng "Tệp" còn thiếu ba tệp

**Chỗ:** dòng Task 7, 9. Thiếu ba tệp mà Task 8, 9 bắt sửa. Phạm vi cho sửa cả `src/cli/seed/` nên không kẹt.

**Chữ thay:** thêm vào cuối dòng: "`steps/demo-documents.steps.ts`, `seed-steps.ts`, `demo-run.types.ts`".

### X-3. Cổng audit còn ghi cứng số dòng

**Chỗ:** Task 8 bước 5. `audit-action-catalog.gate-spec.ts` ghi `record` của `demo-accounts.api.ts` ở dòng 332 và so đúng số dòng. Thêm import hay tham số khởi tạo phía trên là cổng đỏ.

**Chữ thay:** thêm: "Dòng của `demo-accounts.api.ts` trong `AUDIT_ACTION_CALLEES` (`audit-action-catalog.gate-spec.ts`) đổi theo số dòng mới."

## Chưa kiểm

Chưa nạp thật. Các số của `VD-7H1`, `7H6`, `7H10`, tổng 117 kỳ và ngày vào làm của người giữ ghế GitHub, Jira: dựa vào lượt trước.
