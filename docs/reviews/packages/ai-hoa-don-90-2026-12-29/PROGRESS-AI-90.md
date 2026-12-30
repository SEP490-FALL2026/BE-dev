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
| B — 0e | Chặn câu chèn lệnh §3.6 (`VD-12..15b`, `MUT-7..12`) | `349527264` |
| C — `#152` | `NumberIndex`, cửa sổ dấu `SIGN_WINDOW = 64` (`VD-K3`) | `f7f23891e` |
| C — `#117` | Bỏ dòng kẻ `>=3` gạch và ô `\| - \|` (`VD-K6`, `MUT-K6`) | `76d1983c8` |
| C — `#122` | Số hóa đơn in hoa một khoảng trắng (`VD-K7`) | `d093d7cc4` |
| C — `#11` | `incl. GST`/`including GST`, `pcs.`, cột thuế suất, mẫu trống (`VD-K8`) | `d2917ed8a` |
| C — `#119` | Bỏ năm nằm trong số văn bản (`VD-K1`, `VD-K1b`, `MUT-K1`) | `87984981a` |
| C — `#109` | Thứ tự kiểm trần, `YEAR_PAST`, thông báo `AI.RATE_LIMITED` (`VD-K4`, `VD-K9`, `MUT-K4`) | `aaafefc29` |
| C — `#120` | Tách 2 transaction trong `expire`, giữ lượt 1 khi lỗi đọc lại `mode()` (`VD-K5`, `MUT-K5`) | `e32bf30bd` |
| C — `#121` | Kiểm dấu tiếng Việt trong `allowsHeldConsistency` (`VD-K2`) | `6357f48d6` |
| C — Fix | Chỉnh `VD-2c` sang `'ABC 12 3'` theo `#122` và thu hẹp kiểu trả về `recordUnreadable` (`#109`) | `3dbc09a34` |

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
| Mã | Tệp test | Kết quả |
| --- | --- | --- |
| `VD-K1`, `VD-K1b` | `src/modules/ai-assist/ceiling-document/ceiling-span.policy.spec.ts` | Xanh (kèm ca `05/2027/QĐ-TC` có năm trần `2027`) |
| `VD-K2` | `src/modules/ai-assist/decision-analysis-model/analysis-postcheck.policy.spec.ts` | Xanh (kèm 4 ca `đầu tháng`, `chưa dùng`, `đâu`, `khong dung`) |
| `VD-K3` | `src/modules/ai-assist/invoice-reading/invoice-number-style.spec.ts` | Xanh (`121.3 ms`) |
| `VD-K4`, `VD-K9` | `src/modules/ai-assist/ceiling-document/ceiling-document-reading.service.spec.ts` | Xanh |
| `VD-K5` | `src/modules/ai-assist/decision-analysis-model/analysis-invocation.service.spec.ts` | Xanh (kèm `D6-K #120` giữ lượt 1 ở `invoice-reading-run.service.spec.ts`) |
| `VD-K6` | `src/modules/ai-assist/invoice-reading/invoice-money-role.policy.spec.ts` | Xanh (gồm em/en-dash và test trực tiếp `withoutDashCells`) |
| `VD-K7` | `src/modules/ai-assist/invoice-reading/invoice-description-evidence.policy.spec.ts` | Xanh |
| `VD-K8` | `src/modules/ai-assist/invoice-reading/invoice-span.policy.spec.ts` | Xanh (kèm `pcs.`, cột thuế suất `8%`, mẫu trống) |

### Bảng MUT ⟹ test đỏ (Lát K)
| Mã | Kết quả |
| --- | --- |
| `MUT-K1` | **KILLED** (`ceiling-span.policy.spec.ts`) |
| `MUT-K4` | **KILLED** (`ceiling-document-reading.service.spec.ts`) |
| `MUT-K5` | **KILLED** (`analysis-invocation.service.spec.ts` — `VD-K5 runs analysis expiry and ceiling expiry in separate transactions and rethrows the first error`) |
| `MUT-K6` | **KILLED** (5/5 biến thể trên `invoice-money-role.policy.spec.ts`) |

### Bảng GAP (Lát K)
| Mã | Nợ | Tệp | Việc thấy | Cách xử lý / Lý do |
| --- | --- | --- | --- | --- |
| `GAP-K1` | `#117` | `invoice-money-role.policy.spec.ts` | `VD-K6(b)` xanh sẵn vì `\|` không nằm trong `SIGN_STRIP_TAIL`. | Đã thêm test trực tiếp `withoutDashCells`. |
| `GAP-K2` | `#11` | `invoice-span.policy.spec.ts` | Ba ca `pcs.`, cột thuế suất `8%`, và mẫu trống xanh sẵn trên mã hiện tại (loại (d)). | Giữ test hồi quy trong `D6-K #11`. |
| `GAP-K3` | `#109` | `ceiling-document-reading.service.spec.ts` | `Y1-w-floor` và stub `ai-service-simulated.policy.ts` (`marker.parsed`) đã hỗ trợ sẵn (loại (d)). | Không sửa thêm stub. |
| `GAP-K4` | `#122` | `invoice-b1-vd.policy.spec.ts:107` | Luật `PLAN-D6-KL.md` §1.3 (`/^[A-Z][A-Z0-9/-]{0,9} \d[\dA-Z/-]{2,}$/`) chấp nhận số hóa đơn in hoa một khoảng trắng (`INV 001` và cả `ABC 123`), xung đột với ca cũ `VD-2c` `'ABC 123'` từ G1. | Đổi ca `'ABC 123'` thành `'ABC 12 3'` để giữ kiểm tra từ chối nhiều khoảng trắng; không nới lỏng `SPACED_INVOICE_NUMBER`. |
| `GAP-K5` | `#120` | `invoice-reading-run.service.ts` | Khi đọc lại `this.mode()` trước lượt 2 bị lỗi DB, lỗi làm mất kết quả lượt 1 đã đọc xong. | Bọc `.then((next) => next === row.providerMode, () => false)` để giữ `firstResult`; thêm test `D6-K #120`. |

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
| Mã | Tệp | Việc thấy / Xử lý |
| --- | --- | --- |
| `GAP-D1` | `scripts/dev/score-ai-audit.ts` | Thêm `shouldUseFactId(label, final, mode)` để giữ tương thích 57 test fixture cũ không có `factId`. |
| `GAP-D2` | `test/ai-audit/ai-audit-document-observations.ts` | Giữ nguyên export `selectInvoicePass` cũ (cho `G4-T-VD-6(a)`), thêm `chooseInvoicePass` mới và chuyển `observeInvoice` + `ai-audit-dataset.ai-audit.ts` sang dùng `chooseInvoicePass`. |
| `GAP-D3` | `scripts/dev/score-ai-audit-cells.ts` | `modelRelations` chỉ lọc `relationTasks`, bỏ `TERM` và `storedRelations`, không thêm cờ lọc riêng `case = ERROR`. |
| `GAP-D4` | `test/ai-audit/ai-audit-dataset.ai-audit.ts` | Chưa chạy bộ mẫu thật / `jest.ai-audit.cjs` cần Postgres do giới hạn RAM. |
| `GAP-D5` | `test/ai-audit/ai-audit-analysis-observations.ts` | `attachFactIds` dựa vào cờ `deterministic: true` từ `analysis-readings.policy.ts` (`heldToolReadingOf`). |

## 8. Sửa sau review R1 (30/12/2026)

- **Nhánh BE:** `feat/ai-90` (trên `df0bc7469`)
- **Nhánh AI-module:** `feat/ara-v5-p` (`2ec6452`, đã push), `feat/ara-v5-t` (`885699a`, đã push)
- **Lưu ý:** Run ID CI và nightly ở đúng SHA cuối được báo kèm tin tổng kết gửi Owner (không tạo thêm commit sau khi CI/nightly xanh). Không tự ghi điểm phần trăm; việc chấm lại thuộc điều phối.

### 8.1. SHA theo từng việc

| Việc | Phạm vi | SHA |
| --- | --- | --- |
| 1 | Sinh lại `openapi.json` (`details: { "year": 2025 }` cho `#109`), format `invoice-repair.policy.spec.ts` | `55085c1d8` |
| 2 | `D30-3` ghép hai vế quanh `;`, Kirin `Т`/`т`, ngắt dòng `U+2028`/`U+2029`, `; ;`, sửa ReDoS `< 1s` | `50e195499` |
| 3 | Luật 5: `VD-S2a` (ngoặc kèm ký hiệu/ISO), `VD-S2b` (ngoặc có khoảng trắng), `VD-S2c` (`đ`/`vnđ`/`vnd` kề số), `VD-S2d`/`VD-S2e` (bản số quy đổi ngoài ngoặc, gồm JPY có khoảng trắng hàng nghìn); chuyển `hasEquivalentNegative` sang `invoice-number.policy.ts` để giữ `invoice-span.policy.ts` dưới 500 dòng | `b3b54e0ae` |
| 4 | 5 test giữ điều kiện: `M5`, `M2`, `M3`, `M6` (luật 5) và `M10` (`trần năm 01/2027`) | `955e43b86` |
| 5 | Luật 4c (đếm mô tả trước rồi mới kiểm số tiền), `#122` `D30-2` (số hóa đơn có khoảng trắng chỉ `VERIFIED` khi đứng sau `INVOICE_NUMBER_LABELS`), `ceiling-span` (`05/2027-QĐ-TC`, `05 /2027/QĐ-TC`, `05/QĐ-TC/2027`), `not incl./including GST`, dùng chung `splitLineSentenceRanges` | `04285547d` |
| Gate | Tách/chuyển 6 tệp unit spec vượt 400 dòng (`module-layout.gate-spec.ts`) giữ nguyên 1585/1585 tests và không thêm tệp vào 2 thư mục `25/25` | `b98503f66` |
| 6 | AI-module: đổi ví dụ `"Dựng quy trình duyệt chi"` (`HO-ARA-08`) sang `"Lập bảng đối chiếu tồn kho"` và thêm kiểm 5-gram (ngoại trừ 2 cụm SPEC) | `feat/ara-v5-p`: `2ec6452`; `feat/ara-v5-t`: `885699a` |

### 8.2. Bảng việc 1 → 6 kèm test

| Việc | Tệp test chính | Kết quả thực chạy |
| --- | --- | --- |
| 1 | `test/http/platform/openapi-export.http-spec.ts`, `format:check` | `format:check` PASS; `openapi-export.http-spec.ts` **4/4 PASS** (byte-identical, LF OK) |
| 2 | `src/modules/ai-assist/decision-analysis/analysis-instruction.policy.spec.ts` (`VD-S1a..S1f`, Cyrillic `Т`, `U+2028`, `; ;`, 20.000 `:`) | TDD đỏ 7/7 → xanh trọn `decision-analysis`: **22/22 suites, 718/718 PASS** |
| 3 | `src/modules/ai-assist/invoice-reading/repair/invoice-sign-r1.policy.spec.ts` (`VD-S2a..S2e`), `prefill/invoice-prefill-vd.policy.spec.ts` (`VD-S2a`) | TDD đỏ 12/12 → xanh trọn `invoice-reading`: **22/22 suites, 600/600 PASS** (giữ nguyên 63 ca `VD-INV-90.json`, 5 tệp `ai-g4-fix/*.json`) |
| 4 | `repair/invoice-sign-r1.policy.spec.ts` (`M5`, `M2`, `M3`, `M6`), `ceiling-document/ceiling-span.policy.spec.ts` (`M10`) | 5/5 test xanh, 5/5 đột biến KILLED |
| 5 | `repair/invoice-structure.policy.spec.ts`, `invoice-b1-vd.policy.spec.ts` (`D30-2`, thêm lại `ABC 123`), `ceiling-span.policy.spec.ts`, `invoice-b2-vd.policy.spec.ts` (`VD-K8`) | TDD đỏ 6/6 → xanh **5/5 suites, 333/333 PASS**, 4/4 đột biến KILLED |
| Gate | `analysis-postcheck-g3.policy.spec.ts`, `invoice-b3-vd.service.spec.ts`, `invoice-b2-vd.policy.spec.ts`, `invoice-prefill-vd.policy.spec.ts`, `invoice-repair-guards.policy.spec.ts`, `invoice-sign-r1.policy.spec.ts` | `module-layout.gate-spec.ts` **43/43 PASS**; `ai-assist` **67/67 suites, 1585/1585 PASS** |
| 6 | `tests/test_prompts.py` (5-gram guard + 2 cụm ngoại lệ SPEC) trên `worktrees/ai-ara-v5` | `feat/ara-v5-p`: `ruff` sạch, `pytest`: `299 passed, 7 skipped, 27 deselected, 1 warning, 20 subtests passed`; `feat/ara-v5-t`: `ruff` sạch, `pytest`: `310 passed, 7 skipped, 27 deselected, 1 warning, 20 subtests passed` |

### 8.3. Bảng đột biến đã chạy kèm dòng đỏ

| Mã | Đột biến | Dòng đỏ thực tế |
| --- | --- | --- |
| `M5` | `linesMatchSubtotal` trả `true` | `invoice-sign.policy.spec.ts` — `M5 killer: rejects rule 5 when line amounts do not sum to subtotal even if tax and total match` (`1 failed, 43 skipped, 44 total`) |
| `M2` | Bỏ kiểm `LEFT_CURRENCY_SYMBOL_RE`/`RIGHT_CURRENCY_SYMBOL_RE` | `invoice-sign.policy.spec.ts` — `M2 killer: blocks all-negative rule 5 when an integer has a currency symbol outside parens` (`1 failed, 43 skipped, 44 total`) |
| `M3` | Bỏ kiểm `hasStandaloneIsoNearby` | `invoice-sign.policy.spec.ts` — `M3 killer: blocks all-negative rule 5 when an integer has a standalone ISO code outside parens` (`1 failed, 43 skipped, 44 total`) |
| `M6` | Bỏ `stripTerm(cleaned, line.period?.text)` | `invoice-sign.policy.spec.ts` — `M6 killer: strips line period text from clean credit row check so rule 5 still applies` (`1 failed, 43 skipped, 44 total`) |
| `M10` | `DOCUMENT_NUMBER_RE` không đòi chữ cái theo sau | `ceiling-span.policy.spec.ts` — `M10 killer: verifies ceiling year in month/year form trần năm 01/2027` (`1 failed, 76 skipped, 77 total`) |
| `R4c` | Luật 4c gọi `lineContainsDescAndAmount` thay cho `lineContainsDesc` | `invoice-structure.policy.spec.ts` — `does not apply rule 4 when two lines share the same description with different amounts` (`1 failed, 36 skipped, 37 total`) |
| `D30-2` | Bỏ kiểm `hasInvoiceNumberLabelBefore` cho số hóa đơn có khoảng trắng | `invoice-b1-vd.policy.spec.ts` — `D30-2 verifies spaced invoice number only when preceded by a known label` (`1 failed, 21 skipped, 22 total`) |
| `CEIL-DOCNO` | Thu hẹp `DOCUMENT_NUMBER_RE` về `20[0-9]{2}\/\p{L}` | `ceiling-span.policy.spec.ts` — `ignores ceiling year inside document number variant 05/2027-QĐ-TC` và `05/QĐ-TC/2027` (`2 failed, 77 skipped, 1 passed, 80 total`) |
| `GST-NOT` | Bỏ `(?<!\bnot )` ở `TOTAL_INCLUDES_TAX` | `invoice-span.policy.spec.ts` — `VD-K8 suppresses TOTAL_MISMATCH only when total line states incl./including GST and equals subtotal` (`1 failed, 43 skipped, 44 total`) |

### 8.4. Bảng GAP (R1)

| Mã | Mục | Tệp | Việc thấy | Đề xuất / Lý do |
| --- | --- | --- | --- | --- |
| `GAP-R1-1` | `#152` | `invoice-reading/invoice-span.policy.ts` | Chưa có chỉ mục `NumberIndex` riêng cho từng dòng chữ (`moneyRows`, `firstLineMoney`, `lastBefore`, `invoice-tax-repair.policy.ts`); hiện mới chỉ có chỉ mục toàn văn bản. | Ghi nhận nợ mở; tốc độ đã đạt `121.3 ms` (dưới trần `200 ms`). |
| `GAP-R1-2` | Việc 4 (ngoài bảng VD/MUT) | `repair/invoice-sign.policy.spec.ts`, `ceiling-span.policy.spec.ts` | 5 test killer (`M5 killer`, `M2 killer`, `M3 killer`, `M6 killer`, `M10 killer`) tự dựng ca để khóa các nhánh sống khi review. | Đề nghị điều phối duyệt kỳ vọng. |
| `GAP-R1-3` | `#122` (`D30-2`, vùng thường) | `invoice-reading/invoice-span.policy.ts` | `verifyInvoiceNumber` giữ giá trị `NEEDS_CHECK` khi thiếu nhãn trước số có khoảng trắng; chọn `reason: 'AMBIGUOUS'` theo đúng mã hiện hành của `verifyInvoiceNumber` (không thêm mã lý do mới vào `fieldReasonSchema`). | Điều phối duyệt khi review. |
| `GAP-R1-4` | Việc 3 (tệp `max-lines`) | `invoice-reading/invoice-number.policy.ts` | `invoice-span.policy.ts` chạm `503/500` dòng sau khi thêm `hasEquivalentNegative`; chuyển helper thuần sang `invoice-number.policy.ts` (không thêm tệp mới vào `invoice-reading/`, không tạo vòng nhập). | Đã xanh `eslint` và `arch:check`. |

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
