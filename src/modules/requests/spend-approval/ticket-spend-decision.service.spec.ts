import { TransientDatabaseError, type DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { PolicyChecklistHasNoError } from '../../policies/public/policy-checklist.errors';
import { toChecklistApiException } from '../../policies/public/policy-checklist.http-errors';
import { BudgetCommitmentNotHoldableError } from '../../budgets/public/budgets.errors';
import { AccessRequestNotFoundError } from '../access-request/access-request.errors';
import type { AccessRequestRecord } from '../access-request/access-request.types';
import type { TicketDecideBody } from '../request-ticket/request-ticket.dto';
import type { VisibleTicket } from '../request-view/request-read-access.service';
import { SpendDecisionRefusedError } from '../spend/spend.errors';
import { spendItemOutcome } from './spend-item-outcome.policy';
import { TicketSpendDecisionService } from './ticket-spend-decision.service';
import type { SpendDecisionService } from './spend-decision.service';
import { PolicyCrossCheckUnconfirmedError } from '../policy-cross-check/policy-cross-check.errors';
import type { CrossCheckResult } from '../policy-cross-check/policy-cross-check.types';

const actor: AuthenticatedPrincipal = {
  employeeId: 'approver',
  subject: 'account',
  appUserId: 'account',
  sessionId: 'session',
  directRoles: ['SPENDING_APPROVER'],
  roles: ['SPENDING_APPROVER'],
};
const body: TicketDecideBody = {
  requestIds: ['r1', 'r2'],
  decision: 'APPROVE',
  checklist: { policyVersionId: 'policy', answers: [] },
};
const tx = {} as DbTx;
const judged = { verdict: { policyVersionId: 'policy', answers: [] }, reason: null };
const activeJudged = {
  ...judged,
  verdict: {
    ...judged.verdict,
    answers: [{ itemCode: '1.7-08', answer: 'YES', check: 'PERSON', crossCheck: 'SAME_GROUP_HELD' }],
  },
};
const mismatch: CrossCheckResult = {
  requestId: 'r2',
  lineEmployeeId: null,
  questionCode: '1.7-08',
  systemResult: 'FAIL',
  answer: 'YES',
  factCode: 'SAME_GROUP_HELD',
  heldPlanName: 'Editor Pro',
  groupName: 'Design',
};
const evidence = {
  questionCode: '1.7-08',
  factCode: 'SAME_GROUP_HELD',
  heldPlanName: 'Editor Pro',
  groupName: 'Design',
};
const record = (id: string, mode = 'ONE_STEP') =>
  ({ id, organizationId: 'org', routing: { mode } }) as unknown as AccessRequestRecord;

function build() {
  const visible: VisibleTicket = {
    ticket: { id: 'ticket', requesterEmployeeId: 'head' },
    items: [
      { requestId: 'r1', position: 1 },
      { requestId: 'r2', position: 2 },
      { requestId: 'r3', position: 3 },
    ],
    records: [record('r1'), record('r2'), record('r3')],
    visibleIds: new Set(['r1', 'r2', 'r3']),
  };
  const readAccess = { visibleTicket: jest.fn().mockResolvedValue(visible) };
  const runner = { run: (work: (t: DbTx) => unknown) => work(tx) };
  const checklists = { judge: jest.fn().mockResolvedValue(judged) };
  const decisions = {
    preflight: jest
      .fn<ReturnType<SpendDecisionService['preflight']>, Parameters<SpendDecisionService['preflight']>>()
      .mockResolvedValue({ errors: new Map(), mismatches: [] }),
    decide: jest
      .fn()
      .mockResolvedValue({ status: 'DECIDED', decision: 'APPROVED', requestState: 'AWAITING_EXECUTION' }),
  };
  const recorded = { decisionOfLatestStep: jest.fn().mockResolvedValue(null) };
  const service = new TicketSpendDecisionService(
    readAccess as never,
    runner as never,
    checklists as never,
    decisions as never,
    recorded as never,
  );
  return { service, visible, readAccess, checklists, decisions, recorded };
}

describe('TicketSpendDecisionService', () => {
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
    f.visible.items.reverse();
    expect(await f.service.decide(actor, 'ticket', body)).toEqual([
      { requestId: 'r1', outcome: 'APPROVED', reason: null },
      { requestId: 'r2', outcome: 'APPROVED', reason: null },
    ]);
  });

  it('gives the earlier position the available approval before a later item is returned on recheck', async () => {
    const f = build();
    f.decisions.decide
      .mockResolvedValueOnce({ status: 'DECIDED', decision: 'APPROVED' })
      .mockResolvedValueOnce({ status: 'BOUNCED', to: 'REQUESTER' });
    expect(await f.service.decide(actor, 'ticket', { ...body, requestIds: ['r2', 'r1'] })).toEqual([
      { requestId: 'r1', outcome: 'APPROVED', reason: null },
      { requestId: 'r2', outcome: 'SKIPPED', reason: 'RECHECKED_RETURNED_TO_REQUESTER' },
    ]);
    expect(f.decisions.decide.mock.calls.map((call: unknown[]) => call[1])).toEqual(['r1', 'r2']);
  });

  it.each([new Error('Connection terminated unexpectedly'), new TransientDatabaseError('40P01', null)])(
    'continues after a transient replay lookup failure %s',
    async (error) => {
      const f = build();
      f.decisions.decide.mockRejectedValueOnce(new SpendDecisionRefusedError('NO_SPEND_STEP'));
      f.recorded.decisionOfLatestStep.mockRejectedValueOnce(error);
      expect(await f.service.decide(actor, 'ticket', body)).toEqual([
        { requestId: 'r1', outcome: 'RETRYABLE', reason: 'TRANSIENT_FAILURE' },
        { requestId: 'r2', outcome: 'APPROVED', reason: null },
      ]);
    },
  );
  // Removing selected-only handling or the two-step guard, or changing the bounce destination, breaks these cases.
  it.each([
    [
      'A',
      ['r2', 'r1'],
      'APPROVE',
      [
        { requestId: 'r1', outcome: 'APPROVED', reason: null },
        { requestId: 'r2', outcome: 'APPROVED', reason: null },
      ],
      ['r1', 'r2'],
    ],
    [
      'B',
      ['outside', 'r1'],
      'APPROVE',
      [
        { requestId: 'r1', outcome: 'APPROVED', reason: null },
        { requestId: 'outside', outcome: 'SKIPPED', reason: 'NOT_IN_TICKET' },
      ],
      ['r1'],
    ],
    ['C', ['r1'], 'APPROVE', [{ requestId: 'r1', outcome: 'SKIPPED', reason: 'USE_BATCH' }], []],
    ['D', ['r1'], 'RETURN', [{ requestId: 'r1', outcome: 'RETURNED', reason: null }], ['r1']],
    [
      'E',
      ['r1', 'r2'],
      'APPROVE',
      [
        { requestId: 'r1', outcome: 'APPROVED', reason: null },
        { requestId: 'r2', outcome: 'SKIPPED', reason: 'RECHECKED_RETURNED_TO_REQUESTER' },
      ],
      ['r1', 'r2'],
    ],
    ['F', ['r1'], 'APPROVE', [{ requestId: 'r1', outcome: 'APPROVED', reason: 'ALREADY_DECIDED' }], ['r1']],
    [
      'G',
      ['r1'],
      'APPROVE',
      [{ requestId: 'r1', outcome: 'SKIPPED', reason: 'RECHECKED_RETURNED_TO_REQUESTER' }],
      ['r1'],
    ],
  ] as const)('case %s', async (caseId, ids, decision, expected, calls) => {
    const f = build();
    if (caseId === 'C') f.visible.records[0] = record('r1', 'VIA_HEAD');
    if (caseId === 'D')
      f.decisions.decide.mockResolvedValue({
        status: 'DECIDED',
        decision: 'RETURNED',
        requestState: 'AWAITING_REQUESTER_REVISION',
      });
    if (caseId === 'E')
      f.decisions.decide
        .mockResolvedValueOnce({ status: 'DECIDED', decision: 'APPROVED' })
        .mockResolvedValueOnce({ status: 'BOUNCED', to: 'REQUESTER' });
    if (caseId === 'F') {
      f.decisions.decide.mockRejectedValue(new SpendDecisionRefusedError('NO_SPEND_STEP'));
      f.recorded.decisionOfLatestStep.mockResolvedValue('APPROVED');
    }
    if (caseId === 'G') {
      f.decisions.decide.mockResolvedValue({ status: 'BOUNCED', to: 'REQUESTER' });
      expect(
        spendItemOutcome({
          context: 'BATCH',
          result: { status: 'BOUNCED', to: 'HEAD', reasons: ['OVER_RESERVE'], overBy: '1' },
        }),
      ).toEqual({ kind: 'RESULT', outcome: 'SKIPPED', reason: 'RECHECKED_RETURNED_TO_HEAD' });
    }
    expect(await f.service.decide(actor, 'ticket', { ...body, requestIds: [...ids], decision })).toEqual(expected);
    const actual = f.decisions.decide.mock.calls as unknown as [unknown, string, unknown, unknown][];
    expect(actual.map((call) => call[1])).toEqual(calls);
    expect(actual.every((call) => call[3] === judged)).toBe(true);
    expect(f.checklists.judge).toHaveBeenCalledTimes(1);
    expect(f.checklists.judge).toHaveBeenCalledWith(tx, {
      organizationId: 'org',
      stepCode: '1.7',
      checklist: body.checklist,
      decision,
      reason: undefined,
    });
  });

  // A closed step reports a matching replay; otherwise keep the refusal of that step.
  it.each([
    ['NO_SPEND_STEP', null, 'SKIPPED', 'NO_SPEND_STEP'],
    ['NO_SPEND_STEP', 'RETURNED', 'SKIPPED', 'NO_SPEND_STEP'],
    ['STEP_NOT_PENDING', null, 'SKIPPED', 'NOT_CHECKABLE'],
    ['STEP_NOT_PENDING', 'APPROVED', 'APPROVED', 'ALREADY_DECIDED'],
    ['NO_SPEND_STEP', 'APPROVED', 'APPROVED', 'ALREADY_DECIDED'],
  ] as const)('reports the replay of %s with latest decision %s', async (failure, latest, outcome, reason) => {
    const f = build();
    f.decisions.decide.mockRejectedValue(new SpendDecisionRefusedError(failure));
    f.recorded.decisionOfLatestStep.mockResolvedValue(latest);
    expect(await f.service.decide(actor, 'ticket', { ...body, requestIds: ['r1'] })).toEqual([
      { requestId: 'r1', outcome, reason },
    ]);
    expect(f.recorded.decisionOfLatestStep).toHaveBeenCalledWith('r1', 'approver');
  });

  it.each([
    ['RETURN', 'RETURNED'],
    ['REJECT', 'REJECTED'],
  ] as const)('recognizes a matching %s replay', async (decision, recorded) => {
    const f = build();
    f.checklists.judge.mockResolvedValue(activeJudged);
    f.decisions.decide.mockRejectedValue(new SpendDecisionRefusedError('NO_SPEND_STEP'));
    f.recorded.decisionOfLatestStep.mockResolvedValue(recorded);
    expect(await f.service.decide(actor, 'ticket', { ...body, requestIds: ['r1'], decision })).toEqual([
      { requestId: 'r1', outcome: recorded, reason: 'ALREADY_DECIDED' },
    ]);
    expect(f.decisions.preflight).not.toHaveBeenCalled();
  });

  it.each([
    ['missing', new AccessRequestNotFoundError(), 'SKIPPED', 'NOT_IN_TICKET'],
    ['assignee', new SpendDecisionRefusedError('NOT_THE_ASSIGNEE'), 'SKIPPED', 'NOT_THE_ASSIGNEE'],
    ['own', new SpendDecisionRefusedError('OWN_REQUEST'), 'SKIPPED', 'OWN_REQUEST'],
    ['commitment', new BudgetCommitmentNotHoldableError('NO_APPROVED_BUDGET'), 'SKIPPED', 'COMMITMENT_NOT_HOLDABLE'],
    ['transient', new TransientDatabaseError('40P01', null), 'RETRYABLE', 'TRANSIENT_FAILURE'],
  ] as const)('maps the known %s failure', async (_name, error, outcome, reason) => {
    const f = build();
    f.decisions.decide.mockRejectedValue(error);
    expect(await f.service.decide(actor, 'ticket', { ...body, requestIds: ['r1'] })).toEqual([
      { requestId: 'r1', outcome, reason },
    ]);
  });

  it('conceals invisible members before deciding and propagates unknown failures', async () => {
    const f = build();
    f.visible.visibleIds.delete('r1');
    expect(await f.service.decide(actor, 'ticket', { ...body, requestIds: ['r1'] })).toEqual([
      { requestId: 'r1', outcome: 'SKIPPED', reason: 'NOT_IN_TICKET' },
    ]);
    expect(f.decisions.decide).not.toHaveBeenCalled();
    const error = new Error('price cannot be assessed');
    f.decisions.decide.mockRejectedValue(error);
    await expect(f.service.decide(actor, 'ticket', { ...body, requestIds: ['r2'] })).rejects.toBe(error);
  });

  it('propagates checklist errors before any item decision', async () => {
    const f = build();
    f.checklists.judge.mockRejectedValue(new PolicyChecklistHasNoError('1.7', []));
    const error: unknown = await f.service.decide(actor, 'ticket', body).catch((e: unknown) => e);
    expect(toChecklistApiException(error)?.getStatus()).toBe(422);
    expect(toChecklistApiException(error)?.getResponse()).toMatchObject({ code: 'POLICY.CHECKLIST_HAS_NO' });
    expect(f.decisions.decide).not.toHaveBeenCalled();
  });
});

describe('ticket spend cross-check preflight', () => {
  it('writes none of three items while one mismatch is unconfirmed', async () => {
    const f = build();
    f.checklists.judge.mockResolvedValue(activeJudged);
    f.decisions.preflight.mockResolvedValue({ errors: new Map(), mismatches: [mismatch] });
    expect(await f.service.decide(actor, 'ticket', { ...body, requestIds: ['r1', 'r2', 'r3'] })).toEqual([
      { requestId: 'r1', outcome: 'SKIPPED', reason: 'CROSS_CHECK_PENDING' },
      { requestId: 'r2', outcome: 'SKIPPED', reason: 'CROSS_CHECK_UNCONFIRMED', mismatches: [evidence] },
      { requestId: 'r3', outcome: 'SKIPPED', reason: 'CROSS_CHECK_PENDING' },
    ]);
    expect(f.decisions.decide).not.toHaveBeenCalled();
  });
  it('keeps visibility and one-step guards ahead of evidence', async () => {
    const f = build();
    f.checklists.judge.mockResolvedValue(activeJudged);
    f.visible.records[0] = record('r1', 'VIA_HEAD');
    f.visible.visibleIds.delete('r3');
    f.decisions.preflight.mockResolvedValue({ errors: new Map(), mismatches: [mismatch] });
    expect(await f.service.decide(actor, 'ticket', { ...body, requestIds: ['r1', 'r2', 'r3', 'foreign'] })).toEqual([
      { requestId: 'r1', outcome: 'SKIPPED', reason: 'USE_BATCH' },
      { requestId: 'r2', outcome: 'SKIPPED', reason: 'CROSS_CHECK_UNCONFIRMED', mismatches: [evidence] },
      { requestId: 'r3', outcome: 'SKIPPED', reason: 'NOT_IN_TICKET' },
      { requestId: 'foreign', outcome: 'SKIPPED', reason: 'NOT_IN_TICKET' },
    ]);
    expect(f.decisions.preflight).toHaveBeenCalledWith(tx, actor, expect.objectContaining({ requestIds: ['r2'] }));
    expect(f.decisions.decide).not.toHaveBeenCalled();
  });
  it('maps a new conflict under the item lock and forwards confirmations plus analysisId', async () => {
    const f = build();
    f.checklists.judge.mockResolvedValue(activeJudged);
    f.decisions.decide.mockRejectedValueOnce(new PolicyCrossCheckUnconfirmedError([mismatch]));
    const confirmations = [{ requestId: 'r2', questionCode: '1.7-08', note: 'Both needed' }];
    const analysisId = '019a0000-0000-7000-8000-000000000009';
    expect(await f.service.decide(actor, 'ticket', { ...body, requestIds: ['r2'], confirmations, analysisId })).toEqual(
      [{ requestId: 'r2', outcome: 'SKIPPED', reason: 'CROSS_CHECK_UNCONFIRMED', mismatches: [evidence] }],
    );
    expect(f.decisions.decide).toHaveBeenCalledWith(
      actor,
      'r2',
      expect.objectContaining({ analysisId }),
      activeJudged,
      { mode: 'COLLECT', confirmations },
    );
  });
});
