import { Injectable } from '@nestjs/common';
import { Page, pageOf } from '../../../core/application/pagination';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { BudgetCostCenterNotFoundError, BudgetProposalNotFoundError } from '../budget/budget.errors';
import { BudgetFactsService } from '../budget/budget-facts.service';
import { ProposalRepo, type ProposalRecord, type ProposalSummaryRecord } from '../budget/proposal.repo';
import type { ProposalSummaryWire, ProposalWire } from '../budget/budget.dto';

/**
 * What is read of the proposals (`US-06-10`): Finance and the spending approver read every proposal, a head of department those of
 * the Cost Center of their department, and anybody else none. A proposal that was closed with its year, given back, withdrawn or
 * followed by another reads as it was; the links to the proposal it follows and the one that follows it are read-only.
 */
@Injectable()
export class ProposalViewService {
  constructor(
    private readonly proposals: ProposalRepo,
    private readonly facts: BudgetFactsService,
  ) {}

  async list(
    actor: AuthenticatedPrincipal,
    query: { state?: ProposalRecord['state']; year?: number; page: number; pageSize: number },
  ): Promise<Page<ProposalSummaryWire>> {
    const scope = await this.scope(actor);
    if (scope !== 'ALL' && scope.length === 0) return pageOf([], 0, query.page, query.pageSize);

    const { items, total } = await this.proposals.page({
      ...(scope === 'ALL' ? {} : { costCenterIds: scope }),
      ...(query.state ? { state: query.state } : {}),
      ...(query.year ? { year: query.year } : {}),
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    });
    return pageOf(await this.summaries(items), total, query.page, query.pageSize);
  }

  async get(actor: AuthenticatedPrincipal, id: string): Promise<ProposalWire> {
    return this.wire(await this.readable(actor, id));
  }

  /** Finance reads every proposal; a head reads those of their own Cost Center; anybody else finds nothing. */
  private async readable(actor: AuthenticatedPrincipal, id: string): Promise<ProposalRecord> {
    const proposal = await this.proposals.findById(id);
    if (!proposal) throw new BudgetProposalNotFoundError();
    const scope = await this.scope(actor);
    if (scope !== 'ALL' && !scope.includes(proposal.costCenterId)) throw new BudgetProposalNotFoundError();

    return proposal;
  }

  private async scope(actor: AuthenticatedPrincipal): Promise<'ALL' | string[]> {
    if (actor.roles.includes('FINANCE') || (await this.facts.isSpendingApprover(actor.employeeId))) return 'ALL';

    return this.facts.headedCostCenters(actor.employeeId, await this.facts.today(new Date()));
  }

  async wire(proposal: ProposalRecord): Promise<ProposalWire> {
    const [wire] = await this.wires([proposal]);

    return wire;
  }

  private async wires(proposals: readonly ProposalRecord[]): Promise<ProposalWire[]> {
    const [people, centers] = await Promise.all([
      this.facts.people(proposals.flatMap((p) => [p.submittedByEmployeeId, p.returnedByEmployeeId])),
      this.facts.costCenters(proposals.map((p) => p.costCenterId)),
    ]);

    return Promise.all(
      proposals.map(async (proposal) => {
        const money = await this.facts.formatter(proposal.currency);
        const costCenter = centers.get(proposal.costCenterId);
        if (!costCenter) throw new BudgetCostCenterNotFoundError();

        return {
          id: proposal.id,
          costCenter,
          year: proposal.year,
          state: proposal.state,
          previousProposalId: proposal.previousProposalId,
          successorOfProposalId: proposal.successorOfProposalId,
          successorProposalId: proposal.successorProposalId,
          total: money(proposal.totalMinor),
          requestedAmount: money(proposal.totalMinor),
          formLines: proposal.formLines,
          note: proposal.note,
          submittedBy: people.get(proposal.submittedByEmployeeId) ?? null,
          submittedAt: proposal.submittedAt.toISOString(),
          returned:
            proposal.returnedReason && proposal.returnedAt
              ? {
                  reason: proposal.returnedReason,
                  by: proposal.returnedByEmployeeId ? (people.get(proposal.returnedByEmployeeId) ?? null) : null,
                  at: proposal.returnedAt.toISOString(),
                }
              : null,
          withdrawnAt: proposal.withdrawnAt?.toISOString() ?? null,
          succeededAt: proposal.succeededAt?.toISOString() ?? null,
          closedAt: proposal.closedAt?.toISOString() ?? null,
        };
      }),
    );
  }

  private async summaries(proposals: readonly ProposalSummaryRecord[]): Promise<ProposalSummaryWire[]> {
    const currencies = [...new Set(proposals.map((proposal) => proposal.currency))];
    const [centers, formatters] = await Promise.all([
      this.facts.costCenters(proposals.map((proposal) => proposal.costCenterId)),
      Promise.all(currencies.map(async (currency) => [currency, await this.facts.formatter(currency)] as const)),
    ]);
    const byCurrency = new Map(formatters);
    return proposals.map((proposal) => ({
      ...this.summaryOf(
        proposal,
        centers.get(proposal.costCenterId),
        byCurrency.get(proposal.currency)!(proposal.totalMinor),
      ),
      formTotalMinor: proposal.formTotalMinor?.toString() ?? null,
      formLineCount: proposal.formLineCount,
    }));
  }

  private summaryOf(
    proposal: Omit<ProposalSummaryRecord, 'formTotalMinor' | 'formLineCount'>,
    costCenter: ProposalSummaryWire['costCenter'] | undefined,
    total: ProposalSummaryWire['total'],
  ): Omit<ProposalSummaryWire, 'formTotalMinor' | 'formLineCount'> {
    if (!costCenter) throw new BudgetCostCenterNotFoundError();
    return {
      id: proposal.id,
      costCenter,
      year: proposal.year,
      state: proposal.state,
      previousProposalId: proposal.previousProposalId,
      total,
      submittedAt: proposal.submittedAt.toISOString(),
    };
  }
}
