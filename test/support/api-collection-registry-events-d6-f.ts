import type { NestedArrayEntry, RegistryEvent } from './api-collection-registry';

export const F14_LATE_GRANT_CARRIES: NestedArrayEntry = {
  key: 'budgetCycleCarriedOverList#data.lateGrantCarries',
  classification: 'unbounded',
  findings: ['LD-06'],
  owner: 'qd103-budget-baseline-annual-check',
  rationale:
    'SPEC-D6-F F14 lists each additional held seat for the selected Cost Center separately from the paginated requests.',
  removeWhen: 'Review when the reconciliation moves late-grant holds to a separately paginated read.',
};

export const F14_REGISTRY_EVENT: RegistryEvent = {
  registry: 'nested',
  key: F14_LATE_GRANT_CARRIES.key,
  change: 'added',
  to: 'unbounded',
  finding: 'LD-06',
  item: F14_LATE_GRANT_CARRIES.owner,
  date: '2026-12-27',
  reason: F14_LATE_GRANT_CARRIES.rationale,
  ownerDecision:
    'SPEC-D6-F v0.11 F14, Finance nhìn thấy: list each additional held seat outside the request pagination.',
};
