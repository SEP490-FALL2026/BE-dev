import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { PrismaService } from '../../../src/infrastructure/database/prisma.service';
import { readYearStartFlags } from '../../../src/modules/budgets/commitment/commitment-flags.repo';
import { YearStartCommitmentsService } from '../../../src/modules/requests/year-start-commitments/year-start-commitments.service';
import { GroupHarness } from '../../support/group-harness';
import type { Person } from '../../support/request-harness';
import type { Unit } from '../../support/spend-harness';

const h = new GroupHarness();
const flag = 'APPROVED_DESPITE_CROSS_CHECK';
let planId: string;
let heldPlanId: string;
let counter = 0;
const db = () => h.ctx.app.get(PrismaService);
const approve = (employeeId: string) => ({ employeeId, decision: 'APPROVE' });

describe('W5a M2 commitment flags (PostgreSQL; no AI)', () => {
  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    planId = await h.planOf(await h.subscription(100));
    const plan = await db().plan.findUniqueOrThrow({ where: { id: planId } });
    heldPlanId = (
      await db().plan.create({
        data: { ...plan, id: randomUUID(), name: 'W5a flagged editor', normalizedName: 'w5a flagged editor' },
      })
    ).id;
    await h.groupTogether([planId, heldPlanId]);
  }, 300_000);
  afterAll(() => h.stop());
  const unit = async (): Promise<Unit> => {
    const made = await h.departmentWithHead(`W5A-FLAG-${++counter}`);
    await h.roomFor(made);
    return made;
  };
  const holding = async (person: Person) => {
    const id = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO license_assignments
      (id,organization_id,kind,source,plan_id,employee_id,account_identifier,normalized_account_identifier,valid_from,valid_from_basis,created_by_app_user_id)
      VALUES ($1,$2,'PERSONAL','REQUEST',$3,$4,$5,$5,'2020-01-10','ACTUAL',$6)`,
      [id, h.seed.organizationId, heldPlanId, person.employeeId, `${id}@acme.vn`, h.it1.appUserId],
    );
    return id;
  };
  const expire = (id: string) =>
    h.ctx.sql.query("UPDATE license_assignments SET valid_until='2020-01-11' WHERE id=$1", [id]);
  const rows = (id: string) => db().budgetCommitment.findMany({ where: { requestId: id }, orderBy: { year: 'asc' } });
  const spendOverrides = async (id: string) =>
    (await h.trail(id)).filter(
      (event) => event.action === 'ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN' && event.after.stepCode === '1.7',
    );
  const single = async (source: 'current' | 'need' | 'none') => {
    const u = await unit();
    const { id } = await h.sent(u.member, planId, { termMonths: 1 });
    const held = source === 'need' ? await holding(u.member) : null;
    await h
      .decide(
        id,
        { decision: 'APPROVE', ...(held ? { confirmations: [{ requestId: id, questionCode: '1.2-08' }] } : {}) },
        u.head.account,
      )
      .expect(200);
    if (held) await expire(held);
    await h.sendOn([id], u.head.account).expect(201);
    if (source === 'current') await holding(u.member);
    return { id, u };
  };
  const groupWithNeed = async (approveConflict: boolean, termMonths = 1) => {
    const u = await unit();
    const people = await h.colleagues(u, 3);
    const id = h.dataOf<{ request: { id: string } }>(
      await h.submitGroup(h.groupBody(planId, people, { termMonths }), people[0].account).expect(201),
    ).request.id;
    const held = await holding(people[1]);
    await h
      .decideLines(
        id,
        {
          lines: people.map((person) => approve(person.employeeId)),
          confirmations: [{ employeeId: people[1].employeeId, questionCode: '1.2-08' }],
        },
        u.head.account,
      )
      .expect(200);
    await expire(held);
    await h.sendOn([id], u.head.account).expect(201);
    await h
      .decideSpendLines(
        id,
        {
          lines: people.map((person, index) =>
            !approveConflict && index === 1
              ? { employeeId: person.employeeId, decision: 'REJECT', reason: 'Not needed' }
              : approve(person.employeeId),
          ),
        },
        h.boss.account,
      )
      .expect(200);
    return { id, u, people };
  };

  it.each(['current', 'need'] as const)(
    'persists a single approval flag from %s and masks it from Manager',
    async (source) => {
      const { id, u } = await single(source);
      if (source === 'current') {
        await h.decideSpend(id, { decision: 'APPROVE' }, h.boss.account).expect(422);
        expect(await rows(id)).toEqual([]);
      }
      await h
        .decideSpend(
          id,
          {
            decision: 'APPROVE',
            ...(source === 'current' ? { confirmations: [{ requestId: id, questionCode: '1.7-08' }] } : {}),
          },
          h.boss.account,
        )
        .expect(200);
      const committed = await rows(id);
      expect(committed).toHaveLength(1);
      expect(committed[0].flags).toEqual([flag]);
      const check = await db().requestBudgetCheckYear.findFirstOrThrow({
        where: { checkId: committed[0].snapshotCheckId ?? '' },
      });
      expect(committed[0].amountMinor).toBe(check.costMinor);
      const read = async (as: Parameters<GroupHarness['as']>[0]) =>
        h.dataOf<{ items: { flags: string[] }[] }>(
          await request(h.server())
            .get('/api/v1/budget-commitments')
            .query({ requestId: id })
            .set(h.as(as))
            .expect(200),
        ).items;
      const finance = await read(h.finance);
      const manager = await read(u.head.account);
      expect(finance).toHaveLength(1);
      expect(manager).toHaveLength(1);
      expect(finance[0].flags).toEqual([flag]);
      expect(manager[0].flags).toEqual([]);
      expect(await spendOverrides(id)).toHaveLength(source === 'current' ? 1 : 0);
    },
  );
  it('uses the M2 empty-array default for an ordinary approval', async () => {
    const { id } = await single('none');
    await h.decideSpend(id, { decision: 'APPROVE' }, h.boss.account).expect(200);
    expect((await rows(id))[0].flags).toEqual([]);
    const column = await h.ctx.sql.query<{
      data_type: string;
      udt_name: string;
      is_nullable: string;
      column_default: string;
    }>(
      "SELECT data_type,udt_name,is_nullable,column_default FROM information_schema.columns WHERE table_schema='public' AND table_name='budget_commitments' AND column_name='flags'",
    );
    expect(column.rows).toHaveLength(1);
    expect(column.rows[0]).toMatchObject({ data_type: 'ARRAY', udt_name: '_text', is_nullable: 'NO' });
    expect(column.rows[0].column_default).toContain('ARRAY[]');
  });
  it.each([false, true])(
    'group prior confirmation flags only a person approved at spend: %s',
    async (approveConflict) => {
      const { id, people } = await groupWithNeed(approveConflict);
      const committed = await rows(id);
      expect(committed).toHaveLength(1);
      expect(committed[0].flags).toEqual(approveConflict ? [flag] : []);
      expect(await spendOverrides(id)).toEqual([]);
      const shares = await h.shares(id);
      expect(new Set(shares.map((row) => row.employee_id)).size).toBe(approveConflict ? 3 : 2);
      if (!approveConflict) expect(shares.map((row) => row.employee_id)).not.toContain(people[1].employeeId);
    },
  );
  it('carries a current group confirmation in memory to the commitment before writing its checklist', async () => {
    const u = await unit();
    const people = await h.colleagues(u, 3);
    const id = await h.groupWaiting(u, planId, people, { termMonths: 1 });
    await holding(people[1]);
    await h
      .decideSpendLines(id, { lines: people.map((person) => approve(person.employeeId)) }, h.boss.account)
      .expect(422);
    expect(await rows(id)).toEqual([]);
    await h
      .decideSpendLines(
        id,
        {
          lines: people.map((person) => approve(person.employeeId)),
          confirmations: [{ employeeId: people[1].employeeId, questionCode: '1.7-08' }],
        },
        h.boss.account,
      )
      .expect(200);
    expect((await rows(id))[0].flags).toEqual([flag]);
    expect(await spendOverrides(id)).toHaveLength(1);
  });
  it('records the override audit but creates no commitment when the stored current-year fixture is zero', async () => {
    const u = await unit();
    const id = await h.paidRequest(u, planId, { amount: 0 });
    await holding(u.member);
    await h.sendOn([id], u.head.account).expect(201);
    try {
      await h
        .decideSpend(
          id,
          { decision: 'APPROVE', confirmations: [{ requestId: id, questionCode: '1.7-08' }] },
          h.boss.account,
        )
        .expect(200);
    } finally {
      h.thawAmounts();
    }
    expect(await rows(id)).toEqual([]);
    expect(await spendOverrides(id)).toHaveLength(1);
    expect(await h.audit('ACCESS_REQUEST.NO_CURRENT_YEAR_COMMITMENT', id)).toHaveLength(1);
  });
  it('persists a prior-need flag through the real year-start pass', async () => {
    const { id } = await groupWithNeed(true, 12);
    const rejected = await groupWithNeed(false, 12);
    const own = await unit();
    await holding(own.head);
    const oneStep = await h.sent(own.head, planId, { termMonths: 12 });
    expect(oneStep.routing.mode).toBe('ONE_STEP');
    await h
      .decideSpend(
        oneStep.id,
        {
          decision: 'APPROVE',
          confirmations: [{ requestId: oneStep.id, questionCode: '1.7-08' }],
        },
        h.boss.account,
      )
      .expect(200);
    expect((await rows(oneStep.id)).map((row) => row.flags)).toEqual([[flag]]);
    expect((await rows(rejected.id)).map((row) => row.flags)).toEqual([[]]);
    const year = h.next;
    await h.ctx.app.get(YearStartCommitmentsService).run(new Date(`${year}-01-01T01:00:00.000Z`));
    const created = await db().budgetCommitment.findMany({ where: { requestId: id, year } });
    expect(created).toHaveLength(1);
    expect(created[0].origin).toBe('YEAR_START');
    expect(created[0].flags).toEqual([flag]);
    expect((await rows(oneStep.id)).map((row) => ({ year: row.year, flags: row.flags }))).toEqual([
      { year: year - 1, flags: [flag] },
      { year, flags: [flag] },
    ]);
    expect((await rows(rejected.id)).map((row) => ({ year: row.year, flags: row.flags }))).toEqual([
      { year: year - 1, flags: [] },
      { year, flags: [] },
    ]);
  });
  it('R1b: copies the flag of the most recent earlier commitment, not only the one of the previous year', async () => {
    const u = await unit();
    const { id } = await h.sent(u.member, planId, { termMonths: 1 });
    const long = h.next + 30;
    const put = (year: number, flags: string[]) =>
      h.ctx.sql.query(
        `INSERT INTO budget_commitments (id, organization_id, request_id, cost_center_id, year, amount_minor, currency, state, flags, origin, unattached_reason)
         VALUES (gen_random_uuid(), $1, $2, $3, $4, 1000000, $5, 'HELD', $6::text[], 'YEAR_START', 'NO_BUDGET')`,
        [h.seed.organizationId, id, u.department.unitId, year, h.reporting, flags],
      );
    const read = async (beforeYear: number) => (await readYearStartFlags(db(), [id], beforeYear)).get(id);
    // Y-2 flagged and nothing for Y-1: the year Y is flagged.
    await put(long - 2, [flag]);
    expect(await read(long)).toEqual([flag]);
    // The earlier the commitment is, the later year it does not reach: nothing before Y-2 means the checklist fallback.
    expect(await read(long - 2)).toBeUndefined();
    // The most recent earlier commitment decides, even when it carries no flag.
    await put(long - 1, []);
    expect(await read(long)).toEqual([]);
    expect(await read(long - 1)).toEqual([flag]);
    // A commitment of the year being created or of a later year is not an earlier one.
    await put(long, [flag]);
    expect(await read(long)).toEqual([]);
  });
  it('R1b: a request with no commitment yet takes the flag from its confirmation through the year-start fallback', async () => {
    const { id } = await groupWithNeed(true, 12);
    expect((await rows(id)).map((row) => row.flags)).toEqual([[flag]]);
    // The commitment of the spend decision is taken away (the guards of the history tables are off for this one transaction), so the
    // pass finds none before the year it makes.
    await h.ctx.sql.query(
      `BEGIN;
       SET LOCAL session_replication_role = replica;
       DELETE FROM budget_commitment_months WHERE commitment_id IN (SELECT id FROM budget_commitments WHERE request_id = '${id}');
       DELETE FROM budget_commitments WHERE request_id = '${id}';
       COMMIT;`,
    );
    expect(await rows(id)).toEqual([]);
    expect((await readYearStartFlags(db(), [id], h.next)).has(id)).toBe(false);
    const year = h.next;
    await h.ctx.app.get(YearStartCommitmentsService).run(new Date(`${year}-01-01T01:00:00.000Z`));
    expect((await rows(id)).map((row) => ({ year: row.year, origin: row.origin, flags: row.flags }))).toEqual([
      { year, origin: 'YEAR_START', flags: [flag] },
    ]);
  });
});
