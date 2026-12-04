import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { LicenseLotApi } from '../../catalog/public/license-lot.api';
import { SubscriptionPeriodApi } from '../../catalog/public/subscription-period.api';
import { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { InvoiceTaskRow, InvoiceTaskSubjectRef } from './invoice-task.types';

/**
 * Resolves the current IT Admin recipient of invoice tasks (SPEC T-4 / R-17) without storing it on the task.
 * For department-scoped subjects (K1 request, K4 REQUEST lot), a usable in-charge IT Admin wins over a substitute.
 */
@Injectable()
export class InvoiceTaskRecipientService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalog: CatalogApi,
    private readonly subscriptionPeriods: SubscriptionPeriodApi,
    private readonly lots: LicenseLotApi,
    private readonly organization: OrganizationReadApi,
    private readonly identity: IdentityAccessApi,
  ) {}

  async recipientsOf(tasks: readonly InvoiceTaskRow[], tx?: DbTx): Promise<Map<string, string | null>> {
    const out = new Map<string, string | null>();
    if (tasks.length === 0) return out;

    const db = tx ?? this.prisma;
    const subIds = [...new Set(tasks.filter((t) => t.subjectKind === 'SUBSCRIPTION').map((t) => t.subjectId))];
    const lotIds = [...new Set(tasks.filter((t) => t.subjectKind === 'LICENSE_LOT').map((t) => t.subjectId))];

    const [subOwners, lotMap] = await Promise.all([
      Promise.all(subIds.map(async (id) => [id, await this.catalog.getSubscriptionResponsibleItAdmin(id, tx)] as const)),
      lotIds.length > 0 ? this.lots.findLotsByIds(lotIds, tx) : Promise.resolve(new Map()),
    ]);
    const subOwnerById = new Map<string, string | null>(subOwners);

    const requestIds = new Set<string>();
    for (const task of tasks) {
      if (task.subjectKind === 'REQUEST') requestIds.add(task.subjectId);
      if (task.subjectKind === 'LICENSE_LOT') {
        const lot = lotMap.get(task.subjectId);
        if (lot?.purpose === 'REQUEST' && lot.requestId !== null) requestIds.add(lot.requestId);
      }
    }

    const requestDeptById = new Map<string, string>();
    if (requestIds.size > 0) {
      const reqRows = await db.accessRequest.findMany({
        where: { id: { in: [...requestIds] } },
        select: { id: true, departmentId: true },
      });
      for (const row of reqRows) requestDeptById.set(row.id, row.departmentId);
    }

    const usableAmong = (ids: readonly string[]) => this.identity.findUsableItAdminEmployeeIds(ids, tx);
    const deptIds = [...new Set(requestDeptById.values())];
    const directCandidates: string[] = [];
    for (const owner of subOwnerById.values()) {
      if (owner !== null) directCandidates.push(owner);
    }
    for (const lot of lotMap.values()) {
      if (lot.purpose !== 'REQUEST' && lot.responsibleItAdminEmployeeId !== null) {
        directCandidates.push(lot.responsibleItAdminEmployeeId);
      }
    }

    const [actingByDept, usableDirect] = await Promise.all([
      deptIds.length > 0 ? this.organization.itAdminsActingFor(deptIds, usableAmong, tx) : Promise.resolve(new Map()),
      directCandidates.length > 0 ? usableAmong([...new Set(directCandidates)]) : Promise.resolve(new Set<string>()),
    ]);

    const recipientOfDepartment = (departmentId: string | undefined): string | null => {
      if (departmentId === undefined) return null;
      const acting = actingByDept.get(departmentId);
      return acting === undefined ? null : (acting.inCharge ?? acting.substitute ?? null);
    };

    for (const task of tasks) {
      if (task.subjectKind === 'SUBSCRIPTION') {
        const owner = subOwnerById.get(task.subjectId) ?? null;
        out.set(task.id, owner !== null && usableDirect.has(owner) ? owner : null);
      } else if (task.subjectKind === 'REQUEST') {
        out.set(task.id, recipientOfDepartment(requestDeptById.get(task.subjectId)));
      } else {
        const lot = lotMap.get(task.subjectId);
        if (lot === undefined) {
          out.set(task.id, null);
        } else if (lot.purpose === 'REQUEST' && lot.requestId !== null) {
          out.set(task.id, recipientOfDepartment(requestDeptById.get(lot.requestId)));
        } else {
          const owner = lot.responsibleItAdminEmployeeId;
          out.set(task.id, owner !== null && usableDirect.has(owner) ? owner : null);
        }
      }
    }

    return out;
  }

  /** All subjects whose current T-4 recipient is `employeeId`. */
  async subjectsOf(employeeId: string, tx?: DbTx): Promise<InvoiceTaskSubjectRef[]> {
    const usableAmong = (ids: readonly string[]) => this.identity.findUsableItAdminEmployeeIds(ids, tx);
    const usableSelf = await usableAmong([employeeId]);
    if (!usableSelf.has(employeeId)) return [];

    const db = tx ?? this.prisma;
    const [subIds, directLotIds, actingDeptIds] = await Promise.all([
      this.subscriptionPeriods.getResponsibleSubscriptionIds(employeeId, tx),
      this.lots.getResponsibleLotIds(employeeId, tx),
      this.organization.getItAdminActingScope(employeeId, usableAmong, tx),
    ]);

    const winningDeptIds: string[] = [];
    if (actingDeptIds.length > 0) {
      const actingByDept = await this.organization.itAdminsActingFor(actingDeptIds, usableAmong, tx);
      for (const deptId of actingDeptIds) {
        const acting = actingByDept.get(deptId);
        if (acting !== undefined && (acting.inCharge ?? acting.substitute) === employeeId) {
          winningDeptIds.push(deptId);
        }
      }
    }

    const requestIds: string[] = [];
    const requestLotIds: string[] = [];
    if (winningDeptIds.length > 0) {
      const [reqRows, lotTaskRows] = await Promise.all([
        db.accessRequest.findMany({
          where: { departmentId: { in: winningDeptIds }, state: { not: 'DRAFT' } },
          select: { id: true },
        }),
        // Distinct lot ids that have invoice tasks keeps REQUEST-lot lookup O(1) without touching LicenseLotApi.
        db.invoiceTask.findMany({
          where: { subjectKind: 'LICENSE_LOT' },
          select: { subjectId: true },
          distinct: ['subjectId'],
        }),
      ]);
      for (const row of reqRows) requestIds.push(row.id);
      const reqIdSet = new Set(requestIds);
      const candidateLotIds = lotTaskRows.map((r) => r.subjectId).filter((id) => !directLotIds.includes(id));
      if (candidateLotIds.length > 0 && reqIdSet.size > 0) {
        const lotMap = await this.lots.findLotsByIds(candidateLotIds, tx);
        for (const [lotId, lot] of lotMap) {
          if (lot.purpose === 'REQUEST' && lot.requestId !== null && reqIdSet.has(lot.requestId)) {
            requestLotIds.push(lotId);
          }
        }
      }
    }

    const subjects: InvoiceTaskSubjectRef[] = [];
    for (const id of subIds) subjects.push({ kind: 'SUBSCRIPTION', id });
    for (const id of requestIds) subjects.push({ kind: 'REQUEST', id });
    for (const id of directLotIds) subjects.push({ kind: 'LICENSE_LOT', id });
    for (const id of requestLotIds) subjects.push({ kind: 'LICENSE_LOT', id });
    return subjects;
  }
}
