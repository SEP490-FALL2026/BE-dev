import request from 'supertest';
import { withSubstitute } from '../../support/it-substitute';
import type { Person } from '../../support/request-harness';
import { MONDAY, SaasIssueHarness } from '../../support/saas-issue-harness';

const h = new SaasIssueHarness();
const WEDNESDAY = '2026-12-09';

interface Notice {
  recipient_employee_id: string;
  subject_type: string | null;
  subject_id: string | null;
  event_key: string;
  params: Record<string, unknown>;
}

/**
 * The IT Admin a report of an error in a SaaS right is given to is told when it is sent and, once, when its day to be taken up passed
 * (`FR-2.15`, `QĐ-108f`). Nobody else is: not the head of the department, who does not read what the report says, and not the person who
 * made the report when they are the IT Admin it is given to. A change of state is told to the other party (the reporter when an IT Admin moved the report or the pass closed it, the IT Admin when the reporter answered or reopened) and never to who made it. A notice says what the report is about by id and code, never what was written.
 */
describe('the notices of the reports of SaaS errors, over PostgreSQL (FX-T4a, FX-T4b)', () => {
  let it1: Person;
  let restoreToday: (() => void) | undefined;
  let seq = 0;
  let figma: { subscriptionId: string };

  const noticesAbout = async (issueId: string, code: string): Promise<Notice[]> =>
    (
      await h.ctx.sql.query<Notice>(
        `SELECT recipient_employee_id, subject_type, subject_id::text, event_key, params
           FROM in_app_notifications WHERE subject_id = $1 AND code = $2 ORDER BY created_at, id`,
        [issueId, code],
      )
    ).rows;

  const applicationOf = async (assignmentId: string): Promise<string> =>
    (
      await h.ctx.sql.query<{ application_id: string }>(
        `SELECT p.application_id FROM license_assignments a JOIN plans p ON p.id = a.plan_id WHERE a.id = $1`,
        [assignmentId],
      )
    ).rows[0].application_id;

  const reporter = async (inCharge: Person | null = it1) => {
    seq += 1;

    return h.reporterIn(`P-SN${seq}`, inCharge, figma);
  };

  beforeAll(async () => {
    await h.start();
    it1 = { employeeId: h.it1.employeeId, account: h.it1 };
    figma = { subscriptionId: await h.subscription(80, 'K2') };
  }, 300000);

  afterEach(() => {
    restoreToday?.();
    restoreToday = undefined;
  });

  afterAll(async () => {
    await h.stop();
  });

  describe('SAAS_ISSUE_SUBMITTED', () => {
    it('tells the IT Admin it is given to once, with the ids and kinds of the report and nothing it says', async () => {
      restoreToday = h.pretendToday(MONDAY);
      const { member, assignmentId } = await reporter();

      const issue = await h.reported(member.account, assignmentId, { description: 'Secret hunter2 is in this text' });

      const notices = await noticesAbout(issue.id, 'SAAS_ISSUE_SUBMITTED');
      expect(notices).toHaveLength(1);
      expect(notices[0]).toMatchObject({
        recipient_employee_id: it1.employeeId,
        subject_type: 'SAAS_ISSUE',
        event_key: `SAAS_ISSUE_SUBMITTED:${issue.id}`,
        params: {
          issueId: issue.id,
          issueCode: issue.code,
          category: 'NO_ACCESS',
          impact: 'UNUSABLE',
          applicationId: await applicationOf(assignmentId),
        },
      });
      expect(Object.keys(notices[0].params).sort()).toEqual(
        ['applicationId', 'category', 'impact', 'issueCode', 'issueId'].sort(),
      );
      expect(JSON.stringify(notices[0].params)).not.toContain('hunter2');
    });

    it('tells nobody else: not the head of the department, not the reporter', async () => {
      restoreToday = h.pretendToday(MONDAY);
      const { member, assignmentId } = await reporter();

      const issue = await h.reported(member.account, assignmentId);

      expect((await noticesAbout(issue.id, 'SAAS_ISSUE_SUBMITTED')).map((row) => row.recipient_employee_id)).toEqual([
        it1.employeeId,
      ]);
    });

    it('does not tell an IT Admin who reports for themselves, and the report is still made', async () => {
      restoreToday = h.pretendToday(MONDAY);
      seq += 1;
      const department = await h.departmentWithUnit(`P-SN${seq}`);
      const self = await h.staff(department, `SN-IT${seq}`, 'IT_ADMIN');
      await h.setItAdminInCharge(department, self);
      const assignmentId = await h.seatOf(self, figma);

      const issue = await h.reported(self.account, assignmentId);

      expect(issue.assignedItAdmin?.employeeId).toBe(self.employeeId);
      expect(await noticesAbout(issue.id, 'SAAS_ISSUE_SUBMITTED')).toEqual([]);
    });

    it('tells the appointed substitute when nobody is in charge, and tells Super Admin when no one acts', async () => {
      restoreToday = h.pretendToday(MONDAY);
      const { department, member, assignmentId } = await reporter(null);

      const awaiting = await h.reported(member.account, assignmentId);
      expect(awaiting.assignedItAdmin).toBeNull();
      expect(await noticesAbout(awaiting.id, 'SAAS_ISSUE_SUBMITTED')).toEqual([]);
      const superAdminNotices = await noticesAbout(awaiting.id, 'SAAS_ISSUE_AWAITING_ASSIGNEE');
      expect(superAdminNotices).toHaveLength(1);
      expect(superAdminNotices[0].event_key).toBe(`saasIssueAwaitingAssignee:${awaiting.id}`);

      const cover = h.dataOf<{ substitute: { id: string } }>(
        await request(h.server())
          .post(`/api/v1/departments/${department.id}/it-substitutes`)
          .set({ Authorization: `Bearer ${h.admin}` })
          .send({ substituteEmployeeId: it1.employeeId, reason: 'Temporary cover' })
          .expect(201),
      ).substitute.id;
      try {
        const assigned = await h.reported(member.account, assignmentId);
        expect(assigned.assignedByFallback).toBe(true);
        const notices = await noticesAbout(assigned.id, 'SAAS_ISSUE_SUBMITTED');
        expect(notices.map((row) => row.recipient_employee_id)).toEqual([assigned.assignedItAdmin?.employeeId]);
      } finally {
        await request(h.server())
          .post(`/api/v1/department-it-substitutes/${cover}/end`)
          .set({ Authorization: `Bearer ${h.admin}` })
          .expect(201);
      }
    });
  });

  describe('SAAS_ISSUE_RESPONSE_OVERDUE', () => {
    it('tells the IT Admin it is given to once when the day to take it up passed, and not again', async () => {
      restoreToday = h.pretendToday(MONDAY);
      const { member, assignmentId } = await reporter();
      const issue = await h.reported(member.account, assignmentId);
      restoreToday();
      restoreToday = h.pretendToday(WEDNESDAY);

      await h.sweepIssues();
      await h.sweepIssues();

      const notices = await noticesAbout(issue.id, 'SAAS_ISSUE_RESPONSE_OVERDUE');
      expect(notices).toHaveLength(1);
      expect(notices[0]).toMatchObject({
        recipient_employee_id: it1.employeeId,
        subject_type: 'SAAS_ISSUE',
        event_key: `SAAS_ISSUE_RESPONSE_OVERDUE:${issue.id}`,
        params: { issueId: issue.id, issueCode: issue.code, responseDueOn: '2026-12-08' },
      });
      expect(Object.keys(notices[0].params).sort()).toEqual(['issueCode', 'issueId', 'responseDueOn']);
    });

    it('tells nobody of a report that was taken up in time', async () => {
      restoreToday = h.pretendToday(MONDAY);
      const { member, assignmentId } = await reporter();
      const issue = await h.reported(member.account, assignmentId);
      await h.moveIssue(issue.id, { to: 'IN_PROGRESS' }).expect(200);
      restoreToday();
      restoreToday = h.pretendToday(WEDNESDAY);

      await h.sweepIssues();

      expect(await noticesAbout(issue.id, 'SAAS_ISSUE_RESPONSE_OVERDUE')).toEqual([]);
    });
  });

  describe('SAAS_ISSUE_STATE_CHANGED', () => {
    const lastEntryId = async (issueId: string): Promise<string> =>
      (
        await h.ctx.sql.query<{ id: string }>(
          `SELECT id FROM saas_issue_entries WHERE issue_id = $1 ORDER BY created_at DESC, id DESC LIMIT 1`,
          [issueId],
        )
      ).rows[0].id;

    const changes = (issueId: string) => noticesAbout(issueId, 'SAAS_ISSUE_STATE_CHANGED');

    it('tells the reporter, once and with the states, when the IT Admin takes the report up, asks them or resolves it', async () => {
      restoreToday = h.pretendToday(MONDAY);
      const { member, assignmentId } = await reporter();
      const issue = await h.reported(member.account, assignmentId);
      await h.moveIssue(issue.id, { to: 'IN_PROGRESS' }).expect(200);
      await h.moveIssue(issue.id, { to: 'WAITING_REPORTER', message: 'Which account?' }).expect(200);
      const askedEntry = await lastEntryId(issue.id);
      await h.addIssueMessage(issue.id, { body: 'This one' }, member.account).expect(201);
      await h.moveIssue(issue.id, { to: 'RESOLVED', resolution: 'Invitation sent again' }).expect(200);
      const resolvedEntry = await lastEntryId(issue.id);

      const notices = (await changes(issue.id)).filter((row) => row.params.trigger === 'IT_ACTION');

      expect(notices.map((row) => [row.params.fromState, row.params.toState])).toEqual([
        ['NEW', 'IN_PROGRESS'],
        ['IN_PROGRESS', 'WAITING_REPORTER'],
        ['IN_PROGRESS', 'RESOLVED'],
      ]);
      expect(notices.every((row) => row.recipient_employee_id === member.employeeId)).toBe(true);
      expect(notices[1]).toMatchObject({
        subject_type: 'SAAS_ISSUE',
        event_key: `SAAS_ISSUE_STATE_CHANGED:${askedEntry}`,
        params: {
          issueId: issue.id,
          issueCode: issue.code,
          fromState: 'IN_PROGRESS',
          toState: 'WAITING_REPORTER',
          trigger: 'IT_ACTION',
        },
      });
      expect(notices[2].event_key).toBe(`SAAS_ISSUE_STATE_CHANGED:${resolvedEntry}`);
      expect(Object.keys(notices[1].params).sort()).toEqual(
        ['fromState', 'issueCode', 'issueId', 'toState', 'trigger'].sort(),
      );
      expect(JSON.stringify(notices)).not.toContain('Invitation sent again');
    });

    it('tells the reporter when the report is marked a duplicate of another', async () => {
      restoreToday = h.pretendToday(MONDAY);
      const first = await reporter();
      const second = await reporter();
      const original = await h.reported(first.member.account, first.assignmentId);
      const issue = await h.reported(second.member.account, second.assignmentId);

      await h.duplicateIssue(issue.id, { ofIssueId: original.id, reason: 'Same sign-in error' }).expect(200);

      const notices = await changes(issue.id);
      expect(notices).toHaveLength(1);
      expect(notices[0]).toMatchObject({
        recipient_employee_id: second.member.employeeId,
        event_key: `SAAS_ISSUE_STATE_CHANGED:${await lastEntryId(issue.id)}`,
        params: { fromState: 'NEW', toState: 'DUPLICATE', trigger: 'IT_ACTION' },
      });
      expect(await changes(original.id)).toEqual([]);
    });

    it('tells the IT Admin it is given to when the reporter answers a question, and when they reopen the report', async () => {
      restoreToday = h.pretendToday(MONDAY);
      const { member, assignmentId } = await reporter();
      const issue = await h.reported(member.account, assignmentId);
      await h.moveIssue(issue.id, { to: 'IN_PROGRESS' }).expect(200);
      await h.moveIssue(issue.id, { to: 'WAITING_REPORTER', message: 'Which account?' }).expect(200);

      await h.addIssueMessage(issue.id, { body: 'This one' }, member.account).expect(201);
      const answeredEntry = await lastEntryId(issue.id);
      await h.addIssueMessage(issue.id, { body: 'And one more thing' }, member.account).expect(201);
      await h.moveIssue(issue.id, { to: 'RESOLVED', resolution: 'Done' }).expect(200);
      await h.reopenIssue(issue.id, { reason: 'Still broken' }, member.account).expect(200);
      const reopenedEntry = await lastEntryId(issue.id);

      const toIt = (await changes(issue.id)).filter((row) => row.recipient_employee_id === it1.employeeId);
      expect(toIt).toHaveLength(2);
      expect(toIt[0]).toMatchObject({
        subject_type: 'SAAS_ISSUE',
        event_key: `SAAS_ISSUE_STATE_CHANGED:${answeredEntry}`,
        params: {
          issueId: issue.id,
          issueCode: issue.code,
          fromState: 'WAITING_REPORTER',
          toState: 'IN_PROGRESS',
          trigger: 'REPORTER_REPLY',
        },
      });
      expect(toIt[1]).toMatchObject({
        event_key: `SAAS_ISSUE_STATE_CHANGED:${reopenedEntry}`,
        params: { fromState: 'RESOLVED', toState: 'IN_PROGRESS', trigger: 'REPORTER_REOPEN' },
      });
      expect(JSON.stringify(toIt)).not.toContain('Still broken');
    });

    it('tells the appointed substitute when the reporter answers', async () => {
      restoreToday = h.pretendToday(MONDAY);
      const { department, member, assignmentId } = await reporter(null);
      const cover = h.dataOf<{ substitute: { id: string } }>(
        await request(h.server())
          .post(`/api/v1/departments/${department.id}/it-substitutes`)
          .set({ Authorization: `Bearer ${h.admin}` })
          .send({ substituteEmployeeId: it1.employeeId, reason: 'Temporary cover' })
          .expect(201),
      ).substitute.id;
      try {
        const issue = await h.reported(member.account, assignmentId);
        expect(issue.assignedByFallback).toBe(true);
        await h.moveIssue(issue.id, { to: 'IN_PROGRESS' }, h.it1).expect(200);
        await h.moveIssue(issue.id, { to: 'WAITING_REPORTER', message: 'Which?' }, h.it1).expect(200);

        await h.addIssueMessage(issue.id, { body: 'This' }, member.account).expect(201);

        const replies = (await changes(issue.id)).filter((row) => row.params.trigger === 'REPORTER_REPLY');
        expect(replies.map((row) => row.recipient_employee_id)).toEqual([issue.assignedItAdmin?.employeeId]);
      } finally {
        await request(h.server())
          .post(`/api/v1/department-it-substitutes/${cover}/end`)
          .set({ Authorization: `Bearer ${h.admin}` })
          .expect(201);
      }
    });

    it('tells the reporter once when the pass closes a report after the last day to reopen it, and not again', async () => {
      restoreToday = h.pretendToday(MONDAY);
      const { member, assignmentId } = await reporter();
      const issue = await h.reported(member.account, assignmentId);
      await h.moveIssue(issue.id, { to: 'IN_PROGRESS' }).expect(200);
      await h.moveIssue(issue.id, { to: 'RESOLVED', resolution: 'Done' }).expect(200);
      restoreToday();
      restoreToday = h.pretendToday('2026-12-22');

      await h.sweepIssues();
      await h.sweepIssues();

      const lapsed = (await changes(issue.id)).filter((row) => row.params.trigger === 'REOPEN_WINDOW_LAPSED');
      expect(lapsed).toHaveLength(1);
      expect(lapsed[0]).toMatchObject({
        recipient_employee_id: member.employeeId,
        subject_type: 'SAAS_ISSUE',
        event_key: `SAAS_ISSUE_STATE_CHANGED:${issue.id}:CLOSED`,
        params: { issueId: issue.id, issueCode: issue.code, fromState: 'RESOLVED', toState: 'CLOSED' },
      });
    });

    // SPEC M4: không báo ⟹ báo bên kia khi lời nhắn không đổi trạng thái.
    it('VD-M4d tells the other party of each message that changes no state, never copies the text, and tells nobody of their own report', async () => {
      restoreToday = h.pretendToday(MONDAY);
      const { member, assignmentId } = await reporter();
      const issue = await h.reported(member.account, assignmentId);
      await h.addIssueMessage(issue.id, { body: 'gio van loi' }, member.account).expect(201);
      await h.addIssueMessage(issue.id, { body: 'dang xem' }, h.it1).expect(201);
      const msgs = await noticesAbout(issue.id, 'SAAS_ISSUE_MESSAGE_ADDED');
      expect(msgs).toHaveLength(2);
      expect(msgs.map((r) => [r.recipient_employee_id, r.params.authorRole])).toEqual([
        [it1.employeeId, 'REPORTER'],
        [member.employeeId, 'IT_ADMIN'],
      ]);
      expect(JSON.stringify(msgs)).not.toContain('gio van loi');
      expect(JSON.stringify(msgs)).not.toContain('dang xem');
      expect(await changes(issue.id)).toEqual([]);

      seq += 1;
      const department = await h.departmentWithUnit(`P-SN${seq}`);
      const self = await h.staff(department, `SN-IT${seq}`, 'IT_ADMIN');
      await h.setItAdminInCharge(department, self);
      const own = await h.reported(self.account, await h.seatOf(self, figma));
      await h.moveIssue(own.id, { to: 'IN_PROGRESS' }, self.account).expect(200);
      await h.moveIssue(own.id, { to: 'WAITING_REPORTER', message: 'Me again' }, self.account).expect(200);
      await h.addIssueMessage(own.id, { body: 'Myself' }, self.account).expect(201);
      await h.moveIssue(own.id, { to: 'RESOLVED', resolution: 'Fixed by me' }, self.account).expect(200);
      await h.reopenIssue(own.id, { reason: 'Not fixed' }, self.account).expect(200);

      expect(await changes(own.id)).toEqual([]);
      expect(await noticesAbout(own.id, 'SAAS_ISSUE_MESSAGE_ADDED')).toEqual([]);
    });

    it('VD-M4 restricts IT messages to acting IT Admin, records substitute, and notifies current IT side', async () => {
      restoreToday = h.pretendToday(MONDAY);
      seq += 1;
      const dept = await h.departmentWithUnit(`P-M4A${seq}`);
      const itQuan = await h.staff(dept, `M4-Q${seq}`, 'IT_ADMIN');
      await h.setItAdminInCharge(dept, itQuan);
      const { department, member, assignmentId } = await reporter();
      const issue = await h.reported(member.account, assignmentId);

      // VD-M4: IT phòng khác bị 403 NOT_IN_CHARGE, không thêm entry nào.
      const entriesBefore = (
        await h.ctx.sql.query<{ count: string }>(
          `SELECT count(*)::text AS count FROM saas_issue_entries WHERE issue_id = $1`,
          [issue.id],
        )
      ).rows[0].count;
      expect(h.codeOf(await h.addIssueMessage(issue.id, { body: 'wrong dept' }, itQuan.account).expect(403))).toBe(
        'SAAS_ISSUE.NOT_IN_CHARGE',
      );
      const entriesAfter = (
        await h.ctx.sql.query<{ count: string }>(
          `SELECT count(*)::text AS count FROM saas_issue_entries WHERE issue_id = $1`,
          [issue.id],
        )
      ).rows[0].count;
      expect(entriesAfter).toBe(entriesBefore);
      expect(await noticesAbout(issue.id, 'SAAS_ISSUE_MESSAGE_ADDED')).toEqual([]);

      // VD-M4b: chuyển phụ trách sang Quân -> Hà 403, Quân 201.
      await h.setItAdminInCharge(department, itQuan);
      expect(h.codeOf(await h.addIssueMessage(issue.id, { body: 'old IT' }, h.it1).expect(403))).toBe(
        'SAAS_ISSUE.NOT_IN_CHARGE',
      );
      await h.addIssueMessage(issue.id, { body: 'new IT' }, itQuan.account).expect(201);

      // VD-M4f: Lan nhắn khi đang IN_PROGRESS, trả lời WAITING_REPORTER, mở lại RESOLVED -> cả ba báo Quân, không báo Hà.
      await h.addIssueMessage(issue.id, { body: 'msg1' }, member.account).expect(201);
      await h.moveIssue(issue.id, { to: 'IN_PROGRESS' }, itQuan.account).expect(200);
      await h.moveIssue(issue.id, { to: 'WAITING_REPORTER', message: 'q?' }, itQuan.account).expect(200);
      await h.addIssueMessage(issue.id, { body: 'a!' }, member.account).expect(201);
      await h.moveIssue(issue.id, { to: 'RESOLVED', resolution: 'ok' }, itQuan.account).expect(200);
      await h.reopenIssue(issue.id, { reason: 'again' }, member.account).expect(200);

      const toQuanMsg = (await noticesAbout(issue.id, 'SAAS_ISSUE_MESSAGE_ADDED')).filter(
        (r) => r.recipient_employee_id === itQuan.employeeId,
      );
      expect(toQuanMsg).toHaveLength(1);
      const toQuanChange = (await changes(issue.id)).filter(
        (r) => r.recipient_employee_id === itQuan.employeeId && r.params.trigger !== 'IT_ACTION',
      );
      expect(toQuanChange.map((r) => r.params.trigger)).toEqual(['REPORTER_REPLY', 'REPORTER_REOPEN']);
      expect(
        (await noticesAbout(issue.id, 'SAAS_ISSUE_MESSAGE_ADDED')).filter(
          (r) => r.recipient_employee_id === it1.employeeId,
        ),
      ).toEqual([]);
      expect((await changes(issue.id)).filter((r) => r.recipient_employee_id === it1.employeeId)).toEqual([]);
    });

    it('VD-M4c lets newly assigned or substitute IT message an unassigned issue and records onBehalfOf', async () => {
      restoreToday = h.pretendToday(MONDAY);
      const { department, member, assignmentId } = await reporter(null);
      const issue = await h.reported(member.account, assignmentId);
      expect(issue.assignedItAdmin).toBeNull();

      await h.setItAdminInCharge(department, it1);
      await h.addIssueMessage(issue.id, { body: 'assigned IT' }, h.it1).expect(201);

      seq += 1;
      const itSub = await h.staff(department, `M4-SUB${seq}`, 'IT_ADMIN');
      await withSubstitute(h, department.id, itSub.employeeId, 'Cover', async () => {
        await h.addIssueMessage(issue.id, { body: 'sub IT' }, itSub.account).expect(201);
      });
      const subEntry = (
        await h.ctx.sql.query<{ on_behalf_of_employee_id: string | null }>(
          `SELECT on_behalf_of_employee_id FROM saas_issue_entries WHERE issue_id = $1 ORDER BY created_at DESC, id DESC LIMIT 1`,
          [issue.id],
        )
      ).rows[0];
      expect(subEntry.on_behalf_of_employee_id).toBe(it1.employeeId);
    });

    it('VD-M4e sends only SAAS_ISSUE_STATE_CHANGED when reporter replies from WAITING_REPORTER', async () => {
      restoreToday = h.pretendToday(MONDAY);
      const { member, assignmentId } = await reporter();
      const issue = await h.reported(member.account, assignmentId);
      await h.moveIssue(issue.id, { to: 'IN_PROGRESS' }).expect(200);
      await h.moveIssue(issue.id, { to: 'WAITING_REPORTER', message: 'Which?' }).expect(200);

      await h.addIssueMessage(issue.id, { body: 'This' }, member.account).expect(201);

      expect(await noticesAbout(issue.id, 'SAAS_ISSUE_MESSAGE_ADDED')).toEqual([]);
      expect(
        (await changes(issue.id))
          .filter((r) => r.recipient_employee_id === it1.employeeId)
          .map((r) => r.params.trigger),
      ).toEqual(['REPORTER_REPLY']);
    });

    it('VD-M4g falls back to assigned IT when no one acts, and skips when unassigned', async () => {
      restoreToday = h.pretendToday(MONDAY);
      const assigned = await reporter();
      const issue1 = await h.reported(assigned.member.account, assigned.assignmentId);
      await h.ctx.sql.query(`UPDATE departments SET it_admin_employee_id = NULL WHERE id = $1`, [
        assigned.department.id,
      ]);
      await h.addIssueMessage(issue1.id, { body: 'still here' }, assigned.member.account).expect(201);
      expect((await noticesAbout(issue1.id, 'SAAS_ISSUE_MESSAGE_ADDED')).map((r) => r.recipient_employee_id)).toEqual([
        it1.employeeId,
      ]);

      const unassigned = await reporter(null);
      const issue2 = await h.reported(unassigned.member.account, unassigned.assignmentId);
      await h.addIssueMessage(issue2.id, { body: 'anyone?' }, unassigned.member.account).expect(201);
      expect(await noticesAbout(issue2.id, 'SAAS_ISSUE_MESSAGE_ADDED')).toEqual([]);
    });

    it('VD-M4h, VD-M4i, VD-M4j handle reporter who is in-charge or substitute IT without notifying self', async () => {
      restoreToday = h.pretendToday(MONDAY);
      // VD-M4h: Hà phụ trách, không ai làm thay, Hà gửi và nhắn -> không gửi.
      seq += 1;
      const d1 = await h.departmentWithUnit(`P-M4H${seq}`);
      const ha = await h.staff(d1, `M4-HA${seq}`, 'IT_ADMIN');
      await h.setItAdminInCharge(d1, ha);
      const own1 = await h.reported(ha.account, await h.seatOf(ha, figma));
      await h.addIssueMessage(own1.id, { body: 'self note' }, ha.account).expect(201);
      expect(await noticesAbout(own1.id, 'SAAS_ISSUE_MESSAGE_ADDED')).toEqual([]);

      // VD-M4i: Tú làm thay phòng chính mình, Hà vẫn phụ trách -> Tú nhắn -> báo Hà.
      seq += 1;
      const tu = await h.staff(d1, `M4-TU${seq}`, 'IT_ADMIN');
      const own2 = await h.reported(tu.account, await h.seatOf(tu, figma));
      await withSubstitute(h, d1.id, tu.employeeId, 'Self cover', async () => {
        await h.addIssueMessage(own2.id, { body: 'need ha' }, tu.account).expect(201);
      });
      expect((await noticesAbout(own2.id, 'SAAS_ISSUE_MESSAGE_ADDED')).map((r) => r.recipient_employee_id)).toEqual([
        ha.employeeId,
      ]);

      // VD-M4j: phiếu của Hà giao cho Quân, sau chuyển Hà phụ trách, không ai làm thay -> Hà nhắn -> không ai nhận.
      seq += 1;
      const d2 = await h.departmentWithUnit(`P-M4J${seq}`);
      const ha2 = await h.staff(d2, `M4-HAJ${seq}`, 'IT_ADMIN');
      const quan = await h.staff(d2, `M4-QJ${seq}`, 'IT_ADMIN');
      await h.setItAdminInCharge(d2, quan);
      const own3 = await h.reported(ha2.account, await h.seatOf(ha2, figma));
      await h.setItAdminInCharge(d2, ha2);
      await h.addIssueMessage(own3.id, { body: 'update' }, ha2.account).expect(201);
      expect(await noticesAbout(own3.id, 'SAAS_ISSUE_MESSAGE_ADDED')).toEqual([]);
    });

    it('extra checks: 3 consecutive messages notify 3 times; resolved message does not reopen; self in-charge notifies substitute', async () => {
      restoreToday = h.pretendToday(MONDAY);
      const { department, member, assignmentId } = await reporter();
      const issue = await h.reported(member.account, assignmentId);
      await h.moveIssue(issue.id, { to: 'IN_PROGRESS' }).expect(200);
      await h.addIssueMessage(issue.id, { body: 'one' }, member.account).expect(201);
      await h.addIssueMessage(issue.id, { body: 'two' }, member.account).expect(201);
      await h.addIssueMessage(issue.id, { body: 'three' }, member.account).expect(201);
      expect(await noticesAbout(issue.id, 'SAAS_ISSUE_MESSAGE_ADDED')).toHaveLength(3);

      await h.moveIssue(issue.id, { to: 'RESOLVED', resolution: 'done' }).expect(200);
      await h.addIssueMessage(issue.id, { body: 'thanks' }, member.account).expect(201);
      expect(
        (await h.ctx.sql.query<{ state: string }>(`SELECT state FROM saas_issues WHERE id = $1`, [issue.id])).rows[0]
          .state,
      ).toBe('RESOLVED');
      expect(await noticesAbout(issue.id, 'SAAS_ISSUE_MESSAGE_ADDED')).toHaveLength(4);

      seq += 1;
      const ha = await h.staff(department, `M4-ES${seq}`, 'IT_ADMIN');
      const sub = await h.staff(department, `M4-EU${seq}`, 'IT_ADMIN');
      await h.setItAdminInCharge(department, ha);
      const own = await h.reported(ha.account, await h.seatOf(ha, figma));
      await withSubstitute(h, department.id, sub.employeeId, 'Cover ha', async () => {
        await h.addIssueMessage(own.id, { body: 'ping sub' }, ha.account).expect(201);
      });
      expect((await noticesAbout(own.id, 'SAAS_ISSUE_MESSAGE_ADDED')).map((r) => r.recipient_employee_id)).toEqual([
        sub.employeeId,
      ]);
    });

    it('tells a reporter who is an IT Admin when another IT Admin handles their report', async () => {
      restoreToday = h.pretendToday(MONDAY);
      seq += 1;
      const department = await h.departmentWithUnit(`P-SN${seq}`);
      const self = await h.staff(department, `SN-IT${seq}`, 'IT_ADMIN');
      await h.setItAdminInCharge(department, self);
      const own = await h.reported(self.account, await h.seatOf(self, figma));

      // Another IT Admin handles the report only as the one the Super Admin appointed to stand in for the department (QĐ-118e).
      await withSubstitute(h, department.id, h.it1.employeeId, 'Cover while the IT Admin is the reporter', async () => {
        await h.moveIssue(own.id, { to: 'IN_PROGRESS' }, h.it1).expect(200);
      });

      const notices = await changes(own.id);
      expect(notices.map((row) => row.recipient_employee_id)).toEqual([self.employeeId]);
    });
  });
});
