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
import {
  selectedEmergencySeat,
  servesEmergencySeat,
  splitEmergencySeat,
  type EmergencyLine,
  type EmergencyPeriod,
} from './emergency-seat.policy';
import { EmergencySeatRepo } from './emergency-seat.repo';

export interface EmergencyChangeInput {
  current: WorkspaceRecord;
  next: WorkspaceEmergencyAccount | null | undefined;
  subscriptionLineId: string | null | undefined;
  today: BusinessDate;
}

function selectedLineId(intervals: Awaited<ReturnType<EmergencySeatRepo['currentOf']>>, today: BusinessDate) {
  return selectedEmergencySeat(intervals, today)?.subscriptionLineId ?? null;
}

function requireServingLine(
  chosen: EmergencyLine,
  input: EmergencyChangeInput,
  periods: ReadonlyMap<string, EmergencyPeriod>,
): void {
  const following = periods.get(chosen.subscriptionId)?.renewedById;
  const nextStart = following ? periods.get(following)?.startDate : null;
  if (!servesEmergencySeat(chosen, input.current.id, input.today) || (nextStart && nextStart <= input.today)) {
    throw new EmergencyLineNotServingError();
  }
}

function reasonFor(next: EmergencyChangeInput['next'], chosen: boolean) {
  if (next === null) return 'ACCOUNT_REMOVED';
  return chosen ? 'LINE_CHANGED' : 'TURNED_OFF';
}

@Injectable()
export class EmergencySeatWriter {
  constructor(private readonly repo: EmergencySeatRepo) {}

  async applyChange(tx: DbTx, input: EmergencyChangeInput) {
    const { current, next, subscriptionLineId, today } = input;
    if (next?.occupiesSeat === false && subscriptionLineId) throw new EmergencyLineWithoutSeatError();
    const initial = await this.repo.currentOf([current.id], today, tx);
    if (next === undefined) {
      const id = selectedLineId(initial, today);
      return { beforeLineId: id, afterLineId: id };
    }

    const { intervals, chain, chosen, resumable } = await this.lockChange(tx, input, initial);
    const beforeLineId = selectedLineId(intervals, today);
    if (this.keepsSelection(input, beforeLineId, chosen)) return { beforeLineId, afterLineId: beforeLineId };
    if (chosen) requireServingLine(chosen, input, chain.periods);

    await this.markReleased(tx, next, subscriptionLineId, resumable);
    await this.repo.end(
      tx,
      intervals.map((interval) => interval.id),
      today,
      reasonFor(next, Boolean(chosen)),
    );
    if (chosen) await this.open(tx, current, splitEmergencySeat(chosen, today, chain.periods, chain.lines));
    return { beforeLineId, afterLineId: chosen?.id ?? null };
  }

  private async markReleased(
    tx: DbTx,
    next: WorkspaceEmergencyAccount | null,
    subscriptionLineId: EmergencyChangeInput['subscriptionLineId'],
    resumable: Awaited<ReturnType<EmergencySeatRepo['resumableSeats']>>,
  ): Promise<void> {
    if (next !== null && next.occupiesSeat && subscriptionLineId !== null) return;
    const reason = next === null ? 'ACCOUNT_REMOVED' : 'TURNED_OFF';
    for (const seat of resumable) await this.repo.insertReleaseMark(tx, seat, reason);
  }

  private keepsSelection(input: EmergencyChangeInput, beforeLineId: string | null, chosen?: EmergencyLine | null) {
    return chosen ? beforeLineId === chosen.id : input.next?.occupiesSeat && input.subscriptionLineId === undefined;
  }

  private async lockChange(
    tx: DbTx,
    input: EmergencyChangeInput,
    initial: Awaited<ReturnType<EmergencySeatRepo['currentOf']>>,
  ) {
    const { current, subscriptionLineId, today } = input;
    const selected = subscriptionLineId ? await this.repo.line(tx, subscriptionLineId) : null;
    if (subscriptionLineId && !selected) throw new EmergencyLineNotFoundError();
    const resumableBeforeLock = await this.repo.resumableSeats({ workspaceId: current.id }, tx);
    const targets = [...initial, ...resumableBeforeLock, ...(selected ? [selected] : [])];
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

    const resumable = await this.repo.resumableSeats({ workspaceId: current.id }, tx);
    if (resumable.some((seat) => !lockedLines.has(seat.subscriptionLineId))) throw new EmergencySeatChainMovedError();
    await this.repo.lockWorkspaceSeats(
      tx,
      current.id,
      today,
      resumable.map((seat) => seat.id),
    );
    const intervals = await this.repo.currentOf([current.id], today, tx);
    if (intervals.some((interval) => !lockedLines.has(interval.subscriptionLineId)))
      throw new EmergencySeatChainMovedError();
    const chosen = selected && chain.lines.get(`${selected.subscriptionId}:${selected.planId}`);
    if (subscriptionLineId && !chosen) throw new EmergencyLineNotFoundError();
    return { intervals, chain, chosen, resumable };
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
