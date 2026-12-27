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

async function declare(extra: object) {
  const { planId, vendorId } = await h.plan();
  const before = await h.ctx.sql.query<{ id: string }>('SELECT id FROM workspaces WHERE vendor_id = $1', [vendorId]);
  const response = await h
    .create({ planId, kind: 'TERM', billingCycle: 'MONTHLY', startDate: day, purchasedQuantity: 3, ...extra })
    .expect(201);
  const { id, ...wire } = h.dataOf<SubscriptionWire>(response);
  const {
    rows: [stored],
  } = await h.ctx.sql.query<{ workspace_id: string | null }>(
    `SELECT s.status::text, s.purchased_quantity, s.monthly_unit_price_minor::text AS monthly_price,
       s.unit_price_minor::text AS cycle_price, s.vendor_minimum_seats,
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
  [3, null, 'VD-14'],
  [8, 5, 'VD-14c'],
] as const)('%i seats at minimum %s preserve the legacy single-plan row and ledger (%s)', async (quantity, minimum) => {
  const result = await declare({
    purchasedQuantity: quantity,
    monthlyUnitPrice: price,
    ...(minimum === null ? {} : { vendorMinimumSeats: minimum }),
  });

  expect(result.wire).toMatchObject({ status: 'ACTIVE', purchasedQuantity: quantity, unitPrice: price, missing: [] });
  expect(result.stored).toMatchObject({
    status: 'ACTIVE',
    purchased_quantity: quantity,
    monthly_price: '625000',
    cycle_price: '625000',
    vendor_minimum_seats: minimum,
    commitment_term_months: 1,
    responsible_it_admin_employee_id: h.it1.employeeId,
    workspace_id: result.existingWorkspace ?? expect.any(String),
    line_workspace_id: result.stored.workspace_id,
    line_price: '625000',
    line_minimum: minimum,
    ledger_opened_on: day,
    ledger_quantity: quantity,
  });
});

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
