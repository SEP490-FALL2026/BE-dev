import { OneStepConversionService } from './reassignment/one-step-conversion.service';
import { RequestsRoutingFacadeModule } from './requests-routing-facade.module';
import { RequestsLateGrantReadFacadeModule } from './requests-late-grant-read-facade.module';
import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { AuditModule } from '../audit/audit.module';
import { BudgetsReadFacadeModule } from '../budgets/budgets-read-facade.module';
import { IdentityAccessFacadeModule } from '../identity-access/identity-access-facade.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { OperatingParametersModule } from '../operating-parameters/operating-parameters.module';
import { OrganizationModule } from '../organization/organization.module';
import { RequestDraftDepartureService } from './draft/request-draft-departure.service';
import { RequestDraftRepo } from './request-draft/request-draft.repo';
import { ControlledWaitAlertService } from './reassignment/controlled-wait-alert.service';
import { ControlledWaitQueryService } from './reassignment/controlled-wait-query.service';
import { ControlledWaitRepo } from './reassignment/controlled-wait.repo';
import { DepartmentWithoutHeadNotice } from './reassignment/department-without-head-notice.service';
import { RequestsApprovalRoleListener } from './reassignment/approval-role.listener';
import { RequestsOrganizationChangeListener } from './reassignment/organization-change.listener';
import { RequestsSpendingApproverGrantCheck } from './reassignment/spending-approver-grant.listener';
import { SpendingApproverWorkRepo } from './reassignment/spending-approver-work.repo';
import { StepReassignmentRepo } from './step-routing/step-reassignment.repo';
import { StepReassignmentService } from './reassignment/step-reassignment.service';
import { RequestStatusFactsService } from './status/request-status-facts.service';
import { RequestStatusProjection } from './status/request-status-projector.service';
import { RequestStatusRecipientsService } from './status/request-status-recipients.service';
import { RequestStatusRepo } from './status/request-status.repo';
import { StatusCursorRepo } from './status/status-cursor.repo';
import { RequestStatusProjectorApi } from './public/request-status-projector.api';
import { StepRedeterminationSweepApi } from './public/step-redetermination-sweep.api';
import { StepSlaSweepApi } from './public/step-sla-sweep.api';
import { BacklogAlertService } from './sla/backlog-alert.service';
import { CongestionRepo } from './sla/congestion.repo';
import { ReminderWriter } from './sla/reminder-writer.service';
import { SlaQueueAgeService } from './sla/sla-queue-age.service';
import { SlaRecipientFactsService } from './sla/sla-recipient-facts.service';
import { SlaReminderRepo } from './sla/sla-reminder.repo';
import { SlaSubjectRepo } from './sla/sla-subject.repo';
import { StepSlaService } from './sla/step-sla.service';
import { NextYearKeptListener } from './year-start-commitments/next-year-kept.listener';
import { YearStartCommitmentsRepo } from './year-start-commitments/year-start-commitments.repo';
import { YearStartKeptSeatsService } from './year-start-commitments/year-start-kept-seats.service';

/**
 * The part of the requests context the worker runs and the API shares with it (the reassignment of steps, `FR-3.16`,
 * `US-05-11`, `US-05-12`): no controller, no catalog, no files. Its listeners add themselves to the change listeners of the
 * organization and of the approval roles, so that in every graph that loads it a change moves the steps held by the people it concerns in the
 * transaction of the change. `StepRedeterminationSweepApi` is what the worker's loop calls; the rest is shared with
 * `RequestsModule` inside the context: who a step is given to, the facts the routing table reads, and the queue of the steps
 * that wait. `RequestStatusProjectorApi` is what the worker's loop calls to tell the people concerned how their requests are
 * going (`US-05-15`): the audit events of the requests become notices of the inbox, read from the audit trail in order.
 * `StepSlaSweepApi` is what the loop calls to remind the holders of the steps that are late and to tell the Super Admin of a
 * backlog (`US-05-09`, `US-05-10`); `SlaQueueAgeService` and `CongestionRepo` are read again by the API of the same context for the
 * age of the queue of the head and the board of the Super Admin, so each is declared once, here, for both graphs.
 */
@Module({
  imports: [
    RequestsLateGrantReadFacadeModule,
    RequestsRoutingFacadeModule,
    BudgetsReadFacadeModule,
    DatabaseModule,
    AuditModule,
    OrganizationModule,
    IdentityAccessFacadeModule,
    NotificationsModule,
    OperatingParametersModule,
  ],
  providers: [
    OneStepConversionService,
    // The drafts of a person who leaves go with them, in the transaction of the change that says they left; the draft
    // operations of the API read and write them through the same repo, so it is declared once, here, for both graphs.
    RequestDraftRepo,
    RequestDraftDepartureService,
    StepReassignmentRepo,
    ControlledWaitRepo,
    ControlledWaitAlertService,
    ControlledWaitQueryService,
    StepReassignmentService,
    DepartmentWithoutHeadNotice,
    RequestsOrganizationChangeListener,
    RequestsApprovalRoleListener,
    // What an approval kept of the year after, told to the budgets in every graph that reads the running cost of that year (QĐ-104a).
    YearStartCommitmentsRepo,
    YearStartKeptSeatsService,
    NextYearKeptListener,
    SpendingApproverWorkRepo,
    RequestsSpendingApproverGrantCheck,
    StepRedeterminationSweepApi,
    RequestStatusRepo,
    StatusCursorRepo,
    RequestStatusRecipientsService,
    RequestStatusFactsService,
    RequestStatusProjection,
    RequestStatusProjectorApi,
    SlaSubjectRepo,
    SlaReminderRepo,
    SlaRecipientFactsService,
    ReminderWriter,
    StepSlaService,
    CongestionRepo,
    BacklogAlertService,
    SlaQueueAgeService,
    StepSlaSweepApi,
  ],
  exports: [
    RequestsRoutingFacadeModule,
    StepRedeterminationSweepApi,
    RequestStatusProjectorApi,
    StepSlaSweepApi,
    SlaQueueAgeService,
    CongestionRepo,
    ControlledWaitQueryService,
    RequestDraftRepo,
    YearStartCommitmentsRepo,
  ],
})
export class RequestsWorkFacadeModule {}
