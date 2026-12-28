# Tiến độ Đợt 6 lát J

Nhánh `feat/d6-j-flows` từ `origin/int/d6-dev` (`5d58594649dd250d72ab42ae20fecfdf3d694dda`). Mục tiêu tích hợp: `int/d6-dev`.

## J1 — Xuất dữ liệu cá nhân (`GET /me/personal-data`)

- Triển khai `PersonalDataFactsService` + `PersonalDataService` + `PersonalDataController` tại `src/modules/dashboards/personal-data/`, giới hạn `5` lần / `24h` theo `appUserId` với bucket `personal-data-export`, ghi audit `PERSONAL_DATA.EXPORTED`, đếm số ngày dùng qua `UsageEvidenceApi.collectedDaysOf`.
- `ObjectStoragePort.readObject` bổ sung ở adapter S3 + `FakeObjectStorage`.
- Hợp đồng & tích hợp:
  - `test/http/dashboards/personal-data.http-spec.ts` và `personal-data.service.spec.ts` kiểm `VD-J1b` (không route nhận `employeeId`), `VD-J1c` (lượt thứ 6 `429`), allow-list khóa JSON, lỗi kho ảnh.
  - `test/integration/dashboards/personal-data.integration-spec.ts` kiểm `VD-J1` và `VD-J1d`: đủ hai Request, lọc ghi chú người duyệt (`SECRET MANAGER REJECTION NOTE`), lọc lý do của người khác, đúng tập khóa JSON, ảnh + `0901234567`, lọc đúng `2` quyền gắn máy đang giữ (bỏ máy đã trả) và giấu mã khóa Visio, `avatarUnavailable = true` khi kho lỗi.
- `MUT-J1` (nối `approvalRecords.reason` vào `businessReason`) và `MUT-J1b` (bỏ lọc `validUntil === null`) đều làm `personal-data.integration-spec.ts` đỏ tại đúng assertion trước khi hoàn nguyên.

### GAP-J1 (`IdentityAccessProfileApi`)

- Loại: (d) tách facade đọc hồ sơ tự phục vụ so với sơ đồ gốc nêu dùng `IdentityAccessFacadeModule`.
- Lý do: `IdentityAccessFacadeModule` được `InstallationModule` nhập và kiểm trong `installation-minimal-env.integration-spec.ts` không có biến môi trường `OBJECT_STORAGE_*`, trong khi `AvatarService` cần `ObjectStorageModule`. Tách `IdentityAccessProfileApi` + `IdentityAccessProfileFacadeModule` theo quy ước `<m>-<part>-facade.module.ts` giữ nguyên `installation-minimal-env` không cần cấu hình kho tệp.

## J2 — Tổng quan Người duyệt chi (`GET /dashboards/spending-approver`)

- Thêm `RequestsDashboardApi.spendApprovals` (lọc `openSpendWhere(employeeId)`, `StepDueOnService` cho mọi bước đang chờ, cộng `amountMinor` của năm hiện tại), `BudgetsReadApi.versionsAwaitingDecision` (`state = 'SENT'`), và `SPENDING_APPROVER` trong `DashboardRole`.
- `test/integration/dashboards/spending-approver-dashboard.integration-spec.ts` (`VD-J2`): đếm đúng `3` bước chờ, `1` quá hạn, tổng năm hiện tại `2000000 VND`, `2` phiên bản `SENT`, và `3` mục `AT_SOURCE` (`budgetSummary`, `budgetTable`, `budgetReviewPeriodList`).
- `MUT-J2` (bỏ lọc `assigneeEmployeeId` ở `openSpendOverview`) làm `VD-J2` nhận sai `count = 4`, `overdue = 2` và đỏ.

## J3 — Dọn tệp minh chứng SaaS issue quá hạn (`90` ngày)

- Migration `20261231015000_document_evidence_expiry`: nới `document_attachment_guard` và hai `CHECK` `document_attachments_final_key_when_kept`, `document_attachments_owner_state` cho bước `READY -> EXPIRED` chỉ với `SAAS_ISSUE_EVIDENCE` giữ nguyên chủ sở hữu, `attached_at`, `final_object_key`.
- Triển khai `EvidenceExpiryService.expireEvidence` / `ownersWithFiles` trong `catalog`, và `SaasIssueEvidenceRetentionService.sweep` + `SaasIssueEvidenceRetentionJob` trong `licensing` (duyệt theo `afterOwnerId` một vòng mỗi lượt).
- `test/integration/licensing/saas-issue-evidence-retention.integration-spec.ts`: kiểm `VD-J3`, `VD-J3b`, `VD-J3c`, `VD-J3d`, cùng từ chối trigger (`55000`) cho mục đích khác hoặc khi sửa chủ sở hữu / `attached_at`.
- `MUT-J3` (đổi sang `resolvedAt`, đổi `RETENTION_DAYS = 88`, bỏ `DUPLICATE`) làm cả ba ca `VD-J3`, `VD-J3b`, `VD-J3c` đỏ cùng lúc trước khi hoàn nguyên.

## J4 — Việc nhỏ (`#57`, `#95`, `#113`)

- `#95`: `saas-issue-view.service.ts` (`visible`, bỏ lọc phòng ở `reportersOf` khi `scope=assigned` không truyền `departmentId`) và `SaasIssueEvidenceReadListener.canRead` cho IT Admin được giao đọc phiếu và minh chứng dù người báo chuyển phòng; `assertActingItAdmin` giữ nguyên nên mọi lệnh ghi vẫn `403 SAAS_ISSUE.NOT_IN_CHARGE`. Kiểm ở `test/integration/licensing/saas-issue-in-charge.integration-spec.ts` (`VD-J5`); `MUT-J5` làm `VD-J5` trả `200` thay vì `403` và đỏ.
- `#113`: thêm `BudgetFactsService.requireHeadOrFutureHeadOfAnyUnit` (đọc thêm `headPeriodsFrom` `UPCOMING` của phòng đang hoạt động có Cost Center hiệu lực), chỉ áp cho `target = 'PROPOSAL'` ở khai và hoàn tất tệp đề xuất; giữ nguyên `headedCostCenters` và `headedUnitsFor`. Kiểm ở `test/integration/budgets/new-department-head-b3.integration-spec.ts` (`VD-J7`); `MUT-J7` (nới `headedCostCenters`) làm `VD-J7` đỏ.
- `#57`: thêm `GhostSeatRepo.pausedForLeaveOfEmployee`, `InternalRulesG2Service.replacePausedOfLeaver` (khóa `lockOrSkip`, `decideG2`, `supersede` với `createdRunId` của khuyến nghị bị thay, gửi thông báo `tell`), và `LeaverRecommendationListener` bind `PersonnelFileHookContributions.onLeft` (`OFFBOARDING`). Kiểm ở `test/integration/optimization/ghost-seat-leave-pause.integration-spec.ts` (`VD-J4`); `MUT-J4` (bỏ `hooks.add`) làm `VD-J4` đỏ trước khi quét giờ.

## Kiểm tra CI & Nightly

- `Backend CI` (`52285791638` trên `feat/d6-j-flows`): `success`.
- Đã gộp `--no-ff` vào `int/d6-dev` tại `bfd109dc8e2cb28e65364c80ed345039ce3f5b94`; `Backend nightly` (`52303538126` trên `int/d6-dev`): `success`.
