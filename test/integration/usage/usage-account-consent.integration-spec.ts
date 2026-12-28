import { PrismaService } from '../../../src/infrastructure/database/prisma.service';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { DevicesApi } from '../../../src/modules/devices/public/devices.api';
import { ApiAccount } from '../../support/api-accounts';
import { DevicesHarness, NOTICE_TEXT, type SessionWire } from '../../support/devices-harness';

const h = new DevicesHarness();

function deferred<T = void>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe('account identity consent in collector session and intake context (integration, real PostgreSQL)', () => {
  let counter = 0;
  const runner = (): TransactionRunner => h.ctx.app.get(TransactionRunner);
  const devices = (): DevicesApi => h.ctx.app.get(DevicesApi);
  const holder = async (): Promise<ApiAccount> => {
    counter += 1;
    return h.account(`E-ACC${counter}`, await h.person(`E-ACC${counter}`), 'EMPLOYEE');
  };

  beforeAll(async () => {
    await h.start();
    await h.allowlisted();
  }, 300000);

  afterAll(async () => {
    await h.stop();
  });

  it('VD-11: turning includesAccountIdentity on moves active machines to awaiting acknowledgement, and acknowledging makes session report true', async () => {
    const v1 = await h.published({ includesAccountIdentity: false, requiresReacknowledgement: false });
    const person = await holder();
    const { device, token, credentialId } = await h.collected(person, v1);

    expect(h.dataOf<SessionWire>(await h.session(token).expect(200))).toMatchObject({
      state: 'ACTIVE',
      accountIdentityAcknowledged: false,
    });
    expect(await runner().run((tx) => devices().getIntakeContext(tx, credentialId))).toMatchObject({
      state: 'ACTIVE',
      accountIdentityAcknowledged: false,
    });

    const missing = await h
      .publishNotice({
        ...NOTICE_TEXT,
        includesToolStatus: false,
        includesAccountIdentity: true,
      })
      .expect(422);
    expect(h.codeOf(missing)).toBe('VALIDATION_ERROR');

    const refused = await h
      .publishNotice({
        ...NOTICE_TEXT,
        includesToolStatus: false,
        includesAccountIdentity: true,
        requiresReacknowledgement: false,
      })
      .expect(422);
    expect(h.codeOf(refused)).toBe('MONITORING_NOTICE.REACKNOWLEDGEMENT_REQUIRED');

    const v2 = await h.published({ includesAccountIdentity: true, requiresReacknowledgement: true });
    expect(h.dataOf<SessionWire>(await h.session(token).expect(200))).toMatchObject({
      state: 'AWAITING_ACKNOWLEDGEMENT',
      accountIdentityAcknowledged: false,
    });

    await h.acknowledge(person, device.registrationId as string, v2.id).expect(201);
    expect(h.dataOf<SessionWire>(await h.session(token).expect(200))).toMatchObject({
      state: 'ACTIVE',
      accountIdentityAcknowledged: true,
    });
    expect(await runner().run((tx) => devices().getIntakeContext(tx, credentialId))).toMatchObject({
      state: 'ACTIVE',
      accountIdentityAcknowledged: true,
    });
  });

  it('VD-11d: on -> on and on -> off with requiresReacknowledgement = false keep the machine ACTIVE while toggling accountIdentityAcknowledged', async () => {
    const vOn = await h.published({ includesAccountIdentity: true, requiresReacknowledgement: true });
    const person = await holder();
    const { token, credentialId } = await h.collected(person, vOn);

    await h.published({ includesAccountIdentity: true, requiresReacknowledgement: false });
    expect(h.dataOf<SessionWire>(await h.session(token).expect(200))).toMatchObject({
      state: 'ACTIVE',
      accountIdentityAcknowledged: true,
    });
    expect(await runner().run((tx) => devices().getIntakeContext(tx, credentialId))).toMatchObject({
      state: 'ACTIVE',
      accountIdentityAcknowledged: true,
    });

    await h.published({ includesAccountIdentity: false, requiresReacknowledgement: false });
    expect(h.dataOf<SessionWire>(await h.session(token).expect(200))).toMatchObject({
      state: 'ACTIVE',
      accountIdentityAcknowledged: false,
    });
    expect(await runner().run((tx) => devices().getIntakeContext(tx, credentialId))).toMatchObject({
      state: 'ACTIVE',
      accountIdentityAcknowledged: false,
    });
  });

  it('VD-11f: omitting includesAccountIdentity when publishing turns it off (session false), while enabling includesToolStatus still demands reacknowledgement', async () => {
    const vOn = await h.published({
      includesToolStatus: false,
      includesAccountIdentity: true,
      requiresReacknowledgement: true,
    });
    const person = await holder();
    const { token } = await h.collected(person, vOn);
    expect(h.dataOf<SessionWire>(await h.session(token).expect(200)).accountIdentityAcknowledged).toBe(true);

    const refusedTool = await h
      .publishNotice({
        ...NOTICE_TEXT,
        includesToolStatus: true,
        includesAccountIdentity: true,
        requiresReacknowledgement: false,
      })
      .expect(422);
    expect(h.codeOf(refusedTool)).toBe('MONITORING_NOTICE.REACKNOWLEDGEMENT_REQUIRED');

    await h
      .publishNotice({
        ...NOTICE_TEXT,
        includesToolStatus: false,
        requiresReacknowledgement: false,
      })
      .expect(201);
    expect(h.dataOf<SessionWire>(await h.session(token).expect(200))).toMatchObject({
      state: 'ACTIVE',
      accountIdentityAcknowledged: false,
    });
  });

  it('VD-11b: a notice enabling includesAccountIdentity committed right after GET /device-session runs its first SQL query never pairs ACTIVE with true', async () => {
    const vOff = await h.published({ includesAccountIdentity: false, requiresReacknowledgement: false });
    const person = await holder();
    const { token } = await h.collected(person, vOff);

    const prisma = h.ctx.app.get(PrismaService);
    const firstQueryDone = deferred();
    const resumeSession = deferred();
    const originalQueryRaw = prisma.$queryRaw.bind(prisma);
    let pausedOnce = false;
    const flattenSql = (node: unknown): string => {
      if (typeof node === 'string') return node;
      if (Array.isArray(node)) return node.map(flattenSql).join(' ');
      if (node && typeof node === 'object') {
        const sql = node as { sql?: unknown; strings?: readonly string[]; values?: readonly unknown[] };
        const parts: string[] = [];
        if (typeof sql.sql === 'string') parts.push(sql.sql);
        if (Array.isArray(sql.strings)) parts.push(sql.strings.join(' '));
        if (Array.isArray(sql.values)) parts.push(sql.values.map(flattenSql).join(' '));
        return parts.join(' ');
      }
      return '';
    };
    const spy = jest.spyOn(prisma, '$queryRaw').mockImplementation((async (
      ...args: Parameters<typeof originalQueryRaw>
    ) => {
      const result = await originalQueryRaw(...args);
      const sqlText = flattenSql(args[0]);
      if (!pausedOnce && sqlText.includes('acknowledged_from')) {
        pausedOnce = true;
        firstQueryDone.resolve();
        await resumeSession.promise;
      }
      return result;
    }) as typeof prisma.$queryRaw);

    try {
      const sessionCall = h.session(token).then((res) => {
        expect(res.status).toBe(200);
        return h.dataOf<SessionWire>(res);
      });
      await firstQueryDone.promise;
      await h.published({ includesAccountIdentity: true, requiresReacknowledgement: true });
      resumeSession.resolve();

      const session = await sessionCall;
      expect(session.state).toBe('ACTIVE');
      expect(session.accountIdentityAcknowledged).toBe(false);
    } finally {
      spy.mockRestore();
    }
  });
});
