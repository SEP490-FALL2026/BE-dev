import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { UsageImportListeners } from '../../../src/modules/usage/public/usage.extension-points';
import { buildActivatedAccount } from '../../support/builders/account.builder';
import { SeatHarness } from '../../support/seat-baseline-harness';

const CODE = 'VENDOR_ACCOUNT_DISCREPANCY_ABOUT_IT_ADMIN';
const h = new SeatHarness();

describe('vendor account IT Admin escalation over PostgreSQL (AC-B3)', () => {
  beforeAll(async () => {
    await h.start();
  }, 240000);
  afterAll(async () => {
    await h.stop();
  });

  it('notifies the usable Super Admin for each real opening and reopening, without repeating or escalating an ordinary employee', async () => {
    const it2 = await buildActivatedAccount(h.ctx, h.seed, {
      code: 'E-IT2-ESC',
      email: 'it2-escalation@acme.vn',
      role: 'IT_ADMIN',
    });
    const plan = await h.plan();
    const applicationId = (
      await h.ctx.sql.query<{ application_id: string }>('SELECT application_id FROM plans WHERE id = $1', [plan])
    ).rows[0].application_id;
    const importId = randomUUID();
    const findingIds = [randomUUID(), randomUUID()];
    await h.ctx.sql.query(
      `INSERT INTO usage_no_assignment_findings
        (id, organization_id, application_id, employee_id, first_activity_date, last_activity_date, last_import_id, status)
       VALUES ($1, $3, $4, $5, '2026-12-01', '2026-12-03', $7, 'OPEN'),
              ($2, $3, $4, $6, '2026-12-01', '2026-12-03', $7, 'OPEN')`,
      [...findingIds, h.seed.organizationId, applicationId, it2.employeeId, h.employee.employeeId, importId],
    );
    const confirmed = (seenIn: string) =>
      h.ctx.app.get(TransactionRunner).run((tx) =>
        h.ctx.app.get(UsageImportListeners, { strict: false }).emit(tx, {
          moment: 'CONFIRMED',
          importId: seenIn,
          sourceId: randomUUID(),
          applicationId,
          coverageTo: '2026-12-04',
        }),
      );
    const discrepancies = async () =>
      (
        await h.ctx.sql.query<{
          id: string;
          employee_id: string;
          state: string;
          reopened_from_id: string | null;
        }>(
          `SELECT id, employee_id, state, reopened_from_id FROM vendor_account_discrepancies
        WHERE organization_id = $1 AND source = 'NO_ASSIGNMENT' AND source_ref = ANY($2::text[])`,
          [h.seed.organizationId, findingIds],
        )
      ).rows;
    const notices = async () =>
      (
        await h.ctx.sql.query<{
          event_key: string;
          recipient_employee_id: string;
          params: { discrepancyId: string; employeeId: string; applicationId: string; source: string };
        }>(
          `SELECT event_key, recipient_employee_id, params FROM in_app_notifications
        WHERE organization_id = $1 AND code = $2 AND params->>'applicationId' = $3`,
          [h.seed.organizationId, CODE, applicationId],
        )
      ).rows;

    await confirmed(importId);
    const firstRows = await discrepancies();
    expect(firstRows).toHaveLength(2);
    const first = firstRows.find((row) => row.employee_id === it2.employeeId)!;
    expect(first).toMatchObject({ state: 'OPEN', reopened_from_id: null });
    expect(await notices()).toEqual([
      {
        event_key: `${CODE}:${first.id}`,
        recipient_employee_id: h.seed.superAdmin.employeeId,
        params: { discrepancyId: first.id, employeeId: it2.employeeId, applicationId, source: 'NO_ASSIGNMENT' },
      },
    ]);

    await request(h.server())
      .post(`/api/v1/vendor-account-discrepancies/${first.id}/decision`)
      .set(h.as(h.it1))
      .send({ decision: 'FALSE_ALARM', note: 'Reviewed by another IT Admin' })
      .expect(201);
    await confirmed(importId);
    expect(await discrepancies()).toHaveLength(2);
    expect(await notices()).toHaveLength(1);

    const newerImport = randomUUID();
    await h.ctx.sql.query(
      `UPDATE usage_no_assignment_findings SET last_activity_date = '2026-12-04', last_import_id = $2 WHERE id = $1`,
      [findingIds[0], newerImport],
    );
    await confirmed(newerImport);
    const reopenedRows = await discrepancies();
    expect(reopenedRows).toHaveLength(3);
    expect(reopenedRows.find((row) => row.id === first.id)).toMatchObject({ state: 'DECIDED' });
    const reopened = reopenedRows.find((row) => row.reopened_from_id === first.id)!;
    expect(reopened).toMatchObject({ state: 'OPEN', employee_id: it2.employeeId });
    expect(reopened.id).not.toBe(first.id);
    const sent = await notices();
    expect(sent).toHaveLength(2);
    expect(sent.map((row) => row.event_key).sort()).toEqual([`${CODE}:${first.id}`, `${CODE}:${reopened.id}`].sort());
    expect(sent.every((row) => row.recipient_employee_id === h.seed.superAdmin.employeeId)).toBe(true);
    expect(sent.every((row) => row.params.employeeId === it2.employeeId)).toBe(true);

    await confirmed(newerImport);
    expect(await discrepancies()).toHaveLength(3);
    expect(await notices()).toHaveLength(2);
  });
});
