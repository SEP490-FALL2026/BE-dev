import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';

/** The spend step of the spending approver; the review step of Finance is retired (`QĐ-97c`) and its old rows are not read here. */
export type SpendStepKind = 'SPEND_APPROVAL';
export type SpendStepState = 'PENDING' | 'WAITING' | 'APPROVED' | 'REJECTED' | 'COMPLETED' | 'CLOSED';

/** The row of the routing table of `US-05-03` that gave the step: none, the roles name the holder. */
const NOT_ROUTED = 9;

export interface SpendStepRecord {
  id: string;
  requestId: string;
  kind: SpendStepKind;
  sequence: number;
  state: SpendStepState;
  assigneeEmployeeId: string | null;
  waitingReason: string | null;
  samePersonAsSpend: boolean;
  slaWorkingDays: number;
  createdAt: Date;
  assignedAt: Date | null;
  decidedAt: Date | null;
}

export interface NewSpendStep {
  requestId: string;
  kind: SpendStepKind;
  /** Null when nobody valid holds it: the step waits and says why. */
  assigneeEmployeeId: string | null;
  waitingReason: string | null;
  slaWorkingDays: number;
  now: Date;
}

const toRecord = (row: {
  id: string;
  requestId: string;
  kind: string;
  sequence: number;
  state: string;
  assigneeEmployeeId: string | null;
  waitingReason: string | null;
  samePersonAsSpend: boolean;
  slaWorkingDays: number;
  createdAt: Date;
  assignedAt: Date | null;
  decidedAt: Date | null;
}): SpendStepRecord => ({
  id: row.id,
  requestId: row.requestId,
  kind: 'SPEND_APPROVAL',
  sequence: row.sequence,
  state: row.state as SpendStepState,
  assigneeEmployeeId: row.assigneeEmployeeId,
  waitingReason: row.waitingReason,
  samePersonAsSpend: row.samePersonAsSpend,
  slaWorkingDays: row.slaWorkingDays,
  createdAt: row.createdAt,
  assignedAt: row.assignedAt,
  decidedAt: row.decidedAt,
});

/**
 * The spend step of the spending approver in `access_request_steps`, which the other repos of the module do not know. At most one is
 * open for a request, and the database refuses a second.
 */
@Injectable()
export class SpendStepRepo {
  constructor(private readonly prisma: PrismaService) {}

  /** Opens a step after the ones the request has. */
  async open(tx: DbTx, input: NewSpendStep): Promise<SpendStepRecord> {
    const last = await tx.accessRequestStep.aggregate({
      where: { requestId: input.requestId },
      _max: { sequence: true },
    });
    const held = input.assigneeEmployeeId !== null;
    const row = await tx.accessRequestStep.create({
      data: {
        requestId: input.requestId,
        kind: input.kind,
        sequence: (last._max.sequence ?? 0) + 1,
        state: held ? 'PENDING' : 'WAITING',
        assigneeEmployeeId: input.assigneeEmployeeId,
        routingRow: NOT_ROUTED,
        waitingReason: held ? null : input.waitingReason,
        samePersonAsSpend: false,
        slaWorkingDays: input.slaWorkingDays,
        createdAt: input.now,
        assignedAt: held ? input.now : null,
      },
    });

    return toRecord(row);
  }

  /** The step of this kind that is open (held or waiting), if any. */
  async findOpen(requestId: string, kind: SpendStepKind, tx?: DbTx): Promise<SpendStepRecord | null> {
    const row = await (tx ?? this.prisma).accessRequestStep.findFirst({
      where: { requestId, kind, state: { in: ['PENDING', 'WAITING'] } },
    });

    return row ? toRecord(row) : null;
  }

  /** Whether any step of the request is open (held or waiting), whatever its kind. */
  async hasOpenStep(requestId: string, tx?: DbTx): Promise<boolean> {
    const row = await (tx ?? this.prisma).accessRequestStep.findFirst({
      where: { requestId, state: { in: ['PENDING', 'WAITING'] } },
      select: { id: true },
    });

    return row !== null;
  }

  /** The newest step of this kind, open or not. */
  async findLatest(requestId: string, kind: SpendStepKind, tx?: DbTx): Promise<SpendStepRecord | null> {
    const row = await (tx ?? this.prisma).accessRequestStep.findFirst({
      where: { requestId, kind },
      orderBy: { sequence: 'desc' },
    });

    return row ? toRecord(row) : null;
  }

  /**
   * Ends a step without approving or refusing it. A step that is completed was held by the person who completes it: one that
   * waited for a holder is taken by them. A closed step keeps whoever held it, which may be nobody.
   */
  async end(tx: DbTx, step: SpendStepRecord, state: 'COMPLETED' | 'CLOSED', employeeId: string | null, now: Date) {
    const takenBy = step.assigneeEmployeeId ?? (state === 'COMPLETED' ? employeeId : null);
    await tx.accessRequestStep.update({
      where: { id: step.id },
      data: {
        state,
        decidedAt: now,
        waitingReason: null,
        assigneeEmployeeId: takenBy,
        assignedAt: step.assignedAt ?? (takenBy === null ? null : now),
      },
    });
  }

  /**
   * Closes every step of the request that is still open, whatever its kind: the request ended without them being decided
   * (`US-05-08`). A closed step keeps whoever held it, which may be nobody.
   */
  async closeAllOpen(tx: DbTx, requestId: string, now: Date): Promise<void> {
    await tx.accessRequestStep.updateMany({
      where: { requestId, state: { in: ['PENDING', 'WAITING'] } },
      data: { state: 'CLOSED', decidedAt: now, waitingReason: null },
    });
  }

  /**
   * Closes the open need steps of a request for a group that no person waits on any more: everybody of the step was withdrawn or
   * left out, so there is nothing for its holder to decide and nothing to remind them of (`US-05-17`).
   */
  async closeNeedStepsWithoutPeople(tx: DbTx, requestId: string, now: Date): Promise<void> {
    await tx.$executeRaw`
      UPDATE access_request_steps s
         SET state = 'CLOSED'::"AccessRequestStepState", decided_at = ${now}, waiting_reason = NULL
       WHERE s.request_id = ${requestId}::uuid AND s.kind = 'NEED' AND s.state IN ('PENDING', 'WAITING')
         AND EXISTS (SELECT 1 FROM access_request_lines l WHERE l.need_step_id = s.id)
         AND NOT EXISTS (SELECT 1 FROM access_request_lines l WHERE l.need_step_id = s.id AND l.state = 'AWAITING_NEED')`;
  }

  /** The spend steps given to a person that are open (`PENDING`), oldest first, with what the queue of the approver shows. */
  async pageOpenSpendOf(employeeId: string, skip: number, take: number) {
    const where = openSpendWhere(employeeId);
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.accessRequestStep.findMany({
        where,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        skip,
        take,
        select: {
          id: true,
          requestId: true,
          createdAt: true,
          slaWorkingDays: true,
          samePersonAsSpend: true,
          request: {
            select: {
              planId: true,
              switchFromAssignmentId: true,
              costCenterId: true,
              requesterEmployeeId: true,
              routingMode: true,
              oneStepReason: true,
              amountMinor: true,
              amountCurrency: true,
              budgetYear: true,
              nextYearAmountMinor: true,
              offPlan: true,
              type: true,
              beneficiaries: { select: { employeeId: true }, orderBy: { position: 'asc' }, take: 1 },
              _count: { select: { beneficiaries: true } },
            },
          },
        },
      }),
      this.prisma.accessRequestStep.count({ where }),
    ]);

    return { rows, total };
  }

  /**
   * The first `take` spend steps the queue of the approver holds for the person, the earliest given first (`id` breaks ties), with
   * the whole reason of each request, and how many there are in all. Reads only; takes no row lock.
   */
  async firstGivenOpenSpendOf(employeeId: string, take: number, tx?: DbTx) {
    const client = tx ?? this.prisma;
    const where = openSpendWhere(employeeId);

    return {
      rows: await client.accessRequestStep.findMany({
        where,
        orderBy: [{ assignedAt: 'asc' }, { id: 'asc' }],
        take,
        select: {
          id: true,
          requestId: true,
          assignedAt: true,
          request: {
            select: {
              type: true,
              planId: true,
              businessReason: true,
              termMonths: true,
              amountMinor: true,
              amountCurrency: true,
              beneficiaries: { select: { employeeId: true }, orderBy: { position: 'asc' }, take: 1 },
              _count: { select: { beneficiaries: true } },
            },
          },
        },
      }),
      total: await client.accessRequestStep.count({ where }),
    };
  }

  /** Which of the steps are spend steps the queue of the approver holds for the person now. */
  async openSpendAmong(employeeId: string, stepIds: readonly string[], tx?: DbTx): Promise<string[]> {
    if (stepIds.length === 0) return [];
    const rows = await (tx ?? this.prisma).accessRequestStep.findMany({
      where: { ...openSpendWhere(employeeId), id: { in: [...stepIds] } },
      select: { id: true },
    });

    return rows.map((row) => row.id);
  }

  /** All open spend steps assigned to `employeeId`, oldest assigned first, for the spending-approver dashboard. */
  async openSpendOverview(employeeId: string) {
    return this.prisma.accessRequestStep.findMany({
      where: openSpendWhere(employeeId),
      orderBy: [{ assignedAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        requestId: true,
        createdAt: true,
        assignedAt: true,
        slaWorkingDays: true,
        request: {
          select: {
            type: true,
            budgetYear: true,
            amountMinor: true,
            amountCurrency: true,
          },
        },
      },
    });
  }
}

/** The spend steps that wait for a person: given to them and pending. One filter for the queue, its summary and its check. */
function openSpendWhere(employeeId: string) {
  return { kind: 'SPEND_APPROVAL' as const, assigneeEmployeeId: employeeId, state: 'PENDING' as const };
}
