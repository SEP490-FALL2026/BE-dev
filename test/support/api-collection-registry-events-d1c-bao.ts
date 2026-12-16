import type { NestedArrayEntry, RegistryEvent } from './api-collection-registry';

const FORM_COLLECTIONS = [
  { key: 'budgetVersionGet#version.formCheck.lines', maxItems: 200, source: 'VERSION_FORM_LINES_MAX' },
  { key: 'budgetVersionGet#version.formCheck.warnings', maxItems: 401, source: 'VERSION_FORM_WARNINGS_MAX' },
  { key: 'budgetCycleGet#ceilingDocument.warnings', maxItems: 8, source: 'CEILING_DOCUMENT_WARNINGS_MAX' },
  { key: 'budgetCyclePackage#ceilingDocument.warnings', maxItems: 8, source: 'CEILING_DOCUMENT_WARNINGS_MAX' },
] as const;

export const D1C_BAO_NESTED_ARRAYS: readonly NestedArrayEntry[] = FORM_COLLECTIONS.map(({ key, maxItems, source }) => ({
  key,
  classification: 'bounded',
  findings: ['LD-82'],
  owner: 'openapi-response-examples',
  businessMaximum: { maxItems, source },
  rationale: 'Budget details read the bounded workbook lines or warnings.',
  removeWhen: 'Review when a workbook reader or its DTO limit changes.',
}));

export const D1C_BAO_REGISTRY_EVENTS: readonly RegistryEvent[] = FORM_COLLECTIONS.map(({ key, source }) => ({
  registry: 'nested',
  key,
  change: 'added',
  to: 'bounded',
  bound: source,
  finding: 'LD-82',
  item: 'openapi-response-examples',
  date: '2026-12-16',
  reason: 'Budget details read bounded workbook lines or warnings.',
}));
