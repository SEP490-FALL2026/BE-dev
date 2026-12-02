import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { EvidenceReadAccess } from '../../public/catalog.extension-points';
import { EvidenceFileQueryService } from './contract-evidence-query.service';

const owner = { kind: 'MANAGED_DEVICE', id: 'd' } as const;
const actor = (roles: string[]): AuthenticatedPrincipal => ({
  subject: 'account',
  appUserId: 'account',
  employeeId: 'employee',
  sessionId: 'session',
  directRoles: roles,
  roles,
});
const page = { page: 1, pageSize: 20 };

function setup() {
  const access = new EvidenceReadAccess();
  const files = {
    page: jest.fn().mockResolvedValue({ items: [], pagination: { ...page, totalItems: 0, totalPages: 0 } }),
    issueLink: jest.fn().mockResolvedValue(null),
  };
  return { access, files, query: new EvidenceFileQueryService(files as never, access) };
}
describe('evidence file read access', () => {
  it('hides owners without a matching contribution', async () => {
    const { query, files } = setup();
    await expect(query.list(actor(['IT_ADMIN']), owner, page)).rejects.toMatchObject({
      code: 'EVIDENCE_FILE.NOT_FOUND',
    });
    expect(files.page).not.toHaveBeenCalled();
  });
  it('hides an owner outside the current IT assignment and never signs a file', async () => {
    const { access, files, query } = setup();
    access.add('device', { kind: owner.kind, canRead: () => Promise.resolve(false) });
    await expect(query.link(actor(['IT_ADMIN']), owner, 'f')).rejects.toMatchObject({
      code: 'EVIDENCE_FILE.NOT_FOUND',
    });
    expect(files.issueLink).not.toHaveBeenCalled();
  });
  it('lets a Super Admin read an existing owner and hides a missing owner', async () => {
    const { access, query } = setup();
    access.add('device', {
      kind: owner.kind,
      canRead: (who, id) => Promise.resolve(id === owner.id && who.roles.includes('SUPER_ADMIN')),
    });
    await expect(query.list(actor(['SUPER_ADMIN']), owner, page)).resolves.toMatchObject({ items: [] });
    await expect(query.list(actor(['SUPER_ADMIN']), { ...owner, id: 'missing' }, page)).rejects.toMatchObject({
      code: 'EVIDENCE_FILE.NOT_FOUND',
    });
  });
});
