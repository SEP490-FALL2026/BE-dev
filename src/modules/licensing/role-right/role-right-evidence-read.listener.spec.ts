import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { EvidenceReadAccess } from '../../catalog/public/catalog.extension-points';
import { RoleRightEvidenceReadListener } from './role-right-evidence-read.listener';

describe('role-right evidence access', () => {
  const it = { employeeId: 'responsible', roles: ['IT_ADMIN'] } as AuthenticatedPrincipal;
  const otherIt = { ...it, employeeId: 'other' };
  const admin = { ...it, roles: ['SUPER_ADMIN'] };
  const tx = {} as never;
  const today = '2026-12-20';
  const setup = (subscriptionId: string | null, licenseLotId: string | null) => {
    const access = new EvidenceReadAccess();
    const find = jest.fn().mockResolvedValue({ source: 'ROLE_RIGHT' });
    const current = jest.fn().mockResolvedValue({ subscriptionId, licenseLotId });
    const responsible = jest.fn().mockResolvedValue(it.employeeId);
    const lot = jest.fn().mockResolvedValue({ responsibleItAdminEmployeeId: it.employeeId });
    const listener = new RoleRightEvidenceReadListener(
      access,
      { find, currentOfRoleRightChain: current } as never,
      { today: jest.fn().mockResolvedValue(today) } as never,
      { getSubscriptionResponsibleItAdmin: responsible } as never,
      { findLot: lot } as never,
    );
    listener.onModuleInit();

    return { listener, find, current, responsible, lot };
  };

  test('VD-18 uses the current K4 lot owner and allows a Super Admin to read the origin', async () => {
    const { listener, find, lot } = setup(null, 'lot');
    await expect(listener.canRead(it, 'origin', tx)).resolves.toBe(true);
    await expect(listener.canRead(otherIt, 'origin', tx)).resolves.toBe(false);
    await expect(listener.canRead(admin, 'origin', tx)).resolves.toBe(true);
    expect(lot).toHaveBeenCalledWith('lot', tx);

    find.mockResolvedValue({ source: 'RENEWAL_CARRY' });
    await expect(listener.canRead(admin, 'carry', tx)).resolves.toBe(false);
  });

  test('VD-21 checks the IT responsible for the current chain row on the business date', async () => {
    const { listener, current, responsible } = setup('subscription', null);
    await expect(listener.canRead(it, 'origin', tx)).resolves.toBe(true);
    await expect(listener.canRead(otherIt, 'origin', tx)).resolves.toBe(false);
    expect(current).toHaveBeenCalledWith('origin', today, tx);
    expect(responsible).toHaveBeenCalledWith('subscription', tx);
  });
});
