import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { ApiAccount } from '../../support/api-accounts';
import { InvoiceHarness } from '../../support/invoice-harness';
import { handOthersToSecondItAdmin } from '../../support/second-it-admin';

const h = new InvoiceHarness();

interface TaskWire {
  id: string;
  subjectKind: 'SUBSCRIPTION' | 'REQUEST' | 'LICENSE_LOT';
  subjectId: string;
  paymentDate: string;
  dueOn: string;
  state: 'OPEN' | 'DONE';
  closedReason: 'INVOICED' | 'ENDED' | null;
  overdue: boolean;
}

/**
 * Periodic invoice submission tasks over real PostgreSQL (L1b, F-1, F-2, F-14, AC-1.2):
 * visibility by IT Admin vs Finance, 404 for another IT Admin, overdue=true filter,
 * and same-request reconcile on POST /purchase-invoices (-> DONE INVOICED) and POST /:id/return (-> OPEN).
 */
describe('invoice tasks over PostgreSQL (integration; F-1, F-2, F-14, AC-1.2)', () => {
  let it2: ApiAccount;
  let numbers = 0;

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    it2 = await handOthersToSecondItAdmin(h);
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  const tasksApi = (path: string, account: ApiAccount) =>
    request(h.server()).get(`/api/v1/invoice-tasks${path}`).set(h.as(account));

  const document = async (account: ApiAccount): Promise<string> => {
    const id = randomUUID();
    numbers += 1;
    await h.ctx.sql.query(
      `INSERT INTO document_attachments (id, organization_id, purpose, status, file_name, content_type, size_bytes, object_key,
         final_object_key, uploaded_by_app_user_id)
       VALUES ($1, $2, 'PURCHASE_DOCUMENT'::"DocumentPurpose", 'PENDING_ATTACH', 'inv.pdf', 'application/pdf', 1000, $3, $4, $5)`,
      [id, h.seed.organizationId, `pending/${id}`, `final/${id}`, account.appUserId],
    );
    return id;
  };

  it('scopes IT_ADMIN to own tasks, returns 404 INVOICE_TASK.NOT_FOUND for another IT, lets Finance see all, filters overdue=true, and reconciles AC-1.2 on submit/return', async () => {
    const sub = await h.subscription(10, 'K2');
    await h.ctx.sql.query(
      `UPDATE subscriptions
       SET responsible_it_admin_employee_id = $2,
           original_unit_price_minor = 1500,
           original_currency = 'USD',
           start_date = $3::date,
           renewal_date = $4::date
       WHERE id = $1`,
      [sub, h.it1.employeeId, `${h.year}-01-05`, `${h.year}-12-05`],
    );

    const overdueTaskId = randomUUID();
    const futureTaskId = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO invoice_tasks (id, organization_id, subject_kind, subject_id, payment_date, due_on, state)
       VALUES ($1, $2, 'SUBSCRIPTION', $3, $4::date, '2020-01-10'::date, 'OPEN'),
              ($5, $2, 'SUBSCRIPTION', $3, $6::date, '2099-12-31'::date, 'OPEN')`,
      [overdueTaskId, h.seed.organizationId, sub, `${h.year}-06-05`, futureTaskId, `${h.year}-07-05`],
    );

    // IT1 sees own tasks; IT2 does not and gets 404 INVOICE_TASK.NOT_FOUND on GET /:id; Finance sees all.
    const it1List = h.dataOf<{ items: TaskWire[] }>(await tasksApi('', h.it1).expect(200));
    expect(it1List.items.map((t) => t.id)).toEqual(expect.arrayContaining([overdueTaskId, futureTaskId]));

    const it2List = h.dataOf<{ items: TaskWire[] }>(await tasksApi('', it2).expect(200));
    expect(it2List.items.map((t) => t.id)).not.toContain(overdueTaskId);

    const it2Detail = await tasksApi(`/${overdueTaskId}`, it2).expect(404);
    expect((it2Detail.body as { error: { code: string } }).error.code).toBe('INVOICE_TASK.NOT_FOUND');

    const finList = h.dataOf<{ items: TaskWire[] }>(await tasksApi('', h.finance).expect(200));
    expect(finList.items.map((t) => t.id)).toEqual(expect.arrayContaining([overdueTaskId, futureTaskId]));

    // overdue=true returns only OPEN overdue tasks.
    const overdueList = h.dataOf<{ items: TaskWire[] }>(await tasksApi('?overdue=true', h.finance).expect(200));
    expect(overdueList.items.map((t) => t.id)).toContain(overdueTaskId);
    expect(overdueList.items.map((t) => t.id)).not.toContain(futureTaskId);

    // AC-1.2: POST /purchase-invoices closes task to DONE INVOICED in the same request.
    numbers += 1;
    const submitted = h.dataOf<{ id: string }>(
      await request(h.server())
        .post('/api/v1/purchase-invoices')
        .set(h.as(h.it1))
        .send({
          link: { subscriptionId: sub },
          vendorInvoiceNumber: `INV-TASK-${numbers}`,
          issuedOn: `${h.year}-06-06`,
          servicePeriodMonth: `${h.year}-06`,
          quantity: 10,
          unitPrice: { amount: '15', currency: 'USD' },
          exchangeRate: { rate: '25000', rateDate: `${h.year}-06-06`, source: 'VCB' },
          taxAmount: { amount: '0', currency: 'VND' },
          paymentSource: 'COMPANY',
          documentIds: [await document(h.it1)],
        })
        .expect(201),
    );

    const afterSubmit = h.dataOf<TaskWire>(await tasksApi(`/${overdueTaskId}`, h.it1).expect(200));
    expect(afterSubmit).toMatchObject({ state: 'DONE', closedReason: 'INVOICED' });

    // AC-1.2: POST /purchase-invoices/:id/return reopens task to OPEN in the same request.
    await request(h.server())
      .post(`/api/v1/purchase-invoices/${submitted.id}/return`)
      .set(h.as(h.finance))
      .send({ reason: 'Sai kỳ hóa đơn' })
      .expect(201);

    const afterReturn = h.dataOf<TaskWire>(await tasksApi(`/${overdueTaskId}`, h.it1).expect(200));
    expect(afterReturn).toMatchObject({ state: 'OPEN', closedReason: null });
  });
});
