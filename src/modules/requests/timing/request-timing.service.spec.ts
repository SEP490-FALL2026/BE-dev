import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditApi } from '../../audit/public/audit.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { RequestReadAccessService } from '../request-view/request-read-access.service';
import { timingSummaryQuerySchema } from './request-timing.dto';
import type { RequestTimingRepo } from './request-timing.repo';
import { RequestTimingService } from './request-timing.service';
import type { SummaryRequestSample } from './request-timing-summary.policy';

const ACTOR: AuthenticatedPrincipal = {
  subject: '00000000-0000-4000-8000-000000000001',
  appUserId: '00000000-0000-4000-8000-000000000001',
  sessionId: '00000000-0000-4000-8000-000000000003',
  employeeId: '00000000-0000-4000-8000-000000000002',
  roles: ['SUPER_ADMIN'],
  directRoles: ['SUPER_ADMIN'],
};

describe('RequestTimingService.summary & timingSummaryQuerySchema', () => {
  it('validates window dates <= 366 days and rejects 367 days (F) or reversed range', () => {
    expect(timingSummaryQuerySchema.parse({ from: '2026-01-01', to: '2027-01-02' })).toEqual({
      from: '2026-01-01',
      to: '2027-01-02',
    });
    expect(timingSummaryQuerySchema.safeParse({ from: '2026-01-01', to: '2027-01-03' }).success).toBe(false);
    expect(timingSummaryQuerySchema.safeParse({ from: '2026-10-10', to: '2026-10-09' }).success).toBe(false);
    expect(timingSummaryQuerySchema.safeParse({ from: '2026-02-30', to: '2026-03-01' }).success).toBe(false);
    expect(timingSummaryQuerySchema.safeParse({ from: '2026-10-01', to: '2026-10-05', extra: '1' }).success).toBe(
      false,
    );
  });

  it('paginates AuditApi.pageOfResources in 500-item pages, ignores request-level events without stepCreatedAt, and maps (requestId, stepCreatedAt)', async () => {
    const t0 = new Date('2026-10-05T02:00:00.000Z');
    const stepCreated = new Date('2026-10-05T02:00:00.000Z');
    const sample: SummaryRequestSample = {
      id: 'req-1',
      type: 'GRANT',
      needSteps: [{ id: 'step-1', createdAt: stepCreated, decidedAt: new Date('2026-10-05T04:00:00.000Z') }],
      facts: {
        requestState: 'COMPLETED',
        submittedAt: t0,
        grantCompletedAt: new Date('2026-10-05T05:00:00.000Z'),
        steps: [
          { kind: 'NEED', state: 'APPROVED', createdAt: stepCreated, decidedAt: new Date('2026-10-05T04:00:00.000Z') },
        ],
        queueSentAt: null,
      },
    };
    const factsInWindow = jest.fn().mockResolvedValue([sample]);
    const pageOfResources = jest
      .fn()
      .mockResolvedValueOnce({
        total: 2,
        rows: [
          {
            id: 'e1',
            occurredAt: new Date('2026-10-05T02:30:00.000Z'),
            action: 'ACCESS_REQUEST.STEP_NOT_REQUIRED',
            actorKind: 'SYSTEM',
            actorAppUserId: null,
            actorRoles: [],
            // Request-level audit event without stepCreatedAt must be ignored cleanly
            after: { requestId: 'req-1', requesterBecameHead: true },
          },
        ],
      })
      .mockResolvedValueOnce({
        total: 2,
        rows: [
          {
            id: 'e2',
            occurredAt: new Date('2026-10-05T03:00:00.000Z'),
            action: 'ACCESS_REQUEST.STEP_ASSIGNED_FROM_WAIT',
            actorKind: 'SYSTEM',
            actorAppUserId: null,
            actorRoles: [],
            after: { requestId: 'req-1', stepCreatedAt: stepCreated.toISOString(), stepKind: 'NEED' },
          },
        ],
      });

    const service = new RequestTimingService(
      { factsInWindow } as unknown as RequestTimingRepo,
      {} as RequestReadAccessService,
      { pageOfResources } as unknown as AuditApi,
      { run: <T>(fn: (tx: DbTx) => Promise<T>) => fn({} as DbTx) } as never,
      {
        getOrganization: jest.fn().mockResolvedValue({ timeZone: 'Asia/Ho_Chi_Minh' }),
      } as unknown as OrganizationReadApi,
    );

    const out = await service.summary(ACTOR, { from: '2026-10-05', to: '2026-10-05', departmentId: 'dept-1' });

    expect(factsInWindow).toHaveBeenCalledWith(expect.anything(), {
      windowStart: new Date('2026-10-04T17:00:00.000Z'),
      windowEndExclusive: new Date('2026-10-05T17:00:00.000Z'),
      departmentId: 'dept-1',
    });
    expect(pageOfResources).toHaveBeenCalledTimes(2);
    expect(pageOfResources).toHaveBeenNthCalledWith(
      1,
      expect.anything(),
      [{ type: 'ACCESS_REQUEST_STEP', id: 'step-1' }],
      {
        actions: [
          'ACCESS_REQUEST.STEP_WAITING',
          'ACCESS_REQUEST.STEP_ASSIGNED_FROM_WAIT',
          'ACCESS_REQUEST.STEP_NOT_REQUIRED',
        ],
        onlySubject: null,
        skip: 0,
        take: 500,
      },
    );
    expect(pageOfResources).toHaveBeenNthCalledWith(
      2,
      expect.anything(),
      [{ type: 'ACCESS_REQUEST_STEP', id: 'step-1' }],
      {
        actions: [
          'ACCESS_REQUEST.STEP_WAITING',
          'ACCESS_REQUEST.STEP_ASSIGNED_FROM_WAIT',
          'ACCESS_REQUEST.STEP_NOT_REQUIRED',
        ],
        onlySubject: null,
        skip: 1,
        take: 500,
      },
    );
    expect(out.excludedHeadWaitSeconds).toBe(3600);
    expect(out.requesterBecameHeadSteps).toBe(0);
    expect(out.medianApprovalSeconds).toBe(3600);
    expect(out.medianTotalSeconds).toBe(7200);
  });
});
