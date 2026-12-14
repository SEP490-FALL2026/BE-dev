import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import { TransactionRunner, type DbTx } from '../../../infrastructure/database/transaction-runner';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { ApprovedCarriedItem } from '../carried-over-rows/carried-over-rows.service';
import {
  YEAR_START_BATCH_SIZE,
  YearStartCommitmentsBatchService,
  type YearStartPassContext,
} from './year-start-commitments-batch.service';
import { YearStartCommitmentsRepo } from './year-start-commitments.repo';
import { carriedOverByCostCenter } from './year-start-commitments.policy';

/** What the pass of 01/01 would commit for each request of some Cost Centers, and which requests it judges at all (a request it judges and commits nothing for holds nothing). */
export interface KeptOfRequests {
  /** The amount each request would commit, by request id, in the Cost Center the request was approved in (`QĐ-111k`, M3), not that of the department that bears it on 01/01. */
  amounts: Map<string, { costCenterId: string; amountMinor: bigint }>;
  /** The requests of those Cost Centers that are approved as spend and not ended, whether or not they commit something. */
  considered: Set<string>;
}

/**
 * What the Cost Centers carry into the year that begins (`QĐ-111ac`, `QĐ-111k`): what the pass of 01/01 of that year would commit in each of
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
  ) {}

  /** Each Cost Center that carries something into `year`, with the amount; one that carries nothing is not in the answer. Reads in `tx`, or in a transaction of its own. */
  async carriedOverOf(costCenterIds: readonly string[], year: number, tx?: DbTx): Promise<Map<string, bigint>> {
    if (costCenterIds.length === 0) return new Map();

    return tx === undefined
      ? this.runner.run((own) => this.read(own, costCenterIds, year))
      : this.read(tx, costCenterIds, year);
  }

  /**
   * The same dry run, kept request by request, for the part of the year after that the spending approver reads (`FR-5.8`(6), BRD 708): what each request
   * of these Cost Centers that is approved as spend and not ended would commit on 01/01 of `year`, by the one rule of the pass, so a request granted of long
   * use (`K1`), one being carried out (`EXECUTING`), one that renews a right (the record that follows not yet in force) and one not yet granted are all
   * counted as the pass counts them, and a seat that closes or a person whose grant failed holds what it will hold. It judges only the requests of the Cost
   * Centers asked about, and reads in `tx`, or in a transaction of its own.
   */
  async keptOfRequests(costCenterIds: readonly string[], year: number, tx?: DbTx): Promise<KeptOfRequests> {
    if (costCenterIds.length === 0) return { amounts: new Map(), considered: new Set() };

    return tx === undefined
      ? this.runner.run((own) => this.readRequests(own, costCenterIds, year))
      : this.readRequests(tx, costCenterIds, year);
  }

  private async readRequests(tx: DbTx, costCenterIds: readonly string[], year: number): Promise<KeptOfRequests> {
    const kept: KeptOfRequests = { amounts: new Map(), considered: new Set() };
    const organization = await this.organization.getOrganization(tx);
    if (organization === null) return kept;
    const wanted = new Set(costCenterIds);
    const now = new Date();
    const pass: YearStartPassContext = {
      organizationId: organization.id,
      year,
      now,
      today: await this.organization.businessToday(now, tx),
    };
    let afterId: string | null = null;
    for (;;) {
      const rows = await this.repo.readBatch(tx, pass.organizationId, afterId, YEAR_START_BATCH_SIZE);
      if (rows.length === 0) break;
      afterId = rows[rows.length - 1].id;
      const own = (
        await this.repo.candidatesOfRequests(
          tx,
          rows.map((row) => row.id),
        )
      ).filter((row) => row.costCenterId !== null && wanted.has(row.costCenterId));
      if (own.length === 0) continue;
      const costCenterOf = new Map(own.map((row) => [row.id, row.costCenterId as string]));
      for (const id of costCenterOf.keys()) kept.considered.add(id);
      for (const item of (await this.batches.judgeBatch(tx, pass, own))?.items ?? []) {
        const costCenterId = costCenterOf.get(item.requestId);
        if (costCenterId === undefined) continue;
        const before = kept.amounts.get(item.requestId)?.amountMinor ?? 0n;
        kept.amounts.set(item.requestId, { costCenterId, amountMinor: before + item.amountMinor });
      }
    }

    return kept;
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
  ): Promise<ApprovedCarriedItem[]> {
    const pass: YearStartPassContext = { organizationId, year, now, today };
    const approved: ApprovedCarriedItem[] = [];
    let afterId: string | null = null;
    for (;;) {
      const rows = await this.repo.readBatch(tx, pass.organizationId, afterId, YEAR_START_BATCH_SIZE);
      if (rows.length === 0) break;
      afterId = rows[rows.length - 1].id;
      const byId = new Map(rows.map((row) => [row.id, row]));
      for (const item of (await this.batches.judgeBatch(tx, pass, rows))?.items ?? []) {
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
