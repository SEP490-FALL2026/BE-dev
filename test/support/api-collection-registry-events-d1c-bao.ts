import type { NestedArrayEntry, RegistryEvent } from './api-collection-registry';

const VERSION_FORM_COLLECTIONS = [
  { key: 'budgetVersionGet#version.formCheck.lines', maxItems: 200, source: 'VERSION_FORM_LINES_MAX' },
  { key: 'budgetVersionGet#version.formCheck.warnings', maxItems: 401, source: 'VERSION_FORM_WARNINGS_MAX' },
] as const;

export const D1C_BAO_NESTED_ARRAYS: readonly NestedArrayEntry[] = VERSION_FORM_COLLECTIONS.map(
  ({ key, maxItems, source }) => ({
    key,
    classification: 'bounded',
    findings: ['LD-82'],
    owner: 'openapi-response-examples',
    businessMaximum: { maxItems, source: `${source} in budget-forms/version-form.types.ts` },
    rationale: 'Version detail includes the stored BM-12 check.',
    removeWhen: 'Review when the BM-12 reader, persistence or the DTO limit changes.',
  }),
);

export const D1C_BAO_REGISTRY_EVENTS: readonly RegistryEvent[] = VERSION_FORM_COLLECTIONS.map(({ key, source }) => ({
  registry: 'nested',
  key,
  change: 'added',
  to: 'bounded',
  bound: source,
  finding: 'LD-82',
  item: 'openapi-response-examples',
  date: '2026-12-16',
  reason: 'The stored BM-12 check is read with the version.',
}));
