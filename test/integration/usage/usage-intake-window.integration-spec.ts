import { Client } from 'pg';
import { ApiAccount } from '../../support/api-accounts';
import { DevicesHarness, type NoticeWire, type SessionWire, type StopRequestWire } from '../../support/devices-harness';
import { waitForLockWaiters } from '../../support/lock-wait';

const h = new DevicesHarness();

interface ResultWire {
  date: string;
  outcome: string;
  reasonCode: string | null;
}

describe('AI usage batch acceptFromAt window gate (integration, real PostgreSQL)', () => {
  let notice: NoticeWire;
  let counter = 0;

  const sql = (): Client => h.ctx.sql;
  const resultsOf = (response: { body: unknown }): ResultWire[] =>
    (response.body as { data: { results: ResultWire[] } }).data.results;
  const stopOf = (response: { body: unknown }): StopRequestWire =>
    (response.body as { data: { stopRequest: StopRequestWire } }).data.stopRequest;
  const holder = async (): Promise<ApiAccount> => {
    counter += 1;
    return h.account(`E-WIN${counter}`, await h.person(`E-WIN${counter}`), 'EMPLOYEE');
  };
  const sessionAcceptFromAt = async (token: string): Promise<string> =>
    h.dataOf<SessionWire>(await h.session(token).expect(200)).acceptFromAt as string;
  const usageRows = async (registrationId: string) =>
    (
      await sql().query<{ tool: string; responses: number }>(
        `SELECT tool, responses FROM ai_usage_days WHERE registration_id = $1`,
        [registrationId],
      )
    ).rows;
  const rejectionsCount = async (deviceId: string) =>
    Number(
      (
        await sql().query<{ count: string }>(`SELECT count(*) AS count FROM intake_rejections WHERE device_id = $1`, [
          deviceId,
        ])
      ).rows[0].count,
    );
  const lastAcceptedAtOf = async (credentialId: string): Promise<Date | null> =>
    (
      await sql().query<{ last_accepted_at: Date | null }>(
        `SELECT last_accepted_at FROM device_credentials WHERE id = $1`,
        [credentialId],
      )
    ).rows[0].last_accepted_at;

  const makeBatch = (acceptFromAt: string | null | undefined, responses = 3) => ({
    generatedAt: new Date().toISOString(),
    ...(acceptFromAt === undefined ? {} : { acceptFromAt }),
    days: [
      { date: h.today(), tools: [{ tool: 'CODEX', coverage: 'PARTIAL', responses, totalTokens: responses * 100 }] },
    ],
  });

  beforeAll(async () => {
    await h.start();
    notice = await h.published();
    await h.allowlisted();
  }, 300000);

  afterAll(async () => {
    await h.stop();
  });

  it('VD-27e (a)-(e): enforces acceptFromAt against raw acknowledged_from and requires the field', async () => {
    const person = await holder();
    const { token, credentialId } = await h.collected(person, notice);
    const windowA = await sessionAcceptFromAt(token);

    // (a) batch carrying A is accepted
    expect(resultsOf(await h.sendUsage(token, makeBatch(windowA, 3)).expect(200))).toEqual([
      { date: h.today(), outcome: 'ACCEPTED', reasonCode: null },
    ]);

    // (e) missing acceptFromAt or null acceptFromAt -> 422 VALIDATION_ERROR
    expect(h.codeOf(await h.sendUsage(token, makeBatch(undefined, 4)).expect(422))).toBe('VALIDATION_ERROR');
    expect(h.codeOf(await h.sendUsage(token, makeBatch(null, 4)).expect(422))).toBe('VALIDATION_ERROR');

    // Stop collection, re-acknowledge at B > A; fresh machine with no rows to verify nothing is written or recorded on 409.
    const personB = await holder();
    const fresh = await h.collected(personB, notice);
    const freshRegId = fresh.device.registrationId as string;
    const freshWindowA = await sessionAcceptFromAt(fresh.token);
    const stopReq = stopOf(await h.requestStop(personB, freshRegId).expect(201));
    await h.completeStop(stopReq.id).expect(200);
    // While stopped, batch with valid windowA still gets 403 COLLECTION_STOPPED (state check before window check).
    expect(h.codeOf(await h.sendUsage(fresh.token, makeBatch(freshWindowA, 3)).expect(403))).toBe(
      'DEVICE.COLLECTION_STOPPED',
    );
    const rejectionsBefore409 = await rejectionsCount(fresh.device.id);
    await h.acknowledge(personB, freshRegId, notice.id).expect(201);
    const freshWindowB = await sessionAcceptFromAt(fresh.token);
    expect(Date.parse(freshWindowB)).toBeGreaterThan(Date.parse(freshWindowA));

    // (b) batch carrying A after re-acknowledgement at B -> 409 DEVICE.ACCEPT_WINDOW_CHANGED, nothing written, no recordAccepted
    expect(h.codeOf(await h.sendUsage(fresh.token, makeBatch(freshWindowA, 5)).expect(409))).toBe(
      'DEVICE.ACCEPT_WINDOW_CHANGED',
    );
    expect(await usageRows(freshRegId)).toEqual([]);
    expect(await rejectionsCount(fresh.device.id)).toBe(rejectionsBefore409);
    expect(await lastAcceptedAtOf(fresh.credentialId)).toBeNull();

    // (c) batch carrying B is accepted
    expect(resultsOf(await h.sendUsage(fresh.token, makeBatch(freshWindowB, 5)).expect(200))).toEqual([
      { date: h.today(), outcome: 'ACCEPTED', reasonCode: null },
    ]);
    expect(await lastAcceptedAtOf(fresh.credentialId)).not.toBeNull();

    // (d) acknowledged_from 8 months ago: acceptFromAt from 6-month floor read 1 hour ago is still accepted
    const oldPerson = await holder();
    const oldMachine = await h.collected(oldPerson, notice);
    const oldRegId = oldMachine.device.registrationId as string;
    await sql().query(`UPDATE device_registrations SET acknowledged_from = now() - interval '8 months' WHERE id = $1`, [
      oldRegId,
    ]);
    const currentFloor = await sessionAcceptFromAt(oldMachine.token);
    const floorOneHourAgo = new Date(Date.parse(currentFloor) - 3_600_000).toISOString();
    expect(resultsOf(await h.sendUsage(oldMachine.token, makeBatch(floorOneHourAgo, 2)).expect(200))).toEqual([
      { date: h.today(), outcome: 'ACCEPTED', reasonCode: null },
    ]);
    expect(await usageRows(oldRegId)).toHaveLength(1);
    expect(credentialId).toBeTruthy();
  });

  it('VD-27e (g): waits on registration lock while acknowledged_from moves to B, then returns 409 and writes nothing', async () => {
    const person = await holder();
    const { device, token } = await h.collected(person, notice);
    const registrationId = device.registrationId as string;
    const windowA = await sessionAcceptFromAt(token);
    const windowB = new Date(Date.parse(windowA) + 60_000);

    const updater = new Client({ connectionString: h.ctx.database.url });
    await updater.connect();
    try {
      await updater.query('BEGIN');
      await updater.query(`UPDATE device_registrations SET acknowledged_from = $2 WHERE id = $1`, [
        registrationId,
        windowB,
      ]);

      const batchPromise = h.sendUsage(token, makeBatch(windowA, 4)).then((res) => res);
      await waitForLockWaiters(sql(), 1);
      await updater.query('COMMIT');

      const response = await batchPromise;
      expect(response.status).toBe(409);
      expect(h.codeOf(response)).toBe('DEVICE.ACCEPT_WINDOW_CHANGED');
      expect(await usageRows(registrationId)).toEqual([]);
    } finally {
      await updater.query('ROLLBACK').catch(() => undefined);
      await updater.end();
    }
  });

  it('VD-27e (h): batch holding FOR SHARE on registration makes stop completion wait and completes as ACCEPTED', async () => {
    const person = await holder();
    const { device, token } = await h.collected(person, notice);
    const registrationId = device.registrationId as string;
    const windowA = await sessionAcceptFromAt(token);

    // Seed a row so another connection can hold its row lock and pause the batch right after it locks the registration FOR SHARE.
    await h.sendUsage(token, makeBatch(windowA, 2)).expect(200);
    const stopReq = stopOf(await h.requestStop(person, registrationId).expect(201));

    const rowLocker = new Client({ connectionString: h.ctx.database.url });
    await rowLocker.connect();
    try {
      await rowLocker.query('BEGIN');
      await rowLocker.query(
        `SELECT id FROM ai_usage_days WHERE registration_id = $1 AND tool = 'CODEX' AND usage_date = $2::date FOR UPDATE`,
        [registrationId, h.today()],
      );

      const batchPromise = h.sendUsage(token, makeBatch(windowA, 5)).then((res) => res);
      await waitForLockWaiters(sql(), 1);

      let stopSettled = false;
      const stopPromise = h.completeStop(stopReq.id).then((res) => {
        stopSettled = true;
        return res;
      });
      await waitForLockWaiters(sql(), 2);
      expect(stopSettled).toBe(false);

      await rowLocker.query('COMMIT');

      const [batchRes, stopRes] = await Promise.all([batchPromise, stopPromise]);
      expect(batchRes.status).toBe(200);
      expect(resultsOf(batchRes)).toEqual([{ date: h.today(), outcome: 'ACCEPTED', reasonCode: null }]);
      expect(stopRes.status).toBe(200);
    } finally {
      await rowLocker.query('ROLLBACK').catch(() => undefined);
      await rowLocker.end();
    }
  });
});
