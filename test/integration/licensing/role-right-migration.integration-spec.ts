import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { dropDisposableDatabase, provisionDisposableDatabase } from '../../support/disposable-database';
import { DEPLOY_TIMEOUT_MS, deployMigrations, migrationEndingWith } from '../../support/migration-history';
import { lineWorld } from '../../support/w3-lines-world';

describe('role-right migrations', () => {
  it(
    'accepts K2 and K4 origins and a carry, validates their shape, and protects the evidence owner',
    async () => {
      const database = await provisionDisposableDatabase();
      const sql = new Client({ connectionString: database.url });
      try {
        const migration = await deployMigrations(database, {
          through: migrationEndingWith('_licensing_role_right_flag'),
        });
        if (migration.code !== 0) throw new Error(migration.stdout);
        await sql.connect();

        const world = await lineWorld(sql);
        const { vendorId, workspaceId } = await world.vendor('Role rights');
        const k2 = await world.plan(vendorId, 'K2');
        const k4 = await world.plan(vendorId, 'K4', 'K4');
        const period = await world.period(k2, workspaceId, { startDate: '2026-12-01', endDate: '2027-01-01' });
        const renewal = await world.period(k2, workspaceId, {
          startDate: '2027-01-01',
          endDate: '2027-02-01',
          renewedFromId: period,
        });
        const lot = randomUUID();
        await sql.query(
          `INSERT INTO license_lots
            (id, organization_id, plan_id, purchased_on, license_count, unit_price_minor, purpose, updated_at)
           VALUES ($1, $2, $3, '2026-12-01', 5, 10000, 'STOCK', now())`,
          [lot, world.organizationId, k4],
        );

        const holder = await world.person('APPROVER');
        const actor = randomUUID();
        const insert = (
          input: {
            id?: string;
            source?: 'ROLE_RIGHT' | 'RENEWAL_CARRY' | 'REQUEST';
            roleRight?: boolean;
            planId?: string;
            subscriptionId?: string | null;
            originId?: string | null;
            lotId?: string;
            predecessorId?: string;
            validFrom?: string;
          } = {},
        ) => {
          const id = input.id ?? randomUUID();

          return sql.query(
            `INSERT INTO license_assignments
               (id, organization_id, kind, source, plan_id, subscription_id, employee_id, account_identifier,
                normalized_account_identifier, valid_from, valid_from_basis, created_by_app_user_id, predecessor_id,
                role_right, role_right_origin_id, role_right_lot_id)
             VALUES ($1, $2, 'PERSONAL', $3, $4, $5, $6, $7, $7, $8, 'ACTUAL', $9, $10, $11, $12, $13)`,
            [
              id,
              world.organizationId,
              input.source ?? 'ROLE_RIGHT',
              input.planId ?? k2,
              input.subscriptionId === undefined ? period : input.subscriptionId,
              holder,
              `${id}@example.test`,
              input.validFrom ?? '2026-12-01',
              actor,
              input.predecessorId ?? null,
              input.roleRight ?? true,
              input.originId === undefined ? id : input.originId,
              input.lotId ?? null,
            ],
          );
        };

        const origin = randomUUID();
        const keyOrigin = randomUUID();
        await insert({ id: origin });
        await insert({ id: keyOrigin, planId: k4, subscriptionId: null, lotId: lot });
        await sql.query(`UPDATE license_assignments SET valid_until = '2027-01-01' WHERE id = $1`, [origin]);
        await insert({
          source: 'RENEWAL_CARRY',
          subscriptionId: renewal,
          originId: origin,
          predecessorId: origin,
          validFrom: '2027-01-01',
        });

        const shape = { code: '23514', constraint: 'license_assignments_role_right_shape' };
        const departmentId = randomUUID();
        const costCenterId = randomUUID();
        await sql.query(
          `INSERT INTO departments (id, organization_id, code, name, status, updated_at)
           VALUES ($1, $2, 'ROLE-OPS', 'Role Operations', 'ACTIVE', now())`,
          [departmentId, world.organizationId],
        );
        await sql.query(
          `INSERT INTO cost_centers (id, organization_id, code, name, kind, department_id, linked_at)
           VALUES ($1, $2, 'CC-ROLE-OPS', 'Role Operations', 'UNIT', $3, now())`,
          [costCenterId, world.organizationId, departmentId],
        );
        await expect(
          sql.query(
            `INSERT INTO license_assignments
               (id, organization_id, kind, source, plan_id, subscription_id, employee_id, account_identifier,
                normalized_account_identifier, reason, cost_center_id, owning_department_id, valid_from,
                valid_from_basis, created_by_app_user_id, role_right, role_right_origin_id)
             VALUES ($1, $2, 'SERVICE', 'ROLE_RIGHT', $3, $4, $5, 'role-bot', 'role-bot', 'Testing',
                     $6, $7, '2026-12-01', 'ACTUAL', $8, true, $1)`,
            [randomUUID(), world.organizationId, k2, period, holder, costCenterId, departmentId, actor],
          ),
        ).rejects.toMatchObject(shape);
        await expect(insert({ source: 'REQUEST', roleRight: false })).rejects.toMatchObject(shape);
        await expect(insert({ roleRight: false, originId: null })).rejects.toMatchObject(shape);
        await expect(insert({ source: 'REQUEST' })).rejects.toMatchObject(shape);
        await expect(insert({ originId: null })).rejects.toMatchObject(shape);
        await expect(insert({ originId: origin })).rejects.toMatchObject(shape);
        await expect(insert({ lotId: lot })).rejects.toMatchObject(shape);
        await expect(insert({ planId: k4, subscriptionId: null })).rejects.toMatchObject(shape);
        await expect(insert({ predecessorId: origin })).rejects.toMatchObject({
          code: '23514',
          constraint: 'license_assignments_handover_names_predecessor',
        });
        for (const update of ['role_right = false', 'role_right_origin_id = NULL', 'role_right_lot_id = NULL']) {
          await expect(
            sql.query(`UPDATE license_assignments SET ${update} WHERE id = $1`, [keyOrigin]),
          ).rejects.toMatchObject({ code: '55000', constraint: 'license_assignments_immutable' });
        }

        const attach = (owner: 'LICENSE_ASSIGNMENT' | 'LICENSE_KEY', purpose: string) => {
          const id = randomUUID();

          return sql.query(
            `INSERT INTO document_attachments
               (id, organization_id, purpose, status, file_name, content_type, size_bytes, object_key,
                final_object_key, uploaded_by_app_user_id, evidence_owner_kind, evidence_owner_id, attached_at)
             VALUES ($1, $2, $3, 'READY', 'evidence.pdf', 'application/pdf', 100, $4, $5, $6, $7, $8, now())`,
            [id, world.organizationId, purpose, `uploads/${id}.pdf`, `evidence/${id}.pdf`, actor, owner, keyOrigin],
          );
        };
        await expect(attach('LICENSE_ASSIGNMENT', 'ROLE_RIGHT_EVIDENCE')).resolves.toMatchObject({ rowCount: 1 });
        await expect(attach('LICENSE_KEY', 'ROLE_RIGHT_EVIDENCE')).rejects.toMatchObject({
          constraint: 'document_attachments_purpose_fits_owner',
        });
        await expect(attach('LICENSE_ASSIGNMENT', 'CONTRACT_ATTACHMENT')).rejects.toMatchObject({
          constraint: 'document_attachments_evidence_purpose',
        });
      } finally {
        await sql.end();
        await dropDisposableDatabase(database);
      }
    },
    DEPLOY_TIMEOUT_MS,
  );
});
