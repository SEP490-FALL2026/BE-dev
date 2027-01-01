import { randomUUID } from 'node:crypto';
import { EmployeeImportRetentionService } from '../../../src/modules/data-import/employee-import/retention/employee-import-retention.service';
import { EmployeeImportHttpHarness } from '../../support/employee-import-http-harness';

describe('employee import row retention (integration, real PostgreSQL; N1)', () => {
  const h = new EmployeeImportHttpHarness();
  let retention: EmployeeImportRetentionService;

  beforeAll(async () => {
    await h.start();
    retention = h.ctx.app.get(EmployeeImportRetentionService);
  }, 180000);

  afterAll(async () => {
    await h.stop();
  });

  const seedImport = async (input: {
    status: 'COMPLETED' | 'CANCELLED' | 'PREVIEW';
    closedAt?: string;
    expiresAt: string;
    rowCount: number;
  }): Promise<string> => {
    const id = randomUUID();
    const confirmedAt = input.status === 'COMPLETED' ? input.closedAt! : null;
    const cancelledAt = input.status === 'CANCELLED' ? input.closedAt! : null;
    const result = input.status === 'COMPLETED' ? JSON.stringify({ created: input.rowCount }) : null;
    const confirmKey = input.status === 'COMPLETED' ? randomUUID() : null;
    await h.ctx.sql.query(
      `INSERT INTO employee_imports (id, organization_id, uploaded_by, file_name, content_hash, status, preview_version,
        ignored_columns, summary, result, confirm_key, expires_at, confirmed_at, cancelled_at)
       VALUES ($1, $2, $3, 'people.csv', $4, $5::"EmployeeImportStatus", 1, '{}'::text[],
        '{"totalRows":2,"newRows":2}'::jsonb, $6::jsonb, $7, $8::timestamptz, $9::timestamptz, $10::timestamptz)`,
      [
        id,
        h.seed.organizationId,
        randomUUID(),
        randomUUID(),
        input.status,
        result,
        confirmKey,
        input.expiresAt,
        confirmedAt,
        cancelledAt,
      ],
    );
    for (let line = 2; line < 2 + input.rowCount; line += 1) {
      await h.ctx.sql.query(
        `INSERT INTO employee_import_rows (import_id, line_number, cells, outcome, errors)
         VALUES ($1, $2, '{"employee_code":"E-1"}'::jsonb, 'VALID', '[]'::jsonb)`,
        [id, line],
      );
    }

    return id;
  };

  const rowCountOf = async (importId: string): Promise<number> =>
    Number(
      (
        await h.ctx.sql.query<{ c: string }>(`SELECT count(*) AS c FROM employee_import_rows WHERE import_id = $1`, [
          importId,
        ])
      ).rows[0].c,
    );

  const audits = () =>
    h.ctx.sql.query<{ actor_kind: string; after: Record<string, unknown> }>(
      `SELECT actor_kind, after FROM audit_events WHERE action = 'EMPLOYEE_IMPORT_ROWS.PURGED' ORDER BY occurred_at, id`,
    );

  it('VD-N1g: keeps rows on day +30 (01/12) and purges confirmed, cancelled and expired previews on day +31 (02/12) while keeping headers, summaries and active previews', async () => {
    const nov1Vn = '2026-11-01T10:00:00+07:00';
    const confirmedId = await seedImport({
      status: 'COMPLETED',
      closedAt: nov1Vn,
      expiresAt: '2026-11-02T10:00:00+07:00',
      rowCount: 2,
    });
    const cancelledId = await seedImport({
      status: 'CANCELLED',
      closedAt: nov1Vn,
      expiresAt: '2026-11-02T10:00:00+07:00',
      rowCount: 2,
    });
    const expiredPreviewId = await seedImport({
      status: 'PREVIEW',
      expiresAt: nov1Vn,
      rowCount: 2,
    });
    const activePreviewId = await seedImport({
      status: 'PREVIEW',
      expiresAt: '2026-12-03T10:00:00+07:00',
      rowCount: 2,
    });

    // 01/12/2026 VN: cutoff = 2026-11-01 -> strictly before 2026-11-01 excludes 2026-11-01.
    await expect(retention.purge(new Date('2026-12-01T10:00:00+07:00'))).resolves.toEqual({ rows: 0 });
    expect(await rowCountOf(confirmedId)).toBe(2);
    expect(await rowCountOf(cancelledId)).toBe(2);
    expect(await rowCountOf(expiredPreviewId)).toBe(2);
    expect(await rowCountOf(activePreviewId)).toBe(2);
    expect((await audits()).rowCount).toBe(0);

    // 02/12/2026 VN: cutoff = 2026-11-02 -> all three closed imports on 01/11 lose their rows; headers and summaries stay.
    await expect(retention.purge(new Date('2026-12-02T10:00:00+07:00'))).resolves.toEqual({ rows: 6 });
    expect(await rowCountOf(confirmedId)).toBe(0);
    expect(await rowCountOf(cancelledId)).toBe(0);
    expect(await rowCountOf(expiredPreviewId)).toBe(0);
    expect(await rowCountOf(activePreviewId)).toBe(2);

    const headers = await h.ctx.sql.query<{ id: string; summary: Record<string, unknown> }>(
      `SELECT id, summary FROM employee_imports WHERE id = ANY($1::uuid[])`,
      [[confirmedId, cancelledId, expiredPreviewId, activePreviewId]],
    );
    expect(headers.rows).toHaveLength(4);
    for (const header of headers.rows) expect(header.summary).toEqual({ totalRows: 2, newRows: 2 });

    expect((await audits()).rows).toEqual([{ actor_kind: 'SYSTEM', after: { rows: 6, before: '2026-11-02' } }]);

    // Rerun does nothing and writes no second audit.
    await expect(retention.purge(new Date('2026-12-02T12:00:00+07:00'))).resolves.toEqual({ rows: 0 });
    expect((await audits()).rowCount).toBe(1);
  });
});
