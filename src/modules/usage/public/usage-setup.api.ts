import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { UsageSetupRepo } from '../usage-setup/usage-setup.repo';

/** Usage presence for the onboarding checklist; no usage content leaves this facade. */
@Injectable()
export class UsageSetupApi {
  constructor(private readonly setup: UsageSetupRepo) {}

  hasUsage(tx?: DbTx): Promise<boolean> {
    return this.setup.hasUsage(tx);
  }
}
