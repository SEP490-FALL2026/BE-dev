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
    file: 'src/modules/audit/action-catalog/audit-action-catalog.policy.ts',
    name: 'DYNAMIC_ACTION_FAMILIES',
    reason: 'Non-production reference in test/gates/audit-action-catalog.gate-spec.ts.',
  },
  {
    file: 'src/modules/catalog/subscription/subscription.errors.ts',
    name: 'PrimaryRefusal',
    reason: 'Outside the reviewed removal list; held for individual review.',
  },
  {
    file: 'src/modules/licensing/department-tools/department-software.policy.ts',
    name: 'normalizedNote',
    reason:
      'GAP-E1: keep the standalone pre-insert normalization policy pending a decision on the legacy note contract.',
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
    file: 'src/modules/organization/public/organization.types.ts',
    name: 'HeadPeriodOfEmployee',
    reason: 'GAP-E1: public organization history type outside the reviewed removal list.',
  },
  {
    file: 'src/modules/requests/access-request/quote.types.ts',
    name: 'Quote',
    reason: 'GAP-E1: stored quote type outside the reviewed removal list.',
  },
];
