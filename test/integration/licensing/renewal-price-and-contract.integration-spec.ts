import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import request from 'supertest';
import { addDays, monthBoundsOf } from '../../../src/core/business-date';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { ContractSubscriptionRepo } from '../../../src/modules/catalog/contract/contract-subscription.repo';
import { SubscriptionPeriodApi } from '../../../src/modules/catalog/public/subscription-period.api';
import type { NextPeriodInput } from '../../../src/modules/catalog/public/subscription-period.types';
import { declareSubscription } from '../../support/builders/catalog.builder';
import { insertLegacySubscription } from '../../support/builders/legacy-subscription.builder';
import { Barrier } from '../../support/concurrency-harness';
import { insertPendingEvidence } from '../../support/evidence-file';
import { waitForLockShape, waitForLockWaiters } from '../../support/lock-wait';
import { signPurchaseInvoice } from '../../support/purchase-invoice-signing';
import { RenewalHarness } from '../../support/renewal-harness';

const h = new RenewalHarness();
const nextStart = '2027-01-01';
const oldEnd = '2026-12-31';

describe('renewal original price and contract carry (integration, real PostgreSQL)', () => {
  beforeAll(async () => {
    await h.start();
    await h.withApprover();
  }, 120_000);
  afterAll(async () => h.stop());

  async function term({ commitmentTermMonths = 1, autoRenew = false } = {}) {
    const planId = await h.plan('K2');
    return declareSubscription(h.ctx, h.it1.accessToken, {
      startDate: commitmentTermMonths === 12 ? '2026-01-01' : '2026-12-01',
      endDate: oldEnd,
      commitmentTermMonths,
      billingCycle: 'MONTHLY',
      autoRenew,
      originalPrice: { amount: '4', currency: 'USD' },
      lines: [{ planId, quantity: 8, monthlyUnitPrice: { amount: '100000', currency: 'VND' } }],
    });
  }

  async function occupiedAutoTerm() {
    const unit = await h.unit();
    const [holder] = unit.members;
    await h.ctx.sql.query("UPDATE employees SET hire_date = '2026-12-01' WHERE id = $1", [holder.employeeId]);
    await h.ctx.sql.query("UPDATE employee_placements SET valid_from = '2026-12-01' WHERE employee_id = $1", [
      holder.employeeId,
    ]);
    const subscriptionId = await term({ autoRenew: true });
    await h.seatOf(holder, { subscriptionId }, { grantedOn: '2026-12-01' });
    return subscriptionId;
  }

  async function autoSuccessorOf(previousSubscriptionId: string, startDate: string) {
    const {
      rows: [row],
    } = await h.ctx.sql.query<{ id: string; start_date: string }>(
      `SELECT s.id, s.start_date::text FROM subscriptions s
        JOIN subscription_renewals r ON r.next_subscription_id = s.id AND r.auto_recorded
        WHERE s.renewed_from_id = $1`,
      [previousSubscriptionId],
    );
    expect(row?.start_date).toBe(startDate);

    return row.id;
  }

  const lineOf = async (subscriptionId: string) =>
    (
      await h.ctx.sql.query<{ id: string; updated_at: Date; monthly_price: string; minimum_seats: number | null }>(
        'SELECT id, updated_at, monthly_unit_price_minor::text AS monthly_price, minimum_seats FROM subscription_lines WHERE subscription_id = $1',
        [subscriptionId],
      )
    ).rows[0];

  async function continuePeriod(previousSubscriptionId: string, options: Partial<NextPeriodInput> = {}) {
    const startDate = options.startDate ?? nextStart;
    const line = await lineOf(previousSubscriptionId);
    const input: NextPeriodInput = {
      previousSubscriptionId,
      startDate,
      endDate: addDays(monthBoundsOf(startDate).nextStart, -1),
      billingCycle: 'MONTHLY',
      carrySeats: [],
      lines: [{ previousLineId: line.id, quantity: 8 }],
      autoRenew: false,
      allowsMidTermReduction: false,
      ...options,
    };
    const periods = h.ctx.app.get(SubscriptionPeriodApi, { strict: false });
    const next = await h.ctx.app
      .get(TransactionRunner)
      .run((tx) => periods.recordNextPeriod(tx, h.principal(h.it1, ['IT_ADMIN']), input));

    return next.subscriptionId;
  }

  const originalPrice = async (subscriptionId: string) =>
    (
      await h.ctx.sql.query<{ minor: string | null; currency: string | null }>(
        `SELECT original_unit_price_minor::text AS minor, original_currency AS currency FROM subscriptions WHERE id = $1`,
        [subscriptionId],
      )
    ).rows[0];

  async function submitAndSign(subscriptionId: string, amount: string, netAmount = '800000', currency = 'USD') {
    const documentId = await insertPendingEvidence(h.ctx.sql, {
      organizationId: h.seed.organizationId,
      appUserId: h.it1.appUserId,
      purpose: 'PURCHASE_DOCUMENT',
    });
    const invoice = await request(h.server())
      .post('/api/v1/purchase-invoices/subscription')
      .set(h.as(h.it1))
      .send({
        subscriptionId,
        vendorInvoiceNumber: `N11-${randomUUID()}`,
        issuedOn: nextStart,
        servicePeriodMonth: nextStart.slice(0, 7),
        quantity: 8,
        unitPriceOriginal: { amount, currency },
        netAmount: { amount: netAmount },
        paymentSource: 'COMPANY_CARD',
        documentIds: [documentId],
      })
      .expect(201);
    const { id } = h.dataOf<{ id: string }>(invoice);
    expect((await signPurchaseInvoice(h, id, h.finance)).status).toBe(201);

    return (
      await h.ctx.sql.query<{ mismatches: string[] }>(
        'SELECT mismatches FROM invoice_discrepancy_cases WHERE purchase_invoice_id = $1',
        [id],
      )
    ).rows.flatMap((row) => row.mismatches);
  }

  async function draft(billingCycle?: 'MONTHLY', priced = true) {
    const planId = await h.plan('K2');
    const id = await declareSubscription(h.ctx, h.it1.accessToken, {
      billingCycle,
      commitmentTermMonths: 1,
      autoRenew: false,
      originalPrice: { amount: '4', currency: 'USD' },
      lines: [{ planId, quantity: 8, ...(priced ? { monthlyUnitPrice: { amount: '100000', currency: 'VND' } } : {}) }],
    });

    return { id, planId };
  }

  const patchSubscription = (id: string, change: object) =>
    request(h.server()).patch(`/api/v1/subscriptions/${id}`).set(h.as(h.it1)).send(change).expect(200);

  const dong = (amount: string) => ({ amount, currency: 'VND' });

  it('VD-N11m keeps the foreign price and detects an invoice mismatch after filling the first VND price and cycle', async () => {
    const { id } = await draft(undefined, false);
    const response = await patchSubscription(id, {
      billingCycle: 'MONTHLY',
      startDate: nextStart,
      monthlyUnitPrice: dong('100000'),
    });

    expect(h.dataOf<{ status: string }>(response).status).toBe('ACTIVE');
    expect(await originalPrice(id)).toEqual({ minor: '400', currency: 'USD' });
    expect(await submitAndSign(id, '4.20')).toEqual(['UNIT_PRICE']);
  });

  it('VD-N11n keeps the foreign price when adding the first VND price to a monthly draft', async () => {
    const { id } = await draft('MONTHLY', false);
    await patchSubscription(id, { monthlyUnitPrice: dong('100000') });

    expect(await originalPrice(id)).toEqual({ minor: '400', currency: 'USD' });
  });

  it('VD-N11p compares the derived monthly price when the draft only has a VND payment price', async () => {
    const { id } = await draft(undefined, false);
    await patchSubscription(id, { unitPrice: dong('100000'), originalPrice: { amount: '4', currency: 'USD' } });
    const response = await patchSubscription(id, { billingCycle: 'MONTHLY', startDate: nextStart });

    expect(h.dataOf<{ status: string }>(response).status).toBe('ACTIVE');
    expect(await originalPrice(id)).toEqual({ minor: '400', currency: 'USD' });
  });

  it('VD-N11q clears the foreign price when the recorded price changes before a billing cycle is set', async () => {
    const { id } = await draft(undefined, false);
    await patchSubscription(id, { unitPrice: dong('100000'), originalPrice: { amount: '4', currency: 'USD' } });
    await patchSubscription(id, { monthlyUnitPrice: dong('130000') });

    expect(await originalPrice(id)).toEqual({ minor: null, currency: null });
  });

  it('VD-N11r clears the foreign price when changing an existing cycle while filling the first VND price', async () => {
    const { id } = await draft('MONTHLY', false);
    await patchSubscription(id, {
      billingCycle: 'ANNUAL',
      commitmentTermMonths: 12,
      monthlyUnitPrice: dong('100000'),
    });

    expect(await originalPrice(id)).toEqual({ minor: null, currency: null });
  });

  it('VD-N11s clears the foreign price when the VND payment price changes before setting the cycle', async () => {
    const { id } = await draft(undefined, false);
    await patchSubscription(id, { unitPrice: dong('100000'), originalPrice: { amount: '4', currency: 'USD' } });
    await patchSubscription(id, { unitPrice: dong('130000') });

    expect(await originalPrice(id)).toEqual({ minor: null, currency: null });
  });

  it('VD-N11t clears the foreign price on an explicit null', async () => {
    const { id } = await draft('MONTHLY');
    await patchSubscription(id, { originalPrice: null });

    expect(await originalPrice(id)).toEqual({ minor: null, currency: null });
  });

  async function setDraftLineMinimum(id: string) {
    const line = await lineOf(id);
    await request(h.server())
      .patch(`/api/v1/subscription-lines/${line.id}`)
      .set(h.as(h.it1))
      .send({ expectedUpdatedAt: line.updated_at, minimumSeats: 5 })
      .expect(200);
  }

  it('VD-N19a keeps a draft line minimum when the subscription edit omits vendorMinimumSeats', async () => {
    const { id } = await draft('MONTHLY');
    await setDraftLineMinimum(id);
    await patchSubscription(id, { autoRenew: true });

    expect((await lineOf(id)).minimum_seats).toBe(5);
  });

  it('VD-N19b inherits the saved minimum on a new line and applies explicit updates including null', async () => {
    const { id } = await draft('MONTHLY', false);
    await patchSubscription(id, { vendorMinimumSeats: 5 });
    await patchSubscription(id, { monthlyUnitPrice: dong('100000') });
    expect((await lineOf(id)).minimum_seats).toBe(5);

    await patchSubscription(id, { vendorMinimumSeats: 7 });
    expect((await lineOf(id)).minimum_seats).toBe(7);

    await patchSubscription(id, { vendorMinimumSeats: null });
    expect((await lineOf(id)).minimum_seats).toBeNull();
  });

  it.each([
    ['VD-N19c applies the supplied minimum when activating a draft', { vendorMinimumSeats: 7 }, 7],
    ['VD-N19d clears the minimum on an explicit null when activating a draft', { vendorMinimumSeats: null }, null],
    ['VD-N19e keeps the line minimum when activating a draft with the field omitted', {}, 5],
  ])('%s', async (_name, change, minimumSeats) => {
    const { id } = await draft('MONTHLY');
    await setDraftLineMinimum(id);
    const response = await patchSubscription(id, { ...change, startDate: nextStart });

    expect(h.dataOf<{ status: string }>(response).status).toBe('ACTIVE');
    expect((await lineOf(id)).minimum_seats).toBe(minimumSeats);
  });

  async function repriceDraftLine(id: string) {
    const line = await lineOf(id);
    await request(h.server())
      .patch(`/api/v1/subscription-lines/${line.id}`)
      .set(h.as(h.it1))
      .send({ expectedUpdatedAt: line.updated_at, monthlyUnitPrice: { amount: '130000', currency: 'VND' } })
      .expect(200);
  }

  it('VD-N11i keeps 4 USD when completing the first billing cycle at the same monthly price', async () => {
    const { id } = await draft();
    const activation = await patchSubscription(id, { billingCycle: 'MONTHLY', startDate: nextStart });

    expect(h.dataOf<{ status: string }>(activation).status).toBe('ACTIVE');
    expect(await originalPrice(id)).toEqual({ minor: '400', currency: 'USD' });
    expect(await submitAndSign(id, '4.20')).toEqual(['UNIT_PRICE']);
  });

  it('VD-N18a uses the edited draft line price after activation for requests and invoices', async () => {
    const { id, planId } = await draft('MONTHLY');
    await repriceDraftLine(id);
    const activation = await patchSubscription(id, { startDate: nextStart });

    expect(h.dataOf<{ status: string }>(activation).status).toBe('ACTIVE');
    expect((await lineOf(id)).monthly_price).toBe('130000');
    const {
      members: [member],
    } = await h.unit();
    const sent = await request(h.server())
      .post('/api/v1/access-requests')
      .set(h.as(member.account))
      .send({ planId, termMonths: 1, businessReason: 'Software for work' })
      .expect(201);
    expect(h.dataOf<{ request: { pricing: unknown } }>(sent).request.pricing).toMatchObject({
      unitPrice: { amount: '130000', currency: 'VND' },
    });
    expect(await submitAndSign(id, '130000', '1040000', 'VND')).toEqual([]);
  });

  it('VD-N18b keeps the edited line price when changing auto renewal on a draft', async () => {
    const { id } = await draft('MONTHLY');
    await repriceDraftLine(id);
    const change = await patchSubscription(id, { autoRenew: true });

    expect(h.dataOf<{ status: string }>(change).status).toBe('DRAFT');
    expect((await lineOf(id)).monthly_price).toBe('130000');
  });

  it('VD-N11a keeps the 4 USD price on the automatically recorded period and opens a UNIT_PRICE discrepancy at 4.2 USD', async () => {
    const previous = await occupiedAutoTerm();
    await h.sweepOn('2027-01-02');
    const next = await autoSuccessorOf(previous, nextStart);

    expect(await submitAndSign(next, '4.20')).toEqual(['UNIT_PRICE']);
    expect(await originalPrice(next)).toEqual({ minor: '400', currency: 'USD' });
  });

  it('VD-N11b clears original price when IT records a different monthly price', async () => {
    const previous = await term();
    const { id } = await lineOf(previous);
    const next = await continuePeriod(previous, {
      lines: [{ previousLineId: id, quantity: 8, monthlyUnitPrice: { amount: '105000', currency: 'VND' } }],
    });

    expect(await originalPrice(next)).toEqual({ minor: null, currency: null });
    expect(await submitAndSign(next, '4.20', '840000')).not.toContain('UNIT_PRICE');
  });

  it('VD-N11c clears original price and audits before and after when IT edits the monthly line price', async () => {
    const subscriptionId = await term();
    const line = await lineOf(subscriptionId);
    await request(h.server())
      .patch(`/api/v1/subscription-lines/${line.id}`)
      .set(h.as(h.it1))
      .send({ monthlyUnitPrice: { amount: '105000', currency: 'VND' }, expectedUpdatedAt: line.updated_at })
      .expect(200);

    expect(await originalPrice(subscriptionId)).toEqual({ minor: null, currency: null });
    expect(
      (
        await h.ctx.sql.query(
          `SELECT "before"->>'originalPrice' AS before, "after"->'originalPrice' AS after,
                  "after" ? 'originalPrice' AS has_after
             FROM audit_events WHERE action = 'SUBSCRIPTION_LINE.UPDATED' AND resource_id = $1`,
          [line.id],
        )
      ).rows,
    ).toEqual([{ before: '400 USD', after: null, has_after: true }]);
  });

  it('VD-N11d keeps the 4 USD price when IT edits fields other than price', async () => {
    const subscriptionId = await term();
    await request(h.server())
      .patch(`/api/v1/subscriptions/${subscriptionId}`)
      .set(h.as(h.it1))
      .send({ autoRenew: true })
      .expect(200);

    expect(await originalPrice(subscriptionId)).toEqual({ minor: '400', currency: 'USD' });
  });

  it('VD-N11e does not carry a monthly foreign price into annual payments on a twelve-month commitment', async () => {
    const next = await continuePeriod(await term({ commitmentTermMonths: 12 }), {
      billingCycle: 'ANNUAL',
      endDate: '2027-12-31',
    });

    expect(await originalPrice(next)).toEqual({ minor: null, currency: null });
    expect(await submitAndSign(next, '48', '9600000')).not.toContain('UNIT_PRICE');
  });

  it.each([
    [
      'VD-N11g clears the foreign price when the VND price changes',
      { unitPrice: { amount: '130000', currency: 'VND' } },
    ],
    [
      'VD-N11h clears the foreign price when the payment cycle changes at the same VND amount per payment',
      { billingCycle: 'ANNUAL', unitPrice: { amount: '120000', currency: 'VND' } },
    ],
  ])('%s', async (_name, change) => {
    const subscriptionId = await insertLegacySubscription(
      h.ctx,
      {
        planId: await h.plan('K2'),
        kind: 'TERM',
        billingCycle: 'MONTHLY',
        commitmentTermMonths: 12,
        purchasedQuantity: 8,
        startDate: '2026-01-01',
        endDate: oldEnd,
        unitPrice: { amount: '120000', currency: 'VND' },
      },
      h.it1.employeeId,
    );
    await h.ctx.sql.query(
      `UPDATE subscriptions SET original_unit_price_minor = 400, original_currency = 'USD' WHERE id = $1`,
      [subscriptionId],
    );
    await request(h.server())
      .patch(`/api/v1/subscriptions/${subscriptionId}`)
      .set(h.as(h.it1))
      .send(change)
      .expect(200);

    expect(await originalPrice(subscriptionId)).toEqual({ minor: null, currency: null });
  });

  const linksOf = async (subscriptionId: string) =>
    (
      await h.ctx.sql.query<{ contract_id: string; linked_by_app_user_id: string }>(
        'SELECT contract_id, linked_by_app_user_id FROM contract_subscriptions WHERE subscription_id = $1',
        [subscriptionId],
      )
    ).rows;

  const link = (contractId: string, subscriptionId: string) =>
    request(h.server())
      .post(`/api/v1/contracts/${contractId}/subscriptions`)
      .set(h.as(h.it1))
      .send({ subscriptionId })
      .expect(201);

  async function contractOf(subscriptionId: string, effectiveTo = '2028-12-31') {
    const {
      rows: [vendor],
    } = await h.ctx.sql.query<{ vendor_id: string }>(
      `SELECT a.vendor_id FROM subscriptions s JOIN plans p ON p.id = s.plan_id
        JOIN applications a ON a.id = p.application_id WHERE s.id = $1`,
      [subscriptionId],
    );
    const response = await request(h.server())
      .post('/api/v1/contracts')
      .set(h.as(h.it1))
      .send({ name: 'Renewal contract', vendorId: vendor.vendor_id, effectiveFrom: '2026-01-01', effectiveTo })
      .expect(201);
    return h.dataOf<{ contract: { id: string } }>(response).contract.id;
  }

  it('VD-N12a carries an active contract through three automatic periods and audits each as SYSTEM', async () => {
    const original = await occupiedAutoTerm();
    const contractId = await contractOf(original);
    await link(contractId, original);
    let previous = original;
    const chain: string[] = [];
    for (const startDate of [nextStart, '2027-02-01', '2027-03-01']) {
      await h.sweepOn(addDays(startDate, 1));
      const next = await autoSuccessorOf(previous, startDate);
      chain.push(next);
      previous = next;
    }

    for (const period of [original, ...chain]) {
      expect(await linksOf(period)).toEqual([{ contract_id: contractId, linked_by_app_user_id: h.it1.appUserId }]);
    }
    const rows = (
      await h.ctx.sql.query(
        `SELECT actor_kind, "after" FROM audit_events WHERE action = 'CONTRACT.SUBSCRIPTION_LINKED'
        AND resource_id = $1 AND actor_kind = 'SYSTEM'`,
        [contractId],
      )
    ).rows;
    expect(rows).toHaveLength(3);
    expect(rows).toEqual(
      expect.arrayContaining(
        chain.map((subscriptionId, index) => ({
          actor_kind: 'SYSTEM',
          after: { subscriptionId, carriedFromSubscriptionId: [original, ...chain][index] },
        })),
      ),
    );
  });

  it('VD-N12b keeps the old link and skips the new one after the last effective day', async () => {
    const previous = await term();
    const contractId = await contractOf(previous, oldEnd);
    await link(contractId, previous);
    const next = await continuePeriod(previous);

    expect(await linksOf(previous)).toEqual([{ contract_id: contractId, linked_by_app_user_id: h.it1.appUserId }]);
    expect(await linksOf(next)).toEqual([]);
  });

  it.each(['link', 'edit'] as const)(
    'VD-N12c records a successor alongside a contract %s without a deadlock',
    async (operation) => {
      const previous = await term();
      const contractId = await contractOf(previous);
      if (operation === 'edit') await link(contractId, previous);
      const both = new Barrier(2);
      const change = async () => {
        await both.wait();
        if (operation === 'link') return link(contractId, previous);
        return request(h.server())
          .patch(`/api/v1/contracts/${contractId}`)
          .set(h.as(h.it1))
          .send({ note: 'Contract reviewed', reason: 'Annual review' })
          .expect(200);
      };
      const renew = async () => {
        await both.wait();
        return continuePeriod(previous);
      };

      const [next] = await Promise.all([renew(), change()]);

      expect(await linksOf(previous)).toEqual([{ contract_id: contractId, linked_by_app_user_id: h.it1.appUserId }]);
      if (operation === 'edit') {
        expect(await linksOf(next)).toEqual([{ contract_id: contractId, linked_by_app_user_id: h.it1.appUserId }]);
      }
    },
  );

  it('VD-N12c re-reads the old link after waiting for unlink to commit', async () => {
    const previous = await term();
    const contractId = await contractOf(previous);
    await link(contractId, previous);
    const links = h.ctx.app.get(ContractSubscriptionRepo, { strict: false });
    const remove = links.remove.bind(links);
    let markEntered!: () => void;
    const entered = new Promise<void>((resolve) => {
      markEntered = resolve;
    });
    let release!: () => void;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    const held = jest.spyOn(links, 'remove').mockImplementationOnce(async (...args) => {
      markEntered();
      await released;
      return remove(...args);
    });
    const unlinking = request(h.server())
      .delete(`/api/v1/contracts/${contractId}/subscriptions/${previous}`)
      .set(h.as(h.it1))
      .then((response) => response);
    let recording: Promise<string> | undefined;
    try {
      await Promise.race([
        entered,
        unlinking.then((res) => {
          throw new Error(`Unlink stopped before acquiring its lock (${res.status})`);
        }),
      ]);
      recording = continuePeriod(previous);
      await waitForLockWaiters(h.ctx.sql, 1, 10_000, [
        recording.then(() => ({ code: 0, stderr: 'Renewal finished while unlink still held the contract lock.' })),
      ]);
      release();

      expect((await unlinking).status).toBe(200);
      const next = await recording;
      expect(await linksOf(next)).toEqual([]);
    } finally {
      release();
      await Promise.allSettled([unlinking, recording]);
      held.mockRestore();
    }
  });

  it('VD-N12e skips the contract link when the old link changes during the lock wait', async () => {
    const previous = await term();
    const contractA = await contractOf(previous);
    const contractB = await contractOf(previous);
    await link(contractA, previous);
    const holder = new Client({ connectionString: h.ctx.database.url });
    await holder.connect();
    let recording: Promise<string> | undefined;
    try {
      await holder.query('BEGIN');
      const {
        rows: [{ pid }],
      } = await holder.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
      await holder.query('SELECT id FROM contracts WHERE id = $1 FOR UPDATE', [contractA]);
      await holder.query('UPDATE contract_subscriptions SET contract_id = $1 WHERE subscription_id = $2', [
        contractB,
        previous,
      ]);
      recording = continuePeriod(previous);
      void recording.catch(() => undefined);
      await waitForLockShape(
        h.ctx.sql,
        [],
        null,
        (wait) => wait.blockedBy.includes(pid),
        Date.now() + 10_000,
        'renewal contract carry',
      );
      await holder.query('COMMIT');

      expect(await linksOf(await recording)).toEqual([]);
    } finally {
      await holder.end();
      await Promise.allSettled([recording]);
    }
  });

  it('VD-N12d leaves the contract available while a manual link waits for the period lock', async () => {
    const subscriptionId = await term();
    const contractId = await contractOf(subscriptionId);
    const holder = new Client({ connectionString: h.ctx.database.url });
    await holder.connect();
    let linking: Promise<request.Response> | undefined;
    try {
      await holder.query('BEGIN');
      const {
        rows: [{ pid }],
      } = await holder.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
      await holder.query('SELECT id FROM subscriptions WHERE id = $1 FOR UPDATE', [subscriptionId]);
      linking = link(contractId, subscriptionId).then((response) => response);
      void linking.catch(() => undefined);
      await waitForLockShape(
        h.ctx.sql,
        [],
        null,
        (wait) => wait.blockedBy.includes(pid),
        Date.now() + 10_000,
        'manual contract link',
      );

      await expect(
        h.ctx.sql.query('SELECT id FROM contracts WHERE id = $1 FOR UPDATE NOWAIT', [contractId]),
      ).resolves.toMatchObject({ rowCount: 1 });
    } finally {
      await holder.end();
      await Promise.allSettled([linking]);
    }
    await linking;
    expect(await linksOf(subscriptionId)).toEqual([
      { contract_id: contractId, linked_by_app_user_id: h.it1.appUserId },
    ]);
  });
});
