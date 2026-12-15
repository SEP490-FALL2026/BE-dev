import request from 'supertest';
import { TransferRevocationService } from '../../../src/modules/personnel/transfer-effect/transfer-revocation.service';
import type { ApiAccount } from '../../support/api-accounts';
import { insertPendingEvidence } from '../../support/evidence-file';
import { OffboardingHarness } from '../../support/offboarding-harness';
import { pretendBusinessToday } from '../../support/pretend-today';
import { handOthersToSecondItAdmin } from '../../support/second-it-admin';

const h = new OffboardingHarness();
const DAY_T2 = '2026-12-14';
h.year = 2026;
h.next = 2027;
h.today = () => DAY_T2;
const M = 1_000_000;

/**
 * VD A-16 (SPEC 0.10 §3.5): After R-49 removal, a transferred employee still holding an old-department seat while
 * its TRANSFER revocation task is open is refused with ALREADY_HOLDS_ACCESS; once IT completes the revocation, a
 * fresh request in the new department is accepted with limitExemption = null.
 */
describe('transfer re-request after revocation (VD A-16, integration, real PostgreSQL)', () => {
  let figmaSub: string;
  let figmaPlan: string;
  let it2: ApiAccount;

  beforeAll(async () => {
    await h.start();
    await h.enforceRequestLimits();
    pretendBusinessToday(h.ctx.app, DAY_T2);
    await h.withApprover();
    figmaSub = await h.subscription(20, 'K2');
    figmaPlan = await h.planOf(figmaSub);
    it2 = await handOthersToSecondItAdmin(h);
  }, 300000);

  afterAll(async () => {
    await h.stop();
  });

  it('VD A-16: refuses request for Figma while TRANSFER revocation is open, then accepts with limitExemption = null once IT completes it', async () => {
    const eng = await h.departmentWithHead('P-A16-ENG');
    const des = await h.departmentWithHead('P-A16-DES');
    await h.setItAdminInCharge(eng.department, { employeeId: h.it1.employeeId, account: h.it1 });
    await h.setItAdminInCharge(des.department, { employeeId: it2.employeeId, account: it2 });
    await h.budgetFor(eng, { total: 200 * M, year: 2026 });
    await h.budgetFor(des, { total: 200 * M, year: 2026 });
    await h.ctx.sql.query(`UPDATE employee_placements SET valid_from = '2026-01-05' WHERE employee_id = $1`, [
      eng.member.employeeId,
    ]);
    const code = (
      await h.ctx.sql.query<{ employee_code: string }>(`SELECT employee_code FROM employees WHERE id = $1`, [
        eng.member.employeeId,
      ])
    ).rows[0].employee_code;

    const seatId = await h.seatOf(eng.member, { subscriptionId: figmaSub }, code);
    await h.moveToday(eng.member, des.department);
    await h.ctx.app.get(TransferRevocationService, { strict: false }).sweep(new Date(`${DAY_T2}T12:00:00Z`));

    const { rows: revTasks } = await h.ctx.sql.query<{ id: string }>(
      `SELECT id FROM provisioning_tasks WHERE assignment_id = $1 AND kind = 'REVOKE' AND revocation_source = 'TRANSFER'`,
      [seatId],
    );
    expect(revTasks).toHaveLength(1);
    const revokeTaskId = revTasks[0].id;

    // 1) Request while TRANSFER revocation is still open -> 409 ALREADY_HOLDS_ACCESS
    const refused = await request(h.server())
      .post('/api/v1/access-requests')
      .set(h.as(eng.member.account))
      .send({
        planId: figmaPlan,
        businessReason: 'Need Figma in DES before revocation completes',
        ...h.endDated({}),
      })
      .expect(409);
    expect(h.codeOf(refused)).toBe('ACCESS_REQUEST.ALREADY_HOLDS_ACCESS');

    // 2) IT DES completes the TRANSFER revocation task
    await h.claim(revokeTaskId, it2).expect(200);
    await request(h.server())
      .post(`/api/v1/provisioning-tasks/${revokeTaskId}/revocation-completion`)
      .set(h.as(it2))
      .send({
        evidenceDocumentIds: [
          await insertPendingEvidence(h.ctx.sql, {
            organizationId: h.seed.organizationId,
            appUserId: it2.appUserId,
            purpose: 'PROVISIONING_EVIDENCE',
          }),
        ],
        completion: 'ACCOUNT_REMOVED',
        evidence: 'Removed old ENG Figma access',
      })
      .expect(200);

    // 3) Re-request in DES succeeds with limitExemption = null
    const accepted = await request(h.server())
      .post('/api/v1/access-requests')
      .set(h.as(eng.member.account))
      .send({
        planId: figmaPlan,
        businessReason: 'Need Figma in DES after revocation completes',
        ...h.endDated({}),
      })
      .expect(201);
    const createdId = h.dataOf<{ request: { id: string } }>(accepted).request.id;

    const { rows: reqRows } = await h.ctx.sql.query<{ limit_exemption: string | null }>(
      `SELECT limit_exemption FROM access_requests WHERE id = $1`,
      [createdId],
    );
    expect(reqRows).toEqual([{ limit_exemption: null }]);
  }, 180_000);
});
