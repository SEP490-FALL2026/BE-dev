import type { NestedArrayEntry, RegistryEvent } from './api-collection-registry';

const bounds = [
  [
    'purchaseInvoiceReadingGet#reading.result.lines',
    10,
    'The PDF extraction contract permits up to ten invoice lines.',
  ],
  [
    'purchaseInvoiceReadingGet#reading.result.checks',
    4,
    'The deterministic invoice policy carries four possible checks.',
  ],
] as const;

export const NESTED_ARRAYS_W5A_B11: readonly NestedArrayEntry[] = bounds.map(([key, maxItems, rationale]) => ({
  key,
  classification: 'bounded',
  findings: [],
  owner: 'api-list-detail-contract-remediation',
  businessMaximum: { maxItems, source: 'invoiceFieldsSchema in invoice-span.policy.ts enforces max(' + maxItems + ')' },
  rationale,
  removeWhen: 'Review when invoiceFieldsSchema changes.',
}));

export const W5A_B11_REGISTRY_EVENTS: readonly RegistryEvent[] = bounds.map(([key, maxItems, reason]) => ({
  registry: 'nested',
  key,
  change: 'added',
  to: 'bounded',
  bound: 'max(' + maxItems + ')',
  finding: 'LD-14',
  item: 'api-list-detail-contract-remediation',
  date: '2026-11-30',
  reason,
}));
