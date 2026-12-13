import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import {
  DisposableDatabase,
  dropDisposableDatabase,
  migrateDisposableDatabase,
  provisionDisposableDatabase,
} from '../../support/disposable-database';

/** The SQLSTATE a rejected statement carries: the constraint, not the application, said no. */
async function sqlState(sql: Client, text: string, values: unknown[] = []): Promise<string | null> {
  try {
    await sql.query(text, values);

    return null;
  } catch (error) {
    return (error as { code?: string }).code ?? 'unknown';
  }
}

describe('the retirement of an application (integration, PostgreSQL constraints)', () => {
  let database: DisposableDatabase;
  let sql: Client;
  let organizationId: string;
  let owner: string;
  let counter = 0;

  const newApplication = async (): Promise<string> => {
    const id = randomUUID();
    counter += 1;
    await sql.query(
      `INSERT INTO applications (id, organization_id, kind, name, normalized_name, business_owner_employee_id,
         data_sensitivity, comm_person_to_person_messaging, comm_calls_or_meetings, comm_mailbox, is_communication_service)
       VALUES ($1, $2, 'INTERNAL', $3, $3, $4, 'LOW', false, false, false, false)`,
      [id, organizationId, `App ${counter}`, owner],
    );

    return id;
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
    owner = randomUUID();
    await sql.query(
      `INSERT INTO employees (id, organization_id, employee_code, full_name, employment_type, hire_date, updated_at)
       VALUES ($1, $2, 'E-OWN', 'Owner', 'STAFF', '2026-01-01', now())`,
      [owner, organizationId],
    );
  }, 90000);

  afterAll(async () => {
    await sql?.end();
    if (database) await dropDisposableDatabase(database);
  });

  describe('a retired application (US-04-01 AC-8)', () => {
    const retire = (id: string, by: string | null = null) =>
      sqlState(
        sql,
        `UPDATE applications SET catalog_status = 'RETIRED', retired_at = now(), retired_by_app_user_id = $2 WHERE id = $1`,
        [id, by],
      );

    it('is retired and dated together, and who retired it comes only with a retirement', async () => {
      const application = await newApplication();

      expect(
        await sqlState(sql, `UPDATE applications SET catalog_status = 'RETIRED' WHERE id = $1`, [application]),
      ).toBe('23514');
      expect(await sqlState(sql, `UPDATE applications SET retired_at = now() WHERE id = $1`, [application])).toBe(
        '23514',
      );
      expect(
        await sqlState(sql, `UPDATE applications SET retired_by_app_user_id = $2 WHERE id = $1`, [
          application,
          randomUUID(),
        ]),
      ).toBe('23514');
      expect(await retire(application, randomUUID())).toBeNull();
    });

    it('is retired for good: it never comes back and never changes how it was retired, while its other data may change', async () => {
      const application = await newApplication();
      await retire(application, randomUUID());

      expect(
        await sqlState(
          sql,
          `UPDATE applications SET catalog_status = 'APPROVED', retired_at = NULL, retired_by_app_user_id = NULL WHERE id = $1`,
          [application],
        ),
      ).toBe('55000');
      expect(
        await sqlState(sql, `UPDATE applications SET retired_at = now() - interval '1 day' WHERE id = $1`, [
          application,
        ]),
      ).toBe('55000');
      expect(await sqlState(sql, `UPDATE applications SET name = 'Tên mới' WHERE id = $1`, [application])).toBeNull();
    });
  });
});
