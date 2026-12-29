import request from 'supertest';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { SeatLedgerApi } from '../../../src/modules/catalog/public/seat-ledger.api';
import type { ApiAccount } from '../../support/api-accounts';
import { buildActivatedAccount } from '../../support/builders/account.builder';
import { Barrier } from '../../support/concurrency-harness';
import { insertPendingEvidence } from '../../support/evidence-file';
import { GroupHarness } from '../../support/group-harness';
import { withSubstitute } from '../../support/it-substitute';
import { pretendBusinessToday } from '../../support/pretend-today';
import type { Person } from '../../support/request-harness';
import type { Unit } from '../../support/spend-harness';

const h = new GroupHarness();
const DAY = `${h.year}-07-15`;
const PERIOD_START = `${h.year}-07-01`;

interface PreparedRequest {
  requestId: string;
  employeeId: string;
}

const isDeadlockError = (error: unknown): boolean => {
  if (!error || typeof error !== 'object') return false;
  const record = error as { code?: unknown; meta?: { driverAdapterError?: { cause?: { originalCode?: unknown } } } };
  return record.code === '40P01' || record.meta?.driverAdapterError?.cause?.originalCode === '40P01';
};

/**
 * SPEC-D6-M M2 concurrency (`VD-M2d`, `VD-M2j`), real PostgreSQL, real Request gate (`GroupHarness` extends `SpendHarness`).
 */
describe('Batch seat purchase concurrency (SPEC M2 VD-M2d & VD-M2j, real PostgreSQL)', () => {
  let uMain: Unit;
  let it2: ApiAccount;
  let m2jSubId: string;
  let m2jLineId: string;
  const m2jRounds: PreparedRequest[][] = [];

  const onDay = async <T>(day: string, run: () => Promise<T>): Promise<T> => {
    const clockSpy = pretendBusinessToday(h.ctx.app, day);
    const todaySpy = jest.spyOn(h, 'today').mockReturnValue(day);
    try {
      return await run();
    } finally {
      todaySpy.mockRestore();
      clockSpy.mockRestore();
    }
  };

  const k2ZeroLine = async (): Promise<{ subscriptionId: string; planId: string; lineId: string }> => {
    const subscriptionId = await h.subscription(0, 'K2', { startDate: PERIOD_START });
    const planId = await h.planOf(subscriptionId);
    const { rows } = await h.ctx.sql.query<{ id: string; ledger_opened_on: string | null }>(
      `SELECT id, ledger_opened_on::text FROM subscription_lines WHERE subscription_id = $1 AND plan_id = $2`,
      [subscriptionId, planId],
    );
    const lineId = rows[0].id;
    if (rows[0].ledger_opened_on === null) {
      const ledger = h.ctx.app.get(SeatLedgerApi, { strict: false });
      await h.ctx.app
        .get(TransactionRunner)
        .run((tx) => ledger.openLines(tx, { lines: [{ lineId, quantity: 0, effectiveOn: PERIOD_START }] }));
    }
    return { subscriptionId, planId, lineId };
  };

  const makePerson = async (prefix: string): Promise<Person> => {
    const person = await h.colleague(uMain, prefix);
    await h.ctx.sql.query(`UPDATE employees SET hire_date = $2::date WHERE id = $1`, [person.employeeId, PERIOD_START]);
    return person;
  };

  const approvedFor = async (person: Person, planId: string): Promise<string> => {
    const sent = await h.sent(person, planId, { termMonths: 1 });
    await h.decide(sent.id, { decision: 'APPROVE' }, uMain.head.account).expect(200);
    await h.setPayments(sent.id, { amount: 1_000_000, year: h.year });
    await h.sendOn([sent.id], uMain.head.account).expect(201);
    await h.decideSpend(sent.id, { decision: 'APPROVE' }, h.boss.account).expect(200);
    return sent.id;
  };

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    it2 = await buildActivatedAccount(h.ctx, h.seed, { code: 'E-IT-M2C', email: 'it-m2c@acme.vn', role: 'IT_ADMIN' });
    await onDay(DAY, async () => {
      uMain = await h.departmentWithHead('P-M2C');
      await h.setItAdminInCharge(uMain.department, { employeeId: h.it1.employeeId, account: h.it1 });
      await h.roomFor(uMain);

      // PLAN-D6-M: pre-seed 60 approved requests (20 rounds x 3 people) in beforeAll for VD-M2j.
      const pool = await k2ZeroLine();
      m2jSubId = pool.subscriptionId;
      m2jLineId = pool.lineId;
      for (let r = 0; r < 20; r += 1) {
        const round: PreparedRequest[] = [];
        for (let k = 0; k < 3; k += 1) {
          const person = await makePerson(`M2J${r}P${k}`);
          const requestId = await approvedFor(person, pool.planId);
          round.push({ requestId, employeeId: person.employeeId });
        }
        m2jRounds.push(round);
      }
    });
  }, 300000);

  afterAll(async () => {
    await h.stop();
  });

  it('VD-M2d: two IT Admins buy for the same waiting person simultaneously -> one 201, one 422 ITEM_NOT_PENDING, 1 ledger row, 1 task', async () => {
    await onDay(DAY, async () => {
      const { planId, lineId } = await k2ZeroLine();
      const p1 = await makePerson('M2D1');
      const r1 = await approvedFor(p1, planId);

      await withSubstitute(h, uMain.department.id, it2.employeeId, 'Concurrent buyer', async () => {
        const barrier = new Barrier(2);
        const send = async (account: ApiAccount) => {
          const docId = await insertPendingEvidence(h.ctx.sql, {
            organizationId: h.seed.organizationId,
            appUserId: account.appUserId,
            purpose: 'SEAT_CHANGE_EVIDENCE',
          });
          await barrier.wait();
          return request(h.server())
            .post(`/api/v1/subscription-lines/${lineId}/purchases`)
            .set(h.as(account))
            .send({
              purchasedOn: DAY,
              items: [{ requestId: r1, beneficiaryEmployeeId: p1.employeeId }],
              evidenceDocumentIds: [docId],
            });
        };

        const [res1, res2] = await Promise.all([send(h.it1), send(it2)]);
        const statuses = [res1.status, res2.status].sort((a, b) => a - b);
        expect(statuses).toEqual([201, 422]);
        const failed = res1.status === 422 ? res1 : res2;
        expect(h.codeOf(failed)).toBe('SEAT_PURCHASE.ITEM_NOT_PENDING');
      });

      const counts = (
        await h.ctx.sql.query<{ changes: number; tasks: number }>(
          `SELECT (SELECT count(*) FROM seat_changes WHERE subscription_line_id = $1 AND reason = 'TOP_UP')::int AS changes,
                  (SELECT count(*) FROM provisioning_tasks WHERE request_id = $2)::int AS tasks`,
          [lineId, r1],
        )
      ).rows[0];
      expect(counts).toEqual({ changes: 1, tasks: 1 });
    });
  });

  it('VD-M2j: 20 rounds of concurrent batch buy (3 people) vs individual grants -> zero 40P01, no person gets 2 tasks', async () => {
    await onDay(DAY, async () => {
      for (const round of m2jRounds) {
        const barrier = new Barrier(4);
        const docId = await insertPendingEvidence(h.ctx.sql, {
          organizationId: h.seed.organizationId,
          appUserId: h.it1.appUserId,
          purpose: 'SEAT_CHANGE_EVIDENCE',
        });

        const batchCall = async () => {
          await barrier.wait();
          return request(h.server())
            .post(`/api/v1/subscription-lines/${m2jLineId}/purchases`)
            .set(h.as(h.it1))
            .send({
              purchasedOn: DAY,
              items: round.map((p) => ({ requestId: p.requestId, beneficiaryEmployeeId: p.employeeId })),
              evidenceDocumentIds: [docId],
            });
        };
        const grantCall = async (reqId: string) => {
          await barrier.wait();
          return h.grant({ requestId: reqId, subscriptionId: m2jSubId, purchase: {} });
        };

        const settled = await Promise.allSettled([batchCall(), ...round.map((p) => grantCall(p.requestId))]);
        for (const outcome of settled) {
          if (outcome.status === 'rejected') {
            expect(isDeadlockError(outcome.reason)).toBe(false);
            throw outcome.reason;
          }
          expect(outcome.value.status).toBeLessThan(500);
        }

        const taskCounts = (
          await h.ctx.sql.query<{ request_id: string; n: number }>(
            `SELECT request_id, count(*)::int AS n FROM provisioning_tasks WHERE request_id = ANY($1::uuid[]) GROUP BY request_id`,
            [round.map((p) => p.requestId)],
          )
        ).rows;
        for (const row of taskCounts) expect(row.n).toBe(1);
      }
    });
  }, 240000);
});
