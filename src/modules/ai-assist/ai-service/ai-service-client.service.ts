import {
  AiServiceAnswerInvalidError,
  AiServiceNotConfiguredError,
  AiServiceTimeoutError,
  AiServiceUnavailableError,
  AiServiceContextRejectedError,
  AiServiceDocumentUnreadableError,
} from './ai-service.errors';
import { z } from 'zod';
import {
  AI_SERVICE_ERROR_CODES_V2,
  accessRequestAnalysisResponseV2Schema,
  ceilingDecisionResponseV2Schema,
  invoiceExtractionResponseV2Schema,
  type AccessRequestAnalysisRequestV2,
  type AccessRequestAnalysisResponseV2,
  type CeilingDecisionRequestV2,
  type CeilingDecisionResponseV2,
  type InvoiceExtractionRequestV2,
  type InvoiceExtractionResponseV2,
} from './ai-contract-v2.types';
import { AiServiceClient, type AiServiceSettings, type FetchLike, STUB_MODEL_ID } from './ai-service.types';

/** How long the client waits before the one retry of a busy, loading or failing service (design 4.4). */
const RETRY_BACKOFF_MS = 2_000;
/** Busy (429), loading (503) and a model error (500) are tried once more; another refusal is final. */
const RETRIED_STATUSES: ReadonlySet<number> = new Set([429, 500, 503]);
const KNOWN_CODES_V2: ReadonlySet<string> = new Set(AI_SERVICE_ERROR_CODES_V2);

type ServiceRequest = AccessRequestAnalysisRequestV2 | InvoiceExtractionRequestV2 | CeilingDecisionRequestV2;

export interface HttpAiServiceClientOptions {
  fetch?: FetchLike;
  /** Waits `ms`, or rejects when `signal` aborts first. */
  sleep?: (ms: number, signal: AbortSignal) => Promise<void>;
}

/** The signal of one call and why it stopped: the deadline of the client, or the caller (the process stopping). */
interface Call {
  signal: AbortSignal;
  stopped(): AiServiceUnavailableError | AiServiceTimeoutError;
}

/** One try: the answer, or how it failed and whether a second try may help. */
type Attempt =
  | { kind: 'answer'; body: string }
  | {
      kind: 'failed';
      error: AiServiceUnavailableError | AiServiceTimeoutError | AiServiceDocumentUnreadableError;
      retry: boolean;
    };

function abortableSleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new Error('The wait before the retry was stopped.'));
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    function onAbort(): void {
      clearTimeout(timer);
      reject(new Error('The wait before the retry was stopped.'));
    }
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

/** The code of the contract in an error body, or null: a text that is not one of the codes is never kept (it could carry data). */
function serviceCodeOf(body: string, knownCodes: ReadonlySet<string>): string | null {
  try {
    const code: unknown = (JSON.parse(body) as { error?: { code?: unknown } } | null)?.error?.code;

    return typeof code === 'string' && knownCodes.has(code) ? code : null;
  } catch {
    return null;
  }
}

/**
 * The AI service over HTTP (design section 4): `POST` with the bearer token of the service and the invocation id as
 * `X-Request-Id`, the global `fetch`, and one deadline for the whole call — the retry included — so a run ends before it is taken for
 * stuck. 429, 500 and 503 and a connection that could not be made are tried once more after two seconds; any other refusal, an
 * answer outside the contract and a 504 are final. Nothing it throws carries the token, the address or a body.
 */
export class HttpAiServiceClient extends AiServiceClient {
  private readonly fetchImpl: FetchLike;
  private readonly sleep: (ms: number, signal: AbortSignal) => Promise<void>;

  constructor(
    private readonly settings: AiServiceSettings | null,
    options: HttpAiServiceClientOptions = {},
  ) {
    super();
    this.fetchImpl = options.fetch ?? ((url, init) => fetch(url, init));
    this.sleep = options.sleep ?? abortableSleep;
  }

  configured(): boolean {
    return this.settings !== null;
  }

  override async warmup(signal: AbortSignal): Promise<void> {
    if (!this.settings) return;
    const response = await this.fetchImpl(`${this.settings.baseUrl.replace(/\/+$/, '')}/v1/warmup`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.settings.token}` },
      signal,
    });
    await response.body?.cancel();
  }

  async analyzeAccessRequest(
    request: AccessRequestAnalysisRequestV2,
    signal: AbortSignal,
  ): Promise<AccessRequestAnalysisResponseV2> {
    const body = await this.send(request, signal, '/v2/analyses/access-request');
    return this.answerOf(body, request.invocationId, accessRequestAnalysisResponseV2Schema);
  }

  async readInvoice(request: InvoiceExtractionRequestV2, signal: AbortSignal): Promise<InvoiceExtractionResponseV2> {
    const body = await this.send(request, signal, '/v2/extractions/invoice');
    return this.answerOf(body, request.invocationId, invoiceExtractionResponseV2Schema);
  }

  async readCeilingDecision(
    request: CeilingDecisionRequestV2,
    signal: AbortSignal,
  ): Promise<CeilingDecisionResponseV2> {
    const body = await this.send(request, signal, '/v2/extractions/ceiling-decision');
    return this.answerOf(body, request.invocationId, ceilingDecisionResponseV2Schema);
  }

  private async send(request: ServiceRequest, signal: AbortSignal, path: string): Promise<string> {
    if (this.settings === null) throw new AiServiceNotConfiguredError();
    const combined = AbortSignal.any([signal, AbortSignal.timeout(this.settings.timeoutMs)]);
    const call: Call = {
      signal: combined,
      stopped: () => {
        const reason: unknown = combined.reason;
        return reason instanceof DOMException && reason.code === DOMException.TIMEOUT_ERR
          ? new AiServiceTimeoutError()
          : new AiServiceUnavailableError(null, null);
      },
    };
    return this.post(this.settings, request, call, path);
  }

  /** The body of a 200, after at most one retry. */
  private async post(settings: AiServiceSettings, request: ServiceRequest, call: Call, path: string): Promise<string> {
    let attempt = await this.attempt(settings, request, call, path);
    if (attempt.kind === 'failed' && attempt.retry) {
      try {
        await this.sleep(RETRY_BACKOFF_MS, call.signal);
      } catch {
        throw call.stopped();
      }
      attempt = await this.attempt(settings, request, call, path);
    }
    if (attempt.kind === 'failed') throw attempt.error;

    return attempt.body;
  }

  private async attempt(
    settings: AiServiceSettings,
    request: ServiceRequest,
    call: Call,
    path: string,
  ): Promise<Attempt> {
    let status: number;
    let body: string;
    try {
      const response = await this.fetchImpl(`${settings.baseUrl.replace(/\/+$/, '')}${path}`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${settings.token}`,
          'Content-Type': 'application/json',
          'X-Request-Id': request.invocationId,
        },
        body: JSON.stringify(request),
        signal: call.signal,
      });
      status = response.status;
      body = await response.text();
    } catch {
      // A refused connection, DNS or a reset is tried once more; the deadline or the caller stopping is final.
      if (call.signal.aborted) return { kind: 'failed', error: call.stopped(), retry: false };

      return { kind: 'failed', error: new AiServiceUnavailableError(null, null), retry: true };
    }

    return this.classify(status, body, path);
  }

  private classify(status: number, body: string, path: string): Attempt {
    if (status === 200) return { kind: 'answer', body };
    if (status === 504) return { kind: 'failed', error: new AiServiceTimeoutError(), retry: false };
    const code = serviceCodeOf(body, KNOWN_CODES_V2);
    if (status === 400 || status === 413) {
      return { kind: 'failed', error: new AiServiceContextRejectedError(status, code), retry: false };
    }
    if (
      (path === '/v2/extractions/invoice' || path === '/v2/extractions/ceiling-decision') &&
      status === 422 &&
      code === 'DOCUMENT_UNREADABLE'
    ) {
      return { kind: 'failed', error: new AiServiceDocumentUnreadableError(), retry: false };
    }

    return {
      kind: 'failed',
      error: new AiServiceUnavailableError(status, code),
      retry: RETRIED_STATUSES.has(status),
    };
  }

  private answerOf<T extends { invocationId: string; modelId: string }>(
    body: string,
    invocationId: string,
    schema: z.ZodType<T>,
  ): T {
    let document: unknown;
    try {
      document = JSON.parse(body);
    } catch {
      throw new AiServiceAnswerInvalidError('NOT_JSON');
    }
    const answer = schema.safeParse(document);
    if (!answer.success) throw new AiServiceAnswerInvalidError('SHAPE');
    if (answer.data.invocationId.toLowerCase() !== invocationId.toLowerCase()) {
      throw new AiServiceAnswerInvalidError('OTHER_INVOCATION');
    }
    // A stub answer is not a model answer (QĐ-102f): never recorded as MODEL, so never shown without the simulation label.
    if (answer.data.modelId === STUB_MODEL_ID) throw new AiServiceUnavailableError(200, null);

    return answer.data;
  }
}
