import { Injectable } from '@nestjs/common';
import { pageOf, type Page } from '../../../core/application/pagination';
import type { BusinessDate } from '../../../core/business-date';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { LicenseLotApi } from '../../catalog/public/license-lot.api';
import { SubscriptionPeriodApi } from '../../catalog/public/subscription-period.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { AccessRequestRepo } from '../access-request/access-request.repo';
import { InvoiceTaskRecipientService } from '../invoice-task/invoice-task-recipient.service';
import { InvoiceTaskRepo } from '../invoice-task/invoice-task.repo';
import type { InvoiceTaskRow, InvoiceTaskState, InvoiceTaskSubjectKind } from '../invoice-task/invoice-task.types';
import { InvoiceTaskNotFoundError } from './invoice-task.errors';
import {
  toInvoiceTaskWire,
  type InvoiceTaskAssigneeWire,
  type InvoiceTaskSubjectMeta,
  type InvoiceTaskWire,
} from './invoice-task.mapper';

export interface InvoiceTaskListInput {
  state?: InvoiceTaskState;
  overdue?: boolean;
  source?: InvoiceTaskSubjectKind;
  page: number;
  pageSize: number;
}

const readsAllTasks = (actor: AuthenticatedPrincipal): boolean =>
  actor.roles.includes('FINANCE') || actor.roles.includes('SUPER_ADMIN');

@Injectable()
export class InvoiceTaskQueryService {
  constructor(
    private readonly repo: InvoiceTaskRepo,
    private readonly recipients: InvoiceTaskRecipientService,
    private readonly subscriptions: SubscriptionPeriodApi,
    private readonly lots: LicenseLotApi,
    private readonly requests: AccessRequestRepo,
    private readonly catalog: CatalogApi,
    private readonly organization: OrganizationReadApi,
  ) {}

  async list(actor: AuthenticatedPrincipal, query: InvoiceTaskListInput): Promise<Page<InvoiceTaskWire>> {
    const today = await this.organization.businessToday();
    const subjects = readsAllTasks(actor) ? null : await this.recipients.subjectsOf(actor.employeeId);
    const { rows, total } = await this.repo.page(
      {
        subjects,
        state: query.state,
        overdue: query.overdue,
        overdueOn: query.overdue !== undefined ? today : undefined,
        source: query.source,
      },
      query.page,
      query.pageSize,
    );
    const items = await this.hydrate(rows, today);
    return pageOf(items, total, query.page, query.pageSize);
  }

  async get(actor: AuthenticatedPrincipal, id: string): Promise<InvoiceTaskWire> {
    const row = await this.repo.find(id);
    if (row === null) throw new InvoiceTaskNotFoundError(id);

    if (!readsAllTasks(actor)) {
      const recipientMap = await this.recipients.recipientsOf([row]);
      if (recipientMap.get(row.id) !== actor.employeeId) throw new InvoiceTaskNotFoundError(id);
    }

    const today = await this.organization.businessToday();
    const [item] = await this.hydrate([row], today);
    return item;
  }

  private async hydrate(rows: readonly InvoiceTaskRow[], today: BusinessDate): Promise<InvoiceTaskWire[]> {
    if (rows.length === 0) return [];
    const subjectMeta = await this.loadSubjectMeta(rows);
    const assigneeByTask = await this.loadAssignees(rows);

    return rows.map((row) =>
      toInvoiceTaskWire(row, {
        today,
        subject: subjectMeta.get(`${row.subjectKind}:${row.subjectId}`) ?? null,
        assignee: assigneeByTask.get(row.id) ?? null,
      }),
    );
  }

  private async loadSubjectMeta(rows: readonly InvoiceTaskRow[]): Promise<Map<string, InvoiceTaskSubjectMeta>> {
    const subIds = [...new Set(rows.filter((r) => r.subjectKind === 'SUBSCRIPTION').map((r) => r.subjectId))];
    const reqIds = [...new Set(rows.filter((r) => r.subjectKind === 'REQUEST').map((r) => r.subjectId))];
    const lotIds = [...new Set(rows.filter((r) => r.subjectKind === 'LICENSE_LOT').map((r) => r.subjectId))];

    const subFacts = subIds.length > 0 ? await this.subscriptions.getPurchaseFacts(subIds) : [];
    const reqRows = reqIds.length > 0 ? await this.requests.findByIds(reqIds) : [];
    const lotMap = lotIds.length > 0 ? await this.lots.findLotsByIds(lotIds) : new Map();

    const planIdByKey = new Map<string, string>();
    for (const s of subFacts) planIdByKey.set(`SUBSCRIPTION:${s.subscriptionId}`, s.planId);
    for (const r of reqRows) {
      if (r.planId !== null) planIdByKey.set(`REQUEST:${r.id}`, r.planId);
    }
    for (const [lotId, lot] of lotMap) {
      planIdByKey.set(`LICENSE_LOT:${lotId}`, (lot as { planId: string }).planId);
    }

    const planIds = [...new Set(planIdByKey.values())];
    const summaries = planIds.length > 0 ? await this.catalog.getPlanSummariesWithLogo(planIds) : [];
    const planById = new Map(summaries.map((s) => [s.planId, s]));

    const out = new Map<string, InvoiceTaskSubjectMeta>();
    for (const [key, planId] of planIdByKey) {
      const plan = planById.get(planId);
      out.set(key, {
        planId,
        planName: plan?.planName ?? null,
        applicationName: plan?.applicationName ?? null,
        logoUrl: plan?.applicationLogoUrl ?? null,
      });
    }
    return out;
  }

  private async loadAssignees(rows: readonly InvoiceTaskRow[]): Promise<Map<string, InvoiceTaskAssigneeWire | null>> {
    const recipientByTask = await this.recipients.recipientsOf(rows);
    const empIds = [...new Set([...recipientByTask.values()].filter((id): id is string => id !== null))];
    const employees = empIds.length > 0 ? await this.organization.getEmployees(empIds) : [];
    const nameById = new Map(employees.map((e) => [e.id, e.fullName]));

    const out = new Map<string, InvoiceTaskAssigneeWire | null>();
    for (const row of rows) {
      const empId = recipientByTask.get(row.id) ?? null;
      out.set(row.id, empId === null ? null : { employeeId: empId, fullName: nameById.get(empId) ?? '' });
    }
    return out;
  }
}
