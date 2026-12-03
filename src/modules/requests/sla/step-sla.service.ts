import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { type BusinessDate } from '../../../core/business-date';
import { isWorkingDay, wallClockAt, workingDaysBetween } from '../../../core/working-days';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { describeForOperator, traceForOperator } from '../../../infrastructure/observability/operator-error';
import { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import {
  grantDueAt,
  grantDueOn,
  grantStanding,
  grantStartOf,
  isGrantSubject,
} from '../access-request/access-request.policy';
import { ReminderWriter } from './reminder-writer.service';
import { SlaRecipientFactsService } from './sla-recipient-facts.service';
import { SlaSubjectRepo, type CandidateCursor } from './sla-subject.repo';
import {
  grantRecipientsOf,
  isReminderDue,
  queueRecipientsOf,
  recipientsOf,
  standingOf,
  type SlaCalendar,
  type SlaStanding,
} from './step-sla.policy';

/** What one pass looked at and what it wrote; a subject that failed is tried again by the next pass. */
export interface SlaSweepResult {
  /** False when the day is not a working day: nothing was looked at. */
  workingDay: boolean;
  stepsReminded: number;
  queueReminded: number;
  grantsReminded: number;
  failed: number;
}

/** How many candidates a page of a pass reads. */
const PAGE = 200;
const QUEUE_PARAMETER = 'SPEND_SUBMISSION_WAIT_WORKING_DAYS';
const GRANT_PARAMETER = 'GRANT_SLA_WORKING_DAYS';

/**
 * The reminders of the steps and of the queue of the head, one pass (`US-05-09`, `US-05-06` AC-10, `FR-3.8`, `FR-3.21`). On a
 * working day of the organization it takes the open steps that may be late, oldest first, and for each that is past its deadline
 * and has no reminder today writes one: the record, the people told, a notice in each inbox and the audit event, in one
 * transaction under the lock of the step. It never changes a step, a request or a decision: the holder stays, the step stays
 * open, nobody approves in anybody's place. Two workers at once make one reminder, because a row that is locked is left to the
 * worker that holds it and the database refuses a second reminder for the same day.
 */
@Injectable()
export class StepSlaService {
  private readonly logger = new Logger(StepSlaService.name);

  constructor(
    private readonly runner: TransactionRunner,
    private readonly subjects: SlaSubjectRepo,
    private readonly facts: SlaRecipientFactsService,
    private readonly writer: ReminderWriter,
    private readonly organizationReads: OrganizationReadApi,
    private readonly parameters: OperatingParametersApi,
  ) {}

  async sweep(now: Date = new Date(), options?: { includeGrants?: boolean }): Promise<SlaSweepResult> {
    const result: SlaSweepResult = {
      workingDay: false,
      stepsReminded: 0,
      queueReminded: 0,
      grantsReminded: 0,
      failed: 0,
    };
    const organization = await this.organizationReads.getOrganization();
    if (!organization) return result;
    const today = await this.organizationReads.businessToday(now);
    if (!isWorkingDay(today, await this.parameters.getNonWorkingDates(today, today))) return result;
    result.workingDay = true;

    const correlationId = randomUUID();
    const context = { now, today, timeZone: organization.timeZone, correlationId };
    const steps = await this.sweepSteps(context);
    const queue = await this.sweepQueue(context);
    const grants = options?.includeGrants === false ? { reminded: 0, failed: 0 } : await this.sweepGrants(context);

    return {
      workingDay: true,
      stepsReminded: steps.reminded,
      queueReminded: queue.reminded,
      grantsReminded: grants.reminded,
      failed: steps.failed + queue.failed + grants.failed,
    };
  }

  private async sweepSteps(context: PassContext): Promise<{ reminded: number; failed: number }> {
    let reminded = 0;
    let failed = 0;
    let calendar: SlaCalendar | null = null;
    let after: CandidateCursor | null = null;
    for (;;) {
      const page = await this.subjects.openStepCandidates(context.now, context.today, after, PAGE);
      if (page.length === 0) return { reminded, failed };
      calendar ??= await this.calendarFrom(page[0].createdAt, context);
      for (const candidate of page) {
        const standing = standingOf(candidate, context.now, calendar);
        if (!isReminderDue(standing, context.today, calendar.nonWorkingDates, false)) continue;
        try {
          if (await this.remindStep(candidate.stepId, calendar, context)) reminded += 1;
        } catch (error) {
          failed += 1;
          this.logger.error(
            `The reminder of a step failed (step ${candidate.stepId}): ${describeForOperator(error)}`,
            traceForOperator(error),
          );
        }
      }
      const last = page[page.length - 1];
      after = { at: last.createdAt, id: last.stepId };
    }
  }

  /** One step, one transaction: lock it, look again, and write the reminder when it is still late and not yet reminded today. */
  private async remindStep(stepId: string, calendar: SlaCalendar, context: PassContext): Promise<boolean> {
    return this.runner.run(async (tx) => {
      const step = await this.subjects.lockOpenStep(tx, stepId);
      if (!step) return false;
      const standing = standingOf(step, context.now, calendar);
      if (!isReminderDue(standing, context.today, calendar.nonWorkingDates, false)) return false;

      const people = await this.facts.forStep(tx, {
        holderEmployeeId: step.assigneeEmployeeId,
        today: context.today,
        stepKind: step.kind,
        requesterEmployeeId: step.requesterEmployeeId,
      });

      return this.writer.write(tx, {
        organizationId: step.organizationId,
        requestId: step.requestId,
        subjectKind: 'STEP',
        subjectId: step.stepId,
        stepKind: step.kind,
        today: context.today,
        holderEmployeeId: step.assigneeEmployeeId,
        standing,
        recipients: recipientsOf(people),
        correlationId: context.correlationId,
      });
    });
  }

  private async sweepQueue(context: PassContext): Promise<{ reminded: number; failed: number }> {
    let reminded = 0;
    let failed = 0;
    let calendar: SlaCalendar | null = null;
    let after: CandidateCursor | null = null;
    for (;;) {
      const page = await this.subjects.queueCandidates(context.today, after, PAGE);
      if (page.length === 0) return { reminded, failed };
      calendar ??= await this.calendarFrom(page[0].queuedAt, context);
      // The days a request may wait are the ones in force when it entered the queue, so a change applies only to later requests.
      const waits = await this.parameters.getValuesAt(
        QUEUE_PARAMETER,
        page.map((candidate) => candidate.queuedAt),
      );
      for (const [index, candidate] of page.entries()) {
        const standing = standingOf(
          { createdAt: candidate.queuedAt, slaWorkingDays: waits[index] as number },
          context.now,
          calendar,
        );
        if (!isReminderDue(standing, context.today, calendar.nonWorkingDates, false)) continue;
        try {
          if (await this.remindQueued(candidate.requestId, calendar, context)) reminded += 1;
        } catch (error) {
          failed += 1;
          this.logger.error(
            `The reminder of a request in the queue failed (request ${candidate.requestId}): ${describeForOperator(error)}`,
            traceForOperator(error),
          );
        }
      }
      const last = page[page.length - 1];
      after = { at: last.queuedAt, id: last.requestId };
    }
  }

  private async remindQueued(requestId: string, calendar: SlaCalendar, context: PassContext): Promise<boolean> {
    return this.runner.run(async (tx) => {
      const request = await this.subjects.lockQueuedRequest(tx, requestId);
      if (!request) return false;
      const wait = (await this.parameters.getValuesAt(QUEUE_PARAMETER, [request.queuedAt], tx))[0] as number;
      const standing: SlaStanding = standingOf(
        { createdAt: request.queuedAt, slaWorkingDays: wait },
        context.now,
        calendar,
      );
      if (!isReminderDue(standing, context.today, calendar.nonWorkingDates, false)) return false;

      const people = await this.facts.forQueue(tx, { departmentId: request.departmentId, today: context.today });

      return this.writer.write(tx, {
        organizationId: request.organizationId,
        requestId: request.requestId,
        subjectKind: 'SPEND_QUEUE',
        subjectId: request.requestId,
        stepKind: null,
        today: context.today,
        holderEmployeeId: people.headEmployeeId,
        standing,
        recipients: queueRecipientsOf(people),
        correlationId: context.correlationId,
      });
    });
  }

  private async sweepGrants(context: PassContext): Promise<{ reminded: number; failed: number }> {
    let reminded = 0;
    let failed = 0;
    let calendar: SlaCalendar | null = null;
    let after: CandidateCursor | null = null;
    for (;;) {
      const page = await this.subjects.grantCandidates(context.today, after, PAGE);
      if (page.length === 0) return { reminded, failed };
      calendar ??= await this.calendarFrom(page[0].submittedAt, context);
      const starts = page.map((candidate) =>
        grantStartOf({
          requestState: candidate.state,
          submittedAt: candidate.submittedAt,
          steps: candidate.steps,
        }),
      );
      const slaDays = await this.parameters.getValuesAt(GRANT_PARAMETER, starts);
      for (const [index, candidate] of page.entries()) {
        const startDay = wallClockAt(starts[index], context.timeZone).date;
        const dueOn = grantDueOn(startDay, slaDays[index] as number, calendar.nonWorkingDates);
        const standing = grantStanding(dueOn, context.today, calendar.nonWorkingDates);
        if (!standing.late) continue;
        try {
          if (await this.remindGrant(candidate.requestId, calendar, context)) reminded += 1;
        } catch (error) {
          failed += 1;
          this.logger.error(
            `The reminder of an overdue grant failed (request ${candidate.requestId}): ${describeForOperator(error)}`,
            traceForOperator(error),
          );
        }
      }
      const last = page[page.length - 1];
      after = { at: last.submittedAt, id: last.requestId };
    }
  }

  private async remindGrant(requestId: string, calendar: SlaCalendar, context: PassContext): Promise<boolean> {
    return this.runner.run(async (tx) => {
      const request = await this.subjects.lockGrantRequest(tx, requestId);
      if (!request || !isGrantSubject(request.state, request.type)) return false;
      const startAt = grantStartOf({
        requestState: request.state,
        submittedAt: request.submittedAt,
        steps: request.steps,
      });
      const slaDays = (await this.parameters.getValuesAt(GRANT_PARAMETER, [startAt], tx))[0] as number;
      const startDay = wallClockAt(startAt, context.timeZone).date;
      const dueOn = grantDueOn(startDay, slaDays, calendar.nonWorkingDates);
      const standing = grantStanding(dueOn, context.today, calendar.nonWorkingDates);
      if (!standing.late || !isWorkingDay(context.today, calendar.nonWorkingDates)) return false;

      const people = await this.facts.forGrant(tx, { departmentId: request.departmentId });

      return this.writer.write(tx, {
        organizationId: request.organizationId,
        requestId: request.requestId,
        subjectKind: 'GRANT',
        subjectId: request.requestId,
        stepKind: null,
        today: context.today,
        holderEmployeeId: null,
        standing: {
          dueAt: grantDueAt(dueOn, context.timeZone),
          ageWorkingDays: workingDaysBetween(startDay, context.today, calendar.nonWorkingDates),
          overdueWorkingDays: standing.overdueWorkingDays,
          overdue: true,
        },
        recipients: grantRecipientsOf(people),
        correlationId: context.correlationId,
        grant: {
          dueOn,
          departmentId: request.departmentId,
          beneficiaryCount: request.beneficiaryCount,
        },
      });
    });
  }

  /** The calendar from the day the oldest subject began to today: every day that can change its age or its deadline. */
  private async calendarFrom(oldest: Date, context: PassContext): Promise<SlaCalendar> {
    const from = wallClockAt(oldest, context.timeZone).date;

    return {
      nonWorkingDates: await this.parameters.getNonWorkingDates(
        from < context.today ? from : context.today,
        context.today,
      ),
      timeZone: context.timeZone,
    };
  }
}

interface PassContext {
  now: Date;
  today: BusinessDate;
  timeZone: string;
  correlationId: string;
}
