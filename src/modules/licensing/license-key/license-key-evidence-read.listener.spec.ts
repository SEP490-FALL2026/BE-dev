import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { EvidenceReadAccess } from '../../catalog/public/catalog.extension-points';
import { LicenseKeyEvidenceReadListener } from './license-key-evidence-read.listener';

describe('license key evidence access', () => {
  const actor = { employeeId: 'owner', roles: ['IT_ADMIN'] } as unknown as AuthenticatedPrincipal;
  const superAdmin = { ...actor, roles: ['SUPER_ADMIN'] } as AuthenticatedPrincipal;
  const tx = {} as never;
  const view = (parent: { licenseLotId: string | null; subscriptionId: string | null } | null) =>
    new LicenseKeyEvidenceReadListener(
      new EvidenceReadAccess(),
      { findPurchaseReference: jest.fn().mockResolvedValue(parent) } as never,
      { findLot: jest.fn().mockResolvedValue({ responsibleItAdminEmployeeId: 'owner' }) } as never,
      { getSubscriptionResponsibleItAdmin: jest.fn().mockResolvedValue('other') } as never,
    );

  it('uses the current owner of the lot or legacy subscription that issued the key', async () => {
    await expect(view({ licenseLotId: 'lot', subscriptionId: null }).canRead(actor, 'key', tx)).resolves.toBe(true);
    await expect(view({ licenseLotId: null, subscriptionId: 'legacy' }).canRead(actor, 'key', tx)).resolves.toBe(false);
    await expect(view({ licenseLotId: null, subscriptionId: 'legacy' }).canRead(superAdmin, 'key', tx)).resolves.toBe(
      true,
    );
    await expect(view(null).canRead(superAdmin, 'key', tx)).resolves.toBe(false);
  });
});
