import type { RouteErrorStatus } from './openapi-example-manifest';

/** Part of ROUTE_ERROR_CODES (AI summary of the approval queue, `US-15-05`), traced on BE `6e7bb09` plus the working tree (04/11/2026): see openapi-example-manifest.ts. */
export const ROUTE_ERROR_CODES_AI_ASSIST: Readonly<
  Record<string, Partial<Record<RouteErrorStatus, readonly string[]>>>
> = {
  purchaseInvoiceReadingCreate: {
    '403': ['AI.DISABLED'],
    '404': ['INVOICE_READING.DOCUMENT_NOT_FOUND'],
    '422': ['INVOICE_READING.FILE_TOO_LARGE', 'VALIDATION_ERROR'],
    '429': ['AI.RATE_LIMITED'],
    '503': ['AI.PROVIDER_UNAVAILABLE'],
  },
  purchaseInvoiceReadingGet: { '404': ['INVOICE_READING.NOT_FOUND'], '422': ['VALIDATION_ERROR'] },
  aiAccessRequestSummaryCreate: {
    '403': ['AI.DISABLED', 'AI.NO_ASSIGNED_STEPS'],
    '409': ['AI.SOURCE_STALE'],
    '503': ['AI.PROVIDER_UNAVAILABLE'],
  },
  aiAccessRequestSummaryGet: {
    '404': ['AI.NOT_FOUND'],
  },
  aiAccessRequestSummarySource: {
    '403': ['AI.DISABLED'],
  },
  accessRequestDecisionAnalysisGet: {
    '403': ['DECISION_ANALYSIS.NOT_STEP_HOLDER'],
    '404': ['DECISION_ANALYSIS.NOT_FOUND'],
    '422': ['DECISION_ANALYSIS.EMPLOYEE_REQUIRED', 'VALIDATION_ERROR'],
  },
  requestTicketDecisionAnalysisGet: {
    '403': ['DECISION_ANALYSIS.NOT_STEP_HOLDER'],
    '404': ['DECISION_ANALYSIS.NOT_FOUND'],
    '422': ['VALIDATION_ERROR'],
  },
  accessRequestDecisionAnalysisFeedback: {
    '403': ['DECISION_ANALYSIS.NOT_STEP_HOLDER'],
    '404': ['DECISION_ANALYSIS.NOT_FOUND'],
    '422': ['DECISION_ANALYSIS.EMPLOYEE_REQUIRED', 'VALIDATION_ERROR'],
  },
  decisionAnalysisList: { '422': ['VALIDATION_ERROR'] },
  aiInvocationContentGet: {
    '404': ['AI.NOT_FOUND'],
  },
};
