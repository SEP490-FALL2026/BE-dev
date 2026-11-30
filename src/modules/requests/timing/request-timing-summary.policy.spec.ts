import {
  headWaitIntervalsOf,
  medianOfSeconds,
  summaryOf,
  waitingSecondsOf,
  type SummaryRequestSample,
} from './request-timing-summary.policy';
import type { TimingStep } from './request-timing.policy';

const ms = (iso: string) => new Date(iso);
const plusSeconds = (base: Date, sec: number) => new Date(base.getTime() + sec * 1000);
const T0 = ms('2026-10-05T02:00:00.000Z'); // 09:00 Asia/Ho_Chi_Minh

function makeGrantSample(
  id: string,
  totalSeconds: number,
  options: {
    approvalSeconds?: number;
    type?: string;
    grantCompletedAt?: Date | null;
    needCreatedAt?: Date;
    needDecidedAt?: Date | null;
    needSteps?: { id: string; createdAt: Date; decidedAt: Date | null }[];
    extraSteps?: TimingStep[];
  } = {},
): SummaryRequestSample {
  const approvalSeconds = options.approvalSeconds ?? Math.floor(totalSeconds / 2);
  const needCreated = options.needCreatedAt ?? T0;
  const needDecided =
    options.needDecidedAt !== undefined
      ? options.needDecidedAt
      : plusSeconds(needCreated, Math.min(3600, Math.floor(approvalSeconds / 2)));
  const approvedAt = plusSeconds(T0, approvalSeconds);
  const completedAt = options.grantCompletedAt !== undefined ? options.grantCompletedAt : plusSeconds(T0, totalSeconds);

  const defaultNeedSteps = options.needSteps ?? [
    { id: `${id}-need-1`, createdAt: needCreated, decidedAt: needDecided },
  ];
  const steps: TimingStep[] = [
    ...defaultNeedSteps.map((s) => ({
      kind: 'NEED' as const,
      state: s.decidedAt ? 'APPROVED' : 'WAITING',
      createdAt: s.createdAt,
      decidedAt: s.decidedAt,
    })),
    ...(options.extraSteps ?? []),
    {
      kind: 'SPEND_APPROVAL' as const,
      state: 'APPROVED',
      createdAt: plusSeconds(approvedAt, -600),
      decidedAt: approvedAt,
    },
  ];

  return {
    id,
    type: options.type ?? 'GRANT',
    needSteps: defaultNeedSteps,
    facts: {
      requestState: completedAt ? 'COMPLETED' : 'EXECUTING',
      submittedAt: T0,
      grantCompletedAt: completedAt,
      steps,
      queueSentAt: null,
    },
  };
}

describe('request-timing-summary.policy (KPI-2)', () => {
  describe('medianOfSeconds', () => {
    it.each([
      ['empty returns null', [], null],
      ['single returns itself', [42], 42],
      ['odd unsorted (A)', [400, 100, 200], 200],
      ['even unsorted (B)', [400, 100, 300, 200], 250],
      ['fractional average of middle two', [10, 11], 10.5],
    ])('%s', (_label, values, expected) => {
      expect(medianOfSeconds(values)).toBe(expected);
    });
  });

  describe('headWaitIntervalsOf & waitingSecondsOf', () => {
    it('subtracts born-waiting interval closed by STEP_ASSIGNED_FROM_WAIT (C)', () => {
      const createdAt = T0;
      const decidedAt = plusSeconds(T0, 7200);
      const res = headWaitIntervalsOf({ createdAt, decidedAt }, [
        {
          action: 'ACCESS_REQUEST.STEP_ASSIGNED_FROM_WAIT',
          occurredAt: plusSeconds(T0, 3600),
          waitingReason: null,
          requesterBecameHead: false,
        },
      ]);

      expect(res.requesterBecameHead).toBe(false);
      expect(res.intervals).toEqual([{ from: createdAt, to: plusSeconds(T0, 3600) }]);
      expect(waitingSecondsOf(res.intervals)).toBe(3600);
    });

    it('captures re-waiting due to NO_DEPARTMENT_HEAD and leaves NO_SPENDING_APPROVER unsubtracted (C2, C3)', () => {
      const createdAt = T0;
      const decidedAt = plusSeconds(T0, 10000);
      const midWait = headWaitIntervalsOf({ createdAt, decidedAt }, [
        {
          action: 'ACCESS_REQUEST.STEP_WAITING',
          occurredAt: plusSeconds(T0, 1000),
          waitingReason: 'NO_DEPARTMENT_HEAD',
          requesterBecameHead: false,
        },
        {
          action: 'ACCESS_REQUEST.STEP_ASSIGNED_FROM_WAIT',
          occurredAt: plusSeconds(T0, 2800),
          waitingReason: null,
          requesterBecameHead: false,
        },
      ]);
      expect(waitingSecondsOf(midWait.intervals)).toBe(1800);

      const spendWait = headWaitIntervalsOf({ createdAt, decidedAt }, [
        {
          action: 'ACCESS_REQUEST.STEP_WAITING',
          occurredAt: plusSeconds(T0, 1000),
          waitingReason: 'NO_SPENDING_APPROVER',
          requesterBecameHead: false,
        },
        {
          action: 'ACCESS_REQUEST.STEP_ASSIGNED_FROM_WAIT',
          occurredAt: plusSeconds(T0, 5000),
          waitingReason: null,
          requesterBecameHead: false,
        },
      ]);
      expect(waitingSecondsOf(spendWait.intervals)).toBe(0);
    });

    it('closes NO_DEPARTMENT_HEAD wait at decidedAt or tracks unclosed when decidedAt is null', () => {
      const closedAtDecision = headWaitIntervalsOf({ createdAt: T0, decidedAt: plusSeconds(T0, 5000) }, [
        {
          action: 'ACCESS_REQUEST.STEP_WAITING',
          occurredAt: plusSeconds(T0, 2000),
          waitingReason: 'NO_DEPARTMENT_HEAD',
          requesterBecameHead: false,
        },
      ]);
      expect(waitingSecondsOf(closedAtDecision.intervals)).toBe(3000);

      const unclosed = headWaitIntervalsOf({ createdAt: T0, decidedAt: null }, [
        {
          action: 'ACCESS_REQUEST.STEP_WAITING',
          occurredAt: plusSeconds(T0, 2000),
          waitingReason: 'NO_DEPARTMENT_HEAD',
          requesterBecameHead: false,
        },
      ]);
      expect(unclosed.intervals).toEqual([{ from: plusSeconds(T0, 2000), to: null }]);
      expect(waitingSecondsOf(unclosed.intervals)).toBe(0);
    });

    it('handles STEP_NOT_REQUIRED for WAITING, born-waiting, and requester-already-head (C4, C5, C6)', () => {
      const c4 = headWaitIntervalsOf({ createdAt: T0, decidedAt: plusSeconds(T0, 5000) }, [
        {
          action: 'ACCESS_REQUEST.STEP_WAITING',
          occurredAt: plusSeconds(T0, 100),
          waitingReason: 'NO_DEPARTMENT_HEAD',
          requesterBecameHead: false,
        },
        {
          action: 'ACCESS_REQUEST.STEP_NOT_REQUIRED',
          occurredAt: plusSeconds(T0, 2000),
          waitingReason: null,
          requesterBecameHead: true,
        },
      ]);
      expect(c4).toEqual({ intervals: [], requesterBecameHead: true });

      const c5 = headWaitIntervalsOf({ createdAt: T0, decidedAt: plusSeconds(T0, 2000) }, [
        {
          action: 'ACCESS_REQUEST.STEP_NOT_REQUIRED',
          occurredAt: plusSeconds(T0, 1000),
          waitingReason: null,
          requesterBecameHead: true,
        },
      ]);
      expect(c5).toEqual({ intervals: [], requesterBecameHead: true });

      const c6 = headWaitIntervalsOf({ createdAt: T0, decidedAt: T0 }, [
        {
          action: 'ACCESS_REQUEST.STEP_NOT_REQUIRED',
          occurredAt: T0,
          waitingReason: null,
          requesterBecameHead: true,
        },
      ]);
      expect(c6).toEqual({ intervals: [], requesterBecameHead: false });
    });
  });

  describe('summaryOf', () => {
    it('computes medians for A (3 requests: 100/200/400 -> 200) and excludes incomplete grants (E)', () => {
      const result = summaryOf({
        from: '2026-10-05',
        to: '2026-10-10',
        timeZone: 'Asia/Ho_Chi_Minh',
        requests: [
          makeGrantSample('r1', 100, { approvalSeconds: 60 }),
          makeGrantSample('r2', 400, { approvalSeconds: 200 }),
          makeGrantSample('r3', 200, { approvalSeconds: 100 }),
          makeGrantSample('r-open', 300, { grantCompletedAt: null }),
          makeGrantSample('r-svc', 50, { type: 'SERVICE_ACCOUNT' }),
        ],
        eventsByStepId: new Map(),
      });

      expect(result.counted).toBe(3);
      expect(result.medianTotalSeconds).toBe(200);
      expect(result.medianApprovalSeconds).toBe(100);
      expect(result.medianGrantSeconds).toBe(100);
      expect(result.segments.NEED).toEqual({ count: 3, medianSeconds: 50 });
      expect(result.excludedHeadWaitSeconds).toBe(0);
      expect(result.unclosedWaits).toBe(0);
      expect(result.requesterBecameHeadSteps).toBe(0);
      expect(result.renewals).toEqual({ count: 0, medianApprovalSeconds: null });
    });

    it('separates RENEWAL by approvedAt in organization time zone (D, D2, D3) and isolates multi-step NEED events (C7)', () => {
      const step1Created = T0;
      const step2Created = plusSeconds(T0, 10_000);
      const multiNeed = makeGrantSample('r-multi', 20_000, {
        approvalSeconds: 15_000,
        needSteps: [
          { id: 's1', createdAt: step1Created, decidedAt: plusSeconds(step1Created, 5000) },
          { id: 's2', createdAt: step2Created, decidedAt: plusSeconds(step2Created, 4000) },
        ],
      });

      const renewalInWindow: SummaryRequestSample = {
        id: 'ren-in',
        type: 'RENEWAL',
        needSteps: [{ id: 'ren-s1', createdAt: T0, decidedAt: plusSeconds(T0, 600) }],
        facts: {
          requestState: 'COMPLETED',
          submittedAt: T0,
          grantCompletedAt: null,
          steps: [{ kind: 'NEED', state: 'APPROVED', createdAt: T0, decidedAt: plusSeconds(T0, 600) }],
          queueSentAt: null,
        },
      };
      const renewalOutWindow: SummaryRequestSample = {
        id: 'ren-out',
        type: 'RENEWAL',
        needSteps: [],
        facts: {
          requestState: 'COMPLETED',
          submittedAt: ms('2026-09-01T02:00:00.000Z'),
          grantCompletedAt: null,
          steps: [
            {
              kind: 'NEED',
              state: 'APPROVED',
              createdAt: ms('2026-09-01T02:00:00.000Z'),
              decidedAt: ms('2026-09-01T03:00:00.000Z'),
            },
          ],
          queueSentAt: null,
        },
      };

      const eventsByStepId = new Map([
        [
          's1',
          [
            {
              action: 'ACCESS_REQUEST.STEP_ASSIGNED_FROM_WAIT',
              occurredAt: plusSeconds(step1Created, 3600),
              waitingReason: null,
              requesterBecameHead: false,
            },
          ],
        ],
        [
          's2',
          [
            {
              action: 'ACCESS_REQUEST.STEP_NOT_REQUIRED',
              occurredAt: plusSeconds(step2Created, 500),
              waitingReason: null,
              requesterBecameHead: true,
            },
          ],
        ],
      ]);

      const result = summaryOf({
        from: '2026-10-05',
        to: '2026-10-10',
        timeZone: 'Asia/Ho_Chi_Minh',
        requests: [multiNeed, renewalInWindow, renewalOutWindow],
        eventsByStepId,
      });

      expect(result.counted).toBe(1);
      expect(result.excludedHeadWaitSeconds).toBe(3600);
      expect(result.medianApprovalSeconds).toBe(15_000 - 3600);
      expect(result.medianTotalSeconds).toBe(20_000 - 3600);
      expect(result.requesterBecameHeadSteps).toBe(1);
      expect(result.unclosedWaits).toBe(0);
      expect(result.renewals).toEqual({ count: 1, medianApprovalSeconds: 600 });
    });

    it('attributes wait events by step.id so legacy NEED steps sharing createdAt do not double-count', () => {
      const sameCreated = T0;
      const groupReq = makeGrantSample('r-same-created', 20_000, {
        type: 'GROUP_GRANT',
        approvalSeconds: 15_000,
        needSteps: [
          { id: 's-waited', createdAt: sameCreated, decidedAt: plusSeconds(sameCreated, 5000) },
          { id: 's-other', createdAt: sameCreated, decidedAt: plusSeconds(sameCreated, 5000) },
        ],
      });

      const eventsByStepId = new Map([
        [
          's-waited',
          [
            {
              action: 'ACCESS_REQUEST.STEP_ASSIGNED_FROM_WAIT',
              occurredAt: plusSeconds(sameCreated, 3600),
              waitingReason: null,
              requesterBecameHead: false,
            },
          ],
        ],
      ]);

      const result = summaryOf({
        from: '2026-10-05',
        to: '2026-10-10',
        timeZone: 'Asia/Ho_Chi_Minh',
        requests: [groupReq],
        eventsByStepId,
      });

      expect(result.excludedHeadWaitSeconds).toBe(3600);
      expect(result.medianApprovalSeconds).toBe(15_000 - 3600);
      expect(result.medianTotalSeconds).toBe(20_000 - 3600);
    });

    it('unions overlapping wait intervals across multiple NEED steps of one GROUP_GRANT (T-W6-34)', () => {
      const groupReq = makeGrantSample('r-overlap', 20_000, {
        type: 'GROUP_GRANT',
        approvalSeconds: 15_000,
        needSteps: [
          { id: 's1', createdAt: T0, decidedAt: plusSeconds(T0, 6000) },
          { id: 's2', createdAt: plusSeconds(T0, 1800), decidedAt: plusSeconds(T0, 7000) },
        ],
      });

      const eventsByStepId = new Map([
        [
          's1',
          [
            {
              action: 'ACCESS_REQUEST.STEP_ASSIGNED_FROM_WAIT',
              occurredAt: plusSeconds(T0, 3600),
              waitingReason: null,
              requesterBecameHead: false,
            },
          ],
        ],
        [
          's2',
          [
            {
              action: 'ACCESS_REQUEST.STEP_ASSIGNED_FROM_WAIT',
              occurredAt: plusSeconds(T0, 5400),
              waitingReason: null,
              requesterBecameHead: false,
            },
          ],
        ],
      ]);

      const result = summaryOf({
        from: '2026-10-05',
        to: '2026-10-10',
        timeZone: 'Asia/Ho_Chi_Minh',
        requests: [groupReq],
        eventsByStepId,
      });

      // [0, 3600] union [1800, 5400] = [0, 5400] => 5400s, not 3600 + 3600 = 7200s
      expect(result.excludedHeadWaitSeconds).toBe(5400);
      expect(result.medianApprovalSeconds).toBe(15_000 - 5400);
      expect(result.medianTotalSeconds).toBe(20_000 - 5400);
    });
  });
});
