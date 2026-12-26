import { Client } from 'pg';
import { CredentialRepo } from '../../../src/modules/devices/credential/credential.repo';
import { CollectorUsageListeners } from '../../../src/modules/usage/public/usage.extension-points';
import { ApiAccount } from '../../support/api-accounts';
import { DevicesHarness, type SessionWire } from '../../support/devices-harness';
import { waitForLockWaiters } from '../../support/lock-wait';

const h = new DevicesHarness();
const REF_1 = '0000000000000000000000000000000000000000000000000000000000000001';

function deferred<T = void>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe('AI usage account batch refusals and concurrency races (integration, real PostgreSQL)', () => {
  let counter = 0;
  const sql = (): Client => h.ctx.sql;
  const today = () => h.today();
  const yesterday = () => new Date(Date.parse(`${h.today()}T00:00:00.000Z`) - 86_400_000).toISOString().slice(0, 10);
  const holder = async (): Promise<ApiAccount> => {
    counter += 1;
    return h.account(`E-REF${counter}`, await h.person(`E-REF${counter}`), 'EMPLOYEE');
  };

  const countsOf = async (registrationId: string, deviceId: string, credentialId: string) => {
    const days = await sql().query(`SELECT 1 FROM ai_usage_days WHERE registration_id = $1`, [registrationId]);
    const accounts = await sql().query(`SELECT 1 FROM ai_usage_account_days WHERE registration_id = $1`, [
      registrationId,
    ]);
    const rejections = await sql().query<{ reason_code: string }>(
      `SELECT reason_code FROM intake_rejections WHERE device_id = $1`,
      [deviceId],
    );
    const cred = await sql().query<{ last_accepted_at: Date | null; secret_used_at: Date | null }>(
      `SELECT last_accepted_at, secret_used_at FROM device_credentials WHERE id = $1`,
      [credentialId],
    );
    return {
      dayCount: days.rowCount ?? 0,
      accountCount: accounts.rowCount ?? 0,
      rejections: rejections.rows.map((r) => r.reason_code),
      lastAcceptedAt: cred.rows[0]?.last_accepted_at?.toISOString() ?? null,
      secretUsedAt: cred.rows[0]?.secret_used_at?.toISOString() ?? null,
    };
  };

  beforeAll(async () => {
    await h.start();
    await h.allowlisted();
    await sql().query(`ALTER TABLE collector_allowlist_versions DISABLE TRIGGER USER`);
    try {
      await sql().query(`UPDATE collector_allowlist_versions SET published_at = now() - interval '10 days'`);
    } finally {
      await sql().query(`ALTER TABLE collector_allowlist_versions ENABLE TRIGGER USER`);
    }
  }, 300000);

  afterAll(async () => {
    await h.stop();
  });

  it('VD-9: a two-day batch where one day is valid and one has invalid accounts fails 422 without writing days, accounts, rejections, last_accepted_at or emitting events', async () => {
    const notice = await h.published({ includesAccountIdentity: true, requiresReacknowledgement: true });
    const person = await holder();
    const { device, token, credentialId } = await h.collected(person, notice);
    const registrationId = device.registrationId as string;
    await sql().query(`UPDATE device_registrations SET acknowledged_from = now() - interval '5 days' WHERE id = $1`, [
      registrationId,
    ]);
    const acceptFromAt = await h.sessionAcceptFromAt(token);
    const emitSpy = jest.spyOn(h.ctx.app.get(CollectorUsageListeners), 'emit');
    const before = await countsOf(registrationId, device.id, credentialId);

    try {
      const res = await h
        .sendUsage(token, {
          generatedAt: new Date().toISOString(),
          acceptFromAt,
          days: [
            {
              date: today(),
              tools: [
                {
                  tool: 'CODEX',
                  coverage: 'PARTIAL',
                  responses: 5,
                  totalTokens: 100,
                  accounts: [{ ref: REF_1, email: 'lan.ai@saoviet.example', responses: 2, totalTokens: 40 }],
                },
              ],
            },
            {
              date: yesterday(),
              tools: [
                {
                  tool: 'CODEX',
                  coverage: 'PARTIAL',
                  responses: 2,
                  totalTokens: 100,
                  accounts: [{ ref: REF_1, email: 'bad@saoviet.example', responses: 5, totalTokens: 40 }],
                },
              ],
            },
          ],
        })
        .expect(422);

      expect(h.codeOf(res)).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(res.body)).not.toContain('saoviet.example');
      const after = await countsOf(registrationId, device.id, credentialId);
      expect(after.dayCount).toBe(before.dayCount);
      expect(after.accountCount).toBe(before.accountCount);
      expect(after.rejections).toEqual(before.rejections);
      expect(after.lastAcceptedAt).toBe(before.lastAcceptedAt);
      expect(after.secretUsedAt).not.toBeNull();
      expect(emitSpy).not.toHaveBeenCalled();
    } finally {
      emitSpy.mockRestore();
    }
  });

  it('VD-10: an ACTIVE machine under a notice without includesAccountIdentity answers 403 DEVICE.ACCOUNT_IDENTITY_NOT_ACKNOWLEDGED for accounts (even []) and writes nothing', async () => {
    const notice = await h.published({ includesAccountIdentity: false, requiresReacknowledgement: false });
    const person = await holder();
    const { device, token, credentialId } = await h.collected(person, notice);
    const registrationId = device.registrationId as string;
    const acceptFromAt = await h.sessionAcceptFromAt(token);

    for (const accounts of [[{ ref: REF_1, email: null, responses: 1, totalTokens: 10 }], []]) {
      const res = await h
        .sendUsage(token, {
          generatedAt: new Date().toISOString(),
          acceptFromAt,
          days: [
            {
              date: today(),
              tools: [{ tool: 'CODEX', coverage: 'PARTIAL', responses: 3, totalTokens: 100, accounts }],
            },
          ],
        })
        .expect(403);
      expect(h.codeOf(res)).toBe('DEVICE.ACCOUNT_IDENTITY_NOT_ACKNOWLEDGED');
    }

    const after = await countsOf(registrationId, device.id, credentialId);
    expect(after.dayCount).toBe(0);
    expect(after.accountCount).toBe(0);
    expect(after.rejections).toEqual([]);
    expect(after.lastAcceptedAt).toBeNull();
  });

  it('VD-11c: reacknowledgement notice and batch with accounts serialize on the registration lock in both orders', async () => {
    // Direction 1: batch holds FOR SHARE on registration first; publish requiring reacknowledgement waits; batch succeeds, next batch gets 403 NOT_ACKNOWLEDGED.
    const v1 = await h.published({ includesAccountIdentity: true, requiresReacknowledgement: true });
    const p1 = await holder();
    const m1 = await h.collected(p1, v1);
    const reg1 = m1.device.registrationId as string;
    const accept1 = await h.sessionAcceptFromAt(m1.token);

    const credRepo = h.ctx.app.get(CredentialRepo);
    const origLock = credRepo.lockIntakeFacts.bind(credRepo);
    const batchLocked = deferred();
    const releaseBatch = deferred();
    let pauseOnce = true;
    const lockSpy = jest.spyOn(credRepo, 'lockIntakeFacts').mockImplementation(async (tx, cid) => {
      const facts = await origLock(tx, cid);
      if (pauseOnce && cid === m1.credentialId) {
        pauseOnce = false;
        batchLocked.resolve();
        await releaseBatch.promise;
      }
      return facts;
    });

    const payload1 = {
      generatedAt: new Date().toISOString(),
      acceptFromAt: accept1,
      days: [
        {
          date: today(),
          tools: [
            {
              tool: 'CODEX',
              coverage: 'PARTIAL',
              responses: 3,
              totalTokens: 90,
              accounts: [{ ref: REF_1, email: 'lan.ai@saoviet.example', responses: 2, totalTokens: 60 }],
            },
          ],
        },
      ],
    };

    try {
      const batch1Promise = h.sendUsage(m1.token, payload1).then((r) => r);
      await batchLocked.promise;
      const publishPromise = h.published({ includesAccountIdentity: true, requiresReacknowledgement: true });
      await waitForLockWaiters(sql(), 1);
      releaseBatch.resolve();

      const [batch1Res] = await Promise.all([batch1Promise, publishPromise]);
      expect(batch1Res.status).toBe(200);

      const nextRes = await h.sendUsage(m1.token, payload1).expect(403);
      expect(h.codeOf(nextRes)).toBe('DEVICE.NOT_ACKNOWLEDGED');
      const after1 = await countsOf(reg1, m1.device.id, m1.credentialId);
      expect(after1.dayCount).toBe(1);
      expect(after1.rejections).toEqual(['NOT_ACKNOWLEDGED']);
    } finally {
      releaseBatch.resolve();
      lockSpy.mockRestore();
    }

    // Direction 2: publish holds FOR UPDATE on registration (clearAcknowledgements) first; batch waits and then receives 403 NOT_ACKNOWLEDGED.
    const v2 = await h.published({ includesAccountIdentity: true, requiresReacknowledgement: true });
    const p2 = await holder();
    const m2 = await h.collected(p2, v2);
    const reg2 = m2.device.registrationId as string;
    const accept2 = await h.sessionAcceptFromAt(m2.token);

    const holderConn = new Client({ connectionString: h.ctx.database.url });
    await holderConn.connect();
    try {
      await holderConn.query('BEGIN');
      await holderConn.query(`SELECT id FROM device_registrations WHERE id = $1 FOR UPDATE`, [reg2]);
      await holderConn.query(`UPDATE device_registrations SET acknowledged_from = NULL WHERE id = $1`, [reg2]);

      const waitingBatch = h
        .sendUsage(m2.token, {
          generatedAt: new Date().toISOString(),
          acceptFromAt: accept2,
          days: [
            {
              date: today(),
              tools: [
                {
                  tool: 'CODEX',
                  coverage: 'PARTIAL',
                  responses: 3,
                  totalTokens: 90,
                  accounts: [{ ref: REF_1, email: 'lan.ai@saoviet.example', responses: 2, totalTokens: 60 }],
                },
              ],
            },
          ],
        })
        .then((r) => r);

      await waitForLockWaiters(sql(), 1);
      await holderConn.query('COMMIT');

      const refused = await waitingBatch;
      expect(refused.status).toBe(403);
      expect(h.codeOf(refused)).toBe('DEVICE.NOT_ACKNOWLEDGED');
      const after2 = await countsOf(reg2, m2.device.id, m2.credentialId);
      expect(after2.dayCount).toBe(0);
      expect(after2.accountCount).toBe(0);
      expect(after2.rejections).toEqual(['NOT_ACKNOWLEDGED']);
    } finally {
      await holderConn.query('ROLLBACK').catch(() => undefined);
      await holderConn.end();
    }
  });

  it('VD-11e: a batch waiting on the registration lock sees a concurrent notice turning off includesAccountIdentity without reacknowledgement and answers 403', async () => {
    const vOn = await h.published({ includesAccountIdentity: true, requiresReacknowledgement: true });
    const person = await holder();
    const { device, token, credentialId } = await h.collected(person, vOn);
    const registrationId = device.registrationId as string;
    const acceptFromAt = await h.sessionAcceptFromAt(token);

    const blocker = new Client({ connectionString: h.ctx.database.url });
    await blocker.connect();
    try {
      await blocker.query('BEGIN');
      await blocker.query(`SELECT id FROM device_registrations WHERE id = $1 FOR UPDATE`, [registrationId]);

      const waitingBatch = h
        .sendUsage(token, {
          generatedAt: new Date().toISOString(),
          acceptFromAt,
          days: [
            {
              date: today(),
              tools: [
                {
                  tool: 'CODEX',
                  coverage: 'PARTIAL',
                  responses: 3,
                  totalTokens: 90,
                  accounts: [{ ref: REF_1, email: 'lan.ai@saoviet.example', responses: 2, totalTokens: 60 }],
                },
              ],
            },
          ],
        })
        .then((r) => r);

      await waitForLockWaiters(sql(), 1);
      await h.published({ includesAccountIdentity: false, requiresReacknowledgement: false });
      await blocker.query('ROLLBACK');

      const res = await waitingBatch;
      expect(res.status).toBe(403);
      expect(h.codeOf(res)).toBe('DEVICE.ACCOUNT_IDENTITY_NOT_ACKNOWLEDGED');
      expect(h.dataOf<SessionWire>(await h.session(token).expect(200))).toMatchObject({
        state: 'ACTIVE',
        accountIdentityAcknowledged: false,
      });
      const after = await countsOf(registrationId, device.id, credentialId);
      expect(after.dayCount).toBe(0);
      expect(after.accountCount).toBe(0);
      expect(after.rejections).toEqual([]);
    } finally {
      await blocker.query('ROLLBACK').catch(() => undefined);
      await blocker.end();
    }
  });
});
