import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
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
      lines: {
        orderBy: { beneficiary: { position: 'asc' } },
        select: { employeeId: true, state: true, needStepId: true },
      },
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
    const rows = await this.prisma.$queryRaw<
      { id: string | null; requestId: string | null; employeeId: string | null; total: number }[]
    >(Prisma.sql`WITH eligible AS (
        SELECT s.id, s.request_id, s.created_at, l.employee_id, b.position
        FROM access_request_steps s
        JOIN access_requests r ON r.id = s.request_id
        LEFT JOIN access_request_lines l ON r.type = 'GROUP_GRANT' AND l.request_id = r.id
          AND ((s.kind = 'NEED' AND l.need_step_id = s.id AND l.state = 'AWAITING_NEED')
            OR (s.kind = 'SPEND_APPROVAL' AND l.state = 'NEED_CONFIRMED'))
        LEFT JOIN access_request_beneficiaries b ON b.request_id = l.request_id AND b.employee_id = l.employee_id
        WHERE s.assignee_employee_id = ${employeeId}::uuid AND s.state = 'PENDING'
          AND (r.type <> 'GROUP_GRANT' OR l.employee_id IS NOT NULL)
          AND (
            (s.kind = 'SPEND_APPROVAL' AND r.state = 'AWAITING_SPEND_DECISION')
            OR (
              s.kind = 'NEED' AND s.routing_row IN (${Prisma.join(HELD_ROUTING_ROWS)})
              AND r.state = 'PENDING' AND r.requester_employee_id <> ${employeeId}::uuid
              AND NOT EXISTS (SELECT 1 FROM access_request_beneficiaries own
                WHERE own.request_id = r.id AND own.employee_id = ${employeeId}::uuid)
            )
          )
      )
      SELECT page.id, page.request_id AS "requestId", page.employee_id AS "employeeId", totals.total
      FROM (SELECT count(*)::int AS total FROM eligible) totals
      LEFT JOIN LATERAL (
        SELECT * FROM eligible ORDER BY created_at, id, position OFFSET ${skip} LIMIT ${take}
      ) page ON true ORDER BY page.created_at, page.id, page.position`);
    return {
      items: rows.flatMap(({ id, requestId, employeeId: lineEmployeeId }) =>
        id && requestId ? [{ id, requestId, employeeId: lineEmployeeId }] : [],
      ),
      total: rows[0]?.total ?? 0,
    };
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
