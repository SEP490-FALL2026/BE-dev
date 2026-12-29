# Codex (gpt-6.2-sol, high, chỉ đọc) — readiness xác nhận hẹp — SPEC-S 2.0.8 trên `8e28d5dc8` — 21/12/2026 — NGUYÊN VĂN

Đã dùng persona EGM Implementation Readiness, `implementation-readiness-standard` và `verification-before-completion` để đối chiếu SPEC 2.0.8 và prompt Neon với SHA `8e28d5dc84ff8fbadf7216946224b2b8c3cc7b8e`.

| Điểm xác nhận | Kết quả | Bằng chứng |
|---|---|---|
| 1. Allowlist S1 | **ĐÃ** | §11 có đủ `organization.prisma`, `PRISMA_MODEL_OWNER` với `LicenseAssignmentInPlaceSwitch → licensing`, và `RUNTIME_TABLE_EXCEPTIONS` với đúng hai quyền `INSERT`, `SELECT`. `reconcile` và `verify` cùng đọc map quyền. Không thấy tệp bắt buộc bổ sung cho riêng bảng mới trong gate DB, test quyền, rules hay tài liệu sinh. `SPEC-S-2.0.md:446,483`, `organization.prisma:77–82`, `architecture-boundaries.gate-spec.ts:662–666`, `database-role-judgement.ts:14–19,169–176`, `database-role-provisioning.ts:77–81,99–106`, `database-business.md:16–25,59–63`, `scripts/arch/graph.mjs:1–2`. |
| 2. Allowlist S2 | **ĐÃ** | §5.2 giao `AssignmentRepo.recordInPlaceSwitch` cho ca (i). Allowlist S2 ghi rõ method này trong `assignment.repo.ts`, và prompt trỏ về §11. `SPEC-S-2.0.md:148,454,468`, `PROMPT-NEON-S-2.0.md:17,53`. |
| 3. VD-41(b) | **CHƯA** | Route legacy nhận hồ sơ `DECIDED` và cho ghi kỳ kế bắt đầu **03/01** vào ngày nghiệp vụ **05/01**. Điều kiện ngày so với ngày bắt đầu kỳ cũ. Riêng `L` đủ điều kiện carry để thành `L′ [03/01, 05/01)` và lùi `L.valid_until` về **03/01**. Nếu có tail `L′` này, kỳ vọng tiền vẫn đúng. Lô giữ **310.000** cho tháng 1, hoàn **270.000** cho 05–31/01 và còn **40.000**. Fixture hiện tại vướng `N`, như lỗi dưới đây. `subscription-renewals.controller.ts:242–252`, `renewal-outcome.service.ts:240–248,301–351`, `subscription-period.service.ts:361–370`, `assignment-carry.repo.ts:29–44`, `open-grant-task.repo.ts:199–223`, `year-start-commitments.policy.ts:211–230`, `seat-release.policy.ts:167–193`. |

| Lỗi mới | Việc cần chốt trước khi giao |
|---|---|
| **Required: VD-41(b) đưa cả `N` vào carry** | VD-41(b) kế thừa mốc mở `N` **30/12** từ VD-39 và VD-30. Sau khi hoàn tất ngày **05/01**, `N` vẫn có `valid_from = 30/12`, `valid_until = NULL` và đã hết tác vụ mở, nên lọt vào tập carry ngày **03/01**. `carry` hạ `valid_until` của cả tập về **03/01**. Với `N`, thao tác này vi phạm CHECK S1 yêu cầu `valid_until >= granted_on` vì `granted_on = 05/01`. Giao dịch rollback, nên test không có `L′` để kiểm tiền. Chốt riêng VD-41(b) mở `N` vào **03/01**, vẫn hoàn tất **05/01**. Điều kiện carry `validFrom < startDate` khi đó loại `N` và vẫn chọn `L`. `SPEC-S-2.0.md:67,233,369,377–378`, `subscription-renewal-seat.repo.ts:19–20,47–53`, `assignment.policy.ts:83–89`, `assignment-carry.repo.ts:42–44`. |

Đã kiểm chứng tĩnh trên SHA chỉ định. Chưa chạy PostgreSQL hay integration test.

**CHƯA SẴN SÀNG cho Neon bắt đầu.**
