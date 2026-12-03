import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { SubmitBodyDto } from '../access-request/access-request.dto';
import {
  AccessRequestAlreadyHoldsAccessError,
  AccessRequestApplicationRetiredError,
  AccessRequestHoldsOtherPlanError,
  AccessRequestNotPriceableError,
  AccessRequestOtherPlanRequestOpenError,
  AccessRequestPlanBoundToDeviceError,
  AccessRequestPlanNotFoundError,
  AccessRequestSwitchSourceBusyError,
  AccessRequestSwitchSourceInvalidError,
  AccessRequestTermRefusedError,
} from '../access-request/access-request.errors';
import { isSwitchableProvisioningType } from '../plan-switch/plan-switch.policy';
import { termDetailsOf } from '../access-request/access-request.policy';
import {
  AccessRequestService,
  type ItemFacts,
  type ItemRefusalError,
  type TicketPartyCheck,
} from '../request-intake/access-request.service';
import { openRequestOfPlan } from '../request-limits/request-limits.policy';
import { RequestLimitsService, type LimitSettings } from '../request-limits/request-limits.service';
import { findDuplicates, openLimitRefusals, orderByPosition } from '../request-ticket/request-ticket.policy';
import type { TicketItemRefusal } from '../request-ticket/request-ticket.types';

export interface TicketPrecheckResult {
  refusals: TicketItemRefusal[];
  accepted: { position: number; facts: ItemFacts }[];
}

interface CheckedEntry {
  position: number;
  body: SubmitBodyDto;
  facts: ItemFacts | null;
}

function mapTermRefusal(position: number, planId: string, error: AccessRequestTermRefusedError): TicketItemRefusal {
  const details = termDetailsOf(error);

  return { position, planId, reason: error.reason, ...(details ?? {}) };
}

function mapGh4ItemError(position: number, planId: string, error: ItemRefusalError): TicketItemRefusal | null {
  if (error instanceof AccessRequestHoldsOtherPlanError) return { position, planId, reason: 'HOLDS_OTHER_PLAN' };
  if (error instanceof AccessRequestOtherPlanRequestOpenError) {
    return { position, planId, reason: 'OTHER_PLAN_REQUEST_OPEN', openRequestId: error.requestId };
  }
  if (error instanceof AccessRequestSwitchSourceInvalidError) {
    return { position, planId, reason: 'SWITCH_SOURCE_INVALID' };
  }
  if (error instanceof AccessRequestSwitchSourceBusyError) {
    return { position, planId, reason: 'SWITCH_SOURCE_BUSY', openRequestId: error.requestId };
  }
  return null;
}

function mapItemError(position: number, planId: string, error: ItemRefusalError): TicketItemRefusal {
  const gh4 = mapGh4ItemError(position, planId, error);
  if (gh4 !== null) return gh4;
  if (error instanceof AccessRequestPlanNotFoundError) return { position, planId, reason: 'PLAN_NOT_FOUND' };
  if (error instanceof AccessRequestApplicationRetiredError) return { position, planId, reason: 'APPLICATION_RETIRED' };
  if (error instanceof AccessRequestPlanBoundToDeviceError) return { position, planId, reason: 'PLAN_BOUND_TO_DEVICE' };
  if (error instanceof AccessRequestNotPriceableError) return { position, planId, reason: 'NOT_PRICEABLE' };
  if (error instanceof AccessRequestAlreadyHoldsAccessError) return { position, planId, reason: 'HAS_ACCESS' };
  return mapTermRefusal(position, planId, error);
}

function applyDuplicateApplicationRefusals(
  entries: readonly CheckedEntry[],
  refusals: Map<number, TicketItemRefusal>,
): void {
  const firstByApplication = new Map<string, number>();
  for (const entry of entries) {
    if (refusals.has(entry.position) || entry.facts === null) continue;
    const { applicationId, provisioningType } = entry.facts.assessed.target;
    if (!applicationId || !isSwitchableProvisioningType(provisioningType)) continue;
    const firstPosition = firstByApplication.get(applicationId);
    if (firstPosition !== undefined) {
      refusals.set(entry.position, {
        position: entry.position,
        planId: entry.body.planId,
        reason: 'DUPLICATE_APPLICATION_IN_TICKET',
        duplicateOfPosition: firstPosition,
      });
    } else {
      firstByApplication.set(applicationId, entry.position);
    }
  }
}

function applyDuplicateRefusals(entries: readonly CheckedEntry[], refusals: Map<number, TicketItemRefusal>): void {
  const duplicates = findDuplicates(entries.map((entry) => ({ position: entry.position, planId: entry.body.planId })));
  for (const dup of duplicates) {
    if (refusals.has(dup.position)) continue;
    const entry = entries[dup.position - 1];
    refusals.set(dup.position, {
      position: dup.position,
      planId: entry.body.planId,
      reason: 'DUPLICATE_IN_TICKET',
      duplicateOfPosition: dup.duplicateOfPosition,
    });
  }
}

function applyWeeklyLimitRefusals(
  entries: readonly CheckedEntry[],
  sentThisWeek: number,
  weeklyLimit: number,
  resetsOn: TicketItemRefusal['resetsOn'],
  refusals: Map<number, TicketItemRefusal>,
): void {
  const overLimit = openLimitRefusals({
    sentThisWeek,
    weeklyLimit,
    items: entries.map((entry) => ({
      position: entry.position,
      refused: refusals.has(entry.position),
      exempt: entry.facts !== null && entry.facts.assessed.graceHold !== null,
    })),
  });
  for (const position of overLimit) {
    const entry = entries[position - 1];
    refusals.set(position, { position, planId: entry.body.planId, reason: 'OPEN_LIMIT_REACHED', resetsOn });
  }
}

/**
 * Evaluates every item of a ticket in position order under the sender/department locks without writing any rows.
 * Refusal precedence per item: plan error -> NOT_PAID_IN_CATALOG -> HAS_ACCESS -> term -> HAS_OPEN_REQUEST ->
 * DUPLICATE_IN_TICKET -> OPEN_LIMIT_REACHED.
 */
@Injectable()
export class RequestTicketPrecheckService {
  constructor(
    private readonly accessRequests: AccessRequestService,
    private readonly limits: RequestLimitsService,
  ) {}

  async precheck(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    party: TicketPartyCheck,
    items: readonly SubmitBodyDto[],
    limitSettings: LimitSettings,
  ): Promise<TicketPrecheckResult> {
    const refusals = new Map<number, TicketItemRefusal>();
    const entries: CheckedEntry[] = [];

    for (let index = 0; index < items.length; index += 1) {
      const position = index + 1;
      const body = items[index];
      const checked = await this.accessRequests.checkItemWithin(tx, actor, party, body, {});
      if (!checked.ok) {
        refusals.set(position, mapItemError(position, body.planId, checked.error));
        entries.push({ position, body, facts: null });
        continue;
      }
      if (checked.facts.assessed.policy.branch !== 'PAID_IN_CATALOG') {
        refusals.set(position, { position, planId: body.planId, reason: 'NOT_PAID_IN_CATALOG' });
      }
      entries.push({ position, body, facts: checked.facts });
    }

    await this.applyLimitAndDuplicateRefusals(tx, actor, party, entries, limitSettings, refusals);
    const orderedRefusals = orderByPosition([...refusals.values()]);
    const accepted =
      orderedRefusals.length > 0
        ? []
        : entries
            .filter((entry): entry is CheckedEntry & { facts: ItemFacts } => entry.facts !== null)
            .map((entry) => ({ position: entry.position, facts: entry.facts }));

    return { refusals: orderedRefusals, accepted };
  }

  private async applyLimitAndDuplicateRefusals(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    party: TicketPartyCheck,
    entries: readonly CheckedEntry[],
    limitSettings: LimitSettings,
    refusals: Map<number, TicketItemRefusal>,
  ): Promise<void> {
    const hasGrace = entries.some(
      (entry) => !refusals.has(entry.position) && entry.facts !== null && entry.facts.assessed.graceHold !== null,
    );
    const limits = await this.limits.factsOf(tx, actor.employeeId, party.now, { includeExempt: hasGrace });

    for (const entry of entries) {
      if (refusals.has(entry.position)) continue;
      const existing = openRequestOfPlan({
        planId: entry.body.planId,
        exemption: entry.facts?.assessed.graceHold ? 'TRANSFER_GRACE' : null,
        openNew: limits.openNew,
        ...(limits.openIncludingExempt !== null ? { openIncludingExempt: limits.openIncludingExempt } : {}),
      });
      if (existing) {
        refusals.set(entry.position, {
          position: entry.position,
          planId: entry.body.planId,
          reason: 'HAS_OPEN_REQUEST',
          openRequestId: existing.requestId,
        });
      }
    }

    applyDuplicateRefusals(entries, refusals);
    applyDuplicateApplicationRefusals(entries, refusals);
    applyWeeklyLimitRefusals(entries, limits.sentThisWeek, limitSettings.weeklyLimit, limits.resetsOn, refusals);
  }
}
