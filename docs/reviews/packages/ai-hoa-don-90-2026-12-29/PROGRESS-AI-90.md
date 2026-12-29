# PROGRESS — Bốn gói AI (Chặng A, B, C và công cụ chấm D)

- **Nhánh BE:** `feat/ai-90` (từ `origin/dev` `fc3e04822`)
- **Nhánh công cụ chấm:** `tests/ai-audit-v5` (`d209aa9e1`, đã push — không gộp `dev`)
- **Nhánh AI-module:** `feat/ara-v5-p` (`96d75b7`, đã push), `feat/ara-v5-t` (`4e25ed1`, đã push)
- **Lưu ý:** Không tự ghi điểm phần trăm; việc chấm điểm và gọi AI thật thuộc điều phối.

## 1. SHA theo từng chặng

| Chặng | Phạm vi | SHA |
| --- | --- | --- |
| A — T0 | Tách `invoice-number.policy.ts` | `96b755643` |
| A — T1 | Luật 1→4 và luật 7 | `2d6bc07bb` |
| A — T2 | Luật 6 | `514827bcb` |
| A — T3 | Luật 5 và mã ISO trong `hasNegativeOccurrence` | `f48a4742a` |
| A — T4 | README, rút `mapInvoice`, `PROGRESS-AI-90.md` | `c09aff244` |
| B — 0d | 6 test `G-1..G-6` (không đổi mã sản phẩm) | `8e6277d8c` |
| B — 0e | Chặn câu chèn lệnh §3.6 (`VD-12..15b`, `MUT-7..12`) | *(commit chứa cập nhật này)* |
| C — Lát K | 8 nợ `#152, #117, #122, #11, #119, #109, #120, #121` | *(cập nhật sau Chặng C)* |

## 2. Chặng A — Bảng VD ⟹ test

| Nhóm VD | Tệp test | Kết quả |
| --- | --- | --- |
| `VD-1a..1p`, `VD-2a..2e`, `VD-3a..3f`, `VD-4a..4g` | `src/modules/ai-assist/invoice-reading/repair/invoice-structure.policy.spec.ts` | Xanh (kèm ca 2 dòng trùng mô tả và ca OCR) |
| `VD-5a..5z` (bỏ `5j` không có trong JSON) | `src/modules/ai-assist/invoice-reading/repair/invoice-sign.policy.spec.ts` | Xanh (kèm ca OCR và 3 test killer `MUT-11c`, `MUT-12`, `MUT-14g`) |
| `VD-6a..6d` | `src/modules/ai-assist/invoice-reading/invoice-money-role.policy.spec.ts` | Xanh |
| `VD-7a` | `src/modules/ai-assist/invoice-reading/invoice-reading-run.service.spec.ts` | Xanh |
| `VD-7b` | `src/modules/ai-assist/invoice-reading/prefill/invoice-prefill.policy.spec.ts` | Xanh |
| `VD-7c` | `src/modules/ai-assist/invoice-reading/invoice-b3-vd.service.spec.ts` | Xanh |

Toàn bộ unit `src/modules/ai-assist` sau T3: **64/64 suites, 1430/1430 tests PASS**; `pnpm arch:check` **PASS**.

## 3. Chặng A — Bảng MUT ⟹ test đỏ

| Mã | Test đỏ thực tế |
| --- | --- |
| `MUT-1a` | `VD-1p` |
| `MUT-1` | `VD-1f` |
| `MUT-1b` | `VD-1i` |
| `MUT-1c` | `VD-1j` |
| `MUT-2` | `VD-1m` |
| `MUT-3` | `VD-1n` |
| `MUT-4` | `VD-1o` |
| `MUT-5` | `VD-2c` |
| `MUT-6` | `VD-2d`, `VD-2e` |
| `MUT-7` | `VD-3c` |
| `MUT-7b` | `VD-3f` |
| `MUT-8` | `VD-1l`, `VD-2a`, `VD-2b`, `VD-3a`, `VD-3b`, `VD-7a` |
| `MUT-9` | `VD-4d` |
| `MUT-10` | `VD-4e` |
| `MUT-10b` | `VD-4f` |
| `MUT-10c` | `VD-4g` |
| `MUT-11` | `VD-5d` |
| `MUT-11b` | `VD-5h` |
| `MUT-11c` | `MUT-11c killer` (xem `GAP-A2`) |
| `MUT-12` | `MUT-12 killer` (xem `GAP-A3`) |
| `MUT-13` | `VD-5a`, `VD-5g`, `VD-5i`, `VD-5s`, `VD-5t`, `OCR credit-note` |
| `MUT-14` | `VD-5f` |
| `MUT-14b` | `VD-5k` |
| `MUT-14c` | `VD-5y`, `VD-5z` |
| `MUT-14d` | `VD-5z` |
| `MUT-14e` | `VD-5u` |
| `MUT-14f` (seq / tax) | `VD-5t` / `VD-5s` |
| `MUT-14g` | `MUT-14g killer` (xem `GAP-A4`) |
| `MUT-15` | `VD-6b` |
| `MUT-16` | `VD-6c` |
| `MUT-17` | `VD-6d` (sau khi sửa `allPrices`/`allAmounts` toàn dòng) |
| `MUT-18` | `VD-1l` |

## 4. Bảng GAP

| Mã | Mục | Tệp | Việc thấy | Đề xuất |
| --- | --- | --- | --- | --- |
| `GAP-A1` | INV-90 luật 1(c) | `repair/invoice-structure.policy.ts` | Gói 4 bỏ vào `doubted` các mô tả ở bảng có cột `ĐVT` nhưng chưa nhận ra đơn vị lạ (`cụm`); nếu loại cả `doubted` khỏi ứng viên luật 1 thì `VD-1h`, `VD-1k`, `VD-1p` không bao giờ chạy. | Chỉ loại `g4Repaired` (`marks.repaired.keys()` trước luật 2); vẫn giữ `doubted` trong `protectedPaths` của luật 2/3. |
| `GAP-A2` | MUT-11c (ngoài VD) | `repair/invoice-sign.policy.spec.ts` | Trên `VD-5l`, dòng `Gateway (300.00) 250.00` có `250.00` ngoài ngoặc nên `isCleanCreditRow` chặn trước `isClosedSystem`, khiến `MUT-11c` sống. | Thêm test `MUT-11c killer` (dòng `List price (300.00)` sạch, thiếu `quantity`) — `MUT-11c` đỏ đúng. |
| `GAP-A3` | MUT-12 (ngoài VD) | `repair/invoice-sign.policy.spec.ts` | Trên `VD-5b`, `Old price 264.00` là số tiền dương ngoài ngoặc nên `hasPositiveMoneyOutsideBrackets` (SPEC 1.3) chặn sau khi `MUT-12` bỏ kiểm `hasBad`. | Thêm test `MUT-12 killer` (hóa đơn thường có 1 dòng giảm `(500.000)` + `Tham khảo 500.000`) — `MUT-12` đỏ đúng. |
| `GAP-A4` | MUT-14g (ngoài VD) | `repair/invoice-sign.policy.spec.ts` | Trên `VD-5w`/`VD-5x`, `groupSeparatorOf` trả `null` (trộn `50.00` và `1.250.000`) nên `readMoney("250.000")` trả `null` trước khi tới `hasPositiveMoneyOutsideBrackets`. | Thêm test `MUT-14g killer` (khai `currency: VND` và số `1.000.000`/`2.000.000`/`200.000` đọc được hết) — `MUT-14g` đỏ đúng. |

## 5. Chặng B — `G-1..G-6` và chặn câu chèn lệnh §3.6

- **0d (`8e6277d8c`):** 6/6 test `G-1..G-6` xanh trên mã hiện tại (`analysis-postcheck.policy.spec.ts`, `repair/invoice-repair.policy.spec.ts` — 186/186 tests pass); 6/6 đột biến ở bảng SPEC-ARA-V5 §3.5 đều đỏ đúng test (`G-1`..`G-6`).
- **0e:** `analysis-instruction.policy.ts` + `analysis-postcheck.policy.ts` (`checkedPairs`), 237/237 tests pass (gồm toàn bộ `VD-G4-FIX*.json`, `VD-12` 16 ca, `VD-13` 46 ca, `VD-14/14b/14c`, `VD-15` 8 ca, `VD-15b`, 20.000 ký tự < 1s, Kirin ngoài tên ô).
- **Đột biến §3.6 (13/13 KILLED):** `MUT-7` (`VD-12`), `MUT-8` (`VD-13`), `MUT-8b-verb`/`MUT-8b-silent` (`VD-13`), `MUT-9` (`VD-12`), `MUT-10` (`VD-14`/`VD-14c`), `MUT-10-oneside` (`VD-14c`), `MUT-11-drop` (`VD-15`), `MUT-11-verb`/`MUT-11-field`/`MUT-11-anywhere`/`MUT-11-same` (`VD-13`), `MUT-12` (`VD-15b`).
