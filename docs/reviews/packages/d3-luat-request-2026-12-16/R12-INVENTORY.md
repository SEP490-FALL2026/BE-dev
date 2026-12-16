# R12 — danh mục quét tại origin/dev 95b87a1f5 (16/12/2026)

Lệnh: `git grep -l -E "NEW_SOFTWARE|AWAITING_IT_ASSESSMENT|IT_ASSESSMENT|IT_REJECTED|proposalPolicy|AccessRequestProposal|AccessRequestAssessment|accessRequestProposal|accessRequestAssessment|requests/assessment|assessment-queue|proposal-review" origin/dev -- <phạm vi>`. Đây là danh sách **ứng viên**: tệp phải SỬA (bỏ nhánh) hoặc XÓA; tệp có `NEW_SOFTWARE` thuộc R2 (đề xuất phòng) phải GIỮ.

## Xóa cả thư mục (40 tệp)

- `src/modules/requests/assessment/`
- `src/modules/requests/assessment-queue/`
- `src/modules/requests/proposal-review/`

## src ngoài 3 thư mục (không spec)

- `src/cli/seed/fixture/demo-fixture.types.ts`
- `src/cli/seed/fixture/shared-demo-v5/README.md`
- `src/cli/seed/fixture/shared-demo-v5/requests.ts`
- `src/cli/seed/steps/scenario-path.ts`
- `src/modules/notifications/inbox/inbox.policy.ts`
- `src/modules/notifications/inbox/notification-text/notification-labels.types.ts`
- `src/modules/notifications/inbox/notification-text/notification-texts-mf1-it.types.ts`
- `src/modules/notifications/inbox/notification-text/notification-texts-mf1.types.ts`
- `src/modules/notifications/public/notifications.types.ts`
- `src/modules/policies/README.md`
- `src/modules/requests/README.md`
- `src/modules/requests/access-request/access-request.dto.ts`
- `src/modules/requests/access-request/access-request.json.ts`
- `src/modules/requests/access-request/access-request.policy.ts`
- `src/modules/requests/access-request/access-request.repo.ts`
- `src/modules/requests/access-request/access-request.types.ts`
- `src/modules/requests/access-request/assessment-read.repo.ts`
- `src/modules/requests/access-request/need-decision.policy.ts`
- `src/modules/requests/access-request/open-request/open-request.repo.ts`
- `src/modules/requests/access-request/open-request/open-request.service.ts`
- `src/modules/requests/access-request/request-facts.service.ts`
- `src/modules/requests/access-request/withdrawal.policy.ts`
- `src/modules/requests/cancellation/beneficiary-gone-scope.policy.ts`
- `src/modules/requests/carried-over-rows/carried-over-rows.repo.ts`
- `src/modules/requests/catalog-link/catalog-link.service.ts`
- `src/modules/requests/grant-stage/grant-stage.policy.ts`
- `src/modules/requests/grant/grant.policy.ts`
- `src/modules/requests/my-requests/my-requests-facts.repo.ts`
- `src/modules/requests/my-requests/my-requests.policy.ts`
- `src/modules/requests/my-requests/my-requests.repo.ts`
- `src/modules/requests/my-requests/my-requests.service.ts`
- `src/modules/requests/need-decision/need-decision-effects.service.ts`
- `src/modules/requests/reassignment/controlled-wait.dto.ts`
- `src/modules/requests/renewal-apply/renewal-request.repo.ts`
- `src/modules/requests/repricing/repricing.service.ts`
- `src/modules/requests/request-intake/request-resubmission.service.ts`
- `src/modules/requests/request-reply/request-reply.policy.ts`
- `src/modules/requests/request-reply/request-reply.types.ts`
- `src/modules/requests/request-submission/request-preview.service.ts`
- `src/modules/requests/request-view/access-request-view-facts.service.ts`
- `src/modules/requests/requests-http.module.ts`
- `src/modules/requests/requests.module.ts`
- `src/modules/requests/sla/step-sla.policy.ts`
- `src/modules/requests/spend-approval-view/spend-approval-sources.service.ts`
- `src/modules/requests/spend/budget-check.service.ts`
- `src/modules/requests/spend/commitment-release.listener.ts`
- `src/modules/requests/spend/spend-routing.service.ts`
- `src/modules/requests/status/request-status-facts.service.ts`
- `src/modules/requests/status/request-status.repo.ts`
- `src/modules/requests/status/request-status.types.ts`
- `src/modules/requests/status/rules/status-rules-outcome.policy.ts`
- `src/modules/requests/status/rules/status-rules-progress.policy.ts`
- `src/modules/requests/status/rules/status-rules-related.policy.ts`
- `src/modules/requests/step-routing/reassignment.policy.ts`
- `src/modules/requests/step-routing/step-reassignment.repo.ts`
- `src/modules/requests/step-routing/step-target.service.ts`
- `src/modules/requests/timing/request-timing-summary.policy.ts`
- `src/modules/requests/timing/request-timing.dto.ts`
- `src/modules/requests/timing/request-timing.policy.ts`
- `src/modules/requests/timing/request-timings.controller.ts`
- `src/modules/requests/year-start-commitments/year-start-commitments.repo.ts`

## spec trong src ngoài 3 thư mục

- `src/cli/seed/fixture/shared-demo-v5-requests.spec.ts`
- `src/cli/seed/steps/scenario-path.spec.ts`
- `src/modules/notifications/inbox/notification-text/notification-text.absent.spec.ts`
- `src/modules/notifications/inbox/notification-text/notification-text.clarity-mf1.spec.ts`
- `src/modules/notifications/inbox/notification-text/notification-text.domains.spec.ts`
- `src/modules/requests/access-request/access-request.policy.spec.ts`
- `src/modules/requests/access-request/need-decision.policy.spec.ts`
- `src/modules/requests/access-request/routing.policy.spec.ts`
- `src/modules/requests/access-request/withdrawal.policy.spec.ts`
- `src/modules/requests/cancellation/beneficiary-gone-scope.policy.spec.ts`
- `src/modules/requests/cancellation/cancellation.policy.spec.ts`
- `src/modules/requests/catalog-link/catalog-link.service.spec.ts`
- `src/modules/requests/grant-stage/grant-stage.policy.spec.ts`
- `src/modules/requests/grant/grant.policy.spec.ts`
- `src/modules/requests/my-requests/my-requests.policy.spec.ts`
- `src/modules/requests/need-decision/need-decision-effects.service.spec.ts`
- `src/modules/requests/reassignment/spend-routing.service.spec.ts`
- `src/modules/requests/renewal-request/renewal-hold.listener.spec.ts`
- `src/modules/requests/request-intake/access-request.service.spec.ts`
- `src/modules/requests/request-intake/request-resubmission.service.spec.ts`
- `src/modules/requests/request-reply/request-reply.policy.spec.ts`
- `src/modules/requests/sla/step-sla.policy.spec.ts`
- `src/modules/requests/spend-submission/spend-batch.service.spec.ts`
- `src/modules/requests/status/request-status-recipients.service.spec.ts`
- `src/modules/requests/status/rules/request-status-rules-people.policy.spec.ts`
- `src/modules/requests/status/rules/request-status-rules-related.policy.spec.ts`
- `src/modules/requests/status/rules/request-status-rules-resubmission.policy.spec.ts`
- `src/modules/requests/status/rules/request-status-rules.policy.spec.ts`
- `src/modules/requests/step-routing/reassignment.policy.spec.ts`
- `src/modules/requests/step-routing/step-target.service.spec.ts`
- `src/modules/requests/timing/request-timing.policy.spec.ts`

## test/

- `test/gates/architecture-boundaries.gate-spec.ts`
- `test/http/platform/openapi-request-rules.http-spec.ts`
- `test/http/requests/access-request-timing-summary.http-spec.ts`
- `test/http/requests/assessment-decisions.http-spec.ts`
- `test/http/requests/assessment-queue.http-spec.ts`
- `test/http/requests/assessment-rejection.http-spec.ts`
- `test/http/requests/proposal-case-b.http-spec.ts`
- `test/integration/catalog/fx-prices-to-vnd-migration.integration-spec.ts`
- `test/integration/installation/seed-rerun.integration-spec.ts`
- `test/integration/licensing/subscription-renewal-seats-needed.integration-spec.ts`
- `test/integration/notifications/step-sla.integration-spec.ts`
- `test/integration/requests/access-request-constraints.integration-spec.ts`
- `test/integration/requests/access-request-control-gate.integration-spec.ts`
- `test/integration/requests/access-request-internal-registration.integration-spec.ts`
- `test/integration/requests/access-request-new-software.integration-spec.ts`
- `test/integration/requests/assessment-checklist.integration-spec.ts`
- `test/integration/requests/assessment-collections-query-count.integration-spec.ts`
- `test/integration/requests/assessment-decisions.integration-spec.ts`
- `test/integration/requests/assessment-in-charge.integration-spec.ts`
- `test/integration/requests/assessment-queue.integration-spec.ts`
- `test/integration/requests/department-head-loss.integration-spec.ts`
- `test/integration/requests/group-request-constraints.integration-spec.ts`
- `test/integration/requests/my-requests-read.integration-spec.ts`
- `test/integration/requests/my-requests.integration-spec.ts`
- `test/integration/requests/one-step-proposal-group.integration-spec.ts`
- `test/integration/requests/open-grant-request.integration-spec.ts`
- `test/integration/requests/proposal-case-b.integration-spec.ts`
- `test/integration/requests/request-price-source.integration-spec.ts`
- `test/integration/requests/request-resubmission-reply.integration-spec.ts`
- `test/integration/requests/request-status-notifications.integration-spec.ts`
- `test/integration/requests/requester-became-head-edges.integration-spec.ts`
- `test/integration/requests/spend-need-decision.integration-spec.ts`
- `test/integration/requests/step-reassignment-constraints.integration-spec.ts`
- `test/integration/requests/step-reassignment.integration-spec.ts`
- `test/integration/requests/term-until-year-end-migration.integration-spec.ts`
- `test/integration/requests/term-until-year-end.integration-spec.ts`
- `test/integration/requests/withdrawal-before-first-decision.integration-spec.ts`
- `test/integration/requests/year-start-commitments-migration.integration-spec.ts`
- `test/support/api-coverage-manifest.ts`
- `test/support/openapi-example-manifest.ts`
- `test/support/openapi-example-route-codes-requests.ts`
- `test/support/request-harness.ts`
- `test/support/seed-demo-v5-states.ts`

## prisma/models

- `prisma/models/catalog.prisma`
- `prisma/models/finance.prisma`
- `prisma/models/organization.prisma`
- `prisma/models/requests.prisma`
