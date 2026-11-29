import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { LimitExemption, OpenNewRequest } from './request-limits.policy';
import type { RequestLimitsRepo } from './request-limits.repo';
import { RequestLimitsService } from './request-limits.service';

const tx = {} as DbTx;
const now = new Date('2026-06-01T08:00:00.000Z');

function build(
  overrides: {
    org?: { id: string; timeZone: string } | null;
    sentCount?: number;
    openNewByEmp?: Record<string, OpenNewRequest[]>;
    openExemptByEmp?: Record<string, OpenNewRequest[]>;
    sentByEmp?: Record<string, number>;
  } = {},
) {
  const openNew = [{ requestId: 'r-1', planId: 'plan-1' }];
  const openIncludingExempt = [...openNew, { requestId: 'r-2', planId: 'plan-2' }];
  const defaultOpenByEmp: Record<string, OpenNewRequest[]> = { 'emp-1': openNew };
  const defaultExemptByEmp: Record<string, OpenNewRequest[]> = { 'emp-1': openIncludingExempt };

  const openNewRequestsOf = jest.fn((_tx: DbTx, ids: readonly string[], opts?: { includeExempt?: boolean }) => {
    const source = opts?.includeExempt
      ? (overrides.openExemptByEmp ?? defaultExemptByEmp)
      : (overrides.openNewByEmp ?? defaultOpenByEmp);
    return Promise.resolve(new Map(ids.map((id) => [id, source[id] ?? []])));
  });
  const sentNewRequestsOf = jest.fn((_tx: DbTx, ids: readonly string[]) => {
    const source = overrides.sentByEmp ?? { 'emp-1': overrides.sentCount ?? 3 };
    return Promise.resolve(new Map(ids.map((id) => [id, source[id] ?? 0])));
  });
  const getOrganization = jest
    .fn()
    .mockResolvedValue(overrides.org === undefined ? { id: 'org-1', timeZone: 'Asia/Ho_Chi_Minh' } : overrides.org);

  const service = new RequestLimitsService(
    { openNewRequestsOf, sentNewRequestsOf } as unknown as RequestLimitsRepo,
    {} as unknown as OperatingParametersApi,
    { getOrganization } as unknown as OrganizationReadApi,
  );

  return { service, openNewRequestsOf, sentNewRequestsOf, getOrganization, openNew, openIncludingExempt };
}

describe('RequestLimitsService.factsOf & judge', () => {
  it('loads openNew once and sets openIncludingExempt to null when includeExempt is false', async () => {
    const { service, openNewRequestsOf, openNew } = build();

    const facts = await service.factsOf(tx, 'emp-1', now);

    expect(openNewRequestsOf).toHaveBeenCalledTimes(1);
    expect(openNewRequestsOf).toHaveBeenCalledWith(tx, ['emp-1']);
    expect(facts).toEqual({
      openNew,
      openIncludingExempt: null,
      sentThisWeek: 3,
      resetsOn: '2026-06-08',
    });
  });

  it('loads openIncludingExempt in the multi-person read order when includeExempt is true', async () => {
    const { service, openNewRequestsOf, sentNewRequestsOf, openNew, openIncludingExempt } = build();

    const facts = await service.factsOf(tx, 'emp-1', now, { includeExempt: true });

    expect(openNewRequestsOf).toHaveBeenCalledTimes(2);
    expect(openNewRequestsOf).toHaveBeenNthCalledWith(1, tx, ['emp-1']);
    expect(openNewRequestsOf).toHaveBeenNthCalledWith(2, tx, ['emp-1'], { includeExempt: true });
    expect(openNewRequestsOf.mock.invocationCallOrder[0]).toBeLessThan(sentNewRequestsOf.mock.invocationCallOrder[0]);
    expect(sentNewRequestsOf.mock.invocationCallOrder[0]).toBeLessThan(openNewRequestsOf.mock.invocationCallOrder[1]);
    expect(facts).toEqual({
      openNew,
      openIncludingExempt,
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

  it('produces identical verdicts for single-person judgeOne and multi-person judge including TRANSFER_GRACE', async () => {
    const exemptions = new Map<string, LimitExemption>([
      ['emp-grace-exempt-dup', 'TRANSFER_GRACE'],
      ['emp-grace-ok', 'TRANSFER_GRACE'],
      ['emp-role-ended', 'ROLE_ENDED'],
    ]);
    const setup = () =>
      build({
        openNewByEmp: {
          'emp-grace-exempt-dup': [{ requestId: 'r-other', planId: 'plan-1' }],
          'emp-grace-ok': [],
          'emp-normal-dup': [{ requestId: 'r-dup', planId: 'plan-target' }],
          'emp-normal-limit': [],
          'emp-role-ended': [{ requestId: 'r-ended', planId: 'plan-target' }],
        },
        openExemptByEmp: {
          'emp-grace-exempt-dup': [
            { requestId: 'r-other', planId: 'plan-1' },
            { requestId: 'r-exempt', planId: 'plan-target' },
          ],
          'emp-grace-ok': [],
        },
        sentByEmp: {
          'emp-grace-exempt-dup': 10,
          'emp-grace-ok': 10,
          'emp-normal-dup': 10,
          'emp-normal-limit': 10,
          'emp-role-ended': 10,
        },
      });

    const multi = setup();
    const ids = ['emp-grace-exempt-dup', 'emp-grace-ok', 'emp-normal-dup', 'emp-normal-limit', 'emp-role-ended'];
    const multiVerdicts = await multi.service.judge(tx, {
      employeeIds: ids,
      planId: 'plan-target',
      now,
      settings: { weeklyLimit: 10 },
      exemptions,
    });

    expect(multi.openNewRequestsOf).toHaveBeenCalledTimes(2);
    expect(multi.openNewRequestsOf).toHaveBeenNthCalledWith(1, tx, ids);
    expect(multi.openNewRequestsOf).toHaveBeenNthCalledWith(2, tx, ['emp-grace-exempt-dup', 'emp-grace-ok'], {
      includeExempt: true,
    });
    expect(multiVerdicts).toEqual(
      new Map([
        [
          'emp-grace-exempt-dup',
          { refusal: 'HAS_OPEN_REQUEST', openRequestId: 'r-exempt', sentThisWeek: 0, resetsOn: '2026-06-08' },
        ],
        ['emp-grace-ok', { refusal: null, openRequestId: null, sentThisWeek: 0, resetsOn: '2026-06-08' }],
        [
          'emp-normal-dup',
          { refusal: 'HAS_OPEN_REQUEST', openRequestId: 'r-dup', sentThisWeek: 10, resetsOn: '2026-06-08' },
        ],
        [
          'emp-normal-limit',
          { refusal: 'OPEN_LIMIT_REACHED', openRequestId: null, sentThisWeek: 10, resetsOn: '2026-06-08' },
        ],
        ['emp-role-ended', { refusal: null, openRequestId: null, sentThisWeek: 0, resetsOn: '2026-06-08' }],
      ]),
    );

    const single = setup();
    for (const employeeId of ids) {
      const verdict = await single.service.judgeOne(tx, {
        employeeId,
        planId: 'plan-target',
        now,
        settings: { weeklyLimit: 10 },
        exemptions,
      });
      expect(verdict).toEqual(multiVerdicts.get(employeeId));
    }
  });

  it('skips the exempt query in judge when no employee has TRANSFER_GRACE', async () => {
    const { service, openNewRequestsOf, sentNewRequestsOf } = build({
      sentByEmp: { 'emp-1': 2, 'emp-2': 10 },
    });

    const verdicts = await service.judge(tx, {
      employeeIds: ['emp-1', 'emp-2'],
      planId: 'plan-target',
      now,
      settings: { weeklyLimit: 10 },
    });

    expect(openNewRequestsOf).toHaveBeenCalledTimes(1);
    expect(openNewRequestsOf).toHaveBeenCalledWith(tx, ['emp-1', 'emp-2']);
    expect(sentNewRequestsOf).toHaveBeenCalledTimes(1);
    expect(verdicts.get('emp-1')).toEqual({
      refusal: null,
      openRequestId: null,
      sentThisWeek: 2,
      resetsOn: '2026-06-08',
    });
    expect(verdicts.get('emp-2')).toEqual({
      refusal: 'OPEN_LIMIT_REACHED',
      openRequestId: null,
      sentThisWeek: 10,
      resetsOn: '2026-06-08',
    });
  });
});
