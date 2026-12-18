import {
  PEOPLE,
  REQUEST_ID,
  SELF_REQUEST_PEOPLE,
  delegatedFacts,
  event,
  facts,
} from '../../../../../test/support/request-status-facts';
import { plan } from './request-status-rules.policy';

const told = (planned: ReturnType<typeof plan>) =>
  planned.map((notice) => `${notice.recipientEmployeeId}:${notice.code}`);

describe('what the inbox tells the holder of a step that was opened again', () => {
  describe('the request was sent again after it was returned (B1)', () => {
    const OTHER_HEAD = 'a0000000-0000-4000-8000-0000000000a1';

    it('gives each need step that was opened again to the person who holds it, once for a person who holds two', () => {
      const planned = plan(
        event(
          'ACCESS_REQUEST.RESUBMITTED',
          {
            reopenedStepIds: 'step-1,step-2,step-3',
            assigneeEmployeeIds: `${PEOPLE.head},${OTHER_HEAD},${PEOPLE.head}`,
          },
          { actorEmployeeId: PEOPLE.requester },
        ),
        facts(),
      );

      expect(told(planned)).toEqual([`${PEOPLE.head}:STEP_ASSIGNED`, `${OTHER_HEAD}:STEP_ASSIGNED`]);
      expect(planned[0].params).toEqual({
        requestId: REQUEST_ID,
        stepKind: 'NEED',
        cause: 'RESUBMITTED',
        ...SELF_REQUEST_PEOPLE,
      });
    });

    it('does not tell the person who sent it again, even when they hold the step, and tells nobody of a step nobody holds', () => {
      const own = plan(
        event('ACCESS_REQUEST.RESUBMITTED', { assigneeEmployeeIds: PEOPLE.head }, { actorEmployeeId: PEOPLE.head }),
        facts({ request: delegatedFacts() }),
      );
      const nobody = plan(
        event('ACCESS_REQUEST.RESUBMITTED', { reopenedStepIds: 'step-1' }, { actorEmployeeId: PEOPLE.requester }),
        facts(),
      );

      expect(own).toEqual([]);
      expect(nobody).toEqual([]);
    });
  });
});
