import {
  AiServiceAnswerInvalidError,
  AiServiceContextRejectedError,
  AiServiceNotConfiguredError,
  AiServiceTimeoutError,
  AiServiceUnavailableError,
} from './ai-service.errors';
import { HttpAiServiceClient } from './ai-service-client.service';
import type { FetchLike } from './ai-service.types';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { accessRequestAnalysisRequestV2Schema, invoiceExtractionRequestV2Schema } from './ai-contract-v2.types';

const INVOCATION = '7d1c3f0e-5b8a-4c1e-9a7b-2f4d6e8a0b1c';
const TOKEN = 'the-service-token-0123456789abcdef';
const SETTINGS = { baseUrl: 'http://ai.internal:8000', token: TOKEN, timeoutMs: 5_000 };

const REQUEST = accessRequestAnalysisRequestV2Schema.parse(
  JSON.parse(readFileSync(join(process.cwd(), 'test/fixtures/ai-contract-v2/analysis.request.json'), 'utf8')),
);
const validAnswer = JSON.parse(
  readFileSync(join(process.cwd(), 'test/fixtures/ai-contract-v2/analysis.response.ok.json'), 'utf8'),
) as Record<string, unknown>;
const answer = (overrides: Record<string, unknown> = {}) => ({ ...validAnswer, ...overrides });

describe('HttpAiServiceClient contract v2', () => {
  const fixtureText = (name: string) => readFileSync(join(process.cwd(), 'test/fixtures/ai-contract-v2', name), 'utf8');
  const analysisRequest = () =>
    accessRequestAnalysisRequestV2Schema.parse(JSON.parse(fixtureText('analysis.request.json')));
  const invoiceRequest = () => invoiceExtractionRequestV2Schema.parse(JSON.parse(fixtureText('invoice.request.json')));
  const golden = () => JSON.parse(fixtureText('analysis.response.ok.json')) as Record<string, unknown>;

  it('reads the exact golden bytes and posts the v2 path with the invocation header', async () => {
    const input = analysisRequest();
    const { client, calls } = clientWith(new Response(fixtureText('analysis.response.ok.json'), { status: 200 }));
    expect(await client.analyzeAccessRequest(input, never)).toEqual(golden());
    expect(calls[0].url).toBe('http://ai.internal:8000/v2/analyses/access-request');
    expect(calls[0].init.headers).toEqual({
      Accept: 'application/json',
      Authorization: `Bearer ${TOKEN}`,
      'Content-Type': 'application/json',
      'X-Request-Id': input.invocationId,
    });
    expect(JSON.parse(calls[0].init.body as string)).toEqual(input);
  });

  it('reads the invoice golden bytes through the extraction endpoint', async () => {
    const { client, calls } = clientWith(new Response(fixtureText('invoice.response.ok.json'), { status: 200 }));
    expect(await client.readInvoice(invoiceRequest(), never)).toEqual(
      JSON.parse(fixtureText('invoice.response.ok.json')),
    );
    expect(calls[0].url).toBe('http://ai.internal:8000/v2/extractions/invoice');
  });

  it.each([
    [429, 'BUSY'],
    [500, 'MODEL_ERROR'],
    [503, 'MODEL_LOADING'],
  ] as const)('retries v2 %i once within the same call', async (status, code) => {
    const { client, calls, sleep } = clientWith(refusal(status, code), json(200, golden()));
    expect(await client.analyzeAccessRequest(analysisRequest(), never)).toEqual(golden());
    expect(calls).toHaveLength(2);
    expect(sleep).toHaveBeenCalledWith(2000, calls[0].init.signal);
    expect(calls[1].init.signal).toBe(calls[0].init.signal);
  });

  it.each([
    [400, 'CONTEXT_INVALID'],
    [413, 'CONTEXT_TOO_LARGE'],
    [422, 'DOCUMENT_UNREADABLE'],
  ] as const)('classifies v2 %i without retry or leaking the body', async (status, code) => {
    const { client, calls } = clientWith(refusal(status, code));
    const failure = await failureOf(client.readInvoice(invoiceRequest(), never));
    expect(failure.name).toBe(status === 422 ? 'AiServiceDocumentUnreadableError' : 'AiServiceContextRejectedError');
    expect(failure).toMatchObject({ status, serviceCode: code });
    expect(failure).not.toBeInstanceOf(AiServiceUnavailableError);
    expect(failure.message).not.toContain(TOKEN);
    expect(calls).toHaveLength(1);
  });

  it.each([
    ['other invocation', { invocationId: INVOCATION }, AiServiceAnswerInvalidError],
    ['stub model', { modelId: 'stub' }, AiServiceUnavailableError],
    ['unknown field', { advice: 'approve' }, AiServiceAnswerInvalidError],
  ])('refuses a v2 %s', async (_name, overrides, error) => {
    const { client, calls } = clientWith(json(200, { ...golden(), ...overrides }));
    await expect(client.analyzeAccessRequest(analysisRequest(), never)).rejects.toBeInstanceOf(error);
    expect(calls).toHaveLength(1);
  });
});

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const refusal = (status: number, code: string) => json(status, { error: { code, message: `secret detail ${TOKEN}` } });

function clientWith(...replies: (Response | Error)[]) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetch: FetchLike = jest.fn((url: string, init: RequestInit) => {
    calls.push({ url, init });
    const reply = replies.shift();
    if (reply === undefined) throw new Error('no more replies');

    return reply instanceof Error ? Promise.reject(reply) : Promise.resolve(reply);
  });
  const sleep = jest.fn<Promise<void>, [ms: number, signal: AbortSignal]>(() => Promise.resolve());

  return { client: new HttpAiServiceClient(SETTINGS, { fetch, sleep }), calls, fetch, sleep };
}

const never = new AbortController().signal;

async function failureOf(promise: Promise<unknown>): Promise<Error> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof Error) return error;
  }
  throw new Error('expected a failure');
}

describe('HttpAiServiceClient', () => {
  it('posts the request with the bearer token and the invocation id, and returns the answer of the service', async () => {
    const { client, calls } = clientWith(json(200, answer()));

    const response = await client.analyzeAccessRequest(REQUEST, never);

    expect(response).toEqual(answer());
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('http://ai.internal:8000/v2/analyses/access-request');
    expect(calls[0].init.method).toBe('POST');
    expect(calls[0].init.headers).toEqual({
      Accept: 'application/json',
      Authorization: `Bearer ${TOKEN}`,
      'Content-Type': 'application/json',
      'X-Request-Id': REQUEST.invocationId,
    });
    expect(JSON.parse(calls[0].init.body as string)).toEqual(REQUEST);
    expect(calls[0].init.signal).toBeInstanceOf(AbortSignal);
  });

  it('refuses the answer of a stub as the service being unavailable, never as an answer of the model (QĐ-102f)', async () => {
    const { client, fetch } = clientWith(json(200, answer({ modelId: 'stub' })));

    const failure = await failureOf(client.analyzeAccessRequest(REQUEST, never));

    expect(failure).toBeInstanceOf(AiServiceUnavailableError);
    expect(failure).toMatchObject({ status: 200, serviceCode: null });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('keeps a path of the base address and drops its trailing slash', async () => {
    const fetch: FetchLike = jest.fn(() => Promise.resolve(json(200, answer())));
    const client = new HttpAiServiceClient({ ...SETTINGS, baseUrl: 'https://ai.internal/base/' }, { fetch });

    await client.analyzeAccessRequest(REQUEST, never);

    expect(fetch).toHaveBeenCalledWith('https://ai.internal/base/v2/analyses/access-request', expect.anything());
  });

  it('returns an answer the model could not shape, for the caller to keep and fail', async () => {
    const unparsed = answer({ parseStatus: 'INVALID_JSON', parsed: null, rawResponse: 'not json' });
    const { client } = clientWith(json(200, unparsed));

    await expect(client.analyzeAccessRequest(REQUEST, never)).resolves.toEqual(unparsed);
  });

  it.each([
    ['a body that is not JSON', new Response('<html>oops</html>', { status: 200 })],
    ['a field the contract does not have', json(200, answer({ extra: true }))],
    ['another contract version', json(200, answer({ contractVersion: '1' }))],
    ['the answer of another invocation', json(200, answer({ invocationId: 'a2c4e6f8-0000-4000-8000-000000000000' }))],
    ['an OK parse without parsed fields', json(200, answer({ parsed: null }))],
    [
      'a parsed field of the wrong shape',
      json(200, answer({ parsed: { items: [{ sourceRef: 'X1', summary: 'x' }] } })),
    ],
    [
      'a question over 200 characters',
      json(200, answer({ parsed: { readings: {}, relations: {}, pairs: {}, questions: { Q01: 'x'.repeat(201) } } })),
    ],
    ['parsed items while the parse failed', json(200, answer({ parseStatus: 'SCHEMA_MISMATCH' }))],
  ])('refuses %s as an invalid answer, without retrying', async (_label, reply) => {
    const { client, calls } = clientWith(reply);

    await expect(client.analyzeAccessRequest(REQUEST, never)).rejects.toThrow(AiServiceAnswerInvalidError);
    expect(calls).toHaveLength(1);
  });

  it.each([
    [503, 'MODEL_LOADING'],
    [429, 'BUSY'],
    [500, 'MODEL_ERROR'],
  ])('tries a %i (%s) once more after two seconds', async (status, code) => {
    const { client, calls, sleep } = clientWith(refusal(status, code), json(200, answer()));

    await expect(client.analyzeAccessRequest(REQUEST, never)).resolves.toEqual(answer());
    expect(calls).toHaveLength(2);
    expect(sleep).toHaveBeenCalledTimes(1);
    expect(sleep).toHaveBeenCalledWith(2_000, expect.any(AbortSignal));
  });

  it('reports the service as unavailable when the second try is refused too, with its status and code only', async () => {
    const { client, calls } = clientWith(refusal(503, 'MODEL_LOADING'), refusal(503, 'MODEL_LOADING'));

    const error = await failureOf(client.analyzeAccessRequest(REQUEST, never));

    expect(error).toBeInstanceOf(AiServiceUnavailableError);
    expect(error).toMatchObject({ status: 503, serviceCode: 'MODEL_LOADING' });
    expect(error.message).not.toContain(TOKEN);
    expect(error.message).not.toContain('secret detail');
    expect(calls).toHaveLength(2);
  });

  it.each([
    [401, 'UNAUTHORIZED'],
    [409, 'CONTRACT_VERSION_MISMATCH'],
  ])('never retries a %i (%s)', async (status, code) => {
    const { client, calls } = clientWith(refusal(status, code));

    const error = await failureOf(client.analyzeAccessRequest(REQUEST, never));

    expect(error).toBeInstanceOf(AiServiceUnavailableError);
    expect(error).toMatchObject({ status, serviceCode: code });
    expect(calls).toHaveLength(1);
  });

  // A refused context is a programming error of the backend, kept apart from an unavailable service (the class does not extend it).
  it.each([
    [400, 'CONTEXT_INVALID'],
    [413, 'CONTEXT_TOO_LARGE'],
  ])('never retries a %i (%s) and reports a rejected context', async (status, code) => {
    const { client, calls } = clientWith(refusal(status, code));

    const error = await failureOf(client.analyzeAccessRequest(REQUEST, never));

    expect(error).toBeInstanceOf(AiServiceContextRejectedError);
    expect(error).not.toBeInstanceOf(AiServiceUnavailableError);
    expect(error).toMatchObject({ status, serviceCode: code });
    expect(calls).toHaveLength(1);
  });

  it('keeps no code that is not one of the contract', async () => {
    const { client } = clientWith(json(400, { error: { code: 'Nguyễn An', message: 'x' } }));

    await expect(failureOf(client.analyzeAccessRequest(REQUEST, never))).resolves.toMatchObject({ serviceCode: null });
  });

  it('takes a 504 as the model running out of time, without retrying', async () => {
    const { client, calls } = clientWith(refusal(504, 'MODEL_TIMEOUT'));

    await expect(client.analyzeAccessRequest(REQUEST, never)).rejects.toThrow(AiServiceTimeoutError);
    expect(calls).toHaveLength(1);
  });

  it('tries a refused connection once more, then reports the service unavailable', async () => {
    const refused = () =>
      new TypeError('fetch failed', { cause: Object.assign(new Error('x'), { code: 'ECONNREFUSED' }) });
    const { client, calls } = clientWith(refused(), refused());

    const error = await failureOf(client.analyzeAccessRequest(REQUEST, never));

    expect(error).toBeInstanceOf(AiServiceUnavailableError);
    expect(error).toMatchObject({ status: null, serviceCode: null });
    expect(calls).toHaveLength(2);
  });

  it('gives up when the whole call, retry included, runs past the timeout', async () => {
    const fetch: FetchLike = jest.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    const client = new HttpAiServiceClient({ ...SETTINGS, timeoutMs: 20 }, { fetch });

    await expect(client.analyzeAccessRequest(REQUEST, never)).rejects.toThrow(AiServiceTimeoutError);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('stops when the caller aborts, as the service being unavailable', async () => {
    const caller = new AbortController();
    caller.abort();
    const fetch: FetchLike = jest.fn(() => Promise.reject(new Error('aborted')));
    const client = new HttpAiServiceClient(SETTINGS, { fetch });

    await expect(client.analyzeAccessRequest(REQUEST, caller.signal)).rejects.toThrow(AiServiceUnavailableError);
  });

  it('says it is not configured and sends nothing when no service is set', async () => {
    const fetch: FetchLike = jest.fn();
    const client = new HttpAiServiceClient(null, { fetch });

    expect(client.configured()).toBe(false);
    expect(new HttpAiServiceClient(SETTINGS, { fetch }).configured()).toBe(true);
    await expect(client.analyzeAccessRequest(REQUEST, never)).rejects.toThrow(AiServiceNotConfiguredError);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('maps 422 DOCUMENT_UNREADABLE and 503 BUSY for /v2/extractions/ceiling-decision', async () => {
    const ceilingReq = {
      contractVersion: '2' as const,
      invocationId: '00000000-0000-4000-8000-000000000099',
      locale: 'vi' as const,
      document: { mediaType: 'application/pdf' as const, contentBase64: Buffer.from('%PDF-1.4').toString('base64') },
    };
    const { client: unreadableClient } = clientWith(refusal(422, 'DOCUMENT_UNREADABLE'));
    await expect(unreadableClient.readCeilingDecision(ceilingReq, never)).rejects.toThrow(
      'The document has no readable PDF text.',
    );

    const { client: busyClient } = clientWith(refusal(503, 'BUSY'), refusal(503, 'BUSY'));
    const busyErr = await failureOf(busyClient.readCeilingDecision(ceilingReq, never));
    expect(busyErr).toBeInstanceOf(AiServiceUnavailableError);
    expect(busyErr).toMatchObject({ status: 503, serviceCode: 'BUSY' });
  });

  it('VD-11 rejects inv-schema-v2 missing textSource (with parsed or parsed null) as SHAPE, accepts inv-schema-v1', async () => {
    const req = invoiceExtractionRequestV2Schema.parse(
      JSON.parse(readFileSync(join(process.cwd(), 'test/fixtures/ai-contract-v2/invoice.request.json'), 'utf8')),
    );
    const v2Ok = JSON.parse(
      readFileSync(join(process.cwd(), 'test/fixtures/ai-contract-v2/invoice.response.ok.json'), 'utf8'),
    ) as Record<string, unknown>;
    const v2WithParsedNoSource = {
      ...v2Ok,
      schemaVersion: 'inv-schema-v2',
      parsed: { ...(v2Ok.parsed as object), header: { ...(v2Ok.parsed as { header: object }).header, taxLines: [] } },
    };
    delete (v2WithParsedNoSource as { textSource?: unknown }).textSource;
    const v2NullNoSource = { ...v2WithParsedNoSource, parseStatus: 'INVALID_JSON', parsed: null };
    const v1NoSource = { ...v2Ok, schemaVersion: 'inv-schema-v1' };
    delete (v1NoSource as { textSource?: unknown }).textSource;

    const { client: c1 } = clientWith(json(200, v2WithParsedNoSource));
    await expect(c1.readInvoice(req, never)).rejects.toMatchObject({
      name: 'AiServiceAnswerInvalidError',
      reason: 'SHAPE',
    });

    const { client: c2 } = clientWith(json(200, v2NullNoSource));
    await expect(c2.readInvoice(req, never)).rejects.toMatchObject({
      name: 'AiServiceAnswerInvalidError',
      reason: 'SHAPE',
    });

    const { client: c3 } = clientWith(json(200, v1NoSource));
    await expect(c3.readInvoice(req, never)).resolves.toMatchObject({ schemaVersion: 'inv-schema-v1' });
  });

  it('VD-12 retries invoice 503 BUSY once (two HTTP attempts) and throws AiServiceUnavailableError', async () => {
    const req = invoiceExtractionRequestV2Schema.parse(
      JSON.parse(readFileSync(join(process.cwd(), 'test/fixtures/ai-contract-v2/invoice.request.json'), 'utf8')),
    );
    const { client, calls } = clientWith(refusal(503, 'BUSY'), refusal(503, 'BUSY'));
    const err = await failureOf(client.readInvoice(req, never));
    expect(calls).toHaveLength(2);
    expect(err).toBeInstanceOf(AiServiceUnavailableError);
    expect(err).toMatchObject({ status: 503, serviceCode: 'BUSY' });
  });
});
