import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { MailTransport, SmtpMailTransport } from '../../infrastructure/mail/mail-transport';
import { EmailDispatcher } from './email/email-dispatcher.service';
import { HeldNotificationRepo } from './inbox/held-notification.repo';
import { HeldNotificationService } from './inbox/held-notification.service';
import { InAppNotificationRepo } from './inbox/in-app-notification.repo';
import { InboxService } from './inbox/inbox.service';
import { NotificationsRepo } from './notifications.repo';
import { EmailDeliveryApi } from './public/email-delivery.api';
import { NotificationsApi } from './public/notifications.api';
import { NotificationNameContributions } from './public/notifications.extension-points';
import { payloadCipherProvider } from './email/payload-cipher.service';

@Module({
  imports: [DatabaseModule],
  providers: [
    NotificationsRepo,
    InAppNotificationRepo,
    HeldNotificationRepo,
    HeldNotificationService,
    InboxService,
    NotificationsApi,
    EmailDeliveryApi,
    EmailDispatcher,
    NotificationNameContributions,
    { provide: MailTransport, useClass: SmtpMailTransport },
    payloadCipherProvider,
  ],
  // The facade for the business modules, the delivery contract for the worker loop and the inbox for the routes of
  // `NotificationsHttpModule` (the same context); the dispatcher stays private. The extension point the owners of names add to
  // is provided here, not in the HTTP module, so their listeners resolve it in every graph.
  exports: [NotificationsApi, EmailDeliveryApi, InboxService, NotificationNameContributions],
})
export class NotificationsModule {}
