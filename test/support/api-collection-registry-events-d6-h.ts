import type { NestedArrayEntry, RegistryEvent } from './api-collection-registry';

const OWNER = 'api-list-detail-contract-remediation';
const FINDING = 'LD-84';
const BOUND = 'MAX_EVIDENCE_FILES';

export const H4_NESTED_ARRAYS: readonly NestedArrayEntry[] = [
  {
    key: 'invoiceDiscrepancyGet#evidenceFiles',
    classification: 'bounded',
    findings: [FINDING],
    owner: OWNER,
    businessMaximum: {
      maxItems: 3,
      source: `${BOUND} / z.array(evidenceFileSchema).max(3) in invoice-discrepancy.dto.ts caps closure evidence files at 3.`,
    },
    rationale: 'Returns at most 3 uploaded INVOICE_DISCREPANCY_EVIDENCE files attached when closing the discrepancy.',
    removeWhen: 'Review if the maximum evidence files allowed per discrepancy closure changes.',
  },
];

export const H4_REGISTRY_EVENTS: readonly RegistryEvent[] = H4_NESTED_ARRAYS.map((entry) => ({
  registry: 'nested',
  key: entry.key,
  change: 'added',
  to: 'bounded',
  bound: BOUND,
  finding: FINDING,
  item: OWNER,
  date: '2026-12-28',
  reason: entry.rationale,
  ownerDecision: 'SPEC-D6 H4: invoice discrepancy closure attaches 0..3 INVOICE_DISCREPANCY_EVIDENCE files.',
}));
