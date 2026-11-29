import { aiInvocationEvent } from './invocation-audit-event.mapper';

describe('AI invocation audit metadata', () => {
  it.each(['REQUESTED', 'COMPLETED', 'FAILED'] as const)(
    'records %s under the feature and keeps the content reference',
    (kind) => {
      expect(
        aiInvocationEvent(
          kind,
          { appUserId: 'actor', roles: ['MANAGER'], sessionId: 'session' },
          'organization',
          'invocation',
          'ACCESS_REQUEST_QUEUE_SUMMARY',
          { providerMode: 'SIMULATED' },
        ),
      ).toEqual({
        organizationId: 'organization',
        actorKind: 'USER',
        actorAppUserId: 'actor',
        actorRoles: ['MANAGER'],
        action: `AI_INVOCATION.${kind}`,
        resourceType: 'AiInvocation',
        resourceId: 'invocation',
        after: { feature: 'ACCESS_REQUEST_QUEUE_SUMMARY', contentRecordId: 'invocation', providerMode: 'SIMULATED' },
        correlationId: 'session',
      });
    },
  );
});
