import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import {
  StockIdleTaskAlreadyDoneError,
  StockIdleTaskNotAssigneeError,
  StockIdleTaskNotFoundError,
} from '../../../src/modules/budgets/stock-idle-task/stock-idle-task.errors';
import { StockIdleTaskService } from '../../../src/modules/budgets/stock-idle-task/stock-idle-task.service';
import { bodyOf } from '../../support/api-body';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';

const PATH = '/api/v1/stock-idle-tasks';
const ID = '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d11';
const BODY = { outcome: 'REASSIGN', note: 'given to a new hire' };

/** The routes of the stock tasks (budget-lite H5, AC-16): who may call them, what is asked, and each refusal with its code (e2e, no database). */
describe('the routes of the stock idle tasks (e2e, no database)', () => {
  let app: INestApplication<App>;
  const list = jest.fn();
  const recordOutcome = jest.fn();
  const as = (roles: string[]) => bearer(principal(roles));
  const post = (body: object, roles: string[] = ['IT_ADMIN']) =>
    request(app.getHttpServer()).post(`${PATH}/${ID}/outcome`).set('Authorization', as(roles)).send(body);

  beforeAll(async () => {
    app = await createHttpContractApp({
      overrides: [{ token: StockIdleTaskService, useValue: { list, recordOutcome } }],
    });
  });

  afterAll(async () => {
    await app?.close();
  });

  it('lets IT Admins, Finance and the Super Admin list them, and nobody else', async () => {
    list.mockResolvedValue({ items: [], pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 0 } });
    for (const roles of [['IT_ADMIN'], ['FINANCE'], ['SUPER_ADMIN']]) {
      await request(app.getHttpServer()).get(PATH).set('Authorization', as(roles)).expect(200);
    }
    for (const roles of [['MANAGER'], ['EMPLOYEE'], ['SPENDING_APPROVER']]) {
      const response = await request(app.getHttpServer()).get(PATH).set('Authorization', as(roles)).expect(403);

      expect(bodyOf(response).error.code).toBe('AUTHORIZATION.FORBIDDEN');
    }
  });

  it('refuses a bad query and a body without an outcome or a note', async () => {
    for (const query of [{ month: '2026-13' }, { mine: 'yes' }, { state: 'CLOSED' }, { x: 1 }]) {
      const response = await request(app.getHttpServer())
        .get(PATH)
        .query(query)
        .set('Authorization', as(['IT_ADMIN']))
        .expect(422);

      expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
    }
    for (const body of [{}, { outcome: 'REASSIGN' }, { ...BODY, note: ' ' }, { ...BODY, outcome: 'BUY' }]) {
      expect(bodyOf(await post(body).expect(422)).error.code).toBe('VALIDATION_ERROR');
    }
    expect(bodyOf(await post(BODY, ['FINANCE']).expect(403)).error.code).toBe('AUTHORIZATION.FORBIDDEN');
  });

  it.each([
    [new StockIdleTaskNotFoundError(), 404, 'STOCK_IDLE_TASK.NOT_FOUND'],
    [new StockIdleTaskNotAssigneeError(), 403, 'STOCK_IDLE_TASK.NOT_ASSIGNEE'],
    [new StockIdleTaskAlreadyDoneError(), 409, 'STOCK_IDLE_TASK.ALREADY_DONE'],
  ])('answers %s as %d %s', async (error, status, code) => {
    recordOutcome.mockRejectedValueOnce(error);

    expect(bodyOf(await post(BODY).expect(status)).error.code).toBe(code);
  });
});
