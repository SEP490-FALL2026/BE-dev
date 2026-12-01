import { Injectable, type OnModuleInit } from '@nestjs/common';
import { PurchaseInvoiceReconciliationSnapshotHook } from '../../requests/public/requests.extension-points';
import { InvoiceReconciliationService } from './invoice-reconciliation.service';

@Injectable()
export class InvoiceReconciliationSnapshotListener implements OnModuleInit {
  static readonly binds = [PurchaseInvoiceReconciliationSnapshotHook] as const;

  constructor(
    private readonly hook: PurchaseInvoiceReconciliationSnapshotHook,
    private readonly reconciliation: InvoiceReconciliationService,
  ) {}

  onModuleInit(): void {
    this.hook.bind(this.reconciliation);
  }
}
