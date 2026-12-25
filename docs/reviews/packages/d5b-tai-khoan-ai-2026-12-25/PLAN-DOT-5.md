# PLAN phần còn lại của Đợt 5 — bản 1.1 — 25/12/2026

> **Cho coder (Neon):** làm liền một mạch **Phần 1 → Phần 2 → Phần 3**, từng task theo thứ tự, dùng skill `executing-plans` và `test-driven-development`. Mỗi bước có ô `- [ ]`. Tới **Điểm dừng** thì chạy đủ lệnh ở đó, xanh mới đi tiếp. Không phải chờ review giữa các phần.

**Mục tiêu:** Tool tự gửi số liệu hằng ngày kèm tài khoản AI đã dùng; máy chủ không để ngày dùng bằng tài khoản ngoài công ty giữ seat nữa.

**SPEC duy nhất:** [SPEC-DOT-5.md](SPEC-DOT-5.md) 1.1. PLAN nói làm ở đâu, SPEC nói đúng là gì; khác nhau thì theo SPEC. SPEC-5A chỉ để tra phần 5A đã làm xong.

| Phần | Việc | Repo, nhánh | Task |
| --- | --- | --- | --- |
| 1 | Máy chủ nhận và dùng số liệu theo tài khoản AI | BE, `feat/5b-b-account-usage` từ `origin/dev` | T1 → T15 |
| 2 | Tool: lịch, tự gửi, câu chữ, runbook | Tool-SEP, `feat/5a-t2-delivery` | L1 → L4 |
| 3 | Tool: gửi kèm tài khoản AI | Tool-SEP, `feat/5b-t-account-usage` từ commit cuối Phần 2 | U1 → U9 |

Máy chủ làm trước vì phải deploy trước và Phần 3 cần hợp đồng API thật. Phần 2 trước Phần 3 vì hai phần sửa chung `be_uploader.py`, `desktop_worker.py`, `report_html.py`.

## Phần 1. Máy chủ 5B

Mã đối chiếu `origin/dev` `369d98dcb`. Cách làm: lô `POST /ai-usage-batches` mang thêm phần chia theo tài khoản, lưu ở bảng con của `ai_usage_days`; nhóm của mỗi tài khoản tính **lúc đọc** bằng một hàm thuần dùng chung cho GET, bằng chứng thu hồi và sự kiện xét lại. NestJS 11, Prisma, PostgreSQL 17, Zod, Jest; không thêm thư viện.

`U/` = `src/modules/usage/`, `O/` = `src/modules/optimization/`, `L/` = `src/modules/licensing/`, `D/` = `src/modules/devices/`, `TI/` = `test/integration/`, `TH/` = `test/http/`.

### 1.1. Ràng buộc chung

- Tối đa 25 tệp mỗi thư mục. `O/usage-rules/`, `L/assignment/`, `L/public/` và `src/modules/organization/employee/` **đã đúng 25**: chỉ sửa, không thêm tệp.
- Tối đa 500 dòng mã mỗi tệp, 60 dòng mỗi hàm. Gần trần: `ghost-seat.repo.ts` (453 dòng), `usage-rules-seat.service.ts` (447 dòng), `organization/employee/employee.repo.ts` (601 dòng kể cả dòng trắng và chú thích).
- Hàm dựng (constructor) tối đa 8 tham số: `AiUsageBatchService` đang có 7. Tệp ở `public/` không chứa SQL: câu đọc nằm ở `.repo` của module đó.
- Test: unit tối đa 400 dòng, integration và HTTP tối đa 800 dòng. Ca của 5B đặt tệp mới.
- Email chỉ được có mặt ở request nhận lô, bảng con và hai GET số liệu. Không ở log, audit, bằng chứng đề nghị, thông báo lỗi.
- Trần 20 tài khoản cho mỗi cặp (ngày, công cụ). `email` tối đa 254 ký tự. `ref` là 64 ký tự `0-9a-f`.
- Mã lỗi mới duy nhất: 403 `DEVICE.ACCOUNT_IDENTITY_NOT_ACKNOWLEDGED`. Không enum mới, không trigger mới, không migration thứ hai. Không thêm khóa vào JSON `evidence`.
- Task nào đổi hợp đồng API thì chạy `pnpm openapi:export` và commit `openapi.json` **trong chính task đó**.

### 1.2. Phụ thuộc

```text
T1 schema ─┬─ T2 thông báo ── T3 phiên + ngữ cảnh ── T4 DTO + 403 ── T5 gộp + lưu ─┐
           └─ T6 licensing ── T7 xếp nhóm ── T8 hai GET ◄──────────────────────────┤
                                   └── T9 bằng chứng ◄─────────────────────────────┘
                                          └── T10 ảnh chụp ── T11 trưởng phòng
                                          └── T12 sự kiện theo cặp
           T13 xóa khi nghỉ việc (chỉ cần T1)
                                                 T14 dữ liệu mẫu ── T15 tài liệu
```

Rủi ro nằm ở T3, T5, T9, T12. Làm đúng thứ tự số.

### 1.3. Task

#### T1. Schema

**Tệp:** tạo `prisma/migrations/<mốc giờ>_usage_account_days/migration.sql`; sửa `prisma/models/devices.prisma`, `prisma/models/usage.prisma`, `prisma/models/optimization.prisma`, `test/gates/architecture-boundaries.gate-spec.ts` (`PRISMA_MODEL_OWNER` thêm `AiUsageAccountDay: 'usage'`).

**Giao cho task sau:** cột `monitoring_notice_versions.includes_account_identity`, cột `ai_usage_days.attributed_responses`, cột `ghost_seat_recommendations.other_account_days`, model `AiUsageAccountDay` (bảng `ai_usage_account_days`).

- [ ] Đọc skill `create-migration`. Mốc giờ lớn hơn `20261231010900`.
- [ ] `includes_account_identity BOOLEAN NOT NULL DEFAULT false`. Bảng thông báo chỉ cho thêm dòng: để `DEFAULT` lo dòng cũ, không `UPDATE`.
- [ ] `attributed_responses INTEGER NOT NULL DEFAULT 0`, CHECK `attributed_responses BETWEEN 0 AND responses`. **Giữ `DEFAULT` trong DB:** BE bản cũ cần nó khi deploy quay lui.
- [ ] `other_account_days INTEGER NULL`, CHECK: `NULL` hoặc (≥ 0 và `"group" IN ('G3','G4')`). Không sửa CHECK `ghost_seat_recommendations_usage` đang có.
- [ ] Bảng con đúng SPEC §4: `total_tokens BIGINT` như bảng cha, khóa chính bốn cột, khóa ngoại ba cột `ON DELETE CASCADE`, ba CHECK, chỉ mục `(email, usage_date)`.
- [ ] Kiểm: `pnpm prisma:validate && pnpm prisma:generate && pnpm typecheck`; `prisma migrate diff` giữa thư mục migration và schema ra rỗng.
- [ ] Commit `feat(usage): add account usage schema`.

#### T2. Cờ trong thông báo

**Tệp:** sửa `D/notice/notice.{dto,policy,repo,service,mapper}.ts`, `notice.policy.spec.ts`; `TH/devices/devices-routes.http-spec.ts` (tập thuộc tính của `NoticeVersionBodyDto`); tạo `TH/devices/notice-account-identity.http-spec.ts`; `openapi.json`.

**Giao:** `NoticeRecord.includesAccountIdentity: boolean`; hàm `needsReacknowledgement(current: NoticeCollectionFlags | null, next: NoticeCollectionFlags): boolean` với `NoticeCollectionFlags = { includesToolStatus: boolean; includesAccountIdentity: boolean }`, thay `addsToolStatusWithoutReacknowledgement`.

- [ ] Test đỏ ở `notice.policy.spec.ts`: `null → bất kỳ` ra `false`; từng cờ tắt → bật ra `true`; cờ này bật → bật mà cờ kia tắt → bật ra `true`; bật → tắt ra `false`.
- [ ] Test đỏ HTTP: phần **phát hành** của VD-11, 11d, 11f. Phần phiên trả gì làm ở T3.
- [ ] OpenAPI: cờ mới không nằm trong `required`.
- [ ] Sửa: DTO thân `includesAccountIdentity: z.boolean().default(false)`; service ném lỗi cũ khi `needsReacknowledgement(...) && !input.requiresReacknowledgement`; mapper và audit `MONITORING_NOTICE.PUBLISHED` thêm cờ.
- [ ] Chạy lại hai tệp test: xanh. Test cũ của `includesToolStatus` không đổi kỳ vọng.
- [ ] Commit `feat(devices): add account identity flag to the monitoring notice`.

#### T3. Phiên và ngữ cảnh nhận lô

**Tệp:** sửa `D/credential/credential.repo.ts`, `D/credential/session/{credential-session.service,credential-session.dto,device-session.controller}.ts`, `D/public/devices.types.ts`; tạo `TI/usage/usage-account-consent.integration-spec.ts`; `openapi.json`.

**Giao:** `DeviceIntakeContext.accountIdentityAcknowledged: boolean`; trường cùng tên ở `GET /device-session`; `CredentialRepo.noticeFlags(organizationId, tx?): Promise<NoticeCollectionFlags | null>` thay `noticeIncludesToolStatus`.

Hai đường đọc **cố ý khác nhau**:

| Đường | Cách đọc cờ | Vì sao |
| --- | --- | --- |
| `session()` (GET) | câu con trong **cùng một** câu SQL với trạng thái máy | hai câu thì có thể ghép trạng thái cũ với cờ mới (VD-11b) |
| `intakeContext()` (nhận lô) | câu **riêng, sau** `lockIntakeFacts` | gộp vào câu `FOR SHARE` thì khi câu đó chờ khóa, Postgres chỉ đọc lại dòng bị khóa, phần còn lại theo ảnh chụp cũ. Điều phối đã thử trên Postgres 17: gộp một câu trả `true`, câu riêng trả `false` |

- [ ] `session()` và `intakeContext()` đang ghép chung `INTAKE_SQL`: tách phần chọn cột cờ, chỉ đường GET dùng.
- [ ] Test đỏ: VD-11b (điểm dừng sau câu SQL đầu của phiên), phần phiên của VD-11, 11d, 11f. VD-11c, VD-11e viết ở T4 vì cần mã 403.
- [ ] Sửa, rồi xanh. Test cũ của phiên thêm trường mới vào kỳ vọng. MUT-7 vế 3.
- [ ] Commit `feat(devices): expose account identity consent to the collector session`.

> **Điểm dừng 1.1** (sau T1 → T3): `pnpm typecheck`, `pnpm lint`, `pnpm arch:check`, `pnpm rules:check`, `pnpm test:gates`, unit của các tệp đã sửa, `TI/usage/usage-account-consent`. Tất cả xanh mới làm T4.

#### T4. Thân request và 403

**Tệp:** sửa `U/ai-usage/{ai-usage.dto,ai-usage.controller,ai-usage-batch.service,ai-usage-day.policy}.ts` (kiểu `UsageToolInput`), `U/intake-gate/{intake-gate.errors,intake-gate.http-errors}.ts`, `test/support/openapi-example-route-codes-devices.ts`; tạo `TH/usage/usage-accounts.http-spec.ts`, `TI/usage/usage-account-refusals.integration-spec.ts`; `openapi.json`.

**Giao:** `UsageAccountInput = { ref: string; email: string | null; responses: number; totalTokens: number }`; `UsageToolInput.accounts?: readonly UsageAccountInput[]`; lớp `DeviceAccountIdentityNotAcknowledgedError`.

- [ ] Test đỏ HTTP (service giả): các ca **sai** của VD-9 ra 422 và service không được gọi; các ca **hợp lệ** ở cuối VD-9 được nhận. Test đỏ integration (Postgres thật, gọi HTTP qua app thật): ca _hai ngày, một đúng một sai_ của VD-9 không ghi gì, kiểm đủ các vế ở cột _Thì_; VD-10, VD-11c, VD-11e.
- [ ] DTO: `strictObject`, `email` bắt buộc có mặt, bốn luật chéo ở `refine`: `ref` không trùng, tổng lượt, tổng token, `NOT_OBSERVABLE` thì rỗng.
- [ ] Trong `process()`: sau kiểm mốc 409, có trường `accounts` ở bất kỳ mục nào (kể cả `[]`) mà `!context.accountIdentityAcknowledged` thì ném lỗi mới để rollback. **Không** thêm giá trị vào `GateReason`: nhánh mặc định của `gateErrorOf` trả nhầm mã khác.
- [ ] Thông báo lỗi 422 không nhắc lại giá trị `email`. Thêm khẳng định này vào test VD-9.
- [ ] MUT-7 vế 1, 2.
- [ ] Commit `feat(usage): accept account breakdown in usage batches`.

#### T5. Phép gộp và lưu

**Tệp:** sửa `U/ai-usage/{ai-usage-day.policy,ai-usage.repo,ai-usage-batch.service}.ts` và spec của chúng, `U/usage.module.ts`; tạo `U/ai-usage/ai-usage-account.repo.ts`, `U/ai-usage/ai-usage-account.service.ts`, `TI/usage/usage-account-intake.integration-spec.ts`; thêm VD-15 vào `TI/usage/collector-retention.integration-spec.ts`.

**Giao:** `AcceptedUsageRow` thêm `accounts: readonly UsageAccountInput[]` và `attributedResponses: number`; `AiUsageAccountService.store(tx, registrationId, rows): Promise<Set<string>>` trả khóa `tool|date` có đổi, `rows` cùng kiểu có ngày với `upsertDays`; `AiUsageBatchService` chỉ nhận thêm **service này** (tham số thứ 8), T12 thêm việc vào đây chứ không thêm tham số; `AiUsageRepo.upsertDays` giữ chữ ký cũ.

- [ ] Test đỏ: VD-7, 7b, 7c, 8, 8b, 8c, 8d, 8e, 8f, 8g, 8h, 17, 17b, kiểm số trong DB. VD-8h chép nguyên câu `INSERT … ON CONFLICT` của `origin/dev` trước 5B để đóng vai BE bản cũ.
- [ ] VD-8b, 8g ở task này chỉ kiểm DB và kết quả ngày; phần GET làm ở T8. `received_at` đổi khi bất kỳ giá trị lưu nào đổi, kể cả chỉ thêm email. Không dùng `content_hash` để bỏ qua phần tài khoản.
- [ ] `evaluateDays` mang `accounts` qua dòng **được nhận**. Không đọc lại `input.days` khi ghi.
- [ ] Câu gộp ngày: thêm cột vào `INSERT` và công thức SPEC §4 vào `DO UPDATE SET`. Không đổi `WHERE`, không đổi `coverage`.
- [ ] Câu riêng ngay sau, trước câu tăng `generated_at` có sẵn: `UPDATE … SET attributed_responses = responses − <chưa gắn vừa gửi> WHERE responses − attributed_responses < <chưa gắn vừa gửi>`, có `RETURNING`.
- [ ] Ghi dòng tài khoản sau toàn bộ dòng ngày, một câu cho cả lô, xếp theo công cụ, ngày, `ref`. Email lưu bằng `normalizeAccountIdentifier`.
- [ ] `resultsOf` dùng hợp của ba tập khóa có đổi.
- [ ] Commit `feat(usage): keep account usage with order-independent merge`.

Công thức gộp đã được điều phối thử trên Postgres 17: VD-8b, 8e, 8g, 8h và 8000 bộ ba lần gửi, không sai ca nào.

> **Điểm dừng 1.2** (sau T4, T5): như điểm dừng 1.1, thêm toàn bộ `TI/usage/usage-intake*`, `TI/usage/usage-account-*`. Chạy MUT-5, MUT-6, MUT-7, MUT-13. Push, chạy `ci.yml` một lần để bắt lỗi sớm.

#### T6. Chủ tài khoản theo ngày

**Tệp:** sửa `L/public/licensing-usage.{api,types}.ts`, `L/assignment/usage-facts.repo.ts`; tạo `TI/licensing/account-owners.integration-spec.ts`.

**Giao:**

```ts
export interface AccountOwnerFilter {
  applicationIds: readonly string[];
  from: BusinessDate;
  to: BusinessDate;
  by: { normalizedIdentifiers: readonly string[] } | { employeeIds: readonly string[] };
}
export interface AccountOwner {
  applicationId: string;
  normalizedIdentifier: string;
  employeeId: string;
  from: BusinessDate;
  /** Exclusive; null while open. */
  until: BusinessDate | null;
  isMachineAccount: boolean;
}
// LicensingUsageApi
listAccountOwners(filter: AccountOwnerFilter, tx?: DbTx): Promise<AccountOwner[]>;
```

- [ ] Test đỏ: khoảng của VD-6, 6b, 6c, 6d hỏi theo email và theo nhân viên ra cùng kết quả; quyền lỗi, đã hủy không có mặt; danh sách rỗng thì không truy vấn.
- [ ] `from` = `granted_on` nếu có `switch_source_assignment_id`, ngược lại `valid_from`; chuyển gói chưa có `granted_on` thì bỏ.
- [ ] Commit `feat(licensing): list account owners by day`.

#### T7. Hàm xếp nhóm

**Tệp:** tạo `U/account-usage/account-group.policy.ts` và spec cạnh nó; `U/account-usage/account-ownership.service.ts` (đọc dữ kiện, không chứa luật); sửa `U/identity/identity.repo.ts`, `U/usage.module.ts`.

**Giao:**

```ts
export type AccountGroup = 'OWN' | 'COLLEAGUE' | 'OTHER' | 'UNKNOWN';
export interface AccountFacts {
  /** Personal and machine rights of this application, with their days. */
  owners: readonly AccountOwner[];
  /** The mapping in force of this email at this application (identifier type EMAIL), whatever its method. */
  mappedEmployeeId: string | null;
  /** The IT Admin ended a mapping of this email at this application: the work email no longer ties it (`FR-4.6`). */
  mappingEnded: boolean;
  /** The person whose work email it is, whoever they are. */
  workEmailEmployeeId: string | null;
  onCompanyDomain: boolean;
}
export interface AccountGroupInput {
  /** Normalized; null when unknown or conflicted. */
  email: string | null;
  date: BusinessDate;
  holderEmployeeId: string;
  facts: AccountFacts;
}
export function accountGroupOf(input: AccountGroupInput): { group: AccountGroup; creditedEmployeeIds: readonly string[] };

// AccountOwnershipService: statements grow with the applications and the slices of 10,000 identifiers, never one per email
factsOf(keys: readonly { applicationId: string; email: string }[], span: { from: BusinessDate; to: BusinessDate }, tx?: DbTx): Promise<Map<string, AccountFacts>>; // key `${applicationId}|${email}`
emailsOf(employeeIds: readonly string[], applicationId: string, span: { from: BusinessDate; to: BusinessDate }, tx?: DbTx): Promise<Map<string, readonly string[]>>;
```

- [ ] Test đỏ ở spec của hàm: đủ **tám dòng** của SPEC §1 khoản 2, phần nhóm của VD-5 → 5l, 6 → 6d, 6f (kiểm **nhóm**, không chỉ ngày dùng), và các ca của T7 ở §4.
- [ ] Test đỏ integration cho `factsOf`, tạo `TI/usage/usage-account-ownership.integration-spec.ts`: VD-5g (cả ánh xạ đang hiệu lực ở ứng dụng khác), VD-5h, 5i, 5j, 5l, 6f; và đổi email của hồ sơ cuối cùng trên một tên miền thì email cũ thành `OTHER`. Mỗi ca gọi tiếp `accountGroupOf` rồi kiểm nhóm và người được tính.
- [ ] Viết hàm: chỉ so dữ kiện, không đọc DB.
- [ ] `factsOf` dùng lại: `listAccountOwners` (T6), `IdentityRepo.mappingsInForce` và `identifiersWithEndedMapping` (gọi một lần cho mỗi ứng dụng), `OrganizationReadApi.getEmployeesByWorkEmails`, `getCompanyEmailDomains` cùng `isCompanyAccount`. Không viết lại luật tên miền.
- [ ] `emailsOf` trả email trên quyền ∪ email trong ánh xạ đang hiệu lực ∪ email công việc (`OrganizationReadApi.getEmployees`). Email công việc chuẩn hóa bằng `normalizeEmail` của `src/core/email.ts` (bỏ `+tag`), đúng hàm sinh cột DB mà `factsOf` tra; email trên quyền và ánh xạ vẫn dùng `normalizeAccountIdentifier`. Dùng nhầm thì GET nói Minh có dùng mà bằng chứng không thấy. Thêm hồ sơ có `+tag` vào ca VD-5h. `IdentityRepo` thêm `emailMappingsOf(employeeIds, applicationId, tx?)`.
- [ ] `U/account-usage/` chỉ gọi `identity`; `ai-usage` và `usage-evidence` gọi vào nó, nó không gọi ngược (cổng R6 cấm vòng).
- [ ] MUT-12, MUT-4 vế 1–3, 5, MUT-14 vế 1, 3, 6, 7 ở unit; MUT-14 vế 2, 4, 5 và MUT-4 vế 6 ở integration của `factsOf`; MUT-4 vế 4 ở T6.
- [ ] Commit `feat(usage): classify account usage by ownership`.

#### T8. Hai GET số liệu máy

**Tệp:** sửa `U/ai-usage/{ai-usage-query.service,ai-usage.repo,ai-usage.dto}.ts`, `U/usage.module.ts`; mô tả OpenAPI của ba đường tổng quan (`D25-15`); thêm ca vào `TH/usage/usage-accounts.http-spec.ts`; `openapi.json`.

**Dùng:** `AccountOwnershipService.factsOf`, `accountGroupOf` (T7), `DevicesApi.registrationHolders`.

- [ ] Test đỏ: VD-1, VD-12, 12b, phần GET của VD-5f (IT thấy email), 8b, 8g. MUT-8 vế 2, 3. VD-12 so **đúng tập khóa** của từng GET, không dò ký tự `@`.
- [ ] `page()` trả thêm `applicationId`, `attributedResponses` để dùng trong service, không đưa ra API. Giao dịch `RepeatableRead` đang nằm trong repo, `TransactionRunner` chỉ có Read Committed và gate cấm dùng `PrismaService` ngoài `.repo.ts`: cho `AiUsageRepo` một hàm mở giao dịch `RepeatableRead` nhận `work(tx)`; service gọi trang, dòng tài khoản, `registrationHolders` và `factsOf` bên trong, cùng `tx` đó.
- [ ] Dòng tài khoản lấy bằng câu thứ hai theo khóa của trang, trong giao dịch đó. Không `JOIN` làm nhân dòng hay sai tổng số trang.
- [ ] Gate `api-collection-contract` đòi khai mảng lồng `accounts`. Thêm hai khóa `deviceUsageList#accounts`, `myDeviceUsageList#accounts`, loại `unbounded`, mã `LD-84` (đã có người dùng thì lấy số kế), theo mẫu `test/support/api-collection-registry-nested-d2b.ts`; `ownerDecision` ghi quyết định `D25-25` ngày 25/12/2026: trả đủ mọi tài khoản của ngày, không trần.
- [ ] Commit `feat(usage): show account usage to the device owner and IT`.

#### T9. Bằng chứng ngày dùng

**Tệp:** sửa `U/usage-evidence/usage-evidence.{service,repo}.ts` và spec, `U/public/usage-evidence.types.ts`, `O/usage-rules/usage-assessment.policy.ts`; tạo `TI/usage/usage-account-evidence.integration-spec.ts`.

**Giao:** `EmployeeEvidence.otherAccountDates: BusinessDate[]` (bắt buộc; nguồn hãng trả `[]`); `PersonEvidence.otherAccountDates: BusinessDate[]`, đã lọc từ `usableOn` trong `chainEvidenceOf`, đã trừ ngày có dùng của mọi nguồn.

- [ ] Test đỏ: VD-3, 4, 16, 16b, 16c, 16d và phần **ngày dùng** của VD-1, 2a, 5 → 5l, 6 → 6f, 7b, 8b, 8c, 8f, 8h. Ca nào hỏi `otherAccountDays` thì ở đây kiểm `otherAccountDates`. Mỗi ca hỏi riêng từng người rồi hỏi cả nhóm, hai lần phải bằng nhau.
- [ ] `CollectorDay` thêm `tool`, `responses`, `attributedResponses` để nối dòng tài khoản; gom theo (đăng ký, công cụ, ngày) trước khi khử trùng ngày theo người.
- [ ] Trường mới làm vỡ fixture cũ ở `usage-assessment.policy.spec`, `usage-evidence-snapshot.policy.spec`, `usage-rules-seat.service.spec`: thêm `otherAccountDates: []`, không đổi kỳ vọng nào.
- [ ] `collector()` đọc hai nguồn của SPEC §5. Nguồn thứ hai lấy theo `emailsOf` (T7), bằng chỉ mục `(email, usage_date)`; không quét bảng con cho từng seat.
- [ ] Giữ nhân viên trong kết quả khi `appeared || otherAccountDates.length > 0`. `appeared` không đổi nghĩa.
- [ ] MUT-2, MUT-3, MUT-11.
- [ ] Commit `feat(usage): count only company or unknown accounts as use`.

#### T10. Số ngày trên đề nghị

**Tệp:** sửa `O/ghost-seat/ghost-seat.{types,repo,service}.ts` (`reassess` nhận thêm trường), `O/usage-rules/usage-evidence-snapshot.policy.ts` (có spec), `O/usage-rules/usage-rules-seat.service.ts`; tạo `TI/optimization/ghost-seat-other-account.integration-spec.ts`. **Không** sửa `ghost-seat-evidence.json.ts`.

**Giao:** `GhostSeatUsageColumns.otherAccountDays: number | null` (cột `other_account_days`); `GhostSeatPatch.otherAccountDays?: number`; `SnapshotInput.otherAccountDays: number`, chỉ để `labelsOf` thêm nhãn `OTHER_ACCOUNT`.

- [ ] Test đỏ: VD-2a, 2b, 2c, 2d, 18, phần `otherAccountDays` của VD-5k, phần _không tạo đề nghị_ của VD-5f, và VD-14h (IT ánh xạ rồi quét tuần).
- [ ] `create` và `keepExisting` (`MONITOR` nâng bậc) ghi `finding.person.otherAccountDates.length`, kể cả 0, cạnh `inactiveDays`. Test riêng: `MONITOR` lên `REVIEW` khi số ngày đổi từ 2 thành 5, kiểm cả cột và nhãn.
- [ ] MUT-1; MUT-8 vế 4.
- [ ] Commit `feat(optimization): record use with outside accounts on the recommendation`.

#### T11. Trưởng phòng và IT thấy số ngày

**Tệp:** sửa `O/decision/decision-queue.service.ts`, spec ở `O/board/board.policy.spec.ts`, `O/board/board.mapper.ts` (chi tiết của IT), mô tả `evidence`, `usageLabels` ở `O/board/board.dto.ts` và `O/decision/decision.dto.ts`; tạo `TH/optimization/ghost-seat-other-account.http-spec.ts`; `openapi.json`.

- [ ] Test đỏ: VD-13, VD-18b, ở **cả** chi tiết và hàng đợi. So đúng tập khóa của `evidence` và của từng phần tử `sources[]`.
- [ ] Với `G3`/`G4`, chi tiết (`board.mapper.ts`, cho IT và trưởng phòng) và hàng đợi (`decision-queue.service.ts`) đặt `otherAccountDays: record.usage?.otherAccountDays ?? null` vào `evidence` trả ra. `headEvidenceOf` giữ nguyên danh sách khóa đang có. Test cho cả IT và trưởng phòng, đề nghị cũ và mới.
- [ ] Kiểm sớm cảnh demo: chạy VD-2b rồi đọc bằng vai trưởng phòng, không đợi T14.
- [ ] MUT-8 vế 1.
- [ ] Commit `feat(optimization): show outside account days to the head`.

> **Điểm dừng 1.3** (sau T6 → T11): như điểm dừng 1.2, thêm `TI/optimization/ghost-seat-*`. Test G3/G4 cũ phải xanh mà **không** sửa kỳ vọng nào: ngày không có dữ liệu tài khoản cho kết quả y như trước.

#### T12. Xét lại ngay theo cặp

**Tệp:** sửa `U/public/usage.extension-points.ts`, `U/ai-usage/ai-usage-batch.service.ts`, `O/usage-rules/collector/usage-collector.listener.ts` và spec, `O/usage-rules/usage-negation.service.ts`, `O/ghost-seat/ghost-seat.repo.ts`; tạo `TI/optimization/ghost-seat-colleague.integration-spec.ts`.

**Giao:**

```ts
export interface CollectorUsageAcceptedEvent {
  pairs: readonly { applicationId: string; employeeId: string }[];
}
// UsageNegationService
negateForPeople(tx: DbTx, pairs: CollectorUsageAcceptedEvent['pairs'], now: Date): Promise<number>;
// GhostSeatRepo
unclosedUsageIdsOfPairs(organizationId: string, pairs: CollectorUsageAcceptedEvent['pairs'], tx: DbTx): Promise<string[]>;
```

- [ ] Test cũ phụ thuộc dạng sự kiện: `ai-usage-batch.service.spec.ts`, `ghost-seat-collector-negation.integration-spec.ts`. Chỉ đổi dạng sự kiện, giữ kết quả nghiệp vụ.
- [ ] Test đỏ: VD-14, 14b, 14c, 14d, 14e, 14f, 14g, phần sự kiện của VD-5k. VD-14c, 14d dùng lại cách điều phối hai giao dịch của `ghost-seat-collector-races` và `waitForLockWaiters`.
- [ ] `AiUsageAccountService.affectedPairs(tx, …)`: với từng (công cụ, ngày) có đổi và có lượt dương, đọc dữ liệu **sau gộp**, gọi `accountGroupOf`, gom cặp gồm người giữ máy và mọi người được tính của dòng có lượt dương. Phát một lần sau `recordAccepted`; không có cặp thì không phát.
- [ ] Listener khóa đúng các cặp, ngoài savepoint. `usage-negation.service.ts` kiểm lại sau `lockMany` bằng **cùng tập cặp**, không bằng hai tập ứng dụng và người riêng. Không đổi thứ tự khóa của lượt quét tuần.
- [ ] MUT-9, MUT-10.
- [ ] Commit `feat(optimization): recheck recommendations for the account owner`.

> **Điểm dừng 1.4** (sau T12): toàn bộ `TI/usage`, `TI/optimization`, `TI/devices`; push; `ci.yml` trên GitHub xanh. Còn T13 là mã sản phẩm.

#### T13. Xóa khi nghỉ việc

**Tệp:** sửa `U/collector-retention/collector-retention.{service,repo,policy}.ts` và spec; một hàm đọc ở `src/modules/organization/public/organization-read.api.ts` với câu SQL ở `change-announcement/announcement.repo.ts`, một ở `D/public/devices.api.ts` với câu SQL ở `D/registry/registry.repo.ts`; thêm ca vào `TI/usage/collector-retention.integration-spec.ts`.

**Giao:**

```ts
// OrganizationReadApi: TERMINATED, and their `EMPLOYEE_LEFT` announcement has `effective_on` <= `day`
employeesLeftBy(day: BusinessDate, tx?: DbTx): Promise<string[]>;
// DevicesApi: every registration these people ever held, ended or not
registrationIdsOfHolders(employeeIds: readonly string[], tx?: DbTx): Promise<string[]>;
// collector-retention.policy.ts
export const LEAVER_RETENTION_DAYS = 30;
export const leaverCutoff = (today: BusinessDate): BusinessDate => /* today - 30 */;
// collector-retention.repo.ts: the same three tables and batch size, by registration
deleteOfRegistrations(tx: DbTx, organizationId: string, registrationIds: readonly string[]): Promise<CollectorPurgeCounts>;
```

- [ ] Test đỏ: VD-19, 19b, 19c. VD-19c đi qua luồng nghỉ việc thật rồi kiểm dòng `EMPLOYEE_LEFT` có đúng nhân viên và ngày làm việc cuối. `usage` không được import `personnel` (cùng tầng T6): lấy ngày nghỉ qua `organization`.
- [ ] Ngày xóa đầu tiên = ngày làm việc cuối + 30: nghỉ 20/11 thì 19/12 còn, 20/12 xóa. BRD `FR-10.6` ghi _trong vòng 30 ngày_, nên không để sang ngày thứ 31. Test riêng cả hai phía của mốc ở `collector-retention.policy`.
- [ ] `purge()` đang `return` ngay khi nhánh 6 tháng hết lô: đổi thành thoát vòng lặp, nếu không nhánh mới không bao giờ chạy. Test riêng: có dữ liệu cho nhánh mới, không có dữ liệu quá 6 tháng.
- [ ] Nhánh mới chạy sau nhánh 6 tháng trong cùng `purge()`, cùng cỡ lô và `SKIP LOCKED`; nhật ký riêng cho nhánh này.
- [ ] MUT-15.
- [ ] Commit `feat(usage): erase collector data of people who left`.

> **Điểm dừng 1.5** (sau T13): chạy lại `TI/usage/collector-retention`, unit của `organization`, `devices`; `pnpm arch:check`.

#### T14. Dữ liệu mẫu và cảnh demo

**Tệp:** `src/cli/seed/fixture/shared-demo-v5/devices.ts`, `demo-fixture.types.ts`, `src/cli/seed/seed-steps.ts`, `src/cli/seed/steps/{devices,collector,usage,baseline}.steps.ts`, `steps/vendor-files.ts`, `collector-history.policy.ts`, và spec của chúng.

- [ ] Thông báo mẫu bật cờ và **sửa câu** _email không gửi lên hệ thống_ cho đúng sự thật. `notice()` hiện báo xung đột khi khác fixture: nhận ra **đúng** bản fixture cũ thì phát hành phiên bản mới; thông báo tùy chỉnh thì vẫn báo xung đột.
- [ ] `DEVICE_INITIAL_STEPS` (thông báo, danh sách cho phép, hồ sơ đầu) đã chạy trước, giữ nguyên. Tách cho **riêng** máy `SV-LT-009`, đặt trước `USAGE_STEPS`: đăng ký → xác nhận (lùi mốc thu như các máy cũ) → nạp lịch sử. Dùng lại hàm có sẵn với danh sách máy đã lọc. **Không** dời cả nhóm thiết bị: sẽ đổi kết quả của máy khác.
- [ ] `rules.first-run` (`usage.steps.ts`) thêm bước nạp đó vào `needs`; test thứ tự thật sau `forFixture`, vì hàm này tự bỏ phụ thuộc không tồn tại. Các bước chung phía sau bỏ qua máy đã xong.
- [ ] Codex của máy này: năm ngày thứ Hai–thứ Sáu gần nhất trước ngày seed (tính một lần từ `ctx.today`) có lượt, toàn bộ của một email cá nhân giả trên tên miền riêng dạng `*.example`, khác `saoviet.example`, không có trong báo cáo hãng.
- [ ] Dựng DB mới trên `LOCAL_TEST` (`pnpm seed:local`), không đụng DB dùng chung, đọc đề nghị của `NV-FIN1`: `G4`, `REVIEW`, 75 ngày, `otherAccountDays` = 5. Khác ⟹ ghi GAP kèm số thật, không sửa cho khớp.
- [ ] Nợ số 97, SPEC §10: `lineOf` ở `baseline.steps.ts` ghi email fixture làm tài khoản seat, không dùng `emailOf`. `vendor-files.ts`: người có seat ở ứng dụng đó giữ email fixture, người không có seat dùng `emailOf`. Test: đặt lần lượt từng biến `SEED_DEMO_*_EMAIL` bằng một Gmail giả rồi so với khi không đặt: không bước nào xung đột, không thêm danh tính `OPEN`, đề nghị của `NV-FIN1` giống nhau.
- [ ] Số đếm trong `seed-rerun` giữ nguyên. Lệch ⟹ GAP.
- [ ] Commit `feat(seed): demo a seat kept alive by a personal account`.

#### T15. Tài liệu trong repo

- [ ] README của `usage`, `devices`, `licensing`, `optimization`; thứ tự khóa của SPEC §4 vào `docs/rules/database-business.md`; `pnpm arch:docs:check`.
- [ ] Commit `docs(usage): describe account usage and lock order`.
- [ ] Phần `Docs` (`QĐ` mới sửa `QĐ-101c`) do điều phối làm, ngoài việc của Neon. Mã Phần 1 chỉ merge khi Owner xác nhận `QĐ` đó đã ở `Docs` `main`; điều phối ghi mã `QĐ` và commit vào mô tả PR.

> **Điểm dừng 1.6:** `ci.yml` rồi `nightly.yml` đúng SHA mã cuối 40 ký tự; chạy lại đủ MUT-1 → MUT-15; viết `PROGRESS-DOT-5-BE.md`.

### 1.4. Rủi ro SPEC không nêu thành VD

Sáu ca dễ hỏng ngoài đời. Mỗi ca có test ở task ghi kèm.

| Ca | Phải ra | Task |
| --- | --- | --- |
| Nhân viên **không có email công việc** (`null`) dùng `x@gmail.com` | `OTHER`; không được khớp `null` với `null` | T7 |
| Công ty chưa có nhân viên nào có email công việc trên tên miền riêng (mọi người dùng Gmail) | danh sách tên miền rỗng ⟹ không email nào vào dòng 7, không lỗi | T7 |
| Lan có tài khoản được cấp ở **ứng dụng khác** (Claude), dùng email đó ở Codex | xét theo ứng dụng của dòng số liệu: không là chủ ở ChatGPT, rơi vào dòng 6 hoặc 7 | T7 |
| Lan có **hai** quyền ở cùng ứng dụng với hai email khác nhau, dùng cả hai trong ngày | cả hai `OWN`, một ngày dùng | T7, T9 |
| Trang GET có ngày 20 tài khoản nằm giữa các ngày không có tài khoản | số dòng, thứ tự, tổng số trang không đổi | T8 |
| Email mâu thuẫn ở máy Lan, trong đó có email của Minh | `UNKNOWN`, tính cho Lan, **không** tính cho Minh, không phát cặp của Minh | T9, T12 |

| Rủi ro thực hiện | Cách giảm |
| --- | --- |
| Không kịp trước 31/12 | T1 → T14 đều cần cho demo. Trễ thì báo ở điểm dừng 1.3, không tự cắt VD |
| Lượt quét tuần chậm vì thêm câu đọc cho từng seat | T9 đo số câu SQL mỗi seat trước và sau, ghi vào PROGRESS |
| Máy chủ và Tool hiểu khác hợp đồng | Phần 3 viết theo `openapi.json` cuối của Phần 1, và chạy thử với BE cục bộ ở task U9 |

### 1.5. Lệnh

```bash
pnpm typecheck && pnpm lint && pnpm arch:check && pnpm rules:check && pnpm test:gates
pnpm openapi:export && git diff --stat openapi.json
pnpm jest <đường dẫn spec unit>
pnpm test:integration <đường dẫn spec>    # Postgres 17 cục bộ, TEST_DATABASE_ADMIN_URL
pnpm test:http <đường dẫn spec>
gh workflow run ci.yml --ref feat/5b-b-account-usage
gh workflow run nightly.yml -f ref=<SHA 40 ký tự>
```

Riêng gói này được chạy **từng tệp** integration, HTTP và `seed:local` trên máy (Postgres 17 cục bộ, một tệp mỗi lần), khác với `docs/guides/quy-trinh-code-ai.md`. Máy không đủ sức thì đẩy nhánh, lấy bằng chứng từ `ci.yml`. Không chạy `pnpm check` hay trọn bộ integration trên máy.

## Phần 2. Tool: lịch, tự gửi, hiển thị

SPEC §12. Nhánh `feat/5a-t2-delivery`, worktree `D:/FPT/FALL2026/worktrees/tool-5a`, từ commit cuối của R9 (`98e45fe` hoặc sau). `A/` = `ai_collector/`. Ràng buộc chung của Tool ở mục 3.2 áp cho cả phần này. Tên test `test_5B_VD_50_…`.

```text
L1 lưu tự gửi ── L2 lời đồng ý ── L3 lịch và dựng lại ── L4 câu chữ, hướng dẫn, đóng gói
```

### L1. Lưu lựa chọn tự gửi

**Tệp:** sửa `A/collection_policy.py`, `A/__main__.py` (lệnh `auto-send`); tạo `tests/test_auto_send.py`.

**Giao:**

```python
@dataclass(frozen=True)
class AutoSend:
    agreed_at: str
    tools: frozenset[str]
def read_auto_send(state_dir) -> AutoSend | None: ...
def enable_auto_send(state_dir, runtime_dir, tools, *, ticket, now=None) -> bool: ...   # hợp với tools cũ; False khi cổng từ chối
def disable_auto_send(state_dir, runtime_dir, enrollment_id) -> bool: ...                # chỉ cần khóa và đúng ghi danh
```

- [ ] Test đỏ: lưu rồi đọc lại; bỏ; ghi danh mới thì mất; `epoch` đổi thì còn (phần trạng thái của VD-53c); giá trị sai kiểu đọc ra `None`. Trạng thái đang có sẵn khóa `autoSend` (`enrollment.py` đặt `None`), test `test_VD_1g_a_…` giữ nguyên.
- [ ] `enable_auto_send` ghi trong `guarded_write` với vé của lượt. `disable_auto_send` **không** qua cổng: `check_cached` từ chối mọi trạng thái khác `ACTIVE` và khi mất mạng quá 15 phút, nên dùng `state_lock` cùng `may_record`. Cả hai không đổi khóa nào khác.
- [ ] Phần trạng thái của VD-52b. MUT-33 vế 2; MUT-31 vế 4; MUT-35 vế 1.
- [ ] Commit `feat(5b-l1): store the daily auto-send choice`.

### L2. Lời đồng ý gắn với đúng lượt

**Tệp:** sửa `A/desktop_requests.py` (`RunGate`, `ControlBroker`, `authorized_worker_main`), `A/desktop.py`, `A/desktop_panel.py`; thêm ca vào `tests/test_auto_send.py`.

**Giao:**

```python
@dataclass(frozen=True)
class RunConsent:                       # đi cùng yêu cầu, quyền chạy và lượt chạy lại
    enrollment_id: str
    epoch: str
    tools: frozenset[str]               # tập công cụ của lượt lúc đồng ý
    scheduled: bool                     # True: lượt tự gửi
def tools_of_run(root, *, scheduled: bool) -> frozenset[str]: ...      # SPEC §12.1, định nghĩa đầu mục
def consent_still_valid(root, consent: RunConsent) -> bool: ...        # khoản 1; lượt tự gửi còn xem autoSend và tạm dừng
```

- [ ] Test đỏ: VD-53b, ba ca nhân ba nơi (lúc bấm, trong hàng đợi, lúc `consume`). Hiện `consume` chỉ kiểm `enrollment_id` và `ACTIVE`.
- [ ] Hộp xác nhận thêm ô _Từ nay tự gửi hằng ngày_, mặc định không chọn. Chọn ⟹ gọi `enable_auto_send` sau khi đồng ý. Màn điều khiển có dòng trạng thái tự gửi và nút bỏ, bấm được ở mọi trạng thái của máy.
- [ ] Đường chạy lại trong `_finish_run` (`rebind_required`) hiện cấp quyền với `enabled_agents=list(self.agents)`: giữ nguyên `RunConsent`, gọi `consent_still_valid` trước khi cấp. VD-53e.
- [ ] MUT-32; MUT-31 vế 1; MUT-36 vế 3.
- [ ] Commit `feat(5b-l2): bind consent to enrollment, epoch and tools`.

### L3. Lịch chạy và dựng lại

**Tệp:** sửa `A/desktop_cli.py` và `A/__main__.py` (`scheduled-run`), `A/desktop_requests.py` (`request_main`, `_dispatch`, `enqueue`, `RunGate`, `_persist`), `A/desktop.py` (`tick`, `_ready`, `_approve`, `_finish_run`), `A/desktop_accounts.py` (sẵn sàng theo tập công cụ), `A/be_uploader.py`, `A/desktop_worker.py`, `A/desktop_panel.py` (dòng `SCHEDULE`), `scripts/scheduled_upload.ps1`, `scripts/install_schedule.ps1`; `tests/test_schedule.py`, `tests/test_auto_send.py`.

- [ ] Test đỏ mức C, đi qua `scheduled-run` thật với `FakeBe`: VD-50, 51, 52, 52b, 53, 53c, 53d.
- [ ] **Dấu `scheduled`** đi trọn đường: `_scheduled_run` → `request_main` → RPC `request` → `enqueue` → `RunGate` → quyền chạy → worker. Hôm nay RPC chỉ mang `kind`, `state`.
- [ ] **Ô chờ riêng** cho lượt tự gửi trong `RunGate`: không gộp với `pending`, chạy trước, không đụng `consent_id` hay ô tick của yêu cầu đang chờ hỏi. App vừa mở là gọi `_request()`, và cứ 15 phút lại có một yêu cầu, nên gần như luôn gặp ca này.
- [ ] **Tự duyệt:** `tick()` duyệt lượt tự gửi khi không có lượt nào đang chạy, `consent_still_valid` đúng và công cụ **của lượt** sẵn sàng. `_ready()` hôm nay đòi mọi công cụ được phép: thêm tham số tập công cụ, `accounts_ready` tính trên tập đó. Worker vẫn chạy `guarded_accounts_check`. Lượt người dùng tự bấm giữ nguyên ba ô tick.
- [ ] **Tệp trạng thái** theo yêu cầu của lịch: `latest_upload` không được chuyển sang lượt hỏi thêm cho công cụ mới. `_finish_run` tạo lại yêu cầu sau lỗi tài khoản thì giữ `RunConsent`.
- [ ] **Tập công cụ khi dựng lại:** lượt hỏi truyền cho `upload` công cụ người dùng **đã chọn ở app**, không phải tập đã lọc theo phiên; lượt tự gửi truyền `autoSend.tools`. Hôm nay app và worker lọc trước theo phiên nên công cụ mới không bao giờ lộ ra và `consent_missing` không xảy ra. Thu thập lần đầu vẫn chỉ đọc tập đã đồng ý. `consent_missing` ⟹ `_finish_run` tạo lượt hỏi mới.
- [ ] `_post_batch` hỏi lại `consent_still_valid` trước mỗi lô, cùng chỗ với cổng quyền thu; sai ⟹ dừng với `consent_missing`, giữ `days` đã nhận.
- [ ] Nhóm `SCHEDULE`: nối `panel_action` tới `answer_consent`, tạo lịch bằng `install_schedule.ps1`, xóa bằng đúng phép kiểm chủ sở hữu mà `desktop_uninstall.py` đang dùng. VD-55; ca W do Owner chạy.
- [ ] MUT-30; MUT-31 vế 2, 3; MUT-33 vế 1; MUT-35 vế 2, 3, 4; MUT-36 vế 1, 2.
- [ ] Commit `feat(5b-l3): send daily without asking again once agreed`.

### L4. Câu chữ, hướng dẫn, đóng gói

**Tệp:** sửa `A/report_html.py`, `A/desktop_worker.py`, `A/be_uploader.py`, `A/desktop_panel.py` (màn ghi danh), `USER_GUIDE_VI.md`, `WINDOWS-APP-VI.md`, `QUICKSTART-TEST.md`; tạo `docs/RUNBOOK-IT.md`, `tests/test_send_statement.py`.

**Giao:** `send_statement(sent_days, unsent_days, tools, *, account_identity: bool) -> str`; `upload(..., on_days_accepted=None)` gọi sau mỗi lô được nhận với đúng các mục ngày đã gửi có kết quả `ACCEPTED` hoặc `UNCHANGED`. `upload(..., on_days_planned=None)` gọi với danh sách ngày định gửi, trước POST đầu tiên và sau mỗi lần dựng lại. Phần 3 (U6, U8) dùng lại cả ba, không tạo đường thứ hai.

- [ ] Test đỏ mức C: VD-54, cả bốn ca, mở báo cáo qua `report_to_open()`. Phần 2 luôn truyền `account_identity=False`.
- [ ] App chỉ nhận báo cáo mới khi worker trả mã 0 hoặc 7; mã khác đi `_failure` và nút _Xem báo cáo_ mở bản cũ. Mã 6 kèm báo cáo hợp lệ ⟹ nhận báo cáo, vẫn giữ trạng thái lỗi.
- [ ] Bỏ hoặc đổi các câu _không tải lên, không gửi đi_, _Chỉ lưu trên máy_, _tạo cục bộ, không tải lên_ theo bảng ở SPEC §12.1.
- [ ] Viết hướng dẫn và runbook theo SPEC §12.1 khoản 9, 10.
- [ ] MUT-34.
- [ ] Commit `feat(5b-l4): say what was sent, add the IT runbook`.

> **Điểm dừng 2.1** (sau L4): toàn bộ `unittest`, `compileall`; đóng gói bằng `python scripts/build_desktop.py`, đặt `AI_COLLECTOR_DESKTOP_ZIP` trỏ tới ZIP vừa tạo rồi chạy hai bộ test bản EXE; MUT-30 → MUT-36; test cũ của T2 và R9 không sửa kỳ vọng. Viết `be-integration/PROGRESS-DOT-5-TOOL.md`. Xanh thì sang Phần 3.

## Phần 3. Tool: tài khoản AI

Mã đối chiếu Tool `98e45fe`. Cách làm: mỗi bộ đọc gắn từng lượt **đã đếm** với một `ref`; `be_batch` gom thành `accounts`; đường gửi, dựng lại, checkpoint sẵn có được dùng lại, không tạo đường gửi thứ hai. Python 3.13, thư viện chuẩn, `unittest`. `A/` = `ai_collector/`.

### 3.1. Điều kiện bắt đầu

- Phần 1 và Phần 2 đã xong, xanh. Nhánh mới `feat/5b-t-account-usage` rẽ từ commit cuối của Phần 2.
- Dùng `openapi.json` ở commit cuối của Phần 1. Ghi hai SHA này vào PROGRESS.
- Bước 0 của SPEC §6: **đã đạt** 25/12.

### 3.2. Ràng buộc chung

- Mọi test đặt hồ sơ giả. Tuyệt đối không ghi vào `C:/Users/Asus/.claude`. Không gọi máy chủ thật.
- Email **do 5B thêm** chỉ được có ở: thân request, `.runtime/ai-accounts.json`, sổ Claude và sổ Antigravity đang có, báo cáo HTML. Kho ảnh chụp Codex và phần hiện hạn mức đang có giữ nguyên. Không ở stdout, log, thông báo lỗi, checkpoint, `scheduled-upload-status.json`.
- Cổng quyền thu, cờ dừng, một lần dựng lại mỗi lượt của 5A giữ nguyên. Không thêm lịch đọc tài khoản mới.
- Số lượt và token của `accounts` luôn lấy từ tập lượt **đã đếm** cho tổng. Sổ chỉ cho biết tài khoản.
- Tên test bắt đầu `test_5B_VD_…`, vì 5A đã dùng `test_VD_34` và vài số trùng; ghi **mức thật** (U hay C). VD mức C đi qua `desktop_worker.upload_main` với `FakeBe`.

### 3.3. Phụ thuộc

```text
U1 cờ và vé ───────────────────────────────┐
U2 ref và sổ tài khoản ─┬─ U3 Codex ───────┤
                        ├─ U4 Claude ──────┼─ U6 dựng và gửi ── U7 checkpoint ── U8 hiển thị ── U9 ghép thử
                        └─ U5 Antigravity ─┘
```

### 3.4. Task

#### U1. Cờ xác nhận trong trạng thái và vé

**Tệp:** `A/collection_policy.py`, `A/be_uploader.py`, `tests/gate_fixture.py`; tạo `tests/test_account_consent.py`.

**Giao:** `Ticket.account_identity: bool` (mặc định `False`); khóa `accountIdentityAcknowledged` và `accountIdentitySeq` trong `collection-state.json`.

- [ ] Test đỏ: VD-30b phần vé (phần POST thật làm ở U6); phiên vắng trường, trả `false`, trả chuỗi `"true"` đều ra vé `False`; chỉ `True` kiểu `bool` ra `True`; cờ đổi thì `epoch` đổi; tệp trạng thái cũ không có khóa vẫn đọc được và là `False`.
- [ ] `apply_session`: lưu `session.get("accountIdentityAcknowledged") is True`; kèm `accountIdentitySeq = ask_seq`; khác giá trị đang lưu ⟹ `rotate = True`.
- [ ] `_make_ticket`: cờ là `True` chỉ khi giá trị lưu `is True` **và** `accountIdentitySeq == appliedSeq`.
- [ ] `check_cached`: vé có `account_identity` mà trạng thái hiện tại không còn cờ hiệu lực ⟹ từ chối `verification_stale`. Không cần đổi `epoch`: bản 5A không biết cờ nên không đổi `epoch` khi cờ hết tin.
- [ ] MUT-20 vế 3, 4.
- [ ] `_post_batch`: cổng từ chối vì `verification_stale` mà trạng thái vẫn `ACTIVE`, cùng ghi danh, và `acceptFromAt` **hoặc** cờ hiệu lực đã khác vé ⟹ xử như 409 (đang có cho `acceptFromAt`).
- [ ] Commit `feat(5b-u1): carry account consent in the ticket`.

#### U2. `ref` và sổ tài khoản

**Tệp:** tạo `A/account_refs.py`, `tests/test_account_refs.py`; sửa ba đường đọc `A/codex_account_snapshots.py`, `A/desktop_codex_status.py`, `A/provider_status.py`, và nơi gọi chúng (`A/desktop_accounts.py`, `A/report.py`, `A/__main__.py`) để truyền hàm ghi.

**Giao:**

```python
def account_ref(tool: str, a: str, b: str) -> str: ...          # digest("ai-account/v1", tool, a, b)
class AccountBook:                                              # .runtime/ai-accounts.json, ghi nguyên tử
    def note_codex(self, user: str, workspace: str | None, email: str | None, at: float) -> None: ...
    def email_of(self, ref: str) -> str | None: ...
    def codex_cut(self, user: str, workspace: str, opened_at: float) -> float | None: ...

def raw_codex_identity(result) -> tuple[str, str | None, str | None] | None: ...   # (user, workspace, email hợp lệ hoặc None)
```

`codex_cut` trả mốc theo SPEC §6: `None` nghĩa là cả phiên thuộc người mở; `-inf` nghĩa là cả phiên chưa gắn (phiên mở trước giờ **mất lịch sử**); còn lại, lượt có giờ **muộn hơn** mốc thì chưa gắn.

Ba đường đọc nhận tham số tùy chọn `observe: Callable[[user, workspace, email, at], None] | None`. Nơi gọi chỉ đưa hàm ghi khi vé có `account_identity`; không có thì `None`, tức không mở sổ. Không giữ vé trong biến toàn cục. Hàm ghi bọc `note_codex` trong `guarded_write(..., ticket=vé của lượt)` và bỏ qua khi bị từ chối: lượt đọc có thể kéo dài qua lúc cờ đổi. `email_of` cũng chỉ gọi sau khi `check_cached` với vé đó cho qua. Đường `desktop_accounts` hiện chưa nhận vé của lượt gửi: truyền thêm.

- [ ] Test đỏ gọi thẳng `AccountBook`: VD-31b, 33, 33b, 33d (chạy cả bước dọn thật với đồng hồ giả), 33g, 33i, 33j, 33k. VD-33 ký đạt ở U3, qua bộ đọc thật.
- [ ] VD-38: test vòng đời, gọi đúng luồng gỡ, ghi danh lại, đổi người giữ, gỡ tiếp sau gián đoạn; đặt sẵn cả sổ và HTML trước khi chạy.
- [ ] Phần sổ của VD-30b: `appliedSeq` đổi **giữa** lúc đọc tài khoản và lúc ghi ⟹ sổ không có dòng mới.
- [ ] Test đỏ đi qua **bộ đọc thật** với phiên app-server giả: VD-33c, 33e, 33h, mỗi ca cho từng đường đọc mà nó áp dụng. `provider_status.py` chỉ đọc tài khoản một lần mỗi lượt, nên cần hai lượt.
- [ ] Mỗi `account/read` có mã người dùng gọi `observe` một lần với giờ của chính nó, **trước** `_identity` và trước khi so hai lần đọc: lượt thăm dò bị bỏ, hay thiếu email, vẫn đã ghi. `_identity` và luật an toàn của đường hạn mức giữ nguyên.
- [ ] Tệp lưu mã đã băm, không lưu mã thô; mỗi khoảng có mã người dùng đã băm và `ref` (có thể rỗng). Tối đa 1000 khoảng. Khóa `historyLostAt` theo SPEC §6: đặt khi bỏ khoảng cũ hoặc khi dựng lại tệp hỏng; tệp chưa từng có thì không đặt.
- [ ] Tệp **không** nằm trong `KEEP_IN_RUNTIME`: gỡ ghi danh, ghi danh lại, đổi người giữ đều xóa.
- [ ] MUT-25 vế 1, 2, 4, 6, 7, 8, 9; MUT-21 vế 1.
- [ ] Commit `feat(5b-u2): add account book with switch history`.

#### U3. Codex

**Tệp:** `A/reader.py`, `A/validation.py`, `A/report.py`; tạo `tests/test_accounts_codex.py`.

**Giao (dùng chung cho U3 → U6):**

- mỗi mục `histories` có thêm `accounts_by_local_date: {date: [{ref, events, total}]}`; lượt chưa gắn không có mặt ở đây;
- mô hình trong bộ nhớ có thêm `account_emails: {ref: str | None}`, chỉ khi vé có `account_identity`. Email không khớp trọn (`fullmatch`) `pattern` và `maxLength` của `accounts[].email` trong `openapi.json` cuối Phần 1 ⟹ `None`; không dùng khuôn email sẵn có của Tool vì rộng hơn, một email lệch làm cả lượt gửi bị 422. Hai email khác nhau cho một `ref` trong một lần dựng ⟹ bỏ `ref` đó khỏi `accounts_by_local_date` và khỏi khóa này, lượt thành chưa gắn. Mọi chỗ ghi mô hình ra JSON, stdout hay tệp phải bỏ khóa này.

- [ ] Test đỏ bằng bộ đọc thật trên kho JSONL giả: VD-31 (phần dựng), VD-33.
- [ ] `ref` của 5B tính **lúc đọc đầu phiên**, khi còn mã gốc, là giá trị khác với `codex-creator-group` đang dùng cho báo cáo cũ; giữ cả hai.
- [ ] `ref` lấy từ cặp `creator_user_id`, `creator_account_id` ở đầu phiên; thiếu một trong hai ⟹ chưa gắn; bản sao mâu thuẫn giữ luật hiện có của `creator_groups` (chưa gắn). Giờ mở phiên là giờ của dòng `session_meta`.
- [ ] `report.py` cho qua đúng ba khóa, `ref` khớp 64 ký tự hex.
- [ ] Commit `feat(5b-u3): attribute codex usage to accounts`.

> **Điểm dừng 3.1** (sau U1 → U3): toàn bộ `python -m unittest discover -s tests`, `compileall`, kiểm hồ sơ Claude thật không đổi.

#### U4. Claude

**Tệp:** `A/claude_usage.py`, `A/adapters.py` (chỉ xuất hàm băm dùng chung), `A/validation.py`; tạo `tests/test_accounts_claude.py`.

**Giao:** cột `match_key`, `account_ref` (cho phép `NULL`) của `usage_request`; `UsageLedger.accounts_by_match_key(keys) -> dict[str, tuple[str, str]]` trả (`ref`, email); cùng hai khóa như U3.

- [ ] Test đỏ, đi qua **hai bộ đọc thật**: VD-32, 32b, phần Claude của 32c.
- [ ] `_store_request` so trùng cả bộ `fields` và cộng `fields[-4:]`: **không** nối hai cột mới vào bộ đó, truyền riêng. Test: nhận lại một dòng có trước khi thêm cột ra `duplicates`, không bị cách ly.
- [ ] Khóa ghép phía log là `events.request_hash` có sẵn trong kho; bộ đọc hiện chưa lấy cột này.
- [ ] Sổ cũ được thêm cột bằng `ALTER TABLE`; dòng cũ để `NULL`, không ghép. Không đổi cách băm phía log.
- [ ] Dòng cách ly, thiếu mã yêu cầu, hai dòng cùng khóa ghép ⟹ không ghép. Lượt workflow bị loại như ở tổng.
- [ ] MUT-21 vế 2, 3.
- [ ] Commit `feat(5b-u4): attribute claude usage to accounts`.

#### U5. Antigravity

**Tệp:** `A/agy_invocation.py` hoặc `A/agy_account_usage.py` (chỉ thêm hàm đọc), `A/validation.py`; tạo `tests/test_accounts_antigravity.py`.

- [ ] Test đỏ: VD-34, từng ca trong ô.
- [ ] Ghép `events.store = invocation_events.store` và `events.id = invocation_events.event_id` với lượt đã đếm; email lấy từ `events.email` sau đối soát; tự loại nguồn khác `agy-cli`.
- [ ] MUT-22, MUT-25 vế 3. MUT-22 vế 1 cần một ca chạy chuỗi gọi thật (trước lần gọi, sau lần gọi, rồi đọc lượt), không chèn thẳng `events.email`.
- [ ] Commit `feat(5b-u5): attribute antigravity usage to accounts`.

#### U6. Dựng và gửi

**Tệp:** `A/be_batch.py`, `A/be_uploader.py`, `A/__main__.py` (che email ở `--dry-run`), `tests/be_fake.py`; tạo `tests/test_accounts_upload.py`.

**Giao:** mỗi mục `tools[]` có `accounts` khi vé có `account_identity`; vắng hẳn trường khi không. Dùng `on_days_accepted` của L4, mục ngày nay có thêm `accounts`. U8 dựng HTML từ đây; dữ liệu này không vào `days`, JSON trả về hay checkpoint.

- [ ] `StatefulUsageBe` hiểu `accounts`: kiểm như SPEC §3, giữ mức lớn nhất, trả 403 mã mới khi chưa xác nhận.
- [ ] Test đỏ mức C: VD-30, 30b (thân POST), 31, 32c(b), 35, 35b (phần gửi), 37.
- [ ] Gộp nhiều kho của một công cụ theo `ref`. Trần 20 theo SPEC. Tổng của công cụ **không đổi** một đơn vị nào so với trước 5B.
- [ ] `NOT_OBSERVABLE` ⟹ `accounts: []`.
- [ ] 403 `DEVICE.ACCOUNT_IDENTITY_NOT_ACKNOWLEDGED` ⟹ nhánh dựng lại chung với 409, dùng chung bộ đếm một lần; phiên không `ACTIVE` ⟹ dừng.
- [ ] MUT-20 vế 1, 2; MUT-23 vế 1.
- [ ] Commit `feat(5b-u6): send account breakdown after consent`.

> **Điểm dừng 3.2** (sau U4 → U6): như điểm dừng 3.1, thêm chạy lại toàn bộ test T2 và R9 của 5A mà không sửa kỳ vọng.

#### U7. Gửi bổ sung

**Tệp:** `A/be_uploader.py`; tạo `tests/test_accounts_backfill.py`.

**Giao:** checkpoint thêm `pendingRefs: {tool: {date: [ref]}}`, `sentUnattributed: {tool: {date: số lượt}}`; tệp cũ thiếu hai khóa vẫn đọc được.

- [ ] Test đỏ mức C: VD-32c(a), 33f, 36, 36b, 36c.
- [ ] `_load_checkpoint` dựng lại object chỉ với khóa cũ, và cuối lượt còn tải lại một lần: thêm hai khóa mới ở đó, kiểm kiểu, cắt ngày quá 14 ngày. Thiếu số chưa gắn của cặp đã xong ⟹ coi như đã gửi toàn bộ lượt là chưa gắn.
- [ ] Mỗi lượt đã đọc trọn cửa sổ (`D25-12`), nên đổi thứ tự trong `upload`: dựng số cho cả cặp đã xong, rồi mới quyết `needed_pairs` và lọc (hiện `needed_pairs` rỗng thì thoát trước khi dựng). Vẫn bỏ các ngày trong `sent_ok_dates` khi dựng lại: thêm cặp mà `accounts` sau khi cắt 20 có `ref` đang chờ kèm email, và cặp có phần chưa gắn lớn hơn số đã gửi. Chỉ xét khi vé có `account_identity`.
- [ ] Cập nhật theo thân request được `ACCEPTED` hoặc `UNCHANGED`, độc lập với `done` (ngày `REJECTED` cũng có thể vào `done`). `ref` rời danh sách khi request **có đúng `ref` đó kèm email** được nhận ở ngày đó.
- [ ] MUT-24, MUT-25 vế 5.
- [ ] Commit `feat(5b-u7): resend days when an account becomes known`.

#### U8. Hiển thị và văn bản

**Tệp:** `A/report_html.py`, `A/desktop_worker.py`, `A/desktop.py`, `USER_GUIDE_VI.md`, `WINDOWS-APP-VI.md`, `docs/RUNBOOK-IT.md`; tạo `tests/test_accounts_display.py`.

- [ ] Test đỏ: VD-39, phần HTML của VD-35b, và bốn dòng của bảng HTML ở SPEC §6, trong đó mã 0, 6 và 7 mỗi mã một ca; ca mã 7 có một ngày nhận, một ngày bị từ chối, chỉ ngày nhận vào bảng. MUT-23 vế 2.
- [ ] Worker gom các ngày từ `on_days_accepted` vào bộ nhớ của lượt rồi đưa cho phần dựng HTML; không lấy từ `collected_snapshot`.
- [ ] `docs/RUNBOOK-IT.md` đã có từ Phần 2. Bật câu _Có gửi email tài khoản AI_ ở hàm dựng câu của L4.
- [ ] Câu cam kết không gửi email đổi theo cờ ở cả ba chỗ SPEC nêu. Email trong HTML được thoát ký tự như mọi chuỗi khác.
- [ ] Runbook thêm thứ tự: BE → phát hành thông báo → nhân viên xác nhận → cài Tool mới.
- [ ] Commit `feat(5b-u8): show accounts sent and update the notices`.

#### U9. Đóng gói và ghép thử

- [ ] Đóng gói EXE **trước**, đặt `AI_COLLECTOR_DESKTOP_ZIP` trỏ tới ZIP của chính bản vừa đóng, rồi chạy `tests/test_desktop_frozen.py` và `tests/test_desktop_uninstall_frozen.py`. Ghi số test bị bỏ qua; thiếu biến này thì hai bộ đó tự bỏ qua mà vẫn xanh.
- [ ] Ghép với BE cục bộ của Phần 1, hồ sơ giả, dữ liệu tổng hợp: ghi danh → xác nhận → gửi → đọc `GET /devices/{id}/usage` → so từng số.
- [ ] Viết các bước VD-56, VD-40 và VD-41 cho Owner chạy trên máy thật. Neon không chạy với tài khoản thật, không ghi ba ca này là đã đạt.
- [ ] Viết tiếp `be-integration/PROGRESS-DOT-5-TOOL.md`.

> **Điểm dừng 3.3:** toàn bộ test, MUT-20 → MUT-25, EXE. Dừng, báo Owner, chờ review.

### 3.5. Rủi ro SPEC không nêu thành VD

| Ca | Phải ra | Task |
| --- | --- | --- |
| Nâng cấp từ bản 5A: trạng thái, checkpoint, sổ Claude cũ còn trên máy | đọc được cả ba, không ghi danh lại, không mất ngày đã gửi | U1, U4, U7 |
| Hai bản cài dùng chung thư mục trạng thái, một bản 5A, một bản 5B | bản 5A giữ khóa lạ; bản 5B không tin cờ cũ (VD-30b) | U1 |
| `ai-accounts.json` hỏng | dựng sổ mới, không dừng lượt gửi; phiên mở trước lúc dựng lại thì chưa gắn (VD-33g) | U2 |
| Email dài hoặc có ký tự HTML trong báo cáo | hiện nguyên văn, không chạy như mã | U8 |
| Một lô 7 ngày, ba công cụ, mỗi cặp 20 tài khoản vượt 100 KiB | chia đôi theo đường 413 sẵn có, không mất ngày nào | U6 |

### 3.6. Lệnh

```bash
python -m unittest discover -s tests
python -m compileall -q ai_collector tests scripts
python -m ai_collector demo
python scripts/build_desktop.py
```
