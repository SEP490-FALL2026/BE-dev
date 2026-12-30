import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AccountRateLimitModule } from '../../infrastructure/security/account-rate-limit.module';
import { CatalogModule } from '../catalog/catalog.module';
import { IdentityAccessFacadeModule } from '../identity-access/identity-access-facade.module';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { AuditModule } from '../audit/audit.module';
import { OperatingParametersModule } from '../operating-parameters/operating-parameters.module';
import { OrganizationModule } from '../organization/organization.module';
import { BudgetsModule } from '../budgets/budgets.module';
import { BudgetsReadFacadeModule } from '../budgets/budgets-read-facade.module';
import { FinanceModule } from '../finance/finance.module';
import { LicensingModule } from '../licensing/licensing.module';
import { OptimizationDecisionFactsFacadeModule } from '../optimization/optimization-decision-facts-facade.module';
import { RequestsModule } from '../requests/requests.module';
import { HttpAiServiceClient } from './ai-service/ai-service-client.service';
import { AiServiceClients } from './ai-service/ai-service-clients.service';
import { aiServiceSettingsFrom } from './ai-service/ai-service-environment.policy';
import { SimulatedAiServiceClient } from './ai-service/ai-service-simulated-client.service';
import { AiServiceClient } from './ai-service/ai-service.types';
import { CeilingDocumentReadingService } from './ceiling-document/ceiling-document-reading.service';
import { AnalysisInvocationService } from './decision-analysis-model/analysis-invocation.service';
import { AnalysisModelViewService } from './decision-analysis-model/analysis-model-view.service';
import { AnalysisClock } from './decision-analysis-model/analysis-clock.service';
import { AnalysisRunService, InvoiceWorkConsumer } from './decision-analysis-model/analysis-run.job';
import { AnalysisWorkService } from './decision-analysis-model/analysis-work.service';
import { DecisionAnalysisFeedbackRepo } from './decision-analysis/decision-analysis-feedback.repo';
import { DecisionAnalysisFeedbackService } from './decision-analysis/decision-analysis-feedback.service';
import { DecisionAnalysisInputsService } from './decision-analysis/decision-analysis-inputs.service';
import { DecisionAnalysisModelPort } from './decision-analysis/decision-analysis-model.types';
import { DecisionAnalysisReadRepo } from './decision-analysis/decision-analysis-read.repo';
import { DecisionAnalysisService } from './decision-analysis/decision-analysis.service';
import { AnalysisFactsService } from './decision-analysis/facts/analysis-facts.service';
import { InvoiceReadingInvocationService } from './invoice-reading/invoice-reading-invocation.service';
import { InvoiceReadingRunService } from './invoice-reading/invoice-reading-run.service';
import { InvoiceReadingService } from './invoice-reading/invoice-reading.service';
import { InvoicePrefillService } from './invoice-reading/prefill/invoice-prefill.service';
import { InvoiceReconciliationService } from './invoice-reconciliation/invoice-reconciliation.service';
import { InvoiceReconciliationSnapshotListener } from './invoice-reconciliation/invoice-reconciliation-snapshot.listener';
import { InvoiceSellerNameListener } from './invoice-reconciliation/invoice-seller-name.listener';
import { InvocationContentQueryService } from './invocation-content/invocation-content-query.service';
import { AiInvocationContentRepo } from './invocation/invocation-content.repo';
import { AiInvocationHistoryStore } from './invocation/invocation-history-store.types';
import { AiInvocationRepo } from './invocation/invocation.repo';
import { ProviderModeService } from './invocation/provider-mode.service';
import { RequestAnalysisRepo } from './invocation/request-analysis.repo';
import { InvoiceReadingRepo } from './invocation/invoice-reading.repo';

/** AI decision analysis, invoice reading, Finance reconciliation and protected invocation history. */
@Module({
  imports: [
    DatabaseModule,
    CatalogModule,
    IdentityAccessFacadeModule,
    AccountRateLimitModule,
    AuditModule,
    OperatingParametersModule,
    OrganizationModule,
    RequestsModule,
    FinanceModule,
    BudgetsModule,
    BudgetsReadFacadeModule,
    LicensingModule,
    OptimizationDecisionFactsFacadeModule,
  ],
  providers: [
    AiInvocationRepo,
    ProviderModeService,
    RequestAnalysisRepo,
    InvoiceReadingRepo,
    InvoiceReadingInvocationService,
    InvoiceReadingRunService,
    InvoicePrefillService,
    InvoiceReadingService,
    CeilingDocumentReadingService,
    { provide: InvoiceWorkConsumer, useExisting: InvoiceReadingRunService },
    AiInvocationContentRepo,
    { provide: AiInvocationHistoryStore, useExisting: AiInvocationContentRepo },
    InvocationContentQueryService,
    InvoiceReconciliationService,
    InvoiceReconciliationSnapshotListener,
    InvoiceSellerNameListener,
    AnalysisClock,
    AnalysisInvocationService,
    AnalysisRunService,
    AnalysisWorkService,
    DecisionAnalysisInputsService,
    AnalysisModelViewService,
    { provide: DecisionAnalysisModelPort, useExisting: AnalysisModelViewService },
    DecisionAnalysisFeedbackRepo,
    DecisionAnalysisFeedbackService,
    DecisionAnalysisReadRepo,
    DecisionAnalysisService,
    AnalysisFactsService,
    {
      provide: AiServiceClient,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => new HttpAiServiceClient(aiServiceSettingsFrom((key) => config.get(key))),
    },
    { provide: SimulatedAiServiceClient, useFactory: () => new SimulatedAiServiceClient() },
    AiServiceClients,
  ],
  exports: [
    InvoiceReadingService,
    CeilingDocumentReadingService,
    InvocationContentQueryService,
    InvoiceReconciliationService,
    DecisionAnalysisService,
    DecisionAnalysisFeedbackService,
  ],
})
export class AiAssistModule {}
