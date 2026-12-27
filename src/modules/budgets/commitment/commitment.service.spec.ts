import type { AuditApi } from '../../audit/public/audit.api';
import type { TransactionRunner, DbTx } from '../../../infrastructure/database/transaction-runner';
import type { BudgetFactsService } from '../budget/budget-facts.service';
import { CommitmentRepo } from '../budget/commitment.repo';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { commitmentResponseSchema } from './commitment.dto';
import type { InvoiceFigures } from '../budget/invoice.repo';
import type { CommitmentMonthService } from './month/commitment-month.service';
import {
  CommitmentReleaseGuardHook,
  CommitmentRequestFactsHook,
  type CommitmentRequestView,
} from '../public/budgets.extension-points';
import type { ThresholdAlertService } from '../threshold/threshold-alert.service';
import { CommitmentService } from './commitment.service';
import { ZodError } from 'zod';

const COST_CENTER = '0a1b2c3d-0000-4000-8000-000000000001';

const commitmentRow = (index: number, state: 'HELD' | 'RELEASED' | 'EXPENSED' = 'HELD') => ({
  id: `c-${index}`,
  requestId: `req-${index}`,
  costCenterId: COST_CENTER,
  year: 2027,
  amountMinor: 1000n,
  releasedMinor: 0n,
  appliedMinor: 0n,
  currency: 'VND',
  state,
  attachedVersionId: 'v-1',
  attachedAt: new Date('2027-01-02T00:00:00.000Z'),
  unattachedReason: null,
  createdAt: new Date('2027-01-02T00:00:00.000Z'),
  flags: [] as string[],
});

const viewOf = (requestId: string): CommitmentRequestView => ({
  id: requestId,
  software: { name: 'Figma' },
  plan: { name: 'Team' },
  planId: 'plan-1',
  requester: { employeeCode: 'NV-1', fullName: 'An Nguyen' },
  beneficiaryCount: 2,
  spendApprovedAt: new Date('2027-01-01T08:00:00.000Z'),
  vendorId: 'vendor-1',
});

function build(
  rows: ReturnType<typeof commitmentRow>[],
  known: (id: string) => boolean = () => true,
  figures: Record<string, InvoiceFigures> = {},
) {
  const page = jest.fn().mockResolvedValue({ rows, total: rows.length });
  const factsOf = jest.fn((ids: readonly string[]) =>
    Promise.resolve(new Map(ids.filter(known).map((id) => [id, viewOf(id)]))),
  );
  const figuresOf = jest.fn((ids: readonly string[]) =>
    Promise.resolve(new Map(ids.flatMap((id) => (figures[id] ? [[id, figures[id]] as const] : [])))),
  );
  const requestFacts = new CommitmentRequestFactsHook();
  requestFacts.bind({ factsOf });
  const heldRequestIdsOf = jest.fn().mockResolvedValue(['req-1', 'req-2']);
  const openRequestIdsOf = jest.fn().mockResolvedValue(new Set(['req-2']));
  const releaseGuard = new CommitmentReleaseGuardHook();
  releaseGuard.bind({ canReleaseRemainder: jest.fn(), openRequestIdsOf });
  const service = new CommitmentService(
    {} as TransactionRunner,
    { page, heldRequestIdsOf, invoiceFiguresOf: figuresOf } as unknown as CommitmentRepo,
    {
      today: jest.fn().mockResolvedValue('2027-01-02'),
      headedCostCenters: jest.fn().mockResolvedValue([COST_CENTER]),
      costCenters: jest
        .fn()
        .mockResolvedValue(new Map([[COST_CENTER, { id: COST_CENTER, code: 'ENG', name: 'Engineering' }]])),
      formatter: jest.fn().mockResolvedValue((minor: bigint) => ({ amount: minor.toString(), currency: 'VND' })),
    } as unknown as BudgetFactsService,
    {} as AuditApi,
    releaseGuard,
    requestFacts,
    {} as CommitmentMonthService,
    {} as ThresholdAlertService,
  );

  return { service, page, factsOf, figuresOf, heldRequestIdsOf, openRequestIdsOf };
}

describe('CommitmentService.page', () => {
  it('passes the scoped open-request exclusion and HELD condition to pagination', async () => {
    const f = build([commitmentRow(1)]);
    const actor = { employeeId: 'head', roles: ['MANAGER'] } as unknown as AuthenticatedPrincipal;
    await f.service.list(actor, { year: 2027, releasable: true, page: 2, pageSize: 5 });

    expect(f.heldRequestIdsOf).toHaveBeenCalledWith(
      expect.objectContaining({ costCenterIds: [COST_CENTER], year: 2027 }),
    );
    expect(f.openRequestIdsOf).toHaveBeenCalledTimes(1);
    expect(f.openRequestIdsOf).toHaveBeenCalledWith(['req-1', 'req-2']);
    expect(f.page).toHaveBeenCalledWith(
      expect.objectContaining({ heldOnly: true, excludeRequestIds: ['req-2'], skip: 5, take: 5 }),
    );
  });

  it('rejects an unknown stored flag instead of returning it through the closed response enum', async () => {
    const f = build([{ ...commitmentRow(1), flags: ['UNRECOGNIZED_FLAG'] }]);
    await expect(f.service.page({ page: 1, pageSize: 20 })).rejects.toThrow(ZodError);
  });
  it.each([[['FINANCE']], [['MANAGER']], [['MANAGER', 'FINANCE']]])(
    'shows flags only to Finance in roles %j',
    async (roles) => {
      const row = { ...commitmentRow(1), flags: ['APPROVED_DESPITE_CROSS_CHECK'] };
      const f = build([row]);
      const actor: AuthenticatedPrincipal = {
        appUserId: 'account',
        subject: 'account',
        employeeId: 'head',
        sessionId: 'session',
        directRoles: [],
        roles,
      };
      const { items } = await f.service.list(actor, { page: 1, pageSize: 20 });
      expect(items[0].flags).toEqual(roles.includes('FINANCE') ? ['APPROVED_DESPITE_CROSS_CHECK'] : []);
      expect(items[0].held.amount).toBe('1000');
      expect(row.flags).toEqual(['APPROVED_DESPITE_CROSS_CHECK']);
      if (!roles.includes('FINANCE'))
        expect(f.page).toHaveBeenCalledWith(expect.objectContaining({ costCenterIds: [COST_CENTER] }));
    },
  );
  it('serializes the bounded flags field on the commitment shape', async () => {
    const f = build([commitmentRow(1)]);
    const { items } = await f.service.page({ page: 1, pageSize: 20 });
    const wire = {
      ...items[0],
      id: COST_CENTER,
      requestId: COST_CENTER,
      request: null,
      flags: ['APPROVED_DESPITE_CROSS_CHECK'],
    };
    expect(commitmentResponseSchema.safeParse(wire).success).toBe(true);
    expect(commitmentResponseSchema.safeParse({ ...wire, flags: ['UNRECOGNIZED_FLAG'] }).success).toBe(false);
    expect(
      commitmentResponseSchema.safeParse({
        ...wire,
        flags: ['APPROVED_DESPITE_CROSS_CHECK', 'APPROVED_DESPITE_CROSS_CHECK'],
      }).success,
    ).toBe(false);
  });
  it('asks for the requests of a page of 50 commitments once, not once for each', async () => {
    const rows = Array.from({ length: 50 }, (_, index) => commitmentRow(index));
    const { service, factsOf } = build(rows);

    const result = await service.page({ page: 1, pageSize: 100 });

    expect(result.items).toHaveLength(50);
    expect(factsOf).toHaveBeenCalledTimes(1);
    expect(factsOf.mock.calls[0][0]).toHaveLength(50);
  });

  it('asks for a request once when it holds a commitment for more than one year', async () => {
    const rows = [commitmentRow(1), { ...commitmentRow(1), id: 'c-1b', year: 2028 }];
    const { service, factsOf } = build(rows);

    await service.page({ page: 1, pageSize: 20 });

    expect(factsOf).toHaveBeenCalledWith(['req-1']);
  });

  it('shows the request on each commitment, and nothing for one that cannot be read', async () => {
    const { service } = build([commitmentRow(1), commitmentRow(2)], (id) => id === 'req-1');

    const { items } = await service.page({ page: 1, pageSize: 20 });

    expect(items[0].request).toEqual({
      id: 'req-1',
      software: { name: 'Figma' },
      plan: { name: 'Team' },
      requester: { employeeCode: 'NV-1', fullName: 'An Nguyen' },
      beneficiaryCount: 2,
      spendApprovedAt: '2027-01-01T08:00:00.000Z',
    });
    expect(items[1].request).toBeNull();
  });

  it('does not ask for any request when there is no commitment', async () => {
    const { service, factsOf } = build([]);

    const result = await service.page({ page: 1, pageSize: 20 });

    expect(result.items).toEqual([]);
    expect(factsOf).not.toHaveBeenCalled();
  });

  it('passes the state to the repository so that the list is narrowed by it', async () => {
    const { service, page } = build([commitmentRow(1)]);

    await service.page({ state: 'HELD', page: 2, pageSize: 10 });

    expect(page).toHaveBeenCalledWith(expect.objectContaining({ state: 'HELD', skip: 10, take: 10 }));
  });

  it('reads the invoices of the whole page once, and shows what they cost, how many there are and the flag', async () => {
    const rows = Array.from({ length: 50 }, (_, index) => commitmentRow(index));
    const { service, figuresOf } = build(rows, () => true, {
      'c-0': { costMinor: 1_050n, count: 2, flagged: true },
      'c-1': { costMinor: 300n, count: 1, flagged: false },
    });

    const { items } = await service.page({ page: 1, pageSize: 100 });

    expect(figuresOf).toHaveBeenCalledTimes(1);
    expect(figuresOf.mock.calls[0][0]).toHaveLength(50);
    expect(items[0]).toMatchObject({ invoiced: { amount: '1050' }, invoiceCount: 2, hasDiscrepancy: true });
    expect(items[1]).toMatchObject({ invoiced: { amount: '300' }, invoiceCount: 1, hasDiscrepancy: false });
    expect(items[2]).toMatchObject({ invoiced: { amount: '0' }, invoiceCount: 0, hasDiscrepancy: false });
  });

  it('holds the amount less what went back and what became an expense, and nothing once it is not held', async () => {
    const held = { ...commitmentRow(1), releasedMinor: 100n, appliedMinor: 300n };
    const expensed = { ...commitmentRow(2, 'EXPENSED'), releasedMinor: 100n, appliedMinor: 900n };
    const released = { ...commitmentRow(3, 'RELEASED'), releasedMinor: 1000n };
    const { service } = build([held, expensed, released]);

    const { items } = await service.page({ page: 1, pageSize: 20 });

    expect(items.map((item) => [item.state, item.held.amount, item.released.amount])).toEqual([
      ['HELD', '600', '100'],
      ['EXPENSED', '0', '100'],
      ['RELEASED', '0', '1000'],
    ]);
  });
});

describe('commitment flags survive the real service and repository', () => {
  it.each([
    ['approval', undefined],
    ['approval', ['APPROVED_DESPITE_CROSS_CHECK']],
    ['year-start', undefined],
    ['year-start', ['APPROVED_DESPITE_CROSS_CHECK']],
  ] as const)('%s forwards optional flags %j to persistence', async (kind, flags) => {
    const created: Record<string, unknown>[] = [];
    const tx = {
      budgetCommitment: {
        findMany: jest.fn().mockResolvedValue([]),
        create: (input: { data: Record<string, unknown> }) => {
          created.push(input.data);
          return Promise.resolve({ id: 'commitment' });
        },
      },
      budgetVersion: { findFirst: jest.fn().mockResolvedValue({ id: 'version', currency: 'VND' }) },
    } as unknown as DbTx;
    const repo = new CommitmentRepo({} as never, { lock: jest.fn() }, {} as never);
    const service = new CommitmentService(
      {} as never,
      repo,
      { today: jest.fn().mockResolvedValue('2027-01-05') } as never,
      { record: jest.fn() } as never,
      new CommitmentReleaseGuardHook(),
      new CommitmentRequestFactsHook(),
      { insertMany: jest.fn() } as never,
      { watch: jest.fn(), settle: jest.fn() } as never,
    );
    const now = new Date('2027-01-05');
    const metadata = flags === undefined ? {} : { flags };
    if (kind === 'approval')
      await service.hold(tx, { employeeId: 'approver' } as AuthenticatedPrincipal, {
        organizationId: 'org',
        requestId: 'request',
        costCenterId: COST_CENTER,
        snapshotCheckId: 'check',
        currency: 'VND',
        now,
        items: [{ year: 2027, amountMinor: 12_000n }],
        ...metadata,
      });
    else
      await service.holdYearStart(tx, {
        organizationId: 'org',
        year: 2027,
        now,
        items: [
          {
            requestId: 'request',
            costCenterId: COST_CENTER,
            currency: 'VND',
            amountMinor: 12_000n,
            seatMonthlyMinor: 1_000n,
            ...metadata,
          },
        ],
      });
    expect(created).toHaveLength(1);
    expect(created[0]).toMatchObject({
      requestId: 'request',
      year: 2027,
      amountMinor: 12_000n,
      state: 'HELD',
      attachedVersionId: 'version',
    });
    if (flags) expect(created[0].flags).toEqual(['APPROVED_DESPITE_CROSS_CHECK']);
    else expect(created[0]).not.toHaveProperty('flags');
  });
});
