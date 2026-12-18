import type { NestedArrayEntry, RegistryEvent } from './api-collection-registry';

/**
 * The nested arrays of the routes of budget-review-v2 and the events that add them to the registry. One block for each lane, with its entries
 * and its events: a lane writes into its own block only.
 */

// L2 review
const REVIEW_OWNER = 'g5-budget-proposal-and-review';
const REVIEW_FINDING = 'LD-83';
const REVIEW_ARRAYS = [
  {
    key: 'budgetReviewPeriodGet#evidence',
    maxItems: 5,
    bound: 'MAX_REVIEW_EVIDENCE_ATTACHMENTS',
    rationale: 'An explanation accepts at most five evidence attachments and each submission replaces the evidence.',
  },
  {
    key: 'budgetReviewPeriodGet#needsForm.lines',
    maxItems: 200,
    bound: 'PROPOSAL_FORM_LINES_MAX',
    rationale: 'The explanation embeds the rows of the validated BM-10 workbook.',
  },
] as const;
const L2_REVIEW: { arrays: readonly NestedArrayEntry[]; events: readonly RegistryEvent[] } = {
  arrays: REVIEW_ARRAYS.map(({ key, maxItems, bound, rationale }) => ({
    key,
    classification: 'bounded',
    findings: [REVIEW_FINDING],
    owner: REVIEW_OWNER,
    businessMaximum: { maxItems, source: bound },
    rationale,
    removeWhen: `Review when ${bound} or the explanation write contract changes.`,
  })),
  events: REVIEW_ARRAYS.map(({ key, bound, rationale }) => ({
    registry: 'nested',
    key,
    change: 'added',
    to: 'bounded',
    bound,
    finding: REVIEW_FINDING,
    item: REVIEW_OWNER,
    date: '2026-12-16',
    reason: rationale,
  })),
};

// L3 transfer
const L3_TRANSFER: { arrays: readonly NestedArrayEntry[]; events: readonly RegistryEvent[] } = {
  arrays: [],
  events: [],
};

// L4 issue
const L4_ISSUE: { arrays: readonly NestedArrayEntry[]; events: readonly RegistryEvent[] } = { arrays: [], events: [] };

export const NESTED_ARRAYS_BRV2: readonly NestedArrayEntry[] = [L2_REVIEW, L3_TRANSFER, L4_ISSUE].flatMap(
  (block) => block.arrays,
);

export const BRV2_REGISTRY_EVENTS: readonly RegistryEvent[] = [L2_REVIEW, L3_TRANSFER, L4_ISSUE].flatMap(
  (block) => block.events,
);
