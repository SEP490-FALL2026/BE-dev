import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../../core/business-date';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import { LicenseLotApi } from '../../../catalog/public/license-lot.api';
import type {
  InvoicePeriodKey,
  InvoicePeriodLotSummary,
  InvoicePeriodSource,
  InvoicePeriodState,
  UnpaidInvoicePeriod,
} from '../../invoice-task/invoice-period-source.types';
import { invoicePeriodKeyOf } from '../../invoice-task/invoice-task.policy';
import { PurchaseInvoiceMissingPeriodsQueryService } from '../purchase-invoice-missing-periods-query.service';

/** Bridges `InvoicePeriodSource` (L1a) to `PurchaseInvoiceMissingPeriodsQueryService` (L2) and `LicenseLotApi` (T1a.7, F-4). */
@Injectable()
export class InvoicePeriodSourceService implements InvoicePeriodSource {
  constructor(
    private readonly missingPeriods: PurchaseInvoiceMissingPeriodsQueryService,
    private readonly lots: LicenseLotApi,
  ) {}

  unpaidPeriods(tx?: DbTx): Promise<UnpaidInvoicePeriod[]> {
    return this.missingPeriods.unpaidPeriods(tx);
  }

  async periodStates(keys: readonly InvoicePeriodKey[], tx?: DbTx): Promise<Map<string, InvoicePeriodState>> {
    const raw = await this.missingPeriods.periodStates(keys, tx);
    const result = new Map<string, InvoicePeriodState>();
    for (const key of keys) {
      const mapKey = invoicePeriodKeyOf(key);
      const state = raw.get(mapKey);
      if (state !== undefined) result.set(mapKey, state);
    }

    return result;
  }

  listLotsPurchasedSince(since: BusinessDate, tx?: DbTx): Promise<InvoicePeriodLotSummary[]> {
    return this.lots.listLotsPurchasedSince(since, tx);
  }
}
