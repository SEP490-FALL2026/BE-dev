import type { NestedArrayEntry, RegistryEvent } from './api-collection-registry';

/** Nested arrays added on budgetAdjustmentRequestList in wave D1c Neon (SPEC §4.6, §4.12, D14-59, LD-81). */
export const NESTED_ARRAYS_D1C_NEON: readonly NestedArrayEntry[] = [
  {
    key: 'budgetAdjustmentRequestList#attachments',
    classification: 'bounded',
    findings: ['LD-81'],
    owner: 'openapi-response-examples',
    businessMaximum: {
      maxItems: 5,
      source: 'ASK_ATTACHMENTS_MAX in budget-adjustment-request.dto.ts limits ASK files to 1 BM-10 plus up to 4 files.',
    },
    rationale:
      'ASK transfer requests have no detail route, so list items return their attached files directly (D14-59).',
    removeWhen: 'Review when ASK_ATTACHMENTS_MAX changes or an adjustment-request detail route is introduced.',
  },
  {
    key: 'budgetAdjustmentRequestList#formLines.lines',
    classification: 'bounded',
    findings: ['LD-81'],
    owner: 'openapi-response-examples',
    businessMaximum: {
      maxItems: 200,
      source: 'PROPOSAL_FORM_LINES_MAX in budget.dto.ts limits the saved BM-10 form lines.',
    },
    rationale: 'ASK transfer requests have no detail route, so list items include the stored BM-10 lines (D14-59).',
    removeWhen: 'Review when PROPOSAL_FORM_LINES_MAX changes or an adjustment-request detail route is introduced.',
  },
];

export const D1C_NEON_REGISTRY_EVENTS: readonly RegistryEvent[] = [
  {
    registry: 'nested',
    key: 'budgetAdjustmentRequestList#attachments',
    change: 'added',
    to: 'bounded',
    bound: 'ASK_ATTACHMENTS_MAX',
    finding: 'LD-81',
    item: 'openapi-response-examples',
    date: '2026-12-16',
    reason: 'ASK transfer requests have no detail route, so list items include up to 5 attached files (D14-59).',
  },
  {
    registry: 'nested',
    key: 'budgetAdjustmentRequestList#formLines.lines',
    change: 'added',
    to: 'bounded',
    bound: 'PROPOSAL_FORM_LINES_MAX',
    finding: 'LD-81',
    item: 'openapi-response-examples',
    date: '2026-12-16',
    reason: 'ASK transfer requests have no detail route, so list items include up to 200 stored BM-10 lines (D14-59).',
  },
];
