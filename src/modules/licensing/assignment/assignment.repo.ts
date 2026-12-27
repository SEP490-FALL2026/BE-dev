import { Injectable } from '@nestjs/common';
import * as inPlaceQueries from './in-place-switch.repo';
import { NOT_PENDING_IN_PLACE } from '../seat-history/in-place-switch-pending.policy';
import { pageOf } from '../../../core/application/pagination';
import { fromDateColumn, toDateColumn, type BusinessDate } from '../../../core/business-date';
import { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { DbTx } from '../../../infrastructure/database/transaction-runner';
import type {
  AssignmentDateBasis,
  AssignmentKind,
  AssignmentListFilter,
  AssignmentRecord,
  AssignmentSource,
  ExistingAssignment,
} from '../public/licensing.types';
import { RECORD_SELECT, toRecord } from './assignment-record.mapper';

/** An assignment holds a seat from the day it is made until it ends or fails: not ended as of `day` and not failed. */
const HOLDING = (day: BusinessDate): Prisma.LicenseAssignmentWhereInput => ({
  failedAt: null,
  cancelledAt: null,
  OR: [{ validUntil: null }, { validUntil: { gt: toDateColumn(day) } }],
});

export interface NewAssignment {
  id?: string;
  organizationId: string;
  source: AssignmentSource;
  kind: AssignmentKind;
  planId: string;
  subscriptionId: string | null;
  employeeId: string;
  accountIdentifier: string;
  normalizedAccountIdentifier: string;
  reason: string | null;
  costCenterId: string | null;
  owningDepartmentId: string | null;
  effectiveFrom: BusinessDate;
  effectiveFromBasis: AssignmentDateBasis;
  expectedEndDate: BusinessDate | null;
  predecessorId: string | null;
  baselineImportId: string | null;
  /** A personal right of a K1 plan names the months it commits to and the day its billing counts from; every other right leaves both out. */
  personalCommitmentMonths?: 1 | 12 | null;
  billingAnchorOn?: BusinessDate | null;
  /** A record that follows a flagged seat keeps its flag and its reason (`R-9`); every other record is written plain. */
  isMachineAccount: boolean;
  machineAccountNote: string | null;
  createdByAppUserId: string;
  grantedOn?: BusinessDate;
  roleRight?: boolean;
  roleRightOriginId?: string;
  roleRightLotId?: string | null;
  switchSourceAssignmentId?: string | null;
}

export interface RoleRightFacts {
  assignmentId: string;
  evidenceOwnerAssignmentId: string;
  employeeId: string;
  planId: string;
  subscriptionId: string | null;
  licenseLotId: string | null;
  accountIdentifier: string;
  grantedOn: BusinessDate;
  validFrom: BusinessDate;
  validUntil: BusinessDate | null;
}

type RoleRightScope = { subscriptionIds: readonly string[]; lotIds: readonly string[] } | null;

const roleRightFields = Prisma.sql`
  seat.id AS "assignmentId", seat.role_right_origin_id AS "evidenceOwnerAssignmentId",
  seat.employee_id AS "employeeId", seat.plan_id AS "planId", seat.subscription_id AS "subscriptionId",
  seat.role_right_lot_id AS "licenseLotId", seat.account_identifier AS "accountIdentifier",
  to_char(origin.granted_on, 'YYYY-MM-DD') AS "grantedOn",
  to_char(seat.valid_from, 'YYYY-MM-DD') AS "validFrom", to_char(seat.valid_until, 'YYYY-MM-DD') AS "validUntil"`;

/** Latest started row, or earliest future row when none has started. */
function currentRoleRightOrder(today: BusinessDate): Prisma.Sql {
  return Prisma.sql`
    CASE WHEN seat.valid_from <= ${today}::date THEN 0 ELSE 1 END,
    CASE WHEN seat.valid_from <= ${today}::date THEN seat.valid_from END DESC,
    CASE WHEN seat.valid_from <= ${today}::date THEN seat.id END DESC,
    seat.valid_from ASC, seat.id ASC`;
}

/**
 * The one writer of `license_assignments`. Rows are never deleted and only `valid_until`, `expected_end_date` and the flag of a machine
 * account with its note ever change (the database refuses the rest), so there is no update of anything else here.
 */
@Injectable()
export class AssignmentRepo {
  constructor(private readonly prisma: PrismaService) {}

  async insert(tx: DbTx, input: NewAssignment): Promise<AssignmentRecord> {
    const row = await tx.licenseAssignment.create({
      data: {
        id: input.id,
        organizationId: input.organizationId,
        source: input.source,
        kind: input.kind,
        planId: input.planId,
        subscriptionId: input.subscriptionId,
        employeeId: input.employeeId,
        accountIdentifier: input.accountIdentifier,
        normalizedAccountIdentifier: input.normalizedAccountIdentifier,
        reason: input.reason,
        costCenterId: input.costCenterId,
        owningDepartmentId: input.owningDepartmentId,
        validFrom: toDateColumn(input.effectiveFrom),
        validFromBasis: input.effectiveFromBasis,
        expectedEndDate: input.expectedEndDate ? toDateColumn(input.expectedEndDate) : null,
        grantedOn: input.grantedOn ? toDateColumn(input.grantedOn) : undefined,
        roleRight: input.roleRight,
        roleRightOriginId: input.roleRightOriginId,
        roleRightLotId: input.roleRightLotId,
        switchSourceAssignmentId: input.switchSourceAssignmentId ?? null,
        predecessorId: input.predecessorId,
        baselineImportId: input.baselineImportId,
        personalCommitmentMonths: input.personalCommitmentMonths ?? null,
        billingAnchorOn: input.billingAnchorOn ? toDateColumn(input.billingAnchorOn) : null,
        isMachineAccount: input.isMachineAccount,
        machineAccountNote: input.machineAccountNote,
        createdByAppUserId: input.createdByAppUserId,
      },
    });

    return toRecord(row);
  }

  personalOfPlan(tx: DbTx, employeeId: string, planId: string, today: BusinessDate): Promise<boolean> {
    return tx.licenseAssignment
      .findFirst({ where: { employeeId, planId, kind: 'PERSONAL', ...HOLDING(today) }, select: { id: true } })
      .then((row) => row !== null);
  }

  async roleRightById(id: string, tx: DbTx): Promise<RoleRightFacts | null> {
    const [row] = await tx.$queryRaw<RoleRightFacts[]>`
      SELECT ${roleRightFields}
        FROM license_assignments seat
        JOIN license_assignments origin ON origin.id = seat.role_right_origin_id
       WHERE seat.id = ${id}::uuid AND seat.role_right`;

    return row ?? null;
  }

  async currentOfRoleRightChain(originId: string, today: BusinessDate, tx?: DbTx): Promise<RoleRightFacts | null> {
    const [row] = await (tx ?? this.prisma).$queryRaw<RoleRightFacts[]>`
      SELECT ${roleRightFields}
        FROM license_assignments seat
        JOIN license_assignments origin ON origin.id = seat.role_right_origin_id
       WHERE seat.role_right_origin_id = ${originId}::uuid AND seat.role_right
         AND seat.failed_at IS NULL AND seat.cancelled_at IS NULL
       ORDER BY ${currentRoleRightOrder(today)}
       LIMIT 1`;

    return row ?? null;
  }

  /** Excludes rights whose live revocation already has the standing reason for that assignment. */
  openRoleRights(afterId: string | null, take: number): Promise<Array<{ id: string; employeeId: string }>> {
    const cursor = afterId === null ? Prisma.empty : Prisma.sql`AND seat.id > ${afterId}::uuid`;
    return this.prisma.$queryRaw<Array<{ id: string; employeeId: string }>>`
      SELECT seat.id, seat.employee_id AS "employeeId"
        FROM license_assignments seat
       WHERE seat.role_right AND seat.kind = 'PERSONAL'
         AND seat.failed_at IS NULL AND seat.cancelled_at IS NULL AND seat.valid_until IS NULL
         ${cursor}
         AND NOT EXISTS (
           SELECT 1 FROM provisioning_tasks task
             JOIN provisioning_task_reasons reason ON reason.task_id = task.id
            WHERE task.assignment_id = seat.id AND task.kind = 'REVOKE'
              AND reason.source = 'ROLE_ENDED' AND reason.reference_id = seat.id AND reason.withdrawn_at IS NULL
              AND task.status NOT IN ('CLOSED_FAILED', 'CANCELLED')
         )
       ORDER BY seat.id
       LIMIT ${take}`;
  }

  async listRoleRights(input: { scope: RoleRightScope; today: BusinessDate; page: number; pageSize: number }) {
    const { scope, today, page, pageSize } = input;
    const scopeFilter =
      scope === null
        ? Prisma.empty
        : Prisma.sql`AND (seat.subscription_id = ANY(${scope.subscriptionIds}::uuid[])
                         OR seat.role_right_lot_id = ANY(${scope.lotIds}::uuid[]))`;
    const rows = await this.prisma.$queryRaw<Array<{ total: bigint; item: RoleRightFacts | null }>>`
      WITH current_rights AS (
        SELECT DISTINCT ON (seat.role_right_origin_id) seat.*,
               bool_or(seat.valid_until IS NULL OR seat.valid_until > ${today}::date)
                 OVER (PARTITION BY seat.role_right_origin_id) AS chain_open
          FROM license_assignments seat
         WHERE seat.role_right AND seat.failed_at IS NULL AND seat.cancelled_at IS NULL
         ORDER BY seat.role_right_origin_id, ${currentRoleRightOrder(today)}
      ), visible AS (
        SELECT ${roleRightFields}
          FROM current_rights seat
          JOIN license_assignments origin ON origin.id = seat.role_right_origin_id
         WHERE seat.chain_open ${scopeFilter}
      ), paged AS (
        SELECT *
          FROM visible
         ORDER BY "grantedOn" DESC, "assignmentId"
         LIMIT ${pageSize} OFFSET ${BigInt(page - 1) * BigInt(pageSize)}
      )
      SELECT totals.total, CASE WHEN paged."assignmentId" IS NULL THEN NULL ELSE to_jsonb(paged) END AS item
        FROM (SELECT count(*) AS total FROM visible) totals
        LEFT JOIN paged ON true
       ORDER BY paged."grantedOn" DESC, paged."assignmentId"`;

    return pageOf(
      rows.flatMap(({ item }) => (item ? [item] : [])),
      Number(rows[0]?.total ?? 0n),
      page,
      pageSize,
    );
  }

  async find(id: string, tx?: DbTx): Promise<AssignmentRecord | null> {
    const row = await (tx ?? this.prisma).licenseAssignment.findUnique({ where: { id } });

    return row ? toRecord(row) : null;
  }

  /** These assignments in one statement (the rows a list names). */
  async findByIds(ids: readonly string[], tx?: DbTx): Promise<AssignmentRecord[]> {
    if (ids.length === 0) return [];
    const rows = await (tx ?? this.prisma).licenseAssignment.findMany({
      where: { id: { in: [...ids] } },
      select: RECORD_SELECT,
    });

    return rows.map(toRecord);
  }

  /** The assignment, locked `FOR UPDATE` for the rest of the transaction, or null. */
  async lock(tx: DbTx, id: string): Promise<AssignmentRecord | null> {
    const locked = await tx.$queryRaw<
      { id: string }[]
    >`SELECT id FROM license_assignments WHERE id = ${id}::uuid FOR UPDATE`;
    if (locked.length === 0) return null;

    return this.find(id, tx);
  }

  /**
   * Records the day the task of the grant was completed, with the end the seat has from then on: the end it asked for, at the latest a
   * year after that day (`QĐ-106b`). The only write of `granted_on`, once, when the task completes.
   */
  async markGranted(tx: DbTx, id: string, input: { grantedOn: BusinessDate; expectedEndDate: BusinessDate | null }) {
    await tx.licenseAssignment.update({
      where: { id },
      data: {
        grantedOn: toDateColumn(input.grantedOn),
        expectedEndDate: input.expectedEndDate ? toDateColumn(input.expectedEndDate) : null,
      },
    });
  }

  /**
   * Turns the flag of a machine account on (with its note) or off (the note goes with it): the one edit of a seat that is not about its end
   * (`QĐ-110m`). The database judges INV-02 again for the seat, so an update that leaves two personal seats of one person overlapping
   * is refused with 23P01 and nothing changes.
   */
  async setMachineAccount(
    tx: DbTx,
    id: string,
    input: { on: boolean; note: string | null },
  ): Promise<AssignmentRecord> {
    const row = await tx.licenseAssignment.update({
      where: { id },
      data: { isMachineAccount: input.on, machineAccountNote: input.on ? input.note : null },
    });

    return toRecord(row);
  }

  /** Ends the assignment the day `until` (that day no longer counts). */
  async end(tx: DbTx, id: string, until: BusinessDate): Promise<void> {
    await tx.licenseAssignment.update({ where: { id }, data: { validUntil: toDateColumn(until) } });
  }

  /**
   * Marks the assignment as failed: it ends the day it started, so its period is empty and no day counts it among the
   * seats taken. The database lets this happen once and only to an assignment that is still open.
   */
  async markFailed(tx: DbTx, id: string, now: Date): Promise<void> {
    await tx.$executeRaw`UPDATE license_assignments SET failed_at = ${now}, valid_until = valid_from WHERE id = ${id}::uuid`;
  }

  /**
   * Marks the assignment as cancelled, because the request it was made for was withdrawn: like a failed one it ends the day it
   * started, so no day counts it among the seats taken. The database lets this happen once and only to an open assignment.
   */
  async markCancelled(tx: DbTx, id: string, now: Date): Promise<void> {
    await tx.$executeRaw`UPDATE license_assignments SET cancelled_at = ${now}, valid_until = valid_from WHERE id = ${id}::uuid`;
  }

  /** Every assignment of one subscription, or of one internal plan that has none, as a judgement needs to see them. */
  async existingOf(
    target: { subscriptionId: string | null; planId: string },
    tx?: DbTx,
  ): Promise<ExistingAssignment[]> {
    const rows = await (tx ?? this.prisma).licenseAssignment.findMany({
      where: target.subscriptionId
        ? { subscriptionId: target.subscriptionId }
        : { planId: target.planId, subscriptionId: null },
      select: {
        employeeId: true,
        kind: true,
        isMachineAccount: true,
        normalizedAccountIdentifier: true,
        validFrom: true,
        validUntil: true,
      },
      orderBy: [{ validFrom: 'asc' }, { id: 'asc' }],
    });

    return rows.map((row) => ({
      employeeId: row.employeeId,
      kind: row.kind,
      isMachineAccount: row.isMachineAccount,
      normalizedAccountIdentifier: row.normalizedAccountIdentifier,
      effectiveFrom: fromDateColumn(row.validFrom),
      validUntil: row.validUntil ? fromDateColumn(row.validUntil) : null,
    }));
  }

  /** How many assignments of the subscription occupy `day`. */
  async countOccupying(subscriptionId: string, day: BusinessDate, tx?: DbTx): Promise<number> {
    const date = toDateColumn(day);

    return (tx ?? this.prisma).licenseAssignment.count({
      where: {
        subscriptionId,
        validFrom: { lte: date },
        OR: [{ validUntil: null }, { validUntil: { gt: date } }],
      },
    });
  }

  /** How many assignments occupy `day` per `(subscriptionId, planId)` pair, keyed as `${subscriptionId}:${planId}`. */
  async countOccupyingBySubscriptionPlans(
    subscriptionIds: readonly string[],
    day: BusinessDate,
    tx?: DbTx,
  ): Promise<Map<string, number>> {
    if (subscriptionIds.length === 0) return new Map();
    const date = toDateColumn(day);
    const rows = await (tx ?? this.prisma).licenseAssignment.groupBy({
      by: ['subscriptionId', 'planId'],
      where: {
        subscriptionId: { in: [...subscriptionIds] },
        validFrom: { lte: date },
        OR: [{ validUntil: null }, { validUntil: { gt: date } }],
      },
      _count: { _all: true },
    });

    return new Map(
      rows
        .filter((row): row is typeof row & { subscriptionId: string } => row.subscriptionId !== null)
        .map((row) => [`${row.subscriptionId}:${row.planId}`, row._count._all]),
    );
  }

  /** The assignments of the subscription that have not ended and have not failed as of `day` (a future start included). */
  async countHolding(subscriptionId: string, day: BusinessDate, tx?: DbTx): Promise<number> {
    return (tx ?? this.prisma).licenseAssignment.count({ where: { subscriptionId, ...HOLDING(day) } });
  }

  /** How many seats each of these purchases has held as of `day` (`HOLDING`: a future start and a service account included), one statement. */
  async countHoldingOfSubscriptions(
    ids: readonly string[],
    day: BusinessDate,
    tx?: DbTx,
  ): Promise<Map<string, number>> {
    if (ids.length === 0) return new Map();
    const rows = await (tx ?? this.prisma).licenseAssignment.groupBy({
      by: ['subscriptionId'],
      where: { subscriptionId: { in: [...ids] }, ...HOLDING(day) },
      _count: { _all: true },
    });

    return new Map(rows.flatMap((row) => (row.subscriptionId === null ? [] : [[row.subscriptionId, row._count._all]])));
  }

  /**
   * The seats of these purchases held as of `day` (`HOLDING`), by the person who holds each or answers for it (a service account) and by
   * the plan of the seat, in one statement: what charges a seat to the department of its holder (`QĐ-103k`) at the price of its plan.
   */
  async countHoldingByHolder(
    ids: readonly string[],
    day: BusinessDate,
    tx?: DbTx,
  ): Promise<{ subscriptionId: string; planId: string; employeeId: string; seats: number }[]> {
    if (ids.length === 0) return [];
    const rows = await (tx ?? this.prisma).licenseAssignment.groupBy({
      by: ['subscriptionId', 'planId', 'employeeId'],
      where: { subscriptionId: { in: [...ids] }, ...HOLDING(day), ...NOT_PENDING_IN_PLACE },
      _count: { _all: true },
      orderBy: [{ subscriptionId: 'asc' }, { planId: 'asc' }, { employeeId: 'asc' }],
    });

    return rows.flatMap((r) =>
      r.subscriptionId === null
        ? []
        : [{ subscriptionId: r.subscriptionId, planId: r.planId, employeeId: r.employeeId, seats: r._count._all }],
    );
  }

  /** Which of these ids have an assignment that has not ended and has not failed as of `day`, in one statement. */
  async subscriptionIdsHolding(ids: readonly string[], day: BusinessDate, tx?: DbTx): Promise<Set<string>> {
    if (ids.length === 0) return new Set();
    const rows = await (tx ?? this.prisma).licenseAssignment.findMany({
      where: { subscriptionId: { in: [...ids] }, ...HOLDING(day) },
      select: { subscriptionId: true },
      distinct: ['subscriptionId'],
    });

    return new Set(rows.flatMap((row) => (row.subscriptionId === null ? [] : [row.subscriptionId])));
  }

  /** The assignments of these plan ids that have not ended and have not failed as of `day`, by start then id. */
  async holdingOfPlans(
    planIds: readonly string[],
    day: BusinessDate,
    take: number,
    tx?: DbTx,
  ): Promise<{ items: AssignmentRecord[]; byPlan: { planId: string; count: number }[] }> {
    if (planIds.length === 0) return { items: [], byPlan: [] };
    const db = tx ?? this.prisma;
    const where = { planId: { in: [...planIds] }, ...HOLDING(day) };
    const rows = await db.licenseAssignment.findMany({ where, orderBy: [{ validFrom: 'asc' }, { id: 'asc' }], take });
    const groups = await db.licenseAssignment.groupBy({
      by: ['planId'],
      where,
      _count: { _all: true },
      orderBy: { planId: 'asc' },
    });

    return {
      items: rows.map(toRecord),
      byPlan: groups.map((group) => ({ planId: group.planId, count: group._count._all })),
    };
  }

  /**
   * The seats a person holds on `day` among these plan ids, oldest first then by id, with the total, from one snapshot
   * (`API-LIST-DETAIL.1`): one page and one count, never the whole set.
   */
  async pageHeldOfPlans(
    employeeId: string,
    planIds: readonly string[],
    day: BusinessDate,
    skip: number,
    take: number,
    tx?: DbTx,
  ): Promise<{ items: AssignmentRecord[]; total: number }> {
    if (planIds.length === 0) return { items: [], total: 0 };
    const where: Prisma.LicenseAssignmentWhereInput = {
      employeeId,
      kind: 'PERSONAL',
      planId: { in: [...planIds] },
      validFrom: { lte: toDateColumn(day) },
      ...HOLDING(day),
      ...NOT_PENDING_IN_PLACE,
    };
    const read = async (client: DbTx) => {
      const rows = await client.licenseAssignment.findMany({
        where,
        orderBy: [{ validFrom: 'asc' }, { id: 'asc' }],
        skip,
        take,
      });
      const total = await client.licenseAssignment.count({ where });

      return { items: rows.map(toRecord), total };
    };

    if (tx) return read(tx);

    return this.prisma.$transaction(read, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  }

  /** How many different people hold an assignment of these plan ids that has not ended and has not failed. */
  async countHoldersOfPlans(planIds: readonly string[], day: BusinessDate): Promise<number> {
    if (planIds.length === 0) return 0;
    const where = { planId: { in: [...planIds] }, ...HOLDING(day) };
    return (await this.prisma.licenseAssignment.groupBy({ by: ['employeeId'], where })).length;
  }

  /** Who holds a seat on `day`, with the number of assignments each holds (a service account counts as a seat). */
  async openHolders(day: BusinessDate): Promise<{ employeeId: string; seats: number }[]> {
    const date = toDateColumn(day);
    const groups = await this.prisma.licenseAssignment.groupBy({
      by: ['employeeId'],
      where: {
        validFrom: { lte: date },
        OR: [{ validUntil: null }, { validUntil: { gt: date } }],
        ...NOT_PENDING_IN_PLACE,
      },
      _count: { _all: true },
    });
    return groups.map((group) => ({ employeeId: group.employeeId, seats: group._count._all }));
  }

  /** The service accounts a department owns that are open on `day` or will be: the first `take` and how many in all. */
  async ownedServiceAccounts(
    departmentId: string,
    day: BusinessDate,
    take: number,
    tx?: DbTx,
  ): Promise<{ items: { assignmentId: string; accountIdentifier: string }[]; total: number }> {
    const db = tx ?? this.prisma;
    const where: Prisma.LicenseAssignmentWhereInput = {
      kind: 'SERVICE',
      owningDepartmentId: departmentId,
      failedAt: null,
      cancelledAt: null,
      OR: [{ validUntil: null }, { validUntil: { gt: toDateColumn(day) } }],
    };
    const rows = await db.licenseAssignment.findMany({
      where,
      select: { id: true, accountIdentifier: true },
      orderBy: [{ validFrom: 'asc' }, { id: 'asc' }],
      take,
    });
    const total = await db.licenseAssignment.count({ where });

    return { items: rows.map((row) => ({ assignmentId: row.id, accountIdentifier: row.accountIdentifier })), total };
  }

  /** How many assignments came from the baseline import. */
  countBaseline(): Promise<number> {
    return this.prisma.licenseAssignment.count({ where: { source: 'BASELINE' } });
  }

  /** One page of assignments by start date then id, and the total for the same filter, from one snapshot. */
  async page(filter: AssignmentListFilter): Promise<{ items: AssignmentRecord[]; total: number }> {
    const where: Prisma.LicenseAssignmentWhereInput = {
      ...(filter.subscriptionId ? { subscriptionId: filter.subscriptionId } : {}),
      ...(filter.planId ? { planId: filter.planId } : {}),
      ...(filter.employeeId ? { employeeId: filter.employeeId } : {}),
      ...(filter.source ? { source: filter.source } : {}),
      ...(filter.kind ? { kind: filter.kind } : {}),
      ...(filter.holdingOn ? HOLDING(filter.holdingOn) : {}),
    };

    return this.prisma.$transaction(
      async (tx) => {
        const rows = await tx.licenseAssignment.findMany({
          where,
          select: RECORD_SELECT,
          orderBy: [{ validFrom: 'asc' }, { id: 'asc' }],
          skip: filter.skip,
          take: filter.take,
        });

        return { items: rows.map(toRecord), total: await tx.licenseAssignment.count({ where }) };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  /** Effective PERSONAL holdings in one read, with a separate result for each request/beneficiary key. */
  async personalHoldingsIn(
    pairs: readonly { key: string; employeeId: string; planIds: readonly string[] }[],
    day: BusinessDate,
    tx?: DbTx,
  ): Promise<Map<string, string[]>> {
    const result = new Map(pairs.map((pair) => [pair.key, [] as string[]]));
    const eligible = pairs.filter((pair) => pair.planIds.length > 0);
    if (eligible.length === 0) return result;
    const rows = await (tx ?? this.prisma).licenseAssignment.findMany({
      where: {
        kind: 'PERSONAL',
        validFrom: { lte: toDateColumn(day) },
        ...HOLDING(day),
        ...NOT_PENDING_IN_PLACE,
        AND: [{ OR: eligible.map((pair) => ({ employeeId: pair.employeeId, planId: { in: [...pair.planIds] } })) }],
      },
      select: { employeeId: true, planId: true },
      orderBy: [{ employeeId: 'asc' }, { planId: 'asc' }],
    });
    for (const pair of eligible) {
      const candidates = new Set(pair.planIds);
      result.set(pair.key, [
        ...new Set(
          rows
            .filter((row) => row.employeeId === pair.employeeId && candidates.has(row.planId))
            .map((row) => row.planId),
        ),
      ]);
    }
    return result;
  }

  findPendingInPlaceSwitchForSource = inPlaceQueries.findPendingInPlaceSwitchForSource;
  findLivePersonalConflictExcluding = inPlaceQueries.findLivePersonalConflictExcluding;
  findLiveAccountConflictExcluding = inPlaceQueries.findLiveAccountConflictExcluding;
  findPendingInPlaceByEmployee = inPlaceQueries.findPendingInPlaceByEmployee;
  findPendingInPlaceByAccount = inPlaceQueries.findPendingInPlaceByAccount;
  recordInPlaceSwitch = inPlaceQueries.recordInPlaceSwitchRow;
}
