import { randomUUID } from 'node:crypto';
import type { CodeKey, ConfirmationCodeStore, StoredCode, VerifyCodeInput } from './confirmation-code-store.port';

export interface StoreContractFixture {
  store: ConfirmationCodeStore;
  cleanup?: () => Promise<void> | void;
}

const T0 = Date.UTC(2026, 11, 8, 9, 0, 0);
const at = (offsetMs: number): Date => new Date(T0 + offsetMs);

function makeCode(overrides: Partial<StoredCode> = {}): StoredCode {
  const issuedAt = overrides.issuedAt ?? at(0);
  const expiresAt = overrides.expiresAt ?? new Date(issuedAt.getTime() + 600_000);
  return {
    challengeId: randomUUID(),
    organizationId: 'org-1',
    actorEmployeeId: 'emp-1',
    actorAppUserId: 'user-1',
    purpose: 'PURCHASE_INVOICE_SIGN',
    subjectKey: 'inv-1',
    scope: 'SUBJECT',
    sentTo: 'finance@acme.vn',
    codeHash: 'hash-valid',
    statementVersion: 'v1',
    emailOutboxId: randomUUID(),
    issuedAt,
    expiresAt,
    ...overrides,
  };
}

function makeVerify(code: StoredCode, overrides: Partial<VerifyCodeInput> = {}): VerifyCodeInput {
  return {
    challengeId: code.challengeId,
    organizationId: code.organizationId,
    actorEmployeeId: code.actorEmployeeId,
    purpose: code.purpose,
    subjectKey: code.subjectKey,
    statementVersion: code.statementVersion,
    currentStatementVersion: code.statementVersion,
    candidateHash: code.codeHash,
    now: new Date(code.issuedAt.getTime() + 5_000),
    ...overrides,
  };
}

function keyOf(code: StoredCode): CodeKey {
  return {
    organizationId: code.organizationId,
    actorEmployeeId: code.actorEmployeeId,
    purpose: code.purpose,
    subjectKey: code.subjectKey,
    scope: code.scope,
  };
}

function registerRateLimitTests(getStore: () => ConfirmationCodeStore): void {
  it('VD-2: rejects resend within 60 s with retryAfterSeconds = 30', async () => {
    const store = getStore();
    const first = makeCode({ issuedAt: at(0) });
    expect(await store.issue(first, at(0))).toEqual({ kind: 'ISSUED', supersededId: null });
    expect(await store.checkLimits(keyOf(first), at(30_000))).toEqual({ kind: 'RATE_LIMITED', retryAfterSeconds: 30 });
    expect(await store.issue(makeCode({ issuedAt: at(30_000) }), at(30_000))).toEqual({
      kind: 'RATE_LIMITED',
      retryAfterSeconds: 30,
    });
  });

  it('VD-2b: allows resend at exact t0 + 60 s', async () => {
    const store = getStore();
    const first = makeCode({ issuedAt: at(0) });
    await store.issue(first, at(0));
    expect(await store.checkLimits(keyOf(first), at(60_000))).toEqual({ kind: 'ALLOWED' });
    expect(await store.issue(makeCode({ issuedAt: at(60_000) }), at(60_000))).toEqual({
      kind: 'ISSUED',
      supersededId: first.challengeId,
    });
  });

  it('VD-3: blocks the 6th code within an hour with retryAfterSeconds = 3300', async () => {
    const store = getStore();
    let last = makeCode({ issuedAt: at(0) });
    for (let i = 0; i < 5; i += 1) {
      const now = at(i * 60_000);
      last = makeCode({ issuedAt: now });
      expect((await store.issue(last, now)).kind).toBe('ISSUED');
    }
    const sixth = at(5 * 60_000);
    expect(await store.checkLimits(keyOf(last), sixth)).toEqual({ kind: 'RATE_LIMITED', retryAfterSeconds: 3300 });
    expect(await store.issue(makeCode({ issuedAt: sixth }), sixth)).toEqual({
      kind: 'RATE_LIMITED',
      retryAfterSeconds: 3300,
    });
  });
}

function registerSupersedeTests(getStore: () => ConfirmationCodeStore): void {
  it('VD-4: issuing a new code supersedes the previous PENDING code', async () => {
    const store = getStore();
    const first = makeCode({ issuedAt: at(0) });
    await store.issue(first, at(0));
    const second = makeCode({ issuedAt: at(61_000) });
    expect(await store.issue(second, at(61_000))).toEqual({ kind: 'ISSUED', supersededId: first.challengeId });
    expect(await store.verify(makeVerify(first, { now: at(62_000) }))).toEqual({ kind: 'EXPIRED' });
    expect((await store.verify(makeVerify(second, { now: at(62_000) }))).kind).toBe('OK');
  });

  it('VD-4b: issuing a new code leaves a LOCKED old code intact and returns supersededId = null', async () => {
    const store = getStore();
    const first = makeCode({ issuedAt: at(0) });
    await store.issue(first, at(0));
    for (let i = 0; i < 5; i += 1) {
      await store.verify(makeVerify(first, { candidateHash: 'wrong', now: at(1_000 + i * 1_000) }));
    }
    const second = makeCode({ issuedAt: at(61_000) });
    expect(await store.issue(second, at(61_000))).toEqual({ kind: 'ISSUED', supersededId: null });
    expect(await store.verify(makeVerify(first, { now: at(62_000) }))).toEqual({ kind: 'LOCKED' });
    expect((await store.verify(makeVerify(second, { now: at(62_000) }))).kind).toBe('OK');
  });

  it('VD-5: SUBJECT scope keeps a code for another subject alive', async () => {
    const store = getStore();
    const h1 = makeCode({ scope: 'SUBJECT', subjectKey: 'inv-1', issuedAt: at(0) });
    const h2 = makeCode({ scope: 'SUBJECT', subjectKey: 'inv-2', issuedAt: at(1_000) });
    await store.issue(h1, at(0));
    expect(await store.issue(h2, at(1_000))).toEqual({ kind: 'ISSUED', supersededId: null });
    expect((await store.verify(makeVerify(h1, { now: at(5_000) }))).kind).toBe('OK');
  });

  it('VD-6: PURPOSE scope supersedes another subject of the same purpose but leaves other purposes alive', async () => {
    const store = getStore();
    const p1 = makeCode({ scope: 'PURPOSE', purpose: 'BUDGET_REVIEW_SIGN', subjectKey: 'p1', issuedAt: at(0) });
    const transfer = makeCode({ scope: 'PURPOSE', purpose: 'BUDGET_TRANSFER', subjectKey: 't1', issuedAt: at(1_000) });
    await store.issue(p1, at(0));
    expect(await store.issue(transfer, at(1_000))).toEqual({ kind: 'ISSUED', supersededId: null });
    const p2 = makeCode({ scope: 'PURPOSE', purpose: 'BUDGET_REVIEW_SIGN', subjectKey: 'p2', issuedAt: at(2_000) });
    expect(await store.issue(p2, at(2_000))).toEqual({ kind: 'ISSUED', supersededId: p1.challengeId });
    expect(await store.verify(makeVerify(p1, { now: at(5_000) }))).toEqual({ kind: 'EXPIRED' });
    expect((await store.verify(makeVerify(transfer, { now: at(5_000) }))).kind).toBe('OK');
    expect((await store.verify(makeVerify(p2, { now: at(5_000) }))).kind).toBe('OK');
  });
}

function registerVerifyGuardTests(getStore: () => ConfirmationCodeStore): void {
  it('VD-7 & VD-8: counts 4 wrong attempts, locks on the 5th, and refuses the 6th even with the right code', async () => {
    const store = getStore();
    const code = makeCode({ issuedAt: at(0) });
    await store.issue(code, at(0));
    for (let attempt = 1; attempt <= 4; attempt += 1) {
      expect(await store.verify(makeVerify(code, { candidateHash: 'wrong', now: at(attempt * 1_000) }))).toEqual({
        kind: 'WRONG',
        attemptsLeft: 5 - attempt,
        locked: false,
      });
    }
    expect(await store.verify(makeVerify(code, { candidateHash: 'wrong', now: at(5_000) }))).toEqual({
      kind: 'WRONG',
      attemptsLeft: 0,
      locked: true,
    });
    expect(await store.verify(makeVerify(code, { candidateHash: code.codeHash, now: at(6_000) }))).toEqual({
      kind: 'LOCKED',
    });
  });

  it('VD-13, VD-14, VD-15, VD-16: enforces expiry, actor/org/purpose, subject, and statement version', async () => {
    const store = getStore();
    const code = makeCode({ issuedAt: at(0), expiresAt: at(600_000), subjectKey: 'sub-A', statementVersion: 'v1' });
    await store.issue(code, at(0));
    expect(await store.verify(makeVerify(code, { now: at(600_000) }))).toEqual({ kind: 'EXPIRED' });
    expect(await store.verify(makeVerify(code, { actorEmployeeId: 'emp-2' }))).toEqual({ kind: 'EXPIRED' });
    expect(await store.verify(makeVerify(code, { organizationId: 'org-2' }))).toEqual({ kind: 'EXPIRED' });
    expect(await store.verify(makeVerify(code, { purpose: 'OTHER_PURPOSE' }))).toEqual({ kind: 'EXPIRED' });
    expect(await store.verify(makeVerify(code, { subjectKey: 'sub-B' }))).toEqual({ kind: 'SUBJECT_MISMATCH' });
    expect(await store.verify(makeVerify(code, { statementVersion: 'v2' }))).toEqual({ kind: 'STATEMENT_OUTDATED' });
    expect(await store.verify(makeVerify(code, { currentStatementVersion: 'v2' }))).toEqual({
      kind: 'STATEMENT_OUTDATED',
    });
  });
}

function registerSettleTests(getStore: () => ConfirmationCodeStore): void {
  it('returns IN_PROGRESS within 30 s of an OK verify and allows retry after 30 s', async () => {
    const store = getStore();
    const code = makeCode({ issuedAt: at(0) });
    await store.issue(code, at(0));
    expect((await store.verify(makeVerify(code, { now: at(10_000) }))).kind).toBe('OK');
    expect(await store.verify(makeVerify(code, { now: at(39_999) }))).toEqual({ kind: 'IN_PROGRESS' });
    expect((await store.verify(makeVerify(code, { now: at(40_000) }))).kind).toBe('OK');
  });

  it('settle(false) reverts VERIFYING only for matching token; settle(true) deletes the code', async () => {
    const store = getStore();
    const code = makeCode({ issuedAt: at(0) });
    await store.issue(code, at(0));
    const first = await store.verify(makeVerify(code, { now: at(5_000) }));
    if (first.kind !== 'OK') throw new Error('expected OK');
    expect(first.code.sentTo).toBe(code.sentTo);

    await store.settle(code.challengeId, 'wrong-token', false, at(6_000));
    expect(await store.verify(makeVerify(code, { now: at(7_000) }))).toEqual({ kind: 'IN_PROGRESS' });

    await store.settle(code.challengeId, first.settleToken, false, at(8_000));
    const second = await store.verify(makeVerify(code, { now: at(9_000) }));
    if (second.kind !== 'OK') throw new Error('expected OK after rollback settle');

    await store.settle(code.challengeId, second.settleToken, true, at(10_000));
    expect(await store.verify(makeVerify(code, { now: at(11_000) }))).toEqual({ kind: 'EXPIRED' });
    expect(await store.findOutboxId(code.challengeId)).toBeNull();
  });

  it('findOutboxId returns the stored emailOutboxId while present and null otherwise', async () => {
    const store = getStore();
    const code = makeCode({ issuedAt: at(0) });
    expect(await store.findOutboxId(code.challengeId)).toBeNull();
    await store.issue(code, at(0));
    expect(await store.findOutboxId(code.challengeId)).toBe(code.emailOutboxId);
  });
}

export function describeConfirmationCodeStoreContract(
  name: string,
  createFixture: () => Promise<StoreContractFixture> | StoreContractFixture,
): void {
  describe(`${name} — ConfirmationCodeStore contract`, () => {
    let fixture: StoreContractFixture;
    let store: ConfirmationCodeStore;

    beforeEach(async () => {
      fixture = await createFixture();
      store = fixture.store;
    });

    afterEach(async () => {
      await fixture?.cleanup?.();
    });

    const getStore = () => store;
    registerRateLimitTests(getStore);
    registerSupersedeTests(getStore);
    registerVerifyGuardTests(getStore);
    registerSettleTests(getStore);
  });
}
