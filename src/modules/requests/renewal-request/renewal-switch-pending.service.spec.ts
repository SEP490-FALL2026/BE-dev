import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { RenewalRequestRefusedError } from './renewal-request.errors';
import { toRenewalApiException } from './renewal-request.http-errors';
import { RenewalSeatFactsService } from './renewal-seat-facts.service';

const tx = {} as DbTx;

describe('T7 (AC-10): RenewalRequest SWITCH_PENDING', () => {
  it('returns the blocking open plan-switch requestId for any assignment in the chain', async () => {
    const licensing = {
      listRightChainsOf: jest
        .fn()
        .mockResolvedValue([
          { assignmentId: 'asg-2', grantRequestId: 'req-0', chainAssignmentIds: ['asg-2', 'asg-1'] },
        ]),
    };
    const limitsRepo = {
      openSwitchRequestsOf: jest.fn().mockResolvedValue(new Map([['asg-1', 'req-switch-1']])),
    };
    const service = new RenewalSeatFactsService(
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      licensing as never,
      limitsRepo as never,
      {} as never,
    );

    await expect(service.findPendingSwitchRequestId(tx, 'asg-2')).resolves.toBe('req-switch-1');
    expect(limitsRepo.openSwitchRequestsOf).toHaveBeenCalledWith(tx, ['asg-2', 'asg-1']);
  });

  it('maps SWITCH_PENDING to 409 RENEWAL_REQUEST.SWITCH_PENDING with details.requestId', () => {
    const ex = toRenewalApiException(new RenewalRequestRefusedError('SWITCH_PENDING', null, 'req-switch-1')) as {
      getStatus: () => number;
      getResponse: () => unknown;
    };

    expect(ex.getStatus()).toBe(409);
    expect(ex.getResponse()).toMatchObject({
      code: 'RENEWAL_REQUEST.SWITCH_PENDING',
      details: { requestId: 'req-switch-1' },
    });
  });
});
