import type { CatalogApi } from '../../../catalog/public/catalog.api';
import type { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import type { SaasIssueRepo } from '../saas-issue.repo';
import { SaasIssueEvidenceRetentionService } from './saas-issue-evidence-retention.service';

describe('SaasIssueEvidenceRetentionService (J3)', () => {
  it('expires CLOSED (>= 90 days) and DUPLICATE (>= 90 days) issues in one pass, skipping RESOLVED without closedAt and < 90 days', async () => {
    const evidenceOwnersWithFiles = jest
      .fn()
      .mockResolvedValue(['iss-closed-old', 'iss-closed-new', 'iss-dup-old', 'iss-resolved']);
    const expireEvidence = jest.fn().mockResolvedValue(2);
    const findRetentionCandidates = jest.fn().mockResolvedValue([
      { id: 'iss-closed-old', state: 'CLOSED', closedAt: new Date('2026-09-01T10:00:00Z'), duplicateAt: null },
      { id: 'iss-closed-new', state: 'CLOSED', closedAt: new Date('2026-09-03T10:00:00Z'), duplicateAt: null },
      { id: 'iss-dup-old', state: 'DUPLICATE', closedAt: null, duplicateAt: new Date('2026-09-01T10:00:00Z') },
      { id: 'iss-resolved', state: 'RESOLVED', closedAt: null, duplicateAt: null },
    ]);

    const service = new SaasIssueEvidenceRetentionService(
      { evidenceOwnersWithFiles, expireEvidence } as unknown as CatalogApi,
      {
        getOrganization: jest.fn().mockResolvedValue({ id: 'org-1', timeZone: 'Asia/Ho_Chi_Minh' }),
      } as unknown as OrganizationReadApi,
      { findRetentionCandidates } as unknown as SaasIssueRepo,
    );

    const res = await service.sweep(new Date('2026-12-01T00:00:00Z'));

    expect(evidenceOwnersWithFiles).toHaveBeenCalledTimes(1);
    // 2026-12-01T00:00Z is 2026-12-01 in Asia/Ho_Chi_Minh -> start of (today - 89) = 2026-09-03T00:00+07:00 = 2026-09-02T17:00Z.
    expect(evidenceOwnersWithFiles).toHaveBeenCalledWith({
      kind: 'SAAS_ISSUE',
      attachedBefore: new Date('2026-09-02T17:00:00.000Z'),
      limit: 100,
    });
    expect(expireEvidence).toHaveBeenCalledTimes(2);
    expect(expireEvidence).toHaveBeenCalledWith({
      owner: { kind: 'SAAS_ISSUE', id: 'iss-closed-old' },
      now: new Date('2026-12-01T00:00:00Z'),
    });
    expect(expireEvidence).toHaveBeenCalledWith({
      owner: { kind: 'SAAS_ISSUE', id: 'iss-dup-old' },
      now: new Date('2026-12-01T00:00:00Z'),
    });
    expect(res).toEqual({ deleted: 4 });
  });
});
