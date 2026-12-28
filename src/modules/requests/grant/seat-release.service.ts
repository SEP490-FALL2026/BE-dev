import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import { fiscalYearOf } from '../../../core/fiscal-year';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { BudgetsApi } from '../../budgets/public/budgets.api';
import type {
  CommitmentReleaseInput,
  CommitmentReleaseReason,
  SeatCommitment,
} from '../../budgets/public/budgets.types';
import { LicensingApi } from '../../licensing/public/licensing.api';
import type {
  GrantOutcomeFacts,
  InPlaceSwitchFacts,
  RevocationTaskFacts,
  RightChain,
} from '../../licensing/public/licensing.types';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { SettledNextYearService } from '../late-grant/settled-next-year.service';
import type {
  TransferReleaseInput,
  TransferReleasePreviewInput,
  TransferReleaseResult,
} from '../public/requests.types';
import { planTransferRelease } from './transfer-release.policy';
import {
  givenAtTransfer,
  inPlaceCoverageInput,
  k1RevocationOutcome,
  lateGrantBreakdown,
  releasesBeforeGrant,
  revocationBreakdown,
  transferReleaseEndsOn,
  transferReleaseReference,
  type SeatCoverage,
  type SeatReleaseBreakdown,
} from './seat-release.policy';
import { SeatReleaseRepo } from './seat-release.repo';

function heldYearsOf(commitments: readonly SeatCommitment[]): Map<number, string[]> {
  const years = new Map<number, string[]>();
  for (const { origin, requestId, year } of commitments) {
    if (origin === 'YEAR_START') years.set(year, [...(years.get(year) ?? []), requestId]);
  }
  return years;
}

/**
 * Gives back by the day what a request holds for one seat (`RV-07`, `M-06`, `M-10`), in the transaction of the event: when the revocation of
 * the right is completed, the days after its end; when a K2 right is granted after its commitment began, the days before the grant; when the
 * transfer of the person who holds it takes effect, the days from that day (`QĐ-111bg`). The commitments are those of the request that made
 * the right and of every request to go on using of its chain, each for the months it covers, so the request that holds the right on the day
 * it ends gives back the rest and a later one gives back all of it. Business cases that give nothing back (no request, no commitment, a closed
 * year, a one-time price) do nothing and never throw; the budgets write the release and its audit (`BUDGET_COMMITMENT.RELEASED`, actor the
 * system), once for each task, whatever repeats it.
 */
@Injectable()
export class SeatReleaseService {
  constructor(
    private readonly budgets: BudgetsApi,
    private readonly organizationReads: OrganizationReadApi,
    private readonly repo: SeatReleaseRepo,
    private readonly licensing: LicensingApi,
    private readonly settled: SettledNextYearService,
  ) {}

  /**
   * The revocation `task` was completed: what the right would have cost after its end goes back. Anything else is ignored. A commitment that
   * gave back for this right the day a transfer took effect (its ledger says so) gives nothing back again, whoever asked for the revocation: the
   * rule is the ledger of each commitment, not the source of the task, so a right taken away by a departure in the grace gives nothing twice, a
   * transfer from before the release (no such release) gives at the revocation, and so does the commitment of a year that began in the grace (BLK-3, D-86).
   */
  async afterRevocation(tx: DbTx, task: RevocationTaskFacts, now: Date): Promise<void> {
    const completed = task.completed;
    if (task.status !== 'COMPLETED' || completed === undefined) return;
    const outcome = k1RevocationOutcome(completed);
    const endsOn = outcome.endsOn;
    if (endsOn === null) return;
    const coverages = await this.revocationCoverage(tx, completed);
    const k1PaidThrough =
      completed.provisioningType === 'K1' && completed.personalCommitmentMonths === 12 ? outcome.paidThroughOn : null;
    await this.give(tx, coverages, now, {
      reason: 'REVOKED',
      reference: `revocationTask:${task.id}`,
      employeeId: task.employeeId,
      breakdownOf: (commitment, coverage, currentYear) => {
        if (givenAtTransfer(commitment, completed.chainAssignmentIds)) return { amountMinor: 0n, months: [] };
        if (k1PaidThrough !== null && commitment.year <= fiscalYearOf(k1PaidThrough)) {
          return { amountMinor: 0n, months: [] };
        }

        return revocationBreakdown({ commitment, coverage, endsOn, currentYear });
      },
    });
  }

  /**
   * The transfer of a person takes effect (`QĐ-111bg`): for each old right the money the department they leave still holds goes back from the
   * day of the transfer, by the same share as a revocation on that day, once (the reference names the transfer and the right). A right whose
   * kind is not priced by the month, or that no request made, gives nothing. Returns what went back, by currency.
   */
  async afterTransferEffective(tx: DbTx, input: TransferReleaseInput, now: Date): Promise<TransferReleaseResult> {
    const { chains, coverage, requestIds } = await this.loadTransferFacts(tx, input);
    if (requestIds.length === 0) return { released: [] };
    const commitments = await this.budgets.lockSeatCommitments(tx, requestIds, fiscalYearOf(input.effectiveOn));
    const planned = planTransferRelease({
      rights: input.rights,
      chains,
      commitments,
      coverage,
      releaseTerms: await this.settled.releaseTermsOf(tx, heldYearsOf(commitments)),
      effectiveOn: input.effectiveOn,
    });
    const byRequest = new Map<string, bigint>();
    for (const step of planned) {
      const released = await this.budgets.releaseForRequest(tx, {
        requestId: step.requestId,
        reason: 'TRANSFER_EFFECTIVE',
        reference: transferReleaseReference(input.transferId, step.assignmentId),
        amounts: step.amounts,
        now,
      });
      const sum = released.reduce((acc, item) => acc + item.releasedMinor, 0n);
      if (sum > 0n) byRequest.set(step.requestId, (byRequest.get(step.requestId) ?? 0n) + sum);
    }

    return { released: await this.byCurrency(tx, byRequest) };
  }

  /**
   * Read-only preview of what `afterTransferEffective` would return to the old department budget, using the exact same
   * `planTransferRelease` calculation without locking or writing anything (SPEC 1.7 §4.1.1).
   */
  async previewReleaseForTransfer(tx: DbTx, input: TransferReleasePreviewInput): Promise<TransferReleaseResult> {
    const { chains, coverage, requestIds } = await this.loadTransferFacts(tx, input);
    if (requestIds.length === 0) return { released: [] };
    const commitments = await this.budgets.readSeatCommitments(requestIds, fiscalYearOf(input.effectiveOn), tx);
    const planned = planTransferRelease({
      rights: input.rights,
      chains,
      commitments,
      coverage,
      releaseTerms: await this.settled.releaseTermsOf(tx, heldYearsOf(commitments)),
      effectiveOn: input.effectiveOn,
      alreadyReleasedByRequest: input.alreadyReleasedByRequest,
    });
    const byRequest = new Map<string, bigint>();
    for (const step of planned) {
      byRequest.set(step.requestId, (byRequest.get(step.requestId) ?? 0n) + step.takeMinor);
    }

    return { released: await this.byCurrency(tx, byRequest) };
  }

  private async loadTransferFacts(tx: DbTx, input: Pick<TransferReleaseInput, 'effectiveOn' | 'rights'>) {
    const priced = input.rights.filter(
      (right) => transferReleaseEndsOn(right.provisioningType, input.effectiveOn) !== null,
    );
    const chains =
      priced.length === 0
        ? []
        : await this.licensing.listRightChainsOf(
            tx,
            priced.map((right) => right.assignmentId),
          );
    const coverage = new Map<string, Map<string, SeatCoverage>>();
    const requestIdSet = new Set<string>();
    for (const chain of chains) {
      const kind = priced.find((right) => right.assignmentId === chain.assignmentId)?.provisioningType;
      if (kind === 'K1' && chain.personalCommitmentMonths === 12) continue;
      const cov = await this.repo.coverageOf(tx, {
        requestIds: chain.grantRequestId === null ? [] : [chain.grantRequestId],
        assignmentIds: chain.chainAssignmentIds,
        grant: { requestId: chain.grantRequestId, startDate: chain.grantedStartDate, endDate: chain.grantedEndDate },
      });
      coverage.set(chain.assignmentId, cov);
      for (const reqId of cov.keys()) requestIdSet.add(reqId);
    }

    return { chains, coverage, requestIds: [...requestIdSet] };
  }

  /** Returns all request ids covering the money scope of `source` (grant request + renewal requests of its chain). */
  async requestIdsCovering(tx: DbTx, source: RightChain): Promise<string[]> {
    const coverages = await this.repo.coverageOf(tx, inPlaceCoverageInput(source));

    return [...coverages.keys()];
  }

  async requestIdsForTransfer(tx: DbTx, input: TransferReleaseInput): Promise<string[]> {
    return (await this.loadTransferFacts(tx, input)).requestIds;
  }

  async requestIdsForRevocation(tx: DbTx, task: RevocationTaskFacts): Promise<string[]> {
    if (task.status !== 'COMPLETED' || !task.completed) return [];
    return [...(await this.revocationCoverage(tx, task.completed)).keys()];
  }

  private revocationCoverage(tx: DbTx, completed: NonNullable<RevocationTaskFacts['completed']>) {
    return this.repo.coverageOf(tx, {
      requestIds: completed.grantRequestId === null ? [] : [completed.grantRequestId],
      assignmentIds: completed.chainAssignmentIds,
      grant: {
        requestId: completed.grantRequestId,
        startDate: completed.grantedStartDate,
        endDate: completed.grantedEndDate,
      },
    });
  }

  /**
   * Locks all tier-9 commitments (and then their tier-9b month slices) for `source`'s money scope union `requestId`
   * in one ordered call before `afterGrant` and `afterInPlaceSwitch` (`SPEC-S 2.0 §5.4`).
   */
  async lockInPlaceCommitments(
    tx: DbTx,
    requestId: string,
    inPlaceSwitch: InPlaceSwitchFacts,
    now: Date,
  ): Promise<void> {
    const scope = await this.requestIdsCovering(tx, inPlaceSwitch.source);
    const requestIds = [...new Set([...scope, requestId])].sort();
    const today = await this.organizationReads.businessToday(now, tx);
    const fromYear = Math.min(fiscalYearOf(inPlaceSwitch.endedOn), fiscalYearOf(today));
    await this.budgets.lockSeatCommitments(tx, requestIds, fromYear);
  }

  /** Locks tier-9 commitments (and tier-9b month slices) of `requestIds` for `year` in one ordered call (`SPEC-S 2.0 §5.10`). */
  async lockForYearStartCatchUp(tx: DbTx, requestIds: readonly string[], year: number): Promise<void> {
    if (requestIds.length === 0) return;
    await this.budgets.lockSeatCommitments(tx, [...new Set(requestIds)].sort(), year);
  }

  /** Releases the remaining commitment of the replaced seat after an in-place plan switch completes (`QĐ-127e`). */
  async afterInPlaceSwitch(
    tx: DbTx,
    input: { source: RightChain; endedOn: BusinessDate; grantTaskId: string },
    now: Date,
  ): Promise<void> {
    const coverages = await this.repo.coverageOf(tx, inPlaceCoverageInput(input.source));
    await this.give(tx, coverages, now, {
      reason: 'REVOKED',
      reference: `planSwitchInPlace:${input.grantTaskId}`,
      employeeId: input.source.employeeId ?? null,
      currentYear: fiscalYearOf(input.endedOn),
      breakdownOf: (commitment, coverage, currentYear) => {
        if (givenAtTransfer(commitment, input.source.chainAssignmentIds)) return { amountMinor: 0n, months: [] };

        return revocationBreakdown({ commitment, coverage, endsOn: input.endedOn, currentYear });
      },
    });
  }

  /** Gives back unused approval months for monthly K1 and the days before grant for K2. */
  async afterGrant(
    tx: DbTx,
    requestId: string,
    employeeId: string | null,
    facts: GrantOutcomeFacts,
    now: Date,
  ): Promise<void> {
    if (facts.provisioningType === 'K1') return this.afterK1Grant(tx, requestId, facts, now);
    if (!releasesBeforeGrant(facts.provisioningType)) return;
    const grantedOn: BusinessDate = facts.grantedOn;
    const coverages = await this.repo.coverageOf(tx, {
      requestIds: [requestId],
      assignmentIds: [],
      grant: { requestId, startDate: facts.effectiveFrom, endDate: facts.expectedEndDate },
    });
    await this.give(tx, coverages, now, {
      reason: 'LATE_GRANT',
      reference: `grantAssignment:${facts.assignmentId}`,
      employeeId,
      breakdownOf: (commitment, coverage, currentYear) =>
        lateGrantBreakdown({ commitment, coverage, grantedOn, currentYear }),
    });
  }

  private async afterK1Grant(tx: DbTx, requestId: string, facts: GrantOutcomeFacts, now: Date): Promise<void> {
    const release = await this.settled.unusedK1ApprovalOf(tx, requestId, facts.grantedOn, facts.expectedEndDate);
    if (!release || release.amountMinor <= 0n) return;
    const commitments = await this.budgets.lockSeatCommitments(tx, [requestId], release.year);
    const approval = commitments.find((row) => row.origin === 'APPROVAL' && row.year === release.year);
    if (!approval || approval.heldMinor <= 0n) return;
    await this.budgets.releaseForRequest(tx, {
      requestId,
      reason: 'LATE_GRANT',
      reference: `grantAssignment:${facts.assignmentId}`,
      amounts: [
        {
          year: release.year,
          amountMinor: approval.heldMinor < release.amountMinor ? approval.heldMinor : release.amountMinor,
        },
      ],
      now,
    });
  }

  /** The amounts that went back, added up by the currency their request is committed in. */
  private async byCurrency(
    tx: DbTx,
    byRequest: ReadonlyMap<string, bigint>,
  ): Promise<TransferReleaseResult['released']> {
    if (byRequest.size === 0) return [];
    const currencies = new Map(
      (await this.budgets.committedByRequests([...byRequest.keys()], tx)).map((item) => [
        item.requestId,
        item.currency,
      ]),
    );
    const totals = new Map<string, bigint>();
    for (const [requestId, amountMinor] of byRequest) {
      const currency = currencies.get(requestId);
      if (currency !== undefined && amountMinor > 0n) totals.set(currency, (totals.get(currency) ?? 0n) + amountMinor);
    }

    return [...totals]
      .map(([currency, amountMinor]) => ({ currency, amountMinor }))
      .sort((a, b) => a.currency.localeCompare(b.currency));
  }

  /** Releases what `shareOf` says for each commitment and returns, by request, what really went back. */
  private async give(
    tx: DbTx,
    coverages: Map<string, SeatCoverage>,
    now: Date,
    by: {
      reason: Extract<CommitmentReleaseReason, 'REVOKED' | 'LATE_GRANT' | 'TRANSFER_EFFECTIVE'>;
      reference: string;
      employeeId: string | null;
      currentYear?: number;
      breakdownOf: (commitment: SeatCommitment, coverage: SeatCoverage, currentYear: number) => SeatReleaseBreakdown;
    },
  ): Promise<Map<string, bigint>> {
    const given = new Map<string, bigint>();
    if (coverages.size === 0) return given;
    // The years before the year of today are closed: their commitments are left as they are.
    const currentYear = by.currentYear ?? fiscalYearOf(await this.organizationReads.businessToday(now, tx));
    const commitments = await this.budgets.lockSeatCommitments(tx, [...coverages.keys()], currentYear);
    const releaseTerms = await this.settled.releaseTermsOf(tx, heldYearsOf(commitments));
    const amounts = new Map<string, NonNullable<CommitmentReleaseInput['amounts']>[number][]>();
    for (const commitment of commitments) {
      const coverage = coverages.get(commitment.requestId);
      if (coverage === undefined) continue;
      const terms = releaseTerms(commitment.requestId, commitment.year, by.employeeId);
      const breakdown = by.breakdownOf(commitment, terms ? { ...coverage, ...terms } : coverage, currentYear);
      if (breakdown.amountMinor <= 0n) continue;
      const entry =
        breakdown.months.length > 0
          ? { year: commitment.year, amountMinor: breakdown.amountMinor, months: breakdown.months }
          : { year: commitment.year, amountMinor: breakdown.amountMinor };
      amounts.set(commitment.requestId, [...(amounts.get(commitment.requestId) ?? []), entry]);
    }
    for (const [requestId, items] of amounts) {
      const released = await this.budgets.releaseForRequest(tx, {
        requestId,
        reason: by.reason,
        reference: by.reference,
        amounts: items,
        now,
      });
      given.set(
        requestId,
        released.reduce((sum, commitment) => sum + commitment.releasedMinor, 0n),
      );
    }

    return given;
  }
}
