# Phản biện độc lập R6 (Opus 5.6, 31/12/2026)

Phạm vi: `git diff 8512a0ac9 8179728a9` và nơi dùng các hàm, trường nó chạm. Hợp đồng: SPEC-INV-90 1.9, `VD-5ao`, `VD-5aq`, `D31-13`, `D31-14`.

| # | Bước | Trạng thái | Bằng chứng |
| --- | --- | --- | --- |
| 1 | Skill | [x] | Đã đọc `doubt-driven-development`, `code-review-and-quality`, `security-and-hardening`, `verification-before-completion` |
| 2 | SHA, diff | [x] | `8512a0ac9fe8c17c32621729ff479d0c505c3dcc` → `8179728a9e7e5a8547e41d159620d905212969da`; 15 tệp, +350 −38 |
| 3 | Đọc diff `src/` | [x] | Đọc hết; không có `prisma/` |
| 4 | Diff test, kỳ vọng bị sửa | [x] | M5 thêm dòng _CREDIT NOTE_, M6 đổi sang hóa đơn có dòng giảm (cả hai do SPEC 1.8 bắt có chữ hoàn tiền); 6 tên test đổi, không đổi đầu vào hay kỳ vọng |
| 5 | SPEC, GAP | [x] | Mã đúng **chữ** của SPEC 1.9, nhưng chữ đó hở so với `D31-13`: xem L1. Coder chưa ghi GAP cho ca tổng bằng 0 hoặc âm mà các số khác dương |
| 6 | Kiến trúc | [ ] một phần | `depcruise` 0 vi phạm (3941 module); `test:gates` 376/376. `ARCHITECTURE.md`, `docs/rules/*` không đọc lại trong lượt này |
| 7 | Migration | [-] | Không có |
| 8 | Nối dây | [x] | Cờ đi đủ: `mapInvoice` → `completeReading` → JSON → `creditPaperOf` → `compute` → `buildInvoicePrefill`. Đoạn cuối thiếu test (điều phối đã biết) |
| 9 | Bảo mật, quyền | [x] | Không đổi route, quyền; cờ không lộ ra API (`fieldsOf` bỏ; O2 đỏ), không có trong `openapi.json`, không vào nhật ký |
| 10 | Đột biến | [x] | 12 đột biến mới, bảng dưới |
| 11 | CI, nightly | [-] | SHA chưa push (GitHub trả 422) |
| 12 | Phản biện độc lập | [x] | Chính báo cáo này; không chạy chéo khác hãng |
| 13 | Tra chéo module | [x] | `git grep` ở `8179728a9`: `fieldsOf`, `InvoiceReadingRepo`, `creditPaper`, `CREDIT_NOTE` |
| 14 | Lưu báo cáo | [x] | Tệp này; bản vào repo do điều phối chép |
| 15 | Trung thực | [x] | Mục _Chưa làm_ |
| 16 | Sau merge | [-] | Chưa merge |

## Kết luận: chưa đạt, còn một Required (L1)

B1, B4, B5 không thấy lỗi. B3 chặn đúng ca trong bảng VD, nhưng hở khi AI đọc ô tổng là 0 hoặc số âm.

## L1. Required: giấy _CREDIT NOTE_ vẫn tự điền số dương khi ô tổng bằng 0, là số âm, hoặc khi thiếu cả hai tổng

**Chỗ:** `invoice-span.policy.ts:508-509`. Cờ chỉ nhìn `total ?? subtotal`. Prefill lại lấy tiền từ `subtotal` và thuế từ `taxTotal`, nên hai bên nhìn hai số khác nhau.

**Vì sao dễ gặp:** prompt AI đang chạy (`AI-module-SEP`, `invoice_extraction_v6.py:50`) dặn _total_ là "Amount due", "Total due". Giấy hoàn tiền đã cấn trừ có thể in _Amount due 0.00_ hay _Balance due 0.00_, khi đó AI có cớ trả tổng bằng 0. Đây là suy luận từ prompt; tôi không gọi AI thật.

Ca chạy thật (`opus/y1.ts`, dòng hàng 2 × 30.00, thuế 6.00, tỷ giá 25.000):

| Ca | Tổng AI trả | Tiền tự điền | Thuế | Đơn giá |
| --- | --- | --- | --- | --- |
| C0 đối chứng, _Total 66.00_ | 66.00 | trống | trống | trống |
| E2 _Credit total 66.00 / Balance due 0.00_ | 0.00 | **1.500.000** | **150.000** | **30** |
| E1 _Total -66.00_, các dòng in trơn | -66.00 | **1.500.000** | **150.000** | **30** |
| E1c _Total (66.00)_ | (66.00) | **1.500.000** | **150.000** | **30** |
| V2 _ĐIỀU CHỈNH GIẢM_, _Còn phải trả 0_ | 0 | **2.500.000** | **250.000** | **1.250.000** |
| V1 _ĐIỀU CHỈNH GIẢM_, _Tổng -2.750.000_ | -2.750.000 | **2.500.000** | **250.000** | **1.250.000** |
| E3, E4 thiếu cả tổng lẫn tổng trước thuế | null | trống | **150.000** | **30** |

Ở E1, E1c, E2, V1, V2 các ô có `CHECK` và cảnh báo `TOTAL_MISMATCH`, nhưng số dương vẫn nằm sẵn trong biểu mẫu, đúng điều `D31-13` muốn bỏ. E3, E4 không có cảnh báo nào.

**Ở lượt đọc hai:** `canPreferSecondPass` chọn lượt hai thiếu tổng hoặc có tổng 0, thì kết quả cũng không có cờ (`opus/y2.ts`, cả `PDF_TEXT` lẫn `OCR`). Cùng gốc, sửa một chỗ là hết.

**Sửa đề xuất** (`opus/ban-thu-opus.diff`): bật cờ khi có chữ và **bất kỳ ô tiền nào** (tổng, tổng trước thuế, thuế, từng dòng thuế, đơn giá, thành tiền) lớn hơn 0. Tôi đã thử: mọi ca trên thành trống, 1887/1887 test vẫn xanh, giấy toàn số âm vẫn theo luật cũ. Cần sửa chữ SPEC 1.9 và thêm VD cho tổng 0, tổng âm, thiếu cả hai tổng.

## Optional

- **O-a. Biến thể chữ không nhận:** _Credit-Note_, _CREDITNOTE_, _Credit notes_ ⟹ vẫn điền 1.500.000. Danh sách ba chữ do Owner chốt, nên chỉ báo.
- **O-b. Chữ _no_ ở dòng trên:** _Invoice no⏎CREDIT NOTE_ bị hiểu là _no credit note_ vì mọi khoảng trắng và xuống dòng được gộp ⟹ vẫn điền 1.500.000. Cần bố cục có nhãn _No_ trống ngay trước tiêu đề, hiếm. Cách sửa: với giấy hoàn tiền, chỉ tính chữ phủ định trên cùng dòng.
- **O-c. Lý do lệch giữa các ô:** giấy hoàn tiền có cả `signConflict` (ca E1b) thì đơn giá ghi `CREDIT_NOTE`, tiền và thuế ghi `AMBIGUOUS`. Tiền vẫn trống. SPEC ghi lý do là `CREDIT_NOTE`; đột biến O7 đảo thứ tự vẫn xanh, nên chưa có test nào chốt.
- **O-d. Đuôi số cách khoảng trắng:** _-1 155.000_ (trộn khoảng trắng và dấu chấm) mà AI chỉ trả _155.000_: bản trước để trống, bản này điền 155.000, `OK` (S4). Kiểu in này không tự nhiên và là hệ quả trực tiếp của `VD-5ao`. Đã thử số ba chữ số lẻ (KWD) và bốn chữ số lẻ: hai bản như nhau.

## FYI

- **Đối chiếu của Finance** dùng `fieldsOf(...)`, không biết cờ. Giấy hoàn tiền VND in trơn: cột _tệp_ là 2.500.000; nếu IT gõ nhầm số dương thì `fileMismatch=false` (`opus/y4.ts`). Có từ trước, SPEC ghi ô đọc được vẫn hiện như in.
- **FE** hiểu `CREDIT_NOTE` ở mọi ô (`it-invoices.ts`, vi và en) và chỉ lấy số từ `prefill.body`. Bỏ đơn giá thì loại tiền cũng mất: FE đặt `currency` thành rỗng, IT phải chọn lại. Không sai tiền.
- **Quay lui bản cũ:** `8512a0ac9` đọc bản ghi có `creditPaper` thành `null` vì schema chặt. Chỉ ảnh hưởng khi rollback.
- **Hóa đơn thường bị chặn nhầm:** 0 lượt trong 136 lượt đọc của `holdout-2` và `tune-2`. Mọi giấy hoàn tiền trong hai bộ này in số âm, nên **không mẫu nào thử được B3**.

## Đột biến (`jest src/modules/ai-assist`, đối chứng 1887/1887)

| Mã | Đột biến | Kết quả | Nhận xét |
| --- | --- | --- | --- |
| O1 | `InvoicePrefillService` không chuyển cờ | **sống** | điều phối đã biết |
| O2 | `fieldsOf` không bỏ cờ | đỏ 1 | |
| O3 | bỏ _credit memo_ | đỏ 3 | |
| O4 | bỏ _điều chỉnh giảm_ khỏi giấy hoàn tiền | đỏ 1 | |
| O5 | xóa đơn giá mà không ghi `missing` | **sống** | nên thêm: `VD-5aq` không kiểm `missing` |
| O6 | bị chặn mà không ghi `missing` `netAmount` | **sống** | như O5 |
| O7 | ưu tiên `CREDIT_NOTE` hơn `signConflict` | **sống** | O-c |
| O8 | phần lẻ đúng hai chữ số thay vì một tới hai | **sống** | ảnh hưởng rất nhỏ |
| O9 | đuôi số không nhận phần lẻ | đỏ 1 | |
| O10 | lấy tổng trước thuế trước tổng | **sống** | cùng gốc L1: chưa có ca hai số khác dấu |
| O11 | tắt cờ khi `OCR` | **sống** | nên thêm một ca ảnh chụp |
| O12 | đọc chữ chưa chuẩn hóa | **sống** | mã hiện chạy đúng với chữ tách dấu (NFD), ký tự ẩn, NBSP; chưa có test |

**4 đỏ (O2, O3, O4, O9), 8 sống.** Test thêm tối thiểu: O1, O5/O6, O10 (đi cùng L1), O11.

## Sổ tệp

| Tệp | Mức |
| --- | --- |
| `invoice-prefill.policy.ts`, `invoice-prefill.service.ts`, `invoice-prefill.types.ts` | đọc hết |
| `invoice-reading.service.ts`, `invoice-reading.types.ts`, `invoice-reading-run.service.ts`, `invoice-reading-invocation.service.ts` | đọc hết |
| `invoice-span.policy.ts`, `invoice-number.policy.ts`, `invoice-sign.policy.ts` | đọc hết |
| `invocation-content.json.ts`, `invoice-reading.dto.ts`, `invoice-reading.controller.ts` | đọc hết |
| `invoice-reconciliation.service.ts`, `reconciliation.policy.ts` | đọc hết |
| `invoice-repair.policy.ts` | chỉ phần đổi (import, export) |
| `invoice-layout.policy.ts` | một phần (dòng 180 → 335); không đổi trong R6 |
| `invoice-reading.repo.ts` | chỉ các dòng `git grep` ra; không đổi trong R6 |
| 6 tệp test, `PROGRESS-AI-90.md` | đọc hết phần đổi |
| FE `invoice-prefill.ts`, `invoice-prefill-review.tsx` | đọc hết |

## Đã chạy ở `8179728a9`

`jest src/modules/ai-assist` 76/76 bộ, 1887/1887; `test:gates` 376/376; `tsc --noEmit`, ESLint, Prettier (tệp đổi), `depcruise` sạch.

`pnpm run arch:check` và `pnpm run test:gates` không chạy được trong worktree: pnpm tự gọi `pnpm install`, định xóa `node_modules` rồi tự hủy vì không có TTY. `node_modules` của `rv-ai` là liên kết tới bản của repo BE chính. Tôi đã kiểm: còn nguyên, test chạy lại vẫn xanh. **Đừng chạy `pnpm run` trong các worktree này**, nhất là khi `CI=true`; gọi thẳng `node_modules/.bin`.

## Chưa làm

CI, nightly; test integration, HTTP; PDF thật qua API; gọi AI thật (nên chưa đo AI trả tổng 0 thường tới đâu); đọc lại `ARCHITECTURE.md` và `docs/rules/*`; không mở `holdout-3`.

`rv-ai` sạch ở `8179728a9`, `rv-bao` sạch ở `8512a0ac9`. Không commit, không push.
