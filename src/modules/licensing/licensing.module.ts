import { ProvisioningEvidenceFilesController } from './provisioning/evidence-files/provisioning-evidence-files.controller';
import { ProvisioningEvidenceFilesService } from './provisioning/evidence-files/provisioning-evidence-files.service';
import { Module } from '@nestjs/common';
import { LicensingSeatMonthFacadeModule } from './licensing-seat-month-facade.module';
import { ConfigService } from '@nestjs/config';
import { EnvironmentVariables } from '../../infrastructure/config/env-schema';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { AuditModule } from '../audit/audit.module';
import { CatalogModule } from '../catalog/catalog.module';
import { FinanceModule } from '../finance/finance.module';
import { IdentityAccessFacadeModule } from '../identity-access/identity-access-facade.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { OperatingParametersModule } from '../operating-parameters/operating-parameters.module';
import { OrganizationModule } from '../organization/organization.module';
import { AssignmentEndService } from './assignment/assignment-end.service';
import { AssignmentCarryRepo } from './assignment/assignment-carry.repo';
import { AssignmentFactsRepo } from './assignment/renewal/assignment-facts.repo';
import { AssignmentRenewalService } from './assignment/renewal/assignment-renewal.service';
import { AssignmentDepartmentRepo } from './assignment/assignment-department.repo';
import { AssignmentRepo } from './assignment/assignment.repo';
import { AssignmentRevocationRepo } from './assignment/assignment-revocation.repo';
import { UsageFactsRepo } from './assignment/usage-facts.repo';
import { RuleSeatsFactsService } from './assignment/rule-seats-facts.service';
import { RuleSeatsRepo } from './assignment/rule-seats.repo';
import { SharedPoolVacancyService } from './shared-pool/shared-pool-vacancy.service';
import { AssignmentSeatOccupancy } from './assignment/occupancy/assignment-seat-occupancy.listener';
import { AssignmentServiceAccountReader } from './assignment/assignment-service-account.listener';
import { AssignmentListService } from './assignment/assignment-list.service';
import { AssignmentService } from './assignment/assignment.service';
import { SubscriptionSeatUsageService } from './assignment/occupancy/seat-usage-occupancy.service';
import { AssignmentsController } from './assignment/assignments.controller';
import { RoleRightController } from './role-right/role-right.controller';
import { RoleRightEndService } from './role-right/role-right-end.service';
import { RoleRightEndSweeper } from './role-right/role-right-end.job';
import { RoleRightEvidenceReadListener } from './role-right/role-right-evidence-read.listener';
import { RoleRightGrantService } from './role-right/role-right-grant.service';
import { RoleRightQueryService } from './role-right/role-right-query.service';
import { RoleRightSourceService } from './role-right/role-right-source.service';
import { DashboardFactsRepo } from './dashboard-facts/dashboard-facts.repo';
import { DashboardFactsService } from './dashboard-facts/dashboard-facts.service';
import { DepartmentToolsController } from './department-tools/department-tools.controller';
import { DepartmentSoftwareAccessService } from './department-tools/department-software-access.service';
import { DepartmentSoftwareChangesService } from './department-tools/department-software-changes.service';
import { DepartmentSoftwareController } from './department-tools/department-software.controller';
import { DepartmentSoftwareNotice } from './department-tools/department-software-notice.service';
import { DepartmentSoftwareProposalService } from './department-tools/department-software-proposal.service';
import { DepartmentSoftwareProposalsController } from './department-tools/department-software-proposals.controller';
import { DepartmentSoftwareQueryService } from './department-tools/department-software-query.service';
import { DepartmentSoftwareRepo } from './department-tools/department-software.repo';
import { DepartmentSoftwareViewService } from './department-tools/department-software-view.service';
import { DepartmentToolsService } from './department-tools/department-tools.service';
import { SubscriptionSeatsController } from './assignment/subscription-seats.controller';
import { MachineAccountController } from './machine-account/machine-account.controller';
import { MachineAccountService } from './machine-account/machine-account.service';
import { ExpiryController } from './expiry/expiry.controller';
import { ExpiryQueueRepo } from './expiry/expiry-queue.repo';
import { ExpiryQueueService } from './expiry/expiry-queue.service';
import { ExpiryReminderRepo } from './expiry/expiry-reminder.repo';
import { ExpiryReminderService } from './expiry/expiry-reminder.service';
import { ExpiryReminderSweeper } from './expiry/expiry-reminder.job';
import { ExpiryRenewalWindowSweeper } from './expiry/expiry-renewal-window.job';
import { ExpiryRenewalWindowRepo } from './expiry/expiry-renewal-window.repo';
import { ExpiryRenewalWindowService } from './expiry/expiry-renewal-window.service';
import { RenewalSavingsRepo } from './subscription-renewal/savings/renewal-savings.repo';
import { ExpiryRevocationRepo } from './expiry/expiry-revocation.repo';
import { ExpiryRevocationService } from './expiry/expiry-revocation.service';
import { ExpiryRevocationSweeper } from './expiry/expiry-revocation.job';
import { ProvisioningExtensionService } from './provisioning/tasks/provisioning-extension.service';
import { LicensingAlerts } from './licensing-alerts.service';
import { LicenseKeyCipher, parsePreviousVaultKeys } from './license-key/license-key-cipher.service';
import { LicenseKeyRepo } from './license-key/license-key.repo';
import { LicenseKeyEvidenceReadListener } from './license-key/license-key-evidence-read.listener';
import { SeatPurchaseEvidenceReadListener } from './seat-purchase/seat-purchase-evidence-read.listener';
import { LicenseKeyAssignmentService } from './license-key/license-key-assignment.service';
import { LicenseKeyRevealQuotaRepo } from './license-key/license-key-reveal-quota.repo';
import { LicenseKeyImportSettingsService } from './license-key/license-key-import-settings.service';
import { LicenseKeyService } from './license-key/license-key.service';
import { LicenseLotCreateController } from './license-lot/license-lot-create.controller';
import { LicenseLotCreateService } from './license-lot/license-lot-create.service';
import { LicenseLotKeyImportService } from './license-key/license-lot-key-import.service';
import { LicenseLotKeysController } from './license-key/license-lot-keys.controller';
import { LicenseKeysController } from './license-key/license-keys.controller';
import { MySoftwareController } from './my-software/my-software.controller';
import { MySoftwareRepo } from './my-software/my-software.repo';
import { MySoftwareService } from './my-software/my-software.service';
import { VendorSuspensionRepo } from './vendor-suspension/vendor-suspension.repo';
import { VendorSuspensionService } from './vendor-suspension/vendor-suspension.service';
import {
  GrantRequestGateHook,
  RenewalFinancialContributions,
  DepartureReminderHook,
  RenewalHoldHook,
  RenewalUsageContributions,
  RevocationListeners,
  SeatBaselineClosedListeners,
} from './public/licensing.extension-points';
import { LicensingApi } from './public/licensing.api';
import { LicensingDashboardApi } from './public/licensing-dashboard.api';
import { LicensingGhostSeatApi } from './public/licensing-ghost-seat.api';
import { LicensingUsageApi } from './public/licensing-usage.api';
import { LicensingOpenGrantsApi } from './public/licensing-open-grants.api';
import { LicensingPoolStockApi } from './public/licensing-pool-stock.api';
import { LicensingRenewalApi } from './public/licensing-renewal.api';
import { LicensingSeatBaselineApi } from './public/licensing-seat-baseline.api';
import { LicensingDeviceActivationApi } from './public/licensing-device-activation.api';
import { DeviceActivationCloseService } from './device-activation/device-activation-close.service';
import { DeviceActivationQueryService } from './device-activation/device-activation-query.service';
import { DeviceActivationRepo } from './device-activation/device-activation.repo';
import { DeviceActivationService } from './device-activation/device-activation.service';
import { ProvisioningCancellationService } from './provisioning/grant-cancellation/provisioning-cancellation.service';
import { ProvisioningDecisionService } from './provisioning/tasks/provisioning-decision.service';
import { ProvisioningFailureService } from './provisioning/provisioning-failure.service';
import { ProvisioningHolderService } from './provisioning/tasks/provisioning-holder.service';
import { ProvisioningGrantPlanner } from './provisioning/tasks/provisioning-grant-planner.service';
import { ProvisioningGrantBatchService } from './provisioning/provisioning-grant-batch.service';
import { GrantBatchTasksService } from './provisioning/tasks/grant-batch-tasks.service';
import { ProvisioningGrantService } from './provisioning/tasks/provisioning-grant.service';
import { ProvisioningPurchaseRefusal } from './provisioning/tasks/provisioning-purchase-refusal.service';
import { ProvisioningGrantWriter } from './provisioning/tasks/provisioning-grant-writer.service';
import { ProvisioningGrantTaskService } from './provisioning/tasks/provisioning-grant-task.service';
import { ProvisioningReplacementService } from './provisioning/tasks/provisioning-replacement.service';
import { ProvisioningService } from './provisioning/tasks/provisioning-tasks.service';
import { GhostSeatRevocationOverdueJob } from './provisioning/revocation-due/ghost-seat-revocation-overdue.job';
import { GhostSeatRevocationOverdueRepo } from './provisioning/revocation-due/ghost-seat-revocation-overdue.repo';
import { GhostSeatRevocationOverdueService } from './provisioning/revocation-due/ghost-seat-revocation-overdue.service';
import { RevocationOverduePeopleService } from './provisioning/revocation-due/revocation-overdue-people.service';
import { InPlaceSwitchCompletion } from './provisioning/grant-completion/in-place-switch-completion.service';
import { ProvisioningGrantCompletion } from './provisioning/grant-completion/provisioning-grant-completion.service';
import { ProvisioningTaskFrame } from './provisioning/provisioning-task-frame.service';
import { ProvisioningTaskViewService } from './provisioning/provisioning-task-view.service';
import { ProvisioningTaskRepo } from './provisioning/provisioning-task.repo';
import { ProvisioningTasksController } from './provisioning/tasks/provisioning-tasks.controller';
import { GrantCompletionTasksController } from './provisioning/grant-completion/grant-completion-tasks.controller';
import { RevocationTasksController } from './provisioning/revocation-completion/revocation-tasks.controller';
import { DepartmentOpenWorkReader } from './provisioning/department-use/department-open-work.listener';
import { ProvisioningDepartmentUseRepo } from './provisioning/department-use/provisioning-department-use.repo';
import { ProvisioningK1ChecklistRepo } from './provisioning/k1-checklist/provisioning-k1-checklist.repo';
import { ProvisioningK1Checklist } from './provisioning/k1-checklist/provisioning-k1-checklist.service';
import { RevocationEndingService } from './provisioning/revocation-completion/revocation-ending.service';
import { RevocationCompletionService } from './provisioning/revocation-completion/revocation-completion.service';
import { RevocationLeaverAlert } from './provisioning/revocation-completion/revocation-leaver-alert.service';
import { RevocationAftermath } from './provisioning/revocation-completion/revocation-aftermath.service';
import { RecordedRevocationCompletionService } from './provisioning/revocation-completion/recorded-revocation-completion.service';
import { OpenGrantTaskRepo } from './provisioning/open-grants/open-grant-task.repo';
import { OpenGrantTaskService } from './provisioning/open-grants/open-grant-task.service';
import { OrdinaryCompletedTasksRepo } from './provisioning/open-grants/ordinary-completed-tasks.repo';
import { RevocationReadRepo } from './provisioning/revocation-read.repo';
import { RevocationViewService } from './provisioning/revocation-view.service';
import { RevocationRecorder } from './provisioning/revocation-recorder.service';
import { RevocationTaskFactory } from './provisioning/revocation-open/provisioning-revocation-open.service';
import { RevocationOpeningQuery } from './provisioning/revocation-opening-query/provisioning-revocation-opening-query.service';
import { RevocationService } from './provisioning/revocation.service';
import { RevocationWithdrawalService } from './provisioning/revocation-withdrawal/revocation-withdrawal.service';
import { ForRevocationWithdrawalService } from './provisioning/revocation-withdrawal/for-revocation-withdrawal.service';
import { ProvisioningTaskReasonRepo } from './provisioning/provisioning-task-reason.repo';
import { SaasIssueCalendar } from './saas-issue/saas-issue-calendar.service';
import { SaasIssueOpenWorkReader } from './saas-issue/department-open-work.listener';
import { SaasIssueFactsRepo } from './saas-issue/saas-issue-facts.repo';
import { SaasIssueHandlingService } from './saas-issue/saas-issue-handling.service';
import { SaasIssueEvidenceTrail } from './saas-issue/evidence/saas-issue-evidence.service';
import { SaasIssueEvidenceReadListener } from './saas-issue/evidence/saas-issue-evidence-read.listener';
import { SaasIssueActingService } from './saas-issue/acting/saas-issue-acting.service';
import { SaasIssueNotifier } from './saas-issue/saas-issue-notifier.service';
import { SaasIssueRepo } from './saas-issue/saas-issue.repo';
import { SaasIssueService } from './saas-issue/saas-issue.service';
import { SaasIssueSweepService } from './saas-issue/saas-issue-sweep.service';
import { SaasIssueSweeper } from './saas-issue/saas-issue.job';
import { SaasIssueViewService } from './saas-issue/saas-issue-view.service';
import { SaasIssueEvidenceRetentionJob } from './saas-issue/evidence-retention/saas-issue-evidence-retention.job';
import { SaasIssueEvidenceRetentionService } from './saas-issue/evidence-retention/saas-issue-evidence-retention.service';
import { SaasIssuesController } from './saas-issue/saas-issues.controller';
import { SeatBaselineController } from './seat-baseline/seat-baseline.controller';
import { SeatBaselinePhaseListener } from './seat-baseline/seat-baseline-phase.listener';
import { SharedPoolAvoidedCostRepo } from './shared-pool/shared-pool-avoided-cost.repo';
import { OtherWorkspaceSeatsRepo } from './shared-pool/other-workspace-seats.repo';
import { OtherWorkspaceSeatsService } from './shared-pool/other-workspace-seats.service';
import { SharedPoolCapacityRepo } from './shared-pool/shared-pool-capacity.repo';
import { SharedPoolPendingRepo } from './shared-pool/shared-pool-pending.repo';
import { SharedPoolService } from './shared-pool/shared-pool.service';
import { SeatBaselineRepo } from './seat-baseline/seat-baseline.repo';
import { SeatBaselineService } from './seat-baseline/seat-baseline.service';
import { StockSummaryController } from './stock-summary/stock-summary.controller';
import { StockSummaryQueryService } from './stock-summary/stock-summary-query.service';
import { RenewalAlertsService } from './subscription-renewal/alerts/renewal-alerts.service';
import { WorkspaceAdminAlertService } from './subscription-renewal/alerts/workspace-admin-alert.service';
import { RenewalDeadlineService } from './subscription-renewal/deadline/renewal-deadline.service';
import { RenewalOutcomeService } from './subscription-renewal/outcome/renewal-outcome.service';
import { RenewalSavingsService } from './subscription-renewal/savings/renewal-savings.service';
import { RenewalRecordService } from './subscription-renewal/record/renewal-record.service';
import { RenewalOutcomeTrail } from './subscription-renewal/outcome/renewal-outcome-trail.service';
import { SubscriptionRenewalEvidenceReadListener } from './subscription-renewal/subscription-renewal-evidence-read.listener';
import { RenewalRecordTrail } from './subscription-renewal/record/renewal-record-trail.service';
import { RenewalNotifier } from './subscription-renewal/subscription-renewal-notifier.service';
import { RenewalSeatsNeededService } from './subscription-renewal/seats-needed/renewal-seats-needed.service';
import { RenewalPartiesService } from './subscription-renewal/subscription-renewal-parties.service';
import { RenewalRankingService } from './subscription-renewal/subscription-renewal-ranking.service';
import { SubscriptionRenewalSeatRepo } from './subscription-renewal/subscription-renewal-seat.repo';
import { RenewalPeopleLock } from './subscription-renewal/people-lock/renewal-people-lock.service';
import { SubscriptionRenewalSweepService } from './subscription-renewal/subscription-renewal-sweep.service';
import { RenewalViewService } from './subscription-renewal/subscription-renewal-view.service';
import { SubscriptionRenewalSweeper } from './subscription-renewal/subscription-renewal.job';
import { SubscriptionRenewalAutoService } from './subscription-renewal/lines/subscription-renewal-auto.service';
import { SubscriptionRenewalLinesFactsService } from './subscription-renewal/lines/subscription-renewal-lines-facts.service';
import { SubscriptionRenewalLinesService } from './subscription-renewal/lines/subscription-renewal-lines.service';
import { KpiMissedAdjustmentService } from './subscription-renewal/kpi/kpi-missed-adjustment.service';
import { SubscriptionRenewalKpiService } from './subscription-renewal/kpi/subscription-renewal-kpi.service';
import { SubscriptionRenewalAutoRepo } from './subscription-renewal/subscription-renewal-auto.repo';
import { SubscriptionRenewalsController } from './subscription-renewal/subscription-renewals.controller';
import { SeatPurchaseInvoiceDueService } from './shared-pool/seat-purchase-invoice-due.service';
import { SeatPurchaseRouteService } from './seat-purchase/seat-purchase-route.service';
import { SeatUpgradeService } from './seat-purchase/upgrade/seat-upgrade.service';
import { SeatPurchasesController } from './seat-purchase/seat-purchases.controller';
import { PoliciesTemplateFacadeModule } from '../policies/policies-template-facade.module';
import { LicenseKeyTemplateListener } from './license-key/license-key-template.listener';

/**
 * The licensing context (C3, ADR-0013): the assignments of seats, the closing of the seat baseline, the queue of
 * provisioning and the vault of license keys. It reads the
 * catalog through `CatalogApi` and the organization through its facade; nothing in the catalog reads it back. The
 * HTTP controllers live in the module itself because no graph other than the API needs it yet: a separate HTTP module is
 * made when the worker or a command imports `licensing`.
 */
@Module({
  imports: [
    PoliciesTemplateFacadeModule,
    LicensingSeatMonthFacadeModule,
    DatabaseModule,
    AuditModule,
    OrganizationModule,
    CatalogModule,
    FinanceModule,
    IdentityAccessFacadeModule,
    NotificationsModule,
    OperatingParametersModule,
  ],
  controllers: [
    ProvisioningEvidenceFilesController,
    AssignmentsController,
    RoleRightController,
    MachineAccountController,
    SubscriptionSeatsController,
    DepartmentToolsController,
    DepartmentSoftwareController,
    DepartmentSoftwareProposalsController,
    SeatBaselineController,
    ProvisioningTasksController,
    GrantCompletionTasksController,
    RevocationTasksController,
    LicenseKeysController,
    LicenseLotCreateController,
    LicenseLotKeysController,
    ExpiryController,
    SaasIssuesController,
    MySoftwareController,
    SubscriptionRenewalsController,
    StockSummaryController,
    SeatPurchasesController,
  ],
  providers: [
    LicenseKeyTemplateListener,
    LicensingAlerts,
    AssignmentRepo,
    AssignmentRevocationRepo,
    AssignmentDepartmentRepo,
    AssignmentSeatOccupancy,
    AssignmentServiceAccountReader,
    DepartmentOpenWorkReader,
    ProvisioningDepartmentUseRepo,
    AssignmentService,
    SubscriptionSeatUsageService,
    AssignmentEndService,
    AssignmentCarryRepo,
    AssignmentFactsRepo,
    AssignmentRenewalService,
    DepartureReminderHook,
    RenewalHoldHook,
    MachineAccountService,
    AssignmentListService,
    VendorSuspensionRepo,
    VendorSuspensionService,
    RoleRightEvidenceReadListener,
    RoleRightGrantService,
    RoleRightQueryService,
    RoleRightSourceService,
    DepartmentToolsService,
    DepartmentSoftwareRepo,
    DepartmentSoftwareAccessService,
    DepartmentSoftwareViewService,
    DepartmentSoftwareQueryService,
    DepartmentSoftwareChangesService,
    DepartmentSoftwareNotice,
    DepartmentSoftwareProposalService,
    SeatBaselineRepo,
    SeatBaselineService,
    SeatBaselinePhaseListener,
    SeatBaselineClosedListeners,
    OtherWorkspaceSeatsRepo,
    OtherWorkspaceSeatsService,
    SharedPoolCapacityRepo,
    SharedPoolPendingRepo,
    SharedPoolAvoidedCostRepo,
    SharedPoolService,
    SeatPurchaseRouteService,
    SeatUpgradeService,
    SeatPurchaseInvoiceDueService,
    StockSummaryQueryService,
    ProvisioningTaskRepo,
    ProvisioningTaskFrame,
    ProvisioningHolderService,
    ProvisioningTaskViewService,
    ProvisioningGrantPlanner,
    ProvisioningGrantBatchService,
    GrantBatchTasksService,
    ProvisioningGrantWriter,
    ProvisioningGrantTaskService,
    ProvisioningReplacementService,
    ProvisioningPurchaseRefusal,
    ProvisioningGrantService,
    ProvisioningService,
    InPlaceSwitchCompletion,
    ProvisioningGrantCompletion,
    ProvisioningEvidenceFilesService,
    ProvisioningDecisionService,
    ProvisioningCancellationService,
    ProvisioningFailureService,
    ProvisioningTaskReasonRepo,
    RevocationListeners,
    RevocationTaskFactory,
    RevocationRecorder,
    RevocationOpeningQuery,
    RevocationService,
    RevocationWithdrawalService,
    ForRevocationWithdrawalService,
    RevocationCompletionService,
    RevocationEndingService,
    ProvisioningK1ChecklistRepo,
    ProvisioningK1Checklist,
    RevocationLeaverAlert,
    RevocationAftermath,
    RecordedRevocationCompletionService,
    RevocationReadRepo,
    RevocationViewService,
    OpenGrantTaskRepo,
    OpenGrantTaskService,
    OrdinaryCompletedTasksRepo,
    ExpiryReminderRepo,
    ExpiryReminderService,
    ExpiryReminderSweeper,
    ExpiryRenewalWindowRepo,
    ExpiryRenewalWindowService,
    ExpiryRenewalWindowSweeper,
    ExpiryRevocationRepo,
    ExpiryRevocationService,
    ExpiryRevocationSweeper,
    RoleRightEndService,
    RoleRightEndSweeper,
    ProvisioningExtensionService,
    ExpiryQueueRepo,
    ExpiryQueueService,
    SaasIssueRepo,
    SaasIssueOpenWorkReader,
    SaasIssueFactsRepo,
    SaasIssueCalendar,
    SaasIssueActingService,
    SaasIssueNotifier,
    SaasIssueService,
    SaasIssueHandlingService,
    SaasIssueEvidenceTrail,
    SaasIssueEvidenceReadListener,
    SaasIssueViewService,
    SaasIssueSweepService,
    SaasIssueSweeper,
    SaasIssueEvidenceRetentionService,
    SaasIssueEvidenceRetentionJob,
    MySoftwareRepo,
    MySoftwareService,
    SubscriptionRenewalLinesFactsService,
    SubscriptionRenewalAutoService,
    SubscriptionRenewalLinesService,
    KpiMissedAdjustmentService,
    SubscriptionRenewalKpiService,
    SubscriptionRenewalAutoRepo,
    SubscriptionRenewalSeatRepo,
    RenewalPeopleLock,
    RenewalSavingsRepo,
    RenewalSavingsService,
    RenewalPartiesService,
    RenewalRankingService,
    RenewalSeatsNeededService,
    RenewalNotifier,
    RenewalRecordTrail,
    RenewalRecordService,
    RenewalOutcomeTrail,
    SubscriptionRenewalEvidenceReadListener,
    RenewalOutcomeService,
    RenewalAlertsService,
    WorkspaceAdminAlertService,
    RenewalDeadlineService,
    RenewalViewService,
    SubscriptionRenewalSweepService,
    SubscriptionRenewalSweeper,
    RenewalFinancialContributions,
    RenewalUsageContributions,
    DashboardFactsRepo,
    DashboardFactsService,
    LicenseKeyRepo,
    LicenseKeyRevealQuotaRepo,
    LicenseKeyService,
    LicenseKeyEvidenceReadListener,
    SeatPurchaseEvidenceReadListener,
    LicenseLotKeyImportService,
    LicenseLotCreateService,
    LicenseKeyImportSettingsService,
    LicenseKeyAssignmentService,
    {
      provide: LicenseKeyCipher,
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvironmentVariables, true>) => {
        const currentKeyId = config.get('LICENSE_KEY_VAULT_KEY_ID', { infer: true });

        return new LicenseKeyCipher({
          currentKeyId,
          keys: {
            ...parsePreviousVaultKeys(config.get('LICENSE_KEY_VAULT_PREVIOUS_KEYS', { infer: true })),
            [currentKeyId]: config.get('LICENSE_KEY_VAULT_KEY', { infer: true }),
          },
          fingerprintPepper: config.get('LICENSE_KEY_FINGERPRINT_PEPPER', { infer: true }),
        });
      },
    },
    // The extension points licensing opens (public/licensing.extension-points.ts): requests binds the gate.
    GrantRequestGateHook,
    LicensingApi,
    LicensingDashboardApi,
    LicensingGhostSeatApi,
    LicensingUsageApi,
    UsageFactsRepo,
    RuleSeatsFactsService,
    RuleSeatsRepo,
    SharedPoolVacancyService,
    LicensingOpenGrantsApi,
    LicensingPoolStockApi,
    LicensingRenewalApi,
    LicensingSeatBaselineApi,
    DeviceActivationRepo,
    DeviceActivationService,
    DeviceActivationCloseService,
    DeviceActivationQueryService,
    LicensingDeviceActivationApi,
    GhostSeatRevocationOverdueRepo,
    GhostSeatRevocationOverdueService,
    RevocationOverduePeopleService,
    GhostSeatRevocationOverdueJob,
  ],
  // Other modules read through the facade and bind the extension points; the capability services and the repos stay private.
  exports: [
    LicensingApi,
    LicensingDashboardApi,
    LicensingGhostSeatApi,
    LicensingUsageApi,
    LicensingOpenGrantsApi,
    LicensingPoolStockApi,
    LicensingSeatMonthFacadeModule,
    LicensingRenewalApi,
    LicensingSeatBaselineApi,
    LicensingDeviceActivationApi,
    GrantRequestGateHook,
    RevocationListeners,
    DepartureReminderHook,
    RenewalHoldHook,
    SeatBaselineClosedListeners,
    RenewalFinancialContributions,
    RenewalUsageContributions,
  ],
})
export class LicensingModule {}
