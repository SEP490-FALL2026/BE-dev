import type { RegistryEvent } from './api-collection-registry';
import { W5A_B3_REGISTRY_EVENTS } from './api-collection-registry-nested-w5a-b3';
import { W5A_B4_REGISTRY_EVENTS } from './api-collection-registry-nested-w5a-b4';
import { W5A_B5_REGISTRY_EVENTS } from './api-collection-registry-nested-w5a-b5';
import { W5A_B7_REGISTRY_EVENTS } from './api-collection-registry-nested-w5a-b7';
import { W5A_B8_REGISTRY_EVENTS } from './api-collection-registry-nested-w5a-b8';
import { W5A_B11_REGISTRY_EVENTS } from './api-collection-registry-nested-w5a-b11';
import { D5B_REGISTRY_EVENTS } from './api-collection-registry-nested-d5b';

/** Combined nested-array ledger events for Wave 5A and Wave 5B. */
export const W5_NESTED_REGISTRY_EVENTS: readonly RegistryEvent[] = [
  ...W5A_B3_REGISTRY_EVENTS,
  ...W5A_B4_REGISTRY_EVENTS,
  ...W5A_B5_REGISTRY_EVENTS,
  ...W5A_B7_REGISTRY_EVENTS,
  ...W5A_B8_REGISTRY_EVENTS,
  ...W5A_B11_REGISTRY_EVENTS,
  ...D5B_REGISTRY_EVENTS,
];
