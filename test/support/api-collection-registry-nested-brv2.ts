import type { NestedArrayEntry, RegistryEvent } from './api-collection-registry';

/**
 * The nested arrays of the routes of budget-review-v2 and the events that add them to the registry. One block for each lane, with its entries
 * and its events: a lane writes into its own block only.
 */

// L2 review
const L2_REVIEW: { arrays: readonly NestedArrayEntry[]; events: readonly RegistryEvent[] } = { arrays: [], events: [] };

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
