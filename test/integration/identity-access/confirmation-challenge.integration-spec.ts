import type { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { randomUUID } from 'node:crypto';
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

/** The shared confirmation codes (budget-review-v2, SPEC 3.0) through their public facade, against real PostgreSQL. */
describe('confirmation codes by email (integration, real PostgreSQL)', () => {
  let ctx: HttpTestApp;
  let seed: SeededInstallation;
  let api: ConfirmationChallengesApi;
  let runner: TransactionRunner;
  let actor: AuthenticatedPrincipal;

  beforeAll(async () => {
    ctx = await createHttpTestApp({ env: OUTBOX_ENV });
    seed = await seedInstallation(ctx.app);
    api = ctx.app.get(ConfirmationChallengesApi, { strict: false });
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
      statement: STATEMENT,
      mail: { title: 'Chuyển ngân sách', lines: ['Từ ENG', 'Sang DES'] },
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
  const verify = (...args: [string, IssuedConfirmation, string, Partial<VerifyConfirmationInput>?]) =>
    runner.run((tx) => verifyIn(tx, ...args));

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

  async function rowOf(challengeId: string) {
    const { rows } = await ctx.sql.query<{
      attempts: number;
      consumed: boolean;
      superseded: boolean;
      locked: boolean;
    }>(
      `SELECT attempts, consumed_at IS NOT NULL AS consumed, superseded_at IS NOT NULL AS superseded,
              locked_at IS NOT NULL AS locked
         FROM confirmation_challenges WHERE id = $1`,
      [challengeId],
    );

    return rows[0];
  }

  async function auditsOf(challengeId: string): Promise<{ action: string; after: Record<string, unknown> }[]> {
    const { rows } = await ctx.sql.query<{ action: string; after: Record<string, unknown> }>(
      `SELECT action, after FROM audit_events
        WHERE resource_type = 'CONFIRMATION_CHALLENGE' AND resource_id = $1 ORDER BY occurred_at, action`,
      [challengeId],
    );

    return rows;
  }

  /** Runs `first` and keeps its transaction open while `second` starts, then lets both end. */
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
    await new Promise((resolve) => setTimeout(resolve, 200));
    release();
    await running;

    return other;
  }

  // AC-1
  it('mails a 6-digit code to the login email, and the right code confirms once', async () => {
    const issued = await issue({ purpose: 'P-ONCE' });
    const code = await codeOf(issued);

    expect(code).toMatch(/^\d{6}$/);
    expect(issued.sentTo).toBe('ad***@acme.vn');
    const { rows } = await ctx.sql.query<{ recipient: string; template: string; code_hash: string }>(
      `SELECT o.recipient, o.template, c.code_hash
         FROM confirmation_challenges c JOIN email_outbox o ON o.id = c.email_outbox_id WHERE c.id = $1`,
      [issued.challengeId],
    );
    expect(rows[0]).toMatchObject({ recipient: seed.superAdmin.email, template: 'CONFIRMATION_CODE' });
    expect(rows[0].code_hash).not.toContain(code);

    await expect(verify('P-ONCE', issued, code)).resolves.toEqual({
      kind: 'OK',
      challengeId: issued.challengeId,
      verifiedEmail: 'ad***@acme.vn',
      statementVersion: STATEMENT.version,
    });
    expect(await rowOf(issued.challengeId)).toMatchObject({ consumed: true, attempts: 0 });
    expect((await refusalOf(verify('P-ONCE', issued, code))).reason).toBe('CODE_EXPIRED');
    expect((await auditsOf(issued.challengeId)).map((event) => event.action)).toEqual(['CONFIRMATION.CODE_SENT']);
  });

  // AC-1
  it('commits every wrong attempt, and the fifth locks the code', async () => {
    const issued = await issue({ purpose: 'P-LOCK' });
    const code = await codeOf(issued);

    for (const attemptsLeft of [4, 3, 2, 1]) {
      const outcome = await verify('P-LOCK', issued, wrong(code));
      expect(outcome).toEqual({ kind: 'WRONG', attemptsLeft });
      expect(await rowOf(issued.challengeId)).toMatchObject({ attempts: 5 - attemptsLeft, locked: false });
    }
    const last = await verify('P-LOCK', issued, wrong(code));

    expect(last).toEqual({ kind: 'WRONG', attemptsLeft: 0 });
    expect(api.refusalOf({ kind: 'WRONG', attemptsLeft: 0 }).reason).toBe('CODE_LOCKED');
    expect(await rowOf(issued.challengeId)).toMatchObject({ attempts: 5, locked: true, consumed: false });
    expect((await refusalOf(verify('P-LOCK', issued, code))).reason).toBe('CODE_LOCKED');
    const rejected = (await auditsOf(issued.challengeId)).filter((e) => e.action === 'CONFIRMATION.CODE_REJECTED');
    expect(rejected.map((event) => event.after.attemptsLeft).sort()).toEqual([0, 1, 2, 3, 4]);
  });

  // AC-1
  it('refuses the code for another subject, and after it expired', async () => {
    const issued = await issue({ purpose: 'P-SUBJECT' });
    const code = await codeOf(issued);

    const other = await refusalOf(verify('P-SUBJECT', issued, code, { subjectKey: 'subject-2' }));
    const late = await refusalOf(verify('P-SUBJECT', issued, code, { now: new Date(Date.now() + 11 * 60_000) }));

    expect([other.reason, late.reason]).toEqual(['SUBJECT_MISMATCH', 'CODE_EXPIRED']);
    expect(await rowOf(issued.challengeId)).toMatchObject({ attempts: 0, consumed: false });
  });

  // AC-1
  it('makes the next code wait 60 s, and the new code replaces the old one', async () => {
    const start = Date.now();
    const old = await issue({ purpose: 'P-RESEND', now: new Date(start) });
    const oldCode = await codeOf(old);

    const early = await refusalOf(issue({ purpose: 'P-RESEND', now: new Date(start + 30_000) }));
    const next = await issue({ purpose: 'P-RESEND', now: new Date(start + 61_000) });

    expect([early.reason, early.details]).toEqual(['RATE_LIMITED', { retryAfterSeconds: 30 }]);
    expect(await rowOf(old.challengeId)).toMatchObject({ superseded: true });
    expect((await refusalOf(verify('P-RESEND', old, oldCode))).reason).toBe('CODE_EXPIRED');
    await expect(verify('P-RESEND', next, await codeOf(next))).resolves.toMatchObject({ kind: 'OK' });
  });

  it('gives the code back when the act it confirmed rolls back', async () => {
    const issued = await issue({ purpose: 'P-ROLLBACK' });
    const code = await codeOf(issued);

    await expect(
      runner.run(async (tx) => {
        await verifyIn(tx, 'P-ROLLBACK', issued, code);
        throw new Error('the act failed');
      }),
    ).rejects.toThrow('the act failed');

    expect(await rowOf(issued.challengeId)).toMatchObject({ consumed: false });
    await expect(verify('P-ROLLBACK', issued, code)).resolves.toMatchObject({ kind: 'OK' });
  });

  it('lets only one of two askings of the same moment send a code', async () => {
    const second = await whileHeld(
      (tx) => issueIn(tx, { purpose: 'P-RACE-ISSUE' }),
      () => refusalOf(issue({ purpose: 'P-RACE-ISSUE' })),
    );

    expect(second.reason).toBe('RATE_LIMITED');
    const { rows } = await ctx.sql.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM confirmation_challenges WHERE purpose = 'P-RACE-ISSUE'`,
    );
    expect(rows[0].n).toBe(1);
  });

  it('lets only one of two acts of the same moment use a code', async () => {
    const issued = await issue({ purpose: 'P-RACE-VERIFY' });
    const code = await codeOf(issued);

    const second = await whileHeld(
      (tx) => verifyIn(tx, 'P-RACE-VERIFY', issued, code),
      () => refusalOf(verify('P-RACE-VERIFY', issued, code)),
    );

    expect(second.reason).toBe('CODE_EXPIRED');
  });

  it('lets the database only count an attempt or end a challenge, and never delete it', async () => {
    const issued = await issue({ purpose: 'P-GUARD' });
    const change = (sql: string) => ctx.sql.query(sql, [issued.challengeId]);

    await expect(change(`UPDATE confirmation_challenges SET subject_key = 'x' WHERE id = $1`)).rejects.toMatchObject({
      constraint: 'confirmation_challenges_immutable_fields',
    });
    await expect(change(`UPDATE confirmation_challenges SET attempts = 3 WHERE id = $1`)).rejects.toMatchObject({
      constraint: 'confirmation_challenges_transition',
    });
    await expect(change(`DELETE FROM confirmation_challenges WHERE id = $1`)).rejects.toMatchObject({
      constraint: 'confirmation_challenges_no_delete',
    });
    await expect(ctx.sql.query('TRUNCATE confirmation_challenges')).rejects.toMatchObject({
      constraint: 'confirmation_challenges_no_delete',
    });
  });

  it('lets the seed command read the code of a challenge from its outbox row', async () => {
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
