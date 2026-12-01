import { withSubstitute } from '../../support/it-substitute';
import { AccessRequestWire, Department, Person, RequestHarness } from '../../support/request-harness';

const h = new RequestHarness();

/**
 * Who fills the assessment of a proposal of new software (`QĐ-118d`, `QĐ-118e`, `QĐ-118g`): the IT Admin in charge of the department of the
 * person who asks, or the one the Super Admin appointed to stand in for them; any other IT Admin is refused. On real PostgreSQL.
 */
describe('the IT Admin who fills the assessment of a proposal (integration, real PostgreSQL)', () => {
  let design: Department;
  let head: Person;
  let designer: Person;
  let itInCharge: Person;
  let otherIt: Person;

  beforeAll(async () => {
    await h.start();
    design = await h.departmentWithUnit('P-ASD');
    const elsewhere = await h.departmentWithUnit('P-ASO');
    head = await h.staff(design, 'ASD-H1');
    designer = await h.staff(design, 'ASD-E1');
    otherIt = await h.staff(elsewhere, 'ASO-IT2', 'IT_ADMIN');
    itInCharge = { employeeId: h.it1.employeeId, account: h.it1 };
    await h.makeHead(design, head);
    await h.setItAdminInCharge(design, itInCharge);
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  it('is filled by the IT Admin in charge, or the one the Super Admin appointed to stand in, and the assignee need not be them', async () => {
    const proposed = await h.proposed(designer);
    await h.decide(proposed.id, { decision: 'APPROVE' }, head.account).expect(200);
    const refused = await h.saveAssessment(proposed.id, h.assessmentBody(), otherIt.account).expect(403);
    const [saved, done] = await withSubstitute(
      h,
      design.id,
      otherIt.employeeId,
      'Cover for the assessment',
      async () => [
        await h.saveAssessment(proposed.id, h.assessmentBody(), otherIt.account).expect(200),
        await h.completeAssessment(proposed.id, otherIt.account).expect(200),
      ],
    );

    expect(h.codeOf(refused)).toBe('ACCESS_REQUEST.ASSESSMENT_NOT_IN_CHARGE');
    expect(h.dataOf<{ assessment: { grantRevokeMethod: string } }>(saved).assessment.grantRevokeMethod).toBe(
      'Invite and remove by work email',
    );
    expect(h.dataOf<{ request: AccessRequestWire }>(done).request.state).toBe('AWAITING_SPEND_SUBMISSION');
    const events = await h.auditEvents('ACCESS_REQUEST', proposed.id);
    const completed = events.find((event) => event.action === 'ACCESS_REQUEST.ASSESSMENT_COMPLETED');
    expect(completed?.after).toMatchObject({ actingForAssignee: true, classification: 'PAID_LICENSED' });
  });
});
