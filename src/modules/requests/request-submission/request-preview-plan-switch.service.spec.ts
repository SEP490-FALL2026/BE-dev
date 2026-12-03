import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { RequestPreviewService } from './request-preview.service';

const actor: AuthenticatedPrincipal = {
  employeeId: '11111111-1111-4111-8111-111111111111',
  subject: 'user-1',
  appUserId: '22222222-2222-4222-8222-222222222222',
  sessionId: 'sess-1',
  directRoles: ['EMPLOYEE'],
  roles: ['EMPLOYEE'],
};
const tx = {} as DbTx;

function buildPreviewSut() {
  const assessed = {
    today: '2026-12-03',
    unit: { departmentId: 'dept-1', costCenter: { id: 'cc-1' } },
    target: {
      planId: 'plan-team',
      planName: 'ChatGPT Team',
      applicationId: 'app-chatgpt',
      applicationName: 'ChatGPT',
      provisioningType: 'K2',
    },
    policy: {
      branch: 'PAID_IN_CATALOG' as const,
      version: 1,
      slaWorkingDays: 2,
      chain: ['NEED', 'SPEND_APPROVAL'],
    },
    pricing: {
      status: 'PRICED' as const,
      missingReason: null,
      kind: 'RECURRING' as const,
      budgetYear: 2026,
      expectedEndDate: null,
      amountMonths: 1,
      amount: { amountMinor: 625000n, currency: 'VND' },
      unitPrice: { amountMinor: 625000n, currency: 'VND' },
      monthlyPriceMinor: 625000n,
      billingCycle: 'MONTHLY' as const,
      nextYearAmount: null,
      priceSource: 'SUBSCRIPTION' as const,
    },
    routing: {
      decision: { outcome: 'ASSIGNED' as const, row: 1, role: 'MANAGER' as const, assigneeEmployeeId: 'head-1' },
      facts: { headEmployeeId: 'head-1', spendingApproverEmployeeId: 'approver-1', itAdminEmployeeId: 'it-1' },
      departmentHeadEmployeeId: 'head-1',
    },
    heldAccess: null,
    graceHold: null,
    termRefusal: null,
    term: { start: '2026-12-03', months: 3, end: '2027-03-02', cutAt: null, startedMonths: 1 },
    contractEndDate: null,
  };

  const assessment = {
    settings: jest.fn().mockResolvedValue({ slaWorkingDays: 2 }),
    assess: jest.fn().mockResolvedValue(assessed),
  };
  const planSwitch = {
    otherPlanFacts: jest.fn().mockResolvedValue({
      facts: { targetType: 'K2', held: [], openOtherPlanRequest: null },
      invalidSource: null,
      heldSeats: [],
    }),
  };
  const organizationReads = {
    getDepartmentBrief: jest.fn().mockResolvedValue({ id: 'dept-1', code: 'ENG', name: 'Engineering' }),
    costCentersByIds: jest.fn().mockResolvedValue([{ id: 'cc-1', code: 'CC-ENG', name: 'Engineering CC' }]),
    getEmployees: jest.fn().mockResolvedValue([]),
  };
  const catalog = {
    getPlanVendorId: jest.fn().mockResolvedValue('vendor-1'),
    getPlanPrice: jest.fn().mockResolvedValue({
      kind: 'RECURRING',
      unitPrice: { amountMinor: 500000n, currency: 'VND' },
      billingCycle: 'MONTHLY',
    }),
  };
  const pricing = {
    view: jest.fn().mockResolvedValue({ status: 'PRICED' }),
    costEstimate: jest.fn().mockResolvedValue({ label: 'NO_PROFILE', basis: 'NO_PROFILE' }),
    costView: jest.fn().mockResolvedValue(null),
    moneyView: jest.fn((m: { amountMinor: bigint; currency: string }) =>
      Promise.resolve({ amount: m.amountMinor.toString(), currency: m.currency }),
    ),
  };
  const requestParties = { blockOf: jest.fn().mockResolvedValue(null) };
  const limits = {
    settings: jest.fn().mockResolvedValue({ weeklyLimit: 10 }),
    judgeOne: jest.fn().mockResolvedValue({
      sentThisWeek: 0,
      resetsOn: '2026-12-07',
      refusal: null,
      openRequestId: null,
    }),
  };
  const runner = { run: (fn: (client: DbTx) => unknown) => fn(tx) };

  const service = new RequestPreviewService(
    runner as never,
    assessment as never,
    organizationReads as never,
    catalog as never,
    pricing as never,
    requestParties as never,
    limits as never,
    planSwitch as never,
  );

  return { service, assessment, planSwitch, limits, catalog };
}

describe('RequestPreviewService — plan-switch (T3b)', () => {
  it('returns otherPlansHeld with paidThroughOn, refusal HOLDS_OTHER_PLAN, and canSubmit false when not declared', async () => {
    const f = buildPreviewSut();
    f.planSwitch.otherPlanFacts.mockResolvedValue({
      facts: {
        targetType: 'K2',
        held: [
          {
            assignmentId: 'asg-plus',
            planId: 'plan-plus',
            planName: 'ChatGPT Plus',
            provisioningType: 'K1',
            revocationUnderWay: false,
            renewalOpenRequestId: null,
            beingSwitchedByRequestId: null,
          },
        ],
        openOtherPlanRequest: null,
      },
      invalidSource: null,
      heldSeats: [
        {
          id: 'asg-plus',
          planId: 'plan-plus',
          billingAnchorOn: '2026-11-15',
          personalCommitmentMonths: 1,
        },
      ],
    });

    const preview = await f.service.preview(actor, { planId: 'plan-team', termMonths: 3 });

    expect(preview.otherPlansHeld).toHaveLength(1);
    expect(preview.otherPlansHeld[0]).toMatchObject({
      assignmentId: 'asg-plus',
      planId: 'plan-plus',
      planName: 'ChatGPT Plus',
      provisioningType: 'K1',
      paidThroughOn: '2026-12-14',
      revocationUnderWay: false,
    });
    expect(preview.limits.refusal).toBe('HOLDS_OTHER_PLAN');
    expect(preview.canSubmit).toBe(false);
  });

  it('allows canSubmit true and refusal null when switchFromAssignmentId is provided (including revocationUnderWay)', async () => {
    const f = buildPreviewSut();
    f.planSwitch.otherPlanFacts.mockResolvedValue({
      facts: {
        targetType: 'K2',
        held: [
          {
            assignmentId: 'asg-plus',
            planId: 'plan-plus',
            planName: 'ChatGPT Plus',
            provisioningType: 'K1',
            revocationUnderWay: true,
            renewalOpenRequestId: null,
            beingSwitchedByRequestId: null,
          },
        ],
        openOtherPlanRequest: null,
      },
      invalidSource: null,
      heldSeats: [{ id: 'asg-plus', planId: 'plan-plus', billingAnchorOn: null, personalCommitmentMonths: null }],
    });

    const preview = await f.service.preview(actor, {
      planId: 'plan-team',
      termMonths: 3,
      switchFromAssignmentId: 'asg-plus',
    });

    expect(preview.otherPlansHeld[0]?.revocationUnderWay).toBe(true);
    expect(preview.limits.refusal).toBeNull();
    expect(preview.canSubmit).toBe(true);
  });

  it('returns OTHER_PLAN_REQUEST_OPEN and openRequestId when an open request for another plan exists', async () => {
    const f = buildPreviewSut();
    f.planSwitch.otherPlanFacts.mockResolvedValue({
      facts: {
        targetType: 'K2',
        held: [],
        openOtherPlanRequest: { requestId: 'req-other-1', planId: 'plan-plus' },
      },
      invalidSource: null,
      heldSeats: [],
    });

    const preview = await f.service.preview(actor, { planId: 'plan-team', termMonths: 3 });

    expect(preview.limits.refusal).toBe('OTHER_PLAN_REQUEST_OPEN');
    expect(preview.limits.openRequestId).toBe('req-other-1');
    expect(preview.canSubmit).toBe(false);
  });
});
