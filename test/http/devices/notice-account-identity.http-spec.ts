import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { TransactionRunner, type DbTx } from '../../../src/infrastructure/database/transaction-runner';
import { AuditApi } from '../../../src/modules/audit/public/audit.api';
import { NoticeRepo, type NoticeRecord } from '../../../src/modules/devices/notice/notice.repo';
import { OrganizationReadApi } from '../../../src/modules/organization/public/organization-read.api';
import { bodyOf } from '../../support/api-body';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';
import { OPENAPI_DOCUMENT_BUDGET_MS } from '../../support/openapi-document-budget';

const ORG_ID = '11111111-1111-4111-8111-111111111111';
const NOTICES = '/api/v1/monitoring-notice-versions';
const BASE_NOTICE = {
  collected: 'Tool names, usage counts and AI account email.',
  notCollected: 'Prompts, responses, code and files.',
  purpose: 'To tell whether company AI seats are used.',
  retention: 'Kept while the machine is registered.',
  stopRight: 'The holder may ask to stop at any time.',
};

describe('monitoring notice account identity flag (http contract, no database)', () => {
  let app: INestApplication<App>;
  let currentNotice: NoticeRecord | null = null;
  const clearAcknowledgements = jest.fn<Promise<number>, [DbTx, string]>();
  const recordAudit = jest.fn<Promise<void>, [DbTx, unknown]>();

  const makeNotice = (
    overrides: Partial<
      Pick<
        NoticeRecord,
        'versionNumber' | 'includesToolStatus' | 'includesAccountIdentity' | 'requiresReacknowledgement'
      >
    > = {},
  ): NoticeRecord => ({
    id: '22222222-2222-4222-8222-222222222222',
    versionNumber: overrides.versionNumber ?? 1,
    ...BASE_NOTICE,
    includesToolStatus: overrides.includesToolStatus ?? false,
    includesAccountIdentity: overrides.includesAccountIdentity ?? false,
    requiresReacknowledgement: overrides.requiresReacknowledgement ?? false,
    publishedAt: new Date('2026-12-22T00:00:00.000Z'),
  });

  beforeAll(async () => {
    const fakeRepo: Partial<NoticeRepo> = {
      lockNumbering: () => Promise.resolve(),
      current: () => Promise.resolve(currentNotice),
      clearAcknowledgements,
      collectedHolderIds: () => Promise.resolve([]),
      insert: (_tx, input) => {
        const created: NoticeRecord = {
          id: '33333333-3333-4333-8333-333333333333',
          versionNumber: (currentNotice?.versionNumber ?? 0) + 1,
          collected: input.collected,
          notCollected: input.notCollected,
          purpose: input.purpose,
          retention: input.retention,
          stopRight: input.stopRight,
          includesToolStatus: input.includesToolStatus,
          includesAccountIdentity: input.includesAccountIdentity,
          requiresReacknowledgement: input.requiresReacknowledgement,
          publishedAt: new Date('2026-12-22T01:00:00.000Z'),
        };
        currentNotice = created;
        return Promise.resolve(created);
      },
    };

    app = await createHttpContractApp({
      overrides: [
        { token: NoticeRepo, useValue: fakeRepo },
        {
          token: OrganizationReadApi,
          useValue: { getOrganization: () => Promise.resolve({ id: ORG_ID, timeZone: 'Asia/Ho_Chi_Minh' }) },
        },
        { token: AuditApi, useValue: { record: recordAudit } },
        {
          token: TransactionRunner,
          useValue: { run: <T>(work: (tx: DbTx) => Promise<T>) => work({} as DbTx) },
        },
      ],
    });
  }, OPENAPI_DOCUMENT_BUDGET_MS);

  beforeEach(() => {
    currentNotice = null;
    clearAcknowledgements.mockReset().mockResolvedValue(2);
    recordAudit.mockReset().mockResolvedValue();
  });

  afterAll(async () => {
    await app?.close();
  });

  const postNotice = (body: Record<string, unknown>) =>
    request(app.getHttpServer())
      .post(NOTICES)
      .set('Authorization', bearer(principal(['SUPER_ADMIN'])))
      .send(body);

  it('VD-11: turning includesAccountIdentity from off to on requires requiresReacknowledgement = true', async () => {
    currentNotice = makeNotice({ includesToolStatus: false, includesAccountIdentity: false });

    const missing = await postNotice({
      ...BASE_NOTICE,
      includesToolStatus: false,
      includesAccountIdentity: true,
    }).expect(422);
    expect(bodyOf(missing).error.code).toBe('VALIDATION_ERROR');

    const falseFlag = await postNotice({
      ...BASE_NOTICE,
      includesToolStatus: false,
      includesAccountIdentity: true,
      requiresReacknowledgement: false,
    }).expect(422);
    expect(bodyOf(falseFlag).error.code).toBe('MONITORING_NOTICE.REACKNOWLEDGEMENT_REQUIRED');

    const accepted = await postNotice({
      ...BASE_NOTICE,
      includesToolStatus: false,
      includesAccountIdentity: true,
      requiresReacknowledgement: true,
    }).expect(201);
    expect(bodyOf(accepted).data).toMatchObject({
      versionNumber: 2,
      includesToolStatus: false,
      includesAccountIdentity: true,
      requiresReacknowledgement: true,
    });
    expect(clearAcknowledgements).toHaveBeenCalledTimes(1);
    expect(recordAudit).toHaveBeenCalledTimes(1);
    expect(recordAudit.mock.calls[0]?.[1]).toMatchObject({
      action: 'MONITORING_NOTICE.PUBLISHED',
      after: {
        includesToolStatus: false,
        includesAccountIdentity: true,
        requiresReacknowledgement: true,
        registrationsAskedAgain: 2,
      },
    });
  });

  it('VD-11d: keeping includesAccountIdentity on or turning it off allows requiresReacknowledgement = false', async () => {
    currentNotice = makeNotice({ versionNumber: 1, includesToolStatus: false, includesAccountIdentity: true });

    const stayOn = await postNotice({
      ...BASE_NOTICE,
      includesToolStatus: false,
      includesAccountIdentity: true,
      requiresReacknowledgement: false,
    }).expect(201);
    expect(bodyOf(stayOn).data).toMatchObject({ versionNumber: 2, includesAccountIdentity: true });

    const turnOff = await postNotice({
      ...BASE_NOTICE,
      includesToolStatus: false,
      includesAccountIdentity: false,
      requiresReacknowledgement: false,
    }).expect(201);
    expect(bodyOf(turnOff).data).toMatchObject({ versionNumber: 3, includesAccountIdentity: false });
    expect(clearAcknowledgements).not.toHaveBeenCalled();
  });

  it('VD-11f: omitting includesAccountIdentity defaults to false, while turning includesToolStatus on still demands reacknowledgement', async () => {
    currentNotice = makeNotice({ versionNumber: 1, includesToolStatus: false, includesAccountIdentity: true });
    const omitted = await postNotice({
      ...BASE_NOTICE,
      includesToolStatus: false,
      requiresReacknowledgement: false,
    }).expect(201);
    expect(bodyOf(omitted).data).toMatchObject({
      versionNumber: 2,
      includesToolStatus: false,
      includesAccountIdentity: false,
    });

    currentNotice = makeNotice({ versionNumber: 1, includesToolStatus: false, includesAccountIdentity: true });
    const toolTurnedOn = await postNotice({
      ...BASE_NOTICE,
      includesToolStatus: true,
      includesAccountIdentity: true,
      requiresReacknowledgement: false,
    }).expect(422);
    expect(bodyOf(toolTurnedOn).error.code).toBe('MONITORING_NOTICE.REACKNOWLEDGEMENT_REQUIRED');
  });
});
