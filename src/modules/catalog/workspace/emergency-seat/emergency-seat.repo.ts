import { Injectable } from '@nestjs/common';
import { fromDateColumn, toDateColumn, type BusinessDate } from '../../../../core/business-date';
import { Prisma } from '../../../../generated/prisma/client';
import type { EmergencySeatEndReason } from '../../../../generated/prisma/enums';
import { PrismaService } from '../../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { EmergencyLine, EmergencyPeriod, EmergencySegment } from './emergency-seat.policy';

type CountMode = { on: BusinessDate } | { notEndedOn: BusinessDate };
type ResumableScope = { lineIds: readonly string[] } | { subscriptionIds: readonly string[] } | { workspaceId: string };

interface ResumableSeat {
  id: string;
  organizationId: string;
  workspaceId: string;
  subscriptionLineId: string;
  subscriptionId: string;
  planId: string;
  validFrom: BusinessDate;
  validUntil: BusinessDate;
}

function resumableSeatsQuery(scope: Prisma.Sql) {
  return Prisma.sql`
    SELECT e.* FROM workspace_emergency_seats e
    JOIN subscription_lines l ON l.id = e.subscription_line_id
    JOIN workspaces w ON w.id = e.workspace_id
    WHERE ${scope}
      AND e.valid_until > e.valid_from
      AND e.end_reason = 'LINE_CLOSED'
      AND l.closed_reason = 'ENDED'
      AND e.valid_until = l.closed_on + 1
      AND l.workspace_id = w.id
      AND w.emergency_occupies_seat AND w.emergency_identity IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM workspace_emergency_seats newer
        WHERE newer.workspace_id = w.id AND newer.id <> e.id
          AND newer.valid_from >= e.valid_until AND newer.created_at > e.created_at
      )`;
}

const LINE_SELECT = {
  id: true,
  subscriptionId: true,
  planId: true,
  workspaceId: true,
  ledgerOpenedOn: true,
  closedOn: true,
  plan: { select: { provisioningType: true } },
  subscription: { select: { startDate: true, endDate: true, status: true, kind: true } },
} as const;

function lineOf(row: Prisma.SubscriptionLineGetPayload<{ select: typeof LINE_SELECT }>): EmergencyLine {
  return {
    id: row.id,
    subscriptionId: row.subscriptionId,
    planId: row.planId,
    workspaceId: row.workspaceId,
    ledgerOpenedOn: row.ledgerOpenedOn && fromDateColumn(row.ledgerOpenedOn),
    closedOn: row.closedOn && fromDateColumn(row.closedOn),
    provisioningType: row.plan.provisioningType,
    period: {
      ...row.subscription,
      startDate: row.subscription.startDate && fromDateColumn(row.subscription.startDate),
      endDate: row.subscription.endDate && fromDateColumn(row.subscription.endDate),
    },
  };
}

@Injectable()
export class EmergencySeatRepo {
  constructor(private readonly prisma: PrismaService) {}

  async getEmergencyAccountsHeldBy(employeeIds: readonly string[], tx?: DbTx) {
    if (employeeIds.length === 0) return [];
    const rows = await (tx ?? this.prisma).workspace.findMany({
      where: { emergencyHolderEmployeeId: { in: [...employeeIds] }, emergencyIdentity: { not: null } },
      select: { id: true, name: true, emergencyHolderEmployeeId: true },
      orderBy: { id: 'asc' },
    });
    return rows.flatMap((row) =>
      row.emergencyHolderEmployeeId === null
        ? []
        : [
            {
              employeeId: row.emergencyHolderEmployeeId,
              workspaceId: row.id,
              workspaceName: row.name,
            },
          ],
    );
  }

  count(subscriptionIds: readonly string[], mode: CountMode, tx?: DbTx) {
    const seats = (tx ?? this.prisma).workspaceEmergencySeat;
    const scope =
      'on' in mode
        ? {
            validFrom: { lte: toDateColumn(mode.on) },
            OR: [{ validUntil: null }, { validUntil: { gt: toDateColumn(mode.on) } }],
          }
        : {
            OR: [
              { validUntil: null },
              {
                AND: [
                  { validUntil: { gt: toDateColumn(mode.notEndedOn) } },
                  { validUntil: { gt: seats.fields.validFrom } },
                ],
              },
            ],
          };
    return seats.groupBy({
      by: ['subscriptionId', 'planId'],
      where: { subscriptionId: { in: [...subscriptionIds] }, ...scope },
      _count: { _all: true },
    });
  }

  resumableSeats(scope: ResumableScope, tx?: DbTx): Promise<ResumableSeat[]> {
    const filter =
      'workspaceId' in scope
        ? Prisma.sql`e.workspace_id = ${scope.workspaceId}::uuid`
        : 'lineIds' in scope
          ? Prisma.sql`e.subscription_line_id = ANY(${[...scope.lineIds]}::uuid[])`
          : Prisma.sql`e.subscription_id = ANY(${[...scope.subscriptionIds]}::uuid[])`;
    return (tx ?? this.prisma).$queryRaw<ResumableSeat[]>`
      SELECT id, organization_id AS "organizationId", workspace_id AS "workspaceId",
             subscription_line_id AS "subscriptionLineId", subscription_id AS "subscriptionId", plan_id AS "planId",
             valid_from::text AS "validFrom", valid_until::text AS "validUntil"
      FROM (${resumableSeatsQuery(filter)}) resumable ORDER BY id`;
  }

  countToCarry(subscriptionIds: readonly string[], tx?: DbTx) {
    const scope = Prisma.sql`e.subscription_id = ANY(${[...subscriptionIds]}::uuid[])`;
    const resumable = resumableSeatsQuery(Prisma.sql`${scope} AND NOT EXISTS (
      SELECT 1 FROM subscriptions next WHERE next.renewed_from_id = e.subscription_id
    )`);
    return (tx ?? this.prisma).$queryRaw<{ subscriptionId: string; planId: string; count: number }[]>`
      SELECT subscription_id AS "subscriptionId", plan_id AS "planId", count(*)::int AS count
      FROM (
        SELECT subscription_id, plan_id FROM workspace_emergency_seats e WHERE ${scope} AND valid_until IS NULL
        UNION ALL
        SELECT subscription_id, plan_id FROM (${resumable}) resumable
      ) carry GROUP BY subscription_id, plan_id`;
  }

  async insertReleaseMark(
    tx: DbTx,
    seat: ResumableSeat,
    reason: 'TURNED_OFF' | 'ACCOUNT_REMOVED' | 'WORKSPACE_CHANGED',
  ): Promise<void> {
    await tx.$executeRaw`INSERT INTO workspace_emergency_seats
      (organization_id, workspace_id, subscription_line_id, subscription_id, plan_id,
       valid_from, valid_until, end_reason, ended_at, created_at)
      SELECT organization_id, workspace_id, subscription_line_id, subscription_id, plan_id,
             ${seat.validUntil}::date, ${seat.validUntil}::date, ${reason}::"EmergencySeatEndReason", now(),
             GREATEST(clock_timestamp(), created_at + interval '1 microsecond')
      FROM workspace_emergency_seats WHERE id = ${seat.id}::uuid`;
  }

  intervals(
    subscriptionIds: readonly string[] | 'ALL',
    from: BusinessDate,
    untilExclusive: BusinessDate | null,
    tx?: DbTx,
  ) {
    const seats = (tx ?? this.prisma).workspaceEmergencySeat;
    return seats.findMany({
      where: {
        ...(subscriptionIds === 'ALL' ? {} : { subscriptionId: { in: [...subscriptionIds] } }),
        ...(untilExclusive === null ? {} : { validFrom: { lt: toDateColumn(untilExclusive) } }),
        OR: [
          { validUntil: null },
          { AND: [{ validUntil: { gt: toDateColumn(from) } }, { validUntil: { gt: seats.fields.validFrom } }] },
        ],
      },
      select: {
        id: true,
        workspaceId: true,
        subscriptionLineId: true,
        subscriptionId: true,
        planId: true,
        validFrom: true,
        validUntil: true,
      },
    });
  }

  async currentOf(workspaceIds: readonly string[], today: BusinessDate, tx?: DbTx) {
    const seats = (tx ?? this.prisma).workspaceEmergencySeat;
    const rows = await seats.findMany({
      where: {
        workspaceId: { in: [...workspaceIds] },
        OR: [
          { validUntil: null },
          { AND: [{ validUntil: { gt: toDateColumn(today) } }, { validUntil: { gt: seats.fields.validFrom } }] },
        ],
      },
      select: {
        id: true,
        workspaceId: true,
        subscriptionLineId: true,
        subscriptionId: true,
        planId: true,
        validFrom: true,
        validUntil: true,
        endReason: true,
        line: { select: { plan: { select: { name: true } } } },
      },
      orderBy: [{ validFrom: 'asc' }, { id: 'asc' }],
    });
    return rows.map(({ line, ...row }) => ({
      ...row,
      planName: line.plan.name,
      validFrom: fromDateColumn(row.validFrom),
      validUntil: row.validUntil && fromDateColumn(row.validUntil),
    }));
  }

  async line(tx: DbTx, id: string): Promise<EmergencyLine | null> {
    const row = await tx.subscriptionLine.findUnique({ where: { id }, select: LINE_SELECT });
    return row ? lineOf(row) : null;
  }

  async chain(tx: DbTx, periods: readonly string[], planIds: readonly string[]) {
    const ids = periods.length === 0 ? [] : await this.connectedPeriods(tx, periods);
    const rows = await tx.subscription.findMany({
      where: { id: { in: ids } },
      select: { id: true, startDate: true, endDate: true, status: true, renewedBy: { select: { id: true } } },
    });
    const lines = await tx.subscriptionLine.findMany({
      where: { subscriptionId: { in: ids }, planId: { in: [...planIds] } },
      select: LINE_SELECT,
    });
    return {
      periods: new Map<string, EmergencyPeriod>(
        rows.map((row) => [
          row.id,
          {
            startDate: row.startDate && fromDateColumn(row.startDate),
            endDate: row.endDate && fromDateColumn(row.endDate),
            status: row.status,
            renewedById: row.renewedBy?.id ?? null,
          },
        ]),
      ),
      lines: new Map(lines.map((row) => [`${row.subscriptionId}:${row.planId}`, lineOf(row)])),
    };
  }

  private async connectedPeriods(tx: DbTx, periods: readonly string[]): Promise<string[]> {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      WITH RECURSIVE chain(id) AS (
        SELECT unnest(${[...periods]}::uuid[])
        UNION
        SELECT neighbor.id FROM chain c JOIN subscriptions s ON s.id = c.id
          CROSS JOIN LATERAL (
            SELECT s.renewed_from_id AS id WHERE s.renewed_from_id IS NOT NULL
            UNION ALL SELECT n.id FROM subscriptions n WHERE n.renewed_from_id = s.id
          ) neighbor
      ) SELECT id FROM chain`;
    return rows.map((row) => row.id);
  }

  async lockChain(tx: DbTx, periods: readonly string[], lines: readonly string[]): Promise<void> {
    if (periods.length > 0)
      await tx.$queryRaw`SELECT id FROM subscriptions WHERE id = ANY(${[...periods]}::uuid[]) ORDER BY id FOR UPDATE`;
    if (lines.length > 0)
      await tx.$queryRaw`SELECT id FROM subscription_lines WHERE id = ANY(${[...lines]}::uuid[]) ORDER BY id FOR UPDATE`;
  }

  async lockWorkspaceSeats(
    tx: DbTx,
    workspaceId: string,
    today: BusinessDate,
    resumableIds: readonly string[],
  ): Promise<void> {
    await tx.$queryRaw`SELECT id FROM workspace_emergency_seats WHERE workspace_id = ${workspaceId}::uuid
      AND (valid_until IS NULL OR valid_until > GREATEST(valid_from, ${today}::date)
           OR id = ANY(${[...resumableIds]}::uuid[])) ORDER BY id FOR UPDATE`;
  }

  async lockSeatsOfLines(
    tx: DbTx,
    lineIds: readonly string[],
    day: BusinessDate,
    resumableIds: readonly string[] = [],
  ) {
    if (lineIds.length === 0) return [];
    const locked = await tx.$queryRaw<{ id: string; endedAt: string | null }[]>`
      SELECT id, ended_at::text AS "endedAt" FROM workspace_emergency_seats
      WHERE subscription_line_id = ANY(${[...lineIds]}::uuid[])
        AND (valid_until IS NULL OR valid_until > GREATEST(valid_from, ${day}::date)
             OR id = ANY(${[...resumableIds]}::uuid[])) ORDER BY id FOR UPDATE`;
    const endedAt = new Map(locked.map((row) => [row.id, row.endedAt]));
    const rows = await tx.workspaceEmergencySeat.findMany({
      where: { id: { in: locked.map((row) => row.id) } },
      orderBy: { id: 'asc' },
      include: {
        line: { select: { workspaceId: true, plan: { select: { id: true, applicationId: true } } } },
        workspace: { select: { responsibleItAdminEmployeeId: true } },
      },
    });
    return rows.map((row) => ({
      ...row,
      validFrom: fromDateColumn(row.validFrom),
      validUntil: row.validUntil && fromDateColumn(row.validUntil),
      endedAt: endedAt.get(row.id) ?? null,
    }));
  }

  async insertCarried(
    tx: DbTx,
    row: {
      organizationId: string;
      workspaceId: string;
      validUntil: BusinessDate | null;
      endReason: EmergencySeatEndReason | null;
      endedAt: string | null;
    },
    line: EmergencyLine,
    from: BusinessDate,
  ): Promise<void> {
    await tx.$executeRaw`INSERT INTO workspace_emergency_seats
      (organization_id, workspace_id, subscription_line_id, subscription_id, plan_id, valid_from, valid_until, end_reason, ended_at)
      VALUES (${row.organizationId}::uuid, ${row.workspaceId}::uuid, ${line.id}::uuid,
              ${line.subscriptionId}::uuid, ${line.planId}::uuid, ${from}::date,
              ${row.validUntil}::date, ${row.endReason}::"EmergencySeatEndReason", ${row.endedAt}::timestamptz)`;
  }

  async lineFits(
    tx: DbTx,
    input: { lineId: string; from: BusinessDate; untilExclusive: BusinessDate | null },
  ): Promise<boolean> {
    const [row] = await tx.$queryRaw<{ fits: boolean }[]>`SELECT emergency_seat_line_fits(
      ${input.lineId}::uuid, ${input.from}::date, ${input.untilExclusive}::date, 1) AS fits`;
    return row.fits;
  }

  async insert(tx: DbTx, workspace: { id: string; organizationId: string }, segment: EmergencySegment): Promise<void> {
    await tx.$executeRaw`INSERT INTO workspace_emergency_seats
      (organization_id, workspace_id, subscription_line_id, subscription_id, plan_id, valid_from, valid_until, end_reason, ended_at)
      VALUES (${workspace.organizationId}::uuid, ${workspace.id}::uuid, ${segment.line.id}::uuid,
              ${segment.line.subscriptionId}::uuid, ${segment.line.planId}::uuid, ${segment.from}::date,
              ${segment.untilExclusive}::date, ${segment.reason}::"EmergencySeatEndReason",
              CASE WHEN ${segment.untilExclusive}::date IS NULL THEN NULL ELSE now() END)`;
  }

  async end(tx: DbTx, ids: readonly string[], day: BusinessDate, reason: EmergencySeatEndReason): Promise<void> {
    if (ids.length === 0) return;
    await tx.$executeRaw`UPDATE workspace_emergency_seats SET valid_until = GREATEST(valid_from, ${day}::date),
            end_reason = CASE WHEN valid_until IS NULL THEN ${reason}::"EmergencySeatEndReason" ELSE end_reason END,
            ended_at = CASE WHEN valid_until IS NULL THEN now() ELSE ended_at END
      WHERE id = ANY(${[...ids]}::uuid[]) AND (valid_until IS NULL OR valid_until > GREATEST(valid_from, ${day}::date))`;
  }
}
