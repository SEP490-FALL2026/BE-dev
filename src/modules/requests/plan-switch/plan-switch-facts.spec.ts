import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { toAccessRequestApiException } from '../access-request/access-request.http-errors';
import {
  AccessRequestHoldsOtherPlanError,
  AccessRequestOtherPlanRequestOpenError,
  AccessRequestSwitchSourceBusyError,
  AccessRequestSwitchSourceInvalidError,
} from '../access-request/access-request.errors';
import { PlanSwitchFactsService } from './plan-switch-facts.service';

const tx = {} as DbTx;

function buildFactsSut() {
  const catalog = {
    findPlanSeatTargets: jest.fn().mockResolvedValue([
      {
        planId: 'plan-team',
        applicationId: 'app-chatgpt',
        provisioningType: 'K2',
        planName: 'ChatGPT Team',
      },
    ]),
    getPlansOfApplication: jest.fn().mockResolvedValue([
      { id: 'plan-team', name: 'ChatGPT Team', provisioningType: 'K2' },
      { id: 'plan-plus', name: 'ChatGPT Plus', provisioningType: 'K1' },
      { id: 'plan-k4', name: 'ChatGPT Desktop Key', provisioningType: 'K4' },
    ]),
  };
  const licensing = {
    getSeatsHeldInPlans: jest.fn().mockResolvedValue({ items: [], total: 0 }),
    listRightChainsOf: jest.fn().mockResolvedValue([]),
    listLiveRevocationAssignmentIds: jest.fn().mockResolvedValue(new Set<string>()),
    hasPendingGrantTask: jest.fn().mockResolvedValue(false),
    findAssignmentsByIds: jest.fn().mockResolvedValue([]),
  };
  const identity = {
    getSpendingApproverEmployeeId: jest.fn().mockResolvedValue(null),
    findUsableSuperAdminEmployeeId: jest.fn().mockResolvedValue(null),
  };
  const limitsRepo = {
    openNewRequestsOf: jest.fn().mockResolvedValue(new Map()),
    openSwitchRequestsOf: jest.fn().mockResolvedValue(new Map()),
  };
  const renewalsRepo = {
    pendingOf: jest.fn().mockResolvedValue(new Map()),
  };

  const service = new PlanSwitchFactsService(
    { businessToday: jest.fn().mockResolvedValue('2026-12-03') } as never,
    catalog as never,
    licensing as never,
    identity as never,
    limitsRepo as never,
    renewalsRepo as never,
  );

  return { service, catalog, licensing, identity, limitsRepo, renewalsRepo };
}

describe('RequestFactsService.otherPlanFacts', () => {
  it('returns held K1/K2 seats of other plans in the same application, excluding machine accounts', async () => {
    const f = buildFactsSut();
    f.licensing.getSeatsHeldInPlans.mockResolvedValue({
      items: [
        {
          id: 'asg-plus',
          planId: 'plan-plus',
          employeeId: 'emp-1',
          kind: 'PERSONAL',
          isMachineAccount: false,
          validUntil: null,
          failedAt: null,
          cancelledAt: null,
        },
        {
          id: 'asg-machine',
          planId: 'plan-plus',
          employeeId: 'emp-1',
          kind: 'PERSONAL',
          isMachineAccount: true,
          validUntil: null,
          failedAt: null,
          cancelledAt: null,
        },
      ],
      total: 2,
    });
    f.licensing.listLiveRevocationAssignmentIds.mockResolvedValue(new Set(['asg-plus']));

    const result = await f.service.otherPlanFacts(tx, {
      employeeId: 'emp-1',
      planId: 'plan-team',
      today: '2026-12-03',
      switchFromAssignmentId: 'asg-plus',
    });

    expect(result.invalidSource).toBeNull();
    expect(result.facts.held).toEqual([
      {
        assignmentId: 'asg-plus',
        planId: 'plan-plus',
        planName: 'ChatGPT Plus',
        provisioningType: 'K1',
        revocationUnderWay: true,
        renewalOpenRequestId: null,
        beingSwitchedByRequestId: null,
      },
    ]);
  });

  it('excludes role rights (no request + SPENDING_APPROVER) from GH-4 held list and flags ROLE_RIGHT if named', async () => {
    const f = buildFactsSut();
    f.identity.getSpendingApproverEmployeeId.mockResolvedValue('emp-approver');
    f.licensing.getSeatsHeldInPlans.mockResolvedValue({
      items: [
        {
          id: 'asg-role',
          planId: 'plan-plus',
          employeeId: 'emp-approver',
          kind: 'PERSONAL',
          isMachineAccount: false,
          validUntil: null,
          failedAt: null,
          cancelledAt: null,
        },
      ],
      total: 1,
    });
    f.licensing.listRightChainsOf.mockResolvedValue([
      { assignmentId: 'asg-role', grantRequestId: null, chainAssignmentIds: ['asg-role'] },
    ]);

    const result = await f.service.otherPlanFacts(tx, {
      employeeId: 'emp-approver',
      planId: 'plan-team',
      today: '2026-12-03',
      switchFromAssignmentId: 'asg-role',
    });

    expect(result.facts.held).toEqual([]);
    expect(result.invalidSource).toBe('ROLE_RIGHT');
  });

  it('flags NOT_GRANTED when switch source has a pending GRANT task', async () => {
    const f = buildFactsSut();
    f.licensing.getSeatsHeldInPlans.mockResolvedValue({
      items: [
        {
          id: 'asg-plus',
          planId: 'plan-plus',
          employeeId: 'emp-1',
          kind: 'PERSONAL',
          isMachineAccount: false,
          validUntil: null,
          failedAt: null,
          cancelledAt: null,
        },
      ],
      total: 1,
    });
    f.licensing.hasPendingGrantTask.mockResolvedValue(true);

    const result = await f.service.otherPlanFacts(tx, {
      employeeId: 'emp-1',
      planId: 'plan-team',
      today: '2026-12-03',
      switchFromAssignmentId: 'asg-plus',
    });

    expect(result.invalidSource).toBe('NOT_GRANTED');
    expect(f.licensing.hasPendingGrantTask).toHaveBeenCalledWith(tx, 'asg-plus');
  });

  it('classifies invalid switch sources: NOT_HELD, NOT_SAME_APPLICATION, SAME_PLAN, TYPE_NOT_SWITCHABLE', async () => {
    const f = buildFactsSut();

    // 1. NOT_HELD (other employee)
    f.licensing.findAssignmentsByIds.mockResolvedValueOnce([
      {
        id: 'asg-other',
        employeeId: 'emp-2',
        planId: 'plan-plus',
        kind: 'PERSONAL',
        isMachineAccount: false,
        validUntil: null,
        failedAt: null,
        cancelledAt: null,
      },
    ]);
    expect(
      (
        await f.service.otherPlanFacts(tx, {
          employeeId: 'emp-1',
          planId: 'plan-team',
          today: '2026-12-03',
          switchFromAssignmentId: 'asg-other',
        })
      ).invalidSource,
    ).toBe('NOT_HELD');

    // 2. NOT_SAME_APPLICATION
    f.licensing.findAssignmentsByIds.mockResolvedValueOnce([
      {
        id: 'asg-slack',
        employeeId: 'emp-1',
        planId: 'plan-slack',
        kind: 'PERSONAL',
        isMachineAccount: false,
        validUntil: null,
        failedAt: null,
        cancelledAt: null,
      },
    ]);
    f.catalog.findPlanSeatTargets
      .mockResolvedValueOnce([{ planId: 'plan-team', applicationId: 'app-chatgpt', provisioningType: 'K2' }])
      .mockResolvedValueOnce([{ planId: 'plan-slack', applicationId: 'app-slack', provisioningType: 'K2' }]);
    expect(
      (
        await f.service.otherPlanFacts(tx, {
          employeeId: 'emp-1',
          planId: 'plan-team',
          today: '2026-12-03',
          switchFromAssignmentId: 'asg-slack',
        })
      ).invalidSource,
    ).toBe('NOT_SAME_APPLICATION');

    // 3. SAME_PLAN
    f.licensing.findAssignmentsByIds.mockResolvedValueOnce([
      {
        id: 'asg-same',
        employeeId: 'emp-1',
        planId: 'plan-team',
        kind: 'PERSONAL',
        isMachineAccount: false,
        validUntil: null,
        failedAt: null,
        cancelledAt: null,
      },
    ]);
    f.catalog.findPlanSeatTargets
      .mockResolvedValueOnce([{ planId: 'plan-team', applicationId: 'app-chatgpt', provisioningType: 'K2' }])
      .mockResolvedValueOnce([{ planId: 'plan-team', applicationId: 'app-chatgpt', provisioningType: 'K2' }]);
    expect(
      (
        await f.service.otherPlanFacts(tx, {
          employeeId: 'emp-1',
          planId: 'plan-team',
          today: '2026-12-03',
          switchFromAssignmentId: 'asg-same',
        })
      ).invalidSource,
    ).toBe('SAME_PLAN');

    // 4. TYPE_NOT_SWITCHABLE (K4 source)
    f.licensing.findAssignmentsByIds.mockResolvedValueOnce([
      {
        id: 'asg-k4',
        employeeId: 'emp-1',
        planId: 'plan-k4',
        kind: 'PERSONAL',
        isMachineAccount: false,
        validUntil: null,
        failedAt: null,
        cancelledAt: null,
      },
    ]);
    f.catalog.findPlanSeatTargets
      .mockResolvedValueOnce([{ planId: 'plan-team', applicationId: 'app-chatgpt', provisioningType: 'K2' }])
      .mockResolvedValueOnce([{ planId: 'plan-k4', applicationId: 'app-chatgpt', provisioningType: 'K4' }]);
    expect(
      (
        await f.service.otherPlanFacts(tx, {
          employeeId: 'emp-1',
          planId: 'plan-team',
          today: '2026-12-03',
          switchFromAssignmentId: 'asg-k4',
        })
      ).invalidSource,
    ).toBe('TYPE_NOT_SWITCHABLE');
  });

  it('re-checks GH-4 on resubmission and rejects with NOT_HELD if switch source ended', async () => {
    const f = buildFactsSut();
    await expect(
      f.service.assertResubmissionGh4(
        tx,
        {
          id: 'req-1',
          type: 'GRANT',
          planId: 'plan-team',
          requesterEmployeeId: 'emp-1',
          beneficiaryEmployeeIds: ['emp-1'],
          switchFromAssignmentId: 'asg-plus-ended',
        } as never,
        new Date('2026-12-03T08:00:00Z'),
      ),
    ).rejects.toMatchObject({
      name: 'AccessRequestSwitchSourceInvalidError',
      reason: 'NOT_HELD',
    });
  });
});

describe('GH-4 HTTP error mappings', () => {
  it('maps all 4 GH-4 errors to exact status, code, and details', () => {
    const e1 = toAccessRequestApiException(
      new AccessRequestHoldsOtherPlanError([{ assignmentId: 'a1', planId: 'p1', planName: 'Plus' }]),
    ) as { getStatus: () => number; getResponse: () => unknown };
    expect(e1.getStatus()).toBe(409);
    expect(e1.getResponse()).toMatchObject({
      code: 'ACCESS_REQUEST.HOLDS_OTHER_PLAN',
      details: { held: [{ assignmentId: 'a1', planId: 'p1', planName: 'Plus' }] },
    });

    const e2 = toAccessRequestApiException(new AccessRequestOtherPlanRequestOpenError('r1', 'p1')) as {
      getStatus: () => number;
      getResponse: () => unknown;
    };
    expect(e2.getStatus()).toBe(409);
    expect(e2.getResponse()).toMatchObject({
      code: 'ACCESS_REQUEST.OTHER_PLAN_REQUEST_OPEN',
      details: { requestId: 'r1', planId: 'p1' },
    });

    const e3 = toAccessRequestApiException(new AccessRequestSwitchSourceInvalidError('ROLE_RIGHT')) as {
      getStatus: () => number;
      getResponse: () => unknown;
    };
    expect(e3.getStatus()).toBe(422);
    expect(e3.getResponse()).toMatchObject({
      code: 'ACCESS_REQUEST.SWITCH_SOURCE_INVALID',
      details: { reason: 'ROLE_RIGHT' },
    });

    const e4 = toAccessRequestApiException(new AccessRequestSwitchSourceBusyError('RENEWAL_OPEN', 'r-ren-1')) as {
      getStatus: () => number;
      getResponse: () => unknown;
    };
    expect(e4.getStatus()).toBe(409);
    expect(e4.getResponse()).toMatchObject({
      code: 'ACCESS_REQUEST.SWITCH_SOURCE_BUSY',
      details: { reason: 'RENEWAL_OPEN', requestId: 'r-ren-1' },
    });
  });
});
