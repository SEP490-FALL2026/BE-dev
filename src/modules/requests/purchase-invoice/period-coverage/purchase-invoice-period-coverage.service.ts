import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../../core/business-date';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { LicenseLotView } from '../../../catalog/public/license-lot.types';
import type { UnpaidLot } from '../../invoice-task/invoice-period-source.types';
import type { TermGrantFacts } from '../purchase-invoice.repo';
import {
  PurchaseInvoiceCoverageRepo,
  type SubscriptionPeriodInvoiceFact,
} from './purchase-invoice-period-coverage.repo';
import { lotInvoiceStateOf, UnpaidLotsService } from './unpaid-lots.service';

export { lotInvoiceStateOf };
export type { SubscriptionPeriodInvoiceFact };

/** Group entry for reading purchase-invoice coverage facts (S2.1: F-2, F-3, K4 lots). */
@Injectable()
export class PurchaseInvoiceCoverageService {
  constructor(
    private readonly repo: PurchaseInvoiceCoverageRepo,
    private readonly lots: UnpaidLotsService,
  ) {}

  subscriptionPeriodInvoices(
    subscriptionIds: readonly string[],
    tx?: DbTx,
  ): Promise<Map<string, SubscriptionPeriodInvoiceFact[]>> {
    return this.repo.subscriptionPeriodInvoices(subscriptionIds, tx);
  }

  requestFactsByIds(requestIds: readonly string[], tx?: DbTx): Promise<Map<string, TermGrantFacts>> {
    return this.repo.requestFactsByIds(requestIds, tx);
  }

  /** Evaluates existence and invoice coverage for the given K4 license lot ids. */
  lotCoverage(
    lotIds: readonly string[],
    tx?: DbTx,
  ): Promise<{ existingIds: Set<string>; coveredIds: Set<string>; lots?: Map<string, LicenseLotView> }> {
    return this.lots.lotCoverage(lotIds, tx);
  }

  /** Unpaid K4 license lots purchased within the 12-month lookback up to `today`, with due dates (H1). */
  unpaidLots(today: BusinessDate, tx?: DbTx): Promise<UnpaidLot[]> {
    return this.lots.unpaidLots(today, tx);
  }
}
