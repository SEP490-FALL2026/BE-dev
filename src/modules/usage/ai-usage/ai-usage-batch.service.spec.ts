import type { DbTx, TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { DevicesApi } from '../../devices/public/devices.api';
import type { AllowlistFactsService } from '../allowlist/allowlist-facts.service';
import type { IntakeRejectionRepo } from '../intake-gate/intake-rejection.repo';
import { CollectorUsageListeners } from '../public/usage.extension-points';
import type { VendorAccountIntakeService } from '../vendor-account-review/vendor-account-intake.service';
import type { AiUsageAccountService } from './ai-usage-account.service';
import { AiUsageBatchService } from './ai-usage-batch.service';
import type { AiUsageRepo } from './ai-usage.repo';

const NOW = new Date('2026-11-10T08:00:00.000Z');
const TX = {} as DbTx;
const context = {
  organizationId: 'org-1',
  deviceId: 'device-1',
  registrationId: 'registration-1',
  credentialId: 'credential-1',
  state: 'COLLECTING' as const,
  acknowledgedFrom: new Date('2026-11-01T00:00:00.000Z'),
  acceptFromAt: new Date('2026-11-01T00:00:00.000Z'),
  acceptUntilAt: null,
  toolStatusAcknowledged: true,
  accountIdentityAcknowledged: true,
  timeZone: 'Asia/Ho_Chi_Minh',
};
const tool = (name: 'CODEX' | 'CLAUDE_CODE' | 'ANTIGRAVITY_CLI') => ({
  tool: name,
  coverage: 'PARTIAL' as const,
  responses: 1,
  totalTokens: 10,
});

function build(
  allowed: string[],
  current: string[] = allowed,
  options: {
    changed?: Set<string>;
    accountChanged?: Set<string>;
    positive?: Set<string>;
    holders?: Array<{ registrationId: string; employeeId: string; validFrom: Date; validUntil: Date | null }>;
    appMap?: Record<string, string>;
  } = {},
) {
  const review = { fromUnlistedTools: jest.fn().mockResolvedValue(undefined) };
  const positiveByUpsert = new Set<string>();
  const usage = {
    upsertDays: jest
      .fn()
      .mockImplementation(
        (_tx: DbTx, _ctx: unknown, rows: readonly { tool: string; date: string; responses: number }[]) => {
          for (const row of rows) if (row.responses > 0) positiveByUpsert.add(`${row.tool}|${row.date}`);
          return Promise.resolve(options.changed ?? new Set<string>());
        },
      ),
    findPositiveDays: jest
      .fn()
      .mockImplementation((_tx: DbTx, _regId: string, keys: readonly { tool: string; date: string }[]) => {
        const source = options.positive ?? positiveByUpsert;
        return Promise.resolve(new Set(keys.map((key) => `${key.tool}|${key.date}`).filter((k) => source.has(k))));
      }),
  };
  const accounts = {
    store: jest.fn().mockResolvedValue(options.accountChanged ?? new Set<string>()),
    affectedPairs: jest
      .fn()
      .mockImplementation(
        (_tx: DbTx, _regId: string, employeeIds: readonly string[], rows: readonly { applicationId: string }[]) => {
          const map = new Map<string, { applicationId: string; employeeId: string }>();
          for (const row of rows) {
            for (const employeeId of employeeIds) {
              map.set(`${row.applicationId}|${employeeId}`, { applicationId: row.applicationId, employeeId });
            }
          }
          return Promise.resolve(
            [...map.values()].sort(
              (a, b) => a.applicationId.localeCompare(b.applicationId) || a.employeeId.localeCompare(b.employeeId),
            ),
          );
        },
      ),
  };
  const rejections = { insertMany: jest.fn().mockResolvedValue(undefined) };
  const registrationHolders = jest
    .fn()
    .mockResolvedValue(
      options.holders ?? [
        { registrationId: 'registration-1', employeeId: 'emp-1', validFrom: new Date('2026-01-01'), validUntil: null },
      ],
    );
  const collectorUsage = new CollectorUsageListeners();
  const emit = jest.spyOn(collectorUsage, 'emit').mockResolvedValue(undefined);
  const service = new AiUsageBatchService(
    {
      getIntakeContext: jest.fn().mockResolvedValue(context),
      recordAccepted: jest.fn(),
      registrationHolders,
    } as unknown as DevicesApi,
    {
      currentTools: jest.fn().mockResolvedValue(new Set(current)),
      allowedOn: jest
        .fn()
        .mockImplementation((_org: string, dates: string[]) =>
          Promise.resolve(
            new Map(
              dates.map((date) => [
                date,
                new Map(allowed.map((name) => [name, options.appMap?.[name] ?? `app-${name}`])),
              ]),
            ),
          ),
        ),
    } as unknown as AllowlistFactsService,
    usage as unknown as AiUsageRepo,
    accounts as unknown as AiUsageAccountService,
    rejections as unknown as IntakeRejectionRepo,
    review as unknown as VendorAccountIntakeService,
    {
      run: jest.fn().mockImplementation((work: (tx: DbTx) => Promise<unknown>) => work(TX)),
    } as unknown as TransactionRunner,
    collectorUsage,
  );

  return { service, review, rejections, emit, registrationHolders };
}

describe('the days of usage a collector sends and the review of the accounts at the vendors (RC-2.3, US-13-03 AC-13)', () => {
  it('keeps the allowed tool of a day and tells the review of each tool off the current allowlist, once, with the last day it was reported', async () => {
    const { service, review, rejections } = build(['CODEX']);
    const results = await service.process(
      'credential-1',
      {
        generatedAt: NOW,
        acceptFromAt: context.acceptFromAt,
        days: [
          { date: '2026-11-08', tools: [tool('CODEX'), tool('CLAUDE_CODE')] },
          { date: '2026-11-09', tools: [tool('CLAUDE_CODE')] },
          { date: '2026-11-10', tools: [tool('CODEX')] },
        ],
      },
      NOW,
    );

    expect(results.map((result) => [result.outcome, result.reasonCode])).toEqual([
      ['UNCHANGED', null],
      ['REJECTED', 'NOT_IN_ALLOWLIST'],
      ['UNCHANGED', null],
    ]);
    expect(rejections.insertMany).toHaveBeenCalledTimes(1);
    expect(review.fromUnlistedTools).toHaveBeenCalledTimes(1);
    expect(review.fromUnlistedTools).toHaveBeenCalledWith(
      TX,
      {
        organizationId: 'org-1',
        sightings: [
          { tool: 'CLAUDE_CODE', date: '2026-11-08' },
          { tool: 'CLAUDE_CODE', date: '2026-11-09' },
        ],
      },
      NOW,
    );
  });

  it('does not tell the review of a tool the current allowlist has, though it was not on the list of that day', async () => {
    const { service, review, rejections } = build(['CODEX'], ['CODEX', 'CLAUDE_CODE']);
    const results = await service.process(
      'credential-1',
      {
        generatedAt: NOW,
        acceptFromAt: context.acceptFromAt,
        days: [{ date: '2026-11-08', tools: [tool('CODEX'), tool('CLAUDE_CODE')] }],
      },
      NOW,
    );

    expect(results.map((result) => result.reasonCode)).toEqual([null]);
    expect(rejections.insertMany).toHaveBeenCalledWith(TX, []);
    expect(review.fromUnlistedTools).not.toHaveBeenCalled();
  });

  it('tells the review nothing when every tool of the batch is on the allowlist', async () => {
    const { service, review } = build(['CODEX', 'CLAUDE_CODE']);
    await service.process(
      'credential-1',
      {
        generatedAt: NOW,
        acceptFromAt: context.acceptFromAt,
        days: [{ date: '2026-11-10', tools: [tool('CODEX')] }],
      },
      NOW,
    );

    expect(review.fromUnlistedTools).not.toHaveBeenCalled();
  });

  it('VD-23(a): does not emit collector usage event when a newly accepted day has 0 responses', async () => {
    const { service, emit, registrationHolders } = build(['CODEX'], ['CODEX'], {
      changed: new Set(['CODEX|2026-11-09']),
    });
    const results = await service.process(
      'credential-1',
      {
        generatedAt: NOW,
        acceptFromAt: context.acceptFromAt,
        days: [{ date: '2026-11-09', tools: [{ tool: 'CODEX', coverage: 'COVERED', responses: 0, totalTokens: 0 }] }],
      },
      NOW,
    );

    expect(results).toEqual([{ date: '2026-11-09', outcome: 'ACCEPTED', reasonCode: null }]);
    expect(registrationHolders).not.toHaveBeenCalled();
    expect(emit).not.toHaveBeenCalled();
  });

  it('VD-23(b): does not emit collector usage event when positive responses are UNCHANGED', async () => {
    const { service, emit, registrationHolders } = build(['CODEX'], ['CODEX'], { changed: new Set() });
    await service.process(
      'credential-1',
      {
        generatedAt: NOW,
        acceptFromAt: context.acceptFromAt,
        days: [{ date: '2026-11-10', tools: [{ tool: 'CODEX', coverage: 'PARTIAL', responses: 3, totalTokens: 300 }] }],
      },
      NOW,
    );

    expect(registrationHolders).not.toHaveBeenCalled();
    expect(emit).not.toHaveBeenCalled();
  });

  it('VD-23(c): emits one event with only the changed positive-response application and registration holder', async () => {
    const { service, emit, registrationHolders } = build(
      ['CODEX', 'CLAUDE_CODE', 'ANTIGRAVITY_CLI'],
      ['CODEX', 'CLAUDE_CODE', 'ANTIGRAVITY_CLI'],
      { changed: new Set(['CODEX|2026-11-10', 'CLAUDE_CODE|2026-11-10']) },
    );
    await service.process(
      'credential-1',
      {
        generatedAt: NOW,
        acceptFromAt: context.acceptFromAt,
        days: [
          {
            date: '2026-11-10',
            tools: [
              { tool: 'CODEX', coverage: 'PARTIAL', responses: 3, totalTokens: 300 },
              { tool: 'CLAUDE_CODE', coverage: 'PARTIAL', responses: 0, totalTokens: 0 },
              { tool: 'ANTIGRAVITY_CLI', coverage: 'PARTIAL', responses: 2, totalTokens: 200 },
            ],
          },
        ],
      },
      NOW,
    );

    expect(registrationHolders).toHaveBeenCalledWith(['registration-1'], TX);
    expect(emit).toHaveBeenCalledTimes(1);
    expect(emit).toHaveBeenCalledWith(TX, { pairs: [{ applicationId: 'app-CODEX', employeeId: 'emp-1' }] });
  });

  it('VD-23(d): does not emit when registrationHolders returns empty', async () => {
    const { service, emit } = build(['CODEX'], ['CODEX'], {
      changed: new Set(['CODEX|2026-11-10']),
      holders: [],
    });
    await service.process(
      'credential-1',
      {
        generatedAt: NOW,
        acceptFromAt: context.acceptFromAt,
        days: [{ date: '2026-11-10', tools: [{ tool: 'CODEX', coverage: 'PARTIAL', responses: 3, totalTokens: 300 }] }],
      },
      NOW,
    );

    expect(emit).not.toHaveBeenCalled();
  });

  it('deduplicates applicationIds when two changed tools in one batch map to the same application', async () => {
    const { service, emit } = build(['CODEX', 'CLAUDE_CODE'], ['CODEX', 'CLAUDE_CODE'], {
      changed: new Set(['CODEX|2026-11-10', 'CLAUDE_CODE|2026-11-10']),
      appMap: { CODEX: 'app-shared', CLAUDE_CODE: 'app-shared' },
    });
    await service.process(
      'credential-1',
      {
        generatedAt: NOW,
        acceptFromAt: context.acceptFromAt,
        days: [
          {
            date: '2026-11-10',
            tools: [
              { tool: 'CODEX', coverage: 'PARTIAL', responses: 2, totalTokens: 200 },
              { tool: 'CLAUDE_CODE', coverage: 'PARTIAL', responses: 4, totalTokens: 400 },
            ],
          },
        ],
      },
      NOW,
    );

    expect(emit).toHaveBeenCalledTimes(1);
    expect(emit).toHaveBeenCalledWith(TX, { pairs: [{ applicationId: 'app-shared', employeeId: 'emp-1' }] });
  });

  it('VD-60 (unit): emits collector usage when incoming responses is 0 but stored post-merge responses is positive', async () => {
    const { service, emit } = build(['CODEX'], ['CODEX'], {
      accountChanged: new Set(['CODEX|2026-11-10']),
      positive: new Set(['CODEX|2026-11-10']),
    });
    await service.process(
      'credential-1',
      {
        generatedAt: NOW,
        acceptFromAt: context.acceptFromAt,
        days: [{ date: '2026-11-10', tools: [{ tool: 'CODEX', coverage: 'PARTIAL', responses: 0, totalTokens: 0 }] }],
      },
      NOW,
    );

    expect(emit).toHaveBeenCalledTimes(1);
    expect(emit).toHaveBeenCalledWith(TX, { pairs: [{ applicationId: 'app-CODEX', employeeId: 'emp-1' }] });
  });
});
