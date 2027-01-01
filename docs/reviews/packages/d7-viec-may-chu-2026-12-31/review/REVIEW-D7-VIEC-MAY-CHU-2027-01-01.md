# Review gói 7D, việc máy chủ (Neon, 01/01/2027)

**Kết luận: CHƯA ĐẠT. Cần một lượt sửa nhỏ (12 việc), rồi CI và nightly.** Không có lỗi Critical. 14 việc S1 → S4, S6 → S9, S11 → S16 đều đã làm; S1, S2, S3, S4, S8, S9, S13, S14, S15 đúng SPEC.

| #   | Bước                            | Trạng thái | Bằng chứng                                                                                                                                                                                                                        |
| --- | ------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Skill đã đọc                    | [x]        | `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development`                                                                                                                 |
| 2   | Nhánh, SHA                      | [x]        | `fix/d7-viec-may-chu` `fc556a050cb7d99c8f5f43184f579d76d9bfe5c8`, gốc `f2b594163`, 16 commit, 138 tệp, +6.911 −676                                                                                                                |
| 3   | Đọc trọn diff `src/`, `prisma/` | [x]        | Phiên chính đọc trọn mã sản phẩm của mọi việc; hai subagent đọc độc lập, sổ tệp không còn tệp nào chưa đọc                                                                                                                        |
| 4   | Diff test, kỳ vọng bị sửa       | [x]        | Ca _j_ ⟹ `VD-S6d`, `dueOn`, `HIRE_DATE_LOCKED` ⟹ `HIRE_DATE_IN_FUTURE`, 528 ⟹ 530: đúng SPEC. `purchase-invoice-pool-expectation.service.spec.ts` gộp nhiều ca cũ cho vừa 500 dòng mà không ghi: đã so từng khẳng định, không mất |
| 5   | Đối chiếu SPEC, PLAN, GAP       | [x]        | Mục 1, 2. GAP-1 → GAP-5 duyệt. Bốn chỗ SPEC chưa nói, coder không ghi GAP: Owner đã chọn (`D01-12` → `D01-15`)                                                                                                                    |
| 6   | Kiến trúc                       | [x]        | Không đổi thứ tự khóa; hàm dùng chung ở `organization/public` có khai ở cổng `policy-ownership`                                                                                                                                   |
| 7   | Migration                       | [x]        | So `purchase_invoices_guard` với bản `20261231050000`: chỉ bỏ hai cột thuế khỏi hai bộ so sánh và thêm một khối kiểm. Chạy trên Postgres 17                                                                                       |
| 8   | Production wiring               | [x]        | Hai route mới có trong `openapi.json`, hai service khai trong module; 528 ⟹ 530 operation, không mất route nào                                                                                                                    |
| 9   | Quyền, bảo mật                  | [x]        | `tax-split` chỉ `FINANCE`, không phải người nộp; sửa ngày vào làm chỉ `SUPER_ADMIN`, không sửa chính mình; `reason` chỉ vào nhật ký                                                                                               |
| 10  | ≥ 5 đột biến tự chạy            | [x]        | Phiên chính 28: 27 đỏ, 1 sống (việc 8). Subagent 37 và 60                                                                                                                                                                         |
| 11  | CI, nightly đúng SHA cuối       | [ ]        | Chưa đẩy lên GitHub. Chạy sau khi sửa                                                                                                                                                                                             |
| 12  | Phản biện                       | [x]        | Hai subagent Opus `high`, Owner cho phép 1 → 3. Phiên chính tự tái hiện hoặc đọc mã lại mọi lỗi bắt buộc. Không chạy chéo hãng                                                                                                    |
| 13  | Tra chéo                        | [x]        | `git grep` đủ bảy nơi gọi `nextBillingBoundary`, mọi nơi dùng hai cột thuế, ba lệnh được bọc chạy lại                                                                                                                             |
| 14  | Báo cáo reviewer phụ            | [x]        | Hai tệp `…OPUS-2027-01-01.md` cùng thư mục, nguyên văn                                                                                                                                                                            |
| 15  | Trung thực                      | [x]        | Mục 3                                                                                                                                                                                                                             |
| 16  | Sau merge                       | [-]        | Chưa gộp                                                                                                                                                                                                                          |

## 1. Phải sửa

| #   | Việc           | Chuyện gì                                                                                                                                            | Bằng chứng                                                                                  |
| --- | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| 1   | S7, **tiền**   | Hơn bốn dòng thuế thì `applyTaxCells` cắt còn bốn. Năm dòng 10.000, tổng 50.000: bản cũ điền 50.000, bản mới 40.000 và mất `TAX_MISMATCH`            | Tôi chạy lại qua `mapInvoice` thật trên cả hai bản                                          |
| 2   | S11            | Năm in hai chữ số bị khớp nửa chừng: `1/1/27 – 1/31/27` thành kỳ 5 ngày, dòng gói thành `PRORATION`, mất đơn giá                                     | Tôi chạy `isPartialPeriodText`, ra `true`                                                   |
| 3   | S11            | Hóa đơn một dòng kỳ ngắn điền tháng còn nợ thay cho tháng in (`D01-14`)                                                                              | Như việc 1                                                                                  |
| 4   | S16, **quyền** | Lô mua cho Request: IT thay được báo nhưng mở ra 404 (`D01-12`)                                                                                      | `scopeWhere`, `idsResponsibleFor` loại lô `REQUEST`; subagent chạy thật: `told 1, http 404` |
| 5   | S16            | Thư biên nhận tới người phụ trách không còn dùng được (`D01-15`)                                                                                     | Subagent chạy thật                                                                          |
| 6   | S6, **tiền**   | Cộng cả mục đã duyệt của năm trước (`D01-13`)                                                                                                        | `GREATEST(y.year, currentYear)`; subagent chạy thật: `draw` 30 thay vì 15 triệu             |
| 7   | S12            | Lệnh ops không có test ngày xếp phòng                                                                                                                | Tôi truyền `null`: integration 32/32 vẫn xanh                                               |
| 8   | S16            | Không test nào giữ dây nối người nhận thư lúc ký thật                                                                                                | Tôi bỏ `recipients`: 69/69 vẫn xanh                                                         |
| 9   | S12            | Chữ trợ giúp của lệnh ops và chú thích `planProfileCorrection` còn ghi luật cũ                                                                       | `record-super-admin-event.arguments.ts:48`                                                  |
| 10  | S12            | Chưa có câu tiếng Việt cho route mới                                                                                                                 | Danh mục `src/app/messages` không có mã nào của route                                       |
| 11  | Ghi chú FE     | `AI.DISABLED` là 403, không phải 503; thiếu `expectedTotal`, thiếu 403 của S8                                                                        | `invocation.http-errors.ts`                                                                 |
| 12  | Test           | Ba chỗ mã đúng nhưng bỏ đi test vẫn xanh: lọc Cost Center của S6, `startDate` ở `getVendorChargeContext`, ưu tiên người phụ trách hơn người làm thay | Subagent, đột biến `S6-k`, `S9-14`, `S16-5`                                                 |

## 2. Đột biến phiên chính tự chạy

- **S6, chín nhánh trong câu SQL và công thức**, `spend-budget-check-reserve-cap`: đỏ cả chín (`VD-S6a` → `g`, `i`, `k`, `l`).
- **S1:** trigger bỏ kiểm tổng; trigger bỏ điều kiện `SUBMITTED`: đỏ `VD-S1e`.
- **S14:** lấy cả tháng đã xong; dừng ở đầu tháng; bỏ chênh lệch đang rà soát: đỏ `VD-S14d`, `a`, `b`.
- **S9, tám; S3, hai; S16, ba:** đỏ `VD-S9c`, `h`, `j`, `VD-S3b`, `c`, `VD-S16e`, `f` và ca _lot not for a request_.
- **Sống:** bỏ `recipients` khi ký (việc 8). Lệnh ops bỏ ngày xếp phòng (việc 7) cũng xanh, tính ở subagent.

## 3. Phạm vi

- **Tự chạy thêm:** so 18.000 hóa đơn sinh tự động giữa `f2b594163` và `fc556a050`: giống hệt mọi ô và lý do (6.175 đúng, 11.816 để trống, 9 sai). Bộ này không có hóa đơn hơn bốn dòng thuế nên không lộ việc 1.
- **Dựa vào subagent:** đường đi thật của việc 4, 5, 6; khóa và chạy đồng thời của S1, S8, S12, S15.
- **Chưa làm:** typecheck, lint, cổng, toàn bộ test trên máy điều phối (để CI chạy); `prisma migrate deploy` từ bản cũ lên (coder đã chạy, tôi chưa chạy lại); chấm lại câu trả lời AI đã lưu, làm trên SHA sau khi sửa.
- **Không bắt buộc:** chú thích giải thích số liệu bị xóa trong spec; mô tả API của S8; README của `ai-assist`, `budgets`, `organization`.
