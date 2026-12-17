import { setTimeout as delay } from 'node:timers/promises';
import { AiServiceUnavailableError } from './ai-service.errors';
import { simulatedAnalysisAnswer, simulatedCeilingAnswer, simulatedInvoiceAnswer } from './ai-service-simulated.policy';
import type {
  AccessRequestAnalysisRequestV2,
  AccessRequestAnalysisResponseV2,
  CeilingDecisionRequestV2,
  CeilingDecisionResponseV2,
  InvoiceExtractionRequestV2,
  InvoiceExtractionResponseV2,
} from './ai-contract-v2.types';
import { AiServiceClient } from './ai-service.types';

/** Keeps simulated calls visible as pending long enough to see in the UI. */
export const SIMULATED_DELAY_MS = 1_500;

export interface SimulatedAiServiceClientOptions {
  sleep?: (ms: number, signal: AbortSignal) => Promise<void>;
  now?: () => number;
}

const abortableDelay = (ms: number, signal: AbortSignal): Promise<void> => delay(ms, undefined, { signal });

export class SimulatedAiServiceClient extends AiServiceClient {
  private readonly sleep: (ms: number, signal: AbortSignal) => Promise<void>;
  private readonly now: () => number;

  constructor(options: SimulatedAiServiceClientOptions = {}) {
    super();
    this.sleep = options.sleep ?? abortableDelay;
    this.now = options.now ?? (() => performance.now());
  }

  configured(): boolean {
    return true;
  }

  async analyzeAccessRequest(
    request: AccessRequestAnalysisRequestV2,
    signal: AbortSignal,
  ): Promise<AccessRequestAnalysisResponseV2> {
    return simulatedAnalysisAnswer(request, await this.wait(signal));
  }

  async readInvoice(request: InvoiceExtractionRequestV2, signal: AbortSignal): Promise<InvoiceExtractionResponseV2> {
    return simulatedInvoiceAnswer(request, await this.wait(signal));
  }

  async readCeilingDecision(
    request: CeilingDecisionRequestV2,
    signal: AbortSignal,
  ): Promise<CeilingDecisionResponseV2> {
    return simulatedCeilingAnswer(request, await this.wait(signal));
  }

  private async wait(signal: AbortSignal): Promise<number> {
    const started = this.now();
    try {
      await this.sleep(SIMULATED_DELAY_MS, signal);
    } catch {
      throw new AiServiceUnavailableError(null, null);
    }
    if (signal.aborted) throw new AiServiceUnavailableError(null, null);

    return this.now() - started;
  }
}
