import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { SavingsSummaryService } from '../../../src/modules/optimization/savings-summary/savings-summary.service';
import { bodyOf } from '../../support/api-body';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';

const PATH = '/api/v1/savings-summary';
const EMPTY_SUMMARY = {
  asOf: '2026-09-01',
  year: 2026,
  currency: 'VND',
  potential: { amountMinor: '0', recommendationCount: 0, unpricedCount: 0, earliestOn: null },
  avoided: { amountMinor: '0', grantCount: 0, unpricedCount: 0 },
  realised: { amountMinor: '0', renewalCount: 0, cancellationCount: 0, unpricedCount: 0 },
  reclaimedSeats: 0,
  cancelledPersonalPlans: 0,
  kpi3: null,
  byApplication: [],
};

describe('savings summary route (e2e, no database, R1)', () => {
  let app: INestApplication<App>;
  const read = jest.fn();

  beforeAll(async () => {
    app = await createHttpContractApp({
      overrides: [{ token: SavingsSummaryService, useValue: { read } }],
    });
  });

  beforeEach(() => {
    read.mockReset();
    read.mockResolvedValue(EMPTY_SUMMARY);
  });

  afterAll(async () => {
    await app?.close();
  });

  it('answers 401 without a token', async () => {
    const res = await request(app.getHttpServer()).get(PATH).expect(401);
    expect(bodyOf(res).error.code).toBe('AUTHENTICATION_REQUIRED');
    expect(read).not.toHaveBeenCalled();
  });

  it('VD-R1b: refuses MANAGER, SUPER_ADMIN, EMPLOYEE with 403 and allows FINANCE, SPENDING_APPROVER, IT_ADMIN with 200', async () => {
    const server = app.getHttpServer();
    for (const role of ['MANAGER', 'SUPER_ADMIN', 'EMPLOYEE'] as const) {
      const denied = await request(server)
        .get(PATH)
        .set('Authorization', bearer(principal([role])))
        .expect(403);
      expect(bodyOf(denied).error.code).toBe('AUTHORIZATION.FORBIDDEN');
    }
    expect(read).not.toHaveBeenCalled();

    for (const role of ['FINANCE', 'SPENDING_APPROVER', 'IT_ADMIN'] as const) {
      const ok = await request(server)
        .get(`${PATH}?year=2026`)
        .set('Authorization', bearer(principal([role])))
        .expect(200);
      expect(ok.body).toMatchObject({
        success: true,
        message: 'SAVINGS_SUMMARY.READ',
        data: EMPTY_SUMMARY,
      });
    }
    expect(read).toHaveBeenCalledTimes(3);
  });

  it('turns away invalid year (<2020, non-int, unknown param) with 422', async () => {
    const server = app.getHttpServer();
    const auth = bearer(principal(['FINANCE']));
    for (const query of ['?year=2019', '?year=abc', '?year=2026&extra=1']) {
      const res = await request(server).get(`${PATH}${query}`).set('Authorization', auth).expect(422);
      expect(bodyOf(res).error.code).toBe('VALIDATION_ERROR');
    }
    expect(read).not.toHaveBeenCalled();
  });

  it('VD-R1l (HTTP serializer): accepts kpi3.percent above 100 (e.g. 10/6 = 166.7%) at both top-level and byApplication', async () => {
    const over100 = {
      ...EMPTY_SUMMARY,
      kpi3: { percent: 166.7, activeSeats: 10, purchasedSeats: 6, assessedOn: '2026-12-06' },
      byApplication: [
        {
          applicationId: '00000000-0000-4000-8000-0000000000a1',
          applicationName: 'Figma',
          potential: EMPTY_SUMMARY.potential,
          avoided: EMPTY_SUMMARY.avoided,
          realised: EMPTY_SUMMARY.realised,
          reclaimedSeats: 0,
          cancelledPersonalPlans: 0,
          kpi3: { percent: 166.7, activeSeats: 10, purchasedSeats: 6, assessedOn: '2026-12-06' },
        },
      ],
    };
    read.mockResolvedValue(over100);

    const res = await request(app.getHttpServer())
      .get(`${PATH}?year=2026`)
      .set('Authorization', bearer(principal(['FINANCE'])))
      .expect(200);
    expect(res.body).toMatchObject({
      success: true,
      data: {
        kpi3: { percent: 166.7 },
        byApplication: [{ kpi3: { percent: 166.7 } }],
      },
    });
  });
});
