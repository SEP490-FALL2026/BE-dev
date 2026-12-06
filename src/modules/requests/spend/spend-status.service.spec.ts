import { isSpendReturnedAfterCheck, queuedStatus, queuedStatusFor, SpendStatusService } from './spend-status.service';
import type { AccessRequestRecord } from '../access-request/access-request.types';
describe('BR-MF1-02: a revision uses current missing-data reasons', () => {
  const checks = {
    latest: jest.fn().mockResolvedValue({ blockReasons: ['OVER_RESERVE'], overByMinor: 99n, currency: 'VND' }),
    latestSubmissionDraws: jest.fn().mockResolvedValue(new Map()),
  };
  const service = new SpendStatusService(checks as never, {} as never, {} as never);
  const base = { id: 'request', state: 'AWAITING_REQUESTER_REVISION', policy: { chain: ['SPEND_APPROVAL'] } };
  it.each(['PRICE_MISSING'])('does not show stale overBy with %s', async (reason) => {
    checks.latest.mockClear();
    const result = await service.of({ ...base, oneStepBlockedReason: reason } as unknown as AccessRequestRecord);
    expect(result).toEqual({
      stage: 'RETURNED_TO_REQUESTER',
      blockedReasons: [reason],
      overBy: null,
      refusalReason: null,
      reserveDraw: null,
      reserveDrawCap: null,
    });
    expect(checks.latest).not.toHaveBeenCalled();
  });
  it('shows the latest real check when the result is a budget block', async () => {
    expect(await service.of(base as unknown as AccessRequestRecord)).toMatchObject({
      blockedReasons: ['OVER_RESERVE'],
      overBy: { minor: 99n, currency: 'VND' },
    });
  });
});

describe('QĐ-117k(2): queuedStatus & SpendStatusService after approver RETURN', () => {
  const checkAt = new Date('2026-06-01T09:00:00.000Z');
  const reserveCheck = {
    outcome: 'USES_RESERVE' as const,
    route: 'SPEND_APPROVAL' as const,
    blockReasons: [],
    staleCostEvidence: false,
    overBaseByMinor: 5_000_000n,
    overByMinor: null,
    currency: 'VND',
    ranAt: checkAt,
  };

  it('returns RESERVE_CONFIRMATION when not returned after check and NOT_SUBMITTED when returned after check', () => {
    expect(queuedStatus(reserveCheck, false)).toMatchObject({
      stage: 'RESERVE_CONFIRMATION',
      overBy: { minor: 5_000_000n, currency: 'VND' },
    });
    expect(queuedStatus(reserveCheck, true)).toEqual({
      stage: 'NOT_SUBMITTED',
      blockedReasons: [],
      overBy: null,
      refusalReason: null,
      reserveDraw: null,
      reserveDrawCap: null,
    });
  });

  it('SpendStatusService.of checks latestSpendReturnAt relative to check.ranAt when AWAITING_SPEND_SUBMISSION', async () => {
    const checks = {
      latest: jest.fn().mockResolvedValue(reserveCheck),
      latestSubmissionDraws: jest.fn().mockResolvedValue(new Map()),
    };
    const decisions = { latestSpendReturnAt: jest.fn() };
    const service = new SpendStatusService(checks as never, {} as never, decisions as never);
    const queuedReq = {
      id: 'req-1',
      state: 'AWAITING_SPEND_SUBMISSION',
      policy: { chain: ['NEED', 'SPEND_APPROVAL'] },
    } as unknown as AccessRequestRecord;

    decisions.latestSpendReturnAt.mockResolvedValueOnce(new Date('2026-06-01T10:00:00.000Z'));
    await expect(service.of(queuedReq)).resolves.toMatchObject({ stage: 'NOT_SUBMITTED' });

    decisions.latestSpendReturnAt.mockResolvedValueOnce(new Date('2026-06-01T08:00:00.000Z'));
    await expect(service.of(queuedReq)).resolves.toMatchObject({ stage: 'RESERVE_CONFIRMATION' });

    decisions.latestSpendReturnAt.mockResolvedValueOnce(null);
    await expect(service.of(queuedReq)).resolves.toMatchObject({ stage: 'RESERVE_CONFIRMATION' });
  });

  it('treats returnedAt == ranAt as not returned after check (strict > boundary)', async () => {
    expect(isSpendReturnedAfterCheck(checkAt, checkAt)).toBe(false);
    expect(queuedStatusFor(reserveCheck, checkAt)).toMatchObject({
      stage: 'RESERVE_CONFIRMATION',
      overBy: { minor: 5_000_000n, currency: 'VND' },
    });

    const checks = {
      latest: jest.fn().mockResolvedValue(reserveCheck),
      latestSubmissionDraws: jest.fn().mockResolvedValue(new Map()),
    };
    const decisions = { latestSpendReturnAt: jest.fn().mockResolvedValueOnce(checkAt) };
    const service = new SpendStatusService(checks as never, {} as never, decisions as never);
    const queuedReq = {
      id: 'req-1',
      state: 'AWAITING_SPEND_SUBMISSION',
      policy: { chain: ['NEED', 'SPEND_APPROVAL'] },
    } as unknown as AccessRequestRecord;

    await expect(service.of(queuedReq)).resolves.toMatchObject({ stage: 'RESERVE_CONFIRMATION' });
  });
});

describe('budget-lite H2: the part of the reserve a request took on its first check, with the cap it was judged against', () => {
  const build = () => {
    const checks = {
      latestSubmissionDraws: jest
        .fn()
        .mockResolvedValue(new Map([['req-1', { drawMinor: 2n, capMinor: 4n, currency: 'VND' }]])),
    };

    return { checks, service: new SpendStatusService(checks as never, {} as never, {} as never) };
  };
  const waiting = {
    id: 'req-1',
    requesterEmployeeId: 'asker',
    state: 'AWAITING_SPEND_DECISION',
    policy: { chain: ['SPEND_APPROVAL'] },
  } as unknown as AccessRequestRecord;

  it.each([
    ['the one who asked', { employeeId: 'asker', roles: [] }],
    ['the head of its department', { employeeId: 'head', roles: ['MANAGER'], headsRequestDepartment: true }],
    ['the spending approver', { employeeId: 'boss', roles: ['SPENDING_APPROVER'] }],
    ['Finance', { employeeId: 'fin', roles: ['FINANCE'] }],
  ])('is read from that first check by %s, whatever the stage is now', async (_, reader) => {
    const { service } = build();

    await expect(service.of(waiting, reader)).resolves.toMatchObject({
      stage: 'WAITING_SPEND_DECISION',
      reserveDraw: { minor: 2n, currency: 'VND' },
      reserveDrawCap: { minor: 4n, currency: 'VND' },
    });
  });

  it.each([
    ['an IT Admin, who never reads a figure of a budget (INF-06)', { employeeId: 'it', roles: ['IT_ADMIN'] }],
    ['a person the request is for who did not send it', { employeeId: 'member', roles: ['EMPLOYEE'] }],
    ['a head of another department, who reads it as one of its people', { employeeId: 'other', roles: ['MANAGER'] }],
    ['a view made after an action, with no reader', undefined],
  ])('is not given to %s', async (_, reader) => {
    const { service, checks } = build();

    await expect(service.of(waiting, reader)).resolves.toMatchObject({ reserveDraw: null, reserveDrawCap: null });
    expect(checks.latestSubmissionDraws).not.toHaveBeenCalled();
  });
});
