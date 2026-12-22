import { setTimeout as delay } from 'node:timers/promises';
import type { ErrorKind } from '../../scripts/dev/score-ai-audit-metadata';
import { HttpAiServiceClient } from '../../src/modules/ai-assist/ai-service/ai-service-client.service';

export function injectedClient(kind: ErrorKind | undefined): HttpAiServiceClient | undefined {
  if (kind !== 'AI_TIMEOUT' && kind !== 'AI_UNAVAILABLE') return undefined;
  return new HttpAiServiceClient(
    { baseUrl: 'http://localhost', token: 'synthetic', timeoutMs: 35 },
    {
      fetch: async (_url, init) => {
        if (kind === 'AI_TIMEOUT') await delay(2_000, undefined, { signal: init.signal ?? undefined });
        return Response.json({ error: { code: 'PROVIDER_UNAVAILABLE' } }, { status: 503 });
      },
      sleep: async () => Promise.resolve(),
    },
  );
}
