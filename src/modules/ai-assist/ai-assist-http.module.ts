import { Module } from '@nestjs/common';
import { AiAssistModule } from './ai-assist.module';
import { DecisionAnalysisController } from './decision-analysis/decision-analysis.controller';
import { InvoiceReadingController } from './invoice-reading/invoice-reading.controller';
import { InvoiceReconciliationController } from './invoice-reconciliation/invoice-reconciliation.controller';
import { InvocationContentController } from './invocation-content/invocation-content.controller';

/** AI-assist controllers are mounted by the API process. */
@Module({
  imports: [AiAssistModule],
  controllers: [
    InvocationContentController,
    InvoiceReconciliationController,
    DecisionAnalysisController,
    InvoiceReadingController,
  ],
})
export class AiAssistHttpModule {}
