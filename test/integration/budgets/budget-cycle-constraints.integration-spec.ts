import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import {
  DisposableDatabase,
  dropDisposableDatabase,
  migrateDisposableDatabase,
  provisionDisposableDatabase,
} from '../../support/disposable-database';

async function sqlState(sql: Client, text: string, values: unknown[] = []): Promise<string | null> {
  try {
    await sql.query(text, values);

    return null;
  } catch (error) {
    return (error as { code?: string }).code ?? 'unknown';
  }
}

/** QĐ-103i, BR-MF4-01/02: what the database keeps true about the budget cycle of a year and the ceilings of its departments. */
describe('budget cycles and department ceilings (integration, PostgreSQL constraints)', () => {
  let database: DisposableDatabase;
  let sql: Client;
  let organizationId: string;
  let employeeId: string;

  const cycle = (over: Record<string, unknown> = {}) => {
    const row = {
      id: randomUUID(),
      year: 2027,
      submission: '2026-12-01',
      decision: '2026-12-15',
      ceiling: '1000',
      reserve: null as string | null,
      published: false,
      first: false,
      ...over,
    };

    return sqlState(
      sql,
      `INSERT INTO budget_cycles (id, organization_id, year, submission_deadline, decision_deadline, annual_ceiling_minor,
         shared_pool_reserve_minor, currency, opened_by_employee_id, opened_at, published_by_employee_id, published_at,
         first_published_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'VND', $8, now(), $9, $10, $11, now())`,
      [
        row.id,
        organizationId,
        row.year,
        row.submission,
        row.decision,
        row.ceiling,
        row.reserve,
        employeeId,
        row.published ? employeeId : null,
        row.published ? new Date() : null,
        row.first ? new Date() : null,
      ],
    );
  };

  beforeAll(async () => {
    database = await provisionDisposableDatabase();
    await migrateDisposableDatabase(database);
    sql = new Client({ connectionString: database.url });
    await sql.connect();
    organizationId = randomUUID();
    await sql.query(
      `INSERT INTO organizations (id, name, time_zone, reporting_currency) VALUES ($1, 'Acme', 'UTC', 'VND')`,
      [organizationId],
    );
    employeeId = randomUUID();
    await sql.query(
      `INSERT INTO employees (id, organization_id, employee_code, full_name, employment_type, hire_date, updated_at)
       VALUES ($1, $2, 'E-1', 'Finance One', 'STAFF', '2026-01-01', now())`,
      [employeeId, organizationId],
    );
  }, 60000);

  afterAll(async () => {
    await sql?.end();
    if (database) await dropDisposableDatabase(database);
  });

  it('stores a cycle with its deadlines and ceiling, with the reserve still to enter (null) or an explicit zero', async () => {
    expect(await cycle({ year: 2027 })).toBeNull();
    expect(await cycle({ year: 2028, reserve: '0' })).toBeNull();
  });

  it('keeps one cycle for a year of an organization', async () => {
    expect(await cycle({ year: 2029 })).toBeNull();
    expect(await cycle({ year: 2029 })).toBe('23505');
  });

  it('refuses a decision deadline before the submission deadline, a negative ceiling or reserve, and a year that is not a year', async () => {
    expect(await cycle({ year: 2030, submission: '2026-12-15', decision: '2026-12-01' })).toBe('23514');
    expect(await cycle({ year: 2031, ceiling: '-1' })).toBe('23514');
    expect(await cycle({ year: 2032, reserve: '-1' })).toBe('23514');
    expect(await cycle({ year: 27 })).toBe('23514');
  });

  it('shows a published cycle only with a first publication, and the person who published it', async () => {
    expect(await cycle({ year: 2033, published: true, first: true })).toBeNull();
    expect(await cycle({ year: 2034, published: true, first: false })).toBe('23514');
    expect(await cycle({ year: 2035, published: false, first: true })).toBeNull();
  });

  it('keeps a draft cycle with neither opening time nor opener, and refuses one with only one of them (QĐ-111z)', async () => {
    const draft = (year: number, openedAt: string | null, openedBy: string | null) =>
      sqlState(
        sql,
        `INSERT INTO budget_cycles (id, organization_id, year, submission_deadline, decision_deadline, annual_ceiling_minor,
           currency, opened_by_employee_id, opened_at, updated_at)
         VALUES ($1, $2, $3, '2026-12-01', '2026-12-15', 1000, 'VND', $4, $5, now())`,
        [randomUUID(), organizationId, year, openedBy, openedAt],
      );

    expect(await draft(2041, null, null)).toBeNull();
    expect(await draft(2042, '2026-11-01T00:00:00Z', employeeId)).toBeNull();
    expect(await draft(2043, '2026-11-01T00:00:00Z', null)).toBe('23514');
    expect(await draft(2044, null, employeeId)).toBe('23514');
  });
});
