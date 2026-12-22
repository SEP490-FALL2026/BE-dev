import type { RegistryEvent } from './api-collection-registry';
import { CO1_REGISTRY_EVENTS } from './api-collection-registry-events-co1';
import { PL1_REGISTRY_EVENTS } from './api-collection-registry-events-pl1';
import { G9_REGISTRY_EVENTS } from './api-collection-registry-events-g9';
import { IA1_REGISTRY_EVENTS } from './api-collection-registry-events-ia1';
import { K1CL_REGISTRY_EVENTS } from './api-collection-registry-events-k1cl';
import { MF3B_REGISTRY_EVENTS } from './api-collection-registry-events-mf3b';
import { RD_REGISTRY_EVENTS } from './api-collection-registry-events-rd';
import { PI1_REGISTRY_EVENTS } from './api-collection-registry-events-pi1';
import { RC1_REGISTRY_EVENTS } from './api-collection-registry-events-rc1';
import { RC2_REGISTRY_EVENTS } from './api-collection-registry-events-rc2';
import { SM1_REGISTRY_EVENTS } from './api-collection-registry-events-sm1';
import { US1_REGISTRY_EVENTS } from './api-collection-registry-events-us1';
import { W6_REGISTRY_EVENTS } from './api-collection-registry-events-w6';
import { XIT_REGISTRY_EVENTS } from './api-collection-registry-events-xit';
import { BUDGET_LITE_STOCK_REGISTRY_EVENTS } from './api-collection-registry-nested-budget-lite-stock';
import { BRV2_REGISTRY_EVENTS } from './api-collection-registry-nested-brv2';
import { D1B_REGISTRY_EVENTS } from './api-collection-registry-events-d1b';
import { D1C_NEON_REGISTRY_EVENTS } from './api-collection-registry-events-d1c-neon';
import { D2B_REGISTRY_EVENTS } from './api-collection-registry-nested-d2b';
import { D1C_BAO_REGISTRY_EVENTS } from './api-collection-registry-events-d1c-bao';

/** The events of the nested-array registry written by the package 3 (MF1-B) of `mf1-mf4-reaudit`. */
const W3_OWN_EVENTS: readonly RegistryEvent[] = [
  'accessRequestGet#request.spend.blockedReasons',
  'budgetCheckGet#budgetCheck.blockedReasons',
  'spendApprovalGet#spendApproval.budgetSnapshot.blockedReasons',
  'spendQueueList#blockedReasons',
].map((key): RegistryEvent => ({
  registry: 'nested',
  key,
  change: 'added',
  to: 'bounded',
  bound: 'BlockReason',
  finding: 'LD-14',
  item: 'qd103-budget-check-three-outcomes',
  date: '2026-11-09',
  reason:
    'The reasons a request is blocked when the budget is checked (BR-MF1-06g): at most the three values of BlockReason, each once.',
}));

/**
 * The events of the packages 3 and 9 of `mf1-mf4-reaudit`, and those of MF-5 (W6), kept here because the main file of the events is at the
 * line limit of the support files.
 */
export const W3_REGISTRY_EVENTS: readonly RegistryEvent[] = [
  ...W3_OWN_EVENTS,
  ...G9_REGISTRY_EVENTS,
  ...W6_REGISTRY_EVENTS,
  ...K1CL_REGISTRY_EVENTS,
  ...MF3B_REGISTRY_EVENTS,
  ...XIT_REGISTRY_EVENTS,
  ...BUDGET_LITE_STOCK_REGISTRY_EVENTS,
  ...BRV2_REGISTRY_EVENTS,
  ...D1B_REGISTRY_EVENTS,
  ...D1C_NEON_REGISTRY_EVENTS,
  ...D2B_REGISTRY_EVENTS,
  ...D1C_BAO_REGISTRY_EVENTS,
  ...RD_REGISTRY_EVENTS,
  ...IA1_REGISTRY_EVENTS,
  ...CO1_REGISTRY_EVENTS,
  ...PL1_REGISTRY_EVENTS,
  ...US1_REGISTRY_EVENTS,
  ...PI1_REGISTRY_EVENTS,
  ...RC1_REGISTRY_EVENTS,
  ...RC2_REGISTRY_EVENTS,
  ...SM1_REGISTRY_EVENTS,
];
