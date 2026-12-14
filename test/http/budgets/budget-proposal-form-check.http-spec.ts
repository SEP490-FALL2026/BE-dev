import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { TransactionRunner, type DbTx } from '../../../src/infrastructure/database/transaction-runner';
import { BudgetFactsService } from '../../../src/modules/budgets/budget/budget-facts.service';
import { BudgetNotYourCostCenterError } from '../../../src/modules/budgets/budget/budget.errors';
import { bodyOf } from '../../support/api-body';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';

const FORM_CHECK = '/api/v1/budget-proposals/form-check';
const attachmentId = '8b87d8dd-a379-44c8-b4d6-2b07f9e44635';

describe('BM-10 form check over HTTP', () => {
  let app: INestApplication<App>;
  const requireHeadOfAnyUnit = jest.fn().mockRejectedValue(new BudgetNotYourCostCenterError());

  beforeAll(async () => {
    app = await createHttpContractApp({
      overrides: [
        { token: TransactionRunner, useValue: { run: <T>(work: (tx: DbTx) => Promise<T>) => work({} as DbTx) } },
        {
          token: BudgetFactsService,
          useValue: { today: () => Promise.resolve('2026-12-14'), requireHeadOfAnyUnit },
        },
      ],
    });
  });

  afterAll(async () => app?.close());

  const send = (employeeId = 'e1') =>
    request(app.getHttpServer())
      .post(FORM_CHECK)
      .set('Authorization', bearer(principal(['MANAGER'], { employeeId })))
      .send({ attachmentId });

  it('VD-40c refuses a manager who is no longer the head of a department', async () => {
    const response = await send().expect(403);
    expect(bodyOf(response).error.code).toBe('BUDGET.NOT_YOUR_COST_CENTER');
    expect(requireHeadOfAnyUnit).toHaveBeenCalledWith('e1', '2026-12-14', expect.anything());
  });

  it('answers 429 for an overlapping check by the same employee and releases the lock on error', async () => {
    let entered!: () => void;
    let release!: () => void;
    const checking = new Promise<void>((resolve) => (entered = resolve));
    const blocked = new Promise<void>((resolve) => (release = resolve));
    requireHeadOfAnyUnit.mockImplementationOnce(async () => {
      entered();
      await blocked;
      throw new BudgetNotYourCostCenterError();
    });
    const first = send()
      .expect(403)
      .then((response) => response);
    try {
      await checking;
      const concurrent = await send().expect(429);
      expect(bodyOf(concurrent).error.code).toBe('HTTP_TOO_MANY_REQUESTS');
      await send('e2').expect(403);
    } finally {
      release();
      await first;
    }
    await send().expect(403);
  });
});
