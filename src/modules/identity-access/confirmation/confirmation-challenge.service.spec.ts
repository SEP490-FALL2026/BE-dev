import type { ConfigService } from '@nestjs/config';
import { Prisma } from '../../../generated/prisma/client';
import type { EnvironmentVariables } from '../../../infrastructure/config/env-schema';
import { ConfirmationStoreUnavailableError } from '../../../infrastructure/confirmation-code/confirmation-code-store.port';
import { MemoryConfirmationCodeStore } from '../../../infrastructure/confirmation-code/memory-confirmation-code-store';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditApi } from '../../audit/public/audit.api';
import type { NotificationsApi } from '../../notifications/public/notifications.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { AccountRecordService } from '../accounts/account-record.service';
import { ConfirmationRefusedError } from '../public/confirmation.errors';
import { toConfirmationApiException } from '../public/confirmation.http-errors';
import type { ConfirmationFields, IssueConfirmationInput, VerifyConfirmationInput } from '../public/confirmation.types';
import type { NewConfirmationUse } from './confirmation-challenge.repo';
import { ConfirmationChallengeService } from './confirmation-challenge.service';

const NOW = new Date('2026-12-08T02:00:00.000Z');
const PEPPER = 'test-pepper';
const tx = {} as DbTx;
const actor: AuthenticatedPrincipal = {
  subject: 'acc-fin',
  appUserId: 'acc-fin',
  employeeId: 'emp-fin',
  sessionId: 'sess-1',
  directRoles: ['FINANCE'],
  roles: ['FINANCE'],
};
const afterSec = (s: number) => new Date(NOW.getTime() + s * 1000);

function setup(
  options: {
    email?: string | null;
    retryAfterMs?: number;
    hasUsed?: boolean;
    recordUseError?: Error;
    auditError?: Error;
  } = {},
) {
  MemoryConfirmationCodeStore.resetForTests();
  const store = new MemoryConfirmationCodeStore('slm-unit');
  const usedIds = new Set<string>();
  const uses = {
    hasUsed: jest.fn((_tx: DbTx, id: string) => Promise.resolve(options.hasUsed ?? usedIds.has(id))),
    wasUsed: jest.fn((_tx: DbTx, id: string) => Promise.resolve(usedIds.has(id))),
    recordUse: jest.fn((_tx: DbTx, data: NewConfirmationUse) => {
      if (options.recordUseError) return Promise.reject(options.recordUseError);
      usedIds.add(data.challengeId);
      return Promise.resolve();
    }),
  };
  const bucketCounts = new Map<string, number>();
  const consume = jest.fn((req: { bucket: string; limit: number }) => {
    if (options.retryAfterMs && options.retryAfterMs > 0) {
      return Promise.resolve({ allowed: false, retryAfterMs: options.retryAfterMs });
    }
    const count = (bucketCounts.get(req.bucket) ?? 0) + 1;
    bucketCounts.set(req.bucket, count);
    return Promise.resolve(
      count <= req.limit ? { allowed: true, retryAfterMs: 0 } : { allowed: false, retryAfterMs: 3_600_000 },
    );
  });
  const mailedCodes: string[] = [];
  const enqueueEmail = jest.fn((_tx: DbTx, msg: { payload: Record<string, unknown> }) => {
    mailedCodes.push(String(msg.payload.code));
    return Promise.resolve({ id: `outbox-${mailedCodes.length}` });
  });
  const audits: Array<{ action: string; resourceType: string; resourceId: string; after: Record<string, unknown> }> =
    [];
  const record = jest.fn(
    (_tx: DbTx, ev: { action: string; resourceType: string; resourceId: string; after: Record<string, unknown> }) => {
      if (options.auditError) return Promise.reject(options.auditError);
      audits.push(ev);
      return Promise.resolve();
    },
  );
  const findLoginEmail = jest.fn(() =>
    Promise.resolve(options.email === undefined ? 'finance@acme.vn' : options.email),
  );

  const service = new ConfirmationChallengeService(
    store,
    uses,
    { findLoginEmail } as unknown as AccountRecordService,
    { getOrganization: () => Promise.resolve({ timeZone: 'Asia/Ho_Chi_Minh' }) } as unknown as OrganizationReadApi,
    { enqueueEmail } as unknown as NotificationsApi,
    { record } as unknown as AuditApi,
    { consume },
    { get: () => PEPPER } as unknown as ConfigService<EnvironmentVariables, true>,
  );

  return { service, store, uses, consume, enqueueEmail, record, mailedCodes, audits, usedIds };
}

function makeIssue(overrides: Partial<IssueConfirmationInput> = {}): IssueConfirmationInput {
  return {
    organizationId: 'org-1',
    actor,
    purpose: 'BUDGET_REVIEW_SIGN',
    subjectKey: 'period-1',
    supersedeScope: 'PURPOSE',
    accountBucket: 'confirmation-code',
    statement: { version: 'BR-SIGN-1', text: 'Tôi xác nhận.' },
    mail: { kind: 'GENERIC', title: 'Ký biên bản', lines: ['Kỳ Q4'] },
    now: NOW,
    ...overrides,
  };
}

function makeVerify(
  challengeId: string,
  code: string,
  overrides: Partial<VerifyConfirmationInput> = {},
  fieldOverrides: Partial<ConfirmationFields> = {},
): VerifyConfirmationInput {
  return {
    organizationId: 'org-1',
    actor,
    purpose: 'BUDGET_REVIEW_SIGN',
    subjectKey: 'period-1',
    currentStatementVersion: 'BR-SIGN-1',
    fields: { challengeId, code, statementVersion: 'BR-SIGN-1', statementAccepted: true, ...fieldOverrides },
    now: afterSec(5),
    ...overrides,
  };
}

async function refusalOf(work: Promise<unknown>): Promise<ConfirmationRefusedError> {
  const error: unknown = await work.then(
    () => null,
    (thrown: unknown) => thrown,
  );
  if (!(error instanceof ConfirmationRefusedError))
    throw new Error(`expected ConfirmationRefusedError, got ${String(error)}`);
  return error;
}

describe('ConfirmationChallengeService.issue', () => {
  it('VD-1: issues a code in the store, queues CONFIRMATION_CODE mail, and records CONFIRMATION.CODE_SENT', async () => {
    const h = setup();
    const issued = await h.service.issue(tx, makeIssue());

    expect(await h.store.findOutboxId(issued.challengeId)).toBe('outbox-1');
    expect(h.mailedCodes[0]).toMatch(/^\d{6}$/);
    expect(h.audits).toHaveLength(1);
    expect(h.audits[0]).toMatchObject({
      action: 'CONFIRMATION.CODE_SENT',
      resourceType: 'CONFIRMATION_CHALLENGE',
      resourceId: issued.challengeId,
      after: { purpose: 'BUDGET_REVIEW_SIGN', subjectKey: 'period-1', sentToMasked: 'fi***@acme.vn' },
    });
  });

  it('VD-3b: 25 resends within cooldown never burn the account quota and t0+61s succeeds', async () => {
    const h = setup();
    const first = await h.service.issue(tx, makeIssue({ now: NOW }));
    expect(h.consume).toHaveBeenCalledTimes(1);

    for (let i = 1; i <= 25; i += 1) {
      const err = await refusalOf(h.service.issue(tx, makeIssue({ now: afterSec(i) })));
      expect(err.reason).toBe('RATE_LIMITED');
    }
    expect(h.consume).toHaveBeenCalledTimes(1);

    const second = await h.service.issue(tx, makeIssue({ now: afterSec(61) }));
    expect(second.challengeId).not.toBe(first.challengeId);
    expect(h.consume).toHaveBeenCalledTimes(2);
    expect(h.audits.some((e) => e.action === 'CONFIRMATION.CODE_SUPERSEDED')).toBe(true);
  });

  it('VD-6: PURPOSE scope supersedes another subject of the same purpose while keeping other purposes alive', async () => {
    const h = setup();
    const p1 = await h.service.issue(tx, makeIssue({ purpose: 'BUDGET_REVIEW_SIGN', subjectKey: 'P1', now: NOW }));
    const tr = await h.service.issue(tx, makeIssue({ purpose: 'BUDGET_TRANSFER', subjectKey: 'T1', now: afterSec(1) }));
    const p2 = await h.service.issue(
      tx,
      makeIssue({ purpose: 'BUDGET_REVIEW_SIGN', subjectKey: 'P2', now: afterSec(2) }),
    );

    expect((await refusalOf(h.service.verify(tx, makeVerify(p1.challengeId, h.mailedCodes[0])))).reason).toBe(
      'CODE_EXPIRED',
    );
    const trOut = await h.service.verify(
      tx,
      makeVerify(tr.challengeId, h.mailedCodes[1], { purpose: 'BUDGET_TRANSFER', subjectKey: 'T1' }),
    );
    expect(trOut.kind).toBe('OK');
    const p2Out = await h.service.verify(tx, makeVerify(p2.challengeId, h.mailedCodes[2], { subjectKey: 'P2' }));
    expect(p2Out.kind).toBe('OK');
  });

  it('VD-19: 20 budget codes exhaust confirmation-code bucket while invoice bucket still allows issuing', async () => {
    const h = setup();
    for (let i = 0; i < 20; i += 1) {
      await h.service.issue(tx, makeIssue({ subjectKey: `sub-${i}`, now: afterSec(i) }));
    }
    const blocked = await refusalOf(h.service.issue(tx, makeIssue({ subjectKey: 'sub-20', now: afterSec(20) })));
    expect(blocked.reason).toBe('RATE_LIMITED');

    const invoiceIssued = await h.service.issue(
      tx,
      makeIssue({
        purpose: 'PURCHASE_INVOICE_SIGN',
        subjectKey: 'inv-1',
        supersedeScope: 'SUBJECT',
        accountBucket: 'purchase-invoice-signing-code',
        now: afterSec(21),
      }),
    );
    expect(invoiceIssued.challengeId).toBeTruthy();
  });

  it('VD-19b: throws NO_LOGIN_EMAIL when actor has no login email', async () => {
    const h = setup({ email: null });
    const err = await refusalOf(h.service.issue(tx, makeIssue()));
    expect(err.reason).toBe('NO_LOGIN_EMAIL');
  });
});

describe('ConfirmationChallengeService.verify and settle', () => {
  it('VD-9: wrong attempt persists in store even when audit CODE_REJECTED fails in tx', async () => {
    const h = setup();
    const issued = await h.service.issue(tx, makeIssue());
    h.record.mockRejectedValueOnce(new Error('audit tx rollback'));

    await expect(h.service.verify(tx, makeVerify(issued.challengeId, '000000'))).rejects.toThrow('audit tx rollback');

    const second = await h.service.verify(tx, makeVerify(issued.challengeId, '000000', { now: afterSec(6) }));
    expect(second).toEqual({ kind: 'WRONG', attemptsLeft: 3 });
  });

  it('VD-10: settle(false) reverts VERIFYING to PENDING so the same code succeeds immediately after rollback', async () => {
    const h = setup();
    const issued = await h.service.issue(tx, makeIssue());
    const first = await h.service.verify(tx, makeVerify(issued.challengeId, h.mailedCodes[0]));
    if (first.kind !== 'OK') throw new Error('expected OK');
    // Simulate DB transaction rollback: remove from confirmation_uses and settle(false).
    h.usedIds.delete(issued.challengeId);
    await h.service.settle(first.challengeId, first.settleToken, false);

    const second = await h.service.verify(tx, makeVerify(issued.challengeId, h.mailedCodes[0], { now: afterSec(6) }));
    expect(second.kind).toBe('OK');
  });

  it('VD-12: step 2 checks confirmation_uses before store; 31 s later without settle still returns CODE_EXPIRED and cleans store', async () => {
    const h = setup();
    const issued = await h.service.issue(tx, makeIssue());
    const first = await h.service.verify(tx, makeVerify(issued.challengeId, h.mailedCodes[0], { now: afterSec(5) }));
    expect(first.kind).toBe('OK');
    expect(h.uses.recordUse).toHaveBeenCalledTimes(1);

    // Do NOT call settle; wait 31 s past verifyingUntil.
    const err = await refusalOf(
      h.service.verify(tx, makeVerify(issued.challengeId, h.mailedCodes[0], { now: afterSec(36) })),
    );
    expect(err.reason).toBe('CODE_EXPIRED');
    expect(await h.store.findOutboxId(issued.challengeId)).toBeNull();
  });

  it('VD-12 (PK race): unique violation on INSERT confirmation_uses settles store and throws CODE_EXPIRED', async () => {
    const pkError = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: '7.0.0',
      meta: { target: ['challenge_id'] },
    });
    const h = setup({ recordUseError: pkError });
    const issued = await h.service.issue(tx, makeIssue());

    const err = await refusalOf(h.service.verify(tx, makeVerify(issued.challengeId, h.mailedCodes[0])));
    expect(err.reason).toBe('CODE_EXPIRED');
    expect(await h.store.findOutboxId(issued.challengeId)).toBeNull();
  });

  it('VD-15, VD-16, VD-16b: enforces SUBJECT_MISMATCH, STATEMENT_OUTDATED, and STATEMENT_NOT_ACCEPTED without counting attempts', async () => {
    const h = setup();
    const issued = await h.service.issue(tx, makeIssue());

    const notAccepted = await refusalOf(
      h.service.verify(tx, makeVerify(issued.challengeId, '000000', {}, { statementAccepted: false })),
    );
    expect(notAccepted.reason).toBe('STATEMENT_NOT_ACCEPTED');
    // Still 4 attempts left on first real wrong code (not 3).
    expect(await h.service.verify(tx, makeVerify(issued.challengeId, '000000'))).toEqual({
      kind: 'WRONG',
      attemptsLeft: 4,
    });

    expect(
      (await refusalOf(h.service.verify(tx, makeVerify(issued.challengeId, h.mailedCodes[0], { subjectKey: 'other' }))))
        .reason,
    ).toBe('SUBJECT_MISMATCH');
    const outdated = await refusalOf(
      h.service.verify(tx, makeVerify(issued.challengeId, h.mailedCodes[0], { currentStatementVersion: 'BR-SIGN-2' })),
    );
    expect(outdated.reason).toBe('STATEMENT_OUTDATED');
    expect(outdated.details).toEqual({ currentVersion: 'BR-SIGN-2' });
  });

  it('maps IN_PROGRESS to 409 CONFIRMATION.CODE_IN_PROGRESS', async () => {
    const h = setup();
    const issued = await h.service.issue(tx, makeIssue());
    await h.service.verify(tx, makeVerify(issued.challengeId, h.mailedCodes[0], { now: afterSec(5) }));
    h.usedIds.delete(issued.challengeId); // Simulate tx1 still open (not yet committed)

    const err = await refusalOf(
      h.service.verify(tx, makeVerify(issued.challengeId, h.mailedCodes[0], { now: afterSec(6) })),
    );
    expect(err.reason).toBe('CODE_IN_PROGRESS');
    const http = toConfirmationApiException(err);
    expect(http?.getStatus()).toBe(409);
    expect(http?.getResponse()).toMatchObject({ code: 'CONFIRMATION.CODE_IN_PROGRESS' });
  });

  it('VD-18: propagates ConfirmationStoreUnavailableError when store is unreachable', async () => {
    const h = setup();
    jest.spyOn(h.store, 'verify').mockRejectedValueOnce(new ConfirmationStoreUnavailableError());
    await expect(h.service.verify(tx, makeVerify('ch-1', '123456'))).rejects.toBeInstanceOf(
      ConfirmationStoreUnavailableError,
    );
  });
});
