import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PDFDict, PDFDocument, PDFName, PDFString } from 'pdf-lib';
import {
  accessRequestAnalysisRequestV2Schema,
  accessRequestAnalysisResponseV2Schema,
  invoiceExtractionRequestV2Schema,
  invoiceExtractionResponseV2Schema,
} from './ai-contract-v2.types';
import { AiServiceDocumentUnreadableError, AiServiceUnavailableError } from './ai-service.errors';
import { SIMULATED_DELAY_MS, SimulatedAiServiceClient } from './ai-service-simulated-client.service';
/** A client that does not wait, and a clock that reads `times` in turn. */
function instantClient(...times: number[]) {
  const sleep = jest.fn<Promise<void>, [number, AbortSignal]>(() => Promise.resolve());
  const clock = [...times];
  const client = new SimulatedAiServiceClient({ sleep, now: () => clock.shift() ?? 0 });

  return { client, sleep };
}

describe('SimulatedAiServiceClient v2', () => {
  const fixture = (name: string): unknown =>
    JSON.parse(readFileSync(join(process.cwd(), 'test/fixtures/ai-contract-v2', name), 'utf8'));

  async function invoiceWithMarker(payload: unknown) {
    const input = invoiceExtractionRequestV2Schema.parse(fixture('invoice.request.json'));
    const doc = await PDFDocument.create();
    doc.addPage();
    const info = doc.context.lookup(doc.context.trailerInfo.Info, PDFDict);
    const marker = 'SLM-SIM-INVOICE:v1:' + Buffer.from(JSON.stringify(payload)).toString('base64url');
    info.set(PDFName.of('Keywords'), PDFString.of(marker));
    input.document.contentBase64 = Buffer.from(await doc.save({ useObjectStreams: false })).toString('base64');
    return input;
  }

  it('returns the marked invoice only when the payload matches the extraction schema', async () => {
    const expected = invoiceExtractionResponseV2Schema.parse(fixture('invoice.response.ok.json')).parsed;
    const { client } = instantClient(0, 1, 2, 3);
    const signal = new AbortController().signal;
    const marked = await invoiceWithMarker({ outcome: 'OK', parsed: expected });
    const invalid = await invoiceWithMarker({ outcome: 'OK', parsed: { sourceText: 'incomplete' } });

    await expect(client.readInvoice(marked, signal)).resolves.toMatchObject({ parsed: expected });
    await expect(client.readInvoice(invalid, signal)).resolves.toMatchObject({ parsed: { sourceText: '', lines: [] } });
  });

  it('preserves tax lines and negative credit spans in a v2 marker', async () => {
    const expected = fixture('invoice.response.ok.v2.json') as { parsed: unknown };
    const { client } = instantClient(0, 1);
    const answer = await client.readInvoice(
      await invoiceWithMarker({ outcome: 'OK', parsed: expected.parsed }),
      new AbortController().signal,
    );
    expect(answer.schemaVersion).toBe('inv-schema-v2');
    expect(answer.parsed).toEqual(expected.parsed);
    expect(invoiceExtractionResponseV2Schema.parse(answer)).toEqual(answer);
  });

  it.each([
    ['UNAVAILABLE', AiServiceUnavailableError],
    ['UNREADABLE', AiServiceDocumentUnreadableError],
  ] as const)('simulates %s as a provider error', async (outcome, failure) => {
    const { client } = instantClient(0, 1);
    await expect(
      client.readInvoice(await invoiceWithMarker({ outcome }), new AbortController().signal),
    ).rejects.toBeInstanceOf(failure);
  });

  it('waits its simulated delay before answering, and aborts when the caller stops', async () => {
    const input = accessRequestAnalysisRequestV2Schema.parse(fixture('analysis.request.json'));
    const { client, sleep } = instantClient(1, 12);
    expect(client.configured()).toBe(true);
    const controller = new AbortController();
    const result = await client.analyzeAccessRequest(input, controller.signal);
    expect(result.latencyMs).toBe(11);
    expect(sleep).toHaveBeenCalledWith(SIMULATED_DELAY_MS, controller.signal);
    controller.abort();
    await expect(client.analyzeAccessRequest(input, controller.signal)).rejects.toBeInstanceOf(
      AiServiceUnavailableError,
    );
  });
  it.each(['Tôi dùng sketch   DEMO để thiết kế báo cáo.', 'Tôi dùng ＳＫＥＴＣＨ Demo để thiết kế báo cáo.'])(
    'quotes the original reason when a normalized held label matches: %s',
    async (reason) => {
      const input = accessRequestAnalysisRequestV2Schema.parse(fixture('analysis.request.json'));
      input.context.requests[0].reason = reason;
      const { client } = instantClient(0, 1);
      const answer = await client.analyzeAccessRequest(input, new AbortController().signal);
      const relation = answer.parsed?.relations.R001_F01;
      expect(relation?.relation).toBe('CONSISTENT');
      // The reason is shorter than the 60 characters of a quote, so the quote is the whole original reason.
      expect([...reason].length).toBeLessThan(60);
      expect(relation?.quote).toEqual(reason);
    },
  );

  it('returns schema-valid labels, recognizes held software and compares normalized reasons without network', async () => {
    const fetch = jest.spyOn(globalThis, 'fetch');
    try {
      const input = accessRequestAnalysisRequestV2Schema.parse(fixture('analysis.request.json'));
      input.context.requests[1].reason = '  THIẾT KẾ tài liệu đào tạo với Sketch Demo.  ';
      const { client } = instantClient(0, 2);
      const answer = accessRequestAnalysisResponseV2Schema.parse(
        await client.analyzeAccessRequest(input, new AbortController().signal),
      );
      expect(answer.modelId).toBe('simulated');
      expect(answer.parsed?.readings.R001).toEqual({
        purpose: 'STATES_TASK',
        quote: 'Thiết kế tài liệu đào tạo với Sketch Demo.',
      });
      const relation = answer.parsed?.relations.R001_F01;
      expect(relation?.relation).toBe('CONSISTENT');
      const quote = relation?.quote;
      expect(typeof quote === 'string' && quote.length > 0 && input.context.requests[0].reason.includes(quote)).toBe(
        true,
      );
      expect(answer.parsed?.pairs.P01).toEqual({ relation: 'SAME', quoteA: null, quoteB: null });
      expect(fetch).not.toHaveBeenCalled();
    } finally {
      fetch.mockRestore();
    }
  });

  it('marks short reasons as NO_TASK and leaves invoice fields empty in the same contract', async () => {
    const { client } = instantClient(0, 1, 2, 3);
    const input = accessRequestAnalysisRequestV2Schema.parse(fixture('analysis.request.json'));
    input.context.requests[0].reason = '😀'.repeat(19);
    const answer = await client.analyzeAccessRequest(input, new AbortController().signal);
    expect(answer.parsed?.readings.R001).toEqual({ purpose: 'NO_TASK', quote: null });
    input.context.requests[0].reason = '😀'.repeat(20);
    const atThreshold = await client.analyzeAccessRequest(input, new AbortController().signal);
    expect(atThreshold.parsed?.readings.R001).toEqual({ purpose: 'STATES_TASK', quote: '😀'.repeat(20) });
    const invoice = invoiceExtractionResponseV2Schema.parse(
      await client.readInvoice(
        invoiceExtractionRequestV2Schema.parse(fixture('invoice.request.json')),
        new AbortController().signal,
      ),
    );
    expect(invoice.parsed).toEqual({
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
        taxLines: [],
      },
      lines: [],
    });
  });
});
