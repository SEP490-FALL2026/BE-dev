import { Injectable } from '@nestjs/common';
import { type BusinessDate } from '../../../core/business-date';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { TimingStep, TimingStepKind } from '../access-request/access-request.policy';
import type { SlaStepKind } from './step-sla.policy';

/** A step a pass looks at before it takes the lock: enough to know whether it can be late. */
export interface StepCandidate {
  stepId: string;
  createdAt: Date;
  slaWorkingDays: number;
}

/** A step as found under its lock: what the reminder reads and writes about. */
export interface LockedStep {
  stepId: string;
  requestId: string;
  organizationId: string;
  departmentId: string;
  requesterEmployeeId: string;
  kind: SlaStepKind;
  state: 'PENDING' | 'WAITING';
  assigneeEmployeeId: string | null;
  createdAt: Date;
  slaWorkingDays: number;
}

/** A request in the queue of the head for submission, before and after the lock. */
export interface QueueCandidate {
  requestId: string;
  queuedAt: Date;
}

export interface LockedQueueRequest {
  requestId: string;
  organizationId: string;
  departmentId: string;
  queuedAt: Date;
}

/** A request waiting for or undergoing provisioning, before and after the lock (`TC-1007`). */
export interface GrantCandidate {
  requestId: string;
  state: string;
  submittedAt: Date;
  steps: readonly TimingStep[];
}

export interface LockedGrantRequest {
  requestId: string;
  organizationId: string;
  departmentId: string;
  type: string;
  state: string;
  submittedAt: Date;
  beneficiaryCount: number;
  steps: readonly TimingStep[];
}

/** Where a page of candidates stops: the next page starts after this step or request. */
export interface CandidateCursor {
  at: Date;
  id: string;
}

interface StepCandidateRow {
  id: string;
  created_at: Date;
  sla_working_days: number;
}

interface LockedStepRow {
  id: string;
  request_id: string;
  organization_id: string;
  department_id: string;
  requester_employee_id: string;
  kind: SlaStepKind;
  state: 'PENDING' | 'WAITING';
  assignee_employee_id: string | null;
  created_at: Date;
  sla_working_days: number;
}

/**
 * What the reminders look at, and nothing they write: the open steps and the requests in the queue of the head, oldest first, and
 * the lock on the one a pass is about to remind about. The lock is `FOR UPDATE SKIP LOCKED` on that one row, so a worker that
 * meets one that is held (by another worker or by a person deciding the step) leaves it for the next pass, and a pass never waits
 * on a decision. It takes no other lock, so it cannot make a cycle with the decision that locks the request and then the step.
 */
@Injectable()
export class SlaSubjectRepo {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The open steps that may be late and have no reminder for `today`, oldest first, after the cursor. The bound on the creation is
   * safe, not exact: a deadline is never earlier than the day count of the step in calendar days (less one day of slack for a
   * change of the clocks), so the working-day arithmetic is left for the pass to do on the few rows that pass it.
   */
  async openStepCandidates(
    now: Date,
    today: BusinessDate,
    after: CandidateCursor | null,
    limit: number,
  ): Promise<StepCandidate[]> {
    const rows = await this.prisma.$queryRaw<StepCandidateRow[]>`
      SELECT s.id, s.created_at, s.sla_working_days
        FROM access_request_steps s
       WHERE s.state IN ('PENDING', 'WAITING')
         AND s.created_at <= ${now}::timestamptz - (s.sla_working_days * interval '1 day') + interval '1 day'
         AND (${after?.at ?? null}::timestamptz IS NULL OR (s.created_at, s.id) > (${after?.at ?? null}::timestamptz, ${after?.id ?? null}::uuid))
         AND NOT EXISTS (
           SELECT 1 FROM step_sla_reminders r
            WHERE r.subject_kind = 'STEP' AND r.subject_id = s.id AND r.business_date = ${today}::date)
       ORDER BY s.created_at, s.id
       LIMIT ${limit}`;

    return rows.map((row) => ({ stepId: row.id, createdAt: row.created_at, slaWorkingDays: row.sla_working_days }));
  }

  /** Takes the lock on a step that is still open; null when it was closed meanwhile or somebody else holds the lock. */
  async lockOpenStep(tx: DbTx, stepId: string): Promise<LockedStep | null> {
    const rows = await tx.$queryRaw<LockedStepRow[]>`
      SELECT s.id, s.request_id, r.organization_id, r.department_id, r.requester_employee_id, s.kind::text AS kind, s.state::text AS state,
             s.assignee_employee_id, s.created_at, s.sla_working_days
        FROM access_request_steps s
        JOIN access_requests r ON r.id = s.request_id
       WHERE s.id = ${stepId}::uuid AND s.state IN ('PENDING', 'WAITING')
         FOR UPDATE OF s SKIP LOCKED`;
    const row = rows[0];

    return row
      ? {
          stepId: row.id,
          requestId: row.request_id,
          organizationId: row.organization_id,
          departmentId: row.department_id,
          requesterEmployeeId: row.requester_employee_id,
          kind: row.kind,
          state: row.state,
          assigneeEmployeeId: row.assignee_employee_id,
          createdAt: row.created_at,
          slaWorkingDays: row.sla_working_days,
        }
      : null;
  }

  /** The requests in the queue of their head that have no reminder for `today`, oldest in the queue first, after the cursor. */
  async queueCandidates(today: BusinessDate, after: CandidateCursor | null, limit: number): Promise<QueueCandidate[]> {
    const rows = await this.prisma.$queryRaw<{ id: string; spend_queued_at: Date }[]>`
      SELECT r.id, r.spend_queued_at
        FROM access_requests r
       WHERE r.state = 'AWAITING_SPEND_SUBMISSION'
         AND r.spend_queued_at IS NOT NULL
         AND (r.policy #> '{chain}') @> to_jsonb('SPEND_APPROVAL'::text)
         AND (${after?.at ?? null}::timestamptz IS NULL OR (r.spend_queued_at, r.id) > (${after?.at ?? null}::timestamptz, ${after?.id ?? null}::uuid))
         AND NOT EXISTS (
           SELECT 1 FROM step_sla_reminders x
            WHERE x.subject_kind = 'SPEND_QUEUE' AND x.subject_id = r.id AND x.business_date = ${today}::date)
       ORDER BY r.spend_queued_at, r.id
       LIMIT ${limit}`;

    return rows.map((row) => ({ requestId: row.id, queuedAt: row.spend_queued_at }));
  }

  /** Takes the lock on a request still in the queue; null when it went on meanwhile or somebody else holds the lock. */
  async lockQueuedRequest(tx: DbTx, requestId: string): Promise<LockedQueueRequest | null> {
    const rows = await tx.$queryRaw<
      { id: string; organization_id: string; department_id: string; spend_queued_at: Date }[]
    >`
      SELECT r.id, r.organization_id, r.department_id, r.spend_queued_at
        FROM access_requests r
       WHERE r.id = ${requestId}::uuid AND r.state = 'AWAITING_SPEND_SUBMISSION' AND r.spend_queued_at IS NOT NULL
         FOR UPDATE SKIP LOCKED`;
    const row = rows[0];

    return row
      ? {
          requestId: row.id,
          organizationId: row.organization_id,
          departmentId: row.department_id,
          queuedAt: row.spend_queued_at,
        }
      : null;
  }

  /**
   * Approved non-renewal requests still waiting for or undergoing provisioning that have no `GRANT` reminder for `today`,
   * oldest submitted first after the cursor (`TC-1007`).
   */
  async grantCandidates(today: BusinessDate, after: CandidateCursor | null, limit: number): Promise<GrantCandidate[]> {
    const rows = await this.prisma.$queryRaw<{ id: string; state: string; submitted_at: Date }[]>`
      SELECT r.id, r.state::text AS state, r.submitted_at
        FROM access_requests r
       WHERE r.state IN ('AWAITING_EXECUTION', 'EXECUTING')
         AND r.type <> 'RENEWAL'
         AND (
           r.type <> 'GROUP_GRANT'
           OR EXISTS (
             SELECT 1 FROM access_request_lines l
              WHERE l.request_id = r.id AND l.state IN ('APPROVED', 'EXECUTING')
           )
         )
         AND (${after?.at ?? null}::timestamptz IS NULL OR (r.submitted_at, r.id) > (${after?.at ?? null}::timestamptz, ${after?.id ?? null}::uuid))
         AND NOT EXISTS (
           SELECT 1 FROM step_sla_reminders x
            WHERE x.subject_kind = 'GRANT' AND x.subject_id = r.id AND x.business_date = ${today}::date)
       ORDER BY r.submitted_at, r.id
       LIMIT ${limit}`;
    if (rows.length === 0) return [];
    const stepsByRequest = await this.timingStepsOf(
      this.prisma,
      rows.map((row) => row.id),
    );

    return rows.map((row) => ({
      requestId: row.id,
      state: row.state,
      submittedAt: row.submitted_at,
      steps: stepsByRequest.get(row.id) ?? [],
    }));
  }

  /** Takes the lock on a request still waiting for or undergoing provisioning; null when closed or held by another worker. */
  async lockGrantRequest(tx: DbTx, requestId: string): Promise<LockedGrantRequest | null> {
    const rows = await tx.$queryRaw<
      {
        id: string;
        organization_id: string;
        department_id: string;
        type: string;
        state: string;
        submitted_at: Date;
        beneficiary_count: number;
      }[]
    >`
      SELECT r.id, r.organization_id, r.department_id, r.type::text AS type, r.state::text AS state, r.submitted_at,
             CASE
               WHEN r.type = 'GROUP_GRANT' THEN
                 (SELECT COUNT(*)::int FROM access_request_lines l
                   WHERE l.request_id = r.id AND l.state IN ('APPROVED', 'EXECUTING'))
               ELSE
                 GREATEST(1, (SELECT COUNT(*)::int FROM access_request_beneficiaries b WHERE b.request_id = r.id))
             END AS beneficiary_count
        FROM access_requests r
       WHERE r.id = ${requestId}::uuid
         AND r.state IN ('AWAITING_EXECUTION', 'EXECUTING')
         AND r.type <> 'RENEWAL'
         AND (
           r.type <> 'GROUP_GRANT'
           OR EXISTS (
             SELECT 1 FROM access_request_lines l
              WHERE l.request_id = r.id AND l.state IN ('APPROVED', 'EXECUTING')
           )
         )
         FOR UPDATE SKIP LOCKED`;
    const row = rows[0];
    if (!row) return null;
    const stepsByRequest = await this.timingStepsOf(tx, [row.id]);

    return {
      requestId: row.id,
      organizationId: row.organization_id,
      departmentId: row.department_id,
      type: row.type,
      state: row.state,
      submittedAt: row.submitted_at,
      beneficiaryCount: row.beneficiary_count,
      steps: stepsByRequest.get(row.id) ?? [],
    };
  }

  private async timingStepsOf(
    client: Pick<PrismaService, '$queryRaw'>,
    requestIds: readonly string[],
  ): Promise<Map<string, TimingStep[]>> {
    const rows = await client.$queryRaw<
      { request_id: string; kind: TimingStepKind; state: string; created_at: Date; decided_at: Date | null }[]
    >`
      SELECT request_id, kind::text AS kind, state::text AS state, created_at, decided_at
        FROM access_request_steps
       WHERE request_id = ANY(${requestIds}::uuid[])
       ORDER BY created_at, id`;
    const grouped = new Map<string, TimingStep[]>();
    for (const row of rows) {
      const list = grouped.get(row.request_id) ?? [];
      list.push({ kind: row.kind, state: row.state, createdAt: row.created_at, decidedAt: row.decided_at });
      grouped.set(row.request_id, list);
    }

    return grouped;
  }
}
