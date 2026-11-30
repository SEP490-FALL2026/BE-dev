import { Injectable } from '@nestjs/common';
import { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import { RequestsPurchaseInvoiceReadApi } from '../../requests/public/requests-purchase-invoice-read.api';
import { InvoiceReadingRepo } from '../invocation/invoice-reading.repo';
import { invoiceFieldsSchema } from '../invoice-reading/invoice-span.policy';
import { InvoiceReconciliationNotFoundError } from './invoice-reconciliation.errors';
import { reconciliationOf } from './reconciliation.policy';

@Injectable()
export class InvoiceReconciliationService {
  constructor(
    private readonly invoices: RequestsPurchaseInvoiceReadApi,
    private readonly readings: InvoiceReadingRepo,
    private readonly parameters: OperatingParametersApi,
  ) {}

  async get(id: string) {
    const source = await this.invoices.reconciliationSource(id);
    if (!source) throw new InvoiceReconciliationNotFoundError();
    const file = source.documents.length ? await this.readFile(source.documents) : null;
    return { reconciliation: { rows: reconciliationOf(source, file), flags: source.flags } };
  }

  private async readFile(documents: { documentId: string; position: number }[]) {
    const [master, feature] = await Promise.all([
      this.parameters.getValue('AI_ENABLED'),
      this.parameters.getValue('AI_FINANCE_RECONCILIATION_ENABLED'),
    ]);
    if (master !== 'ON' || feature !== 'ON') return null;
    const ordered = [...documents].sort((a, b) => a.position - b.position);
    const rows = await this.readings.completedByDocumentIds(ordered.map((row) => row.documentId));
    const selected = ordered.find((document) => rows.some((row) => row.documentId === document.documentId));
    if (!selected) return null;
    const reading = invoiceFieldsSchema.safeParse(rows.find((row) => row.documentId === selected.documentId)?.fields);
    return reading.success ? reading.data.fields : null;
  }
}
