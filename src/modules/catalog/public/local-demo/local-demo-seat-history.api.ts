import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../../core/business-date';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import { buildSeatChangeForDoor } from '../../subscription-line/ledger/seat-ledger.policy';
import { SeatLedgerRepo } from '../../subscription-line/ledger/seat-ledger.repo';
import { SubscriptionLineRepo } from '../../subscription-line/subscription-line.repo';

export const DEMO_SEAT_HISTORY_NOTE = '[W8] số ghế nhập từ hồ sơ cũ';

export interface RecordDemoSeatHistoryInput {
  subscriptionLineId: string;
  steps: readonly { effectiveOn: BusinessDate; delta: number }[];
  recordedByEmployeeId: string;
  today: BusinessDate;
}

/**
 * Local-only historical seat ledger writer for the demo seed CLI, declared only in `CatalogLocalSeedFacadeModule`.
 * Never loaded by the API or worker; writes append-only `VENDOR_RECORD` steps strictly before `today`.
 */
@Injectable()
export class LocalDemoSeatHistoryApi {
  constructor(
    private readonly lines: SubscriptionLineRepo,
    private readonly ledger: SeatLedgerRepo,
  ) {}

  async record(tx: DbTx, input: RecordDemoSeatHistoryInput): Promise<number> {
    for (const step of input.steps) {
      if (!Number.isInteger(step.delta) || step.delta <= 0) {
        throw new RangeError(`delta must be a positive integer, got ${step.delta}.`);
      }
      if (step.effectiveOn >= input.today) {
        throw new RangeError(`effectiveOn (${step.effectiveOn}) must be before today (${input.today}).`);
      }
    }
    if (input.steps.length === 0) return 0;

    const line = await this.lines.lock(tx, input.subscriptionLineId);
    if (!line) throw new Error(`Subscription line ${input.subscriptionLineId} was not found.`);

    const existing = await this.ledger.ofLine(line.id, tx);
    // Rerunning in a later month recomputes the last step date; skip if any history row is already present.
    if (existing.some((row) => row.note === DEMO_SEAT_HISTORY_NOTE)) return 0;

    for (const step of input.steps) {
      const row = buildSeatChangeForDoor({
        organizationId: line.organizationId,
        subscriptionLineId: line.id,
        effectiveOn: step.effectiveOn,
        delta: step.delta,
        source: 'VENDOR_RECORD',
        note: DEMO_SEAT_HISTORY_NOTE,
        recordedByEmployeeId: input.recordedByEmployeeId,
      });
      await this.ledger.insert(tx, row);
    }
    await this.lines.touchUpdatedAt(tx, line.id);
    return input.steps.length;
  }
}
