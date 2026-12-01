import { randomUUID } from 'node:crypto';
import { InvoiceReadingRepo } from '../../../src/modules/ai-assist/invocation/invoice-reading.repo';
import { RequestAnalysisRepo } from '../../../src/modules/ai-assist/invocation/request-analysis.repo';
import { createHttpTestApp, type HttpTestApp } from '../../support/http-test-app';

describe('AI job queues on PostgreSQL', () => {
  let world: HttpTestApp;
  const organizationId = randomUUID();

  beforeAll(async () => {
    world = await createHttpTestApp();
  }, 240_000);
  afterAll(async () => world?.close());

  it.each(['request_analyses', 'purchase_invoice_readings'] as const)(
    '%s claims by age and id, skips locks, delays retry, and expires only eligible jobs',
    async (table) => {
      const analysis = world.app.get(RequestAnalysisRepo, { strict: false });
      const invoice = world.app.get(InvoiceReadingRepo, { strict: false });
      const repo = table === 'request_analyses' ? analysis : invoice;
      const common = { organizationId, providerMode: 'SIMULATED' as const };
      const insert = (attempt: 1 | 2) =>
        table === 'request_analyses'
          ? analysis.insertPending({
              ...common,
              attempt,
              subjectKind: 'REQUEST',
              stepKind: 'NEED',
              subjectId: randomUUID(),
              stepId: randomUUID(),
              fingerprint: randomUUID(),
            })
          : invoice.insertPending({
              ...common,
              attempt,
              documentId: randomUUID(),
              requestedByAppUserId: randomUUID(),
              kind: 'REQUEST',
            });

      const first = await insert(1);
      const second = await insert(1);
      const retry = await insert(2);
      expect(retry).not.toBeNull();
      expect(retry!.notBefore.getTime() - retry!.createdAt.getTime()).toBe(30_000);
      const [low, high] = [first!.id, second!.id].sort();
      await world.sql.query(`UPDATE ${table} SET created_at = now() - interval '1 minute' WHERE id IN ($1, $2)`, [
        low,
        high,
      ]);
      await world.sql.query('BEGIN');
      try {
        await world.sql.query(`SELECT id FROM ${table} WHERE id = $1 FOR UPDATE`, [low]);
        await expect(repo.claimNext()).resolves.toMatchObject({ id: high, status: 'RUNNING' });
      } finally {
        await world.sql.query('ROLLBACK');
      }
      await expect(repo.claimNext()).resolves.toMatchObject({ id: low, status: 'RUNNING' });
      await expect(repo.claimNext()).resolves.toBeNull();
      await expect(repo.releaseToPending(low)).resolves.toBe(true);
      await expect(repo.releaseToPending(low)).resolves.toBe(false);
      await world.sql.query(`UPDATE ${table} SET created_at = now() - interval '16 minutes' WHERE id = $1`, [low]);
      await expect(repo.expirePending()).resolves.toEqual([]);
      const deferred = await insert(1);
      await world.sql.query(
        `UPDATE ${table} SET status = 'RUNNING', created_at = now() - interval '16 minutes', started_at = now() WHERE id = $1`,
        [deferred!.id],
      );
      await expect(repo.releaseToPending(deferred!.id, undefined, 300, true)).resolves.toBe(true);
      await expect(repo.expirePending()).resolves.toMatchObject([
        { id: deferred!.id, status: 'FAILED', attempt: 1, errorCode: 'AI.PROVIDER_CONFIGURATION_EXPIRED' },
      ]);
      await world.sql.query(`UPDATE ${table} SET started_at = now() - interval '151 seconds' WHERE id = $1`, [high]);
      await expect(repo.expireRunning()).resolves.toMatchObject([{ id: high, errorCode: 'AI.PROVIDER_TIMEOUT' }]);
      await expect(repo.expirePending()).resolves.toMatchObject([{ id: low, errorCode: 'AI.QUEUE_EXPIRED' }]);
    },
  );
});
