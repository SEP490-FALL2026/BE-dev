import { SpendRoutingService } from '../spend/spend-routing.service';
import { Injectable } from '@nestjs/common';
import { TransactionRunner, type DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
import { accessRequestAuditEvent } from '../access-request/access-request-audit-event.mapper';
import {
  AccessRequestAlreadyHoldsAccessError,
  AccessRequestApplicationRetiredError,
  AccessRequestHoldsOtherPlanError,
  AccessRequestNotDraftError,
  AccessRequestNotFoundError,
  AccessRequestNotPriceableError,
  AccessRequestOtherPlanRequestOpenError,
  AccessRequestPlanBoundToDeviceError,
  AccessRequestPlanNotFoundError,
  AccessRequestSuperAdminCannotRequestError,
  AccessRequestSwitchSourceBusyError,
  AccessRequestSwitchSourceInvalidError,
  AccessRequestTermRefusedError,
  throwGh4Refusal,
} from '../access-request/access-request.errors';
import { judgeGh4 } from '../plan-switch/plan-switch.policy';
import { mayRequest } from '../access-request/access-request.policy';
import { AccessRequestRepo } from '../access-request/access-request.repo';
import type { AccessRequestRecord } from '../access-request/access-request.types';
import {
  RequestFactsService,
  type Assessment,
  type PartyFacts,
  type RequestSettings,
} from '../access-request/request-facts.service';
import { RequestLimitsService, type LimitSettings } from '../request-limits/request-limits.service';
import { RequestSenderService } from './request-sender.service';
import { RequestDraftRepo } from '../request-draft/request-draft.repo';
import type { SubmitBodyDto } from '../access-request/access-request.dto';
import {
  newRequestOf,
  routedAuditDetail,
  submittedAuditDetail,
  type SubmittedRequest,
} from './access-request-submission.mapper';

/**
 * Sending a request (`US-05-02`, `US-05-03`, `US-01-12` AC-1): the caller asks for access to one plan for themselves. The
 * branch and the chain of steps come from the kind of the application, the department and its Unit Cost Center from the
 * day the request is sent, and the need step is given to the one person the routing table names, or left waiting under
 * control when nobody valid exists. Everything is written in one transaction with its audit events, so a request never
 * exists without them and a refused request leaves nothing behind. What the request is judged by is read by
 * `RequestFactsService`, the same read the preview before sending shows.
 */
/** What a sending that is not the plain one says: the seat that is not held against the sender, and the draft it comes from. */
export interface SubmitOptions {
  /**
   * The seat a request for the renewal of a right that has ended leaves out of the check of the seat the person holds: it is the
   * seat the new request is for, still held because its revocation has not been done (`US-05-14` AC-5).
   */
  toleratedSeatId?: string;
  /** The draft this request is sent from: it is locked first, judged again under the lock, and becomes the request. */
  draftId?: string;
  /** GH-2 as read before the transaction opened; read here when the caller did not. */
  limitSettings?: LimitSettings;
}

export interface SenderLock {
  organizationId: string;
  now: Date;
}

export type TicketPartyCheck = SenderLock & { settings: RequestSettings; mode: 'TICKET'; facts: PartyFacts };

export type PartyCheck = (SenderLock & { settings: RequestSettings; mode: 'SINGLE' }) | TicketPartyCheck;

export interface ItemFacts {
  body: SubmitBodyDto;
  assessed: Assessment;
  draftId?: string;
}

export type ItemRefusalError =
  | AccessRequestAlreadyHoldsAccessError
  | AccessRequestApplicationRetiredError
  | AccessRequestHoldsOtherPlanError
  | AccessRequestNotPriceableError
  | AccessRequestOtherPlanRequestOpenError
  | AccessRequestPlanBoundToDeviceError
  | AccessRequestPlanNotFoundError
  | AccessRequestSwitchSourceBusyError
  | AccessRequestSwitchSourceInvalidError
  | AccessRequestTermRefusedError;

export type ItemCheck = { ok: true; facts: ItemFacts } | { ok: false; error: ItemRefusalError };

const isGh4Refusal = (error: unknown): boolean =>
  error instanceof AccessRequestHoldsOtherPlanError ||
  error instanceof AccessRequestOtherPlanRequestOpenError ||
  error instanceof AccessRequestSwitchSourceInvalidError ||
  error instanceof AccessRequestSwitchSourceBusyError;

function isItemRefusal(error: unknown): error is ItemRefusalError {
  return (
    isGh4Refusal(error) ||
    error instanceof AccessRequestAlreadyHoldsAccessError ||
    error instanceof AccessRequestApplicationRetiredError ||
    error instanceof AccessRequestNotPriceableError ||
    error instanceof AccessRequestPlanBoundToDeviceError ||
    error instanceof AccessRequestPlanNotFoundError ||
    error instanceof AccessRequestTermRefusedError
  );
}

@Injectable()
export class AccessRequestService {
  constructor(
    private readonly spendRouting: SpendRoutingService,
    private readonly runner: TransactionRunner,
    private readonly repo: AccessRequestRepo,
    private readonly sender: RequestSenderService,
    private readonly assessment: RequestFactsService,
    private readonly audit: AuditApi,
    private readonly drafts: RequestDraftRepo,
    private readonly limits: RequestLimitsService,
  ) {}

  async submit(
    actor: AuthenticatedPrincipal,
    body: SubmitBodyDto,
    options: SubmitOptions = {},
  ): Promise<AccessRequestRecord> {
    if (!mayRequest(actor.roles)) throw new AccessRequestSuperAdminCannotRequestError();
    const settings = await this.assessment.settings();
    const limitSettings = options.limitSettings ?? (await this.limits.settings());

    return this.runner.run((tx) => this.submitWithin(tx, actor, body, settings, { ...options, limitSettings }));
  }

  /** Reads request and limit settings once before opening a ticket-submission transaction. */
  async submitSettings(): Promise<{ request: RequestSettings; limit: LimitSettings }> {
    const [request, limit] = await Promise.all([this.assessment.settings(), this.limits.settings()]);
    return { request, limit };
  }

  /**
   * Sends the request in the transaction of the caller, which has read the settings before it opened (the renewal of a right
   * that has ended becomes a request like this one, in the transaction in which it was judged).
   */
  async submitWithin(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    body: SubmitBodyDto,
    settings: RequestSettings,
    options: SubmitOptions = {},
  ): Promise<AccessRequestRecord> {
    const party: PartyCheck = { ...(await this.lockSenderWithin(tx, actor, options)), settings, mode: 'SINGLE' };
    const item = await this.checkItemWithin(tx, actor, party, body, options);
    if (!item.ok) throw item.error;
    const created = await this.writeWithin(tx, actor, party, item.facts);
    await this.routeWithin(tx, actor, created.id, party.now);

    const record = await this.repo.findById(created.id, tx);
    if (!record) throw new Error(`The request ${created.id} was not found after it was written.`);

    return record;
  }

  async lockSenderWithin(tx: DbTx, actor: AuthenticatedPrincipal, options: SubmitOptions): Promise<SenderLock> {
    // The Super Admin sends no request, on any route that sends one, the renewal that is sent late included.
    if (!mayRequest(actor.roles)) throw new AccessRequestSuperAdminCannotRequestError();
    if (options.draftId) await this.lockDraft(tx, actor, options.draftId);
    // The person sending is relied on until commit (they cannot be removed from the company between the check and the write), and is
    // judged as a party of a Request before any department is read (`D-S21`).
    const employee = await this.sender.lockEligible(tx, actor);
    // The limits of the person are judged one sending after the other: the lock is taken before any department is.
    await this.limits.lock(tx, [actor.employeeId]);

    return { organizationId: employee.organizationId, now: new Date() };
  }

  async checkPartyWithin(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    settings: RequestSettings,
    options: SubmitOptions,
  ): Promise<TicketPartyCheck> {
    const sender = await this.lockSenderWithin(tx, actor, options);
    const facts = await this.assessment.assessParty(tx, {
      employeeId: actor.employeeId,
      now: sender.now,
      lockDepartment: true,
    });

    return { ...sender, settings, mode: 'TICKET', facts };
  }

  async checkItemWithin(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    party: PartyCheck,
    body: SubmitBodyDto,
    options: SubmitOptions,
  ): Promise<ItemCheck> {
    let assessed: Assessment;
    try {
      assessed = await this.assessItem(tx, actor, party, body, options);
    } catch (error) {
      if (!isItemRefusal(error)) throw error;
      return { ok: false, error };
    }
    // The single submission judges its limits here. Tickets judge them across all their items together.
    if (party.mode === 'SINGLE') {
      await this.limits.requireForOne(tx, {
        employeeId: actor.employeeId,
        planId: body.planId,
        now: party.now,
        settings: options.limitSettings ?? (await this.limits.settings()),
        exemptions: assessed.graceHold ? new Map([[actor.employeeId, 'TRANSFER_GRACE' as const]]) : undefined,
      });
    }

    return { ok: true, facts: { body, assessed, draftId: options.draftId } };
  }

  private async assessItem(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    party: PartyCheck,
    body: SubmitBodyDto,
    options: SubmitOptions,
  ): Promise<Assessment> {
    const assessed = await this.assessment.assess(tx, {
      employeeId: actor.employeeId,
      planId: body.planId,
      termMonths: body.termMonths,
      now: party.now,
      settings: party.settings,
      lockDepartment: party.mode === 'SINGLE',
    });
    // Ticket precheck refuses non-paid plans (`NOT_PAID_IN_CATALOG`) before `HAS_ACCESS` or term checks.
    if (party.mode === 'TICKET' && assessed.policy.branch !== 'PAID_IN_CATALOG') return assessed;
    this.requireNotHeld(assessed, options.toleratedSeatId);
    // GH-4 (plan-switch): late renewals (`toleratedSeatId`) ask for the same plan and bypass GH-4 (REVIEW L-4, AC-19).
    if (!options.toleratedSeatId) {
      const gh4 = await this.assessment.otherPlanFacts(tx, {
        employeeId: actor.employeeId,
        planId: body.planId,
        today: assessed.today,
        switchFromAssignmentId: body.switchFromAssignmentId ?? null,
      });
      throwGh4Refusal(judgeGh4(gh4.facts, body.switchFromAssignmentId ?? null, gh4.invalidSource));
    }
    if (assessed.termRefusal !== null) {
      throw new AccessRequestTermRefusedError(
        assessed.termRefusal,
        assessed.contractEndDate,
        assessed.target.provisioningType,
      );
    }
    return assessed;
  }

  async writeWithin(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    party: PartyCheck,
    item: ItemFacts,
    ticket?: { id: string; position: number },
  ): Promise<{ id: string }> {
    const sent: SubmittedRequest = {
      actor,
      organizationId: party.organizationId,
      body: item.body,
      assessed: item.assessed,
      now: party.now,
      draftId: item.draftId,
      graceHold: item.assessed.graceHold,
      ...(ticket ? { ticket } : {}),
    };
    const created = await this.repo.insert(tx, newRequestOf(sent));
    await this.auditSubmitted(tx, actor, sent, created);
    return created;
  }

  routeWithin(tx: DbTx, actor: AuthenticatedPrincipal, requestId: string, now: Date): Promise<void> {
    return this.spendRouting.start(tx, actor, requestId, now);
  }

  /**
   * The seat the person already holds of the plan refuses the request, but for the one a renewal tolerates and a right held from before a transfer whose
   * grace lasts: they may ask again for what they are about to lose, and the request replaces that right (`QĐ-110q`, R-49).
   * Throws AccessRequestAlreadyHoldsAccessError.
   */
  private requireNotHeld(
    assessed: Pick<Assessment, 'heldAccess' | 'graceHold'>,
    toleratedSeatId: string | undefined,
  ): void {
    const held = assessed.heldAccess;
    if (held && held.assignmentId !== toleratedSeatId && assessed.graceHold === null) {
      throw new AccessRequestAlreadyHoldsAccessError(held);
    }
  }

  /** A draft is locked before anything is read for the sending, and judged again under the lock: two sendings of one draft leave one. */
  private async lockDraft(tx: DbTx, actor: AuthenticatedPrincipal, draftId: string): Promise<void> {
    const verdict = await this.drafts.lockOwned(tx, draftId, actor.employeeId);
    if (verdict === 'NOT_FOUND') throw new AccessRequestNotFoundError();
    if (verdict === 'NOT_DRAFT') throw new AccessRequestNotDraftError();
  }

  /** The request is sent, and the need step is routed: two entries in the same transaction as the request. */
  private async auditSubmitted(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    sent: SubmittedRequest,
    created: { id: string; needStepId: string },
  ): Promise<void> {
    await this.audit.record(
      tx,
      accessRequestAuditEvent(
        actor,
        sent.organizationId,
        'ACCESS_REQUEST.SUBMITTED',
        'ACCESS_REQUEST',
        created.id,
        submittedAuditDetail(sent),
      ),
    );
    await this.audit.record(
      tx,
      accessRequestAuditEvent(
        actor,
        sent.organizationId,
        'ACCESS_REQUEST.NEED_STEP_ROUTED',
        'ACCESS_REQUEST_STEP',
        created.needStepId,
        routedAuditDetail(sent, created.id),
      ),
    );
  }
}
