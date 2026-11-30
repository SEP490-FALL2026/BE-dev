import {
  AI_CONTRACT_VERSION,
  QUEUE_TEXT_LIMITS,
  type QueueRequestItem,
  type QueueSummaryParsed,
  type QueueSummaryServiceRequest,
  type QueueSummaryServiceResponse,
} from './ai-service.types';
import type {
  AccessRequestAnalysisRequestV2,
  AccessRequestAnalysisResponseV2,
  InvoiceExtractionRequestV2,
  InvoiceExtractionResponseV2,
  AnalysisParsedV2,
} from './ai-contract-v2.types';

/**
 * The lines of the simulated source of answers (`AI_PROVIDER_MODE = SIMULATED`): each step of the context written into a fixed
 * Vietnamese template from its own fields, without any model. The lines then go through the same checks of the backend as the
 * lines of a model, so the fixed words of the templates hold no word of advice, decision, claim, number or unit those checks
 * refuse; a source that holds one (a link, advice in the reason, a name such as "RiskLens") loses its line, as it would with a
 * model. Nothing here is filtered beforehand.
 */

/** What an answer of the simulation records in place of a model, so its calls are told apart from those of a model. */
export const SIMULATED_IDENTITY = {
  modelId: 'saas-sentry-simulated',
  modelRevision: 'v1',
  promptVersion: 'simulated-v1',
  schemaVersion: 'aqs-schema-v1',
} as const;

export const SIMULATED_PROMPT_TEXT = '[SIMULATED] Không gọi model.';

const REASON_LEAD = '. Lý do: ';
const CUT_MARK = '…';

const codePoints = (text: string) => [...text].length;

/** The line without its reason: who asks for what on a need step, or the spend step with the placeholder of its cost. */
function headOf(item: QueueRequestItem): string {
  const duration = item.requestedDurationLabel === null ? '' : `, thời hạn ${item.requestedDurationLabel}`;
  if (item.stepKind === 'NEED_APPROVAL') {
    return `${item.beneficiaryDisplayName} đề nghị dùng ${item.softwareName}${duration}`;
  }
  const cost = item.estimatedCostRef === null ? '' : `, chi phí ước tính {{cost:${item.estimatedCostRef}}}`;

  return `Bước duyệt chi ${item.softwareName} cho ${item.beneficiaryDisplayName}${cost}${duration}`;
}

/**
 * The reason in at most `room` code points, its white space read as single spaces: whole when it fits, otherwise its first words
 * and the cut mark. It is cut only between words, never inside a word or a number (a year cut to "20" would be a number the source
 * does not have). Null when it has no word, or when not even its first word fits.
 */
function shortenedReason(reason: string, room: number): string | null {
  const words = reason.split(/\s+/u).filter((word) => word !== '');
  const whole = words.join(' ');
  if (whole === '') return null;
  if (codePoints(whole) <= room) return whole;

  let kept = '';
  for (const word of words) {
    const next = kept === '' ? word : `${kept} ${word}`;
    if (codePoints(next) + codePoints(CUT_MARK) > room) break;
    kept = next;
  }

  return kept === '' ? null : `${kept}${CUT_MARK}`;
}

/**
 * The simulated line of one step, at most 400 code points. The longest fixed text (both names at 120, the cost placeholder and a
 * 60-character duration) is 363 code points, so the reason always has some room; when even its first word does not fit, the
 * line ends without the reason part.
 */
export function simulatedSummaryOf(item: QueueRequestItem): string {
  const head = headOf(item);
  const reason = shortenedReason(item.reason, QUEUE_TEXT_LIMITS.summary - codePoints(head) - codePoints(REASON_LEAD));

  return reason === null ? head : `${head}${REASON_LEAD}${reason}`;
}

/**
 * The answer of the simulation to one request, in the shape of the contract: one line per step, in the order of the context,
 * `parseStatus` `OK`, no tokens, and `latencyMs` the time it took in whole milliseconds.
 */
export function simulatedQueueAnswer(
  request: QueueSummaryServiceRequest,
  elapsedMs: number,
): QueueSummaryServiceResponse {
  const parsed: QueueSummaryParsed = {
    items: request.context.requests.map((item) => ({
      sourceRef: item.sourceRef,
      stepKind: item.stepKind,
      summary: simulatedSummaryOf(item),
    })),
  };

  return {
    contractVersion: AI_CONTRACT_VERSION,
    invocationId: request.invocationId,
    ...SIMULATED_IDENTITY,
    promptText: SIMULATED_PROMPT_TEXT,
    rawResponse: JSON.stringify(parsed),
    parsed,
    parseStatus: 'OK',
    usage: { promptTokens: 0, completionTokens: 0 },
    latencyMs: Math.max(0, Math.round(elapsedMs)),
  };
}

const foldV2 = (value: string) => value.normalize('NFKC').replace(/\s+/gu, ' ').trim().toLocaleLowerCase('vi');
const quoteV2 = (value: string) => [...value].slice(0, 60).join('');

function relationsV2(request: AccessRequestAnalysisRequestV2): AnalysisParsedV2['relations'] {
  return Object.fromEntries(
    request.context.relationTasks.map((task) => {
      const fact = request.context.facts.find((entry) => entry.id === task.factId);
      const reason = request.context.requests.find((entry) => entry.ref === task.requestRef)?.reason ?? '';
      const name = fact?.label.replace(/^(?:Đang giữ|Currently holds)\s+/u, '').replace(/\.$/u, '') ?? '';
      const mentionsHeld = fact?.code === 'SAME_GROUP_HELD' && name !== '' && foldV2(reason).includes(foldV2(name));
      return [
        task.key,
        { relation: mentionsHeld ? 'CONSISTENT' : 'SILENT', quote: mentionsHeld ? quoteV2(reason) : null },
      ];
    }),
  );
}

export function simulatedAnalysisAnswer(
  request: AccessRequestAnalysisRequestV2,
  elapsedMs: number,
): AccessRequestAnalysisResponseV2 {
  const parsed: AnalysisParsedV2 = {
    readings: Object.fromEntries(
      request.context.requests.map((item) => [
        item.ref,
        [...foldV2(item.reason)].length < 20
          ? { purpose: 'NO_TASK', quote: null }
          : { purpose: 'STATES_TASK', quote: quoteV2(item.reason) },
      ]),
    ),
    relations: relationsV2(request),
    pairs: Object.fromEntries(
      request.context.pairTasks.map((task) => {
        const a = request.context.requests.find((item) => item.ref === task.a)?.reason ?? '';
        const b = request.context.requests.find((item) => item.ref === task.b)?.reason ?? '';
        const same = foldV2(a) === foldV2(b);
        return [
          task.ref,
          {
            relation: same ? 'SAME' : 'DISTINCT',
            quoteA: same ? null : quoteV2(a) || null,
            quoteB: same ? null : quoteV2(b) || null,
          },
        ];
      }),
    ),
    questions: Object.fromEntries(
      request.context.questionSlots.map((slot) => [
        slot.slot,
        request.locale === 'vi' ? 'Công cụ này đáp ứng công việc cụ thể nào?' : 'Which task requires this tool?',
      ]),
    ),
  };
  return {
    ...simulatedV2Envelope(request.invocationId, elapsedMs),
    schemaVersion: 'ara-schema-v1',
    parsed,
    rawResponse: JSON.stringify(parsed),
  };
}

export function simulatedInvoiceAnswer(
  request: InvoiceExtractionRequestV2,
  elapsedMs: number,
): InvoiceExtractionResponseV2 {
  const parsed = {
    sourceText: '',
    textTruncated: false,
    pageCount: 1,
    header: {
      vendorInvoiceNumber: null,
      issuedOn: null,
      sellerName: null,
      currency: null,
      subtotal: null,
      taxTotal: null,
      total: null,
    },
    lines: [],
  };
  return {
    ...simulatedV2Envelope(request.invocationId, elapsedMs),
    schemaVersion: 'inv-schema-v1',
    parsed,
    rawResponse: JSON.stringify(parsed),
  };
}

function simulatedV2Envelope(invocationId: string, elapsedMs: number) {
  return {
    contractVersion: '2' as const,
    invocationId,
    modelId: 'simulated',
    modelRevision: 'v2',
    promptVersion: 'simulated-v2',
    promptText: SIMULATED_PROMPT_TEXT,
    parseStatus: 'OK' as const,
    usage: { promptTokens: 0, completionTokens: 0 },
    latencyMs: Math.max(0, Math.round(elapsedMs)),
  };
}
