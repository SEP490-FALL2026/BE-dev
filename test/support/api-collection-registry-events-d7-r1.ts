import type { NestedArrayEntry, RegistryEvent } from './api-collection-registry';

const OWNER = 'api-list-detail-contract-remediation';
const FINDING = 'LD-84';
const BOUND = 'SAVINGS_BY_APPLICATION_MAX';

export const R1_NESTED_ARRAYS: readonly NestedArrayEntry[] = [
  {
    key: 'savingsSummaryGet#byApplication',
    classification: 'bounded',
    findings: [FINDING],
    owner: OWNER,
    businessMaximum: {
      maxItems: 200,
      source: `${BOUND} in savings-summary.policy.ts caps the per-application breakdown at 200 applications.`,
    },
    rationale: 'Returns at most 200 per-application savings summary rows sorted by application name (SPEC R1).',
    removeWhen: 'Review if SAVINGS_BY_APPLICATION_MAX changes.',
  },
];

export const R1_REGISTRY_EVENTS: readonly RegistryEvent[] = R1_NESTED_ARRAYS.map((entry) => ({
  registry: 'nested',
  key: entry.key,
  change: 'added',
  to: 'bounded',
  bound: BOUND,
  finding: FINDING,
  item: OWNER,
  date: '2027-01-02',
  reason: entry.rationale,
  ownerDecision: 'SPEC D7 R1: savingsSummaryGet.byApplication is bounded to at most 200 applications.',
}));
