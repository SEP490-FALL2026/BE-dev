# PLAN Đợt 5B — làn B (BE) — bản 1.2 — 25/12/2026

> Luật nằm ở [SPEC-5B.md](SPEC-5B.md) 0.6; PLAN chỉ nói làm ở đâu, theo thứ tự nào. Khác nhau thì theo SPEC. Mã đối chiếu: `origin/dev` `4b4ccdc12`. Làn T có PLAN riêng, viết sau khi T3 của 5A xong.

`U/` = `src/modules/usage/`, `O/` = `src/modules/optimization/`, `L/` = `src/modules/licensing/`, `D/` = `src/modules/devices/`, `TI/` = `test/integration/`.

## 1. Giới hạn cấu trúc phải để ý

| Chỗ | Hiện có | Trần | Hệ quả |
| --- | --- | --- | --- |
| `O/usage-rules/` | 25 tệp, hai thư mục con | 25 tệp | Không thêm tệp ở đây; mã mới của phần này đặt trong `O/usage-rules/collector/` |
| `L/assignment/`, `L/public/` | mỗi thư mục đúng 25 tệp | 25 tệp | Chỉ sửa tệp có sẵn, không thêm tệp |
| `O/ghost-seat/ghost-seat.repo.ts` | 453 dòng | 500 dòng mã | Đổi câu lọc theo cặp, không thêm hàm dài |
| `O/usage-rules/usage-rules-seat.service.ts` | 447 dòng | 500 dòng mã | B4 sửa ít: đây là nơi có `usableOn` và gọi `snapshotOf`. Phép đếm đặt ở `usage-assessment.policy.ts` |
| Hàm | — | 60 dòng, `complexity` theo ESLint | Tách hàm, không tắt luật |
| Test | — | unit 400 dòng, integration và HTTP 800 dòng | Ca mới của 5B đặt tệp mới |

## 2. Task

Mỗi task một commit, test đỏ trước. Làm đúng thứ tự: task sau dùng kết quả task trước.

| Task | Việc | Tệp chính | VD | MUT |
| --- | --- | --- | --- | --- |
| **B1** Schema, thông báo và phiên | Trọn migration và **cả hai** model Prisma; cờ `includesAccountIdentity`; luật tắt → bật; `accountIdentityAcknowledged` ở phiên và ở ngữ cảnh nhận lô | migration; `prisma/models/devices.prisma`, `usage.prisma`; `D/notice/*`; `D/credential/credential.repo.ts`, `D/credential/session/*`; `D/public/devices.types.ts` | 11, 11b, 11d, 11f | 7 vế 3 |
| **B2** Nhận và lưu | DTO `accounts`; 403 mã mới; phép gộp; `ACCEPTED` | `U/ai-usage/*`; `U/intake-gate/*` | 7, 7b, 7c, 8, 8b, 8c, 8d, 8e, 8f, 8g, 8h (số trong DB), 9, 10, 11c, 11e, 15, 17, 17b | 5, 6, 7 vế 1 và 2, 13 |
| **B3** Xếp nhóm và hai GET | Hàm đọc của `licensing`; hàm xếp nhóm; GET | `L/public/licensing-usage.{api,types}.ts`, `L/assignment/usage-facts.repo.ts`; `U/account-usage/` (mới); `U/ai-usage/ai-usage-query.service.ts` | 1, 12; phần **nhóm** của 5, 5b, 5c, 5d, 5e, 6, 6b, 6c, 6d; phần **GET** của 8b, 8g | 4, 8 vế 2 và 3, 12 |
| **B4** Bằng chứng MF-5 | Ngày dùng theo nhóm; `otherAccountDates`; `otherAccountDays`, nhãn, câu cho trưởng phòng | `U/usage-evidence/*`, `U/public/usage-evidence.types.ts`; `O/usage-rules/usage-assessment.policy.ts`, `usage-evidence-snapshot.policy.ts`, `usage-rules-seat.service.ts`; `O/ghost-seat/ghost-seat-evidence.json.ts`, `ghost-seat-state.policy.ts`; DTO của `O/board`, `O/decision` | 2a, 2b, 2c, 2d, 3, 4, 13, 16, 16b, 16c, 18, 18b; phần **ngày dùng** của 1, 5 → 5e, 6 → 6e, 7b, 8b, 8c, 8f, 8h | 1, 2, 3, 8 vế 1, 11 |
| **B5** Xét lại ngay | Sự kiện theo cặp; listener; `negateForPeople` theo cặp | `U/public/usage.extension-points.ts`, `U/ai-usage/ai-usage-batch.service.ts`; `O/usage-rules/collector/*`, `O/usage-rules/usage-negation.service.ts`; `O/ghost-seat/ghost-seat.repo.ts` | 14, 14b, 14c, 14d, 14e | 9, 10 |
| **B6** Dữ liệu mẫu và tài liệu | Thông báo mới, cảnh `NV-FIN1`, OpenAPI, README, quy tắc khóa | `src/cli/seed/**`; `openapi.json` (sinh lại); README `usage`, `devices`, `licensing`, `optimization`; `docs/rules/database-business.md` | cảnh demo SPEC §10 | — |

VD chia cho hai task thì mỗi task viết phần khẳng định của mình, tên test cùng mã VD.

## 3. Chốt cho từng task

### Migration (một tệp, commit trọn ở B1)

- Tên theo mẫu có sẵn, số **lớn hơn** `20261231010900`. Dùng skill `create-migration`.
- `monitoring_notice_versions.includes_account_identity BOOLEAN NOT NULL DEFAULT false`. Bảng chỉ cho thêm dòng: `DEFAULT` lo dòng cũ, không `UPDATE`.
- `ai_usage_days.attributed_responses INTEGER NOT NULL DEFAULT 0`, CHECK `BETWEEN 0 AND responses`. Không điền dòng cũ. **Giữ `DEFAULT` trong DB**: BE bản cũ cần nó khi deploy quay lui.
- `ai_usage_account_days` theo SPEC §4. Khóa ngoại trỏ vào chỉ mục duy nhất đã có `(registration_id, tool, usage_date)`. Không trigger, không enum mới.

### B1

- **`GET /device-session`:** trạng thái và cờ trong **một** câu SQL. Thêm câu con đọc phiên bản thông báo mới nhất vào `intakeFacts`, không gọi `noticeIncludesToolStatus` kiểu hai câu.
- **Nhận lô thì ngược lại: đọc cờ bằng câu riêng, SAU `lockIntakeFacts`.** Không nhét câu con vào câu `FOR SHARE`: khi câu đó phải chờ khóa, Postgres chỉ đọc lại dòng bị khóa, phần còn lại vẫn theo ảnh chụp lúc bắt đầu câu, nên cờ có thể là giá trị cũ. Điều phối đã thử trên Postgres 17: gộp một câu trả `true`, câu riêng sau khóa trả `false`. VD-11e bắt đúng lỗi này. Đọc chung hai cờ trong một câu, đổi `noticeIncludesToolStatus` thành hàm trả cả hai.
- DTO phát hành: `includesAccountIdentity` tùy chọn, vắng là `false`.
- Gộp luật tắt → bật của hai cờ trong `notice.policy.ts` thành một hàm, giữ mã lỗi cũ. Audit `MONITORING_NOTICE.PUBLISHED` thêm cờ mới.

### B2

- DTO: `accounts` là trường **tùy chọn**, `strictObject`, `email` bắt buộc có mặt. Kiểm chéo (tổng, trùng `ref`, `NOT_OBSERVABLE`) đặt ở `refine` cạnh các luật đang có.
- `gateErrorOf` có nhánh mặc định là lỗi trạng thái công cụ: **không** thêm mã mới vào `GateReason`. Lỗi mới `DeviceAccountIdentityNotAcknowledgedError` ném trong giao dịch, sau bước kiểm mốc 409, để rollback như 409.
- Phần tài khoản đi cùng dòng được nhận: thêm vào `AcceptedUsageRow` trong `evaluateDays`, không đọc lại `input.days`.
- `upsertDays`: thứ tự câu là gộp ngày (có sẵn, thêm cột) → câu riêng tăng phần chưa gắn → tăng `generated_at` (có sẵn). Trả hợp của các khóa có đổi. Trong `DO UPDATE SET`, tên bảng ở vế phải là giá trị **trước** khi sửa, nên công thức ở SPEC §4 dùng được ngay (đã thử trên Postgres 17: VD-8b, 8e, 8g, 8h và 8000 bộ ba lần gửi). VD-8h chép nguyên câu `INSERT … ON CONFLICT` của `origin/dev` trước 5B làm "BE bản cũ".
- Bảng tài khoản: repo riêng `U/ai-usage/ai-usage-account.repo.ts`, một câu `INSERT … ON CONFLICT` cho cả lô, `RETURNING` khi dòng đổi thật.

### B3

- `LicensingUsageApi.listAccountOwners(filter, tx?)`, `filter` = `{ applicationIds, from, to }` cùng **một** trong hai: `normalizedIdentifiers` hoặc `employeeIds`. Trả `{ applicationId, normalizedIdentifier, employeeId, from, until, isMachineAccount }`. Truy vấn thêm vào `usage-facts.repo.ts` (159 dòng).
- Hàm thuần `accountGroupOf(...)` trả `{ group, creditedEmployeeIds }` ở `U/account-usage/account-group.policy.ts`, có spec riêng phủ đủ sáu dòng của bảng SPEC §1 khoản 2. GET, bằng chứng và sự kiện đều gọi hàm này; không viết lại luật bằng SQL. `U/account-usage/` là capability thấp nhất: `ai-usage` và `usage-evidence` gọi vào nó, nó không gọi ngược (cổng R6 cấm vòng).
- GET: đọc dòng ngày, tổng số trang và dòng tài khoản trong **cùng** giao dịch `RepeatableRead` đang có. Lấy dòng tài khoản bằng câu thứ hai theo khóa của trang, không `JOIN` làm nhân dòng.

### B4

- `collectorDays` trả thêm số chưa gắn và dòng tài khoản. Nguồn thứ hai (máy khác) lấy theo email mà nhân viên là chủ, dùng chỉ mục `(email, usage_date)`; không quét bảng cho từng seat.
- `EmployeeEvidence.otherAccountDates: BusinessDate[]` là trường bắt buộc: nguồn hãng trả mảng rỗng. Trình biên dịch sẽ chỉ ra mọi chỗ dựng kiểu này.
- `otherAccountDays` trong `ghost-seat-evidence.json.ts`: tùy chọn khi đọc, luôn có khi ghi. `usage-rules-seat.service.ts` tính số ngày đã lọc theo `usableOn` rồi truyền vào `snapshotOf`; `snapshotOf` không tự lọc.

### B5

- `CollectorUsageAcceptedEvent = { pairs: readonly { applicationId: string; employeeId: string }[] }`. Phát sau `recordAccepted`, một lần mỗi lô, rỗng thì không phát.
- Khóa `usage-evidence` lấy ngoài savepoint như hiện nay. Không đổi thứ tự khóa của lượt quét tuần.

### B6

- Cảnh `NV-FIN1`: năm ngày Codex bằng Gmail mẫu phải được nhận **trước** `rules.first-run`. Hiện `DEVICE_STEPS`, `COLLECTOR_STEPS` đứng sau `USAGE_STEPS`, và `collectOne` từ chối máy chưa `ACTIVE`. Vì vậy tách cho **riêng** máy `SV-LT-009` cả chuỗi, đặt trước `USAGE_STEPS`: thông báo và danh sách cho phép → đăng ký → xác nhận (lùi mốc thu như các máy cũ) → nạp lịch sử. Dùng lại hàm có sẵn với danh sách máy đã lọc.
- `rules.first-run` thêm bước nạp đó vào `needs`: bước nạp không xong thì luật không chạy. Các bước chung phía sau bỏ qua máy đã xong. **Không** dời cả nhóm thiết bị lên trước, vì sẽ đổi kết quả của các máy khác.
- Gmail mẫu dùng địa chỉ giả, không phải hộp thư thật.
- Số đếm trong `seed-rerun` giữ nguyên. Lệch ⟹ ghi GAP kèm lý do, không tự sửa kỳ vọng.
- Sau khi dựng: chụp `evidence` của đề nghị `NV-FIN1` vào PROGRESS. Mong đợi `G4`, `REVIEW`, 75 ngày, `otherAccountDays` = 5.

## 4. Test

| Tệp mới | VD |
| --- | --- |
| `U/account-usage/account-group.policy.spec.ts` | 5 → 6e, phần xếp nhóm |
| `TI/usage/usage-account-intake.integration-spec.ts` | 7 → 11e, 11f, 17, 17b |
| `TI/usage/usage-account-evidence.integration-spec.ts` | 1, 3 → 6e, 16 → 16c |
| `TI/optimization/ghost-seat-other-account.integration-spec.ts` | 2a → 2d, 18 |
| `TI/optimization/ghost-seat-colleague.integration-spec.ts` | 14 → 14e, dùng lại cách điều phối hai giao dịch của `ghost-seat-collector-races` |
| `test/http/usage/usage-accounts.http-spec.ts` | 9, 11, 11f, 12 |
| `test/http/optimization/ghost-seat-other-account.http-spec.ts` | 13, 18b |

VD-15 thêm vào test có sẵn của `collector-retention`. Test cũ dựng `CollectorUsageAcceptedEvent`, `EmployeeEvidence`, thân thông báo thì sửa theo kiểu mới, không đổi kỳ vọng nghiệp vụ.

## 5. Lệnh kiểm

Máy: bộ nhanh của skill `be-quick-check` cho tệp đã đụng, cùng test mới trên Postgres 17. Trọn bộ chạy trên GitHub CI: `gh workflow run ci.yml --ref <nhánh>` sau commit cuối, xong thì `gh workflow run nightly.yml -f ref=<SHA 40 ký tự>`. Đột biến MUT-1 → MUT-13 chạy trên nhánh `mut/` hoặc Postgres cục bộ, chép nguyên văn dòng test đỏ.
