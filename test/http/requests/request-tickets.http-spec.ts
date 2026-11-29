import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import {
  EmployeeNotStartedError,
  FinanceSetupIncompleteError,
} from '../../../src/modules/organization/public/organization.errors';
import {
  AccessRequestNoDepartmentError,
  AccessRequestSuperAdminCannotRequestError,
} from '../../../src/modules/requests/access-request/access-request.errors';
import { RequestPartyIneligibleError } from '../../../src/modules/identity-access/public/request-party.errors';
import {
  RequestTicketItemsRefusedError,
  RequestTicketTooManyItemsError,
} from '../../../src/modules/requests/request-ticket/request-ticket.errors';
import { RequestTicketSubmissionService } from '../../../src/modules/requests/request-ticket-submission/request-ticket-submission.service';
import { bodyOf } from '../../support/api-body';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';

const TICKET_ID = '11111111-1111-4111-8111-111111111111';
const REQ_ID = '22222222-2222-4222-8222-222222222222';
const EMP_ID = '33333333-3333-4333-8333-333333333333';
const DEPT_ID = '44444444-4444-4444-8444-444444444444';
const PLAN_ID = '55555555-5555-4555-8555-555555555555';

const ticketWire = {
  id: TICKET_ID,
  requester: { employeeId: EMP_ID, employeeCode: 'E1', fullName: 'Nguyen Van A' },
  department: { id: DEPT_ID, code: 'P-DES', name: 'Design' },
  submittedAt: '2026-06-01T08:00:00.000Z',
  status: 'IN_PROGRESS',
  items: [
    {
      position: 1,
      requestId: REQ_ID,
      plan: { id: PLAN_ID, name: 'Miro Business' },
      state: 'PENDING',
      termMonths: 4,
      routingMode: 'VIA_HEAD',
      latestReply: null,
    },
  ],
};

describe('requestTicketSubmit HTTP contract', () => {
  let app: INestApplication<App>;
  const submit = jest.fn();
  const auth = bearer(principal(['EMPLOYEE'], { employeeId: EMP_ID }));

  beforeAll(async () => {
    app = await createHttpContractApp({
      overrides: [{ token: RequestTicketSubmissionService, useValue: { submit } }],
    });
  });

  beforeEach(() => {
    jest.resetAllMocks();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('requires authentication', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/request-tickets')
      .send({ items: [{ planId: PLAN_ID, businessReason: 'Design work', termMonths: 4 }] })
      .expect(401);
    expect(submit).not.toHaveBeenCalled();
  });

  it('returns 201 REQUEST_TICKET.SUBMITTED with ticket wire payload', async () => {
    submit.mockResolvedValueOnce(ticketWire);
    const body = { items: [{ planId: PLAN_ID, businessReason: 'Design work', termMonths: 4 }] };

    const response = await request(app.getHttpServer())
      .post('/api/v1/request-tickets')
      .set('Authorization', auth)
      .send(body)
      .expect(201);

    expect(bodyOf(response).message).toBe('REQUEST_TICKET.SUBMITTED');
    expect((response.body as { data: { ticket: typeof ticketWire } }).data.ticket).toEqual(ticketWire);
    expect(submit).toHaveBeenCalledWith(expect.objectContaining({ employeeId: EMP_ID }), body);
  });

  it('rejects empty items, >20 items, blank item businessReason, and unknown fields with 422 VALIDATION_ERROR', async () => {
    const emptyRes = await request(app.getHttpServer())
      .post('/api/v1/request-tickets')
      .set('Authorization', auth)
      .send({ items: [] })
      .expect(422);
    expect(bodyOf(emptyRes).error.code).toBe('VALIDATION_ERROR');

    const overCapItems = Array.from({ length: 21 }, () => ({
      planId: PLAN_ID,
      businessReason: 'Too many',
      termMonths: 4,
    }));
    const overCapRes = await request(app.getHttpServer())
      .post('/api/v1/request-tickets')
      .set('Authorization', auth)
      .send({ items: overCapItems })
      .expect(422);
    expect(bodyOf(overCapRes).error.code).toBe('VALIDATION_ERROR');

    const blankReasonRes = await request(app.getHttpServer())
      .post('/api/v1/request-tickets')
      .set('Authorization', auth)
      .send({
        items: [
          { planId: PLAN_ID, businessReason: 'Valid reason', termMonths: 4 },
          { planId: PLAN_ID, businessReason: '   ', termMonths: 4 },
        ],
      })
      .expect(422);
    expect(bodyOf(blankReasonRes).error.code).toBe('VALIDATION_ERROR');
    expect((blankReasonRes.body as { error: { details: unknown } }).error.details).toEqual({
      issues: [{ code: 'too_small', path: 'items.1.businessReason' }],
    });

    const extraFieldRes = await request(app.getHttpServer())
      .post('/api/v1/request-tickets')
      .set('Authorization', auth)
      .send({ items: [{ planId: PLAN_ID, businessReason: 'Valid' }], extra: true })
      .expect(422);
    expect(bodyOf(extraFieldRes).error.code).toBe('VALIDATION_ERROR');

    expect(submit).not.toHaveBeenCalled();
  });

  it('maps RequestTicketTooManyItemsError to 422 REQUEST_TICKET.TOO_MANY_ITEMS', async () => {
    submit.mockRejectedValueOnce(new RequestTicketTooManyItemsError(7));
    const sevenItems = Array.from({ length: 7 }, () => ({ planId: PLAN_ID, businessReason: 'Design work' }));

    const response = await request(app.getHttpServer())
      .post('/api/v1/request-tickets')
      .set('Authorization', auth)
      .send({ items: sevenItems })
      .expect(422);

    expect(bodyOf(response).error.code).toBe('REQUEST_TICKET.TOO_MANY_ITEMS');
    expect((response.body as { error: { details: unknown } }).error.details).toEqual({ max: 6, count: 7 });
  });

  it('maps RequestTicketItemsRefusedError to 422 REQUEST_TICKET.ITEMS_REFUSED', async () => {
    const items = [{ position: 2, planId: PLAN_ID, reason: 'NOT_PAID_IN_CATALOG' as const }];
    submit.mockRejectedValueOnce(new RequestTicketItemsRefusedError(items));

    const response = await request(app.getHttpServer())
      .post('/api/v1/request-tickets')
      .set('Authorization', auth)
      .send({ items: [{ planId: PLAN_ID, businessReason: 'Design work' }] })
      .expect(422);

    expect(bodyOf(response).error.code).toBe('REQUEST_TICKET.ITEMS_REFUSED');
    expect((response.body as { error: { details: unknown } }).error.details).toEqual({ items });
  });

  it('maps RequestPartyIneligibleError to 422 REQUEST_PARTY.INELIGIBLE', async () => {
    submit.mockRejectedValueOnce(
      new RequestPartyIneligibleError({ reason: 'SPENDING_APPROVER', party: 'REQUESTER', employeeIds: [EMP_ID] }),
    );

    const response = await request(app.getHttpServer())
      .post('/api/v1/request-tickets')
      .set('Authorization', auth)
      .send({ items: [{ planId: PLAN_ID, businessReason: 'Design work' }] })
      .expect(422);

    expect(bodyOf(response).error.code).toBe('REQUEST_PARTY.INELIGIBLE');
  });

  it('maps AccessRequestSuperAdminCannotRequestError to 403 ACCESS_REQUEST.SUPER_ADMIN_CANNOT_REQUEST', async () => {
    submit.mockRejectedValueOnce(new AccessRequestSuperAdminCannotRequestError());

    const response = await request(app.getHttpServer())
      .post('/api/v1/request-tickets')
      .set('Authorization', auth)
      .send({ items: [{ planId: PLAN_ID, businessReason: 'Design work' }] })
      .expect(403);

    expect(bodyOf(response).error.code).toBe('ACCESS_REQUEST.SUPER_ADMIN_CANNOT_REQUEST');
  });

  it.each([
    [new AccessRequestNoDepartmentError(), 'ACCESS_REQUEST.NO_DEPARTMENT'],
    [new EmployeeNotStartedError(), 'EMPLOYEE.NOT_STARTED'],
    [new FinanceSetupIncompleteError(DEPT_ID), 'FINANCE.SETUP_INCOMPLETE'],
  ])('maps party conflict %s to 409', async (error, code) => {
    submit.mockRejectedValueOnce(error);

    const response = await request(app.getHttpServer())
      .post('/api/v1/request-tickets')
      .set('Authorization', auth)
      .send({ items: [{ planId: PLAN_ID, businessReason: 'Design work' }] })
      .expect(409);

    expect(bodyOf(response).error.code).toBe(code);
  });
});
