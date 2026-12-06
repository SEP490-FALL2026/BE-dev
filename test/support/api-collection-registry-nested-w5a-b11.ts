import type { NestedArrayEntry, RegistryEvent } from './api-collection-registry';

const bounds = [
  [
    'purchaseInvoiceReadingGet#reading.result.lines',
    10,
    'The PDF extraction contract permits up to ten invoice lines.',
  ],
  [
    'purchaseInvoiceReadingGet#reading.result.checks',
    6,
    'The deterministic invoice policy carries six possible checks (including tax total and tax rate checks).',
  ],
  [
    'purchaseInvoiceReadingGet#reading.result.taxLines',
    3,
    'The inv-schema-v2 contract permits up to three tax lines per invoice.',
  ],
  ['purchaseInvoiceReadingGet#reading.prefill.layout', 9, 'Invoice layout tags are bounded to the nine values D0..D8.'],
  [
    'purchaseInvoiceReadingGet#reading.prefill.cells.{}.reasons',
    12,
    'Prefill cell reasons are bounded to max(12) by prefillCellSchema.',
  ],
  [
    'purchaseInvoiceReadingGet#reading.prefill.missing',
    11,
    'Prefill missing field names are bounded to the 11 prefill fields.',
  ],
  [
    'purchaseInvoiceReadingGet#reading.prefill.lines',
    10,
    'Prefill classified lines mirror the extraction cap of ten lines.',
  ],
  [
    'purchaseInvoiceReadingGet#reading.prefill.taxes',
    4,
    'Prefill classified taxes are bounded to max(4) by invoicePrefillSchema.',
  ],
  [
    'purchaseInvoiceReadingGet#reading.prefill.warnings',
    10,
    'Prefill warnings are bounded to max(10) by invoicePrefillSchema.',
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
