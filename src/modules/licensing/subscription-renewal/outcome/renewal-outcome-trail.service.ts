import { Injectable } from '@nestjs/common';
import { EvidenceFileInvalidError } from '../../../../core/evidence/evidence.errors';
import { assertEvidenceFileList, requireEvidenceFiles } from '../../../../core/evidence/evidence-files.policy';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../../audit/public/audit.api';
import type { AuditValue } from '../../../audit/public/audit.types';
import { CatalogApi } from '../../../catalog/public/catalog.api';
import { DocumentAttachRefusedError } from '../../../catalog/public/catalog.errors';
import { licensingAuditEvent } from '../../licensing-audit-event.mapper';
import type { SystemActor } from '../../public/licensing.types';
import type { RenewalRecord } from '../subscription-renewal.types';
import { RENEWAL_EVIDENCE_SPEC } from './renewal-outcome.policy';

@Injectable()
export class RenewalOutcomeTrail {
  constructor(
    private readonly audit: AuditApi,
    private readonly catalog: CatalogApi,
  ) {}

  async attachEvidence(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    renewalId: string,
    ids: readonly string[] | undefined,
    required: boolean,
  ): Promise<string[]> {
    const { maxFiles, purpose } = RENEWAL_EVIDENCE_SPEC;
    const documentIds = assertEvidenceFileList(ids, maxFiles);
    if (required) requireEvidenceFiles(documentIds, RENEWAL_EVIDENCE_SPEC);
    if (!documentIds.length) return documentIds;
    try {
      await this.catalog.attachEvidence(tx, actor, {
        owner: { kind: 'SUBSCRIPTION_RENEWAL', id: renewalId },
        purpose,
        documentIds,
      });
    } catch (error) {
      if (error instanceof DocumentAttachRefusedError) throw new EvidenceFileInvalidError(error.problem);
      throw error;
    }
    return documentIds;
  }

  async record(
    tx: DbTx,
    actor: AuthenticatedPrincipal | SystemActor,
    before: RenewalRecord,
    recorded: RenewalRecord,
    carriedSeats: number,
    extra: { [key: string]: AuditValue } | undefined,
    evidenceDocumentIds: string[],
  ): Promise<void> {
    const outcome = recorded.outcome;
    await this.audit.record(
      tx,
      licensingAuditEvent(
        actor,
        recorded.organizationId,
        'SUBSCRIPTION_RENEWAL.OUTCOME_RECORDED',
        'SubscriptionRenewal',
        recorded.id,
        null,
        {
          subscriptionId: recorded.subscriptionId,
          outcome: outcome?.kind ?? null,
          decidedChoice: before.decision?.choice ?? null,
          nextSubscriptionId: outcome?.nextSubscriptionId ?? null,
          carriedSeats,
          vendorFollowUpOpen: Boolean(outcome?.vendorFollowUpOpen),
          realisedSavingsMinor: outcome?.realisedSavings?.amountMinor.toString() ?? null,
          wasFlaggedLate: before.lateFlaggedAt !== null,
          budgetCommitment: null,
          ...extra,
          ...(evidenceDocumentIds.length ? { evidenceDocumentIds } : {}),
        },
      ),
    );
  }
}
