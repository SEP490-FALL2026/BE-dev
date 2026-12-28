import { noSettledNextYear } from '../../../../test/support/year-start-batch-harness';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { GrantedSeatOfRequest } from '../../licensing/public/licensing-open-grants.types';
import type { YearStartHoldInput } from '../../budgets/public/budgets.types';
import type { YearStartCandidate } from './year-start-commitments.repo';
import { YearStartCommitmentsBatchService } from './year-start-commitments-batch.service';

const tx = {} as DbTx;
const pass = { organizationId: 'org', year: 2027, now: new Date('2027-01-05'), today: '2027-01-05' as const };
const candidate: YearStartCandidate = {
  id: 'request',
  type: 'GRANT',
  state: 'COMPLETED',
  planId: 'plan',
  departmentId: 'department',
  expectedEndDate: null,
  termMonths: null,
  budgetYear: 2026,
  nextYearAmountMinor: null,
  amountCurrency: 'VND',
  unitPriceMinor: null,
  billingCycle: null,
};
const seat: GrantedSeatOfRequest = {
  requestId: 'request',
  rootAssignmentId: 'assignment',
  rootValidFrom: '2026-11-01',
  laterAssignmentIds: [],
  assignmentId: 'assignment',
  employeeId: 'person',
  planId: 'plan',
  owningDepartmentId: 'department',
  expectedEndDate: null,
  validUntil: null,
};

function build(confirmed: boolean, empty = false) {
  const repo = {
    lockBatch: jest.fn().mockResolvedValue(empty ? [] : [candidate]),
    unclaimedSeats: jest.fn().mockResolvedValue(new Map()),
    keptNextYearOfLines: jest.fn().mockResolvedValue(new Map()),
    foreignKeptNextYearOfLines: jest.fn().mockResolvedValue([]),
    renewalSuccessors: jest.fn().mockResolvedValue([]),
    renewalsThatBegan: jest.fn().mockResolvedValue(new Map()),
    confirmedInvoiceIdsByRequests: jest.fn().mockResolvedValue(new Map()),
  };
  const budgets = {
    yearStartFlagsOf: jest.fn().mockResolvedValue(new Map()),
    listRequestsHoldingYear: jest.fn().mockResolvedValue(new Set()),
    holdYearStart: jest
      .fn<Promise<{ created: []; alreadyHeld: []; refused: [] }>, [DbTx, YearStartHoldInput]>()
      .mockResolvedValue({ created: [], alreadyHeld: [], refused: [] }),
  };
  const catalog = {
    getPlanRevocationInfo: jest.fn().mockResolvedValue([{ planId: 'plan', provisioningType: 'K2' }]),
    findPlanSeatTargets: jest.fn().mockResolvedValue([]),
    getPlanPrice: jest.fn().mockResolvedValue({
      kind: 'RECURRING',
      unitPrice: { amountMinor: 1_000n, currency: 'VND' },
      monthlyPriceMinor: 1_000n,
      billingCycle: 'MONTHLY',
    }),
  };
  const checklists = {
    hasConfirmedCrossCheck: jest.fn().mockResolvedValue(false),
    confirmedCrossCheckRequests: jest.fn().mockResolvedValue(new Set(confirmed ? ['request'] : [])),
  };
  const service = new YearStartCommitmentsBatchService(
    repo as never,
    budgets as never,
    catalog as never,
    { listHeldSeatsOfRequests: jest.fn().mockResolvedValue([seat]) } as never,
    { getUnitCostCenterIds: jest.fn().mockResolvedValue(new Map([['department', 'center']])) } as never,
    { record: jest.fn() } as never,
    checklists as never,
    noSettledNextYear,
  );
  return { service, budgets, checklists, repo };
}

describe('year-start commitment cross-check flags', () => {
  it.each([false, true])('carries a prior need confirmation %s without changing the amount', async (confirmed) => {
    const f = build(confirmed);
    await f.service.commitBatch(tx, pass, null);
    const item = f.budgets.holdYearStart.mock.calls[0][1].items[0];
    expect(item).toMatchObject({ requestId: 'request', costCenterId: 'center', amountMinor: 12_000n, currency: 'VND' });
    if (confirmed) expect(item).toHaveProperty('flags', ['APPROVED_DESPITE_CROSS_CHECK']);
    else expect(item).not.toHaveProperty('flags');
    expect(f.checklists.confirmedCrossCheckRequests).toHaveBeenCalledWith(['request'], tx);
  });
  it('fails the transaction rather than silently losing the prior-need flag', async () => {
    const f = build(false);
    f.checklists.confirmedCrossCheckRequests.mockRejectedValue(new Error('need lookup failed'));
    await expect(f.service.commitBatch(tx, pass, null)).rejects.toThrow('need lookup failed');
    expect(f.budgets.holdYearStart).not.toHaveBeenCalled();
  });
  it('does not read confirmations when no request is eligible for a hold', async () => {
    const f = build(false, true);
    await f.service.commitBatch(tx, pass, null);
    expect(f.checklists.hasConfirmedCrossCheck).not.toHaveBeenCalled();
    expect(f.budgets.yearStartFlagsOf).not.toHaveBeenCalled();
  });
  it.each([[], ['APPROVED_DESPITE_CROSS_CHECK']].map((flags) => ({ flags })))(
    'copies prior commitment flags $flags without re-reading checklists',
    async ({ flags }) => {
      const f = build(true);
      f.budgets.yearStartFlagsOf.mockResolvedValue(new Map([['request', flags]]));
      await f.service.commitBatch(tx, pass, null);
      const item = f.budgets.holdYearStart.mock.calls[0][1].items[0];
      expect(item).toMatchObject({ amountMinor: 12_000n });
      expect(item.flags ?? []).toEqual(flags);
      expect(f.checklists.confirmedCrossCheckRequests).not.toHaveBeenCalled();
      expect(f.budgets.yearStartFlagsOf).toHaveBeenCalledWith(tx, ['request'], 2027);
    },
  );
  it('uses the bulk policy read of approved group beneficiaries for the fallback', async () => {
    const f = build(false);
    f.repo.lockBatch.mockResolvedValue([{ ...candidate, type: 'GROUP_GRANT' }]);
    await f.service.commitBatch(tx, pass, null);
    expect(f.budgets.holdYearStart.mock.calls[0][1].items[0]).not.toHaveProperty('flags');
    expect(f.checklists.confirmedCrossCheckRequests).toHaveBeenCalledWith(['request'], tx);
  });
  it('aborts a hold when reading prior commitment flags fails', async () => {
    const f = build(false);
    f.budgets.yearStartFlagsOf.mockRejectedValue(new Error('history read failed'));
    await expect(f.service.commitBatch(tx, pass, null)).rejects.toThrow('history read failed');
    expect(f.budgets.holdYearStart).not.toHaveBeenCalled();
  });
  it('reads history once and only falls back for the uncommitted subset of a multi-request batch', async () => {
    const f = build(false);
    f.repo.lockBatch.mockResolvedValue([candidate, { ...candidate, id: 'other', state: 'AWAITING_EXECUTION' }]);
    f.repo.unclaimedSeats.mockResolvedValue(new Map([['other', [{ employeeId: null, expectedEndDate: null }]]]));
    f.budgets.yearStartFlagsOf.mockResolvedValue(new Map([['request', []]]));
    f.checklists.confirmedCrossCheckRequests.mockResolvedValue(new Set(['other']));
    await f.service.commitBatch(tx, pass, null);
    const items = f.budgets.holdYearStart.mock.calls[0][1].items;
    expect(new Map(items.map((item) => [item.requestId, item.flags ?? []]))).toEqual(
      new Map([
        ['request', []],
        ['other', ['APPROVED_DESPITE_CROSS_CHECK']],
      ]),
    );
    expect(f.budgets.yearStartFlagsOf).toHaveBeenCalledTimes(1);
    expect(f.budgets.yearStartFlagsOf).toHaveBeenCalledWith(tx, ['request', 'other'], 2027);
    expect(f.checklists.confirmedCrossCheckRequests).toHaveBeenCalledTimes(1);
    expect(f.checklists.confirmedCrossCheckRequests).toHaveBeenCalledWith(['other'], tx);
  });
});
