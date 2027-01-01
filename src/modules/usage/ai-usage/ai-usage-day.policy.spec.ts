import type { AiToolKey } from '../allowlist/allowlist.policy';
import {
  MAX_RESPONSES_PER_TOOL_DAY,
  MAX_TOKENS_PER_TOOL_DAY,
  contentHashOf,
  evaluateDays,
  type DayEvaluationInput,
  type UsageDayInput,
} from './ai-usage-day.policy';

const zone = 'Asia/Ho_Chi_Minh';
// The holder acknowledged at 10:00 local on 2026-11-03 (03:00 UTC); the batch was built at 09:00 local on 2026-11-06.
const acceptFromAt = new Date('2026-11-03T03:00:00.000Z');
const generatedAt = new Date('2026-11-06T02:00:00.000Z');
const allowed = new Map<AiToolKey, string>([
  ['CODEX', 'app-codex'],
  ['CLAUDE_CODE', 'app-claude'],
]);

const input = (days: UsageDayInput[], over: Partial<DayEvaluationInput> = {}): DayEvaluationInput => ({
  generatedAt,
  now: new Date('2026-11-06T02:01:00.000Z'),
  acceptFromAt,
  acceptUntilAt: null,
  timeZone: zone,
  days,
  allowedOn: () => allowed,
  ...over,
});
const day = (date: string, coverage: 'COVERED' | 'PARTIAL' | 'NOT_OBSERVABLE', over = {}): UsageDayInput => ({
  date,
  tools: [{ tool: 'CODEX', coverage, responses: 3, totalTokens: 900, ...over }],
});

describe('evaluateDays', () => {
  it('keeps a day inside the window and maps each tool to its application', () => {
    const [verdict] = evaluateDays(input([day('2026-11-04', 'COVERED')]));

    expect(verdict.reason).toBeNull();
    expect(verdict.rows).toEqual([
      {
        tool: 'CODEX',
        applicationId: 'app-codex',
        coverage: 'COVERED',
        responses: 3,
        attributedResponses: 0,
        totalTokens: 900,
        contentHash: contentHashOf({ coverage: 'COVERED', responses: 3, totalTokens: 900 }),
        accounts: [],
      },
    ]);
  });

  it('carries account entries and computes attributedResponses as the sum of account responses on accepted rows', () => {
    const accounts = [
      {
        ref: '0000000000000000000000000000000000000000000000000000000000000001',
        email: 'lan.ai@saoviet.example',
        responses: 2,
        totalTokens: 400,
      },
    ];
    const [verdict] = evaluateDays(input([day('2026-11-04', 'PARTIAL', { responses: 5, totalTokens: 900, accounts })]));

    expect(verdict.reason).toBeNull();
    expect(verdict.rows[0]).toMatchObject({
      tool: 'CODEX',
      responses: 5,
      attributedResponses: 2,
      accounts,
    });
  });

  it('refuses every day when the clock of the tool is more than five minutes ahead', () => {
    const verdicts = evaluateDays(input([day('2026-11-04', 'COVERED')], { now: new Date('2026-11-06T01:50:00.000Z') }));

    expect(verdicts.map((verdict) => verdict.reason)).toEqual(['FUTURE_GENERATED_AT']);
  });

  it('refuses a day before the acknowledgement and a day after the build, and keeps the others', () => {
    const verdicts = evaluateDays(
      input([day('2026-11-02', 'PARTIAL'), day('2026-11-03', 'PARTIAL'), day('2026-11-07', 'PARTIAL')]),
    );

    expect(verdicts.map((verdict) => verdict.reason)).toEqual(['OUTSIDE_WINDOW', null, 'OUTSIDE_WINDOW']);
  });

  it('refuses days after the stop and accepts the day of the stop as partial only', () => {
    const stopped = new Date('2026-11-05T05:00:00.000Z');
    const verdicts = evaluateDays(
      input([day('2026-11-05', 'PARTIAL'), day('2026-11-05', 'COVERED'), day('2026-11-06', 'PARTIAL')], {
        acceptUntilAt: stopped,
      }),
    );

    expect(verdicts.map((verdict) => verdict.reason)).toEqual([null, 'INVALID_COVERAGE', 'OUTSIDE_WINDOW']);
  });

  it('allows covered only for a day that lies whole inside the window, and partial on the day of the acknowledgement', () => {
    const verdicts = evaluateDays(
      input([day('2026-11-03', 'COVERED'), day('2026-11-04', 'COVERED'), day('2026-11-06', 'COVERED')]),
    );

    expect(verdicts.map((verdict) => verdict.reason)).toEqual(['INVALID_COVERAGE', null, 'INVALID_COVERAGE']);
  });

  it('refuses a day that says nothing could be observed but counts something', () => {
    const verdicts = evaluateDays(
      input([
        day('2026-11-04', 'NOT_OBSERVABLE', { responses: 0, totalTokens: 0 }),
        day('2026-11-05', 'NOT_OBSERVABLE'),
      ]),
    );

    expect(verdicts.map((verdict) => verdict.reason)).toEqual([null, 'INVALID_COVERAGE']);
  });

  it('drops only the tool that was not on the allowlist that day and keeps the rows of the others', () => {
    const [verdict] = evaluateDays(
      input([
        {
          date: '2026-11-04',
          tools: [
            day('2026-11-04', 'PARTIAL').tools[0],
            { tool: 'ANTIGRAVITY_CLI', coverage: 'PARTIAL', responses: 1, totalTokens: 1 },
          ],
        },
      ]),
    );

    expect(verdict.reason).toBeNull();
    expect(verdict.rows.map((row) => row.tool)).toEqual(['CODEX']);
  });

  it('refuses the day with NOT_IN_ALLOWLIST when every tool of it was dropped', () => {
    const [verdict] = evaluateDays(
      input([
        {
          date: '2026-11-04',
          tools: [{ tool: 'ANTIGRAVITY_CLI', coverage: 'PARTIAL', responses: 1, totalTokens: 1 }],
        },
      ]),
    );

    expect(verdict).toMatchObject({ reason: 'NOT_IN_ALLOWLIST', rows: [] });
  });

  it('judges the coverage on what is left of the day, so a dropped tool cannot make it invalid', () => {
    const verdicts = evaluateDays(
      input([
        {
          date: '2026-11-04',
          tools: [
            day('2026-11-04', 'COVERED').tools[0],
            { tool: 'ANTIGRAVITY_CLI', coverage: 'NOT_OBSERVABLE', responses: 5, totalTokens: 5 },
          ],
        },
        {
          date: '2026-11-03',
          tools: [
            day('2026-11-03', 'COVERED').tools[0],
            { tool: 'ANTIGRAVITY_CLI', coverage: 'PARTIAL', responses: 1, totalTokens: 1 },
          ],
        },
      ]),
    );

    // 11-04 lies whole inside the window: the bad coverage belonged to the dropped tool only. 11-03 is the day of the
    // acknowledgement: the tool that stays says COVERED, which the window cannot support.
    expect(verdicts.map((verdict) => verdict.reason)).toEqual([null, 'INVALID_COVERAGE']);
    expect(verdicts[0].rows.map((row) => row.tool)).toEqual(['CODEX']);
  });

  it('judges the allowlist for each day on its own', () => {
    const verdicts = evaluateDays(
      input([day('2026-11-04', 'PARTIAL'), day('2026-11-05', 'PARTIAL')], {
        allowedOn: (date) => (date === '2026-11-05' ? new Map() : allowed),
      }),
    );

    expect(verdicts.map((verdict) => verdict.reason)).toEqual([null, 'NOT_IN_ALLOWLIST']);
  });

  it('refuses everything when the machine accepts nothing', () => {
    const verdicts = evaluateDays(input([day('2026-11-04', 'PARTIAL')], { acceptFromAt: null }));

    expect(verdicts.map((verdict) => verdict.reason)).toEqual(['OUTSIDE_WINDOW']);
  });

  it('VD-I4c: accepts exact daily ceilings (50,000 responses, 20,000,000,000 tokens) and rejects 50,001 or +1 token with VALUE_OUT_OF_RANGE', () => {
    const verdicts = evaluateDays(
      input([
        day('2026-11-04', 'COVERED', {
          responses: MAX_RESPONSES_PER_TOOL_DAY,
          totalTokens: MAX_TOKENS_PER_TOOL_DAY,
        }),
        day('2026-11-05', 'COVERED', {
          responses: MAX_RESPONSES_PER_TOOL_DAY + 1,
          totalTokens: 100,
        }),
        day('2026-11-03', 'PARTIAL', {
          responses: 1,
          totalTokens: MAX_TOKENS_PER_TOOL_DAY + 1,
        }),
      ]),
    );

    expect(verdicts.map((verdict) => [verdict.date, verdict.reason])).toEqual([
      ['2026-11-04', null],
      ['2026-11-05', 'VALUE_OUT_OF_RANGE'],
      ['2026-11-03', 'VALUE_OUT_OF_RANGE'],
    ]);
  });
});

describe('contentHashOf', () => {
  it('tells two builds of the same time apart by what they count', () => {
    const a = contentHashOf({ coverage: 'COVERED', responses: 1, totalTokens: 10 });

    expect(a).toBe(contentHashOf({ coverage: 'COVERED', responses: 1, totalTokens: 10 }));
    expect(a).not.toBe(contentHashOf({ coverage: 'COVERED', responses: 2, totalTokens: 10 }));
    expect(a).not.toBe(contentHashOf({ coverage: 'PARTIAL', responses: 1, totalTokens: 10 }));
  });
});
