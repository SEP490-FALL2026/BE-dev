import type { RegistryEvent } from './api-collection-registry';

/** The events of the nested-array registry written when a vendor with no tax profile stopped being estimated (Owner 02/12/2026, replaces part of `QĐ-60b`). */
export const NO_TAX_PROFILE_REGISTRY_EVENTS: readonly RegistryEvent[] = [
  {
    registry: 'nested',
    key: 'vendorTaxProfileGet#defaultProfile.lines',
    change: 'closed',
    from: 'bounded',
    finding: 'QĐ-60b',
    item: 'g3-vendor-tax-profile',
    date: '2026-12-02',
    reason:
      'vendorTaxProfileGet no longer answers defaultProfile: a vendor with no tax profile is not estimated (Owner 02/12/2026, replaces part of QĐ-60b).',
  },
];
