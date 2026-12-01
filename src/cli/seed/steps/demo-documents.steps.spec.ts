import { emptyIds, type DemoRunContext } from '../demo-run.types';
import { SHARED_DEMO_V5 as fixture } from '../fixture/shared-demo-v5';
import { CONTRACTS, INVOICES, contractBody, invoiceMove } from './demo-documents.steps';

function context() {
  const ids = emptyIds();
  for (const subscription of fixture.subscriptions)
    ids.subscriptions.set(subscription.key, `subscription-${subscription.key}`);
  ids.vendors.set('zoom', 'vendor-zoom');
  ids.requests.set('R18', 'request-R18');
  ids.requests.set('R56', 'request-R56');
  ids.seatPurchases.set('canva-topup', 'seat-purchase-canva');
  ids.lots.set('request:R62', 'lot-request-R62');
  return { fixture, ids, today: '2026-11-18' } as unknown as DemoRunContext;
}

describe('contracts and invoices of the expanded fixture', () => {
  it('has five contracts and gives Zoom no end date', () => {
    expect(CONTRACTS).toHaveLength(5);
    const zoom = CONTRACTS.find(({ number }) => number === 'SV-HD-ZM-01')!;
    expect(contractBody(context(), zoom)).not.toHaveProperty('effectiveTo');
    expect(contractBody(context(), zoom).effectiveFrom).toMatch(/^2026-/);
    expect(zoom.subscriptions).toEqual(['zoom-pro', 'zoom-business']);
  });
  it('has unique invoice numbers and preserves the intentional Postman discrepancy', () => {
    expect(INVOICES).toHaveLength(14);
    expect(new Set(INVOICES.map(({ number }) => number)).size).toBe(14);
    const resubmitted = INVOICES.find(({ number }) => number === 'SV-INV-007')!;
    expect(resubmitted).toMatchObject({ target: 'RESUBMITTED', resubmitAs: 'SV-INV-007R' });
    expect(INVOICES.find(({ number }) => number === 'SV-INV-004')!.quantity).toBe(12);
    expect(INVOICES.find(({ number }) => number === 'SV-INV-010')!.quantity).toBe(7);
  });
  it('resubmits a returned original only while its replacement is missing', () => {
    const spec = INVOICES.find(({ number }) => number === 'SV-INV-007')!;
    const original = { id: 'original', vendorInvoiceNumber: spec.number, state: 'RETURNED' };
    expect(invoiceMove(spec, [original])).toBe('resubmit');
    expect(
      invoiceMove(spec, [original, { id: 'replacement', vendorInvoiceNumber: 'SV-INV-007R', state: 'SUBMITTED' }]),
    ).toBe('present');
    expect(invoiceMove(spec, [{ ...original, state: 'CONFIRMED' }])).toBe('conflict');
    expect(invoiceMove(spec, [{ ...original, state: 'SUBMITTED' }])).toBe('return');
  });
});
