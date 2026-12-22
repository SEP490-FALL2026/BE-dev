# Thiết kế để viết SPEC tài khoản khẩn cấp 0.6 — chat 20, 22/12/2026

> Đầu vào cho người viết `SPEC.md` 0.6. **Chưa phải SPEC**, chưa giao coder. Nguồn: `egm/08` (readiness lượt 3), quyết định `D22-13`, `D22-17` → `D22-20`, đọc code trên `origin/dev` (mã sản phẩm giống `ba9b0165d`).
> Nhãn: **[ĐÃ KIỂM]** = đã đọc code; **[ĐỀ XUẤT]** = hướng của điều phối, chưa chạy thử; **[CẦN KIỂM]** = phải kiểm trước khi chốt vào SPEC. Chưa có lịch khóa nào được chạy thử trên PostgreSQL.

## 1. Chọn dòng khi kỳ kế đã ghi (`D22-17`; Critical 4 của `egm/08`)

Sửa SPEC §3.2, §3.3, §4 (`emergencySeatFitsFrom`), §3.1.

1. Writer đọc không khóa: dòng của các khoảng còn hiệu lực, dòng được chọn, và chuỗi kỳ kế đã ghi của kỳ chứa các dòng đó. Rồi khóa: 1 người giữ → 5b workspace → 6 **mọi kỳ trong chuỗi** (một câu, theo id) → 6c các dòng cùng gói trong chuỗi (một câu, theo id) → 7a khoảng của workspace.
2. Đọc lại chuỗi dưới khóa. Có kỳ kế chưa khóa ⟹ chạy lại cả giao dịch, số lần như mẫu `retryOnSubscriptionMove` (`subscription-line.service.ts`) **[ĐÃ KIỂM mẫu]**. Kỳ cuối chuỗi đã khóa thì không ai ghi thêm kỳ kế được, vì `recordNext` cần khóa kỳ trước.
3. Kết thúc khoảng cũ trước, rồi mở lần lượt từ dòng `L`, `from = hôm nay`:
   - kỳ có kỳ kế `ACTIVE` với dòng cùng gói `L'` ⟹ chèn `[from, startDate)` trên `L` (`MOVED_TO_NEXT_PERIOD`, `ended_at = now()`), đi tiếp với `L'`, `from = startDate`;
   - kỳ kế `DRAFT` hoặc không có dòng cùng gói ⟹ chèn `[from, startDate)` lý do `NO_NEXT_LINE`, dừng;
   - không có kỳ kế, dòng có `closed_on` ⟹ `[from, closed_on + 1)` lý do `LINE_CLOSED`, dừng;
   - còn lại ⟹ `[from, NULL)`.
4. Kiểm sức chứa **từng đoạn** trước khi chèn: `emergencySeatFitsFrom(lineId, from, untilExclusive | null)`. Tập ngày gồm chính `from`, ngày bắt đầu quyền / khoảng, `effective_on` của sổ. Một đoạn thiếu ⟹ 409 `EMERGENCY_LINE_FULL`, rollback toàn bộ. Khác cấp quyền thường (`AssignmentService.carryOrBuy` tự mua thêm ở kho chung) — `D22-17` chốt **từ chối** **[ĐÃ KIỂM]**.
5. `[ĐỀ XUẤT]` View thêm `subscriptionLine.endsOn` (ngày cuối còn chiếm seat, `null` nếu không có điểm kết thúc) để IT Admin thấy ngay ca đoạn hữu hạn. PATCH không gửi thông báo cho ca này vì người ghi thấy trong phản hồi.
6. VD mới: PATCH chạy sau gia hạn (đủ seat; `L'` thiếu seat; kỳ kế không có dòng cùng gói); đổi dòng `LINE_CHANGED` khi cả hai dòng đã có kỳ kế; chuỗi hai kỳ kế; `closed_on` tương lai. MUT: chỉ mở trên `L`; chỉ kiểm sức chứa đoạn đầu.

## 2. Kiểm sức chứa kỳ kế theo ngày (`D22-18`; Critical 3)

Sửa SPEC §5.1.

- Licensing truyền `carrySeats: { planId, untilExclusive | null }[]` (mọi quyền bắt đầu tại `startDate`; `valid_until > startDate` thì giữ, còn lại `NULL`, đúng SQL của `AssignmentCarryRepo.carry` **[ĐÃ KIỂM]**).
- Catalog kiểm từng dòng đích thật tại `startDate` và mỗi `max(valid_from, startDate)` của khoảng chuyển: `carry(d) + khoảng(d) ≤ quantity`. Lỗi nêu số tại ngày vi phạm đầu tiên.
- `assertCarryCapacity` của licensing đếm số phần tử, giữ nguyên cho phần quyền.
- VD: kỳ kế hồi tố từ 15/01 mua 2; hai quyền, một quyền hết 18/01; khoảng từ 20/01 ⟹ **cho qua**. Đối chứng khoảng từ 17/01 ⟹ 409.

**Lỗi của VD-14 trong bản 0.5 [ĐÃ KIỂM trên `validateProposeLines`]:** khi T6 cộng khoảng vào số seat cần, mục tiêu của `L1` là 3. Đường ghi một bước `RenewalRecordService.record` trước hạn từ chối số 2 bằng `LINE_QUANTITY_NOT_TARGET`, chưa tới `EXCESS_NOT_REVOKED`. Bản 0.6 phải tách:
- đường một bước: assert đúng mã mà code trả;
- `EXCESS_NOT_REVOKED` + `details.emergencySeats`: dựng qua `RenewalOutcomeService.record` với hồ sơ `DECIDED` có sẵn (ca dữ liệu cũ), hoặc ca ghi trễ theo năm. **[CẦN KIỂM]** ca nào tới được bằng dữ liệu hợp lệ. Áp cả VD-15c.

## 3. Vòng chờ khóa khi ghi kỳ kế (`D22-19`, đóng backlog 147; Critical 1)

- **Lỗi [ĐÃ KIỂM tĩnh]:** bàn giao IT Admin giữ `employees(E)` `FOR UPDATE` rồi chờ khóa kỳ; ghi kỳ kế giữ kỳ rồi chèn `subscriptions` có FK tới `E`. Cùng kiểu: điều chuyển (`transfer-revocation.service.ts:107`) giữ người `FOR UPDATE` rồi mở thu hồi, trong khi carry chèn `license_assignments.employee_id`.
- **Sửa ở ba điểm vào:** `RenewalOutcomeService.record`, `RenewalRecordService.record`, `SubscriptionRenewalAutoService.handlePassedRenewalDay`. Dùng chung một helper trong licensing:
  1. đọc không khóa tập người = IT Admin phụ trách kỳ ∪ người giữ quyền chưa kết thúc của kỳ ∪ người ghi (nếu không phải hệ thống);
  2. khóa tập đó ở tầng 1 bằng **một** câu `FOR KEY SHARE`, theo id (facade mới ở `OrganizationReadApi`). `FOR KEY SHARE` chỉ xung đột với `FOR UPDATE`, không chặn cập nhật hồ sơ thường;
  3. khóa hồ sơ gia hạn (nếu có) rồi khóa kỳ;
  4. đọc lại; tập người mới không nằm trong tập đã khóa ⟹ chạy lại giao dịch, có giới hạn. **[CẦN KIỂM]** mã lỗi khi hết lượt (dùng mã sẵn có, không thêm mã mới nếu tránh được).
- **Không** đổi khóa của bàn giao sang `FOR NO KEY UPDATE`: câu `UPDATE … WHERE responsible = E` sẽ bỏ sót kỳ kế vừa chèn, kỳ đó còn gắn người cũ.
- `WorkspaceRepo.reassignResponsible` đang `FOR UPDATE` ⟹ đổi `FOR NO KEY UPDATE` như mọi nơi khóa 5b **[ĐÃ KIỂM]**.
- **Thứ tự 6c → 7:** `recordNext` và `lockForChange` đang khóa `plans` trước dòng. `[ĐỀ XUẤT]` khóa mọi dòng của kỳ (một câu, theo id) ngay sau khóa kỳ, trước `plans`; không cần ghi ngoại lệ vào `database-business.md`.
- VD hai connection có barrier: bàn giao ↔ ghi kỳ kế, cả hai thứ tự; điều chuyển người giữ quyền ↔ ghi kỳ kế. Assert không `40P01`, **và** cả kỳ cũ lẫn kỳ kế đều gắn người mới. MUT: bỏ khóa tầng 1; bỏ bước đọc lại.
- VD-27, 27b, 27c, 27d phải assert dữ liệu sau commit theo từng thứ tự. VD-27c dùng khoảng SQL không chồng khoảng của VD-1 để đi tới FK.

## 4. Bảng khoảng và đếm sức chứa

- `[ĐỀ XUẤT]` Bỏ cột `created_by_employee_id`: audit `WORKSPACE.UPDATED` đã có người ghi; có FK thì thêm một khóa tầng 1 lấy muộn.
- **T1 tách hai hàng (Critical 5) [ĐÃ KIỂM]:** `occupiedBySubscription` → `emergencySeatsNotEnded`; `occupiedBySubscriptionPlans` (ra `assignedToday`) → `emergencySeatsOn(day)`. T3 → `emergencySeatsOn(asOf)`. VD: khoảng bắt đầu ngày sau ⟹ 1 và 0.
- **Cờ ↔ SQL tay (Critical 2):** không có đường nào của ứng dụng gây ra. Mở rộng câu "ngoài phạm vi" ở §2.1 cho ca một bên là SQL tay. Không cho guard khóa workspace: tạo vòng chờ với `recordNext`.
- S1/S2: thêm ca chỉ vượt ở ngày khoảng tương lai bắt đầu; ca trước ngày và đúng ngày mở sổ.
- **VD-30 bất khả thi** (hai workspace không thể cùng một dòng): thay bằng INSERT khoảng tranh sức chứa với INSERT quyền hoặc giảm sổ. MUT-28 cần oracle riêng cho việc guard khóa dòng trước FK.
- VD-28b phải chứng minh H2 từ chối **trước** INSERT, nếu không MUT-26 sống nhờ S3. VD-33 tách phần SQL và phần ánh xạ lỗi.
- VD-15d: hai quyền `P1` kết thúc trước mốc carry, kỳ kế `ACTIVE` nhờ dòng khác.
- Sau rebase có làn S: thêm đối chứng `N.validFrom = startDate` (xem VD-41(b) của SPEC-S).

## 5. Người giữ tài khoản khẩn cấp rời (H9, `D22-6`)

- `role-duties.listener.ts` **chỉ** chạy cho hồ sơ nghỉ việc (`RECORDED`, `DUE_CHANGED`, `LEFT`), không có sự kiện mất vai **[ĐÃ KIỂM]**. VD-21(b) của 0.5 sai điểm gọi.
- `[ĐỀ XUẤT]` Hai phần:
  1. Cờ workspace tính khi đọc `EMERGENCY_HOLDER_NOT_WORKING` cạnh `ADMINS_BELOW_MINIMUM` (`workspaceFlags`). `WorkspaceViewService.contexts` hiện chỉ xét danh sách admin ⟹ phải đưa cả người giữ vào `workingAdminsAmong`. Phủ nghỉ việc, bị chặn, mất vai.
  2. Vai mới `EMERGENCY_ACCOUNT_HOLDER` trong `ROLE_FLAGS` cho cảnh báo hồ sơ nghỉ việc, tách khỏi `WORKSPACE_OWNER` nên không bật `workspacesLoseOwner` hay mức ưu tiên cao. Kéo theo: enum DB `OffboardingRoleFlag` thêm giá trị (migration), nhãn `ROLE_HOLDER_LEAVING.roleFlag`, `openapi.json`. Phương án nhẹ hơn: chỉ làm phần 1. **[CẦN KIỂM]** chỗ nào khác liệt kê hết `ROLE_FLAGS`.

## 6. Tiền kho và KPI

- `yearFigures` chỉ cộng tháng đã kết thúc ⟹ VD-10d đặt **01/02/Y**, `throughMonth = 1` **[ĐÃ KIỂM]**. Fixture cần giá và kỳ vọng cho `L2`: `evaluatePeriodCosts` có một dòng `null` thì cả thuê bao `null`; `emergencySeatMinor` theo mẫu `roleRightMinor`.
- **[CẦN KIỂM]** `idleCostByLabel` (`classifyIdleSeatCosts`) phải khớp `idleCostMinor` sau khi bảo toàn tổng làm tròn.
- VD-29 gọi service ghép khoảng, không chỉ policy. VD-20(f) ghim `assignmentId` cụ thể và mã lỗi thật của từng route (`RENEWAL_REQUEST.ASSIGNMENT_NOT_FOUND`, `RETURN_REQUEST.ASSIGNMENT_NOT_FOUND`).
- VD-6b dùng fixture SQL ở E3 hoặc chuyển E4. Phần API của VD-22 ghi vào danh sách E3.

## 7. Seed (`D22-20`, `D21-11`; Critical 6)

**Google Workspace [ĐÃ KIỂM]:** bỏ ITA1, ITA2 khỏi baseline (`seats.ts`), giữ mua 10 ⟹ `freeAfterBaseline` 5 → 7 (`catalog.ts`). Cuối seed: 3 baseline + 2 (G01) + 2 (Request admin) − 1 (T03 ITA3) = **6 quyền**, trống 4, trừ khoảng khẩn cấp còn **3**. Số "5 → 4 → 2" trong SPEC 0.5 là sai. `shared-demo-v5-seats.spec.ts`: `completed` 2 → 4, `held` 6, `free` 4 (thêm kiểm riêng cho khoảng). Người cấp ITA3, Cost Center `CC-ITO`; hai Request phải xong trước khi ITA3 nghỉ.

**Trưởng phòng IT:** hai Request admin cần trưởng phòng ITO duyệt, nên phải thêm người vai `MANAGER` (`D21-11`). Khi đó ITO hết là phòng không trưởng, mà nó là phòng **duy nhất** như vậy. R07 (ITA1), R08 (ITA2), R09 (ITA3) `WAITING_CONTROLLED` phải chuyển đi.

**Cần Owner chốt (chưa hỏi):**

| Phương án | Nội dung | Hệ quả |
| --- | --- | --- |
| **A (khuyến nghị)** | Thêm một phòng nhỏ không trưởng (ví dụ "Phòng Hành chính - Nhân sự", 2 nhân viên, IT phụ trách ITA2); R07–R09 do hai người này gửi | Đúng `D21-11`; đổi các số gate tổ chức |
| B | Bỏ ca `WAITING_CONTROLLED` khỏi seed | Ít sửa, mất ca demo |

Số đổi theo A, tính từ gate hiện tại, chưa chạy: fixture 25 → 28 người, 24 → 27 tài khoản, 4 → 5 phòng. `seed-rerun`: `departments` 5 → 6, `activeDepartments` 4 → 5, `employees` 26 → 29, Request đơn `COMPLETED` 13 → 15.

**[CẦN KIỂM] khi viết seed:**
- R53 (ITO1 · Jira) đổi đích `WAITING_CONTROLLED` → `PENDING` trước điều chuyển; vẫn đóng `SYSTEM_BENEFICIARY_TRANSFERRED`.
- Ngân sách ITO đang đi nhánh "phòng không trưởng" (`headlessResult`, từ baseline). Có trưởng phòng thì sang nhánh gửi BM-10; `nextYear` ITO `CHANGES_REQUESTED`, `proposals` ở `seed-rerun`, bảng README và `budget.steps.spec.ts` đổi theo. Quyết định phòng mới có ngân sách từ baseline không, để giữ ca đó.
- Các gate: `shared-demo-v5-organization/finance/requests/usage/seats.spec.ts`, `budget-targets.spec.ts`, `budget.steps.spec.ts`, `seed-rerun.integration-spec.ts`, `test/flows/mf1-request-contract.flow-spec.ts:217`, `DEMO-DATA-MAP.md`, README seed.

## 8. Việc còn lại để ra bản 0.6

1. Hỏi Owner câu seed ở §7. Nêu luôn backlog 144 (gia hạn hồi tố với quyền đổi tại chỗ, cùng luồng carry): gộp gói này hay để riêng.
2. Kiểm các mục **[CẦN KIỂM]**.
3. Sửa `SPEC.md`: tiêu đề, dòng trạng thái, §2 → §11, đếm lại VD/MUT, §12 thêm dòng 0.6. Cập nhật SHA đối chiếu.
4. Tự rà bảng 6 Critical + 5 Required của `egm/08` từng dòng.
5. Readiness lượt 4 (`D22-14`, **một** lượt, `gpt-6.2-sol` high) → `egm/09` nguyên văn → tự kiểm. Đạt ⟹ prompt Bảo, giao sau khi làn S merge.
