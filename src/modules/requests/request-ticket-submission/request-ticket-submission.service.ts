import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { accessRequestAuditEvent } from '../access-request/access-request-audit-event.mapper';
import { AccessRequestSuperAdminCannotRequestError } from '../access-request/access-request.errors';
import { mayRequest } from '../access-request/access-request.policy';
import { AccessRequestService } from '../request-intake/access-request.service';
import type { TicketSubmitBody, TicketWire } from '../request-ticket/request-ticket.dto';
import {
  RequestTicketItemsRefusedError,
  RequestTicketTooManyItemsError,
} from '../request-ticket/request-ticket.errors';
import { toTicketWire } from '../request-ticket/request-ticket.mapper';
import { MAX_TICKET_ITEMS, orderByPosition } from '../request-ticket/request-ticket.policy';
import { RequestTicketRepo } from '../request-ticket/request-ticket.repo';
import type {
  RequestTicketItemRawView,
  RequestTicketRawView,
  RequestTicketView,
} from '../request-ticket/request-ticket.types';
import { RequestTicketPrecheckService } from './request-ticket-precheck.service';

function toItemView(
  item: RequestTicketItemRawView,
  employeeMap: ReadonlyMap<string, { id: string; fullName: string }>,
  planMap: ReadonlyMap<string, { planId: string; planName: string }>,
) {
  const plan = planMap.get(item.planId);
  if (!plan) throw new Error(`The plan ${item.planId} of ticket item ${item.requestId} does not exist.`);
  const author = item.latestReply ? employeeMap.get(item.latestReply.authorEmployeeId) : undefined;
  if (item.latestReply && !author) {
    throw new Error(`The reply author ${item.latestReply.authorEmployeeId} of ${item.requestId} does not exist.`);
  }

  return {
    position: item.position,
    requestId: item.requestId,
    plan: { id: plan.planId, name: plan.planName },
    state: item.state,
    termMonths: item.termMonths,
    routingMode: item.routingMode,
    latestReply:
      item.latestReply && author
        ? {
            kind: item.latestReply.kind,
            note: item.latestReply.note,
            author: { id: author.id, name: author.fullName },
            createdAt: item.latestReply.createdAt,
          }
        : null,
  };
}

/**
 * Multi-item request ticket submission (up to 6 paid catalog items).
 *
 * Lock order (see docs/rules/database-business.md, "Thứ tự khóa chuẩn"):
 * 1. Sender employee FOR SHARE (tier 1) -> advisory requests.limits:<emp> (tier 2)
 *    -> started owning unit, Cost Center, department FOR SHARE (tier 2)
 * 2. Read-only item prechecks across all items
 * 3. Phase 1: insert request_tickets + all access_requests & need steps in position order (FK FOR KEY SHARE)
 * 4. Phase 2: SpendRoutingService.start per item in position order — safe only because every Request being routed was just inserted by this transaction in phase 1
 *    (Request (4) -> reprice -> CC-year (10) -> approver grant FOR SHARE)
 */
@Injectable()
export class RequestTicketSubmissionService {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly accessRequests: AccessRequestService,
    private readonly precheck: RequestTicketPrecheckService,
    private readonly tickets: RequestTicketRepo,
    private readonly audit: AuditApi,
    private readonly organizationReads: OrganizationReadApi,
    private readonly catalog: CatalogApi,
  ) {}

  async submit(actor: AuthenticatedPrincipal, body: TicketSubmitBody): Promise<TicketWire> {
    if (body.items.length > MAX_TICKET_ITEMS) throw new RequestTicketTooManyItemsError(body.items.length);
    if (!mayRequest(actor.roles)) throw new AccessRequestSuperAdminCannotRequestError();

    const settings = await this.accessRequests.submitSettings();
    const rawView = await this.runner.run(async (tx) => {
      const party = await this.accessRequests.checkPartyWithin(tx, actor, settings.request, {});
      const { refusals, accepted } = await this.precheck.precheck(tx, actor, party, body.items, settings.limit);
      if (refusals.length > 0) throw new RequestTicketItemsRefusedError(refusals);

      const ticket = await this.tickets.insert(tx, {
        organizationId: party.organizationId,
        requesterEmployeeId: actor.employeeId,
        departmentId: party.facts.unit.departmentId,
        submittedAt: party.now,
      });

      const written: { position: number; requestId: string; planId: string }[] = [];
      for (const entry of orderByPosition(accepted)) {
        const created = await this.accessRequests.writeWithin(tx, actor, party, entry.facts, {
          id: ticket.id,
          position: entry.position,
        });
        written.push({ position: entry.position, requestId: created.id, planId: entry.facts.body.planId });
      }

      await this.audit.record(
        tx,
        accessRequestAuditEvent(actor, party.organizationId, 'REQUEST_TICKET.SUBMITTED', 'REQUEST_TICKET', ticket.id, {
          requestIds: written.map((entry) => entry.requestId),
          planIds: written.map((entry) => entry.planId),
        }),
      );

      for (const entry of orderByPosition(written)) {
        await this.accessRequests.routeWithin(tx, actor, entry.requestId, party.now);
      }

      const view = await this.tickets.view(tx, ticket.id);
      if (!view) throw new Error(`The ticket ${ticket.id} was not found after it was written.`);
      return view;
    });

    return toTicketWire(await this.assembleView(rawView));
  }

  private async assembleView(raw: RequestTicketRawView): Promise<RequestTicketView> {
    const employeeIds = [
      ...new Set([
        raw.requesterEmployeeId,
        ...raw.items.flatMap((item) => (item.latestReply ? [item.latestReply.authorEmployeeId] : [])),
      ]),
    ];
    const planIds = [...new Set(raw.items.map((item) => item.planId))];
    const [employees, department, plans] = await Promise.all([
      this.organizationReads.getEmployees(employeeIds),
      this.organizationReads.getDepartmentBrief(raw.departmentId),
      planIds.length === 0 ? Promise.resolve([]) : this.catalog.getPlanSummaries(planIds),
    ]);

    const employeeMap = new Map(employees.map((employee) => [employee.id, employee]));
    const planMap = new Map(plans.map((plan) => [plan.planId, plan]));
    const requester = employeeMap.get(raw.requesterEmployeeId);
    if (!requester || !department) {
      throw new Error(`The ticket ${raw.id} points at a missing requester or department.`);
    }

    return {
      id: raw.id,
      requester: { employeeId: requester.id, employeeCode: requester.employeeCode, fullName: requester.fullName },
      department: { id: department.id, code: department.code, name: department.name },
      submittedAt: raw.submittedAt,
      items: raw.items.map((item) => toItemView(item, employeeMap, planMap)),
    };
  }
}
