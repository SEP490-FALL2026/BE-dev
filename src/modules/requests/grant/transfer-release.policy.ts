import type { BusinessDate } from '../../../core/business-date';
import { fiscalYearOf } from '../../../core/fiscal-year';
import { BudgetsApi } from '../../budgets/public/budgets.api';
import type { MonthReleaseInput, SeatCommitment } from '../../budgets/public/budgets.types';
import type { ProvisioningKind } from '../../licensing/public/licensing.types';
import { revocationBreakdown, transferReleaseEndsOn, type SeatCoverage } from './seat-release.policy';

export interface TransferReleaseChain {
  assignmentId: string;
  employeeId?: string;
  grantRequestId: string | null;
  chainAssignmentIds: readonly string[];
  personalCommitmentMonths?: 1 | 12 | null;
}

export interface TransferReleasePlanInput {
  rights: readonly { assignmentId: string; provisioningType: ProvisioningKind }[];
  chains: readonly TransferReleaseChain[];
  commitments: readonly SeatCommitment[];
  coverage: ReadonlyMap<string, ReadonlyMap<string, SeatCoverage>>;
  effectiveOn: BusinessDate;
  releaseTerms?: (requestId: string, year: number, employeeId: string | null) => Partial<SeatCoverage> | undefined;
  /** Amounts already returned by step (1) cancelled requests, keyed by requestId, subtracted before step (2). */
  alreadyReleasedByRequest?: ReadonlyMap<string, bigint>;
}

export interface PlannedTransferReleaseItem {
  year: number;
  amountMinor: bigint;
  months?: readonly MonthReleaseInput[];
}

export interface PlannedTransferRelease {
  assignmentId: string;
  requestId: string;
  amounts: PlannedTransferReleaseItem[];
  takeMinor: bigint;
}

const commitmentKey = (requestId: string, year: number): string => `${requestId}:${year}`;

function initialRemainingMap(
  commitments: readonly SeatCommitment[],
  alreadyReleasedByRequest?: ReadonlyMap<string, bigint>,
): Map<string, bigint> {
  const remaining = new Map<string, bigint>();
  const ordered = [...commitments].sort((a, b) => a.requestId.localeCompare(b.requestId) || a.year - b.year);
  const leftToDeduct = new Map<string, bigint>(alreadyReleasedByRequest ?? []);
  for (const c of ordered) {
    const deduct = leftToDeduct.get(c.requestId) ?? 0n;
    const take = deduct < c.heldMinor ? deduct : c.heldMinor;
    if (take > 0n) leftToDeduct.set(c.requestId, deduct - take);
    remaining.set(commitmentKey(c.requestId, c.year), c.heldMinor - take);
  }
  return remaining;
}

function planCommitment(
  commitment: SeatCommitment,
  remainingHeld: bigint,
  coverage: SeatCoverage,
  endsOn: BusinessDate,
  transferYear: number,
): PlannedTransferReleaseItem | null {
  if (remainingHeld <= 0n) return null;
  const breakdown = revocationBreakdown({
    commitment: { ...commitment, heldMinor: remainingHeld },
    coverage,
    endsOn,
    currentYear: transferYear,
  });
  if (breakdown.amountMinor <= 0n) return null;
  const row = {
    id: commitmentKey(commitment.requestId, commitment.year),
    year: commitment.year,
    amountMinor: remainingHeld,
    releasedMinor: 0n,
    appliedMinor: 0n,
    state: 'HELD' as const,
  };
  const planned = BudgetsApi.planYearRelease([row], {
    year: commitment.year,
    amountMinor: breakdown.amountMinor,
    ...(breakdown.months.length > 0 ? { months: breakdown.months } : {}),
  });
  if (!planned.ok || planned.item === null || planned.item.takeMinor <= 0n) return null;

  return breakdown.months.length > 0
    ? { year: commitment.year, amountMinor: planned.item.takeMinor, months: breakdown.months }
    : { year: commitment.year, amountMinor: planned.item.takeMinor };
}

function planChainCommitments(
  chain: TransferReleaseChain,
  input: TransferReleasePlanInput,
  coverages: ReadonlyMap<string, SeatCoverage>,
  remaining: Map<string, bigint>,
  endsOn: BusinessDate,
  transferYear: number,
): PlannedTransferRelease[] {
  const byRequest = new Map<string, PlannedTransferReleaseItem[]>();
  for (const c of input.commitments) {
    const cov = coverages.get(c.requestId);
    if (cov === undefined) continue;
    const key = commitmentKey(c.requestId, c.year);
    const terms = input.releaseTerms?.(c.requestId, c.year, chain.employeeId ?? null);
    const item = planCommitment(c, remaining.get(key) ?? 0n, terms ? { ...cov, ...terms } : cov, endsOn, transferYear);
    if (item === null) continue;
    remaining.set(key, (remaining.get(key) ?? 0n) - item.amountMinor);
    byRequest.set(c.requestId, [...(byRequest.get(c.requestId) ?? []), item]);
  }
  const planned: PlannedTransferRelease[] = [];
  for (const [requestId, amounts] of byRequest) {
    const takeMinor = amounts.reduce((sum, item) => sum + item.amountMinor, 0n);
    if (takeMinor > 0n) planned.push({ assignmentId: chain.assignmentId, requestId, amounts, takeMinor });
  }
  return planned;
}

/**
 * Pure release plan for unused months of a person's old rights on transfer effective date (SPEC 1.7 §4.1.1).
 * Shared identically by live execution (`afterTransferEffective`) and read-only preview (`previewReleaseForTransfer`).
 */
export function planTransferRelease(input: TransferReleasePlanInput): PlannedTransferRelease[] {
  const transferYear = fiscalYearOf(input.effectiveOn);
  const remaining = initialRemainingMap(input.commitments, input.alreadyReleasedByRequest);
  const kindByAssignment = new Map(input.rights.map((r) => [r.assignmentId, r.provisioningType]));
  const result: PlannedTransferRelease[] = [];

  for (const chain of input.chains) {
    const kind = kindByAssignment.get(chain.assignmentId);
    if (kind === undefined || (kind === 'K1' && chain.personalCommitmentMonths === 12)) continue;
    const endsOn = transferReleaseEndsOn(kind, input.effectiveOn);
    const coverages = endsOn === null ? undefined : input.coverage.get(chain.assignmentId);
    if (endsOn === null || !coverages || coverages.size === 0) continue;
    result.push(...planChainCommitments(chain, input, coverages, remaining, endsOn, transferYear));
  }

  return result;
}
