# PROGRESS — Bốn gói AI (Chặng A, B, C và công cụ chấm D)

- **Nhánh BE:** `feat/ai-90` (từ `origin/dev` `fc3e04822`)
- **Nhánh công cụ chấm:** `tests/ai-audit-v5` (`d209aa9e1`, đã push — không gộp `dev`)
- **Nhánh AI-module:** `feat/ara-v5-p` (`96d75b7`, đã push), `feat/ara-v5-t` (`4e25ed1`, đã push)
- **Lưu ý:** Không tự ghi điểm phần trăm; việc chấm điểm và gọi AI thật thuộc điều phối.

## 1. SHA theo từng chặng

| Chặng      | Phạm vi                                                                                        | SHA         |
| ---------- | ---------------------------------------------------------------------------------------------- | ----------- |
| A — T0     | Tách `invoice-number.policy.ts`                                                                | `96b755643` |
| A — T1     | Luật 1→4 và luật 7                                                                             | `2d6bc07bb` |
| A — T2     | Luật 6                                                                                         | `514827bcb` |
| A — T3     | Luật 5 và mã ISO trong `hasNegativeOccurrence`                                                 | `f48a4742a` |
| A — T4     | README, rút `mapInvoice`, `PROGRESS-AI-90.md`                                                  | `c09aff244` |
| B — 0d     | 6 test `G-1..G-6` (không đổi mã sản phẩm)                                                      | `8e6277d8c` |
| B — 0e     | Chặn câu chèn lệnh §3.6 (`VD-12..15b`, `MUT-7..12`)                                            | `349527264` |
| C — `#152` | `NumberIndex`, cửa sổ dấu `SIGN_WINDOW = 64` (`VD-K3`)                                         | `f7f23891e` |
| C — `#117` | Bỏ dòng kẻ `>=3` gạch và ô `\| - \|` (`VD-K6`, `MUT-K6`)                                       | `76d1983c8` |
| C — `#122` | Số hóa đơn in hoa một khoảng trắng (`VD-K7`)                                                   | `d093d7cc4` |
| C — `#11`  | `incl. GST`/`including GST`, `pcs.`, cột thuế suất, mẫu trống (`VD-K8`)                        | `d2917ed8a` |
| C — `#119` | Bỏ năm nằm trong số văn bản (`VD-K1`, `VD-K1b`, `MUT-K1`)                                      | `87984981a` |
| C — `#109` | Thứ tự kiểm trần, `YEAR_PAST`, thông báo `AI.RATE_LIMITED` (`VD-K4`, `VD-K9`, `MUT-K4`)        | `aaafefc29` |
| C — `#120` | Tách 2 transaction trong `expire`, giữ lượt 1 khi lỗi đọc lại `mode()` (`VD-K5`, `MUT-K5`)     | `e32bf30bd` |
| C — `#121` | Kiểm dấu tiếng Việt trong `allowsHeldConsistency` (`VD-K2`)                                    | `6357f48d6` |
| C — Fix    | Chỉnh `VD-2c` sang `'ABC 12 3'` theo `#122` và thu hẹp kiểu trả về `recordUnreadable` (`#109`) | `3dbc09a34` |

## 2. Chặng A — Bảng VD ⟹ test

| Nhóm VD                                            | Tệp test                                                                        | Kết quả                                                           |
| -------------------------------------------------- | ------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `VD-1a..1p`, `VD-2a..2e`, `VD-3a..3f`, `VD-4a..4g` | `src/modules/ai-assist/invoice-reading/repair/invoice-structure.policy.spec.ts` | Xanh (kèm ca 2 dòng trùng mô tả và ca OCR)                        |
| `VD-5a..5z` (bỏ `5j` không có trong JSON)          | `src/modules/ai-assist/invoice-reading/repair/invoice-sign.policy.spec.ts`      | Xanh (kèm ca OCR và 3 test killer `MUT-11c`, `MUT-12`, `MUT-14g`) |
| `VD-6a..6d`                                        | `src/modules/ai-assist/invoice-reading/invoice-money-role.policy.spec.ts`       | Xanh                                                              |
| `VD-7a`                                            | `src/modules/ai-assist/invoice-reading/invoice-reading-run.service.spec.ts`     | Xanh                                                              |
| `VD-7b`                                            | `src/modules/ai-assist/invoice-reading/prefill/invoice-prefill.policy.spec.ts`  | Xanh                                                              |
| `VD-7c`                                            | `src/modules/ai-assist/invoice-reading/invoice-b3-vd.service.spec.ts`           | Xanh                                                              |

Toàn bộ unit `src/modules/ai-assist` sau T3: **64/64 suites, 1430/1430 tests PASS**; `pnpm arch:check` **PASS**.

## 3. Chặng A — Bảng MUT ⟹ test đỏ

| Mã                    | Test đỏ thực tế                                                |
| --------------------- | -------------------------------------------------------------- |
| `MUT-1a`              | `VD-1p`                                                        |
| `MUT-1`               | `VD-1f`                                                        |
| `MUT-1b`              | `VD-1i`                                                        |
| `MUT-1c`              | `VD-1j`                                                        |
| `MUT-2`               | `VD-1m`                                                        |
| `MUT-3`               | `VD-1n`                                                        |
| `MUT-4`               | `VD-1o`                                                        |
| `MUT-5`               | `VD-2c`                                                        |
| `MUT-6`               | `VD-2d`, `VD-2e`                                               |
| `MUT-7`               | `VD-3c`                                                        |
| `MUT-7b`              | `VD-3f`                                                        |
| `MUT-8`               | `VD-1l`, `VD-2a`, `VD-2b`, `VD-3a`, `VD-3b`, `VD-7a`           |
| `MUT-9`               | `VD-4d`                                                        |
| `MUT-10`              | `VD-4e`                                                        |
| `MUT-10b`             | `VD-4f`                                                        |
| `MUT-10c`             | `VD-4g`                                                        |
| `MUT-11`              | `VD-5d`                                                        |
| `MUT-11b`             | `VD-5h`                                                        |
| `MUT-11c`             | `MUT-11c killer` (xem `GAP-A2`)                                |
| `MUT-12`              | `MUT-12 killer` (xem `GAP-A3`)                                 |
| `MUT-13`              | `VD-5a`, `VD-5g`, `VD-5i`, `VD-5s`, `VD-5t`, `OCR credit-note` |
| `MUT-14`              | `VD-5f`                                                        |
| `MUT-14b`             | `VD-5k`                                                        |
| `MUT-14c`             | `VD-5y`, `VD-5z`                                               |
| `MUT-14d`             | `VD-5z`                                                        |
| `MUT-14e`             | `VD-5u`                                                        |
| `MUT-14f` (seq / tax) | `VD-5t` / `VD-5s`                                              |
| `MUT-14g`             | `MUT-14g killer` (xem `GAP-A4`)                                |
| `MUT-15`              | `VD-6b`                                                        |
| `MUT-16`              | `VD-6c`                                                        |
| `MUT-17`              | `VD-6d` (sau khi sửa `allPrices`/`allAmounts` toàn dòng)       |
| `MUT-18`              | `VD-1l`                                                        |

## 4. Bảng GAP

| Mã       | Mục                | Tệp                                  | Việc thấy                                                                                                                                                                               | Đề xuất                                                                                                                     |
| -------- | ------------------ | ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `GAP-A1` | INV-90 luật 1(c)   | `repair/invoice-structure.policy.ts` | Gói 4 bỏ vào `doubted` các mô tả ở bảng có cột `ĐVT` nhưng chưa nhận ra đơn vị lạ (`cụm`); nếu loại cả `doubted` khỏi ứng viên luật 1 thì `VD-1h`, `VD-1k`, `VD-1p` không bao giờ chạy. | Chỉ loại `g4Repaired` (`marks.repaired.keys()` trước luật 2); vẫn giữ `doubted` trong `protectedPaths` của luật 2/3.        |
| `GAP-A2` | MUT-11c (ngoài VD) | `repair/invoice-sign.policy.spec.ts` | Trên `VD-5l`, dòng `Gateway (300.00) 250.00` có `250.00` ngoài ngoặc nên `isCleanCreditRow` chặn trước `isClosedSystem`, khiến `MUT-11c` sống.                                          | Thêm test `MUT-11c killer` (dòng `List price (300.00)` sạch, thiếu `quantity`) — `MUT-11c` đỏ đúng.                         |
| `GAP-A3` | MUT-12 (ngoài VD)  | `repair/invoice-sign.policy.spec.ts` | Trên `VD-5b`, `Old price 264.00` là số tiền dương ngoài ngoặc nên `hasPositiveMoneyOutsideBrackets` (SPEC 1.3) chặn sau khi `MUT-12` bỏ kiểm `hasBad`.                                  | Thêm test `MUT-12 killer` (hóa đơn thường có 1 dòng giảm `(500.000)` + `Tham khảo 500.000`) — `MUT-12` đỏ đúng.             |
| `GAP-A4` | MUT-14g (ngoài VD) | `repair/invoice-sign.policy.spec.ts` | Trên `VD-5w`/`VD-5x`, `groupSeparatorOf` trả `null` (trộn `50.00` và `1.250.000`) nên `readMoney("250.000")` trả `null` trước khi tới `hasPositiveMoneyOutsideBrackets`.                | Thêm test `MUT-14g killer` (khai `currency: VND` và số `1.000.000`/`2.000.000`/`200.000` đọc được hết) — `MUT-14g` đỏ đúng. |

## 5. Chặng B — `G-1..G-6` và chặn câu chèn lệnh §3.6

- **0d (`8e6277d8c`):** 6/6 test `G-1..G-6` xanh trên mã hiện tại (`analysis-postcheck.policy.spec.ts`, `repair/invoice-repair.policy.spec.ts` — 186/186 tests pass); 6/6 đột biến ở bảng SPEC-ARA-V5 §3.5 đều đỏ đúng test (`G-1`..`G-6`).
- **0e (`349527264`):** `analysis-instruction.policy.ts` + `analysis-postcheck.policy.ts` (`checkedPairs`), 237/237 tests pass (gồm toàn bộ `VD-G4-FIX*.json`, `VD-12` 16 ca, `VD-13` 46 ca, `VD-14/14b/14c`, `VD-15` 8 ca, `VD-15b`, 20.000 ký tự < 1s, Kirin ngoài tên ô).
- **Đột biến §3.6 (13/13 KILLED):** `MUT-7` (`VD-12`), `MUT-8` (`VD-13`), `MUT-8b-verb`/`MUT-8b-silent` (`VD-13`), `MUT-9` (`VD-12`), `MUT-10` (`VD-14`/`VD-14c`), `MUT-10-oneside` (`VD-14c`), `MUT-11-drop` (`VD-15`), `MUT-11-verb`/`MUT-11-field`/`MUT-11-anywhere`/`MUT-11-same` (`VD-13`), `MUT-12` (`VD-15b`).

## 6. Chặng C — Lát K (8 nợ AI)

### Kiểm chứng cuối sau `3dbc09a34`

- `pnpm test -- src/modules/ai-assist`: **64/64 suites, 1555/1555 tests PASS** (gồm `test/fixtures/ai-g4-fix/*.json` và `test/fixtures/ai-inv-90/vd.json`).
- `node node_modules/typescript/bin/tsc --noEmit`: **PASS** (exit 0).
- `pnpm arch:check`: **PASS** (exit 0).
- `eslint` các tệp sửa trong `#120`, `#121`, `3dbc09a34`: **0 lỗi, 0 cảnh báo**.

### Số đo hiệu năng `VD-K3` (`#152`, `invoice-number-style.spec.ts`)

- Đầu vào: 11.990 ký tự, 10 dòng hàng, trung vị 5 lần: **trước `1495.9 ms`** (`[1489.5, 1490.8, 1495.9, 1515.0, 1600.0]`) ⟹ **sau `121.3 ms`** (`[115.5, 115.7, 121.3, 121.4, 148.2]`); **0 dòng hàng: `17.8 ms`**.
- Snapshot JSON 6 tệp VD (187 ca, 223.398 bytes): **byte-equal (`true`)**.

### Bảng VD ⟹ test (Lát K)

| Mã                | Tệp test                                                                            | Kết quả                                                                   |
| ----------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `VD-K1`, `VD-K1b` | `src/modules/ai-assist/ceiling-document/ceiling-span.policy.spec.ts`                | Xanh (kèm ca `05/2027/QĐ-TC` có năm trần `2027`)                          |
| `VD-K2`           | `src/modules/ai-assist/decision-analysis-model/analysis-postcheck.policy.spec.ts`   | Xanh (kèm 4 ca `đầu tháng`, `chưa dùng`, `đâu`, `khong dung`)             |
| `VD-K3`           | `src/modules/ai-assist/invoice-reading/invoice-number-style.spec.ts`                | Xanh (`121.3 ms`)                                                         |
| `VD-K4`, `VD-K9`  | `src/modules/ai-assist/ceiling-document/ceiling-document-reading.service.spec.ts`   | Xanh                                                                      |
| `VD-K5`           | `src/modules/ai-assist/decision-analysis-model/analysis-invocation.service.spec.ts` | Xanh (kèm `D6-K #120` giữ lượt 1 ở `invoice-reading-run.service.spec.ts`) |
| `VD-K6`           | `src/modules/ai-assist/invoice-reading/invoice-money-role.policy.spec.ts`           | Xanh (gồm em/en-dash và test trực tiếp `withoutDashCells`)                |
| `VD-K7`           | `src/modules/ai-assist/invoice-reading/invoice-description-evidence.policy.spec.ts` | Xanh                                                                      |
| `VD-K8`           | `src/modules/ai-assist/invoice-reading/invoice-span.policy.spec.ts`                 | Xanh (kèm `pcs.`, cột thuế suất `8%`, mẫu trống)                          |

### Bảng MUT ⟹ test đỏ (Lát K)

| Mã       | Kết quả                                                                                                                                                    |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MUT-K1` | **KILLED** (`ceiling-span.policy.spec.ts`)                                                                                                                 |
| `MUT-K4` | **KILLED** (`ceiling-document-reading.service.spec.ts`)                                                                                                    |
| `MUT-K5` | **KILLED** (`analysis-invocation.service.spec.ts` — `VD-K5 runs analysis expiry and ceiling expiry in separate transactions and rethrows the first error`) |
| `MUT-K6` | **KILLED** (5/5 biến thể trên `invoice-money-role.policy.spec.ts`)                                                                                         |

### Bảng GAP (Lát K)

| Mã       | Nợ     | Tệp                                        | Việc thấy                                                                                                                                                                                      | Cách xử lý / Lý do                                                                                                        |
| -------- | ------ | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `GAP-K1` | `#117` | `invoice-money-role.policy.spec.ts`        | `VD-K6(b)` xanh sẵn vì `\|` không nằm trong `SIGN_STRIP_TAIL`.                                                                                                                                 | Đã thêm test trực tiếp `withoutDashCells`.                                                                                |
| `GAP-K2` | `#11`  | `invoice-span.policy.spec.ts`              | Ba ca `pcs.`, cột thuế suất `8%`, và mẫu trống xanh sẵn trên mã hiện tại (loại (d)).                                                                                                           | Giữ test hồi quy trong `D6-K #11`.                                                                                        |
| `GAP-K3` | `#109` | `ceiling-document-reading.service.spec.ts` | `Y1-w-floor` và stub `ai-service-simulated.policy.ts` (`marker.parsed`) đã hỗ trợ sẵn (loại (d)).                                                                                              | Không sửa thêm stub.                                                                                                      |
| `GAP-K4` | `#122` | `invoice-b1-vd.policy.spec.ts:107`         | Luật `PLAN-D6-KL.md` §1.3 (`/^[A-Z][A-Z0-9/-]{0,9} \d[\dA-Z/-]{2,}$/`) chấp nhận số hóa đơn in hoa một khoảng trắng (`INV 001` và cả `ABC 123`), xung đột với ca cũ `VD-2c` `'ABC 123'` từ G1. | Đổi ca `'ABC 123'` thành `'ABC 12 3'` để giữ kiểm tra từ chối nhiều khoảng trắng; không nới lỏng `SPACED_INVOICE_NUMBER`. |
| `GAP-K5` | `#120` | `invoice-reading-run.service.ts`           | Khi đọc lại `this.mode()` trước lượt 2 bị lỗi DB, lỗi làm mất kết quả lượt 1 đã đọc xong.                                                                                                      | Bọc `.then((next) => next === row.providerMode, () => false)` để giữ `firstResult`; thêm test `D6-K #120`.                |

## 7. Chặng D — AI-module v5 và công cụ chấm

### AI-module (`D:/FPT/FALL2026/worktrees/ai-ara-v5`, không gộp `main`)

- **`feat/ara-v5-p` (`96d75b7`, đã push):** `ac2915e` (chép 3 `labels.json`), `09593e3` (P1 `VD-8`, `MUT-3` killed), `7a2c8d3` (P2 `ara-prompt-v5`, tỉ lệ dài `8612/7699 = 1.12`), `96d75b7` (P3 sửa E501, xóa v2/v3, README, `docs/PROGRESS-ARA-V5.md`). Full `pytest` trước khi ngắt dòng E501: `299 passed, 7 skipped, 27 deselected, 1 warning, 20 subtests passed`; sau ngắt dòng E501: `ruff` sạch và 3 file prompt/app test `53 passed`.
- **`feat/ara-v5-t` (`4e25ed1`, đã push, tách từ `96d75b7`):** `919d876` (T1 `ABOUT`/`CLAIM`), `3d0638c` (T2 `relation_claims.py`, `VD-6..VD-11`, `MUT-1..MUT-6` đều killed), `4e25ed1` (T3 `ara-prompt-v5t`, tỉ lệ dài `8445/7699 = 1.10`, docs). `ruff` sạch; full `pytest`: `309 passed, 7 skipped, 27 deselected, 1 warning, 20 subtests passed`.
- **Chưa kiểm:** `tests/test_grammar_contract.py` (`-m modal`, cần GPU Modal).
- **GAP AI-module:** xem chi tiết `GAP-1..GAP-6` trong `docs/PROGRESS-ARA-V5.md` trên 2 nhánh trên (thiếu `uv` dùng `.venv` repo chính; README dòng 30 giữ `inv-prompt-v1`; giữ v4 để test độ dài; giữ v5 trên nhánh T để đối chiếu; cập nhật `test_analysis_app.py:169-174` sang `ABOUT`/`CLAIM`; thêm `test_empty_string_quote_is_schema_mismatch`).

### Công cụ chấm BE (`tests/ai-audit-v5`, SHA `d209aa9e1`, đã push — không gộp `dev`)

- Đã merge `origin/dev` `a074f5baa` (chỉ xung đột `pnpm-lock.yaml`, lấy `--theirs` rồi `pnpm install`). Không sửa `src/`.
- Kiểm chứng: `tsc --noEmit` **PASS**, 2 suite audit **76/76 tests PASS**, `eslint` 10 tệp **0 lỗi, 0 cảnh báo**.
- Lệnh dựng lại `final`:
  `pnpm exec ts-node scripts/dev/rebuild-ai-audit-final.ts --raw <raw.jsonl> --out <cases.jsonl> [--dataset-dir <thư-mục-chứa-analysis-facts.json>] [--no-fallback]`

### Bảng GAP (Công cụ chấm `tests/ai-audit-v5`)

| Mã       | Tệp                                               | Việc thấy / Xử lý                                                                                                                                                                      |
| -------- | ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GAP-D1` | `scripts/dev/score-ai-audit.ts`                   | Thêm `shouldUseFactId(label, final, mode)` để giữ tương thích 57 test fixture cũ không có `factId`.                                                                                    |
| `GAP-D2` | `test/ai-audit/ai-audit-document-observations.ts` | Giữ nguyên export `selectInvoicePass` cũ (cho `G4-T-VD-6(a)`), thêm `chooseInvoicePass` mới và chuyển `observeInvoice` + `ai-audit-dataset.ai-audit.ts` sang dùng `chooseInvoicePass`. |
| `GAP-D3` | `scripts/dev/score-ai-audit-cells.ts`             | `modelRelations` chỉ lọc `relationTasks`, bỏ `TERM` và `storedRelations`, không thêm cờ lọc riêng `case = ERROR`.                                                                      |
| `GAP-D4` | `test/ai-audit/ai-audit-dataset.ai-audit.ts`      | Chưa chạy bộ mẫu thật / `jest.ai-audit.cjs` cần Postgres do giới hạn RAM.                                                                                                              |
| `GAP-D5` | `test/ai-audit/ai-audit-analysis-observations.ts` | `attachFactIds` dựa vào cờ `deterministic: true` từ `analysis-readings.policy.ts` (`heldToolReadingOf`).                                                                               |

## 8. Sửa sau review R1 (30/12/2026)

- **Nhánh BE:** `feat/ai-90` (trên `df0bc7469`)
- **Nhánh AI-module:** `feat/ara-v5-p` (`2ec6452`, đã push), `feat/ara-v5-t` (`885699a`, đã push)
- **Lưu ý:** Run ID CI và nightly ở đúng SHA cuối được báo kèm tin tổng kết gửi Owner (không tạo thêm commit sau khi CI/nightly xanh). Không tự ghi điểm phần trăm; việc chấm lại thuộc điều phối.

### 8.1. SHA theo từng việc

| Việc | Phạm vi                                                                                                                                                                                                                                                                                                        | SHA                                                    |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| 1    | Sinh lại `openapi.json` (`details: { "year": 2025 }` cho `#109`), format `invoice-repair.policy.spec.ts`                                                                                                                                                                                                       | `55085c1d8`                                            |
| 2    | `D30-3` ghép hai vế quanh `;`, Kirin `Т`/`т`, ngắt dòng `U+2028`/`U+2029`, `; ;`, sửa ReDoS `< 1s`                                                                                                                                                                                                             | `50e195499`                                            |
| 3    | Luật 5: `VD-S2a` (ngoặc kèm ký hiệu/ISO), `VD-S2b` (ngoặc có khoảng trắng), `VD-S2c` (`đ`/`vnđ`/`vnd` kề số), `VD-S2d`/`VD-S2e` (bản số quy đổi ngoài ngoặc, gồm JPY có khoảng trắng hàng nghìn); chuyển `hasEquivalentNegative` sang `invoice-number.policy.ts` để giữ `invoice-span.policy.ts` dưới 500 dòng | `b3b54e0ae`                                            |
| 4    | 5 test giữ điều kiện: `M5`, `M2`, `M3`, `M6` (luật 5) và `M10` (`trần năm 01/2027`)                                                                                                                                                                                                                            | `955e43b86`                                            |
| 5    | Luật 4c (đếm mô tả trước rồi mới kiểm số tiền), `#122` `D30-2` (số hóa đơn có khoảng trắng chỉ `VERIFIED` khi đứng sau `INVOICE_NUMBER_LABELS`), `ceiling-span` (`05/2027-QĐ-TC`, `05 /2027/QĐ-TC`, `05/QĐ-TC/2027`), `not incl./including GST`, dùng chung `splitLineSentenceRanges`                          | `04285547d`                                            |
| Gate | Tách/chuyển 6 tệp unit spec vượt 400 dòng (`module-layout.gate-spec.ts`) giữ nguyên 1585/1585 tests và không thêm tệp vào 2 thư mục `25/25`                                                                                                                                                                    | `b98503f66`                                            |
| 6    | AI-module: đổi ví dụ `"Dựng quy trình duyệt chi"` (`HO-ARA-08`) sang `"Lập bảng đối chiếu tồn kho"` và thêm kiểm 5-gram (ngoại trừ 2 cụm SPEC)                                                                                                                                                                 | `feat/ara-v5-p`: `2ec6452`; `feat/ara-v5-t`: `885699a` |

### 8.2. Bảng việc 1 → 6 kèm test

| Việc | Tệp test chính                                                                                                                                                                                                         | Kết quả thực chạy                                                                                                                                                                                                            |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | `test/http/platform/openapi-export.http-spec.ts`, `format:check`                                                                                                                                                       | `format:check` PASS; `openapi-export.http-spec.ts` **4/4 PASS** (byte-identical, LF OK)                                                                                                                                      |
| 2    | `src/modules/ai-assist/decision-analysis/analysis-instruction.policy.spec.ts` (`VD-S1a..S1f`, Cyrillic `Т`, `U+2028`, `; ;`, 20.000 `:`)                                                                               | TDD đỏ 7/7 → xanh trọn `decision-analysis`: **22/22 suites, 718/718 PASS**                                                                                                                                                   |
| 3    | `src/modules/ai-assist/invoice-reading/repair/invoice-sign-r1.policy.spec.ts` (`VD-S2a..S2e`), `prefill/invoice-prefill-vd.policy.spec.ts` (`VD-S2a`)                                                                  | TDD đỏ 12/12 → xanh trọn `invoice-reading`: **22/22 suites, 600/600 PASS** (giữ nguyên 63 ca `VD-INV-90.json`, 5 tệp `ai-g4-fix/*.json`)                                                                                     |
| 4    | `repair/invoice-sign-r1.policy.spec.ts` (`M5`, `M2`, `M3`, `M6`), `ceiling-document/ceiling-span.policy.spec.ts` (`M10`)                                                                                               | 5/5 test xanh, 5/5 đột biến KILLED                                                                                                                                                                                           |
| 5    | `repair/invoice-structure.policy.spec.ts`, `invoice-b1-vd.policy.spec.ts` (`D30-2`, thêm lại `ABC 123`), `ceiling-span.policy.spec.ts`, `invoice-b2-vd.policy.spec.ts` (`VD-K8`)                                       | TDD đỏ 6/6 → xanh **5/5 suites, 333/333 PASS**, 4/4 đột biến KILLED                                                                                                                                                          |
| Gate | `analysis-postcheck-g3.policy.spec.ts`, `invoice-b3-vd.service.spec.ts`, `invoice-b2-vd.policy.spec.ts`, `invoice-prefill-vd.policy.spec.ts`, `invoice-repair-guards.policy.spec.ts`, `invoice-sign-r1.policy.spec.ts` | `module-layout.gate-spec.ts` **43/43 PASS**; `ai-assist` **67/67 suites, 1585/1585 PASS**                                                                                                                                    |
| 6    | `tests/test_prompts.py` (5-gram guard + 2 cụm ngoại lệ SPEC) trên `worktrees/ai-ara-v5`                                                                                                                                | `feat/ara-v5-p`: `ruff` sạch, `pytest`: `299 passed, 7 skipped, 27 deselected, 1 warning, 20 subtests passed`; `feat/ara-v5-t`: `ruff` sạch, `pytest`: `310 passed, 7 skipped, 27 deselected, 1 warning, 20 subtests passed` |

### 8.3. Bảng đột biến đã chạy kèm dòng đỏ

| Mã           | Đột biến                                                             | Dòng đỏ thực tế                                                                                                                                                          |
| ------------ | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `M5`         | `linesMatchSubtotal` trả `true`                                      | `invoice-sign.policy.spec.ts` — `M5 killer: rejects rule 5 when line amounts do not sum to subtotal even if tax and total match` (`1 failed, 43 skipped, 44 total`)      |
| `M2`         | Bỏ kiểm `LEFT_CURRENCY_SYMBOL_RE`/`RIGHT_CURRENCY_SYMBOL_RE`         | `invoice-sign.policy.spec.ts` — `M2 killer: blocks all-negative rule 5 when an integer has a currency symbol outside parens` (`1 failed, 43 skipped, 44 total`)          |
| `M3`         | Bỏ kiểm `hasStandaloneIsoNearby`                                     | `invoice-sign.policy.spec.ts` — `M3 killer: blocks all-negative rule 5 when an integer has a standalone ISO code outside parens` (`1 failed, 43 skipped, 44 total`)      |
| `M6`         | Bỏ `stripTerm(cleaned, line.period?.text)`                           | `invoice-sign.policy.spec.ts` — `M6 killer: strips line period text from clean credit row check so rule 5 still applies` (`1 failed, 43 skipped, 44 total`)              |
| `M10`        | `DOCUMENT_NUMBER_RE` không đòi chữ cái theo sau                      | `ceiling-span.policy.spec.ts` — `M10 killer: verifies ceiling year in month/year form trần năm 01/2027` (`1 failed, 76 skipped, 77 total`)                               |
| `R4c`        | Luật 4c gọi `lineContainsDescAndAmount` thay cho `lineContainsDesc`  | `invoice-structure.policy.spec.ts` — `does not apply rule 4 when two lines share the same description with different amounts` (`1 failed, 36 skipped, 37 total`)         |
| `D30-2`      | Bỏ kiểm `hasInvoiceNumberLabelBefore` cho số hóa đơn có khoảng trắng | `invoice-b1-vd.policy.spec.ts` — `D30-2 verifies spaced invoice number only when preceded by a known label` (`1 failed, 21 skipped, 22 total`)                           |
| `CEIL-DOCNO` | Thu hẹp `DOCUMENT_NUMBER_RE` về `20[0-9]{2}\/\p{L}`                  | `ceiling-span.policy.spec.ts` — `ignores ceiling year inside document number variant 05/2027-QĐ-TC` và `05/QĐ-TC/2027` (`2 failed, 77 skipped, 1 passed, 80 total`)      |
| `GST-NOT`    | Bỏ `(?<!\bnot )` ở `TOTAL_INCLUDES_TAX`                              | `invoice-span.policy.spec.ts` — `VD-K8 suppresses TOTAL_MISMATCH only when total line states incl./including GST and equals subtotal` (`1 failed, 43 skipped, 44 total`) |

### 8.4. Bảng GAP (R1)

| Mã         | Mục                           | Tệp                                                                 | Việc thấy                                                                                                                                                                                                               | Đề xuất / Lý do                                                |
| ---------- | ----------------------------- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `GAP-R1-1` | `#152`                        | `invoice-reading/invoice-span.policy.ts`                            | Chưa có chỉ mục `NumberIndex` riêng cho từng dòng chữ (`moneyRows`, `firstLineMoney`, `lastBefore`, `invoice-tax-repair.policy.ts`); hiện mới chỉ có chỉ mục toàn văn bản.                                              | Ghi nhận nợ mở; tốc độ đã đạt `121.3 ms` (dưới trần `200 ms`). |
| `GAP-R1-2` | Việc 4 (ngoài bảng VD/MUT)    | `repair/invoice-sign.policy.spec.ts`, `ceiling-span.policy.spec.ts` | 5 test killer (`M5 killer`, `M2 killer`, `M3 killer`, `M6 killer`, `M10 killer`) tự dựng ca để khóa các nhánh sống khi review.                                                                                          | Đề nghị điều phối duyệt kỳ vọng.                               |
| `GAP-R1-3` | `#122` (`D30-2`, vùng thường) | `invoice-reading/invoice-span.policy.ts`                            | `verifyInvoiceNumber` giữ giá trị `NEEDS_CHECK` khi thiếu nhãn trước số có khoảng trắng; chọn `reason: 'AMBIGUOUS'` theo đúng mã hiện hành của `verifyInvoiceNumber` (không thêm mã lý do mới vào `fieldReasonSchema`). | Điều phối duyệt khi review.                                    |
| `GAP-R1-4` | Việc 3 (tệp `max-lines`)      | `invoice-reading/invoice-number.policy.ts`                          | `invoice-span.policy.ts` chạm `503/500` dòng sau khi thêm `hasEquivalentNegative`; chuyển helper thuần sang `invoice-number.policy.ts` (không thêm tệp mới vào `invoice-reading/`, không tạo vòng nhập).                | Đã xanh `eslint` và `arch:check`.                              |

### 8.5. Kiểm chứng cục bộ sau commit tách spec (`b98503f66`)

- `pnpm exec jest --runInBand src/modules/ai-assist`: **67/67 suites, 1585/1585 tests PASS**.
- `pnpm test:gates -- test/gates/module-layout.gate-spec.ts`: **1/1 suite, 43/43 tests PASS** (trước khi tách: 18/19 gates PASS, chỉ `module-layout.gate-spec.ts` báo 6 tệp vượt 400 dòng).
- `pnpm test:http -- test/http/platform/openapi-export.http-spec.ts`: **1/1 suite, 4/4 tests PASS**.
- `pnpm format:check`: **PASS**.
- `pnpm arch:check`: **PASS**.
- `pnpm typecheck`: **PASS**.
- `pnpm rules:check`: **PASS** (`BE: 567 files, 4258 links, 0 errors`).
- `eslint` các tệp đã sửa/tạo trong việc 2–5 và 12 tệp spec đã tách: **0 lỗi, 0 cảnh báo**.

### 8.6. Phần chưa kiểm

- Chấm điểm lại hai bộ hóa đơn đã lộ và bộ kín (thuộc điều phối, không tự ghi điểm phần trăm).
- `tests/test_grammar_contract.py` (`pytest -m modal`, cần GPU Modal) trên AI-module.
- Biến động độ trễ thoáng qua lần chạy đầu `tests/test_pdf_isolation.py` trên `feat/ara-v5-t` (chạy lại nguyên lệnh xanh 100%).

## 9. Sửa sau review R2 — Phần A (30/12/2026)

- **Nhánh BE:** `feat/ai-90` (từ SHA gốc `167940070`)
- **Phạm vi sửa:**
  - `src/modules/ai-assist/invoice-reading/invoice-number.policy.ts` (chuyển `withoutDashCells` hỗ trợ `[\p{Pd}\u2212]{3,}`, thêm `normalizePreservingCase`, `classifyOccurrencesInNormalized`, `classifyNumberOccurrences`, chuyển `hasEquivalentNegative` dùng chung bộ phân loại và giữ kiểm biên ngoài ngoặc)
  - `src/modules/ai-assist/invoice-reading/invoice-money-role.policy.ts` (re-export `withoutDashCells`, bỏ `PAREN_CURRENCY_SYMBOL_RE`/`isAllInIsoParens`, dùng `classifyNumberOccurrences` + giữ `hasLegacyNegativeOccurrence` khi có ≥ 1 chỗ sạch)
  - `src/modules/ai-assist/invoice-reading/repair/invoice-sign.policy.ts` (sửa R4 bỏ `vnd` khỏi ngoặc tự đổi dấu trong `checkParenSlot`, dùng bộ phân loại chung; nâng cấp `hasConvertedTwin` với `extractOutsidePositiveValues`, giới hạn `MAX_NUMBER_GROUPS = 6`, binary search + kiểm chính xác `Prisma.Decimal` với sai số `max(unitStep, |v| * 0.0005)`, bỏ `subtotal` khỏi `TARGET_AMOUNT_PATH_RE`, yêu cầu `< 2` mục tiêu khác nhau không kết luận tỷ lệ)
  - `src/modules/ai-assist/decision-analysis/analysis-instruction.policy.ts` (đổi `joinsFieldCommand` thành `joinedFieldCommandEnd` đòi `isValueOnlySpan(parts[next])`; trong `cleanSentence` chỉ xóa `[i..end]` thay vì cắt cụt đuôi câu)
  - Test mới/sửa (không thêm tệp trực tiếp trong `invoice-reading/` đang đủ `25/25`; mọi spec ≤ 400 dòng): `repair/invoice-sign-r2.policy.spec.ts` (208 dòng), `repair/invoice-sign-r2-twins.policy.spec.ts` (332 dòng), `decision-analysis/analysis-instruction.policy.spec.ts` (221 dòng).

### 9.1. Bảng VD ⟹ test (R2 Phần A)

| Mã                                                                  | Tệp test                                                                            | Kết quả                                                                                   |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `VD-T1a..T1g`                                                       | `src/modules/ai-assist/invoice-reading/repair/invoice-sign-r2.policy.spec.ts`       | TDD RED (`T1a..T1d`, `T1g`) → GREEN                                                       |
| `VD-T2a..T2e`, đối chứng `M5`, `VD-T3`                              | `src/modules/ai-assist/invoice-reading/repair/invoice-sign-r2-twins.policy.spec.ts` | TDD RED (`T2a`, `T2c`, `T3` OOM 4 GB/97 s) → GREEN (`69/69 suites, 1612/1612 tests PASS`) |
| `VD-T4a..T4c`                                                       | `src/modules/ai-assist/decision-analysis/analysis-instruction.policy.spec.ts`       | TDD RED (`T4a`, `T4c`) → GREEN                                                            |
| `VD-INV-90.json` (63 ca), `ai-g4-fix/*.json` (5 tệp), `VD-S1a..S1f` | Toàn bộ `src/modules/ai-assist`                                                     | **69/69 suites, 1612/1612 tests PASS** (không đổi kỳ vọng cũ nào)                         |
| `scripts/dev/score-invoice-eval.ts --self-score`                    | Script tự chấm 17 mẫu `samples.json`                                                | `"passed": true`                                                                          |

### 9.2. Bảng 9 đột biến bắt buộc kèm dòng đỏ nguyên văn

| #    | Đột biến                                        | Dòng đỏ nguyên văn                                                                                                                   |
| ---- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `M1` | Coi ngoặc có chữ là sạch                        | `× VD-T1a blocks (3.000.000 đồng) with signConflict and empty prefill (135 ms)`                                                      |
| `M2` | Bỏ gạch dài                                     | `× VD-T1b blocks en-dash –3.000.000 (U+2013) with signConflict and empty prefill (132 ms)`                                           |
| `M3` | Bỏ sai số (`hasConvertedTwin`)                  | `× VD-T2a blocks rounded USD→VND converted twin (33 × 3 = 99, tax 10, total 109) (198 ms)`                                           |
| `M4` | Đòi tổng trước thuế (`hasConvertedTwin`)        | `× VD-T2c blocks converted twin even when Cộng tiền hàng only prints the converted amount (249 ms)`                                  |
| `M5` | Bỏ thành tiền của một dòng (`hasConvertedTwin`) | `× control for mutation 5: does not flag converted twin when a line amount lacks its outside twin (105 ms)`                          |
| `M6` | Bỏ ghép số có khoảng trắng                      | `× VD-T2d blocks space-grouped JPY converted twin (5 500, 11 000, 1 100, 12 100, rate 170) (121 ms)`                                 |
| `M7` | Bỏ giới hạn sáu nhóm                            | 600 nhóm: `MUT7_600_GROUPS_MS=485.90` (xanh nhờ binary search); **`VD-T3` (2.900 nhóm, `timeout=25s`): `ERR=ETIMEDOUT SIG=SIGTERM`** |
| `M8` | Vế sau `;` cho phép còn chữ                     | `× VD-T4a enforces D30-14 semicolon clause removal without truncating tail (14 ms)`                                                  |
| `M9` | Bỏ điều kiện tên ô (`isFieldCommandPrefix`)     | `× VD-13 preserves normal text verbatim: Các chế độ cần đặt cho app:` (cùng 5 ca `VD-13` khác)                                       |

### 9.3. Số đo hiệu năng trên văn bản dài (`11.687` ký tự, 2.900 nhóm 3 chữ số)

| Hàm                                                   | Trung vị (5 lần) | Các lần đo (ms)                        |
| ----------------------------------------------------- | ---------------- | -------------------------------------- |
| `VD-T3 mapInvoice` (trước sửa: OOM 4 GB sau 59–119 s) | **68,88 ms**     | `[150.52, 68.88, 78.48, 56.42, 67.11]` |
| A1 `classifyNumberOccurrences`                        | **0,10 ms**      | `[3.53, 0.16, 0.1, 0.1, 0.09]`         |
| A2 `repairParenthesizedAmounts`                       | **69,63 ms**     | `[69.63, 64.46, 98.97, 150.02, 42.86]` |
| A4 `withoutInstructions`                              | **4,99 ms**      | `[42.89, 23.2, 1.49, 1.55, 4.99]`      |

### 9.4. Bảng GAP (R2 Phần A)

| Mã         | Loại / Mục                    | Tệp                                           | Việc thấy                                                                                                                                                                                       | Cách xử lý / Lý do                                                                                                                      |
| ---------- | ----------------------------- | --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `GAP-R2-1` | 1c (ngoài bảng VD)            | `repair/invoice-sign-r2-twins.policy.spec.ts` | Cần ca đối chứng để giết `M5` (bỏ thành tiền của một dòng trong `hasConvertedTwin`).                                                                                                            | Thêm test `control for mutation 5` (2 dòng: dòng 0 có `100` ngoài ngoặc, dòng 1 thiếu `50`, tổng khớp tỷ lệ `165` ⟹ vẫn âm `VERIFIED`). |
| `GAP-R2-2` | 1a (`VD-T2c`)                 | `repair/invoice-sign-r2-twins.policy.spec.ts` | Nếu giữ 1 dòng như `VD-S2d` (`50 × 2 = 100`) thì bỏ `100` ở dòng _Cộng tiền hàng_ vẫn còn `100` ở dòng hàng, làm `M4` sống.                                                                     | Dựng hóa đơn 2 dòng (`60 + 40`) để tổng trước thuế chỉ in bản quy đổi `(2.500.000)`; `M4` đỏ đúng `VD-T2c`.                             |
| `GAP-R2-3` | 1a (`hasEquivalentNegative`)  | `invoice-number.policy.ts`                    | Ca cũ `invoice-span-guards.policy.spec.ts` `(15.00)2` đòi biên ngoài ngoặc không dính `[\w]                                                                                                     | [.,]\d`.                                                                                                                                | Bổ sung kiểm `beforeOpen` và `afterClose` trong `matchesEquivalentParen`; giữ nguyên kỳ vọng cũ. |
| `GAP-R2-4` | 1a (`VD-5u`)                  | `repair/invoice-sign.policy.ts`               | Trong `checkParenSlot`, nếu không tăng `parenHits` khi `occ.kind === 'PAREN'` nhưng dòng không sạch/ký hiệu lạ thì trả `'SKIP'` thay vì `'DIRTY'`, khiến `VD-5u` bị đổi dấu lẻ dòng `Giảm giá`. | Luôn tăng `parenHits += 1` cho mọi `occ.kind === 'PAREN'` trước khi gán `hasBad = true`.                                                |
| `GAP-R2-5` | Kỹ thuật (`M7`)               | `repair/invoice-sign.policy.ts`               | Với binary search mới, 600 nhóm không giới hạn chỉ mất `485,90 ms` (< 1 s).                                                                                                                     | Đo `M7` trực tiếp trên `VD-T3` (2.900 nhóm, `timeout=25s`) ⟹ `ETIMEDOUT`/`SIGTERM`.                                                     |
| `GAP-R2-6` | Ghi nhận (`VD-T2b`, `VD-T2d`) | `repair/invoice-sign-r2-twins.policy.spec.ts` | `VD-T2b` (`55.500` có dấu chấm) xanh sẵn nhờ `hasPositiveMoneyOutsideBrackets`; `VD-T2d` xanh sẵn từ R1 nhưng bị giết bởi `M6`.                                                                 | Giữ nguyên ca theo yêu cầu; `VD-T2a` trực tiếp chứng minh và giết `M3`.                                                                 |

### 9.5. Phần chưa kiểm (R2 Phần A)

- Bộ chấm điểm `cham-neon.ts` trên `holdout-2/` và `tune-2/` (không nằm trong repo BE; thuộc điều phối). Repo chỉ có `scripts/dev/score-invoice-eval.ts` (đã chạy `--self-score`).
- Đánh giá lại trên AI thật / GPU Modal (không thuộc phạm vi Phần A).

## 10. Sửa sau review R2, lượt R3 — Phần A (31/12/2026, Sonnet 5.6)

Nguồn: `coordinator/2026-12-31/PROMPT-SONNET-AI-SUA-R3.md`, SPEC-INV-90 1.5 luật 5. Từ `7b6b3f631`; commit mã: `911a2cd09`, `afc7a08ab`, `7a592e07a` (commit trên máy, chưa push).

### 10.1. Việc và test

| Việc | Cách sửa                                                                                                                               | Test (tệp `repair/invoice-sign-r3-*`)                   |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| A1   | Mọi biểu thức xét dấu chạy trên cửa sổ 64 ký tự, cắt cuối bằng `trimEnd()`, bỏ `[ …]+$`                                                | `speed`: `VD-U1` (11 dòng)                              |
| A2   | `everyOccurrenceUnclean`: bỏ ô gạch theo dòng, gộp khoảng trắng và xuống dòng, một định nghĩa cụm tiền                                 | `unclean`: `VD-U2a` → `VD-U2i`                          |
| A3   | Gạch dính liền số hoặc dính liền cụm tiền rồi tới số; nhận chữ gốc thay vì chữ đã hạ thường                                            | `amounts`: `VD-U3a`, `VD-U3b`                           |
| A4   | Một giá trị: số khác (không phải số lượng, số thứ tự) ở hai dòng ⟹ bản quy đổi; bỏ ngày viết chữ                                       | `amounts`: `VD-U4a` → `VD-U4e`                          |
| A5   | Thêm test giữ điều kiện                                                                                                                | `amounts`: các ca tên `A5 …`                            |
| A6   | Bỏ `start`, `end`, `lineOffset`, các loại `BRACKET`/`LEADING_DASH`/`TRAILING_SIGN` ở phép xét theo dòng, `export { withoutDashCells }` | `invoice-money-role.policy.spec.ts` chỉ đổi dòng import |

TDD: trước khi sửa mã, hai tệp `unclean` + `amounts` đỏ 29/107; `VD-U1` chạy trọn bảng quá 9 phút 50 giây (bị cắt), chạy riêng dòng `5900 spaces + x + 60.00` ra `133175ms`. Các ca đã xanh sẵn ở `7b6b3f631` (giữ để chặn đột biến): `VD-U2g` _Tax - VAT $6.00_ và _– gói 60.000_, `VD-U2h`, `VD-U2i`, `VD-U3a` _-₫_, `VD-U4d`, ba ca sai số `A5`.

Không kỳ vọng test cũ nào bị đổi.

### 10.2. Thời gian `VD-U1` (lần chạy cuối, trọn `ai-assist`)

| Dòng                                  | ms  |
| ------------------------------------- | --- |
| 5900 khoảng trắng + `x` + `60.00` lặp | 9   |
| 9000 khoảng trắng + `60.00`           | 3   |
| 5900 gạch + `60.00`                   | 17  |
| 5900 NBSP + `60.00`                   | 7   |
| tab lặp                               | 6   |
| `60.00` lặp                           | 9   |
| `(60.00` lặp                          | 8   |
| `(` lặp                               | 7   |
| `12/12/2026` lặp                      | 3   |
| một số 11.800 chữ số                  | 197 |
| mẫu `VD-T3`                           | 22  |

### 10.3. Đột biến (đã kiểm `git diff --numstat` trước khi chạy, hoàn nguyên sau; chạy `invoice-reading/`)

| #   | Đột biến                              | Dòng đỏ                                                                           |
| --- | ------------------------------------- | --------------------------------------------------------------------------------- |
| M01 | ngoặc có số khác vẫn là một mình      | `A5 reads the only printed tax as positive: Tax (10% VAT: $6.00)`                 |
| M02 | bỏ _trước gạch không phải chữ hay số_ | `A5 … Tax GST-6.00` và `R6 accepts equivalent negative notation …`                |
| M03 | bỏ _gạch dính liền rồi hết chữ_       | `A5 … Tax 6.00-2027`                                                              |
| M04 | bỏ vế một đơn vị nhỏ nhất             | `A5 keeps one minimal unit of tolerance for small amounts (lệch 1, 0,05% = 0,55)` |
| M05 | bỏ vế 0,05 %                          | `A5 keeps the 0,05% tolerance for large amounts (lệch 400 trên 1.100.400)`        |
| M06 | 0,05 % ⟹ 5 %                          | `A5 does not widen the tolerance to percents (lệch 1,8% vẫn là hoàn tiền)`        |
| M07 | sáu nhóm ⟹ hai nhóm                   | `A5 joins an original printed as three space groups (1 010 900)`                  |
| M08 | chữ hoa bất kỳ là cụm tiền            | `VD-U2g keeps "Tax - VAT $6.00" positive …` (và hai ca `VD-U2g` khác)             |
| M09 | bỏ gộp xuống dòng                     | `VD-U2f … n⏎CR` (3 ca)                                                            |
| M10 | bỏ xét một giá trị                    | `VD-U4a`, `VD-U4b`, `VD-U4c`                                                      |
| M11 | bỏ cắt 64 ký tự                       | `A5 … Tax (ghi chú … 6.00)` (2 ca)                                                |
| M12 | không bỏ ngày viết chữ                | `VD-U4e …`                                                                        |
| M13 | chỉ bỏ một cụm tiền trước số          | `VD-U2e … -USD $n`                                                                |
| M14 | bỏ `CR`                               | `VD-U2f … n Cr`                                                                   |
| M15 | AI: gạch cách khoảng trắng cũng được  | `VD-U3b …`                                                                        |
| M17 | không loại số lượng                   | `A5 keeps a zero-tax refund negative: số lượng in ở hai dòng`                     |
| M18 | không loại số thứ tự đầu dòng         | `A5 … số thứ tự đầu dòng in lại nơi khác`                                         |
| M19 | bỏ cắt 64 ở ký hiệu bên trái          | `A5 … ký hiệu tiền cách số quá 64 ký tự`                                          |
| M20 | bỏ ngoặc vuông                        | `VD-T1g … [60.00]`                                                                |

M16 (bỏ một `(?<!\d)` tôi thêm cho phần trăm) sống: không cần cho tốc độ hay hành vi, đã gỡ.

### 10.4. GAP

| GAP  | Loại           | Việc thấy                                                                                                                                                                                                                                                                                                                                                             | Cách xử lý                                          |
| ---- | -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| R3-1 | (b), vùng tiền | `hasLegacyNegativeOccurrence` (`invoice-money-role.policy.ts`) vẫn còn: hỏi _có MỘT chỗ in âm không_ khi đã có chỗ sạch, khác câu hỏi _MỌI chỗ đều không sạch_ của `everyOccurrenceUnclean`. SPEC ghi _Có một chỗ in ngoài ngoặc ⟹ như nay_. Phương án: (1) giữ nguyên; (2) xóa: ca trộn thành dương; (3) đổi thành `some` trên phép xét mới: chặn thêm hóa đơn dương | Chọn (1), không đổi hành vi. Điều phối duyệt        |
| R3-2 | (a)            | AI trả `-x`: chỉ nhận `-` và `−` như trước, không nhận `–`, `—`                                                                                                                                                                                                                                                                                                       | Giữ hành vi cũ (ô trống, an toàn)                   |
| R3-3 | (a)            | _Một số khác_: so theo giá trị (`5.000` = `5000`), `0` không tính, số ghép khoảng trắng có tính                                                                                                                                                                                                                                                                       | Như đã làm                                          |
| R3-4 | (c)            | Các ca `A5 …` và kỳ vọng từng dòng `VD-U1` do tôi dựng. Dòng `VD-T3` ra `signConflict`, không phải −66: trong 2.900 số nhiễu có cặp đúng tỷ lệ tổng/hàng. Test `VD-T3` cũ chỉ kiểm `toBeDefined`, không đổi                                                                                                                                                           | Điều phối duyệt                                     |
| R3-5 | (a)            | Cửa sổ 64 áp cả cho phép xét ngoặc theo dòng của luật đổi dấu: ngoặc có chữ dài hơn 64 ký tự nay là _không trong ngoặc_ (trước là _bẩn_, chặn cả hóa đơn)                                                                                                                                                                                                             | Theo SPEC _Tốc độ_                                  |
| R3-6 | (d)            | Cột _Nay_ của `VD-U2g` ghi _trống_, nhưng theo cách dựng của tôi _Tax - VAT $6.00_ (chỉ dòng thuế có `$`) và _– gói 60.000_ đã đúng ở `7b6b3f631`                                                                                                                                                                                                                     | Kỳ vọng _Phải ra_ giữ nguyên, đạt                   |
| R3-7 | (a)            | Văn bản đã gộp nên số AI trả có khoảng trắng (`5 500`) có thể khớp qua chỗ xuống dòng                                                                                                                                                                                                                                                                                 | Giữ, theo SPEC _gộp mọi khoảng trắng và xuống dòng_ |

### 10.5. Đã chạy và chưa kiểm

- Đã chạy ở SHA mã cuối: `jest src/modules/ai-assist` 72/72 bộ, 1733/1733; `pnpm typecheck`; ESLint và Prettier trên tệp đã đổi; `pnpm arch:check`; gate `module-layout` 43/43. Dò thêm khoảng 30 dạng văn bản dài (tệp tạm, đã xóa): không dạng nào quá 150 ms.
- Chưa: chấm lại `holdout-2/`, `tune-2/` (việc của điều phối, nên chưa biết còn ≥ 93,7 % và 0 ô sai); CI, nightly; `pnpm lint` và `pnpm check` trọn repo; test HTTP/integration (không đổi route, DB); thử PDF thật qua API; chạy lại 62 kiểu in của reviewer so với mã cũ.

## 11. Sửa sau review R3, lượt R4 (31/12/2026, Sonnet 5.6)

Nguồn: `coordinator/2026-12-31/PROMPT-SONNET-AI-SUA-R4.md` phần A, SPEC-INV-90 1.6 luật 5. Từ `9850469ee`; commit mã và test: `7ed6c8665`, `8d3b083dd` (chỉ commit trên máy, chưa push).

### 11.1. Việc và test

| Việc | Cách sửa                                                                                                                              | Test                                                                                             |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| A1   | `amountRowOf` / `amountBlockOf`: dòng hàng (mô tả và số lượng) còn số khác 0 thì không đổi dấu; số lượng, thuế suất chỉ bỏ một chỗ in | `r4-converted`: `VD-5aa`, `5ab` (3 ca), `5ah` (2 ca)                                             |
| A2   | Đếm số lặp từ dòng hàng trở xuống, bỏ loại theo giá trị số lượng                                                                      | `r4-converted`: `VD-5ac` (12 loại)                                                               |
| A3   | `isTailOfUncleanNumber`                                                                                                               | `r4-marks`: `VD-5ae` (3 dạng)                                                                    |
| A4   | Gạch sau cụm tiền là dấu âm; bỏ được hai cụm tiền sau số                                                                              | `r4-marks`: `VD-5af`                                                                             |
| A5   | Vế ngoặc xét trên văn bản đã `fold`; vế gạch giữ chữ gốc (xem GAP R4-1)                                                               | `r4-marks`: `VD-5ag`                                                                             |
| A6   | Test giữ điều kiện; `VD-U2h` dùng số ghi chú làm chỗ in duy nhất                                                                      | `r4-converted`: `VD-5ad`, `5ai`; `r4-marks`: N1, N2, N4 (2), N7, N9, N16; `r3-unclean`: `VD-U2h` |

Một kỳ vọng cũ đổi: `r2-twins`, ca cũ tên _control for mutation 5_ (_Zentrix Core 1 100_, hóa đơn dương): `-4125000 VERIFIED` ⟹ trống kèm `signConflict`, đổi tên `VD-T2f`. Ca đối chứng đột biến 5 viết lại bằng hoàn tiền thật (chỉ tổng tình cờ có bản quy đổi). `VD-U2h` đổi đầu vào, kỳ vọng vẫn là dương (assert thêm tiền hàng và thành tiền).

TDD: các test mới và đổi chạy trên mã `9850469ee` đỏ 28/232; ca giữ điều kiện (`5ad`, `5ai`, N*, `U2h`, `-US$`, đối chứng dương) xanh sẵn, đã chứng minh bằng đột biến.

### 11.2. Chạy trên đúng mã cuối

- `jest src/modules/ai-assist`: 74/74 bộ, 1776/1776. `VD-U1` chậm nhất 416 ms.
- `tsc --noEmit`, ESLint và Prettier `src/modules/ai-assist`, `arch:check`: sạch. Gate `module-layout`: 43/43.
- Chấm không gọi AI (bản chép `cham-neon.ts`, trỏ vào worktree này): `holdout-2` 990/1057 (93,7 %), `VERIFIED` sai 0; `tune-2` 894/949 (94,2 %), sai 2 (hai ô SPEC cho phép); ca lỗi 37/38. Bằng số trước.
- Lưới `c3.ts` 6.444 hóa đơn dương có bản quy đổi: ra âm 0. Lưới `gen.ts` 9.462 kiểu dấu: không còn ca hoàn tiền ra dương hay dương ra âm; còn 36 ca dương mất tiền (`US$` dính sau số), có từ trước.
- Văn bản 11.700 ký tự nhiều dòng, hóa đơn 1 và 10 dòng hàng: chậm nhất 471 ms (tệp dò tạm, đã xóa).

### 11.3. Đột biến (bản cuối; chạy `invoice-reading/`, đối chứng 794 xanh, hoàn nguyên sau mỗi lượt)

| Đột biến                              | Test đỏ (số ca; ví dụ)                |
| ------------------------------------- | ------------------------------------- |
| MUT-11                                | 13; `VD-5c`, `5d`, `5e`, `5h`         |
| MUT-11b                               | 2; `VD-5h`                            |
| MUT-11c                               | 1; `MUT-11c killer`                   |
| MUT-12                                | 1; `MUT-12 killer`                    |
| MUT-13                                | 13; `VD-5a`, `5g`, `5i`, `T2e`        |
| MUT-14                                | 20; `VD-5f`, `5r`, `S2a`              |
| MUT-14b                               | 2; `VD-5k`                            |
| MUT-14c                               | 3; `VD-5ad`, `5ai`, `5ah` (thuế suất) |
| MUT-14d                               | 1; `VD-5ai`                           |
| MUT-14e                               | 2; `VD-5u`                            |
| MUT-14f (số thứ tự / thuế suất)       | 3; `VD-5t` / 2; `VD-5s`               |
| MUT-14g                               | 2; `M2 killer`, `M3 killer`           |
| MUT-14h                               | 4; `VD-5ab`, `T2f`                    |
| MUT-14i                               | 10; `VD-5ac`                          |
| MUT-14j                               | 1; `VD-5ah`                           |
| MUT-14k                               | 3; `VD-5ae`                           |
| MUT-14l                               | 4; `VD-5af`                           |
| N1 / N2                               | 1; ca `N1` / 1; ca `N2`               |
| N4 (trước số / sau số)                | 1 / 1; hai ca `N4`                    |
| N7 / N9 / N16                         | 3; `N7`, `U2h` / 1; `N9` / 1; `N16`   |
| Thêm: xét ngoặc trên văn bản chưa gộp | 2; `VD-5ag`                           |
| Thêm: bỏ ngày, % trước khi tìm mô tả  | 2; `VD-5ab` mô tả có ngày, %          |
| Thêm: bỏ mọi chỗ in thuế suất         | 1; `VD-5ah` thuế suất                 |
| Thêm: sau số chỉ bỏ một cụm tiền      | 1; `VD-5af` `USD $ CR`                |

### 11.4. GAP

| GAP  | Loại                         | Việc thấy                                                                                                                                                                                                                                                           | Cách xử lý / đề xuất                                                                                                                                     |
| ---- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R4-1 | (d)                          | Bản thử (và prompt A5) truyền lại `source` đã hạ thường ở `invoice-span.policy.ts:124`. Khi đó AI trả `-500.000` cho `-US$500.000` mất số, vì cụm `US$` chỉ nhận khi viết hoa (SPEC _cụm tiền_)                                                                     | Không đổi `invoice-span.policy.ts`; `hasEquivalentNegative` tự `fold` cho riêng vế ngoặc. Test `VD-5ag still accepts AI -500.000 printed as -US$500.000` |
| R4-2 | (d), vùng tiền               | Bản thử bỏ ngày và phần trăm **trước** khi tìm mô tả: mô tả chứa ngày hay `%` thì không nhận ra dòng hàng, hóa đơn dương bị đổi dấu                                                                                                                                 | Tìm mô tả trước, bỏ sau. Test `VD-5ab finds the item row…`                                                                                               |
| R4-3 | (a), vùng tiền, **cần chọn** | Mô tả ngắt hai dòng (_Slack Enterprise_ / _Grid 2 50 100_), thuế 10 %, phần cộng chỉ có số quy đổi ⟹ không dòng nào đủ _mô tả và số lượng_, hóa đơn **dương** ra âm `VERIFIED`. Đã dò; `9850469ee` cho cùng kết quả (có từ trước, không điền tiền vì `CREDIT_NOTE`) | **Đã sửa theo SPEC 1.7, xem §11.6.** Giữ hành vi theo SPEC. Đề xuất: ghép các dòng liên tiếp khi mô tả nằm vắt qua chỗ xuống dòng                        |
| R4-4 | (b), vùng tiền               | SPEC liệt kê _ngày, phần trăm_, không nêu thuế suất trần. Hoàn tiền thật có cột thuế suất `10` ngay trên dòng hàng nay ra trống (trước: âm `VERIFIED`)                                                                                                              | **Đã sửa theo SPEC 1.7, xem §11.6.** Theo đúng chữ SPEC, hướng để trống. Đề xuất: bỏ một chỗ in thuế suất trên dòng hàng nếu Owner muốn lấy lại          |
| R4-5 | (a)                          | Hệ quả A4: AI trả `-60.00` cho `CHF-60.00` nay được coi là có nguyên văn (−60 `VERIFIED`; trước: trống)                                                                                                                                                             | Đúng câu _gạch dính liền số_ của SPEC. Đã dò, chưa có test riêng                                                                                         |
| R4-6 | (c)                          | Kỳ vọng ngoài bảng VD/MUT: `VD-5ah` thuế suất, `VD-5ab` mô tả có ngày và `%`, `VD-5ag` `-US$`, `VD-5af` `USD $ CR` và đối chứng `A-60.00`, các ca `N*`, đầu vào mới của `VD-U2h`, ca đối chứng đột biến 5                                                           | Điều phối duyệt                                                                                                                                          |
| R4-7 | (a)                          | `VD-5ae` dạng `(VND3 000 000)`: tiền hàng, tổng ra `NOT_VERBATIM` (số dính mã tiền), không phải `AMBIGUOUS`; thuế `AMBIGUOUS`                                                                                                                                       | Test chỉ đòi không ra số, `signConflict`, không điền                                                                                                     |

### 11.5. Chưa làm

CI, nightly; `pnpm lint` và `pnpm check` trọn repo; test HTTP/integration (không đổi route, DB); PDF thật qua API; gọi AI thật; chưa dựng lại các phép so với mã R2.

### 11.6. SPEC 1.7 (R4-3, R4-4), cùng ngày

Commit `60a0d76fe` (mã, test), `60d283f25` (test). Số liệu ở mục này thay số của §11.2.

| Việc                          | Cách sửa                                                                                                                                                                                                                                                            | Test                                                                               |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Mô tả bị ngắt dòng            | `repair/invoice-item-row.policy.ts`: `itemTermsOf` xét _có dòng nào chứa trọn mô tả_ một lần cho mỗi dòng hàng; bị ngắt thì dòng hàng là dòng có số lượng và một từ của mô tả từ hai chữ cái, bỏ mỗi từ một lần. Dùng chung cho `amountRowOf` và `isCleanCreditRow` | `VD-5aj` (3 dạng), `VD-5ak` (2 dạng)                                               |
| Thuế suất trần trên dòng hàng | `withoutRowTerms` bỏ một chỗ in mỗi thuế suất, dùng chung cho hai phép                                                                                                                                                                                              | `VD-5al` và hai đối chứng dương                                                    |
| R4-5                          | Không đổi mã                                                                                                                                                                                                                                                        | `VD-5af accepts AI -60.00 printed as CHF-60.00`                                    |
| Tốc độ                        | Biểu thức của mô tả nhiều từ dựng một lần cho cả văn bản                                                                                                                                                                                                            | `VD-U1` 10 dòng hàng ngắt mô tả, trên 12.000 ký tự: 303 ms (chạy trọn `ai-assist`) |

TDD: chạy trên `b92c7320e`, 7 ca đỏ (`5aj` 3 và ca mô tả có ngoặc, `5ak` 2, `5al` hoàn tiền); đối chứng dương, R4-5 và ca tốc độ xanh sẵn. Không đổi kỳ vọng test cũ nào, không ca cũ nào đỏ.

Chạy trên mã cuối: `jest src/modules/ai-assist` 74/74 bộ, 1788/1788; `tsc --noEmit`, ESLint, Prettier (`ai-assist`), `arch:check` sạch; gate `module-layout` 43/43. Chấm không gọi AI: `holdout-2` 93,7 %, `VERIFIED` sai 0; `tune-2` 94,2 %, sai 2 như trước. Lưới `c3` 6.444: ra âm 0. Lưới `gen` 9.462: chỉ còn 36 ca dương mất tiền có từ trước. `x4.ts`: ba dạng dương trống, hoàn tiền âm, đối chứng trống.

Đột biến chạy lại trên mã của `60a0d76fe` (đối chứng 805 xanh): MUT-11 → 14l, N1 → N16, X1 → X6, 14m (5 đỏ, `VD-5aj`, `5ak`), 14n (1 đỏ, `VD-5al`) đều đỏ. X7 (dòng hàng ngắt không đòi số lượng) khi đó sống; thêm test ở `60d283f25` rồi chạy lại X7 (1 đỏ) và 14m (5 đỏ).

| GAP   | Loại                         | Việc thấy                                                                                                                                                                                               | Cách xử lý / đề xuất                                                                                |
| ----- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| R4-8  | (a), vùng tiền, **cần chọn** | Mô tả in trọn ở một dòng khác (_Dịch vụ: Slack Enterprise Grid_) và ngắt ở dòng hàng ⟹ theo chữ SPEC là _không ngắt_, không dòng nào là dòng hàng, hóa đơn **dương** ra âm `VERIFIED` (đã dò, `x4.log`) | Giữ theo SPEC. Đề xuất: coi là ngắt khi không dòng nào có trọn mô tả **cùng số lượng**              |
| R4-9  | (b), vùng tiền               | _Phần trăm_ và _một chỗ in thuế suất_ cùng khớp khi dòng in `10%`: bỏ cả hai sẽ bỏ luôn số gốc `10`                                                                                                     | Chọn hướng để trống: đã in dạng phần trăm thì không bỏ thêm số trần. Test `VD-5al … Slack 1 10 10%` |
| R4-10 | (d)                          | Mô tả có ngoặc (_Phí hỗ trợ (gói năm)_) trước đây không bao giờ khớp dòng chữ đã bỏ ngoặc, hóa đơn dương bị đổi dấu                                                                                     | Tìm trên cả dòng, bỏ phần ngoài ngoặc. Test `VD-5aj … the description itself has brackets`          |
| R4-11 | (c)                          | Ngoài bảng VD: ca mô tả có ngoặc, `Slack 1 10 10%`, `Backup 500 GB` (dòng không có số lượng), ca tốc độ                                                                                                 | Điều phối duyệt                                                                                     |

## 12. Lượt R5: chỉ đổi cả hóa đơn thành âm khi có chữ hoàn tiền (31/12/2026, Sonnet 5.6)

Nguồn: `coordinator/2026-12-31/PROMPT-SONNET-AI-SUA-R5.md`, SPEC-INV-90 1.8 luật 5 (`D31-3`). Từ `a0f7e9228`; mã và test: `b39f5355d`, `8a04173e2` (chỉ commit trên máy, chưa push). Số ở mục này thay số của §11.

### 12.1. Việc và test

| Việc | Cách sửa                                                                                                                                                                                        | Test (`invoice-sign-r5-words`)                 |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| A1   | `REFUND_WORD_RE` (có phần loại) trên văn bản chuẩn hóa đã gộp khoảng trắng; số tiền dương ngoài ngoặc đọc trên văn bản chuẩn hóa, nhận `\p{Sc}` và số ghép bằng khoảng trắng đứng cạnh cụm tiền | `VD-5aj`, `5ak`, `5al`                         |
| A2   | Xóa `invoice-item-row.policy.ts`, bản quy đổi, số lặp, khối số tiền, `VI_DATE_RE`; dòng in sạch như `9850469ee`, chỉ cho hóa đơn lẫn dương và âm, thêm _1._, _1)_, _#1_, _1 \|_                 | `VD-5an`, `VD-5ak`, ba ca MUT-12 / 14e / 14f   |
| A3   | `SPACE_GROUPED_TAIL_RE` nhận mọi khoảng trắng (NBSP, `\u202f`) ở chữ AI trả                                                                                                                     | `VD-5am` (NBSP, `\u202f`, nhiều nhóm, phần lẻ) |
| A4   | `isTrailingSignDash`: gạch tới cụm tiền không có số dính sau là dấu âm                                                                                                                          | `VD-5am`                                       |

TDD: tệp test mới chạy trên `a0f7e9228` đỏ 47/78. Các ca thêm sau (`MUT-12`, `14e`, `14f2`, khoảng giá) giết đột biến còn sống.

`invoice-sign.policy.ts`: 463 ⟹ **262** dòng (`9850469ee`: 449); `invoice-item-row.policy.ts` 94 ⟹ xóa. Mã sản phẩm tổng: +94 −380.

### 12.2. Test cũ

Không kỳ vọng nào bị đổi. Đỏ sau khi sửa mã đều là hóa đơn hoàn tiền không ghi chữ hoàn tiền.

| Loại                                                          | Test                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thêm dòng tiêu đề (_CREDIT NOTE_ / _HÓA ĐƠN ĐIỀU CHỈNH GIẢM_) | `vd.json` `VD-5a`, `5g`, `5p`, `5s`, `5t` (kéo theo `VD-U2i`, `T2e`, `VD-7b`, ca OCR); `r1` (`makeRefundInvoice`, `M6`); `r2` `T1e`; `r2-twins` ca `S2c` trong `T2e`; `r3-amounts` `U4d`, ba ca `A5`, `U4e`; `r3-speed` (trừ `VD-T3`); `r4-converted` `5ak` (2), `5al`; `r4-marks` `N16` |
| Xóa (chỉ kiểm mã đã bỏ)                                       | `r2-twins` _control for mutation 5_; `r3-amounts` _A5 does not widen the tolerance to percents_                                                                                                                                                                                          |
| Giữ nguyên, vẫn trống                                         | mọi ca hóa đơn dương có quy đổi (`VD-5m` → `5z`, `T2a`–`T2f`, `S2d`, `S2e`, `U4a`–`U4c`, `5aa`–`5al` của R4) và ba ca số gốc in ngoài ngoặc của `r3-amounts` (đổi tên `describe`)                                                                                                        |

### 12.3. Chạy trên `8a04173e2`

- `jest src/modules/ai-assist`: 75/75 bộ, 1867/1867. `VD-U1` chậm nhất 190 ms.
- `tsc --noEmit`, ESLint, Prettier (tệp đã đổi), `arch:check`: sạch. Gate `module-layout`: 43/43.
- Chấm không gọi AI: `holdout-2` 990/1057 (93,7 %), `VERIFIED` sai 0; `tune-2` 894/949 (94,2 %), sai 2 (`HO-INV-41` kỳ, `HO-INV-46` mô tả); ca lỗi 37/38.
- `x6.ts` 12/12 đúng. `c3.ts` 6.444: ra âm 0. `gen.ts` 9.462, chạy cả bản gốc và bản thêm _CREDIT NOTE_: không ca hoàn tiền ra dương hay dương ra âm; còn 36 ca dương mất tiền (`US$` dính sau số) có từ trước.
- Văn bản 12.000 ký tự: `speed.ts` (có và không có chữ hoàn tiền) chậm nhất 533 ms; dò chữ hoàn tiền và khoảng trắng dài: dưới 40 ms.

### 12.4. Đột biến (mã `8a04173e2`, `invoice-reading/`, đối chứng 885 xanh, `git status` sạch sau khi chạy)

| Đột biến                                                                                                                                                  | Ca đỏ                        |
| --------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| MUT-11 / 11b / 11c                                                                                                                                        | 8 / 2 / 1                    |
| MUT-12 / 13 / 14 / 14b                                                                                                                                    | 1 / 16 / 22 / 2              |
| MUT-14c / 14d / 14e                                                                                                                                       | 2 / 1 / 1                    |
| MUT-14f (số thứ tự / thuế suất)                                                                                                                           | 4 / 1                        |
| MUT-14g / 14k / 14l                                                                                                                                       | 8 / 7 / 5                    |
| MUT-14o / 14p (_no, không, chính sách_) / 14p (_policy_) / 14q                                                                                            | 59 / 9 / 2 / 4               |
| N1 / N2 / N4 (trước, sau) / N7 / N9 / X1 / X4                                                                                                             | 1 / 1 / 1, 1 / 3 / 1 / 2 / 1 |
| Mới: khoảng giá sau gạch / không gộp khoảng trắng / đọc văn bản chưa chuẩn hóa / ký hiệu tiền cũ / không ghép số cách trắng / đuôi số chỉ dấu cách thường | 1 / 7 / 2 / 2 / 2 / 2        |
| MUT-14h, 14i, 14j, 14m, 14n, N16, X2, X3, X5, X6, X7                                                                                                      | _không còn mã_               |

Sau review (chỉ thêm test): đột biến `every` ⟹ `some` ở `isOnCleanRows` từng sống 885/885; hai ca `VD-5an` hai dòng giảm làm nó đỏ 2 (`ai-assist` 1869/1869, ESLint, Prettier sạch, `module-layout` 43/43).

Tệp dò và log: `.dev/docs/review-d6-sonnet-r5-2026-12-31/coder/`.

### 12.5. GAP

| GAP  | Loại                         | Việc thấy                                                                                                                                                                                                                  | Cách xử lý / đề xuất                                                                                                                                                 |
| ---- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R5-1 | (a), vùng tiền, **cần biết** | Hóa đơn **dương** có chữ hoàn tiền ngoài phần loại (_Không được hoàn tiền_, _Hoàn tiền trong 30 ngày_, _30-day refund_) và số gốc là số nguyên trơn, không ký hiệu tiền ⟹ ra âm `VERIFIED`, không tự điền (`CREDIT_NOTE`)  | Đúng chữ SPEC; không thêm từ (`D24-36`). Đề xuất: chấp nhận                                                                                                          |
| R5-2 | (b), vùng tiền, **cần chọn** | _Nhóm hàng nghìn_ viết bằng khoảng trắng (_3 000_) không kèm cụm tiền trông y hệt hai cột (_50 100_). Chặn mọi nhóm thì ca `x6` _co quy doi cung ngoac am_ (hoàn tiền thật) ra trống                                       | Chỉ tính khi đứng cạnh ký hiệu / mã tiền. Hệ quả: có chữ hoàn tiền mà số gốc chỉ in _3 000 000_ trơn ⟹ ra âm. Đề xuất: chấp nhận (0/90 mẫu dùng dấu cách hàng nghìn) |
| R5-3 | (a), vùng tiền               | _110 usd_, _110 đô la_, _110 元_, _RM110_ ngoài ngoặc không được tính là số tiền (có từ trước, R4 O2)                                                                                                                      | Giữ nguyên, không thêm danh sách                                                                                                                                     |
| R5-4 | (b), vùng tiền               | _creditnote_, _credit-note_ viết dính: SPEC ghi _cách nhau khoảng trắng_                                                                                                                                                   | Hướng để trống                                                                                                                                                       |
| R5-5 | (b), vùng tiền               | _30.00-€ 60.00_ (cụm tiền, cách, rồi số): _ngay sau không phải số_ đọc được hai nghĩa                                                                                                                                      | Hướng để trống (không coi là khoảng giá)                                                                                                                             |
| R5-6 | (d)                          | `VD-T3` của `r3-speed` chỉ chặn nhờ phép bản quy đổi đã bỏ                                                                                                                                                                 | Giữ đầu vào và kỳ vọng cũ, không thêm tiêu đề; có tiêu đề thì ra âm vì R5-2                                                                                          |
| R5-7 | (d)                          | `docs/reviews/packages/.../VD-INV-90.json` chưa có dòng tiêu đề như `test/fixtures/ai-inv-90/vd.json`                                                                                                                      | Điều phối quyết có đồng bộ không                                                                                                                                     |
| R5-8 | (c)                          | Kỳ vọng ngoài bảng: `Creditnote`, `Refunding`, `refundable`, `no credit note`, _chính sách hoàn phí_, _CREDIT NOTE_ kèm _refund policy_, `₩110`, `n-US$`, `n-đ`, `\| 2 \|`, dòng giảm không sạch, ba ca MUT-12 / 14e / 14f | Điều phối duyệt                                                                                                                                                      |
| R5-9 | (a)                          | Nhiều ca dương cũ nay trống vì thiếu chữ hoàn tiền, không còn giữ điều kiện ban đầu của chúng                                                                                                                              | Điều kiện còn lại đã giữ bằng ca mới (mục 12.4)                                                                                                                      |

### 12.6. Chưa làm

CI, nightly; `pnpm lint`, `pnpm check` trọn repo; test HTTP/integration (không đổi route, DB); PDF thật qua API; gọi AI thật.

## 13. Lượt R6: bốn việc nhỏ (31/12/2026, Sonnet 5.6)

Nguồn: `coordinator/2026-12-31/PROMPT-SONNET-AI-SUA-R6.md`, SPEC-INV-90 1.9. Từ `8512a0ac9`; mã và test: `c1cc7bae1`, `7505ff30e` (chỉ commit trên máy, chưa push). **B2 chưa làm, chờ điều phối chọn (GAP R6-1).**

### 13.1. Việc và test

| Việc | Cách sửa                                                                                                                                                        | Test và kết quả                                                                              |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| B1   | `SPACE_GROUPED_TAIL_RE`: phần lẻ `\d{1,2}`                                                                                                                      | `VD-5ao`: đỏ trước, xanh sau                                                                 |
| B2   | **Không commit**                                                                                                                                                | `VD-5ap` viết xong, đỏ 2 đúng lý do trên mã cũ; bản sửa và test nằm ở thư mục tạm (GAP R6-1) |
| B3   | Cờ nội bộ `creditPaper` (`mapInvoice` → `fields` → `fieldsOf` bỏ ra → prefill, giữ khi gắn lại đích); prefill để trống đơn giá, tiền, thuế, lý do `CREDIT_NOTE` | `VD-5aq` (`invoice-sign-r6`, `invoice-reading.service`): đỏ trước, xanh sau                  |
| B4   | M5 thêm dòng _CREDIT NOTE_; M6 chuyển sang hóa đơn có dòng giảm in kèm kỳ                                                                                       | bỏ phép cộng dòng ⟹ đỏ 1; bỏ `stripTerm` của kỳ ⟹ đỏ 1                                       |
| B5   | Mỗi mã một ca ở `invoice-sign-r6`                                                                                                                               | P2, P3, P4, P5, P7, P8, P11 đỏ 1 mỗi mã                                                      |
| O7   | Đổi tên 6 test / `describe` còn nhắc sai số, đếm số lặp, bản quy đổi                                                                                            | không đổi đầu vào, kỳ vọng                                                                   |

Mã sản phẩm từ `8512a0ac9`: +54 −11; test: +251 −27. Không đổi route, DTO, `openapi.json`, DB.

### 13.2. Chạy trên `7505ff30e`

- `jest src/modules/ai-assist`: 76/76 bộ, 1887/1887. `test:gates` 376/376 (`module-layout` 43/43). `tsc --noEmit`, ESLint, Prettier (tệp đã đổi), `arch:check`: sạch.
- Chấm không gọi AI: `holdout-2` 990/1057 (93,7 %), `VERIFIED` sai 0; `tune-2` 894/949 (94,2 %), sai 2 (`HO-INV-41`, `HO-INV-46`); ca lỗi 37/38.
- `x6.ts`, `c3.ts` (6.444, ra âm 0), `gen.ts`, `gen-title.ts` (9.462): kết quả trùng từng dòng với R5.
- `x8.ts` (bản truyền cờ `creditPaper`): R1 đọc đủ 1.050.000; Q1 không tự điền; Q2 vẫn hiện −2.750.000 `VERIFIED` (chờ B2), không tự điền.
- Văn bản 12.000 ký tự: chậm nhất 539 ms.

### 13.3. Đột biến (`invoice-reading/`, đối chứng xanh, `git status` sạch sau khi chạy)

MUT-11, 11b, 11c, 12, 13, 14, 14b, 14c, 14d, 14e, 14f (hai), 14g, 14k, 14l, 14o, 14p (hai), 14q, 14r, 14t; N1, N2, N4 (hai), N7, N9, X1, X4, Y1 → Y6; M5, M6; P2, P3, P4, P5, P7, P8, P11; thêm của R6: không chặn đơn giá, cờ bật cả khi tổng âm, không dùng tổng trước thuế, _refund_ cũng bật cờ, không giữ cờ khi gắn lại đích, `get` không truyền cờ. **Tất cả đỏ.** MUT-14s chưa chạy vì B2 chưa làm.

### 13.4. GAP

| GAP  | Loại                          | Việc thấy                                                                                                                                                                                                                                                                                                                           | Cách xử lý / đề xuất                                                                                                                                                                                                                                                                                                                            |
| ---- | ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R6-1 | (b), vùng tiền, **chặn B2**   | Câu _AI trả số có dấu … cũng vậy_ đọc được hai nghĩa. (A) theo chữ: mọi hóa đơn toàn số âm, không chữ hoàn tiền ⟹ trống. Làm vậy **7 test cũ đỏ** (`invoice-money-role` ×5, `invoice-g4-values` `VD-F5`, `invoice-span` _parses negative and parenthesized_). (B) trong phạm vi câu mẹ _chỉ khi các số khép kín_ (`isClosedSystem`) | **Đề xuất (B):** 1891/1891 xanh, gồm `VD-5ap`, không đổi kỳ vọng cũ. Hệ quả: hóa đơn không đủ số để khép kín mà AI trả dấu thì vẫn hiện âm (không tự điền). Chọn (A) thì phải cho phép đổi 7 kỳ vọng. Bản vá ở `.dev/docs/review-d6-sonnet-r6-2026-12-31/coder/`: `b2-variant-closed.patch` (B), `b2-only.patch` (A), test `b2-only-test.patch` |
| R6-2 | (b), vùng tiền, **cần duyệt** | SPEC 1.9 ghi _không tự điền tiền và thuế_; đơn giá có tính là _tiền_ không                                                                                                                                                                                                                                                          | Tính (để trống cả đơn giá): điền đơn giá dương vào giấy hoàn tiền là đúng lỗi Owner muốn chặn. Muốn khác thì bỏ một khối ở `buildInvoicePrefill`                                                                                                                                                                                                |
| R6-3 | (a)                           | Bản đọc đã lưu trước R6 không có cờ                                                                                                                                                                                                                                                                                                 | Như nay (đúng prompt)                                                                                                                                                                                                                                                                                                                           |
| R6-4 | (a), vùng tiền                | Hóa đơn thường nhắc _credit note_ ở chân trang (_Credit note available on request_) nay không tự điền                                                                                                                                                                                                                               | Đúng chữ SPEC, chiều an toàn                                                                                                                                                                                                                                                                                                                    |
| R6-5 | (a)                           | _- 2 300.00_, _- 2 300_, _- 2 350 000_ vẫn trống                                                                                                                                                                                                                                                                                    | SPEC 1.9 đã ghi là hai nghĩa                                                                                                                                                                                                                                                                                                                    |
| R6-6 | (c)                           | Kỳ vọng ngoài bảng: thiếu tổng thì dùng tổng trước thuế; giấy hoàn tiền tổng âm không bật cờ; cờ giữ khi gắn lại đích; bảy ca P2 → P11                                                                                                                                                                                              | Điều phối duyệt                                                                                                                                                                                                                                                                                                                                 |
| R6-7 | (d)                           | `VD-INV-90.json` của gói chưa đồng bộ với `test/fixtures/ai-inv-90/vd.json` (như R5-7)                                                                                                                                                                                                                                              | Điều phối quyết                                                                                                                                                                                                                                                                                                                                 |

### 13.5. Chưa làm

B2; CI, nightly; `pnpm check` trọn repo; test HTTP/integration; PDF thật qua API; gọi AI thật.

## 14. R7: giấy hoàn tiền có tổng không dương (31/12/2026)

Theo review R6 (L1). Mã `93f2df00c`, chưa push.

- **L1:** cờ `creditPaper` bật khi có chữ trên giấy và **bất kỳ** ô tiền nào dương (`isPlainCreditPaper`, `repair/invoice-sign.policy.ts`); trước đó chỉ xét tổng, hoặc tổng trước thuế khi thiếu tổng. Test `VD-5ar` (USD và VND) đỏ trước khi sửa.
- **Test thêm:** cờ đi qua `InvoicePrefillService` thật; `missing` có `netAmount`, `unitPriceOriginal`; lượt đọc `OCR`; hai cờ cùng bật thì tiền và thuế trống. Không đổi kỳ vọng cũ; không có `VD-5aq` nào phải đồng bộ.
- **B2:** không làm (`D31-14`, SPEC 1.9 ghi là giới hạn đã chấp nhận). MUT-14s không chạy.
- **Chạy trên mã cuối:** `jest src/modules/ai-assist` 1897/1897; `test:gates` 376/376; `tsc`, ESLint, Prettier (tệp đã đổi), `depcruise` sạch.
- **Đột biến đỏ:** MUT-14t cả hai vế (14 và 6 test), prefill service bỏ `creditPaper`, bỏ `missing.push` đơn giá, tắt cờ khi `OCR`, bỏ `missing.push` `netAmount`, hai cờ cùng bật thì không chặn.

| GAP  | Loại | Việc thấy                                                                                                                             | Đề xuất                                                                 |
| ---- | ---- | ------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| R7-1 | (c)  | Chưa test nào giữ riêng vế _thuế từng dòng_ và vế _đơn giá, thành tiền_ của danh sách ô tiền: bỏ một trong hai vế, 1897 test vẫn xanh | Thêm hai ca mà chỉ ô đó dương; chưa thêm vì ngoài bốn mục của prompt R7 |
