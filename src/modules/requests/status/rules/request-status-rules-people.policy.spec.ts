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
