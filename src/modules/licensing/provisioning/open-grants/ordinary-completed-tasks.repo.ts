import { Injectable } from '@nestjs/common';
import { fromDateColumn, toDateColumn, type BusinessDate } from '../../../../core/business-date';
import { instantAtWallClock } from '../../../../core/working-days';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import { CatalogApi } from '../../../catalog/public/catalog.api';
import { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import type { GrantOutcomeFacts, ProvisioningKind, RevocationTaskFacts } from '../../public/licensing.types';
import { keptK1ChecklistFacts } from '../k1-checklist/provisioning-k1-checklist.service';
import { toRecord, WITH_ASSIGNMENT } from '../provisioning-task.types';
import { RecordedRevocationCompletionService } from '../revocation-completion/recorded-revocation-completion.service';

type CompletedRow = Awaited<ReturnType<OrdinaryCompletedTasksRepo['rowsFrom']>>[number];
type CompletedGrant = { requestId: string; employeeId: string; facts: GrantOutcomeFacts };

function grantOf(row: CompletedRow, provisioningType: ProvisioningKind): CompletedGrant | null {
  const seat = row.assignment;
  if (row.kind !== 'GRANT' || !row.requestId || !seat.grantedOn) return null;
  return {
    requestId: row.requestId,
    employeeId: seat.employeeId,
    facts: {
      taskId: row.id,
      assignmentId: row.assignmentId,
      fromPool: row.purchaseKind === null,
      provisioningType,
      grantedOn: fromDateColumn(seat.grantedOn),
      effectiveFrom: fromDateColumn(seat.validFrom),
      expectedEndDate: seat.expectedEndDate ? fromDateColumn(seat.expectedEndDate) : null,
    },
  };
}

@Injectable()
export class OrdinaryCompletedTasksRepo {
  constructor(
    private readonly organization: OrganizationReadApi,
    private readonly catalog: CatalogApi,
    private readonly completions: RecordedRevocationCompletionService,
  ) {}

  async from(tx: DbTx, organizationId: string, fromDate: BusinessDate) {
    const organization = await this.organization.getOrganization(tx);
    const grants: CompletedGrant[] = [];
    const revocations: RevocationTaskFacts[] = [];
    if (organization === null || organization.id !== organizationId) return { grants, revocations };
    const start = instantAtWallClock({ date: fromDate, msOfDay: 0 }, organization.timeZone);
    const rows = await this.rowsFrom(tx, organizationId, fromDate, start);
    const plans = await this.catalog.getPlanRevocationInfo(
      [...new Set(rows.map(({ assignment }) => assignment.planId))],
      tx,
    );
    const kinds = new Map(plans.map((plan) => [plan.planId, plan.provisioningType]));
    const recordedEnds = await this.completions.endedDaysOf(
      tx,
      rows.filter((row) => row.kind === 'REVOKE').map((row) => row.id),
    );
    for (const row of rows) {
      const kind = kinds.get(row.assignment.planId);
      if (kind !== 'K1' && kind !== 'K2') continue;
      const grant = grantOf(row, kind);
      if (grant) grants.push(grant);
      if (row.kind !== 'REVOKE') continue;
      const endedOn =
        recordedEnds.get(row.id) ?? (row.assignment.validUntil ? fromDateColumn(row.assignment.validUntil) : null);
      if (endedOn !== null) revocations.push(await this.revocationOf(tx, row, endedOn, kind));
    }
    return { revocations, grants };
  }

  private rowsFrom(tx: DbTx, organizationId: string, fromDate: BusinessDate, start: Date) {
    return tx.provisioningTask.findMany({
      where: {
        organizationId,
        status: 'COMPLETED',
        OR: [
          {
            kind: 'GRANT',
            requestId: { not: null },
            assignment: { grantedOn: { gte: toDateColumn(fromDate) }, inPlaceSwitchAsNew: null },
          },
          {
            kind: 'REVOKE',
            completedAt: { gte: start },
            assignment: { inPlaceSwitchesAsSource: { none: {} } },
          },
        ],
      },
      include: {
        assignment: {
          select: {
            ...WITH_ASSIGNMENT.assignment.select,
            grantedOn: true,
            validFrom: true,
            expectedEndDate: true,
            personalCommitmentMonths: true,
            billingAnchorOn: true,
          },
        },
      },
      orderBy: [{ completedAt: 'asc' }, { id: 'asc' }],
    });
  }

  private revocationOf(tx: DbTx, row: CompletedRow, endedOn: BusinessDate, provisioningType: ProvisioningKind) {
    const seat = row.assignment;
    const task = toRecord(row);
    return this.completions.factsOf(tx, task, {
      provisioningType,
      endedOn,
      paidThroughOn: task.paidThroughOn,
      k1Checklist: keptK1ChecklistFacts(row.k1Checklist),
      personalCommitmentMonths:
        seat.personalCommitmentMonths === 12 || seat.personalCommitmentMonths === 1
          ? seat.personalCommitmentMonths
          : null,
      billingAnchorOn: seat.billingAnchorOn ? fromDateColumn(seat.billingAnchorOn) : null,
    });
  }
}
