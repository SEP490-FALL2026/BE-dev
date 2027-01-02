import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { CatalogApi } from '../../catalog/public/catalog.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { VendorSuspensionService } from '../vendor-suspension/vendor-suspension.service';
import { MyRightRow, MySoftwareRepo } from './my-software.repo';
import { MySoftwareService } from './my-software.service';

const TODAY = '2026-10-23';
const PLAN_K4 = '00000000-0000-4000-8000-000000000004';
const PLAN_K1 = '00000000-0000-4000-8000-000000000001';
const actor = { employeeId: 'e1', roles: ['EMPLOYEE'] } as unknown as AuthenticatedPrincipal;

const row = (assignmentId: string, planId: string, facts: Partial<MyRightRow> = {}): MyRightRow => ({
  assignmentId,
  planId,
  subscriptionId: null,
  effectiveFrom: '2026-01-05',
  effectiveFromBasis: 'ACTUAL',
  grantedOn: '2026-01-05',
  switchSourceAssignmentId: null,
  validUntil: null,
  expectedEndDate: null,
  grantOpen: false,
  revocationOpen: false,
  accessUntilPaidEnd: false,
  continued: false,
  successorAssignmentId: null,
  ...facts,
});

function serviceWith(rows: MyRightRow[], suspendedIds: readonly string[] = []) {
  const page = jest.fn().mockResolvedValue({ items: rows, total: rows.length });
  const plans = jest.fn().mockResolvedValue([
    {
      planId: PLAN_K4,
      planName: 'Office 2021',
      applicationId: 'a4',
      applicationName: 'Office',
      provisioningType: 'K4',
      revocationNote: 'Uninstall from the device',
    },
    {
      planId: PLAN_K1,
      planName: 'Notion Plus',
      applicationId: 'a1',
      applicationName: 'Notion',
      provisioningType: 'K1',
      revocationNote: null,
    },
  ]);
  const suspendedAmong = jest.fn().mockResolvedValue(new Set(suspendedIds));
  const service = new MySoftwareService(
    { page } as unknown as MySoftwareRepo,
    { businessToday: jest.fn().mockResolvedValue(TODAY) } as unknown as OrganizationReadApi,
    { getPlanRevocationInfo: plans } as unknown as CatalogApi,
    { suspendedAmong } as unknown as VendorSuspensionService,
  );

  return { service, page, plans, suspendedAmong };
}

describe('MySoftwareService', () => {
  it('reads only the caller, on the business day, and names every plan of the page in one call', async () => {
    const { service, page, plans } = serviceWith([row('r1', PLAN_K4), row('r2', PLAN_K1), row('r3', PLAN_K1)]);

    const result = await service.list(actor, { view: 'current', page: 2, pageSize: 3 });

    expect(page).toHaveBeenCalledWith('e1', 'current', TODAY, { skip: 3, take: 3 });
    expect(plans).toHaveBeenCalledTimes(1);
    expect(plans).toHaveBeenCalledWith([PLAN_K4, PLAN_K1]);
    expect(result.asOf).toBe(TODAY);
    expect(result.page.items.map((item) => item.provisioningType)).toEqual(['K4', 'K1', 'K1']);
  });

  it('answers the kind, the status and the end of a right, and nothing of how it is removed', async () => {
    const { service } = serviceWith([
      row('r1', PLAN_K4),
      row('r2', PLAN_K1, { expectedEndDate: '2026-10-30', effectiveFromBasis: 'RECORDED' }),
    ]);

    const [office, notion] = (await service.list(actor, { view: 'current', page: 1, pageSize: 20 })).page.items;

    expect(office).toEqual({
      assignmentId: 'r1',
      application: { id: 'a4', name: 'Office' },
      plan: { id: PLAN_K4, name: 'Office 2021' },
      provisioningType: 'K4',
      status: 'ACTIVE',
      effectiveFrom: '2026-01-05',
      grantedOn: '2026-01-05',
      effectiveFromLabel: null,
      expectedEndDate: null,
      expiringSoon: false,
      validUntil: null,
      successorAssignmentId: null,
      suspendedByVendor: false,
    });
    expect(notion).toMatchObject({
      status: 'ACTIVE',
      expectedEndDate: '2026-10-30',
      expiringSoon: true,
      grantedOn: null,
    });
    expect(notion.effectiveFromLabel).toContain('05/01/2026');
    expect(JSON.stringify(office)).not.toContain('Uninstall');
  });

  it('answers an empty page without asking the catalog for anything', async () => {
    const { service, plans } = serviceWith([]);

    const result = await service.list(actor, { view: 'ended', page: 1, pageSize: 20 });

    expect(result.page).toEqual({ items: [], pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 0 } });
    expect(result.view).toBe('ended');
    expect(plans).not.toHaveBeenCalled();
  });

  it('uses the granted_on column for in-place switch assignments (null while pending, completedOn after grant)', async () => {
    const { service } = serviceWith([
      row('r-pending', PLAN_K1, { switchSourceAssignmentId: 'src-1', grantedOn: null, grantOpen: true }),
      row('r-done', PLAN_K1, { switchSourceAssignmentId: 'src-2', grantedOn: '2026-10-20' }),
    ]);

    const items = (await service.list(actor, { view: 'current', page: 1, pageSize: 20 })).page.items;
    expect(items[0]?.grantedOn).toBeNull();
    expect(items[1]?.grantedOn).toBe('2026-10-20');
  });
});
