import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../../core/business-date';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { WorkspaceEmergencyAccount, WorkspaceRecord } from '../workspace.types';
import {
  EmergencySeatChainMovedError,
  EmergencyLineFullError,
  EmergencyLineNotFoundError,
  EmergencyLineNotServingError,
  EmergencyLineWithoutSeatError,
} from '../workspace.errors';
import { emergencySeatWriteError } from './emergency-seat.errors';
import { selectedEmergencySeat, servesEmergencySeat, splitEmergencySeat } from './emergency-seat.policy';
import { EmergencySeatRepo } from './emergency-seat.repo';

export interface EmergencyChangeInput {
  current: WorkspaceRecord;
  next: WorkspaceEmergencyAccount | null | undefined;
  subscriptionLineId: string | null | undefined;
  today: BusinessDate;
}

@Injectable()
export class EmergencySeatWriter {
  constructor(private readonly repo: EmergencySeatRepo) {}

  async applyChange(tx: DbTx, input: EmergencyChangeInput) {
    const { current, next, subscriptionLineId, today } = input;
    if (next?.occupiesSeat === false && subscriptionLineId) throw new EmergencyLineWithoutSeatError();
    const initial = await this.repo.currentOf([current.id], today, tx);
    if (next === undefined) {
      const id = selectedEmergencySeat(initial, today)?.subscriptionLineId ?? null;
      return { beforeLineId: id, afterLineId: id };
    }

    const { intervals, chain, chosen } = await this.lockChange(tx, input, initial);
    const beforeLineId = selectedEmergencySeat(intervals, today)?.subscriptionLineId ?? null;
    if (next?.occupiesSeat && subscriptionLineId === undefined) return { beforeLineId, afterLineId: beforeLineId };

    if (chosen) {
      const following = chain.periods.get(chosen.subscriptionId)?.renewedById;
      const nextStart = following ? chain.periods.get(following)?.startDate : null;
      if (!servesEmergencySeat(chosen, current.id, today) || (nextStart && nextStart <= today)) {
        throw new EmergencyLineNotServingError();
      }
      if (beforeLineId === chosen.id) return { beforeLineId, afterLineId: beforeLineId };
    }

    await this.repo.end(
      tx,
      intervals.map((interval) => interval.id),
      today,
      next === null ? 'ACCOUNT_REMOVED' : chosen ? 'LINE_CHANGED' : 'TURNED_OFF',
    );
    if (chosen) await this.open(tx, current, splitEmergencySeat(chosen, today, chain.periods, chain.lines));
    return { beforeLineId, afterLineId: chosen?.id ?? null };
  }

  private async lockChange(
    tx: DbTx,
    input: EmergencyChangeInput,
    initial: Awaited<ReturnType<EmergencySeatRepo['currentOf']>>,
  ) {
    const { current, subscriptionLineId, today } = input;
    const selected = subscriptionLineId ? await this.repo.line(tx, subscriptionLineId) : null;
    if (subscriptionLineId && !selected) throw new EmergencyLineNotFoundError();
    const targets = selected ? [...initial, selected] : initial;
    const plans = [...new Set(targets.map((line) => line.planId))];
    const periods = [...new Set(targets.map((line) => line.subscriptionId))];
    const probe = await this.repo.chain(tx, periods, plans);
    const lockedLines = new Set([...probe.lines.values()].map((line) => line.id));
    await this.repo.lockChain(tx, [...probe.periods.keys()], [...lockedLines]);
    const chain = await this.repo.chain(tx, periods, plans);
    if (
      [...chain.periods.keys()].some((id) => !probe.periods.has(id)) ||
      [...chain.lines.values()].some((line) => !lockedLines.has(line.id))
    )
      throw new EmergencySeatChainMovedError();

    await this.repo.lockWorkspaceSeats(tx, current.id, today);
    const intervals = await this.repo.currentOf([current.id], today, tx);
    if (intervals.some((interval) => !lockedLines.has(interval.subscriptionLineId)))
      throw new EmergencySeatChainMovedError();
    const chosen = selected && chain.lines.get(`${selected.subscriptionId}:${selected.planId}`);
    if (subscriptionLineId && !chosen) throw new EmergencyLineNotFoundError();
    return { intervals, chain, chosen };
  }

  private async open(
    tx: DbTx,
    workspace: WorkspaceRecord,
    segments: ReturnType<typeof splitEmergencySeat>,
  ): Promise<void> {
    for (const segment of segments) {
      if (
        !(await this.repo.lineFits(tx, {
          lineId: segment.line.id,
          from: segment.from,
          untilExclusive: segment.untilExclusive,
        }))
      ) {
        throw new EmergencyLineFullError();
      }
    }
    try {
      for (const segment of segments) await this.repo.insert(tx, workspace, segment);
    } catch (error) {
      throw emergencySeatWriteError(error);
    }
  }
}
