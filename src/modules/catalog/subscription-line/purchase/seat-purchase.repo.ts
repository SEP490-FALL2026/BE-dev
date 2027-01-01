import { Injectable } from '@nestjs/common';
import { fromDateColumn, toDateColumn, type BusinessDate } from '../../../../core/business-date';
import { Prisma } from '../../../../generated/prisma/client';
import { PrismaService } from '../../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import { purchasePriceMinor } from './seat-purchase.policy';
import type {
  NewSeatPurchase,
  SeatInvoiceObligation,
  SeatPurchaseKind,
  SeatPurchaseRecord,
} from './seat-purchase.types';

type Row = Prisma.SeatPurchaseGetPayload<object>;

const toRecord = (row: Row): SeatPurchaseRecord => ({
  id: row.id,
  organizationId: row.organizationId,
  subscriptionLineId: row.subscriptionLineId,
  replacesLineId: row.replacesLineId ?? null,
  code: row.code,
  kind: row.kind as SeatPurchaseKind,
  purchasedOn: fromDateColumn(row.purchasedOn),
  quantity: row.quantity,
  invoiceObligation: row.invoiceObligation as SeatInvoiceObligation,
  invoiceDueOn: row.invoiceDueOn ? fromDateColumn(row.invoiceDueOn) : null,
  recordedByEmployeeId: row.recordedByEmployeeId,
  recordedAt: row.recordedAt,
});

/** The code of a purchase: `MUA-` and the number drawn, six digits. */
export const seatPurchaseCodeOf = (drawn: number): string => `MUA-${String(drawn).padStart(6, '0')}`;

/**
 * The one writer of `seat_purchases`: a purchase of seats is written once and never changed (a trigger). The code is drawn from the
 * sequence `seat_purchase_code_seq` in the same transaction, so a rolled-back purchase leaves a gap, never a repeat.
 */
@Injectable()
export class SeatPurchaseRepo {
  constructor(private readonly prisma: PrismaService) {}

  /** Writes a purchase and gives it the next code. */
  async insert(tx: DbTx, input: NewSeatPurchase): Promise<SeatPurchaseRecord> {
    const [{ drawn }] = await tx.$queryRaw<{ drawn: number }[]>`SELECT nextval('seat_purchase_code_seq')::int AS drawn`;
    const row = await tx.seatPurchase.create({
      data: {
        organizationId: input.organizationId,
        subscriptionLineId: input.subscriptionLineId,
        replacesLineId: input.replacesLineId ?? null,
        code: seatPurchaseCodeOf(drawn),
        kind: input.kind,
        purchasedOn: toDateColumn(input.purchasedOn),
        quantity: input.quantity,
        invoiceObligation: input.invoiceObligation,
        invoiceDueOn: input.invoiceDueOn ? toDateColumn(input.invoiceDueOn) : null,
        recordedByEmployeeId: input.recordedByEmployeeId,
      },
    });

    return toRecord(row);
  }

  async find(id: string, tx?: DbTx): Promise<SeatPurchaseRecord | null> {
    const row = await (tx ?? this.prisma).seatPurchase.findUnique({ where: { id } });

    return row ? toRecord(row) : null;
  }

  async findMany(ids: readonly string[], tx?: DbTx): Promise<SeatPurchaseRecord[]> {
    if (ids.length === 0) return [];
    const rows = await (tx ?? this.prisma).seatPurchase.findMany({
      where: { id: { in: [...ids] } },
    });

    return rows.map(toRecord);
  }

  /** Monthly late-invoiced (`NONE`) purchases of a subscription's lines within `[from, untilExclusive)`. */
  async ofSubscriptionMonthNoInvoice(
    subscriptionId: string,
    from: BusinessDate,
    untilExclusive: BusinessDate,
    tx?: DbTx,
  ): Promise<
    Array<{
      purchase: SeatPurchaseRecord;
      monthlyUnitPriceMinor: bigint;
    }>
  > {
    const db = tx ?? this.prisma;
    const lines = await db.subscriptionLine.findMany({
      where: { subscriptionId },
      select: { id: true, monthlyUnitPriceMinor: true },
    });
    if (lines.length === 0) return [];
    const priceByLine = new Map(lines.map((l) => [l.id, l.monthlyUnitPriceMinor]));
    const rows = await db.seatPurchase.findMany({
      where: {
        invoiceObligation: 'NONE',
        subscriptionLineId: { in: lines.map((l) => l.id) },
        purchasedOn: { gte: toDateColumn(from), lt: toDateColumn(untilExclusive) },
      },
      orderBy: [{ purchasedOn: 'asc' }, { recordedAt: 'asc' }, { id: 'asc' }],
    });

    return rows.map((row) => ({
      purchase: toRecord(row),
      monthlyUnitPriceMinor: purchasePriceMinor(
        priceByLine.get(row.subscriptionLineId) ?? 0n,
        row.replacesLineId !== null ? (priceByLine.get(row.replacesLineId) ?? null) : null,
      ),
    }));
  }

  /**
   * Count of seats per replaced line that were upgraded at the vendor on or before `day`
   * (`purchased_on <= day`) whose matching `REDUCE` row on the old line has not taken effect by `day` (`SPEC M6 §4`).
   */
  async replacedNotYetReducedOn(
    lineIds: readonly string[],
    day: BusinessDate,
    tx?: DbTx,
  ): Promise<Map<string, number>> {
    const counts = new Map<string, number>();
    if (lineIds.length === 0) return counts;
    const db = tx ?? this.prisma;
    const ids = [...new Set(lineIds)];
    const rows = await db.$queryRaw<{ line_id: string; cnt: number }[]>`
      SELECT p.replaces_line_id AS line_id, count(*)::int AS cnt
        FROM seat_purchases p
        JOIN seat_changes add_c
          ON add_c.seat_purchase_id = p.id
         AND add_c.reason = 'TOP_UP'
       WHERE p.replaces_line_id = ANY(${ids}::uuid[])
         AND p.purchased_on <= ${day}::date
         AND NOT EXISTS (
           SELECT 1
             FROM seat_changes red_c
            WHERE red_c.subscription_line_id = p.replaces_line_id
              AND red_c.reason = 'REDUCE'
              AND red_c.request_id = add_c.request_id
              AND red_c.beneficiary_employee_id = add_c.beneficiary_employee_id
              AND red_c.effective_on <= ${day}::date
         )
       GROUP BY p.replaces_line_id
    `;
    for (const row of rows) counts.set(row.line_id, row.cnt);

    return counts;
  }

  /** The purchases of a line, oldest first. */
  async ofLine(lineId: string, tx?: DbTx): Promise<SeatPurchaseRecord[]> {
    const rows = await (tx ?? this.prisma).seatPurchase.findMany({
      where: { subscriptionLineId: lineId },
      orderBy: [{ purchasedOn: 'asc' }, { recordedAt: 'asc' }, { id: 'asc' }],
    });

    return rows.map(toRecord);
  }

  /** The purchases that still owe an invoice and have none open (not returned): the ones the invoice reminders chase. */
  async awaitingInvoice(organizationId: string, tx?: DbTx): Promise<SeatPurchaseRecord[]> {
    const rows = await (tx ?? this.prisma).seatPurchase.findMany({
      where: {
        organizationId,
        invoiceObligation: { not: 'NONE' },
        purchaseInvoices: { none: { state: { not: 'RETURNED' } } },
      },
      orderBy: [{ invoiceDueOn: 'asc' }, { id: 'asc' }],
    });

    return rows.map(toRecord);
  }
}
