# Plan: grant-sla-overdue

- [Spec](spec.md); revision đầu vào: Docs `ff5165b`, BE `65c46047e`.
- Phụ trách: Neon (code + test). Thiết kế ban đầu bởi: Owner (hướng), Claude (spec/plan r2).
- Owner review: chưa review. Peer review: Claude review PR #134.
- Triển khai: `in-progress`. PR: #134 (`feat/grant-sla-overdue` → `dev`).

## Before coding

Đọc AGENTS.md, CLAUDE.md, docs/guides/quy-trinh-code-ai.md. Luồng tạo tác vụ hiện có: `ProvisioningGrantService.grant` →
`ProvisioningGrantWriter` (gọi `claimForGrant`) → `ProvisioningGrantTaskService.insertAndClaim` → `ProvisioningTaskRepo.insert`;
tác vụ sinh ra là `IN_PROGRESS` ngay, nên phần trễ trước khi IT bấm cấp chỉ lời nhắc bắt được. Licensing không import requests.

## Tasks

### Task 1: tham số

- Files: `operating-parameters/parameter-definitions.policy.ts` (+ spec: `EXPECTED_KEYS`, bảng label).
- Depends on: none.
- Acceptance: `GRANT_SLA_WORKING_DAYS` mặc định 2 (T12).
- Verify: unit `parameter-definitions.policy.spec.ts` xanh.

### Task 2: policy thuần

- Files: `requests/timing/request-timing.policy.ts` (export `approvedAtOf`), `requests/sla/grant-sla.policy.ts` + spec cạnh nó.
- Depends on: none.
- Acceptance: mốc, `dueOn`, trễ, đối tượng (T1–T4).
- Verify: unit `grant-sla.policy.spec.ts` xanh.

### Task 3: migration enum

- Files: `prisma/migrations/<ts>_requests_grant_sla_subject_kind/migration.sql`, `prisma/models/requests.prisma`.
- Depends on: none.
- Acceptance: `ALTER TYPE "SlaSubjectKind" ADD VALUE 'GRANT'`; check `step_sla_reminders_kind_check` giữ nguyên.
- Verify: `pnpm prisma:validate`, gate `migration-order`.

### Task 4: thông báo + audit

- Files: `notifications.types.ts`, `inbox.policy.ts`, `notification-texts-mf1-sla.types.ts`, các spec text, `audit-action-catalog-requests-steps.types.ts`.
- Depends on: none.
- Acceptance: `GRANT_SLA_REMINDER` có text Việt/Anh; action `ACCESS_REQUEST.GRANT_SLA_REMINDED`.
- Verify: `pnpm typecheck`, unit các spec text.

### Task 5: quét và nhắc

- Files: `step-sla.policy.ts`, `reminder-writer.service.ts`, `sla-subject.repo.ts`, `sla-recipient-facts.service.ts`, `step-sla.service.ts`,
  `public/step-sla-sweep.api.ts`.
- Depends on: Task 2, 3, 4.
- Acceptance: `sweepGrants` theo spec mục 4–7 (T5–T10).
- Verify: integration `test/integration/requests/step-sla-grant.integration-spec.ts` (giả ngày, năm tương đối `h.next`).

### Task 6: hạn trên tác vụ cấp

- Files: `licensing/public/licensing.types.ts`, `requests/grant/access-request-grant.listener.ts` (+ spec), `requests/grant/grant-settlement.service.ts`,
  `licensing/provisioning/tasks/provisioning-grant-*.ts`, `provisioning-task.repo.ts`.
- Depends on: Task 2.
- Acceptance: `due_on` ghi cho `GRANT`; bộ lọc `overdue` bắt tác vụ cấp trễ (T11).
- Verify: `pnpm arch:check`; integration T11.

### Checkpoint

`pnpm typecheck`, eslint các file sửa, unit các file sửa, `pnpm arch:check`, `pnpm rules:check` xanh trước khi push.

## Verification and handoff

| Lệnh / kiểm tra AC                              | Revision / môi trường | Kết quả thực chạy        | Giới hạn / việc còn lại                     |
| ----------------------------------------------- | --------------------- | ------------------------ | ------------------------------------------- |
| Neon: typecheck, arch:check, unit, T5–T11 local | `58f973799`           | xanh (theo báo cáo Neon) | CI quality đỏ do spec/plan sai mẫu — đã sửa |

- [ ] AC trong scope có bằng chứng; lỗi đã xử lý hoặc ghi blocker.
- [ ] Spec/plan/test design phản ánh đúng implementation cuối; peer review đã xử lý hoặc ghi disposition.
- [ ] Diff cuối đã tự review; phần chưa kiểm chứng ghi rõ.
- [ ] Giao Owner review trên revision cụ thể; chỉ ghi `merged-dev` sau khi merge thật.
