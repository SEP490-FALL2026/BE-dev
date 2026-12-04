import { fromDateColumn, type BusinessDate } from '../../../core/business-date';
import type { BillingCycle } from '../../../generated/prisma/client';
import type { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';

export interface PaidTermRow {
  id: string;
  planId: string;
  responsibleItAdminEmployeeId: string | null;
  billingCycle: BillingCycle | null;
  startDate: Date | null;
  endDate: Date | null;
  renewalDate: Date | null;
  autoRenew: boolean;
  invoicedLater: boolean;
  endsOn: BusinessDate | null;
  createdAt: Date;
}

/** Max `closedOn` when the subscription has >=1 line and every line is closed; null otherwise (F-4, S2.2). */
export function endsOnOfLines(lines: readonly { closedOn: BusinessDate | null }[]): BusinessDate | null {
  if (lines.length === 0) return null;
  let latest: BusinessDate | null = null;
  for (const line of lines) {
    if (line.closedOn === null) return null;
    if (latest === null || line.closedOn > latest) latest = line.closedOn;
  }

  return latest;
}

/** Active unrenewed TERM subscriptions paid by cycle from a start date, with line closure `endsOn` (PI-2, F-4). */
export async function listPaidTermsInDb(db: PrismaService | DbTx): Promise<PaidTermRow[]> {
  const rows = await db.subscription.findMany({
    where: {
      kind: 'TERM',
      status: 'ACTIVE',
      renewedBy: null,
      startDate: { not: null },
      billingCycle: { in: ['MONTHLY', 'QUARTERLY', 'ANNUAL'] },
    },
    select: {
      id: true,
      planId: true,
      responsibleItAdminEmployeeId: true,
      billingCycle: true,
      startDate: true,
      endDate: true,
      renewalDate: true,
      autoRenew: true,
      invoicedLater: true,
      createdAt: true,
      lines: { select: { closedOn: true } },
    },
    orderBy: { id: 'asc' },
  });

  return rows.map(({ lines, ...row }) => ({
    ...row,
    endsOn: endsOnOfLines(lines.map((line) => ({ closedOn: line.closedOn ? fromDateColumn(line.closedOn) : null }))),
  }));
}
