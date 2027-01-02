import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { BudgetYearLockRepo } from '../budget/budget-year-lock.repo';
import { DecisionRepo } from '../budget/decision.repo';
import { VersionRepo } from '../budget/version.repo';
import { CycleRepo } from '../cycle/cycle.repo';

export interface RecordClosedBudgetYearInput {
  organizationId: string;
  year: number;
  ceilingMinor: bigint;
  poolReserveMinor: bigint;
  versions: readonly { costCenterId: string; baseMinor: bigint; reserveMinor: bigint }[];
  people: {
    preparer: { employeeId: string; hiredOn: BusinessDate };
    approver: { employeeId: string; hiredOn: BusinessDate };
  };
  today: BusinessDate;
}

const laterOf = (a: BusinessDate, b: BusinessDate): BusinessDate => (a >= b ? a : b);
const asUtcDate = (day: BusinessDate): Date => new Date(`${day}T00:00:00.000Z`);

/**
 * Local-only historical closed-year budget writer for the demo seed CLI, declared only in
 * `BudgetsLocalSeedFacadeModule`. Never loaded by the API or worker.
 */
@Injectable()
export class LocalDemoPastBudgetApi {
  constructor(
    private readonly cycles: CycleRepo,
    private readonly versions: VersionRepo,
    private readonly decisions: DecisionRepo,
    private readonly yearLock: BudgetYearLockRepo,
  ) {}

  async findCycleId(tx: DbTx, organizationId: string, year: number): Promise<string | null> {
    return (await this.cycles.findByYear(organizationId, year, tx))?.id ?? null;
  }

  async recordClosedYear(tx: DbTx, input: RecordClosedBudgetYearInput): Promise<'RECORDED' | 'PRESENT'> {
    this.validateInput(input);
    const ordered = [...input.versions].sort((a, b) => a.costCenterId.localeCompare(b.costCenterId));
    for (const version of ordered) {
      await this.yearLock.lock(tx, version.costCenterId, [input.year]);
    }
    if (await this.cycles.findByYear(input.organizationId, input.year, tx)) return 'PRESENT';

    const prevYear = input.year - 1;
    const cycle = await this.cycles.insert(tx, {
      organizationId: input.organizationId,
      year: input.year,
      submissionDeadline: `${prevYear}-12-15`,
      decisionDeadline: `${prevYear}-12-22`,
      annualCeilingMinor: input.ceilingMinor,
      sharedPoolReserveMinor: input.poolReserveMinor,
      currency: 'VND',
      priorities: null,
    });
    const openedDay = laterOf(`${prevYear}-12-10`, input.people.preparer.hiredOn);
    await this.cycles.open(tx, cycle.id, input.people.preparer.employeeId, asUtcDate(openedDay));

    for (const version of ordered) {
      await this.writeExpiredVersion(tx, input, version);
    }
    return 'RECORDED';
  }

  private validateInput(input: RecordClosedBudgetYearInput): void {
    const currentYear = Number(input.today.slice(0, 4));
    if (!Number.isInteger(input.year) || input.year >= currentYear) {
      throw new RangeError(`Closed budget year (${input.year}) must be before current year (${currentYear}).`);
    }
    if (input.ceilingMinor < 0n || input.poolReserveMinor < 0n) {
      throw new RangeError('Ceiling and pool reserve must be non-negative.');
    }
    for (const v of input.versions) {
      if (v.baseMinor < 0n || v.reserveMinor < 0n) {
        throw new RangeError(`Negative budget amount for costCenter ${v.costCenterId}.`);
      }
    }
  }

  private async writeExpiredVersion(
    tx: DbTx,
    input: RecordClosedBudgetYearInput,
    version: { costCenterId: string; baseMinor: bigint; reserveMinor: bigint },
  ): Promise<void> {
    const prevYear = input.year - 1;
    const createdDay = laterOf(`${prevYear}-12-15`, input.people.preparer.hiredOn);
    const sentDay = laterOf(`${prevYear}-12-18`, input.people.preparer.hiredOn);
    const decidedDay = laterOf(laterOf(`${prevYear}-12-22`, input.people.approver.hiredOn), sentDay);
    const createdAt = asUtcDate(createdDay);
    const sentAt = asUtcDate(sentDay);
    const decidedAt = asUtcDate(decidedDay);
    const expiredAt = asUtcDate(`${input.year + 1}-01-01`);

    const versionId = await this.versions.insert(tx, {
      organizationId: input.organizationId,
      costCenterId: version.costCenterId,
      year: input.year,
      kind: 'INITIAL',
      proposalId: null,
      basedOnVersionId: null,
      origin: 'BASELINE_NO_PROPOSAL',
      baseMinor: version.baseMinor,
      reserveMinor: version.reserveMinor,
      currency: 'VND',
      reservePercent: null,
      reserveReason: null,
      reason: null,
      createdByEmployeeId: input.people.preparer.employeeId,
      now: createdAt,
    });
    await this.versions.setSent(tx, versionId, input.people.preparer.employeeId, sentAt);
    await this.versions.setState(tx, versionId, 'APPROVED');
    await this.decisions.insert(tx, {
      organizationId: input.organizationId,
      versionId,
      decision: 'APPROVED',
      decidedByEmployeeId: input.people.approver.employeeId,
      deciderRole: 'SPENDING_APPROVER',
      reason: null,
      totalMinor: version.baseMinor + version.reserveMinor,
      previousTotalMinor: null,
      currency: 'VND',
      decidedAt,
    });
    await this.versions.expire(tx, versionId, { neverCurrent: false, now: expiredAt });
  }
}
