import { Injectable } from '@nestjs/common';
import { EvidenceFileInvalidError, EvidenceFileRequiredError } from '../../../core/evidence/evidence.errors';
import { assertEvidenceFileList, requireEvidenceFiles } from '../../../core/evidence/evidence-files.policy';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { DocumentAttachRefusedError } from '../../catalog/public/catalog.errors';
import { LicensingApi } from '../../licensing/public/licensing.api';

export const CANCELLATION_EVIDENCE_SPEC = {
  field: 'evidenceDocumentIds',
  purpose: 'CANCELLATION_EVIDENCE',
  maxFiles: 3,
} as const;

export const needsEvidenceAtOnce = (
  cause: 'BENEFICIARY_LEFT' | 'BENEFICIARY_TRANSFERRED',
  hasCancelableGrant: boolean,
  fileCount: number,
): boolean => cause === 'BENEFICIARY_TRANSFERRED' && hasCancelableGrant && fileCount === 0;

@Injectable()
export class CancellationEvidenceService {
  constructor(
    private readonly catalog: CatalogApi,
    private readonly licensing: LicensingApi,
  ) {}

  lockGrantOfRequest(tx: DbTx, requestId: string, employeeId?: string): Promise<boolean> {
    return this.licensing.lockGrantOfRequest(tx, requestId, employeeId);
  }

  async cancelGrantOfRequest(
    ...args: Parameters<LicensingApi['cancelGrantOfRequest']>
  ): Promise<Exclude<Awaited<ReturnType<LicensingApi['cancelGrantOfRequest']>>, { status: 'EVIDENCE_REQUIRED' }>> {
    const result = await this.licensing.cancelGrantOfRequest(...args);
    if (result.status === 'EVIDENCE_REQUIRED') {
      const { field, purpose, maxFiles } = CANCELLATION_EVIDENCE_SPEC;
      throw new EvidenceFileRequiredError(field, purpose, maxFiles);
    }
    return result;
  }

  async attach(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    requestId: string,
    hasCancelableGrant: boolean,
    cause: 'BENEFICIARY_LEFT' | 'BENEFICIARY_TRANSFERRED',
    ids: readonly string[] | undefined,
  ): Promise<string[]> {
    if (!hasCancelableGrant && ids?.length) throw new EvidenceFileInvalidError('NOT_APPLICABLE');
    const documentIds = assertEvidenceFileList(ids, CANCELLATION_EVIDENCE_SPEC.maxFiles);
    if (needsEvidenceAtOnce(cause, hasCancelableGrant, documentIds.length)) {
      requireEvidenceFiles(documentIds, CANCELLATION_EVIDENCE_SPEC);
    }
    if (!documentIds.length) return documentIds;

    try {
      await this.catalog.attachEvidence(tx, actor, {
        owner: { kind: 'ACCESS_REQUEST', id: requestId },
        purpose: CANCELLATION_EVIDENCE_SPEC.purpose,
        documentIds,
      });
    } catch (error) {
      if (error instanceof DocumentAttachRefusedError) throw new EvidenceFileInvalidError(error.problem);
      throw error;
    }
    return documentIds;
  }
}
