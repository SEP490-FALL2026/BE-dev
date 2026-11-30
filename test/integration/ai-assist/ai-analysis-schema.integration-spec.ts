import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../../src/infrastructure/database/prisma.service';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { AiInvocationHistoryStore } from '../../../src/modules/ai-assist/invocation/invocation-history-store.types';
import { AiInvocationRepo } from '../../../src/modules/ai-assist/invocation/invocation.repo';
import { InvoiceReadingRepo } from '../../../src/modules/ai-assist/invocation/invoice-reading.repo';
import { RequestAnalysisRepo, sourceRevisionOf } from '../../../src/modules/ai-assist/invocation/request-analysis.repo';
import { createHttpTestApp, type HttpTestApp } from '../../support/http-test-app';

describe('AI analysis schema and atomic admission (real PostgreSQL)', () => {
  let ctx: HttpTestApp;
  let first: RequestAnalysisRepo;
  let second: RequestAnalysisRepo;
  let secondConnection: PrismaService;
  const organizationId = randomUUID();
  const analysisContext = {
    requests: [
      {
        ref: 'R001',
        softwareName: 'Demo',
        planName: 'Demo',
        termLabel: null,
        reason: 'Synthetic task fixture',
        replyNote: null,
      },
    ],
    facts: [],
    relationTasks: [],
    pairTasks: [],
    questionSlots: [],
  };

  beforeAll(async () => {
    ctx = await createHttpTestApp();
    first = new RequestAnalysisRepo(ctx.app.get(PrismaService));
    secondConnection = new PrismaService(ctx.app.get(ConfigService));
    second = new RequestAnalysisRepo(secondConnection);
  });
  afterAll(async () => {
    try {
      if (secondConnection) await secondConnection.$disconnect();
    } finally {
      if (ctx) await ctx.close();
    }
  });
  beforeEach(async () => {
    await ctx.sql.query('DELETE FROM request_analyses');
    await ctx.sql.query('DELETE FROM purchase_invoice_readings');
  });

  const input = (subjectId = randomUUID()) => ({
    organizationId,
    subjectKind: 'REQUEST' as const,
    subjectId,
    stepId: randomUUID(),
    stepKind: 'NEED' as const,
    fingerprint: 'a'.repeat(64),
    providerMode: 'SIMULATED' as const,
    attempt: 1 as const,
  });

  it('deduplicates a live subject and allows a new attempt after failure', async () => {
    const subject = input();
    const one = await first.insertPending(subject);
    expect(await second.insertPending(subject)).toEqual(one);
    expect(one).not.toBeNull();
    await ctx.sql.query("UPDATE request_analyses SET status='FAILED', finished_at=now() WHERE id=$1", [one?.id]);
    const two = await first.insertPending({ ...subject, attempt: 2 });
    expect(two?.id).not.toBe(one?.id);
    expect(await first.hasAnyForSubjects([{ kind: 'REQUEST', id: subject.subjectId }])).toEqual(
      new Set([`REQUEST:${subject.subjectId}`]),
    );
  });

  it.each([
    ['status', 'OTHER'],
    ['attempt', 3],
  ])('refuses invalid %s with SQLSTATE 23514', async (column, value) => {
    const row = await first.insertPending(input());
    if (column === 'status') {
      await expect(
        ctx.sql.query('UPDATE request_analyses SET status=$1 WHERE id=$2', [value, row?.id]),
      ).rejects.toMatchObject({ code: '23514' });
    } else {
      await expect(
        ctx.sql.query('UPDATE request_analyses SET attempt=$1 WHERE id=$2', [value, row?.id]),
      ).rejects.toMatchObject({ code: '23514' });
    }
  });

  it('enforces the partial unique index with SQLSTATE 23505', async () => {
    const row = await first.insertPending(input());
    await expect(
      ctx.sql.query(
        `INSERT INTO request_analyses (id, organization_id, subject_kind, subject_id, step_id, step_kind, fingerprint, provider_mode, status, attempt, not_before)
      SELECT $1, organization_id, subject_kind, subject_id, step_id, step_kind, fingerprint, provider_mode, status, attempt, not_before FROM request_analyses WHERE id=$2`,
        [randomUUID(), row?.id],
      ),
    ).rejects.toMatchObject({ code: '23505' });
  });

  it('claims separate rows on two database connections behind a barrier, repeated twenty times', async () => {
    for (let n = 0; n < 20; n += 1) {
      await first.insertPending(input());
      await first.insertPending(input());
      let release: () => void = () => undefined;
      const barrier = new Promise<void>((resolve) => {
        release = resolve;
      });
      const claimA = (async () => {
        await barrier;
        return first.claimNext();
      })();
      const claimB = (async () => {
        await barrier;
        return second.claimNext();
      })();
      release();
      const [a, b] = await Promise.all([claimA, claimB]);
      expect(a?.status).toBe('RUNNING');
      expect(b?.status).toBe('RUNNING');
      expect(a?.id).not.toBe(b?.id);
    }
  });

  it('does not claim work before not_before and rejects a late finish after expiry', async () => {
    const row = await first.insertPending(input());
    await ctx.sql.query("UPDATE request_analyses SET not_before=now()+interval '1 hour' WHERE id=$1", [row?.id]);
    expect(await first.claimNext()).toBeNull();
    await ctx.sql.query("UPDATE request_analyses SET not_before=now()-interval '1 second' WHERE id=$1", [row?.id]);
    const claimed = await first.claimNext();
    await ctx.sql.query("UPDATE request_analyses SET started_at=now()-interval '151 seconds' WHERE id=$1", [
      claimed?.id,
    ]);
    expect((await first.expireRunning()).map((entry) => entry.id)).toEqual([claimed?.id]);
    expect(await first.finish(claimed?.id ?? '', { status: 'DONE', readings: null, errorCode: null })).toBe(false);
  });

  it('does not collide for different subjects with identical fingerprints', () => {
    expect(sourceRevisionOf('REQUEST', 'one', 'same', 'analysis-a')).toBe('REQUEST:one:same:analysis-a');
    expect(sourceRevisionOf('REQUEST', 'one', 'same', 'analysis-a')).not.toBe(
      sourceRevisionOf('REQUEST', 'two', 'same', 'analysis-b'),
    );
    expect(sourceRevisionOf('REQUEST', 'one', 'same', 'analysis-a')).not.toBe(
      sourceRevisionOf('REQUEST', 'one', 'same', 'analysis-c'),
    );
  });

  it('keeps old pending work while a runner is progressing and expires it only without recent claims', async () => {
    const old = await first.insertPending(input());
    await ctx.sql.query(
      "UPDATE request_analyses SET created_at=now()-interval '16 minutes', not_before=now()+interval '1 hour' WHERE id=$1",
      [old?.id],
    );
    await first.insertPending(input());
    const running = await first.claimNext();
    expect(await first.expirePending()).toEqual([]);
    await ctx.sql.query("UPDATE request_analyses SET started_at=now()-interval '151 seconds' WHERE id=$1", [
      running?.id,
    ]);
    expect((await first.expirePending()).map((row) => row.id)).toEqual([old?.id]);
  });

  it('admits a RUNNING invocation, content and job link in one transaction and rolls all three back together', async () => {
    const job = await first.insertPending(input());
    await first.claimNext();
    const runner = ctx.app.get(TransactionRunner);
    const invocations = ctx.app.get(AiInvocationRepo);
    const history = ctx.app.get(AiInvocationHistoryStore);
    let invocationId = '';
    const failure = new Error('force rollback');
    await expect(
      runner.run(async (tx) => {
        const at = new Date();
        const invocation = await invocations.insertRunning(tx, {
          organizationId,
          actorAppUserId: randomUUID(),
          actorEmployeeId: randomUUID(),
          feature: 'ACCESS_REQUEST_ANALYSIS',
          providerMode: 'SIMULATED',
          sourceRevision: randomUUID(),
          at,
          startedAt: at,
        });
        invocationId = invocation.id;
        await history.recordAdmitted(tx, {
          invocationId,
          organizationId,
          context: analysisContext,
          at,
        });
        expect(await first.attachInvocation(tx, job?.id ?? '', invocationId)).toBe(true);
        throw failure;
      }),
    ).rejects.toBe(failure);
    expect((await ctx.sql.query('SELECT id FROM ai_invocations WHERE id=$1', [invocationId])).rows).toEqual([]);
    expect((await ctx.sql.query('SELECT invocation_id FROM request_analyses WHERE id=$1', [job?.id])).rows).toEqual([
      { invocation_id: null },
    ]);
  });

  it('deduplicates invoice documents, enforces ownership and leaves retry work until its backoff', async () => {
    const repo = ctx.app.get(InvoiceReadingRepo);
    const source = {
      organizationId,
      documentId: randomUUID(),
      requestedByAppUserId: randomUUID(),
      kind: 'REQUEST' as const,
      providerMode: 'SIMULATED' as const,
      attempt: 1 as const,
    };
    const one = await repo.insertPending(source);
    expect(await repo.insertPending(source)).toEqual(one);
    expect(await repo.findOwned(one?.id ?? '', randomUUID())).toBeNull();
    const claimed = await repo.claimNext();
    expect(claimed?.id).toBe(one?.id);
    expect(await repo.finish(one?.id ?? '', { status: 'FAILED', fields: null, errorCode: 'AI.PROVIDER_TIMEOUT' })).toBe(
      true,
    );
    const retry = await repo.insertPending({ ...source, attempt: 2 });
    expect(retry?.id).not.toBe(one?.id);
    expect(await repo.claimNext()).toBeNull();
  });

  it('creates separate invocations for two subjects with the same fingerprint and actor without a unique violation', async () => {
    const repo = ctx.app.get(AiInvocationRepo);
    const history = ctx.app.get(AiInvocationHistoryStore);
    const runner = ctx.app.get(TransactionRunner);
    const actorAppUserId = randomUUID();
    const actorEmployeeId = randomUUID();
    const ids: string[] = [];
    for (const subject of [randomUUID(), randomUUID()]) {
      const inserted = await runner.run(async (tx) => {
        const at = new Date();
        const row = await repo.insertRunning(tx, {
          organizationId,
          actorAppUserId,
          actorEmployeeId,
          feature: 'ACCESS_REQUEST_ANALYSIS',
          providerMode: 'SIMULATED',
          sourceRevision: sourceRevisionOf('REQUEST', subject, 'same-fingerprint', randomUUID()),
          at,
          startedAt: at,
        });
        await history.recordAdmitted(tx, { invocationId: row.id, organizationId, context: analysisContext, at });
        return row;
      });
      ids.push(inserted.id);
    }
    expect(new Set(ids).size).toBe(2);
    expect((await ctx.sql.query('SELECT id FROM ai_invocations WHERE id = ANY($1::uuid[])', [ids])).rowCount).toBe(2);
  });

  it.each(['ACCESS_REQUEST_QUEUE_SUMMARY', 'ACCESS_REQUEST_ANALYSIS', 'PURCHASE_INVOICE_READING'])(
    'purges only final contents of %s and preserves metadata',
    async (feature) => {
      const id = randomUUID();
      await ctx.sql.query(
        `INSERT INTO ai_invocations (id,organization_id,feature,actor_app_user_id,actor_employee_id,status,provider_mode,source_revision,finished_at)
      VALUES ($1::uuid,$2,$3::"AiFeature",$4,$5,'COMPLETED','SIMULATED',$1::text,now())`,
        [id, organizationId, feature, randomUUID(), randomUUID()],
      );
      const context =
        feature === 'ACCESS_REQUEST_ANALYSIS'
          ? analysisContext
          : feature === 'PURCHASE_INVOICE_READING'
            ? { document: { mediaType: 'application/pdf', contentBase64: '' } }
            : { generatedAt: '2000-01-01T00:00:00.000Z', requests: [] };
      await ctx.sql.query('INSERT INTO ai_invocation_contents(invocation_id,context,created_at) VALUES ($1,$2,$3)', [
        id,
        context,
        new Date('2000-01-01'),
      ]);
      const history = ctx.app.get(AiInvocationHistoryStore);
      const runner = ctx.app.get(TransactionRunner);
      expect(await runner.run((tx) => history.purge(tx, new Date('2001-01-01')))).toBe(1);
      const rows = await ctx.sql.query<{ status: string }>('SELECT status FROM ai_invocations WHERE id=$1', [id]);
      expect(rows.rows).toEqual([{ status: 'STALE' }]);
    },
  );
});
