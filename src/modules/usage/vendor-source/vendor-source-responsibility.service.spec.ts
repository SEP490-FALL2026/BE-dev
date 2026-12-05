import type { CatalogApi } from '../../catalog/public/catalog.api';
import type { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { VendorSourceResponsibilityService } from './vendor-source-responsibility.service';

function setup() {
  const catalog = {
    getApplicationResponsibleItAdminId: jest.fn().mockResolvedValue('app-owner'),
    getSubscriptionsGrantingOn: jest.fn().mockResolvedValue([{ applicationId: 'app', subscriptionId: 'active' }]),
    getSubscriptionResponsibleItAdmin: jest.fn().mockResolvedValue('subscription-owner'),
  };
  const access = {
    findUsableItAdminEmployeeIds: jest.fn().mockResolvedValue(new Set(['app-owner', 'subscription-owner', 'other-it'])),
  };
  const organization = { businessToday: jest.fn().mockResolvedValue('2026-12-04') };
  const service = new VendorSourceResponsibilityService(
    catalog as unknown as CatalogApi,
    access as unknown as IdentityAccessApi,
    organization as unknown as OrganizationReadApi,
  );
  return { catalog, access, organization, service };
}

describe('VendorSourceResponsibilityService', () => {
  it('allows the usable application owner and the usable owner of a subscription granting seats today', async () => {
    const { catalog, service } = setup();
    await expect(service.check('app', 'app-owner')).resolves.toMatchObject({ allowed: true });
    expect(catalog.getSubscriptionsGrantingOn).not.toHaveBeenCalled();
    await expect(service.check('app', 'subscription-owner')).resolves.toMatchObject({ allowed: true });
    expect(catalog.getSubscriptionsGrantingOn).toHaveBeenCalledWith('2026-12-04', undefined);
  });

  it('reports the application owner for an unrelated IT Admin or the owner of an ended subscription', async () => {
    const { catalog, service } = setup();
    await expect(service.check('app', 'other-it')).resolves.toEqual({
      allowed: false,
      responsibleEmployeeId: 'app-owner',
    });
    catalog.getSubscriptionsGrantingOn.mockResolvedValueOnce([]);
    await expect(service.check('app', 'subscription-owner')).resolves.toEqual({
      allowed: false,
      responsibleEmployeeId: 'app-owner',
    });
  });

  it('excludes unusable IT Admins and returns null for an unusable application owner', async () => {
    const { catalog, access, service } = setup();
    access.findUsableItAdminEmployeeIds.mockResolvedValueOnce(new Set());
    await expect(service.check('app', 'subscription-owner')).resolves.toEqual({
      allowed: false,
      responsibleEmployeeId: null,
    });
    expect(catalog.getSubscriptionResponsibleItAdmin).not.toHaveBeenCalled();
  });

  it('M04: does not allow the owner of a granting subscription of another application', async () => {
    const { catalog, access, service } = setup();
    access.findUsableItAdminEmployeeIds.mockResolvedValueOnce(
      new Set(['app-owner', 'subscription-owner', 'other-app-owner']),
    );
    catalog.getSubscriptionsGrantingOn.mockResolvedValueOnce([
      { applicationId: 'other-app', subscriptionId: 'other-sub' },
      { applicationId: 'app', subscriptionId: 'active' },
    ]);
    catalog.getSubscriptionResponsibleItAdmin.mockImplementation((id: string) =>
      Promise.resolve(id === 'other-sub' ? 'other-app-owner' : 'subscription-owner'),
    );

    await expect(service.check('app', 'other-app-owner')).resolves.toEqual({
      allowed: false,
      responsibleEmployeeId: 'app-owner',
    });
    expect(catalog.getSubscriptionResponsibleItAdmin).not.toHaveBeenCalledWith('other-sub', undefined);
  });
});
