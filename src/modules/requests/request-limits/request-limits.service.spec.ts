import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { LimitExemption, OpenNewRequest } from './request-limits.policy';
import type { RequestLimitsRepo } from './request-limits.repo';
import { RequestLimitsService } from './request-limits.service';

const tx = {} as DbTx;

function build(
  overrides: {
    openNewByEmp?: Record<string, OpenNewRequest[]>;
    openExemptByEmp?: Record<string, OpenNewRequest[]>;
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
  const service = new RequestLimitsService({ openNewRequestsOf } as unknown as RequestLimitsRepo);
  return { service, openNewRequestsOf, openNew, openIncludingExempt };
}

describe('RequestLimitsService.factsOf & judge', () => {
  it('loads openNew once and sets openIncludingExempt to null when includeExempt is false', async () => {
    const { service, openNewRequestsOf, openNew } = build();

    const facts = await service.factsOf(tx, 'emp-1');

    expect(openNewRequestsOf).toHaveBeenCalledTimes(1);
    expect(openNewRequestsOf).toHaveBeenCalledWith(tx, ['emp-1']);
    expect(facts).toEqual({
      openNew,
      openIncludingExempt: null,
    });
  });

  it('loads openIncludingExempt in the multi-person read order when includeExempt is true', async () => {
    const { service, openNewRequestsOf, openNew, openIncludingExempt } = build();

    const facts = await service.factsOf(tx, 'emp-1', { includeExempt: true });

    expect(openNewRequestsOf).toHaveBeenCalledTimes(2);
    expect(openNewRequestsOf).toHaveBeenNthCalledWith(1, tx, ['emp-1']);
    expect(openNewRequestsOf).toHaveBeenNthCalledWith(2, tx, ['emp-1'], { includeExempt: true });
    expect(facts).toEqual({
      openNew,
      openIncludingExempt,
    });
  });

  it('produces identical verdicts for single-person judgeOne and multi-person judge including ROLE_ENDED', async () => {
    const exemptions = new Map<string, LimitExemption>([['emp-role-ended', 'ROLE_ENDED']]);
    const setup = () =>
      build({
        openNewByEmp: {
          'emp-normal-dup': [{ requestId: 'r-dup', planId: 'plan-target' }],
          'emp-normal-limit': [],
          'emp-role-ended': [{ requestId: 'r-ended', planId: 'plan-target' }],
        },
      });

    const multi = setup();
    const ids = ['emp-normal-dup', 'emp-normal-limit', 'emp-role-ended'];
    const multiVerdicts = await multi.service.judge(tx, {
      employeeIds: ids,
      planId: 'plan-target',
      exemptions,
    });

    expect(multi.openNewRequestsOf).toHaveBeenCalledTimes(1);
    expect(multi.openNewRequestsOf).toHaveBeenCalledWith(tx, ids);
    expect(multiVerdicts).toEqual(
      new Map([
        ['emp-normal-dup', { refusal: 'HAS_OPEN_REQUEST', openRequestId: 'r-dup' }],
        ['emp-normal-limit', { refusal: null, openRequestId: null }],
        ['emp-role-ended', { refusal: null, openRequestId: null }],
      ]),
    );

    const single = setup();
    for (const employeeId of ids) {
      const verdict = await single.service.judgeOne(tx, {
        employeeId,
        planId: 'plan-target',
        exemptions,
      });
      expect(verdict).toEqual(multiVerdicts.get(employeeId));
    }
  });

  it('reads open requests once in judge', async () => {
    const { service, openNewRequestsOf } = build();

    const verdicts = await service.judge(tx, {
      employeeIds: ['emp-1', 'emp-2'],
      planId: 'plan-target',
    });

    expect(openNewRequestsOf).toHaveBeenCalledTimes(1);
    expect(openNewRequestsOf).toHaveBeenCalledWith(tx, ['emp-1', 'emp-2']);
    expect(verdicts.get('emp-1')).toEqual({
      refusal: null,
      openRequestId: null,
    });
    expect(verdicts.get('emp-2')).toEqual({
      refusal: null,
      openRequestId: null,
    });
  });
});
