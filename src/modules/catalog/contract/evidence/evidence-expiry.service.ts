import { Inject, Injectable, Logger } from '@nestjs/common';
import { TransactionRunner } from '../../../../infrastructure/database/transaction-runner';
import { OBJECT_STORAGE, type ObjectStoragePort } from '../../../../infrastructure/object-storage/object-storage.port';
import { isObjectMissing } from '../../../../infrastructure/object-storage/stored-object';
import { describeForOperator } from '../../../../infrastructure/observability/operator-error';
import { AuditApi } from '../../../audit/public/audit.api';
import { catalogAuditEvent } from '../../catalog-audit-event.mapper';
import type { EvidenceOwner } from '../../public/catalog.types';
import { DocumentRepo } from '../document.repo';

/** Deletes stored evidence bytes and marks READY evidence documents EXPIRED for one owner (`QĐ-108g`). */
@Injectable()
export class EvidenceExpiryService {
  private readonly logger = new Logger(EvidenceExpiryService.name);

  constructor(
    private readonly documents: DocumentRepo,
    private readonly audit: AuditApi,
    private readonly runner: TransactionRunner,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStoragePort,
  ) {}

  async expireEvidence(input: { owner: { kind: 'SAAS_ISSUE'; id: string }; now: Date }): Promise<number> {
    if (input.owner.kind !== 'SAAS_ISSUE') {
      throw new Error(`Evidence expiry supports only SAAS_ISSUE owners, received ${String(input.owner.kind)}`);
    }
    const files = await this.documents.listReadyKeysOfEvidenceOwner(input.owner);
    const correlationId = `saas-issue-evidence-retention:${input.now.toISOString()}`;
    let expired = 0;

    for (const file of files) {
      if (await this.expireOne(file, correlationId)) expired += 1;
    }

    return expired;
  }

  private async expireOne(
    file: { id: string; organizationId: string; finalObjectKey: string | null },
    correlationId: string,
  ): Promise<boolean> {
    try {
      await this.deleteStoredObject(file.finalObjectKey);
      return await this.runner.run(async (tx) => {
        const locked = await this.documents.lock(tx, file.id);
        if (!locked || locked.status !== 'READY') return false;
        await this.documents.markExpired(tx, locked.id);
        await this.audit.record(
          tx,
          catalogAuditEvent(
            { systemCorrelationId: correlationId },
            file.organizationId,
            'DOCUMENT.EXPIRED',
            'DocumentAttachment',
            locked.id,
            { status: 'READY' },
            { status: 'EXPIRED', reason: 'SAAS_ISSUE_RETENTION' },
          ),
        );
        return true;
      });
    } catch (error) {
      this.logger.warn(`Failed to expire evidence document ${file.id}: ${describeForOperator(error)}`);
      return false;
    }
  }

  private async deleteStoredObject(key: string | null): Promise<void> {
    if (!key) return;
    try {
      await this.storage.delete(key);
    } catch (error) {
      if (!isObjectMissing(error)) throw error;
    }
  }

  ownersWithFiles(input: {
    kind: EvidenceOwner['kind'];
    attachedBefore: Date;
    afterOwnerId?: string;
    limit: number;
  }): Promise<string[]> {
    return this.documents.findEvidenceOwnersWithFiles(input);
  }
}
