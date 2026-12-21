# SPEC — Seat admin workspace: phương án S (backlog 129) — 1.3 — 21/12/2026

Quyết định: Owner `D21-6` (phương án S) và `D21-11` (21/12 tối: admin đã khai chỉ có tên ⟹ không mở hồ sơ; chỉ miễn admin còn làm việc; seed thêm trưởng phòng IT và 2 Request admin; ca demo `NV-ITA2` đổi sang nhân viên thường). Bản nháp A1 cũ: `SPEC-0.1-A1.md`, `PLAN-0.1-A1.md` (bỏ). Readiness 1.0: `egm/04-readiness-1.0-codex-sol.md`. Nền: `origin/dev` mã `8e28d5dc8`.

## 1. Mục tiêu

Tách hai việc luật cũ gộp lại:

- **Trách nhiệm quản trị** — ai là admin của workspace: danh sách admin nhà cung cấp (`workspace_admins`, ≥ 2 IT Admin, `QĐ-77d`, `QĐ-110k`). Chỉ là thông tin, **không** sinh quyền, seat hay chi phí.
- **Quyền sử dụng phần mềm** — chiếm seat, tốn tiền: IT Admin cần dùng phần mềm, hoặc hãng tính tiền seat của admin ⟹ gửi **Request cá nhân** như mọi nhân viên (MF-1); chi phí vào Cost Center phòng IT. Không có loại quyền "seat admin workspace". **Quyền theo vai** chỉ cho Người duyệt chi (Đợt 3b, không đổi).

## 2. Luật hồ sơ thành viên (sửa lệch code ⟷ tài liệu, backlog 129)

Hiện code mở hồ sơ loại `MEMBER` (chỉ có tên trong danh sách thành viên, không seat) cho **mọi** người khớp danh tính, kể cả admin đã khai; chỉ tài khoản khẩn cấp được loại (ở hàng chờ danh tính). Duy nhất một chỗ sản xuất mở evidence `MEMBER`: `VendorImportPeopleService.openMemberFindings` (`vendor-import-people.service.ts`); chỗ còn lại mở `ACTIVITY`.

1. Người khớp danh tính là **admin đã khai còn làm việc** của ứng dụng của nguồn ⟹ **không** mở evidence `MEMBER` cho người đó trong lần nhập này.
   - "Admin đã khai của ứng dụng": `workspace_admins.employee_id` của một workspace **đang phục vụ** ứng dụng `source.applicationId` — có `SubscriptionLine` **chưa đóng** (`closedOn = null`) mà `plan.applicationId` = ứng dụng; hoặc thuê bao **không có dòng** (`lines: { none: {} }`) mà `plan.applicationId` = ứng dụng. Phạm vi **toàn ứng dụng** (nguồn usage chỉ biết `applicationId`, không biết workspace — giới hạn chấp nhận; demo một workspace mỗi ứng dụng).
   - Thuê bao/kỳ phải **đang phục vụ hôm nay** (không nháp, không hết hạn): dùng điều kiện/helper "đang phục vụ" sẵn có của catalog (ghi tên thật vào PROGRESS); không có helper ⟹ trạng thái `ACTIVE` và ngày hôm nay nằm trong kỳ (vùng đọc/lọc dữ liệu — tự chọn, ghi GAP).
   - "Còn làm việc": qua `PlanFactsService.workingAdminsAmong` (tài khoản dùng được với vai IT Admin, chưa bị chặn do nghỉ việc) trong cùng `DbTx`.
2. Admin đã nghỉ việc / bị chặn / mất vai IT Admin ⟹ **vẫn mở** hồ sơ `MEMBER` như người thường.
3. Admin (kể cả đang làm việc) **có hoạt động thật** trong cửa sổ mà không có seat ⟹ **vẫn mở** hồ sơ hoạt động (`ACTIVITY`, đường `judgeSeats`/`openFindings`, **không đổi**).
4. Hồ sơ `MEMBER` đã mở trước đó cho admin: luật này **không** đóng, không sửa evidence cũ; IT đóng như hiện hành.
5. Không đổi: tài khoản khẩn cấp, `ALIAS_RULE` không mở `MEMBER`, `coveredFromWindowToToday`, mã lỗi quyết định hồ sơ (`OWN_DISCREPANCY`, `NOT_IN_CHARGE` — `vendor-account-decision.service.ts`).

Không migration, không route mới, không đổi `openapi.json`.

## 3. Thiết kế

- **Catalog** (đường `usage → CatalogApi → PlanFactsService → PlanUsageRepo`, truyền nguyên `DbTx`):
  - `PlanUsageRepo.findDeclaredAdminEmployeeIdsOfApplication(applicationId: string, tx?: DbTx): Promise<string[]>` — `WorkspaceAdmin.employeeId` không trùng theo điều kiện workspace ở §2.1.
  - `PlanFactsService.workingDeclaredAdminsOfApplication(applicationId, tx?): Promise<Set<string>>` = repo ∩ `workingAdminsAmong`.
  - `CatalogApi.getWorkingDeclaredAdminsOfApplication(applicationId, tx?): Promise<Set<string>>` cạnh `getEmergencyAccountIdentitiesOfApplication`, JSDoc dẫn `QĐ-147a`, `D21-11`.
- **Usage:** `memberFindingOf` thêm đầu vào bắt buộc `declaredAdmin: boolean`; `true` ⟹ `null`. `openMemberFindings` gọi API catalog **một lần** khi `capabilities.memberList` và có người khớp; truyền `declaredAdmin: admins.has(employeeId)`. Không thêm dependency cho `VendorImportPeopleService` (đã có `CatalogApi`).

## 4. Seed `shared-demo-v5` — chỉ phần bắt buộc của luật mới (1.2)

Tệp `src/cli/seed/fixture/shared-demo-v5/`. Ngày tương đối; seed chạy lại được.

1. **Ca demo `NV-ITA2`:** ca "admin ChatGPT chỉ có tên ⟹ hồ sơ thành viên" (`usage.ts`, `DEMO-DATA-MAP.md`) đổi thành **một nhân viên thường đã có trong fixture** (không phải admin đã khai, không seat ChatGPT, không hoạt động) được **thêm vào cả bốn lượt Members** của ChatGPT (`Tokens=0`), giữ `NV-ITA2` trong roster để giữ ca hồ sơ `MEMBER` của demo. `NV-ITA2` vẫn có tên trong roster, không hoạt động, không seat ChatGPT ⟹ **không** có evidence `MEMBER` (minh họa luật mới).
2. Cập nhật `README.md` fixture, `DEMO-DATA-MAP.md` và test seed khóa ca này (`test/integration/installation/seed-rerun.integration-spec.ts` VD-9 + snapshot, `src/cli/seed/fixture/shared-demo-v5-usage.spec.ts` nếu có kỳ vọng) — mỗi kỳ vọng đổi ghi `SPEC 1.2 §4: <cũ> ⟹ <mới>` trong thân commit.
3. **Hoãn sang gói seed + tài khoản khẩn cấp** (`D21-10`; vẫn giữ quyết định `D21-11`): trưởng phòng IT (vai `MANAGER`), chuyển ca không-trưởng-phòng R07–R09/R53, 2 Request admin đã cấp. Lý do: readiness `egm/05` — thêm trưởng phòng ITO đổi gate tổ chức (`shared-demo-v5-organization.spec.ts`), seed ngân sách qua BM-10 và snapshot Y+1, R53, và chưa có cặp người xin/dòng kho hợp lệ cho Request thứ hai.

## 5. Ví dụ nghiệp vụ

| VD    | Cho                                                                                                                                                                                                                                                                                                                                 | Khi                                                        | Thì                                                                                                                                                                                                                       | Mức                                                                       |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| VD-1  | Nguồn `memberList`; A khớp danh tính (`EMAIL_EXACT`), là admin đã khai **còn làm việc** của workspace đang phục vụ ứng dụng, không seat, không ngày hoạt động trong cửa sổ                                                                                                                                                          | Xác nhận báo cáo (DB sạch)                                 | Không có evidence/hồ sơ `MEMBER` của A                                                                                                                                                                                    | Unit (`memberFindingOf` với `declaredAdmin: true` ⟹ `null`) + Integration |
| VD-1b | A như VD-1 nhưng đã có hồ sơ `MEMBER` mở từ lần nhập trước                                                                                                                                                                                                                                                                          | Xác nhận báo cáo mới                                       | Hồ sơ cũ giữ nguyên (không đóng, `member_on` không đổi), không mở thêm                                                                                                                                                    | Integration                                                               |
| VD-2  | Như VD-1 nhưng A có ngày `VALUE` trong cửa sổ (DB sạch)                                                                                                                                                                                                                                                                             | Xác nhận báo cáo                                           | Có hồ sơ của A với `activity_seen = true`, `member_on IS NULL`                                                                                                                                                            | Integration                                                               |
| VD-3  | B khớp danh tính, **không** phải admin đã khai, không seat, không hoạt động                                                                                                                                                                                                                                                         | Xác nhận báo cáo                                           | Có hồ sơ `MEMBER` của B                                                                                                                                                                                                   | Unit + Integration                                                        |
| VD-4  | A là admin đã khai còn làm việc của workspace phục vụ **ứng dụng khác cùng nhà cung cấp**, không phải ứng dụng của nguồn                                                                                                                                                                                                            | Xác nhận báo cáo                                           | Có hồ sơ `MEMBER` của A                                                                                                                                                                                                   | Integration                                                               |
| VD-5  | Cùng ứng dụng: (a) W1 chỉ nối qua `SubscriptionLine` chưa đóng của kỳ đang phục vụ; (b) W2 chỉ qua thuê bao không dòng đang phục vụ; (c) W3 chỉ có dòng **đã đóng**; (d) W4 chỉ nối qua kỳ **nháp**, **chưa bắt đầu** hoặc **đã hết hạn** — một ca có dòng, một ca thuê bao không dòng; admin: A ở W1 và W2, C ở W2, D ở W3, E ở W4 | `findDeclaredAdminEmployeeIdsOfApplication(app)` (DB thật) | Trả `{A, C}` (A một lần), không có D, không có E; ứng dụng không workspace ⟹ `[]`                                                                                                                                         | Integration repo                                                          |
| VD-6  | A là admin đã khai của workspace đang phục vụ nhưng (a) đã có mốc chặn do nghỉ việc; (b) tài khoản không còn vai IT Admin                                                                                                                                                                                                           | Xác nhận báo cáo                                           | Có hồ sơ `MEMBER` của A ở cả hai ca                                                                                                                                                                                       | Integration                                                               |
| VD-7  | Seed `shared-demo-v5` trên DB sạch, rồi chạy lại `--continue` trên cùng DB                                                                                                                                                                                                                                                          | `seed:reset` rồi `--continue`                              | Nhân viên thường mới thêm (§4.1) có evidence/hồ sơ `MEMBER` ChatGPT; `NV-ITA2` vẫn có tên trong roster, không hoạt động, không seat ChatGPT, **không** có evidence `MEMBER`; lần chạy lại exit `2`, số bản ghi giữ nguyên | Test seed                                                                 |

## 6. Đột biến

| MUT   | Đột biến                                                        | Phải đỏ  |
| ----- | --------------------------------------------------------------- | -------- |
| MUT-1 | `memberFindingOf` bỏ điều kiện `declaredAdmin`                  | VD-1     |
| MUT-2 | `openMemberFindings` truyền `declaredAdmin: true` cho mọi người | VD-3     |
| MUT-3 | Repo bỏ lọc `applicationId` (mọi admin)                         | VD-4     |
| MUT-4 | Repo bỏ nhánh thuê bao không dòng                               | VD-5 (b) |
| MUT-5 | Repo bỏ điều kiện dòng chưa đóng                                | VD-5 (c) |
| MUT-6 | `PlanFactsService` bỏ lọc `workingAdminsAmong`                  | VD-6     |

## 7. Tài liệu (sau merge, điều phối giao Codex)

Docs `QĐ-147a` (`3dcdec51`) đang ghi "admin chỉ có tên ⟹ mở hồ sơ, IT khác đóng _Báo nhầm_" ⟹ sửa theo §2 (`D21-11`); US-13-08 AC-6, SBF-08 cùng chỉnh. Backlog 129 đóng khi merge.

## 8. Lịch sử

| Bản | Ngày  | Thay đổi                                                                                                                                                                                                                                             |
| --- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.0 | 21/12 | Phương án S + sửa lệch backlog 129; seed 2 Request admin                                                                                                                                                                                             |
| 1.3 | 21/12 | Sau `egm/06`: VD-7 chỉ còn phần §4.1–§4.2; VD-5(d) đủ đầu vào; người thay thế thêm vào bốn lượt Members, mở allowlist `shared-demo-v5-chatgpt.spec.ts`                                                                                               |
| 1.2 | 21/12 | Sau `egm/05`: seed thu gọn về ca `NV-ITA2` (bắt buộc cho luật mới); trưởng phòng IT + 2 Request admin hoãn sang gói seed + tài khoản khẩn cấp; thêm điều kiện kỳ đang phục vụ, VD-5(d), VD-7 theo `--continue`                                       |
| 1.1 | 21/12 | Sau readiness `egm/04` + Owner `D21-11`: chỉ miễn admin còn làm việc, phạm vi workspace đang phục vụ (dòng chưa đóng / thuê bao không dòng), VD-1b/5/6/7 tách ca, MUT-5/6; seed thêm trưởng phòng IT, chuyển ca không-trưởng-phòng, đổi ca `NV-ITA2` |
