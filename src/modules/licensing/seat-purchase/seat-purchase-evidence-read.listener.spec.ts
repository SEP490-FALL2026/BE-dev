import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { EvidenceReadAccess } from '../../catalog/public/catalog.extension-points';
import { SeatPurchaseEvidenceReadListener } from './seat-purchase-evidence-read.listener';

describe('subscription line evidence access', () => {
  const actor = { employeeId: 'it', roles: ['IT_ADMIN'] } as unknown as AuthenticatedPrincipal;
  it('limits access to the current subscription owner and Super Admin', async () => {
    const lookup = jest.fn().mockResolvedValue({ period: { responsibleItAdminEmployeeId: 'it' } });
    const listener = new SeatPurchaseEvidenceReadListener(new EvidenceReadAccess(), {
      findWithPurchaseContext: lookup,
    } as never);
    await expect(listener.canRead(actor, 'line')).resolves.toBe(true);
    await expect(listener.canRead({ ...actor, employeeId: 'other' }, 'line')).resolves.toBe(false);
    await expect(listener.canRead({ ...actor, roles: ['SUPER_ADMIN'] }, 'line')).resolves.toBe(true);
    lookup.mockResolvedValue(null);
    await expect(listener.canRead({ ...actor, roles: ['SUPER_ADMIN'] }, 'line')).resolves.toBe(false);
  });
});
