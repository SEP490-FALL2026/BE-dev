import { SubscriptionHttpHarness, type SubscriptionWire } from '../../support/subscription-http-harness';

const h = new SubscriptionHttpHarness();
const day = '2026-12-10';
const price = { amount: '625000', currency: 'VND' };

beforeAll(async () => {
  await h.start();
}, 120000);
beforeEach(() => {
  h.today(day);
});
afterEach(() => h.afterEach());
afterAll(() => h.stop());

async function declare(line: object, billingCycle: 'MONTHLY' | 'ANNUAL' = 'MONTHLY') {
  const { planId, vendorId } = await h.plan();
  const before = await h.ctx.sql.query<{ id: string }>('SELECT id FROM workspaces WHERE vendor_id = $1', [vendorId]);
  const response = await h
    .create({ lines: [{ planId, quantity: 3, ...line }], billingCycle, startDate: day })
    .expect(201);
  const { id, ...wire } = h.dataOf<SubscriptionWire>(response);
  const {
    rows: [stored],
  } = await h.ctx.sql.query<{ workspace_id: string | null }>(
    `SELECT s.status::text, s.purchased_quantity, s.monthly_unit_price_minor::text AS monthly_price,
       s.unit_price_minor::text AS cycle_price, s.vendor_minimum_seats, s.is_primary_for_plan,
       s.commitment_term_months, s.responsible_it_admin_employee_id, s.workspace_id,
       l.workspace_id AS line_workspace_id, l.monthly_unit_price_minor::text AS line_price,
       l.minimum_seats AS line_minimum, l.ledger_opened_on::text AS ledger_opened_on,
       (SELECT COALESCE(SUM(c.delta), 0)::int FROM seat_changes c WHERE c.subscription_line_id = l.id) AS ledger_quantity
       FROM subscriptions s LEFT JOIN subscription_lines l ON l.subscription_id = s.id WHERE s.id = $1`,
    [id],
  );
  return { stored, wire, existingWorkspace: before.rows[0]?.id };
}

it.each([
  [3, null],
  [8, 5],
] as const)(
  'VD-14/VD-14c preserves the legacy single-plan row and ledger (%i seats at minimum %s)',
  async (quantity, minimum) => {
    const result = await declare({
      quantity,
      monthlyUnitPrice: price,
      ...(minimum === null ? {} : { minimumSeats: minimum }),
    });

    expect(result.wire).toMatchObject({ status: 'ACTIVE', purchasedQuantity: quantity, unitPrice: price, missing: [] });
    expect(result.stored).toMatchObject({
      status: 'ACTIVE',
      purchased_quantity: quantity,
      monthly_price: '625000',
      cycle_price: '625000',
      vendor_minimum_seats: minimum,
      is_primary_for_plan: false,
      commitment_term_months: 1,
      responsible_it_admin_employee_id: h.it1.employeeId,
      workspace_id: result.existingWorkspace ?? expect.any(String),
      line_workspace_id: result.stored.workspace_id,
      line_price: '625000',
      line_minimum: minimum,
      ledger_opened_on: day,
      ledger_quantity: quantity,
    });
  },
);

it.each([undefined, { amount: '0', currency: 'VND' }])(
  'VD-14b keeps price %j empty in a draft',
  async (monthlyUnitPrice) => {
    const result = await declare(monthlyUnitPrice === undefined ? {} : { monthlyUnitPrice });

    expect(result.wire).toMatchObject({ status: 'DRAFT', missing: ['UNIT_PRICE'], unitPrice: null });
    expect(result.stored).toMatchObject({
      status: 'DRAFT',
      monthly_price: null,
      cycle_price: null,
      line_price: null,
      ledger_opened_on: null,
      ledger_quantity: 0,
    });
  },
);

it('keeps the annual cycle price derived from the stored monthly amount', async () => {
  const result = await declare({ monthlyUnitPrice: price }, 'ANNUAL');
  expect(result.stored).toMatchObject({ status: 'ACTIVE', monthly_price: '625000', cycle_price: '7500000' });
});

it.each([
  ['VD-14b', false],
  ['VD-14d', true],
] as const)('%s refuses a missing seat count before writing (multiple lines: %s)', async (_example, multi) => {
  const vendorName = h.unique('Shared vendor');
  const first = await h.plan({ vendorName, pricing: multi ? 'FLAT_RATE' : 'PER_SEAT' });
  const second = multi ? await h.plan({ vendorName, pricing: 'PER_SEAT' }) : null;
  const planId = second?.planId ?? first.planId;
  const lines = [
    ...(multi ? [{ planId: first.planId, monthlyUnitPrice: price }] : []),
    { planId, monthlyUnitPrice: price },
  ];

  const response = await h.create({ lines, billingCycle: 'MONTHLY', startDate: day }).expect(422);
  expect(h.codeOf(response)).toBe('SUBSCRIPTION.STILL_DRAFT');
  expect(h.detailsOf(response)).toMatchObject({ missing: ['QUANTITY'] });
  const rows = await h.ctx.sql.query('SELECT id FROM subscriptions WHERE plan_id = ANY($1::uuid[])', [
    lines.map((line) => line.planId),
  ]);
  expect(rows.rows).toEqual([]);
});

it.each([true, false])('VD-14d reports a missing price on the second line (complete header: %s)', async (complete) => {
  const vendorName = h.unique('Shared vendor');
  const first = await h.plan({ vendorName });
  const second = await h.plan({ vendorName });
  const response = await h
    .create({
      ...(complete ? { billingCycle: 'MONTHLY', startDate: day } : {}),
      lines: [
        { planId: first.planId, monthlyUnitPrice: price, quantity: 3 },
        { planId: second.planId, quantity: 4 },
      ],
    })
    .expect(422);

  expect(h.codeOf(response)).toBe('SUBSCRIPTION.STILL_DRAFT');
  expect(h.detailsOf(response)).toMatchObject({
    missing: complete ? ['UNIT_PRICE'] : ['START_DATE', 'BILLING_CYCLE', 'UNIT_PRICE'],
  });
  const { rows } = await h.ctx.sql.query('SELECT id FROM subscriptions WHERE plan_id = ANY($1::uuid[])', [
    [first.planId, second.planId],
  ]);
  expect(rows).toEqual([]);
});
