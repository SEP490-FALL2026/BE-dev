import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { SpendRoutingService } from '../spend/spend-routing.service';
import { RequesterHeadConversionService } from '../step-routing/requester-head-conversion.service';

describe('SpendRoutingService conversion & finishConversion', () => {
  const tx = {} as DbTx;
  const now = new Date('2026-11-22T09:00:00.000Z');

  const baseRequest = (overrides: Record<string, unknown> = {}) => ({
    id: 'req-1',
    organizationId: 'org-1',
    type: 'GRANT',
    branch: 'PAID_IN_CATALOG',
    state: 'AWAITING_SPEND_SUBMISSION',
    requesterEmployeeId: 'emp-1',
    beneficiaryEmployeeIds: ['emp-1'],
    departmentId: 'dept-1',
    routing: { mode: 'VIA_HEAD', oneStepReason: null, oneStepBlockedReason: null },
    policy: { chain: ['NEED', 'SPEND_APPROVAL'], slaWorkingDays: 2 },
    pricing: { status: 'PRICED' },
    needDecision: { decision: 'APPROVED' },
    ...overrides,
  });

  const makeService = () => {
    const requests = {
      findById: jest.fn(),
      markOneStep: jest.fn(),
      setOneStepBlockedReason: jest.fn(),
      setState: jest.fn(),
    };
    const checks = { run: jest.fn() };
    const steps = { findOpen: jest.fn(), open: jest.fn() };
    const targets = {
      isRequesterHead: jest.fn(),
      usableSpendingApproverEmployeeId: jest.fn(),
    };
    const audit = { record: jest.fn() };
    const service = new SpendRoutingService(
      requests as never,
      checks as never,
      steps as never,
      targets as never,
      audit as never,
      new RequesterHeadConversionService(requests as never, audit as never),
    );

    return { service, requests, checks, steps, targets, audit };
  };

  it('sends a converted ONE_STEP request back to AWAITING_REQUESTER_REVISION when finishConversion finds budget BLOCKED', async () => {
    const { service, requests, checks, steps } = makeService();
    const oneStepPaid = baseRequest({
      branch: 'PAID_IN_CATALOG',
      routing: { mode: 'ONE_STEP', oneStepReason: 'REQUESTER_IS_HEAD', oneStepBlockedReason: null },
    });
    steps.findOpen.mockResolvedValue(null);
    checks.run.mockResolvedValue({
      status: 'ROUTED',
      check: {
        id: 'chk-blocked',
        number: 2,
        trigger: 'SUBMISSION',
        route: 'ONE_STEP',
        outcome: 'BLOCKED',
        blockReasons: ['OVER_BUDGET_WITH_RESERVE'],
        overBaseByMinor: 500_000n,
        overByMinor: 200_000n,
        years: [],
        periodClosed: false,
        staleCostEvidence: false,
      },
    });

    await service.finishConversion(tx, oneStepPaid as never, now);

    expect(steps.open).not.toHaveBeenCalled();
    expect(requests.setState).toHaveBeenCalledWith(tx, 'req-1', 'AWAITING_REQUESTER_REVISION');
  });

  it('skips finishConversion when SPEND_APPROVAL step is already open', async () => {
    const { service, checks, steps } = makeService();
    steps.findOpen.mockResolvedValue({ id: 'spend-existing', state: 'PENDING' });

    await service.finishConversion(tx, baseRequest() as never, now);

    expect(checks.run).not.toHaveBeenCalled();
  });
});
