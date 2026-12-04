import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../../core/business-date';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../../audit/public/audit.api';
import { BudgetVersionNotFoundError } from '../../budget/budget.errors';
import { commitmentAttachedAfter } from '../../budget/budget.policy';
import { budgetAuditEvent } from '../../budget/budget-facts.service';
import { BudgetNotifierService } from '../../budget/budget-notifier.service';
import { CommitmentRepo } from '../../budget/commitment.repo';
import { VersionRepo, type VersionRecord } from '../../budget/version.repo';
import { ThresholdAlertService } from '../../threshold/threshold-alert.service';

/** What the issuing of a version is written with: the code that confirmed it, the day and the instant. */
export interface IssuingContext {
  challengeId: string;
  today: BusinessDate;
  now: Date;
}

/**
 * Writes the issuing of one version under the locks and after the code the service holds (budget-review-v2 R5): the version becomes the
 * current budget of its Cost Center and year (INV-21: it is the only current one), the commitments that waited for a budget are attached
 * to it (`US-06-07`), what they bring to the use of the Cost Center is told against the new base as the version an adjustment makes does
 * (`RV-2`, FIX-RV23 RV2-02), and the head of the department hears of it in the same transaction.
 */
@Injectable()
export class VersionIssuanceWriter {
  constructor(
    private readonly versions: VersionRepo,
    private readonly commitments: CommitmentRepo,
    private readonly notifier: BudgetNotifierService,
    private readonly audit: AuditApi,
    private readonly thresholds: ThresholdAlertService,
  ) {}

  async write(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    version: VersionRecord,
    context: IssuingContext,
  ): Promise<VersionRecord> {
    // One current version at a time (INV-21): `BUDGET.CURRENT_EXISTS` before a version is sent, the unique index after.
    await this.versions.setState(tx, version.id, 'APPROVED');
    await this.attachWaiting(tx, version, context.now);
    await this.audit.record(
      tx,
      budgetAuditEvent(
        actor,
        version.organizationId,
        'BUDGET_VERSION.ISSUED',
        'BUDGET_VERSION',
        version.id,
        {
          costCenterId: version.costCenterId,
          year: version.year,
          totalMinor: version.totalMinor.toString(),
          challengeId: context.challengeId,
        },
        { state: version.state },
      ),
    );
    const record = await this.versions.findById(version.id, tx);
    if (!record) throw new BudgetVersionNotFoundError();
    await this.notifier.versionIssued(tx, record, context.today);

    return record;
  }

  /**
   * The commitments of the Cost Center and year that waited for a budget are attached to the version that was issued. They count in the use of the Cost Center from this moment (the one change of the
   * use an issuing makes), so the threshold they cross is told here, in the same transaction and in the same way as in the approval of an adjustment that makes the first version (R-48).
   */
  private async attachWaiting(tx: DbTx, version: VersionRecord, now: Date): Promise<void> {
    const watch = await this.thresholds.watch(tx, [{ costCenterId: version.costCenterId, year: version.year }]);
    const attached = await this.commitments.attachWaiting(tx, {
      costCenterId: version.costCenterId,
      year: version.year,
      versionId: version.id,
      now,
    });
    for (const commitment of attached) {
      await this.audit.record(tx, {
        organizationId: version.organizationId,
        actorKind: 'SYSTEM',
        action: 'BUDGET_COMMITMENT.ATTACHED',
        resourceType: 'BUDGET_COMMITMENT',
        resourceId: commitment.id,
        before: null,
        after: commitmentAttachedAfter(commitment, {
          versionId: version.id,
          costCenterId: version.costCenterId,
          year: version.year,
        }),
        correlationId: version.id,
      });
    }
    await this.thresholds.settle(tx, watch, now);
  }
}
