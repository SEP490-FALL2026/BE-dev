import type { NestedArrayEntry, RegistryEvent } from './api-collection-registry';

export const NESTED_ARRAYS_W5A_B5: readonly NestedArrayEntry[] = [
  {
    key: 'budgetCommitmentList#flags',
    classification: 'bounded',
    findings: [],
    owner: 'g5-commitment-creation',
    businessMaximum: {
      maxItems: 1,
      source:
        'commitmentSchema.flags in commitment.dto.ts enforces maxItems 1: APPROVED_DESPITE_CROSS_CHECK is the only commitment flag in SPEC 6.2.1(11).',
    },
    rationale:
      'Finance sees whether an approval confirmed a cross-check conflict; Manager receives an empty array of the same shape.',
    removeWhen:
      'Review when another commitment flag is specified or the bounded schema changes; D-32 records the Owner decision for this registration.',
  },
];

export const W5A_B5_REGISTRY_EVENTS: readonly RegistryEvent[] = [
  {
    registry: 'nested',
    key: 'budgetCommitmentList#flags',
    change: 'added',
    to: 'bounded',
    bound: 'commitmentSchema.flags',
    finding: 'LD-14',
    item: 'g5-commitment-creation',
    date: '2026-11-30',
    reason: 'W5a SPEC 6.2.1(11), restored B5: one commitment flag, only for Finance; D-32 records the Owner decision.',
  },
];
