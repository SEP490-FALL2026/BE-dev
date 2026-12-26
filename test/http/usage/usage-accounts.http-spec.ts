import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { DEVICE_CREDENTIAL_VERIFIER } from '../../../src/infrastructure/security/tokens/device-credential-verifier.port';
import { AiUsageBatchService } from '../../../src/modules/usage/ai-usage/ai-usage-batch.service';
import { bodyOf } from '../../support/api-body';
import { createHttpContractApp } from '../../support/http-contract-app';
import { OPENAPI_DOCUMENT_BUDGET_MS } from '../../support/openapi-document-budget';

const ID = '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d11';
const DEVICE_TOKEN = `Bearer sstd_${ID}_${'a'.repeat(43)}`;
const REF_1 = '0000000000000000000000000000000000000000000000000000000000000001';
const REF_2 = '0000000000000000000000000000000000000000000000000000000000000002';

const refAt = (index: number) => index.toString(16).padStart(64, '0');

const batchWithTools = (tools: unknown[], extraDays: unknown[] = []) => ({
  generatedAt: '2026-12-20T10:00:00+07:00',
  acceptFromAt: '2026-12-01T00:00:00+07:00',
  days: [{ date: '2026-12-20', tools }, ...extraDays],
});

describe('AI usage account breakdown HTTP contract (no database)', () => {
  let app: INestApplication<App>;
  const processMock = jest.fn();

  beforeAll(async () => {
    app = await createHttpContractApp({
      overrides: [
        {
          token: DEVICE_CREDENTIAL_VERIFIER,
          useValue: {
            verify: () => Promise.resolve({ status: 'OK', credentialId: ID, collectorKind: 'AI_COLLECTOR' }),
          },
        },
        { token: AiUsageBatchService, useValue: { process: processMock } },
      ],
    });
  }, OPENAPI_DOCUMENT_BUDGET_MS);

  beforeEach(() => {
    processMock.mockReset().mockResolvedValue([{ date: '2026-12-20', outcome: 'ACCEPTED', reasonCode: null }]);
  });

  afterAll(async () => {
    await app?.close();
  });

  const postBatch = (body: object) =>
    request(app.getHttpServer()).post('/api/v1/ai-usage-batches').set('Authorization', DEVICE_TOKEN).send(body);

  const twentyAccounts = () =>
    Array.from({ length: 20 }, (_, i) => ({
      ref: refAt(i + 1),
      email: `user${i + 1}@saoviet.example`,
      responses: 1,
      totalTokens: 10,
    }));

  it.each([
    [
      '21 account entries on one (day, tool)',
      batchWithTools([
        {
          tool: 'CODEX',
          coverage: 'PARTIAL',
          responses: 21,
          totalTokens: 210,
          accounts: Array.from({ length: 21 }, (_, i) => ({
            ref: refAt(i + 1),
            email: null,
            responses: 1,
            totalTokens: 10,
          })),
        },
      ]),
    ],
    [
      'ref with 63 characters',
      batchWithTools([
        {
          tool: 'CODEX',
          coverage: 'PARTIAL',
          responses: 2,
          totalTokens: 20,
          accounts: [{ ref: 'a'.repeat(63), email: null, responses: 1, totalTokens: 10 }],
        },
      ]),
    ],
    [
      'ref with 65 characters',
      batchWithTools([
        {
          tool: 'CODEX',
          coverage: 'PARTIAL',
          responses: 2,
          totalTokens: 20,
          accounts: [{ ref: 'a'.repeat(65), email: null, responses: 1, totalTokens: 10 }],
        },
      ]),
    ],
    [
      'ref with uppercase hex characters',
      batchWithTools([
        {
          tool: 'CODEX',
          coverage: 'PARTIAL',
          responses: 2,
          totalTokens: 20,
          accounts: [{ ref: 'A'.repeat(64), email: null, responses: 1, totalTokens: 10 }],
        },
      ]),
    ],
    [
      'duplicate ref within the same (day, tool)',
      batchWithTools([
        {
          tool: 'CODEX',
          coverage: 'PARTIAL',
          responses: 4,
          totalTokens: 40,
          accounts: [
            { ref: REF_1, email: null, responses: 1, totalTokens: 10 },
            { ref: REF_1, email: 'lan.ai@saoviet.example', responses: 1, totalTokens: 10 },
          ],
        },
      ]),
    ],
    [
      'malformed email',
      batchWithTools([
        {
          tool: 'CODEX',
          coverage: 'PARTIAL',
          responses: 2,
          totalTokens: 20,
          accounts: [{ ref: REF_1, email: 'not..an@email@saoviet.example', responses: 1, totalTokens: 10 }],
        },
      ]),
    ],
    [
      'email with invisible zero-width character',
      batchWithTools([
        {
          tool: 'CODEX',
          coverage: 'PARTIAL',
          responses: 2,
          totalTokens: 20,
          accounts: [{ ref: REF_1, email: 'lan\u200b@saoviet.example', responses: 1, totalTokens: 10 }],
        },
      ]),
    ],
    [
      'email with leading or trailing whitespace',
      batchWithTools([
        {
          tool: 'CODEX',
          coverage: 'PARTIAL',
          responses: 2,
          totalTokens: 20,
          accounts: [{ ref: REF_1, email: ' lan@saoviet.example ', responses: 1, totalTokens: 10 }],
        },
      ]),
    ],
    [
      'email with 255 characters',
      batchWithTools([
        {
          tool: 'CODEX',
          coverage: 'PARTIAL',
          responses: 2,
          totalTokens: 20,
          accounts: [
            {
              ref: REF_1,
              email: `${'a'.repeat(64)}@${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(62)}`,
              responses: 1,
              totalTokens: 10,
            },
          ],
        },
      ]),
    ],
    [
      'sum of account responses exceeding tool responses',
      batchWithTools([
        {
          tool: 'CODEX',
          coverage: 'PARTIAL',
          responses: 2,
          totalTokens: 50,
          accounts: [
            { ref: REF_1, email: 'lan.ai@saoviet.example', responses: 2, totalTokens: 10 },
            { ref: REF_2, email: null, responses: 1, totalTokens: 10 },
          ],
        },
      ]),
    ],
    [
      'sum of account totalTokens exceeding tool totalTokens',
      batchWithTools([
        {
          tool: 'CODEX',
          coverage: 'PARTIAL',
          responses: 5,
          totalTokens: 15,
          accounts: [
            { ref: REF_1, email: 'lan.ai@saoviet.example', responses: 2, totalTokens: 10 },
            { ref: REF_2, email: null, responses: 1, totalTokens: 10 },
          ],
        },
      ]),
    ],
    [
      'NOT_OBSERVABLE tool with non-empty accounts',
      batchWithTools([
        {
          tool: 'CODEX',
          coverage: 'NOT_OBSERVABLE',
          responses: 0,
          totalTokens: 0,
          accounts: [{ ref: REF_1, email: null, responses: 0, totalTokens: 0 }],
        },
      ]),
    ],
    [
      'accounts set to null',
      batchWithTools([
        {
          tool: 'CODEX',
          coverage: 'PARTIAL',
          responses: 2,
          totalTokens: 20,
          accounts: null,
        },
      ]),
    ],
    [
      'account entry missing email property',
      batchWithTools([
        {
          tool: 'CODEX',
          coverage: 'PARTIAL',
          responses: 2,
          totalTokens: 20,
          accounts: [{ ref: REF_1, responses: 1, totalTokens: 10 }],
        },
      ]),
    ],
    [
      'account entry with unknown field',
      batchWithTools([
        {
          tool: 'CODEX',
          coverage: 'PARTIAL',
          responses: 2,
          totalTokens: 20,
          accounts: [{ ref: REF_1, email: null, responses: 1, totalTokens: 10, workspaceId: 'ws-1' }],
        },
      ]),
    ],
  ])('VD-9: rejects %s with 422 without calling service or echoing email', async (_case, payload) => {
    const response = await postBatch(payload).expect(422);
    const bodyText = JSON.stringify(response.body);

    expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
    expect(bodyText).not.toContain('saoviet.example');
    expect(bodyText).not.toContain('lan.ai');
    expect(processMock).not.toHaveBeenCalled();
  });

  it('VD-9: accepts 20 valid accounts, NOT_OBSERVABLE with empty accounts, and two days with 20 accounts each', async () => {
    await postBatch(
      batchWithTools([
        {
          tool: 'CODEX',
          coverage: 'PARTIAL',
          responses: 25,
          totalTokens: 500,
          accounts: twentyAccounts(),
        },
        {
          tool: 'CLAUDE_CODE',
          coverage: 'NOT_OBSERVABLE',
          responses: 0,
          totalTokens: 0,
          accounts: [],
        },
      ]),
    ).expect(200);
    expect(processMock).toHaveBeenCalledTimes(1);

    processMock.mockResolvedValueOnce([
      { date: '2026-12-20', outcome: 'ACCEPTED', reasonCode: null },
      { date: '2026-12-19', outcome: 'ACCEPTED', reasonCode: null },
    ]);
    await postBatch(
      batchWithTools(
        [{ tool: 'CODEX', coverage: 'PARTIAL', responses: 20, totalTokens: 200, accounts: twentyAccounts() }],
        [
          {
            date: '2026-12-19',
            tools: [
              { tool: 'CODEX', coverage: 'PARTIAL', responses: 20, totalTokens: 200, accounts: twentyAccounts() },
            ],
          },
        ],
      ),
    ).expect(200);
    expect(processMock).toHaveBeenCalledTimes(2);
  });
});
