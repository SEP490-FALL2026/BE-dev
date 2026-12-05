import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';

@Injectable()
export class VendorSourceResponsibilityService {
  constructor(
    private readonly catalog: CatalogApi,
    private readonly access: IdentityAccessApi,
    private readonly organization: OrganizationReadApi,
  ) {}

  async check(applicationId: string, employeeId: string, tx?: DbTx) {
    const appOwner = await this.catalog.getApplicationResponsibleItAdminId(applicationId, tx);
    const candidates = appOwner && appOwner !== employeeId ? [employeeId, appOwner] : [employeeId];
    const usable = await this.access.findUsableItAdminEmployeeIds(candidates, tx);
    const responsibleEmployeeId = appOwner && usable.has(appOwner) ? appOwner : null;
    const allowed =
      usable.has(employeeId) &&
      (responsibleEmployeeId === employeeId || (await this.ownsGrantingSubscription(applicationId, employeeId, tx)));

    return { allowed, responsibleEmployeeId };
  }

  private async ownsGrantingSubscription(applicationId: string, employeeId: string, tx?: DbTx): Promise<boolean> {
    const today = await this.organization.businessToday(undefined, tx);
    const subscriptions = await this.catalog.getSubscriptionsGrantingOn(today, tx);
    for (const subscription of subscriptions) {
      if (subscription.applicationId !== applicationId) continue;
      if ((await this.catalog.getSubscriptionResponsibleItAdmin(subscription.subscriptionId, tx)) === employeeId)
        return true;
    }
    return false;
  }
}
