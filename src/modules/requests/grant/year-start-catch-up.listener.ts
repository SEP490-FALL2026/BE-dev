import { Injectable, type OnModuleInit } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { LicensingOpenGrantsApi } from '../../licensing/public/licensing-open-grants.api';
import {
  YearStartPassCompletedListeners,
  YearStartTransferReader,
  type YearStartPassCompleted,
} from '../public/requests.extension-points';
import { SeatReleaseService } from './seat-release.service';

/** Applies the seat releases that could not use a year-start commitment before the pass made it. */
@Injectable()
export class YearStartCatchUpListener implements OnModuleInit {
  static readonly binds = [YearStartPassCompletedListeners] as const;

  constructor(
    private readonly yearStartCompleted: YearStartPassCompletedListeners,
    private readonly openGrants: LicensingOpenGrantsApi,
    private readonly seats: SeatReleaseService,
    private readonly transfers: YearStartTransferReader,
  ) {}

  onModuleInit(): void {
    this.yearStartCompleted.add('year-start-catch-up', (tx, event) => this.handle(tx, event));
  }

  async handle(tx: DbTx, event: YearStartPassCompleted): Promise<void> {
    const fromDate = `${event.year}-01-01`;
    const transfers = await this.transfers.appliedFrom(tx, event.organizationId, fromDate);
    const { grants, revocations } = await this.openGrants.listOrdinaryCompletedFrom(tx, event.organizationId, fromDate);
    const switches = await this.openGrants.listInPlaceSwitchesCompletedFrom(tx, event.organizationId, fromDate);
    const allRequestIds = grants.map(({ requestId }) => requestId);
    for (const transfer of transfers) allRequestIds.push(...(await this.seats.requestIdsForTransfer(tx, transfer)));
    for (const revocation of revocations)
      allRequestIds.push(...(await this.seats.requestIdsForRevocation(tx, revocation)));
    for (const sw of switches) {
      allRequestIds.push(sw.grantRequestId, ...(await this.seats.requestIdsCovering(tx, sw.source)));
    }
    if (allRequestIds.length === 0) return;
    const fromYear = grants.some(({ facts }) => facts.provisioningType === 'K1') ? event.year - 1 : event.year;
    await this.seats.lockForYearStartCatchUp(tx, [...new Set(allRequestIds)].sort(), fromYear);

    for (const transfer of transfers) await this.seats.afterTransferEffective(tx, transfer, event.now);
    for (const revocation of revocations) await this.seats.afterRevocation(tx, revocation, event.now);
    for (const sw of switches) {
      await this.seats.afterInPlaceSwitch(
        tx,
        { source: sw.source, endedOn: sw.endedOn, grantTaskId: sw.grantTaskId },
        event.now,
      );
      await this.seats.afterGrant(
        tx,
        sw.grantRequestId,
        sw.newAssignment.employeeId,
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
    for (const grant of grants) {
      await this.seats.afterGrant(tx, grant.requestId, grant.employeeId, grant.facts, event.now);
    }
  }
}
