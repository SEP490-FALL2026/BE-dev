import {
  DEPARTMENT_ID,
  PEOPLE,
  REQUEST_ID,
  SELF_REQUEST_PEOPLE,
  event,
  facts,
  requestFacts,
} from '../../../../../test/support/request-status-facts';
import { plan } from './request-status-rules.policy';
import { GROUP_RULES } from './status-rules-group.policy';
import { WITHDRAWAL_RULES } from './status-rules-withdrawal.policy';

const TASK_ID = 'f0000000-0000-4000-8000-000000000009';

describe('WITHDRAWAL_AWAITING_IT_CLOSE & GRANT_TASK_CANCELLED people + F3 Super Admin fallback (notify-clarity T6)', () => {
  it('declares SUPER_ADMIN in needs for all three withdrawal/cancellation rules (D-12)', () => {
    expect(WITHDRAWAL_RULES['ACCESS_REQUEST.WITHDRAWAL_REQUESTED'].needs).toContain('SUPER_ADMIN');
    expect(GROUP_RULES['ACCESS_REQUEST.LINE_WITHDRAWAL_REQUESTED'].needs).toContain('SUPER_ADMIN');
    expect(WITHDRAWAL_RULES['PROVISIONING_TASK.CANCELLED'].needs).toContain('SUPER_ADMIN');
  });

  it.each([
    [
      'WITHDRAWAL_REQUESTED',
      event('ACCESS_REQUEST.WITHDRAWAL_REQUESTED', { taskId: TASK_ID }, { actorEmployeeId: PEOPLE.requester }),
      'WITHDRAWAL_AWAITING_IT_CLOSE',
    ],
    [
      'LINE_WITHDRAWAL_REQUESTED',
      event(
        'ACCESS_REQUEST.LINE_WITHDRAWAL_REQUESTED',
        { taskId: TASK_ID, beneficiaryEmployeeId: PEOPLE.requester },
        { actorEmployeeId: PEOPLE.head },
      ),
      'WITHDRAWAL_AWAITING_IT_CLOSE',
    ],
    [
      'PROVISIONING_TASK.CANCELLED',
      event(
        'PROVISIONING_TASK.CANCELLED',
        { status: 'CANCELLED', beneficiaryEmployeeId: PEOPLE.requester },
        { resourceType: 'ProvisioningTask', resourceId: TASK_ID, actorEmployeeId: PEOPLE.requester },
      ),
      'GRANT_TASK_CANCELLED',
    ],
  ])(
    '%s tells IT_ADMIN when usable, falls back to SUPER_ADMIN when null, and tells nobody when both null',
    (_l, ev, code) => {
      const toIt = plan(ev, facts({ itAdminEmployeeId: PEOPLE.itAdmin, superAdminEmployeeId: PEOPLE.superAdmin })).find(
        (n) => n.code === code,
      );
      expect(toIt?.recipientEmployeeId).toBe(PEOPLE.itAdmin);
      expect(toIt?.params).toEqual({
        requestId: REQUEST_ID,
        taskId: TASK_ID,
        ...SELF_REQUEST_PEOPLE,
        audience: 'IT_ADMIN',
      });

      const toSa = plan(ev, facts({ itAdminEmployeeId: null, superAdminEmployeeId: PEOPLE.superAdmin })).find(
        (n) => n.code === code,
      );
      expect(toSa?.recipientEmployeeId).toBe(PEOPLE.superAdmin);
      expect(toSa?.params).toEqual({
        requestId: REQUEST_ID,
        taskId: TASK_ID,
        ...SELF_REQUEST_PEOPLE,
        audience: 'SUPER_ADMIN',
      });

      const none = plan(ev, facts({ itAdminEmployeeId: null, superAdminEmployeeId: null })).filter(
        (n) => n.code === code,
      );
      expect(none).toEqual([]);
    },
  );

  it('names the specific beneficiary of a cancelled grant task in a 3-person group request (I-1)', () => {
    const group = requestFacts({
      type: 'GROUP_GRANT',
      requesterEmployeeId: PEOPLE.head,
      beneficiaryEmployeeIds: [PEOPLE.beneficiary, PEOPLE.holder, PEOPLE.other],
    });
    const planned = plan(
      event(
        'PROVISIONING_TASK.CANCELLED',
        { status: 'CANCELLED', beneficiaryEmployeeId: PEOPLE.holder },
        { resourceType: 'ProvisioningTask', resourceId: TASK_ID, actorEmployeeId: PEOPLE.head },
      ),
      facts({ request: group, itAdminEmployeeId: PEOPLE.itAdmin }),
    );

    expect(planned).toHaveLength(1);
    expect(planned[0].params).toEqual({
      requestId: REQUEST_ID,
      taskId: TASK_ID,
      requesterEmployeeId: PEOPLE.head,
      beneficiaryEmployeeId: PEOPLE.holder,
      moreBeneficiaries: 0,
      departmentId: DEPARTMENT_ID,
      audience: 'IT_ADMIN',
    });
  });
});
