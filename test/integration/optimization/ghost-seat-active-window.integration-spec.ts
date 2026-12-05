import request from 'supertest';
import { addDays } from '../../../src/core/business-date';
import { UsageRulesService } from '../../../src/modules/optimization/usage-rules/usage-rules.service';
import { UsageEvidenceApi } from '../../../src/modules/usage/public/usage-evidence.api';
import { declarePlan } from '../../support/builders/catalog.builder';
import { pretendBusinessToday } from '../../support/pretend-today';
import { EVENT_SOURCE, UsageHarness } from '../../support/vendor-usage-harness';

const h = new UsageHarness();
const TODAY = '2026-09-07';
const OLD_WINDOW = { coverageFrom: addDays(TODAY, -100), coverageTo: addDays(TODAY, -76) };
const RECENT_WINDOW = { coverageFrom: addDays(TODAY, -75), coverageTo: addDays(TODAY, -1) };

async function seatHolders(codes: string[]) {
  const { applicationId, subscriptionId } = await h.usageApp();
  if (subscriptionId === null) throw new Error('Expected a subscription for the usage rules test');
  await h.seatsOn(
    subscriptionId,
    codes.map((code) => ({ code, grantedOn: addDays(TODAY, -101) })),
  );
  return { applicationId, people: await Promise.all(codes.map((code) => h.person(code))) };
}

async function windowSource(applicationId: string, evidenceDirection: 'POSITIVE_ONLY' | 'POSITIVE_AND_NEGATIVE') {
  return h.source(applicationId, {
    name: 'ChatGPT leaderboard',
    template: { columns: { identifier: 'Email', activityAmount: 'Tokens' } },
    capabilities: { memberList: false, lastActivity: false, eventDetail: false },
    evidenceDirection,
  });
}

async function confirmWithRoster(sourceId: string, rosterImportId: string, window: typeof OLD_WINDOW, amount: string) {
  const response = await request(h.server())
    .post('/api/v1/usage-imports')
    .set(h.as(h.it1))
    .field('sourceId', sourceId)
    .field('rosterImportId', rosterImportId)
    .field('coverageFrom', window.coverageFrom)
    .field('coverageTo', window.coverageTo)
    .attach('file', h.report(['Email', 'Tokens'], [['windowmember@acme.vn', amount]]), 'leaderboard.csv')
    .expect(201);
  const preview = h.dataOf<{ id: string; previewVersion: number }>(response);
  await h.confirmReport(preview.id, preview.previewVersion).expect(200);
}

async function recommendationFor(employeeId: string) {
  return (
    await h.ctx.sql.query<{ group: string; tier: string; evidence: Record<string, unknown> }>(
      'SELECT "group", tier, evidence FROM ghost_seat_recommendations WHERE employee_id = $1',
      [employeeId],
    )
  ).rows[0];
}

describe('G3 and G4 with leaderboard activity windows', () => {
  beforeAll(async () => h.start(), 360000);
  afterAll(async () => h.stop(), 120000);
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('uses the reported windows for absence and keeps a member list separate from a login', async () => {
    pretendBusinessToday(h.ctx.app, TODAY);
    const paired = await seatHolders(['WINDOWOUTSIDE', 'WINDOWMEMBER']);
    const personalHolder = await h.person('WINDOWPERSONAL');
    const personalPlan = await declarePlan(h.ctx, h.it1.accessToken, {
      applicationId: paired.applicationId,
      name: h.unique('Personal'),
      provisioningType: 'K1',
      pricingModel: 'PER_SEAT',
      controlLevel: 'FULL',
    });
    await h.ctx.sql.query(
      `INSERT INTO license_assignments (
         id, organization_id, kind, source, plan_id, employee_id, account_identifier, normalized_account_identifier,
         valid_from, valid_from_basis, created_by_app_user_id, personal_commitment_months, billing_anchor_on
       ) VALUES (gen_random_uuid(), $1, 'PERSONAL', 'REQUEST', $2, $3, $4, $4, $5, 'ACTUAL', $6, 1, $5)`,
      [
        h.seed.organizationId,
        personalPlan,
        personalHolder,
        'windowpersonal@acme.vn',
        addDays(TODAY, -101),
        h.it1.appUserId,
      ],
    );
    const members = await h.source(paired.applicationId, {
      template: { columns: { identifier: 'Email' } },
      capabilities: { memberList: true, lastActivity: false, eventDetail: false },
    });
    const negative = await windowSource(paired.applicationId, 'POSITIVE_AND_NEGATIVE');
    const rosterBytes = h.report(['Email'], [['windowmember@acme.vn']]);
    const oldRoster = (await h.confirmed(members.id, rosterBytes, OLD_WINDOW)).import;
    const recentRoster = (await h.confirmed(members.id, rosterBytes, RECENT_WINDOW)).import;
    await confirmWithRoster(negative.id, oldRoster.id, OLD_WINDOW, '120');
    await confirmWithRoster(negative.id, recentRoster.id, RECENT_WINDOW, '0');

    const unpaired = await seatHolders(['WINDOWPOSITIVE']);
    const positive = await windowSource(unpaired.applicationId, 'POSITIVE_ONLY');
    await h.confirmed(positive.id, h.report(['Email', 'Tokens'], [['windowpositive@acme.vn', '120']]), OLD_WINDOW);
    await h.confirmed(positive.id, h.report(['Email', 'Tokens'], [['windowpositive@acme.vn', '0']]), RECENT_WINDOW);

    const withLogin = await seatHolders(['WINDOWLOGIN']);
    const events = await h.source(withLogin.applicationId, {
      ...EVENT_SOURCE,
      name: 'Figma',
      template: { ...EVENT_SOURCE.template, eventClasses: { 'signed in': 'AUTH_ONLY' } },
      evidenceDirection: 'POSITIVE_AND_NEGATIVE',
    });
    await h.confirmed(
      events.id,
      h.report(['email', 'day', 'event'], [['windowlogin@acme.vn', RECENT_WINDOW.coverageTo, 'Signed in']]),
      RECENT_WINDOW,
    );

    const evidence = await h.ctx.app
      .get(UsageEvidenceApi)
      .evidenceFor({ ...paired, employeeIds: paired.people, asOf: TODAY });
    expect(evidence.sources.find((source) => source.sourceId === negative.id)).toMatchObject({
      rowMeaning: 'ACTIVE_IN_WINDOW',
      canConcludeAbsence: true,
      employees: [{ employeeId: paired.people[1], activeDates: [OLD_WINDOW.coverageTo] }],
    });
    const positiveEvidence = await h.ctx.app.get(UsageEvidenceApi).evidenceFor({
      applicationId: unpaired.applicationId,
      employeeIds: unpaired.people,
      asOf: TODAY,
    });
    expect(positiveEvidence.sources[0]).toMatchObject({
      rowMeaning: 'ACTIVE_IN_WINDOW',
      canConcludeAbsence: false,
      detectableGroups: [],
    });

    const result = await h.ctx.app.get(UsageRulesService).run(new Date());
    expect(result).toMatchObject({ status: 'COMPLETED' });
    expect(await recommendationFor(paired.people[0])).toMatchObject({ group: 'G3' });
    expect(await recommendationFor(personalHolder)).toBeUndefined();
    const personalState = await h.ctx.sql.query<{ status: string }>(
      'SELECT status::text FROM ghost_seat_seat_states WHERE employee_id = $1',
      [personalHolder],
    );
    expect(personalState.rows).toEqual([{ status: 'INSUFFICIENT_EVIDENCE' }]);
    const review = await recommendationFor(paired.people[1]);
    expect(review).toMatchObject({ group: 'G4', tier: 'REVIEW' });
    expect(JSON.stringify(review.evidence)).not.toContain('Contradicting signal');
    expect(JSON.stringify((await recommendationFor(withLogin.people[0])).evidence)).toContain('Contradicting signal');

    const positiveState = await h.ctx.sql.query<{ status: string }>(
      'SELECT status::text FROM ghost_seat_seat_states WHERE employee_id = $1',
      [unpaired.people[0]],
    );
    expect(positiveState.rows).toEqual([{ status: 'INSUFFICIENT_EVIDENCE' }]);
  });
});
