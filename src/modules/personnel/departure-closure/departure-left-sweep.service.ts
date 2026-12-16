import { Injectable, Logger } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { describeForOperator, traceForOperator } from '../../../infrastructure/observability/operator-error';
import { OrganizationApi } from '../../organization/public/organization.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { OffboardingLeftService } from '../offboarding/offboarding-left.service';
import { markLeftRefusal } from '../offboarding/offboarding.policy';
import { OffboardingRepo } from '../offboarding/offboarding.repo';
import { DepartureLeftSweepRepo } from './departure-left-sweep.repo';

const PAGE = 200;

@Injectable()
export class DepartureLeftSweepService {
  private readonly logger = new Logger(DepartureLeftSweepService.name);

  constructor(
    private readonly runner: TransactionRunner,
    private readonly organization: OrganizationApi,
    private readonly organizationReads: OrganizationReadApi,
    private readonly candidates: DepartureLeftSweepRepo,
    private readonly cases: OffboardingRepo,
    private readonly left: OffboardingLeftService,
  ) {}

  async sweep(now: Date = new Date()): Promise<number> {
    const today = await this.organizationReads.businessToday(now);
    let marked = 0;
    let afterId: string | null = null;
    for (;;) {
      const page = await this.candidates.page(today, afterId, PAGE);
      for (const candidate of page) {
        try {
          if (await this.markOne(candidate, today)) marked += 1;
        } catch (error) {
          this.logger.error(
            `Marking departure ${candidate.id} left failed: ${describeForOperator(error)}`,
            traceForOperator(error),
          );
        }
      }
      if (page.length < PAGE) return marked;
      afterId = page[page.length - 1].id;
    }
  }

  private markOne(candidate: { id: string; employeeId: string }, today: BusinessDate): Promise<boolean> {
    return this.runner.run(async (tx) => {
      await this.organization.lockEmployeeForUpdate(tx, candidate.employeeId);
      const held = await this.cases.lock(tx, candidate.id);
      if (!held || held.closedAt || held.lastWorkingDay >= today) return false;
      if (markLeftRefusal({ state: held.state, today, lastWorkingDay: held.lastWorkingDay })) return false;

      const left = await this.cases.markLeft(tx, held.id, { appUserId: null, leftOn: held.lastWorkingDay });
      await this.left.leaveInTx(tx, { kind: 'SYSTEM' }, left, held.lastWorkingDay, 'HANDING_OVER');
      return true;
    });
  }
}
