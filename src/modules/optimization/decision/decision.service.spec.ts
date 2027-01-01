import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { TransientDatabaseError, type TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { RuleSeat } from '../../licensing/public/licensing-ghost-seat.types';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { PolicyChecklistApi } from '../../policies/public/policy-checklist.api';
import { toDetailWire } from '../board/board.mapper';
import type { GhostSeatDecisionRepo } from '../ghost-seat/ghost-seat-decision.repo';
import type { GhostSeatRepo } from '../ghost-seat/ghost-seat.repo';
import type { GhostSeatService } from '../ghost-seat/ghost-seat.service';
import type { GhostSeatRecord } from '../ghost-seat/ghost-seat.types';
import type { DecisionReclaimService } from './decision-reclaim.service';
import type { DecisionFollowUpService } from './decision-follow-up.service';
import { DecisionQueueService } from './decision-queue.service';
import { DecisionService } from './decision.service';

describe('DecisionService batch reclaim processing order', () => {
  const tx = { kind: 'tx' };
  const runner = { run: (work: (t: unknown) => unknown) => Promise.resolve(work(tx)) } as unknown as TransactionRunner;
  const actor = {
    employeeId: 'head-1',
    appUserId: 'user-head-1',
    roles: ['DEPARTMENT_HEAD'],
  } as unknown as AuthenticatedPrincipal;

  const makeRecord = (id: string): GhostSeatRecord =>
    ({
      id,
      organizationId: 'org-1',
      state: 'AWAITING_DECISION',
      deciderDepartmentId: 'dept-1',
      employeeId: 'emp-other',
      seatChainId: `chain-${id}`,
    }) as unknown as GhostSeatRecord;

  const makeSeat = (id: string, subscriptionId: string, assignmentId: string): RuleSeat =>
    ({
      assignmentId,
      subscriptionId,
      expectedEndDate: null,
      recommendationId: id,
    }) as unknown as RuleSeat;

  beforeEach(() => jest.clearAllMocks());

  it('processes RECLAIM in (subscriptionId, assignmentId, id) order while returning outcomes in input ids order', async () => {
    const openedOrder: string[] = [];
    const recs = new Map<string, GhostSeatRecord>([
      ['rec-1', makeRecord('rec-1')],
      ['rec-2', makeRecord('rec-2')],
      ['rec-3', makeRecord('rec-3')],
    ]);
    const seats = new Map<string, RuleSeat>([
      ['rec-1', makeSeat('rec-1', 'sub-B', 'asg-2')],
      ['rec-2', makeSeat('rec-2', 'sub-A', 'asg-2')],
      ['rec-3', makeSeat('rec-3', 'sub-A', 'asg-1')],
    ]);

    const service = new DecisionService(
      runner,
      { lockMany: jest.fn(() => Promise.resolve(recs)) } as unknown as GhostSeatRepo,
      { insertDecision: jest.fn(() => Promise.resolve({ id: 'dec-1' })) } as unknown as GhostSeatDecisionRepo,
      { transition: jest.fn() } as unknown as GhostSeatService,
      {
        getOrganization: jest.fn(() => Promise.resolve({ id: 'org-1' })),
        businessToday: jest.fn(() => Promise.resolve('2026-11-23')),
        getHeadedDepartment: jest.fn(() => Promise.resolve({ departmentId: 'dept-1' })),
      } as unknown as OrganizationReadApi,
      { pauseBeforeDecision: jest.fn() } as unknown as DecisionFollowUpService,
      {
        openSeatsOf: jest.fn(() => Promise.resolve(seats)),
        graceDays: jest.fn(() => Promise.resolve(7)),
        open: jest.fn((_tx: unknown, _actor: unknown, record: GhostSeatRecord) => {
          openedOrder.push(record.id);
          return Promise.resolve({ taskId: `task-${record.id}`, notBefore: '2026-11-30' });
        }),
      } as unknown as DecisionReclaimService,
      {
        judge: jest.fn(() => Promise.resolve({ verdict: 'OK' })),
        record: jest.fn(),
      } as unknown as PolicyChecklistApi,
    );

    const outcomes = await service.decide(
      actor,
      {
        recommendationIds: ['rec-2', 'rec-1', 'rec-3'],
        choice: 'RECLAIM',
        reason: 'Unused seat',
        checklist: { versionId: 'v1', answers: [] } as never,
      },
      new Date('2026-11-23T00:00:00Z'),
    );

    expect(openedOrder).toEqual(['rec-3', 'rec-2', 'rec-1']);
    expect(outcomes.map((o) => o.recommendationId)).toEqual(['rec-2', 'rec-1', 'rec-3']);
  });

  it('forwards tx to getHeadedDepartment and reclaims.graceDays', async () => {
    const getHeadedDepartment = jest.fn(() => Promise.resolve({ departmentId: 'dept-1' }));
    const graceDays = jest.fn(() => Promise.resolve(7));
    const pauseBeforeDecision = jest.fn();
    const lockMany = jest.fn(() => Promise.resolve(new Map([['rec-1', makeRecord('rec-1')]])));
    const organizationReads = {
      getOrganization: jest.fn(() => Promise.resolve({ id: 'org-1' })),
      businessToday: jest.fn(() => Promise.resolve('2026-11-23')),
      getHeadedDepartment,
    } as unknown as OrganizationReadApi;
    const reclaims = {
      openSeatsOf: jest.fn(() => Promise.resolve(new Map([['rec-1', makeSeat('rec-1', 'sub-A', 'asg-1')]]))),
      graceDays,
      open: jest.fn(() => Promise.resolve({ taskId: 'task-1', notBefore: '2026-11-30' })),
    } as unknown as DecisionReclaimService;

    const service = new DecisionService(
      runner,
      { lockMany } as unknown as GhostSeatRepo,
      { insertDecision: jest.fn(() => Promise.resolve({ id: 'dec-1' })) } as unknown as GhostSeatDecisionRepo,
      { transition: jest.fn() } as unknown as GhostSeatService,
      organizationReads,
      { pauseBeforeDecision } as unknown as DecisionFollowUpService,
      reclaims,
      {
        judge: jest.fn(() => Promise.resolve({ verdict: 'OK' })),
        record: jest.fn(),
      } as unknown as PolicyChecklistApi,
    );

    await service.decide(
      actor,
      {
        recommendationIds: ['rec-1'],
        choice: 'RECLAIM',
        reason: 'Unused seat',
        checklist: { versionId: 'v1', answers: [] } as never,
      },
      new Date('2026-11-23T00:00:00Z'),
    );

    expect(getHeadedDepartment).toHaveBeenCalledWith('head-1', '2026-11-23', tx);
    expect(graceDays).toHaveBeenCalledWith(tx);
    expect(pauseBeforeDecision).toHaveBeenCalledWith(['rec-1'], '2026-11-23', new Date('2026-11-23T00:00:00Z'));
    expect(pauseBeforeDecision.mock.invocationCallOrder[0]).toBeLessThan(lockMany.mock.invocationCallOrder[0]);
  });

  it('retries decide once on 40P01 deadlock including pauseBeforeDecision and propagates a second 40P01', async () => {
    const deadlock = () => new TransientDatabaseError('40P01', new Error('deadlock detected'));
    const pauseBeforeDecision = jest.fn();
    const run = jest
      .fn()
      .mockRejectedValueOnce(deadlock())
      .mockImplementationOnce((work: (t: unknown) => unknown) => Promise.resolve(work(tx)));
    const service = new DecisionService(
      { run } as never,
      { lockMany: jest.fn(() => Promise.resolve(new Map([['rec-1', makeRecord('rec-1')]]))) } as never,
      { insertDecision: jest.fn(() => Promise.resolve({ id: 'dec-1' })) } as never,
      { transition: jest.fn() } as never,
      {
        getOrganization: jest.fn(() => Promise.resolve({ id: 'org-1' })),
        businessToday: jest.fn(() => Promise.resolve('2026-11-23')),
        getHeadedDepartment: jest.fn(() => Promise.resolve({ departmentId: 'dept-1' })),
      } as never,
      { pauseBeforeDecision } as never,
      {
        openSeatsOf: jest.fn(() => Promise.resolve(new Map([['rec-1', makeSeat('rec-1', 'sub-A', 'asg-1')]]))),
        graceDays: jest.fn(() => Promise.resolve(7)),
        open: jest.fn(() => Promise.resolve({ taskId: 'task-1', notBefore: '2026-11-30' })),
      } as never,
      { judge: jest.fn(() => Promise.resolve({ verdict: 'OK' })), record: jest.fn() } as never,
    );
    const input = {
      recommendationIds: ['rec-1'],
      choice: 'RECLAIM' as const,
      reason: 'Unused seat',
      checklist: { versionId: 'v1', answers: [] } as never,
    };

    const outcomes = await service.decide(actor, input, new Date('2026-11-23T00:00:00Z'));

    expect(outcomes).toHaveLength(1);
    expect(pauseBeforeDecision).toHaveBeenCalledTimes(2);
    expect(run).toHaveBeenCalledTimes(2);

    const second = deadlock();
    run.mockReset().mockRejectedValueOnce(deadlock()).mockRejectedValueOnce(second);
    await expect(service.decide(actor, input, new Date('2026-11-23T00:00:00Z'))).rejects.toBe(second);
    expect(run).toHaveBeenCalledTimes(2);
  });
});

describe('DecisionQueueService — Task 1 (SoD-2): ghost-seat-queue returns shortened head evidence', () => {
  const ORG = { id: '00000000-0000-4000-8000-000000000001' };
  const HEAD = {
    employeeId: '00000000-0000-4000-8000-000000000010',
    roles: ['MANAGER'],
  } as unknown as AuthenticatedPrincipal;

  const G3_RECORD = {
    id: '00000000-0000-4000-8000-000000000101',
    organizationId: ORG.id,
    departmentId: '00000000-0000-4000-8000-000000000020',
    group: 'G3',
    tier: 'REVIEW',
    state: 'AWAITING_DECISION',
    closeReason: null,
    applicationId: '00000000-0000-4000-8000-000000000030',
    planId: '00000000-0000-4000-8000-000000000040',
    subscriptionId: '00000000-0000-4000-8000-000000000050',
    assignmentId: '00000000-0000-4000-8000-000000000060',
    seatChainId: '00000000-0000-4000-8000-000000000070',
    employeeId: '00000000-0000-4000-8000-000000000080',
    freeSeats: null,
    countsTowardVacantCost: null,
    revocationTaskId: null,
    holderLeftOn: null,
    decisionDueOn: '2026-12-15',
    returnCount: 0,
    usage: {
      confidence: 'MEDIUM',
      activityStatus: 'INACTIVE',
      inactiveDays: 70,
      lastActiveDate: '2026-09-20',
      otherAccountDays: null,
      previousRecommendationId: null,
    },
    activityAfterDecisionOn: null,
    evidence: {
      group: 'G3',
      employeeId: '00000000-0000-4000-8000-000000000080',
      planId: '00000000-0000-4000-8000-000000000040',
      sources: [
        {
          sourceId: '00000000-0000-4000-8000-000000000090',
          name: 'Figma admin report',
          kind: 'VENDOR',
          coverageFrom: '2026-09-01',
          coverageTo: '2026-11-30',
          ageDays: 2,
          activityDefinition: 'opened a file',
          strictness: 'STRICT',
        },
      ],
      matchMethod: 'ALIAS_RULE',
      activityStatus: 'INACTIVE',
      lastActiveDate: '2026-09-20',
      inactiveDays: 70,
      coverageDays: 91,
      thresholds: { values: { monitor: 30, review: 60, action: 90 }, origin: 'DEFAULT' },
      confidence: { level: 'MEDIUM', reasons: ['matched by alias rule'] },
      labels: [],
      timeBound: null,
      potentialSaving: null,
      previousDecision: null,
    },
    createdRunId: '00000000-0000-4000-8000-000000000099',
    supersededById: null,
    closedAt: null,
    createdAt: new Date('2026-12-01T00:00:00Z'),
    updatedAt: new Date('2026-12-01T00:00:00Z'),
  } as unknown as GhostSeatRecord;

  const G2_RECORD: GhostSeatRecord = {
    ...G3_RECORD,
    id: '00000000-0000-4000-8000-000000000102',
    group: 'G2',
    tier: null,
    usage: null,
    evidence: {
      group: 'G2',
      employeeId: '00000000-0000-4000-8000-000000000080',
      leftOn: '2026-11-15',
      planId: '00000000-0000-4000-8000-000000000040',
      provisioningType: 'K1',
      terminatingAccess: null,
    },
  };

  function buildQueue(records: GhostSeatRecord[]) {
    const repo = { queuePage: jest.fn().mockResolvedValue({ items: records, total: records.length }) };
    const decisions = {
      returnsOf: jest.fn().mockResolvedValue(new Map()),
      latestDecisionsOf: jest.fn().mockResolvedValue(new Map()),
    };
    const organizationReads = {
      getOrganization: jest.fn().mockResolvedValue(ORG),
      businessToday: jest.fn().mockResolvedValue('2026-12-06'),
      getHeadedDepartment: jest.fn().mockResolvedValue({ departmentId: '00000000-0000-4000-8000-000000000020' }),
      getEmployees: jest
        .fn()
        .mockResolvedValue([
          { id: '00000000-0000-4000-8000-000000000080', employeeCode: 'NV-ENG1', fullName: 'Nguyen Van A' },
        ]),
    };
    const catalog = {
      getPlanSummaries: jest
        .fn()
        .mockResolvedValue([
          { planId: '00000000-0000-4000-8000-000000000040', planName: 'Pro', applicationName: 'Figma' },
        ]),
    };

    return new DecisionQueueService(
      repo as never,
      decisions as never,
      organizationReads as never,
      catalog as never,
      {} as never,
    );
  }

  it('VD-1: head reading queue for G3 gets shortened evidence without matchMethod, confidence.reasons, ageDays, or activityDefinition', async () => {
    const service = buildQueue([G3_RECORD]);

    const page = await service.list(HEAD, { page: 1, pageSize: 20 });
    const evidence = page.items[0]?.evidence;

    expect(evidence).toEqual({
      group: 'G3',
      activityStatus: 'INACTIVE',
      lastActiveDate: '2026-09-20',
      inactiveDays: 70,
      otherAccountDays: null,
      coverageDays: 91,
      thresholds: { values: { monitor: 30, review: 60, action: 90 }, origin: 'DEFAULT' },
      confidence: { level: 'MEDIUM' },
      timeBound: null,
      potentialSaving: null,
      previousDecision: null,
      sources: [
        {
          name: 'Figma admin report',
          kind: 'VENDOR',
          coverageFrom: '2026-09-01',
          coverageTo: '2026-11-30',
        },
      ],
    });
    const text = JSON.stringify(evidence);
    expect(text).not.toMatch(/matchMethod|ALIAS_RULE|"ageDays"|activityDefinition|strictness|sourceId|reasons/);
  });

  it('VD-2: head reading queue for G2 gets only { group: "G2" }', async () => {
    const service = buildQueue([G2_RECORD]);

    const page = await service.list(HEAD, { page: 1, pageSize: 20 });

    expect(page.items[0]?.evidence).toEqual({ group: 'G2' });
  });

  it('VD-3: IT Admin reading detail of the same recommendation still receives full evidence', () => {
    const detail = toDetailWire(
      G3_RECORD,
      { planName: 'Pro', applicationName: 'Figma', holder: { employeeCode: 'NV-ENG1' } },
      'IT_ADMIN',
    );

    expect(detail.evidence).toEqual({ ...G3_RECORD.evidence, otherAccountDays: null });
    expect(detail.evidence).toHaveProperty('matchMethod', 'ALIAS_RULE');
    expect(detail.evidence).toHaveProperty('confidence.reasons', ['matched by alias rule']);
  });

  it('VD-4: for the same recommendation, head queue evidence equals head detail evidence', async () => {
    const service = buildQueue([G3_RECORD]);

    const queuePage = await service.list(HEAD, { page: 1, pageSize: 20 });
    const headDetail = toDetailWire(
      G3_RECORD,
      { planName: 'Pro', applicationName: 'Figma', holder: { employeeCode: 'NV-ENG1' } },
      'HEAD',
    );

    expect(queuePage.items[0]?.evidence).toEqual(headDetail.evidence);
  });
});
