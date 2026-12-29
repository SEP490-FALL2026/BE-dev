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
    name: 'lockByCommitmentAndMonths',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/budgets/running-uncommitted/running-uncommitted.policy.ts',
    name: 'runningUncommittedByCostCenter',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
  },
  {
    file: 'src/modules/catalog/subscription/subscription.errors.ts',
    name: 'PrimaryRefusal',
    reason: 'Outside the reviewed removal list; held for individual review.',
  },
  {
    file: 'src/modules/licensing/public/licensing-department-tools.api.ts',
    name: 'addDepartmentSoftwareFromCatalogLink',
    reason: 'Inventory section 2: preserve covered behavior before removing the test-only entry point.',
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
    file: 'src/modules/requests/group-request/group-line-decision.policy.ts',
    name: 'refusalsWithoutReason',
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
];
