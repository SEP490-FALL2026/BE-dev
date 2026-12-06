import type { DemoRunContext } from '../demo-run.types';
import { DEMO_STEPS, explanationMove, quartersToClose, quartersToSign } from './demo.steps';

interface Call {
  method: string;
  path: string;
  body?: unknown;
}

/** A run of the step against a dataset that has closed nothing yet, on `today`; `calls` is what it asked the API. */
function run(today: string, accounts: Partial<DemoRunContext['accounts']> = {}) {
  const calls: Call[] = [];
  const call = jest.fn((_email: string, method: string, path: string, body?: unknown) => {
    calls.push({ method, path, ...(body === undefined ? {} : { body }) });
    if (method === 'POST' && path === '/budget-review-periods') {
      const { month } = body as { month: number };
      return Promise.resolve({ id: `q${month}`, month, kind: 'QUARTER', state: 'AWAITING_EXPLANATIONS' });
    }
    if (path.endsWith('/confirmation-challenges')) {
      return Promise.resolve({
        challengeId: `challenge-of-${path.split('/')[2]}`,
        statement: { version: 'BR-SIGN-1' },
      });
    }
    return Promise.resolve({ items: [], pagination: { totalPages: 0 } });
  });
  const ctx = {
    mode: 'apply',
    today,
    demoPassword: 'x',
    fixture: {
      marker: 'T',
      emailDomain: 'demo.test',
      people: [{ code: 'NV-FIN1', email: 'fin', account: 'FINANCE' }],
      departments: [],
    },
    api: { signIn: jest.fn().mockResolvedValue(undefined), call },
    accounts,
  } as unknown as DemoRunContext;
  const step = DEMO_STEPS.find((candidate) => candidate.key === 'demo.budget-reviews');
  if (!step) throw new Error('The step of the reviews is gone.');

  return { calls, outcome: () => step.run(ctx) };
}

describe('the finished quarters and their explanations', () => {
  it('closes only the quarters that have ended, never a month of another kind, and none before April (budget-review-v2 R1)', () => {
    expect(quartersToClose('2026-11-15')).toEqual([3, 6, 9]);
    expect(quartersToClose('2026-12-31')).toEqual([3, 6, 9]);
    expect(quartersToClose('2026-09-30')).toEqual([3, 6]);
    expect(quartersToClose('2026-04-01')).toEqual([3]);
    expect(quartersToClose('2026-03-31')).toEqual([]);
    expect(quartersToClose('2026-01-05')).toEqual([]);
  });

  it('signs each older quarter with the code mailed for it, the statement accepted, and leaves the latest open (R4a)', async () => {
    const readConfirmationCode = jest.fn((challengeId: string) =>
      Promise.resolve(challengeId.endsWith('q3') ? '111111' : '222222'),
    );
    const { calls, outcome } = run('2026-11-15', { readConfirmationCode });

    await outcome();

    expect(calls.filter((one) => one.method === 'POST' && one.path === '/budget-review-periods')).toEqual(
      [3, 6, 9].map((month) => ({ method: 'POST', path: '/budget-review-periods', body: { year: 2026, month } })),
    );
    expect(readConfirmationCode.mock.calls).toEqual([['challenge-of-q3'], ['challenge-of-q6']]);
    expect(calls.filter((one) => one.path.endsWith('/signature'))).toEqual(
      [
        ['q3', '111111'],
        ['q6', '222222'],
      ].map(([id, code]) => ({
        method: 'POST',
        path: `/budget-review-periods/${id}/signature`,
        body: {
          note: '[T-REVIEW] Ký kỳ quý đã qua.',
          challengeId: `challenge-of-${id}`,
          code,
          statementVersion: 'BR-SIGN-1',
          statementAccepted: true,
        },
      })),
    );
  });

  it('says what is missing when the run cannot read the code', async () => {
    const { outcome } = run('2026-11-15');

    await expect(outcome()).rejects.toThrow('DemoAccountsPort.readConfirmationCode is required');
  });

  it('closes nothing while no quarter of the year has ended', async () => {
    const { calls, outcome } = run('2026-03-10');

    await expect(outcome()).resolves.toMatchObject({ status: 'present' });
    expect(calls).toEqual([]);
  });

  it('signs every older unsigned quarter while leaving the latest quarter open', () => {
    const periods = [
      { id: 'march', month: 3, kind: 'QUARTER', state: 'SIGNED' },
      { id: 'june', month: 6, kind: 'QUARTER', state: 'AWAITING_EXPLANATIONS' },
      { id: 'september', month: 9, kind: 'QUARTER', state: 'AWAITING_EXPLANATIONS' },
      { id: 'october', month: 10, kind: 'MONTH', state: 'CLOSED' },
    ];
    expect(quartersToSign(periods).map(({ id }) => id)).toEqual(['june']);
    expect(quartersToSign([])).toEqual([]);
    expect(quartersToSign([{ ...periods[0], state: 'AWAITING_EXPLANATIONS' }])).toEqual([]);
  });
  it('asks Finance then Design for two explanations and keeps another line pending', () => {
    const lines = ['CC-ENG', 'CC-DES', 'CC-FIN'].map((code) => ({
      costCenter: { id: code, code },
      explanationStatus: 'PENDING',
    }));
    const first = explanationMove(lines);
    expect(first.kind).toBe('explain');
    if (first.kind !== 'explain') throw new Error('Expected explanation');
    expect(first.line.costCenter?.code).toBe('CC-FIN');
    lines[2].explanationStatus = 'EXPLAINED';
    const second = explanationMove(lines);
    expect(second.kind).toBe('explain');
    if (second.kind !== 'explain') throw new Error('Expected explanation');
    expect(second.line.costCenter?.code).toBe('CC-DES');
    lines[1].explanationStatus = 'EXPLAINED';
    expect(explanationMove(lines).kind).toBe('present');
    expect(lines.filter(({ explanationStatus }) => explanationStatus === 'PENDING')).toHaveLength(1);
    expect(explanationMove(lines.slice(0, 1)).kind).toBe('limited');
  });
});
