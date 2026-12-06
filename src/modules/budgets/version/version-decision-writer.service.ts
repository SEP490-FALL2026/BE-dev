import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
import type { DecisionBodyDto } from '../budget/budget.dto';
import { BudgetVersionNotFoundError } from '../budget/budget.errors';
import { decisionOutcomeOf, versionDecidedDetail } from '../budget/budget.policy';
import { BudgetNotifierService } from '../budget/budget-notifier.service';
import { budgetAuditEvent } from '../budget/budget-facts.service';
import { DecisionRepo } from '../budget/decision.repo';
import { VersionRepo, type VersionRecord } from '../budget/version.repo';
import type { JudgedDecision } from './version-decision-judge.service';

/**
 * Writes the decision of the spending approver on a version once it was judged (`US-06-11`): the version waits for Finance to issue it
 * (budget-review-v2 R5: `VersionIssuanceService` makes it the current budget and attaches the commitments that waited for one) or is
 * sent back; the decision is a record that is never changed; the people concerned hear of it in the same transaction.
 */
@Injectable()
export class VersionDecisionWriter {
  constructor(
    private readonly versions: VersionRepo,
    private readonly decisions: DecisionRepo,
    private readonly notifier: BudgetNotifierService,
    private readonly audit: AuditApi,
  ) {}

  async write(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    judged: JudgedDecision,
    body: DecisionBodyDto,
    now: Date,
  ): Promise<VersionRecord> {
    const { version, today } = judged;
    const id = version.id;
    const outcome = decisionOutcomeOf(body.decision);
    // One current version at a time (INV-21) is kept by `BUDGET.CURRENT_EXISTS` before a version is sent: an approved version replaces
    // nothing (`QĐ-97b`, `QĐ-104e`(1)), so nothing is superseded and there is no previous total.
    await this.versions.setState(tx, id, outcome.state);
    await this.decisions.insert(tx, {
      organizationId: version.organizationId,
      versionId: id,
      decision: outcome.decision,
      decidedByEmployeeId: actor.employeeId,
      deciderRole: 'SPENDING_APPROVER',
      reason: body.reason ?? null,
      totalMinor: version.totalMinor,
      previousTotalMinor: null,
      currency: version.currency,
      decidedAt: now,
    });

    // A refused version leaves its proposal as it is, `REVIEWED` (`QĐ-92c`): Finance makes another version from it, or the
    // head sends a proposal that follows it.
    await this.audit.record(
      tx,
      budgetAuditEvent(
        actor,
        version.organizationId,
        `BUDGET_VERSION.${outcome.decision}`,
        'BUDGET_VERSION',
        id,
        versionDecidedDetail(version, undefined, body.reason),
      ),
    );

    const record = await this.versions.findById(id, tx);
    if (!record) throw new BudgetVersionNotFoundError();
    await this.notifier.versionDecided(
      tx,
      record,
      { decision: outcome.decision, reason: body.reason ?? null, at: now },
      today,
    );

    return record;
  }
}
