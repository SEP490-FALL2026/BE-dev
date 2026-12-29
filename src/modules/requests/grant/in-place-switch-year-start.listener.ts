import { Injectable, type OnModuleInit } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { LicensingOpenGrantsApi } from '../../licensing/public/licensing-open-grants.api';
import { YearStartPassCompletedListeners, type YearStartPassCompleted } from '../public/requests.extension-points';
import { SeatReleaseService } from './seat-release.service';

/**
 * Catches up money releases (`REVOKED` on replaced seat, `LATE_GRANT` on new seat) for in-place plan switches
 * completed on or after `year-01-01` before the 01/01 commitment pass created `year`'s commitments (`SPEC-S 2.0 §5.10`).
 */
@Injectable()
export class InPlaceSwitchYearStartListener implements OnModuleInit {
  static readonly binds = [YearStartPassCompletedListeners] as const;

  constructor(
    private readonly yearStartCompleted: YearStartPassCompletedListeners,
    private readonly openGrants: LicensingOpenGrantsApi,
    private readonly seats: SeatReleaseService,
  ) {}

  onModuleInit(): void {
    this.yearStartCompleted.add('in-place-switch-catch-up', (tx, event) => this.handle(tx, event));
  }

  async handle(tx: DbTx, event: YearStartPassCompleted): Promise<void> {
    const fromDate = `${event.year}-01-01`;
    const switches = await this.openGrants.listInPlaceSwitchesCompletedFrom(tx, event.organizationId, fromDate);
    if (switches.length === 0) return;

    const allRequestIds = new Set<string>();
    for (const sw of switches) {
      const covered = await this.seats.requestIdsCovering(tx, sw.source);
      for (const id of covered) allRequestIds.add(id);
      allRequestIds.add(sw.grantRequestId);
    }
    await this.seats.lockForYearStartCatchUp(tx, [...allRequestIds].sort(), event.year);

    for (const sw of switches) {
      await this.seats.afterInPlaceSwitch(
        tx,
        { source: sw.source, endedOn: sw.endedOn, grantTaskId: sw.grantTaskId },
        event.now,
      );
      await this.seats.afterGrant(
        tx,
        sw.grantRequestId,
        {
          taskId: sw.grantTaskId,
          fromPool: sw.grantFromPool,
          provisioningType: 'K2',
          grantedOn: sw.newAssignment.grantedOn,
          assignmentId: sw.newAssignment.id,
          effectiveFrom: sw.newAssignment.effectiveFrom,
          expectedEndDate: sw.newAssignment.expectedEndDate,
        },
        event.now,
      );
    }
  }
}
