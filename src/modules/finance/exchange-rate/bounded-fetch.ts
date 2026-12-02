export interface BoundedFetchOptions {
  expectedHost: string;
  expectedContentTypes: readonly string[];
  maxBytes?: number;
  timeoutMs?: number;
  allowHttp?: boolean;
  fetchFn?: typeof fetch;
}

export class BoundedFetchError extends Error {
  constructor(
    readonly code: 'INVALID_URL' | 'REDIRECT_REFUSED' | 'HTTP_STATUS' | 'CONTENT_TYPE' | 'SIZE_EXCEEDED' | 'NETWORK',
    message: string,
  ) {
    super(message);
    this.name = 'BoundedFetchError';
  }
}

const DEFAULT_MAX_BYTES = 65_536;
const DEFAULT_TIMEOUT_MS = 10_000;

function parseAllowedUrl(rawUrl: string, options: BoundedFetchOptions): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new BoundedFetchError('INVALID_URL', 'Malformed URL');
  }
  const allowedProtocol = options.allowHttp
    ? parsed.protocol === 'https:' || parsed.protocol === 'http:'
    : parsed.protocol === 'https:';
  if (!allowedProtocol || parsed.hostname.toLowerCase() !== options.expectedHost.toLowerCase()) {
    throw new BoundedFetchError('INVALID_URL', `URL protocol or host not allowed: ${parsed.hostname}`);
  }
  return parsed;
}

function assertValidResponse(response: Response, expectedContentTypes: readonly string[]): void {
  if (response.status >= 300 && response.status < 400) {
    throw new BoundedFetchError('REDIRECT_REFUSED', `Redirect status ${response.status} refused`);
  }
  if (!response.ok) {
    throw new BoundedFetchError('HTTP_STATUS', `Unexpected HTTP status ${response.status}`);
  }
  const contentType = (response.headers.get('content-type') ?? '').toLowerCase();
  if (!expectedContentTypes.some((allowed) => contentType.includes(allowed))) {
    throw new BoundedFetchError('CONTENT_TYPE', `Unexpected Content-Type: ${contentType}`);
  }
}

export async function boundedFetch(rawUrl: string, options: BoundedFetchOptions): Promise<string> {
  const parsed = parseAllowedUrl(rawUrl, options);
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const fetchFn = options.fetchFn ?? globalThis.fetch;

  let response: Response;
  try {
    response = await fetchFn(parsed.toString(), {
      method: 'GET',
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (/redirect/i.test(msg)) throw new BoundedFetchError('REDIRECT_REFUSED', 'Redirects are forbidden');
    throw new BoundedFetchError('NETWORK', msg);
  }

  assertValidResponse(response, options.expectedContentTypes);
  return readBoundedStream(response, maxBytes);
}

async function readBoundedStream(response: Response, maxBytes: number): Promise<string> {
  if (!response.body) {
    const text = await response.text();
    if (Buffer.byteLength(text, 'utf8') > maxBytes) {
      throw new BoundedFetchError('SIZE_EXCEEDED', `Response exceeds ${maxBytes} bytes`);
    }
    return text;
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new BoundedFetchError('SIZE_EXCEEDED', `Response stream exceeded ${maxBytes} bytes`);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks).toString('utf8');
}
