import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import {
  type DisposableDatabase,
  provisionDisposableDatabase,
  migrateDisposableDatabase,
  dropDisposableDatabase,
} from '../../support/disposable-database';

describe('IT evidence document ownership and optional notes', () => {
  let database: DisposableDatabase;
  let sql: Client;
  const organizationId = randomUUID();

  beforeAll(async () => {
    database = await provisionDisposableDatabase();
    await migrateDisposableDatabase(database);
    sql = new Client({ connectionString: database.url });
    await sql.connect();
    await sql.query(
      "INSERT INTO organizations (id, name, time_zone, reporting_currency) VALUES ($1, 'Example', 'UTC', 'VND')",
      [organizationId],
    );
  }, 90000);

  afterAll(async () => {
    await sql?.end();
    if (database) await dropDisposableDatabase(database);
  });

  // Evaluate the installed CHECK against typed rows, without inventing unrelated FK fixtures for each workflow.
  const moment = '2026-12-03T12:00:00Z';
  const user = randomUUID();
  const completed = { kind: 'REVOKE', status: 'COMPLETED', revocation_source: 'DEPARTURE', completion: 'ALREADY_GONE' };
  const cases = [
    {
      table: 'provisioning_tasks',
      check: 'status_columns',
      note: 'evidence',
      row: {
        status: 'COMPLETED',
        attempts: 0,
        claimed_at: moment,
        claimed_by_app_user_id: user,
        completed_at: moment,
        completed_by_app_user_id: user,
      },
      blanksRefused: true,
    },
    {
      table: 'provisioning_tasks',
      check: 'revocation_columns',
      note: 'completion_note',
      row: completed,
      blanksRefused: true,
    },
    {
      table: 'provisioning_tasks',
      check: 'revocation_columns',
      note: 'access_evidence',
      row: {
        ...completed,
        completion: 'RENEWAL_CANCELLED',
        access_state: 'CUT',
        paid_through_on: '2026-12-03',
        access_cut_on: '2026-12-03',
      },
      blanksRefused: true,
    },
    {
      table: 'offboarding_cases',
      check: 'account_lock_check',
      note: 'account_lock_note',
      row: { account_lock_at: moment, account_lock_by_app_user_id: user },
      blanksRefused: true,
    },
    {
      table: 'saas_issues',
      check: 'resolved_has_result',
      note: 'resolution',
      row: { state: 'RESOLVED', resolved_at: moment, reopen_until: moment },
    },
    {
      table: 'saas_issues',
      check: 'closed_has_moment',
      note: 'resolution',
      row: { state: 'CLOSED', closed_at: moment, resolved_at: moment },
    },
    { table: 'saas_issues', check: 'resolution_bounds', note: 'resolution', row: {}, blanksRefused: true },
    {
      table: 'saas_issues',
      check: 'duplicate_has_original',
      note: 'duplicate_reason',
      row: { id: randomUUID(), state: 'DUPLICATE', duplicate_of_id: randomUUID() },
      blanksRefused: true,
    },
    {
      table: 'managed_devices',
      check: 'void_complete',
      note: 'void_reason',
      row: { voided_at: moment, voided_by_app_user_id: user },
    },
    {
      table: 'managed_devices',
      check: 'retired_complete',
      note: 'retirement_reason',
      row: { retired_at: moment, retirement_kind: 'LOST' },
    },
    {
      table: 'device_return_tasks',
      check: 'outcome',
      note: 'outcome_note',
      row: { state: 'NOT_RECOVERED', handled_at: moment, handled_by_app_user_id: user },
      blanksRefused: true,
    },
    {
      table: 'device_return_tasks',
      check: 'software_removal',
      note: 'software_removal_note',
      row: { software_removal: 'NOT_REMOVABLE' },
      blanksRefused: true,
    },
    {
      table: 'device_registrations',
      check: 'software_removal',
      note: 'software_removal_note',
      row: { software_removal: 'NOT_REMOVABLE', ended_at: moment },
      blanksRefused: true,
    },
    { table: 'seat_changes', check: 'note_check', note: 'note', row: { source: 'VENDOR_RECORD' }, blanksRefused: true },
  ];

  it.each(cases)(
    '$table.$check accepts missing $note and preserves its existing text bounds',
    async ({ table, check, note, row, blanksRefused }) => {
      const definition = await sql.query<{ expr: string }>(
        'SELECT pg_get_expr(conbin, conrelid) AS expr FROM pg_constraint WHERE conrelid=$1::regclass AND conname=$2',
        [table, table + '_' + check],
      );
      expect(definition.rowCount).toBe(1);
      const allowed = async (value: string | null) => {
        const result = await sql.query<{ ok: boolean }>(
          `SELECT (${definition.rows[0].expr}) IS NOT FALSE AS ok FROM jsonb_populate_record(NULL::${table}, $1::jsonb)`,
          [JSON.stringify({ ...row, [note]: value })],
        );
        return result.rows[0].ok;
      };
      await expect(allowed(null)).resolves.toBe(true);
      if (blanksRefused) await expect(allowed('  ')).resolves.toBe(false);
    },
  );

  it.each([
    [null, randomUUID(), false],
    ['MANAGED_DEVICE', null, false],
    ['SAAS_ISSUE', randomUUID(), false],
    ['MANAGED_DEVICE', randomUUID(), true],
  ] as const)('checks a DEVICE_EVIDENCE attachment to (%s, %s)', async (kind, ownerId, valid) => {
    const id = randomUUID();
    await sql.query(
      `INSERT INTO document_attachments
      (id, organization_id, purpose, file_name, content_type, size_bytes, object_key, uploaded_by_app_user_id)
      VALUES ($1,$2,'DEVICE_EVIDENCE','evidence.pdf','application/pdf',1,$3,$4)`,
      [id, organizationId, 'pending/' + id, randomUUID()],
    );
    await sql.query("UPDATE document_attachments SET status='PENDING_ATTACH', final_object_key=$2 WHERE id=$1", [
      id,
      'kept/' + id,
    ]);
    const update = sql.query(
      `UPDATE document_attachments SET status='READY', attached_at=now(),
      evidence_owner_kind=$2, evidence_owner_id=$3 WHERE id=$1`,
      [id, kind, ownerId],
    );
    if (valid) await expect(update).resolves.toMatchObject({ rowCount: 1 });
    else await expect(update).rejects.toMatchObject({ code: '23514' });
  });
});
