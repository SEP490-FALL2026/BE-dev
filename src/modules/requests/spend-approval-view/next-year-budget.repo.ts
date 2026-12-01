import { Injectable } from '@nestjs/common';
import { DONG } from '../../../core/money/money';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { YEAR_START_REQUEST_STATES } from '../year-start-commitments/year-start-commitments.policy';

/**
 * What the approvals of the requests kept of a year for each Cost Center and that is not yet a seat (`QĐ-111k`, `QĐ-111al`, R-15, R-46): the part of the year
 * after of a request approved as spend and not ended (one that was refused, withdrawn, failed or cancelled keeps nothing), summed in one statement whatever
 * the number of Cost Centers. A seat that stands holds its part by itself, counted with the running cost by the rule of the pass of 01/01, so it is not here
 * (redesign W8 B1-D1). It reads only; the numbers are written by the approval (`access_requests.next_year_amount_minor`, `access_request_line_amounts`).
 */
@Injectable()
export class NextYearBudgetRepo {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The sum of the part of `year` that the requests of each Cost Center hold and nobody has been granted yet, those of `exceptRequestIds` left out: the
   * request the approver reads is compared with what the others hold, not with itself. It is the seats `unclaimedSeats` of the pass of 01/01 reads: the one
   * person of a request that waits for the IT Admin, and the people of a group whose line is approved as spend and not yet carried out. A Cost Center with
   * none is absent.
   */
  async keptByCostCenter(
    costCenterIds: readonly string[],
    year: number,
    exceptRequestIds: readonly string[],
  ): Promise<Map<string, bigint>> {
    const totals = new Map<string, bigint>();
    if (costCenterIds.length === 0) return totals;
    const costCenters = [...new Set(costCenterIds)];
    const [singles, lines] = await Promise.all([
      this.prisma.accessRequest.findMany({
        where: {
          costCenterId: { in: costCenters },
          type: { in: ['GRANT', 'SERVICE_ACCOUNT', 'RENEWAL'] },
          // Not yet granted: once it is, the seat holds the part and is counted with the running cost.
          state: 'AWAITING_EXECUTION',
          // The part of the year after is kept at the approval, for the year after the year it was approved in.
          budgetYear: year - 1,
          nextYearAmountMinor: { not: null },
          // A part kept in another currency (an approval of before the prices were all in dong) is not added to dong, nor converted.
          amountCurrency: DONG,
          id: { notIn: [...exceptRequestIds] },
        },
        select: { costCenterId: true, nextYearAmountMinor: true },
      }),
      // A group keeps a part for each person, and only the people whose line is approved and not yet carried out are not a seat.
      this.prisma.accessRequestLineAmount.findMany({
        where: {
          budgetYear: year,
          held: false,
          currency: DONG,
          line: { state: 'APPROVED' },
          request: {
            costCenterId: { in: costCenters },
            type: 'GROUP_GRANT',
            state: { in: [...YEAR_START_REQUEST_STATES] },
            id: { notIn: [...exceptRequestIds] },
          },
        },
        select: { amountMinor: true, request: { select: { costCenterId: true } } },
      }),
    ]);

    const add = (costCenterId: string | null, amountMinor: bigint | null): void => {
      if (costCenterId === null || amountMinor === null) return;
      totals.set(costCenterId, (totals.get(costCenterId) ?? 0n) + amountMinor);
    };
    for (const row of singles) add(row.costCenterId, row.nextYearAmountMinor);
    for (const row of lines) add(row.request.costCenterId, row.amountMinor);

    return totals;
  }
}
