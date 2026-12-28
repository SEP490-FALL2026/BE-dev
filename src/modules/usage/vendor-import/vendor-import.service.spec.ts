import type { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditApi } from '../../audit/public/audit.api';
import type { CatalogApi } from '../../catalog/public/catalog.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { VendorSourceRepo } from '../vendor-source/vendor-source.repo';
import type { VendorSourceResponsibilityService } from '../vendor-source/vendor-source-responsibility.service';
import type { VendorImportPreviewService } from './preview/vendor-import-preview.service';
import type { VendorImportRepo } from './vendor-import.repo';
import { VendorImportService } from './vendor-import.service';

const actor: AuthenticatedPrincipal = {
  subject: 'user',
  appUserId: 'user',
  employeeId: 'caller',
  sessionId: 'session',
  directRoles: ['IT_ADMIN'],
  roles: ['IT_ADMIN'],
};

function setup() {
  const tx = {};
  const repo = {
    lock: jest.fn().mockResolvedValue({ sourceId: 'source', status: 'PREVIEW' }),
    create: jest.fn(),
    markCancelled: jest.fn(),
  };
  const catalog = {
    getCollectorApplications: jest.fn().mockResolvedValue([{ kind: 'SAAS', name: 'App', retiredAt: null }]),
  };
  const sources = { find: jest.fn().mockResolvedValue({ id: 'source', applicationId: 'app' }) };
  const previews = { requireRoster: jest.fn() };
  const responsibility = {
    check: jest.fn().mockResolvedValue({ allowed: false, responsibleEmployeeId: 'app-owner' }),
  };
  const service = new VendorImportService(
    repo as unknown as VendorImportRepo,
    sources as unknown as VendorSourceRepo,
    previews as unknown as VendorImportPreviewService,
    catalog as unknown as CatalogApi,
    { getOrganization: jest.fn().mockResolvedValue({ id: 'org' }) } as unknown as OrganizationReadApi,
    {} as AuditApi,
    { run: (fn: (t: object) => Promise<unknown>) => fn(tx) } as unknown as TransactionRunner,
    responsibility as unknown as VendorSourceResponsibilityService,
  );
  return { tx, repo, previews, responsibility, service };
}

describe('VendorImportService responsibility', () => {
  it('refuses an unrelated IT Admin before reading or storing the report', async () => {
    const { repo, previews, responsibility, service } = setup();
    await expect(service.upload(actor, { sourceId: 'source', bytes: Buffer.alloc(0) })).rejects.toMatchObject({
      name: 'UsageImportNotResponsibleError',
      responsibleEmployeeId: 'app-owner',
    });
    expect(responsibility.check).toHaveBeenCalledWith('app', 'caller', undefined);
    expect(previews.requireRoster).not.toHaveBeenCalled();
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('checks responsibility in the transaction that locks the preview before cancelling', async () => {
    const { tx, repo, responsibility, service } = setup();
    await expect(service.cancel(actor, 'preview')).rejects.toMatchObject({
      name: 'UsageImportNotResponsibleError',
      responsibleEmployeeId: 'app-owner',
    });
    expect(repo.lock).toHaveBeenCalledWith(tx, 'preview');
    expect(responsibility.check).toHaveBeenCalledWith('app', 'caller', tx);
    expect(repo.markCancelled).not.toHaveBeenCalled();
  });
});
