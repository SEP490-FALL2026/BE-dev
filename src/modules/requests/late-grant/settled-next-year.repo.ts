import { Injectable } from '@nestjs/common';
import { fromDateColumn, toDateColumn } from '../../../core/business-date';
import type { AccessRequestLineState } from '../../../generated/prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { NewSeatHold, SeatHold } from './settled-next-year.types';

@Injectable()
export class SettledNextYearRepo {
  constructor(private readonly prisma: PrismaService) {}

  monthlyApproval(tx: DbTx, requestId: string) {
    return tx.accessRequest.findUnique({
      where: { id: requestId },
      select: {
        type: true,
        planId: true,
        budgetYear: true,
        termMonths: true,
        termUntilYearEnd: true,
        expectedEndDate: true,
        amountMonths: true,
        amountCurrency: true,
        monthlyPriceMinor: true,
      },
    });
  }

  approvedGroupAmounts(requestIds: readonly string[], year: number, tx?: DbTx) {
    if (requestIds.length === 0) return Promise.resolve([]);
    return (tx ?? this.prisma).accessRequestLineAmount.findMany({
      where: {
        requestId: { in: [...requestIds] },
        OR: [
          { budgetYear: year - 1, held: true },
          { budgetYear: year, held: false },
        ],
      },
      select: { requestId: true, employeeId: true, budgetYear: true, amountMinor: true, currency: true },
      orderBy: [{ requestId: 'asc' }, { employeeId: 'asc' }, { budgetYear: 'asc' }],
    });
  }

  approvedGroupBeneficiaries(requestIds: readonly string[], tx?: DbTx) {
    if (requestIds.length === 0) return Promise.resolve([]);
    return (tx ?? this.prisma).accessRequestLineDecision.findMany({
      where: { requestId: { in: [...requestIds] }, stage: 'SPEND', decision: 'APPROVED' },
      select: { requestId: true, employeeId: true },
    });
  }

  async confirmedServiceMonths(requestIds: readonly string[], approvalYear: number, tx?: DbTx) {
    if (requestIds.length === 0) return [];
    const rows = await (tx ?? this.prisma).purchaseInvoice.findMany({
      where: {
        requestId: { in: [...requestIds] },
        state: 'CONFIRMED',
        serviceMonth: { gte: toDateColumn(`${approvalYear}-01-01`), lt: toDateColumn(`${approvalYear + 1}-01-01`) },
      },
      distinct: ['requestId', 'serviceMonth'],
      select: { requestId: true, serviceMonth: true },
    });
    return rows.flatMap(({ requestId, serviceMonth }) =>
      requestId === null ? [] : [{ requestId, month: fromDateColumn(serviceMonth) }],
    );
  }

  async insertHolds(tx: DbTx, holds: readonly NewSeatHold[]): Promise<void> {
    if (holds.length === 0) return;
    await tx.yearStartSeatHold.createMany({
      data: holds.map((hold) => ({
        ...hold,
        grantedOn: hold.grantedOn === null ? null : toDateColumn(hold.grantedOn),
      })),
    });
  }

  async holdsForYear(
    tx: DbTx,
    organizationId: string,
    year: number,
  ): Promise<Array<NewSeatHold & { lineState: AccessRequestLineState | null }>> {
    const rows = await tx.yearStartSeatHold.findMany({
      where: { budgetYear: year, beneficiary: { request: { organizationId } } },
      select: {
        requestId: true,
        employeeId: true,
        budgetYear: true,
        months: true,
        monthlyMinor: true,
        extraMonths: true,
        grantedOn: true,
        beneficiary: { select: { line: { select: { state: true } } } },
      },
    });
    return rows.map(({ grantedOn, beneficiary, ...row }) => ({
      ...row,
      lineState: beneficiary.line?.state ?? null,
      grantedOn: grantedOn === null ? null : fromDateColumn(grantedOn),
    }));
  }

  async heldOf(
    tx: DbTx | undefined,
    requestIds: readonly string[],
    year: number,
  ): Promise<Map<string, Map<string, SeatHold>>> {
    const result = new Map<string, Map<string, SeatHold>>();
    if (requestIds.length === 0) return result;
    const rows = await (tx ?? this.prisma).yearStartSeatHold.findMany({
      where: { requestId: { in: [...requestIds] }, budgetYear: year },
      select: {
        requestId: true,
        employeeId: true,
        months: true,
        monthlyMinor: true,
        extraMonths: true,
        grantedOn: true,
      },
    });
    for (const { requestId, employeeId, grantedOn, ...hold } of rows) {
      const people = result.get(requestId) ?? new Map<string, SeatHold>();
      people.set(employeeId, { ...hold, grantedOn: grantedOn === null ? null : fromDateColumn(grantedOn) });
      result.set(requestId, people);
    }
    return result;
  }
}
