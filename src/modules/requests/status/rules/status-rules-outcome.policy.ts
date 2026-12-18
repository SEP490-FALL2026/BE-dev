import type { NotificationIntent, StatusRule } from '../request-status.types';
import { goneNotice, outcomeRecipients, readyForGrant, requestOf, text } from './status-rule.policy';

/**
 * How a request ended, or a decision on it, told to the requester and to the people it is for (rows 3 to 8 and 16 of the table of
 * events). The reasons are those the person with the authority wrote on the request: everybody told here already reads them
 * there. Never an amount, a finding of the budget, an opinion of Finance, a reason to override, the evidence of the IT Admin, a
 * code or a message of an error, or the reason the IT Admin gave for closing a task.
 */
export const OUTCOME_RULES: Readonly<Record<string, StatusRule>> = {
  // 3: the head, or whoever held the need step, refused it.
  'ACCESS_REQUEST.NEED_REJECTED': {
    subject: 'ACCESS_REQUEST',
    needs: ['REQUEST', 'DECISION'],
    build: (event, facts): NotificationIntent[] => {
      const request = requestOf(facts);

      return [
        {
          recipients: outcomeRecipients(event, request),
          code: 'REQUEST_REJECTED',
          params: { requestId: request.id, by: 'NEED', reason: facts.decision?.reason ?? null, suggestedPlanId: null },
        },
      ];
    },
  },
  // The head, or whoever held the need step, sent it back to its sender with the reason of the checklist (`QĐ-111ap`, R-24): only the sender is told,
  // who adds what is missing and sends it again.
  'ACCESS_REQUEST.NEED_RETURNED': {
    subject: 'ACCESS_REQUEST',
    needs: ['REQUEST', 'DECISION'],
    build: (_event, facts): NotificationIntent[] => {
      const request = requestOf(facts);

      return [
        {
          recipients: [request.requesterEmployeeId],
          code: 'REQUEST_RETURNED',
          params: { requestId: request.id, by: 'NEED', reason: facts.decision?.reason ?? null },
        },
      ];
    },
  },
  // The spending approver sent it back with the reason of the checklist (`QĐ-111ap`, R-24): the sender is told and so is the head, who sends it on
  // again (a request of one step goes back to its sender).
  'ACCESS_REQUEST.SPEND_RETURNED': {
    subject: 'ACCESS_REQUEST',
    needs: ['REQUEST', 'DECISION', 'DEPARTMENT_HEAD'],
    build: (_event, facts): NotificationIntent[] => {
      const request = requestOf(facts);

      return [
        {
          recipients: [request.requesterEmployeeId, facts.departmentHeadEmployeeId],
          code: 'REQUEST_RETURNED',
          params: { requestId: request.id, by: 'SPEND', reason: facts.decision?.reason ?? null },
        },
      ];
    },
  },
  // 5: the spending approver approved the spend.
  'ACCESS_REQUEST.SPEND_APPROVED': {
    subject: 'ACCESS_REQUEST',
    needs: ['REQUEST', 'GRANT_IT_ADMINS'],
    build: (event, facts): NotificationIntent[] => {
      const request = requestOf(facts);

      return [
        {
          recipients: [request.requesterEmployeeId],
          code: 'REQUEST_SPEND_APPROVED',
          params: { requestId: request.id },
        },
        // The request now waits in the queue of grants: the IT Admin who carries it out is told once for the whole request.
        ...(request.type === 'RENEWAL' ? [] : [readyForGrant(event, request, facts)]),
      ];
    },
  },
  // 6: the spending approver refused the spend.
  'ACCESS_REQUEST.SPEND_REJECTED': {
    subject: 'ACCESS_REQUEST',
    needs: ['REQUEST', 'DECISION'],
    build: (event, facts): NotificationIntent[] => {
      const request = requestOf(facts);

      return [
        {
          recipients: outcomeRecipients(event, request),
          code: 'REQUEST_REJECTED',
          params: {
            requestId: request.id,
            by: 'SPEND',
            reason: facts.decision?.reason ?? null,
            suggestedPlanId: null,
          },
        },
      ];
    },
  },
  // 7: the IT Admin completed the grant.
  'ACCESS_REQUEST.GRANT_COMPLETED': {
    subject: 'ACCESS_REQUEST',
    needs: ['REQUEST'],
    build: (event, facts): NotificationIntent[] => {
      const request = requestOf(facts);

      return [
        {
          recipients: outcomeRecipients(event, request),
          code: 'REQUEST_GRANTED',
          params: { requestId: request.id, accessGuide: 'LOGIN_WITH_WORK_ACCOUNT', homepageUrl: null },
        },
      ];
    },
  },
  // 8: the IT Admin closed the grant as failed. It says nothing of why: the person is sent to the IT Admin.
  'ACCESS_REQUEST.GRANT_FAILED': {
    subject: 'ACCESS_REQUEST',
    needs: ['REQUEST'],
    build: (event, facts): NotificationIntent[] => {
      const request = requestOf(facts);

      return [
        {
          recipients: outcomeRecipients(event, request),
          code: 'REQUEST_FAILED',
          params: { requestId: request.id, contact: 'IT_ADMIN' },
        },
      ];
    },
  },
  // 16: the IT Admin closed the request because the person it was for left (the order is the business of G6). Never a
  // withdrawal and never a failure.
  // The system closed it because the person it was for left or was moved (`QĐ-110d`, `QĐ-110o`): the requester and Finance are told.
  'ACCESS_REQUEST.CANCELLED': {
    subject: 'ACCESS_REQUEST',
    needs: ['REQUEST', 'FINANCE'],
    build: (event, facts): NotificationIntent[] => {
      const gone = goneNotice(event, facts);
      if (gone !== null) return [gone];
      const request = requestOf(facts);
      const closedBy = text(event.after, 'cancelledByEmployeeId');

      return [
        {
          recipients: outcomeRecipients(event, request).filter((id) => id !== closedBy),
          code: 'REQUEST_CANCELLED',
          params: { requestId: request.id, reasonKind: text(event.after, 'reasonKind') },
        },
      ];
    },
  },
};
