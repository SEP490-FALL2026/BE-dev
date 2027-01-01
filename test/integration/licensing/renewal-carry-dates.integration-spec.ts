import { randomUUID } from 'node:crypto';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { AssignmentCarryRepo } from '../../../src/modules/licensing/assignment/assignment-carry.repo';
import { carryCases, carryPeriodStart } from '../../support/d6-carry-cases';
import { SeatHarness } from '../../support/seat-baseline-harness';
import { lineWorld } from '../../support/w3-lines-world';

const h = new SeatHarness();

describe('VD-G7c SQL for renewal carry dates (PostgreSQL)', () => {
  beforeAll(async () => h.start(), 240000);
  afterAll(async () => h.stop());

  it('selects the documented rights, preserves finite ends, and atomically cancels empty predecessor ranges', async () => {
    const world = await lineWorld(h.ctx.sql);
    const { vendorId, workspaceId } = await world.vendor('Carry dates');
    const planId = await world.plan(vendorId, 'Plan');
    const previous = await world.period(planId, workspaceId, {
      startDate: '2026-11-01',
      endDate: '2026-11-30',
      quantity: carryCases.length,
    });
    const next = await world.period(planId, workspaceId, {
      startDate: carryPeriodStart,
      endDate: '2026-12-31',
      quantity: carryCases.length,
      renewedFromId: previous,
    });
    const previousLine = await world.line(previous, workspaceId, planId, {
      ledgerOpenedOn: '2026-11-01',
      closedOn: '2026-11-30',
      closedReason: 'RENEWED',
    });
    const nextLine = await world.line(next, workspaceId, planId, {
      ledgerOpenedOn: carryPeriodStart,
      renewedFromLineId: previousLine,
    });
    await world.adjust(previousLine, '2026-11-01', carryCases.length);
    await world.adjust(nextLine, carryPeriodStart, carryCases.length, 'RENEWAL');

    const ids: string[] = [];
    for (const [index, row] of carryCases.entries()) {
      const id = randomUUID();
      ids.push(id);
      const employeeId = await world.person(`G7C-${index + 1}`);
      await h.ctx.sql.query(
        `INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id, employee_id,
           account_identifier, normalized_account_identifier, valid_from, valid_from_basis, valid_until, granted_on, created_by_app_user_id)
         SELECT $1, organization_id, 'PERSONAL', 'REQUEST', $2, $3, id, lower(employee_code), lower(employee_code),
                $5, 'RECORDED', $6, $7, $8 FROM employees WHERE id = $4`,
        [id, planId, previous, employeeId, row.validFrom, row.validUntil, row.grantedOn, h.it1.appUserId],
      );
    }

    const repo = h.ctx.app.get(AssignmentCarryRepo);
    const written = await h.ctx.app.get(TransactionRunner).run((tx) =>
      repo.carry(tx, {
        assignmentIds: ids,
        nextSubscriptionId: next,
        startDate: carryPeriodStart,
        actorAppUserId: h.it1.appUserId,
      }),
    );
    expect(written).toBe(6);
    const { rows } = await h.ctx.sql.query<{
      id: string;
      originalEnds: string | null;
      originalCancelled: boolean;
      nextFrom: string | null;
      nextEnds: string | null;
    }>(
      `SELECT a.id, a.valid_until::text AS "originalEnds", (a.cancelled_at IS NOT NULL) AS "originalCancelled",
              n.valid_from::text AS "nextFrom", n.valid_until::text AS "nextEnds"
       FROM license_assignments a LEFT JOIN license_assignments n ON n.predecessor_id = a.id
       WHERE a.id = ANY($1::uuid[])`,
      [ids],
    );
    const byId = new Map(rows.map((row) => [row.id, row]));
    for (const [index, row] of carryCases.entries()) {
      expect(byId.get(ids[index])).toEqual({
        id: ids[index],
        originalEnds: row.nextFrom ?? row.validUntil,
        originalCancelled: row.cancelled,
        nextFrom: row.nextFrom,
        nextEnds: row.nextFrom === null ? null : row.validUntil,
      });
    }
  });
});
