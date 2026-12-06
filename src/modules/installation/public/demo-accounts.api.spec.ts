import type { ConfigService } from '@nestjs/config';
import type { DatabaseEnvironmentVariables } from '../../../infrastructure/config/env-schema';
import type { DbTx, TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuditApi } from '../../audit/public/audit.api';
import type { LocalDemoBudgetCycleApi } from '../../budgets/public/local-demo-budget-cycle.api';
import type { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import type { LocalDemoAccountApi } from '../../identity-access/public/local-demo-account.api';
import type { LocalDemoPlacementApi } from '../../organization/public/local-demo-placement.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { DemoAccountsApi } from './demo-accounts.api';
import type { DemoAccountSpec } from './demo-accounts.types';
import {
  DemoAccountsChangedError,
  DemoPlacementNotBackdatableError,
  DemoSubscriptionNotBackdatableError,
} from './installation.errors';

const specs: DemoAccountSpec[] = Array.from({ length: 14 }, (_, index) => ({
  employeeCode: `DS1-${index}`,
  loginEmail: `p${index}@ds1.example`,
  initialRole: 'EMPLOYEE',
}));

/** A runner that records, per transaction, how many accounts were judged inside it. */
function world(missing: string[] = [], accountState: 'present' | 'absent' = 'present') {
  const perTransaction: number[] = [];
  let current: number | null = null;
  const runner = {
    run: async <T>(work: (tx: DbTx) => Promise<T>): Promise<T> => {
      current = 0;
      try {
        return await work({} as DbTx);
      } finally {
        perTransaction.push(current);
        current = null;
      }
    },
  } as unknown as TransactionRunner;
  const getEmployeesByCodes = jest.fn((codes: readonly string[]) =>
    Promise.resolve(
      codes
        .filter((code) => !missing.includes(code))
        .map((code) => ({ id: `emp-${code}`, employeeCode: code, status: 'ACTIVE' })),
    ),
  );
  const organizationReads = {
    getEmployeesByCodes,
    businessToday: () => Promise.resolve('2026-12-02'),
    getOrganization: () => Promise.resolve({ id: 'org-1', timeZone: 'Asia/Ho_Chi_Minh' }),
  } as unknown as OrganizationReadApi;
  const accounts = {
    describeDemoAccount: (_tx: DbTx, input: { employeeId: string }) => {
      if (current !== null) current += 1;
      return Promise.resolve(
        input.employeeId === 'emp-DS1-3' ? { state: 'conflict', reason: 'ACCOUNT_DIFFERS' } : { state: accountState },
      );
    },
    createDemoAccount: jest.fn(() => Promise.resolve({ appUserId: 'new-user' })),
  } as unknown as LocalDemoAccountApi;
  const identity = {
    findAccountIdOfEmployee: (_tx: DbTx, employeeId: string) => Promise.resolve(`user-${employeeId}`),
    prepareCredential: () => Promise.resolve({ hash: 'hash', hashPolicyVersion: 1 }),
  } as unknown as IdentityAccessApi;
  const record = jest.fn(() => Promise.resolve());
  const setSubmissionDeadline = jest.fn().mockResolvedValue({ id: 'cycle-2026', previous: '2026-12-01' });
  const markClosedSeatMonths = jest.fn().mockResolvedValue(4);
  const budgetCycles = { setSubmissionDeadline, markClosedSeatMonths } as unknown as LocalDemoBudgetCycleApi;
  const backdateFirstPlacement = jest
    .fn()
    .mockResolvedValue({ placementId: 'pl-1', previous: '2026-12-02', current: '2026-12-01' });
  const placements = { backdateFirstPlacement } as unknown as LocalDemoPlacementApi;
  const api = new DemoAccountsApi(
    runner,
    organizationReads,
    identity,
    accounts,
    budgetCycles,
    placements,
    { record } as unknown as AuditApi,
    {} as ConfigService<DatabaseEnvironmentVariables, true>,
  );

  const backdateCreatedAt = jest.fn().mockResolvedValue({
    previous: new Date('2026-12-02T08:00:00.000Z'),
    current: new Date('2026-09-13T08:00:00.000Z'),
  });
  Object.assign(api, { subscriptions: { backdateCreatedAt } });

  return {
    api,
    perTransaction,
    getEmployeesByCodes,
    setSubmissionDeadline,
    markClosedSeatMonths,
    record,
    backdateFirstPlacement,
    backdateCreatedAt,
  };
}

describe('DemoAccountsApi.describe', () => {
  it('judges each account in a short transaction of its own, never all of them in one', async () => {
    // Over the SSH tunnel of path B each query costs a round trip (~245 ms to the VPS): ~4 queries for each of 14
    // accounts in one interactive transaction outlived DB_TRANSACTION_TIMEOUT_MS and failed with P2028.
    const { api, perTransaction } = world();

    await api.describe('org-1', specs);

    expect(perTransaction.filter((count) => count > 0)).toHaveLength(specs.length);
    expect(Math.max(...perTransaction)).toBe(1);
  });

  it('reads the employees of all the accounts once, in a short transaction of its own', async () => {
    const { api, getEmployeesByCodes, perTransaction } = world();

    await api.describe('org-1', specs);

    expect(getEmployeesByCodes).toHaveBeenCalledTimes(1);
    expect(getEmployeesByCodes.mock.calls[0][0]).toEqual(specs.map((spec) => spec.employeeCode));
    expect(perTransaction[0]).toBe(0); // the read judged no account: one transaction for it, then one for each account
    expect(perTransaction).toHaveLength(1 + specs.length);
  });

  it('opens no transaction for an account whose employee is not there', async () => {
    const { api, perTransaction } = world(['DS1-5', 'DS1-6']);

    await api.describe('org-1', specs);

    expect(perTransaction).toHaveLength(1 + specs.length - 2);
  });

  it('answers the same plan as before: state, conflict reason, ids, and no-employee without a lookup', async () => {
    const { api } = world(['DS1-5']);

    const plan = await api.describe('org-1', specs);

    expect(plan).toHaveLength(14);
    expect(plan[0]).toEqual({
      employeeCode: 'DS1-0',
      state: 'present',
      employeeId: 'emp-DS1-0',
      appUserId: 'user-emp-DS1-0',
    });
    expect(plan[3]).toEqual({
      employeeCode: 'DS1-3',
      state: 'conflict',
      reason: 'ACCOUNT_DIFFERS',
      employeeId: 'emp-DS1-3',
      appUserId: 'user-emp-DS1-3',
    });
    expect(plan[5]).toEqual({ employeeCode: 'DS1-5', state: 'no-employee', employeeId: null, appUserId: null });
  });
});

describe('DemoAccountsApi.create', () => {
  const attribution = { operatorReference: 'DEMO_DATASET:shared-demo-v5:op', environment: 'LOCAL_TEST' } as const;
  const two = specs.slice(0, 2);

  it('reads the employees once to plan, then again inside the write transaction of each account it creates', async () => {
    const { api, getEmployeesByCodes } = world([], 'absent');

    await api.create('org-1', two, 'a-password-of-12', attribution);

    // 1 read of everyone, then for each account: the judgment before the write and the answer after it.
    expect(getEmployeesByCodes).toHaveBeenCalledTimes(1 + two.length * 2);
    expect(getEmployeesByCodes.mock.calls.slice(1).map(([codes]) => codes)).toEqual([
      ['DS1-0'],
      ['DS1-0'],
      ['DS1-1'],
      ['DS1-1'],
    ]);
  });

  it('stops with DemoAccountsChangedError when the employee of an account is gone by the time it is written', async () => {
    const missing: string[] = [];
    const { api, getEmployeesByCodes } = world(missing, 'absent');
    const read = getEmployeesByCodes.getMockImplementation();
    getEmployeesByCodes.mockImplementation((codes) => {
      const answer = read?.(codes) as Promise<{ id: string; employeeCode: string; status: string }[]>;
      if (getEmployeesByCodes.mock.calls.length === 1) missing.push('DS1-0'); // after the plan was read
      return answer;
    });

    await expect(api.create('org-1', two, 'a-password-of-12', attribution)).rejects.toBeInstanceOf(
      DemoAccountsChangedError,
    );
  });
});

describe('DemoAccountsApi.lockBudgetCycle', () => {
  const attribution = { operatorReference: 'DEMO_DATASET:shared-demo-v5:op', environment: 'LOCAL_TEST' } as const;

  it('moves the submission deadline once, in one transaction, and never puts the old one back', async () => {
    const { api, setSubmissionDeadline, perTransaction } = world();

    await api.lockBudgetCycle('org-1', 2026, '2026-11-30', attribution);

    expect(perTransaction).toHaveLength(1);
    expect(setSubmissionDeadline).toHaveBeenCalledTimes(1);
    expect(setSubmissionDeadline).toHaveBeenCalledWith(expect.anything(), 'org-1', 2026, '2026-11-30');
  });

  it('records the move as an act of the operator, with the deadline it had and the one it has', async () => {
    const { api, record } = world();

    await api.lockBudgetCycle('org-1', 2026, '2026-11-30', attribution);

    expect(record).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        organizationId: 'org-1',
        actorKind: 'OPERATOR',
        operatorReference: 'DEMO_DATASET:shared-demo-v5:op',
        action: 'DEMO_DATASET.BUDGET_CYCLE_LOCKED',
        resourceType: 'BudgetCycle',
        resourceId: 'cycle-2026',
        before: { submissionDeadline: '2026-12-01' },
        after: { submissionDeadline: '2026-11-30', year: 2026, environment: 'LOCAL_TEST' },
      }),
    );
  });

  it('writes nothing when the cycle does not exist', async () => {
    const { api, setSubmissionDeadline, record } = world();
    setSubmissionDeadline.mockResolvedValue(null);

    await api.lockBudgetCycle('org-1', 2026, '2026-11-30', attribution);

    expect(record).not.toHaveBeenCalled();
  });

  it('delegates markClosedSeatMonths inside a transaction', async () => {
    const { api, markClosedSeatMonths, perTransaction } = world();

    await expect(api.markClosedSeatMonths('org-1', 2026, 10, ['sub-1', 'sub-2'])).resolves.toBe(4);
    expect(perTransaction).toHaveLength(1);
    expect(markClosedSeatMonths).toHaveBeenCalledWith(expect.anything(), 'org-1', 2026, 10, ['sub-1', 'sub-2']);
  });
});

describe('DemoAccountsApi.backdatePlacement', () => {
  const attribution = { operatorReference: 'DEMO_DATASET:shared-demo-v5:op', environment: 'LOCAL_TEST' } as const;

  it('moves the placement of the person once, in one transaction, and records it as an act of the operator with the day it left and the day it reached', async () => {
    const { api, backdateFirstPlacement, record, perTransaction } = world();

    await api.backdatePlacement('org-1', 'DS1-0', 1, attribution);

    expect(perTransaction).toHaveLength(1);
    expect(backdateFirstPlacement).toHaveBeenCalledWith(expect.anything(), {
      employeeId: 'emp-DS1-0',
      today: '2026-12-02',
      days: 1,
    });
    expect(record).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        organizationId: 'org-1',
        actorKind: 'OPERATOR',
        operatorReference: 'DEMO_DATASET:shared-demo-v5:op',
        action: 'DEMO_DATASET.PLACEMENT_BACKDATED',
        resourceType: 'Employee',
        resourceId: 'emp-DS1-0',
        before: { validFrom: '2026-12-02' },
        after: { validFrom: '2026-12-01', days: 1, environment: 'LOCAL_TEST' },
      }),
    );
  });

  it('refuses, and records nothing, when the contract refuses the placement (more than one, or not starting today)', async () => {
    const { api, backdateFirstPlacement, record } = world();
    backdateFirstPlacement.mockResolvedValue({ refused: 'NOT_ONE_PLACEMENT' });

    await expect(api.backdatePlacement('org-1', 'DS1-0', 1, attribution)).rejects.toThrow(
      DemoPlacementNotBackdatableError,
    );
    expect(record).not.toHaveBeenCalled();
  });

  it('refuses a person who does not exist, without asking the contract', async () => {
    const { api, backdateFirstPlacement } = world(['DS1-0']);

    await expect(api.backdatePlacement('org-1', 'DS1-0', 1, attribution)).rejects.toThrow(
      DemoPlacementNotBackdatableError,
    );
    expect(backdateFirstPlacement).not.toHaveBeenCalled();
  });
});

describe('DemoAccountsApi.backdateSubscription', () => {
  const attribution = { operatorReference: 'DEMO_DATASET:shared-demo-v5:op', environment: 'LOCAL_TEST' } as const;

  it('moves subscription createdAt back in one transaction and records operator audit', async () => {
    const { api, backdateCreatedAt, record, perTransaction } = world();

    await api.backdateSubscription('org-1', 'sub-canva', 80, attribution);

    expect(perTransaction).toHaveLength(1);
    expect(backdateCreatedAt).toHaveBeenCalledWith(expect.anything(), {
      subscriptionId: 'sub-canva',
      today: '2026-12-02',
      days: 80,
      timeZone: 'Asia/Ho_Chi_Minh',
    });
    expect(record).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        organizationId: 'org-1',
        actorKind: 'OPERATOR',
        operatorReference: 'DEMO_DATASET:shared-demo-v5:op',
        action: 'DEMO_DATASET.SUBSCRIPTION_BACKDATED',
        resourceType: 'Subscription',
        resourceId: 'sub-canva',
        before: { createdAt: '2026-12-02T08:00:00.000Z' },
        after: { createdAt: '2026-09-13T08:00:00.000Z', days: 80, environment: 'LOCAL_TEST' },
      }),
    );
  });

  it('throws DemoSubscriptionNotBackdatableError and records no audit when refused', async () => {
    const { api, backdateCreatedAt, record } = world();
    backdateCreatedAt.mockResolvedValue({ refused: 'NOT_CREATED_TODAY' });

    await expect(api.backdateSubscription('org-1', 'sub-canva', 80, attribution)).rejects.toThrow(
      DemoSubscriptionNotBackdatableError,
    );
    expect(record).not.toHaveBeenCalled();
  });
});
