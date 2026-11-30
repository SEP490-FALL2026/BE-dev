import { Injectable } from '@nestjs/common';
import { RequestsPurchaseInvoiceReadApi } from '../../requests/public/requests-purchase-invoice-read.api';
import { InvoiceReconciliationNotFoundError } from './invoice-reconciliation.errors';
import { reconciliationOf } from './reconciliation.policy';

@Injectable()
export class InvoiceReconciliationService {
  constructor(private readonly invoices: RequestsPurchaseInvoiceReadApi) {}

  async get(id: string) {
    const source = await this.invoices.reconciliationSource(id);
    if (!source) throw new InvoiceReconciliationNotFoundError();
    return { reconciliation: { rows: reconciliationOf(source, null), flags: source.flags } };
  }
}
