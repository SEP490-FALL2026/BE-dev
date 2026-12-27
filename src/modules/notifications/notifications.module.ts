import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EnvironmentVariables } from '../../infrastructure/config/env-schema';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { MailDomainMxResolver, NodeDnsMailDomainMxResolver } from '../../infrastructure/mail/mail-domain-mx.resolver';
import { MailTransport, ResendMailTransport, SmtpMailTransport } from '../../infrastructure/mail/mail-transport';
import { EmailDispatcher } from './email/email-dispatcher.service';
import { EmailRecipientValidatorService } from './email/email-recipient-validator.service';
import { HeldNotificationRepo } from './inbox/held-notification.repo';
import { HeldNotificationService } from './inbox/held-notification.service';
import { NotificationsInAppFacadeModule } from './notifications-in-app-facade.module';
import { NotificationsRepo } from './notifications.repo';
import { EmailDeliveryApi } from './public/email-delivery.api';
import { NotificationsApi } from './public/notifications.api';
import { NotificationNameContributions } from './public/notifications.extension-points';
import { payloadCipherProvider } from './email/payload-cipher.service';

@Module({
  imports: [DatabaseModule, NotificationsInAppFacadeModule],
  providers: [
    NotificationsRepo,
    HeldNotificationRepo,
    HeldNotificationService,
    NotificationsApi,
    EmailDeliveryApi,
    EmailDispatcher,
    EmailRecipientValidatorService,
    NotificationNameContributions,
    { provide: MailDomainMxResolver, useClass: NodeDnsMailDomainMxResolver },
    {
      provide: MailTransport,
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvironmentVariables, true>): MailTransport =>
        config.get('MAIL_PROVIDER', { infer: true }) === 'resend'
          ? new ResendMailTransport(config)
          : new SmtpMailTransport(config),
    },
    payloadCipherProvider,
  ],
  // The facade for the business modules, the delivery contract for the worker loop and the inbox for the routes of
  // `NotificationsHttpModule` (the same context); the dispatcher stays private. The extension point the owners of names add to
  // is provided here, not in the HTTP module, so their listeners resolve it in every graph.
  exports: [NotificationsApi, EmailDeliveryApi, NotificationsInAppFacadeModule, NotificationNameContributions],
})
export class NotificationsModule {}
