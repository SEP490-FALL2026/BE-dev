import type { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { DemoAccountsApi } from '../../../src/modules/installation/public/demo-accounts.api';
import { DemoPlacementNotBackdatableError } from '../../../src/modules/installation/public/installation.errors';
import { OrganizationApi } from '../../../src/modules/organization/public/organization.api';
import { createHttpTestApp, type HttpTestApp, seedInstallation } from '../../support/http-test-app';

/**
 * `DemoAccountsApi.backdatePlacement` (Owner 02/12/2026, O-4): the start of the only placement of one person of the demo dataset moves one day back so that
 * a transfer can take effect on the day of the seed. Against real PostgreSQL: the history trigger, the exclusion constraint and the audit record.
 */
describe('DemoAccountsApi.backdatePlacement (integration, real PostgreSQL)', () => {
  let ctx: HttpTestApp;
  let demo: INestApplicationContext;
  let organizationId: string;
  let departmentId: string;
  let counter = 0;
  const attribution = { operatorReference: 'DEMO_DATASET:shared-demo-v5:TEST', environment: 'LOCAL_TEST' } as const;

  /** A person entered today with a first placement that starts today, as the seed enters them. */
  async function enterToday(): Promise<{ code: string; id: string }> {
    counter += 1;
    const code = `NV-BD${counter}`;
    const { rows } = await ctx.sql.query<{ today: string }>(
      `SELECT to_char((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, 'YYYY-MM-DD') AS today`,
    );
    const employee = await ctx.app.get(TransactionRunner).run((tx) =>
      ctx.app.get(OrganizationApi).createEmployeeWithPlacement(tx, {
        organizationId,
        employeeCode: code,
        fullName: `Person ${counter}`,
        workEmail: `bd${counter}@acme.vn`,
        employmentType: 'STAFF',
        hireDate: '2026-01-05',
        departmentId,
        memberSince: rows[0].today,
        jobTitle: null,
      }),
    );

    return { code, id: employee.id };
  }

  const placementsOf = async (employeeId: string) =>
    (
      await ctx.sql.query<{ valid_from: string; valid_to: string | null }>(
        `SELECT valid_from::text, valid_to::text FROM employee_placements WHERE employee_id = $1 ORDER BY valid_from`,
        [employeeId],
      )
    ).rows;
  const auditsOf = async (employeeId: string) =>
    (
      await ctx.sql.query<{ actor_kind: string; before: Record<string, unknown>; after: Record<string, unknown> }>(
        `SELECT actor_kind, before, after FROM audit_events
          WHERE action = 'DEMO_DATASET.PLACEMENT_BACKDATED' AND resource_id = $1`,
        [employeeId],
      )
    ).rows;

  beforeAll(async () => {
    ctx = await createHttpTestApp();
    const seeded = await seedInstallation(ctx.app);
    organizationId = seeded.organizationId;
    departmentId = seeded.departmentId;
    demo = await NestFactory.createApplicationContext(
      (await import('../../../src/modules/installation/seed/seed-cli.module')).SeedCliModule,
      { logger: false },
    );
  }, 300000);
  afterAll(async () => {
    await demo?.close();
    await ctx?.close();
  });

  it('moves the start of the only placement one day back and records the move as an act of the operator', async () => {
    const person = await enterToday();
    const before = await placementsOf(person.id);

    await demo.get(DemoAccountsApi).backdatePlacement(organizationId, person.code, 1, attribution);

    const after = await placementsOf(person.id);
    expect(after).toHaveLength(1);
    const dayBefore = await ctx.sql.query<{ moved: boolean }>(`SELECT $1::date - $2::date = 1 AS moved`, [
      before[0].valid_from,
      after[0].valid_from,
    ]);
    expect(dayBefore.rows[0].moved).toBe(true);
    const audits = await auditsOf(person.id);
    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({
      actor_kind: 'OPERATOR',
      before: { validFrom: before[0].valid_from },
      after: { validFrom: after[0].valid_from, days: 1, environment: 'LOCAL_TEST' },
    });
  });

  it('refuses the same person a second time (the placement no longer starts today) and records nothing more', async () => {
    const person = await enterToday();
    const api = demo.get(DemoAccountsApi);
    await api.backdatePlacement(organizationId, person.code, 1, attribution);

    await expect(api.backdatePlacement(organizationId, person.code, 1, attribution)).rejects.toThrow(
      DemoPlacementNotBackdatableError,
    );
    expect(await auditsOf(person.id)).toHaveLength(1);
  });

  it('refuses a number of days other than one, and a person who is not in the database, writing nothing', async () => {
    const person = await enterToday();
    const before = await placementsOf(person.id);
    const api = demo.get(DemoAccountsApi);

    await expect(api.backdatePlacement(organizationId, person.code, 2, attribution)).rejects.toThrow(
      DemoPlacementNotBackdatableError,
    );
    await expect(api.backdatePlacement(organizationId, 'NV-NOBODY', 1, attribution)).rejects.toThrow(
      DemoPlacementNotBackdatableError,
    );
    expect(await placementsOf(person.id)).toEqual(before);
    expect(await auditsOf(person.id)).toEqual([]);
  });
});
