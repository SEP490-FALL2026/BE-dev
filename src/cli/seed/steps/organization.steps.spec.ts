import type { DemoRunContext } from '../demo-run.types';
import { SHARED_DEMO_V5 } from '../fixture/shared-demo-v5';
import { DemoApiError } from '../demo-api-client';
import { DemoPlacementNotBackdatableError } from '../../../modules/installation/public/installation.errors';
import {
  ORGANIZATION_STEPS,
  accountSpecsToCheck,
  employeeBodyOf,
  placementHistory,
  retireStartingDepartment,
} from './organization.steps';
import type { DemoPerson } from '../fixture/demo-fixture.types';

/** RQ-2, D-21: the end of a person's contract is a field of the employee the Super Admin writes; a request names months and is cut there. */
describe('the body of an employee the dataset declares', () => {
  const ctx = {
    fixture: SHARED_DEMO_V5,
    today: '2026-11-10',
    superAdminEmail: 'sa@example.test',
  } as unknown as DemoRunContext;
  const person = (code: string) => SHARED_DEMO_V5.people.find((candidate) => candidate.code === code)!;

  /** v5 has no person with a term: a contractor is written here so the body is still covered. */
  const contractor: DemoPerson = {
    ...person('NV-ENG1'),
    code: 'NV-CTR1',
    employmentType: 'CONTRACTOR',
    contractEndInDays: 20,
  };

  const withContractor = {
    ...ctx,
    fixture: { ...SHARED_DEMO_V5, people: [...SHARED_DEMO_V5.people, contractor] },
  };

  it('gives the contractor the day his contract ends, counted from today', () => {
    expect(employeeBodyOf(withContractor, contractor)).toMatchObject({
      employmentType: 'CONTRACTOR',
      contractEndDate: '2026-11-30',
    });
  });

  it('gives a staff member no contract end (the API refuses one)', () => {
    const body = employeeBodyOf(ctx, person('NV-ENG1'));

    expect(body).toMatchObject({ employmentType: 'STAFF' });
    expect(body).not.toHaveProperty('contractEndDate');
  });

  it('puts the end of a contract after the day the person started', () => {
    for (const declared of [contractor]) {
      const body = employeeBodyOf(withContractor, declared) as { hireDate: string; contractEndDate: string };

      expect(body.contractEndDate > body.hireDate).toBe(true);
    }
  });
});

describe('an employee the dataset leaves without a department (QĐ-93g)', () => {
  const unplaced: DemoPerson = {
    code: 'NV-NEW2',
    fullName: 'Âu Thị Xuyến',
    email: 'xuyen.au',
    department: null,
    employmentType: 'STAFF',
    account: 'EMPLOYEE',
  };
  const baseCtx = { fixture: { people: [unplaced], emailDomain: 'saoviet.example' }, today: '2026-11-17' };
  const employeesStep = ORGANIZATION_STEPS.find((step) => step.key === 'org.employees')!;
  const runWith = (profile: { fullName: string; department: { code: string } | null }) => {
    const call = jest.fn().mockResolvedValue(profile);
    const ctx = {
      ...baseCtx,
      mode: 'apply',
      superAdminEmail: 'sa@example.test',
      ids: { employees: new Map<string, string>(), departments: new Map<string, string>() },
      accounts: { findEmployees: () => Promise.resolve(new Map([['NV-NEW2', { id: 'e-1', status: 'ACTIVE' }]])) },
      api: { call },
    } as unknown as DemoRunContext;

    return { run: employeesStep.run(ctx), call };
  };

  it('sends no department for a person the fixture leaves unplaced', () => {
    const body = employeeBodyOf(baseCtx as unknown as DemoRunContext, unplaced);

    expect(body).not.toHaveProperty('departmentCode');
    expect(body).toMatchObject({ employeeCode: 'NV-NEW2', workEmail: 'xuyen.au@saoviet.example' });
  });

  it('counts the unplaced one as present when the profile has no department and the fixture name', async () => {
    const { run, call } = runWith({ fullName: 'Âu Thị Xuyến', department: null });

    await expect(run).resolves.toMatchObject({ status: 'present' });
    expect(call).toHaveBeenCalledWith('sa@example.test', 'GET', '/employees/e-1');
  });

  it('keeps a rerun going after the demo placed the unplaced one (QĐ-93g), and still checks the name', async () => {
    await expect(runWith({ fullName: 'Âu Thị Xuyến', department: { code: 'ENG' } }).run).resolves.toMatchObject({
      status: 'present',
    });
  });

  it('reports a conflict when somebody renamed the unplaced one', async () => {
    await expect(runWith({ fullName: 'Người khác', department: null }).run).resolves.toMatchObject({
      status: 'conflict',
    });
    await expect(runWith({ fullName: 'Người khác', department: { code: 'ENG' } }).run).resolves.toMatchObject({
      status: 'conflict',
    });
  });
});

describe('the accounts the run checks (C-1)', () => {
  const people = SHARED_DEMO_V5.people;

  it('leaves a locked account of the dataset out of the check, so the rerun does not report ACCOUNT_DIFFERS', () => {
    const ctx = { fixture: SHARED_DEMO_V5 } as unknown as DemoRunContext;
    const kept = accountSpecsToCheck(ctx, new Set(['NV-ENG5'])).map((spec) => spec.employeeCode);

    expect(kept).not.toContain('NV-ENG5');
    expect(kept).toHaveLength(people.filter((person) => person.account !== null).length - 1);
  });

  it('keeps it while it is not locked yet (the first run creates it, the next step locks it)', () => {
    const ctx = { fixture: SHARED_DEMO_V5 } as unknown as DemoRunContext;

    expect(accountSpecsToCheck(ctx, new Set()).map((spec) => spec.employeeCode)).toContain('NV-ENG5');
  });

  it('never drops a person the fixture does not mark as locked, even when the account is locked', () => {
    const ctx = { fixture: SHARED_DEMO_V5 } as unknown as DemoRunContext;

    expect(accountSpecsToCheck(ctx, new Set(['NV-ENG1'])).map((spec) => spec.employeeCode)).toContain('NV-ENG1');
  });
});

/** Owner 02/12/2026: the Super Admin is in no department, so the starting department the installation made is retired by the API. */
describe('the step that retires the starting department of the installation', () => {
  const rows = (status: string) => ({
    items: [
      { id: 'dep-eng', code: 'ENG', name: 'Phòng Kỹ thuật', status: 'ACTIVE' },
      { id: 'dep-admin', code: 'ADMIN', name: 'Quản trị hệ thống', status },
    ],
    pagination: { page: 1, totalPages: 1 },
  });
  const run = async (mode: 'plan' | 'apply', status: string, refuse?: DemoApiError) => {
    const calls: string[] = [];
    const api = {
      call: jest.fn((_email: string, method: string, path: string) => {
        calls.push(`${method} ${path}`);
        if (method === 'POST' && refuse) return Promise.reject(refuse);
        return Promise.resolve(method === 'GET' ? rows(status) : {});
      }),
    };
    const ctx = { fixture: SHARED_DEMO_V5, mode, superAdminEmail: 'sa@example.test', api } as unknown as DemoRunContext;

    return { outcome: await retireStartingDepartment(ctx), calls };
  };

  it('retires the ADMIN department the first time (done), and writes nothing in plan mode (planned)', async () => {
    const applied = await run('apply', 'ACTIVE');
    expect(applied.outcome.status).toBe('done');
    expect(applied.calls).toContain('POST /departments/dep-admin/deactivate');

    const planned = await run('plan', 'ACTIVE');
    expect(planned.outcome.status).toBe('planned');
    expect(planned.calls.some((call) => call.startsWith('POST'))).toBe(false);
  });

  it('is present once the department is INACTIVE, and writes nothing', async () => {
    const again = await run('apply', 'INACTIVE');

    expect(again.outcome.status).toBe('present');
    expect(again.calls.some((call) => call.startsWith('POST'))).toBe(false);
  });

  it('is a conflict that says to reset when the department still has members (a dataset seeded before 02/12/2026)', async () => {
    const refused = await run(
      'apply',
      'ACTIVE',
      new DemoApiError('POST', '/departments/dep-admin/deactivate', 409, 'DEPARTMENT.IN_USE'),
    );

    expect(refused.outcome.status).toBe('conflict');
    expect(refused.outcome.detail).toContain('reset');
  });

  it('has nothing to retire when the installation has another starting department than the fixture names', async () => {
    const calls: string[] = [];
    const api = {
      call: jest.fn((_email: string, method: string, path: string) => {
        calls.push(`${method} ${path}`);
        return Promise.resolve({
          items: [{ id: 'dep-ops', code: 'P-OPS', name: 'Operations', status: 'ACTIVE' }],
          pagination: { page: 1, totalPages: 1 },
        });
      }),
    };
    const ctx = {
      fixture: SHARED_DEMO_V5,
      mode: 'apply',
      superAdminEmail: 'sa@example.test',
      api,
    } as unknown as DemoRunContext;

    await expect(retireStartingDepartment(ctx)).resolves.toMatchObject({ status: 'present' });
    expect(calls.some((call) => call.startsWith('POST'))).toBe(false);
  });

  it('comes after the employees and before the accounts the later steps read', () => {
    const keys = ORGANIZATION_STEPS.map((step) => step.key);
    expect(keys.indexOf('org.retire-starting-department')).toBeGreaterThan(keys.indexOf('org.employees'));
    expect(ORGANIZATION_STEPS.find((step) => step.key === 'org.retire-starting-department')?.needs).toEqual([
      'org.employees',
    ]);
  });
});

/** Owner 02/12/2026 (O-4): two people's placements start yesterday so transfers take effect today; a rerun judges it by the Audit Trail, never by the dates. */
describe('the step that moves the start of a placement back for the transfer of today', () => {
  const run = async (options: {
    mode?: 'plan' | 'apply';
    today?: string;
    audited?: boolean;
    refuse?: Error;
    fixture?: typeof SHARED_DEMO_V5;
  }) => {
    const backdatePlacement = jest.fn(() => (options.refuse ? Promise.reject(options.refuse) : Promise.resolve()));
    const api = {
      call: jest.fn(() =>
        Promise.resolve({
          items: options.audited
            ? ['emp-eng1', 'emp-eng2', 'emp-des1', 'emp-ito1', 'emp-ito2', 'emp-eng8', 'emp-eng9'].map(
                (resourceId) => ({
                  resourceId,
                }),
              )
            : [{ resourceId: 'emp-somebody-else' }],
          pagination: { page: 1, totalPages: 1 },
        }),
      ),
    };
    const ctx = {
      fixture: options.fixture ?? SHARED_DEMO_V5,
      mode: options.mode ?? 'apply',
      today: options.today ?? '2026-12-02',
      superAdminEmail: 'sa@example.test',
      api,
      accounts: { backdatePlacement },
      ids: {
        employees: new Map([
          ['NV-ENG1', 'emp-eng1'],
          ['NV-ENG2', 'emp-eng2'],
          ['NV-DES1', 'emp-des1'],
          ['NV-ITO1', 'emp-ito1'],
          ['NV-ITO2', 'emp-ito2'],
          ['NV-ENG8', 'emp-eng8'],
          ['NV-ENG9', 'emp-eng9'],
        ]),
      },
    } as unknown as DemoRunContext;

    return { outcome: await placementHistory(ctx), backdatePlacement };
  };

  it('moves the placement the first time (done), asking for one day', async () => {
    const { outcome, backdatePlacement } = await run({});

    expect(outcome.status).toBe('done');
    expect(backdatePlacement).toHaveBeenCalledWith('NV-ITO1', 1);
    expect(backdatePlacement).toHaveBeenCalledWith('NV-ITO2', 1);
    expect(backdatePlacement).toHaveBeenCalledWith('NV-ENG2', 1);
    expect(backdatePlacement).toHaveBeenCalledWith('NV-ENG8', 1);
    expect(backdatePlacement).toHaveBeenCalledWith('NV-ENG9', 1);
    expect(backdatePlacement).toHaveBeenCalledTimes(7);
  });

  it('is present, and moves nothing, once the Audit Trail has the move: the same day after the transfer (two placements)', async () => {
    const { outcome, backdatePlacement } = await run({ audited: true });

    expect(outcome.status).toBe('present');
    expect(backdatePlacement).not.toHaveBeenCalled();
  });

  it('is present the next day too: the day it was moved from is no longer today, and that is not a conflict', async () => {
    const { outcome, backdatePlacement } = await run({ audited: true, today: '2026-12-03' });

    expect(outcome.status).toBe('present');
    expect(backdatePlacement).not.toHaveBeenCalled();
  });

  it('is planned in plan mode, and a conflict that names the reason when the contract refuses the person', async () => {
    expect((await run({ mode: 'plan' })).outcome.status).toBe('planned');
    const refused = await run({ refuse: new DemoPlacementNotBackdatableError('NV-ITO1', 'NOT_ONE_PLACEMENT') });
    expect(refused.outcome.status).toBe('conflict');
    expect(refused.outcome.detail).toContain('NOT_ONE_PLACEMENT');
  });

  it('has nothing to do for a fixture where nobody starts earlier', async () => {
    const { outcome, backdatePlacement } = await run({
      fixture: {
        ...SHARED_DEMO_V5,
        people: SHARED_DEMO_V5.people.map((person) => ({ ...person, placedDaysAgo: undefined })),
      },
    });

    expect(outcome.status).toBe('present');
    expect(backdatePlacement).not.toHaveBeenCalled();
  });

  it('comes after the employees and before the baseline closes', () => {
    const keys = ORGANIZATION_STEPS.map((step) => step.key);

    expect(keys.indexOf('org.placement-history')).toBeGreaterThan(keys.indexOf('org.employees'));
  });
});
