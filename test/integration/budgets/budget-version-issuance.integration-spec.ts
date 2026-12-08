import { Client } from 'pg';
import request from 'supertest';
import { BudgetFactsRepo } from '../../../src/modules/budgets/budget/budget-facts.repo';
import { budgetYearLockKey } from '../../../src/modules/budgets/public/budget-year-lock-key.policy';
import type { IssuedConfirmation } from '../../../src/modules/identity-access/public/confirmation.types';
import type { VersionWire } from '../../support/budget-harness';
import { preparedIssuance } from '../../support/budget-issuance';
import { confirmationBody, decryptConfirmationCode } from '../../support/confirmation-challenge';
import { waitForLockWaiters } from '../../support/lock-wait';
import { redisTestSettings, withRedisPrefix } from '../../support/redis-harness';
import { SpendHarness } from '../../support/spend-harness';

const h = new SpendHarness();
const M = 1_000_000;

/**
 * budget-review-v2 R5 (AC-11, AC-12): a version the spending approver approved waits for Finance to issue it. One code by email issues a
 * list of versions, all of them or none; until then the year of the Cost Center has no current budget. Real routes, real PostgreSQL.
 */
describe('the issuing of approved budget versions (integration, real PostgreSQL)', () => {
  let plan: string;
  let counter = 0;
  let redisCleanup: (() => Promise<void>) | undefined;

  beforeAll(async () => {
    const redis = await withRedisPrefix();
    redisCleanup = () => redis.cleanup();
    const settings = redisTestSettings(redis.prefix);
    await h.start({
      env: {
        CONFIRMATION_CODE_STORE: 'redis',
        REDIS_HOST: settings.host,
        REDIS_PORT: String(settings.port),
        REDIS_USERNAME: settings.username,
        REDIS_PASSWORD: settings.password,
        REDIS_TLS: String(settings.tls),
        REDIS_KEY_PREFIX: settings.keyPrefix,
      },
    });
    await h.withApprover();
    plan = await h.planOf(await h.subscription(100));
  }, 240000);

  afterAll(async () => {
    await h.stop();
    await redisCleanup?.();
  });

  const sentVersion = async (year = h.year, extra: Record<string, unknown> = {}) => {
    counter += 1;
    const unit = await h.departmentWithHead(`P-IS${counter}`);
    const proposal = await h.budgetProposed(unit.head, unit.department.unitId, undefined, year);
    const version = await h.built(proposal.id, extra);
    await h.sendVersion(version.id).expect(200);

    return { ...unit, proposal, version };
  };
  /** A sent version the spending approver approved: it waits to be issued. */
  const awaiting = async (year = h.year, extra: Record<string, unknown> = {}) => {
    const made = await sentVersion(year, extra);
    await h.decideVersion(made.version.id, { decision: 'APPROVE' }, h.boss.account).expect(200);

    return made;
  };
  const post = (path: string, body: object) =>
    request(h.server()).post(`/api/v1/budget-version-issuances${path}`).set(h.as(h.finance)).send(body);
  const askCode = async (versionIds: string[]) =>
    h.dataOf<IssuedConfirmation>(await post('/confirmation-challenges', { versionIds }).expect(201));
  const stateOf = async (id: string) =>
    (await h.ctx.sql.query<{ state: string }>(`SELECT state::text FROM budget_versions WHERE id = $1`, [id])).rows[0]
      .state;
  const challengeRow = async (id: string) => {
    const [used, rejected] = await Promise.all([
      h.ctx.sql.query<{ used_at: Date }>(`SELECT used_at FROM confirmation_uses WHERE challenge_id = $1`, [id]),
      h.ctx.sql.query<{ attempts: number }>(
        `SELECT count(*)::int AS attempts FROM audit_events WHERE action = 'CONFIRMATION.CODE_REJECTED' AND resource_id = $1`,
        [id],
      ),
    ]);
    return { attempts: rejected.rows[0].attempts, consumed_at: used.rows[0]?.used_at ?? null };
  };
  const waitingCommitment = async (costCenterId: string) =>
    (
      await h.ctx.sql.query<{ id: string }>(
        `INSERT INTO budget_commitments (id, organization_id, request_id, cost_center_id, year, amount_minor, currency, unattached_reason)
         VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, 'NO_BUDGET') RETURNING id`,
        [h.seed.organizationId, await h.fixtureRequestId(), costCenterId, h.year, 5 * M, h.reporting],
      )
    ).rows[0].id;
  const attachedTo = async (id: string) =>
    (
      await h.ctx.sql.query<{ attached_version_id: string | null; unattached_reason: string | null }>(
        `SELECT attached_version_id, unattached_reason FROM budget_commitments WHERE id = $1`,
        [id],
      )
    ).rows[0];

  it('AC-11: before the issuing the year has no budget; one code issues two versions, which become current with what waited', async () => {
    const a = await awaiting(h.year, { base: h.money(1000 * M) });
    const b = await awaiting(h.year, { base: h.money(1000 * M) });
    const ids = [b.version.id, a.version.id];
    const waiting = await waitingCommitment(a.department.unitId);

    // Not a budget in force: a request of the year is blocked, the commitment keeps waiting, and no second version is built beside it.
    const blocked = await h.sent(a.head, plan, { termMonths: 1 });
    expect(blocked.spend).toMatchObject({ stage: 'RETURNED_TO_REQUESTER', blockedReasons: ['NO_APPROVED_BUDGET'] });
    expect(await attachedTo(waiting)).toEqual({ attached_version_id: null, unattached_reason: 'NO_BUDGET' });
    await h.createVersion({ proposalId: a.proposal.id, base: h.money(1) }).expect(409);
    await expect(
      h.ctx.sql.query(
        `INSERT INTO budget_versions (id, organization_id, cost_center_id, year, number, kind, origin, state,
           base_minor, reserve_minor, total_minor, currency, created_by_employee_id)
         SELECT gen_random_uuid(), organization_id, cost_center_id, year, number + 1, kind,
                'ADJUSTMENT'::"BudgetVersionOrigin", 'DRAFT'::"BudgetVersionState", 1, 0, 1, currency, created_by_employee_id
           FROM budget_versions WHERE id = $1`,
        [a.version.id],
      ),
    ).rejects.toMatchObject({ constraint: 'budget_versions_in_flight_key' });

    const issued = await askCode(ids);
    expect(issued.statement.version).toBe('BV-ISSUE-1');
    const code = await decryptConfirmationCode(h.ctx, issued.challengeId);
    const wrong = await post('', {
      versionIds: ids,
      ...confirmationBody(issued, code === '000000' ? '000001' : '000000'),
    }).expect(422);
    expect(h.codeOf(wrong)).toBe('CONFIRMATION.CODE_INVALID');
    expect(h.detailsOf(wrong)).toEqual({ attemptsLeft: 4 });
    // The attempt is committed, and nothing else.
    expect(await challengeRow(issued.challengeId)).toEqual({ attempts: 1, consumed_at: null });
    const other = await post('', { versionIds: [a.version.id], ...confirmationBody(issued, code) }).expect(422);
    expect(h.codeOf(other)).toBe('CONFIRMATION.SUBJECT_MISMATCH');
    expect([await stateOf(a.version.id), await stateOf(b.version.id)]).toEqual([
      'APPROVED_AWAITING_ISSUE',
      'APPROVED_AWAITING_ISSUE',
    ]);

    // The order the versions are named in does not matter.
    const answer = await post('', { versionIds: [...ids].reverse(), ...confirmationBody(issued, code) }).expect(200);

    expect(
      h
        .dataOf<{ versions: VersionWire[] }>(answer)
        .versions.map((version) => [version.id, version.state])
        .sort(),
    ).toEqual(ids.map((id) => [id, 'APPROVED']).sort());
    expect(await attachedTo(waiting)).toEqual({ attached_version_id: a.version.id, unattached_reason: null });
    expect((await h.auditEvents('BUDGET_COMMITMENT', waiting)).map((event) => event.action)).toEqual([
      'BUDGET_COMMITMENT.ATTACHED',
    ]);
    for (const unit of [a, b]) {
      const event = (await h.auditEvents('BUDGET_VERSION', unit.version.id)).find(
        (one) => one.action === 'BUDGET_VERSION.ISSUED',
      );
      expect(event).toMatchObject({
        before: { state: 'APPROVED_AWAITING_ISSUE' },
        after: { challengeId: issued.challengeId, costCenterId: unit.department.unitId, year: h.year },
      });
    }
    const notices = await h.ctx.sql.query<{
      recipient_employee_id: string;
      subject_id: string | null;
      params: Record<string, unknown>;
    }>(
      `SELECT recipient_employee_id, subject_id, params FROM in_app_notifications WHERE code = 'BUDGET_VERSION_ISSUED'
        AND params->>'versionId' = ANY($1::text[])`,
      [ids],
    );
    expect(notices.rows.map((row) => row.recipient_employee_id).sort()).toEqual(
      [a.head.employeeId, b.head.employeeId].sort(),
    );
    expect(notices.rows.map((row) => row.subject_id)).toEqual([null, null]);
    expect(Object.keys(notices.rows[0].params).sort()).toEqual(['costCenterId', 'versionId', 'year']);
    expect((await h.sent(b.head, plan, { termMonths: 1 })).state).toBe('AWAITING_SPEND_DECISION');
    const again = await post('', { versionIds: ids, ...confirmationBody(issued, code) }).expect(422);
    expect(h.codeOf(again)).toBe('CONFIRMATION.CODE_EXPIRED');
  });

  it('AC-11: one version that does not wait to be issued refuses the whole list, changes nothing and keeps the code', async () => {
    const first = await awaiting();
    const second = await awaiting();
    const onlySent = await sentVersion();

    const refused = await post('/confirmation-challenges', {
      versionIds: [first.version.id, onlySent.version.id],
    }).expect(409);
    expect(h.codeOf(refused)).toBe('BUDGET_VERSION.NOT_AWAITING_ISSUE');
    expect(h.detailsOf(refused)).toEqual({ versionId: onlySent.version.id, state: 'SENT' });
    const unknown = await post('/confirmation-challenges', {
      versionIds: [first.version.id, '5b1b4f7e-0a52-4b0e-9f5b-9f3c1a2d7e10'],
    }).expect(404);
    expect(h.codeOf(unknown)).toBe('BUDGET.VERSION_NOT_FOUND');

    const ids = [first.version.id, second.version.id];
    const issued = await askCode(ids);
    const code = await decryptConfirmationCode(h.ctx, issued.challengeId);
    // The second is no longer waiting when the code comes back (as if it had been issued meanwhile).
    await h.makeCurrent(second.version.id);

    const late = await post('', { versionIds: ids, ...confirmationBody(issued, code) }).expect(409);

    expect(h.codeOf(late)).toBe('BUDGET_VERSION.NOT_AWAITING_ISSUE');
    expect(h.detailsOf(late)).toEqual({ versionId: second.version.id, state: 'APPROVED' });
    expect(await stateOf(first.version.id)).toBe('APPROVED_AWAITING_ISSUE');
    expect(await challengeRow(issued.challengeId)).toEqual({ attempts: 0, consumed_at: null });
  });

  it('AC-12: a version that waits to be issued counts towards the annual ceiling like a sent one', async () => {
    const year = h.year + 2;
    await h.ctx.sql.query(`UPDATE budget_cycles SET annual_ceiling_minor = $2 WHERE year = $1`, [year, 100 * M]);
    await awaiting(year);
    counter += 1;
    const unit = await h.departmentWithHead(`P-IS${counter}`);
    const proposal = await h.budgetProposed(unit.head, unit.department.unitId, undefined, year);
    const next = await h.built(proposal.id);

    expect(await h.ctx.app.get(BudgetFactsRepo, { strict: false }).allocatedOfYear(h.seed.organizationId, year)).toBe(
      BigInt(80 * M),
    );
    const over = await h.sendVersion(next.id).expect(409);

    expect(h.codeOf(over)).toBe('BUDGET_VERSION.OVER_CEILING');
    expect(h.detailsOf(over)).toMatchObject({ overBy: String(60 * M) });
  });

  it('issuing two Cost Centers while a transfer between them holds its locks does not deadlock (the lower id first)', async () => {
    const one = await awaiting();
    const two = await awaiting();
    const [lower, higher] = [one.department.unitId, two.department.unitId].sort();
    const issuing = await preparedIssuance(h.ctx, h.finance, [one.version.id, two.version.id]);
    // What a transfer between the two takes, in its order (`BudgetAdjustmentLockService`): the cycle, then the year of the lower id.
    const transfer = new Client({ connectionString: h.ctx.database.url });
    await transfer.connect();
    const yearOf = (costCenterId: string) =>
      transfer.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [
        budgetYearLockKey(costCenterId, h.year),
      ]);
    let pending: Promise<request.Response> | undefined;
    try {
      await transfer.query('BEGIN');
      await transfer.query('SELECT id FROM budget_cycles WHERE year = $1 FOR UPDATE', [h.year]);
      await yearOf(lower);
      pending = issuing().then((response) => response);
      await waitForLockWaiters(h.ctx.sql, 1);
      // An issuing that had taken the year of the higher id first would now close a circle, and PostgreSQL would end one of the two.
      await yearOf(higher);
      await transfer.query('COMMIT');
    } finally {
      await transfer.end();
    }

    expect((await pending).status).toBe(200);
    expect([await stateOf(one.version.id), await stateOf(two.version.id)]).toEqual(['APPROVED', 'APPROVED']);
  });
});
