import type { NestedArrayEntry, RegistryEvent } from './api-collection-registry';

export const NESTED_ARRAYS_W5A_B8: readonly NestedArrayEntry[] = [
  {
    key: 'purchaseInvoiceReconciliationGet#reconciliation.rows',
    classification: 'bounded',
    findings: [],
    owner: 'api-list-detail-contract-remediation',
    businessMaximum: {
      maxItems: 7,
      source:
        'RECONCILIATION_FIELDS in reconciliation.policy.ts and the matching length in invoice-reconciliation.dto.ts',
    },
    rationale: 'The Finance view contains one row for each of the seven invoice fields.',
    removeWhen: 'Review when RECONCILIATION_FIELDS changes.',
  },
  {
    key: 'purchaseInvoiceReconciliationGet#reconciliation.flags',
    classification: 'bounded',
    findings: [],
    owner: 'api-list-detail-contract-remediation',
    businessMaximum: {
      maxItems: 4,
      source:
        'The flags schema in requests-invoice-reconciliation.types.ts enforces max(PURCHASE_INVOICE_FLAGS.length).',
    },
    rationale: 'The Finance view carries the existing invoice flags.',
    removeWhen: 'Review when the purchase invoice flags change.',
  },
  {
    key: 'purchaseInvoiceReconciliationGet#reconciliation.fileWarnings',
    classification: 'bounded',
    findings: [],
    owner: 'api-list-detail-contract-remediation',
    businessMaximum: {
      maxItems: 2,
      source:
        'The fileWarnings schema in requests-invoice-reconciliation.types.ts enforces max(RECONCILIATION_FILE_WARNINGS.length).',
    },
    rationale: 'The Finance view carries credit-note and sign-uncertainty warnings from file readings.',
    removeWhen: 'Review when RECONCILIATION_FILE_WARNINGS changes.',
  },
];

export const W5A_B8_REGISTRY_EVENTS: readonly RegistryEvent[] = [
  {
    registry: 'nested',
    key: 'purchaseInvoiceReconciliationGet#reconciliation.rows',
    change: 'added',
    to: 'bounded',
    bound: 'RECONCILIATION_FIELDS',
    finding: 'LD-14',
    item: 'api-list-detail-contract-remediation',
    date: '2026-11-30',
    reason: 'Owner decision W5a D-2 approves the seven rows of the Finance reconciliation view.',
  },
  {
    registry: 'nested',
    key: 'purchaseInvoiceReconciliationGet#reconciliation.flags',
    change: 'added',
    to: 'bounded',
    bound: 'PURCHASE_INVOICE_FLAGS',
    finding: 'LD-14',
    item: 'api-list-detail-contract-remediation',
    date: '2026-11-30',
    reason: 'Owner decision W5a D-2 approves the existing invoice flags in the Finance reconciliation view.',
  },
  {
    registry: 'nested',
    key: 'purchaseInvoiceReconciliationGet#reconciliation.fileWarnings',
    change: 'added',
    to: 'bounded',
    bound: 'RECONCILIATION_FILE_WARNINGS',
    finding: 'LD-14',
    item: 'api-list-detail-contract-remediation',
    date: '2027-01-01',
    reason:
      'Owner decision D31-31 adds bounded fileWarnings (CREDIT_NOTE, SIGN_UNCERTAIN) to the Finance reconciliation view.',
  },
];
