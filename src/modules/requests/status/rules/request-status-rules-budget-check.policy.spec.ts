import {
  PEOPLE,
  REQUEST_ID,
  SELF_REQUEST_PEOPLE,
  event,
  facts,
} from '../../../../../test/support/request-status-facts';
import { PROJECTED_ACTIONS, plan } from './request-status-rules.policy';

const told = (planned: ReturnType<typeof plan>) =>
  planned.map((notice) => `${notice.recipientEmployeeId}:${notice.code}`);
const holders = {
  departmentHeadEmployeeId: PEOPLE.head,
  itAdminEmployeeId: PEOPLE.itAdmin,
  financeEmployeeId: PEOPLE.finance,
};

describe('what the check of the budget tells in the inbox (BR-MF1-06g, BR-MF1-06i, BR-MF1-07c)', () => {
  describe('BR-MF1-06h: the request uses the reserve and waits for the head', () => {
    it('tells the head to confirm it, and nobody else, and no figure', () => {
      const planned = plan(
        event(
          'ACCESS_REQUEST.BUDGET_CHECKED',
          { outcome: 'USES_RESERVE', overBaseBy: '5' },
          { actorEmployeeId: PEOPLE.other },
        ),
        facts(holders),
      );

      expect(told(planned)).toEqual([`${PEOPLE.head}:REQUEST_RESERVE_CONFIRMATION_NEEDED`]);
      expect(planned[0].params).toEqual({ requestId: REQUEST_ID });
    });

    it('does not tell the head who sent the batch, though they caused the event', () => {
      const planned = plan(
        event('ACCESS_REQUEST.BUDGET_CHECKED', { outcome: 'USES_RESERVE' }, { actorEmployeeId: PEOPLE.head }),
        facts(holders),
      );

      expect(planned).toEqual([]);
    });
  });

  describe('BR-MF1-02 / review G23-02, G23-09: the request uses the reserve but went on to the approver', () => {
    it('tells nobody to confirm: a one-step request, or one the head has just confirmed', () => {
      const planned = plan(
        event(
          'ACCESS_REQUEST.BUDGET_CHECKED',
          { outcome: 'USES_RESERVE', opened: 'SPEND_APPROVAL' },
          { actorEmployeeId: PEOPLE.other },
        ),
        facts(holders),
      );

      expect(planned).toEqual([]);
    });

    it('BR-MF1-02: a one-step request that opens its spend step tells the spending approver who holds it, whatever the outcome', () => {
      for (const outcome of ['WITHIN_BASE', 'USES_RESERVE']) {
        const planned = plan(
          event(
            'ACCESS_REQUEST.BUDGET_CHECKED',
            { outcome, routingMode: 'ONE_STEP', opened: 'SPEND_APPROVAL', spendAssigneeEmployeeId: PEOPLE.approver },
            { actorEmployeeId: PEOPLE.requester },
          ),
          facts(holders),
        );

        expect(told(planned)).toEqual([`${PEOPLE.approver}:STEP_ASSIGNED`]);
        expect(planned[0].params).toEqual({
          requestId: REQUEST_ID,
          stepKind: 'SPEND_APPROVAL',
          cause: 'SUBMITTED',
          ...SELF_REQUEST_PEOPLE,
        });
      }
    });

    it('BR-MF1-02: a one-step request whose spend step waits for an approver tells nobody it is theirs', () => {
      const planned = plan(
        event('ACCESS_REQUEST.BUDGET_CHECKED', {
          outcome: 'WITHIN_BASE',
          routingMode: 'ONE_STEP',
          opened: 'SPEND_APPROVAL',
          spendAssigneeEmployeeId: null,
        }),
        facts(holders),
      );

      expect(planned).toEqual([]);
    });
  });

  describe('BR-MF1-06i: the request is blocked', () => {
    it('tells the one who asked and the head, with the reasons as codes and not Finance, who has no step', () => {
      const planned = plan(
        event('ACCESS_REQUEST.BUDGET_CHECKED', { outcome: 'BLOCKED', blockReasons: 'NO_APPROVED_BUDGET,OVER_RESERVE' }),
        facts(holders),
      );

      expect(told(planned)).toEqual([
        `${PEOPLE.requester}:REQUEST_BUDGET_BLOCKED`,
        `${PEOPLE.head}:REQUEST_BUDGET_BLOCKED`,
      ]);
      expect(planned.map((notice) => notice.params)).toEqual([
        { requestId: REQUEST_ID, reasons: 'NO_APPROVED_BUDGET,OVER_RESERVE' },
        { requestId: REQUEST_ID, reasons: 'NO_APPROVED_BUDGET,OVER_RESERVE' },
      ]);
    });

    it('BR-MF1-06i(iv): tells the IT Admin in charge too when the price is no longer valid', () => {
      const planned = plan(
        event('ACCESS_REQUEST.BUDGET_CHECKED', { outcome: 'BLOCKED', blockReasons: 'PRICE_EXPIRED' }),
        facts(holders),
      );

      expect(told(planned)).toEqual([
        `${PEOPLE.requester}:REQUEST_BUDGET_BLOCKED`,
        `${PEOPLE.head}:REQUEST_BUDGET_BLOCKED`,
        `${PEOPLE.itAdmin}:REQUEST_BUDGET_BLOCKED`,
      ]);
    });

    it('leaves out a role nobody can act in rather than telling somebody else', () => {
      const planned = plan(
        event('ACCESS_REQUEST.BUDGET_CHECKED', { outcome: 'BLOCKED', blockReasons: 'PRICE_EXPIRED' }),
        facts({ departmentHeadEmployeeId: null, itAdminEmployeeId: null }),
      );

      expect(told(planned)).toEqual([`${PEOPLE.requester}:REQUEST_BUDGET_BLOCKED`]);
    });
  });

  it('tells nobody when the request is within the base: the spend step is its notice', () => {
    expect(plan(event('ACCESS_REQUEST.BUDGET_CHECKED', { outcome: 'WITHIN_BASE' }), facts(holders))).toEqual([]);
  });

  describe('BR-MF1-07c, US-06-16 AC-6: the check at the decision sent the request back to the head', () => {
    it('tells the one who asked and the head, with the reasons, and not Finance', () => {
      const planned = plan(
        event(
          'ACCESS_REQUEST.SPEND_RETURNED_AT_DECISION',
          { blockReasons: 'RESERVE_UNCONFIRMED', stepId: 's-1' },
          { actorEmployeeId: PEOPLE.approver },
        ),
        facts(holders),
      );

      expect(told(planned)).toEqual([
        `${PEOPLE.requester}:REQUEST_RETURNED_AT_DECISION`,
        `${PEOPLE.head}:REQUEST_RETURNED_AT_DECISION`,
      ]);
      expect(planned[0].params).toEqual({ requestId: REQUEST_ID, reasons: 'RESERVE_UNCONFIRMED' });
    });
  });

  it('projects the two events and none of the retired ones (the review of Finance, the wait for a budget, the version that ended)', () => {
    expect(PROJECTED_ACTIONS).toEqual(
      expect.arrayContaining(['ACCESS_REQUEST.BUDGET_CHECKED', 'ACCESS_REQUEST.SPEND_RETURNED_AT_DECISION']),
    );
    expect(PROJECTED_ACTIONS).not.toContain('ACCESS_REQUEST.FINANCE_REVIEW_COMPLETED');
    expect(PROJECTED_ACTIONS).not.toContain('ACCESS_REQUEST.BUDGET_REFUSED_REVIEW_OPENED');
    expect(PROJECTED_ACTIONS).not.toContain('ACCESS_REQUEST.BUDGET_VERSION_ENDED');
  });
});

describe('BR-MF1-02: one-step result notifications', () => {
  it('does not ask a head to confirm the reserve on a one-step request', () =>
    expect(
      plan(
        event('ACCESS_REQUEST.BUDGET_CHECKED', { outcome: 'USES_RESERVE', routingMode: 'ONE_STEP' }),
        facts(holders),
      ),
    ).toEqual([]));
  it('tells the requester even when their own submission was blocked', () => {
    const notices = plan(
      event(
        'ACCESS_REQUEST.BUDGET_CHECKED',
        { outcome: 'BLOCKED', routingMode: 'ONE_STEP', blockReasons: 'OVER_RESERVE' },
        { actorEmployeeId: PEOPLE.requester },
      ),
      facts(holders),
    );
    expect(told(notices)).toContain(`${PEOPLE.requester}:REQUEST_BUDGET_BLOCKED`);
    expect(told(notices).some((value) => value.startsWith(PEOPLE.finance))).toBe(false);
  });
  it.each(['PRICE_MISSING'])('Q-31: tells IT and requester for %s, without a budget amount', (reason) => {
    const notices = plan(
      event('ACCESS_REQUEST.ONE_STEP_PRICE_MISSING', { reason }, { actorEmployeeId: PEOPLE.requester }),
      facts(holders),
    );
    expect(told(notices)).toEqual([
      `${PEOPLE.requester}:REQUEST_BUDGET_BLOCKED`,
      `${PEOPLE.itAdmin}:REQUEST_BUDGET_BLOCKED`,
    ]);
    expect(notices[0].params).toEqual({ requestId: REQUEST_ID, reasons: reason });
  });
  it('keeps the no-need-approver flag audit-only', () =>
    expect(plan(event('ACCESS_REQUEST.NO_NEED_APPROVER'), facts(holders))).toEqual([]));
});

describe('FX-T3b (B2): the spending approver is told when a request they must decide is sent after a batch', () => {
  const spend = { stepKind: 'SPEND_APPROVAL' };

  it('a confirmation of the reserve alone (via CONFIRMATION) tells the approver who holds the step: SPEND_SENT', () => {
    const planned = plan(
      event(
        'ACCESS_REQUEST.RESERVE_CONFIRMED',
        { via: 'CONFIRMATION', spendAssigneeEmployeeId: PEOPLE.approver },
        { actorEmployeeId: PEOPLE.head },
      ),
      facts(holders),
    );

    expect(told(planned)).toEqual([`${PEOPLE.approver}:STEP_ASSIGNED`]);
    expect(planned[0].params).toEqual({
      requestId: REQUEST_ID,
      ...spend,
      cause: 'SPEND_SENT',
      ...SELF_REQUEST_PEOPLE,
    });
  });

  it('a confirmation given in the act of sending a batch (via BATCH) tells nobody: the batch has its own notice', () => {
    const planned = plan(
      event(
        'ACCESS_REQUEST.RESERVE_CONFIRMED',
        { via: 'BATCH', spendAssigneeEmployeeId: PEOPLE.approver },
        { actorEmployeeId: PEOPLE.head },
      ),
      facts(holders),
    );

    expect(planned).toEqual([]);
  });

  it('a confirmation whose step waits for an approver (no holder) tells nobody', () => {
    const planned = plan(
      event('ACCESS_REQUEST.RESERVE_CONFIRMED', { via: 'CONFIRMATION', spendAssigneeEmployeeId: null }),
      facts(holders),
    );

    expect(planned).toEqual([]);
  });

  it('a confirmation of an approver who is the requester tells nobody (the requester is never told their own step)', () => {
    const planned = plan(
      event('ACCESS_REQUEST.RESERVE_CONFIRMED', { via: 'CONFIRMATION', spendAssigneeEmployeeId: PEOPLE.requester }),
      facts(holders),
    );

    expect(planned).toEqual([]);
  });

  it('the head confirms and the check made again finds the request within the base: SPEND_SENT, as a one-step request has SUBMITTED', () => {
    const planned = plan(
      event(
        'ACCESS_REQUEST.BUDGET_CHECKED',
        {
          outcome: 'WITHIN_BASE',
          routingMode: 'VIA_HEAD',
          trigger: 'RESERVE_CONFIRMATION',
          opened: 'SPEND_APPROVAL',
          spendAssigneeEmployeeId: PEOPLE.approver,
        },
        { actorEmployeeId: PEOPLE.head },
      ),
      facts(holders),
    );

    expect(told(planned)).toEqual([`${PEOPLE.approver}:STEP_ASSIGNED`]);
    expect(planned[0].params).toEqual({
      requestId: REQUEST_ID,
      ...spend,
      cause: 'SPEND_SENT',
      ...SELF_REQUEST_PEOPLE,
    });
  });

  it('a batch (trigger SUBMISSION) that opens the step through a head tells nothing about this request: the batch has one notice', () => {
    const planned = plan(
      event(
        'ACCESS_REQUEST.BUDGET_CHECKED',
        {
          outcome: 'WITHIN_BASE',
          routingMode: 'VIA_HEAD',
          trigger: 'SUBMISSION',
          opened: 'SPEND_APPROVAL',
          spendAssigneeEmployeeId: PEOPLE.approver,
        },
        { actorEmployeeId: PEOPLE.head },
      ),
      facts(holders),
    );

    expect(planned).toEqual([]);
  });
});

describe('FX-T3b (B3): an item of a batch that cannot be checked', () => {
  it('tells the requester and the IT Admin in charge that the price is missing, and not the head who sent the batch', () => {
    const planned = plan(
      event(
        'ACCESS_REQUEST.SPEND_NOT_CHECKABLE',
        { reason: 'PRICE_MISSING', routingMode: 'VIA_HEAD' },
        { actorEmployeeId: PEOPLE.head },
      ),
      facts(holders),
    );

    expect(told(planned)).toEqual([
      `${PEOPLE.requester}:REQUEST_BUDGET_BLOCKED`,
      `${PEOPLE.itAdmin}:REQUEST_BUDGET_BLOCKED`,
    ]);
    expect(planned[0].params).toEqual({ requestId: REQUEST_ID, reasons: 'PRICE_MISSING' });
  });

  it('is an action the projection reads', () => {
    expect(PROJECTED_ACTIONS).toEqual(
      expect.arrayContaining(['ACCESS_REQUEST.SPEND_NOT_CHECKABLE', 'ACCESS_REQUEST.RESERVE_CONFIRMED']),
    );
  });
});
