# SPEC 0.1 — Đợt 2: thu hồi khi nghỉ việc / điều chuyển (`feat/d2-thu-hoi`)

> Viết 13/12/2026 (chat điều phối), **bản nháp chờ kiểm định** (Owner chạy EGM). Đối chiếu `origin/dev` `24416dd7f` (code = `751414312`) + DB VPS
> chỉ đọc 13/12. Quyết định Owner: [D13-1 → D13-6](../../coordinator/2026-12-13/DECISIONS.md). **Chưa giao coder**: còn các câu kỹ thuật §8 chờ Owner.
> Bắt đầu code **sau** Đợt 1 (`feat/d1-so-lieu`) merge — thứ tự D12-39: pha A ⟹ Đ1 ⟹ (Đ2, Đ3).

## 1. Mục tiêu và phạm vi

Không tác vụ thu hồi nào nằm im không hạn; mọi màn nói cùng một ngày hạn; hội đồng hỏi "ân hạn" và "hạn" thì nhóm trả lời được bằng màn hình.

| Mã việc               | Nội dung                                                                                                                                      | Quyết định   |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| FB-15, BL-#47, NEW-02 | Hạn + nhắc quá hạn cho 4 nguồn thu hồi chưa có hạn                                                                                            | D13-1, D13-6 |
| FB-21, FB-22          | Hai ngày tách bạch: ân hạn điều chuyển và hạn thu hồi                                                                                         | D13-2        |
| FB-12                 | Lý do thu hồi + hạn ở chi tiết người (hàng tác vụ đã có)                                                                                      | §8 O-5       |
| FB-16                 | Route ứng viên kế nhiệm                                                                                                                       | D13-3        |
| FB-23                 | Ngày cuối / ngày hiệu lực ≥ hôm nay — **đã có**, chỉ thêm test khóa                                                                           | —            |
| BL-#56                | Job tự chuyển hồ sơ _đã nghỉ việc_                                                                                                            | D13-4        |
| BL-#46                | Việc thu máy `PC` khi điều chuyển                                                                                                             | D13-5        |
| BL-#99                | Tác vụ ghost seat từ bảng G2 không hạn — **đã xong trong code** (`board-reclaim.service.ts` truyền `timing`); chỉ thêm test khóa, đóng BL-#99 | —            |

**Ngoài phạm vi:** đổi luật ân hạn `QĐ-110p`; hạn của nghỉ việc (`DEPARTURE_REVOCATION_WORKING_DAYS`, giữ 1); nhắc người chuyển trước khi hết ân hạn (đã có);
FE (team FE làm theo tài liệu API).

## 2. Hiện trạng đã kiểm

### 2.1. Hạn của tác vụ thu hồi theo nguồn

| Nguồn                                       | Nơi mở                                                           | Hạn hôm nay                                         | Nhắc quá hạn hôm nay                                                     |
| ------------------------------------------- | ---------------------------------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------ |
| `DEPARTURE`, `ABRUPT_DEPARTURE` (hồ sơ)     | `offboarding-revocation.service.ts:139`                          | `revocation_due_on` của hồ sơ                       | Theo **hồ sơ**: `RevocationOverdueService` (đếm cả quyền chưa mở tác vụ) |
| `ABRUPT_DEPARTURE` (bảng G2, người đã nghỉ) | `board-reclaim.service.ts:59`                                    | Không (cố ý, US-10-07 AC-18)                        | Không                                                                    |
| `GHOST_SEAT` (MF-5, bảng G2)                | `decision-reclaim.service.ts:61`, `board-reclaim.service.ts:112` | `decisionDueOn(start, REVOCATION_DUE_WORKING_DAYS)` | `GhostSeatRevocationOverdueService` (`GHOST_SEAT_REVOCATION_OVERDUE`)    |
| `PLAN_SWITCH`                               | `plan-switch-revocation.service.ts:82`                           | ngày cấp + 2 ngày làm việc                          | **Không**                                                                |
| `TRANSFER`                                  | `transfer-revocation.service.ts:160`                             | **Không**                                           | Không (D-124)                                                            |
| `RETURN`, `MANAGER_NOT_NEEDED`              | `return-seat-gate.service.ts:64`                                 | **Không**                                           | Không                                                                    |
| `TIME_LIMITED_EXPIRY`                       | `expiry-revocation.service.ts:68`, `expiry-queue.service.ts:102` | **Không**                                           | Không                                                                    |

Một tác vụ có nhiều lý do: `effectiveTiming` (`revocation-open.policy.ts`) lấy **hạn sớm nhất** trong các lý do còn đứng; `markTiming` ghi lại `due_on`.
Người nhận nhắc: `overdueRecipientsOf` — người đã nhận việc ⟹ IT phụ trách ⟹ mọi IT dùng được.

VPS 13/12 (tác vụ thu hồi đang mở): `TRANSFER` 4 (từ 11/12, không hạn) · `RETURN` 2 (từ 06/12, không hạn) · `ABRUPT_DEPARTURE` 3 (có hạn) ·
`GHOST_SEAT` 1 (có hạn) · `PLAN_SWITCH` 1 (có hạn). Hồ sơ nghỉ việc `HANDING_OVER` đã qua ngày cuối: 2.

### 2.2. Lệch đã thấy (sửa trong gói)

- **Báo cáo SLA tính hạn điều chuyển = 1 ngày làm việc** sau ân hạn (`revocation-sla.policy.ts`, D-99), trong khi `QĐ-121e` và D13-1 cho tác vụ `TRANSFER`
  hạn **5 ngày làm việc**. Sau gói này báo cáo **đọc `due_on` đã lưu** của tác vụ — một nguồn cho mọi màn.
- Mô tả tham số `REVOCATION_DUE_WORKING_DAYS` chỉ nói ghost seat ⟹ sửa mô tả (nhãn giữ "Hạn thu hồi thường").

## 3. Thiết kế

### 3.1. Hạn cho 4 nguồn (D13-1)

- Khi mở **hoặc thêm lý do** nguồn `TRANSFER`, `RETURN`, `MANAGER_NOT_NEEDED`, `TIME_LIMITED_EXPIRY`: lý do mang `dueOn = decisionDueOn(ngày mở, REVOCATION_DUE_WORKING_DAYS)`
  (ngày mở là ngày làm việc thì tính là ngày 1). Dùng lại hàm có sẵn, **không** viết phép đếm ngày mới. `notBefore` giữ như hiện tại.
- Giá trị tham số đọc **lúc mở** và lưu vào lý do (đổi tham số sau chỉ áp tác vụ mới — như `maxAttempts`).
- Tác vụ đã mở trước bản này: xem §8 O-2.

### 3.2. Nhắc quá hạn chung (D13-1, D13-6)

- Mở rộng `GhostSeatRevocationOverdueService` thành nhắc cho **mọi tác vụ thu hồi** có `due_on < hôm nay`, chưa xong/đóng, **trừ** tác vụ chỉ có lý do của hồ sơ
  nghỉ việc (`DEPARTURE`, `ABRUPT_DEPARTURE` từ hồ sơ) — các tác vụ đó đã được nhắc theo hồ sơ, không nhắc hai lần. Phạm vi nguồn cụ thể và mã thông báo: §8 O-1.
- Mỗi tác vụ **một lần mỗi ngày làm việc** (khóa trùng theo tác vụ + ngày), người nhận theo `overdueRecipientsOf`, audit hệ thống cùng giao dịch.
- Báo cáo SLA (`GET /reports/revocation-sla`): thêm nguồn ngoài `OFFBOARDING`/`TRANSFER` (đơn vị = một tác vụ — §8 O-6); hạn của `TRANSFER` đọc từ `due_on` (§2.2).

### 3.3. Hai ngày của điều chuyển (D13-2)

- Chi tiết điều chuyển (`GET /transfers/:id`, danh sách) thêm `revocationDueOn` (null tới khi hết ân hạn mở tác vụ; sau đó = hạn sớm nhất của các tác vụ
  `TRANSFER` còn mở, không còn tác vụ mở ⟹ hạn của tác vụ cuối) cạnh `grace.endsOn` đã có.
- Chi tiết nghỉ việc đã có `revocation.dueOn` — giữ.
- Tài liệu API cho FE ghi nhãn: `grace.endsOn` ⟹ "Giữ quyền cũ tới dd/mm"; `revocationDueOn` / `revocation.dueOn` / `dueOn` của tác vụ ⟹ "IT thu hồi xong trước dd/mm".
  BE **không** đổi chữ thông báo trong gói này (đợt chữ Đ4).

### 3.4. Lý do + hạn ở chi tiết người (FB-12)

Hàng tác vụ đã trả `revocation.source` + `dueOn`. Thêm vào dòng quyền của người (`GET /departments/:id/employees/:employeeId/software-rights`) khối
`revocation: { source, dueOn, overdue } | null` (null khi không có tác vụ thu hồi đang mở). Kho dùng chung: §8 O-5.

### 3.5. Route ứng viên kế nhiệm (D13-3)

Một route chỉ đọc, một việc (SOLID): trả các nhân viên **qua được** `successorCandidateRefusal` cho phòng + người rời đi + ngày; cùng một hàm luật với lúc lưu
(không chép luật). Trả thêm `required` (người rời đi có đang làm trưởng phòng ngày đó không) để FE ẩn ô khi không cần. Danh sách rỗng mà `required = true` ⟹
FE báo "phòng chưa ai giữ vai trưởng phòng — Super Admin đổi vai trước". Đường dẫn, quyền gọi: §8 O-4.

### 3.6. Job tự chuyển _đã nghỉ việc_ (D13-4)

- Job hằng ngày: hồ sơ `HANDING_OVER`, chưa hủy, `last_working_day < hôm nay` ⟹ gọi **cùng đường** `OffboardingLeftService.markLeft` với tác nhân hệ thống
  (cùng hiệu ứng: trạng thái `LEFT`, nhân viên `TERMINATED`, khóa tài khoản công ty, audit) — không viết lại hiệu ứng.
- Một hồ sơ một lần (idempotent: hồ sơ đã `LEFT` bỏ qua); lỗi một hồ sơ không chặn hồ sơ khác; Super Admin ghi sớm vẫn được như cũ.
- Luật tự thao tác về chính mình (`QĐ-87c`) không áp cho tác nhân hệ thống. Audit có cờ hệ thống: §8 O-7.

### 3.7. Thu máy `PC` khi điều chuyển (D13-5, `QĐ-121a`)

- Ngày điều chuyển hiệu lực (`TransferSettlementService.settleByPlacement`): với mỗi máy loại `PC` người đó đang giữ ⟹ mở **việc thu máy** (bảng
  `device_return_tasks`), `departmentId` = phòng **cũ**, hạn = `decisionDueOn(ngày hiệu lực, 1)` (ngày hiệu lực là ngày làm việc thì hạn chính ngày đó — §8 O-9), nhắc quá hạn
  bằng bộ nhắc có sẵn của việc thu máy (`overdue_noticed_on`).
- `LAP`/`OTH` không sinh việc, chỉ liệt kê trong thông báo điều chuyển (`QĐ-121a`). Hủy/đổi ngày trước hiệu lực ⟹ chưa sinh gì (việc sinh đúng ngày hiệu lực).
- Kết quả _Đã nhận_ / _Không thu được_ như nghỉ việc; **không** chặn đóng điều chuyển. Quyền gắn máy ở lại trên máy, về kho cùng máy (`QĐ-115v`).
- Bảng hiện bắt buộc `offboarding_case_id`: cách gắn việc với điều chuyển ở §8 O-3.

## 4. Hành vi theo vai

| Vai                    | Thấy / làm                                                                                                                    |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| IT Admin               | Mọi tác vụ thu hồi có hạn; quá hạn được nhắc mỗi ngày làm việc; việc thu máy `PC` của người chuyển khỏi phòng mình            |
| Super Admin            | Hồ sơ tự sang _đã nghỉ việc_ sau ngày cuối; danh sách ứng viên kế nhiệm hợp lệ khi ghi nghỉ việc/điều chuyển của trưởng phòng |
| Trưởng phòng, Employee | Không đổi                                                                                                                     |

## 5. `VD-n` (mỗi dòng ≥ 1 test, ngày theo lịch làm việc T2–T6, không ngày lễ)

| VD    | Cho                                                                                                                                    | Khi                                                               | Thì                                                                                                                     |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| VD-1  | Tham số `REVOCATION_DUE_WORKING_DAYS` = 5                                                                                              | Hết ân hạn, mở tác vụ `TRANSFER` T6 11/12/2026                    | `due_on` = T5 17/12/2026                                                                                                |
| VD-2  | Như VD-1                                                                                                                               | Mở tác vụ `RETURN` CN 06/12/2026                                  | `due_on` = T6 11/12/2026 (ngày mở không làm việc ⟹ đếm từ T2)                                                           |
| VD-3  | Như VD-1                                                                                                                               | Trưởng phòng báo không cần (`MANAGER_NOT_NEEDED`) T2 14/12/2026   | `due_on` = T6 18/12/2026                                                                                                |
| VD-4  | Như VD-1                                                                                                                               | Quyền có thời hạn hết, job mở `TIME_LIMITED_EXPIRY` T2 14/12/2026 | `due_on` = T6 18/12/2026                                                                                                |
| VD-5  | Tác vụ có lý do `GHOST_SEAT` hạn 20/12                                                                                                 | Thêm lý do `RETURN` mở 14/12 (hạn 18/12)                          | `due_on` = 18/12 (sớm nhất)                                                                                             |
| VD-6  | Đổi tham số thành 3 sau khi mở VD-1                                                                                                    | Đọc lại tác vụ VD-1                                               | Vẫn 17/12; tác vụ mở sau dùng 3                                                                                         |
| VD-7  | Tác vụ `TRANSFER` hạn 17/12, `QUEUED`                                                                                                  | Job nhắc chạy T6 18/12                                            | 1 thông báo cho IT phụ trách + 1 audit; chạy lại cùng ngày ⟹ 0 mới                                                      |
| VD-8  | Như VD-7                                                                                                                               | Job chạy T7 19/12                                                 | Không nhắc (ngày nghỉ); T2 21/12 nhắc lại                                                                               |
| VD-9  | Tác vụ chỉ có lý do `DEPARTURE` của hồ sơ, quá hạn                                                                                     | Job nhắc tác vụ chạy                                              | Không nhắc theo tác vụ (hồ sơ đã nhắc)                                                                                  |
| VD-10 | Tác vụ `TRANSFER` hạn 17/12                                                                                                            | IT hoàn tất 17/12                                                 | Không nhắc; báo cáo SLA đếm _đúng hạn_                                                                                  |
| VD-11 | Điều chuyển ân hạn tới 10/12, tác vụ `TRANSFER` mở 11/12                                                                               | `GET /transfers/:id`                                              | `grace.endsOn` = 10/12, `revocationDueOn` = 17/12                                                                       |
| VD-12 | Như VD-11, báo cáo SLA                                                                                                                 | `GET /reports/revocation-sla`                                     | Hạn đơn vị điều chuyển = 17/12 (không còn 1 ngày làm việc)                                                              |
| VD-13 | Người có quyền Figma đang có tác vụ `RETURN` hạn 11/12, hôm nay 14/12                                                                  | `GET …/software-rights`                                           | Dòng Figma: `revocation = { source: RETURN, dueOn: 11/12, overdue: true }`; quyền không có tác vụ ⟹ `revocation = null` |
| VD-14 | Phòng ENG: trưởng phòng A rời đi; B (`MANAGER`, đang làm), C (`EMPLOYEE`), D (`MANAGER`, có điều chuyển chờ), Super Admin E cùng phòng | Gọi route ứng viên cho A                                          | Chỉ B; `required = true`                                                                                                |
| VD-15 | Người rời đi không làm trưởng phòng                                                                                                    | Gọi route ứng viên                                                | `required = false`, danh sách rỗng                                                                                      |
| VD-16 | Phòng không ai giữ `MANAGER` ngoài người rời đi                                                                                        | Gọi route ứng viên                                                | `required = true`, danh sách rỗng                                                                                       |
| VD-17 | Mọi ứng viên VD-14                                                                                                                     | Lưu nghỉ việc với từng người                                      | B được nhận; C, D, E bị từ chối đúng mã hiện tại (route và lúc lưu cùng kết quả)                                        |
| VD-18 | Hồ sơ `HANDING_OVER`, ngày cuối T6 11/12                                                                                               | Job chạy T7 12/12                                                 | Hồ sơ `LEFT`, nhân viên `TERMINATED`, tài khoản khóa, 1 audit hệ thống                                                  |
| VD-19 | Như VD-18                                                                                                                              | Job chạy lại                                                      | Không đổi gì, không audit mới                                                                                           |
| VD-20 | Hồ sơ ngày cuối 14/12                                                                                                                  | Job chạy 14/12                                                    | Không chuyển (chưa qua ngày cuối)                                                                                       |
| VD-21 | Hồ sơ đã hủy, ngày cuối đã qua                                                                                                         | Job chạy                                                          | Không chuyển                                                                                                            |
| VD-22 | Super Admin ghi _đã nghỉ việc_ sớm 10/12                                                                                               | Job chạy 12/12                                                    | Bỏ qua (đã `LEFT`)                                                                                                      |
| VD-23 | Người giữ 1 máy `PC` + 1 `LAP`, điều chuyển hiệu lực T2 14/12                                                                          | Điều chuyển hiệu lực                                              | 1 việc thu máy cho `PC`, phòng cũ, hạn 14/12; `LAP` không có việc                                                       |
| VD-24 | Như VD-23                                                                                                                              | Hủy điều chuyển trước 14/12                                       | Không có việc thu máy                                                                                                   |
| VD-25 | Việc thu máy VD-23 chưa xong                                                                                                           | 15/12                                                             | Nhắc IT phụ trách phòng cũ (bộ nhắc có sẵn)                                                                             |
| VD-26 | Việc thu máy VD-23 _Không thu được_                                                                                                    | Đóng điều chuyển                                                  | Điều chuyển đóng được                                                                                                   |
| VD-27 | Ngày cuối nghỉ việc / ngày hiệu lực điều chuyển là hôm qua                                                                             | Ghi                                                               | `LAST_WORKING_DAY_INVALID` (`IN_PAST`) / `EFFECTIVE_DATE_IN_PAST` (khóa FB-23, đã có)                                   |
| VD-28 | Khuyến nghị G2 trên bảng, IT mở thu hồi ghost seat                                                                                     | Mở                                                                | Tác vụ có `due_on` (khóa BL-#99, đã có)                                                                                 |

## 6. `MUT-n` (mutation có mục tiêu — test phải đỏ)

| MUT    | Đột biến                                        | Test bắt     |
| ------ | ----------------------------------------------- | ------------ |
| MUT-1  | Bỏ `dueOn` khi mở `TRANSFER`                    | VD-1, VD-11  |
| MUT-2  | Đếm hạn từ ngày sau ngày mở (không tính ngày 1) | VD-1, VD-3   |
| MUT-3  | Lấy hạn **muộn nhất** thay sớm nhất             | VD-5         |
| MUT-4  | Đọc tham số lúc nhắc thay lúc mở                | VD-6         |
| MUT-5  | Bỏ khóa trùng theo ngày                         | VD-7         |
| MUT-6  | Nhắc cả ngày nghỉ                               | VD-8         |
| MUT-7  | Không loại tác vụ chỉ có lý do hồ sơ nghỉ việc  | VD-9         |
| MUT-8  | SLA giữ phép tính 1 ngày cho điều chuyển        | VD-12        |
| MUT-9  | Route ứng viên bỏ điều kiện `MANAGER`           | VD-14, VD-17 |
| MUT-10 | Job chuyển khi `last_working_day <= hôm nay`    | VD-20        |
| MUT-11 | Job không bỏ qua hồ sơ đã hủy                   | VD-21        |
| MUT-12 | Sinh việc thu máy cho mọi loại máy              | VD-23        |
| MUT-13 | Giao việc thu máy cho phòng mới                 | VD-23        |

## 7. Kiểm

Kiểm nhanh trên máy (`be-quick-check`), CI đầy đủ trên GitHub sau commit cuối, nightly mutation với SHA đủ 40 ký tự. Migration viết SQL tay theo `create-migration`,
tự soát bằng `prisma-migration-reviewer`. Sinh lại `openapi.json`. Tài liệu API cho FE ở `Docs/Figma UI-UX/API-Integration/changes/` sau khi merge (điều phối).

## 8. Câu kỹ thuật chờ Owner (chốt trước khi viết PROMPT)

| #   | Câu                                                                             | Khuyến nghị điều phối                                                                                                                                                                                                                               |
| --- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| O-1 | Bộ nhắc chung phủ nguồn nào, mã thông báo gì                                    | Mọi tác vụ thu hồi có hạn **kể cả `PLAN_SWITCH`** (đang có hạn mà không nhắc), trừ tác vụ chỉ có lý do hồ sơ nghỉ việc; mã mới `REVOCATION_TASK_OVERDUE` cho nguồn mới, giữ `GHOST_SEAT_REVOCATION_OVERDUE` cho ghost seat (thông báo cũ không đổi) |
| O-2 | Tác vụ đang mở không hạn (VPS: 4 `TRANSFER`, 2 `RETURN`)                        | Migration gán hạn = `decisionDueOn(ngày tạo, 5)` cho tác vụ đang mở của 4 nguồn ⟹ nhắc ngay ở lần chạy đầu (NEW-02 được nhắc)                                                                                                                       |
| O-3 | Gắn việc thu máy với điều chuyển                                                | `offboarding_case_id` thành NULL được + cột mới `transfer_id` + `CHECK` đúng một trong hai; giữ chỉ mục "một việc mở mỗi máy"                                                                                                                       |
| O-4 | Route ứng viên kế nhiệm                                                         | `GET /departments/:id/successor-candidates?leavingEmployeeId=&on=`, quyền `SUPER_ADMIN` (người ghi nghỉ việc/điều chuyển)                                                                                                                           |
| O-5 | Lý do thu hồi ở kho dùng chung                                                  | Không thêm ở kho (kho chỉ đếm seat chờ thu hồi); hàng tác vụ + chi tiết người là đủ cho FB-12                                                                                                                                                       |
| O-6 | Đơn vị SLA cho nguồn mới                                                        | Một tác vụ = một đơn vị; bộ lọc `source` thêm `TASK` (gộp các nguồn ngoài hồ sơ/điều chuyển)                                                                                                                                                        |
| O-7 | Audit của job tự chuyển                                                         | Cùng hành động audit của Super Admin, tác nhân hệ thống; thêm thông báo cho Super Admin "hệ thống đã ghi đã nghỉ việc" — **không** (Super Admin xem danh sách)                                                                                      |
| O-9 | "Hạn 1 ngày làm việc" của việc thu máy khi điều chuyển (`QĐ-121a`) tính thế nào | Ngày hiệu lực là ngày 1 (hạn = chính ngày hiệu lực nếu là ngày làm việc), giống việc thu máy nghỉ việc hạn = ngày làm việc cuối                                                                                                                     |
| O-8 | Ghi `QĐ` mới                                                                    | `QĐ` mới thay phần (2) `QĐ-121l`; ghi chú `QĐ-121a`, `QĐ-121e` đã làm; đóng SD-17, SD-21 (đợt tài liệu Đ8)                                                                                                                                          |
