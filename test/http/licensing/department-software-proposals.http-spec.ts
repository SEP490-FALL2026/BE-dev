import { newApplicationAcceptanceBodySchema } from '../../../src/modules/licensing/department-tools/department-software.dto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { createOpenApiDocument } from '../../../src/app/configure-application';
import type { DbTx } from '../../../src/infrastructure/database/transaction-runner';
import { DepartmentSoftwareProposalService } from '../../../src/modules/licensing/department-tools/department-software-proposal.service';
import type { SoftwareProposal } from '../../../src/modules/licensing/department-tools/department-software.types';
import {
  DepartmentSoftwareProposalBodyDto,
  type SoftwareProposalWire,
} from '../../../src/modules/licensing/department-tools/department-software.dto';
import { bodyOf } from '../../support/api-body';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';

const ID = '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d11';
const APP = '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d22';
const PROPOSALS = '/api/v1/department-software-proposals';

describe('the proposals to add to the list of software of a department (e2e, no database)', () => {
  let app: INestApplication<App>;
  const as = (roles: string[]) => ({ Authorization: bearer(principal(roles)) });

  beforeAll(async () => {
    app = await createHttpContractApp();
  });

  afterAll(async () => {
    await app?.close();
  });

  it.each([
    ['proposing', 'post', PROPOSALS],
    ['the list', 'get', PROPOSALS],
    ['an acceptance', 'post', `${PROPOSALS}/${ID}/acceptance`],
    ['a rejection', 'post', `${PROPOSALS}/${ID}/rejection`],
  ] as const)('without a token %s is 401', async (_name, method, path) => {
    const response = await request(app.getHttpServer())[method](path).expect(401);

    expect(bodyOf(response).error.code).toBe('AUTHENTICATION_REQUIRED');
  });

  it.each([
    ['an employee', ['EMPLOYEE']],
    ['an IT Admin, who decides and does not propose', ['IT_ADMIN']],
    ['the Super Admin', ['SUPER_ADMIN']],
    ['Finance', ['FINANCE']],
    ['an account with no role', []],
  ])('refuses %s with 403: only the head of a department proposes', async (_name, roles) => {
    const response = await request(app.getHttpServer())
      .post(PROPOSALS)
      .set(as(roles))
      .send({ applicationId: APP, reason: 'The team needs it' })
      .expect(403);

    expect(bodyOf(response).error.code).toBe('AUTHORIZATION.FORBIDDEN');
  });

  it.each([
    ['an employee', ['EMPLOYEE']],
    ['the Super Admin', ['SUPER_ADMIN']],
    ['Finance', ['FINANCE']],
  ])('refuses %s with 403: only an IT Admin or a head reads the proposals', async (_name, roles) => {
    const response = await request(app.getHttpServer()).get(PROPOSALS).set(as(roles)).expect(403);

    expect(bodyOf(response).error.code).toBe('AUTHORIZATION.FORBIDDEN');
  });

  it.each([
    ['an employee', ['EMPLOYEE']],
    ['a department head, who proposes and does not decide', ['MANAGER']],
    ['the Super Admin', ['SUPER_ADMIN']],
    ['Finance', ['FINANCE']],
  ])('refuses %s with 403: only an IT Admin accepts or rejects', async (_name, roles) => {
    for (const [path, body] of [
      [`${PROPOSALS}/${ID}/acceptance`, {}],
      [`${PROPOSALS}/${ID}/rejection`, { reason: 'No need' }],
    ] as const) {
      const response = await request(app.getHttpServer()).post(path).set(as(roles)).send(body).expect(403);

      expect(bodyOf(response).error.code).toBe('AUTHORIZATION.FORBIDDEN');
    }
  });

  it.each([
    ['no reason', { applicationId: APP }],
    ['a blank reason', { applicationId: APP, reason: '   ' }],
    ['a reason of 501 characters', { applicationId: APP, reason: 'x'.repeat(501) }],
    ['a NUL in the reason, which no text column keeps', { applicationId: APP, reason: 'a\u0000b' }],
    ['an application that is not a UUID', { applicationId: 'excel', reason: 'The team needs it' }],
    ['a plan that is not a UUID', { applicationId: APP, planId: 'pro', reason: 'The team needs it' }],
    [
      'a department in the body: the head proposes for their own',
      { applicationId: APP, departmentId: ID, reason: 'x' },
    ],
    ['a field it does not know', { applicationId: APP, reason: 'The team needs it', price: 1 }],
    ['an empty body', {}],
  ])('turns away a proposal with %s, 422', async (_name, body) => {
    const response = await request(app.getHttpServer())
      .post(PROPOSALS)
      .set(as(['MANAGER']))
      .send(body)
      .expect(422);

    expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
  });

  it.each([
    ['no reason', {}],
    ['a blank reason', { reason: '  ' }],
    ['a reason of 501 characters', { reason: 'x'.repeat(501) }],
    ['a NUL in the reason, which no text column keeps', { reason: 'a\u0000b' }],
    ['a field it does not know', { reason: 'No need', accept: true }],
  ])('turns away a rejection with %s, 422', async (_name, body) => {
    const response = await request(app.getHttpServer())
      .post(`${PROPOSALS}/${ID}/rejection`)
      .set(as(['IT_ADMIN']))
      .send(body)
      .expect(422);

    expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
  });

  it.each([
    ['an acceptance', 'acceptance'],
    ['a rejection', 'rejection'],
  ])('turns away an id that is not a UUID on %s, 422', async (_name, action) => {
    const response = await request(app.getHttpServer())
      .post(`${PROPOSALS}/not-a-uuid/${action}`)
      .set(as(['IT_ADMIN']))
      .send({ reason: 'No need' })
      .expect(422);

    expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
  });

  it.each([
    ['page 0', '?page=0'],
    ['a page size of 101', '?pageSize=101'],
    ['a state it does not have', '?state=OPEN'],
    ['a department that is not a UUID', '?departmentId=design'],
    ['an unknown parameter', '?x=1'],
  ])('turns away %s on the list, 422', async (_name, query) => {
    const response = await request(app.getHttpServer())
      .get(`${PROPOSALS}${query}`)
      .set(as(['IT_ADMIN']))
      .expect(422);

    expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
  });

  it('VD-16: legacy CATALOG payload without kind passes DTO validation', async () => {
    const legacyBody = { applicationId: APP, reason: 'The team needs it' };
    expect(DepartmentSoftwareProposalBodyDto.schema.safeParse(legacyBody).success).toBe(true);

    const response = await request(app.getHttpServer())
      .post(PROPOSALS)
      .set(as(['MANAGER']))
      .send(legacyBody);
    expect([401, 403, 422]).not.toContain(response.status);
  });

  it.each([
    [
      'non-https homepageUrl',
      {
        kind: 'NEW_APPLICATION',
        softwareName: 'Miro',
        homepageUrl: 'http://miro.com',
        vendorName: 'Miro',
        purpose: 'Whiteboarding',
        expectedUsers: 10,
        dataClass: 'INTERNAL',
        needsSso: true,
        alternativesConsidered: 'None',
        internalSoftware: false,
        reason: 'Need Miro',
      },
    ],
    [
      'expectedUsers out of range (10001)',
      {
        kind: 'NEW_APPLICATION',
        softwareName: 'Miro',
        homepageUrl: 'https://miro.com',
        vendorName: 'Miro',
        purpose: 'Whiteboarding',
        expectedUsers: 10001,
        dataClass: 'INTERNAL',
        needsSso: true,
        alternativesConsidered: 'None',
        internalSoftware: false,
        reason: 'Need Miro',
      },
    ],
    [
      'softwareName whose normalized searchKey exceeds 200 characters',
      {
        kind: 'NEW_APPLICATION',
        softwareName: '가'.repeat(101),
        homepageUrl: 'https://miro.com',
        vendorName: 'Miro',
        purpose: 'Whiteboarding',
        expectedUsers: 10,
        dataClass: 'INTERNAL',
        needsSso: true,
        alternativesConsidered: 'None',
        internalSoftware: false,
        reason: 'Need Miro',
      },
    ],
  ])('turns away NEW_APPLICATION proposal with %s, 422', async (_name, body) => {
    const response = await request(app.getHttpServer())
      .post(PROPOSALS)
      .set(as(['MANAGER']))
      .send(body)
      .expect(422);
    expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
  });

  it('accepts NEW_APPLICATION proposal whose normalized searchKey is exactly 200 characters', async () => {
    const boundaryBody = {
      kind: 'NEW_APPLICATION' as const,
      softwareName: '가'.repeat(100),
      homepageUrl: 'https://miro.com',
      vendorName: 'Miro',
      purpose: 'Whiteboarding',
      expectedUsers: 10,
      dataClass: 'INTERNAL' as const,
      needsSso: true,
      alternativesConsidered: 'None',
      internalSoftware: false,
      reason: 'Need Miro',
    };
    expect(DepartmentSoftwareProposalBodyDto.schema.safeParse(boundaryBody).success).toBe(true);

    const response = await request(app.getHttpServer())
      .post(PROPOSALS)
      .set(as(['MANAGER']))
      .send(boundaryBody);
    expect([401, 403, 422]).not.toContain(response.status);
  });
});

describe('proposal acceptance body contract (X1)', () => {
  const ORG_ID = '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d33';
  const DEPT_ID = '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d44';
  const PLAN_ID = '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d55';
  const ENTRY_ID = '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d66';
  const EMP_ID = '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d77';
  const asItAdmin = { Authorization: bearer(principal(['IT_ADMIN'])) };

  let app: INestApplication<App>;
  let currentProposal: SoftwareProposal;

  const catalogProposal = (): SoftwareProposal => ({
    id: ID,
    organizationId: ORG_ID,
    kind: 'CATALOG',
    departmentId: DEPT_ID,
    applicationId: APP,
    planId: PLAN_ID,
    reason: 'The team needs it',
    intake: null,
    review: null,
    state: 'PENDING',
    proposedByEmployeeId: EMP_ID,
    proposedAt: new Date('2026-12-18T00:00:00.000Z'),
    decidedAt: null,
    decisionReason: null,
  });

  const newApplicationProposal = (): SoftwareProposal => ({
    ...catalogProposal(),
    kind: 'NEW_APPLICATION',
    applicationId: null,
    planId: null,
    intake: {
      softwareName: 'Miro',
      normalizedSoftwareName: 'miro',
      homepageUrl: 'https://miro.com',
      vendorName: 'Miro',
      purpose: 'Whiteboarding',
      expectedUsers: 10,
      dataClass: 'INTERNAL',
      needsSso: true,
      integrationNote: null,
      alternativesConsidered: 'None',
      internalSoftware: false,
      expectedPlanNote: null,
      referenceUrl: null,
    },
  });

  const wireOf = (proposal: SoftwareProposal): SoftwareProposalWire => ({
    proposalId: proposal.id,
    kind: proposal.kind,
    department: { id: DEPT_ID, code: 'ENG', name: 'Engineering' },
    applicationId: proposal.applicationId,
    applicationName: 'Figma',
    applicationLogoUrl: null,
    planId: proposal.planId,
    planName: 'Org',
    reason: proposal.reason,
    intake: proposal.intake
      ? {
          softwareName: proposal.intake.softwareName,
          homepageUrl: proposal.intake.homepageUrl,
          vendorName: proposal.intake.vendorName,
          purpose: proposal.intake.purpose,
          expectedUsers: proposal.intake.expectedUsers,
          dataClass: proposal.intake.dataClass,
          needsSso: proposal.intake.needsSso,
          integrationNote: proposal.intake.integrationNote,
          alternativesConsidered: proposal.intake.alternativesConsidered,
          internalSoftware: proposal.intake.internalSoftware,
          expectedPlanNote: proposal.intake.expectedPlanNote,
          referenceUrl: proposal.intake.referenceUrl,
        }
      : null,
    review: null,
    state: proposal.state,
    proposedBy: { employeeId: EMP_ID, employeeCode: 'E001', fullName: 'Ada Lovelace' },
    proposedAt: proposal.proposedAt.toISOString(),
    decidedAt: proposal.decidedAt?.toISOString() ?? null,
    decisionReason: proposal.decisionReason,
  });

  beforeAll(async () => {
    currentProposal = catalogProposal();
    const realServiceWithFakeDeps = new DepartmentSoftwareProposalService(
      { run: async <T>(fn: (tx: DbTx) => Promise<T>) => fn({} as DbTx) } as never,
      {
        findProposal: () => Promise.resolve(currentProposal),
        decide: () => Promise.resolve(true),
      } as never,
      { assertMayDecideProposal: () => Promise.resolve({ bySubstitute: false }) } as never,
      { ensureEntry: () => Promise.resolve({ entry: { id: ENTRY_ID } }) } as never,
      {
        assertInCatalog: () => Promise.resolve(undefined),
        proposals: (items: SoftwareProposal[]) => Promise.resolve(items.map(wireOf)),
      } as never,
      { decided: () => Promise.resolve(undefined) } as never,
      {
        getOrganization: () => Promise.resolve({ id: ORG_ID }),
        lockDepartmentShared: () => Promise.resolve(true),
      } as never,
      { record: () => Promise.resolve(undefined) } as never,
    );

    app = await createHttpContractApp({
      overrides: [{ token: DepartmentSoftwareProposalService, useValue: realServiceWithFakeDeps }],
    });
  });

  afterAll(async () => {
    await app?.close();
  });

  it('X1-a: accepts CATALOG proposal with no body', async () => {
    currentProposal = catalogProposal();
    const response = await request(app.getHttpServer())
      .post(`${PROPOSALS}/${ID}/acceptance`)
      .set(asItAdmin)
      .expect(200);

    expect(response.body).toMatchObject({ success: true, data: { entryId: ENTRY_ID } });
  });

  it('X1-b: accepts CATALOG proposal when given an arbitrary JSON array body []', async () => {
    currentProposal = catalogProposal();
    const response = await request(app.getHttpServer())
      .post(`${PROPOSALS}/${ID}/acceptance`)
      .set(asItAdmin)
      .send([])
      .expect(200);

    expect(response.body).toMatchObject({ success: true, data: { entryId: ENTRY_ID } });
  });

  it('X1-c: rejects NEW_APPLICATION acceptance with no body as 422 VALIDATION_ERROR', async () => {
    currentProposal = newApplicationProposal();
    const response = await request(app.getHttpServer())
      .post(`${PROPOSALS}/${ID}/acceptance`)
      .set(asItAdmin)
      .expect(422);

    expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
  });

  it('VD-28/X1-d: publishes optional NEW_APPLICATION requestBody schema on acceptance in OpenAPI and openapi.json', () => {
    const assertOperationBody = (doc: {
      paths?: Record<string, { post?: { requestBody?: Record<string, unknown> } }>;
      components?: { schemas?: Record<string, Record<string, unknown>> };
    }) => {
      const requestBody = doc.paths?.['/api/v1/department-software-proposals/{id}/acceptance']?.post?.requestBody;
      expect(requestBody?.required).toBe(false);
      expect(requestBody?.description).toContain('422 `VALIDATION_ERROR`');
      const content = (
        requestBody?.content as
          | Record<
              string,
              { schema?: { $ref?: string } & Record<string, unknown>; examples?: Record<string, { value: unknown }> }
            >
          | undefined
      )?.['application/json'];
      const rawSchema = content?.schema;
      const schema = rawSchema?.$ref
        ? doc.components?.schemas?.[rawSchema.$ref.replace('#/components/schemas/', '')]
        : rawSchema;
      expect(schema?.anyOf).toBeUndefined();
      expect(schema?.oneOf).toBeUndefined();
      expect(schema?.required).toEqual(expect.arrayContaining(['applicationId', 'planId', 'review']));
      expect(Object.keys(content?.examples ?? {}).sort()).toEqual(['CATALOG', 'NEW_APPLICATION']);
      expect(content?.examples?.CATALOG?.value).toEqual({});
      const example = content?.examples?.NEW_APPLICATION?.value as
        { applicationId?: unknown; planId?: unknown } | undefined;
      expect(newApplicationAcceptanceBodySchema.safeParse(example).success).toBe(true);
      expect(typeof example?.applicationId).toBe('string');
      expect(typeof example?.planId).toBe('string');
      expect(example).toMatchObject({
        review: { adminConsole: true, sso: true, memberExport: true, controlLevel: 'FULL' },
      });
    };

    assertOperationBody(createOpenApiDocument(app) as unknown as Parameters<typeof assertOperationBody>[0]);
    const onDisk = JSON.parse(readFileSync(join(process.cwd(), 'openapi.json'), 'utf8')) as Parameters<
      typeof assertOperationBody
    >[0];
    assertOperationBody(onDisk);
  });
});
