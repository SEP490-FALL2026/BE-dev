# Báo cáo Kiểm định Tổng hợp EGM (Stage 5 → Stage 9) — Gói Đợt 1 (`d1-so-lieu-2026-12-12`)

- **Tài liệu mục tiêu (`TargetFile`):** `D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/TARGET-d1-so-lieu-2026-12-12.md`
  - `FeatureRange` (SPEC 1.2): dòng `1..327`
  - `DetailedRange` (PLAN 1.2 + PROMPT-NEON): dòng `328..470`
- **Codebase đối chiếu:** `D:/FPT/FALL2026/Code/coord-1204` (`origin/dev` `24416dd7f` / `HEAD` `de8004b05`) & gói dọn code chạy trước `don-code-2026-12-12/SPEC.md`
- **Chuỗi báo cáo thành phần:**
  - Stage 5 (đã chạy trước): `zoom_out_report.md`
  - Stage 6 (Comprehension — Naive Reader): `comprehension_report.md`
  - Stage 7 (Multi-Persona Critic): `critic_report.md`
  - Stage 8 (Intermediate Zoom Out & TRIZ): `intermediate_zoom_out_report.md`
  - Stage 9 (Implementation Readiness): `implementation_readiness_report.md`
- **Phán quyết chung:** **🔴 NO-GO** — **Chưa sẵn sàng giao coder (Neon)**. Cần Owner chốt 7 nhóm quyết định mở (§4) và cập nhật thành `SPEC 1.3 / PLAN 1.3 / PROMPT 1.3` sau khi `chore/don-code` Pha A1 merge vào `origin/dev`.
- **Trạng thái dữ liệu VPS:** Mọi số liệu VPS trong `SPEC §3` (`484936e9…`, `1.000.000 / 1.013.710 / 2.013.710`, `62.005.000`, `54.996.000`, `50 Request`, và trạng thái ghi đè tham số `SHARED_POOL_RESERVE_CAP_PERCENT`) chưa kiểm chứng độc lập trên VPS — ghi nhận **`unverified`**.

---

## 1. Bảng truy vết Phát hiện → Việc (`A..F` & Quy trình/Gates)

| Việc / Hạng mục | 🔴 Blocker | 🟡 Major | 🟢 Nit |
| --- | --- | --- | --- |
| **A — FB-20** (Tiền trả về điều chuyển `moneyBack`) | **F-B1** (dòng nhóm lệch preview vs thực thi), **F-B2** (`POST /department-transfers` không trả `TransferImpact` & `impactShape` vỡ MF-2 & breaking FE) | **F-M1** (`budgets` chưa tách hàm đọc/cap không khóa + lỗi `currentYear` cuối tháng 12), **F-M2** (`api-collection-registry-nested-mf3b.ts` + sai file mẫu `mf3-transfer.flow-spec.ts`), **F-M11** (trần 25/25 file `transfer-grace/`) | **F-N1** (ca demo cũ hiện `—`), **F-N6** (khẳng định tuyệt đối / `tx` đọc) |
| **F — FB-19** (Trạng thái cấp quyền `grantStage`/`grantSummary`) | **F-B2** (`POST` ghi & `impactShape` MF-2), **F-B3** (`GrantQueueRepo.queueOf` bỏ sót `RENEWAL`), **F-B9** (`PLAN T4` bỏ sót trọn `§4.7`, thiếu `§3` Hiện trạng F & thiếu công thức `willCancel`/`itCheck`) | **F-M3** (chưa chứng minh gốc "1 vs 2" và `grant-queue.dto.ts` mặc định kèm `DONE`) | **F-N2** (thứ tự `§4.5 → 4.7 → 4.8 → 4.6`) |
| **B — FB-06** (Cam kết chuyển năm & đối chiếu) | **F-B4** (3 nguồn tính Cost Center lệch nhau khi chuyển phòng; chưa hợp nhất qua `CarriedOverContributions` & thiếu contract `GET /carried-over`) | **F-M4** (FB-06 chưa giải thích "62 − 3 ≠ 55" `unverified`), **F-M5** (`queryPending` gộp năm sau 01/01 + IDOR 403/404 + quét batch toàn cục + `version-adjustment-creation`), **F-M11** (trần 25/25 `budgets/budget/`, `year-start-commitments/`, 24/25 `budgets/version/`) | **F-N3** (sai tên interface `CarriedOverContribution` thiếu `s`) |
| **B bổ sung — FB-07** (Chặn gửi/ký khi còn khoản chờ) | **F-B5** (Race condition khóa rời `[Y]` vs `[Y−1]` + TOCTOU + vòng lặp vô hiệu OTP `issueCode`/`issue` + kẹt liveness do `AWAITING_SPEND_SUBMISSION` & bỏ qua kiểm sàn `BELOW_CARRIED_OVER`), **F-B9** (`PLAN T5` bỏ sót trọn `§4.8` & thiếu `§3` Hiện trạng FB-07) | **F-M6** (Sàn chuyển năm cứng + trần năm khóa sau hạn nộp → bế tắc) | **F-N2** (thứ tự mục & VD) |
| **C — FB-11** (Bỏ "Dùng lâu dài" & Migration T3) | **F-B6** (Migration T3 nổ trigger `access_request_lines_guard` `55000`, sót `access_request_line_amounts`, sót `NEW_SOFTWARE`/`DRAFT`, lệch `firstMonthOf`/`amountMonths = 1` & xung đột `13 − tháng` vs `31/12`), **F-B7** (`renewalSubmitSchema` `.refine(...)` làm `VD-26` chết `422` & `PLAN T2` bỏ sót `renewal-request.*`) | **F-M7** (Mặc định số tháng thiếu ngoại lệ `K1` năm, `K1` tháng `VD-21` ngầm đổi, `fixedTermPerson` `INV-07`, `NEW_SOFTWARE`, thiếu caller T2 & câu `en`), **F-M8** (Mâu thuẫn SPEC "không đụng cam kết" vs `D12-3b` "tính lại tổng tiền") | **F-N4** (comment lỗi thời `access-request.dto.ts:263`, thiếu `deprecated` cho `longTerm` ở T2) |
| **D — FB-04/05** (Đọc & kiểm tệp BM-10) | **F-B8** (`budgets` import `data-import` vỡ `arch:check` Tier 5; `ObjectStoragePort` thiếu `readObjectBytes`; hổng IDOR/status/DB-lock/DoS ở `form-check`; chưa chốt nhận diện BM-10 trong 1–10 tệp & lược đồ `formLines`/`problems[]`/`details` + mâu thuẫn 6 mã 422 vs gom lỗi), **F-B10** (thiếu `pnpm prisma:generate` ở T6 & timestamp migration) | **F-M9** (Layout cột tổng `A`/`F`, sheet `'BM-10'`, parse số nguyên `"100.5"`, cột bắt buộc, headcount qua `OrganizationReadApi` & over-engineering `form-check`/headcount) | **F-N5** (bắt gõ lại `amount` ở 2 nơi; câu mô tả cũ `"there are no lines"` ở `budget-proposals.controller.ts`) |
| **E — NEW-01** (Trần dự phòng kho 30 %) | *(Không có Blocker)* | **F-M10** (`PLAN T1` liệt kê sai `parameter-definitions.policy.spec.ts`, bỏ sót 4/5 file test thật khóa `25`; `§8` bỏ sót `VD-42..44`; giá trị VPS `unverified`) | **F-N6** (`budgets/README.md:226` còn 25 %; kiểm seed `D12-5`) |
| **Quy trình / `PLAN` / `PROMPT` / Gates** | **F-B9** (Đứt gãy `SPEC 1.2 → PLAN 1.2 → §8`), **F-B10** (`don-code` Pha A1 chưa merge; timestamp migration `> 20261216000000` & tránh dải A2; `create-migration` vs viết SQL tay; 9 `MUT-n` chỉ chạy CI), **F-B11** (Mâu thuẫn Luật 1 vs Luật 11 `OVERNIGHT-DECISIONS.md` & thiếu định nghĩa thuật ngữ/hợp đồng) | **F-M11** (Trần 25 file/thư mục `module-layout.gate-spec.ts`), **F-M12** (`user-messages` gate chưa phủ `budgets`, bất nhất mã lỗi/mã `T-xx` vs `FB-xx`, `MUT-13` có thể sống sót, tương tác `isK1AnnualPlan` bị `don-code` xóa, tách pha Đ1/Đ1b) | **F-N2** (heading trùng `L400–402`, tiêu đề PROMPT thiếu `1.2`, hash `cd7b42952`, văn phong thông tục) |

---

## 2. Chi tiết các Phát hiện (Gộp Stage 5 → Stage 9, đã khử trùng lặp)

### 🔴 Blocker (11)

#### F-B1. Dòng Request nhóm (`GROUP_GRANT`): xem trước và lịch sử chắc chắn lệch, trái D12-1 `[S5, S7, S8, S9]`
- **Trích dẫn Target:** `SPEC §4.1(1–2)` (`L101–105`), `§4.6` gạch 3 (`L194–195`: *"phần của một người trong cam kết nhóm không tách được … — giữ"*), `§4.1(5)` (`L113`: *"ba dòng bằng nhau từng đồng"*).
- **Bằng chứng code thật:** `src/modules/requests/cancellation/beneficiary-gone-closing.service.ts:104-106` gọi `grants.release(…, 'REQUEST_CANCELLED')` → `src/modules/requests/group-grant/group-grant.service.ts:94-111` (`shareToRelease(amounts.of(requestId, employeeId))`) **có** tách phần từng người; trong khi xem trước ở `src/modules/requests/cancellation/beneficiary-gone-cancellation.service.ts:93-95` lọc `whole = wouldCancel.filter(item => !item.line)` nên bỏ qua dòng nhóm.
- **Tác động:** Thêm `released` vào ảnh chụp khiến lịch sử có tiền dòng nhóm, xem trước không → lỗi FB-20 lặp lại ngay sau Đợt 1.
- **Đề xuất:** Tách hàm thuần "tiền sẽ trả khi hủy" dùng chung cho cả Request nguyên và dòng nhóm (`amounts.of` + `shareToRelease` chỉ đọc); bỏ câu chấp nhận ở `§4.6`; thêm `VD-n` cho dòng Request nhóm.

#### F-B2. `POST /department-transfers` KHÔNG trả `TransferImpact`; `impactShape` dùng chung với MF-2 và breaking change BE→FE `[S7, S8, S9]`
- **Trích dẫn Target:** `C-8` (`L51`), `§4.1(3–4)` (`L106–112`), `§4.7(1–2)` (`L179–182`), `PLAN T4` (`L374–375`).
- **Bằng chứng code thật:** `src/modules/personnel/transfer/transfers.controller.ts:125-131` và `src/modules/personnel/transfer/transfer.dto.ts:86-127` (`transferRecordedSchema = transferDetailSchema`, không chứa `TransferImpact`/`openRequestsToCancel`/`provisioningInFlight`); `src/modules/personnel/impact-preview/impact-preview.dto.ts:23-85` dùng chung `impactShape` cho cả `departurePreviewSchema` (MF-2) và `transferPreviewSchema` (MF-3); `src/modules/personnel/transfer-grace/transfer-snapshot.json.ts:25-31` parse `snapshot_before` bằng Zod `beforeSchema`.
- **Tác động:** (1) Sửa `impactShape` sẽ phá breaking hợp đồng MF-2; (2) Nhồi `TransferImpact` vào `POST /department-transfers` sai hiện trạng `transferRecordedSchema`; (3) Chưa định nghĩa `moneyBack` khi `snapshotBefore === null` (điều chuyển `PENDING`/`CANCELLED`) và `requestsReleased` phải `.optional()` cho ảnh chụp DB cũ; (4) Xóa ngay `commitmentToRelease`/`commitmentsReleased` làm gãy FE hiện tại khi Đ1 không sửa FE.
- **Đề xuất lựa chọn:** Tách `transferImpactShape` khỏi `departureImpactShape` (bắt buộc). Owner chốt: **(AF-1)** giữ `@deprecated` tạm cho 2 trường cũ tới khi FE cắt xong, hay **(AF-2)** xóa ngay theo C-8; và chốt `POST /department-transfers` giữ `transferDetailSchema` (chỉ `moneyBack`, `null` khi `snapshotBefore === null`) hay tách `transferRecordedSchema` riêng kèm `grantStage`/`grantSummary`.

#### F-B3. `GrantQueueRepo.queueOf` bỏ sót hoàn toàn `RENEWAL` — gãy cam kết "một định nghĩa" cho `grantStage` (FB-19) `[S7, S8, S9]`
- **Trích dẫn Target:** `§4.7(1)` (`L179–181`: *"Định nghĩa lấy từ một chỗ với hàng việc cấp quyền (`requests/grant-queue/grant-queue.repo.ts`)... Không viết điều kiện thứ hai"*), `VD-45..46` (`L271–272`).
- **Bằng chứng code thật:** `src/modules/requests/grant-queue/grant-queue.repo.ts:7, 108-137` chỉ lọc `GRANT`, `SERVICE_ACCOUNT`, `GROUP_GRANT` (không có `RENEWAL`); ngược lại `src/modules/requests/cancellation/beneficiary-gone-scope.policy.ts:17, 71-85` đưa `RENEWAL` vào `PAID_KINDS` và coi `RENEWAL` ở `AWAITING_EXECUTION` là `hasLiveTask = true` (`provisioningInFlight`).
- **Đề xuất lựa chọn:** Owner chốt quy tắc `grantStage` cho `RENEWAL` (`AWAITING_EXECUTION` → `WAITING_GRANT`, `EXECUTING` → `GRANTING`, và có bổ sung vào `GrantQueueRepo.queueOf` hay tách hàm thuần chung gồm `RENEWAL`).

#### F-B4. Ba nguồn tính chuyển năm (FB-06) dùng 3 cách gán Cost Center khác nhau; thiếu contract `GET /budget-cycles/{year}/carried-over` `[S5, S6, S7, S8, S9]`
- **Trích dẫn Target:** `§4.2(2–3)` (`L121–130`), `VD-10` (`L231`), `VD-16..17` (`L237–238`), `PLAN T5` (`L381–385`).
- **Bằng chứng code thật:** `carriedOverOf` gán theo phòng chịu chi `01/01` (`src/modules/requests/year-start-commitments/year-start-commitments.policy.ts:372-386, 395-406`, `year-start-commitments-batch.service.ts:288`); `keptOfRequests` gán theo Cost Center lúc duyệt (`year-start-carried-over.service.ts:14, 86-94`); khoản chờ gán theo `latest.cost_center_id` (`src/modules/requests/spend/budget-check.repo.ts:271`). Đồng thời `src/modules/budgets/public/budgets.extension-points.ts:14-81` đã có sẵn `PendingSpendContributions` và `CarriedOverContributions` nhưng SPEC vẫn để mở cho coder chọn.
- **Tác động:** Khi có nhân sự điều chuyển, `totals.approved ≠ carriedOverNextYear` (`VD-16` chắc chắn sai); ngoài ra route `GET /budget-cycles/{year}/carried-over?costCenterId=` thiếu đặc tả `costCenterId` bắt buộc/tùy chọn, tên field JSON và kiểu `Money`.
- **Đề xuất lựa chọn:** **(B-CO-1)** Hợp nhất 1 nguồn theo Request qua `CarriedOverContributions` với 1 quy tắc Cost Center duy nhất (Owner chọn) để `carriedOverNextYear`, `pendingCarriedOver` và bảng đối chiếu cộng từ cùng một nguồn; hoặc **(B-CO-2)** Giữ `keptOfRequests` cũ và bỏ ràng buộc `totals.approved === carriedOverNextYear` khi có chuyển phòng. Chốt đủ schema JSON + quy tắc `costCenterId`.

#### F-B5. Cổng `FB-07` (`§4.8`): Race condition Disjoint Locks `[Y]` vs `[Y−1]`, vòng lặp vô hiệu OTP, kẹt liveness `AWAITING_SPEND_SUBMISSION`, và lọt sàn `BELOW_CARRIED_OVER` `[S5, S7, S8, S9]`
- **Trích dẫn Target:** `C-2`, `C-13` (`L45, L55`), `§4.8` (`L184–188`), `VD-47..50` (`L274–277`).
- **Bằng chứng code thật:** `src/modules/budgets/version/version.service.ts:71-81` và `version-issuance.service.ts:77-99, 113-152` chỉ khóa `[version.year]` (`Y`) qua `budget-year-lock.repo.ts:13-28`; còn `src/modules/requests/spend/budget-check.service.ts:108, 208-213`, `spend-routing.service.ts:171-192`, `spend-decision.service.ts:211-242` chỉ khóa `[pricing.budgetYear]` (`Y − 1`). `budget-check.repo.ts:290-293` đưa cả `AWAITING_SPEND_SUBMISSION + USES_RESERVE` (việc của `MANAGER`) vào "đang chờ". `version-issuance.service.ts:77-99` (`issueCode`) chưa kiểm `PENDING_SPEND_DECISIONS` trước khi gửi OTP, và cả `send`/`issue` không kiểm lại `BELOW_CARRIED_OVER` (`version-decision-judge.service.ts:35, 56-57`).
- **Tác động:** (1) TOCTOU cho phép Request năm `Y−1` lọt vào `SPEND_APPROVAL` hoặc duyệt tăng `carriedOver` song song lúc `issue`; (2) Cửa sổ chờ OTP nhiều phút giữa `issueCode` → `issue` dễ làm OTP vừa cấp bị vô hiệu liên tục; (3) Trưởng phòng giữ `AWAITING_SPEND_SUBMISSION` hoặc Request chảy vào tháng 12 gây bế tắc ban hành ngân sách; (4) `C-2` vs `C-13` ngược chính sách: duyệt xong khoản chờ khiến phiên bản thấp hơn `carriedOver` vẫn gửi/ban hành được.
- **Đề xuất lựa chọn:** Owner chọn giữa **(PA-A)** Đóng băng mềm tại mốc `send` (cắt vòng lặp OTP, giữ liveness); **(PA-B)** Khóa `[Y−1, Y]` theo thứ tự chuẩn tại `send`/`issue` + fail-fast ở `issueCode` + loại `AWAITING_SPEND_SUBMISSION` khỏi 409 + kiểm lại sàn `BELOW_CARRIED_OVER` ở `send`/`issue`; hoặc **(PA-C)** Hạ nhẹ `FB-07` thành kiểm sàn đệm (`base + reserve >= carriedOver + pendingCarriedOver` / Reserve Escrow) hoặc cảnh báo không khóa chéo `Y − 1`.

#### F-B6. Migration T3 (`term_no_long_term`): nổ trigger `access_request_lines_guard` (`55000`), sót `access_request_line_amounts` / `NEW_SOFTWARE` / `DRAFT`, và lệch `firstMonthOf` & luật hạn `31/12` `[S5, S6, S7, S8, S9]`
- **Trích dẫn Target:** `§4.3(4)` (`L145–153`), `VD-27..30` (`L250–253`), `PLAN T3` (`L364–367`).
- **Bằng chứng code & migration thật:**
  - `prisma/migrations/20261024130100_requests_group_lines/migration.sql:211-214`: trigger `access_request_lines_guard` ném `55000 (access_request_lines_ended)` với mọi `UPDATE` dòng `COMPLETED`.
  - `src/modules/requests/year-start-commitments/year-start-commitments.policy.ts:81-86, 145-153`: `GROUP_GRANT` tính chuyển năm từ `access_request_line_amounts (held = false)`, không phải `access_requests.next_year_amount_minor`.
  - `src/core/term-limit.ts:4-7, 19-20, 239-251`: cộng `N` tháng trừ 1 ngày (`15/06 + 7 tháng = 14/01`, `10/10 + 3 tháng = 09/01`), mâu thuẫn `expected_end_date = 31/12`.
  - `src/modules/requests/grant/seat-release.policy.ts:44-52, 96-101` (`firstMonthOf` với `expected_end_date = 31/12` và `amountMonths = 1` hiểu nhầm là tiền tháng 12); `renewal-boundary.service.ts:76, 102`; `prisma/migrations/20261020190100_licensing_assignments/migration.sql:50-52` (CHECK `expected_end_date >= valid_from`).
  - `NEW_SOFTWARE` trước khi gắn gói có `plan_id IS NULL`; `DRAFT` có `submitted_at IS NULL`; Request cấp từ năm trước (`granted_on` 2025) tính `13 − tháng` sai năm.
- **Đề xuất lựa chọn:** Owner chọn **(PA-A — Tối giản, giữ bất biến lịch sử)** chỉ khóa `license_assignments.expected_end_date = 31/12` (làm `seatCountsOn` vào `01/01` tự động trả `0` cho cả `GROUP_GRANT`) + chỉ sửa Request *chưa kết thúc* (kèm `access_request_line_amounts`, `NEW_SOFTWARE`, loại `DRAFT`), chỉnh `VD-27` hoặc dựa vào seed Đ7; hoặc **(PA-B)** mở ngoại lệ trigger hẹp `expected_end_date: NULL → NOT NULL`, cập nhật `access_request_line_amounts`, tách nhánh năm trước, và chốt rõ với `D12-3b` + `firstMonthOf`.

#### F-B7. `renewalSubmitSchema` & `renewalTermMonthsOf` làm `VD-26` chết `422 VALIDATION_ERROR` `[S7, S9]`
- **Trích dẫn Target:** `C-4` (`L47`), `§4.3(1b, 2)` (`L136–139`), `VD-26` (`L249`), `PLAN T2` (`L357–358`).
- **Bằng chứng code thật:** `src/modules/requests/renewal-request/renewal-request.dto.ts:14-33` (`.refine((body) => (body.longTerm === undefined) !== (body.extensionMonths === undefined))` chặn body không gửi cả hai trường trước khi vào service); `renewal-request.policy.ts:100-111` (trả `null` cho `K2`/`K5` khi bỏ trống `extensionMonths`); `renewal-request-writer.service.ts:70, 77, 94`.
- **Đề xuất:** Bổ sung 3 tệp `renewal-request.*` vào `PLAN T2`, sửa `.refine(...)` cho phép bỏ trống cả hai (chỉ cấm gửi đồng thời `longTerm: true` và `extensionMonths`), đồng bộ `renewalTermMonthsOf` và writer dùng `defaultTermMonths(termStart)` (giữ `12` cho `K1` năm).

#### F-B8. `BM-10` (`§4.4` / `T6`): vỡ `pnpm arch:check`, thiếu `ObjectStoragePort.readObjectBytes`, hổng IDOR/DB-lock/DoS, thiếu dấu hiệu nhận diện tệp & mâu thuẫn 6 mã `422` vs gom lỗi `[S5, S6, S7, S8, S9]`
- **Trích dẫn Target:** `C-6`, `C-10` (`L49, L52`), `§4.4` (`L155–171`), `§5.3` (`L211–212`), `PLAN T6` (`L387–392`), `VD-31..41` (`L255–269`).
- **Bằng chứng code thật:**
  - `scripts/arch/tiers.cjs:8, 17-25` & `.dependency-cruiser.cjs:18-29, 74-83`: `same-tier-budgets` + `public-door-only` cấm tuyệt đối `budgets` import `data-import` (`employee-import-xlsx.service.ts`).
  - `src/infrastructure/object-storage/object-storage.port.ts:36-50`: chỉ có `readPrefix(key, length)`, **không có** hàm đọc full bytes.
  - `src/modules/budgets/attachment/proposal-attachment-binder.service.ts:30-35`, `budget-attachment-expiry.service.ts:53-73`, `proposal-sender.service.ts:61-98`, `parameter-definitions.policy.ts:273` (`DOCUMENT_MAX_SIZE_MB = 50 MB`).
- **Tác động:** (1) `PLAN T6` chắc chắn vỡ `arch:check`; (2) `form-check` thiếu kiểm `organizationId`/`target`/`status`/`uploadedByEmployeeId` → lỗ hổng **IDOR** đọc BM-10 phòng khác; (3) Parse S3/ExcelJS trong DB lock (`cycles.lockByYear`/`yearLock`) dễ treo lock hoặc nổ 500 khi `expire`/`discard` xóa file song song, và thiếu chặn sparse-sheet DoS; (4) Không định nghĩa cách phân biệt BM-10 với `.xlsx` phụ lục trong 1–10 tệp; (5) 6 mã `422` khác `details` mâu thuẫn với *"gom hết lỗi rồi trả một lần"*, thiếu tên khóa JSON cho `formLines`, `problems[]`, `details.rows[]`.
- **Đề xuất:** Trích `.xlsx` parser + zip/sparse-sheet guards sang `src/infrastructure/spreadsheet/`; thêm `readObjectBytes(key, maxBytes, ifMatchEtag?)` vào `ObjectStoragePort`; parse **ngoài** DB transaction và khóa bằng `etag` (`copyIfMatch`); siết ownership/status ở `form-check`. Owner chốt: dấu hiệu nhận diện BM-10 (sheet `'BM-10'` / header vs trường `formAttachmentId`), gom 6 mã về 1 mã `PROPOSAL_FORM_INVALID` + `problems[]` hay giữ 6 mã dừng theo pha, và chốt lược đồ JSON.

#### F-B9. Đứt gãy cấu trúc `SPEC 1.2 → PLAN 1.2 → §8 Kiểm thử` & thiếu `§3` Hiện trạng cho F và FB-07 `[S6, S7, S9]`
- **Trích dẫn Target:** `§3` (`L58–95`), `§4.7–§4.8` (`L177–188`), `§6` (`L229–281`), `§8` (`L312–317`), `PLAN` bảng (`L342–343`) vs chi tiết `T4` (`L369–376`), `T5` (`L378–385`), `PROMPT` (`L404–405`).
- **Tác động:** Chi tiết `T4` bỏ sót trọn `§4.7` (`grantStage`, `grantSummary`, `VD-45..46`) và `VD-4..7`; chi tiết `T5` bỏ sót trọn `§4.8` (`send`/`version-issuance`, `409 PENDING_SPEND_DECISIONS`, `VD-47..50`); `§3` thiếu Hiện trạng cho F và FB-07; `§4.7(2)` thiếu công thức tường minh của `willCancel` và `itCheck`; `§8` bỏ sót nhóm E (`VD-42..44`), thiếu tích hợp cho `VD-31..36` và `VD-19..26`, và `§6` thiếu 5 `VD-n` cho các nhánh đã nêu ở `§4` (`version-baseline-creation`, `cycle.dto.ts` `pendingCarriedOver`, IT đánh giá không gửi `termMonths`, `access_request_lines.expected_end_date`, Request cùng năm Y không chặn).
- **Đề xuất:** Bổ sung đầy đủ các mục khuyết vào `SPEC 1.3` và `PLAN 1.3` trước khi giao code.

#### F-B10. Bẫy thực thi nhánh, Migration (`pnpm prisma:generate`, timestamp `> 20261216000000`) & 9 đột biến `MUT-n` không chạy được bằng unit local `[S7, S9]`
- **Trích dẫn Target:** `PLAN T3` (`L366`), `PLAN T6` (`L391`), `PLAN T7` (`L397`), `PROMPT` (`L417–425`, `L443–445`, `L458–462`).
- **Bằng chứng code thật:** `src/modules/requests/access-request/access-request.policy.ts:254` (`isK1AnnualPlan` vẫn còn → `don-code` Pha A1 chưa merge); `scripts/verify/merged-migrations.txt:323` (`20261216000000_w8_invoice_reconciliation_snapshot`); `test/gates/migration-order.gate-spec.ts:31-36`; `docs/reviews/packages/don-code-2026-12-12/SPEC.md:99-111` (A2 đặt dải `20261231001000..1700`); `.claude/skills/create-migration/SKILL.md:20` (mâu thuẫn `PROMPT` cấm Docker).
- **Tác động:** (1) Tách nhánh ngay bây giờ sẽ vi phạm `D12-39`; (2) `T6` sửa Prisma schema thiếu `pnpm prisma:generate` sẽ làm `typecheck` lỗi; (3) Đặt timestamp ngày hiện tại `20261213...` vỡ ngay `migration-order.gate-spec.ts`, hoặc đụng dải A2 khi rebase; (4) `MUT-4, 5, 8, 9, 10, 16, 17, 21, 22` thực chất là CI-only / SQL raw, không thể giết bằng unit spec trên máy như `PLAN T7` ghi.
- **Đề xuất:** Chỉ bắt đầu sau khi A1 merge; chốt dải timestamp migration rõ ràng; thêm `pnpm prisma:generate` vào `T6`/`PROMPT`; phân tách danh sách `MUT-n` chạy local unit vs CI-only trong `PLAN T7`.

#### F-B11. Mâu thuẫn thẩm quyền `PROMPT` Luật 1 vs Luật 11 (`OVERNIGHT-DECISIONS.md`) và thiếu đặc tả `details` / câu `en` `[S6, S7, S8, S9]`
- **Trích dẫn Target:** `C-5` (`L48`), `§4.3(3)` (`L141–142`), `§4.8` (`L188`), `VD-17` (`L238`), `VD-43` (`L280`), `PROMPT` Luật 1 (`L432`) & Luật 11 (`L449–451`); `DECISIONS.md §3` (`L50`).
- **Bằng chứng code thật:** `src/app/messages/requests-need.messages.ts:184-190` (bắt buộc đủ `vi`, `en`, `rawEnDefaults`).
- **Tác động:** `PROMPT` Luật 11 cho coder tự chọn *"phương án an toàn nhất"* khi chạy qua đêm, mâu thuẫn Luật 1 và `DECISIONS.md §3` (cấm tự quyết), đặc biệt nguy hiểm khi SPEC còn chữ *"hoặc"* (`L121`, `L381`). Đồng thời `§4.3(3)` thiếu câu `en`, `§4.8` `details.requests[]` thiếu tên khóa JSON, và `VD-17`/`VD-43` thiếu `code` lỗi cụ thể (trái PROMPT Luật 4).
- **Đề xuất:** Bổ sung câu `en` chuẩn, tên khóa JSON cho `details.requests[]`, `code` lỗi ở `VD-17`/`VD-43`; chốt hết chữ *"hoặc"* trong SPEC và thu hẹp/gỡ quyền tự quyết ở Luật 11.

---

### 🟡 Major (12)

#### F-M1. `A` — "Một phép tính" nằm trên 2 module (`requests` + `budgets`) và lỗi `currentYear` cuối tháng 12 `[S5, S8]`
- **Trích dẫn:** `SPEC §4.1(1)` (`L101–104`), `PLAN T4` (`L371–372`); `src/modules/requests/grant/seat-release.service.ts:285-300`, `src/modules/budgets/public/budgets.api.ts:82-93`.
- **Chi tiết:** `afterTransferEffective` dùng `budgets.lockSeatCommitments` (có khóa) và cap số còn giữ nằm trong hàm ghi `budgets.releaseForRequest` → cần tách `readSeatCommitments` + hàm thuần `capReleaseToRemaining` bên `budgets` và truyền `fiscalYearOf(effectiveOn)` thay cho `currentYear` ngày gọi preview.

#### F-M2. `api-collection-contract.gate-spec.ts` khóa `commitmentsReleased` & `PLAN T4` dẫn sai file test mẫu `[S7, S9]`
- **Trích dẫn:** `SPEC §4.1(4)` (`L110–112`), `§4.4(5)` (`L170–171`), `PLAN T4` (`L376`), `PLAN T6` (`L391`); `test/support/api-collection-registry-nested-mf3b.ts:20-32`, `test/support/api-collection-registry-events-mf3b.ts:18-28`, `test/integration/personnel/transfer-impact.integration-spec.ts:132-236`, `src/modules/budgets/budget/budget.dto.ts:163-194`.
- **Chi tiết:** Bỏ `commitmentsReleased` / thêm `moneyBack` và thêm `formLines` vào `proposalSummarySchema` phải cập nhật registry nested arrays + kiểm `detail-reuse` gate; `test/flows/mf3-transfer.flow-spec.ts` không chứa các assertion điều chuyển này (chúng ở `transfer-impact.integration-spec.ts`).

#### F-M3. `F` (`FB-19`) chưa có bằng chứng đối chiếu gốc "1 vs 2" và `grant-queue.dto.ts` mặc định kèm `DONE` `[S5]`
- **Trích dẫn:** `SPEC §4.7` (`L177–182`); `src/modules/organization/department/department-member-query.service.ts:59`, `src/modules/requests/grant-queue/grant-queue.dto.ts:19`.
- **Chi tiết:** `TONG-HOP-VIEC` nghi lệch từ màn thành viên phòng, trong khi D12-21 chọn hàng việc IT (mặc định liệt kê cả `DONE`). Cần xác nhận nguồn gây lệch "1 vs 2" trên màn hình hội đồng thấy (`unverified`).

#### F-M4. `B` (`FB-06`) chưa giải thích được "62 − 3 ≠ 55" trong `NoteGhiAm.md:96` `[S5]` *(unverified)*
- **Trích dẫn:** `SPEC §3 B` (`L79–83`), `NoteGhiAm.md:96`, `TONG-HOP-VIEC.md:61`.
- **Chi tiết:** DTO màn ngân sách 2026 không có trường năm sau; chưa đối chiếu rõ mỗi màn hình hội đồng nhìn thấy gọi trường API nào để ra `62` và `55.036.000` (`unverified`). Cần bổ sung bảng ánh xạ màn ↔ trường API + VD tái hiện.

#### F-M5. `B` — Lệch `queryPending` sau `01/01`, `version-adjustment-creation`, IDOR `403/404` & hiệu năng `GET /carried-over` `[S5, S7]`
- **Trích dẫn:** `SPEC §4.2(1–3)` (`L117–130`), `VD-17` (`L238`); `src/modules/requests/spend/budget-check.repo.ts:270-296`, `src/modules/budgets/version/version-adjustment-creation.service.ts:49-50`, `src/modules/requests/year-start-commitments/year-start-carried-over.service.ts:56-99`, `src/modules/budgets/budget/budget-facts.service.ts:140-157`.
- **Chi tiết:** (1) Sau `01/01`, `queryPending` dùng `GREATEST(y.year, cur.year)` có nguy cơ đếm trùng với `pendingCarryOf` (`budget_year = year - 1`); (2) Chưa chốt `version-adjustment-creation` có chịu `BELOW_CARRIED_OVER` không; (3) Với `MANAGER`, phải kiểm `403` trước `404` chống dò UUID; (4) `keptOfRequests` quét toàn tổ chức theo batch 100 dòng mỗi trang → cần đẩy lọc `costCenterId` xuống query và chốt thứ tự sort cố định.

#### F-M6. Sàn chuyển năm cứng + trần năm khóa sau hạn nộp → có thể bế tắc `[S5]`
- **Trích dẫn:** `SPEC §4.2(1)` (`L117–120`); `src/modules/budgets/version/version.service.ts:81`, `version-decision-judge.service.ts:80`, `src/modules/budgets/cycle/budget-cycles.controller.ts:154`.
- **Chi tiết:** Nếu `Σ carriedOver` vượt trần năm sau khi trần đã khóa ở hạn nộp, Finance vừa bị chặn sửa xuống dưới `carriedOver`, vừa bị chặn vượt trần, vừa không sửa được trần → bế tắc toàn cục. Cần Owner chốt cảnh báo chỗ trống trần năm sau khi duyệt Request hoặc lối thoát sửa trần có lý do + audit.

#### F-M7. `C` — Thiếu ngoại lệ `K1` năm/`fixedTermPerson`/`NEW_SOFTWARE`, đổi ngầm `K1` tháng (`VD-21`), và bỏ sót điểm gọi trong `PLAN T2` `[S5, S6, S7, S9]`
- **Trích dẫn:** `C-4` (`L47`), `§4.3(1–3)` (`L134–144`), `§5.2` (`L206`), `VD-18..26a` (`L240–249`), `PLAN T2` (`L355–362`).
- **Bằng chứng code thật:** `src/core/term-limit.ts:66-69, 128-142, 191-205`, `src/modules/requests/access-request/request-facts.service.ts:277-285, 328`, `group-submission-facts.service.ts:120-126, 182-189`, `access-request.errors.ts:112-113`, `assessment.dto.ts:48`, `group-request.dto.ts:34`, `request-ticket.dto.ts:94`, `spend-submission.policy.ts:67`, `src/cli/seed/fixture/shared-demo-v5/requests-extra.ts:22-94`.
- **Chi tiết:** (1) `defaultTermMonths` phải bỏ qua `K1` năm (`referenceCommitmentMonths === 12`) để không nổ `K1_ANNUAL_TERM_FIXED`, ghi rõ hành vi với `NEW_SOFTWARE` và `fixedTermPerson` (`INV-07` cắt theo `contractEndDate`); (2) Ghi nhận tường minh ở `§2.2`/`§5.2` việc `K1` tháng cũng điền mặc định (hiện chỉ xuất hiện ngầm ở `VD-21`); (3) Bổ sung các file bị sót vào `PLAN T2` (`access-request.errors.ts`, `requests-extra.ts`, `group-submission-facts.service.ts`, các DTO).

#### F-M8. `C` — SPEC §4.3(4) ("Không đụng cam kết năm nay") mâu thuẫn `DECISIONS.md D12-3b` ("tính lại tổng tiền theo số tháng đó") `[S5, S7, S8]`
- **Trích dẫn:** `SPEC §3 C` (`L86`), `§4.3(4)` (`L152`); `DECISIONS.md D12-3b` (`L11`); `src/modules/requests/repricing/pricing.policy.ts:229-233`.
- **Chi tiết:** Cần Owner xác nhận giữ cam kết năm nay hay tính lại theo `D12-3b` và kiểm chứng số tháng thực tế của `pricing.policy.ts` khi `endDate = null`.

#### F-M9. `D` — Chi tiết parse BM-10 (sheet `'BM-10'`, cột `A`/`F`, số thập phân, cột trống, headcount) & câu hỏi tối giản `form-check`/headcount `[S6, S7, S8]`
- **Trích dẫn:** `C-10` (`L52`), `§4.4(1, 2b, 4, 5)` (`L157–171`); `src/modules/policies/import-template/import-template.service.ts:72-100, 128-139`, `src/modules/budgets/proposal/budget-proposal-template.policy.ts:10-18, 66, 69-77, 96`, `src/modules/organization/public/organization-read.api.ts:367-384`, `src/modules/budgets/budget/budget-facts.service.ts:151-157`.
- **Chi tiết:** Chốt đọc sheet `'BM-10'` (`totalLabel` ở cột `A`, `SUM` ở cột `F`), chặn rõ chuỗi thập phân (vd. `"100.5"`), danh sách cột bắt buộc vs cho phép trống (`Gói`, `Lý do`), và tiêu chí đếm headcount 1 lần qua `OrganizationReadApi.getDepartmentMemberIds` (hoặc Owner chọn phương án tối giản `D-1`/`D-2` hoãn `SEATS_OVER_HEADCOUNT` / `form-check` sang Đ1b).

#### F-M10. `E` — `PLAN T1` liệt kê sai file test và bỏ sót 4/5 file test thật khóa `25` `[S5, S7, S9]`
- **Trích dẫn:** `SPEC §4.5` (`L175`), `PLAN T1` (`L350–351`); `test/integration/budgets/budget-cycle-reserve-share.integration-spec.ts:12, 43`, `test/integration/operating-parameters/operating-parameters-http.integration-spec.ts:225-231`, `src/modules/budgets/cycle/cycle-reserve.service.spec.ts:13`, `cycle.policy.spec.ts:60, 65`, `cycle.service.spec.ts:92`.
- **Chi tiết:** `parameter-definitions.policy.spec.ts:57, 103` chỉ test `25` của key khác; cần thay bằng đủ 5 file thật ở trên. Đồng thời xác nhận trên VPS (`unverified`) có bản ghi Super Admin ghi đè `SHARED_POOL_RESERVE_CAP_PERCENT` không (nếu có thì đổi default không đổi giá trị runtime).

#### F-M11. Trần `MAX_FILES_PER_DIRECTORY = 25` (`module-layout.gate-spec.ts`) tại 4 thư mục chạm `T4/T5` `[S7, S8, S9]`
- **Trích dẫn:** `PLAN T4` (`L374–375`), `PLAN T5` (`L380–385`), `PROMPT` Luật 4–5 (`L438–439`); `test/gates/module-layout.gate-spec.ts:26, 117–127`.
- **Chi tiết:** Đếm trực tiếp: `budgets/budget/` (**25/25**), `requests/year-start-commitments/` (**25/25**), `personnel/transfer-grace/` (**25/25**), `budgets/version/` (**24/25**). Chỉ đạo đặt file mới/unit spec cạnh file cũ sẽ vỡ `pnpm test:gates` → cần chỉ định sẵn thư mục con trong `PLAN 1.3`.

#### F-M12. Gates `user-messages`/`OpenAPI`, `MUT-13` sống sót, tương tác `isK1AnnualPlan`, bất nhất mã việc/thuật ngữ & cân nhắc tách pha Đ1/Đ1b `[S6, S7, S8, S9]`
- **Trích dẫn:** `TARGET` `L3, L5, L16, L19, L124–125, L211–212, L249, L299, L325, L402, L433–440, L452, L468`; `src/app/messages/app-user-messages.ts:12-20`, `test/support/user-messages-scope.ts`, `test/support/openapi-example-route-codes-budgets.ts`, `src/modules/requests/access-request/access-request.policy.ts:254`.
- **Chi tiết:** (1) Bổ sung `budgets.messages.ts` (đăng ký ở `app-user-messages.ts`) + `@ApiErrorResponses` + `openapi-example-route-codes-budgets.ts` cho 7 mã lỗi `BUDGET.*` (kể cả `version-issuance.controller.ts` cả 2 endpoint); (2) Cố định `today = 15/12/2026` ở `VD-26` để giết `MUT-13` và bổ sung `MUT-n` cho `K5`, `AWAITING_SPEND_SUBMISSION`, `version-baseline-creation`, cùng năm Y; (3) Nhắc coder không gọi `isK1AnnualPlan` (bị `don-code` X-9 xóa); (4) Đổi mã cũ `T-01..T-04`/`T-04b`/`T-04c` sang `FB-xx`, bổ sung `D12-11..D12-23`, mô tả tiếng Anh OpenAPI cho `pendingCarriedOver`, thống nhất tiền tố mã lỗi, bổ sung bảng giải thích ngắn `K1–K5`/thuật ngữ tài chính; (5) Cân nhắc với Owner phương án tách pha `P-1` (giữ `E + C + A/F + B cơ bản` trong Đ1, đẩy `BM-10` / `FB-07` sang Đ1b) vs `P-2` (giữ đủ `A–F` đã tối giản).

---

### 🟢 Nit (6)

- **F-N1 (Demo cũ `C-7`/`VD-6`):** Ca demo điều chuyển cũ (`484936e9…`, `unverified`) sẽ hiển thị `—` ở 2/3 dòng `moneyBack` → phụ thuộc seed lại ở Đ7 `[S5]`.
- **F-N2 (Cấu trúc đánh số & tiêu đề):** Đảo thứ tự `§4.5 → 4.7 → 4.8 → 4.6`, `§5.2` chèn `F` giữa `B` và `C`, `C-9` đặt sau `C-13`, `VD-26a` trước `VD-26`, `VD-45..50` trước `VD-42..44`; hai tiêu đề `###` rỗng nối tiếp ở `L400–402`; tiêu đề `PROMPT` (`L402`) thiếu `PROMPT 1.2` (Luật 12); câu dẫn `§1` (`L11`) vẫn ghi *"bốn chỗ và một tham số"* (5 việc thay vì 6); đường dẫn rút gọn ở `L411` `[S5, S6, S7]`.
- **F-N3 (Sai tên interface & hash):** `TARGET:121` viết `CarriedOverContribution` (thiếu `s` so với `CarriedOverContributions` trong `budgets.extension-points.ts:57`); đầu SPEC (`L7`) ghi `origin/dev` `cd7b42952` thay vì `24416dd7f` `[S5, S7]`.
- **F-N4 (Dọn chữ cũ trong code T2 & T6):** Comment lỗi thời ở `src/modules/requests/access-request/access-request.dto.ts:263`; thiếu nhắc đánh dấu `deprecated` cho `longTerm` ở `PLAN T2`; mô tả OpenAPI cũ `"there are no lines"` ở `src/modules/budgets/proposal/budget-proposals.controller.ts:101, 160` `[S6, S7]`.
- **F-N5 (UX BM-10 & quy trình `MUT-n`):** BM-10 bắt nhập 1 con số ở 2 nơi (`formTotal` và `amount` — có thể cân nhắc cho trống `amount` lấy `formTotal`, cần Owner); cân nhắc thu gọn 22 `MUT-n` thủ công về các đột biến có rủi ro logic cao `[S5, S8]`.
- **F-N6 (Văn phong & tài liệu phụ):** `src/modules/budgets/README.md:226` còn ghi 25 %; kiểm tra seed `D12-5`; hiệu chuẩn các câu khẳng định tuyệt đối (`§4.1(1)` tham số `tx`, `§5.1` *"quyền đọc"* → *"phân quyền truy cập"*), thay văn phong thông tục (*"chữ AI"*, *"số gõ tay"*, *"Phải chết bởi"*), tách số liệu VPS `unverified` khỏi `VD-1` `[S5, S7]`.

---

## 3. Các điểm đã được xác nhận ĐẠT

- **Hướng giải quyết cốt lõi đúng góp ý hội đồng:** Gom `moneyBack` 3 dòng (`A`), bỏ "Dùng lâu dài" (`C`), tăng trần kho 30 % (`E`) giải quyết trực diện các phản ánh chính mà không tối ưu hóa sớm.
- **Chuỗi lệnh kiểm nhanh & CI khớp codebase thật:** `be-quick-check` (`typecheck → lint → arch:check → rules:check → test:gates → openapi:export → jest <spec>`), `gh workflow run ci.yml --ref feat/d1-so-lieu` và `nightly.yml -f ref=<SHA 40 ký tự>` khớp 100% với `package.json`, `scripts/dev/export-openapi.ts` và `.github/workflows/`.
- **Gói dọn code Pha A không xung đột trực tiếp với logic cốt lõi Đ1** (ngoại trừ việc `isK1AnnualPlan` sẽ bị xóa nên Đ1 không được gọi, và số dòng `file:line` dịch chuyển sau khi Pha A merge).

---

## 4. Tóm tắt 7 nhóm quyết định cần Owner chốt trước khi viết `SPEC 1.3 / PLAN 1.3 / PROMPT 1.3`

*(Báo cáo chỉ nêu lựa chọn, không tự quyết lựa chọn nghiệp vụ.)*

1. **`FB-07` (`F-B5`, `F-M6`):** Chọn phương án tránh TOCTOU/kẹt OTP & liveness cuối năm — **(A)** đóng băng mềm tại mốc `send`, **(B)** khóa `[Y−1, Y]` + loại `AWAITING_SPEND_SUBMISSION` + kiểm lại sàn `BELOW_CARRIED_OVER` ở `send`/`issue`, hay **(C)** hạ nhẹ thành kiểm sàn đệm / cảnh báo không khóa chéo `Y−1`? Đồng thời chốt lối thoát khi `Σ carriedOver > trần năm` sau hạn nộp.
2. **DTO Điều chuyển `A`/`F` (`F-B2`, `F-B3`):** Chọn **(AF-1)** giữ `@deprecated` tạm cho `commitmentToRelease`/`commitmentsReleased` (an toàn cho FE) hay **(AF-2)** xóa ngay theo C-8; chốt `POST /department-transfers` giữ `transferDetailSchema` hay trả kèm `TransferImpact`/`grantStage`; chốt ánh xạ `grantStage` cho `RENEWAL`.
3. **Nguồn chuyển năm `B` (`F-B4`, `F-M4`, `F-M5`):** Chọn **(B-CO-1)** hợp nhất 1 nguồn theo Request qua `CarriedOverContributions` với 1 quy tắc Cost Center duy nhất (phòng chịu chi 01/01 vs lúc duyệt) hay **(B-CO-2)** chấp nhận lệch khi có chuyển phòng; chốt `costCenterId` bắt buộc/tùy chọn trên `GET /budget-cycles/{year}/carried-over` và xác nhận `version-adjustment-creation`.
4. **Luật hạn & Migration `C`/`T3` (`F-B6`, `F-M7`, `F-M8`):** Chọn **(PA-A)** chỉ khóa `license_assignments.expected_end_date = 31/12` + sửa Request chưa kết thúc (không đụng trigger `access_request_lines_guard`) hay **(PA-B)** mở ngoại lệ trigger hẹp + đồng bộ `access_request_line_amounts` + xử lý `firstMonthOf`; chốt giữa *"không đụng cam kết năm nay"* vs `D12-3b` (*"tính lại tổng tiền"*); chốt có đổi `term-limit.ts` cắt đúng `31/12` (`QĐ-104a`) hay giữ `13 − tháng` và xác nhận `K1` tháng (`VD-21`) / `fixedTermPerson` (`INV-07`).
5. **Phạm vi & thiết kế `BM-10` (`F-B8`, `F-M9`):** Chốt dấu hiệu nhận diện BM-10 trong 1–10 tệp (sheet `'BM-10'` / tiêu đề vs tách trường `formAttachmentId`), giữ 6 mã `422` dừng theo pha hay gộp 1 mã `PROPOSAL_FORM_INVALID` + `details.problems[]`, và giữ ngay hay hoãn `POST /budget-proposals/form-check` / cảnh báo `SEATS_OVER_HEADCOUNT`.
6. **Phân pha triển khai (`F-M12`):** Giữ trọn `A–F` trong Đ1 (đã đơn giản hóa sau các chốt trên — `P-2`) hay tách `D (BM-10)` / `FB-07` sang Đ1b (`P-1`) để bảo vệ tiến độ trước buổi bảo vệ lần 2?
7. **Kỷ luật thực thi & xác minh VPS (`F-B10`, `F-B11`, `F-M4`, `F-M10`):** Xác nhận thu hẹp/gỡ quyền tự chọn ở `PROMPT` Luật 11 (`OVERNIGHT-DECISIONS.md`); xác nhận thứ tự merge giữa `don-code` A1/A2 và Đ1 để chốt dải timestamp migration; kiểm chứng độc lập trên VPS các số liệu đang ở trạng thái `unverified` nếu cần dùng làm căn cứ giải trình hội đồng.
