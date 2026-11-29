import type { CatalogApi } from '../../catalog/public/catalog.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type {
  RequestTicketItemRawView,
  RequestTicketItemView,
  RequestTicketRawView,
  RequestTicketView,
} from './request-ticket.types';

export interface TicketViewReaders {
  organizationReads: Pick<OrganizationReadApi, 'getEmployees' | 'getDepartmentBrief'>;
  catalog: Pick<CatalogApi, 'getPlanSummaries'>;
}

function toItemView(
  item: RequestTicketItemRawView,
  employeeMap: ReadonlyMap<string, { id: string; fullName: string }>,
  planMap: ReadonlyMap<string, { planId: string; planName: string }>,
): RequestTicketItemView {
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

/** Batch-loads requester, reply authors, department, and plans to assemble a full ticket view. */
export async function assembleTicketView(
  raw: RequestTicketRawView,
  readers: TicketViewReaders,
): Promise<RequestTicketView> {
  const employeeIds = [
    ...new Set([
      raw.requesterEmployeeId,
      ...raw.items.flatMap((item) => (item.latestReply ? [item.latestReply.authorEmployeeId] : [])),
    ]),
  ];
  const planIds = [...new Set(raw.items.map((item) => item.planId))];
  const [employees, department, plans] = await Promise.all([
    readers.organizationReads.getEmployees(employeeIds),
    readers.organizationReads.getDepartmentBrief(raw.departmentId),
    planIds.length === 0 ? Promise.resolve([]) : readers.catalog.getPlanSummaries(planIds),
  ]);

  const employeeMap = new Map(employees.map((employee) => [employee.id, employee]));
  const planMap = new Map(plans.map((plan) => [plan.planId, plan]));
  const requester = employeeMap.get(raw.requesterEmployeeId);
  if (!requester || !department) {
    throw new Error(`The ticket ${raw.id} points at a missing requester or department.`);
  }

  return {
    id: raw.id,
    requester: {
      employeeId: requester.id,
      employeeCode: requester.employeeCode,
      fullName: requester.fullName,
    },
    department: { id: department.id, code: department.code, name: department.name },
    submittedAt: raw.submittedAt,
    items: raw.items.map((item) => toItemView(item, employeeMap, planMap)),
  };
}
