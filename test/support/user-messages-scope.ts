import { ROUTE_ERROR_CODES_REQUESTS } from './openapi-example-route-codes-requests';
import { ROUTE_ERROR_CODES_REQUESTS_SPEND } from './openapi-example-route-codes-requests-spend';

/** Cross-cutting error codes translated on every route when `Accept-Language: vi` or header is absent. */
export const COMMON_ERROR_CODES: readonly string[] = [
  'AUTHENTICATION_REQUIRED',
  'INVALID_ACCESS_TOKEN',
  'TOKEN_VERIFICATION_UNAVAILABLE',
  'SERVICE_UNAVAILABLE',
  'AUTHORIZATION.FORBIDDEN',
  'VALIDATION_ERROR',
  'HTTP_TOO_MANY_REQUESTS',
  'HTTP_BAD_REQUEST',
  'HTTP_PAYLOAD_TOO_LARGE',
  'HTTP_UNSUPPORTED_MEDIA_TYPE',
  'INTERNAL_SERVER_ERROR',
];

/** Wave-6 added or updated operations whose error codes and success messages are in localized scope. */
export const WAVE6_USER_MESSAGE_OPERATIONS: readonly string[] = [
  'auditActionList',
  'policyDocumentGet',
  'accessRequestTimingSummaryGet',
  'auditEventList',
  'operatingParameterSet',
  'operatingParameterHistory',
  'personalDataExport',
  'deviceUsageCorrectionCreate',
  'employeeHireDateCorrect',
];

/** All operations whose route error codes and success messages must have full vi/en translations in Wave 6. */
export const USER_MESSAGE_SCOPE_OPERATIONS: readonly string[] = Array.from(
  new Set([
    ...WAVE6_USER_MESSAGE_OPERATIONS,
    ...Object.keys(ROUTE_ERROR_CODES_REQUESTS),
    ...Object.keys(ROUTE_ERROR_CODES_REQUESTS_SPEND),
    'aiInvocationContentGet',
    'accessRequestDecisionAnalysisGet',
    'requestTicketDecisionAnalysisGet',
    'accessRequestDecisionAnalysisFeedback',
    'decisionAnalysisList',
    'purchaseInvoiceReadingCreate',
    'purchaseInvoiceReadingGet',
    'policyList',
    'policyGet',
    'policyVersionList',
    'policyStepGet',
    'policyDraftGet',
    'policyDraftPut',
    'policyDraftDelete',
    'policyDraftPublish',
    'policyAcknowledgementCreate',
    'policyAcknowledgementReport',
    'authLogin',
    'authRefresh',
    'authRedeemInvitation',
    'authRequestPasswordReset',
    'authResetPassword',
    'meGet',
    'meChangePassword',
  ]),
).sort();
