import { Injectable } from '@nestjs/common';
import { EvidenceFileInvalidError } from '../../../core/evidence/evidence.errors';
import { assertEvidenceFileList, requireEvidenceFiles } from '../../../core/evidence/evidence-files.policy';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
import type { AuditEventInput } from '../../audit/public/audit.types';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { DocumentAttachRefusedError } from '../../catalog/public/catalog.errors';

export const DEVICE_EVIDENCE_SPEC = { field: 'evidenceDocumentIds', purpose: 'DEVICE_EVIDENCE', maxFiles: 3 } as const;

@Injectable()
export class DeviceEvidenceTrail {
  constructor(
    private readonly audit: AuditApi,
    private readonly catalog: CatalogApi,
  ) {}

  record(
    tx: DbTx,
    event: AuditEventInput<
      | 'DEVICE.CONDITION_CHANGED'
      | 'DEVICE_RETURN_TASK.COMPLETED'
      | 'DEVICE.RETURNED'
      | 'DEVICE.HOLDER_CHANGED'
      | 'DEVICE.REPLACED'
      | 'DEVICE.RETIRED'
      | 'DEVICE.VOIDED'
    >,
  ): Promise<void> {
    return this.audit.record(tx, event);
  }

  async attach(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    deviceId: string,
    ids: readonly string[] | undefined,
  ): Promise<string[]> {
    const { purpose, maxFiles } = DEVICE_EVIDENCE_SPEC;
    const documentIds = assertEvidenceFileList(ids, maxFiles);
    requireEvidenceFiles(documentIds, DEVICE_EVIDENCE_SPEC);
    try {
      await this.catalog.attachEvidence(tx, actor, {
        owner: { kind: 'MANAGED_DEVICE', id: deviceId },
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
