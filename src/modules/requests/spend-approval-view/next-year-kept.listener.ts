import { Injectable, OnModuleInit } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import {
  NextYearKeptContributions,
  type NextYearKeptContribution,
} from '../../budgets/public/budgets.extension-points';
import { NextYearKeptRepo } from './next-year-kept.repo';

/**
 * Tells the budgets what the approval of a request kept of the year after (`QĐ-104a`, `QĐ-111k`), so that the running cost of the year after counts a
 * seat a request asked for at that number, the one the pass of 01/01 commits and the spending approver reads (`NextYearKeptRepo`), and not twelve
 * months of its price. It adds itself to the budgets' contributions when the module starts, so the budgets never import this module (ADR-0016).
 */
@Injectable()
export class NextYearKeptListener implements NextYearKeptContribution, OnModuleInit {
  /** The extension points this class registers with (gate extension-wiring, R1). */
  static readonly binds = [NextYearKeptContributions] as const;

  constructor(
    private readonly contributions: NextYearKeptContributions,
    private readonly repo: NextYearKeptRepo,
  ) {}

  onModuleInit(): void {
    this.contributions.add('requests.next-year-kept', this);
  }

  keptOf(
    requestIds: readonly string[],
    year: number,
    tx?: DbTx,
  ): Promise<Map<string, { costCenterId: string; amountMinor: bigint }>> {
    return this.repo.keptOfRequests(requestIds, year, tx);
  }
}
