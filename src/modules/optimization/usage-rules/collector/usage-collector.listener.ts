import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import { describeForOperator } from '../../../../infrastructure/observability/operator-error';
import {
  CollectorUsageListeners,
  type CollectorUsageAcceptedEvent,
} from '../../../usage/public/usage.extension-points';
import { UsageNegationService } from '../usage-negation.service';
import { UsageRulesRepo } from '../usage-rules.repo';

const COLLECTOR_USAGE_LISTENER = 'optimization.usage-rules.collector';

/**
 * Re-evaluates `G3`/`G4` recommendations immediately when a company machine sends new positive collector usage (`US-10-04` AC-5).
 * Acquires the `usage-evidence:<applicationId>:<employeeId>` advisory locks outside the savepoint so they stay held until the batch
 * commits even if the rule step rolls back, serializing against the weekly G3/G4 pass; runs negation behind a single savepoint so
 * rule errors never abort the batch. Only negates or flags (`US-10-03` AC-12).
 */
@Injectable()
export class UsageCollectorListener implements OnModuleInit {
  /** The extension points this class registers with (gate extension-wiring, R1). */
  static readonly binds = [CollectorUsageListeners] as const;
  private readonly logger = new Logger(UsageCollectorListener.name);

  constructor(
    private readonly negation: UsageNegationService,
    private readonly listeners: CollectorUsageListeners,
    private readonly rules: UsageRulesRepo,
  ) {}

  onModuleInit(): void {
    this.listeners.add(COLLECTOR_USAGE_LISTENER, (tx, event) => this.heard(tx, event));
  }

  private async heard(tx: DbTx, event: CollectorUsageAcceptedEvent): Promise<void> {
    if (event.applicationIds.length === 0 || event.employeeIds.length === 0) return;
    const pairs = event.applicationIds.flatMap((applicationId) =>
      event.employeeIds.map((employeeId) => ({ applicationId, employeeId })),
    );
    await this.rules.lockUsageEvidence(tx, pairs);
    const fenced = await this.rules.fenced(tx, async () => {
      await this.negation.negateForPeople(tx, event, new Date());
    });
    if (!fenced.kept) {
      this.logger.error(
        `Denying the recommendations after collector usage failed: ${describeForOperator(fenced.error)}`,
      );
    }
  }
}
