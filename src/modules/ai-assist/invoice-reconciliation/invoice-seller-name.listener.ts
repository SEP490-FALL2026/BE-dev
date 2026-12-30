import { Injectable, type OnModuleInit } from '@nestjs/common';
import { InvoiceSellerNameHook } from '../../requests/public/requests.extension-points';
import { InvoiceReconciliationService } from './invoice-reconciliation.service';

@Injectable()
export class InvoiceSellerNameListener implements OnModuleInit {
  static readonly binds = [InvoiceSellerNameHook] as const;

  constructor(
    private readonly hook: InvoiceSellerNameHook,
    private readonly reconciliation: InvoiceReconciliationService,
  ) {}

  onModuleInit(): void {
    this.hook.bind(this.reconciliation);
  }
}
