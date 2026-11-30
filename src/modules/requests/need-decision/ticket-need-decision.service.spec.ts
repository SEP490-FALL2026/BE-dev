import { TransientDatabaseError, type DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { PolicyChecklistHasNoError } from '../../policies/public/policy-checklist.errors';
import { toChecklistApiException } from '../../policies/public/policy-checklist.http-errors';
import { AccessRequestDecisionRefusedError, AccessRequestNotFoundError } from '../access-request/access-request.errors';
import type { AccessRequestRecord } from '../access-request/access-request.types';
import type { TicketDecideBody } from '../request-ticket/request-ticket.dto';
import { RequestTicketNotFoundError } from '../request-ticket/request-ticket.errors';
import type { VisibleTicket } from '../request-view/request-read-access.service';
import { TicketNeedDecisionService } from './ticket-need-decision.service';
import { PolicyCrossCheckUnconfirmedError } from '../policy-cross-check/policy-cross-check.errors';
import type { CrossCheckInput, CrossCheckResult } from '../policy-cross-check/policy-cross-check.types';

const mismatch: CrossCheckResult = {
  requestId: 'r2',
  lineEmployeeId: null,
  questionCode: '1.2-08',
  answer: 'YES',
  systemResult: 'FAIL',
  factCode: 'SAME_GROUP_HELD',
  heldPlanName: 'Editor Pro',
  groupName: 'Design',
};

const actor: AuthenticatedPrincipal = {
  employeeId: 'head',
  subject: 'account',
  appUserId: 'account',
  sessionId: 'session',
  directRoles: ['MANAGER'],
  roles: ['MANAGER'],
};
const tx = {} as DbTx;
const body: TicketDecideBody = {
  requestIds: ['r1', 'r2'],
  decision: 'APPROVE',
  checklist: { policyVersionId: 'policy', answers: [] },
};
const judged = { verdict: { policyVersionId: 'policy', answers: [] }, reason: null };
const activeJudged = {
  ...judged,
  verdict: {
    ...judged.verdict,
    answers: [{ itemCode: '1.2-08', answer: 'YES', check: 'PERSON', crossCheck: 'SAME_GROUP_HELD' }],
  },
};
const record = (id: string) =>
  ({
    id,
    organizationId: 'org',
    requesterEmployeeId: 'staff',
    beneficiaryEmployeeIds: ['staff'],
    needStep: { assigneeEmployeeId: 'head', state: 'PENDING' },
    needSteps: [],
  }) as unknown as AccessRequestRecord;

function build() {
  const readAccess = {
    visibleTicket: jest.fn().mockResolvedValue({
      ticket: { id: 'ticket', requesterEmployeeId: 'staff' },
      items: [
        { requestId: 'r1', position: 1 },
        { requestId: 'r2', position: 2 },
        { requestId: 'r3', position: 3 },
      ],
      records: [record('r1'), record('r2'), record('r3')],
      visibleIds: new Set(['r1', 'r2', 'r3']),
    }),
  };
  const runner = { run: jest.fn((work: (t: DbTx) => unknown) => work(tx)) };
  const checklists = { judge: jest.fn().mockResolvedValue(judged) };
  const decisions = { decide: jest.fn().mockResolvedValue(record('decided')) };
  const requests = { findById: jest.fn().mockResolvedValue(record('r1')) };
  const crossCheck = { check: jest.fn<Promise<CrossCheckResult[]>, [DbTx, CrossCheckInput]>().mockResolvedValue([]) };
  const service = new TicketNeedDecisionService(
    readAccess as never,
    runner as never,
    checklists as never,
    decisions as never,
    requests as never,
    crossCheck as never,
  );
  return { service, readAccess, runner, checklists, decisions, requests, crossCheck };
}

describe('TicketNeedDecisionService', () => {
  it('passes only decision fields to the single-item service', async () => {
    const f = build();
    expect(await f.service.decide(actor, 'ticket', { ...body, requestIds: ['r1'] })).toEqual([
      { requestId: 'r1', outcome: 'APPROVED', reason: null },
    ]);
    expect(f.decisions.decide).toHaveBeenCalledWith(
      actor,
      'r1',
      { decision: 'APPROVE', reason: undefined, checklist: body.checklist },
      judged,
      { mode: 'COLLECT', confirmations: [] },
    );
  });

  it('defensively sorts an out-of-contract unsorted ticket read', async () => {
    const f = build();
    const visible = (await f.readAccess.visibleTicket()) as VisibleTicket;
    visible.items.reverse();
    expect(await f.service.decide(actor, 'ticket', body)).toEqual([
      { requestId: 'r1', outcome: 'APPROVED', reason: null },
      { requestId: 'r2', outcome: 'APPROVED', reason: null },
    ]);
  });

  it.each([new Error('Connection terminated unexpectedly'), new TransientDatabaseError('40P01', null)])(
    'continues after a transient replay lookup failure %s',
    async (error) => {
      const f = build();
      f.decisions.decide.mockRejectedValueOnce(new AccessRequestDecisionRefusedError('STEP_NOT_PENDING'));
      f.requests.findById.mockRejectedValueOnce(error);
      expect(await f.service.decide(actor, 'ticket', body)).toEqual([
        { requestId: 'r1', outcome: 'RETRYABLE', reason: 'TRANSIENT_FAILURE' },
        { requestId: 'r2', outcome: 'APPROVED', reason: null },
      ]);
    },
  );
  // Removing selection, checklist preflight, replay recognition or position ordering breaks these cases.
  it.each([
    [
      'A',
      ['r1', 'r2'],
      'APPROVE',
      null,
      [
        { requestId: 'r1', outcome: 'APPROVED', reason: null },
        { requestId: 'r2', outcome: 'APPROVED', reason: null },
      ],
    ],
    ['B', ['r3'], 'APPROVE', 'CHECKLIST', null],
    ['C', ['r3'], 'RETURN', null, [{ requestId: 'r3', outcome: 'RETURNED', reason: null }]],
    [
      'D',
      ['r1', 'r2'],
      'APPROVE',
      'REPLAY',
      [
        { requestId: 'r1', outcome: 'APPROVED', reason: 'ALREADY_DECIDED' },
        { requestId: 'r2', outcome: 'APPROVED', reason: 'ALREADY_DECIDED' },
      ],
    ],
    [
      'E',
      ['r1', 'r2'],
      'APPROVE',
      'WITHDRAWN',
      [
        { requestId: 'r1', outcome: 'APPROVED', reason: null },
        { requestId: 'r2', outcome: 'SKIPPED', reason: 'STEP_NOT_PENDING' },
      ],
    ],
    [
      'F',
      ['foreign', 'r1'],
      'APPROVE',
      null,
      [
        { requestId: 'r1', outcome: 'APPROVED', reason: null },
        { requestId: 'foreign', outcome: 'SKIPPED', reason: 'NOT_IN_TICKET' },
      ],
    ],
    ['G', ['r1'], 'APPROVE', 'ASSIGNEE', [{ requestId: 'r1', outcome: 'SKIPPED', reason: 'NOT_THE_ASSIGNEE' }]],
    [
      'H',
      ['r2', 'r1'],
      'APPROVE',
      null,
      [
        { requestId: 'r1', outcome: 'APPROVED', reason: null },
        { requestId: 'r2', outcome: 'APPROVED', reason: null },
      ],
    ],
  ] as const)('case %s', async (_case, ids, decision, failure, expected) => {
    const f = build();
    const input = { ...body, requestIds: [...ids], decision };
    if (failure === 'CHECKLIST') f.checklists.judge.mockRejectedValue(new PolicyChecklistHasNoError('1.2', []));
    if (failure === 'REPLAY') {
      f.decisions.decide.mockRejectedValue(new AccessRequestDecisionRefusedError('STEP_NOT_PENDING'));
      f.requests.findById.mockResolvedValue({
        ...record('r1'),
        needSteps: [{ decision: { decision: 'APPROVED', decidedByEmployeeId: 'head' } }],
      });
    }
    if (failure === 'WITHDRAWN')
      f.decisions.decide
        .mockResolvedValueOnce(record('r1'))
        .mockRejectedValueOnce(new AccessRequestDecisionRefusedError('STEP_NOT_PENDING'));
    if (failure === 'ASSIGNEE')
      f.decisions.decide.mockRejectedValue(new AccessRequestDecisionRefusedError('NOT_THE_ASSIGNEE'));
    if (failure === 'CHECKLIST') {
      const error: unknown = await f.service.decide(actor, 'ticket', input).catch((e: unknown) => e);
      expect(toChecklistApiException(error)?.getStatus()).toBe(422);
      expect(toChecklistApiException(error)?.getResponse()).toMatchObject({ code: 'POLICY.CHECKLIST_HAS_NO' });
      expect(f.decisions.decide).not.toHaveBeenCalled();
      return;
    }
    expect(await f.service.decide(actor, 'ticket', input)).toEqual(expected);
    const called = f.decisions.decide.mock.calls as unknown as [unknown, string, unknown, unknown][];
    expect(called.map((call) => call[1])).toEqual(ids.filter((id) => id !== 'foreign').sort());
    expect(called.every((call) => call[3] === judged)).toBe(true);
    expect(f.checklists.judge).toHaveBeenCalledTimes(1);
    expect(f.checklists.judge).toHaveBeenCalledWith(tx, {
      organizationId: 'org',
      stepCode: '1.2',
      checklist: input.checklist,
      decision,
      reason: undefined,
    });
  });

  it.each([
    [new AccessRequestNotFoundError(), 'SKIPPED', 'NOT_IN_TICKET'],
    [new AccessRequestDecisionRefusedError('OWN_REQUEST'), 'SKIPPED', 'OWN_REQUEST'],
    [new TransientDatabaseError('40P01', new Error('temporary')), 'RETRYABLE', 'TRANSIENT_FAILURE'],
  ] as const)('maps a recognized item failure %s', async (error, outcome, reason) => {
    const f = build();
    f.decisions.decide.mockRejectedValue(error);
    expect(await f.service.decide(actor, 'ticket', { ...body, requestIds: ['r1'] })).toEqual([
      { requestId: 'r1', outcome, reason },
    ]);
  });

  it('conceals invisible members without calling the decision service', async () => {
    const f = build();
    const visible = (await f.readAccess.visibleTicket()) as VisibleTicket;
    visible.visibleIds.delete('r2');
    expect(await f.service.decide(actor, 'ticket', body)).toEqual([
      { requestId: 'r1', outcome: 'APPROVED', reason: null },
      { requestId: 'r2', outcome: 'SKIPPED', reason: 'NOT_IN_TICKET' },
    ]);
    expect(f.decisions.decide).toHaveBeenCalledTimes(1);
  });

  it('reports NOT_THE_ASSIGNEE for a visible current head absent from legacy decision visibility', async () => {
    const f = build();
    const visible = (await f.readAccess.visibleTicket()) as VisibleTicket;
    visible.records[0] = {
      ...record('r1'),
      requesterEmployeeId: 'staff',
      beneficiaryEmployeeIds: ['staff'],
      needStep: { assigneeEmployeeId: 'prior-head', state: 'PENDING' },
    } as AccessRequestRecord;
    f.decisions.decide.mockRejectedValue(new AccessRequestNotFoundError());
    expect(await f.service.decide(actor, 'ticket', { ...body, requestIds: ['r1'] })).toEqual([
      { requestId: 'r1', outcome: 'SKIPPED', reason: 'NOT_THE_ASSIGNEE' },
    ]);
    expect(f.decisions.decide).not.toHaveBeenCalled();
  });

  it.each(['other actor', 'other decision', 'new pending step'])('does not replay %s', async (kind) => {
    const f = build();
    f.decisions.decide.mockRejectedValue(new AccessRequestDecisionRefusedError('STEP_NOT_PENDING'));
    const decision = {
      decision: kind === 'other decision' ? 'RETURNED' : 'APPROVED',
      decidedByEmployeeId: kind === 'other actor' ? 'other' : 'head',
    };
    f.requests.findById.mockResolvedValue({
      ...record('r1'),
      needSteps: [{ decision }, ...(kind === 'new pending step' ? [{ decision: null }] : [])],
    });
    expect(await f.service.decide(actor, 'ticket', { ...body, requestIds: ['r1'] })).toEqual([
      { requestId: 'r1', outcome: 'SKIPPED', reason: 'STEP_NOT_PENDING' },
    ]);
  });

  it('checks ticket visibility before judging and propagates unknown failures', async () => {
    const f = build();
    const missing = new RequestTicketNotFoundError();
    f.readAccess.visibleTicket.mockRejectedValueOnce(missing);
    await expect(f.service.decide(actor, 'ticket', body)).rejects.toBe(missing);
    expect(f.checklists.judge).not.toHaveBeenCalled();
    const unexpected = new Error('unexpected');
    f.decisions.decide.mockRejectedValueOnce(unexpected);
    await expect(f.service.decide(actor, 'ticket', body)).rejects.toBe(unexpected);
  });
});

describe('TicketNeedDecisionService cross-check preflight', () => {
  it('writes none of three eligible items when one mismatch is unconfirmed', async () => {
    const f = build();
    f.checklists.judge.mockResolvedValue(activeJudged);
    f.crossCheck.check.mockRejectedValue(new PolicyCrossCheckUnconfirmedError([mismatch]));
    expect(await f.service.decide(actor, 'ticket', { ...body, requestIds: ['r1', 'r2', 'r3'] })).toEqual([
      { requestId: 'r1', outcome: 'SKIPPED', reason: 'CROSS_CHECK_PENDING' },
      {
        requestId: 'r2',
        outcome: 'SKIPPED',
        reason: 'CROSS_CHECK_UNCONFIRMED',
        mismatches: [
          { questionCode: '1.2-08', factCode: 'SAME_GROUP_HELD', heldPlanName: 'Editor Pro', groupName: 'Design' },
        ],
      },
      { requestId: 'r3', outcome: 'SKIPPED', reason: 'CROSS_CHECK_PENDING' },
    ]);
    expect(f.decisions.decide).not.toHaveBeenCalled();
  });

  it('preserves guard reasons and does not read evidence for invisible, foreign or unassigned items', async () => {
    const f = build();
    const visible = (await f.readAccess.visibleTicket()) as VisibleTicket;
    visible.records[0] = { ...record('r1'), needStep: { ...record('r1').needStep, assigneeEmployeeId: 'other' } };
    visible.visibleIds.delete('r3');
    f.checklists.judge.mockResolvedValue(activeJudged);
    f.crossCheck.check.mockRejectedValue(new PolicyCrossCheckUnconfirmedError([mismatch]));
    expect(await f.service.decide(actor, 'ticket', { ...body, requestIds: ['r1', 'r2', 'r3', 'foreign'] })).toEqual([
      { requestId: 'r1', outcome: 'SKIPPED', reason: 'NOT_THE_ASSIGNEE' },
      {
        requestId: 'r2',
        outcome: 'SKIPPED',
        reason: 'CROSS_CHECK_UNCONFIRMED',
        mismatches: [
          { questionCode: '1.2-08', factCode: 'SAME_GROUP_HELD', heldPlanName: 'Editor Pro', groupName: 'Design' },
        ],
      },
      { requestId: 'r3', outcome: 'SKIPPED', reason: 'NOT_IN_TICKET' },
      { requestId: 'foreign', outcome: 'SKIPPED', reason: 'NOT_IN_TICKET' },
    ]);
    expect(f.crossCheck.check).toHaveBeenCalledWith(tx, expect.objectContaining({ items: [{ requestId: 'r2' }] }));
    expect(f.decisions.decide).not.toHaveBeenCalled();
  });

  it('rechecks in each item transaction after the confirmed preflight and preserves the shared analysis reference', async () => {
    const f = build();
    f.checklists.judge.mockResolvedValue(activeJudged);
    const analysisId = '019a0000-0000-7000-8000-000000000009';
    const confirmations = [{ requestId: 'r2', questionCode: '1.2-08' }];
    expect(await f.service.decide(actor, 'ticket', { ...body, confirmations, analysisId })).toEqual([
      { requestId: 'r1', outcome: 'APPROVED', reason: null },
      { requestId: 'r2', outcome: 'APPROVED', reason: null },
    ]);
    expect(f.crossCheck.check).toHaveBeenCalledTimes(1);
    expect(f.decisions.decide).toHaveBeenCalledWith(
      actor,
      'r2',
      expect.objectContaining({ analysisId }),
      activeJudged,
      { mode: 'COLLECT', confirmations },
    );
  });

  it('maps a new mismatch found inside one item after preflight without changing other results', async () => {
    const f = build();
    f.checklists.judge.mockResolvedValue(activeJudged);
    f.decisions.decide
      .mockResolvedValueOnce(record('r1'))
      .mockRejectedValueOnce(new PolicyCrossCheckUnconfirmedError([mismatch]));
    expect(await f.service.decide(actor, 'ticket', body)).toEqual([
      { requestId: 'r1', outcome: 'APPROVED', reason: null },
      {
        requestId: 'r2',
        outcome: 'SKIPPED',
        reason: 'CROSS_CHECK_UNCONFIRMED',
        mismatches: [
          { questionCode: '1.2-08', factCode: 'SAME_GROUP_HELD', heldPlanName: 'Editor Pro', groupName: 'Design' },
        ],
      },
    ]);
  });
});
