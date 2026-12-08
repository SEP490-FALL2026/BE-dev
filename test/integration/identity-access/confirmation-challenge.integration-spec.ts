import type { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { randomUUID } from 'node:crypto';
import {
  CONFIRMATION_CODE_STORE,
  type ConfirmationCodeStore,
} from '../../../src/infrastructure/confirmation-code/confirmation-code-store.port';
import { TransactionRunner, type DbTx } from '../../../src/infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../src/infrastructure/security/tokens/access-token-verifier.port';
import { ConfirmationChallengesApi } from '../../../src/modules/identity-access/public/confirmation-challenges.api';
import { ConfirmationRefusedError } from '../../../src/modules/identity-access/public/confirmation.errors';
import type {
  IssueConfirmationInput,
  IssuedConfirmation,
  VerifyConfirmationInput,
} from '../../../src/modules/identity-access/public/confirmation.types';
import { DemoAccountsApi } from '../../../src/modules/installation/public/demo-accounts.api';
import { confirmationBody, decryptConfirmationCode } from '../../support/confirmation-challenge';
import {
  createHttpTestApp,
  type HttpTestApp,
  seedInstallation,
  type SeededInstallation,
} from '../../support/http-test-app';

const STATEMENT = { version: 'BT-EXEC-1', text: 'Tôi xác nhận chuyển khoản ngân sách này.' };
const OUTBOX_ENV = { OUTBOX_PAYLOAD_KEY_ID: 'test', OUTBOX_PAYLOAD_KEY: Buffer.alloc(32, 0x5a).toString('base64') };

/** The shared confirmation codes through their public facade, against real PostgreSQL (`confirmation_uses`). */
describe('confirmation codes by email (integration, real PostgreSQL)', () => {
  let ctx: HttpTestApp;
  let seed: SeededInstallation;
  let api: ConfirmationChallengesApi;
  let store: ConfirmationCodeStore;
  let runner: TransactionRunner;
  let actor: AuthenticatedPrincipal;

  beforeAll(async () => {
    ctx = await createHttpTestApp({ env: OUTBOX_ENV });
    seed = await seedInstallation(ctx.app);
    api = ctx.app.get(ConfirmationChallengesApi, { strict: false });
    store = ctx.app.get<ConfirmationCodeStore>(CONFIRMATION_CODE_STORE, { strict: false });
    runner = ctx.app.get(TransactionRunner);
    const { appUserId, employeeId } = seed.superAdmin;
    actor = {
      subject: appUserId,
      appUserId,
      employeeId,
      sessionId: randomUUID(),
      directRoles: ['SUPER_ADMIN'],
      roles: ['SUPER_ADMIN'],
    };
  }, 300000);

  afterAll(async () => {
    await ctx?.close();
  });

  const issueIn = (tx: DbTx, input: Partial<IssueConfirmationInput> & { purpose: string }) =>
    api.issue(tx, {
      organizationId: seed.organizationId,
      actor,
      subjectKey: 'subject-1',
      supersedeScope: 'PURPOSE',
      accountBucket: 'confirmation-code',
      statement: STATEMENT,
      mail: { kind: 'GENERIC', title: 'Chuyển ngân sách', lines: ['Từ ENG', 'Sang DES'] },
      now: new Date(),
      ...input,
    });
  const issue = (input: Partial<IssueConfirmationInput> & { purpose: string }) =>
    runner.run((tx) => issueIn(tx, input));

  const verifyIn = (
    tx: DbTx,
    purpose: string,
    issued: IssuedConfirmation,
    code: string,
    change: Partial<VerifyConfirmationInput> = {},
  ) =>
    api.verify(tx, {
      organizationId: seed.organizationId,
      actor,
      purpose,
      subjectKey: 'subject-1',
      currentStatementVersion: STATEMENT.version,
      fields: confirmationBody(issued, code),
      now: new Date(),
      ...change,
    });

  const verifyAndSettle = async (...args: [string, IssuedConfirmation, string, Partial<VerifyConfirmationInput>?]) => {
    const pending: { challengeId?: string; settleToken?: string } = {};
    let committed = false;
    try {
      const outcome = await runner.run(async (tx) => {
        const res = await verifyIn(tx, ...args);
        if (res.kind === 'OK') {
          pending.challengeId = res.challengeId;
          pending.settleToken = res.settleToken;
        }
        return res;
      });
      committed = outcome.kind === 'OK';
      return outcome;
    } finally {
      if (pending.challengeId && pending.settleToken) {
        await api.settle(pending.challengeId, pending.settleToken, committed);
      }
    }
  };

  const codeOf = (issued: IssuedConfirmation) => decryptConfirmationCode(ctx, issued.challengeId);
  const wrong = (code: string) => (code === '000000' ? '000001' : '000000');

  async function refusalOf(work: Promise<unknown>): Promise<ConfirmationRefusedError> {
    const error: unknown = await work.then(
      () => null,
      (thrown: unknown) => thrown,
    );
    if (!(error instanceof ConfirmationRefusedError)) throw new Error(`expected a refusal, got ${String(error)}`);

    return error;
  }

  async function hasUseRow(challengeId: string): Promise<boolean> {
    const { rows } = await ctx.sql.query<{ challenge_id: string }>(
      `SELECT challenge_id FROM confirmation_uses WHERE challenge_id = $1`,
      [challengeId],
    );
    return rows.length === 1;
  }

  async function auditsOf(challengeId: string): Promise<{ action: string; after: Record<string, unknown> }[]> {
    const { rows } = await ctx.sql.query<{ action: string; after: Record<string, unknown> }>(
      `SELECT action, after FROM audit_events
        WHERE resource_type = 'CONFIRMATION_CHALLENGE' AND resource_id = $1 ORDER BY occurred_at, action`,
      [challengeId],
    );

    return rows;
  }

  async function whileHeld<T>(first: (tx: DbTx) => Promise<unknown>, second: () => Promise<T>): Promise<T> {
    let entered!: () => void;
    let release!: () => void;
    const inside = new Promise<void>((resolve) => (entered = resolve));
    const held = new Promise<void>((resolve) => (release = resolve));
    const running = runner.run(async (tx) => {
      await first(tx);
      entered();
      await held;
    });
    await inside;
    const other = second();
    await new Promise((resolve) => setTimeout(resolve, 150));
    release();
    await running;

    return other;
  }

  it('mails a 6-digit code to the login email, and the right code confirms once and records confirmation_uses', async () => {
    const issued = await issue({ purpose: 'P-ONCE' });
    const code = await codeOf(issued);
    const outboxId = await store.findOutboxId(issued.challengeId);

    expect(code).toMatch(/^\d{6}$/);
    expect(issued.sentTo).toBe('ad***@acme.vn');
    expect(outboxId).not.toBeNull();
    const { rows } = await ctx.sql.query<{ recipient: string; template: string }>(
      `SELECT recipient, template FROM email_outbox WHERE id = $1`,
      [outboxId],
    );
    expect(rows[0]).toMatchObject({ recipient: seed.superAdmin.email, template: 'CONFIRMATION_CODE' });

    await expect(verifyAndSettle('P-ONCE', issued, code)).resolves.toMatchObject({
      kind: 'OK',
      challengeId: issued.challengeId,
      verifiedEmail: 'ad***@acme.vn',
      sentTo: seed.superAdmin.email,
      statementVersion: STATEMENT.version,
    });
    expect(await hasUseRow(issued.challengeId)).toBe(true);
    expect(await store.findOutboxId(issued.challengeId)).toBeNull();
    expect((await refusalOf(verifyAndSettle('P-ONCE', issued, code))).reason).toBe('CODE_EXPIRED');
    expect((await auditsOf(issued.challengeId)).map((event) => event.action)).toEqual([
      'CONFIRMATION.CODE_SENT',
      'CONFIRMATION.CODE_USED',
    ]);
  });

  it('commits every wrong attempt, and the fifth locks the code', async () => {
    const issued = await issue({ purpose: 'P-LOCK' });
    const code = await codeOf(issued);

    for (const attemptsLeft of [4, 3, 2, 1]) {
      const outcome = await verifyAndSettle('P-LOCK', issued, wrong(code));
      expect(outcome).toEqual({ kind: 'WRONG', attemptsLeft });
    }
    const last = await verifyAndSettle('P-LOCK', issued, wrong(code));

    expect(last).toEqual({ kind: 'WRONG', attemptsLeft: 0 });
    expect(api.refusalOf({ kind: 'WRONG', attemptsLeft: 0 }).reason).toBe('CODE_LOCKED');
    expect(await hasUseRow(issued.challengeId)).toBe(false);
    expect((await refusalOf(verifyAndSettle('P-LOCK', issued, code))).reason).toBe('CODE_LOCKED');
    const rejected = (await auditsOf(issued.challengeId)).filter((e) => e.action === 'CONFIRMATION.CODE_REJECTED');
    expect(rejected.map((event) => event.after.attemptsLeft).sort()).toEqual([0, 1, 2, 3, 4]);
  });

  it('refuses the code for another subject, and after it expired', async () => {
    const issued = await issue({ purpose: 'P-SUBJECT' });
    const code = await codeOf(issued);

    const other = await refusalOf(verifyAndSettle('P-SUBJECT', issued, code, { subjectKey: 'subject-2' }));
    const late = await refusalOf(
      verifyAndSettle('P-SUBJECT', issued, code, { now: new Date(Date.now() + 11 * 60_000) }),
    );

    expect([other.reason, late.reason]).toEqual(['SUBJECT_MISMATCH', 'CODE_EXPIRED']);
    expect(await hasUseRow(issued.challengeId)).toBe(false);
  });

  it('makes the next code wait 60 s, and the new code replaces the old one with CODE_SUPERSEDED audit', async () => {
    const start = Date.now();
    const old = await issue({ purpose: 'P-RESEND', now: new Date(start) });
    const oldCode = await codeOf(old);

    const early = await refusalOf(issue({ purpose: 'P-RESEND', now: new Date(start + 30_000) }));
    const next = await issue({ purpose: 'P-RESEND', now: new Date(start + 61_000) });

    expect([early.reason, early.details]).toEqual(['RATE_LIMITED', { retryAfterSeconds: 30 }]);
    expect((await auditsOf(old.challengeId)).some((e) => e.action === 'CONFIRMATION.CODE_SUPERSEDED')).toBe(true);
    expect((await refusalOf(verifyAndSettle('P-RESEND', old, oldCode))).reason).toBe('CODE_EXPIRED');
    await expect(verifyAndSettle('P-RESEND', next, await codeOf(next))).resolves.toMatchObject({ kind: 'OK' });
  });

  it('VD-10: gives the code back when the act it confirmed rolls back and settle(false) runs', async () => {
    const issued = await issue({ purpose: 'P-ROLLBACK' });
    const code = await codeOf(issued);

    const pending: { challengeId?: string; settleToken?: string } = {};
    await expect(
      runner.run(async (tx) => {
        const res = await verifyIn(tx, 'P-ROLLBACK', issued, code);
        if (res.kind === 'OK') {
          pending.challengeId = res.challengeId;
          pending.settleToken = res.settleToken;
        }
        throw new Error('the act failed');
      }),
    ).rejects.toThrow('the act failed');
    if (pending.challengeId && pending.settleToken) {
      await api.settle(pending.challengeId, pending.settleToken, false);
    }

    expect(await hasUseRow(issued.challengeId)).toBe(false);
    await expect(verifyAndSettle('P-ROLLBACK', issued, code)).resolves.toMatchObject({ kind: 'OK' });
  });

  it('lets only one of two askings of the same moment send a code', async () => {
    const second = await whileHeld(
      (tx) => issueIn(tx, { purpose: 'P-RACE-ISSUE' }),
      () => refusalOf(issue({ purpose: 'P-RACE-ISSUE' })),
    );

    expect(second.reason).toBe('RATE_LIMITED');
  });

  it('VD-11: second concurrent verify while first is in progress gets CODE_IN_PROGRESS', async () => {
    const issued = await issue({ purpose: 'P-RACE-VERIFY' });
    const code = await codeOf(issued);

    const second = await whileHeld(
      (tx) => verifyIn(tx, 'P-RACE-VERIFY', issued, code),
      () => refusalOf(verifyAndSettle('P-RACE-VERIFY', issued, code)),
    );

    expect(second.reason).toBe('CODE_IN_PROGRESS');
    expect(await hasUseRow(issued.challengeId)).toBe(true);
  });

  it('VD-12: even without settle, a replay 31 s after commit is rejected by confirmation_uses and cleans the store', async () => {
    const start = Date.now();
    const issued = await issue({ purpose: 'P-NO-SETTLE', now: new Date(start) });
    const code = await codeOf(issued);

    await runner.run((tx) => verifyIn(tx, 'P-NO-SETTLE', issued, code, { now: new Date(start + 1_000) }));
    // Deliberately skip settle; wait 31 s past verifyingUntil.
    const replay = await refusalOf(verifyAndSettle('P-NO-SETTLE', issued, code, { now: new Date(start + 32_000) }));
    expect(replay.reason).toBe('CODE_EXPIRED');
    expect(await store.findOutboxId(issued.challengeId)).toBeNull();
  });

  it('VD-21: confirmation_uses is append-only (trigger refuses UPDATE, DELETE, TRUNCATE)', async () => {
    const issued = await issue({ purpose: 'P-GUARD' });
    const code = await codeOf(issued);
    await verifyAndSettle('P-GUARD', issued, code);
    const change = (sql: string) => ctx.sql.query(sql, [issued.challengeId]);

    await expect(
      change(`UPDATE confirmation_uses SET subject_key = 'x' WHERE challenge_id = $1`),
    ).rejects.toMatchObject({
      constraint: 'confirmation_uses_append_only',
    });
    await expect(change(`DELETE FROM confirmation_uses WHERE challenge_id = $1`)).rejects.toMatchObject({
      constraint: 'confirmation_uses_append_only',
    });
    await expect(ctx.sql.query('TRUNCATE confirmation_uses CASCADE')).rejects.toMatchObject({
      constraint: 'confirmation_uses_append_only',
    });
  });

  it('VD-22b: lets the seed command (separate app context) read the code from the shared store', async () => {
    const issued = await issue({ purpose: 'P-SEED' });
    const demo: INestApplicationContext = await NestFactory.createApplicationContext(
      (await import('../../../src/modules/installation/seed/seed-cli.module')).SeedCliModule,
      { logger: false },
    );
    try {
      await expect(demo.get(DemoAccountsApi).readConfirmationCode(issued.challengeId)).resolves.toBe(
        await codeOf(issued),
      );
    } finally {
      await demo.close();
    }
  });
});
