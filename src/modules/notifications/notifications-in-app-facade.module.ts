import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { InAppNotificationRepo } from './inbox/in-app-notification.repo';
import { InboxService } from './inbox/inbox.service';
import { InAppNotificationsApi } from './public/in-app-notifications.api';

@Module({
  imports: [DatabaseModule],
  providers: [InAppNotificationRepo, InboxService, InAppNotificationsApi],
  exports: [InboxService, InAppNotificationsApi],
})
export class NotificationsInAppFacadeModule {}
