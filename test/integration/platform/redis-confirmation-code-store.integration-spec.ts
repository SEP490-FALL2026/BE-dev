import { randomUUID } from 'node:crypto';
import { describeConfirmationCodeStoreContract } from '../../../src/infrastructure/confirmation-code/confirmation-code-store.contract';
import { ConfirmationStoreUnavailableError } from '../../../src/infrastructure/confirmation-code/confirmation-code-store.port';
import { RedisConfirmationCodeStore } from '../../../src/infrastructure/confirmation-code/redis-confirmation-code-store';
import { redisTestSettings, unreachableRedisSettings, withRedisPrefix } from '../../support/redis-harness';

describeConfirmationCodeStoreContract('RedisConfirmationCodeStore', async () => {
  const redis = await withRedisPrefix();
  const store = new RedisConfirmationCodeStore(redisTestSettings(redis.prefix));
  await store.onApplicationBootstrap();
  return {
    store,
    cleanup: async () => {
      await store.onApplicationShutdown();
      await redis.cleanup();
    },
  };
});

describe('RedisConfirmationCodeStore concurrency and outage', () => {
  it('VD-11: concurrent verify calls grant exactly one OK and answer the other IN_PROGRESS', async () => {
    const redis = await withRedisPrefix();
    const store = new RedisConfirmationCodeStore(redisTestSettings(redis.prefix));
    await store.onApplicationBootstrap();
    try {
      const now = new Date(Date.UTC(2026, 11, 8, 9, 0, 0));
      const challengeId = randomUUID();
      await store.issue(
        {
          challengeId,
          organizationId: 'org-1',
          actorEmployeeId: 'emp-1',
          actorAppUserId: 'user-1',
          purpose: 'BUDGET_REVIEW_SIGN',
          subjectKey: 'period-1',
          scope: 'PURPOSE',
          sentTo: 'fin@acme.vn',
          codeHash: 'hash-ok',
          statementVersion: 'v1',
          emailOutboxId: randomUUID(),
          issuedAt: now,
          expiresAt: new Date(now.getTime() + 600_000),
        },
        now,
      );

      const verifyInput = {
        challengeId,
        organizationId: 'org-1',
        actorEmployeeId: 'emp-1',
        purpose: 'BUDGET_REVIEW_SIGN',
        subjectKey: 'period-1',
        statementVersion: 'v1',
        currentStatementVersion: 'v1',
        candidateHash: 'hash-ok',
        now: new Date(now.getTime() + 1_000),
      };

      const results = await Promise.all([store.verify(verifyInput), store.verify(verifyInput)]);
      const kinds = results.map((r) => r.kind).sort();
      expect(kinds).toEqual(['IN_PROGRESS', 'OK']);
    } finally {
      await store.onApplicationShutdown();
      await redis.cleanup();
    }
  });

  it('throws ConfirmationStoreUnavailableError within 1500 ms for every method when Redis is unreachable', async () => {
    const store = new RedisConfirmationCodeStore(unreachableRedisSettings(`slm-down-${randomUUID()}`));
    const now = new Date();
    const key = {
      organizationId: 'org-1',
      actorEmployeeId: 'emp-1',
      purpose: 'PURCHASE_INVOICE_SIGN',
      subjectKey: 'inv-1',
      scope: 'SUBJECT' as const,
    };
    const started = Date.now();
    try {
      await expect(store.checkLimits(key, now)).rejects.toBeInstanceOf(ConfirmationStoreUnavailableError);
      await expect(
        store.issue(
          {
            ...key,
            challengeId: randomUUID(),
            actorAppUserId: 'user-1',
            sentTo: 'fin@acme.vn',
            codeHash: 'h',
            statementVersion: 'v1',
            emailOutboxId: randomUUID(),
            issuedAt: now,
            expiresAt: new Date(now.getTime() + 600_000),
          },
          now,
        ),
      ).rejects.toBeInstanceOf(ConfirmationStoreUnavailableError);
      await expect(
        store.verify({
          challengeId: randomUUID(),
          organizationId: 'org-1',
          actorEmployeeId: 'emp-1',
          purpose: 'PURCHASE_INVOICE_SIGN',
          subjectKey: 'inv-1',
          statementVersion: 'v1',
          currentStatementVersion: 'v1',
          candidateHash: 'h',
          now,
        }),
      ).rejects.toBeInstanceOf(ConfirmationStoreUnavailableError);
      await expect(store.settle(randomUUID(), 'tok', true)).rejects.toBeInstanceOf(ConfirmationStoreUnavailableError);
      await expect(store.findOutboxId(randomUUID())).rejects.toBeInstanceOf(ConfirmationStoreUnavailableError);
      expect(Date.now() - started).toBeLessThan(1_500);
    } finally {
      await store.onApplicationShutdown();
    }
  });
});
