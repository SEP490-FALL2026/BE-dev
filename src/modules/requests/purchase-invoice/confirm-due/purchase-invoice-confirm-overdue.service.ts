import { Injectable, Logger } from '@nestjs/common';
import { businessDateAt, fromDateColumn } from '../../../../core/business-date';
import { TransactionRunner } from '../../../../infrastructure/database/transaction-runner';
import { describeForOperator, traceForOperator } from '../../../../infrastructure/observability/operator-error';
import { IdentityAccessApi } from '../../../identity-access/public/identity-access.api';
import { NotificationsApi } from '../../../notifications/public/notifications.api';
import { OperatingParametersApi } from '../../../operating-parameters/public/operating-parameters.api';
import { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import { PurchaseInvoiceRepo } from '../purchase-invoice.repo';
import {
  confirmDueOnOf,
  isConfirmOverdue,
  nonWorkingBoundsAround,
  PURCHASE_INVOICE_CONFIRM_WORKING_DAYS_PARAM,
} from './purchase-invoice-confirm-due.policy';

@Injectable()
export class PurchaseInvoiceConfirmOverdueService {
  private readonly logger = new Logger(PurchaseInvoiceConfirmOverdueService.name);

  constructor(
    private readonly runner: TransactionRunner,
    private readonly organizationReads: OrganizationReadApi,
    private readonly operatingParameters: OperatingParametersApi,
    private readonly identity: IdentityAccessApi,
    private readonly notifications: NotificationsApi,
    private readonly invoices: PurchaseInvoiceRepo,
  ) {}

  async sweep(now = new Date()): Promise<{ told: number; failed: number }> {
    const org = await this.organizationReads.getOrganization();
    if (!org) return { told: 0, failed: 0 };

    const recipients = await this.identity.findUsableEmployeeIdsHoldingRoles(['FINANCE']);
    if (recipients.length === 0) return { told: 0, failed: 0 };

    const workingDays = Number(await this.operatingParameters.getValue(PURCHASE_INVOICE_CONFIRM_WORKING_DAYS_PARAM));
    const today = businessDateAt(now, org.timeZone);
    const { from, to } = nonWorkingBoundsAround(today, workingDays);
    const nonWorking = await this.operatingParameters.getNonWorkingDates(from, to);
    const rows = await this.invoices.listSubmitted(org.id);

    let told = 0;
    let failed = 0;
    for (const row of rows) {
      const dueOn = confirmDueOnOf(row.submittedAt, workingDays, nonWorking, org.timeZone);
      if (!isConfirmOverdue(row.state, dueOn, today)) continue;
      for (const recipientEmployeeId of recipients) {
        try {
          const sent = await this.runner.run((tx) =>
            this.notifications.notifyInApp(tx, {
              organizationId: org.id,
              recipientEmployeeId,
              code: 'PURCHASE_INVOICE_CONFIRM_OVERDUE',
              subject: { type: 'PURCHASE_INVOICE', id: row.id },
              params: {
                purchaseInvoiceId: row.id,
                linkKind: row.linkKind,
                servicePeriodMonth: fromDateColumn(row.serviceMonth).slice(0, 7),
                dueOn,
              },
              eventKey: `PURCHASE_INVOICE_CONFIRM_OVERDUE:${row.id}`,
            }),
          );
          if (sent) told += 1;
        } catch (error) {
          failed += 1;
          this.logger.error(
            `Overdue purchase-invoice reminder failed for ${row.id}: ${describeForOperator(error)}`,
            traceForOperator(error),
          );
        }
      }
    }
    return { told, failed };
  }
}
