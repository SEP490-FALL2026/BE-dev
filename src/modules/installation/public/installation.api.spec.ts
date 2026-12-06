import type { DbTx, TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuditApi } from '../../audit/public/audit.api';
import type { FinanceApi } from '../../finance/public/finance.api';
import type { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import type { OrganizationApi } from '../../organization/public/organization.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { AlreadyInstalledError, InstallationInputError } from './installation.errors';
import type { CatalogBootstrapApi } from '../../catalog/public/catalog-bootstrap.api';
import { InstallationInitialDataService } from '../installation-initial-data.service';
import type { PoliciesBootstrapApi } from '../../policies/public/policies-bootstrap.api';
import { InstallationApi } from './installation.api';

/*
 * Characterization of the installation use case: the order of hash, lock, read and writes, the one
 * transaction, the audit records and the two refusals. The collaborators are in-memory stand-ins at the boundary.
 */

const INPUT = {
  timeZone: 'Asia/Ho_Chi_Minh',
  reportingCurrency: 'VND',
  organizationName: 'Cong ty Thu nghiem',
  departmentCode: 'IT',
  departmentName: 'Phong Cong nghe Thong tin',
  superAdmin: {
    employeeCode: 'SA001',
    fullName: 'Quan tri Gia lap',
    workEmail: 'sa@example.test',
    employmentType: 'STAFF',
    hireDate: '2026-01-05',
  },
  operatorReference: 'TICKET-1',
  environment: 'LOCAL_TEST',
};

function harness(options: { installed?: boolean; currencies?: string[] } = {}) {
  const calls: string[] = [];
  const placements: (string | null)[] = [];
  const audits: { action: string; resourceType: string; after: unknown; [key: string]: unknown }[] = [];
  const TX = { name: 'the transaction' } as unknown as DbTx;
  const inTx = (tx: unknown) => (tx === TX ? 'tx' : 'NO-TX');
  let ids = 0;
  const id = (prefix: string) => `${prefix}-${(ids += 1)}`;

  const runner = {
    async run<T>(work: (tx: DbTx) => Promise<T>): Promise<T> {
      calls.push('BEGIN');
      try {
        const result = await work(TX);
        calls.push('COMMIT');
        return result;
      } catch (error) {
        calls.push('ROLLBACK');
        throw error;
      }
    },
  };
  const organization = {
    getOrganization: (tx: unknown) => {
      calls.push(`org.getOrganization(${inTx(tx)})`);
      return Promise.resolve(options.installed ? { id: 'org-existing' } : null);
    },
    createOrganization: (tx: unknown) => {
      calls.push(`org.createOrganization(${inTx(tx)})`);
      return Promise.resolve({ id: 'org-1' });
    },
    // The command writes no Cost Center any more: a call to this one would be a regression (`QĐ-87f`(1)).
    createUnitCostCenter: (tx: unknown) => {
      calls.push(`org.createUnitCostCenter(${inTx(tx)})`);
      return Promise.resolve({ id: 'cc-1' });
    },
    createDepartment: (tx: unknown) => {
      calls.push(`org.createDepartment(${inTx(tx)})`);
      return Promise.resolve({ id: 'dep-1' });
    },
    createEmployeeWithPlacement: (
      tx: unknown,
      input: { employeeCode: string; jobTitle: string | null; departmentId: string | null },
    ) => {
      placements.push(input.departmentId);
      calls.push(`org.createEmployeeWithPlacement(${inTx(tx)}, ${input.employeeCode}, ${String(input.jobTitle)})`);
      return Promise.resolve({ id: id('emp') });
    },
  };
  const identity = {
    prepareCredential: (password: string, email: string) => {
      calls.push(`identity.prepareCredential(${email})`);
      return Promise.resolve({ hash: `hash-of-${password.length}`, hashPolicyVersion: 2 });
    },
    createBootstrapSuperAdmin: (tx: unknown) => {
      calls.push(`identity.createBootstrapSuperAdmin(${inTx(tx)})`);
      return Promise.resolve({ appUserId: 'user-1' });
    },
  };
  const repo = {
    lockInstallation: (tx: unknown) => {
      calls.push(`repo.lockInstallation(${inTx(tx)})`);
      return Promise.resolve();
    },
  };
  const audit = {
    record: (tx: unknown, event: { action: string; resourceType: string; after: unknown }) => {
      calls.push(`audit.record(${inTx(tx)}, ${event.action})`);
      audits.push(event);
      return Promise.resolve();
    },
  };

  // Not recorded in `calls`: the currency table is read before anything else and changes nothing.
  const finance = {
    findCurrency: (code: string) => Promise.resolve((options.currencies ?? ['VND']).includes(code) ? { code } : null),
  };

  const service = new InstallationApi(
    runner as unknown as TransactionRunner,
    organization as unknown as OrganizationApi,
    organization as unknown as OrganizationReadApi,
    identity as unknown as IdentityAccessApi,
    audit as unknown as AuditApi,
    repo,
    finance as unknown as FinanceApi,
    new InstallationInitialDataService(
      { seedStandardFunctionalGroups: () => Promise.resolve(7) } as unknown as CatalogBootstrapApi,
      {
        seedInitialPolicies: () => Promise.resolve({ policiesCreated: 8, versionsPublished: 8 }),
      } as unknown as PoliciesBootstrapApi,
    ),
  );

  return { service, calls, audits, placements };
}

describe('InstallationApi (QĐ-87f(1): organization, one department, the Super Admin)', () => {
  it('hashes before the transaction, locks before it reads, then writes and records everything in one transaction', async () => {
    const h = harness();

    const result = await h.service.install(INPUT, 'a-long-enough-password');

    expect(h.calls).toEqual([
      'identity.prepareCredential(sa@example.test)',
      'BEGIN',
      'repo.lockInstallation(tx)',
      'org.getOrganization(tx)',
      'org.createOrganization(tx)',
      'audit.record(tx, INSTALLATION.ORGANIZATION_CREATED)',
      'org.createDepartment(tx)',
      'audit.record(tx, INSTALLATION.DEPARTMENT_CREATED)',
      'org.createEmployeeWithPlacement(tx, SA001, null)',
      'audit.record(tx, INSTALLATION.EMPLOYEE_CREATED)',
      'identity.createBootstrapSuperAdmin(tx)',
      'audit.record(tx, INSTALLATION.SUPER_ADMIN_CREATED)',
      'audit.record(tx, ROLE.GRANTED)',
      'COMMIT',
    ]);
    expect(result).toEqual({
      organizationId: 'org-1',
      superAdminAppUserId: 'user-1',
      superAdminEmployeeId: 'emp-1',
      correlationId: expect.stringMatching(/^[0-9a-f-]{36}$/) as unknown,
    });
    expect(
      h.audits.map(({ action, resourceType, after, actorKind, operatorReference, organizationId }) => ({
        action,
        resourceType,
        after,
        actorKind,
        operatorReference,
        organizationId,
      })),
    ).toEqual([
      {
        action: 'INSTALLATION.ORGANIZATION_CREATED',
        resourceType: 'Organization',
        after: {
          timeZone: 'Asia/Ho_Chi_Minh',
          reportingCurrency: 'VND',
          environment: 'LOCAL_TEST',
          standardFunctionalGroups: 7,
          initialPolicies: 8,
          installationException: true,
        },
        actorKind: 'OPERATOR',
        operatorReference: 'TICKET-1',
        organizationId: 'org-1',
      },
      {
        action: 'INSTALLATION.DEPARTMENT_CREATED',
        resourceType: 'Department',
        after: { code: 'IT', installationException: true },
        actorKind: 'OPERATOR',
        operatorReference: 'TICKET-1',
        organizationId: 'org-1',
      },
      {
        action: 'INSTALLATION.EMPLOYEE_CREATED',
        resourceType: 'Employee',
        after: {
          employeeCode: 'SA001',
          employmentType: 'STAFF',
          hireDate: '2026-01-05',
          departmentCode: 'IT',
          installationException: true,
        },
        actorKind: 'OPERATOR',
        operatorReference: 'TICKET-1',
        organizationId: 'org-1',
      },
      {
        action: 'INSTALLATION.SUPER_ADMIN_CREATED',
        resourceType: 'AppUser',
        after: {
          employeeCode: 'SA001',
          activationState: 'ACTIVATED',
          emailVerificationSource: 'BOOTSTRAP_ASSERTED',
          installationException: true,
        },
        actorKind: 'OPERATOR',
        operatorReference: 'TICKET-1',
        organizationId: 'org-1',
      },
      {
        action: 'ROLE.GRANTED',
        resourceType: 'AppUser',
        after: { role: 'SUPER_ADMIN', installationException: true },
        actorKind: 'OPERATOR',
        operatorReference: 'TICKET-1',
        organizationId: 'org-1',
      },
    ]);
    const correlations = new Set(h.audits.map((event) => event.correlationId));
    expect([...correlations]).toEqual([result.correlationId]);
  });

  it('creates no Cost Center, no job title and no IT employee, and marks every event as the installation exception', async () => {
    const h = harness();

    await h.service.install(INPUT, 'a-long-enough-password');

    expect(h.calls.some((call) => call.includes('createUnitCostCenter'))).toBe(false);
    expect(h.calls.filter((call) => call.startsWith('org.createEmployeeWithPlacement'))).toEqual([
      'org.createEmployeeWithPlacement(tx, SA001, null)',
    ]);
    expect(h.audits.map((event) => (event.after as Record<string, unknown>).installationException)).toEqual(
      h.audits.map(() => true),
    );
    expect(h.audits.map((event) => event.action)).not.toContain('INSTALLATION.COST_CENTER_CREATED');
  });

  it('refuses the earlier input shape (a Cost Center, a job title) before hashing or locking anything', async () => {
    const h = harness();

    const error = await h.service
      .install({ ...INPUT, costCenterCode: 'CC-IT', jobTitleName: 'Chuyen vien' }, 'a-long-enough-password')
      .catch((thrown: unknown) => thrown);

    expect(error).toBeInstanceOf(InstallationInputError);
    expect(h.calls).toEqual([]);
  });

  it('finds the organization under the lock and changes nothing when it is already installed', async () => {
    const h = harness({ installed: true });

    const error = await h.service.install(INPUT, 'a-long-enough-password').catch((thrown: unknown) => thrown);

    expect(error).toBeInstanceOf(AlreadyInstalledError);
    expect((error as Error).message).toBe('This installation already has an organization; nothing was changed.');
    expect(h.calls).toEqual([
      'identity.prepareCredential(sa@example.test)',
      'BEGIN',
      'repo.lockInstallation(tx)',
      'org.getOrganization(tx)',
      'ROLLBACK',
    ]);
  });

  it('refuses invalid input with every issue named, before hashing or locking anything', async () => {
    const h = harness();

    const error = await h.service
      .install({ ...INPUT, departmentCode: '', operatorReference: undefined }, 'x')
      .catch((thrown: unknown) => thrown);

    expect(error).toBeInstanceOf(InstallationInputError);
    expect((error as InstallationInputError).issues).toEqual([
      'departmentCode: use uppercase letters and digits in groups joined by "-", 2 to 20 characters (e.g. HQ)',
      'operatorReference: Invalid input: expected string, received undefined',
    ]);
    expect((error as Error).message).toBe(
      'The installation input is not valid:\n - departmentCode: use uppercase letters and digits in groups joined by "-", 2 to 20 characters (e.g. HQ)\n - operatorReference: Invalid input: expected string, received undefined',
    );
    expect(h.calls).toEqual([]);
  });

  it('QĐ-111an, R-4: refuses a reporting currency other than dong, even one the table has, before hashing or locking anything', async () => {
    const h = harness({ currencies: ['USD', 'VND', 'MYR'] });

    for (const currency of ['USD', 'MYR']) {
      const error = await h.service
        .install({ ...INPUT, reportingCurrency: currency }, 'a-long-enough-password')
        .catch((thrown: unknown) => thrown);

      expect(error).toBeInstanceOf(InstallationInputError);
      expect((error as InstallationInputError).issues).toEqual([
        'reportingCurrency: must be VND: every amount is in dong and nothing is converted',
      ]);
    }
    expect(h.calls).toEqual([]);
  });

  it('refuses dong when the currency table does not have it, before hashing or locking anything (DB-02)', async () => {
    const h = harness({ currencies: ['USD'] });

    const error = await h.service.install(INPUT, 'a-long-enough-password').catch((thrown: unknown) => thrown);

    expect(error).toBeInstanceOf(InstallationInputError);
    expect((error as InstallationInputError).issues).toEqual([
      'reportingCurrency: VND is not in the currency table of this installation',
    ]);
    expect(h.calls).toEqual([]);
  });

  it('signs in with the login email when one is given', async () => {
    const h = harness();

    await h.service.install({ ...INPUT, loginEmail: 'login@example.test' }, 'a-long-enough-password');

    expect(h.calls[0]).toBe('identity.prepareCredential(login@example.test)');
  });
});

/** The demo dataset alone leaves the Super Admin in no department (Owner 02/12/2026); an installation without the option does what it always did. */
describe('InstallationApi with the option of the demo dataset: the Super Admin placed in no department', () => {
  const employeeAudit = (audits: { action: string; after: unknown }[]) =>
    audits.find((event) => event.action === 'INSTALLATION.EMPLOYEE_CREATED')?.after as Record<string, unknown>;

  it('still makes the starting department and the same five installation records, and places the Super Admin nowhere', async () => {
    const h = harness();

    await h.service.install(INPUT, 'a-long-enough-password-1', { superAdminUnplaced: true });

    expect(h.placements).toEqual([null]);
    expect(h.audits.map((event) => event.action)).toEqual([
      'INSTALLATION.ORGANIZATION_CREATED',
      'INSTALLATION.DEPARTMENT_CREATED',
      'INSTALLATION.EMPLOYEE_CREATED',
      'INSTALLATION.SUPER_ADMIN_CREATED',
      'ROLE.GRANTED',
    ]);
    expect(h.calls).toContain('org.createDepartment(tx)');
  });

  it('records the employee as unplaced, with no department code', async () => {
    const h = harness();

    await h.service.install(INPUT, 'a-long-enough-password-1', { superAdminUnplaced: true });

    const after = employeeAudit(h.audits);
    expect(after.unplaced).toBe(true);
    expect(after).not.toHaveProperty('departmentCode');
  });

  it.each([[undefined], [{}], [{ superAdminUnplaced: false }]])(
    'places the Super Admin in the starting department without the option (%j)',
    async (options) => {
      const h = harness();

      await h.service.install(INPUT, 'a-long-enough-password-1', options);

      expect(h.placements).toEqual(['dep-1']);
      expect(employeeAudit(h.audits)).toMatchObject({ departmentCode: 'IT' });
      expect(employeeAudit(h.audits)).not.toHaveProperty('unplaced');
    },
  );

  it('refuses the option as a key of the input: the command is not given it', async () => {
    const h = harness();

    await expect(
      h.service.install({ ...INPUT, superAdminUnplaced: true }, 'a-long-enough-password-1'),
    ).rejects.toBeInstanceOf(InstallationInputError);
  });
});
