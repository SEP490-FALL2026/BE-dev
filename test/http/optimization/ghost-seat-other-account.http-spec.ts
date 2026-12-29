import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { CatalogApi } from '../../../src/modules/catalog/public/catalog.api';
import { IdentityAccessApi } from '../../../src/modules/identity-access/public/identity-access.api';
import { GhostSeatDecisionRepo } from '../../../src/modules/optimization/ghost-seat/ghost-seat-decision.repo';
import { GhostSeatRepo } from '../../../src/modules/optimization/ghost-seat/ghost-seat.repo';
import type { GhostSeatRecord } from '../../../src/modules/optimization/ghost-seat/ghost-seat.types';
import { OrganizationReadApi } from '../../../src/modules/organization/public/organization-read.api';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';

const ORG_ID = '00000000-0000-4000-8000-000000000001';
const DEPT_ID = '00000000-0000-4000-8000-000000000002';
const APP_ID = '00000000-0000-4000-8000-000000000003';
const PLAN_ID = '00000000-0000-4000-8000-000000000004';
const EMP_ID = '00000000-0000-4000-8000-000000000005';
const RUN_ID = '00000000-0000-4000-8000-000000000006';
const SRC_ID = '00000000-0000-4000-8000-000000000007';

const REC_FIVE = '00000000-0000-4000-8000-000000000011';
const REC_ZERO = '00000000-0000-4000-8000-000000000012';
const REC_NULL = '00000000-0000-4000-8000-000000000013';

const HEAD_EVIDENCE_KEYS = [
  'activityStatus',
  'confidence',
  'coverageDays',
  'group',
  'inactiveDays',
  'lastActiveDate',
  'otherAccountDays',
  'potentialSaving',
  'previousDecision',
  'sources',
  'thresholds',
  'timeBound',
];

const HEAD_SOURCE_KEYS = ['coverageFrom', 'coverageTo', 'kind', 'name'];

const makeUsageRecord = (
  id: string,
  group: 'G3' | 'G4',
  otherAccountDays: number | null,
  labels: string[],
): GhostSeatRecord => ({
  id,
  organizationId: ORG_ID,
  group,
  state: 'AWAITING_DECISION',
  closeReason: null,
  tier: group === 'G3' ? 'ACTION' : 'REVIEW',
  applicationId: APP_ID,
  planId: PLAN_ID,
  subscriptionId: null,
  assignmentId: null,
  seatChainId: null,
  employeeId: EMP_ID,
  departmentId: DEPT_ID,
  freeSeats: null,
  countsTowardVacantCost: null,
  revocationTaskId: null,
  holderLeftOn: null,
  evidence: {
    group,
    employeeId: EMP_ID,
    planId: PLAN_ID,
    sources: [
      {
        sourceId: SRC_ID,
        name: 'Codex vendor report',
        kind: 'VENDOR',
        coverageFrom: '2026-08-24',
        coverageTo: '2026-12-21',
        ageDays: 1,
        activityDefinition: 'code completion',
        strictness: 'STRICT',
      },
      {
        sourceId: null,
        name: 'collector',
        kind: 'COLLECTOR',
        coverageFrom: '2026-12-15',
        coverageTo: '2026-12-19',
        ageDays: 3,
        activityDefinition: null,
        strictness: null,
      },
    ],
    matchMethod: 'EXACT_EMAIL',
    activityStatus: group === 'G3' ? 'NEVER_ACTIVE' : 'INACTIVE',
    lastActiveDate: group === 'G3' ? null : '2026-10-07',
    inactiveDays: group === 'G3' ? null : 75,
    coverageDays: 120,
    thresholds: { values: { monitor: 30, review: 60, action: 90 }, origin: 'DEFAULT' },
    confidence: { level: 'HIGH', reasons: [] },
    labels,
    timeBound: null,
    potentialSaving: null,
    previousDecision: null,
  },
  createdRunId: RUN_ID,
  createdAt: new Date('2026-12-22T08:00:00.000Z'),
  updatedAt: new Date('2026-12-22T08:00:00.000Z'),
  closedAt: null,
  closedByAppUserId: null,
  supersededById: null,
  deciderDepartmentId: DEPT_ID,
  routedAt: new Date('2026-12-22T08:05:00.000Z'),
  decisionDueOn: '2026-12-30',
  overdueNoticedAt: null,
  returnCount: 0,
  revocationNotBefore: null,
  pausedAt: null,
  pauseTransferId: null,
  pausedForLeave: false,
  usage: {
    confidence: 'HIGH',
    activityStatus: group === 'G3' ? 'NEVER_ACTIVE' : 'INACTIVE',
    inactiveDays: group === 'G3' ? null : 75,
    lastActiveDate: group === 'G3' ? null : '2026-10-07',
    otherAccountDays,
    previousRecommendationId: null,
  },
  activityAfterDecisionOn: null,
});

describe('Ghost seat detail and head queue expose otherAccountDays (B11, HTTP contract)', () => {
  let app: INestApplication<App>;
  const records = new Map<string, GhostSeatRecord>([
    [REC_FIVE, makeUsageRecord(REC_FIVE, 'G3', 5, ['P-05', 'OTHER_ACCOUNT'])],
    [REC_ZERO, makeUsageRecord(REC_ZERO, 'G4', 0, ['P-05'])],
    [REC_NULL, makeUsageRecord(REC_NULL, 'G4', null, [])],
  ]);

  const ghostSeatRepo = {
    find: jest.fn((id: string) => Promise.resolve(records.get(id) ?? null)),
    queuePage: jest.fn(() => Promise.resolve({ items: [...records.values()], total: records.size })),
  };
  const decisionRepo = {
    returnsOf: jest.fn(() => Promise.resolve(new Map())),
    latestDecisionsOf: jest.fn(() => Promise.resolve(new Map())),
  };
  const orgReads = {
    getOrganization: jest.fn(() => Promise.resolve({ id: ORG_ID })),
    businessToday: jest.fn(() => Promise.resolve('2026-12-22')),
    getHeadedDepartment: jest.fn(() => Promise.resolve({ departmentId: DEPT_ID })),
    getItAdminScope: jest.fn(() => Promise.resolve([DEPT_ID])),
    getEmployees: jest.fn(() => Promise.resolve([{ id: EMP_ID, employeeCode: 'NV-FIN1', fullName: 'Nguyen Lan' }])),
  };
  const catalog = {
    getPlanSummaries: jest.fn(() => Promise.resolve([{ planId: PLAN_ID, planName: 'Team', applicationName: 'Codex' }])),
  };
  const identity = {
    findUsableItAdminEmployeeIds: jest.fn(() => Promise.resolve([])),
  };

  const as = (...roles: string[]) => ({ Authorization: bearer(principal(roles)) });

  beforeAll(async () => {
    app = await createHttpContractApp({
      overrides: [
        { token: GhostSeatRepo, useValue: ghostSeatRepo },
        { token: GhostSeatDecisionRepo, useValue: decisionRepo },
        { token: OrganizationReadApi, useValue: orgReads },
        { token: CatalogApi, useValue: catalog },
        { token: IdentityAccessApi, useValue: identity },
      ],
    });
  });

  afterAll(async () => {
    await app?.close();
  });

  it('VD-13: head sees otherAccountDays and exact shortened evidence/source key sets in both detail and queue (MUT-8)', async () => {
    const detailRes = await request(app.getHttpServer())
      .get(`/api/v1/ghost-seat-recommendations/${REC_FIVE}`)
      .set(as('MANAGER'))
      .expect(200);
    const detail = (
      detailRes.body as { data: { recommendation: { evidence: Record<string, unknown>; usageLabels: string[] } } }
    ).data.recommendation;
    expect(detail.evidence.otherAccountDays).toBe(5);
    expect(Object.keys(detail.evidence).sort()).toEqual(HEAD_EVIDENCE_KEYS);
    for (const src of detail.evidence.sources as Record<string, unknown>[]) {
      expect(Object.keys(src).sort()).toEqual(HEAD_SOURCE_KEYS);
    }
    expect(detail.usageLabels).toEqual(['P-05', 'OTHER_ACCOUNT']);

    const queueRes = await request(app.getHttpServer()).get('/api/v1/ghost-seat-queue').set(as('MANAGER')).expect(200);
    const items = (queueRes.body as { data: { items: Array<{ id: string; evidence: Record<string, unknown> }> } }).data
      .items;
    const fiveItem = items.find((item) => item.id === REC_FIVE)!;
    expect(fiveItem.evidence.otherAccountDays).toBe(5);
    expect(Object.keys(fiveItem.evidence).sort()).toEqual(HEAD_EVIDENCE_KEYS);
    for (const src of fiveItem.evidence.sources as Record<string, unknown>[]) {
      expect(Object.keys(src).sort()).toEqual(HEAD_SOURCE_KEYS);
    }
  });

  it('VD-18b: both head and IT Admin distinguish 0 (new rec) from null (legacy rec) in detail and queue', async () => {
    const headZero = await request(app.getHttpServer())
      .get(`/api/v1/ghost-seat-recommendations/${REC_ZERO}`)
      .set(as('MANAGER'))
      .expect(200);
    const headNull = await request(app.getHttpServer())
      .get(`/api/v1/ghost-seat-recommendations/${REC_NULL}`)
      .set(as('MANAGER'))
      .expect(200);
    expect(
      (headZero.body as { data: { recommendation: { evidence: Record<string, unknown> } } }).data.recommendation
        .evidence.otherAccountDays,
    ).toBe(0);
    expect(
      (headNull.body as { data: { recommendation: { evidence: Record<string, unknown> } } }).data.recommendation
        .evidence.otherAccountDays,
    ).toBeNull();

    const itZero = await request(app.getHttpServer())
      .get(`/api/v1/ghost-seat-recommendations/${REC_ZERO}`)
      .set(as('IT_ADMIN'))
      .expect(200);
    const itNull = await request(app.getHttpServer())
      .get(`/api/v1/ghost-seat-recommendations/${REC_NULL}`)
      .set(as('IT_ADMIN'))
      .expect(200);
    const itZeroEv = (itZero.body as { data: { recommendation: { evidence: Record<string, unknown> } } }).data
      .recommendation.evidence;
    const itNullEv = (itNull.body as { data: { recommendation: { evidence: Record<string, unknown> } } }).data
      .recommendation.evidence;
    expect(itZeroEv.otherAccountDays).toBe(0);
    expect(itZeroEv.matchMethod).toBe('EXACT_EMAIL');
    expect(itNullEv.otherAccountDays).toBeNull();

    const queueRes = await request(app.getHttpServer()).get('/api/v1/ghost-seat-queue').set(as('MANAGER')).expect(200);
    const items = (queueRes.body as { data: { items: Array<{ id: string; evidence: Record<string, unknown> }> } }).data
      .items;
    expect(items.find((item) => item.id === REC_ZERO)!.evidence.otherAccountDays).toBe(0);
    expect(items.find((item) => item.id === REC_NULL)!.evidence.otherAccountDays).toBeNull();
  });
});
