import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { LicenseLotApi } from '../../catalog/public/license-lot.api';
import type { LicenseLotView } from '../../catalog/public/license-lot.types';
import { SubscriptionPeriodApi } from '../../catalog/public/subscription-period.api';
import { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { InvoiceTaskRepo } from './invoice-task.repo';
import type { InvoiceTaskRow, InvoiceTaskSubjectRef } from './invoice-task.types';

type ActingItAdminsMap = Awaited<ReturnType<OrganizationReadApi['itAdminsActingFor']>>;
type ActingItAdmins = ActingItAdminsMap extends Map<string, infer V> ? V : never;

interface LotRecipientContext {
  requestDeptById: Map<string, string>;
  actingByDept: ActingItAdminsMap;
  usableDirect: Set<string>;
}

interface RecipientContext extends LotRecipientContext {
  subOwnerById: Map<string, string | null>;
  lotMap: Map<string, LicenseLotView>;
}

/**
 * Resolves the current IT Admin recipient of invoice tasks (SPEC T-4 / R-17) without storing it on the task.
 * For department-scoped subjects (K1 request, K4 REQUEST lot), a usable in-charge IT Admin wins over a substitute.
 */
@Injectable()
export class InvoiceTaskRecipientService {
  constructor(
    private readonly repo: InvoiceTaskRepo,
    private readonly subscriptionPeriods: SubscriptionPeriodApi,
    private readonly lots: LicenseLotApi,
    private readonly organization: OrganizationReadApi,
    private readonly identity: IdentityAccessApi,
  ) {}

  async organizationToday(now = new Date()): Promise<{ organizationId: string; today: BusinessDate } | null> {
    const org = await this.organization.getOrganization();
    if (org === null) return null;
    const today = await this.organization.businessToday(now);
    return { organizationId: org.id, today };
  }

  superAdminId(): Promise<string | null> {
    return this.identity.findUsableSuperAdminEmployeeId();
  }

  async recipientsOf(tasks: readonly InvoiceTaskRow[], tx?: DbTx): Promise<Map<string, string | null>> {
    const out = new Map<string, string | null>();
    if (tasks.length === 0) return out;

    const ctx = await this.loadContext(tasks, tx);
    for (const task of tasks) {
      out.set(task.id, this.resolveOne(task, ctx));
    }

    return out;
  }

  /** Resolves the current IT Admin recipient for each K4 license lot using the same rule as invoice tasks (H1). */
  async recipientsOfLots(lotIds: readonly string[], tx?: DbTx): Promise<Map<string, string | null>> {
    const out = new Map<string, string | null>();
    const uniqueIds = [...new Set(lotIds)];
    if (uniqueIds.length === 0) return out;

    const lotMap = await this.lots.findLotsByIds(uniqueIds, tx);
    const ctx = await this.loadLotContext(lotMap.values(), [], new Map<string, string | null>(), tx);
    for (const lotId of uniqueIds) {
      out.set(lotId, this.resolveLot(lotMap.get(lotId), ctx));
    }

    return out;
  }

  /** All subjects whose current T-4 recipient is `employeeId`. */
  async subjectsOf(employeeId: string, tx?: DbTx): Promise<InvoiceTaskSubjectRef[]> {
    const usableAmong = (ids: readonly string[]) => this.identity.findUsableItAdminEmployeeIds(ids, tx);
    const usableSelf = await usableAmong([employeeId]);
    if (!usableSelf.has(employeeId)) return [];

    const subIds = await this.subscriptionPeriods.getResponsibleSubscriptionIds(employeeId, tx);
    const directLotIds = await this.lots.getResponsibleLotIds(employeeId, tx);
    const winningDeptIds = await this.winningDepartmentsOf(employeeId, usableAmong, tx);
    const requestIds = winningDeptIds.length > 0 ? await this.repo.requestIdsOfDepartments(winningDeptIds, tx) : [];
    const requestLotIds = await this.requestLotsOf(requestIds, directLotIds, tx);

    return [
      ...subIds.map((id): InvoiceTaskSubjectRef => ({ kind: 'SUBSCRIPTION', id })),
      ...requestIds.map((id): InvoiceTaskSubjectRef => ({ kind: 'REQUEST', id })),
      ...directLotIds.map((id): InvoiceTaskSubjectRef => ({ kind: 'LICENSE_LOT', id })),
      ...requestLotIds.map((id): InvoiceTaskSubjectRef => ({ kind: 'LICENSE_LOT', id })),
    ];
  }

  private async loadContext(tasks: readonly InvoiceTaskRow[], tx?: DbTx): Promise<RecipientContext> {
    const subIds = [...new Set(tasks.filter((t) => t.subjectKind === 'SUBSCRIPTION').map((t) => t.subjectId))];
    const lotIds = [...new Set(tasks.filter((t) => t.subjectKind === 'LICENSE_LOT').map((t) => t.subjectId))];

    const subOwnerById = new Map<string, string | null>();
    if (subIds.length > 0) {
      const facts = await this.subscriptionPeriods.getPurchaseFacts(subIds, tx);
      for (const fact of facts) subOwnerById.set(fact.subscriptionId, fact.responsibleItAdminEmployeeId);
    }
    const lotMap = lotIds.length > 0 ? await this.lots.findLotsByIds(lotIds, tx) : new Map<string, LicenseLotView>();
    const directRequestIds = tasks.filter((t) => t.subjectKind === 'REQUEST').map((t) => t.subjectId);
    const lotCtx = await this.loadLotContext(lotMap.values(), directRequestIds, subOwnerById, tx);

    return { subOwnerById, lotMap, ...lotCtx };
  }

  private async loadLotContext(
    lots: Iterable<LicenseLotView>,
    directRequestIds: readonly string[],
    subOwnerById: ReadonlyMap<string, string | null>,
    tx?: DbTx,
  ): Promise<LotRecipientContext> {
    const lotList = [...lots];
    const requestIds = [
      ...new Set([
        ...directRequestIds,
        ...lotList.flatMap((lot) => (lot.purpose === 'REQUEST' && lot.requestId !== null ? [lot.requestId] : [])),
      ]),
    ];
    const requestDeptById =
      requestIds.length > 0 ? await this.repo.requestDepartments(requestIds, tx) : new Map<string, string>();
    const usableAmong = (ids: readonly string[]) => this.identity.findUsableItAdminEmployeeIds(ids, tx);
    const deptIds = [...new Set(requestDeptById.values())];
    const actingByDept =
      deptIds.length > 0
        ? await this.organization.itAdminsActingFor(deptIds, usableAmong, tx)
        : new Map<string, ActingItAdmins>();
    const directCandidates = this.collectDirectCandidates(subOwnerById, lotList);
    const usableDirect = directCandidates.length > 0 ? await usableAmong(directCandidates) : new Set<string>();

    return { requestDeptById, actingByDept, usableDirect };
  }

  private collectDirectCandidates(
    subOwnerById: ReadonlyMap<string, string | null>,
    lotList: readonly LicenseLotView[],
  ): string[] {
    const ids = new Set<string>();
    for (const owner of subOwnerById.values()) {
      if (owner !== null) ids.add(owner);
    }
    for (const lot of lotList) {
      if (lot.purpose !== 'REQUEST' && lot.responsibleItAdminEmployeeId !== null) {
        ids.add(lot.responsibleItAdminEmployeeId);
      }
    }
    return [...ids];
  }

  private resolveOne(task: InvoiceTaskRow, ctx: RecipientContext): string | null {
    if (task.subjectKind === 'SUBSCRIPTION') {
      const owner = ctx.subOwnerById.get(task.subjectId) ?? null;
      return owner !== null && ctx.usableDirect.has(owner) ? owner : null;
    }
    if (task.subjectKind === 'REQUEST') {
      return this.departmentRecipient(ctx.requestDeptById.get(task.subjectId), ctx.actingByDept);
    }
    return this.resolveLot(ctx.lotMap.get(task.subjectId), ctx);
  }

  private resolveLot(lot: LicenseLotView | undefined, ctx: LotRecipientContext): string | null {
    if (lot === undefined) return null;
    if (lot.purpose === 'REQUEST' && lot.requestId !== null) {
      return this.departmentRecipient(ctx.requestDeptById.get(lot.requestId), ctx.actingByDept);
    }
    const owner = lot.responsibleItAdminEmployeeId;
    return owner !== null && ctx.usableDirect.has(owner) ? owner : null;
  }

  private departmentRecipient(departmentId: string | undefined, actingByDept: ActingItAdminsMap): string | null {
    if (departmentId === undefined) return null;
    const acting = actingByDept.get(departmentId);
    return acting === undefined ? null : (acting.inCharge ?? acting.substitute ?? null);
  }

  private async winningDepartmentsOf(
    employeeId: string,
    usableAmong: (ids: readonly string[]) => Promise<Set<string>>,
    tx?: DbTx,
  ): Promise<string[]> {
    const actingDeptIds = await this.organization.getItAdminActingScope(employeeId, usableAmong, tx);
    if (actingDeptIds.length === 0) return [];
    const actingByDept = await this.organization.itAdminsActingFor(actingDeptIds, usableAmong, tx);
    return actingDeptIds.filter((deptId) => {
      const acting = actingByDept.get(deptId);
      return acting !== undefined && (acting.inCharge ?? acting.substitute) === employeeId;
    });
  }

  private async requestLotsOf(
    requestIds: readonly string[],
    directLotIds: readonly string[],
    tx?: DbTx,
  ): Promise<string[]> {
    if (requestIds.length === 0) return [];
    const reqIdSet = new Set(requestIds);
    // Distinct lot ids that have invoice tasks keeps REQUEST-lot lookup O(1) without touching LicenseLotApi.
    const lotTaskIds = await this.repo.distinctLotSubjectIds(tx);
    const candidateLotIds = lotTaskIds.filter((id) => !directLotIds.includes(id));
    if (candidateLotIds.length === 0) return [];
    const lotMap = await this.lots.findLotsByIds(candidateLotIds, tx);
    const out: string[] = [];
    for (const [lotId, lot] of lotMap) {
      if (lot.purpose === 'REQUEST' && lot.requestId !== null && reqIdSet.has(lot.requestId)) {
        out.push(lotId);
      }
    }
    return out;
  }

  /**
   * Batch planId lookup for open invoice tasks (F-13):
   * - SUBSCRIPTION: planId only when every line shares that same planId (multi-plan subscription -> null);
   * - LICENSE_LOT: lot.planId;
   * - REQUEST: access_requests.plan_id (nullable).
   */
  async planIdsOf(tasks: readonly InvoiceTaskRow[], tx?: DbTx): Promise<Map<string, string | null>> {
    const out = new Map<string, string | null>();
    if (tasks.length === 0) return out;

    const subIds = [...new Set(tasks.filter((t) => t.subjectKind === 'SUBSCRIPTION').map((t) => t.subjectId))];
    const lotIds = [...new Set(tasks.filter((t) => t.subjectKind === 'LICENSE_LOT').map((t) => t.subjectId))];
    const reqIds = [...new Set(tasks.filter((t) => t.subjectKind === 'REQUEST').map((t) => t.subjectId))];

    const subPlans = await this.subscriptionPlanIdsOf(subIds, tx);
    const lotMap = lotIds.length > 0 ? await this.lots.findLotsByIds(lotIds, tx) : new Map<string, LicenseLotView>();
    const reqPlans = reqIds.length > 0 ? await this.repo.requestPlanIds(reqIds, tx) : new Map<string, string | null>();

    for (const task of tasks) {
      if (task.subjectKind === 'SUBSCRIPTION') out.set(task.id, subPlans.get(task.subjectId) ?? null);
      else if (task.subjectKind === 'LICENSE_LOT') out.set(task.id, lotMap.get(task.subjectId)?.planId ?? null);
      else out.set(task.id, reqPlans.get(task.subjectId) ?? null);
    }

    return out;
  }

  private async subscriptionPlanIdsOf(subIds: readonly string[], tx?: DbTx): Promise<Map<string, string | null>> {
    const out = new Map<string, string | null>();
    if (subIds.length === 0) return out;
    const facts = await this.subscriptionPeriods.getPurchaseFacts(subIds, tx);
    const linesBySub = await this.subscriptionPeriods.linesOfSubscriptions(subIds, tx);
    for (const fact of facts) {
      const lines = linesBySub.get(fact.subscriptionId) ?? [];
      const singlePlan = lines.every((line) => line.planId === fact.planId);
      out.set(fact.subscriptionId, singlePlan ? fact.planId : null);
    }
    return out;
  }
}
