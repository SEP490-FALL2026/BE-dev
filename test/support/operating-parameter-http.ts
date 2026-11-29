import request from 'supertest';
import type { App } from 'supertest/types';

/** Sends a parameter update request in tests so callers stay aligned with the parameter body contract. */
export function putOperatingParameter(
  server: App,
  headers: Record<string, string>,
  key: string,
  value: unknown,
  reason = 'test change',
): request.Test {
  return request(server).put(`/api/v1/operating-parameters/${key}`).set(headers).send({ value, reason });
}
