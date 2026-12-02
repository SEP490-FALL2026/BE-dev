import { Injectable, OnModuleInit } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import {
  NextYearKeptContributions,
  type KeptOfSeat,
  type KeptSeat,
  type NextYearKeptContribution,
} from '../../budgets/public/budgets.extension-points';
import { YearStartKeptSeatsService } from './year-start-kept-seats.service';

/**
 * Tells the budgets what the approval of a request kept of the year after for each seat it asked for (`QĐ-104a`, `QĐ-111k`), by the rule of the pass of 01/01
 * (`YearStartKeptSeatsService`), so that the running cost of the year after counts such a seat at the number the year will really start with and not at twelve
 * months of its price. It adds itself to the budgets' contributions when the module starts, so the budgets never import this module (ADR-0016).
 */
@Injectable()
export class NextYearKeptListener implements NextYearKeptContribution, OnModuleInit {
  /** The extension points this class registers with (gate extension-wiring, R1). */
  static readonly binds = [NextYearKeptContributions] as const;

  constructor(
    private readonly contributions: NextYearKeptContributions,
    private readonly kept: YearStartKeptSeatsService,
  ) {}

  onModuleInit(): void {
    this.contributions.add('requests.next-year-kept', this);
  }

  keptOfSeats(seats: readonly KeptSeat[], year: number, tx?: DbTx): Promise<Map<string, KeptOfSeat>> {
    return this.kept.keptOfSeats(seats, year, tx);
  }
}
