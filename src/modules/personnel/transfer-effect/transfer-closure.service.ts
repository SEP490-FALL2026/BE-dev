import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { AuditApi } from '../../audit/public/audit.api';
import { LicensingApi } from '../../licensing/public/licensing.api';
import type { PersonalSeat, ProvisioningTaskStatus } from '../../licensing/public/licensing.types';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { personnelSystemAuditEvent } from '../personnel-audit-event.mapper';
import { TransferEffectRepo } from './transfer-effect.repo';
import type { HeldTransfer } from './transfer-effect.types';
import type { SnapshotRight, TransferSnapshotAfter } from './transfer-snapshot.json';
import {
  closureDue,
  grantingRightsOf,
  pictureIdsOf,
  regrantsPendingOf,
  rightOutcome,
  rightsToTakeBack,
  sweptOf,
} from './transfer-sweep.policy';

interface Finish {
  seats: readonly PersonalSeat[];
  today: BusinessDate;
  now: Date;
}

/**
 * Closes an effective transfer once no old right remains open (and no pending regrant waits until T-A4),
 * recording `closed_by_system = true`, `snapshot_after`, and audit `DEPARTMENT_TRANSFER.CLOSED`.
 */
@Injectable()
export class TransferClosureService {
  constructor(
    private readonly licensing: LicensingApi,
    private readonly organizationReads: OrganizationReadApi,
    private readonly graces: TransferEffectRepo,
    private readonly audit: AuditApi,
  ) {}

  /** Closes the held transfer when nothing is left to take back; false when something remains open. */
  async closeIfDue(tx: DbTx, held: HeldTransfer, now: Date = new Date()): Promise<boolean> {
    const today = await this.organizationReads.businessToday(now, tx);
    const seats = await this.licensing.listPersonalSeatsOf(held.employeeId, today, tx);
    const grantStatusOf = new Map<string, ProvisioningTaskStatus | null>();
    for (const seat of seats) {
      if (seat.grantedOn === null) {
        grantStatusOf.set(seat.assignmentId, await this.licensing.grantTaskStatusOfAssignment(tx, seat.assignmentId));
      }
    }
    const picture = { effectiveOn: held.effectiveOn, pictureIds: pictureIdsOf(held) };
    const waiting = await this.licensing.listWaitingRegrants(held.employeeId, tx);
    const left = {
      openRights: rightsToTakeBack(seats, picture, grantStatusOf).length,
      grantingRights: grantingRightsOf(seats, picture, grantStatusOf).length,
      pendingRegrants: regrantsPendingOf(waiting, picture),
    };
    if (!closureDue(sweptOf(held), left)) return false;

    return this.finish(tx, held, { seats, today, now });
  }

  private async finish(tx: DbTx, held: HeldTransfer, how: Finish): Promise<boolean> {
    const rights: SnapshotRight[] = held.snapshotBefore?.rights ?? [];
    const after = await this.outcomesOf(tx, held, rights, how);
    if (!(await this.graces.close(tx, held.id, { at: how.now, after }))) return false;
    await this.audit.record(
      tx,
      personnelSystemAuditEvent(
        held.organizationId,
        'DEPARTMENT_TRANSFER.CLOSED',
        'DepartmentTransfer',
        held.id,
        `transfer-effect:${held.id}`,
        { closed: false },
        {
          employeeId: held.employeeId,
          closedBySystem: true,
          rights: after.rights.length,
          ...countsOf(after),
        },
      ),
    );

    return true;
  }

  private async outcomesOf(
    tx: DbTx,
    held: HeldTransfer,
    rights: readonly SnapshotRight[],
    how: Finish,
  ): Promise<TransferSnapshotAfter> {
    const ids = rights.map((right) => right.assignmentId);
    const revoked = await this.licensing.listRevocationsOpenedFor(
      { sources: ['TRANSFER'], referenceId: held.id },
      ids,
      tx,
    );
    const regranted = await this.licensing.listRegrantedAssignments(ids, tx);

    return {
      takenOn: how.today,
      rights: rights.map((right) => ({
        assignmentId: right.assignmentId,
        outcome: rightOutcome({
          held: false,
          revoked: revoked.has(right.assignmentId),
          regranted: regranted.has(right.assignmentId),
        }),
      })),
    };
  }
}

/** How many rights ended in each way, for the Audit Trail. */
function countsOf(after: TransferSnapshotAfter): Record<string, number> {
  const counts = { revoked: 0, ended: 0, regranted: 0 };
  for (const right of after.rights) {
    if (right.outcome === 'REVOKED') counts.revoked += 1;
    else if (right.outcome === 'REGRANTED') counts.regranted += 1;
    else counts.ended += 1;
  }

  return counts;
}
