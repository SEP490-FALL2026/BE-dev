import { Prisma } from '../../../generated/prisma/client';
import type { DbTx, TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditApi } from '../../audit/public/audit.api';
import type { FinanceApi } from '../../finance/public/finance.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { ApplicationFactsService } from '../catalog-entry/application-facts.service';
import type { SeatOccupancyHook } from '../public/catalog.extension-points';
import {
  PlanInUseBlocksChangeError,
  PlanK1AnnualHasRunningGrantsError,
  PlanNotFoundError,
  PlanReferenceCommitmentNotApplicableError,
  PlanReferencePriceNotApplicableError,
  PlanReferencePriceNotPositiveError,
  PlanReferencePriceNotVndError,
} from './plan.errors';
import { toPlanApiException } from './plan.http-errors';
import { PlansController } from './plans.controller';
import type { PlanRepo } from './plan.repo';
import { PlanService } from './plan.service';
import type { PlanWorkspaceService } from './plan-workspace.service';

const ACTOR = { appUserId: 'it-admin', roles: ['IT_ADMIN'], sessionId: 'session' } as unknown as AuthenticatedPrincipal;
const TX = {} as DbTx;

function setup(
  current: {
    provisioningType: string;
    referenceCommitmentMonths?: 1 | 12 | null;
    applicationKind?: 'SAAS' | 'INTERNAL';
  } | null,
  applicationKind: 'SAAS' | 'INTERNAL' = 'SAAS',
  runningGrantsTotal = 0,
) {
  const parseMoney = jest.fn((price: { amount: string; currency: string }) =>
    Promise.resolve({ amountMinor: BigInt(price.amount), currency: price.currency }),
  );
  const openAssignmentsOfPlans = jest.fn().mockResolvedValue({ total: runningGrantsTotal, items: [], byPlan: [] });
  const insert = jest.fn((_tx: DbTx, input: Record<string, unknown>) =>
    Promise.resolve({
      id: 'plan-1',
      applicationName: 'App',
      applicationLogoUrl: null,
      applicationKind,
      createdAt: new Date('2026-11-25T00:00:00.000Z'),
      updatedAt: new Date('2026-11-25T00:00:00.000Z'),
      ...input,
    }),
  );
  const update = jest.fn((_tx: DbTx, id: string, changes: Record<string, unknown>) =>
    Promise.resolve({
      id,
      applicationId: 'app',
      applicationName: 'App',
      applicationLogoUrl: null,
      applicationKind: current?.applicationKind ?? applicationKind,
      name: 'Plan',
      provisioningType: current?.provisioningType ?? 'K2',
      tier: current?.provisioningType === 'K2' ? 'Team' : null,
      keyBinding: null,
      pricingModel: 'PER_SEAT',
      controlLevel: 'FULL',
      revocationNote: null,
      sharingPolicy: null,
      hasAdminConsole: false,
      referencePrice: null,
      referenceCommitmentMonths: current?.referenceCommitmentMonths ?? null,
      createdAt: new Date('2026-11-25T00:00:00.000Z'),
      updatedAt: new Date('2026-11-25T00:00:01.000Z'),
      ...changes,
    }),
  );
  const service = new PlanService(
    {
      lock: jest.fn().mockResolvedValue(
        current && {
          id: 'plan-1',
          applicationId: 'app',
          applicationName: 'App',
          applicationLogoUrl: null,
          applicationKind: current.applicationKind ?? applicationKind,
          name: 'Plan',
          keyBinding: null,
          pricingModel: current.provisioningType === 'K1' || current.provisioningType === 'K2' ? 'PER_SEAT' : null,
          controlLevel: current.provisioningType === 'K5' ? null : 'FULL',
          tier: current.provisioningType === 'K2' ? 'Team' : null,
          revocationNote: null,
          sharingPolicy: null,
          hasAdminConsole: false,
          referencePrice: null,
          referenceCommitmentMonths: null,
          ...current,
        },
      ),
      findProfile: jest.fn().mockResolvedValue(null),
      tierLinesOf: jest.fn().mockResolvedValue([]),
      insert,
      update,
    } as unknown as PlanRepo,
    {} as PlanWorkspaceService,
    {
      lockShared: jest.fn().mockResolvedValue({ id: 'app', kind: applicationKind, status: 'ACTIVE' }),
    } as unknown as ApplicationFactsService,
    {
      getOrganization: jest.fn().mockResolvedValue({ id: 'org' }),
      businessToday: jest.fn().mockResolvedValue('2026-12-05'),
    } as unknown as OrganizationReadApi,
    { parseMoney } as unknown as FinanceApi,
    { record: jest.fn() } as unknown as AuditApi,
    { run: (work: (tx: DbTx) => unknown) => work(TX) } as unknown as TransactionRunner,
    {
      get: () => ({ openAssignmentsOfPlans }),
    } as unknown as SeatOccupancyHook,
  );

  return { service, parseMoney, insert, update, openAssignmentsOfPlans };
}

const dollars = { amount: '20', currency: 'USD' };

describe('QĐ-113a the reference price of a plan is judged kind first, then currency, then amount', () => {
  it('answers a missing plan with not found, not with a currency error', async () => {
    const { service, parseMoney } = setup(null);

    await expect(service.update(ACTOR, 'plan', { referencePrice: dollars })).rejects.toBeInstanceOf(PlanNotFoundError);
    expect(parseMoney).not.toHaveBeenCalled();
  });

  it('answers a K5 plan given a price in dollars with not applicable, not with a currency error', async () => {
    const { service } = setup({ provisioningType: 'K5' });

    await expect(service.update(ACTOR, 'plan', { referencePrice: dollars })).rejects.toBeInstanceOf(
      PlanReferencePriceNotApplicableError,
    );
    await expect(
      service.declare(ACTOR, {
        applicationId: 'app',
        name: 'Plan',
        provisioningType: 'K5',
        referencePrice: dollars,
      }),
    ).rejects.toBeInstanceOf(PlanReferencePriceNotApplicableError);
  });

  it('refuses a K2 plan given a price in dollars as not in dong', async () => {
    const { service } = setup({ provisioningType: 'K2' });

    await expect(service.update(ACTOR, 'plan', { referencePrice: dollars })).rejects.toBeInstanceOf(
      PlanReferencePriceNotVndError,
    );
  });

  it.each(['0', '-1'])('refuses a price of %s in dong: zero or less is no price', async (amount) => {
    const { service } = setup({ provisioningType: 'K2' });

    await expect(service.update(ACTOR, 'plan', { referencePrice: { amount, currency: 'VND' } })).rejects.toBeInstanceOf(
      PlanReferencePriceNotPositiveError,
    );
  });
});

describe('SPEC S6: new K1 plans are monthly only', () => {
  const refusal = { status: 422, response: { code: 'PLAN.K1_ANNUAL_NOT_OFFERED' } };

  it('refuses declaring K1 with a 12-month reference commitment', async () => {
    const { service } = setup(null);
    const result = await service
      .declare(ACTOR, {
        applicationId: 'app',
        name: 'Annual',
        provisioningType: 'K1',
        controlLevel: 'FULL',
        referenceCommitmentMonths: 12,
      })
      .catch((error: unknown) => toPlanApiException(error));

    expect(result).toMatchObject(refusal);
  });

  it.each([
    [{ provisioningType: 'K1', referenceCommitmentMonths: 1 }, { referenceCommitmentMonths: 12 }],
    [{ provisioningType: 'K2', referenceCommitmentMonths: 12 }, { provisioningType: 'K1' }],
  ] as const)('refuses transitioning into K1 annual state: %p -> %p (F-6)', async (current, input) => {
    const { service } = setup(current);
    const result = await service.update(ACTOR, 'plan-1', input).catch((error: unknown) => toPlanApiException(error));

    expect(result).toMatchObject(refusal);
  });

  it('allows updating name, note, or price on a legacy K1 annual plan without forcing commitment change (F-6)', async () => {
    const { service } = setup({ provisioningType: 'K1', referenceCommitmentMonths: 12 });

    await expect(
      service.update(ACTOR, 'plan-1', {
        name: 'Renamed annual',
        revocationNote: 'Legacy annual note',
        referencePrice: { amount: '1200000', currency: 'VND' },
      }),
    ).resolves.toMatchObject({
      name: 'Renamed annual',
      provisioningType: 'K1',
      referenceCommitmentMonths: 12,
    });
  });

  it('keeps K2 annual declarations and updates available', async () => {
    const { service } = setup({ provisioningType: 'K2', referenceCommitmentMonths: 1 });

    await expect(
      service.declare(ACTOR, {
        applicationId: 'app',
        name: 'Annual pool',
        provisioningType: 'K2',
        tier: 'Team',
        controlLevel: 'FULL',
        referenceCommitmentMonths: 12,
      }),
    ).resolves.toMatchObject({ provisioningType: 'K2', referenceCommitmentMonths: 12 });
    await expect(service.update(ACTOR, 'plan-1', { referenceCommitmentMonths: 12 })).resolves.toMatchObject({
      provisioningType: 'K2',
      referenceCommitmentMonths: 12,
    });
  });

  it.each([1, null] as const)(
    'blocks a legacy annual K1 plan from changing reference term to %p while grants are running (D-7)',
    async (months) => {
      const { service, openAssignmentsOfPlans, update } = setup(
        { provisioningType: 'K1', referenceCommitmentMonths: 12 },
        'SAAS',
        2,
      );

      const err = await service.update(ACTOR, 'plan-1', { referenceCommitmentMonths: months }).catch((e: unknown) => e);
      expect(err).toBeInstanceOf(PlanK1AnnualHasRunningGrantsError);
      expect(toPlanApiException(err)).toMatchObject({
        status: 409,
        response: { code: 'PLAN.K1_ANNUAL_HAS_RUNNING_GRANTS' },
      });
      expect(openAssignmentsOfPlans).toHaveBeenCalledWith(['plan-1'], '2026-12-05', 1, TX);
      expect(update).not.toHaveBeenCalled();
    },
  );

  it('allows updating name on a legacy annual K1 plan while grants are running without checking occupancy (D-7)', async () => {
    const { service, openAssignmentsOfPlans } = setup(
      { provisioningType: 'K1', referenceCommitmentMonths: 12 },
      'SAAS',
      3,
    );

    await expect(service.update(ACTOR, 'plan-1', { name: 'Renamed' })).resolves.toMatchObject({
      name: 'Renamed',
      provisioningType: 'K1',
      referenceCommitmentMonths: 12,
    });
    expect(openAssignmentsOfPlans).not.toHaveBeenCalled();
  });

  it.each([1, null] as const)(
    'lets a legacy annual K1 plan change its reference term to %p when no grants run (D-7)',
    async (months) => {
      const { service, openAssignmentsOfPlans } = setup(
        { provisioningType: 'K1', referenceCommitmentMonths: 12 },
        'SAAS',
        0,
      );

      await expect(service.update(ACTOR, 'plan-1', { referenceCommitmentMonths: months })).resolves.toMatchObject({
        provisioningType: 'K1',
        referenceCommitmentMonths: months,
      });
      expect(openAssignmentsOfPlans).toHaveBeenCalledWith(['plan-1'], '2026-12-05', 1, TX);
    },
  );

  it('blocks a legacy annual K1 plan from changing to monthly with exactly one running grant (M57)', async () => {
    const { service, openAssignmentsOfPlans, update } = setup(
      { provisioningType: 'K1', referenceCommitmentMonths: 12 },
      'SAAS',
      1,
    );
    const err = await service.update(ACTOR, 'plan-1', { referenceCommitmentMonths: 1 }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(PlanK1AnnualHasRunningGrantsError);
    expect(toPlanApiException(err)).toMatchObject({
      status: 409,
      response: { code: 'PLAN.K1_ANNUAL_HAS_RUNNING_GRANTS' },
    });
    expect(openAssignmentsOfPlans).toHaveBeenCalledWith(['plan-1'], '2026-12-05', 1, TX);
    expect(update).not.toHaveBeenCalled();
  });

  it('blocks or allows changing legacy annual K1 plan to K2 based on running grants (H3 #9)', async () => {
    const blocked = setup({ provisioningType: 'K1', referenceCommitmentMonths: 12 }, 'SAAS', 2);
    const body = { provisioningType: 'K2', tier: 'Team', referenceCommitmentMonths: 1 } as const;
    const err = await blocked.service.update(ACTOR, 'plan-1', body).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(PlanK1AnnualHasRunningGrantsError);
    expect(toPlanApiException(err)).toMatchObject({
      status: 409,
      response: { code: 'PLAN.K1_ANNUAL_HAS_RUNNING_GRANTS' },
    });
    expect(blocked.update).not.toHaveBeenCalled();

    const free = setup({ provisioningType: 'K1', referenceCommitmentMonths: 12 }, 'SAAS', 0);
    await expect(free.service.update(ACTOR, 'plan-1', body)).resolves.toMatchObject({
      provisioningType: 'K2',
      referenceCommitmentMonths: 1,
    });
  });

  it('documents the 409 PLAN.K1_ANNUAL_HAS_RUNNING_GRANTS refusal on plan update (D-7)', () => {
    const responses = Reflect.getMetadata(
      'swagger/apiResponse',
      Object.getOwnPropertyDescriptor(PlansController.prototype, 'update')?.value as object,
    ) as Record<string, { examples: Record<string, unknown> }>;

    expect(responses['409'].examples['PLAN.K1_ANNUAL_HAS_RUNNING_GRANTS']).toMatchObject({
      value: { error: { code: 'PLAN.K1_ANNUAL_HAS_RUNNING_GRANTS' } },
    });
  });

  it.each(['declare', 'update'] as const)('documents the 422 refusal on plan %s', (method) => {
    const responses = Reflect.getMetadata(
      'swagger/apiResponse',
      Object.getOwnPropertyDescriptor(PlansController.prototype, method)?.value as object,
    ) as Record<string, { examples: Record<string, unknown> }>;

    expect(responses['422'].examples['PLAN.K1_ANNUAL_NOT_OFFERED']).toMatchObject({
      value: { error: { code: 'PLAN.K1_ANNUAL_NOT_OFFERED' } },
    });
  });
});

describe('W3-02: referenceCommitmentMonths on plan declare & update', () => {
  it.each(['K4', 'K5'] as const)(
    'refuses referenceCommitmentMonths on a %s plan with 422 PLAN.REFERENCE_COMMITMENT_NOT_APPLICABLE',
    async (kind) => {
      const appKind = kind === 'K5' ? 'INTERNAL' : 'SAAS';
      const { service } = setup({ provisioningType: kind, applicationKind: appKind }, appKind);

      const declareErr = await service
        .declare(ACTOR, {
          applicationId: 'app',
          name: 'Plan',
          provisioningType: kind,
          controlLevel: kind === 'K5' ? undefined : 'FULL',
          referenceCommitmentMonths: 12,
        })
        .catch((e: unknown) => e);
      expect(declareErr).toBeInstanceOf(PlanReferenceCommitmentNotApplicableError);
      const httpEx = toPlanApiException(declareErr);
      expect(httpEx).toMatchObject({ status: 422, response: { code: 'PLAN.REFERENCE_COMMITMENT_NOT_APPLICABLE' } });

      await expect(service.update(ACTOR, 'plan', { referenceCommitmentMonths: 1 })).rejects.toBeInstanceOf(
        PlanReferenceCommitmentNotApplicableError,
      );
    },
  );

  it('stores referenceCommitmentMonths on K1/K2 declare and clears it with null on update', async () => {
    const { service, insert, update } = setup({ provisioningType: 'K2', referenceCommitmentMonths: 12 });

    await service.declare(ACTOR, {
      applicationId: 'app',
      name: 'Team',
      provisioningType: 'K2',
      tier: 'Team',
      controlLevel: 'FULL',
      referenceCommitmentMonths: 12,
    });
    expect(insert).toHaveBeenCalledWith(TX, expect.objectContaining({ referenceCommitmentMonths: 12 }));

    await service.update(ACTOR, 'plan-1', { referenceCommitmentMonths: null });
    expect(update).toHaveBeenCalledWith(TX, 'plan-1', expect.objectContaining({ referenceCommitmentMonths: null }));
  });

  it('maps plan_change_blocked: LICENSE_LOTS to PlanInUseBlocksChangeError (409)', async () => {
    const { service, update } = setup({ provisioningType: 'K4' });
    update.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('check failed', {
        code: 'P2004',
        clientVersion: 'test',
        meta: {
          driverAdapterError: {
            cause: { originalCode: '23514', originalMessage: 'plan_change_blocked: LICENSE_LOTS' },
          },
        },
      }),
    );
    const err = await service
      .update(ACTOR, 'plan-1', { provisioningType: 'K1', pricingModel: 'PER_SEAT', controlLevel: 'FULL' })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(PlanInUseBlocksChangeError);
    expect(toPlanApiException(err)).toMatchObject({
      status: 409,
      response: { code: 'PLAN.IN_USE_BLOCKS_CHANGE', details: { reason: 'LICENSE_LOTS' } },
    });
  });
});
