import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { PrismaService } from '../../../src/infrastructure/database/prisma.service';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { CatalogApi } from '../../../src/modules/catalog/public/catalog.api';
import { DevicesApi } from '../../../src/modules/devices/public/devices.api';
import { LicensingApi } from '../../../src/modules/licensing/public/licensing.api';
import { OrganizationReadApi } from '../../../src/modules/organization/public/organization-read.api';
import { PolicyChecklistApi } from '../../../src/modules/policies/public/policy-checklist.api';
import { PolicyCrossCheckService } from '../../../src/modules/requests/policy-cross-check/policy-cross-check.service';
import { declareApplication, declarePlan } from '../../support/builders/catalog.builder';
import { insertPendingEvidence } from '../../support/evidence-file';
import { RequestHarness, type Person } from '../../support/request-harness';

describe('W5a cross-check sources (integration, real PostgreSQL; no AI)', () => {
  const h = new RequestHarness();
  let person: Person;
  let other: Person;
  let asked: string;
  let devicePlan: string;
  let deviceId: string;
  let requestId: string;
  let otherRequestId: string;
  const asIt = () => ({ Authorization: `Bearer ${h.it1.accessToken}` });
  const prisma = () => h.ctx.app.get(PrismaService);
  const catalog = () => h.ctx.app.get(CatalogApi);
  const check = (id: string) =>
    h.ctx.app.get(TransactionRunner).run(async (tx) => {
      const judged = await h.ctx.app.get(PolicyChecklistApi).judge(tx, {
        organizationId: h.seed.organizationId,
        stepCode: '1.2',
        decision: 'APPROVE',
        checklist: h.checklists.yes('1.2'),
      });
      return h.ctx.app.get(PolicyCrossCheckService).check(tx, {
        stepCode: '1.2',
        decision: 'APPROVE',
        mode: 'ENFORCE',
        confirmations: [],
        items: [{ requestId: id }],
        answers: judged.verdict.answers,
      });
    });

  beforeAll(async () => {
    await h.start();
    await h.enforceRequestLimits();
    const department = await h.departmentWithUnit('W5A-CROSS');
    const head = await h.staff(department, 'W5A-HEAD');
    await h.makeHead(department, head);
    person = await h.staff(department, 'W5A-PERSON');
    other = await h.staff(department, 'W5A-OTHER');
    await h.ctx.sql.query('UPDATE departments SET it_admin_employee_id=$2 WHERE id=$1', [
      department.id,
      h.it1.employeeId,
    ]);
    const subscriptionId = await h.subscription();
    asked = (await prisma().subscription.findUniqueOrThrow({ where: { id: subscriptionId } })).planId;
    const applicationId = await declareApplication(h.ctx, h.it1.accessToken, {
      name: 'W5a device software',
      kind: 'LICENSED',
      vendorName: 'W5a synthetic vendor',
      dataSensitivity: 'LOW',
    });
    devicePlan = await declarePlan(h.ctx, h.it1.accessToken, {
      applicationId,
      name: 'W5a bundled plan',
      provisioningType: 'K4',
      controlLevel: 'FULL',
      keyBinding: 'DEVICE_BUNDLED',
    });
    await h.groupTogether([asked, devicePlan]);
    const created = await request(h.server())
      .post('/api/v1/devices')
      .set(asIt())
      .send({
        deviceType: 'LAP',
        hostname: 'W5A-CROSS-DEVICE',
        os: 'Windows 11',
        holderEmployeeId: person.employeeId,
        collectorInstalled: true,
        bundledPlanIds: [devicePlan],
      })
      .expect(201);
    deviceId = h.dataOf<{ id: string }>(created).id;
    requestId = (await h.sent(person, asked)).id;
    otherRequestId = (await h.sent(other, asked)).id;
  }, 300_000);

  afterAll(async () => {
    await h.stop();
  });

  it('requires confirmation for the holder of company-machine software in the same group, but not another person', async () => {
    await expect(check(requestId)).rejects.toMatchObject({
      name: 'PolicyCrossCheckUnconfirmedError',
      mismatches: [
        expect.objectContaining({
          requestId,
          questionCode: '1.2-08',
          systemResult: 'FAIL',
          heldPlanName: 'W5a bundled plan',
        }),
      ],
    });
    await expect(check(otherRequestId)).resolves.toEqual([expect.objectContaining({ systemResult: 'PASS' })]);
  });

  it('stops counting the software once the machine has been returned', async () => {
    await request(h.server())
      .post(`/api/v1/devices/${deviceId}/returns`)
      .set(asIt())
      .send({
        condition: 'USABLE',
        softwareRemoval: { outcome: 'REMOVED' },
        evidenceDocumentIds: [
          await insertPendingEvidence(h.ctx.sql, {
            organizationId: h.seed.organizationId,
            appUserId: h.it1.appUserId,
            purpose: 'DEVICE_EVIDENCE',
          }),
        ],
      })
      .expect(201);
    const day = await h.ctx.app.get(OrganizationReadApi).businessToday();
    expect((await h.ctx.app.get(DevicesApi).devicesHeldBy([person.employeeId], day)).get(person.employeeId)).toEqual(
      [],
    );
    await expect(check(requestId)).resolves.toEqual([expect.objectContaining({ systemResult: 'PASS' })]);
  });

  it('includes a different plan of the same application, keeps six keys separate, and excludes an expired personal seat', async () => {
    const base = await prisma().plan.findUniqueOrThrow({ where: { id: asked } });
    const held = await prisma().plan.create({
      data: {
        ...base,
        id: randomUUID(),
        name: 'W5a same-application plan',
        normalizedName: 'w5a same application plan',
      },
    });
    const candidates = await catalog().similarPlanIdsOf([asked], { includeSameApplication: true });
    expect(candidates.get(asked)?.planIds).toContain(held.id);
    const assignmentId = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO license_assignments
      (id, organization_id, kind, source, plan_id, employee_id, account_identifier, normalized_account_identifier,
       valid_from, valid_from_basis, created_by_app_user_id)
      VALUES ($1,$2,'PERSONAL','REQUEST',$3,$4,'w5a-person@acme.vn','w5a-person@acme.vn','2020-01-10','ACTUAL',$5)`,
      [assignmentId, h.seed.organizationId, held.id, person.employeeId, h.it1.appUserId],
    );
    const pairs = Array.from({ length: 6 }, (_, n) => ({
      key: `request-${n}`,
      employeeId: person.employeeId,
      planIds: n === 2 ? [held.id] : [devicePlan],
    }));
    const day = await h.ctx.app.get(OrganizationReadApi).businessToday();
    const holdings = await h.ctx.app.get(LicensingApi).personalHoldingsIn(pairs, day);
    expect([...holdings]).toEqual(pairs.map((pair, n) => [pair.key, n === 2 ? [held.id] : []]));
    await expect(check(requestId)).rejects.toMatchObject({ name: 'PolicyCrossCheckUnconfirmedError' });
    await h.ctx.sql.query('UPDATE license_assignments SET valid_until=$2::date WHERE id=$1', [assignmentId, day]);
    await expect(check(requestId)).resolves.toEqual([expect.objectContaining({ systemResult: 'PASS' })]);
  });

  it('never matches unrelated software in the OTHER functional group', async () => {
    const unrelated = await h.plan();
    const plan = await prisma().plan.findUniqueOrThrow({ where: { id: unrelated } });
    const group = await prisma().functionalGroup.findFirstOrThrow({
      where: { organizationId: h.seed.organizationId, systemKey: 'OTHER' },
    });
    await prisma().application.update({ where: { id: plan.applicationId }, data: { functionalGroupId: group.id } });
    expect(
      (await catalog().similarPlanIdsOf([unrelated], { includeSameApplication: true })).get(unrelated)?.planIds,
    ).toEqual([]);
  });

  it('returns at most 500 candidates and marks the result incomplete instead of passing a request', async () => {
    const base = await prisma().plan.findUniqueOrThrow({ where: { id: asked } });
    await prisma().plan.createMany({
      data: Array.from({ length: 501 }, (_, n) => ({
        ...base,
        id: randomUUID(),
        name: `W5a bounded candidate ${n}`,
        normalizedName: `w5a bounded candidate ${n}`,
      })),
    });
    const candidates = (await catalog().similarPlanIdsOf([asked], { includeSameApplication: true })).get(asked);
    expect(candidates?.planIds).toHaveLength(500);
    expect(candidates?.truncated).toBe(true);
    await expect(check(requestId)).resolves.toEqual([
      expect.objectContaining({ systemResult: 'NOT_CHECKED', factCode: 'DATA_MISSING' }),
    ]);
  });
});
