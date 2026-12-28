import type { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditApi } from '../../audit/public/audit.api';
import type { CatalogApi } from '../../catalog/public/catalog.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { VendorSourceRepo } from './vendor-source.repo';
import type { VendorSourceResponsibilityService } from './vendor-source-responsibility.service';
import { VendorSourceService, type SourceChange } from './vendor-source.service';
import type { SourceRecord } from './vendor-source.types';

const source: SourceRecord = {
  id: 'source',
  organizationId: 'organization',
  applicationId: 'application',
  name: 'Leaderboard',
  identifierType: 'EMAIL',
  reportShape: 'AGGREGATE',
  template: { columns: { identifier: 'Email', activityAmount: 'Tokens' }, eventClasses: {} },
  timeZone: 'UTC',
  activityDefinition: 'Uses tokens',
  definitionStrictness: 'LOOSE',
  evidenceDirection: 'POSITIVE_ONLY',
  capabilities: { memberList: false, lastActivity: false, eventDetail: false, maxHistoryDays: null },
  retiredAt: null,
  createdByAppUserId: 'actor',
  createdAt: new Date('2026-12-01'),
  updatedAt: new Date('2026-12-01'),
};

const actor: AuthenticatedPrincipal = {
  subject: 'actor',
  appUserId: 'actor',
  sessionId: 'session',
  employeeId: 'employee',
  directRoles: ['IT_ADMIN'],
  roles: ['IT_ADMIN'],
};

function setup() {
  const repo = {
    create: jest.fn().mockResolvedValue(source),
    lock: jest.fn().mockResolvedValue(source),
    hasCompletedImport: jest.fn().mockResolvedValue(true),
    nameTaken: jest.fn().mockResolvedValue(false),
    update: jest.fn().mockResolvedValue(source),
  };
  const catalog = {
    getCollectorApplications: jest
      .fn()
      .mockResolvedValue([{ id: source.applicationId, kind: 'SAAS', isCommunicationService: false, retiredAt: null }]),
  };
  const responsibility = { check: jest.fn().mockResolvedValue({ allowed: true }) };
  const organizationReads = { getOrganization: jest.fn().mockResolvedValue({ id: source.organizationId }) };
  const audit = { record: jest.fn() };
  const tx = {};
  const runner = { run: (action: (tx: object) => Promise<unknown>) => action(tx) };
  const service = new VendorSourceService(
    repo as unknown as VendorSourceRepo,
    catalog as unknown as CatalogApi,
    organizationReads as unknown as OrganizationReadApi,
    audit as unknown as AuditApi,
    runner as unknown as TransactionRunner,
    responsibility as unknown as VendorSourceResponsibilityService,
  );

  return { repo, responsibility, service, tx };
}

describe('VendorSourceService responsibility', () => {
  it('M08/M10 refuses to create a source and reports the responsible employee', async () => {
    const { repo, responsibility, service } = setup();
    responsibility.check.mockResolvedValueOnce({ allowed: false, responsibleEmployeeId: 'vendor-owner' });

    await expect(service.create(actor, source)).rejects.toMatchObject({
      problem: 'NOT_RESPONSIBLE',
      details: { responsibleEmployeeId: 'vendor-owner' },
    });
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('M09/M10 refuses to update a locked source by an unrelated employee', async () => {
    const { repo, responsibility, service, tx } = setup();
    responsibility.check.mockResolvedValueOnce({ allowed: false, responsibleEmployeeId: 'vendor-owner' });

    await expect(service.update(actor, source.id, { name: 'New name' })).rejects.toMatchObject({
      problem: 'NOT_RESPONSIBLE',
      details: { responsibleEmployeeId: 'vendor-owner' },
    });
    expect(responsibility.check).toHaveBeenCalledWith(source.applicationId, actor.employeeId, tx);
    expect(repo.update).not.toHaveBeenCalled();
  });
});

describe('VendorSourceService when an import was confirmed', () => {
  const locks: Array<[string, SourceChange]> = [
    ['identifierType', { identifierType: 'ACCOUNT_ID' }],
    ['template', { template: { columns: { identifier: 'Email', activeDates: 'Days' }, eventClasses: {} } }],
    ['evidenceDirection', { evidenceDirection: 'POSITIVE_AND_NEGATIVE' }],
  ];

  it.each(locks)('does not change %s', async (field, change) => {
    const { repo, service } = setup();
    await expect(service.update(actor, source.id, change)).rejects.toMatchObject({
      problem: 'IN_USE',
      details: { fields: [field] },
    });
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('allows a renamed identifier column that reads the same report shape', async () => {
    const { repo, service } = setup();
    const template = { ...source.template, columns: { ...source.template.columns, identifier: 'Email address' } };

    await service.update(actor, source.id, { template });

    expect(repo.hasCompletedImport).not.toHaveBeenCalled();
    expect(repo.update).toHaveBeenCalledWith(expect.anything(), source.id, expect.objectContaining({ template }));
  });

  it('M12: still lets evidenceDirection change on a non-window source after a confirmed import', async () => {
    const { repo, service } = setup();
    const nonWindowSource: SourceRecord = {
      ...source,
      name: 'Active dates report',
      template: { columns: { identifier: 'Email', activeDates: 'Days' }, eventClasses: {} },
      capabilities: { memberList: true, lastActivity: true, eventDetail: false, maxHistoryDays: null },
      evidenceDirection: 'POSITIVE_ONLY',
    };
    repo.lock.mockResolvedValueOnce(nonWindowSource);
    repo.update.mockResolvedValueOnce({ ...nonWindowSource, evidenceDirection: 'POSITIVE_AND_NEGATIVE' });

    await service.update(actor, nonWindowSource.id, { evidenceDirection: 'POSITIVE_AND_NEGATIVE' });

    expect(repo.update).toHaveBeenCalledWith(
      expect.anything(),
      nonWindowSource.id,
      expect.objectContaining({ evidenceDirection: 'POSITIVE_AND_NEGATIVE' }),
    );
  });
});
