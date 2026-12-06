import type { ConfigService } from '@nestjs/config';
import type { ConfirmationChallenge } from '../../../generated/prisma/client';
import type { EnvironmentVariables } from '../../../infrastructure/config/env-schema';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditApi } from '../../audit/public/audit.api';
import type { NotificationsApi } from '../../notifications/public/notifications.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { AccountRecordService } from '../accounts/account-record.service';
import { ConfirmationRefusedError } from '../public/confirmation.errors';
import type { ConfirmationFields, VerifyConfirmationInput } from '../public/confirmation.types';
import type { ConfirmationChallengeRepo, NewConfirmationChallenge } from './confirmation-challenge.repo';
import { ConfirmationChallengeService } from './confirmation-challenge.service';
import { hashConfirmationCode } from './confirmation-code.policy';

const NOW = new Date('2026-12-04T02:00:00.000Z');
const PEPPER = 'test-pepper';
const CHALLENGE_ID = '00000000-0000-4000-8000-000000000001';
const tx = {} as DbTx;
const actor: AuthenticatedPrincipal = {
  subject: 'acc-fin',
  appUserId: 'acc-fin',
  employeeId: 'emp-fin',
  sessionId: 'sess-1',
  directRoles: ['FINANCE'],
  roles: ['FINANCE'],
};
const secondsAfter = (seconds: number) => new Date(NOW.getTime() + seconds * 1000);

function storedChallenge(change: Partial<ConfirmationChallenge> = {}): ConfirmationChallenge {
  return {
    id: CHALLENGE_ID,
    organizationId: 'org-1',
    purpose: 'BUDGET_TRANSFER',
    subjectKey: 'subject-1',
    actorEmployeeId: actor.employeeId,
    actorAppUserId: actor.appUserId,
    sentTo: 'finance@acme.vn',
    codeHash: hashConfirmationCode(PEPPER, {
      purpose: 'BUDGET_TRANSFER',
      subjectKey: 'subject-1',
      challengeId: CHALLENGE_ID,
      code: '042719',
    }),
    statementVersion: 'BT-EXEC-1',
    emailOutboxId: 'outbox-1',
    attempts: 0,
    expiresAt: secondsAfter(600),
    consumedAt: null,
    supersededAt: null,
    lockedAt: null,
    createdAt: NOW,
    ...change,
  };
}

function setup(
  options: {
    challenge?: ConfirmationChallenge | null;
    recent?: Date[];
    retryAfterMs?: number;
    email?: string | null;
  } = {},
) {
  const calls: string[] = [];
  const step =
    <T>(name: string, value: T) =>
    () => {
      calls.push(name);
      return Promise.resolve(value);
    };
  const repo = {
    lockActorPurpose: jest.fn(step('lockActorPurpose', undefined)),
    findRecent: jest.fn(
      step(
        'findRecent',
        (options.recent ?? []).map((createdAt) => ({ createdAt })),
      ),
    ),
    supersedeOpen: jest.fn(step('supersedeOpen', undefined)),
    create: jest.fn<Promise<void>, [DbTx, NewConfirmationChallenge]>(step('create', undefined)),
    lockById: jest.fn(step('lockById', options.challenge === undefined ? storedChallenge() : options.challenge)),
    recordFailedAttempt: jest.fn(step('recordFailedAttempt', undefined)),
    markConsumed: jest.fn(step('markConsumed', undefined)),
  };
  const consume = jest.fn(() => {
    calls.push('consume');
    const retryAfterMs = options.retryAfterMs ?? 0;
    return Promise.resolve({ allowed: retryAfterMs === 0, retryAfterMs });
  });
  const enqueueEmail = jest.fn<Promise<{ id: string }>, [DbTx, { payload: Record<string, unknown> }]>(
    step('enqueueEmail', { id: 'outbox-1' }),
  );
  const record = jest.fn<Promise<void>, [DbTx, Record<string, unknown>]>(step('audit', undefined));
  const findLoginEmail = jest.fn(
    step('findLoginEmail', options.email === undefined ? 'finance@acme.vn' : options.email),
  );
  const service = new ConfirmationChallengeService(
    repo as unknown as ConfirmationChallengeRepo,
    { findLoginEmail } as unknown as AccountRecordService,
    { getOrganization: () => Promise.resolve({ timeZone: 'Asia/Ho_Chi_Minh' }) } as unknown as OrganizationReadApi,
    { enqueueEmail } as unknown as NotificationsApi,
    { record } as unknown as AuditApi,
    { consume },
    { get: () => PEPPER } as unknown as ConfigService<EnvironmentVariables, true>,
  );

  return { service, repo, consume, enqueueEmail, record, findLoginEmail, calls };
}

const issueInput = {
  organizationId: 'org-1',
  actor,
  purpose: 'BUDGET_TRANSFER',
  subjectKey: 'subject-1',
  statement: { version: 'BT-EXEC-1', text: 'Tôi xác nhận.' },
  mail: { title: 'Chuyển ngân sách', lines: ['Từ ENG', 'Sang DES'] },
  now: NOW,
};

function verifyInput(
  fields: Partial<ConfirmationFields> = {},
  change: Partial<VerifyConfirmationInput> = {},
): VerifyConfirmationInput {
  return {
    organizationId: 'org-1',
    actor,
    purpose: 'BUDGET_TRANSFER',
    subjectKey: 'subject-1',
    currentStatementVersion: 'BT-EXEC-1',
    fields: {
      challengeId: CHALLENGE_ID,
      code: '042719',
      statementVersion: 'BT-EXEC-1',
      statementAccepted: true,
      ...fields,
    },
    now: NOW,
    ...change,
  };
}

async function refusalOf(work: Promise<unknown>): Promise<ConfirmationRefusedError> {
  const error: unknown = await work.then(
    () => null,
    (thrown: unknown) => thrown,
  );
  if (!(error instanceof ConfirmationRefusedError)) throw new Error(`expected a refusal, got ${String(error)}`);

  return error;
}

describe('ConfirmationChallengeService.issue', () => {
  it('locks, limits the act, counts the account quota, then supersedes, mails, stores and audits (SPEC 3.0, R-3)', async () => {
    const h = setup();

    const issued = await h.service.issue(tx, issueInput);

    expect(h.calls).toEqual([
      'lockActorPurpose',
      'findRecent',
      'consume',
      'findLoginEmail',
      'supersedeOpen',
      'enqueueEmail',
      'create',
      'audit',
    ]);
    expect(h.consume).toHaveBeenCalledWith({
      bucket: 'confirmation-code',
      appUserId: 'acc-fin',
      limit: 20,
      windowMs: 3_600_000,
    });
    expect(h.repo.findRecent).toHaveBeenCalledWith(tx, 'emp-fin', 'BUDGET_TRANSFER', 'subject-1', secondsAfter(-3600));
    expect(h.repo.supersedeOpen).toHaveBeenCalledWith(tx, 'emp-fin', 'BUDGET_TRANSFER', NOW);
    expect(issued).toEqual({
      challengeId: expect.stringMatching(/^[0-9a-f-]{36}$/) as string,
      expiresAt: secondsAfter(600).toISOString(),
      resendAvailableAt: secondsAfter(60).toISOString(),
      sentTo: 'fi***@acme.vn',
      statement: issueInput.statement,
    });
  });

  it('mails the code to the login email of the actor and stores only its bound hash', async () => {
    const h = setup();

    const issued = await h.service.issue(tx, issueInput);

    const [, mail] = h.enqueueEmail.mock.calls[0];
    const code = String(mail.payload.code);
    expect(code).toMatch(/^\d{6}$/);
    expect(mail).toEqual({
      organizationId: 'org-1',
      recipient: 'finance@acme.vn',
      template: 'CONFIRMATION_CODE',
      locale: 'vi',
      actionTokenHash: null,
      payload: {
        code,
        expiresAt: issued.expiresAt,
        title: 'Chuyển ngân sách',
        lines: ['Từ ENG', 'Sang DES'],
        statement: 'Tôi xác nhận.',
        timeZone: 'Asia/Ho_Chi_Minh',
      },
    });
    expect(h.repo.create).toHaveBeenCalledWith(tx, {
      id: issued.challengeId,
      organizationId: 'org-1',
      purpose: 'BUDGET_TRANSFER',
      subjectKey: 'subject-1',
      actorEmployeeId: 'emp-fin',
      actorAppUserId: 'acc-fin',
      sentTo: 'finance@acme.vn',
      codeHash: hashConfirmationCode(PEPPER, {
        purpose: 'BUDGET_TRANSFER',
        subjectKey: 'subject-1',
        challengeId: issued.challengeId,
        code,
      }),
      statementVersion: 'BT-EXEC-1',
      emailOutboxId: 'outbox-1',
      expiresAt: secondsAfter(600),
      createdAt: NOW,
    });
    const [, event] = h.record.mock.calls[0];
    expect(event).toEqual({
      organizationId: 'org-1',
      actorKind: 'USER',
      actorAppUserId: 'acc-fin',
      actorRoles: ['FINANCE'],
      action: 'CONFIRMATION.CODE_SENT',
      resourceType: 'CONFIRMATION_CHALLENGE',
      resourceId: issued.challengeId,
      before: null,
      after: {
        purpose: 'BUDGET_TRANSFER',
        subjectKey: 'subject-1',
        statementVersion: 'BT-EXEC-1',
        expiresAt: issued.expiresAt,
        sentToMasked: 'fi***@acme.vn',
      },
      correlationId: 'sess-1',
    });
  });

  it.each([
    ['the account quota is spent', { retryAfterMs: 120_000 }, 120],
    ['a code was asked less than 60 s ago', { recent: [secondsAfter(-30)] }, 30],
    ['5 codes were asked for this act within the hour', { recent: [-61, -62, -63, -64, -3000].map(secondsAfter) }, 600],
  ])('refuses RATE_LIMITED when %s, and sends nothing', async (_case, options, retryAfterSeconds) => {
    const h = setup(options);

    const error = await refusalOf(h.service.issue(tx, issueInput));

    expect([error.reason, error.details]).toEqual(['RATE_LIMITED', { retryAfterSeconds }]);
    expect(h.consume).toHaveBeenCalledTimes('retryAfterMs' in options ? 1 : 0); // review R-3: a refused resend costs no quota
    expect(h.enqueueEmail).not.toHaveBeenCalled();
    expect(h.repo.supersedeOpen).not.toHaveBeenCalled();
    expect(h.repo.create).not.toHaveBeenCalled();
  });

  it('allows another code 60 s after the last one', async () => {
    const h = setup({ recent: [secondsAfter(-60)] });

    await expect(h.service.issue(tx, issueInput)).resolves.toHaveProperty('challengeId');
  });

  it('refuses NO_LOGIN_EMAIL for an actor without a login email, and keeps their open codes', async () => {
    const h = setup({ email: null });

    const error = await refusalOf(h.service.issue(tx, issueInput));

    expect(error.reason).toBe('NO_LOGIN_EMAIL');
    expect(h.findLoginEmail).toHaveBeenCalledWith('acc-fin');
    expect(h.repo.supersedeOpen).not.toHaveBeenCalled();
    expect(h.enqueueEmail).not.toHaveBeenCalled();
  });
});

describe('ConfirmationChallengeService.verify', () => {
  it('locks the row, consumes the right code and answers with the masked address (SPEC 3.0)', async () => {
    const h = setup();

    await expect(h.service.verify(tx, verifyInput())).resolves.toEqual({
      kind: 'OK',
      challengeId: CHALLENGE_ID,
      verifiedEmail: 'fi***@acme.vn',
      statementVersion: 'BT-EXEC-1',
    });
    expect(h.repo.lockById).toHaveBeenCalledWith(tx, CHALLENGE_ID);
    expect(h.repo.markConsumed).toHaveBeenCalledWith(tx, CHALLENGE_ID, NOW);
    expect(h.repo.recordFailedAttempt).not.toHaveBeenCalled();
  });

  it.each<[string, Parameters<typeof setup>[0], VerifyConfirmationInput, string]>([
    [
      'the statement not accepted, before anything about the code',
      { challenge: null },
      verifyInput({ statementAccepted: false }),
      'STATEMENT_NOT_ACCEPTED',
    ],
    ['no such challenge', { challenge: null }, verifyInput(), 'CODE_EXPIRED'],
    [
      'a challenge of another person',
      { challenge: storedChallenge({ actorEmployeeId: 'emp-2' }) },
      verifyInput(),
      'CODE_EXPIRED',
    ],
    ['a challenge of another purpose', {}, verifyInput({}, { purpose: 'BUDGET_REVIEW_SIGN' }), 'CODE_EXPIRED'],
    ['a challenge of another organization', {}, verifyInput({}, { organizationId: 'org-2' }), 'CODE_EXPIRED'],
    ['a challenge at its expiry', { challenge: storedChallenge({ expiresAt: NOW }) }, verifyInput(), 'CODE_EXPIRED'],
    ['a consumed challenge', { challenge: storedChallenge({ consumedAt: NOW }) }, verifyInput(), 'CODE_EXPIRED'],
    ['a superseded challenge', { challenge: storedChallenge({ supersededAt: NOW }) }, verifyInput(), 'CODE_EXPIRED'],
    [
      'an expired challenge that is also locked',
      { challenge: storedChallenge({ expiresAt: NOW, lockedAt: NOW, attempts: 5 }) },
      verifyInput(),
      'CODE_EXPIRED',
    ],
    [
      'a locked challenge, before its subject',
      { challenge: storedChallenge({ lockedAt: NOW, attempts: 5 }) },
      verifyInput({}, { subjectKey: 'subject-2' }),
      'CODE_LOCKED',
    ],
    [
      'another subject, before the statement version',
      {},
      verifyInput({ statementVersion: 'OLD' }, { subjectKey: 'subject-2' }),
      'SUBJECT_MISMATCH',
    ],
    [
      'a body naming another statement version than the code was sent with',
      {},
      verifyInput({ statementVersion: 'BT-EXEC-0' }),
      'STATEMENT_OUTDATED',
    ],
    [
      'a code sent with a statement that is no longer current',
      {},
      verifyInput({}, { currentStatementVersion: 'BT-EXEC-2' }),
      'STATEMENT_OUTDATED',
    ],
  ])('refuses %s, without counting an attempt', async (_case, options, input, reason) => {
    const h = setup(options);

    const error = await refusalOf(h.service.verify(tx, input));

    expect(error.reason).toBe(reason);
    expect(error.details).toEqual(
      reason === 'STATEMENT_OUTDATED' ? { currentVersion: input.currentStatementVersion } : undefined,
    );
    expect(h.repo.recordFailedAttempt).not.toHaveBeenCalled();
    expect(h.repo.markConsumed).not.toHaveBeenCalled();
    expect(h.record).not.toHaveBeenCalled();
  });

  it.each([
    [0, 4, null, 'INVALID'],
    [3, 1, null, 'INVALID'],
    [4, 0, NOW, 'LOCKED'],
  ])(
    'counts a wrong code on a challenge with %i attempts, audits it and returns %i left without throwing',
    async (attempts, attemptsLeft, lockedAt, outcome) => {
      const h = setup({ challenge: storedChallenge({ attempts }) });

      await expect(h.service.verify(tx, verifyInput({ code: '000000' }))).resolves.toEqual({
        kind: 'WRONG',
        attemptsLeft,
      });
      expect(h.repo.recordFailedAttempt).toHaveBeenCalledWith(tx, CHALLENGE_ID, attempts + 1, lockedAt);
      expect(h.repo.markConsumed).not.toHaveBeenCalled();
      expect(h.record.mock.calls[0][1]).toMatchObject({
        action: 'CONFIRMATION.CODE_REJECTED',
        resourceType: 'CONFIRMATION_CHALLENGE',
        resourceId: CHALLENGE_ID,
        before: null,
        after: { purpose: 'BUDGET_TRANSFER', subjectKey: 'subject-1', outcome, attemptsLeft },
      });
    },
  );
});

describe('ConfirmationChallengeService.refusalOf', () => {
  it('names a wrong code with attempts left CODE_INVALID, and the last one CODE_LOCKED', () => {
    const h = setup();

    const invalid = h.service.refusalOf({ kind: 'WRONG', attemptsLeft: 2 });
    const locked = h.service.refusalOf({ kind: 'WRONG', attemptsLeft: 0 });

    expect([invalid.reason, invalid.details]).toEqual(['CODE_INVALID', { attemptsLeft: 2 }]);
    expect([locked.reason, locked.details]).toEqual(['CODE_LOCKED', undefined]);
  });
});
