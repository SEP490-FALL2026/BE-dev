import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Client } from 'pg';
import { PROJECT_ROOT, stopCliProcesses } from '../../support/cli-process';
import { dropDisposableDatabase, provisionDisposableDatabase } from '../../support/disposable-database';
import {
  DEPLOY_TIMEOUT_MS,
  deployMigrations,
  migrationBefore,
  migrationEndingWith,
} from '../../support/migration-history';

const TARGET = migrationEndingWith('_drop_otp_tables');
const sqlOf = (directory: string): string =>
  readFileSync(join(PROJECT_ROOT, 'prisma', 'migrations', directory, 'migration.sql'), 'utf8');

describe('Migration 2 (20261231000200_drop_otp_tables) backfill, SQL email masking, FK re-point, and drop', () => {
  afterAll(() => {
    stopCliProcesses();
  });

  it(
    'VD-20 & VD-20b: copies consumed challenges from both old tables, masks emails identically to maskEmail, re-points FK, and drops old tables',
    async () => {
      const database = await provisionDisposableDatabase();
      const sql = new Client({ connectionString: database.url });
      await sql.connect();
      try {
        const before = await deployMigrations(database, { through: migrationBefore(TARGET) });
        if (before.code !== 0) throw new Error(`Deploying history before migration failed: ${before.stdout}`);

        const orgId = randomUUID();
        const empId = randomUUID();
        const submitterId = randomUUID();
        const userId = randomUUID();
        const outboxId = randomUUID();
        const vendorId = randomUUID();
        const subscriptionId = randomUUID();
        const invoiceId = randomUUID();
        const bookedInvoiceId = randomUUID();
        await sql.query(
          `INSERT INTO organizations (id, name, time_zone, reporting_currency) VALUES ($1, 'Acme', 'UTC', 'VND')`,
          [orgId],
        );
        await sql.query(
          `INSERT INTO vendors (id, organization_id, name, normalized_name, updated_at) VALUES ($1, $2, 'V', 'v', now())`,
          [vendorId, orgId],
        );
        await sql.query(
          `INSERT INTO purchase_invoices (id, organization_id, link_kind, subscription_id, vendor_id, number, issued_on, service_month, label, quantity, unit_price_original_minor, unit_price_original_currency, net_minor, deductible_tax_minor, non_deductible_tax_minor, match_result, payment_source, state, submitted_by_employee_id, submitted_at, decided_by_employee_id, decided_at, invoice_id)
           VALUES ($1, $2, 'SUBSCRIPTION', $3, $4, 'INV-MIG-1', CURRENT_DATE, date_trunc('month', CURRENT_DATE)::date, 'RENEWAL', 1, 1000, 'VND', 1000, 0, 0, 'MATCHED', 'COMPANY_CARD', 'CONFIRMED', $5, now(), $6, now(), $7)`,
          [invoiceId, orgId, subscriptionId, vendorId, submitterId, empId, bookedInvoiceId],
        );

        // Seed 4 consumed confirmation_challenges covering VD-20b edge cases + 1 unconsumed (must NOT be copied)
        const maskCases = [
          { id: randomUUID(), email: 'ab@x.vn', expected: 'a***@x.vn' },
          { id: randomUUID(), email: 'abc@x.vn', expected: 'ab***@x.vn' },
          { id: randomUUID(), email: '@x.vn', expected: '***' },
          { id: randomUUID(), email: 'noat', expected: '***' },
        ];
        for (const c of maskCases) {
          await sql.query(
            `INSERT INTO confirmation_challenges (id, organization_id, purpose, subject_key, actor_employee_id, actor_app_user_id, sent_to, code_hash, statement_version, email_outbox_id, expires_at, consumed_at)
             VALUES ($1, $2, 'BUDGET_REVIEW_SIGN', 'p-1', $3, $4, $5, 'h', 'BR-SIGN-1', $6, now() + interval '10 min', now())`,
            [c.id, orgId, empId, userId, c.email, outboxId],
          );
        }
        const unconsumedId = randomUUID();
        await sql.query(
          `INSERT INTO confirmation_challenges (id, organization_id, purpose, subject_key, actor_employee_id, actor_app_user_id, sent_to, code_hash, statement_version, email_outbox_id, expires_at)
           VALUES ($1, $2, 'BUDGET_REVIEW_SIGN', 'p-2', $3, $4, 'unused@x.vn', 'h', 'BR-SIGN-1', $5, now() + interval '10 min')`,
          [unconsumedId, orgId, empId, userId, outboxId],
        );

        // Seed 1 consumed purchase_invoice_signing_challenge referenced by purchase_invoice_decision_records
        const piChallengeId = randomUUID();
        await sql.query(
          `INSERT INTO purchase_invoice_signing_challenges (id, organization_id, purchase_invoice_id, actor_employee_id, actor_app_user_id, sent_to, code_hash, statement_version, email_outbox_id, expires_at, consumed_at)
           VALUES ($1, $2, $3, $4, $5, 'fin@acme.vn', 'h', 'PI-SIGN-1', $6, now() + interval '10 min', now())`,
          [piChallengeId, orgId, invoiceId, empId, userId, outboxId],
        );
        await sql.query(
          `INSERT INTO purchase_invoice_decision_records (id, organization_id, purchase_invoice_id, decision, actor_employee_id, actor_app_user_id, actor_role, actor_full_name, actor_employee_code, decided_at, statement, statement_version, signing_challenge_id, verified_via, verified_email)
           VALUES ($1, $2, $3, 'CONFIRMED', $4, $5, 'FINANCE', 'Fin', 'FIN1', now(), 'stmt', 'PI-SIGN-1', $6, 'EMAIL_OTP', 'fin@acme.vn')`,
          [randomUUID(), orgId, invoiceId, empId, userId, piChallengeId],
        );

        // Apply Migration 2
        await sql.query(sqlOf(TARGET));

        // VD-20: exact count = 4 + 1 = 5 (unconsumed skipped)
        const uses = await sql.query<{
          challenge_id: string;
          purpose: string;
          subject_key: string;
          sent_to_masked: string;
        }>(`SELECT challenge_id, purpose, subject_key, sent_to_masked FROM confirmation_uses`);
        expect(uses.rows).toHaveLength(5);
        const byId = new Map(uses.rows.map((r) => [r.challenge_id, r]));

        // VD-20b: exact SQL masking
        for (const c of maskCases) {
          expect(byId.get(c.id)?.sent_to_masked).toBe(c.expected);
        }
        expect(byId.get(unconsumedId)).toBeUndefined();
        expect(byId.get(piChallengeId)).toMatchObject({
          purpose: 'PURCHASE_INVOICE_SIGN',
          subject_key: invoiceId,
          sent_to_masked: 'fi***@acme.vn',
        });

        // Old tables are dropped
        const oldTables = await sql.query<{ table_name: string }>(
          `SELECT table_name FROM information_schema.tables
            WHERE table_schema = 'public' AND table_name IN ('confirmation_challenges', 'purchase_invoice_signing_challenges')`,
        );
        expect(oldTables.rows).toHaveLength(0);

        // FK points to confirmation_uses(challenge_id)
        const fk = await sql.query<{ foreign_table_name: string }>(
          `SELECT ccu.table_name AS foreign_table_name
             FROM information_schema.table_constraints tc
             JOIN information_schema.constraint_column_usage ccu ON tc.constraint_name = ccu.constraint_name
            WHERE tc.constraint_name = 'purchase_invoice_decision_records_signing_challenge_id_fkey'`,
        );
        expect(fk.rows[0]?.foreign_table_name).toBe('confirmation_uses');
      } finally {
        await sql.end();
        await dropDisposableDatabase(database);
      }
    },
    DEPLOY_TIMEOUT_MS,
  );
});
