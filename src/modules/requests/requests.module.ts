import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { AccountRateLimitModule } from '../../infrastructure/security/account-rate-limit.module';
import { AuditModule } from '../audit/audit.module';
import { BudgetsModule } from '../budgets/budgets.module';
import { PoliciesChecklistFacadeModule } from '../policies/policies-checklist-facade.module';
import { BudgetsReadFacadeModule } from '../budgets/budgets-read-facade.module';
import { CatalogModule } from '../catalog/catalog.module';
import { LicensingModule } from '../licensing/licensing.module';
import { DevicesModule } from '../devices/devices.module';
import { PolicyCrossCheckService } from './policy-cross-check/policy-cross-check.service';
import { FinanceModule } from '../finance/finance.module';
import { IdentityAccessConfirmationFacadeModule } from '../identity-access/identity-access-confirmation-facade.module';
import { IdentityAccessFacadeModule } from '../identity-access/identity-access-facade.module';
import { OperatingParametersModule } from '../operating-parameters/operating-parameters.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { OrganizationModule } from '../organization/organization.module';
import { RequestFactsService } from './access-request/request-facts.service';
import { PlanSwitchFactsService } from './plan-switch/plan-switch-facts.service';
import { PlanSwitchRevocationService } from './plan-switch/plan-switch-revocation.service';
import { PendingSpendListener } from './spend/pending-spend.listener';
import { RequestsRoutingFacadeModule } from './requests-routing-facade.module';
import { RequestsDashboardApi } from './public/requests-dashboard.api';
import { RequestResubmissionService } from './request-intake/request-resubmission.service';
import { RequestTicketRepo } from './request-ticket/request-ticket.repo';
import { RequestTicketPrecheckService } from './request-ticket-submission/request-ticket-precheck.service';
import { RequestTicketSubmissionService } from './request-ticket-submission/request-ticket-submission.service';
import { RequestTicketViewService } from './request-ticket-view/request-ticket-view.service';
import { RequestReplyRepo } from './request-reply/request-reply.repo';
import { AccessRequestGrantGate } from './grant/access-request-grant.listener';
import { GrantSettlementService } from './grant/grant-settlement.service';
import { SeatReleaseRepo } from './grant/seat-release.repo';
import { SeatReleaseService } from './grant/seat-release.service';
import { SeatRevocationHook } from './grant/seat-revocation.listener';
import { GrantQueueRepo } from './grant-queue/grant-queue.repo';
import { GrantQueueService } from './grant-queue/grant-queue.service';
import { AssessmentDecisionsRepo } from './assessment-queue/assessment-decisions.repo';
import { AssessmentDecisionsService } from './assessment-queue/assessment-decisions.service';
import { AssessmentQueueRepo } from './assessment-queue/assessment-queue.repo';
import { AssessmentQueueReachService } from './assessment-queue/assessment-queue-reach.service';
import { AssessmentQueueService } from './assessment-queue/assessment-queue.service';
import { RequestCommitmentReleaseGuard } from './spend/commitment-release.listener';
import { RequestCommitmentFacts } from './spend/commitment-request-facts.listener';
import { RequestDraftService } from './draft/request-draft.service';
import { RequestDraftSubmitService } from './draft/request-draft-submit.service';
import {
  InvoiceDiscrepancyReferralListeners,
  PurchaseInvoiceReconciliationSnapshotHook,
  RequestOutcomeListeners,
  TransferGraceHoldContributions,
} from './public/requests.extension-points';
import { RequestOutcomeService } from './outcome/request-outcome.service';
import { AssessmentRepo } from './assessment/assessment.repo';
import { AssessmentCompletionService } from './assessment/assessment-completion.service';
import { AssessmentGate } from './assessment/assessment-gate.service';
import { AssessmentPatchService } from './assessment/assessment-patch.service';
import { AssessmentPricingService } from './assessment/assessment-pricing.service';
import { AssessmentQueryService } from './assessment/assessment-query.service';
import { AssessmentRejectionService } from './assessment/assessment-rejection.service';
import { AssessmentDecisionService } from './assessment-decision/assessment-decision.service';
import { AssessmentReturnService } from './assessment-decision/assessment-return.service';
import { AssessmentService } from './assessment/assessment.service';
import { AssessmentViewService } from './assessment/assessment-view.service';
import { AssessmentStepRepo } from './assessment/assessment-step.repo';
import { AssessmentTermFitService } from './assessment/assessment-term-fit.service';
import { CatalogLinkDepartmentListService } from './catalog-link/catalog-link-department-list.service';
import { CatalogLinkService } from './catalog-link/catalog-link.service';
import { QuoteService } from './assessment/quote.service';
import { InternalRegistrationService } from './assessment/internal-registration.service';
import { ProposalDeclarationService } from './assessment/proposal-declaration.service';
import { ProposalService } from './assessment/proposal.service';
import { AccessRequestQueryService } from './request-view/access-request-query.service';
import { AccessRequestViewFactsService } from './request-view/access-request-view-facts.service';
import { AccessRequestService } from './request-intake/access-request.service';
import { RequestLimitsRepo } from './request-limits/request-limits.repo';
import { RequestLimitsService } from './request-limits/request-limits.service';
import { RequestSenderService } from './request-intake/request-sender.service';
import { NeedDecisionQueueRepo } from './need-decision-queue/need-decision-queue.repo';
import { NeedDecisionQueueService } from './need-decision-queue/need-decision-queue.service';
import { NeedDecisionEffects } from './need-decision/need-decision-effects.service';
import { NeedDecisionService } from './need-decision/need-decision.service';
import { WithdrawalPreconditions } from './withdraw/withdrawal-preconditions.service';
import { WithdrawalWriter } from './withdraw/withdrawal-writer.service';
import { WithdrawalService } from './withdraw/withdrawal.service';
import { TicketNeedDecisionService } from './need-decision/ticket-need-decision.service';
import { TicketSpendDecisionService } from './spend-approval/ticket-spend-decision.service';
import { TicketWithdrawalService } from './withdraw/ticket-withdrawal.service';
import { DepartureCancellationService } from './cancellation/departure-cancellation.service';
import { BeneficiaryGoneCancellation } from './cancellation/beneficiary-gone-cancellation.service';
import { BeneficiaryGoneClosing } from './cancellation/beneficiary-gone-closing.service';
import { BeneficiaryGoneItNotice } from './cancellation/beneficiary-gone-it-notice.service';
import { OpenRequestRepo } from './access-request/open-request/open-request.repo';
import { OpenRequestService } from './access-request/open-request/open-request.service';
import { CostCenterOpenRequestsReader } from './access-request/open-request/cost-center-open-requests.listener';
import { DepartmentOpenRequestsReader } from './access-request/open-request/department-open-requests.listener';
import { FirstPlacementRequestsReader } from './access-request/open-request/first-placement-requests.listener';
import { RequestUseRepo } from './access-request/open-request/request-use.repo';
import { RequestEndService } from './request-end/request-end.service';
import { CancellationEvidenceService } from './request-end/cancellation-evidence.service';
import { RequestEvidenceReadListener } from './cancellation/request-evidence-read.listener';
import { RequestsApi } from './public/requests.api';
import { RequestsDecisionFactsApi } from './public/requests-decision-facts.api';
import { DecisionFactsRepo } from './request-view/decision-facts.repo';
import { RequestsPurchaseInvoiceReadApi } from './public/requests-purchase-invoice-read.api';
import { PricingViewService } from './request-view/pricing-view.service';
import { RequestCostViewService } from './request-view/request-cost-view.service';
import { RequestPreviewService } from './request-submission/request-preview.service';
import { SimilarSeatsService } from './need-decision/similar-seats.service';
import { GroupCandidateService } from './group-request-submission/group-candidate.service';
import { GroupGrantService } from './group-request/group-grant.service';
import { GroupLineQueryService } from './group-line-decisions/group-line-query.service';
import { GroupLineCloser } from './line-closure/group-line-closer.service';
import { GroupLineClosureService } from './line-closure/group-line-closure.service';
import { GroupNeedPreconditions } from './group-line-decisions/group-need-preconditions.service';
import { GroupNeedVerdictWriter } from './group-line-decisions/group-need-verdict-writer.service';
import { GroupNeedDecisionService } from './group-line-decisions/group-need-decision.service';
import { GroupRequestWriter } from './group-request-submission/group-request-writer.service';
import { GroupRequestService } from './group-request-submission/group-request.service';
import { GroupResolutionEnding } from './group-request/group-resolution-ending.service';
import { GroupResolutionService } from './group-request/group-resolution.service';
import { GroupSpendChecklist } from './group-line-decisions/group-spend-checklist.service';
import { GroupSpendDecisionService } from './group-line-decisions/group-spend-decision.service';
import { GroupSpendPreconditions } from './group-line-decisions/group-spend-preconditions.service';
import { GroupSpendHold } from './group-line-decisions/group-spend-hold.service';
import { GroupSpendReport } from './group-line-decisions/group-spend-report.service';
import { GroupSpendRecordService } from './group-line-decisions/group-spend-record.service';
import { GroupSupplementService } from './group-request/group-supplement.service';
import { GroupSubmissionFactsService } from './group-request-submission/group-submission-facts.service';
import { GroupLineWithdrawer } from './group-request/group-line-withdrawer.service';
import { GroupWithdrawalAftermath } from './group-request/group-withdrawal-aftermath.service';
import { GroupWithdrawalService } from './group-request/group-withdrawal.service';
import { LineAmountRepo } from './group-request/line-amount.repo';
import { LineDecisionRepo } from './group-request/line-decision.repo';
import { RequestLineRepo } from './group-request/request-line.repo';
import { SupplementDropRepo } from './group-request/supplement-drop.repo';
import { CongestionService } from './sla/congestion.service';
import { RequestsWorkFacadeModule } from './requests-work-facade.module';
import { CarriedOverRowsRepo } from './carried-over-rows/carried-over-rows.repo';
import { CarriedOverRowsService } from './carried-over-rows/carried-over-rows.service';
import { CarriedOverListener } from './year-start-commitments/carried-over.listener';
import { YearStartCarriedOverService } from './year-start-commitments/year-start-carried-over.service';
import { YearStartCommitmentsBatchService } from './year-start-commitments/year-start-commitments-batch.service';
import { YearStartCommitmentsSweeper } from './year-start-commitments/year-start-commitments.job';
import { YearStartCommitmentsService } from './year-start-commitments/year-start-commitments.service';
import { BudgetCheckViewService } from './budget-check/budget-check-view.service';
import { BudgetCheckYearsViewService } from './budget-check/budget-check-years-view.service';
import { ReserveConfirmationRepo } from './reserve-confirmation/reserve-confirmation.repo';
import { ReserveConfirmationChecklist } from './reserve-confirmation/reserve-confirmation-checklist.service';
import { ReserveConfirmationService } from './reserve-confirmation/reserve-confirmation.service';
import { SpendApprovalQueueFactsService } from './spend-approval-view/spend-approval-queue-facts.service';
import { SpendApprovalQueueService } from './spend-approval-view/spend-approval-queue.service';
import { SpendApprovalSourcesService } from './spend-approval-view/spend-approval-sources.service';
import { SpendApprovalViewService } from './spend-approval-view/spend-approval-view.service';
import { StepDueOnService } from './spend-approval-view/step-due-on.service';
import { SpendBatchDecisionService } from './spend-approval/spend-batch-decision.service';
import { SpendBatchRepo } from './spend/spend-batch.repo';
import { SpendDecisionRepo } from './spend/spend-decision.repo';
import { SpendDecisionRecorder } from './spend-approval/spend-decision-recorder.service';
import { SpendBatchGroupReturnService } from './spend-approval/spend-batch-group-return.service';
import { SpendDecisionService } from './spend-approval/spend-decision.service';
import { SpendBatchRecorder } from './spend-submission/spend-batch-recorder.service';
import { SpendBatchService } from './spend-submission/spend-batch.service';
import { SpendBatchWriterService } from './spend-submission/spend-batch-writer.service';
import { SpendBatchListService } from './spend-submission/spend-batch-list.service';
import { SpendBatchViewService } from './spend-submission/spend-batch-view.service';
import { SpendEffectsService } from './spend-effects/spend-effects.service';
import { SpendHeadService } from './spend-submission/spend-head.service';
import { SpendQueueService } from './spend-submission/spend-queue.service';
import { SpendQueueOutcomeService } from './spend-submission/spend-queue-outcome.service';
import { SpendReplyFactsService } from './spend-submission/spend-reply-facts.service';
import { SpendApprovalSnapshotService } from './spend-approval-view/spend-approval-snapshot.service';
import { NextYearBudgetService } from './spend-approval-view/next-year-budget.service';
import { SpendWireViewService } from './spend/spend-wire-view.service';
import { SupplementRepo } from './spend-submission/supplement.repo';
import { SupplementPricing } from './spend-submission/supplement-pricing.service';
import { SupplementQueryService } from './spend-submission/supplement-query.service';
import { SupplementRecorder } from './spend-submission/supplement-recorder.service';
import { SupplementService } from './spend-submission/supplement.service';
import { SpendRequestRepo } from './spend/spend-request.repo';
import { SpendStatusService } from './spend/spend-status.service';
import { RenewalApplyService } from './renewal-apply/renewal-apply.service';
import { RenewalHoldReader } from './renewal-request/renewal-hold.listener';
import { RenewalRequestTrail } from './renewal-request/renewal-request-trail.service';
import { RenewalSeatFactsService } from './renewal-request/renewal-seat-facts.service';
import { RenewalRequestWriter } from './renewal-request/renewal-request-writer.service';
import { RenewalRequestService } from './renewal-request/renewal-request.service';
import { ReturnRequestQueryService } from './return-request/return-request-query.service';
import { ReturnRequestRepo } from './return-request/return-request.repo';
import { ReturnSeatGate } from './return-request/return-seat-gate.service';
import { ReturnRequestService } from './return-request/return-request.service';
import { ReturnRevocationHook } from './return-request/return-revocation.listener';
import { RequestTimingRepo } from './timing/request-timing.repo';
import { RequestTimingService } from './timing/request-timing.service';
import { RequestAuditFlagsService } from './request-history/request-audit-flags.service';
import { RequestEventsService } from './request-history/request-events.service';
import { RequestHistoryRepo } from './request-history/request-history.repo';
import { RequestHistoryService } from './request-history/request-history.service';
import { RequestReadAccessService } from './request-view/request-read-access.service';
import { RequestReadRepo } from './request-view/request-read.repo';
import { MyRequestsFactsRepo } from './my-requests/my-requests-facts.repo';
import { MyRequestsRepo } from './my-requests/my-requests.repo';
import { RequestNotificationNamesListener } from './my-requests/request-notification-names.listener';
import { MyRequestsService } from './my-requests/my-requests.service';
import { InvoiceDiscrepancyQueryService } from './invoice-discrepancy-queue/invoice-discrepancy-query.service';
import { InvoiceDiscrepancyClosureService } from './invoice-discrepancy/invoice-discrepancy-closure.service';
import { InvoiceDiscrepancyNotifierService } from './invoice-discrepancy/invoice-discrepancy-notifier.service';
import { InvoiceDiscrepancyOpeningService } from './invoice-discrepancy/invoice-discrepancy-opening.service';
import { InvoiceDiscrepancyRepo } from './invoice-discrepancy/invoice-discrepancy.repo';
import { PurchaseInvoicePlanService } from './purchase-invoice/purchase-invoice-plan.service';
import { PurchaseInvoicePoolService } from './purchase-invoice/pool-expectation/purchase-invoice-pool-expectation.service';
import { PurchaseInvoiceSubscriptionLinkService } from './purchase-invoice/subscription-link/purchase-invoice-subscription-link.service';
import { PurchaseInvoiceFacts } from './purchase-invoice/purchase-invoice-facts.listener';
import { PurchaseInvoiceMissingPeriodsQueryService } from './purchase-invoice/purchase-invoice-missing-periods-query.service';
import { PurchaseInvoiceQueryService } from './purchase-invoice/purchase-invoice-query.service';
import { ConfirmationSettlementService } from './purchase-invoice/confirmation/confirmation-settlement.service';
import { PurchaseInvoiceConfirmationService } from './purchase-invoice/confirmation/purchase-invoice-confirmation.service';
import { PurchaseInvoiceSigningMailService } from './purchase-invoice/signing/purchase-invoice-signing-mail.service';
import { PurchaseInvoiceSigningRepo } from './purchase-invoice/signing/purchase-invoice-signing.repo';
import { PurchaseInvoiceSigningService } from './purchase-invoice/signing/purchase-invoice-signing.service';
import { PurchaseInvoiceSigningVerifyService } from './purchase-invoice/signing/purchase-invoice-verify-signing.service';
import { PurchaseInvoiceConfirmOverdueJob } from './purchase-invoice/confirm-due/purchase-invoice-confirm-overdue.job';
import { PurchaseInvoiceConfirmOverdueService } from './purchase-invoice/confirm-due/purchase-invoice-confirm-overdue.service';
import { InvoicePeriodSourceService } from './purchase-invoice/period-coverage/invoice-period-source.service';
import { PurchaseInvoiceCoverageRepo } from './purchase-invoice/period-coverage/purchase-invoice-period-coverage.repo';
import { PurchaseInvoiceCoverageService } from './purchase-invoice/period-coverage/purchase-invoice-period-coverage.service';
import { PurchaseInvoiceRepo } from './purchase-invoice/purchase-invoice.repo';
import { PurchaseInvoiceSubmissionService } from './purchase-invoice/purchase-invoice-submission.service';
import { INVOICE_PERIOD_SOURCE } from './invoice-task/invoice-period-source.types';
import { InvoiceTaskJob } from './invoice-task/invoice-task.job';
import { InvoiceTaskRecipientService } from './invoice-task/invoice-task-recipient.service';
import { InvoiceTaskReconcileService } from './invoice-task/invoice-task-reconcile.service';
import { InvoiceTaskRepo } from './invoice-task/invoice-task.repo';
import { InvoiceTaskSweepService } from './invoice-task/invoice-task-sweep.service';
import { InvoiceTaskQueryService } from './invoice-task-read/invoice-task-query.service';

/**
 * The requests context (C4, ADR-0015): the request for access to software, the people it is for and the steps that decide
 * it. It reads the organization, the approval roles, the catalog and the operating parameters through their facades and
 * writes nothing of theirs. HTTP controllers live in `RequestsHttpModule` (`requests-http.module.ts`) so the API
 * mounts them without pulling controllers into worker/CLI graphs; the part the worker runs (the reassignment of steps when the
 * organization or a role changes) is `RequestsWorkFacadeModule`, which this module imports for who a step is given to and the
 * It exports its facade `RequestsApi`, which gives the personnel context the requests of a person who leaves that are still open,
 * and the extension point `RequestOutcomeListeners` the personnel context listens to.
 */
// Internal services exported solely for `RequestsHttpModule` within `src/modules/requests/` (enforced by R10).
const HTTP_FACING_SERVICES = [
  AccessRequestQueryService,
  AccessRequestService,
  InvoiceTaskQueryService,
  AssessmentCompletionService,
  AssessmentDecisionService,
  AssessmentDecisionsService,
  AssessmentQueryService,
  AssessmentQueueService,
  AssessmentService,
  BudgetCheckViewService,
  BudgetCheckYearsViewService,
  CatalogLinkService,
  CongestionService,
  DepartureCancellationService,
  GrantQueueService,
  GroupCandidateService,
  GroupLineClosureService,
  GroupLineQueryService,
  GroupNeedDecisionService,
  GroupRequestService,
  GroupSpendDecisionService,
  GroupWithdrawalService,
  InternalRegistrationService,
  InvoiceDiscrepancyClosureService,
  InvoiceDiscrepancyQueryService,
  MyRequestsService,
  NeedDecisionQueueService,
  NeedDecisionService,
  PricingViewService,
  ProposalService,
  PurchaseInvoiceConfirmationService,
  PurchaseInvoiceSigningMailService,
  PurchaseInvoiceSigningRepo,
  PurchaseInvoiceSigningService,
  PurchaseInvoiceSigningVerifyService,
  PurchaseInvoiceConfirmOverdueService,
  PurchaseInvoiceConfirmOverdueJob,
  PurchaseInvoiceMissingPeriodsQueryService,
  PurchaseInvoiceQueryService,
  PurchaseInvoiceSubmissionService,
  RenewalRequestService,
  RequestAuditFlagsService,
  RequestDraftService,
  RequestDraftSubmitService,
  RequestEventsService,
  RequestHistoryService,
  RequestPreviewService,
  RequestResubmissionService,
  RequestTicketSubmissionService,
  RequestTicketViewService,
  RequestTimingService,
  ReserveConfirmationService,
  ReturnRequestQueryService,
  ReturnRequestService,
  SimilarSeatsService,
  SpendApprovalQueueService,
  SpendApprovalViewService,
  SpendBatchDecisionService,
  SpendBatchListService,
  SpendBatchService,
  SpendBatchViewService,
  SpendDecisionService,
  SpendQueueService,
  SupplementQueryService,
  SupplementService,
  TicketNeedDecisionService,
  TicketSpendDecisionService,
  TicketWithdrawalService,
  WithdrawalService,
] as const;

@Module({
  imports: [
    RequestsRoutingFacadeModule,
    DatabaseModule,
    AccountRateLimitModule,
    AuditModule,
    // The inbox notice to the IT Admin for a request the system left to them (`BeneficiaryGoneItNotice`).
    NotificationsModule,
    OrganizationModule,
    IdentityAccessFacadeModule,
    IdentityAccessConfirmationFacadeModule,
    CatalogModule,
    FinanceModule,
    BudgetsModule,
    PoliciesChecklistFacadeModule,
    // What the spending approver reads of the approved budget of the year after (`NextYearBudgetService`).
    BudgetsReadFacadeModule,
    LicensingModule,
    DevicesModule,
    OperatingParametersModule,
    RequestsWorkFacadeModule,
  ],
  providers: [
    PolicyCrossCheckService,
    DecisionFactsRepo,
    RequestFactsService,
    PlanSwitchFactsService,
    PlanSwitchRevocationService,
    PendingSpendListener,
    AssessmentRepo,
    AssessmentStepRepo,
    RequestCostViewService,
    RequestLimitsRepo,
    RequestLimitsService,
    // The grace of a transfer, the extension point this module opens for personnel (`QĐ-110q`, R-49).
    TransferGraceHoldContributions,
    RequestReplyRepo,
    RequestTicketRepo,
    RequestTicketPrecheckService,
    RequestSenderService,
    // The listeners of the outcome of a request, the extension point this module opens, and the service that tells them.
    RequestOutcomeListeners,
    RequestOutcomeService,
    ProposalDeclarationService,
    QuoteService,
    AssessmentViewService,
    AssessmentGate,
    AssessmentPatchService,
    AssessmentPricingService,
    AssessmentRejectionService,
    AssessmentReturnService,
    AssessmentTermFitService,
    CatalogLinkDepartmentListService,
    AccessRequestViewFactsService,
    NeedDecisionEffects,
    RequestEndService,
    CancellationEvidenceService,
    RequestEvidenceReadListener,
    WithdrawalPreconditions,
    WithdrawalWriter,
    // The system closes the open requests of a person who is gone (`QĐ-110d`, `QĐ-110o`); `RequestsApi` opens it to `personnel`.
    BeneficiaryGoneClosing,
    BeneficiaryGoneItNotice,
    BeneficiaryGoneCancellation,
    OpenRequestRepo,
    OpenRequestService,
    // What the organization asks before it retires a department or a Cost Center: the requests that are not over.
    RequestUseRepo,
    DepartmentOpenRequestsReader,
    FirstPlacementRequestsReader,
    CostCenterOpenRequestsReader,
    RequestsApi,
    GrantSettlementService,
    AccessRequestGrantGate,
    // The release by day of the money held for a seat: when its revocation is completed, and before a late K2 grant (`RV-07`, `M-10`).
    SeatReleaseRepo,
    SeatReleaseService,
    SeatRevocationHook,
    RequestCommitmentReleaseGuard,
    RequestCommitmentFacts,
    SpendRequestRepo,
    SpendStatusService,
    ReserveConfirmationRepo,
    ReserveConfirmationChecklist,
    SpendWireViewService,
    SpendHeadService,
    SpendBatchRepo,
    SpendBatchRecorder,
    SpendReplyFactsService,
    SpendBatchWriterService,
    SpendQueueOutcomeService,
    SpendApprovalSnapshotService,
    NextYearBudgetService,
    SupplementRepo,
    SupplementPricing,
    SupplementRecorder,
    SpendDecisionRepo,
    SpendDecisionRecorder,
    SpendBatchGroupReturnService,
    SpendApprovalQueueFactsService,
    SpendApprovalSourcesService,
    StepDueOnService,
    NeedDecisionQueueRepo,
    GrantQueueRepo,
    AssessmentQueueRepo,
    AssessmentQueueReachService,
    AssessmentDecisionsRepo,
    ReturnRequestRepo,
    ReturnSeatGate,
    ReturnRevocationHook,
    RenewalRequestWriter,
    RenewalSeatFactsService,
    PurchaseInvoiceRepo,
    PurchaseInvoicePoolService,
    PurchaseInvoiceSubscriptionLinkService,
    PurchaseInvoicePlanService,
    PurchaseInvoiceFacts,
    ConfirmationSettlementService,
    // The case of an invoice that differs (`SBF-11a`): opened when Finance signs, read and closed here, and the extension point a suspicion is sent on through.
    InvoiceDiscrepancyRepo,
    InvoiceDiscrepancyNotifierService,
    InvoiceDiscrepancyOpeningService,
    InvoiceDiscrepancyReferralListeners,
    PurchaseInvoiceReconciliationSnapshotHook,
    RenewalApplyService,
    RenewalRequestTrail,
    RenewalHoldReader,
    RequestTimingRepo,
    RequestLineRepo,
    LineDecisionRepo,
    LineAmountRepo,
    SupplementDropRepo,
    GroupSubmissionFactsService,
    GroupRequestWriter,
    GroupResolutionEnding,
    GroupResolutionService,
    GroupNeedPreconditions,
    GroupNeedVerdictWriter,
    SpendEffectsService,
    GroupSpendHold,
    GroupSpendReport,
    GroupSpendRecordService,
    GroupSpendChecklist,
    GroupSpendPreconditions,
    GroupGrantService,
    GroupLineWithdrawer,
    GroupWithdrawalAftermath,
    GroupLineCloser,
    GroupSupplementService,
    MyRequestsRepo,
    // Names a Request in a notification sentence: added to the name sources of `notifications` when the module starts.
    RequestNotificationNamesListener,
    MyRequestsFactsRepo,
    RequestHistoryRepo,
    RequestAuditFlagsService,
    RequestReadRepo,
    RequestReadAccessService,
    RequestsDashboardApi,
    RequestsPurchaseInvoiceReadApi,
    RequestsDecisionFactsApi,
    // The pass of 01/01 and the sweeper that runs it every hour in the API process (ADR-0018).
    YearStartCommitmentsBatchService,
    // QĐ-111ac: what a Cost Center carries into the year, told to the budgets by a dry run of the same rule.
    CarriedOverRowsRepo,
    CarriedOverRowsService,
    YearStartCarriedOverService,
    CarriedOverListener,
    YearStartCommitmentsService,
    YearStartCommitmentsSweeper,
    ...HTTP_FACING_SERVICES,
    PurchaseInvoiceCoverageRepo,
    PurchaseInvoiceCoverageService,
    InvoicePeriodSourceService,
    InvoiceTaskRepo,
    InvoiceTaskRecipientService,
    InvoiceTaskReconcileService,
    InvoiceTaskSweepService,
    InvoiceTaskJob,
    { provide: INVOICE_PERIOD_SOURCE, useExisting: InvoicePeriodSourceService },
  ],
  exports: [
    RequestsApi,
    RequestOutcomeListeners,
    TransferGraceHoldContributions,
    InvoiceDiscrepancyReferralListeners,
    PurchaseInvoiceReconciliationSnapshotHook,
    RequestsDashboardApi,
    RequestsPurchaseInvoiceReadApi,
    RequestsDecisionFactsApi,
    ...HTTP_FACING_SERVICES,
    InvoiceTaskRepo,
    InvoiceTaskRecipientService,
  ],
})
export class RequestsModule {}
