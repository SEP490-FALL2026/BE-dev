# PROMPT cho Neon — `ci-do-1.1`: sửa theo review điều phối (R-1, R-2, R-3) trên hai nhánh đã có

> 13/12/2026 khuya. Căn cứ: [`REVIEW.md`](REVIEW.md) cùng thư mục (đọc trước), lựa chọn của Owner D13-80 → D13-82. Prompt gốc `PROMPT-NEON.md` (`ci-do-1.0`) vẫn áp
> (§5 LUẬT CỨNG, §6 báo cáo, SPEC dọn code 3.1 §7–§8) — prompt này chỉ thêm việc. **Không** mở nhánh mới.

## Thứ tự

1. **Nhánh `fix/ci-do-seed-fx`** (checkout BE của bạn, không phải `coord-1204`): `git fetch origin && git switch fix/ci-do-seed-fx && git pull --ff-only`. Làm U1, U2.
2. **Nhánh `chore/don-code-drop-columns`:** `git switch chore/don-code-drop-columns && git pull --ff-only && git rebase fix/ci-do-seed-fx` (nhánh xếp chồng phải chứa U1, U2;
   xung đột ⟹ dừng phiên). Làm U3. Push bằng `git push --force-with-lease` (chỉ nhánh này, vì rebase).

## Việc

- **U1 — R-3 `merged-migrations.txt` (D13-81).** Nối vào cuối `scripts/verify/merged-migrations.txt`, đúng thứ tự tên, **mọi** thư mục `prisma/migrations/*` có tên
  > `20261216000000_w8_invoice_reconciliation_snapshot` và ≤ `20261231001700_licensing_drop_re_execution` (24 migration `20261217000000_…` → `20261231000200_…` rồi 8 migration A2
  > — kỳ vọng 32 dòng; lấy bằng `ls prisma/migrations`, không gõ tay). **Không** thêm `20261231002000_drop_dead_columns`. Kiểm: `pnpm exec jest test/gates/migration-order.gate-spec.ts`
  > xanh và `pnpm test:gates` xanh. Số dòng thêm khác 32 ⟹ ghi `D-n`, vẫn thêm đúng danh sách theo điều kiện tên ở trên.
- **U2 — R-2 bài `flows` (D13-80).** Trong `test/flows/purchase-invoice.flow-spec.ts`, thay giả định "`today − 2` tháng còn trống" (dòng ~86 và ~138, biến `freeMonth`) bằng
  hàm trong tệp `freeMonthOf(subscriptionId)`: đọc `world.facts` các `service_period_month` của `purchase_invoices` thuộc thuê bao đó **có trạng thái khác `RETURNED`**,
  rồi lấy tháng đầu tiên chưa có trong dãy `today − 2`, `today − 3`, … `today − 6`; không có ⟹ `throw new Error` nêu rõ thuê bao. **Giữ nguyên** mọi kỳ vọng (201, 422 khi không lý do,
  trạng thái, số tiền). **Không** đổi seed. Chạy trên máy: `pnpm exec eslint test/flows/purchase-invoice.flow-spec.ts`, `pnpm typecheck`; `flows` chạy ở nightly.
  Sửa xong mà nightly `flows` vẫn đỏ ở bài này với mã lỗi khác "trùng kỳ" ⟹ dừng phiên, ghi mã lỗi thật vào PROGRESS.
- **U3 — R-1 khôi phục test luật còn sống (D13-82).** Trong `test/integration/requests/access-request-constraints.integration-spec.ts` khôi phục **nguyên văn** từ
  `git show b84b29d8e^:test/integration/requests/access-request-constraints.integration-spec.ts`:
  (a) test `QĐ-109: refuses a payment schedule or a day the money goes out on a new row, and on a change that sets one` (cột `access_requests.payment_schedule`,
  `expected_spend_on` **không** bị pha B xóa; trigger `access_requests_retired_pricing_columns` vẫn chạy); (b) nhánh ép kiểu `column === 'policy' || column === 'payment_schedule'` ⟹ `::jsonb`
  của helper. **Không** khôi phục test `a supplementary file does not keep the day the money goes out any more` (cột đã xóa). Kèm: bỏ `same_person_as_spend = false` thừa ở
  `one-step-routing-migration.integration-spec.ts` (giữ `no_independent_review = false`) — R-4.
- **U4 — PROGRESS.** Sửa câu "`flows` đỏ ngoài phạm vi / đỏ sẵn từ dev" trong `PROGRESS.md` (Phần 1) và `PROGRESS-PHA-B.md` thành nguyên nhân thật (R-2), thêm dòng U1 → U3.

## CI

Sau U1 + U2: push `fix/ci-do-seed-fx`, `gh workflow run ci.yml --ref fix/ci-do-seed-fx` và `gh workflow run nightly.yml --ref fix/ci-do-seed-fx -f ref=$(git rev-parse HEAD)`.
Sau U3: tương tự cho `chore/don-code-drop-columns`. **Đạt** = `ci.yml` xanh 8/8 **và** nightly xanh 6/6 (gồm `flows`) trên SHA cuối của từng nhánh. Đỏ ⟹ SPEC dọn code §8 (3 vòng).

## Báo cáo

Như `ci-do-1.0` §6; mỗi nhánh một dòng `"D:/FPT/FALL2026/NOTE MD/logs.txt"`: `<dd/mm hh:mm> <nhánh> <SHA 7> <CI xanh|đỏ> <nightly x/6> <số D-n>`.
