import { Injectable, type OnModuleInit } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { EvidenceReadAccess, type EvidenceOwnerReader } from '../../catalog/public/catalog.extension-points';
import { SubscriptionPeriodApi } from '../../catalog/public/subscription-period.api';
import { RenewalPartiesService } from './subscription-renewal-parties.service';
import { SubscriptionRenewalRepo } from './subscription-renewal.repo';

@Injectable()
export class SubscriptionRenewalEvidenceReadListener implements EvidenceOwnerReader, OnModuleInit {
  static readonly binds = [EvidenceReadAccess] as const;
  readonly kind = 'SUBSCRIPTION_RENEWAL';

  constructor(
    private readonly access: EvidenceReadAccess,
    private readonly renewals: SubscriptionRenewalRepo,
    private readonly periods: SubscriptionPeriodApi,
    private readonly parties: RenewalPartiesService,
  ) {}

  onModuleInit(): void {
    this.access.add('licensing.subscription-renewal-evidence-read-access', this);
  }

  async canRead(actor: AuthenticatedPrincipal, ownerId: string, tx?: DbTx): Promise<boolean> {
    const renewal = await this.renewals.find(ownerId, tx);
    if (!renewal) return false;
    if (actor.roles.includes('SUPER_ADMIN')) return true;
    if (!actor.roles.includes('IT_ADMIN')) return false;
    const [period] = await this.periods.getPurchaseFacts([renewal.subscriptionId], tx);
    return period ? (await this.parties.recordingAccessOf(actor, period, tx)).allowed : false;
  }
}
