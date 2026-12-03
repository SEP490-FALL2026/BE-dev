import type { NestedArrayEntry, RegistryEvent } from './api-collection-registry';

/** The nested array of the stock review (budget-lite H4): the departments the free seats of a row came from. */
export const NESTED_ARRAYS_BUDGET_LITE_STOCK: readonly NestedArrayEntry[] = [
  {
    key: 'stockReviewList#vacatedFrom',
    classification: 'bounded',
    findings: [],
    owner: 'api-list-detail-contract-remediation',
    businessMaximum: {
      maxItems: 100,
      source:
        'MAX_VACATED_SOURCES in stock-review.dto.ts, the maxItems of the array in the schema: stock-review.service.ts keeps the latest ends, at most the free seats of the row and never more than a hundred',
    },
    rationale: 'Where the free seats of a row came from; the rows themselves are paged.',
    removeWhen: 'Review when MAX_VACATED_SOURCES changes or a row needs every end of a month.',
  },
];

export const BUDGET_LITE_STOCK_REGISTRY_EVENTS: readonly RegistryEvent[] = NESTED_ARRAYS_BUDGET_LITE_STOCK.map(
  ({ key }) => ({
    registry: 'nested',
    key,
    change: 'added',
    to: 'bounded',
    bound: 'MAX_VACATED_SOURCES',
    finding: 'LD-14',
    item: 'api-list-detail-contract-remediation',
    date: '2026-12-03',
    reason:
      'The departments the free seats of a row of the stock review came from: at most MAX_VACATED_SOURCES entries.',
  }),
);
