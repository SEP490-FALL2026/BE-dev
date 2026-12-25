# PLAN Đợt 5B — làn B (BE) — bản 3.3 — 25/12/2026

> **Cho coder (Neon, `D25-20`):** thực hiện từng task theo thứ tự, dùng skill `executing-plans` và `test-driven-development`. Mỗi bước có ô `- [ ]` để đánh dấu. Tới mục **Điểm dừng** thì chạy đủ lệnh ở đó rồi mới đi tiếp.

**Mục tiêu:** ngày dùng AI bằng tài khoản ngoài công ty không giữ seat công ty nữa, và IT thấy được từng tài khoản.

**Cách làm:** lô `POST /ai-usage-batches` mang thêm phần chia theo tài khoản, lưu ở bảng con của `ai_usage_days`. Nhóm của mỗi tài khoản tính **lúc đọc** bằng một hàm thuần dùng chung cho GET, bằng chứng thu hồi (MF-5) và sự kiện xét lại.

**Công nghệ:** NestJS 11, Prisma, PostgreSQL 17, Zod, Jest. Không thêm thư viện.

**SPEC:** [SPEC-5B.md](SPEC-5B.md) 0.11. PLAN của làn Tool: [PLAN-5B-T.md](PLAN-5B-T.md). PLAN nói làm ở đâu, SPEC nói đúng là gì; khác nhau thì theo SPEC. Mã đối chiếu: `origin/dev` `369d98dcb`.

`U/` = `src/modules/usage/`, `O/` = `src/modules/optimization/`, `L/` = `src/modules/licensing/`, `D/` = `src/modules/devices/`, `TI/` = `test/integration/`, `TH/` = `test/http/`.

## 1. Ràng buộc chung

- Tối đa 25 tệp mỗi thư mục. `O/usage-rules/`, `L/assignment/`, `L/public/` và `src/modules/organization/employee/` **đã đúng 25**: chỉ sửa, không thêm tệp.
- Tối đa 500 dòng mã mỗi tệp, 60 dòng mỗi hàm. Gần trần: `ghost-seat.repo.ts` (453 dòng), `usage-rules-seat.service.ts` (447 dòng), `organization/employee/employee.repo.ts` (601 dòng kể cả dòng trắng và chú thích).
- Hàm dựng (constructor) tối đa 8 tham số: `AiUsageBatchService` đang có 7. Tệp ở `public/` không chứa SQL: câu đọc nằm ở `.repo` của module đó.
- Test: unit tối đa 400 dòng, integration và HTTP tối đa 800 dòng. Ca của 5B đặt tệp mới.
- Email chỉ được có mặt ở request nhận lô, bảng con và hai GET số liệu. Không ở log, audit, bằng chứng đề nghị, thông báo lỗi.
- Trần 20 tài khoản cho mỗi cặp (ngày, công cụ). `email` tối đa 254 ký tự. `ref` là 64 ký tự `0-9a-f`.
- Mã lỗi mới duy nhất: 403 `DEVICE.ACCOUNT_IDENTITY_NOT_ACKNOWLEDGED`. Không enum mới, không trigger mới, không migration thứ hai. Không thêm khóa vào JSON `evidence`.
- Task nào đổi hợp đồng API thì chạy `pnpm openapi:export` và commit `openapi.json` **trong chính task đó**.

## 2. Phụ thuộc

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

## 3. Task

### T1. Schema

**Tệp:** tạo `prisma/migrations/<mốc giờ>_usage_account_days/migration.sql`; sửa `prisma/models/devices.prisma`, `prisma/models/usage.prisma`, `prisma/models/optimization.prisma`, `test/gates/architecture-boundaries.gate-spec.ts` (`PRISMA_MODEL_OWNER` thêm `AiUsageAccountDay: 'usage'`).

**Giao cho task sau:** cột `monitoring_notice_versions.includes_account_identity`, cột `ai_usage_days.attributed_responses`, cột `ghost_seat_recommendations.other_account_days`, model `AiUsageAccountDay` (bảng `ai_usage_account_days`).

- [ ] Đọc skill `create-migration`. Mốc giờ lớn hơn `20261231010900`.
- [ ] `includes_account_identity BOOLEAN NOT NULL DEFAULT false`. Bảng thông báo chỉ cho thêm dòng: để `DEFAULT` lo dòng cũ, không `UPDATE`.
- [ ] `attributed_responses INTEGER NOT NULL DEFAULT 0`, CHECK `attributed_responses BETWEEN 0 AND responses`. **Giữ `DEFAULT` trong DB:** BE bản cũ cần nó khi deploy quay lui.
- [ ] `other_account_days INTEGER NULL`, CHECK: `NULL` hoặc (≥ 0 và `"group" IN ('G3','G4')`). Không sửa CHECK `ghost_seat_recommendations_usage` đang có.
- [ ] Bảng con đúng SPEC §4: `total_tokens BIGINT` như bảng cha, khóa chính bốn cột, khóa ngoại ba cột `ON DELETE CASCADE`, ba CHECK, chỉ mục `(email, usage_date)`.
- [ ] Kiểm: `pnpm prisma:validate && pnpm prisma:generate && pnpm typecheck`; `prisma migrate diff` giữa thư mục migration và schema ra rỗng.
- [ ] Commit `feat(usage): add account usage schema`.

### T2. Cờ trong thông báo

**Tệp:** sửa `D/notice/notice.{dto,policy,repo,service,mapper}.ts`, `notice.policy.spec.ts`; `TH/devices/devices-routes.http-spec.ts` (tập thuộc tính của `NoticeVersionBodyDto`); tạo `TH/devices/notice-account-identity.http-spec.ts`; `openapi.json`.

**Giao:** `NoticeRecord.includesAccountIdentity: boolean`; hàm `needsReacknowledgement(current: NoticeCollectionFlags | null, next: NoticeCollectionFlags): boolean` với `NoticeCollectionFlags = { includesToolStatus: boolean; includesAccountIdentity: boolean }`, thay `addsToolStatusWithoutReacknowledgement`.

- [ ] Test đỏ ở `notice.policy.spec.ts`: `null → bất kỳ` ra `false`; từng cờ tắt → bật ra `true`; cờ này bật → bật mà cờ kia tắt → bật ra `true`; bật → tắt ra `false`.
- [ ] Test đỏ HTTP: phần **phát hành** của VD-11, 11d, 11f. Phần phiên trả gì làm ở T3.
- [ ] OpenAPI: cờ mới không nằm trong `required`.
- [ ] Sửa: DTO thân `includesAccountIdentity: z.boolean().default(false)`; service ném lỗi cũ khi `needsReacknowledgement(...) && !input.requiresReacknowledgement`; mapper và audit `MONITORING_NOTICE.PUBLISHED` thêm cờ.
- [ ] Chạy lại hai tệp test: xanh. Test cũ của `includesToolStatus` không đổi kỳ vọng.
- [ ] Commit `feat(devices): add account identity flag to the monitoring notice`.

### T3. Phiên và ngữ cảnh nhận lô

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

> **Điểm dừng 1** (sau T1 → T3): `pnpm typecheck`, `pnpm lint`, `pnpm arch:check`, `pnpm rules:check`, `pnpm test:gates`, unit của các tệp đã sửa, `TI/usage/usage-account-consent`. Tất cả xanh mới làm T4.

### T4. Thân request và 403

**Tệp:** sửa `U/ai-usage/{ai-usage.dto,ai-usage.controller,ai-usage-batch.service,ai-usage-day.policy}.ts` (kiểu `UsageToolInput`), `U/intake-gate/{intake-gate.errors,intake-gate.http-errors}.ts`, `test/support/openapi-example-route-codes-devices.ts`; tạo `TH/usage/usage-accounts.http-spec.ts`, `TI/usage/usage-account-refusals.integration-spec.ts`; `openapi.json`.

**Giao:** `UsageAccountInput = { ref: string; email: string | null; responses: number; totalTokens: number }`; `UsageToolInput.accounts?: readonly UsageAccountInput[]`; lớp `DeviceAccountIdentityNotAcknowledgedError`.

- [ ] Test đỏ HTTP (service giả): các ca **sai** của VD-9 ra 422 và service không được gọi; các ca **hợp lệ** ở cuối VD-9 được nhận. Test đỏ integration (Postgres thật, gọi HTTP qua app thật): ca _hai ngày, một đúng một sai_ của VD-9 không ghi gì, kiểm đủ các vế ở cột _Thì_; VD-10, VD-11c, VD-11e.
- [ ] DTO: `strictObject`, `email` bắt buộc có mặt, bốn luật chéo ở `refine`: `ref` không trùng, tổng lượt, tổng token, `NOT_OBSERVABLE` thì rỗng.
- [ ] Trong `process()`: sau kiểm mốc 409, có trường `accounts` ở bất kỳ mục nào (kể cả `[]`) mà `!context.accountIdentityAcknowledged` thì ném lỗi mới để rollback. **Không** thêm giá trị vào `GateReason`: nhánh mặc định của `gateErrorOf` trả nhầm mã khác.
- [ ] Thông báo lỗi 422 không nhắc lại giá trị `email`. Thêm khẳng định này vào test VD-9.
- [ ] MUT-7 vế 1, 2.
- [ ] Commit `feat(usage): accept account breakdown in usage batches`.

### T5. Phép gộp và lưu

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

> **Điểm dừng 2** (sau T4, T5): như điểm dừng 1, thêm toàn bộ `TI/usage/usage-intake*`, `TI/usage/usage-account-*`. Chạy MUT-5, MUT-6, MUT-7, MUT-13. Push, chạy `ci.yml` một lần để bắt lỗi sớm.

### T6. Chủ tài khoản theo ngày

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

### T7. Hàm xếp nhóm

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
- [ ] `emailsOf` trả email trên quyền ∪ email trong ánh xạ đang hiệu lực ∪ email công việc (`OrganizationReadApi.getEmployees`). `IdentityRepo` thêm `emailMappingsOf(employeeIds, applicationId, tx?)`.
- [ ] `U/account-usage/` chỉ gọi `identity`; `ai-usage` và `usage-evidence` gọi vào nó, nó không gọi ngược (cổng R6 cấm vòng).
- [ ] MUT-12, MUT-4 vế 1–3, 5, MUT-14 vế 1, 3, 6, 7 ở unit; MUT-14 vế 2, 4, 5 và MUT-4 vế 6 ở integration của `factsOf`; MUT-4 vế 4 ở T6.
- [ ] Commit `feat(usage): classify account usage by ownership`.

### T8. Hai GET số liệu máy

**Tệp:** sửa `U/ai-usage/{ai-usage-query.service,ai-usage.repo,ai-usage.dto}.ts`, `U/usage.module.ts`; mô tả OpenAPI của ba đường tổng quan (`D25-15`); thêm ca vào `TH/usage/usage-accounts.http-spec.ts`; `openapi.json`.

**Dùng:** `AccountOwnershipService.factsOf`, `accountGroupOf` (T7), `DevicesApi.registrationHolders`.

- [ ] Test đỏ: VD-1, VD-12, 12b, phần GET của VD-5f (IT thấy email), 8b, 8g. MUT-8 vế 2, 3. VD-12 so **đúng tập khóa** của từng GET, không dò ký tự `@`.
- [ ] `page()` trả thêm `applicationId`, `attributedResponses` để dùng trong service, không đưa ra API. Giao dịch `RepeatableRead` đang nằm trong repo: dời ra service để trang, dòng tài khoản, người giữ và `factsOf` đọc cùng một ảnh chụp.
- [ ] Dòng tài khoản lấy bằng câu thứ hai theo khóa của trang, trong giao dịch đó. Không `JOIN` làm nhân dòng hay sai tổng số trang.
- [ ] Commit `feat(usage): show account usage to the device owner and IT`.

### T9. Bằng chứng ngày dùng

**Tệp:** sửa `U/usage-evidence/usage-evidence.{service,repo}.ts` và spec, `U/public/usage-evidence.types.ts`, `O/usage-rules/usage-assessment.policy.ts`; tạo `TI/usage/usage-account-evidence.integration-spec.ts`.

**Giao:** `EmployeeEvidence.otherAccountDates: BusinessDate[]` (bắt buộc; nguồn hãng trả `[]`); `PersonEvidence.otherAccountDates: BusinessDate[]`, đã lọc từ `usableOn` trong `chainEvidenceOf`, đã trừ ngày có dùng của mọi nguồn.

- [ ] Test đỏ: VD-3, 4, 16, 16b, 16c, 16d và phần **ngày dùng** của VD-1, 2a, 5 → 5l, 6 → 6f, 7b, 8b, 8c, 8f, 8h. Ca nào hỏi `otherAccountDays` thì ở đây kiểm `otherAccountDates`. Mỗi ca hỏi riêng từng người rồi hỏi cả nhóm, hai lần phải bằng nhau.
- [ ] `CollectorDay` thêm `tool`, `responses`, `attributedResponses` để nối dòng tài khoản; gom theo (đăng ký, công cụ, ngày) trước khi khử trùng ngày theo người.
- [ ] Trường mới làm vỡ fixture cũ ở `usage-assessment.policy.spec`, `usage-evidence-snapshot.policy.spec`, `usage-rules-seat.service.spec`: thêm `otherAccountDates: []`, không đổi kỳ vọng nào.
- [ ] `collector()` đọc hai nguồn của SPEC §5. Nguồn thứ hai lấy theo `emailsOf` (T7), bằng chỉ mục `(email, usage_date)`; không quét bảng con cho từng seat.
- [ ] Giữ nhân viên trong kết quả khi `appeared || otherAccountDates.length > 0`. `appeared` không đổi nghĩa.
- [ ] MUT-2, MUT-3, MUT-11.
- [ ] Commit `feat(usage): count only company or unknown accounts as use`.

### T10. Số ngày trên đề nghị

**Tệp:** sửa `O/ghost-seat/ghost-seat.{types,repo,service}.ts` (`reassess` nhận thêm trường), `O/usage-rules/usage-evidence-snapshot.policy.ts` (có spec), `O/usage-rules/usage-rules-seat.service.ts`; tạo `TI/optimization/ghost-seat-other-account.integration-spec.ts`. **Không** sửa `ghost-seat-evidence.json.ts`.

**Giao:** `GhostSeatUsageColumns.otherAccountDays: number | null` (cột `other_account_days`); `GhostSeatPatch.otherAccountDays?: number`; `SnapshotInput.otherAccountDays: number`, chỉ để `labelsOf` thêm nhãn `OTHER_ACCOUNT`.

- [ ] Test đỏ: VD-2a, 2b, 2c, 2d, 18, phần `otherAccountDays` của VD-5k, phần _không tạo đề nghị_ của VD-5f, và VD-14h (IT ánh xạ rồi quét tuần).
- [ ] `create` và `keepExisting` (`MONITOR` nâng bậc) ghi `finding.person.otherAccountDates.length`, kể cả 0, cạnh `inactiveDays`. Test riêng: `MONITOR` lên `REVIEW` khi số ngày đổi từ 2 thành 5, kiểm cả cột và nhãn.
- [ ] MUT-1; MUT-8 vế 4.
- [ ] Commit `feat(optimization): record use with outside accounts on the recommendation`.

### T11. Trưởng phòng và IT thấy số ngày

**Tệp:** sửa `O/decision/decision-queue.service.ts`, spec ở `O/board/board.policy.spec.ts`, `O/board/board.mapper.ts` (chi tiết của IT), mô tả `evidence`, `usageLabels` ở `O/board/board.dto.ts` và `O/decision/decision.dto.ts`; tạo `TH/optimization/ghost-seat-other-account.http-spec.ts`; `openapi.json`.

- [ ] Test đỏ: VD-13, VD-18b, ở **cả** chi tiết và hàng đợi. So đúng tập khóa của `evidence` và của từng phần tử `sources[]`.
- [ ] Với `G3`/`G4`, chi tiết (`board.mapper.ts`, cho IT và trưởng phòng) và hàng đợi (`decision-queue.service.ts`) đặt `otherAccountDays: record.usage?.otherAccountDays ?? null` vào `evidence` trả ra. `headEvidenceOf` giữ nguyên danh sách khóa đang có. Test cho cả IT và trưởng phòng, đề nghị cũ và mới.
- [ ] Kiểm sớm cảnh demo: chạy VD-2b rồi đọc bằng vai trưởng phòng, không đợi T14.
- [ ] MUT-8 vế 1.
- [ ] Commit `feat(optimization): show outside account days to the head`.

> **Điểm dừng 3** (sau T6 → T11): như điểm dừng 2, thêm `TI/optimization/ghost-seat-*`. Test G3/G4 cũ phải xanh mà **không** sửa kỳ vọng nào: ngày không có dữ liệu tài khoản cho kết quả y như trước.

### T12. Xét lại ngay theo cặp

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

> **Điểm dừng 4** (sau T12): toàn bộ `TI/usage`, `TI/optimization`, `TI/devices`; push; `ci.yml` trên GitHub xanh. Còn T13 là mã sản phẩm.

### T13. Xóa khi nghỉ việc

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

> **Điểm dừng 5** (sau T13): chạy lại `TI/usage/collector-retention`, unit của `organization`, `devices`; `pnpm arch:check`.

### T14. Dữ liệu mẫu và cảnh demo

**Tệp:** `src/cli/seed/fixture/shared-demo-v5/devices.ts`, `demo-fixture.types.ts`, `src/cli/seed/seed-steps.ts`, `src/cli/seed/steps/{devices,collector,usage,baseline}.steps.ts`, `steps/vendor-files.ts`, `collector-history.policy.ts`, và spec của chúng.

- [ ] Thông báo mẫu bật cờ và **sửa câu** _email không gửi lên hệ thống_ cho đúng sự thật. `notice()` hiện báo xung đột khi khác fixture: nhận ra **đúng** bản fixture cũ thì phát hành phiên bản mới; thông báo tùy chỉnh thì vẫn báo xung đột.
- [ ] `DEVICE_INITIAL_STEPS` (thông báo, danh sách cho phép, hồ sơ đầu) đã chạy trước, giữ nguyên. Tách cho **riêng** máy `SV-LT-009`, đặt trước `USAGE_STEPS`: đăng ký → xác nhận (lùi mốc thu như các máy cũ) → nạp lịch sử. Dùng lại hàm có sẵn với danh sách máy đã lọc. **Không** dời cả nhóm thiết bị: sẽ đổi kết quả của máy khác.
- [ ] `rules.first-run` (`usage.steps.ts`) thêm bước nạp đó vào `needs`; test thứ tự thật sau `forFixture`, vì hàm này tự bỏ phụ thuộc không tồn tại. Các bước chung phía sau bỏ qua máy đã xong.
- [ ] Codex của máy này: năm ngày thứ Hai–thứ Sáu gần nhất trước ngày seed (tính một lần từ `ctx.today`) có lượt, toàn bộ của một email cá nhân giả trên tên miền riêng dạng `*.example`, khác `saoviet.example`, không có trong báo cáo hãng.
- [ ] Dựng DB mới trên `LOCAL_TEST` (`pnpm seed:local`), không đụng DB dùng chung, đọc đề nghị của `NV-FIN1`: `G4`, `REVIEW`, 75 ngày, `otherAccountDays` = 5. Khác ⟹ ghi GAP kèm số thật, không sửa cho khớp.
- [ ] Nợ số 97, SPEC §10: `lineOf` ở `baseline.steps.ts` ghi email fixture làm tài khoản seat, không dùng `emailOf`. `vendor-files.ts`: người có seat ở ứng dụng đó giữ email fixture, người không có seat dùng `emailOf`. Test: đặt lần lượt từng biến `SEED_DEMO_*_EMAIL` bằng một Gmail giả rồi so với khi không đặt: không bước nào xung đột, không thêm danh tính `OPEN`, đề nghị của `NV-FIN1` giống nhau.
- [ ] Số đếm trong `seed-rerun` giữ nguyên. Lệch ⟹ GAP.
- [ ] Commit `feat(seed): demo a seat kept alive by a personal account`.

### T15. Tài liệu trong repo

- [ ] README của `usage`, `devices`, `licensing`, `optimization`; thứ tự khóa của SPEC §4 vào `docs/rules/database-business.md`; `pnpm arch:docs:check`.
- [ ] Commit `docs(usage): describe account usage and lock order`.
- [ ] Phần `Docs` (`QĐ` mới sửa `QĐ-101c`) do điều phối làm, ngoài việc của Neon. Mã làn B chỉ merge khi Owner xác nhận `QĐ` đó đã ở `Docs` `main`; điều phối ghi mã `QĐ` và commit vào mô tả PR.

> **Điểm dừng 6:** `ci.yml` rồi `nightly.yml` đúng SHA mã cuối 40 ký tự; chạy lại đủ MUT-1 → MUT-15; viết `PROGRESS-5B-B.md`.

## 4. Rủi ro SPEC không nêu thành VD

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
| Không kịp trước 31/12 | T1 → T14 đều cần cho demo. Trễ thì báo ở điểm dừng 3, không tự cắt VD |
| Lượt quét tuần chậm vì thêm câu đọc cho từng seat | T9 đo số câu SQL mỗi seat trước và sau, ghi vào PROGRESS |
| Hai làn hiểu khác hợp đồng | Phần Tool viết theo `openapi.json` cuối của làn B, và chạy thử với BE cục bộ ở task U9 |

## 5. Lệnh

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
