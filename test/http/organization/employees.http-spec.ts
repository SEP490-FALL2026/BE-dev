import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { bodyOf } from '../../support/api-body';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';

const SUPER_ADMIN = principal(['SUPER_ADMIN']);

/** What a form sent before `QĐ-93f`: no employee write takes an HR basis any more, so a body that still carries one is refused. */
const HR_BASIS_BODY = {
  type: 'LABOR_CONTRACT',
  reference: 'HD-2026-001',
  issuer: 'HR Department',
  issuedOn: '2026-10-01',
};

const VALID = {
  employeeCode: 'E-100',
  fullName: 'Nguyen Van A',
  workEmail: 'a@acme.vn',
  employmentType: 'STAFF',
  hireDate: '2026-10-01',
  departmentCode: 'P-OPS',
  jobTitle: 'Administrator',
};

let app: INestApplication<App>;

beforeAll(async () => {
  app = await createHttpContractApp();
});

afterAll(async () => {
  await app?.close();
});

describe('POST /api/v1/employees (e2e, no database)', () => {
  const post = (body: unknown, caller = SUPER_ADMIN) =>
    request(app.getHttpServer())
      .post('/api/v1/employees')
      .set('Authorization', bearer(caller))
      .send(body as object);

  it('requires a Bearer token', async () => {
    const response = await request(app.getHttpServer()).post('/api/v1/employees').send(VALID).expect(401);

    expect(bodyOf(response).error.code).toBe('AUTHENTICATION_REQUIRED');
  });

  it.each([
    ['the IT Admin, who no longer enters people (QĐ-82i)', ['IT_ADMIN'], []],
    ['the finance officer', ['FINANCE'], []],
    ['an employee', ['EMPLOYEE'], []],
    ['an account with no role', [], []],
    ['a department head, whose role is derived', [], ['MANAGER']],
  ])('refuses %s with 403', async (_name, direct, derived) => {
    const response = await post(VALID, principal([...direct, ...derived])).expect(403);

    expect(bodyOf(response).error.code).toBe('AUTHORIZATION.FORBIDDEN');
  });

  describe('validation', () => {
    it('reports an invalid employee code as a row reason', async () => {
      const response = await post({ ...VALID, employeeCode: '  ' }).expect(422);
      expect(bodyOf(response).error.code).toBe('EMPLOYEE.ROW_INVALID');
    });

    it.each([
      ['no employee code', { ...VALID, employeeCode: undefined }],
      ['no full name', { ...VALID, fullName: undefined }],
      ['no employment type', { ...VALID, employmentType: undefined }],
      ['an employment type that is not one', { ...VALID, employmentType: 'BOSS' }],
      ['no hire date', { ...VALID, hireDate: undefined }],
      ['a hire date that is not a date', { ...VALID, hireDate: '2026-02-30' }],
      ['a hire date in the wrong shape', { ...VALID, hireDate: '01/10/2026' }],
      ['a work email that is not an email', { ...VALID, workEmail: 'not an email' }],
      ['a work email whose name is only a tag, which cannot be normalized', { ...VALID, workEmail: '+x@acme.vn' }],
      ['an unknown field', { ...VALID, roles: ['SUPER_ADMIN'] }],
      ['an HR basis, which no employee write takes since QĐ-93f', { ...VALID, hrBasis: HR_BASIS_BODY }],
      ['a cost center sent by the client', { ...VALID, costCenterId: '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d11' }],
      ['a catalogue entry for the title, which is free text now (QĐ-87e)', { ...VALID, jobTitleId: 'X' }],
      ['a job title that is not text', { ...VALID, jobTitle: 42 }],
      ['a job title longer than the form takes', { ...VALID, jobTitle: 'x'.repeat(1001) }],
    ])('turns away a request with %s, 422 VALIDATION_ERROR', async (_name, body) => {
      const response = await post(body).expect(422);

      expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
    });
  });
});

describe('PATCH /api/v1/employees/{id} (e2e, no database)', () => {
  const ID = '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d11';
  const CHANGE = { fullName: 'Nguyễn Văn A' };

  const patch = (path: string, body: unknown, caller = SUPER_ADMIN) =>
    request(app.getHttpServer())
      .patch(path)
      .set('Authorization', bearer(caller))
      .send(body as object);

  it('requires a Bearer token', async () => {
    const response = await request(app.getHttpServer()).patch(`/api/v1/employees/${ID}`).send(CHANGE).expect(401);

    expect(bodyOf(response).error.code).toBe('AUTHENTICATION_REQUIRED');
  });

  it.each([
    ['the IT Admin, who keeps the technical work only and no longer corrects records (F10, QĐ-87a)', ['IT_ADMIN'], []],
    ['the finance officer', ['FINANCE'], []],
    ['an employee', ['EMPLOYEE'], []],
    ['an account with no role', [], []],
    ['a department head, whose role is derived', [], ['MANAGER']],
  ])('refuses %s with 403', async (_name, direct, derived) => {
    const response = await patch(`/api/v1/employees/${ID}`, CHANGE, principal([...direct, ...derived])).expect(403);

    expect(bodyOf(response).error.code).toBe('AUTHORIZATION.FORBIDDEN');
  });

  it.each([
    ['an HR basis, which no employee write takes since QĐ-93f', { ...CHANGE, hrBasis: HR_BASIS_BODY }],
    ['a field that is not an official one', { ...CHANGE, departmentCode: 'P-OPS' }],
    ['a status', { ...CHANGE, status: 'TERMINATED' }],
    ['a hire date that is not a date', { ...CHANGE, hireDate: '2026-02-30' }],
    ['an unknown kind of staff', { ...CHANGE, employmentType: 'BOSS' }],
    ['a catalogue entry for the title, which is free text now (QĐ-87e)', { ...CHANGE, jobTitleId: 'X' }],
    ['a job title that is not text', { ...CHANGE, jobTitle: 42 }],
    ['a job title longer than the form takes', { ...CHANGE, jobTitle: 'x'.repeat(1001) }],
  ])('turns away a request with %s, 422 VALIDATION_ERROR', async (_name, body) => {
    expect(bodyOf(await patch(`/api/v1/employees/${ID}`, body).expect(422)).error.code).toBe('VALIDATION_ERROR');
  });

  it('turns away an id that is not a UUID, 422 VALIDATION_ERROR', async () => {
    expect(bodyOf(await patch('/api/v1/employees/not-an-id', CHANGE).expect(422)).error.code).toBe('VALIDATION_ERROR');
  });
});

describe('GET /api/v1/employees (e2e, no database)', () => {
  const get = (query = '', caller = SUPER_ADMIN) =>
    request(app.getHttpServer())
      .get(`/api/v1/employees${query ? `?${query}` : ''}`)
      .set('Authorization', bearer(caller));

  it('requires a Bearer token', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/employees').expect(401);

    expect(bodyOf(response).error.code).toBe('AUTHENTICATION_REQUIRED');
  });

  it.each([
    ['the IT Admin', ['IT_ADMIN'], []],
    ['the finance officer', ['FINANCE'], []],
    ['an employee', ['EMPLOYEE'], []],
    ['an account with no role', [], []],
    ['a department head, whose role is derived', [], ['MANAGER']],
    ['a spending approver', ['SPENDING_APPROVER'], []],
  ])('refuses %s with 403', async (_name, direct, derived) => {
    const response = await get('', principal([...direct, ...derived])).expect(403);

    expect(bodyOf(response).error.code).toBe('AUTHORIZATION.FORBIDDEN');
  });

  describe('validation', () => {
    it.each([
      ['page 0', 'page=0'],
      ['pageSize 0', 'pageSize=0'],
      ['pageSize 101', 'pageSize=101'],
      ['an unknown query parameter', 'sort=name'],
      ['q longer than 100 characters', `q=${'x'.repeat(101)}`],
      ['departmentId not a UUID', 'departmentId=not-a-uuid'],
      ['invalid workState', 'workState=UNKNOWN'],
      ['invalid employmentType', 'employmentType=CHIEF'],
      ['invalid unplaced flag', 'unplaced=yes'],
      ['invalid hasAccount flag', 'hasAccount=1'],
    ])('turns away %s with 422 VALIDATION_ERROR', async (_name, query) => {
      const response = await get(query).expect(422);

      expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
    });
  });
});

describe('GET /api/v1/employees/{id} (e2e, no database)', () => {
  const ID = '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d11';

  const get = (id: string, caller = SUPER_ADMIN) =>
    request(app.getHttpServer()).get(`/api/v1/employees/${id}`).set('Authorization', bearer(caller));

  it('requires a Bearer token', async () => {
    const response = await request(app.getHttpServer()).get(`/api/v1/employees/${ID}`).expect(401);

    expect(bodyOf(response).error.code).toBe('AUTHENTICATION_REQUIRED');
  });

  it.each([
    ['the IT Admin', ['IT_ADMIN'], []],
    ['the finance officer', ['FINANCE'], []],
    ['an employee', ['EMPLOYEE'], []],
    ['an account with no role', [], []],
    ['a department head, whose role is derived', [], ['MANAGER']],
    ['a spending approver', ['SPENDING_APPROVER'], []],
  ])('refuses %s with 403', async (_name, direct, derived) => {
    const response = await get(ID, principal([...direct, ...derived])).expect(403);

    expect(bodyOf(response).error.code).toBe('AUTHORIZATION.FORBIDDEN');
  });

  it('turns away an id that is not a UUID, 422 VALIDATION_ERROR', async () => {
    const response = await get('not-an-id').expect(422);

    expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
  });
});

describe('POST /api/v1/employees/{id}/hire-date-corrections (e2e, no database, SPEC S12)', () => {
  const ID = '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d11';
  const VALID_BODY = { hireDate: '2026-12-15', reason: 'Dieu chinh theo hop dong lao dong HD-01/2026' };

  const post = (path: string, body: unknown, caller = SUPER_ADMIN) =>
    request(app.getHttpServer())
      .post(path)
      .set('Authorization', bearer(caller))
      .send(body as object);

  it('requires a Bearer token', async () => {
    const response = await request(app.getHttpServer())
      .post(`/api/v1/employees/${ID}/hire-date-corrections`)
      .send(VALID_BODY)
      .expect(401);

    expect(bodyOf(response).error.code).toBe('AUTHENTICATION_REQUIRED');
  });

  it.each([
    ['VD-S12e IT Admin', ['IT_ADMIN'], []],
    ['the finance officer', ['FINANCE'], []],
    ['an employee', ['EMPLOYEE'], []],
    ['a department head', [], ['MANAGER']],
  ])('VD-S12e refuses %s with 403 AUTHORIZATION.FORBIDDEN', async (_name, direct, derived) => {
    const response = await post(
      `/api/v1/employees/${ID}/hire-date-corrections`,
      VALID_BODY,
      principal([...direct, ...derived]),
    ).expect(403);

    expect(bodyOf(response).error.code).toBe('AUTHORIZATION.FORBIDDEN');
  });

  it.each([
    ['missing reason', { hireDate: '2026-12-15' }],
    ['blank reason', { hireDate: '2026-12-15', reason: '    \t  ' }],
    ['reason over 500 characters', { hireDate: '2026-12-15', reason: 'a'.repeat(501) }],
    ['invalid hireDate', { hireDate: '2026-02-30', reason: 'Valid reason' }],
    ['unknown extra field', { ...VALID_BODY, fullName: 'Other' }],
  ])('VD-S12c turns away %s with 422 VALIDATION_ERROR', async (_name, body) => {
    const response = await post(`/api/v1/employees/${ID}/hire-date-corrections`, body).expect(422);

    expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
  });

  it('turns away an id that is not a UUID with 422 VALIDATION_ERROR', async () => {
    const response = await post('/api/v1/employees/not-an-id/hire-date-corrections', VALID_BODY).expect(422);

    expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
  });
});
