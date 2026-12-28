import type { ProvisioningKind } from '../public/licensing.types';
import { ProvisioningCompletionRouteMismatchError } from './provisioning.errors';

const grantRoutes = {
  K1: 'personal-completion',
  K2: 'seat-completion',
  K3: null,
  K4: 'key-completion',
  K5: 'internal-completion',
} as const satisfies Record<ProvisioningKind, string | null>;

const revocationRoutes = {
  K1: 'personal-revocation',
  K2: 'seat-revocation',
  K3: null,
  K4: 'key-revocation',
  K5: 'internal-revocation',
} as const satisfies Record<ProvisioningKind, string | null>;

export type GrantCompletionRoute = Exclude<(typeof grantRoutes)[ProvisioningKind], null> | 'extension-completion';
export type RevocationRoute = Exclude<(typeof revocationRoutes)[ProvisioningKind], null>;

export function grantCompletionRouteOf(
  kind: 'GRANT' | 'EXTEND',
  type: ProvisioningKind | null,
): GrantCompletionRoute | null {
  if (kind === 'EXTEND') return 'extension-completion';
  return type === null ? null : grantRoutes[type];
}

export function revocationRouteOf(type: ProvisioningKind): RevocationRoute | null {
  return revocationRoutes[type];
}

export function assertCompletionRoute<R extends string>(called: R, right: R | null): void {
  if (called !== right) throw new ProvisioningCompletionRouteMismatchError(right);
}
