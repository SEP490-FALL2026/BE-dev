import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import { purchaseInvoiceReconciliationSnapshotSchema } from '../../requests/public/requests-invoice-reconciliation.types';
import {
  RequestsPurchaseInvoiceReadApi,
  type PurchaseInvoiceReconciliationSource,
} from '../../requests/public/requests-purchase-invoice-read.api';
import { InvoiceReadingRepo } from '../invocation/invoice-reading.repo';
import { ProviderModeService } from '../invocation/provider-mode.service';
import { creditPaperOf, fieldsOf, signConflictOf, textSourceOf } from '../invoice-reading/invoice-reading.types';
import { InvoiceReconciliationNotFoundError } from './invoice-reconciliation.errors';
import { fileWarningsOf, reconciliationOf } from './reconciliation.policy';

@Injectable()
export class InvoiceReconciliationService {
  constructor(
    private readonly invoices: RequestsPurchaseInvoiceReadApi,
    private readonly readings: InvoiceReadingRepo,
    private readonly parameters: OperatingParametersApi,
    private readonly providers: ProviderModeService,
  ) {}

  async get(id: string) {
    const source = await this.invoices.reconciliationSource(id);
    if (!source) throw new InvoiceReconciliationNotFoundError();
    return {
      reconciliation:
        'snapshot' in source
          ? { ...source.snapshot, basis: 'AT_CONFIRMATION' as const }
          : { ...(await this.evaluate(source)), basis: 'CURRENT' as const },
    };
  }

  async snapshotOf(tx: DbTx, invoiceId: string) {
    const source = await this.invoices.reconciliationSource(invoiceId, tx);
    if (!source) throw new InvoiceReconciliationNotFoundError();
    if ('snapshot' in source) return source.snapshot;
    return this.evaluate(source, tx);
  }

  async sellerNameOf(
    documents: readonly { documentId: string; position: number }[],
    tx?: DbTx,
  ): Promise<string | null> {
    if (!documents.length) return null;
    const selected = await this.selectReading(documents, tx);
    const seller = selected?.fields.fields.sellerName;
    return seller?.status === 'VERIFIED' ? seller.value : null;
  }

  private async evaluate(source: PurchaseInvoiceReconciliationSource, tx?: DbTx) {
    const file = source.documents.length ? await this.selectReading(source.documents, tx) : null;
    const warnings = file ? fileWarningsOf(file.fields.fields, file.marks) : [];
    const rows = reconciliationOf(source, file?.fields.fields ?? null, warnings);
    const fileSource =
      file && (warnings.length > 0 || rows.some((row) => row.file !== null)) ? file.providerMode : null;
    return purchaseInvoiceReconciliationSnapshotSchema.parse({
      rows,
      flags: source.flags,
      fileSource,
      fileWarnings: warnings,
    });
  }

  private async selectReading(documents: readonly { documentId: string; position: number }[], tx?: DbTx) {
    const master = await this.parameters.getValue('AI_ENABLED', tx);
    const feature = await this.parameters.getValue('AI_FINANCE_RECONCILIATION_ENABLED', tx);
    if (master !== 'ON' || feature !== 'ON') return null;
    const mode = await this.providers.current('PURCHASE_INVOICE_RECONCILIATION', tx);
    const ordered = [...documents].sort((a, b) => a.position - b.position);
    const completed = await this.readings.completedByDocumentIds(
      ordered.map((row) => row.documentId),
      tx,
      mode === 'SIMULATED',
    );
    const rows = completed.filter((row) => textSourceOf(row) !== 'OCR');
    const selected = ordered.find((document) => rows.some((row) => row.documentId === document.documentId));
    if (!selected) return null;
    const candidates = rows.filter((row) => row.documentId === selected.documentId);
    const reading = candidates.find((row) => row.providerMode === 'MODEL') ?? candidates[0];
    if (!reading) return null;
    const fields = fieldsOf(reading) ?? null;
    return fields
      ? {
          fields,
          providerMode: reading.providerMode ?? null,
          marks: { creditPaper: creditPaperOf(reading), signConflict: signConflictOf(reading) },
        }
      : null;
  }
}
