# OVERNIGHT-DECISIONS — budget-review-v2 (04/12/2026)

Quyết định coder/điều phối tự chọn khi chạy qua đêm, giữ theo SPEC 1.1. **Cần Owner** đánh dấu ở cột cuối.

## L1 — lõi OTP

| Mã     | Quyết định và lý do                                                                                                                           | Cách lùi                                            | Owner |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- | ----- |
| D-L1-1 | `verify` trả `verifiedEmail` đã che (audit SPEC §3.3/§3.4 đòi bản che; `budgets` không gọi được `maskEmail`)                                  | trả `challenge.sentTo`                              | —     |
| D-L1-2 | `issue` thêm advisory lock `confirmation:<nhân viên>:<mục đích>` để hạn 60 s và 5 mã/giờ đúng khi gọi đồng thời (ngoài các bước SPEC liệt kê) | bỏ `lockActorPurpose`, dòng bảng khóa, ca đồng thời | —     |
| D-L1-3 | Thêm `DemoAccountsApi.readConfirmationCode` làm đường dự phòng như `readSigningCode` (seed-rerun, flows không truyền reader)                  | bỏ method, truyền reader trong harness              | —     |
| D-L1-4 | Audit `CONFIRMATION.*` ghi chuỗi tĩnh, không thêm family động                                                                                 | —                                                   | —     |
| D-L1-5 | Bảng thứ tự khóa: dòng challenge số 12, số 11 cho L3                                                                                          | đổi số                                              | —     |
| D-L1-6 | CHECK `locked_at` ⟺ `attempts = 5` đúng chữ SPEC §7.1                                                                                         | nới CHECK                                           | —     |

## L2 — rà soát quý

| Mã     | Quyết định và lý do                                                                                    | Cách lùi                      | Owner                 |
| ------ | ------------------------------------------------------------------------------------------------------ | ----------------------------- | --------------------- |
| D-L2-1 | Route đèn ở `review/live/` (gate `module-layout`: `review/` đủ 25 file)                                | tách `review/`                | —                     |
| D-L2-2 | Không thêm unit spec cho snapshot/signature service (cùng trần file); phủ bằng integration + http      | tách `review/` rồi thêm spec  | —                     |
| D-L2-3 | O-1: một tháng lỗi vẫn thử hai tháng còn lại; gộp `subscriptionIds`; không đóng kỳ                     | dừng ở lỗi đầu                | —                     |
| D-L2-4 | `asOf` = ngày nghiệp vụ lúc gọi; `pageSize` mặc định 50                                                | đổi DTO                       | —                     |
| D-L2-5 | Audit `PERIOD_SIGNED` thêm `challengeId`, `verifiedEmail` đã che                                       | —                             | —                     |
| D-L2-6 | Phạm vi Manager ở route đèn = phạm vi route kỳ (gồm phòng sẽ nhận từ 01/01); D-17 chỉ áp cho thông báo | lọc theo trưởng phòng hôm nay | —                     |
| D-L2-7 | Item route đèn đúng hình SPEC (không `spentAfterMonth`)                                                | thêm trường                   | cần xem nếu muốn thêm |
| D-L2-8 | Thêm `^\d{6}$` vào `BUSINESS_PATTERNS` (regex SPEC §3.0 bắt buộc)                                      | bỏ regex khỏi contract        | —                     |

## L3 — chỉ _Chuyển_, đề nghị

| Mã      | Quyết định và lý do                                                                                                                                                    | Cách lùi                                                          | Owner         |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ------------- |
| D-L3-1  | Chèn `PENDING` rồi `repo.decide` ⟹ `APPROVED` trong một transaction (trigger/CHECK của DB)                                                                             | tạo phiên bản trước, chèn thẳng                                   | —             |
| D-L3-2  | Gỡ family `BUDGET_ADJUSTMENT.` (không còn chỗ ghi động); mục cũ `exemptFromWriterCheck`                                                                                | khôi phục family                                                  | —             |
| D-L3-3  | Phiên bản `ADJUSTMENT` do _Chuyển_ tạo ghi người quyết = Finance nhưng `decider_role = 'SPENDING_APPROVER'` (chỗ ghi ngoài lane, CHECK DB chỉ hai vai); giữ hành vi cũ | migration thêm vai + sửa `version-adjustment-creation.service.ts` | **CẦN OWNER** |
| D-L3-4  | Không thêm `fromRequest` vào `DemoBudgetAdjustment` (không ai dùng)                                                                                                    | thêm trường                                                       | —             |
| D-L3-5  | `fromCostCenterId`/`toCostCenterId` vào `NAME_KIND_BY_KEY` (ngoài bảng neo) để thông báo in tên phòng                                                                  | bỏ hai khóa                                                       | —             |
| D-L3-6  | Gỡ code chết của luồng quyết; giữ mapper `OVER_UNALLOCATED`                                                                                                            | khôi phục                                                         | —             |
| D-L3-7  | Route quyết định vẫn validate id/body; lời gọi hợp lệ ⟹ 409; một `eslint-disable`                                                                                      | —                                                                 | —             |
| D-L3-8  | Người nhận `BUDGET_ADJUSTMENT_TRANSFERRED` theo `currentHeadOf` (chưa có trưởng hôm nay thì người sắp nhận)                                                            | dùng `getDepartmentHeads(today)`                                  | —             |
| D-L3-9  | `ASK` luôn gọi `requireReceiverReady` ⟹ phòng đã ngừng dù còn ngân sách cũng 409                                                                                       | chỉ gọi khi chưa có ngân sách                                     | —             |
| D-L3-10 | Đề nghị số tiền 0 ⟹ 422 `BUDGET_ADJUSTMENT.INVALID_SHAPE` (B2 D-11)                                                                                                    | —                                                                 | —             |
| D-L3-11 | Seed FIN→DES 200.000, ENG→FIN 500.000 (fixture không có phòng đổi CC)                                                                                                  | đổi số fixture                                                    | —             |
| D-L3-12 | Đăng ký mẫu mã 6 số vào `BUSINESS_PATTERNS` (trùng D-L2-8)                                                                                                             | —                                                                 | —             |

## L4 — ban hành MF-4

| Mã     | Quyết định và lý do                                                                                                                                      | Cách lùi               | Owner               |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | ------------------- |
| D-L4-1 | Service ở `version/issuance/`, tách `VersionIssuanceWriter` (thân `attachWaiting` chuyển nguyên)                                                         | gộp file               | —                   |
| D-L4-2 | Chữ "chờ Finance ban hành" sửa ở nhãn `APPROVED`/`APPROVE` trong `notification-labels.types.ts` (ngoài neo)                                              | trả nhãn cũ            | —                   |
| D-L4-3 | Family `BUDGET_VERSION.` đổi `:63` ⟹ `:61`                                                                                                               | —                      | —                   |
| D-L4-4 | Mẫu `^\d{6}$` giữ một bản                                                                                                                                | —                      | —                   |
| D-L4-5 | Backfill policy là migration bất biến; thêm fixture bản chữ cũ. DB đã cài chỉ nhận chữ `POL-MF4` mới sau `seed:reset`                                    | —                      | nhớ `seed:reset`    |
| D-L4-6 | Helper test `issueVersions` bỏ qua một lượt hạn mức 20 mã/giờ bằng spy (suite dựng quá 20 ngân sách); route thật vẫn được đi ở suite ban hành, e2e, flow | bỏ spy, chia tài khoản | —                   |
| D-L4-7 | Không thêm entry nested-array cho L4 (gate báo stale)                                                                                                    | —                      | —                   |
| D-L4-8 | Không sửa flow đỏ có sẵn ở base                                                                                                                          | —                      | xem PROGRESS §Flows |

## Sau review

| Mã    | Quyết định và lý do                                                                                                                                                                                                                                        | Cách lùi           | Owner              |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | ------------------ |
| D-R-3 | R-3 đổi thứ tự so với SPEC §3.0: kiểm chờ 60 s và 5 mã/giờ/việc **trước**, rồi mới trừ hạn mức 20 mã/giờ/tài khoản, để bấm gửi lại sớm không tự khóa Finance. Mã lỗi, hằng số, `retryAfterSeconds` giữ nguyên. OTP ký hóa đơn không đổi (lượt rà soát sau) | revert `882720513` | Owner đồng ý 04/12 |

## J — ghép (chat điều phối)

| Mã    | Quyết định và lý do                                                                                                                                                       | Cách lùi                                 | Owner                    |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | ------------------------ |
| D-J-1 | `origin/dev` #157 đưa số route gốc 491 ⟹ 495; sau đủ 4 lane là **503** (không phải 499)                                                                                   | — (phép cộng)                            | —                        |
| D-J-2 | Merge L3/L4: xung đột số route tự cộng (501, 503); file sinh sinh lại; `DYNAMIC_ACTION_FAMILIES` giữ dòng `BUDGET_VERSION.:61`, không giữ `BUDGET_ADJUSTMENT.` (L3 đã gỡ) | —                                        | —                        |
| D-J-3 | L3 bỏ hai ca test của luồng đã bỏ (hai bổ sung quyết cùng lúc; hoàn tất quyết định còn treo ở seed); ca đồng thời được thay bằng hai lần _Chuyển_ đồng thời               | khôi phục thì phải khôi phục luồng quyết | Owner biết (LUẬT CỨNG 4) |
| D-J-4 | Không sửa `src/cli/seed/steps/budget-targets.ts` (`LAST_MONTH = 10` và comment cũ): ngoài danh sách file, seed v5 không chạy bước rà soát                                 | sửa ở lượt sau                           | —                        |
