import { Injectable } from '@nestjs/common';
import { addDays, type BusinessDate } from '../../../core/business-date';
import type { NonWorkingDates } from '../../../core/working-days';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { SeatTargetNotFoundError } from '../public/licensing.errors';
import {
  isSystemActor,
  type OpenedRevocation,
  type OpenRevocationInput,
  type RevocationSource,
  type SystemActor,
} from '../public/licensing.types';
import { assertRevocable, assertRevocationSource, isOpenAssignment } from './revocation.policy';
import { assertTiming, dueOnOfSource, hasStandardDeadline, type RevocationTiming } from './revocation-open.policy';
import { ProvisioningTaskFrame } from './provisioning-task-frame.service';
import { isPendingInPlace } from '../assignment/assignment.policy';
import { RevocationOpeningQuery } from './revocation-opening-query/provisioning-revocation-opening-query.service';
import { RevocationRecorder } from './revocation-recorder.service';
import { RevocationTaskFactory } from './revocation-open/provisioning-revocation-open.service';

const REVOCATION_CALENDAR_LOOKAHEAD_DAYS = 120;

/**
 * The one gate that opens the revocation of a seat (`US-07-05` AC-3, AC-11, AC-12): every source (a return, a departure, a
 * transfer review, an expiry, a reduced or cancelled subscription...) calls it in its own transaction, and nothing else makes a
 * revocation. A seat has one live task however many reasons ask for it (`QĐ-64a`): the first reason opens it and the others
 * are rows beside it. Asking again for the same source and reference changes nothing. The assignment stays whole until the task
 * is done, so the seat is not given back by being asked for. A source may ask that the work is not done before a day (`timing`,
 * `BR-MF5-04`) and that the holder is told (`notice`); the task carries what the reasons that stand ask. Locks in the order of whoever works the task: the task, the
 * subscription, the assignment.
 */
@Injectable()
export class RevocationService {
  private readonly calendars = new WeakMap<
    DbTx,
    {
      openedOn: BusinessDate;
      days: number;
      nonWorking: NonWorkingDates;
    }
  >();

  constructor(
    private readonly opening: RevocationOpeningQuery,
    private readonly catalog: CatalogApi,
    private readonly frame: ProvisioningTaskFrame,
    private readonly factory: RevocationTaskFactory,
    private readonly recorder: RevocationRecorder,
    private readonly parameters: OperatingParametersApi,
    private readonly organizationReads: OrganizationReadApi,
  ) {}

  selfExecutionMode(actor: AuthenticatedPrincipal, beneficiaryEmployeeId: string) {
    return this.frame.selfExecutionMode(actor, beneficiaryEmployeeId);
  }

  /**
   * Opens the revocation of a personal seat, or adds the reason to the one it has. Throws RevocationRefusedError,
   * AssignmentNotFoundError, AssignmentNotOpenError, and SeatTargetNotFoundError.
   */
  async open(
    tx: DbTx,
    actor: AuthenticatedPrincipal | SystemActor,
    input: OpenRevocationInput,
  ): Promise<OpenedRevocation> {
    const source = assertRevocationSource(input.source);
    const requestedTiming = assertTiming(input.timing);
    const now = input.now ?? new Date();
    const opening = await this.opening.lock(tx, source, input);
    if (opening.kind === 'existing') return opening.result;
    const { assignment, live } = opening;

    const [plan] = await this.catalog.getPlanRevocationInfo([assignment.planId], tx);
    if (!plan) throw new SeatTargetNotFoundError('PLAN');
    assertRevocable({
      kind: assignment.kind,
      open: isOpenAssignment(assignment) && !isPendingInPlace(assignment),
      provisioningType: plan.provisioningType,
    });
    const selfExecuted = await this.selfExecuted(actor, assignment.employeeId);
    const organizationId = await this.frame.requireOrganizationId(tx);
    const timing = await this.timingOf(tx, source, requestedTiming, now);

    const task =
      live ??
      (await this.factory.create(tx, actor, {
        organizationId,
        assignment,
        source,
        notBefore: timing.notBefore,
        now,
      }));
    const dueOn = await this.recorder.record(tx, actor, {
      organizationId,
      task,
      reused: live !== null,
      assignmentId: assignment.id,
      source,
      input,
      selfExecuted,
      timing,
      plan: { planId: plan.planId, applicationId: plan.applicationId },
      now,
    });

    return { taskId: task.id, created: live === null, reasonAdded: live !== null, status: task.status, dueOn };
  }

  private async timingOf(
    tx: DbTx,
    source: RevocationSource,
    timing: RevocationTiming,
    now: Date,
  ): Promise<RevocationTiming> {
    if (timing.dueOn !== null || !hasStandardDeadline(source)) return timing;

    let calendar = this.calendars.get(tx);
    if (!calendar) {
      const openedOn = await this.organizationReads.businessToday(now, tx);
      const days = Number(await this.parameters.getValue('REVOCATION_DUE_WORKING_DAYS', tx));
      const nonWorking = await this.parameters.getNonWorkingDates(
        openedOn,
        addDays(openedOn, REVOCATION_CALENDAR_LOOKAHEAD_DAYS),
      );
      calendar = { openedOn, days, nonWorking };
      this.calendars.set(tx, calendar);
    }

    const dueOn = dueOnOfSource(source, calendar.openedOn, calendar.days, calendar.nonWorking);
    const { notBefore } = timing;
    return { notBefore, dueOn: dueOn && notBefore && notBefore > dueOn ? notBefore : dueOn };
  }

  /** Marks self-execution when an acting IT Admin opens a revocation on their own seat. */
  private async selfExecuted(actor: AuthenticatedPrincipal | SystemActor, holderEmployeeId: string): Promise<boolean> {
    if (isSystemActor(actor) || !actor.roles.includes('IT_ADMIN')) return false;

    return (await this.frame.selfExecutionMode(actor, holderEmployeeId)) === 'ALLOW_SELF_EXECUTED';
  }
}
