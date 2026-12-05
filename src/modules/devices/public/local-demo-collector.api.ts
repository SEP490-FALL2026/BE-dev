import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { AuditApi } from '../../audit/public/audit.api';
import { collectionStateOf } from '../devices-collection-state.policy';
import { CollectorBackdateRepo } from '../registry/local-demo/collector-backdate.repo';

/** Local seed projection corrections; the holder's append-only acknowledgement remains unchanged. */
@Injectable()
export class LocalDemoCollectorApi {
  constructor(
    private readonly repo: CollectorBackdateRepo,
    private readonly audit: AuditApi,
    private readonly runner: TransactionRunner,
  ) {}

  async backdateCollectionStart(registrationId: string, from: Date): Promise<boolean> {
    if (!Number.isFinite(from.getTime())) throw new RangeError('Collection start must be a valid instant.');
    return this.runner.run(async (tx) => {
      const current = await this.repo.lockRegistration(tx, registrationId);
      if (
        !current ||
        collectionStateOf({ retiredAt: current.retiredAt, registration: current.endedAt ? null : current }) !== 'ACTIVE'
      )
        return false;
      if (!current.acknowledgedFrom || current.acknowledgedFrom <= from) return false;
      await this.repo.setCollectionStart(tx, registrationId, from);
      await this.audit.record(tx, {
        organizationId: current.organizationId,
        actorKind: 'OPERATOR',
        actorAppUserId: null,
        action: 'DEMO_DATASET.COLLECTION_BACKDATED',
        resourceType: 'DeviceRegistration',
        resourceId: registrationId,
        before: { acknowledgedFrom: current.acknowledgedFrom.toISOString() },
        after: { acknowledgedFrom: from.toISOString() },
        correlationId: randomUUID(),
        operatorReference: 'DEMO_DATASET:collector',
      });
      return true;
    });
  }

  async setLastAccepted(credentialId: string, at: Date): Promise<boolean> {
    if (!Number.isFinite(at.getTime()) || at > new Date())
      throw new RangeError('Last acceptance must not be in the future.');
    return this.runner.run(async (tx) => {
      const current = await this.repo.lockCredential(tx, credentialId);
      if (!current || current.lastAcceptedAt?.getTime() === at.getTime()) return false;
      await this.repo.setLastAccepted(tx, credentialId, at);
      await this.audit.record(tx, {
        organizationId: current.organizationId,
        actorKind: 'OPERATOR',
        actorAppUserId: null,
        action: 'DEMO_DATASET.LAST_ACCEPTED_SET',
        resourceType: 'DeviceCredential',
        resourceId: credentialId,
        before: { lastAcceptedAt: current.lastAcceptedAt?.toISOString() ?? null },
        after: { lastAcceptedAt: at.toISOString() },
        correlationId: randomUUID(),
        operatorReference: 'DEMO_DATASET:collector',
      });
      return true;
    });
  }
}
