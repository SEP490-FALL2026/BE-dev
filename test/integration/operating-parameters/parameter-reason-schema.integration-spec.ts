import { randomUUID } from 'node:crypto';
import {
  createHttpTestApp,
  seedInstallation,
  type HttpTestApp,
  type SeededInstallation,
} from '../../support/http-test-app';

const CHECK_VIOLATION = '23514';

describe('parameter_values.reason constraint (integration, real PostgreSQL)', () => {
  let ctx: HttpTestApp;
  let seed: SeededInstallation;

  beforeAll(async () => {
    ctx = await createHttpTestApp();
    seed = await seedInstallation(ctx.app);
  }, 120000);

  afterAll(async () => {
    await ctx?.close();
  });

  const insertParameterRow = async (key: string, reason: string | null) => {
    try {
      await ctx.sql.query(
        `INSERT INTO parameter_values (id, organization_id, key, value, valid_from, valid_to, reason)
         VALUES (gen_random_uuid(), $1, $2, '2'::jsonb, $3, $4, $5)`,
        [seed.organizationId, key, new Date('2025-01-01T00:00:00.000Z'), new Date('2025-01-02T00:00:00.000Z'), reason],
      );
      return null;
    } catch (error) {
      return error as { code?: string; constraint?: string };
    }
  };

  it.each([
    ['empty string', ''],
    ['spaces only', '   '],
    ['tabs and newlines only', '\t \n'],
    ['more than 500 trimmed chars', 'x'.repeat(501)],
  ])('F: rejects invalid reason (%s) with CHECK 23514', async (_label, reason) => {
    expect(await insertParameterRow(`CHK_${randomUUID().slice(0, 8)}`, reason)).toMatchObject({
      code: CHECK_VIOLATION,
      constraint: 'parameter_values_reason_check',
    });
  });

  it('allows NULL for legacy rows and 1..500 trimmed chars', async () => {
    expect(await insertParameterRow(`CHK_${randomUUID().slice(0, 8)}`, null)).toBeNull();
    expect(await insertParameterRow(`CHK_${randomUUID().slice(0, 8)}`, ' a ')).toBeNull();
    expect(await insertParameterRow(`CHK_${randomUUID().slice(0, 8)}`, ` ${'x'.repeat(500)} `)).toBeNull();
  });
});
