import { createHash } from 'node:crypto';
import type { BusinessDate } from '../../../../core/business-date';
import type { DbTx, TransactionRunner } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditApi } from '../../../audit/public/audit.api';
import type { ConfirmationChallengesApi } from '../../../identity-access/public/confirmation-challenges.api';
import { ConfirmationRefusedError } from '../../../identity-access/public/confirmation.errors';
import type { ConfirmationOutcome } from '../../../identity-access/public/confirmation.types';
import {
  BudgetNotFinanceError,
  BudgetVersionNotAwaitingIssueError,
  BudgetVersionNotFoundError,
  BudgetYearEndedError,
} from '../../budget/budget.errors';
import { BudgetFactsService } from '../../budget/budget-facts.service';
import type { BudgetNotifierService } from '../../budget/budget-notifier.service';
import type { CommitmentRepo } from '../../budget/commitment.repo';
import type { VersionRecord, VersionRepo } from '../../budget/version.repo';
import type { VersionViewService } from '../../budget/version-view.service';
import { CarriedOverContributions } from '../../public/budgets.extension-points';
import type { ThresholdAlertService } from '../../threshold/threshold-alert.service';
import { VersionIssuanceWriter } from './version-issuance-writer.service';
import { BUDGET_VERSION_ISSUE_STATEMENT, subjectKeyOf, VersionIssuanceService } from './version-issuance.service';

const V1 = '00000000-0000-4000-8000-000000000001';
const V2 = '00000000-0000-4000-8000-000000000002';
const tx = {} as DbTx;
const finance = {
  appUserId: 'acc-fin',
  employeeId: 'emp-fin',
  sessionId: 'sess-1',
  roles: ['FINANCE'],
} as unknown as AuthenticatedPrincipal;
const fields = { challengeId: 'ch-1', code: '042719', statementVersion: 'BV-ISSUE-1', statementAccepted: true };

const version = (id: string, change: Partial<VersionRecord> = {}): VersionRecord =>
  ({
    id,
    organizationId: 'org-1',
    costCenterId: id === V1 ? 'cc-b' : 'cc-a',
    year: 2027,
    state: 'APPROVED_AWAITING_ISSUE',
    totalMinor: 80n,
    baseMinor: 80n,
    reserveMinor: 0n,
    ...change,
  }) as VersionRecord;

function setup(options: { versions?: VersionRecord[]; outcome?: ConfirmationOutcome } = {}) {
  const calls: string[] = [];
  const stored = new Map((options.versions ?? [version(V1), version(V2)]).map((one) => [one.id, one]));
  const step =
    <T>(name: (...args: unknown[]) => string, value: (...args: unknown[]) => T) =>
    (...args: unknown[]) => {
      calls.push(name(...args));

      return Promise.resolve(value(...args));
    };
  let committed = false;
  const runner = {
    run: async <T>(work: (inner: DbTx) => Promise<T>) => {
      const result = await work(tx);
      committed = true;

      return result;
    },
  } as TransactionRunner;
  const versions = {
    lockAwaitingIssue: jest.fn(
      step(
        () => 'lockVersions',
        () => [...stored.values()],
      ),
    ),
    findById: jest.fn((id: string) => Promise.resolve(stored.get(id) ?? null)),
    setState: jest.fn(
      step(
        (_tx, id) => `current:${id as string}`,
        () => undefined,
      ),
    ),
  };
  const yearLock = {
    lock: jest.fn(
      step(
        (_tx, costCenterId, years) => `year:${costCenterId as string}:${(years as number[]).join('+')}`,
        () => undefined,
      ),
    ),
  };
  const facts = {
    requireFinance: (actor: AuthenticatedPrincipal) =>
      BudgetFactsService.prototype.requireFinance.call(undefined, actor),
    today: () => Promise.resolve('2026-12-04' as BusinessDate),
    costCenters: () =>
      Promise.resolve(
        new Map([
          ['cc-a', { id: 'cc-a', code: 'CC-A', name: 'A' }],
          ['cc-b', { id: 'cc-b', code: 'CC-B', name: 'B' }],
        ]),
      ),
  };
  const confirmations = {
    issue: jest.fn().mockResolvedValue({ challengeId: 'ch-1' }),
    verify: jest.fn(
      step(
        () => 'verify',
        (): ConfirmationOutcome =>
          options.outcome ?? {
            kind: 'OK',
            challengeId: 'ch-1',
            verifiedEmail: 'f***',
            sentTo: 'fin@acme.vn',
            statementVersion: 'BV-ISSUE-1',
            settleToken: 'tok-1',
          },
      ),
    ),
    settle: jest.fn().mockResolvedValue(undefined),
    refusalOf: jest.fn(() => new ConfirmationRefusedError('CODE_INVALID', { attemptsLeft: 4 })),
  };
  const commitments = {
    attachWaiting: jest.fn(
      step(
        (_tx, input) => `attach:${(input as { versionId: string }).versionId}`,
        () => [{ id: 'com-1', requestId: 'req-1', amountMinor: 5n, currency: 'VND' }],
      ),
    ),
  };
  const thresholds = {
    watch: jest.fn().mockResolvedValue({}),
    settle: jest.fn().mockResolvedValue(0),
  };
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  const notifier = { versionIssued: jest.fn().mockResolvedValue(undefined) };
  const views = { wires: jest.fn((records: VersionRecord[]) => Promise.resolve(records.map(({ id }) => ({ id })))) };
  const carriedOver = new CarriedOverContributions();
  const service = new VersionIssuanceService(
    runner,
    versions as unknown as VersionRepo,
    yearLock,
    facts as unknown as BudgetFactsService,
    confirmations as unknown as ConfirmationChallengesApi,
    new VersionIssuanceWriter(
      versions as unknown as VersionRepo,
      commitments as unknown as CommitmentRepo,
      notifier as unknown as BudgetNotifierService,
      audit as unknown as AuditApi,
      thresholds as unknown as ThresholdAlertService,
    ),
    views as unknown as VersionViewService,
    carriedOver,
  );

  return {
    service,
    calls,
    versions,
    confirmations,
    audit,
    notifier,
    thresholds,
    carriedOver,
    isCommitted: () => committed,
  };
}

describe('what one code of an issuing confirms (budget-review-v2 R5)', () => {
  it('is exactly these versions, whatever the order and the case they are named in', () => {
    const key = createHash('sha256').update(`${V1},${V2}`).digest('hex');

    expect(subjectKeyOf([V2, V1])).toBe(key);
    expect(subjectKeyOf([V1.toUpperCase(), V2])).toBe(key);
    expect(subjectKeyOf([V1])).not.toBe(key);
  });
});

describe('asking for the code', () => {
  it('sends one code for the whole list, with the statement and a line for each version', async () => {
    const { service, confirmations } = setup();

    await service.issueCode(finance, [V2, V1]);

    expect(confirmations.issue).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        organizationId: 'org-1',
        actor: finance,
        purpose: 'BUDGET_VERSION_ISSUE',
        subjectKey: subjectKeyOf([V1, V2]),
        statement: BUDGET_VERSION_ISSUE_STATEMENT,
        mail: { kind: 'GENERIC', title: 'Ban hành ngân sách', lines: ['CC-A năm 2027', 'CC-B năm 2027'] },
      }),
    );
    expect(BUDGET_VERSION_ISSUE_STATEMENT.version).toBe('BV-ISSUE-1');
  });

  it.each([
    ['somebody who is not Finance', { ...finance, roles: [] }, [version(V1)], BudgetNotFinanceError],
    ['a version that does not exist', finance, [], BudgetVersionNotFoundError],
    ['a version that is only sent', finance, [version(V1, { state: 'SENT' })], BudgetVersionNotAwaitingIssueError],
    ['a version of a year that ended', finance, [version(V1, { year: 2025 })], BudgetYearEndedError],
  ] as const)('is refused for %s, and sends nothing', async (_name, actor, stored, refusal) => {
    const { service, confirmations } = setup({ versions: [...stored] });

    await expect(service.issueCode(actor as AuthenticatedPrincipal, [V1])).rejects.toBeInstanceOf(refusal);
    expect(confirmations.issue).not.toHaveBeenCalled();
  });
});

describe('issuing', () => {
  it('reads the floor once for the year and warns only for the version with a shortfall', async () => {
    const { service, carriedOver } = setup();
    const totals = jest.spyOn(carriedOver, 'totalsByGroup').mockResolvedValue({
      approved: new Map([['cc-b', 60n]]),
      pendingSpend: new Map([['cc-b', 25n]]),
    });

    await expect(service.issue(finance, { versionIds: [V1, V2], ...fields })).resolves.toEqual({
      issued: [{ id: V1 }, { id: V2 }],
      warnings: [{ versionId: V1, shortfallMinor: '5' }],
    });
    expect(totals).toHaveBeenCalledTimes(1);
    expect(totals).toHaveBeenCalledWith(['cc-b', 'cc-a'], 2027, tx);
  });

  it('locks every version, then the year of each Cost Center with the lower id first, then judges the code', async () => {
    const { service, calls, confirmations } = setup();

    await service.issue(finance, { versionIds: [V2, V1], ...fields });

    expect(calls).toEqual([
      'lockVersions',
      'year:cc-a:2027',
      'year:cc-b:2027',
      'verify',
      `current:${V1}`,
      `attach:${V1}`,
      `current:${V2}`,
      `attach:${V2}`,
    ]);
    expect(confirmations.verify).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        purpose: 'BUDGET_VERSION_ISSUE',
        subjectKey: subjectKeyOf([V1, V2]),
        currentStatementVersion: 'BV-ISSUE-1',
      }),
    );
  });

  it('makes each version current, keeps the code in the trail, attaches what waited and tells the head', async () => {
    const { service, versions, audit, notifier, thresholds } = setup({ versions: [version(V1)] });

    await expect(service.issue(finance, { versionIds: [V1], ...fields })).resolves.toEqual({
      issued: [{ id: V1 }],
      warnings: [],
    });

    expect(versions.setState).toHaveBeenCalledWith(tx, V1, 'APPROVED');
    expect(audit.record.mock.calls.map(([, event]) => (event as { action: string }).action)).toEqual([
      'BUDGET_COMMITMENT.ATTACHED',
      'BUDGET_VERSION.ISSUED',
    ]);
    expect(audit.record).toHaveBeenLastCalledWith(
      tx,
      expect.objectContaining({
        resourceId: V1,
        before: { state: 'APPROVED_AWAITING_ISSUE' },
        after: { costCenterId: 'cc-b', year: 2027, totalMinor: '80', challengeId: 'ch-1' },
      }),
    );
    expect(thresholds.settle).toHaveBeenCalledTimes(1);
    expect(notifier.versionIssued).toHaveBeenCalledWith(tx, expect.objectContaining({ id: V1 }), '2026-12-04');
  });

  it('commits the attempt of a wrong code and changes nothing', async () => {
    const { service, versions, isCommitted } = setup({ outcome: { kind: 'WRONG', attemptsLeft: 4 } });

    await expect(service.issue(finance, { versionIds: [V1, V2], ...fields })).rejects.toMatchObject({
      reason: 'CODE_INVALID',
    });
    expect(isCommitted()).toBe(true);
    expect(versions.setState).not.toHaveBeenCalled();
  });

  it('issues none when one of the versions does not wait to be issued, and the transaction is not committed', async () => {
    const { service, versions, isCommitted } = setup({ versions: [version(V1), version(V2, { state: 'APPROVED' })] });

    await expect(service.issue(finance, { versionIds: [V1, V2], ...fields })).rejects.toMatchObject({
      versionId: V2,
      state: 'APPROVED',
    });
    expect(versions.setState).not.toHaveBeenCalled();
    expect(isCommitted()).toBe(false);
  });

  it('answers that a version does not exist before the code is looked at', async () => {
    const { service, confirmations } = setup({ versions: [version(V1)] });

    await expect(service.issue(finance, { versionIds: [V1, V2], ...fields })).rejects.toBeInstanceOf(
      BudgetVersionNotFoundError,
    );
    expect(confirmations.verify).not.toHaveBeenCalled();
  });
});
