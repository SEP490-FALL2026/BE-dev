import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import { ProvisioningSwitchSameSubscriptionError } from '../../public/licensing.errors';
import { toProvisioningApiException } from '../provisioning.http-errors';
import { ProvisioningReplacementService } from './provisioning-replacement.service';

const tx = {} as DbTx;

describe('T6: ProvisioningReplacementService.assertNotSameSwitchSubscription', () => {
  function makeSut(heldSubIds: string[]) {
    const chains = {
      forwardSubscriptionsHeldFrom: jest.fn().mockResolvedValue(heldSubIds),
    };
    const service = new ProvisioningReplacementService(
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      chains as never,
    );
    return { service, chains };
  }

  it('AC-11: throws ProvisioningSwitchSameSubscriptionError when target matches current or ahead-of-period subscription', async () => {
    const { service } = makeSut(['sub-1', 'sub-2']);

    await expect(
      service.assertNotSameSwitchSubscription(tx, {
        switchFromAssignmentId: 'asg-old',
        employeeId: 'emp-1',
        targetSubscriptionId: 'sub-1',
        today: '2026-12-03',
      }),
    ).rejects.toMatchObject({
      name: 'ProvisioningSwitchSameSubscriptionError',
      subscriptionId: 'sub-1',
      switchFromAssignmentId: 'asg-old',
    });
  });

  it('allows grant when target subscription is different from all held subscriptions in the forward chain', async () => {
    const { service } = makeSut(['sub-1']);

    await expect(
      service.assertNotSameSwitchSubscription(tx, {
        switchFromAssignmentId: 'asg-old',
        employeeId: 'emp-1',
        targetSubscriptionId: 'sub-other',
        today: '2026-12-03',
      }),
    ).resolves.toBeUndefined();
  });

  it('maps ProvisioningSwitchSameSubscriptionError to 409 PROVISIONING.SWITCH_SAME_SUBSCRIPTION', () => {
    const ex = toProvisioningApiException(new ProvisioningSwitchSameSubscriptionError('sub-1', 'asg-old')) as {
      getStatus: () => number;
      getResponse: () => unknown;
    };

    expect(ex.getStatus()).toBe(409);
    expect(ex.getResponse()).toMatchObject({
      code: 'PROVISIONING.SWITCH_SAME_SUBSCRIPTION',
      details: { subscriptionId: 'sub-1', switchFromAssignmentId: 'asg-old' },
    });
  });
});
