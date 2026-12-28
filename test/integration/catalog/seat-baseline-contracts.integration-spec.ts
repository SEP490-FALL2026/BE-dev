import request from 'supertest';
import { CatalogApi } from '../../../src/modules/catalog/public/catalog.api';
import { OrganizationApi } from '../../../src/modules/organization/public/organization.api';
import { OrganizationReadApi } from '../../../src/modules/organization/public/organization-read.api';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { ApiAccount, adminToken, createActivatedAccount } from '../../support/api-accounts';
import { subscriptionFixtureBody, ensureVendorAdmins } from '../../support/builders/catalog.builder';
import {
  HttpTestApp,
  SeededInstallation,
  createHttpTestApp,
  insertEmployeeFixture,
  seedInstallation,
} from '../../support/http-test-app';
import { intakeBodyOf } from '../../support/application-body';
import { pricingOfBody, writeLegacyPricing } from '../../support/legacy-pricing';

const NO = { personToPersonMessaging: false, callsOrMeetings: false, mailbox: false };

describe('what licensing reads of catalog and organization (integration, real PostgreSQL)', () => {
  let ctx: HttpTestApp;
  let seed: SeededInstallation;
  let it1: ApiAccount;
  let catalog: CatalogApi;
  let organization: OrganizationApi;
  let organizationReads: OrganizationReadApi;
  let runner: TransactionRunner;
  let counter = 0;
  const server = () => ctx.app.getHttpServer();
  const as = (account: ApiAccount) => ({ Authorization: `Bearer ${account.accessToken}` });
  const unique = (prefix: string): string => `${prefix} ${(counter += 1)}`;
  const dataOf = <T>(response: request.Response): T => (response.body as { data: T }).data;

  beforeAll(async () => {
    ctx = await createHttpTestApp();
    seed = await seedInstallation(ctx.app);
    const admin = await adminToken(ctx, seed);
    it1 = await createActivatedAccount(ctx, seed, { code: 'E-IT1', email: 'it1@acme.vn', role: 'IT_ADMIN', admin });
    await insertEmployeeFixture(ctx.app, seed, { code: 'E-OWN', email: 'owner@acme.vn' });
    catalog = ctx.app.get(CatalogApi, { strict: false });
    organization = ctx.app.get(OrganizationApi, { strict: false });
    organizationReads = ctx.app.get(OrganizationReadApi, { strict: false });
    runner = ctx.app.get(TransactionRunner, { strict: false });
  }, 120000);

  afterAll(async () => {
    await ctx?.close();
  });

  const application = async (kind: 'SAAS' | 'LICENSED' | 'INTERNAL') =>
    dataOf<{ id: string; name: string }>(
      await request(server())
        .post('/api/v1/applications')
        .set(as(it1))
        .send(
          intakeBodyOf({
            name: unique('App'),
            kind,
            ...(kind === 'INTERNAL' ? {} : { vendorName: unique('Vendor') }),
            dataSensitivity: 'LOW',
            communication: NO,
          }),
        )
        .expect(201),
    );
  const plan = async (applicationId: string, type: string, pricing?: string) => {
    const created = dataOf<{ id: string; name: string }>(
      await request(server())
        .post('/api/v1/plans')
        .set(as(it1))
        .send({
          applicationId,
          name: unique('Plan'),
          provisioningType: type,
          ...(type === 'K2' ? { tier: 'Team' } : {}),
          ...(type === 'K5' ? {} : { ...pricingOfBody(type, pricing ?? 'PER_SEAT'), controlLevel: 'FULL' }),
        })
        .expect(201),
    );
    await writeLegacyPricing(ctx.sql, created.id, type, pricing ?? 'PER_SEAT');
    // A plan that needs admins at the vendor gets the two-person profile an active subscription asks for (X-IT.5).
    await ensureVendorAdmins(ctx, created.id, it1.employeeId);

    return created;
  };
  const subscription = async (planId: string, extra: object = {}) =>
    dataOf<{ id: string }>(
      await request(server())
        .post('/api/v1/subscriptions')
        .set(as(it1))
        .send(
          subscriptionFixtureBody({
            planId,
            kind: 'TERM',
            // A subscription that becomes active names the months it commits to and the IT Admin who answers for it.
            commitmentTermMonths: 1,
            ...extra,
          }),
        )
        .expect(201),
    ).id;

  describe('CatalogApi, the facade of catalog', () => {
    it('names the plan, the application and the seats bought of a subscription', async () => {
      const app = await application('SAAS');
      const p = await plan(app.id, 'K2', 'PER_SEAT');
      const id = await subscription(p.id, { purchasedQuantity: 100 });

      expect(await catalog.findSeatTarget({ subscriptionId: id })).toEqual({
        kind: 'SUBSCRIPTION',
        allowsMidTermReduction: false,
        subscriptionId: id,
        planId: p.id,
        planName: p.name,
        applicationId: app.id,
        applicationName: app.name,
        applicationKind: 'SAAS',
        provisioningType: 'K2',
        // The target also names what a grant reads of the plan and of the line (QĐ-115d/e/g/q): no binding, no reference price or
        // commitment on this plan, the IT Admin who declared the subscription answers for it, and a draft has no line serving.
        keyBinding: null,
        monthlyUnitPriceMinor: null,
        referenceCommitmentMonths: null,
        responsibleItAdminEmployeeId: it1.employeeId,
        seatCounting: 'FIXED',
        subscriptionLineId: null,
        applicationStatus: 'APPROVED',
        status: 'DRAFT',
        missing: ['START_DATE', 'BILLING_CYCLE', 'UNIT_PRICE'],
        purchasedQuantity: 100,
      });
    });

    it('says a subscription with all its data is active and lacks nothing, and a draft what it lacks (US-04-03 AC-6)', async () => {
      const app = await application('SAAS');
      const p = await plan(app.id, 'K2', 'PER_SEAT');
      const complete = await subscription(p.id, {
        purchasedQuantity: 10,
        startDate: '2026-01-05',
        billingCycle: 'MONTHLY',
        unitPrice: { amount: '1000000', currency: 'VND' },
      });
      const noPrice = await subscription((await plan(app.id, 'K2', 'PER_SEAT')).id, {
        purchasedQuantity: 10,
        startDate: '2026-01-05',
        billingCycle: 'MONTHLY',
      });

      expect(await catalog.findSeatTarget({ subscriptionId: complete })).toMatchObject({
        status: 'ACTIVE',
        missing: [],
      });
      expect(await catalog.findSeatTarget({ subscriptionId: noPrice })).toMatchObject({
        status: 'DRAFT',
        missing: ['UNIT_PRICE'],
      });
    });

    it('says the seats bought are not known while the subscription has no quantity', async () => {
      const app = await application('SAAS');
      const p = await plan(app.id, 'K2', 'PER_SEAT');
      const id = await subscription(p.id, { purchasedQuantity: 1 });
      // Earlier versions could store a seat-priced draft without a quantity.
      await ctx.sql.query('UPDATE subscriptions SET purchased_quantity = NULL WHERE id = $1', [id]);

      expect(await catalog.findSeatTarget({ subscriptionId: id })).toMatchObject({
        provisioningType: 'K2',
        purchasedQuantity: null,
      });
    });

    it('names an internal plan, which has no subscription and no seats bought', async () => {
      const app = await application('INTERNAL');
      const p = await plan(app.id, 'K5');

      expect(await catalog.findSeatTarget({ planId: p.id })).toEqual({
        kind: 'PLAN',
        allowsMidTermReduction: false,
        subscriptionId: null,
        planId: p.id,
        planName: p.name,
        applicationId: app.id,
        applicationName: app.name,
        applicationKind: 'INTERNAL',
        provisioningType: 'K5',
        keyBinding: null,
        monthlyUnitPriceMinor: null,
        referenceCommitmentMonths: null,
        subscriptionLineId: null,
        applicationStatus: 'APPROVED',
        status: null,
        missing: [],
        purchasedQuantity: null,
      });
    });

    it('answers null for a subscription or a plan that does not exist', async () => {
      const ghost = '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d11';

      expect(await catalog.findSeatTarget({ subscriptionId: ghost })).toBeNull();
      expect(await catalog.findSeatTarget({ planId: ghost })).toBeNull();
    });

    it('locks the subscription FOR UPDATE until the transaction ends, so a change of the subscription waits', async () => {
      const app = await application('SAAS');
      const p = await plan(app.id, 'K2', 'PER_SEAT');
      const id = await subscription(p.id, { purchasedQuantity: 10 });
      let release!: () => void;
      const held = new Promise<void>((resolve) => {
        release = resolve;
      });
      let locked!: () => void;
      const isLocked = new Promise<void>((resolve) => {
        locked = resolve;
      });
      const holder = runner.run(async (tx) => {
        expect(await catalog.lockSeatTarget(tx, { subscriptionId: id })).toMatchObject({ purchasedQuantity: 10 });
        locked();
        await held;
      });
      await isLocked;

      // The version of a read is sent, as a client does; the read takes no lock, so it is made while the holder has the row. The seats are
      // no longer written by this route (QĐ-115f: 409 SEAT_COUNT_VIA_LEDGER), so another change of the same row stands for the writer that waits.
      const seen = dataOf<{ updatedAt: string }>(
        await request(server()).get(`/api/v1/subscriptions/${id}`).set(as(it1)).expect(200),
      ).updatedAt;
      let patched = false;
      const patch = request(server())
        .patch(`/api/v1/subscriptions/${id}`)
        .set(as(it1))
        .send({ vendorMinimumSeats: 5, expectedUpdatedAt: seen })
        .then((response) => {
          patched = true;

          return response;
        });
      await new Promise((resolve) => setTimeout(resolve, 400));
      expect(patched).toBe(false);
      release();
      await holder;
      expect((await patch).status).toBe(200);
    });

    it('locks an internal plan FOR SHARE and answers null for one that does not exist', async () => {
      const app = await application('INTERNAL');
      const p = await plan(app.id, 'K5');

      await runner.run(async (tx) => {
        expect(await catalog.lockSeatTarget(tx, { planId: p.id })).toMatchObject({ kind: 'PLAN', planId: p.id });
        expect(await catalog.lockSeatTarget(tx, { planId: '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d11' })).toBeNull();
      });
    });
  });

  describe('OrganizationApi, what the baseline reads of people, Cost Centers and domains', () => {
    it('finds employees by code with their employment type and status, and leaves out the unknown codes', async () => {
      const found = await organizationReads.getEmployeesByCodes(['E-IT1', 'E-OWN', 'E-NOBODY']);

      expect(found.map((employee) => employee.employeeCode).sort()).toEqual(['E-IT1', 'E-OWN']);
      expect(found[0]).toEqual(expect.objectContaining({ employmentType: 'STAFF', status: 'ACTIVE' }));
      expect(await organizationReads.getEmployeesByCodes([])).toEqual([]);
    });

    it('finds Cost Centers by code with their kind and status', async () => {
      const code = `CC-LOOKUP-${(counter += 1)}`;
      const bareDepartmentId = async (): Promise<string> =>
        (
          await runner.run((tx) =>
            organization.createDepartment(tx, {
              organizationId: seed.organizationId,
              code: `P-LOOKUP-${counter}`,
              name: 'Lookup',
            }),
          )
        ).id;
      await request(server())
        .post('/api/v1/cost-centers')
        .set(
          as(
            await createActivatedAccount(ctx, seed, {
              code: 'E-FIN',
              email: 'fin@acme.vn',
              role: 'FINANCE',
              admin: await adminToken(ctx, seed),
            }),
          ),
        )
        // A Cost Center is created for a department that exists (`QĐ-87d(1)`).
        .send({ code, name: 'Corporate', kind: 'UNIT', departmentId: await bareDepartmentId() })
        .expect(201);

      const found = await organizationReads.getCostCentersByCodes([code, 'CC-MISSING']);

      expect(found).toEqual([expect.objectContaining({ code, kind: 'UNIT', status: 'ACTIVE' })]);
      expect(await organizationReads.getCostCentersByCodes([])).toEqual([]);
    });

    it('reads the company email domains from the work emails of its people, lower case, without repeats', async () => {
      const domains = await organizationReads.getCompanyEmailDomains();

      expect(domains).toContain('acme.vn');
      expect(new Set(domains).size).toBe(domains.length);
      expect(domains.every((domain) => domain === domain.toLowerCase() && !domain.includes('@'))).toBe(true);
    });
  });
});
