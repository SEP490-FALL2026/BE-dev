import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuditApi } from '../../audit/public/audit.api';
import type { BudgetAdjustmentLockService } from './budget-adjustment-lock.service';
import type { BudgetAdjustmentNotifierService } from './budget-adjustment-notifier.service';
import { toBudgetAdjustmentApiException } from './budget-adjustment.http-errors';
import { BudgetAdjustmentRequestLinkService } from './budget-adjustment-request-link.service';
import type { BudgetAdjustmentRequestRepo } from './budget-adjustment-request.repo';
import type { AdjustmentShape } from './budget-adjustment.types';

const SHAPE: AdjustmentShape = {
  kind: 'SUPPLEMENT',
  amountMinor: 15_000_000n,
  fromCostCenterId: null,
  toCostCenterId: 'cc-1',
  transferReason: null,
};
const REQUEST = { id: 'req-1', state: 'SUBMITTED', year: 2026, kind: 'SUPPLEMENT', costCenterId: 'cc-1' };

const build = (request: object | null = REQUEST) => {
  const order: string[] = [];
  const locks = { lock: jest.fn(() => Promise.resolve(order.push('cycle and years') && { id: 'cycle' })) };
  const requests = { lockById: jest.fn(() => Promise.resolve(order.push('request') && request)) };
  const service = new BudgetAdjustmentRequestLinkService(
    locks as unknown as BudgetAdjustmentLockService,
    requests as unknown as BudgetAdjustmentRequestRepo,
    {} as BudgetAdjustmentNotifierService,
    {} as AuditApi,
  );
  const lock = (requestId: string | undefined, shape = SHAPE) =>
    service.lock({} as DbTx, { organizationId: 'org', year: 2026, shape, requestId }, '2026-12-03');

  return { lock, requests, order };
};

const codeOf = async (call: Promise<unknown>) => {
  const error = await call.then(
    () => Promise.reject(new Error('expected a refusal')),
    (thrown: unknown) => thrown,
  );

  return (
    toBudgetAdjustmentApiException(error) as { getResponse: () => { code: string; details?: unknown } }
  ).getResponse();
};

describe('an adjustment made from the request of a head (budget-lite H3, AC-12)', () => {
  it('locks the cycle and the years first and the request last', async () => {
    const built = build();

    await built.lock('req-1');

    expect(built.order).toEqual(['cycle and years', 'request']);
  });

  it('reads no request when the adjustment answers none', async () => {
    const built = build();

    await expect(built.lock(undefined)).resolves.toMatchObject({ request: null });
    expect(built.requests.lockById).not.toHaveBeenCalled();
  });

  it('refuses an unknown request, one answered already and one the adjustment does not match, each with its code', async () => {
    expect((await codeOf(build(null).lock('req-1'))).code).toBe('BUDGET_ADJUSTMENT_REQUEST.NOT_FOUND');
    expect(await codeOf(build({ ...REQUEST, state: 'DECLINED' }).lock('req-1'))).toMatchObject({
      code: 'BUDGET_ADJUSTMENT_REQUEST.NOT_OPEN',
      details: { state: 'DECLINED' },
    });
    expect(await codeOf(build().lock('req-1', { ...SHAPE, toCostCenterId: 'cc-2' }))).toMatchObject({
      code: 'BUDGET_ADJUSTMENT_REQUEST.MISMATCH',
      details: { field: 'costCenterId' },
    });
  });
});
