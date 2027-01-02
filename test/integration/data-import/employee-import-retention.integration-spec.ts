import { randomUUID } from 'node:crypto';
import request from 'supertest';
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
    const summary = JSON.stringify({
      newUnplaced: 0,
      totalRows: input.rowCount,
      valid: input.rowCount,
      errors: 0,
      existingSame: 0,
      existingDifferent: 0,
      newPeopleByDepartment: [],
      departmentsWithoutHead: [],
      reviewQueue: { total: 0, items: [] },
      duplicateOf: null,
    });
    await h.ctx.sql.query(
      `INSERT INTO employee_imports (id, organization_id, uploaded_by, file_name, content_hash, status, preview_version,
        ignored_columns, summary, result, confirm_key, expires_at, confirmed_at, cancelled_at)
       VALUES ($1, $2, $3, 'people.csv', $4, $5::"EmployeeImportStatus", 1, '{}'::text[],
        $11::jsonb, $6::jsonb, $7, $8::timestamptz, $9::timestamptz, $10::timestamptz)`,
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
        summary,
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
    for (const header of headers.rows) expect(header.summary).toMatchObject({ totalRows: 2, valid: 2 });

    expect((await audits()).rows).toEqual([{ actor_kind: 'SYSTEM', after: { rows: 6, before: '2026-11-02' } }]);

    // Rerun does nothing and writes no second audit.
    await expect(retention.purge(new Date('2026-12-02T12:00:00+07:00'))).resolves.toEqual({ rows: 0 });
    expect((await audits()).rowCount).toBe(1);
  });

  it('VD-N1q: returns 409 IMPORT.EXPIRED on preview-refreshes after rows are purged without changing summary, version, or expiresAt', async () => {
    const expiredAt = '2026-11-01T10:00:00+07:00';
    const previewId = await seedImport({
      status: 'PREVIEW',
      expiresAt: expiredAt,
      rowCount: 3,
    });

    await expect(retention.purge(new Date('2026-12-03T10:00:00+07:00'))).resolves.toEqual({ rows: 3 });
    expect(await rowCountOf(previewId)).toBe(0);

    const res = await request(h.server())
      .post(`/api/v1/employee-imports/${previewId}/preview-refreshes`)
      .set(h.asSuper())
      .expect(409);
    expect(h.errorOf(res).code).toBe('IMPORT.EXPIRED');

    const { rows } = await h.ctx.sql.query<{
      summary: { totalRows: number };
      preview_version: number;
      expires_at: Date;
    }>(`SELECT summary, preview_version, expires_at FROM employee_imports WHERE id = $1`, [previewId]);
    expect(rows[0].summary.totalRows).toBe(3);
    expect(rows[0].preview_version).toBe(1);
    expect(rows[0].expires_at.toISOString()).toBe(new Date(expiredAt).toISOString());
  });

  it('VD-N1aa: returns 409 IMPORT.EXPIRED on preview-refreshes when only a subset of preview rows was deleted (2 of 3 remain)', async () => {
    const expiresAt = '2026-12-10T10:00:00+07:00';
    const previewId = await seedImport({ status: 'PREVIEW', expiresAt, rowCount: 3 });
    await h.ctx.sql.query(`DELETE FROM employee_import_rows WHERE import_id = $1 AND line_number = 2`, [previewId]);
    expect(await rowCountOf(previewId)).toBe(2);

    const res = await request(h.server())
      .post(`/api/v1/employee-imports/${previewId}/preview-refreshes`)
      .set(h.asSuper())
      .expect(409);
    expect(h.errorOf(res).code).toBe('IMPORT.EXPIRED');

    const { rows } = await h.ctx.sql.query<{
      summary: { totalRows: number };
      preview_version: number;
      expires_at: Date;
    }>(`SELECT summary, preview_version, expires_at FROM employee_imports WHERE id = $1`, [previewId]);
    expect(rows[0].summary.totalRows).toBe(3);
    expect(rows[0].preview_version).toBe(1);
    expect(rows[0].expires_at.toISOString()).toBe(new Date(expiresAt).toISOString());
  });

  it('VD-N1x (timezone): cuts off closed employee imports by organization Asia/Ho_Chi_Minh date, not UTC', async () => {
    // 00:30 ngày 02/11 giờ VN = 17:30 ngày 01/11 UTC; 23:30 ngày 01/11 giờ VN = 16:30 ngày 01/11 UTC.
    const nov2VnId = await seedImport({
      status: 'COMPLETED',
      closedAt: '2026-11-02T00:30:00+07:00',
      expiresAt: '2026-11-03T00:30:00+07:00',
      rowCount: 2,
    });
    const nov1VnId = await seedImport({
      status: 'COMPLETED',
      closedAt: '2026-11-01T23:30:00+07:00',
      expiresAt: '2026-11-02T23:30:00+07:00',
      rowCount: 2,
    });

    // 01:00 ngày 02/12 giờ VN (= 18:00 ngày 01/12 UTC): mốc 02/11 giờ VN xóa lượt 01/11 23:30 VN và giữ lượt 02/11 00:30 VN.
    await expect(retention.purge(new Date('2026-12-02T01:00:00+07:00'))).resolves.toEqual({ rows: 2 });
    expect(await rowCountOf(nov2VnId)).toBe(2);
    expect(await rowCountOf(nov1VnId)).toBe(0);
  });
});
