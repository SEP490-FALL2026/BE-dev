import type { NestedArrayEntry, RegistryEvent } from './api-collection-registry';

const OWNER = 'api-list-detail-contract-remediation';
const FINDING = 'LD-84';
const KEYS = ['deviceUsageList#accounts', 'myDeviceUsageList#accounts'] as const;

export const NESTED_ARRAYS_D5B: readonly NestedArrayEntry[] = KEYS.map((key) => ({
  key,
  classification: 'unbounded',
  findings: [FINDING],
  owner: OWNER,
  rationale:
    'Returns every AI account observed on the machine for that tool and day so IT and the holder can audit ownership without truncation.',
  removeWhen: 'Review if per-day device usage account breakdown ever introduces pagination or a response cap.',
}));

export const D5B_REGISTRY_EVENTS: readonly RegistryEvent[] = KEYS.map((key) => ({
  registry: 'nested',
  key,
  change: 'added',
  to: 'unbounded',
  finding: FINDING,
  item: OWNER,
  date: '2026-12-25',
  reason: 'Added per-account breakdown array on deviceUsageList and myDeviceUsageList.',
  ownerDecision:
    'D25-25 on 25/12/2026: return every account row of the day on both device usage GET endpoints without a cap.',
}));
