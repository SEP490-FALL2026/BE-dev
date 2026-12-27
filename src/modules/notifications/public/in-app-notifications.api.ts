import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { InboxService } from '../inbox/inbox.service';
import type { InAppNotificationInput } from './notifications.types';

/** Writes in-app notices in graphs that only need the inbox. */
@Injectable()
export class InAppNotificationsApi {
  constructor(private readonly inbox: InboxService) {}

  notifyInApp(tx: DbTx, input: InAppNotificationInput): Promise<boolean> {
    return this.inbox.deliver(tx, input);
  }
}
