import { Client } from 'pg';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { HttpTestApp, createHttpTestApp, seedInstallation } from '../../support/http-test-app';
import { waitForLockWaiters } from '../../support/lock-wait';

describe('the reporting currency under the application (integration, DB-01)', () => {
  let ctx: HttpTestApp;
  let changer: Client;
  let organizationId: string;
  let runner: TransactionRunner;

  beforeAll(async () => {
    ctx = await createHttpTestApp();
    ({ organizationId } = await seedInstallation(ctx.app));
    runner = ctx.app.get(TransactionRunner, { strict: false });
    changer = new Client({ connectionString: ctx.database.url });
    await changer.connect();
  }, 120000);

  afterEach(async () => {
    await changer.query('ROLLBACK').catch(() => undefined);
  });

  afterAll(async () => {
    await changer?.end();
    await ctx?.close();
  });

  it('DB-01: a rate insert waits for a reporting currency change and rejects the new reporting currency', async () => {
    await changer.query('BEGIN');
    await changer.query(`UPDATE organizations SET reporting_currency = 'USD'`);

    const written = runner.run(
      (tx) => tx.$executeRaw`
      INSERT INTO exchange_rates (id, organization_id, currency, rate_date, rate)
      VALUES (gen_random_uuid(), ${organizationId}::uuid, 'USD', '2026-09-01'::date, 25000)
    `,
    );
    const outcome = written.then(
      () => null,
      (error: unknown) => String(error),
    );

    await waitForLockWaiters(ctx.sql, 1, 5_000);
    await changer.query('COMMIT');

    expect(await outcome).toContain('A rate for the reporting currency USD is not stored');
    const result = await ctx.sql.query('SELECT 1 FROM exchange_rates WHERE organization_id = $1', [organizationId]);
    expect(result.rowCount).toBe(0);

    await ctx.sql.query(`UPDATE organizations SET reporting_currency = 'VND'`);
  }, 60_000);
});
