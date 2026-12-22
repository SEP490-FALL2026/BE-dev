import { PlanTierInvalidError } from '../plan.errors';
import type { ProvisioningType } from '../plan.types';

export function checkedTier(kind: ProvisioningType, tier: string | null | undefined): string | null {
  if (kind !== 'K2') {
    if (tier != null) throw new PlanTierInvalidError();
    return null;
  }

  const value = tier?.trim() ?? '';
  if (value.length === 0 || value.length > 100) throw new PlanTierInvalidError();
  return value;
}
