import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { BudgetNotYourCostCenterError } from '../../../src/modules/budgets/budget/budget.errors';
import { CarriedOverService } from '../../../src/modules/budgets/carried-over/carried-over.service';
import { bodyOf } from '../../support/api-body';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';

const ENG_CC = '00000000-0000-4000-8000-000000000011';
const FIN_CC = '00000000-0000-4000-8000-000000000022';
const MISSING_CC = '00000000-0000-4000-8000-000000000099';

describe('GET /api/v1/budget-cycles/:year/carried-over HTTP contract (SPEC §4.2.4, VD-17, VD-17b)', () => {
  let app: INestApplication<App>;
  const listMock = jest.fn();

  beforeAll(async () => {
    app = await createHttpContractApp({
      overrides: [{ token: CarriedOverService, useValue: { list: listMock } }],
    });
  });

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(() => {
    listMock.mockReset();
  });

  it('VD-17b: FINANCE reading carried-over without costCenterId receives 422 VALIDATION_ERROR', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/budget-cycles/2027/carried-over')
      .set('Authorization', bearer(principal(['FINANCE'])))
      .expect(422);

    expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
    expect(listMock).not.toHaveBeenCalled();
  });

  it('VD-17: MANAGER reading another Cost Center or a non-existent Cost Center receives 403 BUDGET.NOT_YOUR_COST_CENTER', async () => {
    listMock.mockRejectedValue(new BudgetNotYourCostCenterError());

    for (const costCenterId of [FIN_CC, MISSING_CC]) {
      const response = await request(app.getHttpServer())
        .get(`/api/v1/budget-cycles/2027/carried-over?costCenterId=${costCenterId}`)
        .set('Authorization', bearer(principal(['MANAGER'])))
        .expect(403);

      expect(bodyOf(response).error.code).toBe('BUDGET.NOT_YOUR_COST_CENTER');
    }
  });

  it('returns 200 with paginated items and totals for authorized roles', async () => {
    const payload = {
      items: [
        {
          requestId: '00000000-0000-4000-8000-000000000101',
          applicationName: 'Figma',
          planName: 'Pro',
          departmentId: '00000000-0000-4000-8000-000000000201',
          group: 'APPROVED',
          amount: { amount: '2000000', currency: 'VND' },
          state: 'AWAITING_EXECUTION',
        },
      ],
      lateGrantCarries: [],
      pagination: { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 },
      totals: {
        approved: { amount: '2000000', currency: 'VND' },
        pendingSpend: { amount: '0', currency: 'VND' },
      },
    };
    listMock.mockResolvedValue(payload);

    for (const role of ['FINANCE', 'SPENDING_APPROVER', 'MANAGER']) {
      const response = await request(app.getHttpServer())
        .get(`/api/v1/budget-cycles/2027/carried-over?costCenterId=${ENG_CC}`)
        .set('Authorization', bearer(principal([role])))
        .expect(200);

      expect((response.body as { data: unknown }).data).toEqual(payload);
    }
  });

  it('refuses EMPLOYEE role with 403', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/budget-cycles/2027/carried-over?costCenterId=${ENG_CC}`)
      .set('Authorization', bearer(principal(['EMPLOYEE'])))
      .expect(403);
  });
});
