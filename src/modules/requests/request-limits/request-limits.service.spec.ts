import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { RequestLimitsRepo } from './request-limits.repo';
import { RequestLimitsService } from './request-limits.service';

const tx = {} as DbTx;
const now = new Date('2026-06-01T08:00:00.000Z');

function build(overrides: { org?: { id: string; timeZone: string } | null; sentCount?: number } = {}) {
  const openNew = [{ requestId: 'r-1', planId: 'plan-1' }];
  const openAll = [...openNew, { requestId: 'r-2', planId: 'plan-2' }];
  const openNewRequestsOf = jest.fn((_tx: DbTx, _ids: readonly string[], opts?: { includeExempt?: boolean }) =>
    Promise.resolve(new Map([['emp-1', opts?.includeExempt ? openAll : openNew]])),
  );
  const sentNewRequestsOf = jest.fn().mockResolvedValue(new Map([['emp-1', overrides.sentCount ?? 3]]));
  const getOrganization = jest
    .fn()
    .mockResolvedValue(overrides.org === undefined ? { id: 'org-1', timeZone: 'Asia/Ho_Chi_Minh' } : overrides.org);

  const service = new RequestLimitsService(
    { openNewRequestsOf, sentNewRequestsOf } as unknown as RequestLimitsRepo,
    {} as unknown as OperatingParametersApi,
    { getOrganization } as unknown as OrganizationReadApi,
  );

  return { service, openNewRequestsOf, sentNewRequestsOf, getOrganization, openNew, openAll };
}

describe('RequestLimitsService.factsOf & judge', () => {
  it('loads openNew once and skips exempt query when includeExempt is false', async () => {
    const { service, openNewRequestsOf, openNew } = build();

    const facts = await service.factsOf(tx, 'emp-1', now);

    expect(openNewRequestsOf).toHaveBeenCalledTimes(1);
    expect(openNewRequestsOf).toHaveBeenCalledWith(tx, ['emp-1']);
    expect(facts).toEqual({
      openNew,
      openAll: openNew,
      sentThisWeek: 3,
      resetsOn: '2026-06-08',
    });
  });

  it('loads openAll including exempt open requests when includeExempt is true', async () => {
    const { service, openNewRequestsOf, openNew, openAll } = build();

    const facts = await service.factsOf(tx, 'emp-1', now, { includeExempt: true });

    expect(openNewRequestsOf).toHaveBeenCalledTimes(2);
    expect(openNewRequestsOf).toHaveBeenNthCalledWith(1, tx, ['emp-1']);
    expect(openNewRequestsOf).toHaveBeenNthCalledWith(2, tx, ['emp-1'], { includeExempt: true });
    expect(facts).toEqual({
      openNew,
      openAll,
      sentThisWeek: 3,
      resetsOn: '2026-06-08',
    });
  });

  it('throws when the organization does not exist', async () => {
    const { service } = build({ org: null });

    await expect(service.factsOf(tx, 'emp-1', now)).rejects.toThrow(
      'The limits of a request were judged before the organization exists.',
    );
  });

  it('routes judgeOne through factsOf and applies TRANSFER_GRACE against exempt open requests', async () => {
    const { service, openNewRequestsOf } = build({ sentCount: 10 });
    const factsSpy = jest.spyOn(service, 'factsOf');

    const verdict = await service.judgeOne(tx, {
      employeeId: 'emp-1',
      planId: 'plan-2',
      now,
      settings: { weeklyLimit: 10 },
      exemptions: new Map([['emp-1', 'TRANSFER_GRACE']]),
    });

    expect(factsSpy).toHaveBeenCalledWith(tx, 'emp-1', now, { includeExempt: true });
    expect(openNewRequestsOf).toHaveBeenCalledTimes(2);
    expect(verdict).toEqual({
      refusal: 'HAS_OPEN_REQUEST',
      openRequestId: 'r-2',
      sentThisWeek: 0,
      resetsOn: '2026-06-08',
    });
  });
});
