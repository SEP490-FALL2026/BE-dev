import { randomUUID } from 'node:crypto';
import { insertPendingEvidence } from '../../support/evidence-file';
import { ProvisioningHarness } from '../../support/provisioning-harness';

describe('provisioning evidence fixtures (integration, real PostgreSQL)', () => {
  const h = new ProvisioningHarness();

  beforeAll(() => h.start(), 240000);
  afterAll(() => h.stop());

  it('completes with one document from the acting account and preserves an explicitly empty list', async () => {
    const subscriptionId = await h.subscription(1, 'K2');
    const task = await h.granted(h.employee.employeeId, await h.planOf(subscriptionId), { subscriptionId });
    await h.claim(task.id).expect(200);

    const refused = await h.complete(task.id, { evidenceDocumentIds: [] }).expect(422);
    expect(h.codeOf(refused)).toBe('EVIDENCE_FILE_REQUIRED');
    expect(h.detailsOf(refused)).toEqual({
      field: 'evidenceDocumentIds',
      purpose: 'PROVISIONING_EVIDENCE',
      maxFiles: 3,
    });

    const notesOnly = await h
      .complete(task.id, { evidence: 'Checked the workspace', evidenceDocumentIds: [] })
      .expect(422);
    expect(h.codeOf(notesOnly)).toBe('EVIDENCE_FILE_REQUIRED');
    const notFound = await h.complete(randomUUID(), { evidenceDocumentIds: [] }).expect(404);
    expect(h.codeOf(notFound)).toBe('PROVISIONING_TASK.NOT_FOUND');
    const excess = await h
      .complete(task.id, { evidenceDocumentIds: Array.from({ length: 4 }, () => randomUUID()) })
      .expect(422);
    expect(h.codeOf(excess)).toBe('PROVISIONING_TASK.EVIDENCE_FILE_INVALID');
    expect(h.detailsOf(excess)).toEqual({ problem: 'TOO_MANY' });
    const wrongPurpose = await insertPendingEvidence(h.ctx.sql, {
      organizationId: h.seed.organizationId,
      appUserId: h.it1.appUserId,
      purpose: 'DEVICE_EVIDENCE',
    });
    const mismatch = await h.complete(task.id, { evidenceDocumentIds: [wrongPurpose] }).expect(422);
    expect(h.codeOf(mismatch)).toBe('PROVISIONING_TASK.EVIDENCE_FILE_INVALID');
    expect(h.detailsOf(mismatch)).toEqual({ problem: 'PURPOSE_MISMATCH' });

    await h.complete(task.id, {}).expect(200);
    const { rows } = await h.ctx.sql.query(
      `SELECT purpose, status, uploaded_by_app_user_id FROM document_attachments WHERE provisioning_task_id = $1`,
      [task.id],
    );
    expect(rows).toEqual([
      { purpose: 'PROVISIONING_EVIDENCE', status: 'READY', uploaded_by_app_user_id: h.it1.appUserId },
    ]);
  });
});
