import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import { TransactionRunner, type DbTx } from '../../../infrastructure/database/transaction-runner';
import { DevicesApi } from '../../devices/public/devices.api';
import type { DeviceIntakeContext } from '../../devices/public/devices.types';
import { AllowlistFactsService } from '../allowlist/allowlist-facts.service';
import {
  DeviceAcceptWindowChangedError,
  DeviceAccountIdentityNotAcknowledgedError,
  DeviceCollectionStoppedError,
  DeviceNotAcknowledgedError,
  DeviceToolStatusNotAcknowledgedError,
} from '../intake-gate/intake-gate.errors';
import { judgeIntakeState, type GateReason } from '../intake-gate/intake-gate.policy';
import { IntakeRejectionRepo, type NewRejection } from '../intake-gate/intake-rejection.repo';
import { CollectorUsageListeners } from '../public/usage.extension-points';
import { VendorAccountIntakeService } from '../vendor-account-review/vendor-account-intake.service';
import { AiUsageAccountService } from './ai-usage-account.service';
import { evaluateDays, type DayVerdict, type UsageDayInput } from './ai-usage-day.policy';
import { AiUsageRepo } from './ai-usage.repo';

export interface DayResult {
  date: BusinessDate;
  outcome: 'ACCEPTED' | 'UNCHANGED' | 'REJECTED';
  reasonCode:
    'OUTSIDE_WINDOW' | 'NOT_IN_ALLOWLIST' | 'FUTURE_GENERATED_AT' | 'INVALID_COVERAGE' | 'VALUE_OUT_OF_RANGE' | null;
}

/** The error a gate reason is told to the tool with, once the refusal has been written down. */
export function gateErrorOf(reason: GateReason): Error {
  switch (reason) {
    case 'NOT_ACKNOWLEDGED':
      return new DeviceNotAcknowledgedError();
    case 'COLLECTION_STOPPED':
      return new DeviceCollectionStoppedError();
    default:
      return new DeviceToolStatusNotAcknowledgedError();
  }
}

type Outcome = { blocked: GateReason } | { results: DayResult[] };

/**
 * A batch of the days an AI tool was used on a company machine (`US-09-05`). One transaction: the registration is read and
 * locked `FOR SHARE`, the state and acceptance window (`acknowledged_from <= acceptFromAt`) are checked, the allowlist of each day
 * decides which tools (a tool off it is dropped alone), and the accepted days are merged in one statement — keeping the highest counts
 * received (and strongest coverage on ties), so re-sending, late builds, or truncated logs never lower kept counts. A gate refusal is
 * written down and committed before the tool is told; a stale acceptance window rolls back and answers 409.
 */
@Injectable()
export class AiUsageBatchService {
  constructor(
    private readonly devices: DevicesApi,
    private readonly allowlist: AllowlistFactsService,
    private readonly usage: AiUsageRepo,
    private readonly accounts: AiUsageAccountService,
    private readonly rejections: IntakeRejectionRepo,
    private readonly review: VendorAccountIntakeService,
    private readonly runner: TransactionRunner,
    private readonly collectorUsage: CollectorUsageListeners,
  ) {}

  /**
   * Throws DeviceNotAcknowledgedError and DeviceCollectionStoppedError (each after the refusal is committed),
   * DeviceAcceptWindowChangedError (when acknowledged_from moved past acceptFromAt), and DeviceCredentialRevokedError.
   */
  async process(
    credentialId: string,
    input: { generatedAt: Date; acceptFromAt: Date; days: readonly UsageDayInput[] },
    now: Date = new Date(),
  ): Promise<DayResult[]> {
    const outcome = await this.runner.run<Outcome>(async (tx) => {
      const context = await this.devices.getIntakeContext(tx, credentialId);
      const blocked = judgeIntakeState(context, 'AI_USAGE_BATCH');
      if (blocked) {
        await this.rejections.insertMany(tx, [this.rejection(context, blocked, null)]);

        return { blocked };
      }
      if (context.acknowledgedFrom !== null && context.acknowledgedFrom.getTime() > input.acceptFromAt.getTime()) {
        throw new DeviceAcceptWindowChangedError();
      }
      if (
        !context.accountIdentityAcknowledged &&
        input.days.some((day) => day.tools.some((tool) => tool.accounts !== undefined))
      ) {
        throw new DeviceAccountIdentityNotAcknowledgedError();
      }
      const verdicts = await this.judgeBatchDays(tx, context, input, now);
      await this.recordUnlistedTools(tx, context.organizationId, input.days, verdicts, now);
      const acceptedRows = verdicts.flatMap((verdict) => verdict.rows.map((row) => ({ ...row, date: verdict.date })));
      const dayChanged = await this.usage.upsertDays(tx, { ...context, generatedAt: input.generatedAt }, acceptedRows);
      const accountChanged = await this.accounts.store(tx, context.registrationId, acceptedRows);
      const changed = new Set([...dayChanged, ...accountChanged]);
      const results = this.resultsOf(verdicts, changed);
      if (results.some((result) => result.outcome === 'ACCEPTED'))
        await this.devices.recordAccepted(tx, credentialId, now);
      await this.emitCollectorUsage(tx, context.registrationId, verdicts, changed);

      return { results };
    });
    if ('blocked' in outcome) throw gateErrorOf(outcome.blocked);

    return outcome.results;
  }

  private async emitCollectorUsage(
    tx: DbTx,
    registrationId: string,
    verdicts: readonly DayVerdict[],
    changed: ReadonlySet<string>,
  ): Promise<void> {
    const changedRows = verdicts.flatMap((verdict) =>
      verdict.rows
        .filter((row) => changed.has(`${row.tool}|${verdict.date}`))
        .map((row) => ({ applicationId: row.applicationId, tool: row.tool, date: verdict.date })),
    );
    if (changedRows.length === 0) return;
    const positiveKeys = await this.usage.findPositiveDays(tx, registrationId, changedRows);
    const changedPositive = changedRows.filter((row) => positiveKeys.has(`${row.tool}|${row.date}`));
    if (changedPositive.length === 0) return;
    const holders = await this.devices.registrationHolders([registrationId], tx);
    const employeeIds = [...new Set(holders.map((holder) => holder.employeeId))].sort();
    if (employeeIds.length === 0) return;
    const pairs = await this.accounts.affectedPairs(tx, registrationId, employeeIds, changedPositive);
    if (pairs.length === 0) return;
    await this.collectorUsage.emit(tx, { pairs });
  }

  private async judgeBatchDays(
    tx: DbTx,
    context: DeviceIntakeContext,
    input: { generatedAt: Date; days: readonly UsageDayInput[] },
    now: Date,
  ): Promise<DayVerdict[]> {
    const dates = input.days.map((day) => day.date);
    const allowedByDay = await this.allowlist.allowedOn(context.organizationId, dates, context.timeZone, tx);
    const verdicts = evaluateDays({
      generatedAt: input.generatedAt,
      now,
      acceptFromAt: context.acceptFromAt,
      acceptUntilAt: context.acceptUntilAt,
      timeZone: context.timeZone,
      days: input.days,
      allowedOn: (date) => allowedByDay.get(date) ?? new Map(),
    });
    await this.rejections.insertMany(
      tx,
      verdicts
        .filter((verdict) => verdict.reason)
        .map((verdict) => this.rejection(context, verdict.reason as GateReasonOrDay, verdict.date)),
    );

    return verdicts;
  }

  private async recordUnlistedTools(
    tx: DbTx,
    organizationId: string,
    days: readonly UsageDayInput[],
    verdicts: readonly DayVerdict[],
    now: Date,
  ): Promise<void> {
    // A tool the collector reports that is not on the allowlist in force now is software outside what the company manages: the review of
    // the accounts sees it (RC-2.3). Not the allowlist of the day: a tool added later is not on the list of the older days. A day refused
    // before its tools were looked at (clock, window) tells nothing.
    const current = await this.allowlist.currentTools(organizationId, tx);
    const unlisted = days.flatMap((day, index) =>
      verdicts[index].reason === null ||
      verdicts[index].reason === 'NOT_IN_ALLOWLIST' ||
      verdicts[index].reason === 'INVALID_COVERAGE' ||
      verdicts[index].reason === 'VALUE_OUT_OF_RANGE'
        ? day.tools.filter((tool) => !current.has(tool.tool)).map((tool) => ({ tool: tool.tool, date: day.date }))
        : [],
    );
    if (unlisted.length > 0) {
      await this.review.fromUnlistedTools(tx, { organizationId, sightings: unlisted }, now);
    }
  }

  private resultsOf(verdicts: readonly DayVerdict[], changed: ReadonlySet<string>): DayResult[] {
    return verdicts.map<DayResult>((verdict) => {
      if (verdict.reason)
        return { date: verdict.date, outcome: 'REJECTED', reasonCode: verdict.reason as DayResult['reasonCode'] };
      const written = verdict.rows.some((row) => changed.has(`${row.tool}|${verdict.date}`));

      return { date: verdict.date, outcome: written ? 'ACCEPTED' : 'UNCHANGED', reasonCode: null };
    });
  }

  private rejection(
    context: DeviceIntakeContext,
    reasonCode: NewRejection['reasonCode'],
    date: BusinessDate | null,
  ): NewRejection {
    return {
      organizationId: context.organizationId,
      deviceId: context.deviceId,
      registrationId: context.registrationId,
      credentialId: context.credentialId,
      endpoint: 'AI_USAGE_BATCH',
      usageDate: date,
      reasonCode,
    };
  }
}

type GateReasonOrDay = NewRejection['reasonCode'];
