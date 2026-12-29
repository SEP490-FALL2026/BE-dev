# PLAN Đợt 6

- **Bản:** 0.12 (29/12/2026: thêm mục 1c, đổi việc của Neon ở 1a), theo [SPEC-D6.md](SPEC-D6.md) 0.12. Mục 1 và 1a áp cho **mọi** lát; phần còn lại chỉ gồm lát A–D, các lát E–L, T có SPEC và PLAN riêng. Tên tệp và số đếm lấy ở `origin/dev` `f40d30661`.

## 0. Soát lại lúc bắt đầu mỗi lát A, B, C (coder)

Chạy trên `int/d6`; có nơi dùng mới ngoài danh sách trong PLAN ⟹ sửa cùng lượt, ghi GAP (d).

```bash
git grep -nE "revocation-completion|/provisioning-tasks/.*/complete" origin/int/d6 -- src test
git grep -nE "purchase-invoices(/preview)?['\"\`]" origin/int/d6 -- src/cli test
git grep -lE "/subscriptions['\"\`]" origin/int/d6 -- src/cli test
git grep -nE "subscription-renewals" origin/int/d6 -- src/cli test
git grep -nE "provisioningTaskComplete|purchaseInvoice(Submit|Preview)|subscriptionCreate|subscriptionRenewal(Propose|RecordOutcome)" origin/int/d6 -- src test
```

Điều phối: 23/12 đã đếm 0 hồ sơ dở; đếm lại trước khi phát hành (chỉ đọc): `SELECT state, count(*) FROM subscription_renewals GROUP BY state;`

## 1. Nhánh (áp cho mọi lát)

**Không lát nào vào `dev` hay `main` trước khi điều phối review** (`D25-42`, `D26-2`). Hai coder gom việc ở hai nhánh chung:

| Nhánh gộp | Tách từ | Chứa | Sau khi review |
| --- | --- | --- | --- |
| `int/d6-dev` | `origin/dev` | F, G, H (trừ H2), I, J, L và máy chủ 5B của Đợt 5 | Vào `dev` trước, vì không xóa route FE đang gọi |
| `int/d6` | `int/d6-dev`, lúc bắt đầu lát đầu tiên trong A–D | A, B, C, D, E1, M, H2; M6 chỉ sau khi điều phối review | Vào `dev` cùng lượt FE đổi màn (`D24-48`) |

E2 ở nhánh riêng `chore/d6-e2-retired-values`, tách từ `int/d6` sau E1, **không** gộp vào đâu: nó chỉ lên máy chủ sau khi E1 đã chạy ở đó. Ngay trước khi phát hành E2: gộp `dev` mới nhất vào nhánh này, đổi mốc migration cho lớn hơn mọi migration ở `dev`, đối chiếu lại bảng đối tượng (PLAN-D6-E mục 6) với DB đã chạy hết `dev`, chạy lại CI; điều phối giao việc này khi đến lúc. Lát T ở repo Tool-SEP, không gộp vào hai nhánh trên.

**Mỗi nhánh con:**

1. Tách từ nhánh gộp mới nhất, worktree riêng dưới `D:/FPT/FALL2026/worktrees/`.
2. Làm xong, gộp nhánh gộp vào nhánh con, chạy lại các generator (`openapi.json`, `docs/generated/`, `src/generated/`), không giải xung đột tệp sinh bằng tay.
3. CI xanh ở đúng SHA cuối của nhánh con ⟹ **coder tự gộp** vào nhánh gộp bằng `git merge --no-ff`, ghi SHA trước và sau vào PROGRESS. **Trừ E2 và M6**: hai lát này để ở nhánh riêng tới khi điều phối review. Nightly chạy trên nhánh gộp sau mỗi lát; đỏ ⟹ sửa xong mới sang lát kế. Hai người không chạy nightly cùng lúc.
4. Có thay đổi mới ở `int/d6-dev` ⟹ người đang làm trên `int/d6` gộp sang trước khi bắt đầu lát kế.
5. Hai nhánh cùng có migration ⟹ nhánh gộp sau đổi mốc thời gian migration của mình cho lớn hơn mọi migration đang có ở nhánh gộp. Migration chưa vào `dev` nên đổi được; đã vào `dev` thì cấm.
6. **Trước mỗi PR vào `dev`, điều phối** gộp `dev` mới nhất, rồi xếp lại mốc các migration **chưa** vào `dev` theo thứ tự phát hành: 5B → `int/d6-dev` → `int/d6` → E2, giữ thứ tự trong từng nhánh (H4: enum trước CHECK). Lý do: H2 có thể đã ở `int/d6` trước khi một lát khác thêm migration mới hơn vào `int/d6-dev`, mà `int/d6-dev` lại phát hành trước. Sau mỗi lượt phát hành, điều phối đăng ký tên cuối vào `merged-migrations.txt`.
7. **Ai đưa `dev` vào một nhánh gộp** (mục 1c) thì đối chiếu `prisma/migrations` với `scripts/verify/merged-migrations.txt` trước khi chạy CI: giữ tên migration đã vào `dev` và tên của 5B, dời các migration Đợt 6 có mốc nhỏ hơn hoặc bằng mốc cuối của danh sách.

**Máy chủ 5B:** Neon báo xong Phần 1 của Đợt 5 (CI, nightly xanh) ⟹ **Bảo** gộp `feat/5b-b-account-usage` vào `int/d6-dev`, giải xung đột với phần mình đã làm, chạy lại CI. 5B có sửa thêm sau đó ⟹ gộp lại lần nữa. 5B vào `dev` **trước** Đợt 6, bằng PR riêng của Đợt 5 (PLAN-DOT-5), nên **không** đổi tên migration của 5B; đổi mốc các migration của Đợt 6 đang nhỏ hơn nó. Đây là ngoại lệ của luật 5.

Chữ _đã vào `dev`_ nói về một **lát** hay **máy chủ 5B** trong SPEC, PLAN các lát được hiểu là _đã vào nhánh gộp_. Riêng AI Gói 4 vẫn là vào `dev` thật. Với Tool-SEP, _đã vào `main`_ là _đã có ở commit cuối Phần 3 của Đợt 5_.

## 1a. Ai làm lát nào, theo thứ tự nào

Mỗi cột làm nối tiếp từ trên xuống. Chia để hai người không sửa cùng tệp cùng lúc.

| Thứ tự | Bảo — bắt đầu ngay | Neon — bắt đầu sau khi xong cả bốn phần Đợt 5 |
| --- | --- | --- |
| 1 | #141 ngày cứng trong test (`test/d6-l1-test-dates`) | J (luồng phụ) |
| 2 | G (thu hồi, gia hạn) | I4, I6, I7 (số liệu dùng, KPI-1) |
| 3 | F (tiền, ngân sách) | H1, H3, H4, H5 (hóa đơn) — khi F đã vào `int/d6-dev` |
| 4 | I1, I2 (workspace); I3 khi 5B đã vào `int/d6-dev` | B (tách API hóa đơn) |
| 5 | L (seed, test, việc vặt), trừ #141 | T (Tool, repo Tool-SEP) |
| 6 | A (tách API cấp, thu hồi) | Hai chat song song (`D29-21`). **Chat Đợt 6:** gộp `dev` (mục 1c) → **M** ([SPEC-D6-M](SPEC-D6-M.md)) → **M6** ([SPEC-D6-M6](SPEC-D6-M6.md)). **Chat AI:** Hóa đơn 90 %, chặn chèn lệnh, **K** trên `feat/ai-90` từ `dev`; Phân tích v5 ở AI-module; cuối cùng **H2** trên `int/d6` |
| 7 | C (tách API thuê bao, gia hạn) | |
| 8 | D: D2, D3, D4 ngay sau C; D1, D5 khi B đã vào `int/d6` | |
| 9 | E1, rồi E2 — khi H (trừ H2), I4, I6, I7, J đã ở `int/d6-dev` và đã gộp sang `int/d6`; A → D đã ở `int/d6` | |

- Nhánh con của A → D, tách từ và gộp vào `int/d6`: `feat/d6-a-provisioning-routes`, `feat/d6-b-invoice-routes`, `feat/d6-c-subscription-routes`, `feat/d6-d-swagger-cleanup`. Lát khác: tên nhánh ở PLAN của lát.
- **Phải chờ người kia** ⟹ làm lát kế trong cột của mình mà không cần chờ, rồi quay lại. Không lấy việc ở cột người kia.
- G trước A: cả hai sửa `revocation-completion/`. I1 trước A: cả hai sửa đường cấp seat. F trước H: cùng `requests/`. H trước B: cùng `purchase-invoice/`. Chỉ F sửa `requests/grant/seat-release.service.ts`.
- #141 phải xong trước **01/01/2027**, nếu không CI đỏ hàng loạt. Nhánh này tách từ `origin/dev`, gộp vào `int/d6-dev`; xong thì báo Owner ngay để điều phối review và đưa vào `dev` sớm.
- H2 làm **sau B, sau mục 1c và sau M1**, trên `int/d6`. K trên `feat/ai-90` từ `origin/dev`, vào `dev` cùng gói Hóa đơn AI (`D29-21`).
- I4: code và gộp bình thường. Bản Tool Đợt 5 phải phát hành **trước** khi mở PR `int/d6-dev` vào `dev`, vì Tool cũ dừng cả lượt gửi khi gặp mã từ chối mới; điều phối ghi số phiên bản Tool vào mô tả PR.

## 1c. Đưa `dev` vào hai nhánh gộp (29/12, Neon, chat Đợt 6, làm đầu tiên)

`dev` hơn hai nhánh gộp đúng hai thứ: AI Gói 4 và tài liệu. Máy chủ 5B hai nhánh đã có, nhưng `dev` nhận 5B bằng một commit gộp nên Git báo xung đột 15 tệp. Điều phối đã thử `git merge-tree -X ours` ngày 29/12: ngoài `docs/` và `src/modules/ai-assist/`, kết quả chỉ thêm `merged-migrations.txt` một dòng, năm tệp `test/fixtures/ai-g4-fix/` và hai spec `test/integration/ai-assist/`.

1. Nhánh `feat/d6-sync-dev` từ `origin/int/d6-dev`; `git merge --no-ff -X ours origin/dev`.
2. **Kiểm ngay sau khi gộp:** `git diff --stat origin/int/d6-dev HEAD -- . ':!docs' ':!src/modules/ai-assist'` chỉ ra đúng các tệp vừa kể. Có tệp khác ⟹ xem từng tệp: `dev` đã có thêm mã mới sau 29/12 thì giữ mã đó, ghi GAP (d). Kiểm riêng phần AI: `git diff --stat origin/dev HEAD -- src/modules/ai-assist` phải **rỗng**; ở nhánh sang `int/d6` chỉ còn `invocation/invocation.repo.ts` (−23) và `invocation.types.ts` (−6), do E1.
3. **Tài liệu:** trong `docs/reviews/`, lấy bản `dev` cho mọi SPEC, PLAN, `DECISIONS.md`, sổ nợ; giữ nguyên các tệp `PROGRESS-*` của hai nhánh gộp. `FE-HANDOFF.md`: giữ **trọn** bản của nhánh gộp, cả phần A → E lẫn F → K, vì bản đó đã cập nhật theo mã; từ `dev` chỉ thêm ba dòng _Phiếu báo lỗi, màn nhân viên_, _Phiếu báo lỗi, màn IT_, _Hộp thông báo_ (`SAAS_ISSUE_MESSAGE_ADDED`). Bước sang `int/d6` cũng vậy: giữ bản `int/d6`, kiểm có đủ ba dòng này.
4. **Migration:** `20261231011000_licensing_capacity_at_ledger_opening` trùng mốc với `20261231011000_usage_account_days` đã vào `dev` ⟹ đổi thành `20261231011100_licensing_capacity_at_ledger_opening` (vẫn đứng trước `20261231012000_…`). Thiếu bước này thì `migration-order.gate-spec.ts` đỏ. Không đổi nội dung SQL, không đổi migration khác. Postgres cục bộ đã áp tên cũ thì tạo lại DB thử.
5. Chạy lại generator (`openapi.json`, `docs/generated/`, `src/generated/`). `pnpm typecheck`: lát E1 đã xóa `stuckOf`, `markRunning`, `StuckInvocation` ở `int/d6`; AI Gói 4 không gọi chúng.
6. CI đủ và nightly xanh ⟹ gộp vào `int/d6-dev`, rồi đưa `int/d6-dev` sang `int/d6` bằng nhánh `feat/d6-sync-dev-api`, kiểm như bước 2 với gốc `origin/int/d6`, CI xanh ⟹ gộp. Ghi hai SHA vào `PROGRESS-D6-M.md`, mục _Gộp dev_.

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
| A5   | `revocation-completion/revocation-completion.dto.ts` (mới), `revocation-completion.service.ts`, `revocation-tasks.controller.ts`                           | 4 thân, 4 route; `expected`; thứ tự theo SPEC 4.3. `complete` hiện 59 dòng, trần 60 ⟹ tách phần kiểm route, gắn tệp và `BEFORE_WORK` thành phương thức `private open(...)`                                                                                                                                          |
| A6   | `tasks/provisioning-tasks.controller.ts`, `provisioning.dto.ts`, `licensing.module.ts`                                                                     | Xóa 2 route và 2 schema cũ, đăng ký controller mới                                                                                                                                                            |
| A7   | `src/cli/seed/steps/`: `request-actions.ts`, `returns.steps.ts`, `personnel.steps.ts` và spec                                                              | `request-actions.ts` chọn route theo kiểu cấp; hai tệp kia chỉ thu hồi `K2` ⟹ ghi thẳng `seat-revocation`, `ACCOUNT_REMOVED`                                                                                                                                                                                      |
| A8   | Khoảng 25 tệp gọi `revocation-completion`, 20 tệp gọi `complete`: gồm `test/flows/mf1-*`, `mf5-*`, harness ở `test/support/`                               | Dùng **một** helper test nhận kiểu cấp ⟹ đường dẫn và thân; không sửa kỳ vọng kết quả, trừ các dòng ở mục 5b                                                                                                                         |
| A9   | `api-coverage-manifest-provisioning-evidence.ts`, `openapi-example-messages-…`, `openapi-example-route-codes-provisioning-evidence.ts`, README `licensing` | Tập mã lỗi mỗi route theo bảng ở SPEC 4.2                                                                                                                                                     |

```ts
// grant-completion/completion-route.policy.ts
export type GrantCompletionRoute =
  'personal-completion' | 'seat-completion' | 'key-completion' | 'internal-completion' | 'extension-completion';
export type RevocationRoute = 'personal-revocation' | 'seat-revocation' | 'key-revocation' | 'internal-revocation';

/** EXTEND luôn là 'extension-completion', gọi với type = null; GRANT theo kiểu cấp; K3 ⟹ null. */
export function grantCompletionRouteOf(kind: 'GRANT' | 'EXTEND', type: ProvisioningKind | null): GrantCompletionRoute | null;
export function revocationRouteOf(type: ProvisioningKind): RevocationRoute | null;
/** Ném ProvisioningCompletionRouteMismatchError(right) khi `called !== right`. */
export function assertCompletionRoute<R extends string>(called: R, right: R | null): void;
```

Commit: (1) A0; (2) A1–A6 kèm test mới; (3) A7; (4) A8; (5) A9 và tệp sinh.

## 3. Lát B

| Task | Tệp chính                                                                                                                                                                                                                                                                                                                                                                |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| B1   | `requests/purchase-invoice/submission/purchase-invoice-submission.dto.ts` (mới): bốn thân nộp, bốn thân xem trước; dùng lại `invoiceFields` (export từ `purchase-invoice.dto.ts`). `PurchaseInvoiceFormInput`, `PurchaseInvoiceSubmitInput` thành kiểu khai tay, vẫn có `link`                                                                                             |
| B2   | `submission/purchase-invoice-submissions.controller.ts` (mới) 8 route: nộp trả 201, xem trước trả 200, cùng `message` cũ. Bảng lỗi `PREVIEW_ERRORS`, `SUBMIT_ERRORS` chuyển sang `submission/`; route nộp lại vẫn dùng phần chung. Xóa 2 route cũ ở `purchase-invoices.controller.ts`. **Đăng ký** controller mới trong `requests/requests-http.module.ts`, quên thì cả tám route 404; bộ test HTTP đăng ký controller trực tiếp cũng thêm nó, dùng cùng mock service. Constructor nhận `PurchaseInvoiceSubmissionService`, `PurchaseInvoiceQueryService`. Các đường dẫn không trùng mẫu `:id/…` đang có, nên thứ tự đăng ký không ảnh hưởng |
| B3   | Seed `demo-documents.steps.ts`, `demo-invoice-period.steps.ts` và spec                                                                                                                                                                                                                                                                                                   |
| B4   | Test: 7 tệp integration (gồm `_serial/database-runtime-role-invoice-write`), `test/flows/purchase-invoice.flow-spec.ts` (3 chỗ gọi, chạy ở nightly `flows`), http hóa đơn, `openapi-presentation.http-spec.ts` (dòng 331), `openapi-request-rules.http-spec.ts` (danh sách mảng `uniqueItems` đổi vì `subscriptionLineIds` nay ở 2 thân)                                 |
| B5   | Manifest, mã lỗi mẫu, README `requests`, `docs/guides/ai-features-usage.md`                                                                                                                                                                                                                                                                                              |

## 4. Lát C

| Task | Tệp chính                                                                                                                                                                                                                                                      |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1a  | **Trước khi xóa:** chụp dữ liệu lưu khi khai **một gói** cho VD-14, VD-14b (hai ca giá), VD-14c trên mã cũ; các giá trị đó thành kỳ vọng của test khai một dòng. Các chỗ lệch ở bảng SPEC C1 là đã biết; lệch thêm ⟹ GAP, dừng                                      |
| C1b  | `catalog/subscription/subscription.dto.ts`, `subscription.service.ts` (xóa nhánh `planId`), `subscription-lines.service.ts` (`declare`), policy, errors, http-errors                                                                                           |
| C1c  | Seed `catalog.steps.ts` (`subscriptionBody`), test khoảng 35 tệp qua helper chung                                                                                                                                                                              |
| C2   | `subscription-change.service.ts`, `subscription-change-guard.service.ts`, `pool/subscription-pool.service.ts`, `subscription.policy.ts`, `subscription.repo.ts`, controller, DTO; route `workspace-change`; xóa nhánh chết theo SPEC C2 thành **commit riêng** |
| C3   | `subscription-renewal.dto.ts`, `subscription-renewals.controller.ts`; `record/renewal-record.service.ts` (`check`: hủy nhiều dòng, `D24-1`), chi tiết lỗi ở `renewal-record.policy.ts`; seed `renewals.steps.ts`; 13 tệp test                                                                                                                                                    |
| C4a | **Làm trước khi xóa route.** Đang gọi route C4 sẽ xóa, có nơi gọi qua harness nên lệnh tra ở mục 0 không thấy: `emergency-seat-late-renewal…`, `emergency-seat-renewal-http…`, `emergency-seat-renewal…`, `in-place-switch-retro-renewal…`, `year-start-in-place-switch…`, `subscription-renewal-legacy-outcome…` ⟹ chuyển sang ghi qua `POST /subscription-renewals`, giữ kỳ vọng về quyền mang sang; ca nào chỉ kiểm route cũ thì xóa, ghi lý do. `legacyDecidedRenewal` ở `renewal-harness.ts` giữ cho hai ca `ALREADY_PROPOSED` của `subscription-renewal-record…` |
| C4   | Xóa route `outcome`; test http liên quan                                                                                                                                                                                                                       |
| C5   | Manifest, mã lỗi mẫu, README `catalog`, `licensing`                                                                                                                                                                                                            |

## 5. Lát D

| Task | Tệp chính                                                                                                                                                                                                    |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D1   | `src/app/openapi-tag-groups.ts` (mới), `configure-application.ts`, test phủ đủ tag                                                                                                                           |
| D2a | `infrastructure/redis/redis-client.factory.ts`: hàm mới `closeRedisClient(client: Redis): Promise<void>` đánh dấu trước rồi mới `quit` hoặc `disconnect`; `watchConnection` bỏ qua `close`, `end` khi đã đánh dấu. Năm nơi đóng gọi hàm này: `redis-confirmation-code-store.ts`, `queue-board.mount.ts`, `queue-producers.ts`, `queue-worker-factory.ts`, `fallback-throttler.storage.ts` |
| D2b  | `policies/initial/*.types.ts`, `policies/checklist/system-guards.policy.ts` và spec                                                                                                                          |
| D2c  | BL-#146, phần được làm của BL-#104, NEW-05                                                                                                                                                                   |
| D3 | `licensing/department-tools/department-software-proposals.controller.ts`, `department-software.dto.ts`: hai ví dụ thân |
| D4 | `policies/public/policy-checklist.types.ts`, `policies/initial/pol-saas.types.ts` và spec, `policies/checklist/system-guards.policy.ts` và spec, `library/library-content.policy.spec.ts` (đổi mã bước giả), `cli/seed/steps/checklist-kit.ts` và spec, README `policies`. Chữ _seven_ thành _six_ còn ở: `initial-policies.policy.ts` và spec, `checklist-judge.service.ts`, `library-content.policy.ts` và spec, `library.errors.ts`, `test/support/decision-checklist.ts`, `vendor-usage-harness.ts` |
| D5 | `app/openapi-tag-groups.ts` (mô tả tag); `@ApiOperation` của năm operation ở SPEC D5: controller `out-of-process-cases` (`usage`), controller hồ sơ thuế nhà cung cấp; README hai module. Một hằng dùng chung cho câu mô tả |

## 5a. Task nào khóa ví dụ và đột biến nào

| Task | VD | MUT |
| --- | --- | --- |
| A | VD-1 → VD-10, VD-8b, VD-8c, VD-9b; VD-22 phần `complete`, `revocation-completion` | MUT-1 → MUT-4, MUT-1b, MUT-2b |
| B | VD-11, VD-12, VD-12b → VD-12d, VD-13; VD-22 phần `purchase-invoices` | MUT-5, MUT-5b |
| C1 | VD-14, VD-14b → VD-14e, VD-15, VD-16; VD-22 phần thân `POST /subscriptions` | MUT-6, MUT-6c → MUT-6e |
| C2 | VD-17, VD-18 | MUT-8 |
| C3 | VD-19, VD-20, VD-20b → VD-20f, VD-21 | MUT-7, MUT-7b → MUT-7e |
| C4 | VD-22 phần `outcome` | — |
| D1 | VD-24 | — |
| D2a | VD-23 | — |
| D3 | VD-28 | — |
| D4 | VD-26, VD-27 | MUT-9 |
| D5 | VD-29 | — |
| Mọi lát đổi seed | VD-25 | — |

## 5b. Kỳ vọng cũ bị thay

Luật cứng 3: chỉ các dòng dưới được đổi kỳ vọng. Danh sách tệp lấy bằng tìm chuỗi nên có thể sót: test khác đỏ mà **đúng kiểu thay đổi** của một dòng dưới ⟹ sửa theo dòng đó, ghi GAP (d); không đúng kiểu nào ⟹ tìm nguyên nhân, không sửa test.

| Lát | Test | Cũ ⟹ mới |
| --- | --- | --- |
| A | `provisioning-grant-completion.service.spec.ts` (hai ca thứ tự gắn tệp) | Gắn tệp trước khi đọc kiểu ⟹ với `GRANT`, đọc kiểu **trước** khi gắn tệp |
| A | `k4-key-pool-grant…`, `k4-key-pool-return…`, `provisioning-evidence-files-revocation…`, `provisioning-k1-grant-checklist…`, `provisioning-k1-checklist…`, `provisioning-revocation-complete…`, `renewal-window-extension…`, `provisioning.http-spec.ts` | Ca **thiếu ô bắt buộc** hoặc **gửi ô của kiểu khác**: mã cũ ⟹ 422 `VALIDATION_ERROR`. Ca **hoàn tất theo cách của kiểu khác**: `COMPLETION_NOT_ALLOWED` ⟹ gọi route của kiểu khác, 422 `COMPLETION_ROUTE_MISMATCH`. Ca bước checklist thiếu, sai thứ tự, lạ, trùng: **giữ mã**. Thiếu **cả** checklist lẫn tệp: `EVIDENCE_FILE_REQUIRED` ⟹ `VALIDATION_ERROR`; đủ checklist mà mảng tệp rỗng: giữ `EVIDENCE_FILE_REQUIRED`. Phần _không ghi gì_ của mọi ca giữ nguyên |
| A, B, C | `openapi-presentation.http-spec.ts`, số operation | Số lúc đó cộng 7 (A), 6 (B), 1 (C), kèm dòng ghi chú |
| C1 | `subscriptions.http-spec.ts`, `subscription-duplicate-plan…`, `shared-pool-subscription-http…`, `subscription-purchase-and-drafts-http…`, `catalog-licensing-write-integrity…` | `PERPETUAL_IS_LICENSE_LOT`, `K1_HAS_NO_SUBSCRIPTION` ⟹ `VALIDATION_ERROR` (gửi `kind`) hoặc `SUBSCRIPTION_LINE.PLAN_NOT_K2` |
| C1 | `catalog-licensing-write-integrity…`, `plan-key-binding…`, `subscription-tax-and-access-http…` | `K4_PERPETUAL_ONLY`, `PLAN_HAS_NO_SUBSCRIPTION` ⟹ `SUBSCRIPTION_LINE.PLAN_NOT_K2` |
| C1 | `subscription-lines.http-spec.ts`, `subscription-purchase.http-spec.ts`, `subscription-lines-create.service.spec.ts` | `LINES_XOR_PLAN` ⟹ `VALIDATION_ERROR`; ca unit xóa |
| C1 | `subscription-purchase-and-drafts-http…` (ca _is complete only when a per-seat plan has its quantity_) | **Cả hai** lệnh khai thiếu số ghế: bản nháp ⟹ 422 `STILL_DRAFT`, không ghi (`D26-1`). Phần kiểm `PATCH` trên nháp thiếu ghế cũ: dựng nháp bằng ghi thẳng DB, kiểm 422 theo C2 |
| C1 | `subscriptions.http-spec.ts`, ca `POST … PRICE_MISMATCH` | Gửi `unitPrice` cấp ngoài ⟹ 422 `VALIDATION_ERROR`, service không được gọi. Ca `PATCH` `PRICE_MISMATCH` giữ |
| C1 | `subscription-purchase-and-drafts-http…`, các ca kiểm giá gửi thẳng `create` (giá âm, vượt trần, lẻ, ngoại tệ) | Gửi một dòng `lines: [{ planId, monthlyUnitPrice, quantity }]`; **giữ** mã lỗi tiền, chi tiết tiền tệ và phần _không ghi_ |
| C2 | Các tệp đang đòi `SEAT_COUNT_VIA_LEDGER`; `quantity-change/*.spec.ts`; `subscription-primary-lock.service.spec.ts`; `seat-guard.policy.spec.ts`; `test/support/seat-ledger-calls.ts`; `subscription-http-harness.ts` | 409 ⟹ 422 `VALIDATION_ERROR`, hoặc xóa theo hàm |
| C2 | `subscriptions.http-spec.ts`, `subscription-purchase.http-spec.ts` | `PRIMARY_RETIRED`, `VERSION_REQUIRED`, `QUANTITY_REASON_REQUIRED` ⟹ `VALIDATION_ERROR` |
| C2 | `subscription-purchase.http-spec.ts`, ca schema nhận và cắt khoảng trắng `quantityChangeReason` | `PATCH` gửi riêng ô này ⟹ 422 `VALIDATION_ERROR`, service không được gọi |
| C2 | `subscription-duplicate-workspace…`, `emergency-seat-close…`, `subscription-audit-lines…`, `subscription-workspace.http-spec.ts` | `PATCH` với `workspaceId` ⟹ `workspace-change` |
| C3 | Ca kiểm **từ chối thân sai** ở route ghi gia hạn (`choice: 'CANCEL'`, `proposedQuantity: 0`, mọi dòng bằng 0): `subscription-renewal-rules…`, `emergency-seat-cancel…` (hai ca đòi `QUANTITY_INVALID`), `mf5-rightsizing-edges.flow-spec.ts` | Giữ route, `QUANTITY_INVALID` ⟹ `VALIDATION_ERROR`. Ở MF5 assertion dùng chung cho bốn ca: tách ra, ba ca gia hạn sai số lượng giữ `QUANTITY_INVALID` |
| C3 | Ca kiểm **nghiệp vụ hủy** ở mọi suite còn gửi `choice: 'CANCEL'` (`git grep -l "choice: 'CANCEL'" -- test`): `subscription-renewals.http-spec.ts`, `subscription-renewal-{cancelled,outcome,reads,record,rules}…`, `emergency-seat-cancel…` | Chuyển sang `cancellations`, bỏ `choice`, `proposedQuantity`, `lines` khỏi thân; **giữ** mã và kết quả |
| C4 | Các tệp ở task C4a; các ca `/outcome` ở `subscription-renewals.http-spec.ts` | Chuyển sang `POST /subscription-renewals`, hoặc xóa ca chỉ kiểm route cũ |
| D4 | `test/integration/installation/installation.integration-spec.ts` | Tổng số bước khởi tạo 7 ⟹ 6, `POL-SAAS` không còn bước. Số chính sách, số phiên bản, tính bất biến của phiên bản đã xuất bản: giữ |
| D4 | `initial-policies.policy.spec.ts`, `system-guards.policy.spec.ts`, `checklist-kit.spec.ts` | Bỏ `POL-SAAS:1.3` khỏi danh sách; số câu hệ thống 16 ⟹ 14; bỏ ca riêng của `1.3`; lời gọi theo chữ ký đã bỏ `oneStep`. Giữ VD-27 và số đếm `seed-rerun` |

**Nơi đặt test mới**, vì tệp cũ sát trần (đo ở `f40d30661`: `renewal-record.service.spec.ts` 397/400, `subscription-lines-create.service.spec.ts` 380/400, `subscription-renewal-record.integration-spec.ts` 769/800, `api-coverage-manifest.ts` 391/400): hủy nhiều dòng ở `record/renewal-record-cancel.service.spec.ts` và `test/integration/licensing/subscription-renewal-cancellation.integration-spec.ts`; C1 ở `lines/subscription-lines-single.service.spec.ts`. Hàm sát trần 60 dòng: `SubscriptionMultiLineService.insertPeriodAndLines` 57, `RenewalRecordService.checkLineProposal` 49, `buildPeriodInsertState` 48; `subscription.repo.ts` 491/500 dòng.

## 6. Kiểm trước khi báo xong

`pnpm check`, `pnpm test:http`, `pnpm openapi:export`, integration của module đã chạm trên Postgres riêng, seed; rồi CI và nightly xanh đúng SHA cuối. Tự chạy đủ MUT của lát. Không sửa số đếm trong `seed-rerun`.

## 7. Phần điều phối và Owner

1. `Docs/Decisions/Bộ chính sách khởi tạo.md` đã bỏ bước `1.3` (`d2ba1b55`). Tạo `int/d6-dev` từ `origin/dev` sau khi tài liệu Đợt 6 đã vào `dev`.
2. Hai coder xong hết ⟹ review từng lát đủ 16 dòng theo dải commit gộp, sửa trên nhánh gộp, rồi PR `int/d6-dev` vào `dev` bằng **merge commit, không squash**, để `int/d6` nhận ra phần đã có. Trước khi mở PR `int/d6`: điều phối gộp `dev` mới vào `int/d6`, chạy lại CI và nightly.
3. Cập nhật `Docs/Figma UI-UX/API-Integration/` (luồng cấp, thu hồi, hóa đơn, thuê bao, gia hạn, `changes/`) khi `int/d6` xong; gửi `FE-HANDOFF.md`.
4. Gửi `openapi.json` của `int/d6`, mô tả API và [FE-HANDOFF](FE-HANDOFF.md) cho ba bạn FE sau khi BE xong (`D24-48`).
5. FE xong ⟹ Owner merge `int/d6` vào `dev`, rồi `main`, và nhánh FE cùng lượt.
