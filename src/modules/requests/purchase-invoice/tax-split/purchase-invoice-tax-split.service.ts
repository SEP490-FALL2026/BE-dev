import { Injectable } from '@nestjs/common';
import { MoneyOutOfRangeError } from '../../../../core/money/money.errors';
import { TransactionRunner } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../../audit/public/audit.api';
import { FinanceApi } from '../../../finance/public/finance.api';
import { PurchaseInvoiceRefusedError } from '../purchase-invoice.errors';
import { dongView } from '../purchase-invoice.mapper';
import { PurchaseInvoiceRepo, type PurchaseInvoiceRow } from '../purchase-invoice.repo';

/**
 * Finance reclassifies deductible and non-deductible tax on a submitted purchase invoice before signing
 * without changing total tax.
 */
@Injectable()
export class PurchaseInvoiceTaxSplitService {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly invoices: PurchaseInvoiceRepo,
    private readonly finance: FinanceApi,
    private readonly audit: AuditApi,
  ) {}

  async reclassify(
    actor: AuthenticatedPrincipal,
    id: string,
    body: { deductibleTax: { amount: string }; nonDeductibleTax: { amount: string } },
  ): Promise<PurchaseInvoiceRow> {
    return this.runner.run(async (tx) => {
      const row = await this.invoices.lock(tx, id);
      if (!row) throw new PurchaseInvoiceRefusedError('NOT_FOUND');
      if (row.state !== 'SUBMITTED') throw new PurchaseInvoiceRefusedError('NOT_SUBMITTED');
      if (row.submittedByEmployeeId === actor.employeeId) throw new PurchaseInvoiceRefusedError('SAME_PERSON');

      const deductible = await this.finance.parseMoney(
        { amount: body.deductibleTax.amount, currency: 'VND' },
        'deductibleTax',
        tx,
      );
      if (deductible.amountMinor < 0n) throw new MoneyOutOfRangeError('deductibleTax');

      const nonDeductible = await this.finance.parseMoney(
        { amount: body.nonDeductibleTax.amount, currency: 'VND' },
        'nonDeductibleTax',
        tx,
      );
      if (nonDeductible.amountMinor < 0n) throw new MoneyOutOfRangeError('nonDeductibleTax');

      const expectedMinor = row.deductibleTaxMinor + row.nonDeductibleTaxMinor;
      if (deductible.amountMinor + nonDeductible.amountMinor !== expectedMinor) {
        throw new PurchaseInvoiceRefusedError('TAX_TOTAL_CHANGED', undefined, {
          expectedTotal: dongView(expectedMinor),
        });
      }

      if (
        deductible.amountMinor === row.deductibleTaxMinor &&
        nonDeductible.amountMinor === row.nonDeductibleTaxMinor
      ) {
        return row;
      }

      const updated = await this.invoices.updateTaxSplit(tx, id, {
        deductibleTaxMinor: deductible.amountMinor,
        nonDeductibleTaxMinor: nonDeductible.amountMinor,
      });
      if (!updated) throw new PurchaseInvoiceRefusedError('NOT_SUBMITTED');

      await this.audit.record(tx, {
        organizationId: row.organizationId,
        actorKind: 'USER',
        actorAppUserId: actor.appUserId,
        actorRoles: actor.roles,
        action: 'PURCHASE_INVOICE.TAX_RECLASSIFIED',
        resourceType: 'PURCHASE_INVOICE',
        resourceId: row.id,
        before: {
          deductibleTaxMinor: row.deductibleTaxMinor.toString(),
          nonDeductibleTaxMinor: row.nonDeductibleTaxMinor.toString(),
        },
        after: {
          deductibleTaxMinor: deductible.amountMinor.toString(),
          nonDeductibleTaxMinor: nonDeductible.amountMinor.toString(),
        },
        correlationId: actor.sessionId,
      });

      return (await this.invoices.find(id, tx)) as PurchaseInvoiceRow;
    });
  }
}
