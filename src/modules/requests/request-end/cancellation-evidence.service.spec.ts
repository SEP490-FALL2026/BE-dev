import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { CatalogApi } from '../../catalog/public/catalog.api';
import { CancellationEvidenceService } from './cancellation-evidence.service';

const ACTOR: AuthenticatedPrincipal = {
  subject: 'it',
  appUserId: 'it',
  sessionId: 'session',
  employeeId: 'employee',
  roles: ['IT_ADMIN'],
  directRoles: ['IT_ADMIN'],
};

const TX = {} as never;

function setup() {
  const attachEvidence = jest.fn();
  const service = new CancellationEvidenceService({ attachEvidence } as unknown as CatalogApi, {} as never);
  return { service, attachEvidence };
}

describe('files for cancelling a grant', () => {
  it('refuses files for a request or line that has no executing grant', async () => {
    const { service, attachEvidence } = setup();
    await expect(service.attach(TX, ACTOR, 'request', 'PENDING', 'BENEFICIARY_LEFT', ['a'])).rejects.toMatchObject({
      code: 'EVIDENCE_FILE_INVALID',
      problem: 'NOT_APPLICABLE',
    });
    expect(attachEvidence).not.toHaveBeenCalled();
  });

  it('requires a file to cancel an open grant after a transfer', async () => {
    const { service, attachEvidence } = setup();
    await expect(
      service.attach(TX, ACTOR, 'request', 'EXECUTING', 'BENEFICIARY_TRANSFERRED', []),
    ).rejects.toMatchObject({
      code: 'EVIDENCE_FILE_REQUIRED',
      purpose: 'CANCELLATION_EVIDENCE',
    });
    expect(attachEvidence).not.toHaveBeenCalled();
  });

  it('attaches files to the locked request, including for group-line closure', async () => {
    const { service, attachEvidence } = setup();
    await expect(service.attach(TX, ACTOR, 'request', 'EXECUTING', 'BENEFICIARY_LEFT', ['B', 'a'])).resolves.toEqual([
      'a',
      'b',
    ]);
    expect(attachEvidence).toHaveBeenCalledWith(TX, ACTOR, {
      owner: { kind: 'ACCESS_REQUEST', id: 'request' },
      purpose: 'CANCELLATION_EVIDENCE',
      documentIds: ['a', 'b'],
    });
  });
});
