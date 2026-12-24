import { Injectable } from '@nestjs/common';
import { fromDateColumn, type BusinessDate } from '../../../../core/business-date';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { EmergencySeatInterval } from '../../public/catalog.types';
import { EmergencySeatRepo } from './emergency-seat.repo';

@Injectable()
export class EmergencySeatFactsService {
  constructor(private readonly repo: EmergencySeatRepo) {}

  getEmergencyAccountsHeldBy(employeeIds: readonly string[], tx?: DbTx) {
    return this.repo.getEmergencyAccountsHeldBy(employeeIds, tx);
  }

  async count(subscriptionIds: readonly string[], mode: Parameters<EmergencySeatRepo['count']>[1], tx?: DbTx) {
    if (subscriptionIds.length === 0) return new Map<string, number>();
    const rows = await this.repo.count(subscriptionIds, mode, tx);
    return new Map(rows.map((row) => [`${row.subscriptionId}:${row.planId}`, row._count._all]));
  }

  async countToCarry(subscriptionIds: readonly string[], tx?: DbTx) {
    if (subscriptionIds.length === 0) return new Map<string, number>();
    const rows = await this.repo.countToCarry(subscriptionIds, tx);
    return new Map(rows.map((row) => [`${row.subscriptionId}:${row.planId}`, row.count]));
  }

  async intervals(
    subscriptionIds: readonly string[] | 'ALL',
    from: BusinessDate,
    untilExclusive: BusinessDate | null,
    tx?: DbTx,
  ): Promise<EmergencySeatInterval[]> {
    if ((untilExclusive !== null && from >= untilExclusive) || subscriptionIds.length === 0) return [];
    const rows = await this.repo.intervals(subscriptionIds, from, untilExclusive, tx);
    return rows.map((row) => ({
      ...row,
      validFrom: fromDateColumn(row.validFrom),
      validUntil: row.validUntil === null ? null : fromDateColumn(row.validUntil),
    }));
  }
}
