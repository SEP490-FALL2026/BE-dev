import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { addDays } from '../../../src/core/business-date';
import { nthWorkingDayFrom } from '../../../src/core/working-days';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { DeviceReturnTaskSweepService } from '../../../src/modules/devices/return-task/device-return-task-sweep.service';
import { TransferEffectSweeper } from '../../../src/modules/personnel/transfer-effect/transfer-effect.job';
import { TransferSettlementService } from '../../../src/modules/personnel/transfer/transfer-settlement.service';
import { declareApplication } from '../../support/builders/catalog.builder';
import { createDepartment } from '../../support/builders/organization.builder';
import { insertPendingEvidence } from '../../support/evidence-file';
import { TransferHarness } from '../../support/transfer-harness';

const NO_DAYS_OFF: ReadonlySet<string> = new Set();

describe('department transfer device handling: LAP/OTH intact, PC return task opened (integration, real PostgreSQL)', () => {
  const h = new TransferHarness();
  let des: { id: string; code: string };
  let fin: { id: string; code: string };
  let seq = 0;

  beforeAll(async () => {
    await h.start();
    des = await createDepartment(h.ctx, h.admin, { code: 'TR-DES', name: 'Transfer Source Dept' });
    fin = await createDepartment(h.ctx, h.admin, { code: 'TR-FIN', name: 'Transfer Target Dept' });
    await h.ctx.sql.query(`UPDATE departments SET it_admin_employee_id = $2 WHERE id = ANY($1::uuid[])`, [
      [des.id, fin.id],
      h.it1.employeeId,
    ]);
  }, 300_000);

  afterAll(async () => {
    await h.stop();
  });

  const createDeviceFor = async (
    holderEmployeeId: string,
    deviceType: 'LAP' | 'PC' | 'OTH',
    bundledPlanIds?: string[],
  ) => {
    seq += 1;
    const res = await request(h.server())
      .post('/api/v1/devices')
      .set(h.as(h.it1))
      .send({
        deviceType,
        hostname: `TR-${deviceType}-${seq}`,
        os: 'Windows 11',
        ...(bundledPlanIds ? { bundledPlanIds } : {}),
        holderEmployeeId,
        handedOverOn: '2026-10-15',
      })
      .expect(201);

    return h.dataOf<{ id: string; assetCode: string; registrationId: string }>(res);
  };

  it('keeps LAP registration and bundled activation unchanged after transfer and reflects new currentDepartment', async () => {
    seq += 1;
    const mover = await h.veteran({ ...des, unitId: '' }, `E-TRD-${seq}`);

    const appId = await declareApplication(h.ctx, h.it1.accessToken, {
      name: `TRBundledApp-${seq}`,
      kind: 'LICENSED',
      vendorName: `TRVendor-${seq}`,
      dataSensitivity: 'LOW',
    });
    const planId = h.dataOf<{ id: string }>(
      await request(h.server())
        .post('/api/v1/plans')
        .set(h.as(h.it1))
        .send({
          applicationId: appId,
          name: `TRPlan-${seq}`,
          provisioningType: 'K4',
          controlLevel: 'FULL',
          keyBinding: 'DEVICE_BUNDLED',
        })
        .expect(201),
    ).id;

    const device = await createDeviceFor(mover.employeeId, 'LAP', [planId]);

    await h.moveToday(mover, { ...fin, unitId: '' });
    const sweeper = h.ctx.app.get(TransferEffectSweeper, { strict: false });
    await (sweeper as unknown as { sweep: () => Promise<void> }).sweep();

    const detail = h.dataOf<{
      custody: string;
      registrationId: string | null;
      holder: { id: string } | null;
      currentDepartment: { id: string; name: string } | null;
    }>(await request(h.server()).get(`/api/v1/devices/${device.id}`).set(h.as(h.it1)).expect(200));

    expect(detail.custody).toBe('ASSIGNED');
    expect(detail.registrationId).toBe(device.registrationId);
    expect(detail.holder?.id).toBe(mover.employeeId);
    expect(detail.currentDepartment).toEqual({ id: fin.id, name: 'Transfer Target Dept' });

    const actCount = await h.ctx.sql.query<{ count: string }>(
      `SELECT count(*)::text AS count FROM device_activations WHERE device_id = $1 AND deactivated_at IS NULL`,
      [device.id],
    );
    expect(Number(actCount.rows[0].count)).toBe(1);

    const taskCount = await h.ctx.sql.query<{ count: string }>(
      `SELECT count(*)::text AS count FROM device_return_tasks WHERE device_id = $1`,
      [device.id],
    );
    expect(Number(taskCount.rows[0].count)).toBe(0);
  });

  it('VD A-30 & A-33 & A-36: opens PC-only return task for old department, notifies on overdue, and guards transfer_id immutability', async () => {
    seq += 1;
    const mover = await h.veteran({ ...des, unitId: '' }, `E-TRPC-${seq}`);
    const pc = await createDeviceFor(mover.employeeId, 'PC');
    const lap = await createDeviceFor(mover.employeeId, 'LAP');

    const transfer = await h.moveToday(mover, { ...fin, unitId: '' });
    const expectedDueOn = nthWorkingDayFrom(h.today(), 1, NO_DAYS_OFF);

    const pcTasks = await h.ctx.sql.query<{
      id: string;
      department_id: string | null;
      offboarding_case_id: string | null;
      transfer_id: string | null;
      due_on: string;
      state: string;
    }>(
      `SELECT id, department_id, offboarding_case_id, transfer_id, to_char(due_on, 'YYYY-MM-DD') AS due_on, state
         FROM device_return_tasks WHERE device_id = $1`,
      [pc.id],
    );
    expect(pcTasks.rows).toEqual([
      expect.objectContaining({
        department_id: des.id,
        offboarding_case_id: null,
        transfer_id: transfer.id,
        due_on: expectedDueOn,
        state: 'OPEN',
      }),
    ]);
    const taskId = pcTasks.rows[0].id;

    // LAP has no return task.
    const lapTasks = await h.ctx.sql.query<{ count: string }>(
      `SELECT count(*)::text AS count FROM device_return_tasks WHERE device_id = $1`,
      [lap.id],
    );
    expect(Number(lapTasks.rows[0].count)).toBe(0);

    // List endpoint returns transferId and null offboardingCaseId.
    const listed = h.dataOf<{
      items: Array<{ id: string; offboardingCaseId: string | null; transferId: string | null }>;
    }>(await request(h.server()).get('/api/v1/device-return-tasks?scope=ALL&pageSize=100').set(h.as(h.sa)).expect(200));
    expect(listed.items.find((item) => item.id === taskId)).toMatchObject({
      offboardingCaseId: null,
      transferId: transfer.id,
    });

    // VD A-36 (migration guard): updating transfer_id on an open task is rejected by device_return_tasks_guard.
    await expect(
      h.ctx.sql.query(`UPDATE device_return_tasks SET transfer_id = $2 WHERE id = $1`, [taskId, randomUUID()]),
    ).rejects.toMatchObject({ code: '55000', constraint: 'device_return_tasks_identity_fixed' });

    // VD A-33 (= 0.5 VD-25): overdue sweep reminds IT Admin of old department (h.it1).
    const overdueDay = nthWorkingDayFrom(addDays(expectedDueOn, 1), 1, NO_DAYS_OFF);
    await h.ctx.app.get(DeviceReturnTaskSweepService, { strict: false }).run(new Date(`${overdueDay}T09:00:00Z`));
    const noticed = await h.ctx.sql.query<{ count: string }>(
      `SELECT count(*)::text AS count FROM in_app_notifications
        WHERE code = 'DEVICE_RETURN_OVERDUE' AND subject_id = $1 AND recipient_employee_id = $2`,
      [taskId, h.it1.employeeId],
    );
    expect(Number(noticed.rows[0].count)).toBe(1);
  });

  it('VD A-31 (= 0.5 VD-23b): late settlement computes dueOn from effectiveOn (already overdue)', async () => {
    seq += 1;
    const mover = await h.veteran({ ...des, unitId: '' }, `E-TRLATE-${seq}`);
    const pc = await createDeviceFor(mover.employeeId, 'PC');
    const pending = await h.recorded({
      employeeId: mover.employeeId,
      toDepartmentId: fin.id,
      effectiveOn: h.day(5),
      groundsNote: h.groundsNote,
    });
    const pastEffective = addDays(h.today(), -5);
    await h.ctx.sql.query('BEGIN');
    try {
      await h.ctx.sql.query('ALTER TABLE department_transfers DISABLE TRIGGER USER');
      await h.ctx.sql.query('UPDATE department_transfers SET effective_on = $2::date WHERE id = $1', [
        pending.id,
        pastEffective,
      ]);
      await h.ctx.sql.query('ALTER TABLE department_transfers ENABLE TRIGGER USER');
      await h.ctx.sql.query('COMMIT');
    } catch (error) {
      await h.ctx.sql.query('ROLLBACK');
      throw error;
    }

    await h.ctx.app
      .get(TransactionRunner)
      .run((tx) => h.ctx.app.get(TransferSettlementService, { strict: false }).settleOne(tx, pending.id, 'SWEEP'));

    const rows = (
      await h.ctx.sql.query<{ due_on: string }>(
        `SELECT to_char(due_on, 'YYYY-MM-DD') AS due_on FROM device_return_tasks WHERE device_id = $1`,
        [pc.id],
      )
    ).rows;
    expect(rows).toEqual([{ due_on: nthWorkingDayFrom(pastEffective, 1, NO_DAYS_OFF) }]);
  });

  it('VD A-32 (= 0.5 VD-24): cancelling a pending transfer before effectiveOn opens no PC return task', async () => {
    seq += 1;
    const mover = await h.veteran({ ...des, unitId: '' }, `E-TRCAN-${seq}`);
    const pc = await createDeviceFor(mover.employeeId, 'PC');
    const pending = await h.recorded({
      employeeId: mover.employeeId,
      toDepartmentId: fin.id,
      effectiveOn: h.day(10),
      groundsNote: h.groundsNote,
    });
    await request(h.server())
      .post(`/api/v1/department-transfers/${pending.id}/cancellation`)
      .set(h.as(h.sa))
      .send({ reason: 'Hủy trước hiệu lực', groundsNote: h.groundsNote })
      .expect(200);

    const rows = (
      await h.ctx.sql.query<{ count: string }>(
        `SELECT count(*)::text AS count FROM device_return_tasks WHERE device_id = $1`,
        [pc.id],
      )
    ).rows;
    expect(Number(rows[0].count)).toBe(0);
  });

  it('VD A-34 (= 0.5 VD-26): NOT_RECOVERED PC return task does not block closing the transfer', async () => {
    seq += 1;
    const mover = await h.veteran({ ...des, unitId: '' }, `E-TRNR-${seq}`);
    const pc = await createDeviceFor(mover.employeeId, 'PC');
    const transfer = await h.moveToday(mover, { ...fin, unitId: '' });
    const taskId = (
      await h.ctx.sql.query<{ id: string }>(`SELECT id FROM device_return_tasks WHERE device_id = $1`, [pc.id])
    ).rows[0].id;
    const evidenceId = await insertPendingEvidence(h.ctx.sql, {
      organizationId: h.seed.organizationId,
      appUserId: h.it1.appUserId,
      purpose: 'DEVICE_EVIDENCE',
    });
    await request(h.server())
      .post(`/api/v1/device-return-tasks/${taskId}/completion`)
      .set(h.as(h.it1))
      .send({ outcome: 'NOT_RECOVERED', reason: 'Không thu hồi được PC', evidenceDocumentIds: [evidenceId] })
      .expect(200);

    const sweeper = h.ctx.app.get(TransferEffectSweeper, { strict: false });
    await (sweeper as unknown as { sweep: () => Promise<void> }).sweep();

    const detail = h.dataOf<{ phase: string }>(
      await request(h.server()).get(`/api/v1/department-transfers/${transfer.id}`).set(h.as(h.sa)).expect(200),
    );
    expect(detail.phase).toBe('CLOSED');
  });

  it('VD A-35 (= 0.5 VD-26b): subsequent departure does not open a second return task for a PC already open under a transfer', async () => {
    seq += 1;
    const mover = await h.veteran({ ...des, unitId: '' }, `E-TRDEP-${seq}`);
    const pc = await createDeviceFor(mover.employeeId, 'PC');
    const transfer = await h.moveToday(mover, { ...fin, unitId: '' });

    await request(h.server())
      .post('/api/v1/offboarding-cases')
      .set(h.as(h.sa))
      .send({
        employeeId: mover.employeeId,
        lastWorkingDay: h.day(5),
        accessBlockMode: 'WITH_LAST_DAY',
        groundsNote: h.groundsNote,
      })
      .expect(201);

    const tasks = (
      await h.ctx.sql.query<{ offboarding_case_id: string | null; transfer_id: string | null }>(
        `SELECT offboarding_case_id, transfer_id FROM device_return_tasks WHERE device_id = $1`,
        [pc.id],
      )
    ).rows;
    expect(tasks).toEqual([{ offboarding_case_id: null, transfer_id: transfer.id }]);
  });
});
