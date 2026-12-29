import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { GrantQueueState } from '../grant-queue/grant-queue.repo';
import { GRANT_STAGE_RULES, grantStageOf } from './grant-stage.policy';
import type { GrantStage } from './grant-stage.types';

/** State mapping locked to the SQL `CASE` expressions below and cross-checked with `grantStageOf` (SPEC 1.7 §4.5.1). */
const GRANT_QUEUE_STATE_MAP: {
  readonly single: Readonly<Record<string, GrantQueueState>>;
  readonly groupLine: Readonly<Record<string, GrantQueueState>>;
} = {
  single: {
    AWAITING_EXECUTION: 'WAITING',
    EXECUTING: 'EXECUTING',
    AWAITING_IT_CLOSE: 'EXECUTING',
    COMPLETED: 'DONE',
    FAILED: 'DONE',
  },
  groupLine: {
    APPROVED: 'WAITING',
    EXECUTING: 'EXECUTING',
    AWAITING_IT_CLOSE: 'EXECUTING',
    COMPLETED: 'DONE',
    FAILED: 'DONE',
  },
};

const QUEUE_TO_STAGE: Record<GrantQueueState, GrantStage> = {
  WAITING: 'WAITING_GRANT',
  EXECUTING: 'GRANTING',
  DONE: 'DONE',
};

describe('grantStageOf & GRANT_STAGE_RULES (SPEC 1.7 §4.5, VD-45u, MUT-20, MUT-21)', () => {
  it.each(['GRANT', 'SERVICE_ACCOUNT', 'RENEWAL'] as const)(
    'VD-45u (MUT-20, MUT-21): maps every single-request state for %s',
    (type) => {
      expect(grantStageOf({ type, requestState: 'AWAITING_EXECUTION' })).toBe('WAITING_GRANT');
      expect(grantStageOf({ type, requestState: 'EXECUTING' })).toBe('GRANTING');
      expect(grantStageOf({ type, requestState: 'AWAITING_IT_CLOSE' })).toBe('GRANTING');
      expect(grantStageOf({ type, requestState: 'COMPLETED' })).toBe('DONE');
      expect(grantStageOf({ type, requestState: 'FAILED' })).toBe('DONE');

      for (const preApproval of [
        'DRAFT',
        'PENDING',
        'AWAITING_REQUESTER_REVISION',
        'WAITING_CONTROLLED',
        'AWAITING_SPEND_SUBMISSION',
        'AWAITING_SPEND_DECISION',
      ]) {
        expect(grantStageOf({ type, requestState: preApproval })).toBe('NOT_APPROVED');
      }

      for (const ended of ['REJECTED', 'WITHDRAWN', 'CANCELLED']) {
        expect(grantStageOf({ type, requestState: ended })).toBeNull();
      }
    },
  );

  it('VD-45u (MUT-20): maps every GROUP_GRANT line state by lineState', () => {
    expect(grantStageOf({ type: 'GROUP_GRANT', requestState: 'AWAITING_EXECUTION', lineState: 'APPROVED' })).toBe(
      'WAITING_GRANT',
    );
    expect(grantStageOf({ type: 'GROUP_GRANT', requestState: 'EXECUTING', lineState: 'EXECUTING' })).toBe('GRANTING');
    expect(grantStageOf({ type: 'GROUP_GRANT', requestState: 'EXECUTING', lineState: 'AWAITING_IT_CLOSE' })).toBe(
      'GRANTING',
    );
    expect(grantStageOf({ type: 'GROUP_GRANT', requestState: 'COMPLETED', lineState: 'COMPLETED' })).toBe('DONE');
    expect(grantStageOf({ type: 'GROUP_GRANT', requestState: 'COMPLETED', lineState: 'FAILED' })).toBe('DONE');
    expect(grantStageOf({ type: 'GROUP_GRANT', requestState: 'PENDING', lineState: 'AWAITING_NEED' })).toBe(
      'NOT_APPROVED',
    );
    expect(
      grantStageOf({ type: 'GROUP_GRANT', requestState: 'AWAITING_SPEND_DECISION', lineState: 'NEED_CONFIRMED' }),
    ).toBe('NOT_APPROVED');
    for (const ended of ['NEED_REJECTED', 'SPEND_REJECTED', 'WITHDRAWN', 'DROPPED', 'CANCELLED']) {
      expect(grantStageOf({ type: 'GROUP_GRANT', requestState: 'CANCELLED', lineState: ended })).toBeNull();
    }
  });

  it('locks SQL CASE in grant-queue.repo.ts to GRANT_QUEUE_STATE_MAP and grantStageOf (excluding RENEWAL)', () => {
    const sqlSource = readFileSync(join(__dirname, '..', 'grant-queue', 'grant-queue.repo.ts'), 'utf8');
    const singleCase = /CASE r\.state::text([\s\S]*?)END AS queue_state/.exec(sqlSource)?.[1] ?? '';
    const lineCase = /CASE l\.state::text([\s\S]*?)END AS queue_state/.exec(sqlSource)?.[1] ?? '';
    const singleFilter = /r\.state IN \(([^)]+)\)/.exec(sqlSource)?.[1] ?? '';

    expect(singleCase).not.toBe('');
    expect(lineCase).not.toBe('');

    for (const [state, queueState] of Object.entries(GRANT_QUEUE_STATE_MAP.single)) {
      expect(singleFilter).toContain(`'${state}'`);
      if (queueState === 'WAITING' || queueState === 'DONE') {
        expect(singleCase).toContain(`WHEN '${state}' THEN '${queueState}'`);
      } else {
        expect(singleCase).toContain(`ELSE 'EXECUTING'`);
      }
      expect(grantStageOf({ type: 'GRANT', requestState: state })).toBe(QUEUE_TO_STAGE[queueState]);
      expect(grantStageOf({ type: 'SERVICE_ACCOUNT', requestState: state })).toBe(QUEUE_TO_STAGE[queueState]);
      expect(GRANT_STAGE_RULES.request[state]).toBe(QUEUE_TO_STAGE[queueState]);
    }

    for (const [lineState, queueState] of Object.entries(GRANT_QUEUE_STATE_MAP.groupLine)) {
      if (queueState === 'WAITING' || queueState === 'DONE') {
        expect(lineCase).toContain(`WHEN '${lineState}' THEN '${queueState}'`);
      } else {
        expect(lineCase).toContain(`ELSE 'EXECUTING'`);
      }
      expect(grantStageOf({ type: 'GROUP_GRANT', requestState: 'EXECUTING', lineState })).toBe(
        QUEUE_TO_STAGE[queueState],
      );
      expect(GRANT_STAGE_RULES.groupLine[lineState]).toBe(QUEUE_TO_STAGE[queueState]);
    }
  });
});
