import { Injectable } from '@nestjs/common';
import { EvidenceFileInvalidError } from '../../../../core/evidence/evidence.errors';
import { assertEvidenceFileList, requireEvidenceFiles } from '../../../../core/evidence/evidence-files.policy';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../../audit/public/audit.api';
import type { AuditEventInput } from '../../../audit/public/audit.types';
import { CatalogApi } from '../../../catalog/public/catalog.api';
import { DocumentAttachRefusedError } from '../../../catalog/public/catalog.errors';

export const SAAS_ISSUE_EVIDENCE_SPEC = {
  field: 'evidenceDocumentIds',
  purpose: 'SAAS_ISSUE_EVIDENCE',
  maxFiles: 3,
} as const;

@Injectable()
export class SaasIssueEvidenceTrail {
  constructor(
    private readonly audit: AuditApi,
    private readonly catalog: CatalogApi,
  ) {}

  record(
    tx: DbTx,
    event: AuditEventInput<'SAAS_ISSUE.TRANSITIONED' | 'SAAS_ISSUE.RESOLVED' | 'SAAS_ISSUE.DUPLICATED'>,
  ): Promise<void> {
    return this.audit.record(tx, event);
  }

  async attach(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    issueId: string,
    ids: readonly string[] | undefined,
  ): Promise<string[]> {
    const { purpose, maxFiles } = SAAS_ISSUE_EVIDENCE_SPEC;
    const documentIds = assertEvidenceFileList(ids, maxFiles);
    requireEvidenceFiles(documentIds, SAAS_ISSUE_EVIDENCE_SPEC);
    try {
      await this.catalog.attachEvidence(tx, actor, {
        owner: { kind: 'SAAS_ISSUE', id: issueId },
        purpose,
        documentIds,
      });
    } catch (error) {
      if (error instanceof DocumentAttachRefusedError) throw new EvidenceFileInvalidError(error.problem);
      throw error;
    }
    return documentIds;
  }
}
