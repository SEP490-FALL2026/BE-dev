import { randomUUID } from 'node:crypto';
import { LicensingUsageApi } from '../../../src/modules/licensing/public/licensing-usage.api';
import type { AccountOwner } from '../../../src/modules/licensing/public/licensing-usage.types';
import { PgRelay } from '../../support/pg-relay';
import { QueryCounter, dataStatements } from '../../support/query-count';
import { RevocationHarness } from '../../support/revocation-harness';

describe('LicensingUsageApi.listAccountOwners (B6, real PostgreSQL)', () => {
  const h = new RevocationHarness();
  let relay: PgRelay;
  let counter: QueryCounter;
  let seq = 0;
  const nextCode = (prefix: string) => `${prefix}-${(seq += 1)}`;

  beforeAll(async () => {
    await h.start({
      appDatabaseUrl: async (directUrl) => {
        const url = new URL(directUrl);
        relay = await PgRelay.start(url.hostname, Number(url.port || 5432));
        url.port = String(relay.port);
        return url.toString();
      },
    });
    counter = QueryCounter.on(relay);
  }, 240000);

  afterAll(async () => {
    await h.stop();
    await relay?.stop();
  });

  const api = () => h.ctx.app.get(LicensingUsageApi);

  const appOfSubscription = async (subscriptionId: string): Promise<{ applicationId: string; planId: string }> => {
    const planId = await h.planOf(subscriptionId);
    const { rows } = await h.ctx.sql.query<{ application_id: string }>(
      `SELECT application_id FROM plans WHERE id = $1`,
      [planId],
    );
    const first = rows[0];
    if (!first) throw new Error(`Missing plan ${planId}`);
    return { applicationId: first.application_id, planId };
  };

  const insertSeat = async (input: {
    subscriptionId: string;
    planId: string;
    employeeId: string;
    identifier: string;
    validFrom: string;
    validUntil?: string | null;
    grantedOn?: string | null;
    isMachineAccount?: boolean;
    switchSourceAssignmentId?: string | null;
  }): Promise<string> => {
    const id = randomUUID();
    const machine = input.isMachineAccount ?? false;
    await h.ctx.sql.query(
      `INSERT INTO license_assignments (
         id, organization_id, kind, source, plan_id, subscription_id, employee_id,
         account_identifier, normalized_account_identifier, valid_from, valid_from_basis,
         valid_until, granted_on, is_machine_account, machine_account_note,
         switch_source_assignment_id, created_by_app_user_id
       ) VALUES ($1, $2, 'PERSONAL', 'REQUEST', $3, $4, $5, $6, $6, $7::date, 'ACTUAL', $8::date, $9::date, $10, $11, $12, $13)`,
      [
        id,
        h.seed.organizationId,
        input.planId,
        input.subscriptionId,
        input.employeeId,
        input.identifier,
        input.validFrom,
        input.validUntil ?? null,
        input.grantedOn ?? null,
        machine,
        machine ? 'CI pipeline machine account' : null,
        input.switchSourceAssignmentId ?? null,
        h.it1.appUserId,
      ],
    );
    return id;
  };

  it('VD-6: returns half-open interval [2026-12-10, 2026-12-20) identically by email and by employee, excluding days outside [validFrom, validUntil)', async () => {
    const subId = await h.subscription(10, 'K2');
    const { applicationId, planId } = await appOfSubscription(subId);
    const lan = await h.person(nextCode('VD6'));
    const email = 'lan.vd6@congty.vn';
    await insertSeat({
      subscriptionId: subId,
      planId,
      employeeId: lan,
      identifier: email,
      validFrom: '2026-12-10',
      validUntil: '2026-12-20',
    });

    const expected: AccountOwner[] = [
      {
        applicationId,
        normalizedIdentifier: email,
        employeeId: lan,
        from: '2026-12-10',
        until: '2026-12-20',
        isMachineAccount: false,
      },
    ];

    const byEmail = await api().listAccountOwners({
      applicationIds: [applicationId],
      from: '2026-12-09',
      to: '2026-12-20',
      by: { normalizedIdentifiers: [email] },
    });
    const byEmployee = await api().listAccountOwners({
      applicationIds: [applicationId],
      from: '2026-12-09',
      to: '2026-12-20',
      by: { employeeIds: [lan] },
    });
    expect(byEmail).toEqual(expected);
    expect(byEmployee).toEqual(expected);

    expect(
      await api().listAccountOwners({
        applicationIds: [applicationId],
        from: '2026-12-01',
        to: '2026-12-09',
        by: { normalizedIdentifiers: [email] },
      }),
    ).toEqual([]);
    expect(
      await api().listAccountOwners({
        applicationIds: [applicationId],
        from: '2026-12-20',
        to: '2026-12-25',
        by: { normalizedIdentifiers: [email] },
      }),
    ).toEqual([]);
  });

  it('VD-6b: returns consecutive owner intervals [2026-12-01, 2026-12-15) for Lan and [2026-12-15, null) for Minh identically by email and by employee', async () => {
    const subId = await h.subscription(10, 'K2');
    const { applicationId, planId } = await appOfSubscription(subId);
    const lan = await h.person(nextCode('VD6B-L'));
    const minh = await h.person(nextCode('VD6B-M'));
    const email = 'shared.vd6b@congty.vn';
    await insertSeat({
      subscriptionId: subId,
      planId,
      employeeId: lan,
      identifier: email,
      validFrom: '2026-12-01',
      validUntil: '2026-12-15',
    });
    await insertSeat({
      subscriptionId: subId,
      planId,
      employeeId: minh,
      identifier: email,
      validFrom: '2026-12-15',
      validUntil: null,
    });

    const byEmail = await api().listAccountOwners({
      applicationIds: [applicationId],
      from: '2026-12-14',
      to: '2026-12-15',
      by: { normalizedIdentifiers: [email] },
    });
    const byEmployee = await api().listAccountOwners({
      applicationIds: [applicationId],
      from: '2026-12-14',
      to: '2026-12-15',
      by: { employeeIds: [lan, minh] },
    });

    expect(byEmail).toEqual([
      {
        applicationId,
        normalizedIdentifier: email,
        employeeId: lan,
        from: '2026-12-01',
        until: '2026-12-15',
        isMachineAccount: false,
      },
      {
        applicationId,
        normalizedIdentifier: email,
        employeeId: minh,
        from: '2026-12-15',
        until: null,
        isMachineAccount: false,
      },
    ]);
    expect(byEmployee).toEqual(byEmail);
  });

  it('VD-6c & VD-6f: counts a new non-switch grant from validFrom even while its grant task is still open (grantedOn is null)', async () => {
    const subId = await h.subscription(10, 'K2');
    const { applicationId, planId } = await appOfSubscription(subId);
    const lan = await h.person(nextCode('VD6C'));
    const minh = await h.person(nextCode('VD6F'));
    const lanEmail = 'lan.vd6c@congty.vn';
    const minhEmail = 'chung.vd6f@congty.vn';

    const lanAsg = await insertSeat({
      subscriptionId: subId,
      planId,
      employeeId: lan,
      identifier: lanEmail,
      validFrom: '2026-12-10',
      grantedOn: '2026-12-13',
    });
    const minhAsg = await insertSeat({
      subscriptionId: subId,
      planId,
      employeeId: minh,
      identifier: minhEmail,
      validFrom: '2026-12-10',
      grantedOn: null,
    });
    for (const assignmentId of [lanAsg, minhAsg]) {
      await h.ctx.sql.query(
        `INSERT INTO provisioning_tasks (id, organization_id, assignment_id, kind, channel, request_id, max_attempts, created_by_app_user_id)
         VALUES ($1, $2, $3, 'GRANT', 'MANUAL', $4, 4, $5)`,
        [randomUUID(), h.seed.organizationId, assignmentId, randomUUID(), h.it1.appUserId],
      );
    }

    const byEmail = await api().listAccountOwners({
      applicationIds: [applicationId],
      from: '2026-12-11',
      to: '2026-12-11',
      by: { normalizedIdentifiers: [lanEmail, minhEmail] },
    });
    const byEmployee = await api().listAccountOwners({
      applicationIds: [applicationId],
      from: '2026-12-11',
      to: '2026-12-11',
      by: { employeeIds: [lan, minh] },
    });

    expect(byEmail).toEqual(byEmployee);
    expect(byEmail).toEqual(
      expect.arrayContaining([
        {
          applicationId,
          normalizedIdentifier: lanEmail,
          employeeId: lan,
          from: '2026-12-10',
          until: null,
          isMachineAccount: false,
        },
        {
          applicationId,
          normalizedIdentifier: minhEmail,
          employeeId: minh,
          from: '2026-12-10',
          until: null,
          isMachineAccount: false,
        },
      ]),
    );
  });

  it('VD-6d: skips a pending in-place switch while grantedOn is null, and once completed begins at grantedOn instead of validFrom, identically by email and by employee', async () => {
    const subId = await h.subscription(10, 'K2');
    const { applicationId, planId } = await appOfSubscription(subId);
    const lan = await h.person(nextCode('VD6D'));
    const oldEmail = 'lan1.vd6d@congty.vn';
    const newEmail = 'lan2.vd6d@congty.vn';

    const sourceId = await insertSeat({
      subscriptionId: subId,
      planId,
      employeeId: lan,
      identifier: oldEmail,
      validFrom: '2026-08-01',
    });
    const switchId = await insertSeat({
      subscriptionId: subId,
      planId,
      employeeId: lan,
      identifier: newEmail,
      validFrom: '2026-12-10',
      grantedOn: null,
      switchSourceAssignmentId: sourceId,
    });

    // Pending switch: newEmail has no active owner interval yet
    expect(
      await api().listAccountOwners({
        applicationIds: [applicationId],
        from: '2026-12-10',
        to: '2026-12-15',
        by: { normalizedIdentifiers: [newEmail] },
      }),
    ).toEqual([]);
    expect(
      await api().listAccountOwners({
        applicationIds: [applicationId],
        from: '2026-12-10',
        to: '2026-12-15',
        by: { employeeIds: [lan] },
      }),
    ).toEqual([
      {
        applicationId,
        normalizedIdentifier: oldEmail,
        employeeId: lan,
        from: '2026-08-01',
        until: null,
        isMachineAccount: false,
      },
    ]);

    // Complete switch on 2026-12-13
    await h.ctx.sql.query(`UPDATE license_assignments SET valid_until = '2026-12-13' WHERE id = $1`, [sourceId]);
    await h.ctx.sql.query(`UPDATE license_assignments SET granted_on = '2026-12-13' WHERE id = $1`, [switchId]);

    // On 2026-12-11 alone, newEmail has not started yet
    expect(
      await api().listAccountOwners({
        applicationIds: [applicationId],
        from: '2026-12-11',
        to: '2026-12-12',
        by: { normalizedIdentifiers: [newEmail] },
      }),
    ).toEqual([]);

    const byEmail = await api().listAccountOwners({
      applicationIds: [applicationId],
      from: '2026-12-11',
      to: '2026-12-13',
      by: { normalizedIdentifiers: [newEmail] },
    });
    const byEmployee = await api().listAccountOwners({
      applicationIds: [applicationId],
      from: '2026-12-11',
      to: '2026-12-13',
      by: { employeeIds: [lan] },
    });

    expect(byEmail).toEqual([
      {
        applicationId,
        normalizedIdentifier: newEmail,
        employeeId: lan,
        from: '2026-12-13',
        until: null,
        isMachineAccount: false,
      },
    ]);
    expect(byEmployee.filter((item) => item.normalizedIdentifier === newEmail)).toEqual(byEmail);
  });

  it('VD-5d: preserves isMachineAccount flag, excludes failed or cancelled assignments, and runs zero SQL statements on empty filter lists', async () => {
    const subId = await h.subscription(10, 'K2');
    const { applicationId, planId } = await appOfSubscription(subId);
    const ha = await h.person(nextCode('VD5D-HA'));
    const failedHolder = await h.person(nextCode('FAILED'));
    const cancelledHolder = await h.person(nextCode('CANCELLED'));

    await insertSeat({
      subscriptionId: subId,
      planId,
      employeeId: ha,
      identifier: 'machine.vd5d@congty.vn',
      validFrom: '2026-12-01',
      isMachineAccount: true,
    });
    const failedId = await insertSeat({
      subscriptionId: subId,
      planId,
      employeeId: failedHolder,
      identifier: 'failed.vd5d@congty.vn',
      validFrom: '2026-12-01',
    });
    const cancelledId = await insertSeat({
      subscriptionId: subId,
      planId,
      employeeId: cancelledHolder,
      identifier: 'cancelled.vd5d@congty.vn',
      validFrom: '2026-12-01',
    });
    await h.ctx.sql.query(`UPDATE license_assignments SET failed_at = now(), valid_until = valid_from WHERE id = $1`, [
      failedId,
    ]);
    await h.ctx.sql.query(
      `UPDATE license_assignments SET cancelled_at = now(), valid_until = valid_from WHERE id = $1`,
      [cancelledId],
    );

    const rows = await api().listAccountOwners({
      applicationIds: [applicationId],
      from: '2026-12-01',
      to: '2026-12-20',
      by: {
        normalizedIdentifiers: ['machine.vd5d@congty.vn', 'failed.vd5d@congty.vn', 'cancelled.vd5d@congty.vn'],
      },
    });
    expect(rows).toEqual([
      {
        applicationId,
        normalizedIdentifier: 'machine.vd5d@congty.vn',
        employeeId: ha,
        from: '2026-12-01',
        until: null,
        isMachineAccount: true,
      },
    ]);

    const emptyApps = await counter.run(() =>
      api().listAccountOwners({
        applicationIds: [],
        from: '2026-12-01',
        to: '2026-12-20',
        by: { normalizedIdentifiers: ['machine.vd5d@congty.vn'] },
      }),
    );
    const emptyEmails = await counter.run(() =>
      api().listAccountOwners({
        applicationIds: [applicationId],
        from: '2026-12-01',
        to: '2026-12-20',
        by: { normalizedIdentifiers: [] },
      }),
    );
    const emptyEmployees = await counter.run(() =>
      api().listAccountOwners({
        applicationIds: [applicationId],
        from: '2026-12-01',
        to: '2026-12-20',
        by: { employeeIds: [] },
      }),
    );

    expect(emptyApps.result).toEqual([]);
    expect(emptyEmails.result).toEqual([]);
    expect(emptyEmployees.result).toEqual([]);
    expect(dataStatements(emptyApps.statements)).toHaveLength(0);
    expect(dataStatements(emptyEmails.statements)).toHaveLength(0);
    expect(dataStatements(emptyEmployees.statements)).toHaveLength(0);
  });
});
