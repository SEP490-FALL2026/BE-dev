import { Inject, Injectable } from '@nestjs/common';
import { TransactionRunner, type DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
import {
  BudgetProposalFormInvalidError,
  BudgetProposalNotFoundError,
  BudgetProposalStateError,
  BudgetYearEndedError,
} from '../budget/budget.errors';
import { canResubmit, canReturn, canWithdraw, yearHasEnded } from '../budget/budget.policy';
import { BudgetNotifierService } from '../budget/budget-notifier.service';
import { budgetAuditEvent, BudgetFactsService } from '../budget/budget-facts.service';
import { ProposalSender, type ProposalSendInput } from './proposal-sender.service';
import { ProposalRepo, type ProposalRecord } from '../budget/proposal.repo';
import { ProposalViewService } from './proposal-view.service';
import { VersionRepo } from '../budget/version.repo';
import type { BudgetProposalBodyDto, ProposalWire, ResubmissionBodyDto } from '../budget/budget.dto';
import { ProposalFormService } from './form/proposal-form.service';

/**
 * The proposals a head of department sends for the Cost Center of the department and a fiscal year (`US-06-10`): sent,
 * taken back while Finance has not sent a version made from them, given back by Finance with a reason, and sent again as a
 * new proposal that keeps the one before in the history. A proposal sent is never edited in place (`QĐ-82a`). A refused version
 * leaves its proposal reviewed; when the need changed the head sends a new proposal that follows it. Once the fiscal
 * year has ended nothing of it is written (`QĐ-91c`), whether or not the closure of the year has run.
 */
@Injectable()
export class ProposalService {
  @Inject(ProposalFormService)
  private readonly forms!: ProposalFormService;

  constructor(
    private readonly runner: TransactionRunner,
    private readonly proposals: ProposalRepo,
    private readonly versions: VersionRepo,
    private readonly facts: BudgetFactsService,
    private readonly notifier: BudgetNotifierService,
    private readonly sender: ProposalSender,
    private readonly views: ProposalViewService,
    private readonly audit: AuditApi,
  ) {}

  /**
   * Throws FinanceSetupIncompleteError, BudgetCostCenterNotFoundError, BudgetNotYourCostCenterError, BudgetYearEndedError,
   * BudgetCycleNotOpenError, BudgetCycleLockedError, BudgetProposalOpenError, the money errors and BudgetAttachmentNotAttachableError.
   */
  async submit(actor: AuthenticatedPrincipal, body: BudgetProposalBodyDto): Promise<ProposalWire> {
    const attachment = await this.forms.precheck(actor, {
      year: body.year,
      costCenterId: body.costCenterId,
      formAttachmentId: body.formAttachmentId,
    });
    const form = await this.checkedForm(attachment, body.requestedAmount);
    return this.runner.run(async (tx) => {
      const id = await this.sender.send(tx, actor, {
        year: body.year,
        requestedAmount: body.requestedAmount,
        note: body.note,
        previous: null,
        attachmentIds: body.attachmentIds,
        form,
        costCenterId: body.costCenterId,
      });

      return this.views.wire(await this.require(id, tx));
    });
  }

  /** Throws BudgetProposalNotFoundError, BudgetProposalStateError and the errors of `submit`. */
  async resubmit(actor: AuthenticatedPrincipal, id: string, body: ResubmissionBodyDto): Promise<ProposalWire> {
    const attachment = await this.forms.precheck(actor, { proposalId: id, formAttachmentId: body.formAttachmentId });
    const form = await this.checkedForm(attachment, body.requestedAmount);
    return this.runner.run(async (tx) => {
      // Who may touch the proposal is judged first, without a lock: anybody else finds nothing, whatever the state of the cycle.
      const seen = await this.ownedUnlocked(tx, actor, id, true);
      // Then the cycle of the year (the order of the module: cycle, proposal, version, year); a year that has ended is refused as
      // ended below, before the cycle is asked about.
      await this.cycleUnlessEnded(tx, seen.year);
      const previous = await this.ownedLocked(tx, actor, id, true);
      const today = await this.facts.today(new Date(), tx);
      if (yearHasEnded(previous.year, today)) throw new BudgetYearEndedError(previous.year);
      if (!canResubmit(previous.state)) throw new BudgetProposalStateError('RESUBMIT', previous.state);
      const created = await this.sender.send(tx, actor, {
        year: previous.year,
        requestedAmount: body.requestedAmount,
        note: body.note,
        previous: previous.id,
        attachmentIds: body.attachmentIds,
        form,
        costCenterId: previous.costCenterId,
      });

      return this.views.wire(await this.require(created, tx));
    });
  }

  private async checkedForm(
    attachment: Awaited<ReturnType<ProposalFormService['precheck']>>,
    requested: BudgetProposalBodyDto['requestedAmount'],
  ): Promise<ProposalSendInput['form']> {
    const requestedMinor = await this.facts.money(requested, 'VND', 'requestedAmount');
    const checked = await this.forms.read(attachment, requestedMinor);
    const { problems, truncated, lines, linesTotalMinor, formTotalMinor } = checked;
    if (problems.length > 0 || formTotalMinor === null) {
      throw new BudgetProposalFormInvalidError({ problems, truncated });
    }
    return { attachmentId: attachment.id, lines, linesTotalMinor, formTotalMinor: BigInt(formTotalMinor) };
  }

  /**
   * The head takes the proposal back while Finance has not sent a version made from it (`US-06-10` AC-4), and only while the cycle is
   * open (`QĐ-111z`): from the day after the submission deadline it stays.
   */
  async withdraw(actor: AuthenticatedPrincipal, id: string): Promise<ProposalWire> {
    return this.runner.run(async (tx) => {
      const seen = await this.ownedUnlocked(tx, actor, id);
      await this.cycleUnlessEnded(tx, seen.year);
      const proposal = await this.ownedLocked(tx, actor, id);
      const today = await this.facts.today(new Date(), tx);
      if (yearHasEnded(proposal.year, today)) throw new BudgetYearEndedError(proposal.year);
      if (!canWithdraw(proposal.state)) throw new BudgetProposalStateError('WITHDRAW', proposal.state);

      const now = new Date();
      await this.proposals.setWithdrawn(tx, id, now);
      await this.versions.detachDraftsOf(tx, id, now);
      await this.audit.record(
        tx,
        budgetAuditEvent(actor, proposal.organizationId, 'BUDGET_PROPOSAL.WITHDRAWN', 'BUDGET_PROPOSAL', id, {
          costCenterId: proposal.costCenterId,
          year: proposal.year,
        }),
      );

      return this.views.wire(await this.require(id, tx));
    });
  }

  /**
   * Finance gives the proposal back with the reason that must go with it (`US-06-09` AC-15), only before the submission deadline: the
   * head must still be able to send it again (`QĐ-111ab`).
   */
  async giveBack(actor: AuthenticatedPrincipal, id: string, reason: string): Promise<ProposalWire> {
    this.facts.requireFinance(actor);
    return this.runner.run(async (tx) => {
      await this.cycleUnlessEnded(tx, (await this.require(id, tx)).year);
      const proposal = await this.proposals.lockById(tx, id);
      if (!proposal) throw new BudgetProposalNotFoundError();
      const today = await this.facts.today(new Date(), tx);
      if (yearHasEnded(proposal.year, today)) throw new BudgetYearEndedError(proposal.year);
      if (!canReturn(proposal.state)) throw new BudgetProposalStateError('RETURN', proposal.state);

      const now = new Date();
      await this.proposals.setReturned(tx, id, { reason, byEmployeeId: actor.employeeId, now });
      await this.versions.detachDraftsOf(tx, id, now);
      await this.audit.record(
        tx,
        budgetAuditEvent(actor, proposal.organizationId, 'BUDGET_PROPOSAL.RETURNED', 'BUDGET_PROPOSAL', id, {
          costCenterId: proposal.costCenterId,
          year: proposal.year,
          reason,
        }),
      );
      const returned = await this.require(id, tx);
      await this.notifier.proposalReturned(tx, returned, today);

      return this.views.wire(returned);
    });
  }

  /** The cycle of the year must be open (`ProposalSender.requireOpenCycle`); a year that has ended is refused as ended after it, not here. */
  private async cycleUnlessEnded(tx: DbTx, year: number): Promise<void> {
    if (!yearHasEnded(year, await this.facts.today(new Date(), tx))) await this.sender.requireOpenCycle(tx, year);
  }

  private async require(id: string, tx?: DbTx): Promise<ProposalRecord> {
    const proposal = await this.proposals.findById(id, tx);
    if (!proposal) throw new BudgetProposalNotFoundError();

    return proposal;
  }

  /** The proposal, locked, for the head whose Cost Center it is; anybody else finds nothing. */
  private async ownedLocked(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    id: string,
    keepWhenNoneInUse = false,
  ): Promise<ProposalRecord> {
    const proposal = await this.proposals.lockById(tx, id);
    if (!proposal || !(await this.owns(tx, actor, proposal, keepWhenNoneInUse)))
      throw new BudgetProposalNotFoundError();

    return proposal;
  }

  /** The same, read without a lock: what a head may see of a proposal before the cycle is taken (lock order). */
  private async ownedUnlocked(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    id: string,
    keepWhenNoneInUse = false,
  ): Promise<ProposalRecord> {
    const proposal = await this.proposals.findById(id, tx);
    if (!proposal || !(await this.owns(tx, actor, proposal, keepWhenNoneInUse)))
      throw new BudgetProposalNotFoundError();

    return proposal;
  }

  /**
   * Whether the head answers for the Cost Center of the proposal. The head of a department whose Cost Center was retired still owns
   * the proposal that was given back, with `keepWhenNoneInUse`: sending it again meets the 409 FINANCE.SETUP_INCOMPLETE of `send`,
   * not a 404.
   */
  private async owns(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    proposal: ProposalRecord,
    keepWhenNoneInUse: boolean,
  ): Promise<boolean> {
    const today = await this.facts.today(new Date(), tx);
    if ((await this.facts.headedCostCenters(actor.employeeId, today, tx)).includes(proposal.costCenterId)) return true;

    return (
      keepWhenNoneInUse &&
      (await this.facts.headsDepartmentWithNoneInUse(actor.employeeId, proposal.costCenterId, today, tx))
    );
  }
}
