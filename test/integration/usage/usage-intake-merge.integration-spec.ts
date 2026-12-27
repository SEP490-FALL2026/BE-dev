import { Client } from 'pg';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { contentHashOf, type UsageCoverageName } from '../../../src/modules/usage/ai-usage/ai-usage-day.policy';
import { AiUsageRepo } from '../../../src/modules/usage/ai-usage/ai-usage.repo';
import { ApiAccount } from '../../support/api-accounts';
import { DevicesHarness, type NoticeWire, type SessionWire } from '../../support/devices-harness';
import { waitForLockWaiters } from '../../support/lock-wait';

const h = new DevicesHarness();

interface ResultWire {
  date: string;
  outcome: string;
  reasonCode: string | null;
}

interface StoredRow {
  coverage: UsageCoverageName;
  responses: number;
  total_tokens: string;
  generated_at: Date;
  content_hash: string;
  credential_id: string;
  received_at: Date;
}

describe('AI usage batch keep-max merge (integration, real PostgreSQL)', () => {
  let notice: NoticeWire;
  let apps: Record<string, string>;
  let counter = 0;

  const sql = (): Client => h.ctx.sql;
  const daysAgo = (days: number): string =>
    new Date(Date.parse(`${h.today()}T00:00:00.000Z`) - days * 86_400_000).toISOString().slice(0, 10);
  const resultsOf = (response: { body: unknown }): ResultWire[] =>
    (response.body as { data: { results: ResultWire[] } }).data.results;
  const holder = async (): Promise<ApiAccount> => {
    counter += 1;
    return h.account(`E-MRG${counter}`, await h.person(`E-MRG${counter}`), 'EMPLOYEE');
  };
  const rowOf = async (registrationId: string, date: string): Promise<StoredRow> =>
    (
      await sql().query<StoredRow>(
        `SELECT coverage, responses, total_tokens, generated_at, content_hash, credential_id, received_at
           FROM ai_usage_days
          WHERE registration_id = $1 AND tool = 'CODEX' AND usage_date = $2::date`,
        [registrationId, date],
      )
    ).rows[0];

  const batch = (
    date: string,
    generatedAt: Date,
    acceptFromAt: string,
    coverage: UsageCoverageName,
    responses: number,
    totalTokens: number,
  ) => ({
    generatedAt: generatedAt.toISOString(),
    acceptFromAt,
    days: [{ date, tools: [{ tool: 'CODEX', coverage, responses, totalTokens }] }],
  });

  beforeAll(async () => {
    await h.start();
    notice = await h.published();
    apps = await h.allowlisted();
    await sql().query(`ALTER TABLE collector_allowlist_versions DISABLE TRIGGER USER`);
    try {
      await sql().query(`UPDATE collector_allowlist_versions SET published_at = now() - interval '30 days'`);
    } finally {
      await sql().query(`ALTER TABLE collector_allowlist_versions ENABLE TRIGGER USER`);
    }
  }, 300000);

  afterAll(async () => {
    await h.stop();
  });

  it('VD-26: keeps the highest counts and strongest coverage on ties for both older and newer generatedAt', async () => {
    const cases: readonly {
      label: string;
      initial: { coverage: UsageCoverageName; responses: number; totalTokens: number };
      incoming: { coverage: UsageCoverageName; responses: number; totalTokens: number };
      expected: {
        outcome: 'ACCEPTED' | 'UNCHANGED';
        coverage: UsageCoverageName;
        responses: number;
        totalTokens: number;
      };
    }[] = [
      {
        label: '(a) lower counts with weaker coverage',
        initial: { coverage: 'COVERED', responses: 5, totalTokens: 500 },
        incoming: { coverage: 'PARTIAL', responses: 3, totalTokens: 300 },
        expected: { outcome: 'UNCHANGED', coverage: 'COVERED', responses: 5, totalTokens: 500 },
      },
      {
        label: '(b) higher counts take incoming coverage',
        initial: { coverage: 'COVERED', responses: 5, totalTokens: 500 },
        incoming: { coverage: 'PARTIAL', responses: 7, totalTokens: 700 },
        expected: { outcome: 'ACCEPTED', coverage: 'PARTIAL', responses: 7, totalTokens: 700 },
      },
      {
        label: '(c) mixed higher/lower counts take per-field max and PARTIAL',
        initial: { coverage: 'COVERED', responses: 5, totalTokens: 500 },
        incoming: { coverage: 'COVERED', responses: 6, totalTokens: 400 },
        expected: { outcome: 'ACCEPTED', coverage: 'PARTIAL', responses: 6, totalTokens: 500 },
      },
      {
        label: '(d) equal counts upgrade coverage PARTIAL -> COVERED',
        initial: { coverage: 'PARTIAL', responses: 5, totalTokens: 500 },
        incoming: { coverage: 'COVERED', responses: 5, totalTokens: 500 },
        expected: { outcome: 'ACCEPTED', coverage: 'COVERED', responses: 5, totalTokens: 500 },
      },
      {
        label: '(e) equal counts keep stronger COVERED over PARTIAL',
        initial: { coverage: 'COVERED', responses: 5, totalTokens: 500 },
        incoming: { coverage: 'PARTIAL', responses: 5, totalTokens: 500 },
        expected: { outcome: 'UNCHANGED', coverage: 'COVERED', responses: 5, totalTokens: 500 },
      },
      {
        label: '(g) equal zero counts upgrade NOT_OBSERVABLE -> PARTIAL',
        initial: { coverage: 'NOT_OBSERVABLE', responses: 0, totalTokens: 0 },
        incoming: { coverage: 'PARTIAL', responses: 0, totalTokens: 0 },
        expected: { outcome: 'ACCEPTED', coverage: 'PARTIAL', responses: 0, totalTokens: 0 },
      },
    ];

    const { device, token } = await h.collected(await holder(), notice);
    const registrationId = device.registrationId as string;
    await sql().query(`UPDATE device_registrations SET acknowledged_from = now() - interval '25 days' WHERE id = $1`, [
      registrationId,
    ]);
    const acceptFromAt = h.dataOf<SessionWire>(await h.session(token).expect(200)).acceptFromAt as string;
    const baseGeneratedAt = new Date(Date.now() - 30_000);
    const olderGeneratedAt = new Date(baseGeneratedAt.getTime() - 10_000);
    const newerGeneratedAt = new Date(baseGeneratedAt.getTime() + 10_000);

    // Seed every case with the first credential first (enrolling a second AI_COLLECTOR revokes the first).
    const seeded: Array<{
      item: (typeof cases)[number];
      sentGeneratedAt: Date;
      day: string;
      before: StoredRow;
    }> = [];
    let offset = 2;
    for (const item of cases) {
      for (const sentGeneratedAt of [olderGeneratedAt, newerGeneratedAt]) {
        const day = daysAgo(offset++);
        const seedRes = await h
          .sendUsage(
            token,
            batch(
              day,
              baseGeneratedAt,
              acceptFromAt,
              item.initial.coverage,
              item.initial.responses,
              item.initial.totalTokens,
            ),
          )
          .expect(200);
        expect(resultsOf(seedRes)).toEqual([{ date: day, outcome: 'ACCEPTED', reasonCode: null }]);
        seeded.push({ item, sentGeneratedAt, day, before: await rowOf(registrationId, day) });
      }
    }

    const second = await h.enrolled(registrationId);
    for (const { item, sentGeneratedAt, day, before } of seeded) {
      const res = await h
        .sendUsage(
          second.token,
          batch(
            day,
            sentGeneratedAt,
            acceptFromAt,
            item.incoming.coverage,
            item.incoming.responses,
            item.incoming.totalTokens,
          ),
        )
        .expect(200);
      expect(resultsOf(res)).toEqual([{ date: day, outcome: item.expected.outcome, reasonCode: null }]);

      const after = await rowOf(registrationId, day);
      const expectedMaxGen = new Date(Math.max(baseGeneratedAt.getTime(), sentGeneratedAt.getTime()));
      expect({
        label: item.label,
        coverage: after.coverage,
        responses: after.responses,
        totalTokens: Number(after.total_tokens),
        generatedAt: after.generated_at.getTime(),
        contentHash: after.content_hash,
      }).toEqual({
        label: item.label,
        coverage: item.expected.coverage,
        responses: item.expected.responses,
        totalTokens: item.expected.totalTokens,
        generatedAt: expectedMaxGen.getTime(),
        contentHash: contentHashOf({
          coverage: item.expected.coverage,
          responses: item.expected.responses,
          totalTokens: item.expected.totalTokens,
        }),
      });
      if (item.expected.outcome === 'UNCHANGED') {
        expect(after.credential_id).toBe(before.credential_id);
        expect(after.received_at.getTime()).toBe(before.received_at.getTime());
      } else {
        expect(after.credential_id).toBe(second.credentialId);
      }
    }
  });

  it('VD-26b: concurrent batches for the same machine and day keep (7, 700) in both commit orders without deadlock', async () => {
    const { device, token, credentialId } = await h.collected(await holder(), notice);
    const registrationId = device.registrationId as string;
    await sql().query(`UPDATE device_registrations SET acknowledged_from = now() - interval '15 days' WHERE id = $1`, [
      registrationId,
    ]);
    const acceptFromAt = h.dataOf<SessionWire>(await h.session(token).expect(200)).acceptFromAt as string;
    const runner = h.ctx.app.get(TransactionRunner, { strict: false });
    const repo = h.ctx.app.get(AiUsageRepo, { strict: false });
    const now = new Date(Date.now() - 5_000);

    // Deterministic barrier testing both commit orders: (5,500) commits first then (7,700), and (7,700) commits first then (5,500).
    for (const [index, [first, second]] of [
      [
        { responses: 5, totalTokens: 500 },
        { responses: 7, totalTokens: 700 },
      ],
      [
        { responses: 7, totalTokens: 700 },
        { responses: 5, totalTokens: 500 },
      ],
    ].entries()) {
      const day = daysAgo(2 + index);
      await h
        .sendUsage(token, batch(day, new Date(now.getTime() - 20_000), acceptFromAt, 'COVERED', 1, 100))
        .expect(200);

      let releaseFirst!: () => void;
      const firstDoneUpsert = new Promise<void>((resolve) => {
        releaseFirst = resolve;
      });
      let notifyFirstUpserted!: () => void;
      const firstUpserted = new Promise<void>((resolve) => {
        notifyFirstUpserted = resolve;
      });
      const mkRow = (counts: { responses: number; totalTokens: number }) => ({
        date: day,
        tool: 'CODEX' as const,
        applicationId: apps.CODEX,
        coverage: 'COVERED' as const,
        responses: counts.responses,
        attributedResponses: 0,
        totalTokens: counts.totalTokens,
        contentHash: contentHashOf({ coverage: 'COVERED', ...counts }),
        accounts: [],
      });

      const tx1 = runner.run(async (tx) => {
        await repo.upsertDays(
          tx,
          {
            organizationId: h.seed.organizationId,
            deviceId: device.id,
            registrationId,
            credentialId,
            generatedAt: now,
          },
          [mkRow(first)],
        );
        notifyFirstUpserted();
        await firstDoneUpsert;
      });
      await firstUpserted;
      const tx2 = runner.run(async (tx) => {
        await repo.upsertDays(
          tx,
          {
            organizationId: h.seed.organizationId,
            deviceId: device.id,
            registrationId,
            credentialId,
            generatedAt: now,
          },
          [mkRow(second)],
        );
      });
      await waitForLockWaiters(sql(), 1);
      releaseFirst();
      await expect(Promise.all([tx1, tx2])).resolves.toBeDefined();

      const kept = await rowOf(registrationId, day);
      expect({ responses: kept.responses, totalTokens: Number(kept.total_tokens), coverage: kept.coverage }).toEqual({
        responses: 7,
        totalTokens: 700,
        coverage: 'COVERED',
      });
    }

    // Parallel HTTP batches on a brand-new day also converge on (7, 700) without deadlock.
    const httpDay = daysAgo(5);
    const [a, b] = await Promise.all([
      h.sendUsage(token, batch(httpDay, now, acceptFromAt, 'COVERED', 5, 500)),
      h.sendUsage(token, batch(httpDay, now, acceptFromAt, 'COVERED', 7, 700)),
    ]);
    expect([a.status, b.status]).toEqual([200, 200]);
    const finalRow = await rowOf(registrationId, httpDay);
    expect({
      responses: finalRow.responses,
      totalTokens: Number(finalRow.total_tokens),
      coverage: finalRow.coverage,
    }).toEqual({ responses: 7, totalTokens: 700, coverage: 'COVERED' });
  });

  it('VD-B1: lower responses with higher tokens downgrades to PARTIAL with max counts and matching content_hash for both older and newer generatedAt', async () => {
    const { device, token } = await h.collected(await holder(), notice);
    const registrationId = device.registrationId as string;
    await sql().query(`UPDATE device_registrations SET acknowledged_from = now() - interval '15 days' WHERE id = $1`, [
      registrationId,
    ]);
    const acceptFromAt = h.dataOf<SessionWire>(await h.session(token).expect(200)).acceptFromAt as string;
    const baseGeneratedAt = new Date(Date.now() - 30_000);
    const olderGeneratedAt = new Date(baseGeneratedAt.getTime() - 10_000);
    const newerGeneratedAt = new Date(baseGeneratedAt.getTime() + 10_000);
    const pairs = [
      { label: 'older generatedAt', day: daysAgo(2), sentGeneratedAt: olderGeneratedAt },
      { label: 'newer generatedAt', day: daysAgo(3), sentGeneratedAt: newerGeneratedAt },
    ] as const;

    for (const { day } of pairs) {
      const seedRes = await h
        .sendUsage(token, batch(day, baseGeneratedAt, acceptFromAt, 'COVERED', 5, 500))
        .expect(200);
      expect(resultsOf(seedRes)).toEqual([{ date: day, outcome: 'ACCEPTED', reasonCode: null }]);
    }

    for (const { label, day, sentGeneratedAt } of pairs) {
      const res = await h.sendUsage(token, batch(day, sentGeneratedAt, acceptFromAt, 'COVERED', 4, 600)).expect(200);
      expect(resultsOf(res)).toEqual([{ date: day, outcome: 'ACCEPTED', reasonCode: null }]);

      const after = await rowOf(registrationId, day);
      const expectedMaxGen = new Date(Math.max(baseGeneratedAt.getTime(), sentGeneratedAt.getTime()));
      expect({
        label,
        coverage: after.coverage,
        responses: after.responses,
        totalTokens: Number(after.total_tokens),
        generatedAt: after.generated_at.getTime(),
        contentHash: after.content_hash,
      }).toEqual({
        label,
        coverage: 'PARTIAL',
        responses: 5,
        totalTokens: 600,
        generatedAt: expectedMaxGen.getTime(),
        contentHash: contentHashOf({ coverage: 'PARTIAL', responses: 5, totalTokens: 600 }),
      });
    }
  });
});
