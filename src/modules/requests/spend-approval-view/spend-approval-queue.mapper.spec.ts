import { approvalSummaryOf, budgetSnapshotOf, type DetailFacts, type QueueLookups } from './spend-approval.mapper';

type Row = Parameters<typeof approvalSummaryOf>[0];

const person = (id: string) =>
  ({ id, code: `C-${id}`, fullName: `Name ${id}` }) as unknown as ReturnType<DetailFacts['person']>;

const row = (): Row =>
  ({
    id: 'step-1',
    requestId: 'req-1',
    createdAt: new Date('2026-10-01T02:00:00Z'),
    slaWorkingDays: 2,
    samePersonAsSpend: false,
    request: {
      type: 'GRANT',
      planId: 'plan-1',
      requesterEmployeeId: 'emp-1',
      beneficiaries: [{ employeeId: 'emp-2' }],
      costCenterId: 'cc-1',
      proposal: null,
      _count: { beneficiaries: 1 },
      amountMinor: 123456n,
      amountCurrency: 'VND',
      offPlan: false,
      routingMode: 'VIA_HEAD',
      oneStepReason: null,
    },
  }) as unknown as Row;

const lookups = (extra: Partial<QueueLookups> = {}): QueueLookups => ({
  checks: new Map(),
  batches: new Map([['req-1', 'batch-1']]),
  plans: [{ planId: 'plan-1', planName: 'Team', applicationName: 'Tool' }] as unknown as QueueLookups['plans'],
  people: new Map([
    ['emp-1', person('emp-1')],
    ['emp-2', person('emp-2')],
  ]),
  units: new Map([['VND', 0]]),
  centers: [{ id: 'cc-1', code: 'CC-01' }] as unknown as QueueLookups['centers'],
  due: new Map([['step-1', '2026-10-05']]),
  nextYear: new Map(),
  ticketRefs: new Map(),
  draws: new Map(),
  ...extra,
});

describe('spend-approval queue mapper ticketRef', () => {
  it('maps ticketRef as null for standalone requests and TicketRef for ticket items', () => {
    const standalone = approvalSummaryOf(row(), lookups());
    const ticketItem = approvalSummaryOf(
      row(),
      lookups({ ticketRefs: new Map([['req-1', { id: 'ticket-1', position: 3, itemCount: 5 }]]) }),
    );

    expect(standalone.ticketRef).toBeNull();
    expect(ticketItem.ticketRef).toEqual({ id: 'ticket-1', position: 3, itemCount: 5 });
  });
});

describe('budget-lite H2: what the first check took from the reserve, with its cap', () => {
  const draw = { drawMinor: 2_000n, capMinor: 4_000n, currency: 'VND' };
  const wire = {
    reserveDraw: { amount: '2000', currency: 'VND' },
    reserveDrawCap: { amount: '4000', currency: 'VND' },
  };

  it('is on the row of the queue of the approver, null when nothing was taken', () => {
    expect(approvalSummaryOf(row(), lookups({ draws: new Map([['req-1', draw]]) }))).toMatchObject(wire);
    expect(approvalSummaryOf(row(), lookups())).toMatchObject({ reserveDraw: null, reserveDrawCap: null });
  });

  it('is on the snapshot of the budget, also when the check read now is a decision that judged no cap', () => {
    const snapshot = budgetSnapshotOf({
      year: { year: 2026 } as Parameters<typeof budgetSnapshotOf>[0]['year'],
      outcome: 'USES_RESERVE',
      blockReasons: [],
      overBaseByMinor: 7_000n,
      overByMinor: null,
      draw,
      decisionCheckId: null,
      computedAt: new Date('2026-10-01T00:00:00Z'),
      confirmation: null,
      money: (minor) => ({ amount: String(minor), currency: 'VND' }),
      person: () => ({}) as ReturnType<Parameters<typeof budgetSnapshotOf>[0]['person']>,
    });

    expect(snapshot).toMatchObject(wire);
  });
});
