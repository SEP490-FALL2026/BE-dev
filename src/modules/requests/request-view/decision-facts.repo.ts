import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { ENDED_STATES, HELD_ROUTING_ROWS } from '../access-request/access-request.types';
import { OPEN_LINE_STATES } from '../access-request/group-request.types';

export interface DecisionStepCursor {
  createdAt: string;
  stepId: string;
}

const stepSelect = {
  id: true,
  requestId: true,
  kind: true,
  assigneeEmployeeId: true,
  createdAt: true,
  assignedAt: true,
  request: { select: { organizationId: true, ticketId: true, type: true } },
} satisfies Prisma.AccessRequestStepSelect;

const factsSelect = {
  ...stepSelect,
  reserveConfirmation: { select: { reason: true, confirmedAt: true } },
  request: {
    select: {
      ...stepSelect.request.select,
      departmentId: true,
      costCenterId: true,
      routingMode: true,
      planId: true,
      businessReason: true,
      termMonths: true,
      amountMinor: true,
      budgetYear: true,
      amountCurrency: true,
      beneficiaries: { select: { employeeId: true } },
      lines: { orderBy: { employeeId: 'asc' }, select: { employeeId: true, state: true } },
      assessment: { select: { equivalentPlanId: true } },
      replies: { orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 1, select: { note: true } },
      budgetChecks: {
        orderBy: { number: 'desc' },
        take: 1,
        select: {
          outcome: true,
          ranAt: true,
          yearResults: { orderBy: { year: 'asc' }, select: { year: true, costMinor: true } },
        },
      },
    },
  },
} satisfies Prisma.AccessRequestStepSelect;

export type DecisionFactsRow = Prisma.AccessRequestStepGetPayload<{ select: typeof factsSelect }>;

const active: Prisma.AccessRequestStepWhereInput = {
  state: 'PENDING',
  OR: [
    { kind: 'NEED', routingRow: { in: [...HELD_ROUTING_ROWS] }, request: { state: 'PENDING' } },
    { kind: 'SPEND_APPROVAL', request: { state: 'AWAITING_SPEND_DECISION' } },
  ],
};

function heldBy(employeeId: string): Prisma.AccessRequestStepWhereInput {
  return {
    ...active,
    assigneeEmployeeId: employeeId,
    AND: [
      {
        OR: [
          { kind: 'SPEND_APPROVAL' },
          {
            kind: 'NEED',
            request: { requesterEmployeeId: { not: employeeId } },
            OR: [
              { request: { type: { not: 'GROUP_GRANT' }, beneficiaries: { none: { employeeId } } } },
              { request: { type: 'GROUP_GRANT', lines: { none: { employeeId } } } },
            ],
          },
        ],
      },
    ],
  };
}

@Injectable()
export class DecisionFactsRepo {
  constructor(private readonly prisma: PrismaService) {}

  async requestExists(id: string): Promise<boolean> {
    return Boolean(
      await this.prisma.accessRequest.findFirst({ where: { id, state: { not: 'DRAFT' } }, select: { id: true } }),
    );
  }

  async ticketRequestIds(id: string): Promise<string[] | null> {
    const ticket = await this.prisma.requestTicket.findUnique({
      where: { id },
      select: { items: { orderBy: [{ ticketPosition: 'asc' }, { id: 'asc' }], select: { id: true } } },
    });
    return ticket?.items.map((item) => item.id) ?? null;
  }

  held(employeeId: string, requestIds: readonly string[], tx?: DbTx) {
    return (tx ?? this.prisma).accessRequestStep.findMany({
      where: { ...heldBy(employeeId), requestId: { in: [...requestIds] } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: factsSelect,
    });
  }

  async page(employeeId: string, skip: number, take: number) {
    const where = heldBy(employeeId);
    const [items, total] = await this.prisma.$transaction(
      [
        this.prisma.accessRequestStep.findMany({
          where,
          skip,
          take,
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          select: stepSelect,
        }),
        this.prisma.accessRequestStep.count({ where }),
      ],
      { isolationLevel: 'RepeatableRead' },
    );
    return { items, total };
  }

  openStep(id: string) {
    return this.prisma.accessRequestStep.findFirst({
      where: { ...active, id, assigneeEmployeeId: { not: null } },
      select: stepSelect,
    });
  }

  scan(cursor: DecisionStepCursor | null, limit: number) {
    const createdAt = cursor ? new Date(cursor.createdAt) : null;
    return this.prisma.accessRequestStep.findMany({
      where: {
        ...active,
        assigneeEmployeeId: { not: null },
        ...(cursor && createdAt
          ? { AND: [{ OR: [{ createdAt: { lt: createdAt } }, { createdAt, id: { lt: cursor.stepId } }] }] }
          : {}),
      },
      take: limit,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: stepSelect,
    });
  }

  peers(employeeIds: readonly string[], planIds: readonly string[], tx?: DbTx) {
    if (employeeIds.length === 0 || planIds.length === 0) return [];
    const employeeId = { in: [...employeeIds] };
    const line = { employeeId, state: { in: [...OPEN_LINE_STATES] } };
    return (tx ?? this.prisma).accessRequest.findMany({
      where: {
        planId: { in: [...planIds] },
        state: { notIn: ['DRAFT', ...ENDED_STATES] },
        OR: [
          { type: { not: 'GROUP_GRANT' }, beneficiaries: { some: { employeeId } } },
          { type: 'GROUP_GRANT', lines: { some: line } },
        ],
      },
      select: {
        id: true,
        planId: true,
        type: true,
        beneficiaries: { where: { employeeId }, select: { employeeId: true } },
        lines: { where: line, select: { employeeId: true } },
      },
      orderBy: { id: 'asc' },
    });
  }
}
