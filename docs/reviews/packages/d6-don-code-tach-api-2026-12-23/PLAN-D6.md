# PLAN Đợt 6

- **Bản:** 0.7 (25/12/2026), theo [SPEC-D6.md](SPEC-D6.md) 0.8. Chỉ gồm lát A–D; các lát E–L, T có SPEC và PLAN riêng. **Chưa chạy EGM.** Tên tệp và số đếm lấy ở `origin/dev` `f40d30661`.

## 0. Soát lại trước khi giao (điều phối)

Chạy trên `dev` sau khi các nhánh đang chạy đã merge; lệch thì sửa SPEC và PLAN trước EGM.

```bash
git grep -nE "revocation-completion|/provisioning-tasks/.*/complete" origin/dev -- src test
git grep -nE "purchase-invoices(/preview)?['\"\`]" origin/dev -- src/cli test
git grep -lE "/subscriptions['\"\`]" origin/dev -- src/cli test
git grep -nE "subscription-renewals" origin/dev -- src/cli test
git grep -nE "provisioningTaskComplete|purchaseInvoice(Submit|Preview)|subscriptionCreate|subscriptionRenewal(Propose|RecordOutcome)" origin/dev -- src test
```

Đã đếm 23/12: 0 hồ sơ dở. Đếm lại trước khi phát hành (chỉ đọc): `SELECT state, count(*) FROM subscription_renewals GROUP BY state;`

## 1. Nhánh và thứ tự

**Coder (`D24-49`, thay cách chia ở `D23-2`):** Bảo làm A, C; Neon làm B, D. Bảng chia đủ các lát E–L ở mục 1a. C tách nhánh sau khi A đã vào `int/d6`. B bắt đầu sau khi lát H đã vào `dev` và `int/d6` đã gộp `dev`, vì hai lát cùng sửa `purchase-invoice/`.

| Lát | Nhánh                           | Tách từ  | Merge vào                               |
| --- | ------------------------------- | -------- | --------------------------------------- |
| A   | `feat/d6-a-provisioning-routes` | `int/d6` | `int/d6`                                |
| B   | `feat/d6-b-invoice-routes`      | `int/d6` | `int/d6`                                |
| C   | `feat/d6-c-subscription-routes` | `int/d6` | `int/d6`                                |
| D   | `feat/d6-d-swagger-cleanup`     | `int/d6` | `int/d6`; D1 làm sau khi A, B, C đã vào |

`openapi.json`, `docs/generated/` do mọi lát sinh lại ⟹ nhánh merge sau phải gộp `int/d6` rồi chạy lại generator, không giải xung đột bằng tay. Hai chat không chạy nightly cùng lúc.

## 1a. Ai làm lát nào, theo thứ tự nào

**Bắt đầu khi** cả bốn phần Đợt 5 xong (`D24-50`). Gói khẩn cấp đã vào `dev` (#321). AI Gói 4 chưa vào `dev`: chỉ chặn H2 và K, không chặn các lát khác.

Chia theo **vùng tệp** để hai người không sửa cùng tệp cùng lúc. Trong một cột làm nối tiếp từ trên xuống.

| Thứ tự | Bảo — `licensing`, `catalog`, `personnel` | Neon — `budgets`, `requests`, `usage`, `ai-assist`, seed |
| --- | --- | --- |
| 1 | G (thu hồi, gia hạn) | F (tiền) |
| 2 | I1 → I3 (workspace) | H (hóa đơn) |
| 3 | A (tách API cấp, thu hồi) | J (luồng phụ), rồi B (tách API hóa đơn) |
| 4 | C (tách API thuê bao, gia hạn) | I4, I6, I7 (số liệu dùng), K (AI) |
| 5 | E (dọn code, DB) | D (Swagger), L (seed, test), T (Tool) |

- G và F chạy song song được, trừ `requests/grant/seat-release.service.ts`: chỉ F sửa tệp này.
- G trước A: cả hai sửa `revocation-completion/`. I1 trước A: cả hai sửa đường cấp seat.
- L1 (ngày cứng trong test) làm bất cứ lúc nào trước 01/01/2027.
- I4 chờ Tool bản T2 phát hành. K chờ AI Gói 4 vào `dev`. T ở repo Tool-SEP, không đụng tệp của lát nào khác; Neon chen vào lúc phải chờ.

**Hai đường vào `dev`:** F, G, H, I, J, K, L vào thẳng `dev`, vì không xóa route FE đang gọi. A, B, C, D và E1 gom ở `int/d6`, chờ FE đổi xong mới vào `dev`. Mỗi lần có lát mới vào `dev` thì `int/d6` gộp `dev`.

## 1b. Trần của gate (đo ở `f40d30661`)

Mỗi thư mục tối đa **25 tệp**, tính cả spec (`capability-graph`). Trong vùng A–D các thư mục đã đúng 25: `licensing/{provisioning,provisioning/tasks,subscription-renewal,assignment,public}/`, `catalog/{subscription,public,contract}/`, `requests/purchase-invoice/` ⟹ **không thêm tệp thẳng vào các thư mục này**; đặt vào thư mục con như bảng dưới. Tệp `src` tối đa 500 dòng code, hàm 60 dòng, `complexity` 12; spec unit 400 dòng; `test/support` 400 dòng; spec http / integration 800 dòng. Không thêm mục vào `eslint-suppressions.json`. Đợt 5 và các lát trước có thể đổi các số này ⟹ đo lại ở mục 0.

## 2. Lát A

Đường dẫn tính từ `src/modules/licensing/provisioning/`.

| Task | Tệp                                                                                                                                                        | Việc                                                                                                                                                                                                          |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A0   | Thư mục mới `grant-completion/`                                                                                                                            | Chuyển từ `tasks/`, không đổi nội dung: `provisioning-grant-completion.service.ts`, `in-place-switch-completion.service.ts` và spec của chúng, `provisioning-complete-lock.service.spec.ts`. **Commit riêng** |
| A1   | `completion-route.policy.ts` + spec (trong `grant-completion/`)                                                                                            | Hàm thuần, chữ ký ở dưới                                                                                                                                                                                      |
| A2   | `provisioning.errors.ts`, `provisioning.http-errors.ts`                                                                                                    | `ProvisioningCompletionRouteMismatchError(expected)` ⟹ 422 `PROVISIONING.COMPLETION_ROUTE_MISMATCH`; câu tiếng Việt ở nơi các mã `PROVISIONING.*` khác đang khai (gate `user-messages`)                       |
| A3   | `grant-completion/grant-completion.dto.ts`, `grant-completion/grant-completion-tasks.controller.ts` (mới)                                                  | 5 thân, 5 route                                                                                                                                                                                               |
| A4   | `tasks/provisioning.service.ts`, `grant-completion/provisioning-grant-completion.service.ts`                                                               | `complete(…, input)` có thêm `expected`; kiểm ở dòng đầu của `ProvisioningGrantCompletion.write`, trước `evidenceFiles.attach`                                                                                |
| A5   | `revocation-completion/revocation-completion.dto.ts` (mới), `revocation-completion.service.ts`, `revocation-tasks.controller.ts`                           | 4 thân, 4 route; `expected`; đọc `planOf` ngay sau `assertNotBefore`                                                                                                                                          |
| A6   | `tasks/provisioning-tasks.controller.ts`, `provisioning.dto.ts`, `licensing.module.ts`                                                                     | Xóa 2 route và 2 schema cũ, đăng ký controller mới                                                                                                                                                            |
| A7   | `src/cli/seed/steps/`: `request-actions.ts`, `returns.steps.ts`, `personnel.steps.ts` và spec                                                              | Chọn route theo kiểu cấp                                                                                                                                                                                      |
| A8   | Khoảng 25 tệp gọi `revocation-completion`, 20 tệp gọi `complete`: gồm `test/flows/mf1-*`, `mf5-*`, harness ở `test/support/`                               | Dùng **một** helper test nhận kiểu cấp ⟹ đường dẫn và thân; không sửa kỳ vọng kết quả                                                                                                                         |
| A9   | `api-coverage-manifest-provisioning-evidence.ts`, `openapi-example-messages-…`, `openapi-example-route-codes-provisioning-evidence.ts`, README `licensing` | Tập mã lỗi mỗi route phải đúng, không chép nguyên bảng cũ                                                                                                                                                     |

```ts
// grant-completion/completion-route.policy.ts
export type GrantCompletionRoute =
  'personal-completion' | 'seat-completion' | 'key-completion' | 'internal-completion' | 'extension-completion';
export type RevocationRoute = 'personal-revocation' | 'seat-revocation' | 'key-revocation' | 'internal-revocation';

/** EXTEND luôn là 'extension-completion'; GRANT theo kiểu cấp; K3 ⟹ null. */
export function grantCompletionRouteOf(kind: 'GRANT' | 'EXTEND', type: ProvisioningKind): GrantCompletionRoute | null;
export function revocationRouteOf(type: ProvisioningKind): RevocationRoute | null;
/** Ném ProvisioningCompletionRouteMismatchError(right) khi `called !== right`. */
export function assertCompletionRoute<R extends string>(called: R, right: R | null): void;
```

Commit: (1) A0; (2) A1–A6 kèm test mới; (3) A7; (4) A8; (5) A9 và tệp sinh.

## 3. Lát B

| Task | Tệp chính                                                                                                                                                                                                                                                                                                                                                                |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| B1   | `requests/purchase-invoice/submission/purchase-invoice-submission.dto.ts` (mới): bốn thân nộp, bốn thân xem trước; dùng lại `invoiceFields` (export từ `purchase-invoice.dto.ts`). `PurchaseInvoiceFormInput`, `PurchaseInvoiceSubmitInput` thành kiểu khai tay, vẫn có `link`                                                                                             |
| B2   | `submission/purchase-invoice-submissions.controller.ts` (mới) 8 route: nộp trả 201, xem trước trả 200, cùng `message` cũ. Bảng lỗi `PREVIEW_ERRORS`, `SUBMIT_ERRORS` chuyển sang `submission/`; route nộp lại vẫn dùng phần chung. Xóa 2 route cũ ở `purchase-invoices.controller.ts`. Các đường dẫn không trùng mẫu `:id/…` đang có, nên thứ tự đăng ký không ảnh hưởng |
| B3   | Seed `demo-documents.steps.ts`, `demo-invoice-period.steps.ts` và spec                                                                                                                                                                                                                                                                                                   |
| B4   | Test: 7 tệp integration (gồm `_serial/database-runtime-role-invoice-write`), `test/flows/purchase-invoice.flow-spec.ts` (3 chỗ gọi, chạy ở nightly `flows`), http hóa đơn, `openapi-presentation.http-spec.ts` (dòng 331), `openapi-request-rules.http-spec.ts` (danh sách mảng `uniqueItems` đổi vì `subscriptionLineIds` nay ở 2 thân)                                 |
| B5   | Manifest, mã lỗi mẫu, README `requests`, `docs/guides/ai-features-usage.md`                                                                                                                                                                                                                                                                                              |

## 4. Lát C

| Task | Tệp chính                                                                                                                                                                                                                                                      |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1a  | **Trước khi xóa:** chụp dữ liệu lưu khi khai **một gói** cho VD-14, VD-14b, VD-14c, VD-15b trên mã cũ; các giá trị đó thành kỳ vọng của test khai một dòng. Năm chỗ lệch ở bảng SPEC C1 là đã biết; lệch thêm ⟹ GAP, dừng                                      |
| C1b  | `catalog/subscription/subscription.dto.ts`, `subscription.service.ts` (xóa nhánh `planId`), `subscription-lines.service.ts` (`declare`), policy, errors, http-errors                                                                                           |
| C1c  | Seed `catalog.steps.ts` (`subscriptionBody`), test khoảng 35 tệp qua helper chung                                                                                                                                                                              |
| C2   | `subscription-change.service.ts`, `subscription-change-guard.service.ts`, `pool/subscription-pool.service.ts`, `subscription.policy.ts`, `subscription.repo.ts`, controller, DTO; route `workspace-change`; xóa nhánh chết theo SPEC C2 thành **commit riêng** |
| C2b  | Đang gọi route C4 sẽ xóa: `subscription-renewal-legacy-outcome.integration-spec.ts`, `year-start-in-place-switch.integration-spec.ts` (dòng 311), `test/support/renewal-harness.ts` ⟹ xử lý cùng C4                                                                                                                                              |
| C3   | `subscription-renewal.dto.ts`, `subscription-renewals.controller.ts`; `record/renewal-record.service.ts` (`check`: hủy nhiều dòng, `D24-1`), chi tiết lỗi ở `renewal-record.policy.ts`; seed `renewals.steps.ts`; 13 tệp test                                                                                                                                                    |
| C4   | Xóa route `outcome`; test http liên quan                                                                                                                                                                                                                       |
| C5   | Manifest, mã lỗi mẫu, README `catalog`, `licensing`                                                                                                                                                                                                            |

## 5. Lát D

| Task | Tệp chính                                                                                                                                                                                                    |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D1   | `src/app/openapi-tag-groups.ts` (mới), `configure-application.ts`, test phủ đủ tag                                                                                                                           |
| D2a  | `infrastructure/redis/redis-client.factory.ts` và các nơi đóng: `redis-confirmation-code-store.ts`, `queue-board.mount.ts`, `queue-producers.ts`, `queue-worker-factory.ts`, `fallback-throttler.storage.ts` |
| D2b  | `policies/initial/*.types.ts`, `policies/checklist/system-guards.policy.ts` và spec                                                                                                                          |
| D2c  | BL-#146, phần được làm của BL-#104, NEW-05                                                                                                                                                                   |
| D3 | `licensing/department-tools/department-software-proposals.controller.ts`, `department-software.dto.ts`: hai ví dụ thân |
| D4 | `policies/public/policy-checklist.types.ts`, `policies/initial/pol-saas.types.ts` và spec, `policies/checklist/system-guards.policy.ts` và spec, `library/library-content.policy.spec.ts` (đổi mã bước giả), `cli/seed/steps/checklist-kit.ts` và spec, README `policies` |
| D5 | `app/openapi-tag-groups.ts` (mô tả tag); `@ApiOperation` của năm operation ở SPEC D5: controller `out-of-process-cases` (`usage`), controller hồ sơ thuế nhà cung cấp; README hai module. Một hằng dùng chung cho câu mô tả |

## 5a. Task nào khóa ví dụ và đột biến nào

| Task | VD | MUT |
| --- | --- | --- |
| A | VD-1 → VD-10; VD-22 phần `complete`, `revocation-completion` | MUT-1 → MUT-4 |
| B | VD-11, VD-12, VD-12b, VD-12c, VD-13; VD-22 phần `purchase-invoices` | MUT-5, MUT-5b |
| C1 | VD-14, VD-14b, VD-14c, VD-14d, VD-15, VD-15b, VD-16; VD-22 phần `planId` | MUT-6, MUT-6b, MUT-6c, MUT-6d |
| C2 | VD-17, VD-18 | MUT-8 |
| C3 | VD-19, VD-20, VD-20b → VD-20f, VD-21 | MUT-7, MUT-7b → MUT-7e |
| C4 | VD-22 phần `outcome` | — |
| D1 | VD-24 | — |
| D2a | VD-23 | — |
| D3 | VD-28 | — |
| D4 | VD-26, VD-27 | MUT-9 |
| D5 | VD-29 | — |
| Mọi lát đổi seed | VD-25 | — |

## 6. Kiểm trước khi báo xong

`pnpm check`, `pnpm test:http`, `pnpm openapi:export`, integration của module đã chạm trên Postgres riêng, seed; rồi CI và nightly xanh đúng SHA cuối. Tự chạy đủ MUT của lát. Không sửa số đếm trong `seed-rerun`.

## 7. Phần điều phối và Owner

1. Sửa `Docs/Decisions/Bộ chính sách khởi tạo.md` (bỏ bước `1.3`). Soát mục 0, chạy EGM, tạo `int/d6`, hẹn ngày với FE.
2. Review từng lát đủ 16 dòng.
3. Cập nhật `Docs/Figma UI-UX/API-Integration/` (luồng cấp, thu hồi, hóa đơn, thuê bao, gia hạn, `changes/`) khi `int/d6` xong; gửi `FE-HANDOFF.md`.
4. Gửi `openapi.json` của `int/d6`, mô tả API và [FE-HANDOFF](FE-HANDOFF.md) cho ba bạn FE sau khi BE xong (`D24-48`).
5. FE xong ⟹ Owner merge `int/d6` vào `dev`, rồi `main`, và nhánh FE cùng lượt.
