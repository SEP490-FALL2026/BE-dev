import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { AuditApi } from '../../audit/public/audit.api';
import { CollectorAllowlistApplicationNotEligibleError } from '../allowlist/allowlist.errors';
import {
  isSameList,
  judgeApplication,
  type CollectorApplication,
  type ToolMapping,
} from '../allowlist/allowlist.policy';
import { AllowlistRepo } from '../allowlist/allowlist.repo';
import { AllowlistBackdateRepo } from '../allowlist/local-demo/allowlist-backdate.repo';

export interface LocalDemoAllowlistEntry extends ToolMapping {
  application: CollectorApplication;
}

/** Seed-only publication of a new immutable version; application facts are read through HTTP by the caller. */
@Injectable()
export class LocalDemoAllowlistApi {
  constructor(
    private readonly allowlist: AllowlistRepo,
    private readonly backdates: AllowlistBackdateRepo,
    private readonly audit: AuditApi,
    private readonly runner: TransactionRunner,
  ) {}

  async publishAsOf(
    organizationId: string,
    entries: readonly LocalDemoAllowlistEntry[],
    publishedAt: Date,
    byAppUserId: string,
    reason: string,
  ): Promise<'PUBLISHED' | 'PRESENT'> {
    if (!Number.isFinite(publishedAt.getTime()) || publishedAt > new Date())
      throw new RangeError('Publication must not be in the future.');
    for (const entry of entries) {
      if (judgeApplication(entry.application) !== 'OK') throw new CollectorAllowlistApplicationNotEligibleError();
    }
    return this.runner.run(async (tx) => {
      await this.allowlist.lockNumbering(tx, organizationId);
      const current = await this.allowlist.current(organizationId, tx);
      if (current && isSameList(current.entries, entries)) return 'PRESENT';
      if (current && publishedAt <= current.publishedAt)
        throw new RangeError('Publication must follow the previous version.');
      const versionNumber = (current?.versionNumber ?? 0) + 1;
      const version = await this.backdates.insert(tx, {
        organizationId,
        entries,
        publishedAt,
        publishedByAppUserId: byAppUserId,
        reason,
        versionNumber,
      });
      await this.audit.record(tx, {
        organizationId,
        actorKind: 'OPERATOR',
        actorAppUserId: null,
        action: 'DEMO_DATASET.ALLOWLIST_PUBLISHED_AS_OF',
        resourceType: 'CollectorAllowlistVersion',
        resourceId: version.id,
        before: null,
        after: { publishedAt: publishedAt.toISOString(), versionNumber, reason, publishedByAppUserId: byAppUserId },
        correlationId: randomUUID(),
        operatorReference: 'DEMO_DATASET:collector-allowlist',
      });
      return 'PUBLISHED';
    });
  }
}
