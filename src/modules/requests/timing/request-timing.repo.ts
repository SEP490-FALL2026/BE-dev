import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { SummaryRequestSample } from './request-timing-summary.policy';
import type { TimingFacts } from './request-timing.policy';

/** What the time of a request is measured from, with who may see the request. */
export interface TimingSource {
  facts: TimingFacts;
  id: string;
  isGroup: boolean;
  departmentId: string;
  requesterEmployeeId: string;
  beneficiaryEmployeeIds: string[];
  needStepAssigneeEmployeeId: string | null;
  needStepAssigneeEmployeeIds: (string | null)[];
  spendStepOpened: boolean;
}

/** Reads the moments a request already keeps, in one query: the request, its steps and the batches that held it. Reads only. */
@Injectable()
export class RequestTimingRepo {
  constructor(private readonly prisma: PrismaService) {}

  async sourceOf(requestId: string): Promise<TimingSource | null> {
    // A request being drafted is written by the release after this one and has no moments to read: 404 like a missing one.
    const row = await this.prisma.accessRequest.findUnique({
      where: { id: requestId, state: { not: 'DRAFT' } },
      select: {
        id: true,
        type: true,
        departmentId: true,
        state: true,
        submittedAt: true,
        grantCompletedAt: true,
        requesterEmployeeId: true,
        beneficiaries: { select: { employeeId: true } },
        steps: {
          orderBy: { sequence: 'asc' },
          select: { kind: true, state: true, createdAt: true, decidedAt: true, assigneeEmployeeId: true },
        },
        // A batch that stopped the request in the queue did not send it on.
        batchItems: { where: { outcome: { not: 'STOPPED' } }, select: { batch: { select: { submittedAt: true } } } },
      },
    });
    if (!row) return null;
    // The filter above leaves drafts out, and only a draft has no moment it was sent.
    if (row.submittedAt === null)
      throw new Error(`The request ${requestId} is read for its time but has not been sent.`);
    const sentAt = row.batchItems.map((item) => item.batch.submittedAt.getTime());

    return {
      id: row.id,
      isGroup: row.type === 'GROUP_GRANT',
      departmentId: row.departmentId,
      requesterEmployeeId: row.requesterEmployeeId,
      beneficiaryEmployeeIds: row.beneficiaries.map((beneficiary) => beneficiary.employeeId),
      needStepAssigneeEmployeeId: row.steps.find((step) => step.kind === 'NEED')?.assigneeEmployeeId ?? null,
      needStepAssigneeEmployeeIds: row.steps
        .filter((step) => step.kind === 'NEED')
        .map((step) => step.assigneeEmployeeId),
      spendStepOpened: row.steps.some((step) => step.kind === 'SPEND_APPROVAL'),
      facts: {
        requestState: row.state,
        submittedAt: row.submittedAt,
        grantCompletedAt: row.grantCompletedAt,
        steps: row.steps.map((step) => ({
          kind: step.kind,
          state: step.state,
          createdAt: step.createdAt,
          decidedAt: step.decidedAt,
        })),
        queueSentAt: sentAt.length === 0 ? null : new Date(Math.max(...sentAt)),
      },
    };
  }

  async factsInWindow(
    tx: DbTx,
    query: { readonly windowStart: Date; readonly windowEndExclusive: Date; readonly departmentId?: string },
  ): Promise<SummaryRequestSample[]> {
    const departmentFilter = query.departmentId ? { departmentId: query.departmentId } : {};
    const rows = await tx.accessRequest.findMany({
      where: {
        ...departmentFilter,
        OR: [
          {
            type: { in: ['GRANT', 'GROUP_GRANT'] },
            state: { not: 'DRAFT' },
            grantCompletedAt: { gte: query.windowStart, lt: query.windowEndExclusive },
          },
          {
            type: 'RENEWAL',
            state: 'COMPLETED',
            steps: { some: { decidedAt: { gte: query.windowStart, lt: query.windowEndExclusive } } },
          },
        ],
      },
      select: {
        id: true,
        type: true,
        state: true,
        submittedAt: true,
        grantCompletedAt: true,
        steps: {
          orderBy: { sequence: 'asc' },
          select: { id: true, kind: true, state: true, createdAt: true, decidedAt: true },
        },
        batchItems: { where: { outcome: { not: 'STOPPED' } }, select: { batch: { select: { submittedAt: true } } } },
      },
    });

    return rows.map((row) => {
      if (row.submittedAt === null) {
        throw new Error(`The request ${row.id} is read for its summary but has not been sent.`);
      }
      const sentAt = row.batchItems.map((item) => item.batch.submittedAt.getTime());
      return {
        id: row.id,
        type: row.type,
        needSteps: row.steps
          .filter((step) => step.kind === 'NEED')
          .map((step) => ({ id: step.id, createdAt: step.createdAt, decidedAt: step.decidedAt })),
        facts: {
          requestState: row.state,
          submittedAt: row.submittedAt,
          grantCompletedAt: row.grantCompletedAt,
          steps: row.steps.map((step) => ({
            kind: step.kind,
            state: step.state,
            createdAt: step.createdAt,
            decidedAt: step.decidedAt,
          })),
          queueSentAt: sentAt.length === 0 ? null : new Date(Math.max(...sentAt)),
        },
      };
    });
  }
}
