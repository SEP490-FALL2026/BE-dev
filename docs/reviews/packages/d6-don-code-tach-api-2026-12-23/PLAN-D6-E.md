# PLAN Đợt 6 lát E — dọn code chết và giá trị đã nghỉ

- **Bản:** 0.2 (24/12/2026), theo [SPEC-D6-E.md](SPEC-D6-E.md) 0.3 và [bản kiểm kê](research/KIEM-KE-CODE-CHET-2026-12-24.md). **Chưa EGM, chưa giao.** Đọc mã ở `origin/dev` `735cbafd9`.
- Hai nhánh, hai lần phát hành: `chore/d6-e1-dead-code` rồi `chore/d6-e2-retired-values`.

## 0. Bắt đầu khi

| Nhánh | Điều kiện |
| --- | --- |
| E1 | Làm trên `int/d6` sau khi lát C đã vào đó và `int/d6` đã gộp `dev` có F, G, H, I, J. E1 xóa hàm `public/` mà các lát đó có thể dùng lại; xóa trước là đụng nhau. E1 lên máy chủ cùng lượt với FE |
| E2 | E1 và lát C đã chạy trên VPS; điều phối đếm lại và báo 0; có bản sao lưu DB |

E2 chưa lên VPS khi còn dưới hai ngày tới demo ⟹ điều phối hỏi Owner trước khi phát hành.

## 1. E1-1 — gate trước, xóa sau

**Tệp mới:** `test/gates/dead-code.gate-spec.ts`, `test/gates/dead-code.exemptions.ts`. Khuôn: `test/gates/contract-objects-unused.gate-spec.ts` (đọc tệp bằng `readFileSync`, không cần dựng app).

```ts
// dead-code.exemptions.ts
export interface DeadCodeExemption { file: string; name: string; reason: string }
export const DEAD_CODE_EXEMPTIONS: readonly DeadCodeExemption[];

// trong gate-spec
interface DeclaredName { file: string; name: string; kind: 'export' | 'method' }
/** Khai báo `export` cấp tệp và phương thức public của lớp, đọc bằng TypeScript compiler API (`typescript` đã có trong repo). */
function declaredNamesOf(file: string, source: string): DeclaredName[];
/** Tên không xuất hiện (theo ranh giới từ) ở tệp `src` nào khác, và trong chính tệp chỉ xuất hiện đúng ở chỗ khai báo. */
function deadNamesOf(sources: ReadonlyMap<string, string>): DeclaredName[];
```

- Bỏ qua: `src/generated/**`, `*.spec.ts`, `*.controller.ts`, `main.ts`, hàm vòng đời Nest (`onModuleInit`, `onModuleDestroy`, `onApplicationBootstrap`, `onApplicationShutdown`, `configure`), thành viên của lớp có `implements` hoặc `extends`, `constructor`, thành viên `private` và `protected`.
- Đọc tệp một lần, dựng một bảng đếm từ cho toàn `src` rồi tra. **Không** chạy một lượt tìm cho mỗi tên. Ngân sách 10 giây.
- Ba ca test: mã thật không có tên chết ngoài danh sách; mỗi dòng miễn trừ phải còn chết (VD-E1b); hàm `deadNamesOf` trên hai nguồn dựng tay (VD-E1).
- [ ] Commit đầu: danh sách miễn trừ chứa **đủ hiện trạng**, gate xanh. Mỗi commit xóa sau đó bớt dòng tương ứng.

## 2. E1-2 — nhóm 1, một commit mỗi module

Thứ tự: `budgets` → `catalog` → `licensing` → `requests` → còn lại. Danh sách tên ở bản kiểm kê mục 1. Mỗi commit:

1. `git grep -nw <tên>` trên `src test scripts docs/generated` ở `dev` mới. Có nơi dùng mới ⟹ không xóa, ghi PROGRESS.
2. Xóa; xóa tiếp hàm `private`, `repo` thành chết theo; chạy gate; lặp tới khi gate không ra tên mới.
3. Tên mới thuộc `public/` hoặc có luật nghiệp vụ ⟹ GAP, không xóa.
4. `pnpm typecheck`, unit của module.

`StoredConfirmation` chỉ bỏ chữ `export`.

## 3. E1-3 — nhóm 2, chỉ test dùng

Trước khi xóa, ghi vào PROGRESS bảng: tên ⟹ luật ca test đang kiểm ⟹ luồng thật dùng hàm nào ⟹ _bỏ ca_ hoặc _chuyển ca sang hàm đó_. Không được mất luật.

**Ba tên phải đọc kỹ (`D24-33`) — điều phối đã đọc 24/12, không tên nào thiếu nối dây:**

| Tên | Kết luận | Việc |
| --- | --- | --- |
| `verifyConfirmationCode` | So mã nay do kho mã làm (`confirmation-code-store`, bộ test hợp đồng có ca sai mã, hết hạn, khóa) | Xóa cùng ca test |
| `announceDueChanges` | Chỉ là vỏ của `OrganizationChangeService.announceDue`; job `organization-change.job.ts` gọi thẳng hàm đó | Xóa vỏ; `test/support/transfer-harness.ts` và `department-head-http.integration-spec.ts` gọi `OrganizationChangeService.announceDue` |
| `closeStale` | Ghi `PROPOSED` ⟹ `STALE`, hai trạng thái đều nghỉ ở E2; không luồng nào gọi | Xóa cùng ca ở `subscription-renewal-adjustment-data.integration-spec.ts` |

`WorkspaceApi.workspaceOfSubscription`, `adminsOf`, `defaultWorkspaceOfVendor`: xóa nếu sau lát I vẫn không ai dùng.

## 4. E1-4 — mã thông báo, lớp lỗi, tài liệu

- Ba mã thông báo (`REQUEST_TERM_MONTHS_CLEARED`, `SUBSCRIPTION_RENEWAL_LATE`, `VENDOR_ADMINS_BELOW_MINIMUM`): xóa ở danh mục mã, biến, chữ và đích mở trong `notifications/inbox/`. **Giữ** `WORKSPACE_ADMIN_NOT_WORKING`.
- Bảy lớp lỗi của mục 5 bản kiểm kê: xóa cùng ánh xạ HTTP, ví dụ OpenAPI, câu tiếng Việt.
- `pnpm openapi:export && pnpm arch:graph && pnpm arch:routes`. `openapi.json` chỉ được khác ở mã lỗi và mô tả của phần đã xóa: dán `git diff --stat openapi.json` và danh sách mã mất vào PROGRESS.
- README các module nhắc tên đã xóa.

## 5. E2-1 — bỏ giá trị khỏi TypeScript

| Giá trị | Nơi phải sửa ngoài kiểu liệt kê nội bộ |
| --- | --- |
| `K3` | DTO: `contract`, `plan`, `requestable-software`, `expiry`, `my-software`, `provisioning`, `subscription-renewal`, `offboarding`, `request-ticket`. JSON đã lưu: `optimization/ghost-seat/ghost-seat-evidence.json.ts` |
| `PERPETUAL` | DTO: `contract`, `subscription` |
| `QUARTERLY` | DTO: `subscription`, `subscription-renewal`, `access-request`; nhánh tính ở `pricing.policy.ts` và `potential-saving.policy.ts` |
| `PROPOSED`, `DECIDED`, `STALE` | DTO: `subscription-renewal`. **Không** đụng `STALE` của `ai_invocations` hay `BudgetVersion` |

- Sửa kiểu gốc trước rồi để trình biên dịch chỉ ra các nhánh. Cấm `as` để qua lỗi kiểu.
- `ghost_seat_recommendations.evidence` là JSON ghi một lần. Còn bản ghi `K3` thì bộ đọc sẽ lỗi khi mở. Điều phối đếm trước khi phát hành: `SELECT count(*) FROM ghost_seat_recommendations WHERE evidence->>'provisioningType' = 'K3'` (đường dẫn khóa coder xác nhận lại theo codec). Khác 0 ⟹ giữ `K3` ở riêng bộ đọc này.
- Mỗi giá trị biến khỏi `openapi.json` ⟹ một dòng ở [FE-HANDOFF](FE-HANDOFF.md).

## 6. E2-2 — migration

Khuôn: `prisma/migrations/20261231001500_requests_drop_retired_enum_values`. Thứ tự trong một migration:

1. Khối `DO $$` đếm từng cột, còn hàng ⟹ `RAISE EXCEPTION` nêu bảng, giá trị, số hàng (VD-E2).
2. Bỏ CHECK và trigger nhắc giá trị cũ.
3. Mỗi enum: tạo kiểu mới, đổi cột bằng `USING cột::text::kiểu_mới`, xóa kiểu cũ, đổi tên. Đổi giá trị mặc định trước khi đổi kiểu.
4. Tạo lại hàm, trigger, CHECK từ bản **mới nhất**.
5. Thêm ràng buộc mới.

| Đối tượng | Bản mới nhất ở migration |
| --- | --- |
| `plans_keep_workspace_kind`, `plan_workspace_profiles_for_workspace_kinds` | `20261113002500_catalog_plan_workspace_vendor_admins` |
| `subscriptions_fit_plan`, `plans_keep_children_valid` | `20261203000200_w3_license_lots` |
| `subscriptions_perpetual_no_term`, `subscriptions_active_complete` | `20261020150000_catalog_subscriptions` |
| `subscriptions_perpetual_no_commitment` | `20261108510000_shared_pool_subscription_fields` |
| `plans_pricing_model_by_kind` | `20261113003500_ct1_plan_pricing_perpetual` |
| `subscription_renewals_decision_whole` | `20261108300100_licensing_renewal_stale_rules` |

Bảng này tìm theo tên trong tệp migration, và gói khẩn cấp còn thêm ba migration. Bản để chép là `pg_get_functiondef` / `pg_get_constraintdef` trên DB đã chạy hết `dev`, không phải tệp.

**Cột đổi kiểu:** `plans.provisioning_type`; `subscriptions.kind`, `subscriptions.billing_cycle`; `access_requests.billing_cycle`; `subscription_renewals.state` (mặc định mới `OUTCOME_RECORDED`).

**Ràng buộc mới:** `subscriptions_billing_cycle_not_other` (`billing_cycle <> 'OTHER'`); thuê bao đang chạy phải có `billing_cycle` và `start_date` — đọc `subscriptions_active_complete` trước, đã đủ thì không thêm ràng buộc thứ hai.

**Test** `test/integration/catalog/retired-values-migration.integration-spec.ts`: VD-E2, E2b, E2c. VD-E2b quét mọi hàm, CHECK, chỉ mục, trigger bằng `strpos` trên định nghĩa.

## 7. Kiểm trước khi báo xong

- E1: `pnpm check`; CI đủ mọi module; nightly.
- E2: thêm `pg_dump --schema-only` trước và sau, dán phần khác vào PROGRESS; chạy migration trên DB có dữ liệu seed; `prisma migrate diff` không còn lệch.
- Sau merge E2: PR riêng thêm migration vào `scripts/verify/merged-migrations.txt`.

## 8. Chỗ dễ sai

1. Tên trùng ở hai lớp (ví dụ `find`, `countOpen`): gate đếm theo từ nên báo _còn sống_. Danh sách kiểm kê vẫn là căn cứ, gate chỉ chặn tái phát.
2. Hàm được gọi qua chuỗi: `ExtensionPoint` khai `binds`, mã thông báo, `operationId`.
3. Đổi kiểu cột khi còn chỉ mục hoặc view dùng cột đó.
4. `BillingCycle.OTHER` **giữ**: VPS có 3 Request mua một lần đang dùng.
