export interface DeadCodeExemption {
  file: string;
  name: string;
  reason: string;
}

export const DEAD_CODE_EXEMPTIONS: readonly DeadCodeExemption[] = [
  {
    file: 'src/cli/seed/demo-api-client.ts',
    name: 'hasSession',
    reason: 'Outside the reviewed removal list; held for individual review.',
  },
  {
    file: 'src/cli/seed/demo-dates.ts',
    name: 'dayBeforeNewYear',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/cli/seed/demo-dates.ts',
    name: 'endOfMonth',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/cli/seed/seed-calendar.ts',
    name: 'calendarFor',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/cli/seed/steps/bm10-template.fake.ts',
    name: 'fakeBm10Template',
    reason: 'Outside the reviewed removal list; held for individual review.',
  },
  {
    file: 'src/cli/seed/steps/file-builders.ts',
    name: 'versionWorkbook',
    reason: 'Outside the reviewed removal list; held for individual review.',
  },
  {
    file: 'src/cli/seed/steps/pdf-builders.ts',
    name: 'extractPdfText',
    reason: 'Non-production reference in test/support/seed-v6-queries.ts.',
  },
  {
    file: 'src/core/application/pagination.ts',
    name: 'normalizePageSize',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/core/csv.ts',
    name: 'parseCsv',
    reason: 'Outside the reviewed removal list; held for individual review.',
  },
  {
    file: 'src/core/extension/hook.ts',
    name: 'isBound',
    reason: 'Non-production reference in test/http/platform/extension-points.http-spec.ts.',
  },
  {
    file: 'src/core/term-limit.ts',
    name: 'checkTerm',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/core/term-limit.ts',
    name: 'k1RemainingBillingStart',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/core/term-limit.ts',
    name: 'renewalEndOf',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/infrastructure/config/database-host.ts',
    name: 'classifyDatabaseUrl',
    reason: 'Non-production reference in scripts/dev/local-database-host.mjs.',
  },
  {
    file: 'src/infrastructure/confirmation-code/confirmation-code-store.contract.ts',
    name: 'describeConfirmationCodeStoreContract',
    reason: 'Non-production reference in test/integration/platform/redis-confirmation-code-store.integration-spec.ts.',
  },
  {
    file: 'src/infrastructure/http/dto/success-envelope.dto.ts',
    name: 'SuccessEnvelope',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/infrastructure/http/user-messages.ts',
    name: 'extractMessageVariables',
    reason: 'Non-production reference in test/gates/user-messages.gate-spec.ts.',
  },
  {
    file: 'src/modules/ai-assist/invocation/invocation.repo.ts',
    name: 'markRunning',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/ai-assist/invocation/invocation.repo.ts',
    name: 'stuckOf',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/audit/action-catalog/audit-action-catalog.policy.ts',
    name: 'DYNAMIC_ACTION_FAMILIES',
    reason: 'Non-production reference in test/gates/audit-action-catalog.gate-spec.ts.',
  },
  {
    file: 'src/modules/budgets/attachment/budget-attachment.repo.ts',
    name: 'countAttachedByProposal',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/budgets/budget/budget-facts.service.ts',
    name: 'positiveMoney',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/budgets/budget/commitment.repo.ts',
    name: 'releaseExpensedTransfer',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/budgets/budget/version.repo.ts',
    name: 'totalsOf',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/budgets/commitment/month/commitment-month.policy.ts',
    name: 'applyToMonth',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/budgets/commitment/month/commitment-month.repo.ts',
    name: 'clearSettled',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/budgets/commitment/month/commitment-month.repo.ts',
    name: 'countHeldByYear',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/budgets/commitment/month/commitment-month.repo.ts',
    name: 'listPriorYearHeldByYear',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/budgets/commitment/month/commitment-month.repo.ts',
    name: 'lockByCommitmentAndMonths',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/budgets/cycle/cycle.dto.ts',
    name: 'CycleDetailWire',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/budgets/invoice/invoice-allocation.repo.ts',
    name: 'idsWithLines',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/budgets/invoice/invoice-allocation.repo.ts',
    name: 'totalOfInvoice',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/budgets/invoice/invoice-year-application.repo.ts',
    name: 'appliedOf',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/budgets/invoice/invoice-year-application.repo.ts',
    name: 'sumTransferNegativeOfCommitment',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/budgets/proposal/form/proposal-form-lines.json.ts',
    name: 'proposalFormLinesJson',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/budgets/review/budget-review.repo.ts',
    name: 'costCenterIdsOf',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/budgets/running-uncommitted/running-uncommitted.policy.ts',
    name: 'runningUncommittedByCostCenter',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/budgets/seat-month/seat-month-pool.service.ts',
    name: 'yearLineMinor',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/budgets/seat-month/seat-month.repo.ts',
    name: 'countOfMonth',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/budgets/shared-pool-line/license-lot-charge.repo.ts',
    name: 'findOfKey',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/budgets/shared-pool-line/shared-pool-line.policy.ts',
    name: 'daysPaidOf',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/budgets/shared-pool-line/shared-pool-line.policy.ts',
    name: 'isPoolOverReserve',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/budgets/shared-pool-line/shared-pool-line.repo.ts',
    name: 'invoiceVariancesByMonth',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/catalog/functional-group/functional-group-standard.policy.ts',
    name: 'systemKeyOfStandardName',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/catalog/public/catalog.api.ts',
    name: 'getPlanResponsibleItAdminId',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/catalog/public/seat-ledger.api.ts',
    name: 'findSeatPurchases',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/catalog/public/workspace.api.ts',
    name: 'adminsOf',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/catalog/public/workspace.api.ts',
    name: 'defaultWorkspaceOfVendor',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/catalog/subscription-line/ledger/seat-ledger.repo.ts',
    name: 'findItemGrant',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/catalog/subscription-line/subscription-line.repo.ts',
    name: 'findServing',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/catalog/subscription/pool/subscription-pool.policy.ts',
    name: 'liveIdsByPlan',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/catalog/subscription/pool/subscription-pool.policy.ts',
    name: 'liveSiblingsOf',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/catalog/subscription/subscription.errors.ts',
    name: 'PrimaryRefusal',
    reason: 'Outside the reviewed removal list; held for individual review.',
  },
  {
    file: 'src/modules/devices/registry/registry.repo.ts',
    name: 'deviceIdByAssetCode',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/finance/public/finance.api.ts',
    name: 'snapshotMoney',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/identity-access/access-block/access-block.service.ts',
    name: 'isBlockedOn',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/identity-access/confirmation/confirmation-code.policy.ts',
    name: 'CONFIRMATION_CODE_HOURLY_PER_SUBJECT_LIMIT',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/identity-access/confirmation/confirmation-code.policy.ts',
    name: 'StoredConfirmation',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/identity-access/confirmation/confirmation-code.policy.ts',
    name: 'verifyConfirmationCode',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/licensing/assignment/assignment.service.ts',
    name: 'findRecord',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/licensing/department-tools/department-software.dto.ts',
    name: 'NewApplicationAcceptanceBodyInput',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/licensing/expiry/expiry.policy.ts',
    name: 'reminderDayOf',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/licensing/expiry/expiry.policy.ts',
    name: 'revocationOpensOn',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/licensing/licensing-alerts.policy.ts',
    name: 'usableOrNull',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/licensing/provisioning/provisioning-task.repo.ts',
    name: 'hasLiveRevocation',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/licensing/public/licensing-department-tools.api.ts',
    name: 'addDepartmentSoftwareFromCatalogLink',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/licensing/public/licensing-open-grants.api.ts',
    name: 'listK1AnnualRootsOfRequests',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/licensing/public/licensing.api.ts',
    name: 'countSeatsOfSubscriptions',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/licensing/public/licensing.api.ts',
    name: 'recordProvisioningFailure',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/licensing/shared-pool/shared-pool-capacity.repo.ts',
    name: 'freeKeysOf',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/licensing/subscription-renewal/lines/subscription-line-target.repo.ts',
    name: 'ofRenewal',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/licensing/subscription-renewal/savings/renewal-savings.repo.ts',
    name: 'findByNextSubscriptionId',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/licensing/subscription-renewal/subscription-renewal-auto.repo.ts',
    name: 'ofRenewals',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/licensing/subscription-renewal/subscription-renewal-seat.repo.ts',
    name: 'countHeldOn',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/licensing/subscription-renewal/subscription-renewal.repo.ts',
    name: 'closeStale',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/licensing/subscription-renewal/subscription-renewal.repo.ts',
    name: 'insertReleased',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/notifications/inbox/notification-text/inbox-notification-text.policy.ts',
    name: 'templateSyntaxIssues',
    reason: 'Outside the reviewed removal list; held for individual review.',
  },
  {
    file: 'src/modules/notifications/inbox/notification-text/inbox-notification-text.policy.ts',
    name: 'templateVariables',
    reason: 'Outside the reviewed removal list; held for individual review.',
  },
  {
    file: 'src/modules/operating-parameters/non-working-dates.service.ts',
    name: 'isNonWorking',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/optimization/escalation/escalation-facts.service.ts',
    name: 'isInCharge',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/organization/public/organization-history.api.ts',
    name: 'announceDueChanges',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/organization/public/organization-history.api.ts',
    name: 'getHeadPeriodsOf',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/organization/public/organization-read.api.ts',
    name: 'assertStartedInDepartment',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/organization/public/organization-read.api.ts',
    name: 'getCostCentersByCodes',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/organization/public/organization-read.api.ts',
    name: 'getDepartmentIdsInChargeOf',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/organization/public/organization-read.api.ts',
    name: 'lockDepartmentForEntry',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/organization/public/organization.api.ts',
    name: 'createUnitCostCenter',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/organization/public/organization.api.ts',
    name: 'emitChange',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/organization/public/organization.api.ts',
    name: 'getCostCenterUse',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/organization/public/organization.api.ts',
    name: 'getDepartmentUse',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/personnel/it-handover/it-handover.policy.ts',
    name: 'plansLeftWithoutAdmin',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/personnel/offboarding/offboarding.repo.ts',
    name: 'findLiveOf',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/personnel/personnel-self-action.policy.ts',
    name: 'personnelWriterRefusal',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/requests/cancellation/cancellation.policy.ts',
    name: 'isOpenForLeaver',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/requests/grant-queue/grant-queue.repo.ts',
    name: 'GRANT_QUEUE_STATE_MAP',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/requests/grant/seat-release.policy.ts',
    name: 'lateGrantShare',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/requests/grant/seat-release.policy.ts',
    name: 'revocationEndsOn',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/requests/grant/seat-release.repo.ts',
    name: 'requestCostCenters',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/requests/group-request/group-line-decision.policy.ts',
    name: 'refusalsWithoutReason',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/requests/group-request/group-withdrawal.policy.ts',
    name: 'hasGrantTask',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/requests/need-decision-queue/need-decision-queue.repo.ts',
    name: 'firstGivenOpenOf',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/requests/need-decision-queue/need-decision-queue.repo.ts',
    name: 'openAmong',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/requests/purchase-invoice/purchase-invoice-plan.service.ts',
    name: 'poolSubscriptionOfRequest',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/requests/repricing/quote-pricing.policy.ts',
    name: 'priceFromQuote',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/requests/repricing/quote-pricing.policy.ts',
    name: 'pricingRecordOfQuote',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/requests/request-draft/request-draft.policy.ts',
    name: 'kindOfType',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/requests/request-intake/request-sender.service.ts',
    name: 'startOneStep',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/requests/request-ticket/request-ticket.dto.ts',
    name: 'ticketItemRefusalSchema',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/requests/reserve-confirmation/reserve-confirmation.repo.ts',
    name: 'ofSteps',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/requests/return-request/return-request.repo.ts',
    name: 'findAwaitingByTask',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/requests/spend/spend-routing.service.ts',
    name: 'backToSubmission',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/requests/spend/spend-step.repo.ts',
    name: 'firstGivenOpenSpendOf',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/requests/spend/spend-step.repo.ts',
    name: 'hasOpenStep',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/requests/spend/spend-step.repo.ts',
    name: 'openSpendAmong',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/usage/identity/identity.repo.ts',
    name: 'resolveByMapping',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/usage/identity/no-assignment-finding.repo.ts',
    name: 'countOpen',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
  {
    file: 'src/modules/usage/identity/no-assignment-finding.repo.ts',
    name: 'employeesWithOpen',
    reason: 'Inventory section 1: approved removal after a fresh reference check.',
  },
];
