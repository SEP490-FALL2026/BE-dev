import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { DepartmentSoftwareNotInCatalogError, ToolsDepartmentOutOfScopeError } from '../public/licensing.errors';
import { DepartmentSoftwareChangesService } from './department-software-changes.service';
import { toDepartmentSoftwareApiException } from './department-software.http-errors';
import type { SoftwareEntry } from './department-software.types';

const TX = {} as DbTx;
const ORGANIZATION = 'org-1';
const DEPARTMENT = 'dep-1';
const APPLICATION = 'app-1';
const PLAN = 'plan-1';
const IT_ADMIN = {
  subject: 'u1',
  appUserId: 'user-1',
  sessionId: 's1',
  employeeId: 'e1',
  directRoles: ['IT_ADMIN'],
  roles: ['IT_ADMIN'],
} satisfies AuthenticatedPrincipal;

const entry = (id: string, planId: string | null = PLAN): SoftwareEntry => ({
  id,
  organizationId: ORGANIZATION,
  departmentId: DEPARTMENT,
  applicationId: APPLICATION,
  planId,
  note: null,
  addedAt: new Date('2026-11-13T00:00:00Z'),
});

function build() {
  const repo = { insertEntries: jest.fn(), findEntryByPlace: jest.fn() };
  const view = { assertInCatalog: jest.fn().mockResolvedValue(undefined) };
  const organizationReads = {
    getOrganization: jest.fn().mockResolvedValue({ id: ORGANIZATION }),
    lockDepartmentShared: jest.fn().mockResolvedValue({ id: DEPARTMENT }),
  };
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  const service = new DepartmentSoftwareChangesService(
    {} as never,
    repo as never,
    {} as never,
    view as never,
    organizationReads as never,
    audit as never,
  );

  return { service, repo, view, organizationReads, audit };
}

const item = { applicationId: APPLICATION, planId: PLAN };

describe('DepartmentSoftwareChangesService.ensureEntry', () => {
  it('writes the place in the transaction of the caller, audits it once and says it was added', async () => {
    const { service, repo, audit } = build();
    repo.insertEntries.mockResolvedValue([entry('entry-1')]);

    const result = await service.ensureEntry(TX, IT_ADMIN, ORGANIZATION, DEPARTMENT, item, null);

    expect(result).toEqual({ entry: entry('entry-1'), created: true });
    expect(repo.insertEntries).toHaveBeenCalledWith(TX, {
      organizationId: ORGANIZATION,
      departmentId: DEPARTMENT,
      addedByAppUserId: 'user-1',
      items: [{ applicationId: APPLICATION, planId: PLAN, note: null }],
    });
    expect(audit.record).toHaveBeenCalledTimes(1);
    expect(audit.record).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({
        action: 'DEPARTMENT_SOFTWARE.ENTRY_ADDED',
        resourceType: 'DepartmentSoftwareEntry',
        resourceId: 'entry-1',
      }),
    );
  });

  it('keeps the note the IT Admin gave', async () => {
    const { service, repo } = build();
    repo.insertEntries.mockResolvedValue([entry('entry-1')]);

    await service.ensureEntry(TX, IT_ADMIN, ORGANIZATION, DEPARTMENT, item, 'linked from a request');

    expect(repo.insertEntries).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({ items: [{ applicationId: APPLICATION, planId: PLAN, note: 'linked from a request' }] }),
    );
  });

  it('answers the entry that is there when the place is listed already, and writes and audits nothing more', async () => {
    const { service, repo, audit } = build();
    repo.insertEntries.mockResolvedValue([]);
    repo.findEntryByPlace.mockResolvedValue(entry('entry-9'));

    const result = await service.ensureEntry(TX, IT_ADMIN, ORGANIZATION, DEPARTMENT, item, null);

    expect(result).toEqual({ entry: entry('entry-9'), created: false });
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('writes the place when the entry it found beside it was taken out meanwhile, once more and no more', async () => {
    const { service, repo } = build();
    repo.insertEntries.mockResolvedValueOnce([]).mockResolvedValueOnce([entry('entry-2')]);
    repo.findEntryByPlace.mockResolvedValueOnce(null);

    const result = await service.ensureEntry(TX, IT_ADMIN, ORGANIZATION, DEPARTMENT, item, null);

    expect(result).toEqual({ entry: entry('entry-2'), created: true });
    expect(repo.insertEntries).toHaveBeenCalledTimes(2);
  });

  it('gives up with an error, not a silent answer, when the place can be neither written nor found twice', async () => {
    const { service, repo } = build();
    repo.insertEntries.mockResolvedValue([]);
    repo.findEntryByPlace.mockResolvedValue(null);

    await expect(service.ensureEntry(TX, IT_ADMIN, ORGANIZATION, DEPARTMENT, item, null)).rejects.toThrow(
      'neither written nor found',
    );
  });
});

describe('DepartmentSoftwareChangesService.change: the catalog is read in the transaction that writes (DS-R3)', () => {
  function buildChange() {
    let inside = false;
    const inTransaction: boolean[] = [];
    const runner = {
      run: jest.fn(async <T>(work: (tx: DbTx) => Promise<T>): Promise<T> => {
        inside = true;
        try {
          return await work(TX);
        } finally {
          inside = false;
        }
      }),
    };
    const repo = {
      insertEntries: jest.fn().mockResolvedValue([entry('entry-1')]),
      findEntries: jest.fn().mockResolvedValue([]),
      deleteEntries: jest.fn().mockResolvedValue(0),
    };
    const access = { assertMayChange: jest.fn().mockResolvedValue({ bySubstitute: false }) };
    const view = {
      assertInCatalog: jest.fn((): Promise<void> => {
        inTransaction.push(inside);

        return Promise.resolve();
      }),
      entries: jest.fn().mockResolvedValue([]),
    };
    const organizationReads = {
      getOrganization: jest.fn().mockResolvedValue({ id: ORGANIZATION }),
      lockDepartmentShared: jest.fn().mockResolvedValue({ id: DEPARTMENT }),
    };
    const audit = { record: jest.fn().mockResolvedValue(undefined) };
    const service = new DepartmentSoftwareChangesService(
      runner as never,
      repo as never,
      access as never,
      view as never,
      organizationReads as never,
      audit as never,
    );

    return { service, repo, view, inTransaction, organizationReads, access, audit };
  }
  const add = [{ applicationId: APPLICATION, planId: PLAN, note: null }];

  it('judges acting scope and places to add inside the transaction, with the transaction, after the department is held', async () => {
    const { service, view, inTransaction, organizationReads, access } = buildChange();

    await service.change(IT_ADMIN, DEPARTMENT, { add, remove: [] });

    expect(access.assertMayChange).toHaveBeenCalledWith(IT_ADMIN, DEPARTMENT, TX);
    expect(view.assertInCatalog).toHaveBeenCalledWith(add, TX);
    expect(inTransaction).toEqual([true]);
    expect(organizationReads.lockDepartmentShared.mock.invocationCallOrder[0]).toBeLessThan(
      access.assertMayChange.mock.invocationCallOrder[0],
    );
    expect(access.assertMayChange.mock.invocationCallOrder[0]).toBeLessThan(
      view.assertInCatalog.mock.invocationCallOrder[0],
    );
  });

  it('writes nothing when a place is not in the catalog', async () => {
    const { service, view, repo } = buildChange();
    view.assertInCatalog.mockRejectedValue(
      new DepartmentSoftwareNotInCatalogError([{ applicationId: APPLICATION, planId: PLAN }]),
    );

    await expect(service.change(IT_ADMIN, DEPARTMENT, { add, remove: [] })).rejects.toBeInstanceOf(
      DepartmentSoftwareNotInCatalogError,
    );

    expect(repo.insertEntries).not.toHaveBeenCalled();
    expect(repo.deleteEntries).not.toHaveBeenCalled();
  });

  it('refuses a non-acting IT Admin with 403 DEPARTMENT.OUT_OF_SCOPE and writes and audits nothing', async () => {
    const { service, access, repo, view, audit } = buildChange();
    access.assertMayChange.mockRejectedValue(new ToolsDepartmentOutOfScopeError());

    const caught = await service.change(IT_ADMIN, DEPARTMENT, { add, remove: [] }).catch((error: unknown) => error);

    expect(caught).toBeInstanceOf(ToolsDepartmentOutOfScopeError);
    const apiEx = toDepartmentSoftwareApiException(caught) as ApiException;
    expect(apiEx.getStatus()).toBe(403);
    expect(apiEx.getResponse()).toMatchObject({ code: 'DEPARTMENT.OUT_OF_SCOPE' });
    expect(view.assertInCatalog).not.toHaveBeenCalled();
    expect(repo.insertEntries).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('records bySubstitute: true in ENTRY_ADDED and ENTRY_REMOVED audit after when an appointed substitute acts', async () => {
    const { service, access, repo, audit } = buildChange();
    access.assertMayChange.mockResolvedValue({ bySubstitute: true });
    repo.findEntries.mockResolvedValue([entry('entry-old')]);
    repo.deleteEntries.mockResolvedValue(1);

    await service.change(IT_ADMIN, DEPARTMENT, { add, remove: ['entry-old'] });

    expect(audit.record).toHaveBeenNthCalledWith(
      1,
      TX,
      expect.objectContaining({
        action: 'DEPARTMENT_SOFTWARE.ENTRY_REMOVED',
        resourceId: 'entry-old',
        after: { bySubstitute: true },
      }),
    );
    expect(audit.record).toHaveBeenNthCalledWith(
      2,
      TX,
      expect.objectContaining({
        action: 'DEPARTMENT_SOFTWARE.ENTRY_ADDED',
        resourceId: 'entry-1',
        after: { departmentId: DEPARTMENT, applicationId: APPLICATION, planId: PLAN, bySubstitute: true },
      }),
    );
  });

  it('omits bySubstitute from audit after when the in-charge IT Admin acts', async () => {
    const { service, repo, audit } = buildChange();
    repo.findEntries.mockResolvedValue([entry('entry-old')]);
    repo.deleteEntries.mockResolvedValue(1);

    await service.change(IT_ADMIN, DEPARTMENT, { add, remove: ['entry-old'] });

    expect(audit.record).toHaveBeenNthCalledWith(
      1,
      TX,
      expect.objectContaining({
        action: 'DEPARTMENT_SOFTWARE.ENTRY_REMOVED',
        after: null,
      }),
    );
    const calls = audit.record.mock.calls as [unknown, { after: Record<string, unknown> }][];
    const addedAudit = calls[1][1];
    expect(addedAudit.after).toEqual({ departmentId: DEPARTMENT, applicationId: APPLICATION, planId: PLAN });
    expect(addedAudit.after).not.toHaveProperty('bySubstitute');
  });

  it('records bySubstitute: true on ensureEntry when requested', async () => {
    const { service, repo, audit } = build();
    repo.insertEntries.mockResolvedValue([entry('entry-sub')]);

    await service.ensureEntry(
      TX,
      IT_ADMIN,
      ORGANIZATION,
      DEPARTMENT,
      { applicationId: APPLICATION, planId: PLAN },
      null,
      {
        bySubstitute: true,
      },
    );

    expect(audit.record).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({
        action: 'DEPARTMENT_SOFTWARE.ENTRY_ADDED',
        resourceId: 'entry-sub',
        after: { departmentId: DEPARTMENT, applicationId: APPLICATION, planId: PLAN, bySubstitute: true },
      }),
    );
  });
});
