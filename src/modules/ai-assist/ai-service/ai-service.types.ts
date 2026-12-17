import type {
  AccessRequestAnalysisRequestV2,
  AccessRequestAnalysisResponseV2,
  CeilingDecisionRequestV2,
  CeilingDecisionResponseV2,
  InvoiceExtractionRequestV2,
  InvoiceExtractionResponseV2,
} from './ai-contract-v2.types';

export const STUB_MODEL_ID = 'stub';

/** Where the AI service is and how long one call may take; null when no AI service is configured. */
export interface AiServiceSettings {
  baseUrl: string;
  token: string;
  timeoutMs: number;
}

export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

/**
 * Where the answers of a call come from (operating parameter `AI_PROVIDER_MODE`, QĐ-102f): the AI service, or the simulation that
 * calls no model. A call keeps the mode it was made in until it ends.
 */
export const AI_PROVIDER_MODES = ['MODEL', 'SIMULATED'] as const;
export type AiProviderMode = (typeof AI_PROVIDER_MODES)[number];

/**
 * The AI service for decision analysis and invoice extraction. It answers a call or throws one of `ai-service.errors.ts`; it never falls back to another
 * provider: the caller records failures.
 */
export abstract class AiServiceClient {
  /** False when no AI service is configured: the feature answers that it is unavailable and sends nothing. */
  abstract configured(): boolean;

  warmup(signal: AbortSignal): Promise<void> {
    return signal.aborted ? Promise.reject(new Error('Warm-up was cancelled.')) : Promise.resolve();
  }

  abstract analyzeAccessRequest(
    request: AccessRequestAnalysisRequestV2,
    signal: AbortSignal,
  ): Promise<AccessRequestAnalysisResponseV2>;

  abstract readInvoice(request: InvoiceExtractionRequestV2, signal: AbortSignal): Promise<InvoiceExtractionResponseV2>;

  abstract readCeilingDecision(
    request: CeilingDecisionRequestV2,
    signal: AbortSignal,
  ): Promise<CeilingDecisionResponseV2>;
}
