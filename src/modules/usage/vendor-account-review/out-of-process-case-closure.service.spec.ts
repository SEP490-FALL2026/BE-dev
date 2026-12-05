import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { OutOfProcessCaseClosureService, type OutOfProcessClosureInput } from './out-of-process-case-closure.service';
import type { OutOfProcessCaseRecord } from './vendor-account-review.types';

const actor: AuthenticatedPrincipal = {
  subject: 'user',
  appUserId: 'user',
  sessionId: 'session',
  employeeId: 'reviewer',
  directRoles: ['IT_ADMIN', 'FINANCE'],
  roles: ['IT_ADMIN', 'FINANCE'],
};
const record = (over: Partial<OutOfProcessCaseRecord> = {}): OutOfProcessCaseRecord => ({
  id: 'case',
  organizationId: 'org',
  discrepancyId: 'linked-difference',
  applicationId: null,
  vendorId: null,
  openedAt: new Date(),
  state: 'OPEN',
  outcome: null,
  note: null,
  closedByEmployeeId: null,
  closedAt: null,
  amountMinor: null,
  costCenterId: null,
  documentIds: [],
  companyAsset: false,
  concludedOn: '2026-12-04',
  renewalCancelled: false,
  ...over,
});
const input = (outcome: OutOfProcessClosureInput['outcome'] = 'REPORT_ONLY'): OutOfProcessClosureInput => ({
  outcome,
  note: ' Reviewed ',
  documentIds: [],
  amount: undefined,
  costCenterId: undefined,
  renewalCancelled: false,
});

function setup(employeeId: string | null = 'other', row: OutOfProcessCaseRecord | null = record()) {
  const tx = {};
  const repo = {
    lockCase: jest.fn().mockResolvedValue(row),
    employeeIdOfDiscrepancy: jest.fn().mockResolvedValue(employeeId),
    closeCase: jest.fn().mockResolvedValue(row),
    recordSpend: jest.fn(),
  };
  const audit = { record: jest.fn() };
  const catalog = { attachOutOfProcessCaseDocuments: jest.fn() };
  const budgets = { recordOutOfProcessSpend: jest.fn() };
  const notifier = { caseReported: jest.fn() };
  const service = new OutOfProcessCaseClosureService(
    repo as never,
    { getOrganization: jest.fn().mockResolvedValue({ id: 'org', timeZone: 'Asia/Ho_Chi_Minh' }) } as never,
    catalog as never,
    {} as never,
    budgets as never,
    audit as never,
    { run: (work: (tx: object) => unknown) => work(tx) } as never,
    notifier as never,
  );
  return { service, repo, audit, catalog, budgets, notifier, tx };
}

describe('out-of-process case self-closure guard', () => {
  it.each(['FALSE_ALARM', 'REPORT_ONLY', 'RECORD_SPENT', 'REVOKED'] as const)(
    'refuses own %s from the locked case discrepancy before writes or audit',
    async (outcome) => {
      const { service, repo, audit, catalog, budgets, notifier, tx } = setup(actor.employeeId);
      await expect(service.close(actor, 'case', input(outcome))).rejects.toMatchObject({
        name: 'VendorAccountReviewRefusedError',
        reason: 'OWN_DISCREPANCY',
      });
      expect(repo.employeeIdOfDiscrepancy).toHaveBeenCalledWith(tx, 'linked-difference');
      expect(repo.lockCase.mock.invocationCallOrder[0]).toBeLessThan(
        repo.employeeIdOfDiscrepancy.mock.invocationCallOrder[0],
      );
      expect(repo.closeCase).not.toHaveBeenCalled();
      expect(repo.recordSpend).not.toHaveBeenCalled();
      expect(catalog.attachOutOfProcessCaseDocuments).not.toHaveBeenCalled();
      expect(budgets.recordOutOfProcessSpend).not.toHaveBeenCalled();
      expect(audit.record).not.toHaveBeenCalled();
      expect(notifier.caseReported).not.toHaveBeenCalled();
    },
  );

  it.each(['other', null])('allows a case about %s', async (employeeId) => {
    const { service, repo, audit, notifier } = setup(employeeId);
    await service.close(actor, 'case', input());
    expect(repo.closeCase).toHaveBeenCalledWith(
      expect.anything(),
      'case',
      expect.objectContaining({ note: 'Reviewed' }),
    );
    expect(audit.record).toHaveBeenCalledTimes(1);
    expect(notifier.caseReported).toHaveBeenCalledTimes(1);
  });

  it.each([
    [null, 'CASE_NOT_FOUND'],
    [record({ organizationId: 'elsewhere' }), 'CASE_NOT_FOUND'],
    [record({ state: 'CLOSED' }), 'CASE_ALREADY_CLOSED'],
  ] as const)('preserves case-state refusal %s / %s', async (row, reason) => {
    const { service, repo, audit } = setup(actor.employeeId, row);
    await expect(service.close(actor, 'case', input())).rejects.toMatchObject({ reason });
    expect(repo.employeeIdOfDiscrepancy).not.toHaveBeenCalled();
    expect(repo.closeCase).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });

  it.each([
    ['RECORD_SPENT', ['IT_ADMIN'], 'FINANCE_ONLY'],
    ['REVOKED', ['FINANCE'], 'IT_ADMIN_ONLY'],
  ] as const)('preserves outcome role refusal %s', async (outcome, roles, reason) => {
    const { service, repo } = setup();
    await expect(service.close({ ...actor, roles }, 'case', input(outcome))).rejects.toMatchObject({ reason });
    expect(repo.lockCase).not.toHaveBeenCalled();
  });
});
