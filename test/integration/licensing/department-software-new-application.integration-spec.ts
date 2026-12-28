import request from 'supertest';
import { intakeBodyOf } from '../../support/application-body';
import { RequestHarness, type Department, type Person } from '../../support/request-harness';

const h = new RequestHarness();

interface ProposalWire {
  proposalId: string;
  kind: 'CATALOG' | 'NEW_APPLICATION';
  department: { id: string; code: string; name: string };
  applicationId: string | null;
  applicationName: string | null;
  planId: string | null;
  planName: string | null;
  reason: string;
  intake: {
    softwareName: string;
    homepageUrl: string;
    vendorName: string;
    purpose: string;
    expectedUsers: number;
    dataClass: 'NONE' | 'INTERNAL' | 'PERSONAL' | 'SENSITIVE';
    needsSso: boolean;
    integrationNote: string | null;
    alternativesConsidered: string;
    internalSoftware: boolean;
    expectedPlanNote: string | null;
    referenceUrl: string | null;
  } | null;
  review: {
    adminConsole: boolean;
    sso: boolean;
    memberExport: boolean;
    controlLevel: 'FULL' | 'PARTIAL' | 'UNCONTROLLABLE';
    securityEvidence: 'SOC2' | 'ISO27001' | 'OTHER' | 'NONE';
    dataLocation: string;
    securityOpinion: string | null;
  } | null;
  state: 'PENDING' | 'ACCEPTED' | 'REJECTED';
}

describe('department software NEW_APPLICATION proposals (R2, integration, real PostgreSQL)', () => {
  let eng: Department;
  let des: Department;
  let engHead: Person;
  let engMember: Person;
  let desHead: Person;
  let engIt1: Person;
  let engIt2: Person;
  let desIt: Person;
  let boss: Person;
  let seq = 0;

  const propose = (who: Person, body: object) =>
    request(h.server()).post('/api/v1/department-software-proposals').set(h.as(who.account)).send(body);
  const accept = (id: string, who: Person, body?: object) =>
    request(h.server())
      .post(`/api/v1/department-software-proposals/${id}/acceptance`)
      .set(h.as(who.account))
      .send(body);
  const reject = (id: string, who: Person, reason: string) =>
    request(h.server())
      .post(`/api/v1/department-software-proposals/${id}/rejection`)
      .set(h.as(who.account))
      .send({ reason });

  const newAppBody = (overrides: Record<string, unknown> = {}) => {
    seq += 1;
    const tag = `Tool-${seq}`;

    return {
      kind: 'NEW_APPLICATION',
      softwareName: tag,
      homepageUrl: `https://${tag.toLowerCase()}.example.com`,
      vendorName: `${tag} Vendor`,
      purpose: 'Team collaboration and diagramming',
      expectedUsers: 25,
      dataClass: 'INTERNAL',
      needsSso: true,
      integrationNote: 'Jira sync',
      alternativesConsidered: 'Checked existing catalog tools',
      internalSoftware: false,
      expectedPlanNote: 'Business monthly plan',
      referenceUrl: `https://${tag.toLowerCase()}.example.com/pricing`,
      reason: 'Need this tool for engineering architecture',
      ...overrides,
    };
  };

  const reviewBody = (overrides: Record<string, unknown> = {}) => ({
    adminConsole: true,
    sso: true,
    memberExport: true,
    controlLevel: 'FULL',
    securityEvidence: 'SOC2',
    dataLocation: 'Singapore',
    ...overrides,
  });

  const createCatalogApp = async (opts: {
    name: string;
    domains?: string[];
    kind?: 'SAAS' | 'INTERNAL';
    provisioningType?: 'K1' | 'K2' | 'K5';
    referencePriceMinor?: number;
  }): Promise<{ applicationId: string; planId: string }> => {
    const appKind = opts.kind ?? 'SAAS';
    const app = h.dataOf<{ id: string }>(
      await request(h.server())
        .post('/api/v1/applications')
        .set(h.as(engIt1.account))
        .send(
          intakeBodyOf({
            name: opts.name,
            kind: appKind,
            ...(appKind === 'INTERNAL' ? {} : { vendorName: `${opts.name} Inc.` }),
            ...(opts.domains ? { domains: opts.domains } : {}),
            dataSensitivity: 'MEDIUM',
          }),
        )
        .expect(201),
    );
    const prov = opts.provisioningType ?? (appKind === 'INTERNAL' ? 'K5' : 'K2');
    const plan = h.dataOf<{ id: string }>(
      await request(h.server())
        .post('/api/v1/plans')
        .set(h.as(engIt1.account))
        .send({
          applicationId: app.id,
          name: `${opts.name} ${prov}`,
          provisioningType: prov,
          ...(prov === 'K2' ? { tier: 'Team' } : {}),
          ...(prov === 'K5'
            ? {}
            : {
                controlLevel: 'FULL',
                referenceCommitmentMonths: 1,
                referencePrice: { amount: String(opts.referencePriceMinor ?? 500000), currency: 'VND' },
              }),
        })
        .expect(201),
    );

    return { applicationId: app.id, planId: plan.id };
  };

  const notices = async (code: string, subjectId: string) =>
    (
      await h.ctx.sql.query<{ recipient: string; params: Record<string, unknown> }>(
        `SELECT recipient_employee_id AS recipient, params FROM in_app_notifications
          WHERE code = $1 AND subject_id = $2 ORDER BY recipient_employee_id`,
        [code, subjectId],
      )
    ).rows;

  const proposalState = async (id: string) =>
    (await h.ctx.sql.query<{ state: string }>('SELECT state FROM department_software_proposals WHERE id = $1', [id]))
      .rows[0].state;

  beforeAll(async () => {
    await h.start();
    eng = await h.departmentWithUnit('P-NA-ENG');
    des = await h.departmentWithUnit('P-NA-DES');
    const exec = await h.departmentWithUnit('P-NA-EXE');
    engHead = await h.staff(eng, 'NA-ENG-H');
    engMember = await h.staff(eng, 'NA-ENG-E');
    desHead = await h.staff(des, 'NA-DES-H');
    engIt1 = await h.staff(eng, 'NA-ENG-IT1', 'IT_ADMIN');
    engIt2 = await h.staff(eng, 'NA-ENG-IT2', 'IT_ADMIN');
    desIt = await h.staff(des, 'NA-DES-IT', 'IT_ADMIN');
    boss = await h.staff(exec, 'NA-EXE-SA');
    await h.makeHead(eng, engHead);
    await h.makeHead(des, desHead);
    await h.makeHead(exec, await h.staff(exec, 'NA-EXE-H'));
    await h.setItAdminInCharge(eng, engIt1);
    await h.setItAdminInCharge(des, desIt);
    await h.setRole('SPENDING_APPROVER', boss);
  }, 300000);

  afterAll(async () => {
    await h.stop();
  });

  it.each(['   ', '\u0301', 'A'.repeat(201)])(
    'L #110 refuses an invalid normalized software name',
    async (softwareName) => {
      const response = await propose(engHead, newAppBody({ softwareName })).expect(422);
      expect(h.codeOf(response)).toBe('VALIDATION_ERROR');
    },
  );

  it('L #110 stores a blank reference URL as null', async () => {
    const response = await propose(engHead, newAppBody({ referenceUrl: '' })).expect(201);
    expect(h.dataOf<{ proposal: ProposalWire }>(response).proposal.intake?.referenceUrl).toBeNull();
  });

  it('VD-5: ENG head proposes NEW_APPLICATION Miro -> 201 PENDING and notifies acting IT Admin of ENG', async () => {
    const res = await propose(
      engHead,
      newAppBody({ softwareName: 'Miro VD5', homepageUrl: 'https://miro-vd5.example.com' }),
    ).expect(201);
    const created = h.dataOf<{ proposal: ProposalWire }>(res).proposal;

    expect(created).toMatchObject({
      kind: 'NEW_APPLICATION',
      applicationId: null,
      applicationName: null,
      planId: null,
      planName: null,
      state: 'PENDING',
      intake: { softwareName: 'Miro VD5', homepageUrl: 'https://miro-vd5.example.com', dataClass: 'INTERNAL' },
      review: null,
    });
    const told = await notices('DEPARTMENT_SOFTWARE_PROPOSED', created.proposalId);
    expect(told.map((n) => n.recipient)).toEqual([engIt1.employeeId]);
    expect(told[0].params).toMatchObject({ applicationId: null, softwareName: 'Miro VD5' });
  });

  it('VD-6: proposing NEW_APPLICATION for an application already in catalog -> 409 DEPARTMENT_SOFTWARE.ALREADY_IN_CATALOG with applicationId', async () => {
    const figma = await createCatalogApp({ name: 'Figma VD6', domains: ['figma-vd6.example.com'] });

    const res = await propose(
      engHead,
      newAppBody({ softwareName: 'Figma VD6', homepageUrl: 'https://figma-vd6.example.com' }),
    ).expect(409);

    expect(h.codeOf(res)).toBe('DEPARTMENT_SOFTWARE.ALREADY_IN_CATALOG');
    expect(h.detailsOf(res).applicationId).toBe(figma.applicationId);
  });

  it('VD-7: duplicate PENDING NEW_APPLICATION in same department (case/space insensitive) -> 409 PROPOSAL_ALREADY_OPEN', async () => {
    await propose(
      engHead,
      newAppBody({ softwareName: 'Miro VD7', homepageUrl: 'https://miro-vd7.example.com' }),
    ).expect(201);

    const dup = await propose(
      engHead,
      newAppBody({ softwareName: '  miro vd7  ', homepageUrl: 'https://miro-vd7.example.com' }),
    ).expect(409);

    expect(h.codeOf(dup)).toBe('DEPARTMENT_SOFTWARE.PROPOSAL_ALREADY_OPEN');
  });

  it('VD-8: ENG head and DES head can each have a PENDING NEW_APPLICATION for the same software', async () => {
    const r1 = await propose(
      engHead,
      newAppBody({ softwareName: 'Notion VD8', homepageUrl: 'https://notion-vd8.example.com' }),
    ).expect(201);
    const r2 = await propose(
      desHead,
      newAppBody({ softwareName: 'Notion VD8', homepageUrl: 'https://notion-vd8.example.com' }),
    ).expect(201);

    expect(h.dataOf<{ proposal: ProposalWire }>(r1).proposal.state).toBe('PENDING');
    expect(h.dataOf<{ proposal: ProposalWire }>(r2).proposal.state).toBe('PENDING');
  });

  it('VD-9 & VD-10: SENSITIVE NEW_APPLICATION requires securityOpinion on accept (422), then 200 ACCEPTED adds to list and notifies head', async () => {
    const proposed = h.dataOf<{ proposal: ProposalWire }>(
      await propose(
        engHead,
        newAppBody({
          softwareName: 'Miro VD9',
          homepageUrl: 'https://miro-vd9.example.com',
          dataClass: 'SENSITIVE',
        }),
      ).expect(201),
    ).proposal;
    const miro = await createCatalogApp({ name: 'Miro VD9', domains: ['miro-vd9.example.com'] });

    const missingOpinion = await accept(proposed.proposalId, engIt1, {
      applicationId: miro.applicationId,
      planId: miro.planId,
      review: reviewBody({ securityOpinion: '   ' }),
    }).expect(422);
    expect(h.codeOf(missingOpinion)).toBe('DEPARTMENT_SOFTWARE.SECURITY_OPINION_REQUIRED');
    expect(await proposalState(proposed.proposalId)).toBe('PENDING');

    const acceptedRes = await accept(proposed.proposalId, engIt1, {
      applicationId: miro.applicationId,
      planId: miro.planId,
      review: reviewBody({ securityOpinion: 'DPA signed and encrypted at rest.' }),
    }).expect(200);
    const accepted = h.dataOf<{ proposal: ProposalWire; entryId: string }>(acceptedRes);
    expect(accepted.proposal).toMatchObject({
      kind: 'NEW_APPLICATION',
      state: 'ACCEPTED',
      applicationId: miro.applicationId,
      applicationName: 'Miro VD9',
      planId: miro.planId,
      review: { securityOpinion: 'DPA signed and encrypted at rest.' },
    });

    const audit = await h.ctx.sql.query(
      `SELECT "after" FROM audit_events WHERE action = 'DEPARTMENT_SOFTWARE.PROPOSAL_ACCEPTED' AND resource_id = $1`,
      [proposed.proposalId],
    );
    expect(audit.rows).toHaveLength(1);
    expect(audit.rows[0]).toMatchObject({ after: { kind: 'NEW_APPLICATION', proposalId: proposed.proposalId } });

    const listRes = await request(h.server())
      .get(`/api/v1/departments/${eng.id}/software-list`)
      .query({ pageSize: 100 })
      .set(h.as(engHead.account))
      .expect(200);
    const entries = h.dataOf<{ items: { entryId: string; applicationId: string }[] }>(listRes).items;
    expect(entries.some((e) => e.entryId === accepted.entryId && e.applicationId === miro.applicationId)).toBe(true);

    const told = await notices('DEPARTMENT_SOFTWARE_PROPOSAL_DECIDED', proposed.proposalId);
    expect(told.map((n) => n.recipient)).toEqual([engHead.employeeId]);
    expect(told[0].params).toMatchObject({ decision: 'ACCEPTED', applicationId: miro.applicationId });
  });

  it('VD-11a & VD-11b: accepting with mismatched applicationId (Figma or Board) -> 422 DEPARTMENT_SOFTWARE.APPLICATION_MISMATCH, stays PENDING', async () => {
    const proposed = h.dataOf<{ proposal: ProposalWire }>(
      await propose(
        engHead,
        newAppBody({ softwareName: 'Miro VD11', homepageUrl: 'https://miro-vd11.example.com' }),
      ).expect(201),
    ).proposal;
    const figma = await createCatalogApp({ name: 'Figma VD11', domains: ['figma-vd11.example.com'] });
    const board = await createCatalogApp({ name: 'Board VD11', domains: ['board-vd11.example.com'] });

    for (const wrong of [figma, board]) {
      const res = await accept(proposed.proposalId, engIt1, {
        applicationId: wrong.applicationId,
        planId: wrong.planId,
        review: reviewBody(),
      }).expect(422);
      expect(h.codeOf(res)).toBe('DEPARTMENT_SOFTWARE.APPLICATION_MISMATCH');
      expect(h.detailsOf(res)).toEqual({ expectedName: 'Miro VD11', expectedHost: 'miro-vd11.example.com' });
      expect(await proposalState(proposed.proposalId)).toBe('PENDING');
    }
  });

  it('VD-12: internalSoftware=true refuses K2 (KIND_MISMATCH), accepts K5 HR Portal, and employee submits case A INTERNAL_FREE', async () => {
    const proposed = h.dataOf<{ proposal: ProposalWire }>(
      await propose(
        engHead,
        newAppBody({
          softwareName: 'HR Portal VD12',
          homepageUrl: 'https://hr-vd12.example.com',
          internalSoftware: true,
        }),
      ).expect(201),
    ).proposal;

    // Create internal app with both K5 and check mismatch if another plan is K2, or create K2 app with matching name first?
    // Create internal app with K5 plan + also add a K2 plan? K2 on INTERNAL app isn't allowed by catalog rules, so test K5 accept directly and test KIND_MISMATCH via external proposal with K5 or internal with non-K5.
    const hrPortal = await createCatalogApp({
      name: 'HR Portal VD12',
      domains: ['hr-vd12.example.com'],
      kind: 'INTERNAL',
      provisioningType: 'K5',
    });

    const accepted = await accept(proposed.proposalId, engIt1, {
      applicationId: hrPortal.applicationId,
      planId: hrPortal.planId,
      review: reviewBody({ securityEvidence: 'NONE' }),
    }).expect(200);
    expect(h.dataOf<{ proposal: ProposalWire }>(accepted).proposal.state).toBe('ACCEPTED');

    // Also verify KIND_MISMATCH on external proposal accepted with K5 plan:
    const extProposed = h.dataOf<{ proposal: ProposalWire }>(
      await propose(
        engHead,
        newAppBody({
          softwareName: 'InternalMismatch VD12',
          homepageUrl: 'https://internal-mismatch-vd12.example.com',
          internalSoftware: false,
        }),
      ).expect(201),
    ).proposal;
    const mismatchApp = await createCatalogApp({
      name: 'InternalMismatch VD12',
      domains: ['internal-mismatch-vd12.example.com'],
      kind: 'INTERNAL',
      provisioningType: 'K5',
    });
    const kindMismatch = await accept(extProposed.proposalId, engIt1, {
      applicationId: mismatchApp.applicationId,
      planId: mismatchApp.planId,
      review: reviewBody({ securityEvidence: 'NONE' }),
    }).expect(422);
    expect(h.codeOf(kindMismatch)).toBe('DEPARTMENT_SOFTWARE.KIND_MISMATCH');

    const reqRes = await h
      .submit({ planId: hrPortal.planId, businessReason: 'Need HR Portal access' }, engMember.account)
      .expect(201);
    const createdReq = h.dataOf<{ request: { branch: string; policy: { hasSpendStep: boolean } } }>(reqRes).request;
    expect(createdReq.branch).toBe('INTERNAL_FREE');
    expect(createdReq.policy.hasSpendStep).toBe(false);
  });

  it('VD-13: accepted paid K2 NEW_APPLICATION lets ENG employee submit case A PAID_IN_CATALOG request with spend step', async () => {
    const proposed = h.dataOf<{ proposal: ProposalWire }>(
      await propose(
        engHead,
        newAppBody({ softwareName: 'Linear VD13', homepageUrl: 'https://linear-vd13.example.com' }),
      ).expect(201),
    ).proposal;
    const linear = await createCatalogApp({
      name: 'Linear VD13',
      domains: ['linear-vd13.example.com'],
      kind: 'SAAS',
      provisioningType: 'K2',
      referencePriceMinor: 250000,
    });

    await accept(proposed.proposalId, engIt1, {
      applicationId: linear.applicationId,
      planId: linear.planId,
      review: reviewBody(),
    }).expect(200);

    const reqRes = await h
      .submit({ planId: linear.planId, businessReason: 'Issue tracking for engineering' }, engMember.account)
      .expect(201);
    const createdReq = h.dataOf<{ request: { branch: string; policy: { hasSpendStep: boolean } } }>(reqRes).request;
    expect(createdReq.branch).toBe('PAID_IN_CATALOG');
    expect(createdReq.policy.hasSpendStep).toBe(true);
  });

  it('VD-14: IT rejects PENDING NEW_APPLICATION with reason -> REJECTED and notifies head with softwareName', async () => {
    const proposed = h.dataOf<{ proposal: ProposalWire }>(
      await propose(
        engHead,
        newAppBody({ softwareName: 'Miro VD14', homepageUrl: 'https://miro-vd14.example.com' }),
      ).expect(201),
    ).proposal;

    const res = await reject(proposed.proposalId, engIt1, 'Use Figma instead').expect(200);
    const rejected = h.dataOf<{ proposal: ProposalWire }>(res).proposal;
    expect(rejected).toMatchObject({ state: 'REJECTED', applicationId: null });

    const told = await notices('DEPARTMENT_SOFTWARE_PROPOSAL_DECIDED', proposed.proposalId);
    expect(told.map((n) => n.recipient)).toEqual([engHead.employeeId]);
    expect(told[0].params).toMatchObject({
      decision: 'REJECTED',
      reason: 'Use Figma instead',
      applicationId: null,
      softwareName: 'Miro VD14',
    });
  });

  it('VD-15: two IT Admins accept the same NEW_APPLICATION concurrently -> one 200, one 409 PROPOSAL_NOT_PENDING', async () => {
    await request(h.server())
      .post(`/api/v1/departments/${eng.id}/it-substitutes`)
      .set({ Authorization: `Bearer ${h.admin}` })
      .send({ substituteEmployeeId: engIt2.employeeId, reason: 'Cover' })
      .expect(201);
    const proposed = h.dataOf<{ proposal: ProposalWire }>(
      await propose(
        engHead,
        newAppBody({ softwareName: 'Miro VD15', homepageUrl: 'https://miro-vd15.example.com' }),
      ).expect(201),
    ).proposal;
    const miro = await createCatalogApp({ name: 'Miro VD15', domains: ['miro-vd15.example.com'] });
    const body = { applicationId: miro.applicationId, planId: miro.planId, review: reviewBody() };

    const responses = await Promise.all([
      accept(proposed.proposalId, engIt1, body),
      accept(proposed.proposalId, engIt2, body),
    ]);

    const sorted = [...responses].sort((a, b) => a.status - b.status);
    expect(sorted.map((r) => r.status)).toEqual([200, 409]);
    expect(h.codeOf(sorted[1])).toBe('DEPARTMENT_SOFTWARE.PROPOSAL_NOT_PENDING');
  });
});
