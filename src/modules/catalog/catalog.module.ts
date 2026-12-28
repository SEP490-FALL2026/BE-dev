import { CatalogPricingFacadeModule } from './catalog-pricing-facade.module';
import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { ObjectStorageModule } from '../../infrastructure/object-storage/object-storage.module';
import { AuditModule } from '../audit/audit.module';
import { FinanceModule } from '../finance/finance.module';
import { IdentityAccessFacadeModule } from '../identity-access/identity-access-facade.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { OperatingParametersModule } from '../operating-parameters/operating-parameters.module';
import { OrganizationModule } from '../organization/organization.module';
import { CatalogApi } from './public/catalog.api';
import { CatalogContractApi } from './public/catalog-contract.api';
import { CatalogPlanTermsApi } from './public/catalog-plan-terms.api';
import { CatalogResponsibilityApi } from './public/catalog-responsibility.api';
import { LicenseLotStockApi } from './public/license-lot-stock.api';
import { EvidenceReadAccess, SeatBaselinePhaseHook, SeatOccupancyHook } from './public/catalog.extension-points';
import { ApplicationIntakeController } from './application-intake/application-intake.controller';
import { ApplicationIntakeService } from './application-intake/application-intake.service';
import { ApplicationFactsService } from './catalog-entry/application-facts.service';
import { ApplicationRetirementController } from './application-retirement/application-retirement.controller';
import { ApplicationResponsibilityController } from './application-responsibility/application-responsibility.controller';
import { ApplicationResponsibilityService } from './application-responsibility/application-responsibility.service';
import { ResponsibilityHandoverService } from './application-responsibility/responsibility-handover.service';
import { ApplicationRetirementRepo } from './application-retirement/application-retirement.repo';
import { ApplicationRetirementService } from './application-retirement/application-retirement.service';
import { ApplicationRepo } from './catalog-entry/application.repo';
import { ApplicationListService } from './catalog-entry/application-list.service';
import { ApplicationWriteGuards } from './catalog-entry/application-write-guards.service';
import { ApplicationService } from './catalog-entry/application.service';
import { ApplicationPlans } from './catalog-entry/application-plans.types';
import { ApplicationViewService } from './catalog-entry/application-view.service';
import { ApplicationVendorLinkService } from './catalog-entry/application-vendor-link.service';
import { ApplicationsController } from './catalog-entry/applications.controller';
import { ContractQueryService } from './contract/contract-query.service';
import { ContractSubscriptionRepo } from './contract/contract-subscription.repo';
import { ContractSubscriptionService } from './contract/contract-subscription.service';
import { ContractSubscriptionsController } from './contract/contract-subscriptions.controller';
import { ContractRepo } from './contract/contract.repo';
import { ContractService } from './contract/contract.service';
import { ContractsController } from './contract/contracts.controller';
import { DocumentExpirySweeper } from './contract/document-expiry.job';
import { DocumentRepo } from './contract/document.repo';
import { DocumentService } from './contract/document.service';
import { DocumentsController } from './contract/documents.controller';
import { FunctionalGroupFactsService } from './functional-group/functional-group-facts.service';
import { FunctionalGroupRepo } from './functional-group/functional-group.repo';
import { FunctionalGroupService } from './functional-group/functional-group.service';
import { FunctionalGroupsController } from './functional-group/functional-groups.controller';
import { PlanFactsService } from './plan/plan-facts.service';
import { PlanUsageRepo } from './plan/plan-usage.repo';
import { PlanWorkspaceService } from './plan/plan-workspace.service';
import { VendorAdminMinimumService } from './plan/vendor-admin/vendor-admin-minimum.service';
import { VendorAdminRolesService } from './plan/vendor-admin/vendor-admin-roles.service';
import { PlanRepo } from './plan/plan.repo';
import { PlanService } from './plan/plan.service';
import { PlansController } from './plan/plans.controller';
import { PlanTermsController } from './plan-terms/plan-terms.controller';
import { PlanTermsRepo } from './plan-terms/plan-terms.repo';
import { PlanTermsService } from './plan-terms/plan-terms.service';
import { CatalogNotificationNamesListener } from './requestable-software/catalog-notification-names.listener';
import { RequestableSoftwareController } from './requestable-software/requestable-software.controller';
import { RequestableSoftwareRepo } from './requestable-software/requestable-software.repo';
import { RequestableSoftwareService } from './requestable-software/requestable-software.service';
import { ProvisioningEvidenceDocumentService } from './contract/provisioning-evidence-document.service';
import { EvidenceDocumentService } from './contract/contract-evidence.service';
import { EvidenceExpiryService } from './contract/evidence/evidence-expiry.service';
import { EvidenceFileQueryService } from './contract/evidence/contract-evidence-query.service';
import { EvidenceFilesController } from './contract/evidence/evidence-files.controller';
import { SeatTargetService } from './subscription/seat-target.service';
import { SubscriptionFactsService } from './subscription/subscription-facts.service';
import { SubscriptionNoticeService } from './subscription/subscription-notice.service';
import { SubscriptionPeriodService } from './subscription/period/subscription-period.service';
import { SubscriptionPeriodApi } from './public/subscription-period.api';
import { SubscriptionSeatIncreaseService } from './subscription/seat-increase/subscription-seat-increase.service';
import { SubscriptionGrantingRepo } from './subscription/subscription-granting.repo';
import { SubscriptionChangeGuard } from './subscription/subscription-change-guard.service';
import { SubscriptionChangeService } from './subscription/subscription-change.service';
import { SubscriptionService } from './subscription/subscription.service';
import { SubscriptionPoolService } from './subscription/pool/subscription-pool.service';
import { SubscriptionPricingService } from './subscription/subscription-pricing.service';
import { SubscriptionPriceService } from './subscription/price/subscription-price.service';
import { SubscriptionViewService } from './subscription/subscription-view.service';
import { SubscriptionWindowsService } from './subscription/subscription-windows.service';
import { LicenseLotStockService } from './license-lot/license-lot-stock.service';
import { SubscriptionsController } from './subscription/subscriptions.controller';
import { SubscriptionResponsibleController } from './subscription/responsible/subscription-responsible.controller';
import { SubscriptionResponsibleService } from './subscription/responsible/subscription-responsible.service';
import { VendorDictionaryController } from './vendor-dictionary/vendor-dictionary.controller';
import { VendorDictionaryFactsService } from './vendor-dictionary/vendor-dictionary-facts.service';
import { VendorDictionaryRepo } from './vendor-dictionary/vendor-dictionary.repo';
import { VendorDictionaryService } from './vendor-dictionary/vendor-dictionary.service';
import { VendorProposalIntakeService } from './vendor-dictionary/vendor-proposal-intake.service';
import { VendorProposalRepo } from './vendor-dictionary/vendor-proposal.repo';
import { VendorProposalService } from './vendor-dictionary/vendor-proposal.service';
import { VendorRecognitionService } from './vendor-dictionary/vendor-recognition.service';
import { VendorRecordService } from './vendor/vendor-record.service';
import { VendorFactsService } from './vendor/vendor-facts.service';
import { VendorQueryService } from './vendor/vendor-query.service';
import { VendorTaxService } from './vendor/vendor-tax.service';
import { VendorsController } from './vendor/vendors.controller';
import { VendorRepo } from './vendor/vendor.repo';
import { WorkspaceApi } from './public/workspace.api';
import { WorkspaceAdminsService } from './workspace/workspace-admins.service';
import { WorkspaceForSubscriptionService } from './workspace/workspace-for-subscription.service';
import { WorkspaceResponsibleService } from './workspace/workspace-responsible.service';
import { WorkspaceService } from './workspace/workspace.service';
import { WorkspaceRepo } from './workspace/workspace.repo';
import { EmergencySeatRepo } from './workspace/emergency-seat/emergency-seat.repo';
import { EmergencySeatFactsService } from './workspace/emergency-seat/emergency-seat-facts.service';
import { EmergencySeatWriter } from './workspace/emergency-seat/emergency-seat-writer.service';
import { EmergencySeatRenewalService } from './workspace/emergency-seat/emergency-seat-renewal.service';
import { WorkspaceEmergencySeatService } from './workspace/emergency-seat/workspace-emergency-seat.service';
import { LicenseLotLockService } from './license-lot/license-lot-lock.service';
import { LicenseLotCreateService } from './license-lot/license-lot-create.service';
import { LicenseLotPriceService } from './license-lot/license-lot-price.service';
import { LicenseLotResponsibleService } from './license-lot/license-lot-responsible.service';
import { LicenseLotViewService } from './license-lot/license-lot-view.service';
import { SubscriptionLotResponsibleService } from './subscription/responsible/subscription-lot-responsible.service';
import { LicenseLotService } from './license-lot/license-lot.service';
import { LicenseLotsController } from './license-lot/license-lots.controller';
import { LicenseLotRepo } from './license-lot/license-lot.repo';
import { LicenseLotApi } from './public/license-lot.api';
import { SeatLedgerRepo } from './subscription-line/ledger/seat-ledger.repo';
import { SeatLedgerService } from './subscription-line/ledger/seat-ledger.service';
import { SeatPurchaseRepo } from './subscription-line/purchase/seat-purchase.repo';
import { SeatPurchaseService } from './subscription-line/purchase/seat-purchase.service';
import { SubscriptionLineSeatsService } from './subscription-line/subscription-line-seats.service';
import { SeatChangeQueryService } from './subscription-line/seat-change-query.service';
import { SubscriptionLineService } from './subscription-line/subscription-line.service';
import { SubscriptionLineCorrectionService } from './subscription-line/correction/subscription-line-correction.service';
import { SubscriptionLineSeatsController } from './subscription-line/correction/subscription-line-seats.controller';
import { SubscriptionLinesController } from './subscription-line/subscription-lines.controller';
import { SubscriptionPeriodLinesService } from './subscription-line/subscription-period-lines.service';
import { SubscriptionMultiLineService } from './subscription/lines/subscription-lines.service';
import { SeatLedgerApi } from './public/seat-ledger.api';
import { WorkspaceViewService } from './workspace/workspace-view.service';
import { WorkspacesController } from './workspace/workspaces.controller';

/**
 * The catalog context (C1, G3 part): the shared vendor dictionary, the application catalog and its vendors and
 * functional groups, plans and their terms, subscriptions, contracts and their files. It
 * exports only the facade `CatalogApi`, which `licensing` imports; the HTTP controllers live in the module itself
 * because no worker or command imports `catalog` (ADR-0013) — a separate HTTP module is made when one does.
 */
@Module({
  imports: [
    CatalogPricingFacadeModule,
    DatabaseModule,
    AuditModule,
    OrganizationModule,
    IdentityAccessFacadeModule,
    FinanceModule,
    OperatingParametersModule,
    NotificationsModule,
    ObjectStorageModule,
  ],
  controllers: [
    LicenseLotsController,
    VendorDictionaryController,
    ApplicationsController,
    ApplicationIntakeController,
    FunctionalGroupsController,
    PlansController,
    PlanTermsController,
    VendorsController,
    SubscriptionsController,
    SubscriptionLinesController,
    SubscriptionLineSeatsController,
    SubscriptionResponsibleController,
    WorkspacesController,
    ApplicationRetirementController,
    ApplicationResponsibilityController,
    ContractsController,
    ContractSubscriptionsController,
    DocumentsController,
    EvidenceFilesController,
    RequestableSoftwareController,
  ],
  providers: [
    ApplicationResponsibilityService,
    ResponsibilityHandoverService,
    PlanTermsService,
    PlanTermsRepo,
    VendorDictionaryService,
    VendorRecognitionService,
    VendorProposalService,
    VendorDictionaryRepo,
    VendorProposalRepo,
    VendorDictionaryFactsService,
    VendorProposalIntakeService,
    VendorRecordService,
    VendorRepo,
    FunctionalGroupService,
    FunctionalGroupRepo,
    FunctionalGroupFactsService,
    ApplicationWriteGuards,
    ApplicationService,
    ApplicationIntakeService,
    ApplicationViewService,
    ApplicationListService,
    ApplicationVendorLinkService,
    ApplicationRepo,
    ApplicationFactsService,
    PlanService,
    PlanWorkspaceService,
    WorkspaceService,
    WorkspaceAdminsService,
    WorkspaceResponsibleService,
    WorkspaceViewService,
    WorkspaceForSubscriptionService,
    WorkspaceRepo,
    EmergencySeatRepo,
    EmergencySeatFactsService,
    EmergencySeatWriter,
    EmergencySeatRenewalService,
    WorkspaceEmergencySeatService,
    SubscriptionLineSeatsService,
    SubscriptionLineService,
    SubscriptionLineCorrectionService,
    SeatChangeQueryService,
    SubscriptionPeriodLinesService,
    SubscriptionMultiLineService,
    SubscriptionLotResponsibleService,
    LicenseLotRepo,
    LicenseLotLockService,
    LicenseLotService,
    LicenseLotCreateService,
    LicenseLotPriceService,
    LicenseLotViewService,
    LicenseLotStockService,
    LicenseLotResponsibleService,
    LicenseLotApi,
    LicenseLotStockApi,
    SeatLedgerRepo,
    SeatLedgerService,
    SeatPurchaseRepo,
    SeatPurchaseService,
    SeatLedgerApi,
    WorkspaceApi,
    VendorAdminRolesService,
    VendorAdminMinimumService,
    PlanRepo,
    PlanUsageRepo,
    VendorFactsService,
    VendorQueryService,
    VendorTaxService,
    PlanFactsService,
    // the application names the plans it reads (catalog-entry/application-plans.types.ts); the plans answer
    { provide: ApplicationPlans, useExisting: PlanFactsService },
    SubscriptionChangeGuard,
    SubscriptionChangeService,
    SubscriptionResponsibleService,
    SubscriptionService,
    SubscriptionPoolService,
    SubscriptionSeatIncreaseService,
    SubscriptionPricingService,
    SubscriptionPriceService,
    SubscriptionGrantingRepo,
    SubscriptionViewService,
    SubscriptionNoticeService,
    SubscriptionWindowsService,
    SubscriptionPeriodService,
    SeatTargetService,
    ProvisioningEvidenceDocumentService,
    EvidenceDocumentService,
    EvidenceExpiryService,
    EvidenceFileQueryService,
    EvidenceReadAccess,
    SeatOccupancyHook,
    SeatBaselinePhaseHook,
    ContractRepo,
    ContractService,
    ContractQueryService,
    ContractSubscriptionRepo,
    ContractSubscriptionService,
    DocumentRepo,
    DocumentService,
    DocumentExpirySweeper,
    SubscriptionFactsService,
    ApplicationRetirementRepo,
    ApplicationRetirementService,
    CatalogApi,
    CatalogPlanTermsApi,
    CatalogContractApi,
    CatalogResponsibilityApi,
    SubscriptionPeriodApi,
    RequestableSoftwareRepo,
    RequestableSoftwareService,
    // Names an application, a plan and a subscription in a notification sentence: added to the name sources of `notifications` when the module starts.
    CatalogNotificationNamesListener,
  ],
  // The facade licensing reads the seat targets through (ADR-0013), and the hook licensing binds its reader of occupied seats to
  // (`public/catalog.extension-points.ts`), and the facade the hand-over of an IT Admin who leaves moves their subscriptions and applications through
  // (`public/catalog-responsibility.api.ts`), and the facade `usage` reads the applications of a contract through (`public/catalog-contract.api.ts`), and the facade licensing reads and locks the lots of licenses through (`public/license-lot.api.ts`); the capability services and repos stay private.
  exports: [
    CatalogApi,
    WorkspaceApi,
    EvidenceReadAccess,
    CatalogPlanTermsApi,
    CatalogContractApi,
    CatalogResponsibilityApi,
    LicenseLotApi,
    LicenseLotStockApi,
    SeatLedgerApi,
    SubscriptionPeriodApi,
    SeatOccupancyHook,
    SeatBaselinePhaseHook,
  ],
})
export class CatalogModule {}
