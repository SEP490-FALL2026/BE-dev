# PROMPT chat Neon 1 — sửa "số tháng đã bắt đầu" = 13 của Request K2 ở màn chi tiết / duyệt chi (05/12/2026)

Người làm: **chat Neon 1** (đã xong gói hóa đơn). Lỗi Owner tìm thấy 05/12, điều phối đã đọc code xác nhận.

## 0. Lỗi

`src/modules/requests/request-view/request-cost-view.service.ts` `termOf` (~dòng 82–84):

```ts
const nextMonths = nextMonthsOf(pricing);                       // suy từ tiền năm sau ÷ giá tháng
const startedMonths = ... currentMonths + nextMonths;           // cộng thẳng
const cut = startedMonths !== null && startedMonths < request.termMonths;
```

- **Xem trước** (`pricing-view.service.ts` `costTermOf`) trả `startedMonths = run.startedMonths` (đếm theo R-39 bằng `termRunOf`, luôn ≤ số
  tháng xin).
- **Xem chi tiết / duyệt chi** suy ngược như trên. Cách cộng này đúng với `K1` (tháng tính theo kỳ: 1 + 11 = 12), nhưng `K2` tính **tháng
  lịch** chạm tới (`calendarMonthsIn`, `QĐ-104k`): bắt đầu giữa tháng thì chạm 13 tháng lịch ⟹ hiện **13 > 12 tháng xin**.
- Tiền mỗi năm (625.000 đ năm 2026, 7.500.000 đ năm 2027) **đúng** — không sửa phần tiền.

## 1. Luật sửa (không đổi nghiệp vụ)

`startedMonths` ở màn chi tiết/duyệt chi phải cùng nghĩa với xem trước: **số tháng đã bắt đầu theo R-39, không vượt số tháng xin**.

- `startedMonths = min(currentMonths + nextMonths, request.termMonths)` (giữ `null` như cũ khi một vế `null`).
- `cut` (cắt theo hợp đồng) giữ cách tính hiện tại nhưng so bằng **tổng trước khi chặn** của `K1`; với `K2` chỉ coi là bị cắt khi tổng tháng
  lịch **nhỏ hơn** số tháng xin (giữ nguyên so sánh `<` trên tổng chưa chặn). Không đọc ngày hôm nay, không thêm cột/migration.
- Ghi `D-n` trong log: "K2 bị cắt hợp đồng đúng 1 tháng có thể không hiện `cutAt` ở màn chi tiết (tháng lịch thừa 1) — chỉ là nhãn
  hiển thị, tiền đúng; nợ sau demo nếu cần lưu ngày bắt đầu".

## 2. Ví dụ nghiệp vụ (bắt buộc thành test, không sửa kỳ vọng)

Giá `K2` 625.000 đ/seat-tháng, `termMonths = 12` trừ khi ghi khác.

| Mã   | Đầu vào                                                                   | Kết quả mong đợi                                                          |
| ---- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| VD-1 | `K2`, mở 02/12/2026, 12 tháng, không cắt (current 1 + next 12 tháng lịch) | `startedMonths = 12`, `cutAt = null`; tiền 625.000 / 7.500.000 giữ nguyên |
| VD-2 | `K2`, mở 01/12/2026 (ngày 1), 12 tháng (current 1 + next 11)              | `startedMonths = 12`, `cutAt = null`                                      |
| VD-3 | `K1`, current 1 + next 11, 12 tháng                                       | `startedMonths = 12` (như cũ)                                             |
| VD-4 | `K1`, hợp đồng cắt: current 1 + next 4, xin 12 tháng                      | `startedMonths = 5`, `cutAt` = ngày hết hợp đồng (như cũ)                 |
| VD-5 | `K2`, hợp đồng cắt rõ: current 1 + next 4 tháng lịch, xin 12              | `startedMonths = 5`, `cutAt` = ngày hết hợp đồng                          |
| VD-6 | Quyền không thời hạn (`termMonths = null`)                                | như cũ: `startedMonths = null`                                            |

## 3. Đột biến bắt buộc (bạn chạy, ghi bảng vào log)

| Mã    | Đổi gì                                               | Phải có test đỏ                  |
| ----- | ---------------------------------------------------- | -------------------------------- |
| MUT-1 | bỏ `min(…, termMonths)` (trả lại cộng thẳng)         | VD-1                             |
| MUT-2 | `min` thành `Math.min(…, termMonths - 1)`            | VD-2 hoặc VD-3                   |
| MUT-3 | `cut` dùng `<=` thay `<`                             | VD-1/VD-3 (`cutAt` phải null)    |
| MUT-4 | `cut` so trên giá trị đã chặn thay vì tổng chưa chặn | VD-5 vẫn đúng; VD-1 `cutAt` null |

Mỗi đột biến: sửa tạm ⟹ chạy spec cạnh file ⟹ `git checkout -- <file>`. Sống ⟹ thêm test tới khi chết; **không** sửa code sản phẩm cho
khớp test.

## 4. Cách làm

- Skill Preflight: `superpowers:test-driven-development` (quy trình), repo `be-quick-check`, `superpowers:verification-before-completion`.
- Nhánh mới từ `origin/dev` (đã có gói hóa đơn #170): `fix/request-k2-started-months`, worktree mới `D:/FPT/FALL2026/Code/fix-k2-months`.
- TDD: VD-1, VD-2, VD-5 đỏ trước trên code cũ (VD-1 hiện ra 13), rồi sửa. Spec `request-cost-view.service.spec.ts` cạnh file.
- LUẬT CỨNG: không đổi nghiệp vụ ngoài mục 1; không đụng phần tiền; không migration; commit tiếng Anh, không attribution; chỉ push nhánh
  này; không mở PR. Quick check (typecheck, lint file sửa, `arch:check`, `rules:check`, `test:gates`, `openapi:export` không drift, unit
  theo file) ⟹ push ⟹ `gh workflow run ci.yml --ref fix/request-k2-started-months` ⟹ log `D:/FPT/FALL2026/NOTE MD/logs-k2-months.txt`:
  `PACKAGE READY sha=… ci=… mut=<n>/<n> killed`.
- Giả định trong prompt sai với code (như lần K1-TERM) ⟹ dừng, ghi `WAITING` + bằng chứng file:dòng.
