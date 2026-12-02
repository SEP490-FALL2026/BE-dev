import { decodeSimInvoiceMarker } from '../../../core/simulated-invoice-marker';
import { invoiceParsedV2Schema } from './ai-contract-v2.types';
import type {
  AccessRequestAnalysisRequestV2,
  AccessRequestAnalysisResponseV2,
  InvoiceExtractionRequestV2,
  InvoiceExtractionResponseV2,
  AnalysisParsedV2,
} from './ai-contract-v2.types';
import { AiServiceDocumentUnreadableError, AiServiceUnavailableError } from './ai-service.errors';

const SIMULATED_PROMPT_TEXT = '[SIMULATED] Không gọi model.';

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
  const marker = decodeSimInvoiceMarker(Buffer.from(request.document.contentBase64, 'base64'));
  if (marker?.outcome === 'UNAVAILABLE') throw new AiServiceUnavailableError(null, null);
  if (marker?.outcome === 'UNREADABLE') throw new AiServiceDocumentUnreadableError();
  const marked = marker?.outcome === 'OK' ? invoiceParsedV2Schema.safeParse(marker.parsed) : null;
  const parsed = marked?.data ?? {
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
    textSource: request.document.mediaType === 'application/pdf' ? 'PDF_TEXT' : 'OCR',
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
