import { shapeRefusalOf } from './budget-adjustment.policy';
import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import { TransactionRunner, type DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { ConfirmationChallengesApi } from '../../identity-access/public/confirmation-challenges.api';
import type { ConfirmationRefusedError } from '../../identity-access/public/confirmation.errors';
import type { ConfirmationOutcome, IssuedConfirmation } from '../../identity-access/public/confirmation.types';
import { BudgetYearEndedError } from '../budget/budget.errors';
import { yearHasEnded } from '../budget/budget.policy';
import { BudgetFactsService, type CostCenterRef } from '../budget/budget-facts.service';
import type { CycleRecord } from '../cycle/cycle.repo';
import type { CreateAdjustmentBodyDto, TransferChallengeBodyDto } from './budget-adjustment.dto';
import { BudgetAdjustmentKindRetiredError, BudgetAdjustmentShapeError } from './budget-adjustment.errors';
import { BudgetAdjustmentJudgeService } from './budget-adjustment-judge.service';
import { BudgetAdjustmentRequestLinkService } from './budget-adjustment-request-link.service';
import type { AdjustmentRequestRecord } from './budget-adjustment-request.repo';
import type { AdjustmentShape } from './budget-adjustment.types';
import { BUDGET_TRANSFER_PURPOSE, transferStatementOf, transferSubjectKey } from './budget-transfer.policy';

/** A transfer under the locks of the module: the cycle, the years and, when it answers a request, that request. */
export interface LockedTransfer {
  organizationId: string;
  today: BusinessDate;
  cycle: CycleRecord;
  request: AdjustmentRequestRecord | null;
}

/**
 * The code of the mail that confirms a transfer (budget-review-v2 R3): what is checked before a code is sent is what is checked again when the transfer is made, in the same
 * order (the cycle, the years, the request, then the Cost Centers and the figures of today), and the code confirms the content it was sent for.
 */
@Injectable()
export class BudgetTransferConfirmationService {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly facts: BudgetFactsService,
    private readonly links: BudgetAdjustmentRequestLinkService,
    private readonly judge: BudgetAdjustmentJudgeService,
    private readonly confirmations: ConfirmationChallengesApi,
  ) {}

  /**
   * Sends the code of a transfer after every check of making it; writes no adjustment. Throws what `shapeOf`, `lock` and `require` throw and ConfirmationRefusedError
   * (RATE_LIMITED, NO_LOGIN_EMAIL).
   */
  async issue(actor: AuthenticatedPrincipal, body: TransferChallengeBodyDto): Promise<IssuedConfirmation> {
    const shape = await this.shapeOf(actor, body);
    const money = await this.facts.formatter(await this.facts.reportingCurrency());

    return this.runner.run(async (tx) => {
      const locked = await this.lock(tx, body, shape);
      const centers = await this.require(tx, locked, shape);
      const codes = new Map(centers.map((center) => [center.id, center.code]));
      const amount = money(shape.amountMinor);

      return this.confirmations.issue(tx, {
        organizationId: locked.organizationId,
        actor,
        purpose: BUDGET_TRANSFER_PURPOSE,
        subjectKey: subjectKeyOf(body, shape),
        supersedeScope: 'PURPOSE',
        accountBucket: 'confirmation-code',
        statement: transferStatementOf(shape.kind),
        mail: {
          kind: 'GENERIC',
          title: 'Chuyển ngân sách',
          lines: [
            `Từ ${shape.fromCostCenterId === null ? 'kho dùng chung' : codes.get(shape.fromCostCenterId)}`,
            `Sang ${shape.toCostCenterId === null ? 'kho dùng chung' : codes.get(shape.toCostCenterId)}`,
            `Số tiền ${amount.amount} ${amount.currency}`,
            `Lý do: ${body.reason}`,
          ],
        },
        now: new Date(),
      });
    });
  }

  /** What the body says, as an adjustment. Throws BudgetNotFinanceError, BudgetAdjustmentKindRetiredError (before any money or lock) and the money errors. */
  async shapeOf(actor: AuthenticatedPrincipal, body: TransferChallengeBodyDto): Promise<AdjustmentShape> {
    this.facts.requireFinance(actor);
    if (body.kind !== 'TRANSFER' && body.kind !== 'TO_SHARED_POOL' && body.kind !== 'FROM_SHARED_POOL')
      throw new BudgetAdjustmentKindRetiredError(body.kind);
    const amountMinor = await this.facts.money(body.amount, await this.facts.reportingCurrency(), 'amount');

    const shape: AdjustmentShape = {
      kind: body.kind,
      amountMinor,
      fromCostCenterId: body.fromCostCenterId ?? null,
      toCostCenterId: body.toCostCenterId ?? null,
      transferReason: body.transferReason ?? null,
    };
    if (body.kind !== 'TRANSFER') {
      const refusal = shapeRefusalOf(shape);
      if (refusal !== null) throw new BudgetAdjustmentShapeError(refusal);
    }
    return shape;
  }

  /** Throws BudgetYearEndedError and what `BudgetAdjustmentRequestLinkService.lock` throws. */
  async lock(tx: DbTx, body: TransferChallengeBodyDto, shape: AdjustmentShape): Promise<LockedTransfer> {
    const today = await this.facts.today(new Date(), tx);
    if (yearHasEnded(body.year, today)) throw new BudgetYearEndedError(body.year);
    const organizationId = await this.facts.organizationId(tx);
    const { cycle, request } = await this.links.lock(
      tx,
      { organizationId, year: body.year, shape, requestId: body.adjustmentRequestId },
      today,
    );

    return { organizationId, today, cycle, request };
  }

  /**
   * The Cost Centers the transfer names, found, after every condition of the figures of today. Throws BudgetCostCenterNotFoundError and every refusal of
   * `BudgetAdjustmentJudgeService.require`, the shape among them (so every department side is resolved when this returns).
   */
  async require(tx: DbTx, locked: LockedTransfer, shape: AdjustmentShape): Promise<CostCenterRef[]> {
    const costCenters: CostCenterRef[] = [];
    for (const id of [shape.fromCostCenterId, shape.toCostCenterId]) {
      if (id !== null) costCenters.push(await this.facts.costCenter(id, tx));
    }
    await this.judge.require(tx, locked.cycle, shape, locked.today);

    return costCenters;
  }

  /** The code judged against the content of the body, in the transaction of the transfer; a wrong one is returned, so that the attempt commits. */
  verify(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    organizationId: string,
    body: CreateAdjustmentBodyDto,
    shape: AdjustmentShape,
  ): Promise<ConfirmationOutcome> {
    return this.confirmations.verify(tx, {
      organizationId,
      actor,
      purpose: BUDGET_TRANSFER_PURPOSE,
      subjectKey: subjectKeyOf(body, shape),
      currentStatementVersion: transferStatementOf(shape.kind).version,
      fields: body,
      now: new Date(),
    });
  }

  settle(challengeId: string, settleToken: string, committed: boolean): Promise<void> {
    return this.confirmations.settle(challengeId, settleToken, committed);
  }

  /** What a wrong code answers, once its attempt is committed. */
  refusalOf(outcome: { kind: 'WRONG'; attemptsLeft: number }): ConfirmationRefusedError {
    return this.confirmations.refusalOf(outcome);
  }
}

const subjectKeyOf = (body: TransferChallengeBodyDto, shape: AdjustmentShape): string =>
  transferSubjectKey({
    ...shape,
    year: body.year,
    adjustmentRequestId: body.adjustmentRequestId,
    reason: body.reason,
  });
