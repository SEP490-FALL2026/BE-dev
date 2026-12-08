import { Injectable } from '@nestjs/common';
import { TransactionRunner, type DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
import { ConfirmationChallengesApi } from '../../identity-access/public/confirmation-challenges.api';
import type { ConfirmationFields, IssuedConfirmation } from '../../identity-access/public/confirmation.types';
import { NotificationsApi } from '../../notifications/public/notifications.api';
import { budgetAuditEvent, BudgetFactsService } from '../budget/budget-facts.service';
import { BudgetReviewQueryService } from './budget-review-query.service';
import type { ReviewPeriodWire } from './budget-review.dto';
import { BudgetReviewNotFoundError, BudgetReviewSignedError } from './budget-review.errors';
import { BudgetReviewRepo, type ReviewPeriodRecord } from './budget-review.repo';

/** What a code that signs a review confirms (budget-review-v2 R4a): the code is for one period, the subject key. */
const SIGN_PURPOSE = 'BUDGET_REVIEW_SIGN';
const SIGN_STATEMENT = {
  version: 'BR-SIGN-1',
  text: 'Tôi đã rà soát số liệu và giải trình của kỳ rà soát quý này và ký biên bản.',
};

/**
 * Finance signs a period that was closed (`RV-1`, `QĐ-111ae`): only Finance signs, never the spending approver, with a code sent to their login email
 * (budget-review-v2 R4a), and the signature closes the period for good. A month closed before only quarters were reviewed is signed as it stands; a quarter
 * (March, June, September) is signed with the explanations the departments gave, or the note that they gave none (`RV-3`). Signing locks no data (`R-2`):
 * an invoice that comes later is read in the next quarter. The spending approver is told the summary with the table of lights: how many Cost Centers are green, yellow, red or under, never a figure (`QĐ-99h`), and reads the lines in the period.
 */
@Injectable()
export class BudgetReviewSignatureService {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly facts: BudgetFactsService,
    private readonly repo: BudgetReviewRepo,
    private readonly audit: AuditApi,
    private readonly notifications: NotificationsApi,
    private readonly query: BudgetReviewQueryService,
    private readonly confirmations: ConfirmationChallengesApi,
  ) {}

  /** Sends Finance the code that signs the period. Throws BudgetReviewNotFoundError, BudgetReviewSignedError, ConfirmationRefusedError. */
  async issueSigningCode(
    actor: AuthenticatedPrincipal,
    id: string,
    now: Date = new Date(),
  ): Promise<IssuedConfirmation> {
    this.facts.requireFinance(actor);

    return this.runner.run(async (tx) => {
      const period = await this.repo.findExclusiveLocked(tx, id);
      if (!period) throw new BudgetReviewNotFoundError();
      if (period.state === 'SIGNED') throw new BudgetReviewSignedError();

      return this.confirmations.issue(tx, {
        organizationId: period.organizationId,
        actor,
        purpose: SIGN_PURPOSE,
        subjectKey: period.id,
        supersedeScope: 'PURPOSE',
        accountBucket: 'confirmation-code',
        statement: SIGN_STATEMENT,
        mail: {
          kind: 'GENERIC',
          title: 'Ký biên bản rà soát quý',
          lines: [`Kỳ rà soát quý tháng ${period.month}/${period.year}`],
        },
        now,
      });
    });
  }

  /** Throws BudgetReviewNotFoundError, BudgetReviewSignedError, ConfirmationRefusedError. */
  async sign(
    actor: AuthenticatedPrincipal,
    id: string,
    body: ConfirmationFields & { note?: string },
    now: Date = new Date(),
  ): Promise<ReviewPeriodWire> {
    this.facts.requireFinance(actor);
    const pendingSettle: { challengeId?: string; settleToken?: string } = {};
    let committed = false;
    try {
      const outcome = await this.runner.run(async (tx) => {
        const period = await this.repo.findExclusiveLocked(tx, id);
        if (!period) throw new BudgetReviewNotFoundError();
        // The code is judged after the lock of the period. A wrong one leaves the transaction as a result, so that the attempt commits; whatever
        // fails after a right one rolls back with it, and the code is not used up.
        const verified = await this.confirmations.verify(tx, {
          organizationId: period.organizationId,
          actor,
          purpose: SIGN_PURPOSE,
          subjectKey: period.id,
          currentStatementVersion: SIGN_STATEMENT.version,
          fields: body,
          now,
        });
        if (verified.kind === 'WRONG') return verified;
        pendingSettle.challengeId = verified.challengeId;
        pendingSettle.settleToken = verified.settleToken;
        await this.closeUnanswered(tx, period);
        if (!(await this.repo.sign(tx, id, { employeeId: actor.employeeId, at: now, note: body.note ?? null }))) {
          throw new BudgetReviewSignedError();
        }
        await this.recordSigned(tx, actor, period, body.note ?? null, verified);
        await this.tellSpendingApprover(tx, id);

        return { kind: 'SIGNED' as const, period: (await this.repo.findById(id, tx)) ?? period };
      });
      committed = outcome.kind !== 'WRONG';
      if (outcome.kind === 'WRONG') throw this.confirmations.refusalOf(outcome);

      return this.query.wireOf(actor, outcome.period);
    } finally {
      if (pendingSettle.challengeId && pendingSettle.settleToken) {
        await this.confirmations.settle(pendingSettle.challengeId, pendingSettle.settleToken, committed);
      }
    }
  }

  private recordSigned(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    period: ReviewPeriodRecord,
    note: string | null,
    verified: { challengeId: string; verifiedEmail: string },
  ): Promise<void> {
    return this.audit.record(
      tx,
      budgetAuditEvent(
        actor,
        period.organizationId,
        'BUDGET_REVIEW.PERIOD_SIGNED',
        'BudgetReviewPeriod',
        period.id,
        {
          year: period.year,
          month: period.month,
          kind: period.kind,
          state: 'SIGNED',
          note,
          challengeId: verified.challengeId,
          verifiedEmail: verified.verifiedEmail,
        },
        { state: period.state },
      ),
    );
  }

  /**
   * Finance may sign a quarter whenever it wants (`R-10`): a Cost Center that was asked and has not answered is written down as UNEXPLAINED, in the transaction of the signature, while the
   * period still waits for explanations. Who was asked was decided when the quarter opened (a department with no head then is NO_HEAD already, `R-17`, US-12-21 AC-12): a head who left
   * or was named since changes neither.
   */
  private async closeUnanswered(tx: DbTx, period: ReviewPeriodRecord): Promise<void> {
    if (period.state !== 'AWAITING_EXPLANATIONS') return;
    await this.repo.closePending(tx, period.id);
  }

  /** The summary of the month for the spending approver: the period and how many Cost Centers have each light. Nobody is told when nobody holds the role. */
  private async tellSpendingApprover(tx: DbTx, id: string): Promise<void> {
    const period = await this.repo.findById(id, tx);
    const approver = await this.facts.usableSpendingApproverEmployeeId(tx);
    if (!period || approver === null) return;
    const counts = (await this.repo.lightCountsOf([id], undefined, tx)).get(id);
    await this.notifications.notifyInApp(tx, {
      organizationId: period.organizationId,
      recipientEmployeeId: approver,
      code: 'BUDGET_REVIEW_SUMMARY',
      subject: { type: 'BUDGET_REVIEW_PERIOD', id },
      params: {
        periodId: id,
        year: period.year,
        month: period.month,
        kind: period.kind,
        greenCount: counts?.GREEN ?? 0,
        yellowCount: counts?.YELLOW ?? 0,
        redCount: counts?.RED ?? 0,
        underCount: counts?.UNDER ?? 0,
      },
      eventKey: `budgetReviewSummary:${id}`,
    });
  }
}
