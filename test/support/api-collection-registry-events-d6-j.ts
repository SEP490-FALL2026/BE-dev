import type { NestedArrayEntry, RegistryEvent } from './api-collection-registry';

const OWNER = 'api-list-detail-contract-remediation';
const FINDING = 'LD-84';
const BOUND = 'SPENDING_APPROVER_LIST_LIMIT';

export const J2_NESTED_ARRAYS: readonly NestedArrayEntry[] = [
  {
    key: 'spendingApproverDashboardGet#spendApprovalsFirst',
    classification: 'bounded',
    findings: [FINDING],
    owner: OWNER,
    businessMaximum: {
      maxItems: 5,
      source: `${BOUND} in spending-approver-dashboard.service.ts caps the overview preview list at 5 items.`,
    },
    rationale: 'Returns at most 5 open spend approval items for the Spending Approver dashboard preview.',
    removeWhen: 'Review if SPENDING_APPROVER_LIST_LIMIT changes.',
  },
  {
    key: 'spendingApproverDashboardGet#budgetVersionsFirst',
    classification: 'bounded',
    findings: [FINDING],
    owner: OWNER,
    businessMaximum: {
      maxItems: 5,
      source: `${BOUND} in spending-approver-dashboard.service.ts caps the overview preview list at 5 items.`,
    },
    rationale: 'Returns at most 5 SENT budget versions for the Spending Approver dashboard preview.',
    removeWhen: 'Review if SPENDING_APPROVER_LIST_LIMIT changes.',
  },
];

export const J2_REGISTRY_EVENTS: readonly RegistryEvent[] = J2_NESTED_ARRAYS.map((entry) => ({
  registry: 'nested',
  key: entry.key,
  change: 'added',
  to: 'bounded',
  bound: BOUND,
  finding: FINDING,
  item: OWNER,
  date: '2026-12-28',
  reason: entry.rationale,
  ownerDecision: 'SPEC-D6-JKL J2: SPENDING_APPROVER overview shows bounded first 5 items per queue.',
}));
