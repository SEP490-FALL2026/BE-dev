import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { VendorAccountDecisionService } from './vendor-account-decision.service';
import type { DiscrepancyRecord } from './vendor-account-review.types';

const actor: AuthenticatedPrincipal = {
  subject: 'user',
  appUserId: 'user',
  sessionId: 'session',
  employeeId: 'it-admin',
  directRoles: ['IT_ADMIN'],
  roles: ['IT_ADMIN'],
};
const discrepancy = (over: Partial<DiscrepancyRecord> = {}): DiscrepancyRecord => ({
  id: 'difference',
  organizationId: 'org',
  source: 'NO_ASSIGNMENT',
  applicationId: null,
  vendorId: null,
  employeeId: 'other',
  identity: null,
  evidenceOn: '2026-12-04',
  firstSeenAt: new Date(),
  lastSeenAt: new Date(),
  state: 'OPEN',
  decision: null,
  decisionNote: null,
  decidedByEmployeeId: null,
  decidedAt: null,
  outOfProcessCaseId: null,
  reopenedFromId: null,
  internalValue: 'No seat',
  vendorValue: 'Member on 2026-12-04',
  ...over,
});

function setup(row: DiscrepancyRecord | null, responsibleItAdminId: string | null = null) {
  const tx = {};
  const repo = {
    lockDiscrepancy: jest.fn().mockResolvedValue(row),
    decide: jest.fn().mockResolvedValue(row),
    accountIdentifierOf: jest.fn().mockResolvedValue(null),
    openOrJoinCase: jest.fn().mockResolvedValue({ record: { id: 'case' }, joined: false }),
  };
  const audit = { record: jest.fn() };
  const catalog = {
    getApplicationResponsibleItAdminId: jest.fn().mockResolvedValue(responsibleItAdminId),
  };
  const service = new VendorAccountDecisionService(
    repo as never,
    { getOrganization: jest.fn().mockResolvedValue({ id: 'org', timeZone: 'Asia/Ho_Chi_Minh' }) } as never,
    audit as never,
    { run: (work: (tx: object) => unknown) => work(tx) } as never,
    catalog as never,
  );
  return { service, repo, audit, tx, catalog };
}

describe('vendor account decision self-review guard', () => {
  it.each(['FALSE_ALARM', 'OUT_OF_PROCESS'] as const)('refuses own %s before writes or audit', async (decision) => {
    const { service, repo, audit, tx } = setup(discrepancy({ employeeId: actor.employeeId }));
    await expect(service.decide(actor, 'difference', { decision, note: 'Reviewed' })).rejects.toMatchObject({
      name: 'VendorAccountReviewRefusedError',
      reason: 'OWN_DISCREPANCY',
    });
    expect(repo.lockDiscrepancy).toHaveBeenCalledWith(tx, 'difference');
    expect(repo.accountIdentifierOf).not.toHaveBeenCalled();
    expect(repo.openOrJoinCase).not.toHaveBeenCalled();
    expect(repo.decide).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });

  it.each(['other', null])('allows a discrepancy about %s', async (employeeId) => {
    const { service, repo, audit } = setup(discrepancy({ employeeId }));
    await service.decide(actor, 'difference', { decision: 'FALSE_ALARM', note: ' Reviewed ' });
    expect(repo.decide).toHaveBeenCalledWith(
      expect.anything(),
      'difference',
      expect.objectContaining({ note: 'Reviewed' }),
    );
    expect(audit.record).toHaveBeenCalledTimes(1);
  });

  it.each([
    [null, 'FALSE_ALARM', 'NOT_FOUND'],
    [discrepancy({ organizationId: 'elsewhere' }), 'FALSE_ALARM', 'NOT_FOUND'],
    [discrepancy({ state: 'DECIDED' }), 'FALSE_ALARM', 'ALREADY_DECIDED'],
    [discrepancy({ source: 'INVOICE_DIFFERENCE' }), 'OUT_OF_PROCESS', 'DECISION_NOT_ALLOWED'],
  ] as const)('preserves the existing refusal %s / %s / %s', async (row, decision, reason) => {
    const { service, repo, audit } = setup(row);
    await expect(service.decide(actor, 'difference', { decision, note: 'Reviewed' })).rejects.toMatchObject({ reason });
    expect(repo.decide).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });
});

describe('VendorAccountDecisionService — Task 5f (#86): only application responsible IT Admin may decide', () => {
  it('VD-31: IT Admin not in charge of the application gets NOT_IN_CHARGE before OWN_DISCREPANCY and without writes', async () => {
    const { service, repo, audit } = setup(
      discrepancy({ applicationId: 'app-chatgpt', employeeId: actor.employeeId }),
      'ita-1',
    );

    await expect(
      service.decide(actor, 'difference', { decision: 'FALSE_ALARM', note: 'Reviewed' }),
    ).rejects.toMatchObject({ reason: 'NOT_IN_CHARGE' });
    expect(repo.decide).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('VD-32: responsible IT Admin decides normally on others and still gets OWN_DISCREPANCY on self', async () => {
    const ok = setup(discrepancy({ applicationId: 'app-chatgpt', employeeId: 'other' }), actor.employeeId);
    await ok.service.decide(actor, 'difference', { decision: 'FALSE_ALARM', note: 'Reviewed' });
    expect(ok.repo.decide).toHaveBeenCalledTimes(1);

    const self = setup(discrepancy({ applicationId: 'app-chatgpt', employeeId: actor.employeeId }), actor.employeeId);
    await expect(
      self.service.decide(actor, 'difference', { decision: 'FALSE_ALARM', note: 'Reviewed' }),
    ).rejects.toMatchObject({ reason: 'OWN_DISCREPANCY' });
  });

  it('VD-33: discrepancy with null applicationId or application without responsible IT Admin can be decided by any IT Admin', async () => {
    const noApp = setup(discrepancy({ applicationId: null, employeeId: 'other' }), 'ita-1');
    await noApp.service.decide(actor, 'difference', { decision: 'FALSE_ALARM', note: 'Reviewed' });
    expect(noApp.repo.decide).toHaveBeenCalledTimes(1);
    expect(noApp.catalog.getApplicationResponsibleItAdminId).not.toHaveBeenCalled();

    const noOwner = setup(discrepancy({ applicationId: 'app-unowned', employeeId: 'other' }), null);
    await noOwner.service.decide(actor, 'difference', { decision: 'FALSE_ALARM', note: 'Reviewed' });
    expect(noOwner.repo.decide).toHaveBeenCalledTimes(1);
  });
});
