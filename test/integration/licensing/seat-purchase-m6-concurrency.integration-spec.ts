import request from 'supertest';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { SeatLedgerApi } from '../../../src/modules/catalog/public/seat-ledger.api';
import { declareApplication, declarePlan, declareSubscription } from '../../support/builders/catalog.builder';
import { Barrier } from '../../support/concurrency-harness';
import { insertPendingEvidence } from '../../support/evidence-file';
import { GroupHarness } from '../../support/group-harness';
import { pretendBusinessToday } from '../../support/pretend-today';
import type { Person } from '../../support/request-harness';
import type { Unit } from '../../support/spend-harness';

const h = new GroupHarness();
const OCT_01 = `${h.year}-10-01`;
const NOV_01 = `${h.year}-11-01`;
const NOV_02 = `${h.year}-11-02`;
const NOV_16 = `${h.year}-11-16`;
const DEC_01 = `${h.year}-12-01`;
const DEC_31 = `${h.year}-12-31`;

interface PreparedUpgrade {
  requestId: string;
  employeeId: string;
}

const isDeadlockError = (error: unknown): boolean => {
  if (!error || typeof error !== 'object') return false;
  const record = error as { code?: unknown; meta?: { driverAdapterError?: { cause?: { originalCode?: unknown } } } };
  return record.code === '40P01' || record.meta?.driverAdapterError?.cause?.originalCode === '40P01';
};

/**
 * SPEC-D6-M6 concurrency (`VD-M6k`): 20 rounds of mid-term upgrade vs Grant-with-purchase on the same switch request.
 */
describe('Mid-term seat upgrade concurrency (SPEC M6 VD-M6k, real PostgreSQL)', () => {
  let uMain: Unit;
  let subscriptionId: string;
  let standardLineId: string;
  let premiumPlanId: string;
  let premiumLineId: string;
  const rounds: PreparedUpgrade[] = [];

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

  const makePerson = async (prefix: string): Promise<Person> => {
    const person = await h.colleague(uMain, prefix);
    await h.ctx.sql.query(`UPDATE employees SET hire_date = $2::date WHERE id = $1`, [person.employeeId, OCT_01]);
    return person;
  };

  const approvedRequest = async (
    person: Person,
    planId: string,
    opts: { amount?: number; switchFromAssignmentId?: string } = {},
  ): Promise<string> => {
    const sent = await h.sent(person, planId, {
      termMonths: 2,
      ...(opts.switchFromAssignmentId ? { switchFromAssignmentId: opts.switchFromAssignmentId } : {}),
    });
    await h.decide(sent.id, { decision: 'APPROVE' }, uMain.head.account).expect(200);
    await h.setPayments(sent.id, { amount: opts.amount ?? 1_000_000, year: h.year });
    await h.sendOn([sent.id], uMain.head.account).expect(201);
    await h.decideSpend(sent.id, { decision: 'APPROVE' }, h.boss.account).expect(200);
    return sent.id;
  };

  beforeAll(async () => {
    await h.start();
    await h.withApprover();

    let standardPlanId = '';
    const holders: Array<{ person: Person; stdAsgId: string }> = [];
    await onDay(OCT_01, async () => {
      uMain = await h.departmentWithHead('P-M6K');
      await h.setItAdminInCharge(uMain.department, { employeeId: h.it1.employeeId, account: h.it1 });
      await h.roomFor(uMain);
    });

    await onDay(NOV_02, async () => {
      const applicationId = await declareApplication(h.ctx, h.it1.accessToken, {
        name: h.unique('ClaudeM6K'),
        kind: 'SAAS',
        vendorName: h.unique('AnthropicM6K'),
        dataSensitivity: 'LOW',
        communication: { kind: 'NO_COMMUNICATION' },
      });
      standardPlanId = await declarePlan(h.ctx, h.it1.accessToken, {
        applicationId,
        name: h.unique('StandardK'),
        provisioningType: 'K2',
        pricingModel: 'PER_SEAT',
        controlLevel: 'FULL',
      });
      premiumPlanId = await declarePlan(h.ctx, h.it1.accessToken, {
        applicationId,
        name: h.unique('PremiumK'),
        provisioningType: 'K2',
        pricingModel: 'PER_SEAT',
        controlLevel: 'FULL',
      });
      subscriptionId = await declareSubscription(h.ctx, h.it1.accessToken, {
        kind: 'TERM',
        billingCycle: 'MONTHLY',
        commitmentTermMonths: 1,
        startDate: NOV_01,
        renewalDate: DEC_01,
        endDate: DEC_31,
        lines: [
          { planId: standardPlanId, monthlyUnitPrice: { amount: '500000', currency: 'VND' }, quantity: 20 },
          { planId: premiumPlanId, monthlyUnitPrice: { amount: '800000', currency: 'VND' }, quantity: 0 },
        ],
      });
      const { rows } = await h.ctx.sql.query<{ id: string; plan_id: string; ledger_opened_on: string | null }>(
        `SELECT id, plan_id, ledger_opened_on::text FROM subscription_lines WHERE subscription_id = $1`,
        [subscriptionId],
      );
      standardLineId = rows.find((r) => r.plan_id === standardPlanId)!.id;
      premiumLineId = rows.find((r) => r.plan_id === premiumPlanId)!.id;
      const needOpen = rows
        .filter((r) => r.ledger_opened_on === null)
        .map((r) => ({ lineId: r.id, quantity: r.plan_id === standardPlanId ? 20 : 0, effectiveOn: NOV_01 }));
      if (needOpen.length > 0) {
        const ledger = h.ctx.app.get(SeatLedgerApi, { strict: false });
        await h.ctx.app.get(TransactionRunner).run((tx) => ledger.openLines(tx, { lines: needOpen }));
      }

      for (let i = 0; i < 20; i += 1) {
        const person = await makePerson(`M6K${i}`);
        const stdReq = await approvedRequest(person, standardPlanId, { amount: 1_000_000 });
        const opened = h.dataOf<{ task: { id: string; assignmentId: string } }>(
          await h.grant({ requestId: stdReq, subscriptionId }).expect(201),
        ).task;
        await h.claim(opened.id).expect(200);
        const provDoc = await insertPendingEvidence(h.ctx.sql, {
          organizationId: h.seed.organizationId,
          appUserId: h.it1.appUserId,
          purpose: 'PROVISIONING_EVIDENCE',
        });
        await h.complete(opened.id, { evidence: 'Seeded standard', evidenceDocumentIds: [provDoc] }).expect(200);
        holders.push({ person, stdAsgId: opened.assignmentId });
      }
    });

    await onDay(NOV_16, async () => {
      for (const holder of holders) {
        const reqId = await approvedRequest(holder.person, premiumPlanId, {
          amount: 1_600_000,
          switchFromAssignmentId: holder.stdAsgId,
        });
        rounds.push({ requestId: reqId, employeeId: holder.person.employeeId });
      }
    });
  }, 300000);

  afterAll(async () => {
    await h.stop();
  });

  it('VD-M6k: 20 rounds of upgrade vs Grant-with-purchase -> zero 40P01, exactly 1 Premium assignment and 1 purchase per round', async () => {
    await onDay(NOV_16, async () => {
      for (const round of rounds) {
        const barrier = new Barrier(2);
        const docId = await insertPendingEvidence(h.ctx.sql, {
          organizationId: h.seed.organizationId,
          appUserId: h.it1.appUserId,
          purpose: 'SEAT_CHANGE_EVIDENCE',
        });

        const upgradeCall = async () => {
          await barrier.wait();
          return request(h.server())
            .post(`/api/v1/subscription-lines/${premiumLineId}/purchases`)
            .set(h.as(h.it1))
            .send({
              purchasedOn: NOV_16,
              replacesFromLineId: standardLineId,
              items: [{ requestId: round.requestId, beneficiaryEmployeeId: round.employeeId }],
              evidenceDocumentIds: [docId],
            });
        };
        const grantCall = async () => {
          await barrier.wait();
          return h.grant({ requestId: round.requestId, subscriptionId, purchase: {} });
        };

        const settled = await Promise.allSettled([upgradeCall(), grantCall()]);
        for (const outcome of settled) {
          if (outcome.status === 'rejected') {
            expect(isDeadlockError(outcome.reason)).toBe(false);
            throw outcome.reason;
          }
          expect(outcome.value.status).toBeLessThan(500);
        }

        const counts = (
          await h.ctx.sql.query<{ assignments: number; purchases: number }>(
            `SELECT (SELECT count(*) FROM license_assignments WHERE employee_id = $1 AND plan_id = $2)::int AS assignments,
                    (SELECT count(DISTINCT seat_purchase_id) FROM seat_changes
                      WHERE request_id = $3 AND reason = 'TOP_UP' AND seat_purchase_id IS NOT NULL)::int AS purchases`,
            [round.employeeId, premiumPlanId, round.requestId],
          )
        ).rows[0];
        expect(counts).toEqual({ assignments: 1, purchases: 1 });
      }
    });
  }, 240000);
});
