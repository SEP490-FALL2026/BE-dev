# PROGRESS Đợt 6 Lát M

- **Bản:** Mốc 1 đã gộp `int/d6` (`5f21f422a`); M2 đã hoàn thành code + test + docs, chờ chạy CI + nightly Mốc 2
- **Nhánh:** `feat/d6-m-business-fixes` (tách từ `origin/int/d6`, đã rebase lên `977b245da`, Mốc 1 tại `4d5163988`, đã ff-only `origin/int/d6` `5f21f422a`)
- **SPEC / PLAN:** [SPEC-D6-M.md](SPEC-D6-M.md) 1.1, [PLAN-D6-M.md](PLAN-D6-M.md) 1.1

## Mốc 2 (M2 — mua gộp cho người đang chờ)

| Mục | Commit | Nội dung |
| --- | --- | --- |
| M2 writer | `d29ca3239` | Mở hàm công khai `ProvisioningGrantWriter.openPurchased` (không đổi `write`) |
| M2 chính | `0bf1f494e` | `GrantRequestGate.countGrantable`, `GrantBatchTasksService` / `ProvisioningGrantBatchService`, `SeatPurchaseRouteService`, `GrantBatchItemError`, OpenAPI + unit/HTTP specs |
| M2 test + docs | *(commit này)* | `seat-purchase-m2.integration-spec.ts` (`VD-M2a..w`, trừ `d`/`j`), `seat-purchase-m2-concurrency.integration-spec.ts` (`VD-M2d`, `VD-M2j`), `FE-HANDOFF.md`, `PROGRESS-D6-M.md` |

### Bảng VD ⟹ test (M2)

| VD | Tệp test |
| --- | --- |
| `VD-M2a`, `VD-M2b` | `test/integration/licensing/seat-purchase-m2.integration-spec.ts` |
| `VD-M2c`, `VD-M2e`, `VD-M2f`, `VD-M2g`, `VD-M2h`, `VD-M2i` | `test/integration/licensing/seat-purchase-m2.integration-spec.ts` |
| `VD-M2k`, `VD-M2l`, `VD-M2m`, `VD-M2n`, `VD-M2o`, `VD-M2p` | `test/integration/licensing/seat-purchase-m2.integration-spec.ts` |
| `VD-M2q`, `VD-M2r`, `VD-M2s`, `VD-M2t`, `VD-M2u`, `VD-M2v`, `VD-M2w` | `test/integration/licensing/seat-purchase-m2.integration-spec.ts` |
| `VD-M2d`, `VD-M2j` (20 lượt × 3 người, 60 Request trong `beforeAll`) | `test/integration/licensing/seat-purchase-m2-concurrency.integration-spec.ts` |
| Ca soát thêm (người vừa nghỉ việc) | `test/integration/licensing/seat-purchase-m2.integration-spec.ts` |

### Bảng MUT ⟹ test phủ (M2)

| MUT | Phủ bởi test |
| --- | --- |
| `MUT-M2` | `VD-M2a`, `VD-M2b` (`seat-purchase-m2.integration-spec.ts`) |
| `MUT-M2b` | `VD-M2c`, `VD-M2m` (`seat-purchase-m2.integration-spec.ts`) |
| `MUT-M2c` | `VD-M2f` (`seat-purchase-m2.integration-spec.ts`) |
| `MUT-M2d` | `VD-M2v` (`seat-purchase-m2.integration-spec.ts`) |
| `MUT-M2e` | `VD-M2o` (`seat-purchase-m2.integration-spec.ts`) |
| `MUT-M2f` | `VD-M2l` (`seat-purchase-m2.integration-spec.ts`), `seat-purchase-route.service.spec.ts` |
| `MUT-M2g` | `VD-M2p` (`seat-purchase-m2.integration-spec.ts`) |
| `MUT-M2h` | `VD-M2s` (`seat-purchase-m2.integration-spec.ts`) |
| `MUT-M2i` | `VD-M2n` (`seat-purchase-m2.integration-spec.ts`) |
| `MUT-M2j` | `VD-M2u` (`seat-purchase-m2.integration-spec.ts`), `grant-batch-tasks.service.spec.ts` |

## Mốc 1 (M3, M4, M5, M1)

- **Branch SHA:** `4d5163988`
- **CI đủ (`feat/d6-m-business-fixes`):** `52565073733` (9/9 job xanh: `select`, `quality`, `http-contract`, `e2e-smoke`, `integration-inband`, `integration-release-clock`, `integration (1/2/3)`)
- **Gộp `int/d6`:** `977b245da` → **`5f21f422a`**
- **Nightly (`int/d6` `5f21f422a`):** `52573697224` (6/6 job xanh: `mutation`, `flows`, `integration-inband`, `integration (1/2/3)`)

## Gộp dev (Chặng A)

| Bước | Nhánh nguồn | Nhánh đích | SHA trước | SHA sau | CI | Nightly |
| --- | --- | --- | --- | --- | --- | --- |
| A1 | `feat/d6-sync-dev` (`2b11f43c7`, merge `origin/dev` `fc3e04822`) | `int/d6-dev` | `4ead34e86` *(ban đầu `80b79028f`, ff-only qua `test-d6-l1-test-dates`)* | `af4d96d4d` | `52508020520` (8/8 xanh) | `52516318152` (6/6 xanh) |
| A2 | `feat/d6-sync-dev-api` (`5a457d365`, merge `int/d6-dev` `af4d96d4d`) | `int/d6` | `92e277641` | `977b245da` | `52527507611` (9/9 xanh) | — |

Kiểm 2 lệnh `diff` trên `feat/d6-sync-dev-api`:

```text
=== git diff --stat origin/int/d6 HEAD -- . ':!docs' ':!src/modules/ai-assist' ===
 .github/actions/test-clock/action.yml              |   38 +
 .github/workflows/ci.yml                           |   55 +-
 .github/workflows/nightly.yml                      |   63 +
 package.json                                       |    1 +
 prisma/migrations/20261231011100_.../migration.sql |    0 (đổi tên từ 20261231011000)
 scripts/verify/check-script-order.test.mjs         |   60 +-
 scripts/verify/merged-migrations.txt               |    1 +
 test/README.md                                     |   34 +-
 test/config/jest.integration-serial.cjs            |    6 +-
 test/config/jest.integration.cjs                   |    9 +-
 test/config/release-clock-suites.cjs               |   21 +
 test/config/run-release-clock.cjs                  |   16 +
 test/e2e/paid-request-to-seat.e2e-spec.ts          |    7 +-
 test/fixtures/ai-g4-fix/vd-r1.json                 | 1495 ++++++++++
 test/fixtures/ai-g4-fix/vd-r2.json                 |  832 ++++++
 test/fixtures/ai-g4-fix/vd-r3.json                 |  952 ++++++
 test/fixtures/ai-g4-fix/vd-r4.json                 |  413 +++
 test/fixtures/ai-g4-fix/vd.json                    | 3129 ++++++++++++++++++++
 test/integration/ai-assist/decision-analysis-model.integration-spec.ts | 121 +
 test/integration/ai-assist/invoice-reading.integration-spec.ts         | 148 +
 test/integration/budgets/shared-pool-line-identity.integration-spec.ts |   1 +
 test/integration/budgets/transfer-grace-sweep-ledger.integration-spec.ts | 5 +
 test/integration/dashboards/super-admin-kpi1.integration-spec.ts       |   2 +
 test/integration/licensing/subscription-renewal-record.integration-spec.ts | 17 +-
 test/integration/requests/request-amount-term.integration-spec.ts      |   7 +-
 test/integration/requests/year-start-carried-over.integration-spec.ts  |   6 +-
 26 files changed, 7405 insertions(+), 34 deletions(-)

=== git diff --stat origin/dev HEAD -- src/modules/ai-assist ===
 src/modules/ai-assist/invocation/invocation.repo.ts  | 23 ----------------------
 src/modules/ai-assist/invocation/invocation.types.ts |  6 ------
 2 files changed, 29 deletions(-)
```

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

## Trạng thái test Mốc 1

- **Unit & HTTP cục bộ đã chạy xanh:**
  - M3: `license-lot.policy.spec.ts` (15/15), `license-lots.http-spec.ts` (56/56).
  - M4: `src/modules/licensing/saas-issue/` + `src/modules/notifications/` (39/39 suites, 1142/1142), `notification-target.policy.spec.ts` (21/21).
  - M5: `src/modules/devices/` + notifications text/target/inbox (60/60 suites, 1222/1222).
  - M1: 72/72 suites (733/733), `documents.spec.ts` (3/3), `src/modules/ai-assist/invoice-reading/prefill/` (4/4 suites, 24/24).
- **Integration & MUT DB:** Chưa chạy trên máy cục bộ vì Docker Desktop tắt và chưa có `TEST_DATABASE_ADMIN_URL`. Integration sẽ kiểm trên CI GitHub của nhánh `feat/d6-m-business-fixes`.
- **Seed demo trước/sau M1:** Chưa chạy được trên máy cục bộ do thiếu Postgres (Docker Desktop tắt) — cần báo Owner.

## Bảng GAP (luật cứng D16-AC / D16-AF / D22-62)

| Mã | Mục | Tình huống | Quyết định & lý do |
| --- | --- | --- | --- |
| GAP-1 | M1 khoản 5 / VD-M1k | `resolveSubscriptionD2` có sẵn guard `l.subscriptionLineId === undefined` và `isValidPlanLine(l)` trước khi tính đơn giá. `SPEC-D6-M.md` không nêu bỏ guard này. | Giữ nguyên guard `subscriptionLineId === undefined`; chỉ đặt `unitPriceBlank: true` và điền `quantity` khi mọi dòng gói đều hợp lệ, có đơn giá đọc/suy được và có ≥ 2 đơn giá khác nhau. |
| GAP-2 | M1 test `VD-M1f` | `POST /subscription-lines/:id/purchases` chưa hỗ trợ mục đang chờ (là phạm vi M2). | Dựng bước mua thêm 3 ghế trên dòng Premium 0 ghế (vừa tạo qua API) bằng API `POST /subscription-lines/:id/seat-corrections` (`delta: 3`, `effectiveOn: 10/10`) để kiểm đúng hành vi sổ ghế trước khi M2 vào. |
| GAP-3 | M1 test `VD-M1q`, `VD-M1r`, `VD-M1u`, `VD-M1v` | `VD-M1q` và `VD-M1r` cần trạng thái sổ `MEMBER`/`invoicedLater` lịch sử; `VD-M1u`/`VD-M1v` cần `commitment_term_months = 12` như `realised-saving-on-invoice.integration-spec.ts`. | Chèn SQL trực tiếp tuân thủ đầy đủ CHECK constraint (`seat_changes_member_check`, `seat_changes_vendor_tier_check`, `seat_purchases_due_check`), không sửa code sản xuất. |
| GAP-4 | Seed demo trước/sau M1 | Không chạy được lệnh seed trên Postgres cục bộ vì Docker Desktop tắt và chưa đặt `TEST_DATABASE_ADMIN_URL`. | Không bịa bảng so sánh; ghi rõ phần chưa kiểm để báo Owner quyết định trước khi chốt Mốc 1. |
| GAP-5 | M1 test cũ | Đổi kỳ vọng `purchase-invoice-pool-billing-day.policy.spec.ts` (`D29-11`, bỏ `today`), `purchase-invoice-pool-expectation.service.spec.ts` (`VD-M1s`), `documents.spec.ts` (`unitPriceOriginal` nullable), và test cũ M4 (`SPEC M4: không báo ⟹ báo bên kia`). | Đã ghi rõ lý do theo `SPEC M1` / `SPEC M4` ở commit tương ứng. |
| GAP-6 | M2 kiến trúc `group-is-private` | `PLAN-D6-M.md` ghi đặt `ProvisioningGrantBatchService` tại `licensing/provisioning/tasks/provisioning-grant-batch.service.ts`, nhưng `.dependency-cruiser.cjs` (`group-is-private` + `group-entry-from-capability`) cấm `seat-purchase/` import trực tiếp vào `provisioning/tasks/` và cấm barrel `export ... from` (`architecture-boundaries.gate-spec.ts`); thư mục `provisioning/` cũng đã chạm trần 25 tệp. | Đặt thực thi tại `provisioning/tasks/grant-batch-tasks.service.ts` (đúng đuôi entry `*-tasks.service.ts`), thêm cầu nối `@Injectable()` `provisioning/provisioning-grant-batch.service.ts` (6 hàm ủy quyền, 0 vòng tròn, 0 re-export), và chuyển `failure.policy.spec.ts` vào `provisioning/specs/` để giữ đúng trần 25 tệp. |
| GAP-7 | M2 test cũ (`tasks[]`) | `SPEC M2` thêm trường `tasks[]` vào câu trả lời của `POST /subscription-lines/{id}/purchases` và thay `ProvisioningTaskFrame` bằng `ProvisioningGrantBatchService` trong `SeatPurchaseRouteService`. | Cập nhật mock response thêm `tasks: []` ở `subscription-line-seats.http-spec.ts`, `seat-purchases.http-spec.ts`, và đổi mock dependency ở `seat-purchase-route.service.spec.ts`, `seat-purchase-switch-route.service.spec.ts` (ghi rõ `SPEC M2` trong thân commit `0bf1f494e`). |
| GAP-8 | M2 `VD-M2q` (thuê bao đã ghi hủy) | Khi ghi hủy thuê bao (`CANCEL AS_DECIDED`), `renewal-outcome` đóng dòng với `closedReason = 'ENDED'` (dù thuê bao vẫn `ACTIVE` tới cuối kỳ), khiến `assertLinePurchasableForPurchase` ném 409 `LINE_NOT_PURCHASABLE` trước khi tới `openTasks` (`NOT_GRANTABLE`). | Khi có mục đang chờ và `period.status === 'ACTIVE'`, kiểm `sharedPool.isEnding(tx, context.period.id)` trước `assertSingleLineDates` để ném `ProvisioningSubscriptionError('NOT_GRANTABLE')` (422) đúng `SPEC M2` khoản 4 & `VD-M2q`, giữ nguyên 409 cho mục đã có việc cấp mở. |
