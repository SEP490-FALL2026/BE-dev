import type { DbTx, TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditApi } from '../../audit/public/audit.api';
import type { FinanceApi } from '../../finance/public/finance.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { ApplicationFactsService } from '../catalog-entry/application-facts.service';
import type { SeatOccupancyHook } from '../public/catalog.extension-points';
import type { PlanRepo } from './plan.repo';
import { PlanService } from './plan.service';
import type { PlanWorkspaceService } from './plan-workspace.service';

it('#115 permits resending the existing tier of a plan on a mixed-tier subscription', async () => {
  const current = {
    id: 'plan-1',
    applicationKind: 'SAAS',
    name: 'Standard plan',
    tier: 'Standard',
    provisioningType: 'K2',
    pricingModel: 'PER_SEAT',
    controlLevel: 'FULL',
    keyBinding: null,
    revocationNote: null,
    sharingPolicy: null,
    hasAdminConsole: false,
    referencePrice: null,
    referenceCommitmentMonths: null,
  };
  const update = jest.fn();
  const service = new PlanService(
    {
      lock: jest.fn().mockResolvedValue(current),
      lockSharedMany: jest.fn().mockResolvedValue(undefined),
      tierLinesOf: jest.fn().mockResolvedValue([
        { subscriptionId: 'sub', planId: 'plan-1', tier: 'Standard' },
        { subscriptionId: 'sub', planId: 'plan-2', tier: 'Premium' },
      ]),
      update,
    } as unknown as PlanRepo,
    {} as PlanWorkspaceService,
    {} as ApplicationFactsService,
    { getOrganization: jest.fn().mockResolvedValue({ id: 'org' }) } as unknown as OrganizationReadApi,
    {} as FinanceApi,
    {} as AuditApi,
    { run: (work: (tx: DbTx) => unknown) => work({} as DbTx) } as unknown as TransactionRunner,
    {} as SeatOccupancyHook,
  );

  await expect(service.update({} as AuthenticatedPrincipal, current.id, { tier: 'Standard' })).resolves.toBe(current);
  expect(update).not.toHaveBeenCalled();
});
