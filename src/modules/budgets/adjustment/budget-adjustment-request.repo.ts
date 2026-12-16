import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '../../../generated/prisma/client';
import type { NullableJsonColumn } from '../../../infrastructure/database/json-column';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { ProposalFormLines } from '../budget/budget.dto';
import type { AdjustmentRequestDirection, AdjustmentRequestState } from './budget-adjustment.types';

export const ADJUSTMENT_REQUEST_FORM_LINES_CODEC = Symbol('ADJUSTMENT_REQUEST_FORM_LINES_CODEC');

export interface AdjustmentRequestAttachmentRow {
  id: string;
  fileName: string;
  sizeBytes: number;
}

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
  formLines?: ProposalFormLines | null;
}

export interface AdjustmentRequestRecord extends Omit<NewAdjustmentRequest, 'formLines'> {
  id: string;
  state: AdjustmentRequestState;
  answeredByEmployeeId: string | null;
  answeredAt: Date | null;
  declineReason: string | null;
  adjustmentId: string | null;
  formLines: ProposalFormLines | null;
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

const toRecord = (
  row: Prisma.BudgetAdjustmentRequestGetPayload<object>,
  formLines: ProposalFormLines | null,
): AdjustmentRequestRecord => ({
  ...row,
  direction: row.direction as AdjustmentRequestDirection,
  state: row.state as AdjustmentRequestState,
  formLines,
});

/** All the SQL of the requests of the heads for a transfer (budget-review-v2 R2): written once, answered once. */
@Injectable()
export class BudgetAdjustmentRequestRepo {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ADJUSTMENT_REQUEST_FORM_LINES_CODEC) private readonly formLines: NullableJsonColumn<ProposalFormLines>,
  ) {}

  private recordOf(row: Prisma.BudgetAdjustmentRequestGetPayload<object>): AdjustmentRequestRecord {
    return toRecord(row, this.formLines.decode(row.formLines));
  }

  async insert(tx: DbTx, input: NewAdjustmentRequest): Promise<AdjustmentRequestRecord> {
    const { formLines, ...rest } = input;
    return this.recordOf(
      await tx.budgetAdjustmentRequest.create({
        data: { ...rest, formLines: this.formLines.encode(formLines ?? null), state: 'SUBMITTED' },
      }),
    );
  }

  /** The request of the Cost Center and year that waits for Finance, if any: at most one. */
  async openOf(tx: DbTx, costCenterId: string, year: number): Promise<AdjustmentRequestRecord | null> {
    const row = await tx.budgetAdjustmentRequest.findFirst({ where: { costCenterId, year, state: 'SUBMITTED' } });

    return row ? this.recordOf(row) : null;
  }

  /** The request with its row locked until the transaction ends: what two answers of one request take turns on. */
  async lockById(tx: DbTx, id: string): Promise<AdjustmentRequestRecord | null> {
    const locked = await tx.$queryRaw<
      { id: string }[]
    >`SELECT id FROM budget_adjustment_requests WHERE id = ${id}::uuid FOR UPDATE`;
    if (locked.length === 0) return null;
    const row = await tx.budgetAdjustmentRequest.findUnique({ where: { id } });

    return row ? this.recordOf(row) : null;
  }

  /** Writes the answer of a request the caller holds the lock of and found SUBMITTED. */
  async answer(
    tx: DbTx,
    id: string,
    answer: AdjustmentRequestAnswer,
    by: { employeeId: string; at: Date },
  ): Promise<AdjustmentRequestRecord> {
    return this.recordOf(
      await tx.budgetAdjustmentRequest.update({
        where: { id, state: 'SUBMITTED' },
        data: { ...answer, answeredByEmployeeId: by.employeeId, answeredAt: by.at },
      }),
    );
  }

  /** Reads attached files of a page of requests in one batch query (no N+1, SPEC §4.6). */
  async attachmentsOfRequests(requestIds: readonly string[]): Promise<Map<string, AdjustmentRequestAttachmentRow[]>> {
    const result = new Map<string, AdjustmentRequestAttachmentRow[]>();
    if (requestIds.length === 0) return result;
    const rows = await this.prisma.budgetAttachment.findMany({
      where: { adjustmentRequestId: { in: [...requestIds] }, status: 'ATTACHED' },
      select: { id: true, adjustmentRequestId: true, fileName: true, sizeBytes: true },
      orderBy: [{ attachedAt: 'asc' }, { id: 'asc' }],
    });
    for (const row of rows) {
      if (!row.adjustmentRequestId) continue;
      const list = result.get(row.adjustmentRequestId) ?? [];
      list.push({ id: row.id, fileName: row.fileName, sizeBytes: row.sizeBytes });
      result.set(row.adjustmentRequestId, list);
    }

    return result;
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

    return { items: rows.map((row) => this.recordOf(row)), total };
  }
}
