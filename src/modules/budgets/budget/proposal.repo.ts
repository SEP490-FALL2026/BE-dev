import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '../../../generated/prisma/client';
import type { NullableJsonColumn } from '../../../infrastructure/database/json-column';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { ProposalFormLines } from './budget.dto';
import type { ProposalState } from './budget.policy';

export const PROPOSAL_FORM_LINES_CODEC = Symbol('PROPOSAL_FORM_LINES_CODEC');

export interface ProposalRecord {
  id: string;
  organizationId: string;
  costCenterId: string;
  year: number;
  state: ProposalState;
  previousProposalId: string | null;
  /** The proposal this one follows, when the version made from that one was refused and the need changed. */
  successorOfProposalId: string | null;
  /** The proposal that follows this one, if any: at most one. */
  successorProposalId: string | null;
  /** The amount the head asks for (`requestedAmount`, `QĐ-111ab`); a proposal sent before kept the sum of its lines here. */
  totalMinor: bigint;
  formLines: ProposalFormLines | null;
  /** What the head wrote beside the amount; null when nothing (and on a proposal sent before). */
  note: string | null;
  currency: string;
  submittedByEmployeeId: string;
  submittedAt: Date;
  returnedReason: string | null;
  returnedByEmployeeId: string | null;
  returnedAt: Date | null;
  withdrawnAt: Date | null;
  /** When a successor was sent; null while there is none. */
  succeededAt: Date | null;
  /** When the closure of the year closed it. */
  closedAt: Date | null;
}

export interface NewProposal {
  organizationId: string;
  costCenterId: string;
  year: number;
  previousProposalId: string | null;
  /** Set by the system when this proposal follows a reviewed one whose version was refused; never by a client. */
  successorOfProposalId?: string | null;
  currency: string;
  totalMinor: bigint;
  form?: ProposalFormLines & { formTotalMinor: bigint };
  note: string | null;
  submittedByEmployeeId: string;
  now: Date;
}

const WITH_SUCCESSOR = { successor: { select: { id: true } } } as const;

const PROPOSAL_SUMMARY_SELECT = {
  id: true,
  costCenterId: true,
  year: true,
  state: true,
  previousProposalId: true,
  totalMinor: true,
  currency: true,
  submittedAt: true,
  formTotalMinor: true,
  formLineCount: true,
} satisfies Prisma.BudgetProposalSelect;

export type ProposalSummaryRecord = Prisma.BudgetProposalGetPayload<{ select: typeof PROPOSAL_SUMMARY_SELECT }>;

type ProposalRow = Prisma.BudgetProposalGetPayload<{ include: typeof WITH_SUCCESSOR }>;

const toRecord = (row: ProposalRow, formLines: ProposalFormLines | null): ProposalRecord => ({
  id: row.id,
  organizationId: row.organizationId,
  costCenterId: row.costCenterId,
  year: row.year,
  state: row.state,
  previousProposalId: row.previousProposalId,
  successorOfProposalId: row.successorOfProposalId,
  successorProposalId: row.successor?.id ?? null,
  totalMinor: row.totalMinor,
  formLines,
  note: row.note,
  currency: row.currency,
  submittedByEmployeeId: row.submittedByEmployeeId,
  submittedAt: row.submittedAt,
  returnedReason: row.returnedReason,
  returnedByEmployeeId: row.returnedByEmployeeId,
  returnedAt: row.returnedAt,
  withdrawnAt: row.withdrawnAt,
  succeededAt: row.succeededAt,
  closedAt: row.closedAt,
});

export interface ProposalFilter {
  /** Only these Cost Centers; absent for Finance, who read every proposal. */
  costCenterIds?: readonly string[];
  state?: ProposalState;
  year?: number;
  skip: number;
  take: number;
}

/** The one writer of `budget_proposals`, and their reads (the lines of a proposal sent before `QĐ-111ab` are kept and no longer written). */
@Injectable()
export class ProposalRepo {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(PROPOSAL_FORM_LINES_CODEC) private readonly formLines: NullableJsonColumn<ProposalFormLines>,
  ) {}

  private recordOf(row: ProposalRow): ProposalRecord {
    return toRecord(row, this.formLines.decode(row.formLines));
  }

  async insert(tx: DbTx, input: NewProposal): Promise<string> {
    const created = await tx.budgetProposal.create({
      data: {
        organizationId: input.organizationId,
        costCenterId: input.costCenterId,
        year: input.year,
        state: 'SUBMITTED',
        previousProposalId: input.previousProposalId,
        successorOfProposalId: input.successorOfProposalId ?? null,
        totalMinor: input.totalMinor,
        formLines: this.formLines.encode(input.form ?? null),
        formTotalMinor: input.form?.formTotalMinor ?? null,
        formLineCount: input.form?.lines.length ?? null,
        currency: input.currency,
        submittedByEmployeeId: input.submittedByEmployeeId,
        submittedAt: input.now,
        note: input.note,
      },
      select: { id: true },
    });

    return created.id;
  }

  async findById(id: string, tx?: DbTx): Promise<ProposalRecord | null> {
    const row = await (tx ?? this.prisma).budgetProposal.findUnique({ where: { id }, include: WITH_SUCCESSOR });

    return row ? this.recordOf(row) : null;
  }

  /** Locked `FOR NO KEY UPDATE` until the transaction ends, so a withdrawal and a return of the same proposal queue (no lock that conflicts with a `KEY SHARE` of a foreign key). */
  async lockById(tx: DbTx, id: string): Promise<ProposalRecord | null> {
    const locked = await tx.$queryRaw<
      { id: string }[]
    >`SELECT id FROM budget_proposals WHERE id = ${id}::uuid FOR NO KEY UPDATE`;

    return locked.length === 0 ? null : this.findById(id, tx);
  }

  /**
   * Locks every proposal the Cost Center has for the year, in the order of their ids, and reads them: what the closure of the
   * year changes more than one of. The proposal rows are taken before the version rows (`BudgetYearLockRepo`).
   */
  async lockAllOfYear(tx: DbTx, costCenterId: string, year: number): Promise<ProposalRecord[]> {
    await tx.$queryRaw<
      { id: string }[]
    >`SELECT id FROM budget_proposals WHERE cost_center_id = ${costCenterId}::uuid AND year = ${year} ORDER BY id FOR NO KEY UPDATE`;
    const rows = await tx.budgetProposal.findMany({
      where: { costCenterId, year },
      include: WITH_SUCCESSOR,
      orderBy: { id: 'asc' },
    });

    return rows.map((row) => this.recordOf(row));
  }

  /**
   * The proposals Finance gave back that nobody has sent again or withdrawn, of every Cost Center, by id: what waits for the head of
   * a department. There is at most one for each Cost Center and year, so the list is as long as the number of heads with work to send.
   */
  async returned(tx: DbTx): Promise<ProposalRecord[]> {
    const rows = await tx.budgetProposal.findMany({
      where: { state: 'RETURNED' },
      include: WITH_SUCCESSOR,
      orderBy: { id: 'asc' },
    });

    return rows.map((row) => this.recordOf(row));
  }

  /**
   * The proposals the person sent that are still being dealt with (OD-6): sent or given back, or reviewed with a version made from it
   * that nobody has decided (a draft, one sent to the approver, one the approver asked to look at again). A withdrawn proposal, one closed
   * with its year and one whose version was decided are over. At most `limit`, by id.
   */
  async inProgressOf(tx: DbTx, employeeId: string, limit: number): Promise<{ id: string; year: number }[]> {
    return tx.budgetProposal.findMany({
      where: {
        submittedByEmployeeId: employeeId,
        OR: [
          { state: { in: ['SUBMITTED', 'RETURNED'] } },
          {
            state: 'REVIEWED',
            versions: { some: { detachedAt: null, state: { in: ['DRAFT', 'SENT', 'CHANGES_REQUESTED'] } } },
          },
        ],
      },
      select: { id: true, year: true },
      orderBy: { id: 'asc' },
      take: limit,
    });
  }

  /** The reviewed proposal of the Cost Center and year that nobody has followed yet, if any: at most one (the open key). */
  async reviewedWithoutSuccessor(costCenterId: string, year: number, tx?: DbTx): Promise<ProposalRecord | null> {
    const row = await (tx ?? this.prisma).budgetProposal.findFirst({
      where: { costCenterId, year, state: 'REVIEWED', succeededAt: null },
      include: WITH_SUCCESSOR,
    });

    return row ? this.recordOf(row) : null;
  }

  async page(filter: ProposalFilter): Promise<{ items: ProposalSummaryRecord[]; total: number }> {
    const where: Prisma.BudgetProposalWhereInput = {
      ...(filter.costCenterIds ? { costCenterId: { in: [...filter.costCenterIds] } } : {}),
      ...(filter.state ? { state: filter.state } : {}),
      ...(filter.year ? { year: filter.year } : {}),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.budgetProposal.findMany({
        where,
        select: PROPOSAL_SUMMARY_SELECT,
        orderBy: [{ submittedAt: 'desc' }, { id: 'asc' }],
        skip: filter.skip,
        take: filter.take,
      }),
      this.prisma.budgetProposal.count({ where }),
    ]);

    return { items: rows, total };
  }

  /** The Cost Centers among these that have a proposal for the year that waits or is being reviewed: the same ones that stop a version built from the baseline (a proposal given back is not one). */
  async proposedCostCenters(costCenterIds: readonly string[], year: number, tx?: DbTx): Promise<Set<string>> {
    if (costCenterIds.length === 0) return new Set();
    const rows = await (tx ?? this.prisma).budgetProposal.findMany({
      where: { costCenterId: { in: [...costCenterIds] }, year, state: { in: ['SUBMITTED', 'REVIEWED'] } },
      select: { costCenterId: true },
      distinct: ['costCenterId'],
    });

    return new Set(rows.map((row) => row.costCenterId));
  }

  /** The newest proposal that waits or is being reviewed of each of these Cost Centers for the year, by Cost Center: one statement. */
  async openOfCostCenters(
    costCenterIds: readonly string[],
    year: number,
    tx?: DbTx,
  ): Promise<Map<string, ProposalRecord>> {
    if (costCenterIds.length === 0) return new Map();
    const rows = await (tx ?? this.prisma).budgetProposal.findMany({
      where: { costCenterId: { in: [...costCenterIds] }, year, state: { in: ['SUBMITTED', 'REVIEWED'] } },
      include: WITH_SUCCESSOR,
      orderBy: [{ submittedAt: 'desc' }, { id: 'asc' }],
    });
    const newest = new Map<string, ProposalRecord>();
    for (const row of rows) if (!newest.has(row.costCenterId)) newest.set(row.costCenterId, this.recordOf(row));

    return newest;
  }

  /** The proposals of a Cost Center and a year, newest first: the history of what was sent, given back and sent again. */
  async chainOf(costCenterId: string, year: number, tx?: DbTx): Promise<ProposalRecord[]> {
    const rows = await (tx ?? this.prisma).budgetProposal.findMany({
      where: { costCenterId, year },
      include: WITH_SUCCESSOR,
      orderBy: [{ submittedAt: 'desc' }, { id: 'asc' }],
    });

    return rows.map((row) => this.recordOf(row));
  }

  /** The Cost Centers and years before `fiscalYear` that still hold a proposal the closure of the year closes. */
  async endedYearsToClose(fiscalYear: number): Promise<{ costCenterId: string; year: number }[]> {
    return this.prisma.budgetProposal.findMany({
      where: { year: { lt: fiscalYear }, state: { in: ['SUBMITTED', 'RETURNED'] } },
      distinct: ['costCenterId', 'year'],
      select: { costCenterId: true, year: true },
      orderBy: [{ year: 'asc' }, { costCenterId: 'asc' }],
    });
  }

  async setWithdrawn(tx: DbTx, id: string, now: Date): Promise<void> {
    await tx.budgetProposal.update({ where: { id }, data: { state: 'WITHDRAWN', withdrawnAt: now } });
  }

  async setReturned(tx: DbTx, id: string, input: { reason: string; byEmployeeId: string; now: Date }): Promise<void> {
    await tx.budgetProposal.update({
      where: { id },
      data: {
        state: 'RETURNED',
        returnedReason: input.reason,
        returnedByEmployeeId: input.byEmployeeId,
        returnedAt: input.now,
      },
    });
  }

  async setReviewed(tx: DbTx, id: string): Promise<void> {
    await tx.budgetProposal.update({ where: { id }, data: { state: 'REVIEWED' } });
  }

  /** The closure of the year closes a proposal that was sent or given back and never used (F62); a return it had stays on it. */
  async setClosed(tx: DbTx, id: string, now: Date): Promise<void> {
    await tx.budgetProposal.update({ where: { id }, data: { state: 'CLOSED_FISCAL_YEAR_ENDED', closedAt: now } });
  }
}
