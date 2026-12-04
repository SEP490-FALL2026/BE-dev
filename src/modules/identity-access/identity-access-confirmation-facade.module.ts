import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { AccountRateLimitModule } from '../../infrastructure/security/account-rate-limit.module';
import { AuditModule } from '../audit/audit.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { OrganizationModule } from '../organization/organization.module';
import { ConfirmationChallengeRepo } from './confirmation/confirmation-challenge.repo';
import { ConfirmationChallengeService } from './confirmation/confirmation-challenge.service';
import { IdentityAccessFacadeModule } from './identity-access-facade.module';
import { ConfirmationChallengesApi } from './public/confirmation-challenges.api';

/** The codes by email that confirm an act, for the graphs whose modules ask for them (budgets). Only the facade is exported. */
@Module({
  imports: [
    DatabaseModule,
    AuditModule,
    NotificationsModule,
    OrganizationModule,
    IdentityAccessFacadeModule,
    AccountRateLimitModule,
  ],
  providers: [ConfirmationChallengeRepo, ConfirmationChallengeService, ConfirmationChallengesApi],
  exports: [ConfirmationChallengesApi],
})
export class IdentityAccessConfirmationFacadeModule {}
