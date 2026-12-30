import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { BudgetsApi } from '../../../src/modules/budgets/public/budgets.api';
import { BlockAnnouncementService } from '../../../src/modules/personnel/departure-deadline/block-announcement.service';
import { SettledNextYearService } from '../../../src/modules/requests/late-grant/settled-next-year.service';
import { YearStartCommitmentsRepo } from '../../../src/modules/requests/year-start-commitments/year-start-commitments.repo';
import { YearStartCommitmentsService } from '../../../src/modules/requests/year-start-commitments/year-start-commitments.service';
import { insertPendingEvidence } from '../../support/evidence-file';
import { GroupHarness, type Colleague } from '../../support/group-harness';
import { k1Checklist } from '../../support/k1-checklist';
import { signPurchaseInvoice } from '../../support/purchase-invoice-signing';
import { pretendBusinessToday } from '../../support/pretend-today';
import type { Unit } from '../../support/spend-harness';

const h = new GroupHarness();

interface CommitmentRow {
  year: number;
  amount_minor: string;
  origin: string;
  seat_monthly_minor: string | null;
}

/**
 * The commitment of 01/01 is what the approval kept of the year after (`QĐ-111ak`, `QĐ-111k`, R-46, M-13), over the real approval: the
 * numbers are the fixed ones of T-RQ2 and T-XY1 (`SPEC` §8). The business day is pretended for the sending and the approval (15/11, 20/11)
 * and then for the pass (01/01 of the next year); the plans are priced by changing the subscription, as a price changes in the catalog.
 */
describe('the commitment of 01/01 is what the approval kept (T-RQ2 for 01/01, T-XY1, QĐ-111ak) over PostgreSQL', () => {
  let counter = 0;

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  beforeEach(async () => {
    // The year of the suite is done (as it is once its pass ran), and nothing is for the year that begins: the pass of a test is the first of it.
    await h.ctx.sql.query(
      `INSERT INTO year_start_commitment_runs (organization_id, year, started_at, completed_at)
       SELECT id, $1, now(), now() FROM organizations ON CONFLICT DO NOTHING`,
      [h.year],
    );
    await h.ctx.sql.query(`DELETE FROM year_start_commitment_runs WHERE year = $1`, [h.next]);
  });

  afterEach(() => jest.restoreAllMocks());

  /** A department with room in the budget of this year and the next, whose people are in it since 01/01 (the fixed days come before the real one). */
  const unit = async (): Promise<Unit> => {
    counter += 1;
    const made = await h.departmentWithHead(`P-KEPT${counter}`);
    await h.roomFor(made);
    const first = `${h.year}-01-01`;
    await h.ctx.sql.query(
      `UPDATE employees SET hire_date = $2 WHERE id IN (SELECT employee_id FROM employee_placements WHERE department_id = $1)`,
      [made.department.id, first],
    );
    await h.ctx.sql.query(`UPDATE employee_placements SET valid_from = $2 WHERE department_id = $1`, [
      made.department.id,
      first,
    ]);
    await h.ctx.sql.query(`UPDATE department_head_periods SET valid_from = $2 WHERE department_id = $1`, [
      made.department.id,
      first,
    ]);
    await h.setItAdminInCharge(made.department, { employeeId: h.it1.employeeId, account: h.it1 });

    return made;
  };
  const setPrice = async (subscriptionId: string, monthly: number) => {
    await h.ctx.sql.query(
      `UPDATE subscriptions SET unit_price_minor = $2, monthly_unit_price_minor = $2, price_reporting_minor = $2 WHERE id = $1`,
      [subscriptionId, monthly],
    );
    await h.ctx.sql.query(`UPDATE subscription_lines SET monthly_unit_price_minor = $2 WHERE subscription_id = $1`, [
      subscriptionId,
      monthly,
    ]);
  };
  /** A plan of that kind at that price a month, and the subscription that sets the price. */
  const planAt = async (kind: 'K1' | 'K2', monthly: number) => {
    const subscription = await h.subscription(100, kind);
    await setPrice(subscription, monthly);

    return { subscription, plan: await h.planOf(subscription) };
  };
  /**
   * The people of a department for a group: they are made on the real day, and the fixed days come after their start, so the hire date and
   * the day they belong to the department (`valid_from` of the placement, the real day of today) go back to 01/01 as `unit()` does for the
   * first ones. Left at the real day, the people belong to the department only from today and the days after 15/11 count them out.
   */
  const people = async (u: Unit, count: number): Promise<Colleague[]> => {
    const made = await h.colleagues(u, count);
    const ids = made.map((person) => person.employeeId);
    await h.ctx.sql.query(`UPDATE employees SET hire_date = $2 WHERE id = ANY($1::uuid[])`, [ids, `${h.year}-01-01`]);
    await h.ctx.sql.query(`UPDATE employee_placements SET valid_from = $2 WHERE employee_id = ANY($1::uuid[])`, [
      ids,
      `${h.year}-01-01`,
    ]);

    return made;
  };
  /** A request of the member for months of use (null: no end), sent on by the head and approved as spend by the approver on `day`. */
  const approvedOn = async (
    u: Unit,
    plan: string,
    termMonths: number | null | undefined,
    day: string,
  ): Promise<string> => {
    pretendBusinessToday(h.ctx.app, day);
    const sent = await h.sent(u.member, plan, { termMonths });
    await h.decide(sent.id, { decision: 'APPROVE' }, u.head.account).expect(200);
    await h.sendOn([sent.id], u.head.account).expect(201);
    await h.decideSpend(sent.id, { decision: 'APPROVE' }, h.boss.account).expect(200);

    return sent.id;
  };
  const kept = async (requestId: string) =>
    (
      await h.ctx.sql.query<{ amount_minor: string; next_year_amount_minor: string | null }>(
        `SELECT amount_minor::text, next_year_amount_minor::text FROM access_requests WHERE id = $1`,
        [requestId],
      )
    ).rows[0];
  const passOn = (day = `${h.next}-01-01`) => {
    pretendBusinessToday(h.ctx.app, day);

    return h.ctx.app.get(YearStartCommitmentsService, { strict: false }).run(new Date());
  };
  const rows = async (requestId: string): Promise<CommitmentRow[]> =>
    (
      await h.ctx.sql.query<CommitmentRow>(
        `SELECT year, amount_minor::text, origin::text, seat_monthly_minor::text
           FROM budget_commitments WHERE request_id = $1 AND year = $2`,
        [requestId, h.next],
      )
    ).rows;
  /** The group of these people for months of use, sent on and approved as spend on `day`, every person approved. */
  const groupApprovedOn = async (
    u: Unit,
    plan: string,
    group: readonly Colleague[],
    day: string,
    months = 9,
  ): Promise<string> => {
    pretendBusinessToday(h.ctx.app, day);
    const id = await h.groupWaiting(u, plan, group, { termMonths: months });
    await h
      .decideSpendLines(
        id,
        { lines: group.map((person) => ({ employeeId: person.employeeId, decision: 'APPROVE' })) },
        h.boss.account,
      )
      .expect(200);

    return id;
  };
  /** A seat of the group granted to the person by the IT Admin and carried out. */
  const granted = async (requestId: string, subscriptionId: string, person: Colleague): Promise<void> => {
    const task = h.dataOf<{ task: { id: string } }>(
      await h.grantLine({ requestId, subscriptionId, beneficiaryEmployeeId: person.employeeId }, h.it1).expect(201),
    ).task;
    await h.claim(task.id).expect(200);
    await h.complete(task.id, { evidence: 'Invited by work email' }).expect(200);
  };

  const grantMonthlyK1 = async (requestId: string, subscriptionId: string, day: string) => {
    pretendBusinessToday(h.ctx.app, day);
    const task = h.dataOf<{ task: { id: string } }>(
      await h.grantLine({ requestId, subscriptionId }, h.it1).expect(201),
    ).task;
    await h.claim(task.id).expect(200);
    await h.complete(task.id, { k1Checklist: k1Checklist('GRANT', 'Confirmed with the vendor') }).expect(200);
  };

  it('T-RQ2 (K1): ungranted on 01/01, holds nine months in the new year at the approved price', async () => {
    const u = await unit();
    const { subscription, plan } = await planAt('K1', 600_000);
    const id = await approvedOn(u, plan, 9, `${h.year}-11-15`);
    expect(await kept(id)).toEqual({ amount_minor: '1200000', next_year_amount_minor: '4200000' });

    await setPrice(subscription, 650_000);
    await passOn();

    expect(await rows(id)).toEqual([
      { year: h.next, amount_minor: '5400000', origin: 'YEAR_START', seat_monthly_minor: '600000' },
    ]);
  });

  it('T-RQ2 (K2): an ungranted twelve-month request holds twelve months in the new year at the approved price', async () => {
    const u = await unit();
    const { subscription, plan } = await planAt('K2', 375_000);
    const id = await approvedOn(u, plan, 12, `${h.year}-11-20`);
    expect(await kept(id)).toEqual({ amount_minor: '750000', next_year_amount_minor: '4125000' });

    await setPrice(subscription, 400_000);
    await passOn();

    expect(await rows(id)).toEqual([
      { year: h.next, amount_minor: '4500000', origin: 'YEAR_START', seat_monthly_minor: '375000' },
    ]);
  });

  // A request for a group is for a plan of a shared pool (`K2`, W3-02 calendar months): 9 months from 15/11 ends 14/08, so next year holds 8 calendar months (Jan..Aug).
  it('T-XY1: each of the three ungranted people holds ten approved calendar months on 01/01', async () => {
    const u = await unit();
    const { subscription, plan } = await planAt('K2', 600_000);
    const group = await people(u, 3);
    const id = await groupApprovedOn(u, plan, group, `${h.year}-11-15`);
    const lines = await h.ctx.sql.query<{ amount_minor: string }>(
      `SELECT amount_minor::text FROM access_request_line_amounts WHERE request_id = $1 AND budget_year = $2 AND NOT held`,
      [id, h.next],
    );
    expect(lines.rows.map((row) => row.amount_minor)).toEqual(['4800000', '4800000', '4800000']);
    expect((await kept(id)).next_year_amount_minor).toBe('14400000');

    await setPrice(subscription, 650_000);
    await passOn();

    expect((await rows(id)).map((row) => row.amount_minor)).toEqual(['18000000']);
  });

  async function monthHolds(id: string) {
    return (
      await h.ctx.sql.query<{ month: string; share: string; released: string }>(
        `SELECT m.month::text, m.share_minor::text AS share, m.released_minor::text AS released
         FROM budget_commitment_months m JOIN budget_commitments c ON c.id = m.commitment_id
        WHERE c.request_id = $1 AND c.year = $2 ORDER BY m.month`,
        [id, h.next],
      )
    ).rows;
  }

  async function openGrant(requestId: string, subscriptionId: string, day: string, employeeId?: string) {
    pretendBusinessToday(h.ctx.app, day);
    const task = h.dataOf<{ task: { id: string } }>(
      await h
        .grantLine({ requestId, subscriptionId, ...(employeeId ? { beneficiaryEmployeeId: employeeId } : {}) }, h.it1)
        .expect(201),
    ).task;
    await h.claim(task.id).expect(200);
    return task.id;
  }

  async function finishGrant(task: string, day: string) {
    pretendBusinessToday(h.ctx.app, day);
    await h.complete(task, { evidence: 'Invited by work email' }).expect(200);
  }

  async function finishRevocation(
    requestId: string,
    employeeId: string,
    day: string,
    body: object = {
      completion: 'ACCOUNT_REMOVED',
      evidence: 'Access removed',
    },
  ) {
    const taskId = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO provisioning_tasks (
         id, organization_id, assignment_id, kind, channel, max_attempts, created_by_system,
         default_responsible_employee_id, revocation_source
       )
       SELECT $1, a.organization_id, a.id, 'REVOKE', 'MANUAL', 3, true, $4, 'RETURN'
         FROM provisioning_tasks t JOIN license_assignments a ON a.id = t.assignment_id
        WHERE t.kind = 'GRANT' AND t.request_id = $2 AND a.employee_id = $3`,
      [taskId, requestId, employeeId, h.it1.employeeId],
    );
    await h.ctx.sql.query(
      "INSERT INTO provisioning_task_reasons (id, task_id, source, decided_role) VALUES (gen_random_uuid(), $1, 'RETURN', 'SYSTEM')",
      [taskId],
    );
    pretendBusinessToday(h.ctx.app, day);
    await h.claim(taskId).expect(200);
    const evidence = await insertPendingEvidence(h.ctx.sql, {
      organizationId: h.seed.organizationId,
      appUserId: h.it1.appUserId,
      purpose: 'PROVISIONING_EVIDENCE',
    });
    await request(h.server())
      .post(`/api/v1/provisioning-tasks/${taskId}/revocation-completion`)
      .set(h.as(h.it1))
      .send({ ...body, evidenceDocumentIds: [evidence] })
      .expect(200);
  }

  async function carries(u: Unit, requestId: string) {
    const response = await request(h.server())
      .get(`/api/v1/budget-cycles/${h.next}/carried-over?costCenterId=${u.department.unitId}`)
      .set(h.as(h.finance))
      .expect(200);
    const data = h.dataOf<{
      lateGrantCarries: { requestId: string; employeeId: string }[];
      items: { requestId: string; amount: unknown }[];
    }>(response);
    return {
      extra: data.lateGrantCarries.filter((row) => row.requestId === requestId),
      items: data.items.filter((row) => row.requestId === requestId),
    };
  }

  function contract(employeeId: string, endOn: string | null) {
    return h.ctx.sql.query(
      `UPDATE employees SET employment_type = CASE WHEN $2::date IS NULL THEN 'STAFF'::"EmploymentType"
                                                  ELSE 'INTERN'::"EmploymentType" END, contract_end_date = $2
        WHERE id = $1`,
      [employeeId, endOn],
    );
  }

  it.each([
    ['VD-F14e', 2, '11-01', '12-10', 1],
    ['VD-F14l', 2, '11-01', '11-05', 0],
    ['VD-F14m', 3, '11-15', '12-10', 3],
    ['VD-F14u', 2, '10-15', null, 3],
  ] as const)(
    '%s keeps the approved number of eligible months at the approved price',
    async (_code, months, approved, grantedOn, count) => {
      const u = await unit();
      const { subscription, plan } = await planAt('K2', 300_000);
      const id = await approvedOn(u, plan, months, `${h.year}-${approved}`);
      if (grantedOn) {
        const day = `${h.year}-${grantedOn}`;
        await finishGrant(await openGrant(id, subscription, day), day);
      }
      await setPrice(subscription, 350_000);
      await passOn();

      expect((await rows(id)).map(({ amount_minor }) => amount_minor)).toEqual(count ? [String(300_000 * count)] : []);
      expect(await monthHolds(id)).toEqual(
        Array.from({ length: count }, (_, index) => ({
          month: `${h.next}-0${index + 1}-01`,
          share: '300000',
          released: '0',
        })),
      );
    },
  );

  it('VD-F14g excludes a request to the end of the year from next-year settlement', async () => {
    const u = await unit();
    const { subscription, plan } = await planAt('K2', 300_000);
    const id = await approvedOn(u, plan, undefined, `${h.year}-11-01`);
    const grantedOn = `${h.year}-12-10`;
    await finishGrant(await openGrant(id, subscription, grantedOn), grantedOn);
    const today = `${h.next}-01-01`;
    await passOn(today);

    expect(await rows(id)).toEqual([]);
    expect((await carries(u, id)).extra).toEqual([]);

    // The December end date independently limits the amount to zero. Check that the request also stayed out of settlement.
    const repo = h.ctx.app.get(YearStartCommitmentsRepo, { strict: false });
    const settlement = h.ctx.app.get(SettledNextYearService, { strict: false });
    const runner = h.ctx.app.get(TransactionRunner, { strict: false });
    const projected = await runner.run(async (tx) => {
      const candidates = await repo.candidatesOfRequests(tx, [id]);
      expect(candidates.map(({ termUntilYearEnd }) => termUntilYearEnd)).toEqual([true]);
      return settlement.settledOf(candidates, { year: h.next, today }, tx);
    });
    expect(projected.of(id, u.member.employeeId)).toBeNull();
  });

  it.each([
    ['VD-F14f', false, '600000', '561290'],
    ['VD-F14n', true, '300000', '261290'],
  ] as const)(
    '%s gives back four January days for a grant completed on 05/01',
    async (_code, openInDecember, amount, held) => {
      const u = await unit();
      const { subscription, plan } = await planAt('K2', 300_000);
      const id = await approvedOn(u, plan, 2, `${h.year}-11-01`);
      const task = openInDecember ? await openGrant(id, subscription, `${h.year}-12-01`) : null;
      await passOn();
      const day = `${h.next}-01-05`;
      await finishGrant(task ?? (await openGrant(id, subscription, day)), day);

      expect((await rows(id)).map(({ amount_minor }) => amount_minor)).toEqual([amount]);
      const months = await monthHolds(id);
      expect(months[0]).toMatchObject({ month: `${h.next}-01-01`, released: '38710' });
      expect((BigInt(amount) - months.reduce((total, month) => total + BigInt(month.released), 0n)).toString()).toBe(
        held,
      );
    },
  );

  it.each([
    ['VD-F14i', false, '11-01'],
    ['VD-F14s', true, '11-15'],
  ] as const)(
    '%s uses the shortened contract when holding a seat in January',
    async (_code, grantedInDecember, approval) => {
      const u = await unit();
      const { subscription, plan } = await planAt('K2', 300_000);
      const id = await approvedOn(u, plan, 3, `${h.year}-${approval}`);
      if (!grantedInDecember) {
        pretendBusinessToday(h.ctx.app, `${h.year}-12-20`);
        expect((await carries(u, id)).items).toContainEqual(
          expect.objectContaining({ amount: { amount: '300000', currency: 'VND' } }),
        );
      }
      await contract(u.member.employeeId, `${h.next}-01-31`);
      if (grantedInDecember) {
        const day = `${h.year}-12-10`;
        await finishGrant(await openGrant(id, subscription, day), day);
      }
      await passOn();

      expect((await rows(id)).map(({ amount_minor }) => amount_minor)).toEqual(['300000']);
      expect(await monthHolds(id)).toEqual([{ month: `${h.next}-01-01`, share: '300000', released: '0' }]);
      const holds = await h.ctx.sql.query(
        'SELECT months, extra_months FROM year_start_seat_holds WHERE request_id = $1 AND budget_year = $2',
        [id, h.next],
      );
      expect(holds.rows).toEqual([{ months: 1, extra_months: 0 }]);
    },
  );

  it.each([
    ['VD-F14d/VD-F14o', false],
    ['VD-F14t', true],
  ] as const)('%s accounts for each December group seat separately', async (_code, revokeInDecember) => {
    const u = await unit();
    const { subscription, plan } = await planAt('K2', 300_000);
    const [late, early] = await people(u, 2);
    const id = await groupApprovedOn(u, plan, [late, early], `${h.year}-11-01`, 3);
    for (const [person, day] of [
      [early, `${h.year}-11-05`],
      [late, `${h.year}-12-10`],
    ] as const) {
      await finishGrant(await openGrant(id, subscription, day, person.employeeId), day);
    }
    if (revokeInDecember) await finishRevocation(id, late.employeeId, `${h.year}-12-20`);
    pretendBusinessToday(h.ctx.app, `${h.year}-12-25`);
    const extraPeople = revokeInDecember ? [] : [late.employeeId];
    expect((await carries(u, id)).extra.map(({ employeeId }) => employeeId)).toEqual(extraPeople);
    await passOn();
    expect((await carries(u, id)).extra.map(({ employeeId }) => employeeId)).toEqual(extraPeople);
    expect((await rows(id)).map(({ amount_minor }) => amount_minor)).toEqual([revokeInDecember ? '300000' : '900000']);
    if (revokeInDecember) return;

    const holds = await h.ctx.sql.query<{ employee_id: string; months: number }>(
      'SELECT employee_id, months FROM year_start_seat_holds WHERE request_id = $1 AND budget_year = $2',
      [id, h.next],
    );
    expect(holds.rows).toEqual(
      expect.arrayContaining([
        { employee_id: late.employeeId, months: 2 },
        { employee_id: early.employeeId, months: 1 },
      ]),
    );
    await finishRevocation(id, early.employeeId, `${h.next}-01-15`);
    expect(await monthHolds(id)).toEqual([
      { month: `${h.next}-01-01`, share: '600000', released: '164516' },
      { month: `${h.next}-02-01`, share: '300000', released: '0' },
    ]);
  });

  it('VD-S5d hides a revoked late grant and still shows the other late grant for the group', async () => {
    const u = await unit();
    const { subscription, plan } = await planAt('K2', 300_000);
    const group = await people(u, 2);
    const id = await groupApprovedOn(u, plan, group, `${h.year}-11-01`, 3);
    const grantedOn = `${h.year}-12-10`;
    for (const person of group) {
      await finishGrant(await openGrant(id, subscription, grantedOn, person.employeeId), grantedOn);
    }
    await passOn();
    expect((await carries(u, id)).extra).toHaveLength(2);

    await finishRevocation(id, group[0].employeeId, `${h.next}-01-15`);
    pretendBusinessToday(h.ctx.app, `${h.next}-01-16`);

    expect((await carries(u, id)).extra.map(({ employeeId }) => employeeId)).toEqual([group[1].employeeId]);
    const holds = await h.ctx.sql.query('SELECT employee_id FROM year_start_seat_holds WHERE request_id = $1', [id]);
    expect(holds.rows).toHaveLength(2);
  });

  it('VD-F14r releases only the January slice held for a beneficiary whose contract was later extended', async () => {
    const u = await unit();
    const { subscription, plan } = await planAt('K2', 300_000);
    const [capped, remaining] = await people(u, 2);
    const id = await groupApprovedOn(u, plan, [capped, remaining], `${h.year}-11-01`, 3);
    await contract(capped.employeeId, `${h.next}-01-31`);
    await passOn();
    expect((await rows(id)).map(({ amount_minor }) => amount_minor)).toEqual(['1200000']);
    await contract(capped.employeeId, null);
    const day = `${h.next}-01-05`;
    await finishGrant(await openGrant(id, subscription, day, capped.employeeId), day);
    await finishRevocation(id, capped.employeeId, `${h.next}-01-15`);
    expect(await monthHolds(id)).toEqual([
      { month: `${h.next}-01-01`, share: '600000', released: '203226' },
      { month: `${h.next}-02-01`, share: '300000', released: '0' },
      { month: `${h.next}-03-01`, share: '300000', released: '0' },
    ]);
  });

  it('VD-F14v reads the beneficiary hold after acquiring the commitment lock', async () => {
    const u = await unit();
    const { subscription, plan } = await planAt('K2', 300_000);
    const [capped, remaining] = await people(u, 2);
    await contract(capped.employeeId, `${h.year}-12-31`);
    const id = await groupApprovedOn(u, plan, [capped, remaining], `${h.year}-11-01`, 3);
    await contract(capped.employeeId, null);
    const grantedOn = `${h.year}-12-10`;
    await finishGrant(await openGrant(id, subscription, grantedOn, capped.employeeId), grantedOn);
    const budgets = h.ctx.app.get(BudgetsApi, { strict: false });
    const repo = h.ctx.app.get(YearStartCommitmentsRepo, { strict: false });
    const locked = budgets.lockSeatCommitments.bind(budgets);
    const progress = repo.advance.bind(repo);
    let enter!: (pid: number) => void;
    let resume!: () => void;
    const entered = new Promise<number>((resolve) => {
      enter = resolve;
    });
    const hold = new Promise<void>((resolve) => {
      resume = resolve;
    });
    let passPid: number | undefined;
    const revocationLock = jest.spyOn(budgets, 'lockSeatCommitments').mockImplementationOnce(async (...args) => {
      const [tx, requestIds] = args;
      expect(requestIds).toEqual([id]);
      const [{ pid }] = await tx.$queryRaw<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`;
      enter(pid);
      await hold;
      return locked(...args);
    });
    const passConnection = jest.spyOn(repo, 'advance').mockImplementation(async (...args) => {
      const [{ pid }] = await args[0].$queryRaw<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`;
      passPid = pid;
      return progress(...args);
    });

    const revoking = finishRevocation(id, capped.employeeId, `${h.next}-01-15`);
    void revoking.catch(() => undefined);
    try {
      const revokingPid = await Promise.race([
        entered,
        revoking.then(() => {
          throw new Error('Revocation completed before it asked for the commitment lock');
        }),
      ]);
      await passOn(`${h.next}-01-15`);
      expect(passPid).toEqual(expect.any(Number));
      expect(passPid).not.toBe(revokingPid);
      const holds = await h.ctx.sql.query(
        'SELECT employee_id, months FROM year_start_seat_holds WHERE request_id = $1 AND budget_year = $2',
        [id, h.next],
      );
      expect(holds.rows).toEqual(
        expect.arrayContaining([
          { employee_id: capped.employeeId, months: 1 },
          { employee_id: remaining.employeeId, months: 3 },
        ]),
      );
      resume();
      await revoking;
    } finally {
      resume();
      passConnection.mockRestore();
      revocationLock.mockRestore();
      await revoking.catch(() => undefined);
    }

    expect(await monthHolds(id)).toEqual([
      { month: `${h.next}-01-01`, share: '600000', released: '164516' },
      { month: `${h.next}-02-01`, share: '300000', released: '0' },
      { month: `${h.next}-03-01`, share: '300000', released: '0' },
    ]);
  });

  it.each(['before', 'after'] as const)(
    'VD-F9c keeps the same one-day release when the January grant finishes %s the pass',
    async (order) => {
      const u = await unit();
      const { subscription, plan } = await planAt('K2', 100_000);
      const id = await approvedOn(u, plan, 12, `${h.year}-12-01`);
      const day = `${h.next}-01-02`;
      if (order === 'after') await passOn();
      await finishGrant(await openGrant(id, subscription, day), day);
      if (order === 'before') await passOn(day);

      expect((await rows(id)).map(({ origin, amount_minor }) => [origin, amount_minor])).toEqual([
        ['YEAR_START', '1200000'],
      ]);
      const months = await monthHolds(id);
      expect(months.reduce((held, month) => held + BigInt(month.share) - BigInt(month.released), 0n)).toBe(1_196_774n);
    },
  );

  it.each([
    ['VD-F14z', null, '02-20', '02-25', '03-19', '693548'],
    ['VD-F14z2', '12-10', '12-10', '12-15', '01-09', null],
  ] as const)(
    '%s limits a monthly K1 refund to unused days covered by the commitment',
    async (_code, beforePass, grantDate, revokeDate, paidDate, release) => {
      const u = await unit();
      const { subscription, plan } = await planAt('K1', 500_000);
      const id = await approvedOn(u, plan, 3, `${h.year}-11-01`);
      if (!beforePass) await passOn();
      await grantMonthlyK1(id, subscription, `${beforePass ? h.year : h.next}-${grantDate}`);
      await finishRevocation(id, u.member.employeeId, `${beforePass ? h.year : h.next}-${revokeDate}`, {
        completion: 'RENEWAL_CANCELLED',
        accessState: 'UNTIL_PAID_END',
        paidThroughOn: `${h.next}-${paidDate}`,
        k1Checklist: k1Checklist('STILL_EMPLOYED', 'Confirmed with vendor'),
      });
      if (beforePass) await passOn();

      const result = await h.ctx.sql.query(
        `SELECT amount_minor::text AS amount, released_minor::text AS released,
              (amount_minor - released_minor)::text AS held
         FROM budget_commitments WHERE request_id = $1 AND year = $2`,
        [id, h.next],
      );
      expect(result.rows).toEqual(release ? [{ amount: '1500000', released: release, held: '806452' }] : []);
    },
  );

  it('VD-F14z3 counts a signed December K1 invoice as a used month when the grant completes in January', async () => {
    const u = await unit();
    const { subscription, plan } = await planAt('K1', 500_000);
    const id = await approvedOn(u, plan, 3, `${h.year}-11-01`);
    const task = await openGrant(id, subscription, `${h.year}-12-28`);
    const signedOn = `${h.year}-12-30`;
    pretendBusinessToday(h.ctx.app, signedOn);
    const document = await insertPendingEvidence(h.ctx.sql, {
      organizationId: h.seed.organizationId,
      appUserId: h.it1.appUserId,
      purpose: 'PURCHASE_DOCUMENT',
    });
    const invoice = h.dataOf<{ id: string }>(
      await request(h.server())
        .post('/api/v1/purchase-invoices')
        .set(h.as(h.it1))
        .send({
          link: { requestId: id },
          vendorInvoiceNumber: `F14Z3-${randomUUID()}`,
          issuedOn: signedOn,
          servicePeriodMonth: `${h.year}-12`,
          quantity: 1,
          unitPriceOriginal: { amount: '500000', currency: 'VND' },
          netAmount: { amount: '500000' },
          paymentSource: 'COMPANY_CARD',
          documentIds: [document],
        })
        .expect(201),
    );
    await signPurchaseInvoice(h, invoice.id, h.finance).then((response) => expect(response.status).toBe(201));
    await passOn();
    pretendBusinessToday(h.ctx.app, `${h.next}-01-05`);
    await h.complete(task, { k1Checklist: k1Checklist('GRANT', 'Confirmed with the vendor') }).expect(200);

    const commitments = await h.ctx.sql.query(
      `SELECT year, amount_minor::text AS amount, applied_minor::text AS applied,
              released_minor::text AS released, (amount_minor - applied_minor - released_minor)::text AS held
         FROM budget_commitments WHERE request_id = $1 ORDER BY year`,
      [id],
    );
    expect(commitments.rows).toEqual([
      { year: h.year, amount: '1000000', applied: '500000', released: '500000', held: '0' },
      { year: h.next, amount: '1000000', applied: '0', released: '0', held: '1000000' },
    ]);
  });

  it.each(['before', 'after'] as const)(
    'VD-F9d releases the old department commitment when a transfer takes effect %s the pass',
    async (order) => {
      const u = await unit();
      const destination = await unit();
      const { subscription, plan } = await planAt('K2', 300_000);
      const id = await approvedOn(u, plan, 3, `${h.year}-11-01`);
      const grantedOn = `${h.year}-12-10`;
      await finishGrant(await openGrant(id, subscription, grantedOn), grantedOn);
      const day = `${h.next}-01-01`;
      const transfer = async () => {
        pretendBusinessToday(h.ctx.app, day);
        await request(h.server())
          .post('/api/v1/department-transfers')
          .set('Authorization', `Bearer ${h.admin}`)
          .send({
            employeeId: u.member.employeeId,
            toDepartmentId: destination.department.id,
            effectiveOn: day,
            groundsNote: 'Employee transferred to a different department',
          })
          .expect(201);
      };

      if (order === 'before') await transfer();
      await passOn(day);
      if (order === 'after') await transfer();

      const old = await h.ctx.sql.query(
        `SELECT COALESCE(sum(amount_minor - released_minor - applied_minor), 0)::text AS held
         FROM budget_commitments WHERE request_id = $1 AND year = $2 AND cost_center_id = $3`,
        [id, h.next, u.department.unitId],
      );
      expect(old.rows).toEqual([{ held: '0' }]);
    },
  );

  it.each([
    ['VD-S3', 'transfer', true, '1500000'],
    ['VD-S3', 'transfer', false, '900000'],
    ['VD-F14p / VD-S3', 'departure', true, '1500000'],
    ['VD-F14p / VD-S3', 'departure', false, '900000'],
  ] as const)(
    '%s %s shows the actual cancellation refund (old commitment held = %s)',
    async (_code, kind, held, amountMinor) => {
      const u = await unit();
      const destination = kind === 'transfer' ? await unit() : null;
      const { plan } = await planAt('K2', 300_000);
      const group = await people(u, 2);
      const id = await groupApprovedOn(u, plan, group, `${h.year}-11-01`, 3);
      const employeeId = group[0].employeeId;
      await passOn();

      const day = `${h.next}-01-05`;
      pretendBusinessToday(h.ctx.app, day);
      if (!held) {
        const budgets = h.ctx.app.get(BudgetsApi, { strict: false });
        const runner = h.ctx.app.get(TransactionRunner, { strict: false });
        await runner.run((tx) =>
          budgets.releaseForRequest(tx, {
            requestId: id,
            reason: 'REQUEST_CANCELLED',
            now: new Date(),
            amounts: [{ year: h.year, amountMinor: 1_200_000n }],
          }),
        );
      }
      const releaseRows = () =>
        h.ctx.sql.query<{ year: number; released: string }>(
          'SELECT year, released_minor::text AS released FROM budget_commitments WHERE request_id = $1 ORDER BY year',
          [id],
        );
      const before = (await releaseRows()).rows;
      const groundsNote = 'Change recorded by Human Resources';
      const body = destination
        ? { employeeId, toDepartmentId: destination.department.id, effectiveOn: day, groundsNote }
        : { employeeId, lastWorkingDay: day, accessBlockMode: 'BLOCK_NOW', groundsNote };
      const path = destination ? '/api/v1/department-transfers' : '/api/v1/offboarding-cases';
      const submit = (route: string) =>
        request(h.server()).post(route).set('Authorization', `Bearer ${h.admin}`).send(body);
      const preview = h.dataOf<{ commitmentToRelease: unknown[] }>(await submit(`${path}/preview`).expect(200));

      expect((await releaseRows()).rows).toEqual(before);
      await submit(path).expect(201);
      if (kind === 'departure') await h.ctx.app.get(BlockAnnouncementService, { strict: false }).announce();
      const after = (await releaseRows()).rows;
      expect(after.map((row, index) => (BigInt(row.released) - BigInt(before[index].released)).toString())).toEqual([
        held ? '600000' : '0',
        '900000',
      ]);
      expect(await monthHolds(id)).toEqual(
        ['01', '02', '03'].map((month) => ({ month: `${h.next}-${month}-01`, share: '600000', released: '300000' })),
      );
      expect(preview.commitmentToRelease).toEqual([{ currency: 'VND', amountMinor }]);
    },
  );

  it('VD-F14 carries the delayed December grant into January at its approved price', async () => {
    const u = await unit();
    const { subscription, plan } = await planAt('K2', 300_000);
    const id = await approvedOn(u, plan, 3, `${h.year}-11-01`);
    const dayGranted = `${h.year}-12-10`;
    pretendBusinessToday(h.ctx.app, dayGranted);
    const task = h.dataOf<{ task: { id: string } }>(
      await h.grantLine({ requestId: id, subscriptionId: subscription }, h.it1).expect(201),
    ).task;
    await h.claim(task.id).expect(200);
    await h.complete(task.id, { evidence: 'Invited by work email' }).expect(200);
    const approval = await h.ctx.sql.query<{ cost_center_id: string; released_minor: string }>(
      `SELECT cost_center_id, released_minor::text FROM budget_commitments WHERE request_id = $1 AND year = $2`,
      [id, h.year],
    );
    expect(approval.rows[0].released_minor).toBe('387097');
    const carried = () =>
      request(h.server())
        .get(`/api/v1/budget-cycles/${h.next}/carried-over?costCenterId=${approval.rows[0].cost_center_id}`)
        .set(h.as(h.finance))
        .expect(200);
    const extra = {
      requestId: id,
      employeeId: u.member.employeeId,
      extraMonths: 1,
      amount: { amount: '300000', currency: 'VND' },
      grantedOn: dayGranted,
    };
    const projected = h.dataOf<{
      lateGrantCarries: unknown[];
      items: { requestId: string; amount: { amount: string } }[];
      totals: { approved: { amount: string } };
    }>(await carried());
    expect(projected.lateGrantCarries).toContainEqual(extra);
    expect(projected.items.map(({ requestId }) => requestId)).toEqual([id]);
    expect(projected.totals.approved.amount).toBe(projected.items[0].amount.amount);
    const detail = await request(h.server())
      .get(`/api/v1/access-requests/${id}`)
      .set(h.as(u.member.account))
      .expect(200);
    expect(h.dataOf<{ request: { cost: unknown } }>(detail).request.cost).toMatchObject({
      currentYear: { amount: { amount: '300000' } },
      nextYear: { amount: { amount: '600000' } },
    });
    await passOn();
    expect(await rows(id)).toEqual([
      { year: h.next, amount_minor: '600000', origin: 'YEAR_START', seat_monthly_minor: '300000' },
    ]);
    const holds = await h.ctx.sql.query(
      `SELECT months, extra_months, monthly_minor::text, granted_on::text
         FROM year_start_seat_holds WHERE request_id = $1 AND budget_year = $2`,
      [id, h.next],
    );
    expect(holds.rows).toEqual([{ months: 2, extra_months: 1, monthly_minor: '300000', granted_on: dayGranted }]);
    expect(h.dataOf<{ lateGrantCarries: unknown[] }>(await carried()).lateGrantCarries).toEqual([extra]);
    await expect(
      h.ctx.sql.query('UPDATE year_start_seat_holds SET months = 3 WHERE request_id = $1 AND budget_year = $2', [
        id,
        h.next,
      ]),
    ).rejects.toMatchObject({ code: '55000', constraint: 'year_start_seat_holds_immutable' });
  });

  it.each(['before', 'after'] as const)(
    'VD-F14c keeps the same January release when the grant completes %s the pass',
    async (sequence) => {
      const u = await unit();
      const { subscription, plan } = await planAt('K2', 300_000);
      const id = await approvedOn(u, plan, 3, `${h.year}-11-01`);
      await setPrice(subscription, 350_000);
      if (sequence === 'after') await passOn();
      const dayGranted = `${h.next}-01-05`;
      pretendBusinessToday(h.ctx.app, dayGranted);
      const task = h.dataOf<{ task: { id: string } }>(
        await h.grantLine({ requestId: id, subscriptionId: subscription }, h.it1).expect(201),
      ).task;
      await h.claim(task.id).expect(200);
      await h.complete(task.id, { evidence: 'Invited by work email' }).expect(200);
      if (sequence === 'before') await passOn(dayGranted);

      expect(await rows(id)).toEqual([
        { year: h.next, amount_minor: '900000', origin: 'YEAR_START', seat_monthly_minor: '300000' },
      ]);
      const months = await h.ctx.sql.query(
        `SELECT m.month::text, m.share_minor::text, m.released_minor::text
         FROM budget_commitment_months m JOIN budget_commitments c ON c.id = m.commitment_id
        WHERE c.request_id = $1 AND c.year = $2 ORDER BY m.month`,
        [id, h.next],
      );
      expect(months.rows).toEqual([
        { month: `${h.next}-01-01`, share_minor: '300000', released_minor: '38710' },
        { month: `${h.next}-02-01`, share_minor: '300000', released_minor: '0' },
        { month: `${h.next}-03-01`, share_minor: '300000', released_minor: '0' },
      ]);
    },
  );

  it.each([
    { label: 'VD-F14w December', grantMonth: '12-10', release: '500000', next: '1000000', grantFirst: true },
    {
      label: 'VD-F14x January before the pass',
      grantMonth: '01-05',
      release: '1000000',
      next: '1500000',
      grantFirst: true,
    },
    {
      label: 'VD-F14x January after the pass',
      grantMonth: '01-05',
      release: '1000000',
      next: '1500000',
      grantFirst: false,
    },
  ])('$label uses the approved K1 monthly price and returns only the unused approval months', async (scenario) => {
    const u = await unit();
    const { subscription, plan } = await planAt('K1', 500_000);
    const id = await approvedOn(u, plan, 3, `${h.year}-11-01`);
    expect(await kept(id)).toEqual({ amount_minor: '1000000', next_year_amount_minor: '500000' });
    const december = scenario.grantMonth.startsWith('12-');
    const grantedOn = `${december ? h.year : h.next}-${scenario.grantMonth}`;
    if (!december) await setPrice(subscription, 650_000);
    if (!scenario.grantFirst) await passOn();
    await grantMonthlyK1(id, subscription, grantedOn);
    if (scenario.grantFirst) await passOn(december ? undefined : grantedOn);

    const result = await h.ctx.sql.query(
      'SELECT year, amount_minor::text, released_minor::text, seat_monthly_minor::text FROM budget_commitments WHERE request_id = $1 ORDER BY year',
      [id],
    );
    expect(result.rows).toEqual([
      { year: h.year, amount_minor: '1000000', released_minor: scenario.release, seat_monthly_minor: '500000' },
      { year: h.next, amount_minor: scenario.next, released_minor: '0', seat_monthly_minor: '500000' },
    ]);
  });

  it('T-XY1: the same group, granted, one person leaves (their seat is closed before 31/12): 01/01 holds 2 × 4.800.000 = 9.600.000', async () => {
    const u = await unit();
    const { subscription, plan } = await planAt('K2', 600_000);
    const group = await people(u, 3);
    const id = await groupApprovedOn(u, plan, group, `${h.year}-11-15`);
    for (const person of group) await granted(id, subscription, person);
    // The person who leaves: their seat is closed the day after it began, long before 31/12.
    await h.ctx.sql.query(
      `UPDATE license_assignments SET valid_until = valid_from + 1
        WHERE employee_id = $2 AND id IN (SELECT assignment_id FROM provisioning_tasks WHERE request_id = $1)`,
      [id, group[2].employeeId],
    );
    await setPrice(subscription, 650_000);

    await passOn();

    expect((await rows(id)).map((row) => row.amount_minor)).toEqual(['9600000']);
  });

  it('B1A-04: one person of the group has their seat closed in March, before the term the approval counted: 01/01 holds their months to the day it closes at the price of the approval (3 × 600.000), not at the price of 01/01 (650.000)', async () => {
    const u = await unit();
    const { subscription, plan } = await planAt('K2', 600_000);
    const group = await people(u, 3);
    const id = await groupApprovedOn(u, plan, group, `${h.year}-11-15`);
    for (const person of group) await granted(id, subscription, person);
    // The seat of the third person closes on 31/03 of the year that begins; the term of the approval ran to 14/08 (9 months from 15/11).
    await h.ctx.sql.query(
      `UPDATE license_assignments SET valid_until = $3::date
        WHERE employee_id = $2 AND id IN (SELECT assignment_id FROM provisioning_tasks WHERE request_id = $1)`,
      [id, group[2].employeeId, `${h.next}-04-01`],
    );
    await setPrice(subscription, 650_000);

    await passOn();

    // 2 × 4.800.000 kept (W3-02 8 calendar months), and January to March at 600.000 for the one who closes; never 3 × 650.000.
    expect((await rows(id)).map((row) => row.amount_minor)).toEqual([String(2n * 4_800_000n + 3n * 600_000n)]);
  });

  it('B1A-01: a request approved in dollars by an older release is not counted by the number it kept (14.000 cents are not 14.000 dong): the months at the price of 01/01, and the audit trail says so', async () => {
    const u = await unit();
    const { subscription, plan } = await planAt('K1', 600_000);
    const id = await approvedOn(u, plan, 9, `${h.year}-11-15`);
    // An older release approved it in dollars: 7 months at 20.00 a month is 14.000 cents of the year after.
    await h.ctx.sql.query(
      `UPDATE access_requests SET amount_currency = 'USD', next_year_amount_minor = 14000 WHERE id = $1`,
      [id],
    );
    await setPrice(subscription, 650_000);

    await passOn();

    expect((await rows(id)).map((row) => row.amount_minor)).toEqual([String(9 * 650_000)]);
    const events = await h.ctx.sql.query<{ after: { currency: string; savedMinor: string; year: number } }>(
      `SELECT after FROM audit_events WHERE action = 'BUDGET_COMMITMENT.YEAR_START_SAVED_AMOUNT_IGNORED' AND resource_id = $1`,
      [id],
    );
    expect(events.rows.map((row) => row.after)).toEqual([
      expect.objectContaining({ currency: 'USD', savedMinor: '14000', year: h.next }),
    ]);
  });

  it('B1A-01: a person of a group whose kept line an older release wrote in dollars is counted by the months of their seat at the price of 01/01, the others by their kept line, and the audit trail names the person', async () => {
    const u = await unit();
    const { subscription, plan } = await planAt('K2', 600_000);
    const group = await people(u, 3);
    const id = await groupApprovedOn(u, plan, group, `${h.year}-11-15`);
    // The line of the last person is an older release's: 7 months at 20.00 a month, 14.000 cents. The table refuses a change of a line, so the
    // trigger that guards it is off for this one statement.
    await h.ctx.sql.query(
      `BEGIN;
       ALTER TABLE access_request_line_amounts DISABLE TRIGGER access_request_line_amounts_no_change;
       UPDATE access_request_line_amounts SET currency = 'USD', amount_minor = 14000
        WHERE request_id = '${id}' AND employee_id = '${group[2].employeeId}' AND budget_year = ${h.next} AND NOT held;
       ALTER TABLE access_request_line_amounts ENABLE TRIGGER access_request_line_amounts_no_change;
       COMMIT;`,
    );
    await setPrice(subscription, 650_000);

    await passOn();

    // Two people keep 4.800.000 each (W3-02 8 calendar months); the third is counted by the 9 months of use from 01/01 at 650.000, nothing of the 14.000 cents.
    expect((await rows(id)).map((row) => row.amount_minor)).toEqual([String(2 * 4_800_000 + 9 * 650_000)]);
    const events = await h.ctx.sql.query<{
      after: { employeeId: string; currency: string; savedMinor: string; year: number };
    }>(
      `SELECT after FROM audit_events WHERE action = 'BUDGET_COMMITMENT.YEAR_START_SAVED_AMOUNT_IGNORED' AND resource_id = $1`,
      [id],
    );
    expect(events.rows.map((row) => row.after)).toEqual([
      expect.objectContaining({
        employeeId: group[2].employeeId,
        currency: 'USD',
        savedMinor: '14000',
        year: h.next,
      }),
    ]);
  });

  it('QĐ-111ak: a request of an older release, which kept nothing, is counted by the months to the end of its seat at the price of 01/01', async () => {
    const u = await unit();
    const { subscription, plan } = await planAt('K1', 600_000);
    const id = await approvedOn(u, plan, 9, `${h.year}-11-15`);
    // An older release kept no number of the year after, and ended the right on the day it named.
    await h.ctx.sql.query(
      `UPDATE access_requests SET next_year_amount_minor = NULL, term_months = NULL, expected_end_date = $2 WHERE id = $1`,
      [id, `${h.next}-03-31`],
    );
    await setPrice(subscription, 650_000);

    await passOn();

    expect((await rows(id)).map((row) => row.amount_minor)).toEqual([String(3 * 650_000)]);
  });

  it('F14 holds nothing in the new year when the monthly K1 approval kept no amount and all approved months began before January', async () => {
    const u = await unit();
    const { subscription, plan } = await planAt('K1', 600_000);
    const id = await approvedOn(u, plan, 3, `${h.year}-11-16`);
    const task = h.dataOf<{ task: { id: string } }>(
      await h.grantLine({ requestId: id, subscriptionId: subscription }, h.it1).expect(201),
    ).task;
    await h.claim(task.id).expect(200);
    await h.complete(task.id, { k1Checklist: k1Checklist('GRANT', 'Confirmed with the vendor') }).expect(200);
    await h.ctx.sql.query('UPDATE access_requests SET next_year_amount_minor = NULL WHERE id = $1', [id]);

    await passOn();

    expect(await rows(id)).toEqual([]);
  });

  it('non-term-limited request keeps its approval price (100.000/month -> 1.200.000) across both year 1 and year 2 even when catalog price rises to 120.000', async () => {
    const u = await unit();
    const { subscription, plan } = await planAt('K2', 100_000);
    const id = await approvedOn(u, plan, 12, `${h.year}-11-20`);
    // Simulate a legacy pre-D1 open-ended request with saved next-year amount of 12 × 100.000.
    await h.ctx.sql.query(
      `UPDATE access_requests SET term_until_year_end = false, term_months = NULL, expected_end_date = NULL, next_year_amount_minor = 1200000 WHERE id = $1`,
      [id],
    );
    expect(await kept(id)).toEqual({ amount_minor: '200000', next_year_amount_minor: '1200000' });

    await setPrice(subscription, 120_000);
    await passOn(`${h.next}-01-01`);
    await passOn(`${h.next + 1}-01-01`);

    const committed = await h.ctx.sql.query<CommitmentRow>(
      `SELECT year, amount_minor::text, origin::text, seat_monthly_minor::text
         FROM budget_commitments WHERE request_id = $1 AND origin = 'YEAR_START' ORDER BY year`,
      [id],
    );
    expect(committed.rows).toEqual([
      { year: h.next, amount_minor: '1200000', origin: 'YEAR_START', seat_monthly_minor: '100000' },
      { year: h.next + 1, amount_minor: '1200000', origin: 'YEAR_START', seat_monthly_minor: '100000' },
    ]);
  });
});
