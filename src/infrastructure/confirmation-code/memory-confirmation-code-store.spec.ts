import { randomUUID } from 'node:crypto';
import { describeConfirmationCodeStoreContract } from './confirmation-code-store.contract';
import { MemoryConfirmationCodeStore } from './memory-confirmation-code-store';

describeConfirmationCodeStoreContract('MemoryConfirmationCodeStore', () => {
  MemoryConfirmationCodeStore.resetForTests();
  return {
    store: new MemoryConfirmationCodeStore('slm-test'),
    cleanup: () => {
      MemoryConfirmationCodeStore.resetForTests();
    },
  };
});

describe('MemoryConfirmationCodeStore process-wide sharing (C-14)', () => {
  beforeEach(() => {
    MemoryConfirmationCodeStore.resetForTests();
  });

  it('VD-22b: shares codes across separate instances with the same key prefix', async () => {
    const apiStore = new MemoryConfirmationCodeStore('slm-seed');
    const seedStore = new MemoryConfirmationCodeStore('slm-seed');
    const otherPrefixStore = new MemoryConfirmationCodeStore('slm-other');
    const now = new Date(Date.UTC(2026, 11, 8, 9, 0, 0));
    const challengeId = randomUUID();
    const emailOutboxId = randomUUID();

    await apiStore.issue(
      {
        challengeId,
        organizationId: 'org-1',
        actorEmployeeId: 'emp-1',
        actorAppUserId: 'user-1',
        purpose: 'BUDGET_REVIEW_SIGN',
        subjectKey: 'period-1',
        scope: 'PURPOSE',
        sentTo: 'fin@acme.vn',
        codeHash: 'hash-1',
        statementVersion: 'v1',
        emailOutboxId,
        issuedAt: now,
        expiresAt: new Date(now.getTime() + 600_000),
      },
      now,
    );

    expect(await seedStore.findOutboxId(challengeId)).toBe(emailOutboxId);
    expect(await otherPrefixStore.findOutboxId(challengeId)).toBeNull();
  });
});
