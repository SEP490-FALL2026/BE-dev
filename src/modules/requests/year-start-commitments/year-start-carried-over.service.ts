import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import type { AccessRequestLineState } from '../../../generated/prisma/client';
import { TransactionRunner, type DbTx } from '../../../infrastructure/database/transaction-runner';
import type { CarriedOverRow, LateGrantCarry } from '../../budgets/public/budgets.extension-points';
import { LicensingSeatMonthApi } from '../../licensing/public/licensing-seat-month.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { CarriedOverRowsService, type ApprovedCarriedItem } from '../carried-over-rows/carried-over-rows.service';
import { SettledNextYearRepo } from '../late-grant/settled-next-year.repo';
import type { NewSeatHold } from '../late-grant/settled-next-year.types';
import { YearStartTransferReader } from '../public/requests.extension-points';
import {
  YEAR_START_BATCH_SIZE,
  YearStartCommitmentsBatchService,
  type YearStartPassContext,
} from './year-start-commitments-batch.service';
import { YearStartCommitmentsRepo } from './year-start-commitments.repo';
import { carriedOverByCostCenter } from './year-start-commitments.policy';

/** Single-source carried-over rows for a year plus the IDs of approved requests inspected by the 01/01 pass rule. */
export interface CarriedOverSnapshot {
  rows: CarriedOverRow[];
  consideredApprovedIds: Set<string>;
}

const HOLDING_LINE_STATES = new Set<AccessRequestLineState | null>([
  null, // A single-beneficiary request has no group line.
  'APPROVED',
  'EXECUTING',
  'AWAITING_IT_CLOSE',
  'COMPLETED',
]);

/**
 * What the Cost Centers carry into the year that begins (`QĐ-111ac`, `QĐ-111k`, `SPEC §4.2.1`): what the pass of 01/01 of that year would commit in each of
 * them, worked out now. It is a dry run of the one rule of the pass (`YearStartCommitmentsBatchService.judgeBatch`: the seats that still stand
 * after 31/12, what the approval kept of the year or twelve months of the monthly price of 01/01, the department that bears the cost, the
 * requests that hold a commitment for the year already left out), so the budget of the year after is made on the number the year will really
 * start with and the two never disagree.
 *
 * It only reads. No request is locked (a request being decided at the same moment is read as it stands, and nobody waits for the budgets),
 * nothing is committed and the Audit Trail is not written: the requests the pass would leave out, and why, are the business of the pass.
 * Every amount is in dong, like every commitment of the pass (`QĐ-111an`).
 */
@Injectable()
export class YearStartCarriedOverService {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly repo: YearStartCommitmentsRepo,
    private readonly batches: YearStartCommitmentsBatchService,
    private readonly organization: OrganizationReadApi,
    private readonly rowsService: CarriedOverRowsService,
    private readonly settledRepo: SettledNextYearRepo,
    private readonly licensing: LicensingSeatMonthApi,
    private readonly transfers: YearStartTransferReader,
  ) {}

  /** Each Cost Center that carries something into `year`, with the amount; one that carries nothing is not in the answer. Reads in `tx`, or in a transaction of its own. */
  async carriedOverOf(costCenterIds: readonly string[], year: number, tx?: DbTx): Promise<Map<string, bigint>> {
    if (costCenterIds.length === 0) return new Map();

    return tx === undefined
      ? this.runner.run((own) => this.read(own, costCenterIds, year))
      : this.read(tx, costCenterIds, year);
  }

  /**
   * Single-source `APPROVED` + `PENDING_SPEND` rows for `year` across the organization (`SPEC §4.2.1, §4.2.5`),
   * together with the set of approved request IDs considered by the 01/01 pass rule.
   */
  async carriedOverSnapshotOf(year: number, tx?: DbTx): Promise<CarriedOverSnapshot> {
    const consideredApprovedIds = new Set<string>();
    const rows = await this.rowsService.rowsOf(
      year,
      (own, organizationId, targetYear, now, today) =>
        this.judgeApproved(own, organizationId, targetYear, now, today, consideredApprovedIds),
      tx,
    );

    return { rows, consideredApprovedIds };
  }

  /**
   * Judges every approved request of `organizationId` for `year` by the 01/01 pass rule without writing or locking.
   * Each returned item carries its 01/01 bearing Cost Center (`HoldItem.costCenterId`) and request metadata.
   */
  async judgeApproved(
    tx: DbTx,
    organizationId: string,
    year: number,
    now: Date,
    today: BusinessDate,
    consideredIds?: Set<string>,
    extra?: LateGrantCarry[],
  ): Promise<ApprovedCarriedItem[]> {
    const pass: YearStartPassContext = { organizationId, year, now, today };
    const approved: ApprovedCarriedItem[] = [];
    let afterId: string | null = null;
    for (;;) {
      const rows = await this.repo.readBatch(tx, pass.organizationId, afterId, YEAR_START_BATCH_SIZE);
      if (rows.length === 0) break;
      afterId = rows[rows.length - 1].id;
      const byId = new Map(rows.map((row) => [row.id, row]));
      if (consideredIds) for (const row of rows) consideredIds.add(row.id);
      const judged = await this.batches.judgeBatch(tx, pass, rows);
      if (extra && judged?.seatHolds) {
        const byRequest = new Map(judged.items.map(({ requestId, costCenterId }) => [requestId, costCenterId]));
        extra.push(
          ...judged.seatHolds
            .filter((seat) => seat.extraMonths > 0)
            .map((seat) => carryOf(seat, byRequest.get(seat.requestId) ?? null)),
        );
      }
      for (const item of judged?.items ?? []) {
        const candidate = byId.get(item.requestId);
        if (!candidate) continue;
        approved.push({
          requestId: item.requestId,
          costCenterId: item.costCenterId,
          amountMinor: item.amountMinor,
          departmentId: candidate.departmentId,
          state: candidate.state,
          planId: candidate.planId,
        });
      }
    }

    return approved;
  }

  async lateGrantCarriesOf(year: number, tx?: DbTx): Promise<LateGrantCarry[]> {
    const read = async (own: DbTx) => {
      const organization = await this.organization.getOrganization(own);
      if (!organization) return [];
      const now = new Date();
      const today = await this.organization.businessToday(now, own);
      const preview: LateGrantCarry[] = [];
      await this.judgeApproved(own, organization.id, year, now, today, undefined, preview);
      const held = await this.settledRepo.holdsForYear(own, organization.id, year);
      const persisted = new Set(held.map(({ requestId }) => requestId));
      const candidates = held.filter(
        ({ extraMonths, lineState }) => extraMonths > 0 && HOLDING_LINE_STATES.has(lineState),
      );
      const grantRequestIds = [...new Set(candidates.map(({ requestId }) => requestId))];
      const transfers =
        grantRequestIds.length === 0 ? [] : await this.transfers.appliedFrom(own, organization.id, `${year}-01-01`);
      const transferredAssignmentIds = transfers
        .filter(({ effectiveOn }) => effectiveOn <= today)
        .flatMap(({ rights }) => rights.map(({ assignmentId }) => assignmentId));
      const ended = await this.licensing.endedGrantBeneficiaries(grantRequestIds, transferredAssignmentIds, own);
      const endedPeople = new Set(ended.map(({ requestId, employeeId }) => `${requestId}:${employeeId}`));
      return [
        ...preview.filter(({ requestId }) => !persisted.has(requestId)),
        ...candidates
          .filter(({ requestId, employeeId }) => !endedPeople.has(`${requestId}:${employeeId}`))
          .map((seat) => carryOf(seat, null)),
      ];
    };
    return tx ? read(tx) : this.runner.run(read);
  }

  private async read(tx: DbTx, costCenterIds: readonly string[], year: number): Promise<Map<string, bigint>> {
    const organization = await this.organization.getOrganization(tx);
    if (organization === null) return new Map();
    const now = new Date();
    const pass: YearStartPassContext = {
      organizationId: organization.id,
      year,
      now,
      today: await this.organization.businessToday(now, tx),
    };
    const commitments: { costCenterId: string; amountMinor: bigint }[] = [];
    let afterId: string | null = null;
    for (;;) {
      const rows = await this.repo.readBatch(tx, pass.organizationId, afterId, YEAR_START_BATCH_SIZE);
      if (rows.length === 0) break;
      afterId = rows[rows.length - 1].id;
      commitments.push(...((await this.batches.judgeBatch(tx, pass, rows))?.items ?? []));
    }

    return carriedOverByCostCenter(commitments, costCenterIds);
  }
}

function carryOf(seat: NewSeatHold, costCenterId: string | null): LateGrantCarry {
  const { requestId, employeeId, extraMonths, monthlyMinor, grantedOn } = seat;
  return {
    requestId,
    costCenterId,
    employeeId,
    extraMonths,
    amountMinor: BigInt(extraMonths) * monthlyMinor,
    grantedOn,
  };
}
