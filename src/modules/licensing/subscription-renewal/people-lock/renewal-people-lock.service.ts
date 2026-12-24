import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../../core/business-date';
import { TransactionRunner, type DbTx } from '../../../../infrastructure/database/transaction-runner';
import { SubscriptionPeriodApi } from '../../../catalog/public/subscription-period.api';
import type { RenewalPeriodFacts } from '../../../catalog/public/subscription-period.types';
import { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import { RenewalPeopleMovedError } from './renewal-people-lock.errors';
import { RenewalError } from '../subscription-renewal.errors';
import { SubscriptionRenewalSeatRepo } from '../subscription-renewal-seat.repo';

export interface RenewalLockSubject {
  subscriptionIdOf: (tx: DbTx) => Promise<string | null>;
  nextStartOf: (period: RenewalPeriodFacts, today: BusinessDate) => BusinessDate | null;
  recorderEmployeeId: string | null;
  now: Date;
}

@Injectable()
export class RenewalPeopleLock {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly periods: SubscriptionPeriodApi,
    private readonly seats: SubscriptionRenewalSeatRepo,
    private readonly organization: OrganizationReadApi,
  ) {}

  plain<T>(work: (tx: DbTx) => Promise<T>): Promise<T> {
    return this.runner.run(work);
  }

  async run<T>(
    subject: RenewalLockSubject,
    work: (tx: DbTx, confirm: (locked: RenewalPeriodFacts) => Promise<void>) => Promise<T>,
  ): Promise<T> {
    for (let retries = 0; ; retries += 1) {
      try {
        return await this.runner.run(async (tx) => {
          const subscriptionId = await subject.subscriptionIdOf(tx);
          const [probe] = subscriptionId === null ? [] : await this.periods.getPeriods([subscriptionId], tx);
          const today = await this.organization.businessToday(subject.now, tx);
          const people = probe ? await this.peopleOf(tx, subject, probe, today) : [];
          if (people.length > 0) await this.organization.lockEmployeesForKeyShare(tx, people);
          const held = new Set(people);
          return work(tx, async (locked) => {
            const current = await this.peopleOf(tx, subject, locked, today);
            if (current.some((id) => !held.has(id))) throw new RenewalPeopleMovedError();
          });
        });
      } catch (error) {
        if (!(error instanceof RenewalPeopleMovedError)) throw error;
        if (retries === 3) throw new RenewalError('PERIOD_REFUSED', { reason: 'PERIOD_CHANGED' });
      }
    }
  }

  private async peopleOf(
    tx: DbTx,
    subject: RenewalLockSubject,
    period: RenewalPeriodFacts,
    today: BusinessDate,
  ): Promise<string[]> {
    const nextStart = subject.nextStartOf(period, today);
    if (nextStart === null) return [];
    const assignments = await this.seats.notEndedBy(period.subscriptionId, nextStart < today ? nextStart : today, tx);
    const ids = new Set(assignments.map((assignment) => assignment.employeeId));
    if (period.responsibleItAdminEmployeeId !== null) ids.add(period.responsibleItAdminEmployeeId);
    if (subject.recorderEmployeeId !== null) ids.add(subject.recorderEmployeeId);
    return [...ids].sort();
  }
}
