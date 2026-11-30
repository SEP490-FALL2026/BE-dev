import request from 'supertest';
import { Client } from 'pg';
import { ApiAccount, adminToken, createActivatedAccount } from '../../support/api-accounts';
import { HttpTestApp, SeededInstallation, createHttpTestApp, seedInstallation } from '../../support/http-test-app';
import { changeRoleTo } from '../../support/builders/account.builder';

const ORG_TIME_ZONE = 'Asia/Ho_Chi_Minh';

function today(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: ORG_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? '';

  return `${pick('year')}-${pick('month')}-${pick('day')}`;
}

function addDays(date: string, days: number): string {
  const moved = new Date(`${date}T00:00:00.000Z`);
  moved.setUTCDate(moved.getUTCDate() + days);

  return moved.toISOString().slice(0, 10);
}

describe('the operating parameters and the non-working dates over HTTP (integration, real PostgreSQL)', () => {
  let ctx: HttpTestApp;
  let seed: SeededInstallation;
  let admin: string;
  let it1: ApiAccount;
  let head: ApiAccount;
  const server = () => ctx.app.getHttpServer();
  const asAdmin = () => ({ Authorization: `Bearer ${admin}` });
  const as = (account: ApiAccount) => ({ Authorization: `Bearer ${account.accessToken}` });

  beforeAll(async () => {
    ctx = await createHttpTestApp();
    seed = await seedInstallation(ctx.app);
    admin = await adminToken(ctx, seed);
    it1 = await createActivatedAccount(ctx, seed, { code: 'E-IT1', email: 'it1@acme.vn', role: 'IT_ADMIN', admin });
    head = await createActivatedAccount(ctx, seed, { code: 'E-HEAD', email: 'head@acme.vn', role: 'EMPLOYEE', admin });
    await changeRoleTo(ctx, admin, head.employeeId, 'MANAGER');
    await request(server())
      .post(`/api/v1/departments/${seed.departmentId}/head-assignments`)
      // The head of a department is named by the Super Admin (QĐ-87).
      .set(asAdmin())
      .send({ employeeId: head.employeeId, effectiveFrom: today() })
      .expect(200);
  }, 120000);

  afterAll(async () => {
    await ctx?.close();
  });

  const errorOf = (response: request.Response) =>
    (response.body as { error: { code: string; details?: Record<string, unknown> } }).error;
  const auditFor = async (resourceId: string) =>
    (
      await ctx.sql.query<{ action: string; before: unknown; after: unknown }>(
        `SELECT action, before, after FROM audit_events WHERE resource_type IN ('OperatingParameter', 'NonWorkingDate')
          AND resource_id = $1 ORDER BY occurred_at, id`,
        [resourceId],
      )
    ).rows;

  describe('the non-working dates (AC-10)', () => {
    const addDate = (date: string, reason = 'Public holiday', headers = asAdmin()) =>
      request(server()).post('/api/v1/non-working-dates').set(headers).send({ date, reason });
    const insertPast = (date: string, reason: string) =>
      ctx.sql.query(
        `INSERT INTO non_working_dates (id, organization_id, date, reason) VALUES (gen_random_uuid(), $1, $2, $3)`,
        [seed.organizationId, date, reason],
      );

    it('adds, renames and removes a day from today on, and records each (AC-10)', async () => {
      const day = addDays(today(), 40);

      const added = await addDate(day, 'National day').expect(201);
      const renamed = await request(server())
        .patch(`/api/v1/non-working-dates/${day}`)
        .set(asAdmin())
        .send({ reason: 'National day (bridge)' })
        .expect(200);
      const listed = await request(server())
        .get(`/api/v1/non-working-dates?from=${day}&to=${day}`)
        .set(asAdmin())
        .expect(200);
      const removed = await request(server()).delete(`/api/v1/non-working-dates/${day}`).set(asAdmin()).expect(200);

      expect((added.body as { data: unknown }).data).toEqual({ date: day, reason: 'National day' });
      expect((renamed.body as { data: unknown }).data).toEqual({ date: day, reason: 'National day (bridge)' });
      expect((listed.body as { data: { items: unknown[] } }).data.items).toEqual([
        { date: day, reason: 'National day (bridge)' },
      ]);
      expect((removed.body as { data: unknown }).data).toEqual({ date: day, reason: 'National day (bridge)' });
      expect((await auditFor(day)).map((event) => event.action)).toEqual([
        'NON_WORKING_DATE.ADDED',
        'NON_WORKING_DATE.RENAMED',
        'NON_WORKING_DATE.REMOVED',
      ]);
      expect((await auditFor(day))[1]).toMatchObject({
        before: { reason: 'National day' },
        after: { reason: 'National day (bridge)' },
      });
    });

    it('lets today itself be added and removed, but nothing before it', async () => {
      await addDate(today(), 'Closed today').expect(201);
      await request(server()).delete(`/api/v1/non-working-dates/${today()}`).set(asAdmin()).expect(200);

      const yesterday = addDays(today(), -1);
      const add = await addDate(yesterday).expect(422);
      expect(errorOf(add)).toMatchObject({ code: 'NON_WORKING_DATE.IN_PAST', details: { date: yesterday } });
      const remove = await request(server())
        .delete(`/api/v1/non-working-dates/${yesterday}`)
        .set(asAdmin())
        .expect(422);
      expect(errorOf(remove).code).toBe('NON_WORKING_DATE.IN_PAST');
    });

    it('never changes a day that has passed: not removed, not renamed, not added beside it', async () => {
      const past = addDays(today(), -30);
      await insertPast(past, 'Past holiday');

      for (const response of [
        await request(server()).delete(`/api/v1/non-working-dates/${past}`).set(asAdmin()).expect(422),
        await request(server())
          .patch(`/api/v1/non-working-dates/${past}`)
          .set(asAdmin())
          .send({ reason: 'Edited' })
          .expect(422),
        await addDate(addDays(past, 13), 'Another past day').expect(422),
      ]) {
        expect(errorOf(response).code).toBe('NON_WORKING_DATE.IN_PAST');
      }
      const rowsNow = await ctx.sql.query(`SELECT reason FROM non_working_dates WHERE date = $1`, [past]);
      expect(rowsNow.rows).toEqual([{ reason: 'Past holiday' }]);
      expect(await auditFor(past)).toEqual([]);
    });

    it('refuses a day that is already one, a missing one, and an empty or long reason', async () => {
      const day = addDays(today(), 50);
      await addDate(day).expect(201);

      expect(errorOf(await addDate(day).expect(409)).code).toBe('NON_WORKING_DATE.TAKEN');
      expect(errorOf(await addDate(addDays(today(), 51), '   ').expect(422)).code).toBe(
        'NON_WORKING_DATE.REASON_INVALID',
      );
      expect(errorOf(await addDate(addDays(today(), 51), 'R'.repeat(201)).expect(422)).code).toBe(
        'NON_WORKING_DATE.REASON_INVALID',
      );
      expect(
        errorOf(
          await request(server())
            .delete(`/api/v1/non-working-dates/${addDays(today(), 60)}`)
            .set(asAdmin())
            .expect(404),
        ).code,
      ).toBe('NON_WORKING_DATE.NOT_FOUND');
      expect(
        errorOf(
          await request(server())
            .patch(`/api/v1/non-working-dates/${addDays(today(), 60)}`)
            .set(asAdmin())
            .send({ reason: 'x' })
            .expect(404),
        ).code,
      ).toBe('NON_WORKING_DATE.NOT_FOUND');
    });

    it('pages the list by date with the total of the range, whatever the range (LD-15)', async () => {
      const start = addDays(today(), 200);
      for (let offset = 0; offset < 5; offset += 1) await addDate(addDays(start, offset), `Page ${offset}`).expect(201);

      const second = await request(server())
        .get(`/api/v1/non-working-dates?from=${start}&to=${addDays(start, 4)}&pageSize=2&page=2`)
        .set(asAdmin())
        .expect(200);
      const everything = await request(server())
        .get('/api/v1/non-working-dates?pageSize=100')
        .set(asAdmin())
        .expect(200);

      const data = (second.body as { data: { items: { date: string }[]; pagination: unknown } }).data;
      expect(data.items.map((item) => item.date)).toEqual([addDays(start, 2), addDays(start, 3)]);
      expect(data.pagination).toEqual({ page: 2, pageSize: 2, totalItems: 5, totalPages: 3 });
      expect((everything.body as { data: { items: unknown[] } }).data.items.length).toBeLessThanOrEqual(100);
      await request(server()).get('/api/v1/non-working-dates?pageSize=101').set(asAdmin()).expect(422);
    });

    it('lists in date order and refuses everyone but the Super Admin', async () => {
      const first = addDays(today(), 70);
      const second = addDays(today(), 71);
      await addDate(second, 'B').expect(201);
      await addDate(first, 'A').expect(201);

      const response = await request(server())
        .get(`/api/v1/non-working-dates?from=${first}&to=${second}`)
        .set(asAdmin())
        .expect(200);

      expect((response.body as { data: { items: { date: string }[] } }).data.items.map((item) => item.date)).toEqual([
        first,
        second,
      ]);
      for (const headers of [as(it1), as(head)]) {
        await request(server()).get('/api/v1/non-working-dates').set(headers).expect(403);
        await addDate(addDays(today(), 80), 'x', headers).expect(403);
      }
      expect(
        (await ctx.sql.query('SELECT 1 FROM non_working_dates WHERE date = $1', [addDays(today(), 80)])).rows,
      ).toEqual([]);
    });

    it('does not add one day twice when two writers meet', async () => {
      const day = addDays(today(), 90);
      const holder = new Client({ connectionString: ctx.database.url });
      await holder.connect();
      try {
        const answers = await Promise.all([addDate(day, 'one'), addDate(day, 'two'), addDate(day, 'three')]);

        expect(answers.map((answer) => answer.status).sort()).toEqual([201, 409, 409]);
        expect((await ctx.sql.query('SELECT 1 FROM non_working_dates WHERE date = $1', [day])).rows).toHaveLength(1);
      } finally {
        await holder.end();
      }
    });
  });
});
