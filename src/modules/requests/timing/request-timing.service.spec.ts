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

  it('paginates AuditApi.pageOfResources in 500-item pages and attributes wait events by resourceId without stepCreatedAt', async () => {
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
            resourceId: 'req-1',
            occurredAt: new Date('2026-10-05T02:30:00.000Z'),
            action: 'ACCESS_REQUEST.STEP_NOT_REQUIRED',
            actorKind: 'SYSTEM',
            actorAppUserId: null,
            actorRoles: [],
            after: { requestId: 'req-1', requesterBecameHead: true },
          },
        ],
      })
      .mockResolvedValueOnce({
        total: 2,
        rows: [
          {
            id: 'e2',
            resourceId: 'step-1',
            occurredAt: new Date('2026-10-05T03:00:00.000Z'),
            action: 'ACCESS_REQUEST.STEP_ASSIGNED_FROM_WAIT',
            actorKind: 'SYSTEM',
            actorAppUserId: null,
            actorRoles: [],
            // Attribution relies purely on resourceId (step.id); after.stepCreatedAt may be absent
            after: { requestId: 'req-1', stepKind: 'NEED' },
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

  it('guards against empty audit page loops and ignores rows from non-step resourceIds', async () => {
    const t0 = new Date('2026-10-05T02:00:00.000Z');
    const stepCreated = new Date('2026-10-05T02:00:00.000Z');
    const sample: SummaryRequestSample = {
      id: 'req-guard',
      type: 'GRANT',
      needSteps: [{ id: 'step-guard', createdAt: stepCreated, decidedAt: new Date('2026-10-05T04:00:00.000Z') }],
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
    let calls = 0;
    const pageOfResources = jest.fn().mockImplementation(() => {
      calls += 1;
      if (calls > 1) return Promise.reject(new Error('Infinite loop on empty audit page'));
      return Promise.resolve({ total: 5, rows: [] });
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

    const outEmpty = await service.summary(ACTOR, { from: '2026-10-05', to: '2026-10-05' });
    expect(pageOfResources).toHaveBeenCalledTimes(1);
    expect(outEmpty.medianApprovalSeconds).toBe(7200);

    const otherResourceAudit = jest.fn().mockResolvedValue({
      total: 1,
      rows: [
        {
          id: 'other-row',
          resourceId: 'other-step',
          occurredAt: new Date('2026-10-05T03:00:00.000Z'),
          action: 'ACCESS_REQUEST.STEP_ASSIGNED_FROM_WAIT',
          actorKind: 'SYSTEM',
          actorAppUserId: null,
          actorRoles: [],
          after: { requestId: 'req-guard', stepKind: 'NEED' },
        },
      ],
    });
    const serviceOther = new RequestTimingService(
      { factsInWindow } as unknown as RequestTimingRepo,
      {} as RequestReadAccessService,
      { pageOfResources: otherResourceAudit } as unknown as AuditApi,
      { run: <T>(fn: (tx: DbTx) => Promise<T>) => fn({} as DbTx) } as never,
      {
        getOrganization: jest.fn().mockResolvedValue({ timeZone: 'Asia/Ho_Chi_Minh' }),
      } as unknown as OrganizationReadApi,
    );
    const outOther = await serviceOther.summary(ACTOR, { from: '2026-10-05', to: '2026-10-05' });
    expect(outOther.medianApprovalSeconds).toBe(7200);
  });

  it('throws when organization is missing instead of falling back to Asia/Ho_Chi_Minh', async () => {
    const service = new RequestTimingService(
      { factsInWindow: jest.fn() } as unknown as RequestTimingRepo,
      {} as RequestReadAccessService,
      { pageOfResources: jest.fn() } as unknown as AuditApi,
      { run: <T>(fn: (tx: DbTx) => Promise<T>) => fn({} as DbTx) } as never,
      {
        getOrganization: jest.fn().mockResolvedValue(null),
      } as unknown as OrganizationReadApi,
    );

    await expect(service.summary(ACTOR, { from: '2026-10-05', to: '2026-10-05' })).rejects.toThrow(
      'before installation',
    );
  });
});
