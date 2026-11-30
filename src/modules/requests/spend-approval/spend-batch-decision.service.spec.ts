import type { SpendBatchGroupReturnService } from './spend-batch-group-return.service';
import { TransientDatabaseError } from '../../../infrastructure/database/transaction-runner';
import { BudgetCommitmentExistsError, BudgetCommitmentNotHoldableError } from '../../budgets/public/budgets.errors';
import { AccessRequestGroupUsesLinesError, AccessRequestNotFoundError } from '../access-request/access-request.errors';
import { SpendDecisionRefusedError } from '../spend/spend.errors';
import { SpendBatchDecisionService } from './spend-batch-decision.service';
import { PolicyCrossCheckUnconfirmedError } from '../policy-cross-check/policy-cross-check.errors';
import type { CrossCheckResult } from '../policy-cross-check/policy-cross-check.types';

const ACTOR = { employeeId: 'actor' } as never;
const BATCH_ID = 'batch-1';
const FIRST = '00000000-0000-4000-8000-000000000001';
const SECOND = '00000000-0000-4000-8000-000000000002';
const THIRD = '00000000-0000-4000-8000-000000000003';
const crossAnswers = [{ itemCode: '1.7-08', answer: 'YES', check: 'PERSON', crossCheck: 'SAME_GROUP_HELD' }];
const mismatch: CrossCheckResult = {
  requestId: FIRST,
  lineEmployeeId: null,
  questionCode: '1.7-08',
  answer: 'YES',
  systemResult: 'FAIL',
  factCode: 'SAME_GROUP_HELD',
  heldPlanName: 'Editor Pro',
};

function build(
  decide: jest.Mock,
  options: {
    returnWhole?: jest.Mock;
    recorded?: 'APPROVED' | 'REJECTED' | 'RETURNED' | null;
    batchOf?: string[];
    preflight?: jest.Mock;
    answers?: typeof crossAnswers;
  } = {},
) {
  const batches = {
    heldBy: jest.fn().mockResolvedValue(options.batchOf ?? [FIRST, SECOND]),
    findById: jest.fn().mockResolvedValue({ organizationId: 'org' }),
    requestIdsOf: jest.fn().mockResolvedValue(options.batchOf ?? [FIRST, SECOND]),
  };
  const runner = { run: jest.fn((fn: (tx: unknown) => unknown) => fn({})) };
  const checklists = {
    judge: jest.fn().mockResolvedValue({ verdict: { answers: options.answers ?? [] }, reason: null }),
  };

  return new SpendBatchDecisionService(
    batches as never,
    {
      decide,
      preflight: options.preflight ?? jest.fn().mockResolvedValue({ errors: new Map(), mismatches: [] }),
    } as never,
    runner as never,
    checklists as never,
    { returnWhole: options.returnWhole ?? jest.fn() } as never,
    { decisionOfLatestStep: jest.fn().mockResolvedValue(options.recorded ?? null) } as never,
  );
}

describe('FX-T1: a commitment that cannot be held skips the request of a batch', () => {
  const body = { decision: 'APPROVE', requestIds: [FIRST, SECOND] } as never;

  it.each([
    ['BudgetCommitmentNotHoldableError', () => new BudgetCommitmentNotHoldableError('NO_APPROVED_BUDGET', 2026)],
    ['BudgetCommitmentExistsError', () => new BudgetCommitmentExistsError(2026)],
  ])('skips with COMMITMENT_NOT_HOLDABLE on %s and goes on with the next request', async (_name, make) => {
    const decide = jest
      .fn()
      .mockRejectedValueOnce(make())
      .mockResolvedValueOnce({ status: 'DECIDED', decision: 'APPROVED' });

    const results = await build(decide).decide(ACTOR, BATCH_ID, body);

    expect(results).toEqual([
      { requestId: FIRST, outcome: 'SKIPPED', reason: 'COMMITMENT_NOT_HOLDABLE' },
      { requestId: SECOND, outcome: 'APPROVED', reason: null },
    ]);
  });

  it('still throws an error nobody maps', async () => {
    const decide = jest.fn().mockRejectedValue(new Error('boom'));

    await expect(build(decide).decide(ACTOR, BATCH_ID, body)).rejects.toThrow('boom');
  });
});

describe('batch spend cross-check preflight', () => {
  it('preserves input order and membership and writes no request on an unconfirmed mismatch', async () => {
    const decide = jest.fn().mockResolvedValue({ status: 'DECIDED', decision: 'APPROVED' });
    const preflight = jest.fn().mockResolvedValue({ errors: new Map(), mismatches: [mismatch] });
    const foreign = '00000000-0000-4000-8000-000000000099';
    const result = await build(decide, { preflight, answers: crossAnswers }).decide(ACTOR, BATCH_ID, {
      decision: 'APPROVE',
      requestIds: [SECOND, FIRST, foreign],
    } as never);
    expect(result).toEqual([
      { requestId: SECOND, outcome: 'SKIPPED', reason: 'CROSS_CHECK_PENDING' },
      {
        requestId: FIRST,
        outcome: 'SKIPPED',
        reason: 'CROSS_CHECK_UNCONFIRMED',
        mismatches: [{ questionCode: '1.7-08', factCode: 'SAME_GROUP_HELD', heldPlanName: 'Editor Pro' }],
      },
      { requestId: foreign, outcome: 'SKIPPED', reason: 'NOT_IN_BATCH' },
    ]);
    expect(preflight).toHaveBeenCalledWith(
      expect.anything(),
      ACTOR,
      expect.objectContaining({ requestIds: [SECOND, FIRST] }),
    );
    expect(decide).not.toHaveBeenCalled();
  });
  it('preserves group and assignee refusals without exposing their holdings', async () => {
    const decide = jest.fn();
    const preflight = jest.fn().mockResolvedValue({
      errors: new Map([
        [THIRD, new AccessRequestGroupUsesLinesError()],
        [SECOND, new SpendDecisionRefusedError('NOT_THE_ASSIGNEE')],
      ]),
      mismatches: [mismatch],
    });
    expect(
      await build(decide, { preflight, answers: crossAnswers, batchOf: [FIRST, SECOND, THIRD] }).decide(
        ACTOR,
        BATCH_ID,
        { decision: 'APPROVE', requestIds: [THIRD, SECOND, FIRST] } as never,
      ),
    ).toEqual([
      { requestId: THIRD, outcome: 'SKIPPED', reason: 'GROUP_NEEDS_LINES' },
      { requestId: SECOND, outcome: 'SKIPPED', reason: 'NOT_THE_ASSIGNEE' },
      {
        requestId: FIRST,
        outcome: 'SKIPPED',
        reason: 'CROSS_CHECK_UNCONFIRMED',
        mismatches: [{ questionCode: '1.7-08', factCode: 'SAME_GROUP_HELD', heldPlanName: 'Editor Pro' }],
      },
    ]);
    expect(decide).not.toHaveBeenCalled();
  });
  it.each([undefined, '019a0000-0000-7000-8000-000000000009'])(
    'skips preflight for a whole-batch RETURN and forwards optional analysisId %s',
    async (analysisId) => {
      const decide = jest.fn().mockRejectedValue(new AccessRequestGroupUsesLinesError());
      const preflight = jest.fn();
      const returnWhole = jest
        .fn<
          ReturnType<SpendBatchGroupReturnService['returnWhole']>,
          Parameters<SpendBatchGroupReturnService['returnWhole']>
        >()
        .mockResolvedValue({ requestState: 'AWAITING_SPEND_SUBMISSION' });
      expect(
        await build(decide, { preflight, returnWhole, answers: crossAnswers, batchOf: [FIRST] }).decide(
          ACTOR,
          BATCH_ID,
          { decision: 'RETURN', reason: 'Please clarify', analysisId } as never,
        ),
      ).toEqual([{ requestId: FIRST, outcome: 'RETURNED', reason: null }]);
      expect(preflight).not.toHaveBeenCalled();
      expect(returnWhole.mock.calls[0][3]).toBe(analysisId);
    },
  );
  it('maps a new mismatch under the item lock without discarding another completed item', async () => {
    const decide = jest
      .fn()
      .mockResolvedValueOnce({ status: 'DECIDED', decision: 'APPROVED' })
      .mockRejectedValueOnce(new PolicyCrossCheckUnconfirmedError([mismatch]));
    expect(
      await build(decide, { answers: crossAnswers }).decide(ACTOR, BATCH_ID, {
        decision: 'APPROVE',
        requestIds: [SECOND, FIRST],
      } as never),
    ).toEqual([
      { requestId: SECOND, outcome: 'APPROVED', reason: null },
      {
        requestId: FIRST,
        outcome: 'SKIPPED',
        reason: 'CROSS_CHECK_UNCONFIRMED',
        mismatches: [{ questionCode: '1.7-08', factCode: 'SAME_GROUP_HELD', heldPlanName: 'Editor Pro' }],
      },
    ]);
  });
});

describe('a transient database failure of one request is retried on its own, and a request already decided by the caller says so', () => {
  const approve = { decision: 'APPROVE', requestIds: [FIRST, SECOND, THIRD] } as never;

  it('answers RETRYABLE for the request whose transaction failed transiently and decides the ones after it', async () => {
    const decide = jest
      .fn()
      .mockResolvedValueOnce({ status: 'DECIDED', decision: 'APPROVED' })
      .mockRejectedValueOnce(new TransientDatabaseError('40P01', new Error('deadlock detected')))
      .mockResolvedValueOnce({ status: 'DECIDED', decision: 'APPROVED' });

    const results = await build(decide, { batchOf: [FIRST, SECOND, THIRD] }).decide(ACTOR, BATCH_ID, approve);

    expect(results).toEqual([
      { requestId: FIRST, outcome: 'APPROVED', reason: null },
      { requestId: SECOND, outcome: 'RETRYABLE', reason: 'TRANSIENT_FAILURE' },
      { requestId: THIRD, outcome: 'APPROVED', reason: null },
    ]);
  });

  it('answers RETRYABLE when the return of a whole group fails transiently', async () => {
    const decide = jest.fn().mockRejectedValue(new AccessRequestGroupUsesLinesError());
    const returnWhole = jest.fn().mockRejectedValue(new TransientDatabaseError('40001', new Error('serialization')));

    const results = await build(decide, { returnWhole }).decide(ACTOR, BATCH_ID, {
      decision: 'RETURN',
      reason: 'Missing quote',
    } as never);

    expect(results).toEqual([
      { requestId: FIRST, outcome: 'RETRYABLE', reason: 'TRANSIENT_FAILURE' },
      { requestId: SECOND, outcome: 'RETRYABLE', reason: 'TRANSIENT_FAILURE' },
    ]);
  });

  it('still throws an error that is not transient', async () => {
    const decide = jest.fn().mockRejectedValue(new Error('boom'));

    await expect(build(decide).decide(ACTOR, BATCH_ID, approve)).rejects.toThrow('boom');
  });

  const noOpenStep = () => new SpendDecisionRefusedError('NO_SPEND_STEP');

  it('gives back what the caller already decided on the latest spend step, with ALREADY_DECIDED, when the batch is sent again', async () => {
    const decide = jest.fn().mockRejectedValue(noOpenStep());

    const results = await build(decide, { recorded: 'APPROVED' }).decide(ACTOR, BATCH_ID, {
      decision: 'APPROVE',
      requestIds: [FIRST],
    } as never);

    expect(results).toEqual([{ requestId: FIRST, outcome: 'APPROVED', reason: 'ALREADY_DECIDED' }]);
  });

  it('keeps SKIPPED NO_SPEND_STEP when the caller decided otherwise on that step, or nothing', async () => {
    const decide = jest.fn().mockRejectedValue(noOpenStep());
    const body = { decision: 'APPROVE', requestIds: [FIRST] } as never;

    expect(await build(decide, { recorded: 'REJECTED' }).decide(ACTOR, BATCH_ID, body)).toEqual([
      { requestId: FIRST, outcome: 'SKIPPED', reason: 'NO_SPEND_STEP' },
    ]);
    expect(await build(decide, { recorded: null }).decide(ACTOR, BATCH_ID, body)).toEqual([
      { requestId: FIRST, outcome: 'SKIPPED', reason: 'NO_SPEND_STEP' },
    ]);
  });

  it('keeps SKIPPED NO_SPEND_STEP for a request that is not found, even when the caller decided something on a step', async () => {
    const decide = jest.fn().mockRejectedValue(new AccessRequestNotFoundError());

    const results = await build(decide, { recorded: 'APPROVED' }).decide(ACTOR, BATCH_ID, {
      decision: 'APPROVE',
      requestIds: [FIRST],
    } as never);

    expect(results).toEqual([{ requestId: FIRST, outcome: 'SKIPPED', reason: 'NO_SPEND_STEP' }]);
  });

  it('answers ALREADY_DECIDED for the return of a whole group sent again', async () => {
    const decide = jest.fn().mockRejectedValue(new AccessRequestGroupUsesLinesError());
    const returnWhole = jest.fn().mockRejectedValue(noOpenStep());

    const results = await build(decide, { returnWhole, recorded: 'RETURNED', batchOf: [FIRST] }).decide(
      ACTOR,
      BATCH_ID,
      { decision: 'RETURN', reason: 'Missing quote' } as never,
    );

    expect(results).toEqual([{ requestId: FIRST, outcome: 'RETURNED', reason: 'ALREADY_DECIDED' }]);
  });

  it('keeps other refusals of a request as SKIPPED with their own reason, whatever the caller decided before', async () => {
    const decide = jest.fn().mockRejectedValue(new SpendDecisionRefusedError('OWN_REQUEST'));

    const results = await build(decide, { recorded: 'APPROVED' }).decide(ACTOR, BATCH_ID, {
      decision: 'APPROVE',
      requestIds: [FIRST],
    } as never);

    expect(results).toEqual([{ requestId: FIRST, outcome: 'SKIPPED', reason: 'OWN_REQUEST' }]);
  });
});
