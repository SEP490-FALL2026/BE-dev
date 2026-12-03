import { Injectable } from '@nestjs/common';
import { formatAmount } from '../../../../core/money/money';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import { CatalogApi } from '../../../catalog/public/catalog.api';
import { NotificationsApi } from '../../../notifications/public/notifications.api';
import { OrganizationReadApi } from '../../../organization/public/organization-read.api';

export interface EnqueueSigningCodeEmailInput {
  organizationId: string;
  purchaseInvoiceId: string;
  vendorId: string;
  vendorInvoiceNumber: string;
  netMinor: bigint;
  recipient: string;
  code: string;
  expiresAt: Date;
}

@Injectable()
export class PurchaseInvoiceSigningMailService {
  constructor(
    private readonly notifications: NotificationsApi,
    private readonly catalog: CatalogApi,
    private readonly organizationReads: OrganizationReadApi,
  ) {}

  async enqueueSigningCode(tx: DbTx, input: EnqueueSigningCodeEmailInput): Promise<{ id: string }> {
    const vendorName = await this.catalog.getVendorName(input.vendorId, tx);
    const org = await this.organizationReads.getOrganization(tx);
    return this.notifications.enqueueEmail(tx, {
      organizationId: input.organizationId,
      recipient: input.recipient,
      template: 'PURCHASE_INVOICE_SIGNING_CODE',
      locale: 'vi',
      actionTokenHash: null,
      payload: {
        code: input.code,
        expiresAt: input.expiresAt.toISOString(),
        vendorInvoiceNumber: input.vendorInvoiceNumber,
        vendorName: vendorName ?? '',
        netAmountVnd: formatAmount(input.netMinor, 0),
        timeZone: org?.timeZone ?? 'Asia/Ho_Chi_Minh',
        purchaseInvoiceId: input.purchaseInvoiceId,
      },
    });
  }
}
