import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { CatalogResponsibilityApi } from '../../catalog/public/catalog-responsibility.api';
import { LicensingApi } from '../../licensing/public/licensing.api';
import { RequestsApi } from '../../requests/public/requests.api';
import {
  commitmentToRelease,
  rightToRevokeOf,
  vendorAdminRoleLabel,
} from '../departure-deadline/departure-impact.policy';
import { heldOnOrBefore } from './transfer-effect.policy';
import { grantStatusOfSeats } from './transfer-old-rights.service';
import { rightsToTakeBack } from './transfer-sweep.policy';
import { grantSummaryOf, previewMoneyBackOf } from '../transfer-money/transfer-money.policy';
import type { TransferImpact, TransferImpactInput } from './transfer-impact.types';

const toOpenRequestImpact = <
  T extends { requestId: string; type: unknown; state: unknown; line: boolean; grantStage: unknown },
>({
  requestId,
  type,
  state,
  line,
  grantStage,
}: T): Pick<T, 'requestId' | 'type' | 'state' | 'line' | 'grantStage'> => ({
  requestId,
  type,
  state,
  line,
  grantStage,
});

/**
 * What a transfer does to a person, read and never written (`P23`, `MIN-7`, `QĐ-110n`, `QĐ-110o`, `QĐ-110p`): the personal rights the
 * system takes back when the grace ends, the paid requests of the old department it closes the day the transfer takes effect and those it
 * leaves to the IT Admin because a grant is being carried out, what the closed ones hold of the budget and give back, and the days the
 * grace ends and the person is told. The record of the transfer (`P6`) and the preview before it share this one reading, so what the Super
 * Admin is shown is what the system then does. It judges nothing and refuses nothing: the caller has already judged whether the person may
 * move, and says whether a head needs a successor. Everything is read in the transaction of the caller and no lock is taken.
 *
 * Not yet counted, for lack of a source: see {@link TransferImpact}.
 */
@Injectable()
export class TransferImpactService {
  constructor(
    private readonly licensing: LicensingApi,
    private readonly requests: RequestsApi,
    private readonly responsibilities: CatalogResponsibilityApi,
  ) {}

  async impactOf(tx: DbTx, input: TransferImpactInput): Promise<TransferImpact> {
    const seats = await this.licensing.listPersonalSeatsOf(input.employeeId, input.today, tx);
    const gone = await this.requests.previewBeneficiaryGone(tx, {
      employeeId: input.employeeId,
      scope: { kind: 'PAID_OLD_DEPARTMENT', oldDepartmentId: input.fromDepartmentId },
    });
    // Exclude assignments of QUEUED GRANT tasks that will be cancelled first, matching `TransferEffectsService.apply` (§14.2).
    const cancelledAssignmentIds = new Set(gone.cancelledAssignmentIds);
    const remainingSeats = seats.filter((seat) => !cancelledAssignmentIds.has(seat.assignmentId));
    const picture = heldOnOrBefore(remainingSeats, input.effectiveOn);
    const grantStatusOf = await grantStatusOfSeats(tx, this.licensing, remainingSeats);
    const toTakeBack = rightsToTakeBack(
      remainingSeats,
      { effectiveOn: input.effectiveOn, pictureIds: picture.map((seat) => seat.assignmentId) },
      grantStatusOf,
    );
    // Step (1) cancelled requests first, then step (2) unused right months on remaining commitments after subtracting (1).
    const alreadyReleasedByRequest = new Map<string, bigint>();
    for (const item of gone.heldToRelease) {
      alreadyReleasedByRequest.set(
        item.requestId,
        (alreadyReleasedByRequest.get(item.requestId) ?? 0n) + item.heldMinor,
      );
    }
    const unused = await this.requests.previewReleaseForTransfer(tx, {
      effectiveOn: input.effectiveOn,
      rights: picture.map((seat) => ({ assignmentId: seat.assignmentId, provisioningType: seat.provisioningType })),
      alreadyReleasedByRequest,
    });
    const moneyBack = previewMoneyBackOf(
      commitmentToRelease(gone.heldToRelease),
      unused.released.map((item) => ({ currency: item.currency, amountMinor: item.amountMinor.toString() })),
    );
    const answersFor = (await this.responsibilities.countResponsibilitiesOf([input.employeeId], tx)).get(
      input.employeeId,
    );
    const openRequestsToCancel = gone.wouldCancel.map(toOpenRequestImpact);
    const provisioningInFlight = gone.needsItCheck.map(toOpenRequestImpact);

    return {
      rightsToRevoke: toTakeBack.map(rightToRevokeOf),
      openRequestsToCancel,
      provisioningInFlight,
      commitmentToRelease: moneyBack.cancelledRequests,
      moneyBack,
      grantSummary: grantSummaryOf(openRequestsToCancel, provisioningInFlight),
      responsibilities: { subscriptions: answersFor?.subscriptions ?? 0, applications: answersFor?.applications ?? 0 },
      vendorAdminRoles: (await this.responsibilities.vendorAdminRolesOf(input.employeeId, tx)).map(
        vendorAdminRoleLabel,
      ),
      headSuccessorRequired: input.headSuccessorRequired,
    };
  }
}
