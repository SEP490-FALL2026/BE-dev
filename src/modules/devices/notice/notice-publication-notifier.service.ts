import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { NotificationsApi } from '../../notifications/public/notifications.api';
import { NoticeRepo } from './notice.repo';

/** Notifies every current holder of a collected, non-stopped device once when a new monitoring notice version is published (`US-09-03`). */
@Injectable()
export class NoticePublicationNotifier {
  constructor(
    private readonly repo: NoticeRepo,
    private readonly notifications: NotificationsApi,
  ) {}

  async tellHolders(
    tx: DbTx,
    input: { organizationId: string; noticeId: string; versionNumber: number; requiresReacknowledgement: boolean },
  ): Promise<number> {
    const holderIds = await this.repo.collectedHolderIds(tx, input.organizationId);
    for (const employeeId of holderIds) {
      await this.notifications.notifyInApp(tx, {
        organizationId: input.organizationId,
        recipientEmployeeId: employeeId,
        code: 'MONITORING_NOTICE_PUBLISHED',
        subject: null,
        params: {
          noticeId: input.noticeId,
          versionNumber: input.versionNumber,
          requiresReacknowledgement: input.requiresReacknowledgement,
        },
        eventKey: `MONITORING_NOTICE_PUBLISHED:${input.noticeId}:${employeeId}`,
      });
    }

    return holderIds.length;
  }
}
