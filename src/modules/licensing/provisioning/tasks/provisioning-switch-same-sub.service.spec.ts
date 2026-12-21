import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { SeatTarget } from '../../../catalog/public/catalog.types';
import { ProvisioningSwitchSameSubscriptionError } from '../../public/licensing.errors';
import { toProvisioningApiException } from '../provisioning.http-errors';
import { ProvisioningReplacementService } from './provisioning-replacement.service';

const tx = {} as DbTx;

const CLAIMED = {
  status: 'GRANTABLE' as const,
  seat: 'PERSONAL' as const,
  employeeId: 'emp-1',
  planId: 'plan-new',
  departmentId: 'dept-1',
  expectedEndDate: null,
  termBound: false,
  termMonths: 1,
  switchFromAssignmentId: 'asg-old',
};

const TARGET_K2 = {
  kind: 'SUBSCRIPTION',
  subscriptionId: 'sub-1',
  planId: 'plan-new',
  provisioningType: 'K2',
  seatCounting: 'FIXED',
} as unknown as SeatTarget;

describe('ProvisioningReplacementService.resolveInPlaceSwitchSource (SPEC-S 2.0 §5.1)', () => {
  function makeSut(heldSubIds: string[]) {
    const chains = {
      forwardSubscriptionsHeldFrom: jest.fn().mockResolvedValue(heldSubIds),
      liveSuccessorOf: jest.fn().mockResolvedValue('asg-old'),
    };
    const assignments = { find: jest.fn().mockResolvedValue(null) };
    const periods = { getPeriods: jest.fn().mockResolvedValue([{ id: 'sub-1', renewedById: null }]) };
    const tasks = { findLiveRevocationId: jest.fn().mockResolvedValue(null) };
    const service = new ProvisioningReplacementService(
      chains as never,
      assignments as never,
      periods as never,
      tasks as never,
    );
    return { service, chains, assignments, periods, tasks };
  }

  it('VD-5(e) refuses non-K2 target on same subscription with reason NOT_K2', async () => {
    const { service } = makeSut(['sub-1']);
    const targetK4 = { ...TARGET_K2, provisioningType: 'K4' } as unknown as SeatTarget;

    await expect(
      service.resolveInPlaceSwitchSource(tx, CLAIMED, targetK4, '2026-12-17', undefined),
    ).rejects.toMatchObject({
      name: 'ProvisioningSwitchSameSubscriptionError',
      subscriptionId: 'sub-1',
      switchFromAssignmentId: 'asg-old',
      reason: 'NOT_K2',
    });
  });

  it('returns null when target subscription is different from all held subscriptions in the forward chain (cross-period switch)', async () => {
    const { service } = makeSut(['sub-1']);
    const otherTarget = { ...TARGET_K2, subscriptionId: 'sub-other' } as unknown as SeatTarget;

    await expect(
      service.resolveInPlaceSwitchSource(tx, CLAIMED, otherTarget, '2026-12-17', undefined),
    ).resolves.toBeNull();
  });

  it('maps ProvisioningSwitchSameSubscriptionError to 409 PROVISIONING.SWITCH_SAME_SUBSCRIPTION with details.reason', () => {
    const ex = toProvisioningApiException(
      new ProvisioningSwitchSameSubscriptionError('sub-1', 'asg-old', 'SOURCE_NOT_STARTED'),
    ) as {
      getStatus: () => number;
      getResponse: () => unknown;
    };

    expect(ex.getStatus()).toBe(409);
    expect(ex.getResponse()).toMatchObject({
      code: 'PROVISIONING.SWITCH_SAME_SUBSCRIPTION',
      details: { subscriptionId: 'sub-1', switchFromAssignmentId: 'asg-old', reason: 'SOURCE_NOT_STARTED' },
    });
  });
});
