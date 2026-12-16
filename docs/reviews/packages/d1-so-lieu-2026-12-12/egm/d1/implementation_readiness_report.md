# Báo cáo EGM Stage 9 — Implementation Readiness Review (`implementation_readiness_report.md`)

- **Gói mục tiêu:** `D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/TARGET-d1-so-lieu-2026-12-12.md` (`SPEC 1.2` dòng `1..327`; `PLAN 1.2` & `PROMPT-NEON` dòng `328..470`)
- **Codebase đối chiếu:** `D:/FPT/FALL2026/Code/coord-1204` (`origin/dev` `24416dd7f` / `HEAD` `de8004b05`)
- **Ngữ cảnh đầu vào:** Stage 5 (`zoom_out_report.md`), Stage 6 (`comprehension_report.md`), Stage 7 (`critic_report.md`), Stage 8 (`intermediate_zoom_out_report.md`)
- **Trạng thái số liệu VPS:** Mọi số liệu VPS trong `SPEC §3` (`484936e9…`, `1.000.000 / 1.013.710 / 2.013.710`, `62.005.000`, `54.996.000`, `50 Request`) giữ nguyên nhãn **`unverified`**.

---

## 1. Phán quyết Readiness: **NO-GO**

**Không thể giao coder (Neon) thực thi ngay từ `PLAN 1.2 + PROMPT-NEON`.**

Nếu giao Neon chạy tuần tự `T1 → T7` (đặc biệt ở chế độ chạy một mình qua đêm theo `PROMPT` Luật 11, `L449–451`), coder sẽ bị chặn ngay trong những giờ đầu tiên vì:
1. **Điều kiện tiên quyết nhánh chưa thỏa:** `chore/don-code` Pha A1 chưa merge vào `origin/dev` (kiểm tra `src/modules/requests/access-request/access-request.policy.ts:254` vẫn còn `isK1AnnualPlan`).
2. **`PLAN 1.2` mất đồng bộ nghiêm trọng với `SPEC 1.2`:** Bỏ sót hoàn toàn `§4.7` (`FB-19`) khỏi chi tiết `T4` và `§4.8` (`FB-07`) khỏi chi tiết `T5`.
3. **Bẫy gãy cổng kỹ thuật chắc chắn xảy ra:** `T6` chỉ đạo import từ `data-import` (chắc chắn vỡ `pnpm arch:check`), `T3` cập nhật `access_request_lines` ở trạng thái `COMPLETED` (chắc chắn nổ trigger `access_request_lines_guard` `55000`), `T4/T5` đụng 3 thư mục đang kịch trần `25/25` file và 1 thư mục `24/25` file (`module-layout.gate-spec.ts`), `T6` thiếu `pnpm prisma:generate`, và `T3/T6` chưa cảnh báo timestamp `> 20261216000000` (cũng như dải `20261231001000..1700` của `don-code` A2).
4. **Hàng loạt chi tiết contract/schema/logic bị bỏ ngỏ** buộc coder phải tự đoán (payload `formLines`, `problems[]`, `details.rows[]`, `details.requests[]`, câu `en` của `ACCESS_REQUEST.TERM_LONG_TERM_NOT_ALLOWED`, `ObjectStoragePort`, `POST /department-transfers`, `RENEWAL` ở `grantStage` và `renewalSubmitSchema`, extension point `CarriedOverContributions`).
5. **Kế hoạch `MUT-1..22` ở `T7` không khớp thực tế kiểm thử:** `PLAN T7` (`L397`) yêu cầu chạy tất cả bằng unit spec cạnh file, trong khi ít nhất 9 đột biến gắn với `VD-n` chỉ có ở CI integration hoặc SQL raw.

---

## 2. Bảng đánh giá sẵn sàng từng Task (`T1 → T7`)

| Task | Phạm vi | Trạng thái | Tóm tắt điều kiện chặn / khoảng trống triển khai |
| --- | --- | --- | --- |
| **T1** | `§4.5` Trần kho `30 %` | 🟡 **Gần sẵn sàng** | Đổi hằng số trong `parameter-definitions-budget.types.ts` làm được ngay, nhưng `PLAN T1` (`L350`) liệt kê sai `parameter-definitions.policy.spec.ts` (khóa `25` của key khác) và bỏ sót **4/5 file test thật** khóa `25` (`C7-M8`). Cần rà thêm `budgets/README.md:226` và xác nhận seed nếu có. |
| **T2** | `§4.3(1–3)` Bỏ "Dùng lâu dài" | 🔴 **Bị chặn** | (1) `don-code` Pha A1 chưa merge (`D12-39`). (2) `renewalSubmitSchema` (`renewal-request.dto.ts:30`) `.refine(...)` chặn `VD-26` ngay tầng DTO; `PLAN T2` bỏ sót `renewal-request.*`, `access-request.errors.ts`, `requests-extra.ts`. (3) Thiếu câu `en` của `ACCESS_REQUEST.TERM_LONG_TERM_NOT_ALLOWED`. (4) Chưa chốt ngoại lệ `K1` năm (`referenceCommitmentMonths === 12`), `NEW_SOFTWARE` (`assessProposal`), và `fixedTermPerson`. |
| **T3** | `§4.3(4)` Migration dữ liệu cũ | 🔴 **Bị chặn** | (1) Nổ trigger `access_request_lines_guard` (`55000`) khi sửa dòng `COMPLETED`. (2) Bỏ sót `access_request_line_amounts (held = false)` cho `GROUP_GRANT`. (3) Bỏ sót `NEW_SOFTWARE` (`plan_id IS NULL`) và `DRAFT`. (4) Xung đột `term_months = 13 − tháng` vs `expected_end_date = 31/12` và `firstMonthOf`/`amountMonths = 1`. (5) Thiếu nhắc timestamp `> 20261216000000` (và tránh đụng dải `20261231001000..1700` của `don-code` A2). |
| **T4** | `§4.1`, `§4.7` Điều chuyển (`moneyBack` + `grantStage`) | 🔴 **Bị chặn** | (1) `PLAN T4` (`L369–376`) **bỏ sót hoàn toàn `§4.7`** (`grantStage`, `grantSummary`, `VD-45..46`). (2) `POST /department-transfers` trả `transferDetailSchema` (`transfers.controller.ts:127`), **không** trả `TransferImpact`. (3) Sửa `impactShape` (`impact-preview.dto.ts:36–85`) làm gãy MF-2 (`DepartureImpact`). (4) `GrantQueueRepo.queueOf` (`grant-queue.repo.ts:118`) thiếu `RENEWAL`. (5) `BeneficiaryGoneClosing.cancelLine` có tách phần dòng nhóm nhưng xem trước bỏ qua và `§4.6` ghi "không tách được". (6) Thư mục `personnel/transfer-grace/` đang **25/25 file** (`module-layout.gate-spec.ts`). (7) `PLAN T4` dẫn sai file test mẫu (`mf3-transfer.flow-spec.ts`) và thiếu `api-collection-registry-nested-mf3b.ts` + `requestsReleased` `.optional()`. |
| **T5** | `§4.2`, `§4.8` Chuyển năm + Chặn khoản chờ (`FB-07`) | 🔴 **Bị chặn** | (1) `PLAN T5` (`L378–385`) **bỏ sót hoàn toàn `§4.8`** (`send`/`version-issuance` + `409 BUDGET.PENDING_SPEND_DECISIONS` + `VD-47..50`). (2) `§4.2(2)`/`PLAN T5` (`L381`) để coder tự chọn extension point thay vì chốt dùng `CarriedOverContributions` (`budgets.extension-points.ts:57–81`); 3 nơi tính Cost Center lệch khi có điều chuyển. (3) Race condition khóa rời `[Y−1, Y]` + cửa sổ OTP `issueCode`/`issue` (`version-issuance.service.ts:77–152`) + nhánh `AWAITING_SPEND_SUBMISSION`. (4) Chưa chốt contract `GET /budget-cycles/{year}/carried-over` (`costCenterId` bắt buộc/tùy chọn, tên field JSON, sort/IDOR) và `details.requests[]`. (5) `budgets/budget/` (**25/25**), `requests/year-start-commitments/` (**25/25**), `budgets/version/` (**24/25**) — chỉ đạo "tệp mới cạnh nó" ở `L381` sẽ nổ gate 25 file. |
| **T6** | `§4.4` Đọc & kiểm `BM-10` | 🔴 **Bị chặn** | (1) `PLAN T6` (`L389`) bảo `budgets/proposal/` dùng bộ đọc của `data-import` → **vỡ `pnpm arch:check`**. (2) `ObjectStoragePort` (`object-storage.port.ts:36–50`) thiếu hàm đọc bytes (`readObjectBytes`), thiếu bảo vệ IDOR/status và ngoài DB lock. (3) Chưa chốt cách nhận diện tệp BM-10 trong 1–10 file đính kèm, sheet `'BM-10'`, cơ chế trả lỗi `(a)→(e)` vs gom lỗi, và schema JSON `formLines`/`problems[]`/`details.rows[]`/headcount. (4) `PLAN T6` (`L391`) thiếu `pnpm prisma:generate` và ràng buộc timestamp `> 20261216000000`. |
| **T7** | `§7`, `§8` Khép gói & `MUT-1..22` | 🔴 **Bị chặn** | (1) `PLAN T7` (`L397`) ghi chạy `MUT-1 → MUT-22` bằng unit spec cạnh file, nhưng 9 đột biến (`MUT-4, 5, 8, 9, 10, 16, 17, 21, 22`) gắn với `VD-n` chỉ có ở CI hoặc nằm trong query SQL/orchestration chưa có unit spec; `MUT-13` sống sót nếu không cố định `today` ở `VD-26`. (2) Thiếu nhắc cập nhật `budgets.messages.ts`, `user-messages-scope.ts`, `openapi-example-route-codes-budgets.ts` cho mã lỗi mới để pass gate. |

---

## 3. Phân tích sâu các Bẫy Thực Thi (Execution Traps)

### 🔴 S9-B1. Mâu thuẫn giữa Skill repo (`create-migration`) và `PROMPT-NEON`, thiếu `pnpm prisma:generate` ở `T6`
- **Trích dẫn:** `TARGET` `PROMPT` (`L425`, `L443–445`), `PLAN T3` (`L366`), `PLAN T6` (`L391`).
- **Code/Skill thật:** `.claude/skills/create-migration/SKILL.md:4, 13–20, 32–34`; `.claude/skills/be-quick-check/SKILL.md:8–20`; `package.json:38–44`; `scripts/dev/export-openapi.ts:11–27`; `.github/workflows/ci.yml:97, 159–167`; `.github/workflows/nightly.yml:9–15, 52`.
- **Chi tiết:**
  1. `create-migration/SKILL.md` yêu cầu chạy `pnpm db:migrate:dev --name <snake_case>` trên PostgreSQL loopback local (`L20`), trái với `PROMPT` (`L425, L443`) cấm Docker trên máy và yêu cầu viết SQL tay + kiểm bằng `pnpm prisma:validate + typecheck`.
  2. Ở `T6` khi thêm `budget_proposals.form_lines` vào Prisma schema mà không chạy `db:migrate:dev`, nếu bỏ qua **`pnpm prisma:generate`** thì `src/generated/prisma` không sinh trường `formLines`, làm `pnpm typecheck` fail ngay.
  3. Các lệnh kiểm nhanh trong `be-quick-check/SKILL.md:12–18`, `pnpm openapi:export` (`withExportOnlyEnvironment`, không cần DB/Redis), `gh workflow run ci.yml --ref feat/d1-so-lieu` và `gh workflow run nightly.yml -f ref=<SHA 40 ký tự>` đều **khớp đúng** cấu hình thật của repo.

### 🔴 S9-B2. Thứ tự phụ thuộc `chore/don-code` Pha A1/A2 và xung đột dải Timestamp Migration (`> 20261216000000`)
- **Trích dẫn:** `TARGET` `SPEC` (`L5`, `L325`), `PLAN T3` (`L366`), `PLAN T6` (`L391`), `PROMPT` (`L417–419`).
- **Code thật:** `src/modules/requests/access-request/access-request.policy.ts:254`; `docs/reviews/packages/don-code-2026-12-12/SPEC.md:18–24, 97–111`; `scripts/verify/merged-migrations.txt:323`; `test/gates/migration-order.gate-spec.ts:31–36`.
- **Chi tiết:** `chore/don-code` Pha A1 chưa merge vào `origin/dev`; `merged-migrations.txt` đang dừng ở `20261216000000` (vượt ngày hiện tại `2026-12-13`), và `don-code` Pha A2 đặt trước dải `20261231001000..1700`. Nếu Đợt 1 đặt timestamp `20261213...` sẽ gãy `migration-order.gate-spec.ts` ngay lập tức; nếu đặt `20261217...` mà A2 merge trước Đợt 1 thì rebase sẽ gãy thứ tự migration.

### 🔴 S9-B3. `PLAN T7` hứa chạy `MUT-1..22` bằng unit spec cạnh file, nhưng 9 đột biến là CI-only / SQL raw
- **Trích dẫn:** `TARGET` `SPEC §7` (`L283–310`), `§8` (`L312–317`), `PLAN T7` (`L397`), `PROMPT` (`L458–462`).
- **Chi tiết:** Các đột biến `MUT-4` (`VD-3`), `MUT-5` (`VD-2`, chưa có `transfer-effects.service.spec.ts`), `MUT-8` (`VD-15`, chưa có `version-figures.service.spec.ts`), `MUT-9` & `MUT-10` (SQL `WHERE` của `pendingCarryOf`, `VD-9..10`), `MUT-16` (orchestration nhiều file `proposal-sender.service.ts`), `MUT-17` (`VD-40`), `MUT-21` (`VD-49`), `MUT-22` (SQL filter Cost Center, `VD-50`) không thể giết bằng unit spec hiện có khi coder bị cấm chạy `test:integration` trên máy (`L443`). Thêm nữa, `MUT-13` sống sót nếu `VD-26` không cố định `today` ở tháng 12/2026.

### 🔴 S9-B4. Trần `MAX_FILES_PER_DIRECTORY = 25` ở 4 thư mục đụng trực tiếp với `T4`, `T5` và Luật 4
- **Trích dẫn:** `TARGET` `PLAN T4` (`L374–375`), `PLAN T5` (`L380–385`), `PROMPT` Luật 4 (`L438`) & Luật 5 (`L439`).
- **Code thật (đếm trực tiếp):** `test/gates/module-layout.gate-spec.ts:26, 117–127`;
  - `src/modules/budgets/budget/`: **25/25 file**
  - `src/modules/requests/year-start-commitments/`: **25/25 file**
  - `src/modules/personnel/transfer-grace/`: **25/25 file**
  - `src/modules/budgets/version/`: **24/25 file**
- **Chi tiết:** Chỉ đạo *"carried-over.listener.ts hoặc tệp mới cạnh nó"* (`PLAN T5 L381`) và thêm unit spec cạnh các file trong `transfer-grace/` (`T4/T7`) sẽ làm `pnpm test:gates` fail ngay. Phải chỉ định rõ thư mục con đích trong `PLAN 1.3`.

### 🔴 S9-B5. Vỡ `pnpm arch:check` ở `T6` và thiếu `ObjectStoragePort.readObjectBytes`
- **Trích dẫn:** `TARGET` `PLAN T6` (`L389`), `§4.4` (`L157–170`), `PROMPT` Luật 6 (`L441`).
- **Code thật:** `.dependency-cruiser.cjs:18–29, 74–83`, `scripts/arch/tiers.cjs:8, 17–25`, `src/infrastructure/object-storage/object-storage.port.ts:36–50`.
- **Chi tiết:** `budgets` cấm import `data-import` (cùng Tier 5, `same-tier-budgets` + `public-door-only`), và `ObjectStoragePort` chưa có hàm đọc full object bytes (chỉ có `readPrefix` 512 byte).

### 🔴 S9-B6. 7 nhóm chi tiết triển khai đang bỏ ngỏ đẩy coder tự đoán
1. Lược đồ JSON chưa chốt: `budget_proposals.form_lines`, `form-check` response (`lines[]`, `problems[]`, hành vi khi thiếu `amount?` hoặc file lỗi), `details.rows[]`, `details.requests[]` của `PENDING_SPEND_DECISIONS`, và `GET /budget-cycles/{year}/carried-over` (`costCenterId` bắt buộc/tùy chọn, tên field, sort, 403 trước 404).
2. Thiếu câu `en` cho `ACCESS_REQUEST.TERM_LONG_TERM_NOT_ALLOWED` (`requests-need.messages.ts:184–190`) và chưa chốt đăng ký `budgets.messages.ts` + `user-messages-scope.ts` + `openapi-example-route-codes-budgets.ts`.
3. Cách lấy headcount cho `SEATS_OVER_HEADCOUNT` (theo phòng hay toàn bộ phòng thuộc Cost Center, lọc nhân sự nào, gọi `OrganizationReadApi.getDepartmentMemberIds` 1 lần).
4. Tách `transferImpactShape` khỏi `impactShape` để không phá MF-2, và chốt hợp đồng `POST /department-transfers` (`transferDetailSchema` vs `TransferImpact`) + `moneyBack: null` khi `snapshotBefore === null`.
5. Xử lý `RENEWAL` ở `GrantQueueRepo.queueOf` (`grantStage`) và sửa `.refine(...)` của `renewalSubmitSchema` + `renewalTermMonthsOf` để `VD-26` chạy được.
6. Phương án xử lý trigger `access_request_lines_guard`, `access_request_line_amounts (held = false)`, `NEW_SOFTWARE` (`plan_id IS NULL`), `DRAFT`, và `firstMonthOf`/`amountMonths = 1` trong Migration T3.
7. Dấu hiệu nhận diện tệp BM-10 trong 1–10 tệp đính kèm, tên sheet `'BM-10'`, quy tắc parse số nguyên (`"100.5"`), cột cho phép trống, và quy tắc trả lỗi `(a)→(e)` vs gom lỗi.

---

## 4. Pre-flight Checklist bắt buộc trước khi giao coder (`SPEC 1.3 / PLAN 1.3 / PROMPT 1.3`)

### A. Quyết định cần Owner chốt (không tự quyết)
- [ ] **P1 (`FB-07` / `§4.8`):** Phương án xử lý race condition khóa `[Y−1, Y]` + cửa sổ OTP `issueCode`/`issue`, kiểm lại sàn `BELOW_CARRIED_OVER` tại `send`/`issue`, và có loại `AWAITING_SPEND_SUBMISSION + USES_RESERVE` khỏi 409 không.
- [ ] **P2 (`C-8` / `§4.1` / `§4.7`):** Xóa ngay `commitmentToRelease`/`commitmentsReleased` hay giữ `@deprecated` chuyển tiếp cho FE; `POST /department-transfers` giữ `transferDetailSchema` hay trả kèm `TransferImpact`/`grantStage`.
- [ ] **P3 (`RENEWAL` ở `§4.7`):** Quy tắc ánh xạ `grantStage` cho `RENEWAL` (`AWAITING_EXECUTION`/`EXECUTING`) và có bổ sung vào `GrantQueueRepo` không.
- [ ] **P4 (`§4.2` / `FB-06`):** Dùng 1 nguồn sự thật qua `CarriedOverContributions` (1 quy tắc Cost Center duy nhất) hay chấp nhận lệch khi có điều chuyển; chốt `costCenterId` bắt buộc/tùy chọn trên `GET /budget-cycles/{year}/carried-over`.
- [ ] **P5 (`§4.3` & `T3`):** Chọn phương án Migration T3 (chỉ khóa `license_assignments` + Request chưa kết thúc để không đụng trigger vs mở ngoại lệ trigger hẹp + đồng bộ `access_request_line_amounts` + xử lý `firstMonthOf`/`D12-3b`), và chốt ngoại lệ `K1` năm / `K1` tháng (`VD-21`) / `fixedTermPerson` (`INV-07`) / cắt ngày `31/12` (`QĐ-104a`).
- [ ] **P6 (`§4.4` BM-10):** Dấu hiệu nhận diện BM-10 trong 1–10 file, trả lỗi theo pha `(a)→(e)` hay gộp 1 mã `PROPOSAL_FORM_INVALID` + `problems[]`, lược đồ JSON `formLines`/`problems[]`/`details`, và giữ hay hoãn `form-check` / `SEATS_OVER_HEADCOUNT`.
- [ ] **P7 (Phạm vi & Phân pha):** Giữ đủ `A–F` trong Đ1 (đã đơn giản hóa) hay tách `D (BM-10)` / `FB-07` sang Đ1b; xác minh lại số liệu VPS (`unverified`) nếu dùng làm mẫu đối chiếu.

### B. Cập nhật kỹ thuật bắt buộc vào `SPEC 1.3`, `PLAN 1.3`, `PROMPT 1.3`
- [ ] Xác nhận PR `chore/don-code` Pha A1 đã merge vào `origin/dev`; chốt dải timestamp migration (`> 20261216000000`, tránh dải `20261231001000..1700` của A2).
- [ ] Đồng bộ `PLAN 1.3`: sửa danh sách 5 file test ở `T1`; bổ sung đủ file & câu `en` ở `T2`; chốt SQL an toàn trigger ở `T3`; bổ sung trọn `§4.7` + `api-collection-registry-nested-mf3b.ts` + tách `impactShape` ở `T4`; bổ sung trọn `§4.8` + `CarriedOverContributions` ở `T5`; chỉ định `src/infrastructure/spreadsheet/` + `ObjectStoragePort.readObjectBytes` + `pnpm prisma:generate` + `budgets.messages.ts` ở `T6`; chỉ định thư mục con tránh trần 25 file ở `T4/T5`; tách rõ `MUT-n` chạy unit local vs CI-only ở `T7` và cố định `today` ở `VD-26`.
- [ ] Cập nhật `PROMPT 1.3`: sửa tiêu đề `PROMPT 1.3` (Luật 12), đồng bộ mở đầu đủ 6 việc A–F, bổ sung `§4.7` vào Luật 2, test `commitmentToRelease`/`commitmentsReleased` vào Luật 5, `termRuleOf` vào Báo cáo, và thu hẹp Luật 11 (`OVERNIGHT-DECISIONS.md`) để không trái Luật 1 và `DECISIONS.md §3`.
