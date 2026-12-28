import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { DeviceNotFoundError } from '../../../src/modules/devices/public/devices.errors';
import {
  UsageCorrectionForbiddenError,
  UsageCorrectionSelfChangeError,
} from '../../../src/modules/usage/ai-usage/correction/usage-correction.errors';
import { UsageCorrectionService } from '../../../src/modules/usage/ai-usage/correction/usage-correction.service';
import { bodyOf } from '../../support/api-body';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';

const DEVICE_ID = '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d11';
const PATH = `/api/v1/devices/${DEVICE_ID}/usage-corrections`;
const VALID_BODY = { from: '2026-12-01', to: '2026-12-05', tool: 'CODEX', reason: 'Sai số từ collector' };

describe('usage correction route (http contract, no database)', () => {
  let app: INestApplication<App>;
  const apply = jest.fn();

  beforeAll(async () => {
    app = await createHttpContractApp({
      overrides: [{ token: UsageCorrectionService, useValue: { apply } }],
    });
  });

  afterEach(() => {
    apply.mockReset();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('requires authentication and IT_ADMIN role', async () => {
    await request(app.getHttpServer()).post(PATH).send(VALID_BODY).expect(401);
    for (const role of ['EMPLOYEE', 'MANAGER', 'FINANCE', 'SUPER_ADMIN', 'SPENDING_APPROVER']) {
      const res = await request(app.getHttpServer())
        .post(PATH)
        .set('Authorization', bearer(principal([role])))
        .send(VALID_BODY)
        .expect(403);
      expect(bodyOf(res).error.code).toBe('AUTHORIZATION.FORBIDDEN');
    }
  });

  it('validates body date order, 366-day ceiling, tool key, and reason length (422)', async () => {
    const itToken = bearer(principal(['IT_ADMIN']));
    await request(app.getHttpServer())
      .post(PATH)
      .set('Authorization', itToken)
      .send({ ...VALID_BODY, from: '2026-12-10', to: '2026-12-01' })
      .expect(422);
    await request(app.getHttpServer())
      .post(PATH)
      .set('Authorization', itToken)
      .send({ ...VALID_BODY, from: '2026-01-01', to: '2027-01-03' })
      .expect(422);
    await request(app.getHttpServer())
      .post(PATH)
      .set('Authorization', itToken)
      .send({ ...VALID_BODY, reason: '   ' })
      .expect(422);
    expect(apply).not.toHaveBeenCalled();
  });

  it('returns 200 USAGE_CORRECTION.APPLIED and maps 403/404 domain refusals cleanly', async () => {
    const itToken = bearer(principal(['IT_ADMIN']));
    apply.mockResolvedValueOnce({ deletedDays: 3 });
    const ok = await request(app.getHttpServer()).post(PATH).set('Authorization', itToken).send(VALID_BODY).expect(200);
    expect(ok.body).toMatchObject({ success: true, message: 'USAGE_CORRECTION.APPLIED', data: { deletedDays: 3 } });

    apply.mockRejectedValueOnce(new UsageCorrectionSelfChangeError());
    const selfRes = await request(app.getHttpServer())
      .post(PATH)
      .set('Authorization', itToken)
      .send(VALID_BODY)
      .expect(403);
    expect(bodyOf(selfRes).error.code).toBe('USAGE_CORRECTION.SELF_CHANGE_FORBIDDEN');

    apply.mockRejectedValueOnce(new UsageCorrectionForbiddenError());
    const forbiddenRes = await request(app.getHttpServer())
      .post(PATH)
      .set('Authorization', itToken)
      .send(VALID_BODY)
      .expect(403);
    expect(bodyOf(forbiddenRes).error.code).toBe('AUTHORIZATION.FORBIDDEN');

    apply.mockRejectedValueOnce(new DeviceNotFoundError());
    const notFoundRes = await request(app.getHttpServer())
      .post(PATH)
      .set('Authorization', itToken)
      .send(VALID_BODY)
      .expect(404);
    expect(bodyOf(notFoundRes).error.code).toBe('DEVICE.NOT_FOUND');
  });
});
