import { randomBytes, randomUUID } from 'node:crypto';
import request from 'supertest';
import type { PersonalDataPayload } from '../../../src/modules/dashboards/personal-data/personal-data-facts.service';
import { declareApplication, declarePlan, declareSubscription } from '../../support/builders/catalog.builder';
import { DashboardHarness } from '../../support/dashboard-harness';

const PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00,
  0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53, 0xde, 0x00, 0x00, 0x00, 0x0c, 0x49,
  0x44, 0x41, 0x54, 0x08, 0xd7, 0x63, 0xf8, 0xcf, 0xc0, 0x00, 0x00, 0x03, 0x01, 0x01, 0x00, 0x18, 0xdd, 0x8d, 0xb0,
  0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
]);

const h = new DashboardHarness();

describe('personal data export (integration, real PostgreSQL, J1)', () => {
  beforeAll(async () => {
    await h.start();
  }, 120000);

  afterAll(async () => {
    await h.stop();
  });

  it('VD-J1 & VD-J1d: exports allow-listed JSON, hides reviewer notes/keys/other people, and handles storage outage', async () => {
    const dept = await h.departmentWithHead('P-J1');
    const lan = await h.employeeIn(dept.department, 'NV-LAN-J1');
    const minh = await h.employeeIn(dept.department, 'NV-MINH-J1');

    // Upload avatar and work phone for Lan only.
    await request(h.server())
      .put('/api/v1/me/avatar')
      .set(h.as(lan.account))
      .attach('file', PNG, { filename: 'lan.png', contentType: 'image/png' })
      .expect(200);
    await request(h.server())
      .patch('/api/v1/me/profile')
      .set(h.as(lan.account))
      .send({ workPhone: '0901 234 567' })
      .expect(200);

    // Create bundled Office and keyed Visio K4 plans, a held device for Lan, and two open activations.
    const officeAppId = await declareApplication(h.ctx, h.it1.accessToken, {
      name: h.unique('Office J1'),
      kind: 'LICENSED',
      vendorName: h.unique('Microsoft'),
      dataSensitivity: 'LOW',
      communication: { personToPersonMessaging: false, callsOrMeetings: false, mailbox: false },
    });
    const officePlanId = await declarePlan(h.ctx, h.it1.accessToken, {
      applicationId: officeAppId,
      name: 'Office J1 Standard',
      provisioningType: 'K4',
      pricingModel: 'PER_SEAT',
      controlLevel: 'FULL',
      keyBinding: 'DEVICE_BUNDLED',
    });
    const visioAppId = await declareApplication(h.ctx, h.it1.accessToken, {
      name: h.unique('Visio J1'),
      kind: 'LICENSED',
      vendorName: h.unique('Microsoft'),
      dataSensitivity: 'LOW',
      communication: { personToPersonMessaging: false, callsOrMeetings: false, mailbox: false },
    });
    const visioPlanId = await declarePlan(h.ctx, h.it1.accessToken, {
      applicationId: visioAppId,
      name: 'Visio J1 Pro',
      provisioningType: 'K4',
      pricingModel: 'PER_SEAT',
      controlLevel: 'FULL',
      keyBinding: 'DEVICE_KEY',
    });
    const visioSub = await declareSubscription(h.ctx, h.it1.accessToken, {
      planId: visioPlanId,
      kind: 'PERPETUAL',
      unitPrice: { amount: '1000000', currency: 'VND' },
      startDate: '2026-01-05',
      purchasedQuantity: 2,
    });
    const aiAppId = await declareApplication(h.ctx, h.it1.accessToken, {
      name: h.unique('Codex J1'),
      kind: 'SAAS',
      vendorName: h.unique('OpenAI'),
      dataSensitivity: 'LOW',
      communication: { personToPersonMessaging: false, callsOrMeetings: false, mailbox: false },
    });
    const aiPlanId = await declarePlan(h.ctx, h.it1.accessToken, {
      applicationId: aiAppId,
      name: 'Codex J1 Team',
      provisioningType: 'K2',
      pricingModel: 'PER_SEAT',
      controlLevel: 'FULL',
    });
    const aiSub = await declareSubscription(h.ctx, h.it1.accessToken, {
      planId: aiPlanId,
      kind: 'TERM',
      unitPrice: { amount: '500000', currency: 'VND' },
      startDate: '2026-01-05',
      endDate: '2026-12-31',
      billingCycle: 'ANNUAL',
      purchasedQuantity: 5,
    });
    await h.ctx.sql.query(
      `INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id, employee_id,
         account_identifier, normalized_account_identifier, valid_from, valid_from_basis, owning_department_id, created_by_app_user_id)
       SELECT gen_random_uuid(), $1, 'PERSONAL', 'REQUEST', $2, $3, e.id, e.work_email, e.normalized_work_email,
              '2026-01-05', 'RECORDED', $4, $5
         FROM employees e WHERE e.id = $6`,
      [h.seed.organizationId, aiPlanId, aiSub, dept.department.id, h.it1.appUserId, lan.employeeId],
    );

    const { rows: emailRows } = await h.ctx.sql.query<{ id: string; work_email: string }>(
      `SELECT id, work_email FROM employees WHERE id = ANY($1::uuid[])`,
      [[lan.employeeId, minh.employeeId]],
    );
    const lanEmail = emailRows.find((row) => row.id === lan.employeeId)!.work_email;
    const minhEmail = emailRows.find((row) => row.id === minh.employeeId)!.work_email;

    const deviceId = randomUUID();
    const returnedDeviceId = randomUUID();
    const lanRegId = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO managed_devices (id, organization_id, asset_code, normalized_asset_code, hostname, os, device_type, asset_code_origin, created_by_app_user_id, updated_at)
       VALUES
         ($1, $2, 'LAP-26-9001', 'LAP-26-9001', 'LAP-LAN-01', 'Windows 11', 'LAP', 'LEGACY', $3, now()),
         ($4, $2, 'LAP-26-9002', 'LAP-26-9002', 'LAP-OLD-01', 'Windows 11', 'LAP', 'LEGACY', $3, now())`,
      [deviceId, h.seed.organizationId, h.it1.appUserId, returnedDeviceId],
    );
    await h.ctx.sql.query(
      `INSERT INTO device_registrations (id, organization_id, device_id, holder_employee_id, valid_from, valid_until, ended_at, end_cause, created_by_app_user_id)
       VALUES
         ($1, $2, $3, $4, '2026-01-05', NULL, NULL, NULL, $5),
         ($6, $2, $7, $4, '2025-12-01', '2026-01-04', '2026-01-04T10:00:00Z', 'HOLDER_CHANGED', $5)`,
      [lanRegId, h.seed.organizationId, deviceId, lan.employeeId, h.it1.appUserId, randomUUID(), returnedDeviceId],
    );
    // Seed an AI usage day on Lan's held device with both OWN (Lan) and COLLEAGUE (Minh) accounts.
    await h.ctx.sql.query(
      `INSERT INTO ai_usage_days (id, organization_id, device_id, registration_id, credential_id, tool, application_id, usage_date, coverage, responses, total_tokens, generated_at, content_hash)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, 'CODEX', $5, '2026-03-10'::date, 'PARTIAL'::"UsageCoverage", 15, 750, now(), 'j1-hash')`,
      [h.seed.organizationId, deviceId, lanRegId, randomUUID(), aiAppId],
    );
    await h.ctx.sql.query(
      `INSERT INTO ai_usage_account_days (registration_id, tool, usage_date, account_ref, email, responses, total_tokens)
       VALUES
         ($1, 'CODEX', '2026-03-10'::date, $2, $3, 10, 500),
         ($1, 'CODEX', '2026-03-10'::date, $4, $5, 5, 250)`,
      [lanRegId, '0'.repeat(63) + '1', lanEmail, '0'.repeat(63) + '2', minhEmail],
    );
    const keyId = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO license_keys (id, organization_id, subscription_id, cost_borne, fingerprint, masked, ciphertext, cipher_key_id, imported_by_app_user_id)
       VALUES ($1, $2, $3, true, $4, 'VISIO-****-9999', $5, 'k1', $6)`,
      [keyId, h.seed.organizationId, visioSub, randomBytes(32).toString('hex'), randomBytes(40), h.it1.appUserId],
    );
    await h.ctx.sql.query(
      `INSERT INTO device_activations (id, organization_id, device_id, plan_id, license_key_id, origin, activated_on, activated_at, activated_by_app_user_id)
       VALUES
         ($1, $2, $3, $4, NULL, 'OPERATION', '2026-02-01', now(), $6),
         ($5, $2, $3, $7, $8, 'OPERATION', '2026-02-02', now(), $6),
         ($9, $2, $10, $4, NULL, 'OPERATION', '2025-12-10', now(), $6)`,
      [
        randomUUID(),
        h.seed.organizationId,
        deviceId,
        officePlanId,
        randomUUID(),
        h.it1.appUserId,
        visioPlanId,
        keyId,
        randomUUID(),
        returnedDeviceId,
      ],
    );

    // Seed two requests: (1) Lan requested and manager rejected with a secret note; (2) Minh requested for Lan.
    const reqLanId = randomUUID();
    const reqMinhId = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO access_requests (id, organization_id, type, branch, state, plan_id, requester_employee_id, department_id, business_reason, policy, submitted_at, created_by_app_user_id)
       VALUES
         ($1, $2, 'GRANT', 'INTERNAL_FREE', 'REJECTED', $3, $4, $5, 'Lan own reason', '{"steps":["NEED"]}'::jsonb, '2026-03-01T10:00:00Z', $8),
         ($6, $2, 'GRANT', 'INTERNAL_FREE', 'PENDING', $3, $7, $5, 'Minh private reason', '{"steps":["NEED"]}'::jsonb, '2026-03-02T10:00:00Z', $9)`,
      [
        reqLanId,
        h.seed.organizationId,
        officePlanId,
        lan.employeeId,
        dept.department.id,
        reqMinhId,
        minh.employeeId,
        lan.account.appUserId,
        minh.account.appUserId,
      ],
    );
    await h.ctx.sql.query(
      `INSERT INTO access_request_beneficiaries (request_id, employee_id, position)
       VALUES ($1, $2, 1), ($3, $2, 1)`,
      [reqLanId, lan.employeeId, reqMinhId],
    );
    const stepId = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO access_request_steps (id, request_id, kind, sequence, state, assignee_employee_id, routing_row, sla_working_days, assigned_at, decided_at)
       VALUES ($1, $2, 'NEED', 1, 'REJECTED', $3, 1, 3, now(), now())`,
      [stepId, reqLanId, dept.head.employeeId],
    );
    await h.ctx.sql.query(
      `INSERT INTO approval_records (id, organization_id, request_id, step_id, decision, decided_by_employee_id, decider_role, department_id, reason, decided_at)
       VALUES ($1, $2, $3, $4, 'REJECTED', $5, 'MANAGER', $6, 'SECRET MANAGER REJECTION NOTE', now())`,
      [randomUUID(), h.seed.organizationId, reqLanId, stepId, dept.head.employeeId, dept.department.id],
    );

    // Seed a GROUP_GRANT request requested by Minh (no own line) where overall state is PENDING while Lan's own line is NEED_REJECTED.
    const { rows: ccRows } = await h.ctx.sql.query<{ id: string }>(
      `SELECT id FROM cost_centers WHERE department_id = $1 AND status = 'ACTIVE'`,
      [dept.department.id],
    );
    const reqGroupId = randomUUID();
    const groupStepId = randomUUID();
    await h.ctx.sql.query('BEGIN');
    try {
      await h.ctx.sql.query(
        `INSERT INTO access_requests (
           id, organization_id, type, branch, state, plan_id, requester_employee_id, department_id, cost_center_id,
           business_reason, policy, pricing_status, price_missing_reason, budget_year, submitted_at, created_by_app_user_id
         )
         VALUES ($1, $2, 'GROUP_GRANT', 'PAID_IN_CATALOG', 'PENDING', $3, $4, $5, $6, 'Group private reason', '{"steps":["NEED"]}'::jsonb, 'MISSING', 'NO_PRICED_SUBSCRIPTION', 2026, '2026-03-03T10:00:00Z', $7)`,
        [
          reqGroupId,
          h.seed.organizationId,
          aiPlanId,
          minh.employeeId,
          dept.department.id,
          ccRows[0].id,
          minh.account.appUserId,
        ],
      );
      await h.ctx.sql.query(
        `INSERT INTO access_request_beneficiaries (request_id, employee_id, position) VALUES ($1, $2, 1)`,
        [reqGroupId, lan.employeeId],
      );
      await h.ctx.sql.query(
        `INSERT INTO access_request_steps (id, request_id, kind, sequence, state, assignee_employee_id, routing_row, sla_working_days, assigned_at)
         VALUES ($1, $2, 'NEED', 1, 'PENDING', $3, 1, 3, now())`,
        [groupStepId, reqGroupId, dept.head.employeeId],
      );
      await h.ctx.sql.query(
        `INSERT INTO access_request_lines (request_id, employee_id, state, need_step_id)
         VALUES ($1, $2, 'AWAITING_NEED', $3)`,
        [reqGroupId, lan.employeeId, groupStepId],
      );
      await h.ctx.sql.query(
        `UPDATE access_request_lines
            SET state = 'NEED_REJECTED', ended_at = now(), ended_by_employee_id = $3, end_reason = 'SECRET GROUP REJECTION REASON'
          WHERE request_id = $1 AND employee_id = $2`,
        [reqGroupId, lan.employeeId, dept.head.employeeId],
      );
      await h.ctx.sql.query('COMMIT');
    } catch (error) {
      await h.ctx.sql.query('ROLLBACK');
      throw error;
    }

    const lanRes = await request(h.server()).get('/api/v1/me/personal-data').set(h.as(lan.account)).expect(200);
    const lanJson = JSON.parse(lanRes.text) as PersonalDataPayload;
    expect(lanRes.text).not.toContain('SECRET MANAGER REJECTION NOTE');
    expect(lanRes.text).not.toContain('SECRET GROUP REJECTION REASON');
    expect(lanRes.text).not.toContain('Minh private reason');
    expect(lanRes.text).not.toContain('Group private reason');
    expect(lanRes.text).not.toContain('NV-MINH-J1');
    expect(lanRes.text).not.toContain(minh.employeeId);
    expect(lanRes.text).not.toContain(minhEmail);
    expect(lanRes.text).not.toContain('VISIO-****-9999');
    expect(lanJson.profile.workPhone).toBe('0901234567');
    expect(lanJson.profile.avatar).toEqual({
      contentType: 'image/png',
      base64: PNG.toString('base64'),
    });
    expect(lanJson.profile.avatarUnavailable).toBe(false);
    expect(Object.keys(lanJson).sort()).toEqual([
      'departments',
      'deviceRights',
      'devices',
      'profile',
      'requests',
      'rights',
      'usageDays',
    ]);
    expect(Object.keys(lanJson.profile).sort()).toEqual([
      'avatar',
      'avatarUnavailable',
      'contractEndDate',
      'employeeCode',
      'employmentType',
      'fullName',
      'hireDate',
      'jobTitle',
      'workEmail',
      'workPhone',
    ]);
    expect(lanJson.departments.length).toBeGreaterThan(0);
    for (const item of lanJson.departments) {
      expect(Object.keys(item).sort()).toEqual(['departmentName', 'validFrom', 'validTo']);
    }
    expect(lanJson.rights).toHaveLength(1);
    for (const item of lanJson.rights) {
      expect(Object.keys(item).sort()).toEqual(['applicationName', 'planName', 'status', 'validFrom', 'validUntil']);
    }
    expect(lanJson.requests).toHaveLength(3);
    for (const item of lanJson.requests) {
      expect(Object.keys(item).sort()).toEqual([
        'applicationName',
        'businessReason',
        'id',
        'myRole',
        'planName',
        'state',
        'submittedAt',
        'type',
      ]);
    }
    expect(lanJson.deviceRights).toHaveLength(2);
    for (const item of lanJson.deviceRights) {
      expect(Object.keys(item).sort()).toEqual([
        'activatedOn',
        'applicationName',
        'bindingKind',
        'deviceHostname',
        'planName',
      ]);
    }
    expect(lanJson.devices).toHaveLength(2);
    for (const item of lanJson.devices) {
      expect(Object.keys(item).sort()).toEqual(['hostname', 'os', 'validFrom', 'validUntil']);
    }
    expect(lanJson.usageDays).toHaveLength(1);
    expect(Object.keys(lanJson.usageDays[0]).sort()).toEqual([
      'accounts',
      'date',
      'responses',
      'tool',
      'totalTokens',
    ]);
    expect(lanJson.usageDays[0].accounts).toHaveLength(2);
    for (const account of lanJson.usageDays[0].accounts) {
      expect(Object.keys(account).sort()).toEqual(['email', 'group', 'responses', 'totalTokens']);
    }
    expect(lanJson.usageDays[0].accounts.find((a) => a.group === 'OWN')).toEqual({
      group: 'OWN',
      email: lanEmail,
      responses: 10,
      totalTokens: 500,
    });
    expect(lanJson.usageDays[0].accounts.find((a) => a.group === 'COLLEAGUE')).toEqual({
      group: 'COLLEAGUE',
      email: null,
      responses: 5,
      totalTokens: 250,
    });
    expect(lanJson.requests.find((r) => r.id === reqLanId)?.businessReason).toBe('Lan own reason');
    expect(lanJson.requests.find((r) => r.id === reqMinhId)?.businessReason).toBeNull();
    expect(lanJson.requests.find((r) => r.id === reqGroupId)).toMatchObject({
      type: 'GROUP_GRANT',
      state: 'NEED_REJECTED',
      myRole: 'BENEFICIARY',
      businessReason: null,
    });

    // Minh has no avatar, no work phone, no devices, and requester without own GROUP_GRANT line keeps Request state.
    const minhRes = await request(h.server()).get('/api/v1/me/personal-data').set(h.as(minh.account)).expect(200);
    const minhJson = JSON.parse(minhRes.text) as PersonalDataPayload;
    expect(minhJson.profile.avatar).toBeNull();
    expect(minhJson.profile.avatarUnavailable).toBe(false);
    expect(minhJson.profile.workPhone).toBeNull();
    expect(minhJson.deviceRights).toEqual([]);
    expect(minhJson.requests.find((r) => r.id === reqGroupId)).toMatchObject({
      type: 'GROUP_GRANT',
      state: 'PENDING',
      myRole: 'REQUESTER',
      businessReason: 'Group private reason',
    });

    // Storage outage keeps file and sets avatarUnavailable = true.
    h.storage.unavailable.add('readObject');
    try {
      const outageRes = await request(h.server()).get('/api/v1/me/personal-data').set(h.as(lan.account)).expect(200);
      const outageJson = JSON.parse(outageRes.text) as PersonalDataPayload;
      expect(outageJson.profile.avatar).toBeNull();
      expect(outageJson.profile.avatarUnavailable).toBe(true);
    } finally {
      h.storage.unavailable.delete('readObject');
    }
  });
});
