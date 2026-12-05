import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import { LicenseLotApi } from '../../../catalog/public/license-lot.api';
import type { TermGrantFacts } from '../purchase-invoice.repo';
import {
  PurchaseInvoiceCoverageRepo,
  type SubscriptionPeriodInvoiceFact,
} from './purchase-invoice-period-coverage.repo';

export type { SubscriptionPeriodInvoiceFact };

/** Group entry for reading purchase-invoice coverage facts (S2.1: F-2, F-3, K4 lots). */
@Injectable()
export class PurchaseInvoiceCoverageService {
  constructor(
    private readonly repo: PurchaseInvoiceCoverageRepo,
    private readonly lots: LicenseLotApi,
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
  async lotCoverage(
    lotIds: readonly string[],
    tx?: DbTx,
  ): Promise<{ existingIds: Set<string>; coveredIds: Set<string> }> {
    const lotMap = await this.lots.findLotsByIds(lotIds, tx);
    const coveredIds = await this.repo.coveredLotIds([...lotMap.values()], tx);

    return { existingIds: new Set(lotMap.keys()), coveredIds };
  }
}
