import {
  DEPARTMENT_ID,
  PEOPLE,
  REQUEST_ID,
  SELF_REQUEST_PEOPLE,
  event,
  facts,
  requestFacts,
} from '../../../../../test/support/request-status-facts';
import type { PlannedNotification } from '../request-status.types';
import { plan } from './request-status-rules.policy';
import { requestPeopleParams } from './status-rule.policy';

const told = (planned: readonly PlannedNotification[]): string[] =>
  planned.map((item) => `${item.recipientEmployeeId}:${item.code}`);

describe('requestPeopleParams and REQUEST_READY_FOR_GRANT (notify-clarity T4)', () => {
  it('builds self, group, and single-line people params without extra reads', () => {
    expect(requestPeopleParams(event('ACCESS_REQUEST.SPEND_APPROVED'), requestFacts())).toEqual(SELF_REQUEST_PEOPLE);

    const group = requestFacts({
      type: 'GROUP_GRANT',
      requesterEmployeeId: PEOPLE.head,
      beneficiaryEmployeeIds: [PEOPLE.beneficiary, PEOPLE.holder, PEOPLE.other],
    });
    expect(requestPeopleParams(event('ACCESS_REQUEST.SPEND_APPROVED'), group)).toEqual({
      requesterEmployeeId: PEOPLE.head,
      beneficiaryEmployeeId: PEOPLE.beneficiary,
      moreBeneficiaries: 2,
      departmentId: DEPARTMENT_ID,
    });
    expect(
      requestPeopleParams(event('ACCESS_REQUEST.LINE_CANCELLED', { beneficiaryEmployeeId: PEOPLE.holder }), group),
    ).toEqual({
      requesterEmployeeId: PEOPLE.head,
      beneficiaryEmployeeId: PEOPLE.holder,
      moreBeneficiaries: 0,
      departmentId: DEPARTMENT_ID,
    });
  });

  it('tells the IT Admin who grants that the request is ready, once for the whole request, and keeps the notice of the requester', () => {
    const planned = plan(
      event('ACCESS_REQUEST.SPEND_APPROVED', {}, { actorEmployeeId: PEOPLE.approver }),
      facts({ grantItAdminEmployeeIds: [PEOPLE.itAdmin] }),
    );

    expect(told(planned)).toEqual([
      `${PEOPLE.requester}:REQUEST_SPEND_APPROVED`,
      `${PEOPLE.itAdmin}:REQUEST_READY_FOR_GRANT`,
    ]);
    expect(planned[1].params).toEqual({
      requestId: REQUEST_ID,
      beneficiaryCount: 1,
      ...SELF_REQUEST_PEOPLE,
      audience: 'IT_ADMIN',
    });
  });

  it('tells every usable IT Admin when the facts carry several (the department has none in charge)', () => {
    const planned = plan(
      event('ACCESS_REQUEST.SPEND_APPROVED', {}, { actorEmployeeId: PEOPLE.approver }),
      facts({ grantItAdminEmployeeIds: [PEOPLE.itAdmin, PEOPLE.finance] }),
    );

    expect(told(planned).filter((line) => line.endsWith('REQUEST_READY_FOR_GRANT'))).toEqual([
      `${PEOPLE.itAdmin}:REQUEST_READY_FOR_GRANT`,
      `${PEOPLE.finance}:REQUEST_READY_FOR_GRANT`,
    ]);
  });

  it('tells the IT Admin when the need step of an internal request with no spend step was approved', () => {
    const planned = plan(
      event('ACCESS_REQUEST.NEED_APPROVED', { requestState: 'AWAITING_EXECUTION' }, { actorEmployeeId: PEOPLE.head }),
      facts({ grantItAdminEmployeeIds: [PEOPLE.itAdmin] }),
    );

    expect(told(planned)).toEqual([
      `${PEOPLE.requester}:REQUEST_NEED_APPROVED`,
      `${PEOPLE.itAdmin}:REQUEST_READY_FOR_GRANT`,
    ]);
    expect(planned[1].params).toEqual({
      requestId: REQUEST_ID,
      beneficiaryCount: 1,
      ...SELF_REQUEST_PEOPLE,
      audience: 'IT_ADMIN',
    });
  });

  it('marks audience SUPER_ADMIN when no acting IT Admin can grant the request', () => {
    const planned = plan(
      event('ACCESS_REQUEST.SPEND_APPROVED', {}, { actorEmployeeId: PEOPLE.approver }),
      facts({ grantItAdminEmployeeIds: [PEOPLE.superAdmin], grantAudience: 'SUPER_ADMIN' }),
    );

    expect(told(planned)).toEqual([
      `${PEOPLE.requester}:REQUEST_SPEND_APPROVED`,
      `${PEOPLE.superAdmin}:REQUEST_READY_FOR_GRANT`,
    ]);
    expect(planned[1].params.audience).toBe('SUPER_ADMIN');
  });
});

describe('STEP_ASSIGNED (8 emitters) and STEP_CLOSED_BY_WITHDRAWAL (notify-clarity T5)', () => {
  const step = { resourceType: 'ACCESS_REQUEST_STEP', resourceId: 'b0000000-0000-4000-8000-000000000002' } as const;

  it.each([
    [
      'NEED_STEP_ROUTED',
      event('ACCESS_REQUEST.NEED_STEP_ROUTED', { outcome: 'ASSIGNED', assigneeEmployeeId: PEOPLE.head }),
      facts(),
      'NEED',
      'SUBMITTED',
    ],
    [
      'NEED_APPROVED -> IT_ASSESSMENT',
      event('ACCESS_REQUEST.NEED_APPROVED', { requestState: 'AWAITING_IT_ASSESSMENT' }),
      facts({ request: requestFacts({ branch: 'NEW_SOFTWARE' }), assessmentHolderEmployeeId: PEOPLE.itAdmin }),
      'IT_ASSESSMENT',
      'ASSESSMENT',
    ],
    [
      'ASSESSMENT_REQUESTED ONE_STEP',
      event('ACCESS_REQUEST.ASSESSMENT_REQUESTED', { routingMode: 'ONE_STEP', itAdminEmployeeId: PEOPLE.itAdmin }),
      facts({ request: requestFacts({ branch: 'NEW_SOFTWARE' }) }),
      'IT_ASSESSMENT',
      'SUBMITTED',
    ],
    [
      'RESUBMITTED',
      event('ACCESS_REQUEST.RESUBMITTED', { reopenedStepKind: 'NEED', assigneeEmployeeIds: PEOPLE.head }),
      facts(),
      'NEED',
      'RESUBMITTED',
    ],
    [
      'STEP_ASSIGNED_FROM_WAIT',
      event('ACCESS_REQUEST.STEP_ASSIGNED_FROM_WAIT', { stepKind: 'NEED', assigneeEmployeeId: PEOPLE.head }, step),
      facts(),
      'NEED',
      'WAIT_ENDED',
    ],
    [
      'STEP_REDETERMINED',
      event('ACCESS_REQUEST.STEP_REDETERMINED', { stepKind: 'NEED', assigneeEmployeeId: PEOPLE.approver }, step),
      facts(),
      'NEED',
      'REASSIGNED',
    ],
    [
      'BUDGET_CHECKED ONE_STEP',
      event('ACCESS_REQUEST.BUDGET_CHECKED', {
        routingMode: 'ONE_STEP',
        opened: 'SPEND_APPROVAL',
        spendAssigneeEmployeeId: PEOPLE.approver,
      }),
      facts(),
      'SPEND_APPROVAL',
      'SUBMITTED',
    ],
    [
      'RESERVE_CONFIRMED via CONFIRMATION',
      event('ACCESS_REQUEST.RESERVE_CONFIRMED', {
        via: 'CONFIRMATION',
        spendAssigneeEmployeeId: PEOPLE.approver,
      }),
      facts(),
      'SPEND_APPROVAL',
      'SPEND_SENT',
    ],
  ])('includes requestPeopleParams on STEP_ASSIGNED for %s', (_label, ev, f, stepKind, cause) => {
    const notice = plan(ev, f).find((item) => item.code === 'STEP_ASSIGNED');
    expect(notice?.params).toEqual({ requestId: REQUEST_ID, stepKind, cause, ...SELF_REQUEST_PEOPLE });
  });

  it('includes requesterEmployeeId on STEP_CLOSED_BY_WITHDRAWAL', () => {
    const planned = plan(
      event('ACCESS_REQUEST.WITHDRAWN', { withdrawnByEmployeeId: PEOPLE.requester }),
      facts({ closedStepHolders: [{ kind: 'NEED', employeeId: PEOPLE.head }] }),
    );
    const closed = planned.find((item) => item.code === 'STEP_CLOSED_BY_WITHDRAWAL');
    expect(closed?.params).toEqual({
      requestId: REQUEST_ID,
      stepKind: 'NEED',
      requesterEmployeeId: PEOPLE.requester,
    });
  });
});
