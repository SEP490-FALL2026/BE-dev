# Tiến độ gộp `dev` vào `int/d6` (việc B4)

## 1. Mốc nhánh và kiểm chứng

| Mốc | Nhánh | SHA | Backend CI (`ci.yml`) | Backend nightly (`nightly.yml`) |
| --- | --- | --- | --- | --- |
| Dọn cuối R2 | `fix/d6-bao-don-cuoi` | `2f17869ad9a1229d6af514a17817ffd73856c8dc` | [52982773305](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52982773305) (`success`, 9/9) | — |
| `int/d6` sau dọn cuối | `int/d6` | `65c3a20f79a7e358dc6ded0d995f7da5ab034253` | [52989584222](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52989584222) (`success`, 9/9) | [52989588795](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52989588795) (`success`, 7/7) |
| Nguồn `dev` gộp vào | `origin/dev` | `c0765cf00` (`merge-base` `fc3e04822`) | — | — |
| Gộp B4 (merge commit) | `merge/d7-dev-vao-d6` | `c916009cca5e31cce48d0d94acb845b9b4b89a63` | [Lịch sử CI](https://github.com/SEP490-FALL2026/BE-dev/actions/workflows/ci.yml?query=branch%3Amerge%2Fd7-dev-vao-d6) | [Lịch sử nightly](https://github.com/SEP490-FALL2026/BE-dev/actions/workflows/nightly.yml?query=branch%3Amerge%2Fd7-dev-vao-d6) |

Nhánh `merge/d7-dev-vao-d6` tách từ `origin/int/d6` (`65c3a20f7`), gộp `--no-ff origin/dev` (`c0765cf00`). `origin/dev` không có migration mới và không xung đột tệp `src/`. Chỉ đẩy nhánh gộp và chờ điều phối review, **chưa** gộp vào `int/d6`.

## 2. Giải quyết 6 tệp xung đột

| # | Tệp | Cách giải |
| --- | --- | --- |
| 1 | `docs/reviews/packages/d6-don-code-tach-api-2026-12-23/PROGRESS-D6-L1.md` | Giữ cả hai mục cuối tệp: `### Đối chiếu nhánh tích hợp` (`int/d6`, bảng GAP-7 → GAP-10) đứng trước, tiếp theo là `### Kiểm chứng sau khi sửa fixture gia hạn cuối tháng` (`dev`, bảng 6 lượt CI/nightly). |
| 2 | `test/integration/budgets/transfer-grace-sweep-ledger.integration-spec.ts` | Lấy bên `int/d6` (`const { requestId, assignmentId } = await transferFromBeforeRelease();`). Đã kiểm `transferFromBeforeRelease` (dòng 166–208) có đủ `DISABLE/ENABLE TRIGGER USER`, `DELETE FROM budget_commitment_months`, `DELETE FROM budget_commitment_releases`, `UPDATE budget_commitments SET released_minor = 0`, và `UPDATE budget_commitment_months SET released_minor = 0` như bản `dev`; không thiếu gì. |
| 3 | `test/integration/licensing/renewal-term-end.integration-spec.ts` | Cả hai khối xung đột lấy `h.completeExtension(...)` của `int/d6` (đường dẫn gia hạn mới của Đợt 6). |
| 4 | `test/integration/personnel/transfer-money-back.integration-spec.ts` | Chỉ xung đột một dòng chú thích `VD-5`; lấy bên `int/d6` (`legacy K1 12-month right`). |
| 5 | `test/integration/requests/access-request-preview.integration-spec.ts` | So thân hai hàm `k2MonthsInBudgetYear` (`int/d6`) và `k2MonthsInCurrentYear` (`dev`): đều gọi `calendarMonthsIn({ start: today, lastHeldOn: termEndOf(today, months), year: Number(today.slice(0, 4)) })`, kết quả giống hệt nhau mọi ngày trong năm. Xóa khai báo dư `k2MonthsInCurrentYear` (git tự gộp để lại) và giữ `k2MonthsInBudgetYear` ở cả ba điểm gọi. |
| 6 | `test/integration/requests/request-amount-term.integration-spec.ts` | Giữ `const runnerToday = h.today();` vì `beforeAll` của `T-R38` (dòng 238) vẫn dùng biến này; `tsc --noEmit` sạch. |

## 3. Kiểm tra OpenAPI và bước 3, 4

- **Bước 2 (`openapi.json`):** đã chạy `ts-node scripts/dev/export-openapi.ts` (không sửa tay); `git diff --stat -- openapi.json` rỗng (khớp bản tự gộp).
- **Bước 3 (đọc lại bằng mắt 3 tệp `src` tự gộp):**
  - `src/modules/ai-assist/invoice-reading/invoice-reading-run.service.ts:121-123`: `fields.fields.sellerName = sellerNameField(parsed.header.sellerName, parsed.sourceText, textSource);` vẫn được điền ngay sau `mapInvoice(...)`.
  - `src/modules/ai-assist/invoice-reading/invoice-span.policy.ts:156,181`: `invoiceFieldsSchema` vẫn có `sellerName: fieldSchema.optional(),` và `MappedInvoice` có `creditPaper?: true;`.
  - `src/modules/ai-assist/invoice-reading/prefill/invoice-prefill.policy.ts:404,484-488`: `if (!layout.unitPriceBlank) missing.push('unitPriceOriginal');` còn nguyên và tương thích với nhánh `if (input.creditPaper && body.unitPriceOriginal)`.
- **Bước 4 (`git grep` trong `src/`):**
  - `git grep -n creditPaper -- src`: **24 kết quả** trên 7 tệp dưới `src/modules/ai-assist/invoice-reading/`.
  - `git grep -n sellerNameField -- src`: **9 kết quả** trên 3 tệp dưới `src/modules/ai-assist/invoice-reading/`.

## 4. Kiểm chứng cục bộ (Bước 5)

- `tsc --noEmit`: pass (0 lỗi).
- `node scripts/check-rules.mjs`: `BE: 567 files, 4255 links, 0 errors`.
- `arch:docs:check` (`graph.mjs --check`, `routes.mjs --check`): pass.
- `prettier --check` và `eslint` trên 5 tệp integration đã giải xung đột + 3 tệp `src` tự gộp: pass (0 lỗi).
- Trọn bộ unit (`jest --maxWorkers=4`): **1295/1295 suites, 14138/14138 tests PASS**.
- 5 tệp integration giải xung đột trên PostgreSQL 17 cục bộ (`jest.integration.cjs --maxWorkers=2`): **5/5 suites, 67/67 tests PASS** (`access-request-preview`, `request-amount-term`, `renewal-term-end`, `transfer-money-back`, `transfer-grace-sweep-ledger`).

## 5. Bảng GAP

| Mã | Tệp | Việc thấy và quyết định |
| --- | --- | --- |
| GAP-B4-1 | `test/integration/requests/access-request-preview.integration-spec.ts` | Git tự gộp để lại cả hai khai báo `k2MonthsInBudgetYear` (`int/d6`) và `k2MonthsInCurrentYear` (`dev`) mà không đánh dấu xung đột ở phần khai báo (chỉ xung đột 3 điểm gọi). Đã đối chiếu thân hai hàm giống hệt nhau về toán học trên mọi ngày trong năm, xóa khai báo dư `k2MonthsInCurrentYear` và giữ một hàm `k2MonthsInBudgetYear`. |
| GAP-B4-2 | `docs/reviews/packages/d6-don-code-tach-api-2026-12-23/PROGRESS-D6-GOP-DEV.md` | Để SHA cuối của `merge/d7-dev-vao-d6` khớp đúng với SHA chạy CI và nightly (không sửa tệp sau khi chạy CI làm lệch SHA), tệp này dẫn link lịch sử CI/nightly của nhánh `merge/d7-dev-vao-d6`; run ID cụ thể sau khi hoàn tất được báo nguyên văn trong tin báo xong và `NOTE MD/Dot6.txt`. |
