import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AdjustmentRequestDirection, AdjustmentRequestState } from './budget-adjustment.types';

export interface NewAdjustmentRequest {
  organizationId: string;
  year: number;
  costCenterId: string;
  direction: AdjustmentRequestDirection;
  /** The Cost Center a GIVE would move to; null for an ASK. */
  counterpartCostCenterId: string | null;
  amountMinor: bigint;
  currency: string;
  reason: string;
  requestedByEmployeeId: string;
  requestedAt: Date;
}

export interface AdjustmentRequestRecord extends NewAdjustmentRequest {
  id: string;
  state: AdjustmentRequestState;
  answeredByEmployeeId: string | null;
  answeredAt: Date | null;
  declineReason: string | null;
  adjustmentId: string | null;
}

/** How Finance answers a request: with the transfer made from it, or with the reason it is declined. */
export type AdjustmentRequestAnswer =
  { state: 'TRANSFERRED'; adjustmentId: string } | { state: 'DECLINED'; declineReason: string };

export interface AdjustmentRequestFilter {
  organizationId: string;
  year?: number;
  state?: AdjustmentRequestState;
  direction?: AdjustmentRequestDirection;
  /** Only the requests of these Cost Centers; undefined reads them all. */
  costCenterIds?: readonly string[];
  skip: number;
  take: number;
}

const toRecord = (row: Prisma.BudgetAdjustmentRequestGetPayload<object>): AdjustmentRequestRecord => ({
  ...row,
  direction: row.direction as AdjustmentRequestDirection,
  state: row.state as AdjustmentRequestState,
});

/** All the SQL of the requests of the heads for a transfer (budget-review-v2 R2): written once, answered once. */
@Injectable()
export class BudgetAdjustmentRequestRepo {
  constructor(private readonly prisma: PrismaService) {}

  async insert(tx: DbTx, input: NewAdjustmentRequest): Promise<AdjustmentRequestRecord> {
    return toRecord(await tx.budgetAdjustmentRequest.create({ data: { ...input, state: 'SUBMITTED' } }));
  }

  /** The request of the Cost Center and year that waits for Finance, if any: at most one. */
  async openOf(tx: DbTx, costCenterId: string, year: number): Promise<AdjustmentRequestRecord | null> {
    const row = await tx.budgetAdjustmentRequest.findFirst({ where: { costCenterId, year, state: 'SUBMITTED' } });

    return row ? toRecord(row) : null;
  }

  /** The request with its row locked until the transaction ends: what two answers of one request take turns on. */
  async lockById(tx: DbTx, id: string): Promise<AdjustmentRequestRecord | null> {
    const locked = await tx.$queryRaw<
      { id: string }[]
    >`SELECT id FROM budget_adjustment_requests WHERE id = ${id}::uuid FOR UPDATE`;
    if (locked.length === 0) return null;
    const row = await tx.budgetAdjustmentRequest.findUnique({ where: { id } });

    return row ? toRecord(row) : null;
  }

  /** Writes the answer of a request the caller holds the lock of and found SUBMITTED. */
  async answer(
    tx: DbTx,
    id: string,
    answer: AdjustmentRequestAnswer,
    by: { employeeId: string; at: Date },
  ): Promise<AdjustmentRequestRecord> {
    return toRecord(
      await tx.budgetAdjustmentRequest.update({
        where: { id, state: 'SUBMITTED' },
        data: { ...answer, answeredByEmployeeId: by.employeeId, answeredAt: by.at },
      }),
    );
  }

  /** One page, the latest asked first, and how many there are. */
  async page(filter: AdjustmentRequestFilter): Promise<{ items: AdjustmentRequestRecord[]; total: number }> {
    const where: Prisma.BudgetAdjustmentRequestWhereInput = {
      organizationId: filter.organizationId,
      ...(filter.year === undefined ? {} : { year: filter.year }),
      ...(filter.state === undefined ? {} : { state: filter.state }),
      ...(filter.direction === undefined ? {} : { direction: filter.direction }),
      ...(filter.costCenterIds === undefined ? {} : { costCenterId: { in: [...filter.costCenterIds] } }),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.budgetAdjustmentRequest.findMany({
        where,
        orderBy: [{ requestedAt: 'desc' }, { id: 'desc' }],
        skip: filter.skip,
        take: filter.take,
      }),
      this.prisma.budgetAdjustmentRequest.count({ where }),
    ]);

    return { items: rows.map(toRecord), total };
  }
}
