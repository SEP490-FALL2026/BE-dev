import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../../audit/public/audit.api';
import { BudgetNotYourCostCenterError } from '../../budget/budget.errors';
import { budgetAuditEvent, BudgetFactsService } from '../../budget/budget-facts.service';
import type { BudgetAttachmentRecord } from '../../attachment/budget-attachment.types';
import type { ExplainLineBodyDto, ExplainedLineWire } from '../budget-review-explanation.dto';
import { explanationFilesOf, explanationViewOf } from '../budget-review-explanation.mapper';
import {
  BudgetReviewLineNotFoundError,
  BudgetReviewNotAskedError,
  BudgetReviewNotAwaitingError,
  BudgetReviewNotFoundError,
} from '../budget-review.errors';
import { BudgetReviewRepo, type ReviewLineRecord, type ReviewPeriodRecord } from '../budget-review.repo';
import { ReviewExplanationAttachmentService } from './review-explanation-attachment.service';
import { ReviewExplanationFormService } from './review-explanation-form.service';

/**
 * The head of a department explains a Cost Center of a quarterly review that is yellow, red or under what it should have used (`RV-3`, `QĐ-111ah`): the cause,
 * whether it happened once or goes on, the action, and the amount the department already knows it will need to the end of the year (with a note; all four are required). Only the head of the department of
 * that Cost Center explains it; the quarter must still wait for explanations and the line must have been asked. The explanation can be written again until Finance signs.
 * It is never refused for being late: the deadline of five working days only reminds (`B-7`).
 */
@Injectable()
export class BudgetReviewExplanationService {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly facts: BudgetFactsService,
    private readonly repo: BudgetReviewRepo,
    private readonly audit: AuditApi,
    private readonly forms: ReviewExplanationFormService,
    private readonly attachments: ReviewExplanationAttachmentService,
  ) {}

  /** Throws BudgetNotYourCostCenterError (403), BudgetReviewNotFoundError, BudgetReviewNotAwaitingError, BudgetReviewLineNotFoundError, BudgetReviewNotAskedError. */
  async explain(
    actor: AuthenticatedPrincipal,
    periodId: string,
    costCenterId: string,
    body: ExplainLineBodyDto,
    now: Date = new Date(),
  ): Promise<ExplainedLineWire> {
    const today = await this.facts.today(now);
    if (!(await this.facts.headedCostCenters(actor.employeeId, today)).includes(costCenterId)) {
      throw new BudgetNotYourCostCenterError();
    }
    const currency = await this.facts.reportingCurrency();
    const amount = body.knownNeedsToYearEnd.amount;
    const needsAmountMinor = await this.facts.money(amount, currency, 'knownNeedsToYearEnd.amount');
    this.requireAwaiting(await this.repo.findById(periodId));
    const existing = this.requireAsked(await this.repo.findLine(periodId, costCenterId));
    const needsForm = await this.forms.check(actor, {
      lineId: existing.id,
      attachmentId: body.needsFormAttachmentId,
      amountMinor: needsAmountMinor,
    });
    const attachmentIds = [...(body.evidenceAttachmentIds ?? [])];
    if (needsForm) attachmentIds.push(needsForm.attachmentId);

    const { written, files } = await this.runner.run(async (tx) => {
      const period = this.requireAwaiting(await this.repo.findSharedLocked(tx, periodId));
      const line = this.requireAsked(await this.repo.lockLine(tx, periodId, costCenterId));
      const files = await this.attachments.replace(tx, {
        lineId: line.id,
        employeeId: actor.employeeId,
        attachmentIds,
        at: now,
      });
      await this.repo.explain(tx, line.id, {
        cause: body.cause,
        persistence: body.persistence,
        action: body.action,
        needsAmountMinor,
        needsForm,
        needsNote: body.knownNeedsToYearEnd.note,
        explainedByEmployeeId: actor.employeeId,
        at: now,
      });
      await this.audit.record(
        tx,
        budgetAuditEvent(
          actor,
          period.organizationId,
          'BUDGET_REVIEW.LINE_EXPLAINED',
          'BudgetReviewLine',
          line.id,
          { periodId, costCenterId, persistence: body.persistence, again: line.explanationStatus === 'EXPLAINED' },
          { explanationStatus: line.explanationStatus },
        ),
      );

      return { written: this.requireAsked(await this.repo.findLine(periodId, costCenterId, tx)), files };
    });

    return this.wireOf(periodId, costCenterId, written, files, currency);
  }

  private requireAwaiting(period: ReviewPeriodRecord | null): ReviewPeriodRecord {
    if (!period) throw new BudgetReviewNotFoundError();
    if (period.state !== 'AWAITING_EXPLANATIONS') throw new BudgetReviewNotAwaitingError(period.state);
    return period;
  }

  private requireAsked(line: ReviewLineRecord | null): ReviewLineRecord {
    if (!line) throw new BudgetReviewLineNotFoundError();
    if (line.explanationStatus !== 'PENDING' && line.explanationStatus !== 'EXPLAINED') {
      throw new BudgetReviewNotAskedError(line.explanationStatus);
    }
    return line;
  }

  private async wireOf(
    periodId: string,
    costCenterId: string,
    line: ReviewLineRecord,
    files: readonly BudgetAttachmentRecord[],
    currency: string,
  ): Promise<ExplainedLineWire> {
    const [money, people] = await Promise.all([
      this.facts.formatter(currency),
      this.facts.people(line.explanation ? [line.explanation.explainedByEmployeeId] : []),
    ]);

    return {
      periodId,
      costCenterId,
      explanationStatus: line.explanationStatus,
      explanation: explanationViewOf(line.explanation, money, people),
      ...explanationFilesOf(line.explanation, files),
    };
  }
}
