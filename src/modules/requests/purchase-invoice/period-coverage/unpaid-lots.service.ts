import { Injectable } from '@nestjs/common';
import { addDays, type BusinessDate } from '../../../../core/business-date';
import { addMonths } from '../../../../core/fiscal-year';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import { LicenseLotApi } from '../../../catalog/public/license-lot.api';
import type { LicenseLotView } from '../../../catalog/public/license-lot.types';
import { OperatingParametersApi } from '../../../operating-parameters/public/operating-parameters.api';
import type { InvoicePeriodState, UnpaidLot } from '../../invoice-task/invoice-period-source.types';
import { invoiceDueDate } from '../../invoice-task/invoice-task.policy';
import { PurchaseInvoiceCoverageRepo } from './purchase-invoice-period-coverage.repo';

const LOT_LOOKBACK_MONTHS = 12;

/** Evaluates invoice state for a K4 license lot in strict order: missing -> covered -> free (0) -> unpaid. */
export function lotInvoiceStateOf(lot: { unitPriceMinor: bigint } | undefined, covered: boolean): InvoicePeriodState {
  if (!lot) return 'NOT_OWED';
  if (covered) return 'COVERED';
  if (lot.unitPriceMinor === 0n) return 'NOT_OWED';
  return 'UNPAID';
}

/** Single source of unpaid K4 license lots and lot coverage evaluation shared by sweep and missing-periods (H1). */
@Injectable()
export class UnpaidLotsService {
  constructor(
    private readonly repo: PurchaseInvoiceCoverageRepo,
    private readonly lots: LicenseLotApi,
    private readonly parameters: OperatingParametersApi,
  ) {}

  async lotCoverage(
    lotIds: readonly string[],
    tx?: DbTx,
  ): Promise<{ existingIds: Set<string>; coveredIds: Set<string>; lots: Map<string, LicenseLotView> }> {
    const lots = await this.lots.findLotsByIds(lotIds, tx);
    const coveredIds = await this.repo.coveredLotIds([...lots.values()], tx);

    return { existingIds: new Set(lots.keys()), coveredIds, lots };
  }

  async unpaidLots(today: BusinessDate, tx?: DbTx): Promise<UnpaidLot[]> {
    const since = addMonths(today, -LOT_LOOKBACK_MONTHS);
    const purchased = (await this.lots.listLotsPurchasedSince(since, tx)).filter((lot) => lot.purchasedOn <= today);
    if (purchased.length === 0) return [];

    const { lots, coveredIds } = await this.lotCoverage(
      purchased.map((lot) => lot.id),
      tx,
    );
    const unpaid = purchased.filter(
      (item) => lotInvoiceStateOf(lots.get(item.id), coveredIds.has(item.id)) === 'UNPAID',
    );
    if (unpaid.length === 0) return [];

    const earliest = unpaid.reduce(
      (min, item) => (item.purchasedOn < min ? item.purchasedOn : min),
      unpaid[0].purchasedOn,
    );
    const nonWorking = await this.parameters.getNonWorkingDates(earliest, addDays(today, 45));

    return unpaid.map((item) => ({
      lotId: item.id,
      planId: item.planId,
      purchasedOn: item.purchasedOn,
      dueOn: invoiceDueDate(item.purchasedOn, nonWorking),
    }));
  }
}
