# PROGRESS Đợt 6 Lát M

- **Bản:** Mốc 1 đã gộp `int/d6` (`5f21f422a`); M2 đã gộp `int/d6` (`8a47609b4`); M6 đã gộp `int/d6` (`a63acdeb6`); đã hoàn tất chạy thật 41 vế đột biến M/M6, so sánh phiếu lệch demo trước/sau M1, tách fixture `VD-M6m` bắt thật `MUT-M6i`, và bổ sung mã tên test `VD-12b`, `VD-J1e`, `VD-J1f`.
- **Nhánh:** `feat/d6-m-business-fixes` (M1+M2), `feat/d6-m6-seat-upgrade` (M6 `67824e87a` → merge `a63acdeb6`), `chore/d6-m-vd-tags-and-progress` (bổ sung mã VD, sửa fixture `VD-M6m`, cập nhật PROGRESS)
- **SPEC / PLAN:** [SPEC-D6-M.md](SPEC-D6-M.md) 1.1, [PLAN-D6-M.md](PLAN-D6-M.md) 1.1, [SPEC-D6-M6.md](SPEC-D6-M6.md) 1.0, [PLAN-D6-M6.md](PLAN-D6-M6.md) 1.0
- **Nightly `int/d6` sau M6 (`a63acdeb6`):** run `52670257571`

## Bảng kết quả đột biến chạy thật (35 mã / 41 vế + 1 vế bổ sung)

Chạy trên Postgres cục bộ (`NOSUPERUSER CREATEDB`, không Docker): 40 vế trên `a63acdeb6` (cổng `55434`), riêng `MUT-M6i` chạy lại sau khi tách `subM` cho `VD-M6m` (cổng `55433`).

| # | MUT | Vế đột biến | Tệp:dòng | Test chạy | Kết quả | Dòng lỗi đỏ nguyên văn |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `MUT-M1` | Lấy lại cột số ghế của kỳ | `subscription-billing.policy.ts:41` | `purchase-invoice-m1.integration-spec.ts -t "VD-M1b\|VD-M1c\|VD-M1d"` | **ĐỎ** | `Expected: "MATCHED" \| Received: "PRICE_QUANTITY_EXCEPTION"` |
| 2 | `MUT-M1b` | Cộng mọi dòng dù chỉ chọn một | `purchase-invoice-pool-expectation.service.ts:318` | `purchase-invoice-m1.integration-spec.ts -t "VD-M1e"` | **ĐỎ** | `Expected: 5 \| Received: 10` |
| 3 | `MUT-M1c` | Ngày thanh toán chưa tới thì lùi về mùng 1 | `purchase-invoice-pool-expectation.service.ts:320` | `purchase-invoice-m1.integration-spec.ts -t "VD-M1j\|VD-M1p"` | **ĐỎ** | `Expected: "MATCHED" \| Received: "PRICE_QUANTITY_EXCEPTION"` |
| 4 | `MUT-M1d` | Hóa đơn một giá cũng cho bỏ trống đơn giá | `subscription-billing.policy.ts:42` | `purchase-invoice-m1.integration-spec.ts -t "VD-M1d"` | **ĐỎ** | `expected 422 "Unprocessable Entity", got 201 "Created"` |
| 5 | `MUT-M1e` | Vẫn so giá gốc khi nhiều giá | `subscription-billing.policy.ts:31` | `purchase-invoice-m1.integration-spec.ts -t "VD-M1h"` | **ĐỎ** | `Expected [] \| Received [{ mismatches: ["UNIT_PRICE"] }]` |
| 6 | `MUT-M1f` | Cộng cả dòng trả lại vào số lượng điền sẵn | `invoice-layout.policy.ts:350` | `invoice-prefill-mixed.policy.spec.ts -t "VD-M1k"` | **ĐỎ** | `Expected: 10 \| Received: 11` |
| 7 | `MUT-M1g` | Ghi tiết kiệm thực dù tờ khác còn hồ sơ lệch mở | `confirmation-settlement.service.ts:48` | `purchase-invoice-m1-extra.integration-spec.ts -t "VD-M1u"` | **ĐỎ** | `expect(received).toBeNull() \| Received: "6000000"` |
| 8 | `MUT-M1h` | Nhiều dòng chưa mở sổ thì lấy cột của kỳ cho từng dòng | `subscription-billing.policy.ts:34` | `purchase-invoice-m1.integration-spec.ts -t "VD-M1s"` | **ĐỎ** | `expect(received).toBeNull() \| Received: 10` |
| 9 | `MUT-M1i` | Tính cả hóa đơn mua thêm khi tìm hồ sơ còn mở | `invoice-discrepancy.repo.ts:165` | `purchase-invoice-m1-extra.integration-spec.ts -t "VD-M1v"` | **ĐỎ** | `Expected: "6000000" \| Received: null` |
| 10 | `MUT-M2` | Mua mà không mở việc cấp | `seat-purchase-route.service.ts:153` | `seat-purchase-m2.integration-spec.ts -t "VD-M2a"` | **ĐỎ** | `Expected length: 3 \| Received length: 0` |
| 11 | `MUT-M2b` (1) | Bỏ kiểm mua tối đa | `seat-purchase-route.service.ts:249` | `seat-purchase-m2.integration-spec.ts -t "VD-M2c"` | **ĐỎ** | `expected 409 "Conflict", got 201 "Created"` |
| 12 | `MUT-M2b` (2) | Đếm cả người đã có việc cấp | `access-request.repo.ts:359` | `seat-purchase-m2.integration-spec.ts -t "VD-M2m"` | **ĐỎ** | `expected 409 "Conflict", got 201 "Created"` |
| 13 | `MUT-M2c` | Bỏ kiểm Request đã duyệt | `seat-purchase-route.service.ts:216` | `seat-purchase-m2.integration-spec.ts -t "VD-M2f"` | **ĐỎ** | `expected 422 "Unprocessable Entity", got 201 "Created"` |
| 14 | `MUT-M2d` | Xét ghế trống ở ngày mua | `seat-purchase-route.service.ts:243` | `seat-purchase-m2.integration-spec.ts -t "VD-M2v"` | **ĐỎ** | `expected 409 "Conflict", got 201 "Created"` |
| 15 | `MUT-M2e` (1) | Bỏ kiểm quyền | `seat-purchase-route.service.ts:76,109` | `seat-purchase-m2.integration-spec.ts -t "VD-M2o"` | **ĐỎ** | `expected 403 "Forbidden", got 422 "Unprocessable Entity"` |
| 16 | `MUT-M2e` (2) | Kiểm quyền sau trạng thái Request | `seat-purchase-route.service.ts:76,109,124` | `seat-purchase-m2.integration-spec.ts -t "VD-M2o"` | **ĐỎ** | `expected 403 "Forbidden", got 422 "Unprocessable Entity"` |
| 17 | `MUT-M2f` | Bỏ kiểm lý do | `seat-purchase-route.service.ts:252` | `seat-purchase-m2.integration-spec.ts -t "VD-M2l"` | **ĐỎ** | `expected 422 "Unprocessable Entity", got 201 "Created"` |
| 18 | `MUT-M2g` | Ghi mua ở giao dịch riêng | `seat-purchase-route.service.ts:85,102,153` | `seat-purchase-m2.integration-spec.ts -t "VD-M2p"` | **ĐỎ** | `Expected length: 0 \| Received length: 1` |
| 19 | `MUT-M2h` | Đếm cả Request gia hạn vào người chờ | `access-request.repo.ts:363` | `seat-purchase-m2.integration-spec.ts -t "VD-M2s"` | **ĐỎ** | `expected 409 "Conflict", got 201 "Created"` |
| 20 | `MUT-M2i` | Đếm mục đã có việc cấp chung với mục đang chờ | `seat-purchase-route.service.ts:256` | `seat-purchase-m2.integration-spec.ts -t "VD-M2n"` | **ĐỎ** | `expected 201 "Created", got 409 "Conflict"` |
| 21 | `MUT-M2j` | Bỏ kiểm người thụ hưởng là người của Request | `grant-batch-tasks.service.ts:112` | `seat-purchase-m2.integration-spec.ts -t "VD-M2u"` | **ĐỎ** | `expected 422 "Unprocessable Entity", got 201 "Created"` |
| 22 | `MUT-M4` (1) | Chỉ kiểm vai IT Admin | `saas-issue-acting.service.ts:29` | `saas-issue-notifications.integration-spec.ts -t "VD-M4 "` | **ĐỎ** | `expected 403 "Forbidden", got 201 "Created"` |
| 23 | `MUT-M4` (2) | Đòi phiếu đã giao | `saas-issue-acting.service.ts:29` | `saas-issue-notifications.integration-spec.ts -t "VD-M4c"` | **ĐỎ** | `expected 201 "Created", got 403 "Forbidden"` |
| 24 | `MUT-M4b` | Bỏ lệnh báo lời nhắn | `saas-issue.service.ts:175` | `saas-issue-notifications.integration-spec.ts -t "VD-M4d"` | **ĐỎ** | `Expected length: 2 \| Received length: 0` |
| 25 | `MUT-M4c` | Gửi báo lời nhắn cả khi lời đó đổi trạng thái | `saas-issue.service.ts:175` | `saas-issue-notifications.integration-spec.ts -t "VD-M4e"` | **ĐỎ** | `Expected [] \| Received [{ event_key: "SAAS_ISSUE_MESSAGE_ADDED:...", params: { authorRole: "REPORTER", issueCode: "BM11-2026-000001" } }]` |
| 26 | `MUT-M4d` | Báo IT được giao thay vì IT đang phụ trách | `saas-issue-acting.service.ts:80` | `saas-issue-notifications.integration-spec.ts -t "VD-M4 "` | **ĐỎ** | `Expected length: 1 \| Received length: 0` |
| 27 | `MUT-M4e` | Bỏ kiểm người nhận là người vừa nhắn | `saas-issue-notifier.service.ts:100` | `saas-issue-notifications.integration-spec.ts -t "VD-M4h"` | **ĐỎ** | `Expected [] \| Received [{ event_key: "SAAS_ISSUE_MESSAGE_ADDED:...", params: { authorRole: "REPORTER", issueCode: "BM11-2026-000001" } }]` |
| 28 | `MUT-M4f` (1) | Người làm thay là người báo không chuyển sang người phụ trách | `saas-issue-acting.service.ts:80` | `saas-issue-notifications.integration-spec.ts -t "VD-M4i"` | **ĐỎ** | `Expected ["3b980a67-..."] \| Received []` |
| 29 | `MUT-M4f` (2) | Người phụ trách là người báo chuyển sang IT được giao | `saas-issue-acting.service.ts:80` | `saas-issue-notifications.integration-spec.ts -t "VD-M4j"` | **ĐỎ** | `Expected [] \| Received [{ event_key: "SAAS_ISSUE_MESSAGE_ADDED:...", params: { authorRole: "REPORTER", issueCode: "BM11-2026-000003" } }]` |
| 30 | `MUT-M5` (1) | Mỗi máy một thông báo (chỉ bỏ `DISTINCT`) | `notice.repo.ts:95` | `devices-acknowledgement.integration-spec.ts -t "VD-M5"` | **TƯƠNG ĐƯƠNG** | PASS do `eventKey: MONITORING_NOTICE_PUBLISHED:${noticeId}:${employeeId}` chống trùng ở tầng `notifyInApp` (xem vế 1b) |
| 30b | `MUT-M5` (1b) | Bỏ `DISTINCT` + đổi `eventKey` theo dòng | `notice.repo.ts:95` + `notice-publication-notifier.service.ts:28` | `devices-acknowledgement.integration-spec.ts -t "VD-M5"` | **ĐỎ** | `Expected [lan] \| Received [lan, lan]` |
| 31 | `MUT-M5` (2) | Bỏ lọc bộ thu thập | `notice.repo.ts:99` | `devices-acknowledgement.integration-spec.ts -t "VD-M5"` | **ĐỎ** | `Expected [lan] \| Received [minh, lan]` |
| 32 | `MUT-M5` (3) | Bỏ lọc đã dừng thu | `notice.repo.ts:100` | `devices-acknowledgement.integration-spec.ts -t "VD-M5"` | **ĐỎ** | `Expected [lan] \| Received [lan, tu]` |
| 33 | `MUT-M6a` | Không bớt ghế Standard | `seat-upgrade.service.ts:330` | `seat-purchase-m6.integration-spec.ts -t "VD-M6a"` | **ĐỎ** | `Expected length: 2 \| Received length: 1` |
| 34 | `MUT-M6b` | So số tiền kỳ vọng với giá đầy đủ | `seat-purchase.policy.ts:196` | `seat-purchase-m6.integration-spec.ts -t "VD-M6b"` | **ĐỎ** | `Expected { amount: "150000" } \| Received { amount: "400000" }` |
| 35 | `MUT-M6c` | Bỏ kiểm đúng dòng Lan đang giữ | `seat-upgrade.service.ts:198` | `seat-purchase-m6.integration-spec.ts -t "VD-M6f"` | **ĐỎ** | `expected 422 "Unprocessable Entity", got 201 "Created"` |
| 36 | `MUT-M6d` | Bỏ kiểm giá mới lớn hơn giá cũ | `seat-upgrade.service.ts:201` | `seat-purchase-m6.integration-spec.ts -t "VD-M6g"` | **ĐỎ** | `expected 422 "Unprocessable Entity", got 201 "Created"` |
| 37 | `MUT-M6e` | Ghi mua ở giao dịch riêng | `seat-upgrade.service.ts:94,111,144,298` | `seat-purchase-m6.integration-spec.ts -t "VD-M6i"` | **ĐỎ** | `Expected: 0 \| Received: 1` |
| 38 | `MUT-M6f` | Phần cộng của hãng xuất sau dùng giá đầy đủ | `seat-purchase.repo.ts:108` | `seat-purchase-m6.integration-spec.ts -t "VD-M6e"` | **ĐỎ** | `Expected { amount: "2950000" } \| Received { amount: "3200000" }` |
| 39 | `MUT-M6g` | Trần cờ vượt dùng giá đầy đủ | `purchase-invoice-pool-expectation.service.ts:163` | `seat-purchase-m6.integration-spec.ts -t "VD-M6c"` | **ĐỎ** | `Expected value: "OVER_APPROVED" \| Received array: []` |
| 40 | `MUT-M6h` | Không trừ ghế cũ khi ghi trễ | `purchase-invoice-pool-expectation.service.ts:341` | `seat-purchase-m6.integration-spec.ts -t "VD-M6l"` | **ĐỎ** | `Expected: "MATCHED" \| Received: "PRICE_QUANTITY_EXCEPTION"` |
| 41 | `MUT-M6i` | Kiểm ghế trống trước khi kiểm đúng dòng cũ | `seat-upgrade.service.ts:140` | `seat-purchase-m6.integration-spec.ts -t "VD-M6f"` (sau khi tách `subM` cho `VD-M6m`) | **ĐỎ** | `expected 422 "Unprocessable Entity", got 409 "Conflict"` |

## So sánh phiếu lệch demo và cờ hóa đơn trước / sau M1

Chạy `shared-demo-v5` (ngày nghiệp vụ `2026-12-30`) trên Postgres cục bộ cổng `55435`, vai trò `slm_seed` (`NOSUPERUSER CREATEDB`):
- Trước M1: `977b245da` (388 migrations) — `seed exit=0`, `ĐÃ CÓ 6 · ĐÃ GHI 121` (`30` `purchase_invoices`, `5` `invoice_discrepancy_cases`).
- Sau M1+M2+M6: `a63acdeb6` (390 migrations) — `seed exit=0`, `ĐÃ CÓ 6 · ĐÃ GHI 121` (`30` `purchase_invoices`, `5` `invoice_discrepancy_cases`).

### Phiếu lệch demo (`invoice_discrepancy_cases` JOIN `purchase_invoices`) — giống hệt 100%

| `number` | `link_kind` | `invoice_state` | `match_result` | `mismatches` | `difference_minor` | `case_state` | `outcome` | Khác biệt |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `W10-HIST-GITHUB-202611` | `SUBSCRIPTION` | `CONFIRMED` | `PRICE_QUANTITY_EXCEPTION` | `{UNIT_PRICE}` | `NULL` | `OPEN` | `NULL` | Không đổi |
| `W9-INV-13` | `SUBSCRIPTION` | `CONFIRMED` | `PRICE_QUANTITY_EXCEPTION` | `{QUANTITY,EXPECTED_AMOUNT}` | `NULL` | `OPEN` | `NULL` | Không đổi |
| `W9-INV-14` | `SUBSCRIPTION` | `CONFIRMED` | `PRICE_QUANTITY_EXCEPTION` | `{QUANTITY,EXPECTED_AMOUNT}` | `0` | `CLOSED` | `EXPLAINED` | Không đổi |
| `W9-INV-15` | `SUBSCRIPTION` | `CONFIRMED` | `PRICE_QUANTITY_EXCEPTION` | `{QUANTITY,EXPECTED_AMOUNT}` | `0` | `CLOSED` | `EXPLAINED` | Không đổi |
| `W9-INV-16` | `SUBSCRIPTION` | `CONFIRMED` | `PRICE_QUANTITY_EXCEPTION` | `{QUANTITY,EXPECTED_AMOUNT}` | `NULL` | `OPEN` | `NULL` | Không đổi |

### Hóa đơn & cờ (`purchase_invoices`) — 25/30 giống hệt, 5 dòng đổi đúng chủ đích M1

Toàn bộ `match_result`, `flags` (đều `{}`), `quantity`, `expected_quantity`, `expected_unit_price_original_minor`, `net_minor`, `service_month` **không đổi** ở cả 30 hóa đơn. Đúng 5 hóa đơn thuộc 2 thuê bao đa dòng khác đơn giá (Figma: Dev `375000` / Full `500000`; Claude: Standard `625000` / Premium `3125000`) chuyển `unit_price_original_minor` sang `NULL`:

| `number` | `link_kind` | `state` | `match_result` | `flags` | `qty` / `exp_qty` | `unit_price_original_minor` (`977b245da` → `a63acdeb6`) | `net_minor` |
| --- | --- | --- | --- | --- | --- | --- | ---: |
| `L98-HIST-FIGMA-202609` | `SUBSCRIPTION` | `CONFIRMED` | `MATCHED` | `{}` | 9 / 9 | `500000` → `NULL` | 4375000 |
| `L98-HIST-FIGMA-202610` | `SUBSCRIPTION` | `CONFIRMED` | `MATCHED` | `{}` | 9 / 9 | `500000` → `NULL` | 4375000 |
| `W8-INV-04` | `SUBSCRIPTION` | `SUBMITTED` | `MATCHED` | `{}` | 9 / 9 | `500000` → `NULL` | 4375000 |
| `W8-INV-05` | `SUBSCRIPTION` | `SUBMITTED` | `MATCHED` | `{}` | 6 / 6 | `625000` → `NULL` | 8750000 |
| `W9-INV-14` | `SUBSCRIPTION` | `CONFIRMED` | `PRICE_QUANTITY_EXCEPTION` | `{}` | 10 / 9 | `500000` → `NULL` | 4875000 |

## Mốc 2 (M2 — mua gộp cho người đang chờ)

| Mục | Commit | Nội dung |
| --- | --- | --- |
| M2 writer | `d29ca3239` | Mở hàm công khai `ProvisioningGrantWriter.openPurchased` (không đổi `write`) |
| M2 chính | `0bf1f494e` | `GrantRequestGate.countGrantable`, `GrantBatchTasksService` / `ProvisioningGrantBatchService`, `SeatPurchaseRouteService`, `GrantBatchItemError`, OpenAPI + unit/HTTP specs |
| M2 test + docs | `5756f409f`, `e5918c480`, `89b435f87` | `seat-purchase-m2.integration-spec.ts` (`VD-M2a..w`, trừ `d`/`j`), `seat-purchase-m2-concurrency.integration-spec.ts` (`VD-M2d`, `VD-M2j`), `FE-HANDOFF.md`, `PROGRESS-D6-M.md` |
| Gộp `int/d6` | `8a47609b4` | Đã gộp và điều phối duyệt |

## Mốc 1 (M3, M4, M5, M1)

- **Branch SHA:** `4d5163988`
- **CI đủ (`feat/d6-m-business-fixes`):** `52565073733` (9/9 job xanh)
- **Gộp `int/d6`:** `977b245da` → **`5f21f422a`**
- **Nightly (`int/d6` `5f21f422a`):** `52573697224` (6/6 job xanh)

## Gộp dev (Chặng A)

| Bước | Nhánh nguồn | Nhánh đích | SHA trước | SHA sau | CI | Nightly |
| --- | --- | --- | --- | --- | --- | --- |
| A1 | `feat/d6-sync-dev` (`2b11f43c7`, merge `origin/dev` `fc3e04822`) | `int/d6-dev` | `4ead34e86` | `af4d96d4d` | `52508020520` (8/8 xanh) | `52516318152` (6/6 xanh) |
| A2 | `feat/d6-sync-dev-api` (`5a457d365`, merge `int/d6-dev` `af4d96d4d`) | `int/d6` | `92e277641` | `977b245da` | `52527507611` (9/9 xanh) | — |

## Commits Mốc 1 (đã rebase lên `977b245da`)

| Mục | Commit | Nội dung |
| --- | --- | --- |
| M3 | `cf0d33f8d` | Từ chối `requestId` trên lô khóa không phải `REQUEST` (`422 LICENSE_LOT.REQUEST_NOT_ALLOWED`) |
| M4 | `045029040` | Chặn IT không phụ trách nhắn phiếu báo lỗi (`403 SAAS_ISSUE.NOT_IN_CHARGE`) + báo `SAAS_ISSUE_MESSAGE_ADDED` |
| M5 | `9c6887c70` | Báo `MONITORING_NOTICE_PUBLISHED` cho người giữ thiết bị đang thu thập |
| M1 chính | `a5dff6d1d` | Migration `20261231030000_purchase_invoice_unit_price_optional`, `periodBillingOf`, `billingDayOf` (`D29-11`), `UNIT_PRICE_REQUIRED`, `hasOtherOpenCase`, demo documents |
| M1 test | `9b3442096` | `purchase-invoice-m1.integration-spec.ts` + cập nhật `documents.spec.ts` |
| M1 test phụ | `edc4c72e4` | `purchase-invoice-m1-extra.integration-spec.ts` (`VD-M1f/h/q/r/t/u/v`) |
| M1 khoản 6 | `e21659f8c` | AI điền sẵn hóa đơn nhiều giá (`unitPriceBlank`, `VD-M1k`) |

## Bảng GAP (luật cứng D16-AC / D16-AF / D22-62)

| Mã | Mục | Tình huống | Quyết định & lý do |
| --- | --- | --- | --- |
| GAP-1 | M1 khoản 5 / VD-M1k | `resolveSubscriptionD2` có sẵn guard `l.subscriptionLineId === undefined` và `isValidPlanLine(l)` trước khi tính đơn giá. `SPEC-D6-M.md` không nêu bỏ guard này. | Giữ nguyên guard `subscriptionLineId === undefined`; chỉ đặt `unitPriceBlank: true` và điền `quantity` khi mọi dòng gói đều hợp lệ, có đơn giá đọc/suy được và có ≥ 2 đơn giá khác nhau. |
| GAP-2 | M1 test `VD-M1f` | `POST /subscription-lines/:id/purchases` chưa hỗ trợ mục đang chờ (là phạm vi M2). | Dựng bước mua thêm 3 ghế trên dòng Premium 0 ghế (vừa tạo qua API) bằng API `POST /subscription-lines/:id/seat-corrections` (`delta: 3`, `effectiveOn: 10/10`) để kiểm đúng hành vi sổ ghế trước khi M2 vào. |
| GAP-3 | M1 test `VD-M1q`, `VD-M1r`, `VD-M1u`, `VD-M1v` | `VD-M1q` và `VD-M1r` cần trạng thái sổ `MEMBER`/`invoicedLater` lịch sử; `VD-M1u`/`VD-M1v` cần `commitment_term_months = 12`. | Chèn SQL trực tiếp tuân thủ đầy đủ CHECK constraint, không sửa code sản xuất. |
| GAP-4 | Seed demo trước/sau M1 | *(Đã đóng ở lượt 30/12)* Đã chạy đủ trên Postgres cục bộ cổng `55435` (`NOSUPERUSER CREATEDB`). | Ghi đầy đủ bảng đối chiếu ở mục _So sánh phiếu lệch demo và cờ hóa đơn trước / sau M1_ phía trên. |
| GAP-5 | M1 test cũ | Đổi kỳ vọng `purchase-invoice-pool-billing-day.policy.spec.ts` (`D29-11`), `purchase-invoice-pool-expectation.service.spec.ts` (`VD-M1s`), `documents.spec.ts`, và test cũ M4. | Đã ghi rõ lý do theo `SPEC M1` / `SPEC M4` ở commit tương ứng. |
| GAP-6 | M2 kiến trúc `group-is-private` | `.dependency-cruiser.cjs` cấm `seat-purchase/` import trực tiếp `provisioning/tasks/` và thư mục `provisioning/` chạm trần 25 tệp. | Đặt thực thi tại `provisioning/tasks/grant-batch-tasks.service.ts`, thêm cầu nối `@Injectable()` `provisioning/provisioning-grant-batch.service.ts`, và chuyển `failure.policy.spec.ts` vào `provisioning/specs/`. |
| GAP-7 | M2 test cũ (`tasks[]`) | `SPEC M2` thêm `tasks[]` vào câu trả lời của `POST /subscription-lines/{id}/purchases` và thay `ProvisioningTaskFrame` bằng `ProvisioningGrantBatchService`. | Cập nhật mock ở `subscription-line-seats.http-spec.ts`, `seat-purchases.http-spec.ts`, `seat-purchase-route.service.spec.ts`, `seat-purchase-switch-route.service.spec.ts`. |
| GAP-8 | M2 `VD-M2q` (thuê bao đã ghi hủy) | `renewal-outcome` đóng dòng với `closedReason = 'ENDED'` dù thuê bao vẫn `ACTIVE` tới cuối kỳ. | Kiểm `sharedPool.isEnding(tx, context.period.id)` trước `assertSingleLineDates` để ném `ProvisioningSubscriptionError('NOT_GRANTABLE')` (422) đúng `SPEC M2` khoản 4 & `VD-M2q`. |
| GAP-9 | M6 đột biến `MUT-M6i` (`VD-M6m`) | `VD-M6m` dùng chung `subHM`/`premiumPlanId` với `VD-M6h` (còn `reqH` đang `AWAITING_EXECUTION` sau rollback), nên `free (1) > stillWaiting (1)` thành `false` và `MUT-M6i` sống. | Tách `VD-M6m` sang `subM` riêng (`createSub({ standardQty: 5, premiumQty: 1 })`); chạy lại `MUT-M6i` đỏ ngay (`expected 422 "Unprocessable Entity", got 409 "Conflict"`). |
| GAP-10 | M5 đột biến `MUT-M5` (1) | Bỏ `DISTINCT` ở `notice.repo.ts:95` vẫn pass vì `eventKey` ở `notice-publication-notifier.service.ts:28` đã chống trùng per `(noticeId, employeeId)`. | Không sửa code sản xuất; chạy thêm vế 1b (bỏ `DISTINCT` + đổi `eventKey` theo dòng) đỏ ngay (`Expected [lan] \| Received [lan, lan]`). |
| GAP-11 | Thiếu mã trong tên test | Điều phối soát thiếu mã `VD-12b` (`purchase-invoice-seat-purchase-recorder`), `VD-J1e`, `VD-J1f` (`personal-data.integration-spec.ts`). | Đã bổ sung đúng mã vào tên test, không đổi logic/kỳ vọng test. |
