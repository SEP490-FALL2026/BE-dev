import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { LicensingApi } from '../../licensing/public/licensing.api';
import type { PersonalSeat, ProvisioningTaskStatus } from '../../licensing/public/licensing.types';
import { heldOnOrBefore } from './transfer-effect.policy';
import { OLD_RIGHTS_MAX, type OldRightWire } from './transfer-effect.dto';
import { snapshotRightOf, type SnapshotRight, type TransferSnapshotBefore } from './transfer-snapshot.json';

/** What the old rights of one transfer are read from. */
export interface OldRightsInput {
  employeeId: string;
  /** The day the transfer takes effect (or took effect). */
  effectiveOn: BusinessDate;
  /** A closed transfer has no right left to look for: each right of its picture has ended. */
  closed: boolean;
  /** The picture of the rights the day it took effect; null for a transfer that took effect before the grace existed. */
  snapshot: TransferSnapshotBefore | null;
  today: BusinessDate;
}

/**
 * Latest `GRANT` task status for seats whose `grantedOn` is still null, read sequentially on `tx`.
 * Shared across preview (`TransferImpactService`), revocation (`TransferRevocationService`), and closure (`TransferClosureService`).
 */
export async function grantStatusOfSeats(
  tx: DbTx,
  licensing: LicensingApi,
  seats: readonly Pick<PersonalSeat, 'assignmentId' | 'grantedOn'>[],
): Promise<Map<string, ProvisioningTaskStatus | null>> {
  const statusOf = new Map<string, ProvisioningTaskStatus | null>();
  for (const seat of seats) {
    if (seat.grantedOn === null) {
      statusOf.set(seat.assignmentId, await licensing.grantTaskStatusOfAssignment(tx, seat.assignmentId));
    }
  }

  return statusOf;
}

function snapshotState(
  chain: readonly PersonalSeat[],
  today: BusinessDate,
): Pick<OldRightWire, 'state' | 'revocation'> {
  const latestFirst = [...chain].sort((left, right) => right.effectiveFrom.localeCompare(left.effectiveFrom));
  const revocation =
    latestFirst.find((seat) => seat.revocation && seat.revocation.status !== 'COMPLETED')?.revocation ??
    latestFirst.find((seat) => seat.revocation?.status === 'COMPLETED')?.revocation;
  if (revocation) {
    return { state: 'REVOKING', revocation: { taskId: revocation.taskId, status: revocation.status } };
  }
  return {
    state: chain.some((seat) => seat.effectiveFrom <= today) ? 'HELD' : 'ENDED',
    revocation: null,
  };
}

/**
 * The old rights of a transfer as P7 and P8 show them (`QĐ-110p`): the rights of the picture taken the day the transfer took effect, each with
 * where it stands today (still held, being taken away by a task, or no longer held). A transfer that took effect before the grace existed has no
 * picture: its old rights are the ones the person holds now that began on or before that day. Read only, a fixed number of statements however
 * many rights there are.
 */
@Injectable()
export class TransferOldRightsService {
  constructor(private readonly licensing: LicensingApi) {}

  async of(input: OldRightsInput, tx?: DbTx): Promise<OldRightWire[]> {
    const seats = input.closed ? [] : await this.licensing.listPersonalSeatsOf(input.employeeId, input.today, tx);
    const base: SnapshotRight[] = (
      input.snapshot?.rights ?? (input.closed ? [] : heldOnOrBefore(seats, input.effectiveOn).map(snapshotRightOf))
    ).slice(0, OLD_RIGHTS_MAX);
    const held = new Map(seats.map((seat) => [seat.assignmentId, seat]));
    const chains =
      !input.closed && input.snapshot
        ? await this.licensing.renewalCarryChainsOf(
            tx,
            base.map((right) => right.assignmentId),
            input.employeeId,
          )
        : null;

    return base.map((right) => {
      const seat = held.get(right.assignmentId);
      const status = chains
        ? snapshotState(
            (chains.get(right.assignmentId) ?? []).flatMap((id) => {
              const link = held.get(id);
              return link ? [link] : [];
            }),
            input.today,
          )
        : {
            state:
              seat === undefined
                ? ('ENDED' as const)
                : seat.revocation === null
                  ? ('HELD' as const)
                  : ('REVOKING' as const),
            revocation: seat?.revocation ? { taskId: seat.revocation.taskId, status: seat.revocation.status } : null,
          };

      return {
        assignmentId: right.assignmentId,
        application: { id: right.applicationId, name: right.applicationName },
        plan: { id: right.planId, name: right.planName },
        provisioningType: right.provisioningType,
        ...status,
      };
    });
  }
}
