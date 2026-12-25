# PLAN Đợt 5B — làn B (BE) — bản 2.0 — 25/12/2026

> **Cho coder (Bảo và AI của Bảo):** thực hiện từng task theo thứ tự, dùng skill `executing-plans` và `test-driven-development`. Mỗi bước có ô `- [ ]` để đánh dấu. Tới mục **Điểm dừng** thì chạy đủ lệnh ở đó rồi mới đi tiếp.

**Mục tiêu:** ngày dùng AI bằng tài khoản ngoài công ty không giữ seat công ty nữa, và IT thấy được từng tài khoản.

**Cách làm:** lô `POST /ai-usage-batches` mang thêm phần chia theo tài khoản, lưu ở bảng con của `ai_usage_days`. Nhóm của mỗi tài khoản tính **lúc đọc** bằng một hàm thuần dùng chung cho GET, bằng chứng thu hồi (MF-5) và sự kiện xét lại.

**Công nghệ:** NestJS 11, Prisma, PostgreSQL 17, Zod, Jest. Không thêm thư viện.

**SPEC:** [SPEC-5B.md](SPEC-5B.md) 0.7. PLAN nói làm ở đâu, SPEC nói đúng là gì; khác nhau thì theo SPEC. Mã đối chiếu: `origin/dev` `369d98dcb`.

`U/` = `src/modules/usage/`, `O/` = `src/modules/optimization/`, `L/` = `src/modules/licensing/`, `D/` = `src/modules/devices/`, `TI/` = `test/integration/`, `TH/` = `test/http/`.

## 1. Ràng buộc chung

- Tối đa 25 tệp mỗi thư mục. `O/usage-rules/`, `L/assignment/`, `L/public/` **đã đúng 25**: chỉ sửa, không thêm tệp.
- Tối đa 500 dòng mã mỗi tệp, 60 dòng mỗi hàm. Gần trần: `ghost-seat.repo.ts` (453 dòng), `usage-rules-seat.service.ts` (447 dòng).
- Test: unit tối đa 400 dòng, integration và HTTP tối đa 800 dòng. Ca của 5B đặt tệp mới.
- Email chỉ được có mặt ở request nhận lô, bảng con và hai GET số liệu. Không ở log, audit, bằng chứng đề nghị, thông báo lỗi.
- Trần 20 tài khoản cho mỗi cặp (ngày, công cụ). `email` tối đa 254 ký tự. `ref` là 64 ký tự `0-9a-f`.
- Mã lỗi mới duy nhất: 403 `DEVICE.ACCOUNT_IDENTITY_NOT_ACKNOWLEDGED`. Không enum mới, không trigger mới, không migration thứ hai.
- Task nào đổi hợp đồng API thì chạy `pnpm openapi:export` và commit `openapi.json` **trong chính task đó**.

## 2. Phụ thuộc

```text
T1 schema ─┬─ T2 thông báo ── T3 phiên + ngữ cảnh ── T4 DTO + 403 ── T5 gộp + lưu ─┐
           └─ T6 licensing ── T7 xếp nhóm ── T8 hai GET ◄──────────────────────────┤
                                   └── T9 bằng chứng ◄─────────────────────────────┘
                                          └── T10 ảnh chụp ── T11 trưởng phòng
                                          └── T12 sự kiện theo cặp
                                                 T13 dữ liệu mẫu ── T14 tài liệu
```

Rủi ro nằm ở T3, T5, T9, T12. Làm đúng thứ tự số; T6, T7 có thể làm song song với T2 → T5 nếu có hai người.

## 3. Task

### T1. Schema

**Tệp:** tạo `prisma/migrations/<mốc giờ>_usage_account_days/migration.sql`; sửa `prisma/models/devices.prisma`, `prisma/models/usage.prisma`.

**Giao cho task sau:** cột `monitoring_notice_versions.includes_account_identity`, cột `ai_usage_days.attributed_responses`, model `AiUsageAccountDay` (bảng `ai_usage_account_days`).

- [ ] Đọc skill `create-migration`. Mốc giờ lớn hơn `20261231010900`.
- [ ] `includes_account_identity BOOLEAN NOT NULL DEFAULT false`. Bảng thông báo chỉ cho thêm dòng: để `DEFAULT` lo dòng cũ, không `UPDATE`.
- [ ] `attributed_responses INTEGER NOT NULL DEFAULT 0`, CHECK `attributed_responses BETWEEN 0 AND responses`. **Giữ `DEFAULT` trong DB:** BE bản cũ cần nó khi deploy quay lui.
- [ ] Bảng con đúng SPEC §4: khóa chính bốn cột, khóa ngoại ba cột `ON DELETE CASCADE`, ba CHECK, chỉ mục `(email, usage_date)`.
- [ ] Kiểm: `pnpm prisma:validate && pnpm prisma:generate && pnpm typecheck`; `prisma migrate diff` giữa thư mục migration và schema ra rỗng.
- [ ] Commit `feat(usage): add account usage schema`.

### T2. Cờ trong thông báo

**Tệp:** sửa `D/notice/notice.{dto,policy,repo,service,mapper}.ts`, `notice.policy.spec.ts`; tạo `TH/devices/notice-account-identity.http-spec.ts`; `openapi.json`.

**Giao:** `NoticeRecord.includesAccountIdentity: boolean`; hàm `needsReacknowledgement(current: NoticeCollectionFlags | null, next: NoticeCollectionFlags): boolean` với `NoticeCollectionFlags = { includesToolStatus: boolean; includesAccountIdentity: boolean }`, thay `addsToolStatusWithoutReacknowledgement`.

- [ ] Test đỏ ở `notice.policy.spec.ts`: `null → bất kỳ` ra `false`; từng cờ tắt → bật ra `true`; cờ này bật → bật mà cờ kia tắt → bật ra `true`; bật → tắt ra `false`.
- [ ] Test đỏ HTTP: VD-11, VD-11d (phần thông báo), VD-11f.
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

- [ ] Test đỏ: VD-11b (điểm dừng sau câu SQL đầu của phiên), VD-11d (phần phiên). VD-11c, VD-11e viết ở T4 vì cần mã 403.
- [ ] Sửa, rồi xanh. Test cũ của phiên thêm trường mới vào kỳ vọng.
- [ ] Commit `feat(devices): expose account identity consent to the collector session`.

> **Điểm dừng 1** (sau T1 → T3): `pnpm typecheck`, `pnpm lint`, `pnpm arch:check`, `pnpm rules:check`, `pnpm test:gates`, unit của các tệp đã sửa, `TI/usage/usage-account-consent`. Tất cả xanh mới làm T4.

### T4. Thân request và 403

**Tệp:** sửa `U/ai-usage/{ai-usage.dto,ai-usage.controller,ai-usage-batch.service}.ts`, `U/intake-gate/{intake-gate.errors,intake-gate.http-errors}.ts`, `test/support/openapi-example-route-codes-devices.ts`; tạo `TH/usage/usage-accounts.http-spec.ts`; `openapi.json`.

**Giao:** `UsageAccountInput = { ref: string; email: string | null; responses: number; totalTokens: number }`; `UsageToolInput.accounts?: readonly UsageAccountInput[]`; lớp `DeviceAccountIdentityNotAcknowledgedError`.

- [ ] Test đỏ HTTP: từng dòng của VD-9, đọc DB trước và sau để chứng minh không ghi. Test đỏ integration: VD-10, VD-11c, VD-11e.
- [ ] DTO: `strictObject`, `email` bắt buộc có mặt, bốn luật chéo ở `refine`: `ref` không trùng, tổng lượt, tổng token, `NOT_OBSERVABLE` thì rỗng.
- [ ] Trong `process()`: sau kiểm mốc 409, có trường `accounts` ở bất kỳ mục nào (kể cả `[]`) mà `!context.accountIdentityAcknowledged` thì ném lỗi mới để rollback. **Không** thêm giá trị vào `GateReason`: nhánh mặc định của `gateErrorOf` trả nhầm mã khác.
- [ ] Thông báo lỗi 422 không nhắc lại giá trị `email`. Thêm khẳng định này vào test VD-9.
- [ ] Commit `feat(usage): accept account breakdown in usage batches`.

### T5. Phép gộp và lưu

**Tệp:** sửa `U/ai-usage/{ai-usage-day.policy,ai-usage.repo,ai-usage-batch.service}.ts` và spec của chúng, `U/usage.module.ts`; tạo `U/ai-usage/ai-usage-account.repo.ts`, `TI/usage/usage-account-intake.integration-spec.ts`; thêm VD-15 vào `TI/usage/collector-retention.integration-spec.ts`.

**Giao:** `AcceptedUsageRow` thêm `accounts: readonly UsageAccountInput[]` và `attributedResponses: number`; `AiUsageAccountRepo.upsert(tx, registrationId, rows): Promise<Set<string>>` trả khóa `tool|date` có đổi; `AiUsageRepo.upsertDays` giữ chữ ký cũ.

- [ ] Test đỏ: VD-7, 7b, 7c, 8, 8b, 8c, 8d, 8e, 8f, 8g, 8h, 17, 17b, kiểm số trong DB. VD-8h chép nguyên câu `INSERT … ON CONFLICT` của `origin/dev` trước 5B để đóng vai BE bản cũ.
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

**Tệp:** tạo `U/account-usage/account-group.policy.ts` và spec cạnh nó.

**Giao:**

```ts
export type AccountGroup = 'OWN' | 'COLLEAGUE' | 'OTHER' | 'UNKNOWN';
export interface AccountGroupInput {
  /** Normalized; null when unknown or conflicted. */
  email: string | null;
  date: BusinessDate;
  holderEmployeeId: string;
  /** Normalized; null when the person has none. */
  holderWorkEmail: string | null;
  /** Owners of this application only. */
  owners: readonly AccountOwner[];
}
export function accountGroupOf(input: AccountGroupInput): { group: AccountGroup; creditedEmployeeIds: readonly string[] };
```

- [ ] Test đỏ, bảng ca phủ đủ **sáu dòng** của SPEC §1 khoản 2 và phần nhóm của VD-5 → 6d. Thêm ba ca ở mục Rủi ro (§4).
- [ ] Viết hàm. `U/account-usage/` là capability thấp nhất: `ai-usage` và `usage-evidence` gọi vào, nó không gọi ngược (cổng R6 cấm vòng).
- [ ] MUT-4, MUT-12 chạy ngay ở spec này.
- [ ] Commit `feat(usage): classify account usage by ownership`.

### T8. Hai GET số liệu máy

**Tệp:** sửa `U/ai-usage/{ai-usage-query.service,ai-usage.repo,ai-usage.dto}.ts`, `U/usage.module.ts`; mô tả OpenAPI của ba đường tổng quan (`D25-15`); thêm ca vào `TH/usage/usage-accounts.http-spec.ts`; `openapi.json`.

**Dùng:** `listAccountOwners` (T6), `accountGroupOf` (T7), `DevicesApi.registrationHolders`, `OrganizationReadApi.getEmployees`.

- [ ] Test đỏ: VD-1, VD-12, phần GET của VD-8b, 8g. VD-12 so **đúng tập khóa** của từng GET, không dò ký tự `@`.
- [ ] Dòng tài khoản lấy bằng câu thứ hai theo khóa của trang, trong giao dịch `RepeatableRead` đang có. Không `JOIN` làm nhân dòng hay sai tổng số trang.
- [ ] Commit `feat(usage): show account usage to the device owner and IT`.

### T9. Bằng chứng ngày dùng

**Tệp:** sửa `U/usage-evidence/usage-evidence.{service,repo}.ts` và spec, `U/public/usage-evidence.types.ts`, `O/usage-rules/usage-assessment.policy.ts`; tạo `TI/usage/usage-account-evidence.integration-spec.ts`.

**Giao:** `EmployeeEvidence.otherAccountDates: BusinessDate[]` (bắt buộc; nguồn hãng trả `[]`); `PersonEvidence.otherAccountDates: BusinessDate[]`, đã lọc từ `usableOn` trong `chainEvidenceOf`, đã trừ ngày có dùng của mọi nguồn.

- [ ] Test đỏ: VD-3, 4, 16, 16b, 16c và phần **ngày dùng** của VD-1, 5 → 5e, 6 → 6e, 7b, 8b, 8c, 8f, 8h. Mỗi ca hỏi riêng từng người rồi hỏi cả nhóm, hai lần phải bằng nhau.
- [ ] `collector()` đọc hai nguồn của SPEC §5. Nguồn thứ hai lấy theo email mà nhân viên là chủ, bằng chỉ mục `(email, usage_date)`; không quét bảng con cho từng seat.
- [ ] Giữ nhân viên trong kết quả khi `appeared || otherAccountDates.length > 0`. `appeared` không đổi nghĩa.
- [ ] MUT-1, MUT-2, MUT-3, MUT-11.
- [ ] Commit `feat(usage): count only company or unknown accounts as use`.

### T10. Bằng chứng của đề nghị

**Tệp:** sửa `O/ghost-seat/ghost-seat-evidence.json.ts`, `O/usage-rules/usage-evidence-snapshot.policy.ts` (cả hai có spec), `O/usage-rules/usage-rules-seat.service.ts`; tạo `TI/optimization/ghost-seat-other-account.integration-spec.ts`.

**Giao:** `GhostSeatUsageEvidence.otherAccountDays?: number`; `SnapshotInput.otherAccountDays: number`; nhãn `OTHER_ACCOUNT`.

- [ ] Test đỏ: VD-2a, 2b, 2c, 2d, 18.
- [ ] `evidenceOf` truyền `finding.person.otherAccountDates.length`. `snapshotOf` không tự lọc. Luôn ghi, kể cả 0.
- [ ] Commit `feat(optimization): record use with outside accounts in the evidence`.

### T11. Trưởng phòng và IT thấy số ngày

**Tệp:** sửa `O/ghost-seat/ghost-seat-state.policy.ts` (`headEvidenceOf`), mô tả `evidence` ở `O/board/board.dto.ts` và `O/decision/decision.dto.ts`; tạo `TH/optimization/ghost-seat-other-account.http-spec.ts`; `openapi.json`.

- [ ] Test đỏ: VD-13, VD-18b, ở **cả** chi tiết và hàng đợi. So đúng tập khóa của `evidence` và của từng phần tử `sources[]`.
- [ ] `headEvidenceOf` trả `otherAccountDays: evidence.otherAccountDays ?? null`. IT cũng thấy `null` với bản ghi cũ.
- [ ] MUT-8.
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

- [ ] Test đỏ: VD-14, 14b, 14c, 14d, 14e. VD-14c, 14d dùng lại cách điều phối hai giao dịch của `ghost-seat-collector-races` và `waitForLockWaiters`.
- [ ] Batch: với các ngày có đổi và có lượt dương, đọc dữ liệu **sau gộp**, gọi `accountGroupOf`, gom cặp gồm người giữ máy và mọi người được tính. Phát một lần sau `recordAccepted`; không có cặp thì không phát.
- [ ] Listener khóa đúng các cặp, ngoài savepoint. Không đổi thứ tự khóa của lượt quét tuần.
- [ ] MUT-9, MUT-10.
- [ ] Commit `feat(optimization): recheck recommendations for the account owner`.

> **Điểm dừng 4** (sau T12): toàn bộ `TI/usage`, `TI/optimization`, `TI/devices`; push; `ci.yml` trên GitHub xanh. Từ đây mã sản phẩm coi như xong.

### T13. Dữ liệu mẫu và cảnh demo

**Tệp:** `src/cli/seed/fixture/shared-demo-v5/devices.ts`, `demo-fixture.types.ts`, `src/cli/seed/seed-steps.ts`, `src/cli/seed/steps/{devices,collector}.steps.ts`, `collector-history.policy.ts`, và spec của chúng.

- [ ] Thông báo mẫu bật cờ và **sửa câu** _email không gửi lên hệ thống_ cho đúng sự thật.
- [ ] Tách cho **riêng** máy `SV-LT-009` cả chuỗi, đặt trước `USAGE_STEPS`: thông báo và danh sách cho phép → đăng ký → xác nhận (lùi mốc thu như các máy cũ) → nạp lịch sử. Dùng lại hàm có sẵn với danh sách máy đã lọc. **Không** dời cả nhóm thiết bị: sẽ đổi kết quả của máy khác.
- [ ] `rules.first-run` thêm bước nạp đó vào `needs`. Các bước chung phía sau bỏ qua máy đã xong.
- [ ] Codex của máy này: năm ngày làm việc gần nhất có lượt, toàn bộ của một Gmail giả.
- [ ] Dựng DB mới (`pnpm seed:local`), đọc đề nghị của `NV-FIN1`: `G4`, `REVIEW`, 75 ngày, `otherAccountDays` = 5. Khác ⟹ ghi GAP kèm số thật, không sửa cho khớp.
- [ ] Số đếm trong `seed-rerun` giữ nguyên. Lệch ⟹ GAP.
- [ ] Commit `feat(seed): demo a seat kept alive by a personal account`.

### T14. Tài liệu trong repo

- [ ] README của `usage`, `devices`, `licensing`, `optimization`; thứ tự khóa của SPEC §4 vào `docs/rules/database-business.md`; `pnpm arch:docs:check`.
- [ ] Commit `docs(usage): describe account usage and lock order`.

> **Điểm dừng 5:** `ci.yml` rồi `nightly.yml` đúng SHA mã cuối 40 ký tự; chạy lại đủ MUT-1 → MUT-13; viết `PROGRESS-5B-B.md`.

## 4. Rủi ro SPEC không nêu thành VD

Năm ca dễ hỏng ngoài đời. Mỗi ca có test ở task ghi kèm.

| Ca | Phải ra | Task |
| --- | --- | --- |
| Nhân viên **không có email công việc** (`null`) dùng `x@gmail.com` | `OTHER`; không được khớp `null` với `null` | T7 |
| Lan có tài khoản được cấp ở **ứng dụng khác** (Claude), dùng email đó ở Codex | xét theo ứng dụng của dòng số liệu: không là chủ ở ChatGPT | T7 |
| Lan có **hai** quyền ở cùng ứng dụng với hai email khác nhau, dùng cả hai trong ngày | cả hai `OWN`, một ngày dùng | T7, T9 |
| Trang GET có ngày 20 tài khoản nằm giữa các ngày không có tài khoản | số dòng, thứ tự, tổng số trang không đổi | T8 |
| Email mâu thuẫn ở máy Lan, trong đó có email của Minh | `UNKNOWN`, tính cho Lan, **không** tính cho Minh, không phát cặp của Minh | T9, T12 |

| Rủi ro thực hiện | Cách giảm |
| --- | --- |
| Không kịp trước 31/12 | T1 → T12 là phần bắt buộc. Trễ thì báo ở điểm dừng 3, không tự cắt VD |
| Lượt quét tuần chậm vì thêm câu đọc cho từng seat | T9 đo số câu SQL mỗi seat trước và sau, ghi vào PROGRESS |
| Hai làn hiểu khác hợp đồng | Neon dùng `openapi.json` của T4 để viết phần Tool |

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

Không chạy `pnpm check` hay trọn bộ integration trên máy; trọn bộ chạy trên GitHub CI.
