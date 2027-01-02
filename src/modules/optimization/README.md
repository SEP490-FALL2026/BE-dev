# optimization

Mục đích: khuyến nghị seat lãng phí tính từ dữ liệu nội bộ — **`G1`** (thuê bao `PER_SEAT` còn seat Trống) và **`G2`** (seat còn gán cho người
đã nghỉ việc) — các lượt chạy tạo ra chúng, bảng tối ưu của IT Admin, thu hồi `G2` qua `SBF-18`, và `KPI-5`. Story chính: `US-10-01`,
`US-10-05`, `US-07-05` (AC-12, AC-15) — xem [spec](../../../docs/workspace/items/qd103-ghost-seat-g1-g2/spec.md).
Tầng: **T7** (`scripts/arch/tiers.cjs`), giữa T6 `usage`/`personnel` và T8 `dashboards`. Phụ thuộc: licensing, catalog, organization,
operating-parameters, notifications, audit. Được dùng bởi: `dashboards` (qua `OptimizationApi`) và gốc `src/app/app.module.ts`.

## Public API

- `OptimizationApi` (`public/optimization.api.ts`): `departmentCounts(organizationId, departmentId)` — số khuyến nghị đang chờ trưởng phòng quyết (`AWAITING_DECISION` +
  `RETURNED_TO_HEAD`) cho section `ghostSeats` của dashboard trưởng phòng (`counted`, `ghostSeatQueueList`); `getSummary()` — số khuyến nghị chưa đóng của bốn nhóm và `counted` (`G2` chưa đóng + `G1` mở) cho section
  `ghostSeats` của dashboard IT Admin (`dashboards` → `optimization`).

## Bảng sở hữu

- `ghost_seat_recommendations` (bằng chứng `evidence` bất biến — trigger; cột `other_account_days` ghi số ngày chỉ dùng tài khoản ngoài công ty trên máy công ty cho `G3`/`G4` mà không đổi khuôn JSON `evidence`; nhãn `OTHER_ACCOUNT` thêm vào `evidence.labels` khi `> 0`; API trả `otherAccountDays` trong `evidence` của chi tiết và hàng đợi cho cả IT và trưởng phòng; partial UNIQUE cổng 8: một khuyến nghị chưa đóng cho mỗi thuê bao
  `G1` và cho mỗi chuỗi seat), `ghost_seat_rule_runs` (UNIQUE `(tổ chức, bộ luật, kỳ)`), `ghost_seat_rule_skips` (chỉ ghi thêm — trigger)
  (`prisma/models/optimization.prisma`), `ghost_seat_escalations` (mỗi `Idempotency-Key` của một người một dòng: dấu vân tay yêu cầu, ghi chú, kết quả đã trả). Mọi `*_id` sang module khác là giá trị, không FK (Prisma buộc model của module kia nhắc tới module này).

## Capability (không vòng: `ghost-seat`, `rule-run` L0 ← `internal-rules` L1 ← `board` L3)

- `ghost-seat/` — bảng khuyến nghị: trạng thái (`ghost-seat-state.policy.ts`: chuyển trạng thái, `settlementOf`, `KPI-5`), codec bằng chứng
  (`ghost-seat-evidence.json.ts`), mọi SQL (`ghost-seat.repo.ts`), các hành vi có audit (`ghost-seat.service.ts`) và listener kết cục thu hồi
  (`ghost-seat-revocation.listener.ts`).
- `rule-run/` — lượt chạy: claim `INSERT … ON CONFLICT DO NOTHING`, nhận lại sau 2 giờ khi `attempt < 3`, khóa kỳ theo ngày/tuần
  (`RULE_SCHEDULE_G1_G2`), lý do bỏ qua (`rule-run-skip-detail.json.ts`). Mọi lượt (lịch hay chạy tay) giữ session advisory lock
  `ghost-seat-rule-run:<tổ chức>:<bộ luật>` (`ruleRunLockName`) suốt lượt; lượt chạy tay có kỳ riêng `MANUAL-<ISO instant>` (`manualPeriodKeyOf`).
- `internal-rules/` — `G1` (`internal-rules-g1.service.ts` nhận cả thuê bao `K2` `PER_SEAT` và lô `K4` `ACCOUNT` với `countsTowardVacantCost = false`, loại gói `DEVICE_KEY`/`DEVICE_BUNDLED`), `G2` + dọn (`internal-rules-g2.service.ts`, hỗ trợ quyền cá nhân từ thuê bao lẫn lô `K4` `ACCOUNT`), luật thuần (`internal-rules.policy.ts`),
  điểm vào của lượt (`internal-rules.service.ts`), job (`internal-rules.job.ts`, `InternalRulesSweeper`).
- `board/` — HTTP: `ghostSeatRecommendationList`/`Get` (bảng, lọc `group`/`tier`/`state`/`applicationId`/`departmentScope MINE|ALL`), `ghostSeatOptimizationSummaryGet`
  (bốn nhóm tách riêng + `limitation` phần mềm nội bộ), `ghostSeatRecommendationReclaim` (mở thu hồi `G2` qua `LicensingApi.openRevocation`, nguồn
  `ABRUPT_DEPARTURE`, hạn từ hồ sơ nghỉ đang mở hoặc `REVOCATION_DUE_WORKING_DAYS`, không có ân hạn), `ghostSeatRuleRunList` + `ghostSeatRuleSkipList` (lượt chạy và lý do bỏ qua, phân trang), `ghostSeatRuleRunCreate`
  (`POST /ghost-seat-rule-runs`, chạy tay `G1G2`/`G3G4` ngay — `board-rule-run.service.ts`, 409 `GHOST_SEAT.RULE_RUN_BUSY`, audit
  `GHOST_SEAT.RULE_RUN_REQUESTED`), `ghostSeatKpi5Get`
  (SUPER_ADMIN). Quyền: IT_ADMIN cho bảng/chi tiết/tóm tắt/thu hồi; IT_ADMIN và SUPER_ADMIN cho lượt chạy; SUPER_ADMIN cho `KPI-5`.
  Phạm vi IT (`QĐ-111ax`, `getItAdminScope`: phòng IT đó phụ trách, cộng phòng chưa có IT Admin dùng được và khuyến nghị không thuộc phòng nào): bảng
  khuyến nghị/trạng thái seat chỉ đọc trong phạm vi (`departmentScope=ALL` giờ đọc như `MINE`); `ghostSeatRecommendationGet` của một khuyến nghị ngoài phạm vi
  ⟹ 404 `GHOST_SEAT.NOT_FOUND`; `ghostSeatExemptionList` của IT Admin chỉ gồm miễn trừ về ghế trong phạm vi. `ghostSeatOptimizationSummaryGet` và
  `ghostSeatRuleSkipList` **chưa** lọc theo phạm vi (để lát sau).

- `decision/` (L3, không import `board`; dùng `ghost-seat` L0) — `POST /ghost-seat-decisions` nhận `checklist` của bước `5.4` (`QĐ-111ap`): MỘT bộ cho cả lô, chấm sau khi kiểm quyền và trạng thái từng thẻ, _Không_ khóa `KEEP` và `EXEMPT` (chỉ `RECLAIM`, không có trả về), câu trả lời ghi cho từng thẻ của lô; hàng đợi trưởng phòng cho `G3`/`G4` (`qd103-ghost-seat-manager-decision`):
  `decision-routing.service.ts` (định tuyến `OPEN` REVIEW/ACTION tới trưởng phòng có hiệu lực của phòng người giữ, chờ trưởng phòng, mất/có trưởng phòng),
  `decision-transfer.service.ts` (tạm dừng/tiếp tục khi điều chuyển), `decision-reminder.service.ts` (quá hạn, miễn trừ sắp hết),
  `decision-follow-up.service.ts` + `decision-follow-up.job.ts` (`DecisionFollowUpSweeper`, mỗi giờ), `decision.service.ts` (Giữ / Thu hồi / Miễn trừ,
  hàng loạt tất cả-hoặc-không), `decision-reclaim.service.ts` (`LicensingApi.openRevocation` với `timing.notBefore` + `notice.holder`),
  `decision-return.service.ts` (IT trả lại một lần), `decision-queue.service.ts` (hàng đợi, báo cáo quyết định, miễn trừ), `decision.policy.ts`,
  `decision-routing.policy.ts`. HTTP: `ghostSeatQueueList` (MANAGER), `ghostSeatDecisionCreate` (MANAGER), `ghostSeatRecommendationReturn` (IT_ADMIN),
  `ghostSeatDecisionList` (SUPER_ADMIN), `ghostSeatExemptionList` (MANAGER phòng mình, IT_ADMIN đọc); `ghostSeatRecommendationGet` mở cho MANAGER là người quyết;
  `ghostSeatRecommendationReclaim` mở lại `G3`/`G4` `RECLAIM_DECIDED` sau đóng thất bại (Q-95). SQL quyết định/trả lại/miễn trừ ở
  `ghost-seat/ghost-seat-decision.repo.ts` (L0, dùng chung `board` và `decision`).

- `escalation/` (L3, import `decision` để định tuyến và `ghost-seat` L0; không ai import) — `POST /ghost-seat-recommendations/escalations` nhận `checklist` của bước `5.3` (`QĐ-111ap`): chấm TRƯỚC khi lấy khóa của lô, _Không_ ⟹ 422 cho cả lô và thẻ giữ _Theo dõi_, câu trả lời ghi cho từng thẻ được đẩy. `QĐ-111ay`: IT đẩy sớm khuyến nghị `G3`/`G4` tầng _Theo dõi_ (`MONITOR`, còn `OPEN`) sang
  _Cần xem xét_ trước lượt tuần: `escalation.policy.ts` (ai đủ điều kiện: không phải tài khoản máy `QĐ-110m`, không ở ân hạn điều chuyển `QĐ-110p`, seat còn giữ ghế, người giữ có phòng),
  `escalation.service.ts` (một lô một transaction: lấy khóa `Idempotency-Key` trước, khóa khuyến nghị theo `id` tăng dần, nâng tầng `GhostSeatService.raiseTierEarly` — chỉ đổi `tier`, bằng chứng giữ nguyên —
  rồi `DecisionRoutingService.enterQueue` vào hàng của trưởng phòng hoặc chờ), `escalation.repo.ts` + `escalation-results.json.ts` (bảng khóa/kết quả để cùng khóa trả lại đúng kết quả cũ, khác danh sách ⟹ 409).
  HTTP: `ghostSeatEscalationCreate` (`POST /ghost-seat-recommendations/escalations`, IT_ADMIN, kết quả từng mục, mục không đẩy được không làm lô lỗi). Lượt tuần tạo dòng `MONITOR` (tầng _Theo dõi_ 30–59 ngày, `G3`/`G4`, chỉ IT Admin thấy, không định tuyến, không thông báo; lên `REVIEW` cùng dòng khi đủ 60 ngày) để đẩy sớm có đối tượng (`QĐ-111ay`, `FR-4.12`): xem OVERNIGHT-DECISIONS `D-73` (đã đổi sang phương án B ở FIX-B3 `B3A-01`, `D-87`).

- `savings-summary/` (L3, đọc `ghost-seat` L0, `CatalogApi`, `LicensingSavingsApi`, `OrganizationReadApi`; không ai import) — báo cáo tiết kiệm năm (`GET /api/v1/savings-summary`, `savingsSummaryGet`, SPEC R1): tách tuyệt đối ba con số _có thể tiết kiệm_ (G3/G4 REVIEW/ACTION hôm nay), _đã tránh mua_ (`pool_grant_avoided_costs`), _thực giảm_ (giảm ghế gia hạn + hủy hẳn đã hết kỳ), kèm `reclaimedSeats` (K2), `cancelledPersonalPlans` (K1 chỉ đếm, trừ `TIME_LIMITED_EXPIRY` và `PLAN_SWITCH`), `kpi3` (null khi trống) và `byApplication` (tối đa 200). Quyền: `FINANCE`, `SPENDING_APPROVER`, `IT_ADMIN`.

- `usage-rules/` (L3 vì nhóm `threshold/` có controller; không ai import) — `G3`/`G4` hằng tuần (`qd103-ghost-seat-g3-g4`): `usage-rules.service.ts` (lượt `RULE_SCHEDULE_G3_G4`,
  `rule_set = G3_G4`, bỏ `K5` và chỉ xét `K4` `ACCOUNT` — loại `DEVICE_KEY`/`DEVICE_BUNDLED`), `usage-rules-context.service.ts` (đọc một lần: bàn giao, điều chuyển, miễn trừ, khuyến nghị có sẵn; mỗi ứng dụng một `evidenceFor`),
  `usage-rules-seat.service.ts` (một seat một transaction), `usage-gates.policy.ts` (cổng 2–4, thời hạn ≤ 1 tháng, miễn trừ, thu hồi, ba trạng thái
  `NO_DATA`/`UNMATCHED_IDENTITY`/`INSUFFICIENT_EVIDENCE`, năng lực nguồn, cổng 5 bao phủ), `usage-assessment.policy.ts` (đếm ngày theo **ngày bao phủ**: hợp các cửa
  sổ báo cáo tươi từ ngày dùng được, trừ nghỉ dài; ngưỡng ứng dụng > tham số tổ chức > 30/60/90), `confidence.policy.ts` (CF-1…CF-7, `HIGH/MEDIUM/LOW`, không %),
  `usage-evidence-snapshot.policy.ts` (bằng chứng chụp lại, không khối lượng), `potential-saving.policy.ts` (`amountAtPoint = seats × monthly × T`, `K2` tính `realisableOn = earliestReducibleOn` và `RENEWAL` 12 tháng / `NEXT_BILLING` 1 tháng, `K1` tính theo `commitmentTermMonths` `1 | 12` và `billingAnchorOn` cho `NEXT_BILLING`, `K4` giữ `realisableAt = 'NEVER'`), `usage-negation.service.ts` + `usage-import.listener.ts` + `collector/usage-collector.listener.ts`
  (hoạt động mới ⟹ `NEGATED` ngay khi xác nhận báo cáo hoặc khi collector gửi lô có `responses > 0` đổi; đã quyết thu hồi thì chỉ đặt
  `activity_after_decision_on`), `usage-stale-notice.service.ts`
  (`USAGE_SOURCE_STALE`), `threshold/` (`ghostSeatThresholdList` SUPER_ADMIN/IT_ADMIN, `Set`/`Delete` SUPER_ADMIN). `board/` thêm `ghostSeatSeatStateList` và khối
  `usage` của tóm tắt; bảng trạng thái seat (`ghost_seat_seat_states`) ở `ghost-seat/ghost-seat-seat-state.repo.ts` (L0).

## Trạng thái và quyền

`OPEN → RECLAIM_DECIDED → CLOSED` cho `G1`/`G2`. `G3`/`G4`: `OPEN` → (REVIEW/ACTION) `AWAITING_DECISION` (hoặc `WAITING_FOR_HEAD` khi phòng không có
trưởng phòng; `decision_due_on` vẫn tính, không đặt lại) → trưởng phòng chọn: **Giữ** `KEPT`, **Miễn trừ** `EXEMPTED` (≤ 12 tháng, ghi `ghost_seat_exemptions`),
**Thu hồi** `RECLAIM_DECIDED` (`SBF-18`, ân hạn `GHOST_SEAT_REVOCATION_GRACE_DAYS` ngày lịch → `provisioning_tasks.not_before`; quyền hết hạn ≤ 1 tháng ⟹ đóng
`LEFT_TO_EXPIRE`, không tác vụ). IT trả lại tối đa một lần: `RECLAIM_DECIDED → RETURNED_TO_HEAD` (hạn mới từ hôm nay). Người giữ có điều chuyển đã hiệu lực chưa đóng
⟹ `PAUSED` (`paused_at`, `pause_transfer_id`; `RECLAIM_DECIDED` không tạm dừng); điều chuyển đóng ⟹ `TRANSFER_SEAT_REVOKED` / hàng trưởng phòng hiện tại / `MONITOR`
về `OPEN`. Đóng kèm lý do `ACCEPTED`, `SUPERSEDED`, `SEAT_ENDED`, `FREE_SEATS_GONE`, `OUT_OF_SCOPE`, `KEPT`, `EXEMPTED`, `LEFT_TO_EXPIRE`, `TRANSFER_SEAT_REVOKED` (`NEGATED` của g3-g4). `G1` không có mức; `G2` luôn `ACTION`. Không có gì tự thu hồi
(`SoD-6`): chỉ IT Admin mở thu hồi `G2`, luôn qua `LicensingApi.openRevocation`.

## Job

`InternalRulesSweeper` chạy trong tiến trình API: lần đầu sau 5 phút, rồi mỗi 60 phút; khóa kỳ theo `RULE_SCHEDULE_G1_G2` nên chạy một lần cho
mỗi kỳ dù có nhiều instance. Chạy tay: `InternalRulesService.run(now)`; qua HTTP (IT Admin, Super Admin): `POST /api/v1/ghost-seat-rule-runs`
(`InternalRulesService.runNow`/`UsageRulesService.runNow`: kỳ riêng, cùng advisory lock với job; khuyến nghị không trùng nhờ partial UNIQUE mở).

`DecisionFollowUpSweeper` (mỗi giờ, lần đầu sau 6 phút): tạm dừng/tiếp tục theo điều chuyển → định tuyến → theo dõi trưởng phòng → thông báo quá hạn (ngày làm việc,
một lần cho trưởng phòng + IT Admin phụ trách) → nhắc miễn trừ ≤ 7 ngày (một lần) và đánh dấu `ended_at` miễn trừ đã qua. Chạy tay: `DecisionFollowUpService.run(now)`.
`GHOST_SEAT_NEW`/`GHOST_SEAT_ACTION_TIER` gộp theo tuần ISO cho mỗi người nhận (`eventKey` có `YYYY-Www`).

## Thứ tự khóa

Service của module khóa khuyến nghị (`FOR UPDATE`; hàng loạt thì `lockMany` theo `id` tăng dần, khử trùng) **trước** rồi mới gọi licensing; job dùng `FOR UPDATE SKIP LOCKED`. Listener kết cục chạy trong transaction của licensing (đã
khóa tác vụ) nên chọn khuyến nghị `FOR UPDATE SKIP LOCKED`; khuyến nghị bị khóa thì bỏ qua và lượt ngày đối soát từ trạng thái tác vụ.
Khóa `usage-evidence:<applicationId>:<employeeId>` (`pg_advisory_xact_lock`, sắp tăng dần) đồng bộ giữa nhận lô collector (`UsageCollectorListener`, lấy **ngoài** savepoint trước `rules.fenced` → `lockMany`) và lượt tuần `G3`/`G4` (`UsageRulesSeatService`, lấy đầu giao dịch seat **trước** `judge` và đọc lại `evidenceFor` → khuyến nghị → trạng thái seat).

## Extension point

- Đăng ký vào `licensing.revocation` (`RevocationListeners`) — `ghost-seat/ghost-seat-revocation.listener.ts`: chỉ xử lý `AFTER_WORK` có tác vụ
  `COMPLETED` và `CLOSED_FAILED`.
- Đăng ký vào `usage.import-confirmed` (`UsageImportListeners`) — `usage-rules/usage-import.listener.ts`: phủ định / gắn cờ `G3`/`G4` khi xác nhận báo cáo nhà cung cấp.
- Đăng ký vào `usage.collector-accepted` (`CollectorUsageListeners`) — `usage-rules/collector/usage-collector.listener.ts`: lấy khóa `usage-evidence` ngoài savepoint rồi phủ định / gắn cờ `G3`/`G4` ngay trong giao dịch nhận lô collector.

## TẠM CHỌN của module (chờ Owner / hạng mục sau)

Lô `K4` `DEVICE_KEY`/`DEVICE_BUNDLED` không sinh `G1`–`G4` (chỉ `K4` `ACCOUNT`); `leftOn` trong bằng chứng `G2` là `null` (chưa có facade ngày nghỉ
việc), `holder_left_on` là ngày lượt chạy phát hiện; thông báo `GHOST_SEAT_G2_DETECTED` mang `recommendationId`, `employeeId`, `applicationId` (quy tắc của hộp thư:
chỉ gọi người bằng id); enum khai sớm `G3`/`G4`, `PAUSED`, `KEPT`/`NEGATED`/`TRANSFER_SEAT_REVOKED` để luật thay thế `G2` và `KPI-5` chạy được trên DB thật.

## TẠM CHỌN của `qd103-ghost-seat-manager-decision`

Xem mục Verification trong [plan](../../../docs/workspace/items/qd103-ghost-seat-manager-decision/plan.md). Tóm tắt: `paused_at`/`pause_transfer_id` và `ghost_seat_exemptions`
tạo ở đây (thuộc g3-g4); `PersonnelApi.getTransfersInOverlap`/`getTransfersByIds` thêm tối thiểu; hàng đợi là danh sách phẳng sắp theo người giữ (`holderCount`);
chưa đăng ký `RevocationDecisionContributions` (W5 chưa có).

## TẠM CHỌN của `qd103-ghost-seat-g3-g4`

Xem Verification trong [plan](../../../docs/workspace/items/qd103-ghost-seat-g3-g4/plan.md): giá đọc qua `CatalogApi.getPlanPrice` (không thêm `LicensingApi.getSeatPricingFacts`); thông báo `USAGE_SOURCE_STALE` mang `applicationId`, `source`, `coverageTo`, `freshnessDays` tới IT Admin đầu tiên dùng được; `EvidenceSource.windows` thêm vào `UsageEvidenceApi` để đếm khoảng hở giữa các báo cáo.

G3/G4 tạm dừng khi người giữ nghỉ dài ngày. Khi người đó trở lại, hệ thống xét ghế và phòng hiện tại trước khi mở lại khuyến nghị. Hạn thu hồi sau quyết định tính theo `REVOCATION_DUE_WORKING_DAYS`.

## Chưa làm

Tích hợp `UsageEvidenceApi` thực tế của G7 (khi chưa kết nối nguồn bên ngoài, các seat `G3`/`G4` đánh giá theo dữ liệu bao phủ có sẵn).
