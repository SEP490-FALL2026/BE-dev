import { Injectable } from '@nestjs/common';
import { addDays, businessDateAt } from '../../../../core/business-date';
import { instantAtWallClock } from '../../../../core/working-days';
import { CatalogApi } from '../../../catalog/public/catalog.api';
import { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import { SaasIssueRepo } from '../saas-issue.repo';

const BATCH = 100;
const RETENTION_DAYS = 90;

/**
 * Deletes stored evidence files of ended (`CLOSED` / `DUPLICATE`) SaaS issue reports 90 days after end date (`QĐ-108g`, `D25-44`).
 * Walks one pass of `afterOwnerId` batches so persistent storage outages never spin forever.
 */
@Injectable()
export class SaasIssueEvidenceRetentionService {
  constructor(
    private readonly catalog: CatalogApi,
    private readonly organizationReads: OrganizationReadApi,
    private readonly issues: SaasIssueRepo,
  ) {}

  async sweep(now: Date): Promise<{ deleted: number }> {
    const organization = await this.organizationReads.getOrganization();
    if (!organization) return { deleted: 0 };
    const today = businessDateAt(now, organization.timeZone);
    const attachedBefore = instantAtWallClock(
      { date: addDays(today, -(RETENTION_DAYS - 1)), msOfDay: 0 },
      organization.timeZone,
    );
    let afterOwnerId: string | undefined;
    let deleted = 0;

    for (;;) {
      const ownerIds = await this.catalog.evidenceOwnersWithFiles({
        kind: 'SAAS_ISSUE',
        attachedBefore,
        ...(afterOwnerId ? { afterOwnerId } : {}),
        limit: BATCH,
      });
      if (ownerIds.length === 0) break;

      const candidates = await this.issues.findRetentionCandidates(ownerIds);
      for (const issue of candidates) {
        const endedInstant =
          issue.state === 'CLOSED' ? issue.closedAt : issue.state === 'DUPLICATE' ? issue.duplicateAt : null;
        if (!endedInstant) continue;
        const endedDate = businessDateAt(endedInstant, organization.timeZone);
        if (addDays(endedDate, RETENTION_DAYS) <= today) {
          deleted += await this.catalog.expireEvidence({
            owner: { kind: 'SAAS_ISSUE', id: issue.id },
            now,
          });
        }
      }

      afterOwnerId = ownerIds[ownerIds.length - 1];
      if (ownerIds.length < BATCH) break;
    }

    return { deleted };
  }
}
