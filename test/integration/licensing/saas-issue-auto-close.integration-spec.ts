import type { Person } from '../../support/request-harness';
import { MONDAY, SaasIssueHarness } from '../../support/saas-issue-harness';

const h = new SaasIssueHarness();

interface IssueRow {
  state: string;
  closed_at: Date | null;
  resolved_at: Date | null;
  resolution: string | null;
  assigned_it_admin_employee_id: string | null;
}

interface EntryRow {
  kind: string;
  author_role: string;
  from_state: string | null;
  to_state: string | null;
}

interface NoticeRow {
  recipient_employee_id: string;
  params: Record<string, unknown>;
}

/**
 * QĐ-108h: hourly sweep pass 4 auto-closes open SaaS issues whose right ended or whose reporter terminated,
 * including unassigned NEW issues (relaxed CHECK `saas_issues_assignee_when_handled`), without letting an unassigned
 * row abort the batch or enter IN_PROGRESS/other handled states.
 */
describe('SaaS issue auto-close sweep on real PostgreSQL (QĐ-108h)', () => {
  let figma: { subscriptionId: string };
  let it1: Person;
  let seq = 0;
  let restoreToday: (() => void) | undefined;

  const reporter = async (inCharge: Person | null) => {
    seq += 1;

    return h.reporterIn(`P-SAC${seq}`, inCharge, figma);
  };

  const issueRow = async (issueId: string): Promise<IssueRow> =>
    (
      await h.ctx.sql.query<IssueRow>(
        `SELECT state::text, closed_at, resolved_at, resolution, assigned_it_admin_employee_id
           FROM saas_issues WHERE id = $1`,
        [issueId],
      )
    ).rows[0];

  const entriesOf = async (issueId: string): Promise<EntryRow[]> =>
    (
      await h.ctx.sql.query<EntryRow>(
        `SELECT kind::text, author_role::text, from_state::text, to_state::text
           FROM saas_issue_entries WHERE issue_id = $1 ORDER BY created_at, id`,
        [issueId],
      )
    ).rows;

  const stateNoticesOf = async (issueId: string): Promise<NoticeRow[]> =>
    (
      await h.ctx.sql.query<NoticeRow>(
        `SELECT recipient_employee_id, params
           FROM in_app_notifications
          WHERE subject_id = $1 AND code = 'SAAS_ISSUE_STATE_CHANGED'
          ORDER BY created_at, id`,
        [issueId],
      )
    ).rows;

  const endAssignmentOn = (assignmentId: string, day: string) =>
    h.ctx.sql.query(`UPDATE license_assignments SET valid_until = $2::date WHERE id = $1`, [assignmentId, day]);

  beforeAll(async () => {
    await h.start();
    figma = { subscriptionId: await h.subscription(80, 'K2') };
    it1 = { employeeId: h.it1.employeeId, account: h.it1 };
  }, 300000);

  afterEach(() => {
    restoreToday?.();
    restoreToday = undefined;
  });

  afterAll(async () => {
    await h.stop();
  });

  it('VD-1: auto-closes an unassigned NEW issue when its right ends today, writing SYSTEM transition and no state-change notice', async () => {
    restoreToday = h.pretendToday(MONDAY);
    const { member, assignmentId } = await reporter(null);
    const created = await h.reported(member.account, assignmentId);
    expect(created.assignedItAdmin).toBeNull();

    await endAssignmentOn(assignmentId, MONDAY);
    const result = await h.sweepIssues();

    expect(result.closed).toBeGreaterThanOrEqual(1);
    const row = await issueRow(created.id);
    expect(row.state).toBe('CLOSED');
    expect(row.closed_at).not.toBeNull();
    expect(row.resolved_at).not.toBeNull();
    expect(row.resolution).toBe('Quyền đã kết thúc');
    expect(row.assigned_it_admin_employee_id).toBeNull();

    const entries = await entriesOf(created.id);
    expect(entries).toEqual([{ kind: 'TRANSITION', author_role: 'SYSTEM', from_state: 'NEW', to_state: 'CLOSED' }]);
    expect(await stateNoticesOf(created.id)).toEqual([]);
  });

  it('VD-2: auto-closes an assigned IN_PROGRESS issue when reporter is TERMINATED and notifies only the assigned IT Admin with REPORTER_LEFT', async () => {
    restoreToday = h.pretendToday(MONDAY);
    const { member, assignmentId } = await reporter(it1);
    const created = await h.reported(member.account, assignmentId);
    await h.moveIssue(created.id, { to: 'IN_PROGRESS' }, h.it1).expect(200);

    await h.ctx.sql.query(`UPDATE employees SET status = 'TERMINATED' WHERE id = $1`, [member.employeeId]);
    const result = await h.sweepIssues();

    expect(result.closed).toBeGreaterThanOrEqual(1);
    const row = await issueRow(created.id);
    expect(row.state).toBe('CLOSED');
    expect(row.closed_at).not.toBeNull();
    expect(row.resolved_at).not.toBeNull();
    expect(row.resolution).toBe('Người báo đã nghỉ việc');

    const autoNotices = (await stateNoticesOf(created.id)).filter((n) => n.params.trigger === 'REPORTER_LEFT');
    expect(autoNotices).toHaveLength(1);
    expect(autoNotices[0].recipient_employee_id).toBe(it1.employeeId);
    expect(autoNotices.some((n) => n.recipient_employee_id === member.employeeId)).toBe(false);
  });

  it('VD-3 & VD-4: closes both an earlier unassigned issue and a later assigned issue in one pass, and a second sweep is idempotent', async () => {
    restoreToday = h.pretendToday(MONDAY);
    const first = await reporter(null);
    const second = await reporter(it1);
    const unassignedIssue = await h.reported(first.member.account, first.assignmentId);
    const assignedIssue = await h.reported(second.member.account, second.assignmentId);

    await endAssignmentOn(first.assignmentId, MONDAY);
    await endAssignmentOn(second.assignmentId, MONDAY);

    const pass1 = await h.sweepIssues();
    expect(pass1.closed).toBeGreaterThanOrEqual(2);
    expect((await issueRow(unassignedIssue.id)).state).toBe('CLOSED');
    expect((await issueRow(assignedIssue.id)).state).toBe('CLOSED');

    const entries1 = await entriesOf(unassignedIssue.id);
    const entries2 = await entriesOf(assignedIssue.id);
    const notices1 = await stateNoticesOf(unassignedIssue.id);
    const notices2 = await stateNoticesOf(assignedIssue.id);

    // VD-4: immediate second sweep changes nothing and adds no entry or notice.
    const pass2 = await h.sweepIssues();
    expect(pass2.closed).toBe(0);
    expect(await entriesOf(unassignedIssue.id)).toEqual(entries1);
    expect(await entriesOf(assignedIssue.id)).toEqual(entries2);
    expect(await stateNoticesOf(unassignedIssue.id)).toEqual(notices1);
    expect(await stateNoticesOf(assignedIssue.id)).toEqual(notices2);
  });

  it('VD-5: unassigned issue still cannot transition to IN_PROGRESS via SQL (23514)', async () => {
    restoreToday = h.pretendToday(MONDAY);
    const { member, assignmentId } = await reporter(null);
    const created = await h.reported(member.account, assignmentId);

    await expect(
      h.ctx.sql.query(`UPDATE saas_issues SET state = 'IN_PROGRESS' WHERE id = $1`, [created.id]),
    ).rejects.toMatchObject({ code: '23514' });
  });
});
