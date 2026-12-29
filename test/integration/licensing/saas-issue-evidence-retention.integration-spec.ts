import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { ObjectStorageUnavailableError } from '../../../src/infrastructure/object-storage/object-storage.errors';
import { SaasIssueEvidenceRetentionService } from '../../../src/modules/licensing/saas-issue/evidence-retention/saas-issue-evidence-retention.service';
import { insertPendingEvidence } from '../../support/evidence-file';
import type { Person } from '../../support/request-harness';
import { MONDAY, SaasIssueHarness } from '../../support/saas-issue-harness';

const h = new SaasIssueHarness();

describe('SaaS issue evidence retention (integration, real PostgreSQL, VD-J3..J3d)', () => {
  let figma: { subscriptionId: string };
  let it1: Person;
  let seq = 0;
  let restoreToday: (() => void) | undefined;

  const DAY_MS = 86_400_000;
  const issueLink = (issueId: string, fileId: string, account = it1.account) =>
    request(h.server()).post(`/api/v1/saas-issues/${issueId}/evidence-files/${fileId}/links`).set(h.as(account)).send();

  const reporter = async () => {
    seq += 1;
    return h.reporterIn(`P-RET${seq}`, it1, figma);
  };

  const takeEvidence = async () => {
    const id = await insertPendingEvidence(h.ctx.sql, {
      organizationId: h.seed.organizationId,
      appUserId: it1.account.appUserId,
      purpose: 'SAAS_ISSUE_EVIDENCE',
    });
    const key = `evidence-fixtures/final/${id}`;
    h.storage.put(key, { content: Buffer.from('proof-bytes'), contentLength: 11, contentType: 'application/pdf' });
    return { id, key };
  };

  const sweepAt = (daysAhead: number) =>
    h.ctx.app
      .get(SaasIssueEvidenceRetentionService, { strict: false })
      .sweep(new Date(Date.now() + daysAhead * DAY_MS));

  beforeAll(async () => {
    await h.start();
    figma = { subscriptionId: await h.subscription(80, 'K2') };
    it1 = { employeeId: h.it1.employeeId, account: h.it1 };
  }, 300000);

  afterEach(() => {
    h.storage.beforeCall = undefined;
    restoreToday?.();
    restoreToday = undefined;
  });

  afterAll(async () => {
    await h.stop();
  });

  it('VD-J3: expires closed issue files at >= 90 days, removes from storage & evidence endpoints, keeps issue/history & newer files', async () => {
    restoreToday = h.pretendToday(MONDAY);
    const { member, assignmentId } = await reporter();
    const older = await h.reported(member.account, assignmentId);
    const newer = await h.reported(member.account, assignmentId);

    const oldF1 = await takeEvidence();
    const oldF2 = await takeEvidence();
    const newF = await takeEvidence();

    await h.moveIssue(older.id, { to: 'IN_PROGRESS' }, it1.account).expect(200);
    await h
      .moveIssue(
        older.id,
        { to: 'RESOLVED', resolution: 'Fixed', evidenceDocumentIds: [oldF1.id, oldF2.id] },
        it1.account,
      )
      .expect(200);
    await h.moveIssue(newer.id, { to: 'IN_PROGRESS' }, it1.account).expect(200);
    await h
      .moveIssue(newer.id, { to: 'RESOLVED', resolution: 'Fixed later', evidenceDocumentIds: [newF.id] }, it1.account)
      .expect(200);

    // Close older first at `now`, then close newer at `now + 5d` (no post-close SQL update needed).
    await h.ctx.sql.query(`UPDATE saas_issues SET reopen_until = '2026-12-01'::date WHERE id = $1`, [older.id]);
    await h.sweepIssues(new Date());
    await h.ctx.sql.query(`UPDATE saas_issues SET reopen_until = '2026-12-01'::date WHERE id = $1`, [newer.id]);
    await h.sweepIssues(new Date(Date.now() + 5 * DAY_MS));

    // At 89 days after older.closed_at: nothing expires yet (threshold is 90 days).
    const day89 = await sweepAt(89);
    expect(day89.deleted).toBe(0);
    expect(h.storage.objects.has(oldF1.key)).toBe(true);

    // At 90 days after older.closed_at (only 85 days after newer.closed_at): older expires, newer stays READY.
    const day90 = await sweepAt(90);
    expect(day90.deleted).toBeGreaterThanOrEqual(2);
    expect(h.storage.objects.has(oldF1.key)).toBe(false);
    expect(h.storage.objects.has(oldF2.key)).toBe(false);
    expect(h.storage.objects.has(newF.key)).toBe(true);

    const { rows: docRows } = await h.ctx.sql.query<{ id: string; status: string }>(
      `SELECT id, status::text AS status FROM document_attachments WHERE id = ANY($1::uuid[])`,
      [[oldF1.id, oldF2.id, newF.id]],
    );
    const byId = new Map(docRows.map((r) => [r.id, r.status]));
    expect(byId.get(oldF1.id)).toBe('EXPIRED');
    expect(byId.get(oldF2.id)).toBe('EXPIRED');
    expect(byId.get(newF.id)).toBe('READY');

    // Audit recorded DOCUMENT.EXPIRED for expired files.
    const { rows: auditRows } = await h.ctx.sql.query<{ resource_id: string }>(
      `SELECT resource_id FROM audit_events WHERE action = 'DOCUMENT.EXPIRED' AND resource_id = ANY($1::text[])`,
      [[oldF1.id, oldF2.id]],
    );
    expect(auditRows.map((r) => r.resource_id).sort()).toEqual([oldF1.id, oldF2.id].sort());

    // Issue and entries remain readable; expired evidence files are omitted from list and download link refuses.
    await h.readIssue(older.id, it1.account).expect(200);
    expect((await h.entriesOf(older.id, it1.account)).length).toBeGreaterThanOrEqual(2);
    expect(h.dataOf<{ items: unknown[] }>(await h.issueEvidence(older.id, it1.account).expect(200)).items).toEqual([]);
    await issueLink(older.id, oldF1.id, it1.account).expect(404);
    expect(
      h
        .dataOf<{ items: { id: string }[] }>(await h.issueEvidence(newer.id, it1.account).expect(200))
        .items.map((i) => i.id),
    ).toEqual([newF.id]);
  });

  it('VD-J3b: reopened and re-resolved issue uses closed_at, not first resolved_at', async () => {
    restoreToday = h.pretendToday(MONDAY);
    const { member, assignmentId } = await reporter();
    const issue = await h.reported(member.account, assignmentId);
    const firstFile = await takeEvidence();
    const secondFile = await takeEvidence();

    await h.moveIssue(issue.id, { to: 'IN_PROGRESS' }, it1.account).expect(200);
    await h
      .moveIssue(
        issue.id,
        { to: 'RESOLVED', resolution: 'First try', evidenceDocumentIds: [firstFile.id] },
        it1.account,
      )
      .expect(200);
    // Reopening already transitions the issue back to IN_PROGRESS.
    await h.reopenIssue(issue.id, { reason: 'Still broken' }, member.account).expect(200);
    await h
      .moveIssue(
        issue.id,
        { to: 'RESOLVED', resolution: 'Second try', evidenceDocumentIds: [secondFile.id] },
        it1.account,
      )
      .expect(200);

    await h.ctx.sql.query(`UPDATE saas_issues SET reopen_until = '2026-12-01'::date WHERE id = $1`, [issue.id]);
    await h.sweepIssues(new Date(Date.now() + 86 * DAY_MS));

    // At +92d: resolved_at was > 90 days ago, but closed_at was only 6 days ago (+86d), so files stay READY.
    await sweepAt(92);
    expect(h.storage.objects.has(firstFile.key)).toBe(true);
    expect(h.storage.objects.has(secondFile.key)).toBe(true);
  });

  it('VD-J3c: expires DUPLICATE issue evidence at >= 90 days from DUPLICATE transition while keeping the issue', async () => {
    restoreToday = h.pretendToday(MONDAY);
    const { member, assignmentId } = await reporter();
    const original = await h.reported(member.account, assignmentId);
    const duplicate = await h.reported(member.account, assignmentId);
    const dupFile = await takeEvidence();

    await h
      .duplicateIssue(
        duplicate.id,
        { ofIssueId: original.id, reason: 'Same root cause', evidenceDocumentIds: [dupFile.id] },
        it1.account,
      )
      .expect(200);

    await sweepAt(91);
    expect(h.storage.objects.has(dupFile.key)).toBe(false);
    const { rows } = await h.ctx.sql.query<{ status: string }>(
      `SELECT status::text AS status FROM document_attachments WHERE id = $1`,
      [dupFile.id],
    );
    expect(rows[0].status).toBe('EXPIRED');
    await h.readIssue(duplicate.id, it1.account).expect(200);
  });

  it('SPEC J3: uses organization calendar-day boundary so a file attached at 10:00 on day D expires at 08:00 on D+90 and stays on D+89', async () => {
    restoreToday = h.pretendToday(MONDAY);
    const { member, assignmentId } = await reporter();
    const original = await h.reported(member.account, assignmentId);
    const duplicate = await h.reported(member.account, assignmentId);
    const dupFile = await takeEvidence();
    const dayDAt10Ict = '2026-09-01T03:00:00.000Z';

    await h.ctx.sql.query(
      `UPDATE saas_issues SET state = 'DUPLICATE', duplicate_of_id = $2, duplicate_reason = 'Boundary check' WHERE id = $1`,
      [duplicate.id, original.id],
    );
    await h.ctx.sql.query(
      `INSERT INTO saas_issue_entries (id, issue_id, kind, author_employee_id, author_role, from_state, to_state, created_at)
       VALUES ($1, $2, 'TRANSITION', $3, 'IT_ADMIN', 'NEW', 'DUPLICATE', $4::timestamptz)`,
      [randomUUID(), duplicate.id, it1.employeeId, dayDAt10Ict],
    );
    await h.ctx.sql.query(
      `UPDATE document_attachments
          SET status = 'READY', evidence_owner_kind = 'SAAS_ISSUE', evidence_owner_id = $2, attached_at = $3::timestamptz
        WHERE id = $1`,
      [dupFile.id, duplicate.id, dayDAt10Ict],
    );

    const retention = h.ctx.app.get(SaasIssueEvidenceRetentionService, { strict: false });

    // D + 89 at 08:00 Asia/Ho_Chi_Minh -> still before day 90, file stays.
    await retention.sweep(new Date('2026-11-29T01:00:00.000Z'));
    expect(h.storage.objects.has(dupFile.key)).toBe(true);
    const { rows: beforeRows } = await h.ctx.sql.query<{ status: string }>(
      `SELECT status::text AS status FROM document_attachments WHERE id = $1`,
      [dupFile.id],
    );
    expect(beforeRows[0].status).toBe('READY');

    // D + 90 at 08:00 Asia/Ho_Chi_Minh -> elapsed by calendar day, file expires.
    await retention.sweep(new Date('2026-11-30T01:00:00.000Z'));
    expect(h.storage.objects.has(dupFile.key)).toBe(false);
    const { rows: afterRows } = await h.ctx.sql.query<{ status: string }>(
      `SELECT status::text AS status FROM document_attachments WHERE id = $1`,
      [dupFile.id],
    );
    expect(afterRows[0].status).toBe('EXPIRED');
  });

  it('VD-J3d: continues past object storage failure on one file and expires it on subsequent sweep once storage recovers', async () => {
    restoreToday = h.pretendToday(MONDAY);
    const { member, assignmentId } = await reporter();
    const issue = await h.reported(member.account, assignmentId);
    const f1 = await takeEvidence();
    const f2 = await takeEvidence();

    await h.moveIssue(issue.id, { to: 'IN_PROGRESS' }, it1.account).expect(200);
    await h
      .moveIssue(issue.id, { to: 'RESOLVED', resolution: 'Done', evidenceDocumentIds: [f1.id, f2.id] }, it1.account)
      .expect(200);
    await h.ctx.sql.query(`UPDATE saas_issues SET reopen_until = '2026-12-01'::date WHERE id = $1`, [issue.id]);
    await h.sweepIssues(new Date());

    h.storage.beforeCall = (call, key) => {
      if (call === 'delete' && key === f2.key) throw new ObjectStorageUnavailableError();
    };
    await sweepAt(91);
    expect(h.storage.objects.has(f1.key)).toBe(false);
    expect(h.storage.objects.has(f2.key)).toBe(true);
    expect(
      h
        .dataOf<{ items: { id: string }[] }>(await h.issueEvidence(issue.id, it1.account).expect(200))
        .items.map((i) => i.id),
    ).toEqual([f2.id]);
    await issueLink(issue.id, f2.id, it1.account).expect(200);

    // Storage recovers -> next sweep expires f2 as well.
    h.storage.beforeCall = undefined;
    await sweepAt(92);
    expect(h.storage.objects.has(f2.key)).toBe(false);
    expect(h.dataOf<{ items: unknown[] }>(await h.issueEvidence(issue.id, it1.account).expect(200)).items).toEqual([]);
  });

  it('DB guard refuses READY -> EXPIRED for non-SAAS_ISSUE_EVIDENCE and refuses mutating owner or key on READY -> EXPIRED', async () => {
    const provId = await insertPendingEvidence(h.ctx.sql, {
      organizationId: h.seed.organizationId,
      appUserId: it1.account.appUserId,
      purpose: 'PROVISIONING_EVIDENCE',
    });
    const rep = await reporter();
    const taskId = await h.openGrantTask(rep.assignmentId);
    await h.ctx.sql.query(
      `UPDATE document_attachments SET status = 'READY', provisioning_task_id = $2, attached_at = now() WHERE id = $1`,
      [provId, taskId],
    );
    await expect(
      h.ctx.sql.query(`UPDATE document_attachments SET status = 'EXPIRED' WHERE id = $1`, [provId]),
    ).rejects.toMatchObject({ code: '55000' });

    const issue = await h.reported(rep.member.account, rep.assignmentId);
    const ev = await takeEvidence();
    await h.ctx.sql.query(
      `UPDATE document_attachments SET status = 'READY', evidence_owner_kind = 'SAAS_ISSUE', evidence_owner_id = $2, attached_at = now() WHERE id = $1`,
      [ev.id, issue.id],
    );
    await expect(
      h.ctx.sql.query(`UPDATE document_attachments SET status = 'EXPIRED', evidence_owner_id = $2 WHERE id = $1`, [
        ev.id,
        randomUUID(),
      ]),
    ).rejects.toMatchObject({ code: '55000' });
    await expect(
      h.ctx.sql.query(`UPDATE document_attachments SET status = 'EXPIRED', attached_at = NULL WHERE id = $1`, [ev.id]),
    ).rejects.toMatchObject({ code: '55000' });
  });
});
