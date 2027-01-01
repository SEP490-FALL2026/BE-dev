import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { ApiAccount } from '../../support/api-accounts';
import { insertPendingEvidence } from '../../support/evidence-file';
import { k1Checklist } from '../../support/k1-checklist';
import { ProvisioningEvidenceHarness } from '../../support/provisioning-evidence-harness';

const h = new ProvisioningEvidenceHarness();

describe('evidence of K1 revocation and access cut (integration, real PostgreSQL)', () => {
  let anotherIt: ApiAccount;

  beforeAll(async () => {
    await h.start();
    await h.ctx.sql.query(`UPDATE departments SET it_admin_employee_id = $2 WHERE id = $1`, [
      h.seed.departmentId,
      h.it1.employeeId,
    ]);
    anotherIt = await h.account('E-EVK-IT2', await h.person('E-EVK-IT2'), 'IT_ADMIN');
  }, 240000);
  afterAll(() => h.stop());

  const checkFileErrors = async (
    submit: (ids: string[]) => request.Test,
    purpose: 'PROVISIONING_EVIDENCE' | 'ACCESS_CUT_EVIDENCE',
  ) => {
    const unknown = await insertPendingEvidence(h.ctx.sql, {
      organizationId: h.seed.organizationId,
      appUserId: anotherIt.appUserId,
      purpose,
    });
    const foreignFile = await submit([unknown]).expect(422);
    expect(h.codeOf(foreignFile)).toBe('PROVISIONING_TASK.EVIDENCE_FILE_INVALID');
    expect(h.detailsOf(foreignFile)).toEqual({ problem: 'NOT_FOUND' });
    const tooMany = await submit(Array.from({ length: 4 }, () => randomUUID())).expect(422);
    expect(h.codeOf(tooMany)).toBe('PROVISIONING_TASK.EVIDENCE_FILE_INVALID');
    expect(h.detailsOf(tooMany)).toEqual({ problem: 'TOO_MANY' });
  };

  it('SPEC case 6: keeps completion and access-cut files on the same K1 task', async () => {
    const planId = await h.plan('K1');
    const assignmentId = await h.seat({ planId }, 'E-EV-K1');
    const { taskId } = await h.open(assignmentId, 'ABRUPT_DEPARTURE');
    await h.claim(taskId).expect(200);
    const completion = {
      completion: 'RENEWAL_CANCELLED',
      k1Checklist: k1Checklist('DEPARTURE'),
      paidThroughOn: h.inDays(36),
      accessState: 'UNTIL_PAID_END',
    };
    const missingCompletion = await h
      .revoked(taskId, { ...completion, evidence: 'Renewal cancelled', evidenceDocumentIds: [] })
      .expect(422);
    expect(h.codeOf(missingCompletion)).toBe('EVIDENCE_FILE_REQUIRED');
    expect(h.detailsOf(missingCompletion)).toEqual({
      field: 'evidenceDocumentIds',
      purpose: 'PROVISIONING_EVIDENCE',
      maxFiles: 3,
    });
    const revocationNotFound = await h.revoked(randomUUID(), { ...completion, evidenceDocumentIds: [] }).expect(404);
    expect(h.codeOf(revocationNotFound)).toBe('PROVISIONING_TASK.NOT_FOUND');
    await checkFileErrors(
      (evidenceDocumentIds) => h.revoked(taskId, { ...completion, evidenceDocumentIds }),
      'PROVISIONING_EVIDENCE',
    );
    const pdf = await h.uploaded();
    await h
      .revoked(taskId, {
        ...completion,
        evidenceDocumentIds: [pdf.id],
      })
      .expect(200);
    const accessCutOn = h.inDays(-3);
    const missingCut = await h
      .accessCut(taskId, { accessCutOn, evidence: 'Account locked', evidenceDocumentIds: [] })
      .expect(422);
    expect(h.codeOf(missingCut)).toBe('EVIDENCE_FILE_REQUIRED');
    expect(h.detailsOf(missingCut)).toEqual({
      field: 'evidenceDocumentIds',
      purpose: 'ACCESS_CUT_EVIDENCE',
      maxFiles: 3,
    });
    const cutNotFound = await h.accessCut(randomUUID(), { accessCutOn, evidenceDocumentIds: [] }).expect(404);
    expect(h.codeOf(cutNotFound)).toBe('PROVISIONING_TASK.NOT_FOUND');
    await checkFileErrors(
      (evidenceDocumentIds) => h.accessCut(taskId, { accessCutOn, evidenceDocumentIds }),
      'ACCESS_CUT_EVIDENCE',
    );
    const image = await h.uploaded(h.it1, {
      purpose: 'ACCESS_CUT_EVIDENCE',
      fileName: 'cut.png',
      contentType: 'image/png',
      sizeBytes: 2048,
    });
    await h.accessCut(taskId, { accessCutOn, evidenceDocumentIds: [image.id] }).expect(200);
    const response = await request(h.server())
      .get(`/api/v1/provisioning-tasks/${taskId}/evidence-files`)
      .set(h.as(h.it1))
      .expect(200);
    expect(h.dataOf<{ items: { id: string; stage: string }[] }>(response).items).toMatchObject([
      { id: pdf.id, stage: 'COMPLETION' },
      { id: image.id, stage: 'ACCESS_CUT' },
    ]);
    const events = await h.auditEvents('ProvisioningTask', taskId);
    expect(events.find((e) => e.action === 'PROVISIONING_TASK.REVOCATION_COMPLETED')?.after).toMatchObject({
      evidenceDocumentIds: [pdf.id],
    });
    expect(events.find((e) => e.action === 'PROVISIONING_TASK.ACCESS_CUT')?.after).toMatchObject({
      evidenceDocumentIds: [image.id],
    });
    expect(await h.assignmentRow(assignmentId)).toMatchObject({ valid_until: h.inDays(-3) });
    const files = (
      await h.ctx.sql.query(
        `SELECT id, status, provisioning_task_id FROM document_attachments WHERE id = ANY($1::uuid[])`,
        [[pdf.id, image.id]],
      )
    ).rows as { id: string; status: string; provisioning_task_id: string }[];
    expect(files).toHaveLength(2);
    for (const file of files) expect(file).toMatchObject({ status: 'READY', provisioning_task_id: taskId });
  });

  it('keeps K2 UNTIL_PAID_END forbidden and rolls its file back', async () => {
    const subscriptionId = await h.subscription(2, 'K2');
    const assignmentId = await h.seat({ subscriptionId }, 'E-EV-K2');
    const { taskId } = await h.open(assignmentId, 'MANAGER_NOT_NEEDED');
    await h.claim(taskId).expect(200);
    const file = await h.uploaded();
    const response = await h
      .revoked(taskId, {
        completion: 'RENEWAL_CANCELLED',
        evidence: 'Keep K2 rules',
        accessState: 'UNTIL_PAID_END',
        paidThroughOn: h.inDays(36),
        k1Checklist: k1Checklist('STILL_EMPLOYED'),
        evidenceDocumentIds: [file.id],
      })
      .expect(422);
    expect(h.codeOf(response)).toBe('PROVISIONING.COMPLETION_ROUTE_MISMATCH');
    expect(
      (await h.ctx.sql.query(`SELECT status, provisioning_task_id FROM document_attachments WHERE id = $1`, [file.id]))
        .rows[0],
    ).toEqual({ status: 'PENDING_ATTACH', provisioning_task_id: null });
    expect(
      (await h.auditEvents('ProvisioningTask', taskId)).some(
        (e) => e.action === 'PROVISIONING_TASK.REVOCATION_COMPLETED',
      ),
    ).toBe(false);
  });
});
