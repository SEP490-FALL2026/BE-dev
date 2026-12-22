import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import type { CatalogApi } from '../../../catalog/public/catalog.api';
import type { SeatLedgerApi } from '../../../catalog/public/seat-ledger.api';
import type { AssignmentService } from '../../assignment/assignment.service';
import type { GrantRequestGateHook } from '../../public/licensing.extension-points';
import { ProvisioningPlanBoundToDeviceError } from '../../public/licensing.errors';
import type { SharedPoolService } from '../../shared-pool/shared-pool.service';
import type { IdentityAccessApi } from '../../../identity-access/public/identity-access.api';
import type { RequestPartyEligibilityApi } from '../../../identity-access/public/request-party-eligibility.api';
import type { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import type { ProvisioningTaskFrame } from '../provisioning-task-frame.service';
import { ProvisioningNotInChargeError } from '../provisioning.errors';
import { ProvisioningGrantWriter } from './provisioning-grant-writer.service';
import type { ProvisioningGrantTaskService } from './provisioning-grant-task.service';
import { ProvisioningHolderService } from './provisioning-holder.service';
import type { ProvisioningReplacementService } from './provisioning-replacement.service';

interface WriterOverrides {
  lockForwardPeriods?: jest.Mock;
  insertAndClaim?: jest.Mock;
  lockPersonalEmployee?: jest.Mock;
  claimForGrant?: jest.Mock;
  lockSeatTarget?: jest.Mock;
  lockLiveRevocation?: jest.Mock;
  endReplacedRight?: jest.Mock;
  requireActingItAdmin?: jest.Mock;
  recordMember?: jest.Mock;
  futureMemberChanges?: jest.Mock;
  createFromRequest?: jest.Mock;
}

function makeWriter(overrides: WriterOverrides = {}) {
  const claimForGrant =
    overrides.claimForGrant ??
    jest.fn(() =>
      Promise.resolve({
        status: 'GRANTABLE' as const,
        seat: 'PERSONAL' as const,
        employeeId: 'emp-1',
        planId: 'plan-1',
        departmentId: 'dept-1',
        expectedEndDate: null,
        termBound: false,
        termMonths: null,
      }),
    );

  return new ProvisioningGrantWriter(
    {
      insertAndClaim:
        overrides.insertAndClaim ??
        jest.fn(() => Promise.resolve({ id: 'task-1', channel: 'MANUAL', defaultResponsibleEmployeeId: null })),
    } as unknown as ProvisioningGrantTaskService,
    {
      lockPersonalEmployee: overrides.lockPersonalEmployee ?? jest.fn(),
      requireActingItAdmin: overrides.requireActingItAdmin ?? jest.fn(() => Promise.resolve({ bySubstitute: false })),
      personal: jest.fn(() => Promise.resolve({ selfExecuted: null })),
      service: jest.fn(() => Promise.resolve({ selfExecuted: null })),
    } as unknown as ProvisioningHolderService,
    {
      assertSeatTargetUsable: jest.fn(),
      lockForwardPeriods: overrides.lockForwardPeriods ?? jest.fn().mockResolvedValue(undefined),
      createFromRequest: overrides.createFromRequest ?? jest.fn(() => Promise.resolve({ id: 'asg-1' })),
    } as unknown as AssignmentService,
    {
      lockSeatTarget:
        overrides.lockSeatTarget ??
        jest.fn(() => Promise.resolve({ kind: 'PLAN', planId: 'plan-1', provisioningType: 'K5' })),
    } as unknown as CatalogApi,
    { get: () => ({ claimForGrant }) } as unknown as GrantRequestGateHook,
    {
      chooseLine: jest.fn(() => Promise.resolve('sub-1')),
      grantableOf: jest.fn(() => Promise.resolve([{ subscriptionId: 'sub-slack' }])),
      judgePurchase: jest.fn(() => Promise.resolve({ decision: { purchased: false }, stock: null })),
    } as unknown as SharedPoolService,
    {
      resolveInPlaceSwitchSource: jest.fn(() => Promise.resolve(null)),
      assertNoInPlaceSwitchConflict: jest.fn(() => Promise.resolve()),
      assertNoPendingInPlaceConflict: jest.fn(() => Promise.resolve()),
      lockLiveRevocation: overrides.lockLiveRevocation ?? jest.fn(() => Promise.resolve(null)),
      endReplacedRight: overrides.endReplacedRight ?? jest.fn(() => Promise.resolve(null)),
      k1TermsOfReplaced: jest.fn(() => Promise.resolve(null)),
    } as unknown as ProvisioningReplacementService,
    {
      buyForItems: jest.fn(),
      recordMember: overrides.recordMember ?? jest.fn().mockResolvedValue({ id: 'chg-m1' }),
      futureMemberChanges: overrides.futureMemberChanges ?? jest.fn().mockResolvedValue([]),
    } as unknown as SeatLedgerApi,
  );
}

const baseInput = { requestId: 'req-1', beneficiaryEmployeeId: 'emp-1', purchase: false } as never;
const plannedOf = (answer: Record<string, unknown>, serviceIdentifier: string | null = null) =>
  ({
    answer,
    plan: { planId: 'plan-1', provisioningType: 'K5' },
    serviceIdentifier,
    organization: { id: 'org-1' },
    today: '2026-11-23',
    inCharge: null,
    maxAttempts: 3,
    holderContractEnd: null,
    holderHasTerm: false,
  }) as never;

describe('lock order in ProvisioningGrantWriter and ProvisioningHolderService', () => {
  const tx = { kind: 'tx' };
  const actor = {
    appUserId: 'user-1',
    employeeId: 'admin-1',
    roles: ['IT_ADMIN'],
  } as unknown as AuthenticatedPrincipal;

  beforeEach(() => jest.clearAllMocks());

  it('ProvisioningHolderService.lockPersonalEmployee locks the employee for share', async () => {
    const lockEmployeeForShare = jest.fn(() => Promise.resolve());
    const service = new ProvisioningHolderService(
      { lockEmployeeForShare } as unknown as OrganizationReadApi,
      {} as unknown as ProvisioningTaskFrame,
      {} as unknown as RequestPartyEligibilityApi,
      {} as unknown as IdentityAccessApi,
      {} as never,
      {} as never,
      {} as never,
    );

    await service.lockPersonalEmployee(tx as never, 'emp-1');

    expect(lockEmployeeForShare).toHaveBeenCalledWith(tx, 'emp-1');
  });

  it('locks personal employee before claimForGrant when answer.seat is PERSONAL', async () => {
    const order: string[] = [];
    const lockPersonalEmployee = jest.fn(() => {
      order.push('lockPersonalEmployee');
      return Promise.resolve();
    });
    const claimForGrant = jest.fn(() => {
      order.push('claimForGrant');
      return Promise.resolve({
        status: 'GRANTABLE' as const,
        seat: 'PERSONAL' as const,
        employeeId: 'emp-1',
        planId: 'plan-1',
        departmentId: 'dept-1',
        expectedEndDate: null,
        termBound: false,
        termMonths: null,
      });
    });

    const writer = makeWriter({ lockPersonalEmployee, claimForGrant });
    await writer.write(
      tx as never,
      actor,
      baseInput,
      plannedOf({ seat: 'PERSONAL', employeeId: 'emp-1', planId: 'plan-1', departmentId: 'dept-1' }),
    );

    expect(lockPersonalEmployee).toHaveBeenCalledWith(tx, 'emp-1');
    expect(order).toEqual(['lockPersonalEmployee', 'claimForGrant']);
  });

  it('does not call lockPersonalEmployee when answer.seat is SERVICE', async () => {
    const lockPersonalEmployee = jest.fn();
    const claimForGrant = jest.fn(() =>
      Promise.resolve({
        status: 'GRANTABLE' as const,
        seat: 'SERVICE' as const,
        employeeId: 'emp-1',
        planId: 'plan-1',
        serviceAccount: { departmentId: 'dept-1', accountName: 'svc-1' },
        expectedEndDate: null,
        termBound: false,
        termMonths: null,
      }),
    );

    const writer = makeWriter({ lockPersonalEmployee, claimForGrant });
    await writer.write(
      tx as never,
      actor,
      baseInput,
      plannedOf(
        {
          seat: 'SERVICE',
          employeeId: 'emp-1',
          planId: 'plan-1',
          serviceAccount: { departmentId: 'dept-1', accountName: 'svc-1' },
        },
        'svc-1@corp.vn',
      ),
    );

    expect(lockPersonalEmployee).not.toHaveBeenCalled();
    expect(claimForGrant).toHaveBeenCalledWith(tx, 'req-1', 'emp-1');
  });

  it('checks requireActingItAdmin inside tx and forwards bySubstitute to insertAndClaim; refuses before claiming request when not in charge', async () => {
    const claimForGrant = jest.fn();
    const insertAndClaim = jest.fn(() => Promise.resolve({ id: 'task-1' }));
    const requireActingItAdmin = jest
      .fn()
      .mockRejectedValueOnce(new ProvisioningNotInChargeError())
      .mockResolvedValueOnce({ bySubstitute: true });

    const writer = makeWriter({ claimForGrant, insertAndClaim, requireActingItAdmin });
    const planned = plannedOf({ seat: 'PERSONAL', employeeId: 'emp-1', planId: 'plan-1', departmentId: 'dept-1' });

    await expect(writer.write(tx as never, actor, baseInput, planned)).rejects.toBeInstanceOf(
      ProvisioningNotInChargeError,
    );
    expect(claimForGrant).not.toHaveBeenCalled();

    claimForGrant.mockResolvedValue({
      status: 'GRANTABLE' as const,
      seat: 'PERSONAL' as const,
      employeeId: 'emp-1',
      planId: 'plan-1',
      departmentId: 'dept-1',
      expectedEndDate: null,
      termBound: false,
      termMonths: null,
    });

    await writer.write(tx as never, actor, baseInput, planned);

    expect(requireActingItAdmin).toHaveBeenCalledWith(
      tx,
      actor,
      expect.objectContaining({ beneficiaryEmployeeId: 'emp-1' }),
    );
    expect(insertAndClaim).toHaveBeenCalledWith(tx, actor, expect.objectContaining({ bySubstitute: true }));
  });

  it.each(['DEVICE_KEY', 'DEVICE_BUNDLED'] as const)(
    'refuses granting an old Request whose plan is now %s with ProvisioningPlanBoundToDeviceError (S-4)',
    async (keyBinding) => {
      const insertAndClaim = jest.fn();
      const writer = makeWriter({
        insertAndClaim,
        lockSeatTarget: jest.fn(() =>
          Promise.resolve({ kind: 'SUBSCRIPTION', planId: 'plan-1', provisioningType: 'K4', keyBinding }),
        ),
      });
      const planned = {
        answer: { seat: 'PERSONAL', employeeId: 'emp-1', planId: 'plan-1', departmentId: 'dept-1' },
        plan: { planId: 'plan-1', provisioningType: 'K4', keyBinding: 'ACCOUNT' },
        serviceIdentifier: null,
        organization: { id: 'org-1' },
        today: '2026-11-23',
        inCharge: null,
        maxAttempts: 3,
        holderContractEnd: null,
        holderHasTerm: false,
      } as never;

      await expect(writer.write(tx as never, actor, baseInput, planned)).rejects.toBeInstanceOf(
        ProvisioningPlanBoundToDeviceError,
      );
      expect(insertAndClaim).not.toHaveBeenCalled();
    },
  );

  it.each(['K2', 'K1', 'K4'])('locks forward periods before the target for K2 only (%s)', async (provisioningType) => {
    const lockForwardPeriods = jest.fn().mockResolvedValue(undefined);
    const stop = new Error('target lock reached');
    const lockSeatTarget = jest.fn().mockRejectedValue(stop);
    const writer = makeWriter({ lockForwardPeriods, lockSeatTarget });
    const plan = { planId: 'plan-1', provisioningType, keyBinding: 'ACCOUNT' };
    const fixture = plannedOf({ seat: 'PERSONAL', employeeId: 'emp-1', planId: 'plan-1', departmentId: 'dept-1' });
    const planned = Object.assign({}, fixture, { plan }) as typeof fixture;

    await expect(writer.write(tx as never, actor, baseInput, planned)).rejects.toBe(stop);
    if (provisioningType === 'K2') {
      expect(lockForwardPeriods).toHaveBeenCalledWith(tx, 'sub-1');
      expect(lockForwardPeriods.mock.invocationCallOrder[0]).toBeLessThan(lockSeatTarget.mock.invocationCallOrder[0]);
    } else {
      expect(lockForwardPeriods).not.toHaveBeenCalled();
    }
  });
});
