import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { PrismaService } from '../../../src/infrastructure/database/prisma.service';
import { GroupNeedVerdictWriter } from '../../../src/modules/requests/group-line-decisions/group-need-verdict-writer.service';
import { GroupSpendReport } from '../../../src/modules/requests/group-line-decisions/group-spend-report.service';
import { GroupHarness } from '../../support/group-harness';
import { bodyOf } from '../../support/api-body';

type Step = '1.2' | '1.7';
const h = new GroupHarness();
let planId: string;
let heldPlanId: string;
let counter = 0;
const db = () => h.ctx.app.get(PrismaService);
const approved = (employeeId: string) => ({ employeeId, decision: 'APPROVE' });

describe('W5a cross-check-group: one transaction for approved people (PostgreSQL, no AI)', () => {
  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    planId = await h.planOf(await h.subscription(100));
    const plan = await db().plan.findUniqueOrThrow({ where: { id: planId } });
    heldPlanId = (
      await db().plan.create({
        data: { ...plan, id: randomUUID(), name: 'W5a group held editor', normalizedName: 'w5a group held editor' },
      })
    ).id;
    await h.groupTogether([planId, heldPlanId]);
  }, 300_000);
  afterAll(() => h.stop());

  const fixture = async (step: Step, excludedAtNeed = false) => {
    const unit = await h.departmentWithHead(`W5A-G-${++counter}`);
    await h.roomFor(unit);
    const people = await h.colleagues(unit, 3);
    const id = h.dataOf<{ request: { id: string } }>(
      await h.submitGroup(h.groupBody(planId, people, { termMonths: 1 }), people[0].account).expect(201),
    ).request.id;
    if (step === '1.7') {
      await h
        .decideLines(
          id,
          {
            lines: people.map((person, index) =>
              excludedAtNeed && index === 2
                ? { employeeId: person.employeeId, decision: 'REJECT', reason: 'Not needed' }
                : approved(person.employeeId),
            ),
          },
          unit.head.account,
        )
        .expect(200);
      await h.sendOn([id], unit.head.account).expect(201);
    }
    const assignmentId = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO license_assignments
      (id,organization_id,kind,source,plan_id,employee_id,account_identifier,normalized_account_identifier,valid_from,valid_from_basis,created_by_app_user_id)
      VALUES ($1,$2,'PERSONAL','REQUEST',$3,$4,$5,$5,'2020-01-10','ACTUAL',$6)`,
      [
        assignmentId,
        h.seed.organizationId,
        heldPlanId,
        people[1].employeeId,
        `w5a-group-${counter}@acme.vn`,
        h.it1.appUserId,
      ],
    );
    const account = step === '1.2' ? unit.head.account : h.boss.account;
    const route = step === '1.2' ? 'line-need-decisions' : 'line-spend-decisions';
    const lines = (excludedAtNeed ? people.slice(0, 2) : people).map((person) => approved(person.employeeId));
    const post = (extra: object = {}, as = account) =>
      request(h.server())
        .post(`/api/v1/access-requests/${id}/${route}`)
        .set(h.as(as))
        .send({ lines, checklist: h.checklists.yes(step), ...extra });
    return { id, unit, people, assignmentId, post, lines };
  };
  const checklists = (id: string, step: Step) =>
    db().decisionChecklist.findMany({ where: { subjectId: id, stepCode: step } });
  const overrides = (id: string) =>
    db().auditEvent.findMany({ where: { resourceId: id, action: 'ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN' } });
  const noWrites = async (id: string, step: Step) => {
    expect(await checklists(id, step)).toEqual([]);
    expect(await overrides(id)).toEqual([]);
    expect(
      await db().accessRequestLineDecision.count({
        where: { requestId: id, stage: step === '1.2' ? 'NEED' : 'SPEND' },
      }),
    ).toBe(0);
    expect(await h.commitments(id)).toEqual([]);
    expect(await h.lineStates(id)).toEqual(Array(3).fill(step === '1.2' ? 'AWAITING_NEED' : 'NEED_CONFIRMED'));
  };

  it.each(['1.2', '1.7'] as const)(
    '%s refuses every write until the correct person/question is confirmed, then keeps three checklists and one override',
    async (step) => {
      const { id, people, post } = await fixture(step);
      const questionCode = `${step}-08`;
      const first = await post().expect(422);
      expect(bodyOf(first).error).toMatchObject({
        code: 'POLICY.CROSS_CHECK_UNCONFIRMED',
        details: {
          mismatches: [
            {
              requestId: id,
              employeeId: people[1].employeeId,
              questionCode,
              factCode: 'SAME_GROUP_HELD',
              heldPlanName: 'W5a group held editor',
              heldPlans: [{ planId: heldPlanId, planName: 'W5a group held editor' }],
            },
          ],
        },
      });
      await noWrites(id, step);
      await post({ confirmations: [{ employeeId: people[0].employeeId, questionCode }] }).expect(422);
      await noWrites(id, step);
      const analysisId = randomUUID();
      await post({
        confirmations: [{ employeeId: people[1].employeeId, questionCode, note: 'Both needed' }],
        analysisId,
      }).expect(200);
      const rows = await checklists(id, step);
      expect(rows).toHaveLength(3);
      for (const row of rows)
        expect(row.answers).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              itemCode: questionCode,
              systemResult: row.lineEmployeeId === people[1].employeeId ? 'FAIL' : 'PASS',
              confirmedNote: row.lineEmployeeId === people[1].employeeId ? 'Both needed' : null,
            }),
          ]),
        );
      expect(await overrides(id)).toEqual([
        expect.objectContaining({
          after: {
            stepCode: step,
            questionCodes: [questionCode],
            decision: 'APPROVE',
            notes: ['Both needed'],
            employeeIds: [people[1].employeeId],
            conflicts: [
              {
                employeeId: people[1].employeeId,
                plans: [{ planId: heldPlanId, planName: 'W5a group held editor' }],
              },
            ],
            analysisId,
          },
        }),
      ]);
      const action = step === '1.2' ? 'ACCESS_REQUEST.NEED_APPROVED' : 'ACCESS_REQUEST.SPEND_APPROVED';
      const events = (await h.trail(id)).filter((event) => event.action === action);
      expect(events).toHaveLength(1);
      expect(events[0].after).toMatchObject({ analysisId });
    },
  );
  it.each(['1.2', '1.7'] as const)(
    '%s does not require a confirmation or retain evidence for a rejected conflicting person',
    async (step) => {
      const { id, people, post } = await fixture(step);
      await post({
        lines: people.map((person, index) =>
          index === 1
            ? { employeeId: person.employeeId, decision: 'REJECT', reason: 'Not needed' }
            : approved(person.employeeId),
        ),
        confirmations: [{ employeeId: people[1].employeeId, questionCode: `${step}-08` }],
        analysisId: randomUUID(),
      }).expect(200);
      expect(await overrides(id)).toEqual([]);
      const rejected = (await checklists(id, step)).find((row) => row.lineEmployeeId === people[1].employeeId);
      expect(rejected?.decision).toBe('REJECT');
      expect(rejected?.answers).not.toEqual(
        expect.arrayContaining([expect.objectContaining({ systemResult: 'FAIL' })]),
      );
    },
  );
  it.each(['1.2', '1.7'] as const)(
    '%s returns the whole group without checking holdings and keeps analysisId',
    async (step) => {
      const { id, people, post } = await fixture(step);
      const analysisId = randomUUID();
      await post({
        lines: people.map((person) => ({
          employeeId: person.employeeId,
          decision: 'RETURN',
          reason: 'Please clarify',
        })),
        analysisId,
      }).expect(200);
      expect(await overrides(id)).toEqual([]);
      expect(await h.commitments(id)).toEqual([]);
      const action = step === '1.2' ? 'ACCESS_REQUEST.NEED_RETURNED' : 'ACCESS_REQUEST.SPEND_RETURNED';
      const events = (await h.trail(id)).filter((event) => event.action === action);
      expect(events).toHaveLength(1);
      expect(events[0].after).toMatchObject({ analysisId });
    },
  );
  it.each(['1.2', '1.7'] as const)(
    '%s ignores a stale confirmation when holdings change between calls',
    async (step) => {
      const { id, people, assignmentId, post } = await fixture(step);
      await post().expect(422);
      await h.ctx.sql.query("UPDATE license_assignments SET valid_until='2020-01-11' WHERE id=$1", [assignmentId]);
      await post({ confirmations: [{ employeeId: people[1].employeeId, questionCode: `${step}-08` }] }).expect(200);
      expect(await overrides(id)).toEqual([]);
      expect((await checklists(id, step)).find((row) => row.lineEmployeeId === people[1].employeeId)?.answers).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ itemCode: `${step}-08`, systemResult: 'PASS', confirmedNote: null }),
        ]),
      );
    },
  );
  it.each(['1.2', '1.7'] as const)(
    '%s rolls back line decisions, checklists, commitments and audits after an effect fails',
    async (step) => {
      const { id, people, post } = await fixture(step);
      let restore: () => void;
      if (step === '1.2') {
        const writer = h.ctx.app.get(GroupNeedVerdictWriter);
        const original = writer.write.bind(writer);
        const spy = jest.spyOn(writer, 'write').mockImplementationOnce(async (...args) => {
          await original(...args);
          throw new Error('W5a group write failure');
        });
        restore = () => spy.mockRestore();
      } else {
        const report = h.ctx.app.get(GroupSpendReport);
        const original = report.report.bind(report);
        const spy = jest.spyOn(report, 'report').mockImplementationOnce(async (...args) => {
          await original(...args);
          throw new Error('W5a group report failure');
        });
        restore = () => spy.mockRestore();
      }
      try {
        await post({ confirmations: [{ employeeId: people[1].employeeId, questionCode: `${step}-08` }] }).expect(500);
      } finally {
        restore();
      }
      await noWrites(id, step);
    },
  );
  it.each(['1.2', '1.7'] as const)(
    '%s preserves line-membership and caller guards before revealing holdings',
    async (step) => {
      const { id, lines, post } = await fixture(step);
      const missing = await post({ lines: lines.slice(0, 1) }).expect(422);
      expect(bodyOf(missing).error.code).toBe('GROUP_REQUEST.LINES_MISMATCH');
      const denied = await post({}, h.bystander.account).expect(step === '1.2' ? 404 : 403);
      expect(bodyOf(denied).error.code).toBe(step === '1.2' ? 'ACCESS_REQUEST.NOT_FOUND' : 'SPEND.NOT_THE_ASSIGNEE');
      expect(bodyOf(denied).error).not.toHaveProperty('details.mismatches');
      await noWrites(id, step);
    },
  );
  it('spend accepts only people whose need was confirmed, ignoring confirmations of a need-rejected line', async () => {
    const { id, people, post } = await fixture('1.7', true);
    const invalid = await post({ lines: people.map((person) => approved(person.employeeId)) }).expect(422);
    expect(bodyOf(invalid).error.code).toBe('GROUP_REQUEST.LINES_MISMATCH');
    await post({
      confirmations: [people[1], people[2]].map((person) => ({
        employeeId: person.employeeId,
        questionCode: '1.7-08',
      })),
    }).expect(200);
    expect(await checklists(id, '1.7')).toHaveLength(2);
    expect(await h.lineStates(id)).toEqual(['APPROVED', 'APPROVED', 'NEED_REJECTED']);
    expect((await overrides(id))[0].after).toMatchObject({ employeeIds: [people[1].employeeId] });
  });
});
