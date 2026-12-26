import { randomUUID } from 'node:crypto';
import { accountGroupOf } from '../../../src/modules/usage/account-usage/account-group.policy';
import { AccountOwnershipService } from '../../../src/modules/usage/account-usage/account-ownership.service';
import { RevocationHarness } from '../../support/revocation-harness';

describe('AccountOwnershipService.factsOf & emailsOf (B7, real PostgreSQL)', () => {
  const h = new RevocationHarness();
  let seq = 0;
  const nextCode = (prefix: string) => `${prefix}-${(seq += 1)}`;
  const SPAN = { from: '2026-12-01', to: '2026-12-31' };
  const DAY = '2026-12-18';

  beforeAll(async () => {
    await h.start();
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  const svc = () => h.ctx.app.get(AccountOwnershipService);

  const appOfSubscription = async (subscriptionId: string): Promise<{ applicationId: string; planId: string }> => {
    const planId = await h.planOf(subscriptionId);
    const { rows } = await h.ctx.sql.query<{ application_id: string }>(
      `SELECT application_id FROM plans WHERE id = $1`,
      [planId],
    );
    return { applicationId: rows[0].application_id, planId };
  };

  const setWorkEmail = async (employeeId: string, rawEmail: string, normalizedEmail: string) => {
    await h.ctx.sql.query(`UPDATE employees SET work_email = $1, normalized_work_email = $2 WHERE id = $3`, [
      rawEmail,
      normalizedEmail,
      employeeId,
    ]);
  };

  const insertMapping = async (input: {
    applicationId: string;
    email: string;
    employeeId: string;
    method?: 'EXACT_EMAIL' | 'MANUAL';
    endedAt?: Date | null;
  }): Promise<string> => {
    const id = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO usage_identity_mappings (
         id, organization_id, application_id, identifier_type, normalized_identifier,
         raw_identifier, employee_id, method, confidence, confirmed_by_app_user_id, ended_at
       ) VALUES ($1, $2, $3, 'EMAIL', $4, $4, $5, $6::"UsageMatchMethod", 'HIGH', $7, $8)`,
      [
        id,
        h.seed.organizationId,
        input.applicationId,
        input.email,
        input.employeeId,
        input.method ?? 'MANUAL',
        h.it1.appUserId,
        input.endedAt ?? null,
      ],
    );
    return id;
  };

  const insertSeat = async (input: {
    subscriptionId: string;
    planId: string;
    employeeId: string;
    identifier: string;
    validFrom: string;
    validUntil?: string | null;
    grantedOn?: string | null;
  }): Promise<string> => {
    const id = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO license_assignments (
         id, organization_id, kind, source, plan_id, subscription_id, employee_id,
         account_identifier, normalized_account_identifier, valid_from, valid_from_basis,
         valid_until, granted_on, is_machine_account, created_by_app_user_id
       ) VALUES ($1, $2, 'PERSONAL', 'REQUEST', $3, $4, $5, $6, $6, $7::date, 'ACTUAL', $8::date, $9::date, false, $10)`,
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
        h.it1.appUserId,
      ],
    );
    return id;
  };

  it('VD-5g: active mapping credits colleague only for that application; ended mapping falls to OTHER (MUT-14)', async () => {
    const subA = await h.subscription(10, 'K2');
    const subB = await h.subscription(10, 'K2');
    const { applicationId: appA } = await appOfSubscription(subA);
    const { applicationId: appB } = await appOfSubscription(subB);
    const lan = await h.person(nextCode('VD5G-L'));
    const minh = await h.person(nextCode('VD5G-M'));
    const partnerEmail = 'minh.old.vd5g@doitac.vn';

    const mapId = await insertMapping({ applicationId: appA, email: partnerEmail, employeeId: minh });

    const before = await svc().factsOf(
      [
        { applicationId: appA, email: partnerEmail },
        { applicationId: appB, email: partnerEmail },
      ],
      SPAN,
    );
    expect(
      accountGroupOf({
        email: partnerEmail,
        date: DAY,
        holderEmployeeId: lan,
        facts: before.get(`${appA}|${partnerEmail}`)!,
      }),
    ).toEqual({ group: 'COLLEAGUE', creditedEmployeeIds: [minh] });
    expect(
      accountGroupOf({
        email: partnerEmail,
        date: DAY,
        holderEmployeeId: lan,
        facts: before.get(`${appB}|${partnerEmail}`)!,
      }),
    ).toEqual({ group: 'OTHER', creditedEmployeeIds: [] });

    await h.ctx.sql.query(
      `UPDATE usage_identity_mappings SET ended_at = NOW(), ended_by_app_user_id = $2, end_reason = 'ended by IT' WHERE id = $1`,
      [mapId, h.it1.appUserId],
    );
    const after = await svc().factsOf([{ applicationId: appA, email: partnerEmail }], SPAN);
    expect(
      accountGroupOf({
        email: partnerEmail,
        date: DAY,
        holderEmployeeId: lan,
        facts: after.get(`${appA}|${partnerEmail}`)!,
      }),
    ).toEqual({ group: 'OTHER', creditedEmployeeIds: [] });
  });

  it('VD-5h: work email with +tag in profile matches normalized DB work email in both factsOf and emailsOf (MUT-14)', async () => {
    const sub = await h.subscription(10, 'K2');
    const { applicationId, planId } = await appOfSubscription(sub);
    const lan = await h.person(nextCode('VD5H-L'));
    const minh = await h.person(nextCode('VD5H-M'));
    await setWorkEmail(minh, 'minh.vd5h+work@congty.vn', 'minh.vd5h@congty.vn');
    await insertSeat({
      subscriptionId: sub,
      planId,
      employeeId: minh,
      identifier: 'minh.ai.vd5h@congty.vn',
      validFrom: '2026-08-01',
    });

    const facts = await svc().factsOf([{ applicationId, email: 'minh.vd5h@congty.vn' }], SPAN);
    expect(
      accountGroupOf({
        email: 'minh.vd5h@congty.vn',
        date: DAY,
        holderEmployeeId: lan,
        facts: facts.get(`${applicationId}|minh.vd5h@congty.vn`)!,
      }),
    ).toEqual({ group: 'COLLEAGUE', creditedEmployeeIds: [minh] });

    const emails = await svc().emailsOf([minh], applicationId, SPAN);
    expect(emails.get(minh)).toEqual(expect.arrayContaining(['minh.ai.vd5h@congty.vn', 'minh.vd5h@congty.vn']));
  });

  it('VD-5i: an employee using Gmail as work email never turns gmail.com into a company domain (MUT-14)', async () => {
    const sub = await h.subscription(10, 'K2');
    const { applicationId } = await appOfSubscription(sub);
    const lan = await h.person(nextCode('VD5I-L'));
    const an = await h.person(nextCode('VD5I-A'));
    await setWorkEmail(an, 'an.vd5i@gmail.com', 'an.vd5i@gmail.com');

    const facts = await svc().factsOf([{ applicationId, email: 'x.vd5i@gmail.com' }], SPAN);
    expect(
      accountGroupOf({
        email: 'x.vd5i@gmail.com',
        date: DAY,
        holderEmployeeId: lan,
        facts: facts.get(`${applicationId}|x.vd5i@gmail.com`)!,
      }),
    ).toEqual({ group: 'OTHER', creditedEmployeeIds: [] });
  });

  it('VD-5j: ending an auto-matched work-email mapping stops row 6 re-matching and falls back to company domain UNKNOWN (MUT-14)', async () => {
    const sub = await h.subscription(10, 'K2');
    const { applicationId } = await appOfSubscription(sub);
    const lan = await h.person(nextCode('VD5J-L'));
    const minh = await h.person(nextCode('VD5J-M'));
    const lanWork = 'lan.vd5j@congty.vn';
    await setWorkEmail(lan, lanWork, lanWork);

    const mapId = await insertMapping({ applicationId, email: lanWork, employeeId: lan, method: 'EXACT_EMAIL' });
    const before = await svc().factsOf([{ applicationId, email: lanWork }], SPAN);
    expect(
      accountGroupOf({
        email: lanWork,
        date: DAY,
        holderEmployeeId: minh,
        facts: before.get(`${applicationId}|${lanWork}`)!,
      }),
    ).toEqual({ group: 'COLLEAGUE', creditedEmployeeIds: [lan] });

    await h.ctx.sql.query(
      `UPDATE usage_identity_mappings SET ended_at = NOW(), ended_by_app_user_id = $2, end_reason = 'ended by IT' WHERE id = $1`,
      [mapId, h.it1.appUserId],
    );
    const after = await svc().factsOf([{ applicationId, email: lanWork }], SPAN);
    expect(
      accountGroupOf({
        email: lanWork,
        date: DAY,
        holderEmployeeId: minh,
        facts: after.get(`${applicationId}|${lanWork}`)!,
      }),
    ).toEqual({ group: 'UNKNOWN', creditedEmployeeIds: [minh] });
  });

  it('VD-5l: active right takes precedence over active mapping to someone else', async () => {
    const sub = await h.subscription(10, 'K2');
    const { applicationId, planId } = await appOfSubscription(sub);
    const lan = await h.person(nextCode('VD5L-L'));
    const minh = await h.person(nextCode('VD5L-M'));
    const email = 'lan.ai.vd5l@congty.vn';
    await insertSeat({ subscriptionId: sub, planId, employeeId: lan, identifier: email, validFrom: '2026-08-01' });
    await insertMapping({ applicationId, email, employeeId: minh });

    const facts = await svc().factsOf([{ applicationId, email }], SPAN);
    expect(
      accountGroupOf({
        email,
        date: DAY,
        holderEmployeeId: lan,
        facts: facts.get(`${applicationId}|${email}`)!,
      }),
    ).toEqual({ group: 'OWN', creditedEmployeeIds: [lan] });
  });

  it('VD-6f: new right with provisioning still open (grantedOn null) already credits Minh from validFrom (MUT-4)', async () => {
    const sub = await h.subscription(10, 'K2');
    const { applicationId, planId } = await appOfSubscription(sub);
    const lan = await h.person(nextCode('VD6F-L'));
    const minh = await h.person(nextCode('VD6F-M'));
    const email = 'chung.vd6f@congty.vn';
    await insertSeat({
      subscriptionId: sub,
      planId,
      employeeId: minh,
      identifier: email,
      validFrom: '2026-12-10',
      grantedOn: null,
    });

    const facts = await svc().factsOf([{ applicationId, email }], SPAN);
    expect(
      accountGroupOf({
        email,
        date: '2026-12-11',
        holderEmployeeId: lan,
        facts: facts.get(`${applicationId}|${email}`)!,
      }),
    ).toEqual({ group: 'COLLEAGUE', creditedEmployeeIds: [minh] });
  });

  it('B7 domain removal: changing the last work email on a domain turns old domain emails from UNKNOWN into OTHER', async () => {
    const sub = await h.subscription(10, 'K2');
    const { applicationId } = await appOfSubscription(sub);
    const lan = await h.person(nextCode('VD-DOM-L'));
    const sole = await h.person(nextCode('VD-DOM-S'));
    await setWorkEmail(sole, 'sole@legacy-unit.example', 'sole@legacy-unit.example');

    const probe = 'ghost@legacy-unit.example';
    const before = await svc().factsOf([{ applicationId, email: probe }], SPAN);
    expect(
      accountGroupOf({
        email: probe,
        date: DAY,
        holderEmployeeId: lan,
        facts: before.get(`${applicationId}|${probe}`)!,
      }),
    ).toEqual({ group: 'UNKNOWN', creditedEmployeeIds: [lan] });

    await setWorkEmail(sole, 'sole@new-unit.example', 'sole@new-unit.example');
    const after = await svc().factsOf([{ applicationId, email: probe }], SPAN);
    expect(
      accountGroupOf({
        email: probe,
        date: DAY,
        holderEmployeeId: lan,
        facts: after.get(`${applicationId}|${probe}`)!,
      }),
    ).toEqual({ group: 'OTHER', creditedEmployeeIds: [] });
  });
});
