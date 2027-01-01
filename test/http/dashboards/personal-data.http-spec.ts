import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { AuditApi } from '../../../src/modules/audit/public/audit.api';
import { PersonalDataFactsService } from '../../../src/modules/dashboards/personal-data/personal-data-facts.service';
import { bodyOf } from '../../support/api-body';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';

const SAMPLE_DATA = {
  profile: {
    employeeCode: 'NV-AN',
    fullName: 'Nguyen Van An',
    workEmail: 'an@acme.vn',
    employmentType: 'STAFF',
    hireDate: '2025-01-01',
    contractEndDate: null,
    jobTitle: null,
    workPhone: null,
    avatar: null,
    avatarUnavailable: false,
  },
  departments: [{ departmentName: 'Engineering', validFrom: '2025-01-01', validTo: null }],
  rights: [],
  deviceRights: [],
  requests: [],
  devices: [],
  usageDays: [],
  vendorUsage: [],
};

describe('personal data export route (HTTP contract, J1)', () => {
  let app: INestApplication<App>;
  const readFor = jest.fn();

  beforeAll(async () => {
    app = await createHttpContractApp({
      overrides: [
        { token: PersonalDataFactsService, useValue: { readFor } },
        { token: AuditApi, useValue: { record: jest.fn().mockResolvedValue(undefined) } },
        { token: TransactionRunner, useValue: { run: (fn: (tx: unknown) => Promise<unknown>) => fn({}) } },
      ],
    });
  });

  beforeEach(() => {
    readFor.mockReset().mockResolvedValue({
      organizationId: 'org-1',
      employeeCode: 'NV-AN',
      data: SAMPLE_DATA,
    });
  });

  afterAll(async () => {
    await app?.close();
  });

  it('requires authentication (401 without bearer token)', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/me/personal-data').expect(401);

    expect(bodyOf(response).error.code).toBe('AUTHENTICATION_REQUIRED');
  });

  it('VD-J1b: has no route accepting another employee id or writing personal-data', async () => {
    const auth = bearer(principal(['EMPLOYEE'], { appUserId: 'u-other', employeeId: 'e-other' }));

    await request(app.getHttpServer()).get('/api/v1/me/personal-data/e-lan').set('Authorization', auth).expect(404);
    await request(app.getHttpServer()).post('/api/v1/me/personal-data').set('Authorization', auth).expect(404);
  });

  it('VD-J1c: allows up to 5 exports in 24 hours and returns 429 PERSONAL_DATA.RATE_LIMITED on the 6th', async () => {
    const an = principal(['EMPLOYEE'], { appUserId: 'u-an-j1c', employeeId: 'e-an-j1c' });
    const auth = bearer(an);

    for (let i = 0; i < 5; i += 1) {
      const ok = await request(app.getHttpServer())
        .get('/api/v1/me/personal-data')
        .set('Authorization', auth)
        .expect(200);
      expect(ok.headers['content-disposition']).toContain('attachment');
      expect(ok.headers['content-disposition']).toContain('personal-data-NV-AN.json');
      expect(JSON.parse(ok.text)).toEqual(SAMPLE_DATA);
    }

    const limited = await request(app.getHttpServer())
      .get('/api/v1/me/personal-data')
      .set('Authorization', auth)
      .expect(429);

    expect(bodyOf(limited).error.code).toBe('PERSONAL_DATA.RATE_LIMITED');
    const retryAfterSeconds = (bodyOf(limited).error.details as { retryAfterSeconds?: unknown })?.retryAfterSeconds;
    expect(typeof retryAfterSeconds).toBe('number');
    expect(retryAfterSeconds as number).toBeGreaterThanOrEqual(86_000);
    expect(retryAfterSeconds as number).toBeLessThanOrEqual(86_400);
  });
});
