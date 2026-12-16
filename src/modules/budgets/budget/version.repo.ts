import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { VersionStateName } from './budget.policy';

export type VersionState = VersionStateName;
/** The states of a version that was sent: never a draft, and never `SUPERSEDED` (`budget_versions_no_superseded`). */
type SentVersionState = Exclude<VersionState, 'DRAFT' | 'SUPERSEDED'>;

/** Where a version came from (`QĐ-100h`, `QĐ-111bb`, `QĐ-111ag`). */
export type VersionOrigin = 'PROPOSAL' | 'BASELINE_NO_HEAD' | 'BASELINE_NO_PROPOSAL' | 'ADJUSTMENT';

export interface VersionRecord {
  id: string;
  organizationId: string;
  costCenterId: string;
  year: number;
  number: number;
  kind: 'INITIAL' | 'REVISION';
  state: VersionState;
  proposalId: string | null;
  basedOnVersionId: string | null;
  baseMinor: bigint;
  /** Why Finance moved the base, when it did (`QĐ-100v`). */
  baseReason: string | null;
  /** Where the version came from: the head's proposal, or the baseline Finance built when nobody headed the department (`QĐ-100h`). */
  origin: VersionOrigin;
  reserveMinor: bigint;
  totalMinor: bigint;
  currency: string;
  /** Kept for the versions written before `QĐ-97c`; no version sets a threshold now. */
  highValuePercent: number | null;
  highValueAmountMinor: bigint | null;
  /** The share of the base the reserve defaulted to when a version made before budget-lite H1 was made; null for every new one. */
  reservePercent: number | null;
  reserveReason: string | null;
  reason: string | null;
  createdByEmployeeId: string;
  createdAt: Date;
  sentByEmployeeId: string | null;
  sentAt: Date | null;
  /** When the draft was detached from the proposal that was withdrawn or given back; null for any other version. */
  detachedAt: Date | null;
  /** Closed with its year without ever being the budget of the year. */
  neverCurrent: boolean;
  expiredAt: Date | null;
  /** The refused version this one follows, when it is made again from the same proposal. */
  rejectedPredecessorId: string | null;
}

export interface NewVersion {
  organizationId: string;
  costCenterId: string;
  year: number;
  kind: 'INITIAL' | 'REVISION';
  proposalId: string | null;
  basedOnVersionId: string | null;
  rejectedPredecessorId?: string | null;
  /** Built from the baseline (`QĐ-100h`) rather than from a proposal; the default is a proposal. */
  origin?: VersionOrigin;
  baseMinor: bigint;
  reserveMinor: bigint;
  currency: string;
  reservePercent: number | null;
  reserveReason: string | null;
  reason: string | null;
  createdByEmployeeId: string;
  now: Date;
}

/** The fields of a version Finance changes while it is a draft: a key that is present is written. */
export interface VersionPatch {
  baseMinor?: bigint;
  baseReason?: string | null;
  reserveMinor?: bigint;
  reserveReason?: string | null;
  reason?: string | null;
}

const toRecord = (row: Prisma.BudgetVersionGetPayload<object>): VersionRecord => ({
  id: row.id,
  organizationId: row.organizationId,
  costCenterId: row.costCenterId,
  year: row.year,
  number: row.number,
  kind: row.kind,
  state: row.state,
  proposalId: row.proposalId,
  basedOnVersionId: row.basedOnVersionId,
  baseMinor: row.baseMinor,
  baseReason: row.baseReason,
  origin: row.origin,
  reserveMinor: row.reserveMinor,
  totalMinor: row.totalMinor,
  currency: row.currency,
  highValuePercent: row.highValuePercent,
  highValueAmountMinor: row.highValueAmountMinor,
  reservePercent: row.reservePercent,
  reserveReason: row.reserveReason,
  reason: row.reason,
  createdByEmployeeId: row.createdByEmployeeId,
  createdAt: row.createdAt,
  sentByEmployeeId: row.sentByEmployeeId,
  sentAt: row.sentAt,
  detachedAt: row.detachedAt,
  neverCurrent: row.neverCurrent,
  expiredAt: row.expiredAt,
  rejectedPredecessorId: row.rejectedPredecessorId,
});

/**
 * The version that is the budget of a year as it is read: the current one, or the one that was current when the year ended
 * (the reference budget, `QĐ-91c`). A version that never became current is never read as the budget.
 */
export const REFERENCE_VERSION: Prisma.BudgetVersionWhereInput = {
  OR: [{ state: 'APPROVED' }, { state: 'EXPIRED', neverCurrent: false }],
};

/** What the company-wide totals of a year need of a version that is the budget of its year. */
export interface ReferenceFigures {
  costCenterId: string;
  year: number;
  currency: string;
  baseMinor: bigint;
  reserveMinor: bigint;
  totalMinor: bigint;
}

export interface VersionFilter {
  costCenterIds?: readonly string[];
  state?: VersionState;
  /** Only the versions that are the budget of their year: current, or the reference budget of a year that ended. */
  referenceOnly?: boolean;
  year?: number;
  skip: number;
  take: number;
}

/** The one writer of `budget_versions`, their lines and the history of the lines, and their reads. */
@Injectable()
export class VersionRepo {
  constructor(private readonly prisma: PrismaService) {}

  async costCentersApprovedInYear(organizationId: string, year: number, tx?: DbTx): Promise<Set<string>> {
    return (await this.costCentersApprovedInYears(organizationId, [year], tx)).get(year) ?? new Set();
  }

  async costCentersApprovedInYears(
    organizationId: string,
    years: readonly number[],
    tx?: DbTx,
  ): Promise<Map<number, Set<string>>> {
    const rows = await (tx ?? this.prisma).budgetVersion.findMany({
      where: {
        organizationId,
        year: { in: [...years] },
        detachedAt: null,
        state: { in: ['APPROVED_AWAITING_ISSUE', 'APPROVED'] },
      },
      select: { year: true, costCenterId: true },
      distinct: ['year', 'costCenterId'],
    });
    const result = new Map<number, Set<string>>();
    for (const row of rows) {
      const centers = result.get(row.year) ?? new Set<string>();
      centers.add(row.costCenterId);
      result.set(row.year, centers);
    }
    return result;
  }

  /** Years that currently have an undetached version waiting for review (`SENT`) or issue (`APPROVED_AWAITING_ISSUE`). */
  async yearsWithVersionInReview(organizationId: string, years: readonly number[], tx?: DbTx): Promise<Set<number>> {
    if (years.length === 0) return new Set();
    const rows = await (tx ?? this.prisma).budgetVersion.findMany({
      where: {
        organizationId,
        year: { in: [...years] },
        detachedAt: null,
        state: { in: ['SENT', 'APPROVED_AWAITING_ISSUE'] },
      },
      select: { year: true },
      distinct: ['year'],
    });
    return new Set(rows.map((row) => row.year));
  }

  /** The number the next version of the Cost Center and year takes, from the versions already there. */
  async nextNumber(tx: DbTx, costCenterId: string, year: number): Promise<number> {
    const last = await tx.budgetVersion.aggregate({ where: { costCenterId, year }, _max: { number: true } });

    return (last._max.number ?? 0) + 1;
  }

  async insert(tx: DbTx, input: NewVersion): Promise<string> {
    const number = await this.nextNumber(tx, input.costCenterId, input.year);
    const total = input.baseMinor + input.reserveMinor;
    const created = await tx.budgetVersion.create({
      data: {
        organizationId: input.organizationId,
        costCenterId: input.costCenterId,
        year: input.year,
        number,
        kind: input.kind,
        state: 'DRAFT',
        proposalId: input.proposalId,
        basedOnVersionId: input.basedOnVersionId,
        rejectedPredecessorId: input.rejectedPredecessorId ?? null,
        origin: input.origin ?? 'PROPOSAL',
        baseMinor: input.baseMinor,
        reserveMinor: input.reserveMinor,
        totalMinor: total,
        currency: input.currency,
        highValuePercent: null,
        highValueAmountMinor: null,
        reservePercent: input.reservePercent,
        reserveReason: input.reserveReason,
        reason: input.reason,
        createdByEmployeeId: input.createdByEmployeeId,
        createdAt: input.now,
      },
      select: { id: true },
    });

    return created.id;
  }

  async findById(id: string, tx?: DbTx): Promise<VersionRecord | null> {
    const row = await (tx ?? this.prisma).budgetVersion.findUnique({ where: { id } });

    return row ? toRecord(row) : null;
  }

  /**
   * `FOR NO KEY UPDATE`, not `FOR UPDATE`: a commitment attached to the current version takes `FOR KEY SHARE` on its row through
   * the foreign key while it holds the budget year lock, and this lock is taken before that one, so a lock that conflicts with
   * `KEY SHARE` would wait for the year lock and the commitment would wait for the version in a circle. Two writers of a version
   * still queue: this mode conflicts with itself, and every change of a version is a change of a non-key column.
   */
  async lockById(tx: DbTx, id: string): Promise<VersionRecord | null> {
    const locked = await tx.$queryRaw<
      { id: string }[]
    >`SELECT id FROM budget_versions WHERE id = ${id}::uuid FOR NO KEY UPDATE`;

    return locked.length === 0 ? null : this.findById(id, tx);
  }

  /**
   * Locks every version the Cost Center has for the year, in the order of their ids, and reads them: what a decision or the
   * closure of the year changes more than one of, so that two of them never wait for each other's rows in a circle.
   */
  async lockAllOfYear(tx: DbTx, costCenterId: string, year: number): Promise<VersionRecord[]> {
    await tx.$queryRaw<
      { id: string }[]
    >`SELECT id FROM budget_versions WHERE cost_center_id = ${costCenterId}::uuid AND year = ${year} ORDER BY id FOR NO KEY UPDATE`;
    const rows = await tx.budgetVersion.findMany({ where: { costCenterId, year }, orderBy: { id: 'asc' } });

    return rows.map(toRecord);
  }

  /**
   * Locks every version of every (Cost Center, year) the named versions belong to, in one statement and in the order of their ids
   * (`lockAllOfYear` over several pairs at once), and reads them: what the issuing of versions holds before it takes any year lock.
   * A named version that does not exist is not among them.
   */
  async lockAwaitingIssue(tx: DbTx, versionIds: readonly string[]): Promise<VersionRecord[]> {
    const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM budget_versions
       WHERE (cost_center_id, year) IN (SELECT cost_center_id, year FROM budget_versions WHERE id = ANY(${[...versionIds]}::uuid[]))
       ORDER BY id FOR NO KEY UPDATE`;
    const rows = await tx.budgetVersion.findMany({
      where: { id: { in: locked.map((row) => row.id) } },
      orderBy: { id: 'asc' },
    });

    return rows.map(toRecord);
  }

  /** Every version that was sent and waits for a decision, in the order of their ids (what a stretch of waiting for the approver tells). */
  async sentOnes(tx: DbTx): Promise<VersionRecord[]> {
    const rows = await tx.budgetVersion.findMany({ where: { state: 'SENT' }, orderBy: { id: 'asc' } });

    return rows.map(toRecord);
  }

  /** The ids of every version the Cost Center has for the year, whatever their state. */
  async idsOf(tx: DbTx, costCenterId: string, year: number): Promise<string[]> {
    const rows = await tx.budgetVersion.findMany({ where: { costCenterId, year }, select: { id: true } });

    return rows.map((row) => row.id);
  }

  /** The current version of the Cost Center and year, if any: at most one (INV-21). */
  async current(costCenterId: string, year: number, tx?: DbTx): Promise<VersionRecord | null> {
    const row = await (tx ?? this.prisma).budgetVersion.findFirst({ where: { costCenterId, year, state: 'APPROVED' } });

    return row ? toRecord(row) : null;
  }

  /** The budget of the year as it is read: the current version, or the reference budget of a year that ended (F62). */
  async reference(costCenterId: string, year: number, tx?: DbTx): Promise<VersionRecord | null> {
    const row = await (tx ?? this.prisma).budgetVersion.findFirst({
      where: { costCenterId, year, ...REFERENCE_VERSION },
      orderBy: { number: 'desc' },
    });

    return row ? toRecord(row) : null;
  }

  /**
   * The version of the Cost Center and year that is being built, waits for a decision or waits to be issued, if any. A draft that a
   * withdrawn or given-back proposal left behind is detached and does not count (F36).
   */
  async inFlight(costCenterId: string, year: number, tx?: DbTx): Promise<VersionRecord | null> {
    const row = await (tx ?? this.prisma).budgetVersion.findFirst({
      where: {
        costCenterId,
        year,
        state: { in: ['DRAFT', 'SENT', 'CHANGES_REQUESTED', 'APPROVED_AWAITING_ISSUE'] },
        detachedAt: null,
      },
    });

    return row ? toRecord(row) : null;
  }

  /** The versions built from the baseline that are still in progress (a draft, sent, sent back, or approved and not issued) of this Cost Center. */
  async baselineInProgressOf(costCenterId: string, tx?: DbTx): Promise<VersionRecord[]> {
    const rows = await (tx ?? this.prisma).budgetVersion.findMany({
      where: {
        costCenterId,
        origin: { in: ['BASELINE_NO_HEAD', 'BASELINE_NO_PROPOSAL'] },
        state: { in: ['DRAFT', 'SENT', 'CHANGES_REQUESTED', 'APPROVED_AWAITING_ISSUE'] },
        detachedAt: null,
      },
      orderBy: [{ year: 'asc' }, { number: 'asc' }],
    });

    return rows.map(toRecord);
  }

  /** The newest version made from the proposal, whatever its state: what says whether the proposal can be followed (F63). */
  async latestOfProposal(proposalId: string, tx?: DbTx): Promise<VersionRecord | null> {
    const row = await (tx ?? this.prisma).budgetVersion.findFirst({
      where: { proposalId },
      orderBy: { number: 'desc' },
    });

    return row ? toRecord(row) : null;
  }

  async page(filter: VersionFilter): Promise<{ items: VersionRecord[]; total: number }> {
    const where: Prisma.BudgetVersionWhereInput = {
      ...(filter.costCenterIds ? { costCenterId: { in: [...filter.costCenterIds] } } : {}),
      ...(filter.state ? { state: filter.state } : {}),
      ...(filter.referenceOnly ? REFERENCE_VERSION : {}),
      ...(filter.year ? { year: filter.year } : {}),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.budgetVersion.findMany({
        where,
        orderBy: [{ year: 'desc' }, { costCenterId: 'asc' }, { number: 'desc' }],
        skip: filter.skip,
        take: filter.take,
      }),
      this.prisma.budgetVersion.count({ where }),
    ]);

    return { items: rows.map(toRecord), total };
  }

  /**
   * The figures of every version that is the budget of its year, for the company-wide totals: the columns the totals add up and
   * nothing else, in the order of the Cost Centers.
   */
  async referenceFiguresOfYear(year: number): Promise<ReferenceFigures[]> {
    return this.prisma.budgetVersion.findMany({
      where: { year, ...REFERENCE_VERSION },
      select: { costCenterId: true, year: true, currency: true, baseMinor: true, reserveMinor: true, totalMinor: true },
      orderBy: [{ costCenterId: 'asc' }, { id: 'asc' }],
    });
  }

  async pageSentOf(
    costCenterId: string,
    options: { year?: number; skip: number; take: number },
  ): Promise<{
    items: {
      id: string;
      year: number;
      number: number;
      state: SentVersionState;
      sentAt: Date;
      baseMinor: bigint;
      reserveMinor: bigint;
      totalMinor: bigint;
      currency: string;
    }[];
    total: number;
  }> {
    const where: Prisma.BudgetVersionWhereInput = {
      costCenterId,
      sentAt: { not: null },
      ...(options.year ? { year: options.year } : {}),
    };

    return this.prisma.$transaction(
      async (tx) => {
        const rows = await tx.budgetVersion.findMany({
          where,
          select: {
            id: true,
            year: true,
            number: true,
            state: true,
            sentAt: true,
            baseMinor: true,
            reserveMinor: true,
            totalMinor: true,
            currency: true,
          },
          orderBy: [{ year: 'desc' }, { number: 'desc' }, { id: 'asc' }],
          skip: options.skip,
          take: options.take,
        });
        const total = await tx.budgetVersion.count({ where });

        return {
          items: rows.map((r) => ({
            id: r.id,
            year: r.year,
            number: r.number,
            // A sent version: never a draft, and never SUPERSEDED (`budget_versions_no_superseded`).
            state: r.state as SentVersionState,
            sentAt: r.sentAt!,
            baseMinor: r.baseMinor,
            reserveMinor: r.reserveMinor,
            totalMinor: r.totalMinor,
            currency: r.currency,
          })),
          total,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  /**
   * Writes what Finance changed. The forecast by quarter is gone (`QĐ-111ac`) but a draft or a version sent back that an older release
   * left can still hold it, and the database wants the four quarters to add up to the total or to be all empty
   * (`budget_versions_quarters_check`): when the total moves, the quarters are let go.
   */
  async patch(tx: DbTx, id: string, patch: VersionPatch): Promise<void> {
    const base = patch.baseMinor;
    const reserve = patch.reserveMinor;
    const current = await tx.budgetVersion.findUniqueOrThrow({
      where: { id },
      select: { baseMinor: true, reserveMinor: true, totalMinor: true },
    });
    const nextBase = base ?? current.baseMinor;
    const nextReserve = reserve ?? current.reserveMinor;
    const nextTotal = nextBase + nextReserve;
    await tx.budgetVersion.update({
      where: { id },
      data: {
        baseMinor: nextBase,
        reserveMinor: nextReserve,
        totalMinor: nextTotal,
        ...(nextTotal !== current.totalMinor ? { q1Minor: null, q2Minor: null, q3Minor: null, q4Minor: null } : {}),
        ...(patch.reserveReason !== undefined ? { reserveReason: patch.reserveReason } : {}),
        ...(patch.baseReason !== undefined ? { baseReason: patch.baseReason } : {}),
      },
    });
  }

  /**
   * The versions of the year the annual check counts (`QĐ-103i`): those that were sent, asked for changes, approved (issued or not) and
   * were not detached, newest first. The caller keeps the newest of each Cost Center.
   */
  async countedInYear(organizationId: string, year: number, tx?: DbTx): Promise<VersionRecord[]> {
    const rows = await (tx ?? this.prisma).budgetVersion.findMany({
      where: {
        organizationId,
        year,
        state: { in: ['SENT', 'CHANGES_REQUESTED', 'APPROVED_AWAITING_ISSUE', 'APPROVED'] },
        detachedAt: null,
      },
      orderBy: [{ number: 'desc' }, { id: 'asc' }],
    });

    return rows.map(toRecord);
  }

  /** How many versions of the year wait for the spending approver (sent and not decided). */
  countSentOfYear(organizationId: string, year: number, tx?: DbTx): Promise<number> {
    return (tx ?? this.prisma).budgetVersion.count({
      where: { organizationId, year, state: 'SENT', detachedAt: null },
    });
  }

  /** Whether any version of the year was ever sent to the spending approver, in any state it is in now (the first sending of the cycle, `R-16`). */
  async anySentOfYear(organizationId: string, year: number, tx?: DbTx): Promise<boolean> {
    return (
      (await (tx ?? this.prisma).budgetVersion.count({
        where: { organizationId, year, sentAt: { not: null } },
        take: 1,
      })) > 0
    );
  }

  async setState(tx: DbTx, id: string, state: VersionState): Promise<void> {
    await tx.budgetVersion.update({ where: { id }, data: { state } });
  }

  /**
   * Closes the version with its fiscal year (`QĐ-91c`): the current one stays the reference budget of the year, one that never
   * became current says so. Only the closure of the year writes this, in the transaction of its Cost Center and year.
   */
  async expire(tx: DbTx, id: string, input: { neverCurrent: boolean; now: Date }): Promise<void> {
    await tx.budgetVersion.update({
      where: { id },
      data: { state: 'EXPIRED', neverCurrent: input.neverCurrent, expiredAt: input.now },
    });
  }

  /** The Cost Centers and years before `fiscalYear` that still hold a version the closure of the year changes. */
  async endedYearsToClose(fiscalYear: number): Promise<{ costCenterId: string; year: number }[]> {
    return this.prisma.budgetVersion.findMany({
      where: {
        year: { lt: fiscalYear },
        state: { in: ['DRAFT', 'SENT', 'CHANGES_REQUESTED', 'APPROVED_AWAITING_ISSUE', 'APPROVED'] },
      },
      distinct: ['costCenterId', 'year'],
      select: { costCenterId: true, year: true },
      orderBy: [{ year: 'asc' }, { costCenterId: 'asc' }],
    });
  }

  /**
   * Marks the drafts of a proposal that was withdrawn or given back as detached from it (F36, `QĐ-91a`): they stay `DRAFT`, are
   * not deleted, and are written in the transaction of the withdrawal or of the return.
   */
  async detachDraftsOf(tx: DbTx, proposalId: string, now: Date): Promise<number> {
    const { count } = await tx.budgetVersion.updateMany({
      where: { proposalId, state: 'DRAFT', detachedAt: null },
      data: { detachedAt: now },
    });

    return count;
  }

  /** The total of each of these versions, for the views that say what a revision changes. */
  async totalsOf(ids: readonly string[]): Promise<Map<string, bigint>> {
    if (ids.length === 0) return new Map();
    const rows = await this.prisma.budgetVersion.findMany({
      where: { id: { in: [...ids] } },
      select: { id: true, totalMinor: true },
    });

    return new Map(rows.map((row) => [row.id, row.totalMinor]));
  }

  /** How many files are attached to the version now (a removed one is not): what its sending needs one of (`QĐ-111ac`). */
  countAttachedFiles(tx: DbTx, versionId: string): Promise<number> {
    return tx.budgetAttachment.count({ where: { versionId, status: 'ATTACHED' } });
  }

  /** The newest version of each of these Cost Centers for the year that is not detached, whatever its state, by Cost Center: one statement. */
  async latestOfCostCenters(
    costCenterIds: readonly string[],
    year: number,
    tx?: DbTx,
  ): Promise<Map<string, VersionRecord>> {
    const latest = new Map<string, VersionRecord>();
    if (costCenterIds.length === 0) return latest;
    const rows = await (tx ?? this.prisma).budgetVersion.findMany({
      where: { costCenterId: { in: [...costCenterIds] }, year, detachedAt: null },
      orderBy: [{ costCenterId: 'asc' }, { number: 'desc' }],
      distinct: ['costCenterId'],
    });
    for (const row of rows) latest.set(row.costCenterId, toRecord(row));

    return latest;
  }

  /** The newest version of the Cost Center and year that is read as its budget or is not closed: what the head is told of. */
  async latestOf(costCenterId: string, year: number): Promise<VersionRecord | null> {
    const row = await this.prisma.budgetVersion.findFirst({
      where: { costCenterId, year, neverCurrent: false },
      orderBy: { number: 'desc' },
    });

    return row ? toRecord(row) : null;
  }

  /** A version made by an adjustment is current the moment it is made: it was asked for by Finance and is approved with the adjustment (`R-48`). */
  async setApprovedByAdjustment(tx: DbTx, id: string, byEmployeeId: string, now: Date): Promise<void> {
    await tx.budgetVersion.update({
      where: { id },
      data: { state: 'APPROVED', sentByEmployeeId: byEmployeeId, sentAt: now },
    });
  }

  async setSent(tx: DbTx, id: string, byEmployeeId: string, now: Date): Promise<void> {
    await tx.budgetVersion.update({
      where: { id },
      data: { state: 'SENT', sentByEmployeeId: byEmployeeId, sentAt: now },
    });
  }
}
