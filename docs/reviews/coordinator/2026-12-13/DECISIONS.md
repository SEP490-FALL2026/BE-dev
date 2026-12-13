# Quyết định Owner 13/12/2026 — đợt Đ2 (thu hồi khi nghỉ việc / điều chuyển)

> Owner chọn trong chat điều phối 13/12/2026, chưa phải xác nhận GVHD/hội đồng. Câu hỏi đã kèm số liệu code (`origin/dev` `24416dd7f`) và VPS
> (chỉ đọc, 13/12). Ghi vào sổ `QĐ` của Docs ở đợt tài liệu (Đ8). Gói: [`packages/d2-thu-hoi-2026-12-13/`](../../packages/d2-thu-hoi-2026-12-13/SPEC.md).

| Mã                           | Câu hỏi                                          | Owner chọn                                                                                                                                                                                                                              | Căn cứ đã kiểm                                                                                                                        |
| ---------------------------- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| D13-1 (Đ2-Q1)                | Nguồn thu hồi nào thêm hạn + nhắc IT khi quá hạn | **Cả 4 nguồn chưa có hạn**: `TRANSFER`, `RETURN`, `MANAGER_NOT_NEEDED`, `TIME_LIMITED_EXPIRY` — hạn = `REVOCATION_DUE_WORKING_DAYS` (mặc định 5 ngày làm việc) tính từ ngày mở tác vụ; quá hạn nhắc IT mỗi ngày làm việc                | Khớp `QĐ-121e` (phần "sau demo"). VPS: 4 `TRANSFER` chờ từ 11/12, 2 `RETURN` chờ từ 06/12 (gồm Hoàng Văn Em — NEW-02), cả 6 không hạn |
| D13-2 (Đ2-Q2, Q-6)           | "Ân hạn" và "hạn"                                | **Giữ hai khái niệm, đổi nhãn**: "Giữ quyền cũ tới dd/mm" (ân hạn điều chuyển) và "IT thu hồi xong trước dd/mm" (hạn); API trả cả hai ngày; không đổi luật `QĐ-110p`                                                                    | `TRANSFER_GRACE_WORKING_DAYS` 5, `DEPARTURE_REVOCATION_WORKING_DAYS` 1                                                                |
| D13-3 (Đ2-Q3, Q-7)           | Danh sách người kế nhiệm                         | **Route mới trả ứng viên hợp lệ** (đúng luật `personnel-successor.policy.ts` đang kiểm khi lưu), dùng chung cho nghỉ việc và điều chuyển                                                                                                | BE đã chặn khi lưu; không route danh sách                                                                                             |
| D13-4 (Đ2-Q4, BL-#56, SD-21) | Hồ sơ qua ngày làm việc cuối                     | **Job tự chuyển _đã nghỉ việc_** sau ngày làm việc cuối (cùng hiệu ứng thao tác của Super Admin, tác nhân hệ thống); Super Admin vẫn ghi sớm được. Thay phần (2) `QĐ-121l`                                                              | VPS: 2 hồ sơ `HANDING_OVER` đã qua ngày cuối                                                                                          |
| D13-5 (Đ2-Q5, BL-#46, SD-17) | Máy công ty khi điều chuyển                      | **Làm theo `QĐ-121a`**: chỉ máy `PC`, việc thu máy sinh ngày điều chuyển hiệu lực, giao IT phụ trách phòng cũ, hạn 1 ngày làm việc, quá hạn nhắc; `LAP`/`OTH` đi theo người                                                             | Code điều chuyển không chạm sổ máy; việc thu máy hiện chỉ gắn hồ sơ nghỉ việc (`offboarding_case_id` NOT NULL)                        |
| D13-6 (Đ2-Q6, FB-15)         | Màn tập trung các ca chưa thu hồi xong           | **Dùng route có sẵn**: hàng tác vụ `GET /provisioning-tasks?overdue=true` (đã có cột nguồn, `dueOn`; nay phủ mọi nguồn nhờ D13-1) + báo cáo SLA thu hồi mở thêm các nguồn ngoài nghỉ việc/điều chuyển; tài liệu API cho FE chỉ cách gọi | Danh sách nghỉ việc có `revocationOverdue`; hàng tác vụ có bộ lọc quá hạn; `GET /reports/revocation-sla`                              |

## Gói A dọn code — sau kiểm định EGM 13/12/2026

Nguồn: báo cáo EGM `D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/don-code/consolidated_review_report.md` (13 reviewer, Stage 5 → 9) + kiểm VPS chỉ đọc 13/12.

| Mã | Câu hỏi | Owner chọn | Căn cứ đã kiểm |
| --- | --- | --- | --- |
| D13-7 | Hình dạng gói (thay D12-39 phần "một PR") | **Tách A1 + A2**: A1 chỉ code (không migration, quay về = revert PR), giao trước; Đợt 1 tách nhánh sau khi A1 merge; A2 (DB) PR riêng, không chặn Đợt 1 | Migration có CHECK/trigger chặn; Neon không chạy test migration trên máy |
| D13-8 | Pha B xóa cột (giữ D12-40) | **Giữ pha B, luật chặn theo từng cột** (nullable ⟹ `IS NOT NULL`; boolean ⟹ `IS TRUE`; `override_years` ⟹ mảng khác rỗng; `announced_at` bỏ qua) | VPS: 6 cột boolean mọi dòng `false`, 0 `true` |
| D13-9 | Tạo lại enum (giữ D12-29/D12-35) | **Làm đủ**, SPEC liệt kê mọi đối tượng phụ thuộc; `RE_EXECUTION` xóa cả TS + DB; phần TS của giá trị enum đi cùng migration ở A2 | VPS: 9 CHECK + 1 partial index + trigger `access_requests_queue_clock` trên `access_requests.state`; 2 CHECK NOT VALID `ApprovalDeciderRole`; default + GIN `role_flags`; 0 dòng mang giá trị bị xóa |
| D13-10 | `HANDOVER_CONFIRMATION_DUE/OVERDUE` (sửa D12-26) | **Xóa** theo QĐ-110g cùng `handover_duties`; giữ alias `HandoverDuty → HANDOVER_DUTY` cho thông báo cũ | BRD dòng 1607, 2166 |
| D13-11 | Audit đổi/đặt lại mật khẩu (sửa D12-27) | **Giữ** `APP_USER.PASSWORD_CHANGED`, `APP_USER.PASSWORD_RESET`; X-2 chỉ xóa 4 mục | `credential-change.service.ts:68` đang ghi; gate `audit-action-catalog` |
| D13-12 | 29 export `TEST-ONLY` | **Điều phối phân loại sẵn từng mục** (SPEC 3.0 §3.2): xóa khi luật có bản chạy thật ở nơi khác; giữ nhóm tiền, bảo mật, gate, công cụ kiểm chữ, và luật không tìm thấy bản chạy thật | — |
| D13-13 | X-5 nhánh 3 kiểu điều chỉnh đã nghỉ | **Thu hẹp kiểu nội bộ + xóa mã mồ côi** (DTO tạo vẫn nhận 3 kiểu cũ để trả 422 `KIND_RETIRED`) | `budget-adjustment.policy.ts:72-82` |
| D13-14 | X-4 route duyệt điều chỉnh (giữ D12-28) | **Xóa ⟹ 404**; SPEC liệt kê 3 test 409 + điểm chạm | Không có quy ước 410 |
| D13-15 | `RevocationHookRefusedError` | **Xóa** (không listener nào dùng) | `licensing.errors.ts:432-446` |
| D13-16 | `@ignore` cột chết đặt ở đâu | **A1** (không migration); pha B chỉ cần A1 đã deploy | — |
| D13-17 | 3 cột chết ngoài danh sách 28 | **Thêm cả 3**: `budget_cycles.published_at`, `applications.is_communication_service`, `applications.retirement_confirmation_id` (31 cột) | VPS 0 dòng khác null/true; code không đọc |
| D13-18 | `organization_change_announcements.announced_at` (sửa D12-41) | **Giữ**, rút khỏi danh sách cột chết (30 cột) | Bảng không có `created_at` — tiền đề D12-41 sai; cột là mốc thời gian duy nhất |

## Đợt 1 — sau kiểm định EGM của Neon 13/12/2026

Nguồn: `D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/d1/consolidated_review_report.md` (NO-GO, 11 Blocker, 12 Major). Điều phối đã đọc lại code các Blocker
F-B2, F-B3, F-B6, F-B7, F-M11 (đúng). Số liệu VPS của Đợt 1 chưa kiểm lại (SSH hết thời gian chờ 13/12 trưa).

| Mã | Câu hỏi | Owner chọn |
| --- | --- | --- |
| D13-19 | Phân pha | **Đợt 1**: A tiền trả về khi điều chuyển, F trạng thái cấp, B số chuyển năm + đối chiếu, C bỏ "lâu dài", E trần 30 % — giao trước. **Đợt 1b** ngay sau: D đọc tệp BM-10 + cổng FB-07. Vẫn làm hết trước bảo vệ (D12-42) |
| D13-20 | Cổng FB-07 (sửa D12-22, D12-23) | **Sàn đệm, không chặn chờ**: ở gửi và ký ban hành, cơ sở + dự phòng ≥ số chuyển năm + khoản đang chờ; không khóa chéo năm |
| D13-21 | Nguồn số chuyển năm (FB-06) | **Một nguồn theo từng Request, Cost Center = phòng chịu chi ngày 01/01** (qua `CarriedOverContributions`); tổng phiên bản, dòng chờ, danh sách đối chiếu cộng từ cùng nguồn |
| D13-22 | Bỏ "lâu dài" (sửa D12-14, QĐ-104a) | **Hạn mặc định cắt đúng 31/12** (cơ chế cắt hạn có sẵn, tháng cuối tính tròn); migration chỉ đặt hạn 31/12 cho quyền đang chạy + Request chưa kết thúc (không đụng dòng đã xong), tính lại tiền theo D12-3b |
| D13-23 | Trường cũ màn điều chuyển (sửa D12-17) | **Giữ `commitmentToRelease`/`commitmentsReleased` (deprecated)** tới khi FE chuyển sang `moneyBack`; tách khung dữ liệu xem trước điều chuyển khỏi nghỉ việc |
| D13-24 | `grantStage` cho RENEWAL | **Hàm thuần chung có RENEWAL** cho hàng việc IT và xem trước; hàng việc IT giữ phạm vi cũ |
| D13-25 | Lối thoát trần năm | **Cảnh báo sớm** khi duyệt Request có phần năm sau mà chỗ trống dưới trần năm sau không đủ; sau hạn nộp Finance **được sửa trần** chỉ khi thiếu do chuyển năm, kèm lý do + audit |
| D13-26 | Luật chạy qua đêm (mọi prompt từ nay) | **Bỏ quyền tự chọn**; SPEC không còn chữ "hoặc"; điều chưa nói ⟹ mục bỏ, ghi `D-n`, làm tiếp; bỏ `OVERNIGHT-DECISIONS.md` |

Còn mở cho Đợt 1b (hỏi khi viết SPEC 1b): nhận diện tệp BM-10 trong 1–10 tệp, một mã lỗi + `problems[]` hay 6 mã, giữ/hoãn `form-check` và cảnh báo vượt số người.
| D13-27 | Cách lưu hạn mặc định 31/12 (Đợt 1) | **Dùng lại `expected_end_date`** của Request/dòng làm mốc cắt; mọi nơi tính ngày kết thúc cắt theo cột này |
| D13-28 | Thứ tự A2 và pha B | **A1 → A2 → B**: pha B chỉ bắt đầu khi A1 đã deploy VPS **và** A2 đã merge `dev` |
| D13-29 | Tính lại tiền sau migration hạn 31/12 (Đợt 1, D-OPEN-1) | **Lệnh CLI `requests:reprice-term-cut`** gọi `RepricingService` có sẵn; Owner chạy một lần sau deploy; chạy lại an toàn |
| D13-30 | Nhận diện tệp BM-10 (Đợt 1b) | **Trường riêng `formAttachmentId`** (bắt buộc, đúng 1); tệp khác là minh chứng, không đọc |
| D13-31 | Mã lỗi đọc BM-10 (sửa D12-4 phần mã) | **Một mã** `422 BUDGET.PROPOSAL_FORM_INVALID` + `details.problems[]` (gom hết lỗi) |
| D13-32 | `form-check` và cảnh báo số người (sửa D12-19 phần cảnh báo) | **Giữ `form-check`** (kiểm quyền sở hữu tệp), **bỏ** cảnh báo `SEATS_OVER_HEADCOUNT` |
| D13-33 | Cơ chế hạn mặc định 31/12 (sửa D13-27, sau EGM gọn Đợt 1 1.3) | **Cờ riêng `term_until_year_end`** trên Request: mỗi lần tính hạn, hạn = 31/12 của năm ngày bắt đầu lần tính đó (cấp 05/01/2027 ⟹ 31/12/2027), vẫn cắt theo hợp đồng từng người; `expected_end_date` giữ nghĩa cũ |
| D13-34 | Quyền đang chạy không hạn (migration) | **31/12/2026 cho K1/K2**; **K5 bỏ qua** (giữ không hạn) |
| D13-35 | Tính lại tiền (sửa D13-29) | **Bỏ CLI**; migration đặt phần năm sau = 0 (Request cá nhân + dòng tiền năm sau của dòng nhóm); cam kết năm nay giữ nguyên (giới hạn) |
| D13-36 | Dòng nhóm trong xem trước | **Đổi chung** cả xem trước điều chuyển và nghỉ việc (một phép tính) |
| D13-37 | Nâng trần sau hạn (bổ sung D13-25) | **Được vượt `BUDGET_CYCLE.LOCKED`**, chỉ nâng trần, tối đa Σ chuyển năm + dự phòng kho, lý do + audit |
| D13-38 | Màn người duyệt chi | **Chuyển sang nguồn chung** (`carriedOverRowsOf`) |
| D13-39 | `grantStage` một định nghĩa | **Bảng quy tắc TS + test khóa đối chiếu** với `CASE` SQL của hàng việc IT |
| D13-40 | Sàn đệm ở ký ban hành (sửa D13-20, Đợt 1b) | **Chặn ở gửi, chỉ cảnh báo ở ký ban hành** (`warnings[]`) |
| D13-41 | Phạm vi sàn đệm | **Mọi phiên bản gửi đi trừ phiên bản điều chỉnh** |
| D13-42 | `formLines` | **Chỉ ở chi tiết** `GET /budget-proposals/:id`; danh sách trả `formTotalMinor`, `formLineCount` |
| D13-43 | Bộ mặc định kỹ thuật Đợt 1b | 200 dòng × 20 cột, `problems` ≤ 50 + `truncated`; `kind` thêm `FILE_UNREADABLE`, `NO_TOTAL_ROW`, `NO_LINES`; khớp nhãn chuẩn hóa, Tổng theo tiền tố; ô Tổng không `result` ⟹ tự cộng; tiền tệ ≠ VND ⟹ `CURRENCY_NOT_REPORTING`; `form-check` cùng quyền nộp, 1 lần đọc/người; kiểm quyền/kỳ trước khi đọc; bỏ kiểm etag; lỗi theo quy ước budgets |

## Chat điều phối 13/12/2026 lượt 2 (sau PR #201)

| Mã | Câu hỏi | Owner chọn | Căn cứ đã kiểm |
| --- | --- | --- | --- |
| D13-44 | Ai mở PR A1 | **Điều phối mở** PR #202 `chore/don-code-a1` → `dev`, không merge; Owner review ở chat khác rồi merge | Neon xong R1 → R11, 0 `D-n`, 0 migration (`PROGRESS-A1.md`) |
| D13-45 | CI A1 đỏ `integration (2)` | **Merge dù đỏ**, ghi BACKLOG #100 | 2 test đỏ y hệt trên run `dev` `48989312790` (`751414312`) |
| D13-46 | Đọc lại Đợt 1 bản 1.4 và Đợt 1b bản 1.1 | **EGM gọn do Neon chạy ở Codex/Antigravity**, từng gói một: [`PROMPT-NEON-EGM-LUOT2.md`](PROMPT-NEON-EGM-LUOT2.md) | — |
| D13-47 | Số 62.005.000 / 54.996.000 | **Viết lại câu SQL và ghi vào SPEC Đợt 1 §11** | Câu 12/12 không được lưu |

**Kiểm VPS chỉ đọc 13/12 trưa** (migration mới nhất `20261231000200_drop_otp_tables`):

- **A2:** 14 bảng đều 0 dòng; 0 dòng mang giá trị enum bị xóa (`AccessRequestState` 2 giá trị, `FALLBACK_APPROVER` ở 2 bảng, `role_flags`,
  `RE_EXECUTION` ở 3 cột); 0 view. Chạy lại ngay trước merge A2.
- **Pha B:** 30 cột chết, mọi dòng đều 0 theo vị từ §5.
  - Thân hàm (`pg_proc.prosrc`) nhắc tên cột chết: đúng 3 hàm của DDL-APPENDIX §F, cộng `history_job_title_name_frozen` (đọc qua `to_jsonb`, an toàn, đã đọc thân hàm).
  - Không có hàm nào khác.
- **Đợt 1:** xem SPEC `d1-so-lieu-2026-12-12` §11.
  - `SHARED_POOL_RESERVE_CAP_PERCENT` chưa đặt (đang dùng mặc định 25).
  - `COMPLETED` = 62.005.000, khớp số 12/12.
  - `AWAITING_SPEND_DECISION` = 49.956.000, khác 54.996.000 của 12/12.

### Đợt 2 — chốt O-1 → O-9 (SPEC `d2-thu-hoi-2026-12-13` 0.2 §9)

| Mã | Câu hỏi | Owner chọn | Căn cứ đã kiểm |
| --- | --- | --- | --- |
| D13-48 (O-1) | Bộ nhắc chung phủ nguồn nào, mã gì | **Mọi nguồn có hạn kể cả `PLAN_SWITCH`**, trừ tác vụ chỉ có lý do hồ sơ nghỉ việc; mã mới `REVOCATION_TASK_OVERDUE`; ghost seat giữ `GHOST_SEAT_REVOCATION_OVERDUE` | Lọc hiện tại chỉ `GHOST_SEAT` (`ghost-seat-revocation-overdue.repo.ts:10`); mã là kiểu TS |
| D13-49 (O-2) | Tác vụ đang mở không hạn | **Migration gán hạn theo ngày tạo lý do** (5 ngày làm việc) ⟹ ca cũ nhắc ngay | VPS 13/12: 5 `TRANSFER` + 2 `RETURN` không hạn; tham số chưa đặt; `non_working_dates` 0 dòng |
| D13-50 (O-3) | Gắn việc thu máy với điều chuyển | **Cột `transfer_id` + CHECK đúng một trong hai**, `offboarding_case_id` NULL được | `offboarding_case_id` NOT NULL, giá trị không FK (`devices.prisma:164`) |
| D13-51 (O-4) | Route ứng viên kế nhiệm | **`GET /departments/:id/successor-candidates`, `SUPER_ADMIN`**, controller ở `personnel` | Luật ở `personnel-successor.policy.ts`; route `successor-*` hiện thuộc `organization` |
| D13-52 (O-5) | Lý do thu hồi ở kho | **Không thêm** | — |
| D13-53 (O-6) | Đơn vị SLA nguồn mới | **Một tác vụ = một đơn vị, `source=TASK`** | DTO hiện `OFFBOARDING`, `TRANSFER` (`revocation-sla.dto.ts:22`) |
| D13-54 (O-7) | Audit job tự chuyển | **Cùng hành động audit, tác nhân hệ thống, không thông báo** | — |
| D13-55 (O-8) | Ghi `QĐ` | **QĐ mới ở đợt tài liệu Đ8** | — |
| D13-56 (O-9) | Hạn việc thu máy khi điều chuyển | **Ngày hiệu lực là ngày 1** | Nghỉ việc: hạn = ngày làm việc cuối (`device-return-task.policy.ts:9`) |
| D13-57 | Hệ thống ghi _đã nghỉ việc_ (DB chặn tác nhân hệ thống) | **Loại thay đổi mới `MARKED_LEFT_BY_SYSTEM`** (mẫu `CLOSED_BY_SYSTEM`); nới `offboarding_cases_left_consistent_check` cho `left_by_app_user_id` NULL khi `LEFT` | VPS: 2 CHECK chặn; `PersonnelActor` không có loại hệ thống |

Ghi chú kỹ thuật SPEC 0.2 (không phải lựa chọn): dùng `nthWorkingDayFrom` (`core`) thay `decisionDueOn` vì `licensing` (tầng 4) không import `optimization` (tầng 7);
Đợt 2 merge sau Đợt 1b vì gate `migration-order`. EGM gọn Đợt 2 thêm làm gói 3 của [`PROMPT-NEON-EGM-LUOT2.md`](PROMPT-NEON-EGM-LUOT2.md).

### Sau review A1 (13/12 chiều)

| Mã | Câu hỏi | Owner chọn | Căn cứ |
| --- | --- | --- | --- |
| D13-58 | Ai đọc lại Đợt 1 bản 1.4 | **Điều phối tự review** (đọc code + VPS), ra SPEC 1.5; Neon chỉ chạy EGM gọn cho Đợt 1b 1.1 và Đợt 2 0.2 | Review: migration quyền thiếu `failed_at IS NULL`, `cancelled_at IS NULL` (trigger `license_assignment_reject_change` chặn đổi dòng hủy/thất bại); `defaultTermOf` ⟹ `termOf`; `ceilingRemainingAfter`. Các Blocker của EGM 1.3 (C-1 → C-5, B-1, B-2) đã sửa ở 1.4 |
| D13-59 | Thứ tự dọn code | **Giữ A1 → deploy → A2 → B** (D13-28); review từng gói riêng | Pha B xóa cột mà bản đang chạy còn đọc ⟹ lỗi |

Review A1: [`packages/don-code-2026-12-12/REVIEW-A1.md`](../../packages/don-code-2026-12-12/REVIEW-A1.md) — **Duyệt**, 1 Nit.

### Review Đợt 1b và Đợt 2 (13/12 chiều)

| Mã | Câu hỏi | Owner chọn | Căn cứ |
| --- | --- | --- | --- |
| D13-60 | Kết quả review Đợt 1b | **SPEC 1.2**: bỏ nhánh `origin` ở `send` vì phiên bản điều chỉnh sinh ra đã duyệt (không qua gửi); VD-51/MUT-7 viết lại theo đường tạo điều chỉnh; `warnings` cạnh `versions`; `finalObjectKey` null | `version-adjustment-creation.service.ts:48,62`; `version-issuance.dto.ts:31-33` |
| D13-61 | Hạn 4 nguồn thu hồi tính ở đâu (Đợt 2) | **Một chỗ trong `RevocationService.open`** (licensing) khi người gọi không truyền hạn | Mọi đường mở (`LicensingApi.openRevocation`, job hết hạn) đi qua `revocation.service.ts:52` |
| D13-62 | Ai review Đợt 1b, Đợt 2 | **Điều phối tự review** (thay D13-46); Neon chỉ code A2 → B | — |

### EGM đầy đủ Đợt 2 (13/12 tối) — báo cáo `D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/d2-0.3/consolidated_review_report.md`

| Mã | Câu hỏi | Owner chọn | Căn cứ |
| --- | --- | --- | --- |
| D13-63 | Tác vụ có lý do hồ sơ nghỉ việc + lý do khác | **Chỉ nhắc theo hồ sơ** (giữ mệnh đề `none` của code) — cách hiểu D13-48 | `ghost-seat-revocation-overdue.repo.ts` |
| D13-64 | Nhắc khóa tài khoản và thông báo "mời ghi" | **Giữ** `accountLockReminder`; **bỏ** thông báo "mời Super Admin ghi đã nghỉ việc" lúc chặn quyền | `offboarding-left.service.ts`; `block-moment.policy.ts` `superAdminToMarkLeft` |
| D13-65 | Lỗi mở việc thu máy trong giao dịch hiệu lực điều chuyển | **Lỗi lan**, lần quét sau thử lại | `transfer-settlement.service.ts` `record` |
| D13-66 | Điều chuyển rồi nghỉ việc cùng máy `PC` | **Việc ở lại với điều chuyển** | `findExistingRegistrationIds` |
| D13-67 | Bộ mặc định kỹ thuật Đợt 2 | **Duyệt cả bộ** (SPEC 0.4 §9 Q5) | EGM Stage 5 → 9 |

Đợt 2 lên **SPEC/PLAN/PROMPT 0.4** (Blocker: migration `…5000` nổ trigger bất biến của lý do thu hồi — 3 reviewer xác nhận, điều phối đọc lại migration).

### EGM đầy đủ Đợt 1b (13/12 tối) — `D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/d1b-1.2/consolidated_review_report.md`

| Mã | Câu hỏi | Owner chọn | Căn cứ |
| --- | --- | --- | --- |
| D13-68 | `formTotalMinor`, `formLineCount` ở danh sách | **2 cột** `form_total_minor`, `form_line_count` cùng migration | `docs/rules/api-contract.md` luật 5, 6 |
| D13-69 | `formLines` ở phản hồi POST (schema chung) | **Chấp nhận** — D13-42 hiểu là "không ở danh sách" | `proposalSchema` dùng cho nộp/nộp lại/rút/trả về |
| D13-70 | Câu lỗi tiếng Việt | **Chỉ tiếng Anh** như lỗi budgets hiện có | `budget.errors.ts` |
| D13-71 | Bộ mặc định kỹ thuật Đợt 1b | **Duyệt cả bộ** (`readPrefix` + trần 1 MB/5 MB; hàm sàn chung, cờ giữ `carriedOver`; `ProposalFormService` chung; khóa bộ nhớ một instance; codec JSON; U4 sau đổi DTO, Mốc CI 2) | EGM Stage 5 → 9 |

Đợt 1b lên **SPEC/PLAN/PROMPT 1.3**.

### EGM gọn Đợt 1 bản 1.5 (13/12 tối) — `D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/d1-1.5/compact_review_report.md`

| Mã | Câu hỏi | Owner chọn | Căn cứ |
| --- | --- | --- | --- |
| D13-72 | Tiền năm sau của dòng Request nhóm chưa kết thúc (migration) | **Tắt trigger, xóa các dòng** `held = false` năm 2027 | CHECK `amount_minor > 0` + trigger `access_request_line_amounts_no_change` |
| D13-73 | Ghế tài khoản máy | **Loại khỏi migration** (giữ không hạn) | `expiry-revocation.repo.ts` không lọc `is_machine_account` |
| D13-74 | 13 Request "lâu dài" đã `COMPLETED` | **Giữ nguyên**, ghi giới hạn + VD-7f | Trigger chặn sửa dòng đã xong |
| D13-75 | Seed `termMonths: null` | **Chấp nhận thành "tới 31/12"** | 55 chỗ trong fixture |
| D13-76 | Năm của migration | **Cố định 2026**, chặn `P0001` nếu chạy sau 2026 | D13-34 |
| D13-77 | Cấp vắt năm của Request không ghi số tháng | **Giữ số tháng đã định giá lúc gửi** (sửa ví dụ D13-33 "cấp 05/01/2027 ⟹ 31/12/2027") | Tiền khớp ghế |
| D13-78 | Bộ mặc định kỹ thuật Đợt 1 | **Duyệt cả bộ** (trigger gia hạn, danh sách Request bắt một lần, bất biến cờ + CHECK, nháp không lưu cờ, `grantStage` theo trạng thái dòng, dùng lại `judgeBatch`, 403 `BUDGET.NOT_YOUR_COST_CENTER`, bỏ câu vi, danh sách tệp) | EGM gọn 3 reviewer |

Đợt 1 lên **SPEC/PLAN/PROMPT 1.6** (2 Blocker migration: trigger `access_request_renewals_immutable`, CHECK + trigger `access_request_line_amounts`).

### Sau handoff 2 (13/12 khuya) — CI `dev` đỏ chặn deploy A1/A2

| Mã | Câu hỏi | Owner chọn | Căn cứ |
| --- | --- | --- | --- |
| D13-79 | 2 bài integration đỏ do ngày chạy (`exchange-rate-sync`, `seed-rerun`) chặn `Deploy to VPS`; pha B có phải chờ A1 deploy mới **code** không | **Neon sửa 2 bài + thêm 8 migration A2 vào `merged-migrations.txt` (`fix/ci-do-seed-fx`), rồi code pha B ngay trong cùng phiên** trên nhánh xếp chồng; D13-28 giữ cho **merge** pha B (chỉ sau A1 lên VPS + kiểm VPS chỉ đọc) | D13-59: rủi ro là bản đang chạy trên VPS còn đọc cột bị xóa ⟹ chỉ việc merge/deploy pha B phải chờ, việc code thì không. Prompt `packages/ci-do-2026-12-13/PROMPT-NEON.md` (`ci-do-1.0`) |
