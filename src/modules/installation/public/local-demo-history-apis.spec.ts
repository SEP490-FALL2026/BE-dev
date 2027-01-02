import { ConfigService } from '@nestjs/config';
import { MemoryConfirmationCodeStore } from '../../../infrastructure/confirmation-code/memory-confirmation-code-store';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { LocalDemoPastBudgetApi } from '../../budgets/public/local-demo-past-budget.api';
import {
  DEMO_SEAT_HISTORY_NOTE,
  LocalDemoSeatHistoryApi,
} from '../../catalog/public/local-demo/local-demo-seat-history.api';
import { hashConfirmationCode } from '../../identity-access/confirmation/confirmation-code.policy';
import { LocalDemoConfirmationChallengeApi } from '../../identity-access/public/local-demo-confirmation-challenge.api';
import { LocalDemoSigningChallengeApi } from '../../requests/public/local-demo-signing-challenge.api';
import { PURCHASE_INVOICE_SIGN_PURPOSE } from '../../requests/purchase-invoice/signing/signing-code.policy';
import { CURRENT_SIGNING_STATEMENT_VERSION } from '../../requests/purchase-invoice/signing/signing-statement.policy';

const TX = {} as DbTx;

describe('Task 8 local-demo history APIs (unit)', () => {
  describe('LocalDemoSeatHistoryApi', () => {
    const makeApi = (existingNotes: (string | null)[] = []) => {
      const inserted: unknown[] = [];
      const touched: string[] = [];
      const lines = {
        lock: jest.fn().mockResolvedValue({ id: 'line-1', organizationId: 'org-1' }),
        touchUpdatedAt: jest.fn((_tx, id: string) => {
          touched.push(id);
          return Promise.resolve();
        }),
      };
      const ledger = {
        ofLine: jest.fn().mockResolvedValue(existingNotes.map((note) => ({ note }))),
        insert: jest.fn((_tx, row: unknown) => {
          inserted.push(row);
          return Promise.resolve(row);
        }),
      };
      const api = new LocalDemoSeatHistoryApi(lines as never, ledger as never);
      return { api, lines, ledger, inserted, touched };
    };

    it('rejects non-positive delta and effectiveOn on or after today', async () => {
      const { api } = makeApi();
      await expect(
        api.record(TX, {
          subscriptionLineId: 'line-1',
          steps: [{ effectiveOn: '2026-12-01', delta: 0 }],
          recordedByEmployeeId: 'emp-1',
          today: '2027-01-08',
        }),
      ).rejects.toThrow(/positive integer/i);
      await expect(
        api.record(TX, {
          subscriptionLineId: 'line-1',
          steps: [{ effectiveOn: '2027-01-08', delta: 2 }],
          recordedByEmployeeId: 'emp-1',
          today: '2027-01-08',
        }),
      ).rejects.toThrow(/before today/i);
    });

    it('records VENDOR_RECORD steps once and stays idempotent even when rerun in a later month with shifted step dates', async () => {
      const first = makeApi([]);
      const count = await first.api.record(TX, {
        subscriptionLineId: 'line-1',
        steps: [
          { effectiveOn: '2025-06-01', delta: 2 },
          { effectiveOn: '2026-12-01', delta: 3 },
        ],
        recordedByEmployeeId: 'emp-it',
        today: '2027-01-08',
      });
      expect(count).toBe(2);
      expect(first.inserted).toHaveLength(2);
      expect(first.inserted[0]).toMatchObject({
        source: 'VENDOR_RECORD',
        reason: 'TOP_UP',
        note: DEMO_SEAT_HISTORY_NOTE,
        effectiveOn: '2025-06-01',
        delta: 2,
      });
      expect(first.touched).toEqual(['line-1']);

      // Next-month rerun with different step date (2027-01-01) sees DEMO_SEAT_HISTORY_NOTE and writes nothing.
      const rerun = makeApi([null, DEMO_SEAT_HISTORY_NOTE]);
      expect(
        await rerun.api.record(TX, {
          subscriptionLineId: 'line-1',
          steps: [{ effectiveOn: '2027-01-01', delta: 3 }],
          recordedByEmployeeId: 'emp-it',
          today: '2027-02-05',
        }),
      ).toBe(0);
      expect(rerun.inserted).toHaveLength(0);
      expect(rerun.touched).toHaveLength(0);
    });
  });

  describe('LocalDemoPastBudgetApi', () => {
    const makeApi = (existingCycle = false) => {
      const calls: string[] = [];
      const cycles = {
        findByYear: jest.fn().mockResolvedValue(existingCycle ? { id: 'cycle-old' } : null),
        insert: jest.fn((_tx, input: Record<string, unknown>) => {
          calls.push(`cycle.insert:${String(input.year)}`);
          return Promise.resolve({ id: 'cycle-new' });
        }),
        open: jest.fn((_tx, _id, _by, at: Date) => {
          calls.push(`cycle.open:${at.toISOString().slice(0, 10)}`);
          return Promise.resolve();
        }),
      };
      const versions = {
        insert: jest.fn((_tx, input: Record<string, unknown>) => {
          calls.push(`version.insert:${String(input.costCenterId)}:${(input.now as Date).toISOString().slice(0, 10)}`);
          return Promise.resolve(`ver-${String(input.costCenterId)}`);
        }),
        setSent: jest.fn((_tx, id: string, _by, at: Date) => {
          calls.push(`version.sent:${id}:${at.toISOString().slice(0, 10)}`);
          return Promise.resolve();
        }),
        setState: jest.fn((_tx, id: string, state: string) => {
          calls.push(`version.state:${id}:${state}`);
          return Promise.resolve();
        }),
        expire: jest.fn((_tx, id: string, input: { neverCurrent: boolean; now: Date }) => {
          calls.push(`version.expire:${id}:${String(input.neverCurrent)}:${input.now.toISOString().slice(0, 10)}`);
          return Promise.resolve();
        }),
      };
      const decisions = {
        insert: jest.fn((_tx, input: Record<string, unknown>) => {
          calls.push(
            `decision.insert:${String(input.versionId)}:${String(input.deciderRole)}:${(input.decidedAt as Date).toISOString().slice(0, 10)}`,
          );
          return Promise.resolve();
        }),
      };
      const yearLock = {
        lock: jest.fn((_tx, cc: string) => {
          calls.push(`lock:${cc}`);
          return Promise.resolve();
        }),
      };
      return {
        api: new LocalDemoPastBudgetApi(cycles as never, versions as never, decisions as never, yearLock),
        calls,
      };
    };

    it('rejects a year that has not ended and returns PRESENT when already recorded', async () => {
      const { api } = makeApi(false);
      await expect(
        api.recordClosedYear(TX, {
          organizationId: 'org-1',
          year: 2027,
          ceilingMinor: 100_000_000n,
          poolReserveMinor: 5_000_000n,
          versions: [],
          people: {
            preparer: { employeeId: 'fin', hiredOn: '2024-01-01' },
            approver: { employeeId: 'ceo', hiredOn: '2024-01-01' },
          },
          today: '2027-01-08',
        }),
      ).rejects.toThrow(/before current year/i);

      const present = makeApi(true);
      expect(
        await present.api.recordClosedYear(TX, {
          organizationId: 'org-1',
          year: 2025,
          ceilingMinor: 100_000_000n,
          poolReserveMinor: 5_000_000n,
          versions: [{ costCenterId: 'cc-1', baseMinor: 10_000_000n, reserveMinor: 1_000_000n }],
          people: {
            preparer: { employeeId: 'fin', hiredOn: '2024-01-01' },
            approver: { employeeId: 'ceo', hiredOn: '2024-01-01' },
          },
          today: '2027-01-08',
        }),
      ).toBe('PRESENT');
    });

    it('locks sorted cost centers, clamps dates to hiredOn, and transitions insert -> sent -> approved -> decision -> expire(Y+1-01-01)', async () => {
      const { api, calls } = makeApi(false);
      const outcome = await api.recordClosedYear(TX, {
        organizationId: 'org-1',
        year: 2025,
        ceilingMinor: 90_000_000n,
        poolReserveMinor: 5_000_000n,
        versions: [
          { costCenterId: 'cc-b', baseMinor: 20_000_000n, reserveMinor: 2_000_000n },
          { costCenterId: 'cc-a', baseMinor: 10_000_000n, reserveMinor: 1_000_000n },
        ],
        people: {
          preparer: { employeeId: 'fin', hiredOn: '2024-12-16' },
          approver: { employeeId: 'ceo', hiredOn: '2024-01-01' },
        },
        today: '2027-01-08',
      });
      expect(outcome).toBe('RECORDED');
      expect(calls).toEqual([
        'lock:cc-a',
        'lock:cc-b',
        'cycle.insert:2025',
        'cycle.open:2024-12-16',
        'version.insert:cc-a:2024-12-16',
        'version.sent:ver-cc-a:2024-12-18',
        'version.state:ver-cc-a:APPROVED',
        'decision.insert:ver-cc-a:SPENDING_APPROVER:2024-12-22',
        'version.expire:ver-cc-a:false:2026-01-01',
        'version.insert:cc-b:2024-12-16',
        'version.sent:ver-cc-b:2024-12-18',
        'version.state:ver-cc-b:APPROVED',
        'decision.insert:ver-cc-b:SPENDING_APPROVER:2024-12-22',
        'version.expire:ver-cc-b:false:2026-01-01',
      ]);
    });

    it('VD-7H16: clamps approval decidedAt so it is never before sentAt when preparer was hired after Dec 22', async () => {
      const { api, calls } = makeApi(false);
      await api.recordClosedYear(TX, {
        organizationId: 'org-1',
        year: 2025,
        ceilingMinor: 90_000_000n,
        poolReserveMinor: 5_000_000n,
        versions: [{ costCenterId: 'cc-a', baseMinor: 10_000_000n, reserveMinor: 1_000_000n }],
        people: {
          preparer: { employeeId: 'fin', hiredOn: '2025-03-15' },
          approver: { employeeId: 'ceo', hiredOn: '2024-01-01' },
        },
        today: '2027-09-01',
      });
      expect(calls).toContain('version.sent:ver-cc-a:2025-03-15');
      expect(calls).toContain('decision.insert:ver-cc-a:SPENDING_APPROVER:2025-03-15');
    });

    it('uses approver hiredOn as decidedAt when approver was hired after Dec 22', async () => {
      const { api, calls } = makeApi(false);
      await api.recordClosedYear(TX, {
        organizationId: 'org-1',
        year: 2025,
        ceilingMinor: 90_000_000n,
        poolReserveMinor: 5_000_000n,
        versions: [{ costCenterId: 'cc-a', baseMinor: 10_000_000n, reserveMinor: 1_000_000n }],
        people: {
          preparer: { employeeId: 'fin', hiredOn: '2024-01-01' },
          approver: { employeeId: 'ceo', hiredOn: '2025-02-10' },
        },
        today: '2027-01-08',
      });
      expect(calls).toContain('version.sent:ver-cc-a:2024-12-18');
      expect(calls).toContain('decision.insert:ver-cc-a:SPENDING_APPROVER:2025-02-10');
    });
  });

  describe('LocalDemoConfirmationChallengeApi.issueQuietly & LocalDemoSigningChallengeApi.bindingOf', () => {
    it('issues 25 subject-scoped quiet signing codes with valid pepper hashes and rejects missing pepper', async () => {
      const store = new MemoryConfirmationCodeStore('test');
      const signing = new LocalDemoSigningChallengeApi(store);
      const missingPepperApi = new LocalDemoConfirmationChallengeApi(store, new ConfigService({}));
      await expect(
        missingPepperApi.issueQuietly({
          organizationId: 'org-1',
          actorEmployeeId: 'emp-fin',
          actorAppUserId: 'user-fin',
          sentTo: 'phuc.trinh@saoviet.example',
          ...signing.bindingOf('inv-0'),
        }),
      ).rejects.toThrow(/AUTH_THROTTLE_PEPPER/);

      const pepper = 'test-pepper-at-least-16-chars';
      const api = new LocalDemoConfirmationChallengeApi(store, new ConfigService({ AUTH_THROTTLE_PEPPER: pepper }));
      for (let i = 1; i <= 25; i++) {
        const binding = signing.bindingOf(`inv-${i}`);
        expect(binding).toEqual({
          purpose: PURCHASE_INVOICE_SIGN_PURPOSE,
          subjectKey: `inv-${i}`,
          statementVersion: CURRENT_SIGNING_STATEMENT_VERSION,
        });
        const issued = await api.issueQuietly({
          organizationId: 'org-1',
          actorEmployeeId: 'emp-fin',
          actorAppUserId: 'user-fin',
          sentTo: 'phuc.trinh@saoviet.example',
          ...binding,
        });
        expect(issued.code).toMatch(/^\d{6}$/);
        const verified = await store.verify({
          challengeId: issued.challengeId,
          organizationId: 'org-1',
          actorEmployeeId: 'emp-fin',
          purpose: binding.purpose,
          subjectKey: binding.subjectKey,
          statementVersion: binding.statementVersion,
          currentStatementVersion: binding.statementVersion,
          candidateHash: hashConfirmationCode(pepper, {
            purpose: binding.purpose,
            subjectKey: binding.subjectKey,
            challengeId: issued.challengeId,
            code: issued.code,
          }),
          now: new Date(),
        });
        expect(verified.kind).toBe('OK');
      }
    });
  });
});
