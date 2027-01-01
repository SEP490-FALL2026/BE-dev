import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { RequestsPurchaseInvoiceReadApi } from '../../../src/modules/requests/public/requests-purchase-invoice-read.api';
import { bodyOf } from '../../support/api-body';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';

const URL = '/api/v1/purchase-invoices/3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d11/reconciliation';

describe('purchase invoice reconciliation HTTP contract', () => {
  let app: INestApplication<App>;
  const reconciliationSource = jest.fn();
  const get = (roles: string[], url = URL) =>
    request(app.getHttpServer())
      .get(url)
      .set('Authorization', bearer(principal(roles)));

  beforeAll(async () => {
    app = await createHttpContractApp({
      overrides: [{ token: RequestsPurchaseInvoiceReadApi, useValue: { reconciliationSource } }],
    });
  });

  beforeEach(() => reconciliationSource.mockReset());
  afterAll(async () => app?.close());

  it.each([['IT_ADMIN'], ['MANAGER'], ['SUPER_ADMIN']])(
    'refuses %s with 403 before reading the invoice',
    async (role) => {
      const response = await get([role]).expect(403);
      expect(bodyOf(response).error.code).toBe('AUTHORIZATION.FORBIDDEN');
      expect(reconciliationSource).not.toHaveBeenCalled();
    },
  );

  it('reports a missing invoice to Finance with the existing 404 code', async () => {
    reconciliationSource.mockResolvedValueOnce(null);
    const response = await get(['FINANCE']).expect(404);
    expect(bodyOf(response).error.code).toBe('PURCHASE_INVOICE.NOT_FOUND');
  });

  it('rejects a malformed invoice id with 422', async () => {
    const response = await get(['FINANCE'], '/api/v1/purchase-invoices/no-id/reconciliation').expect(422);
    expect(bodyOf(response).error.code).toBe('VALIDATION_ERROR');
    expect(reconciliationSource).not.toHaveBeenCalled();
  });

  it('returns the two columns to Finance', async () => {
    const zero = { amount: '0', currency: 'VND' };
    reconciliationSource.mockResolvedValueOnce({
      quantity: 3,
      expectedQuantity: 2,
      unitPriceOriginal: { amount: '15.00', currency: 'USD' },
      expectedUnitPriceOriginal: null,
      net: { amount: '3840000', currency: 'VND' },
      committed: null,
      deductibleTax: zero,
      nonDeductibleTax: zero,
      issuedOn: '2026-11-02',
      serviceMonth: '2026-11',
      flags: ['OVER_APPROVED'],
      quantityMismatch: true,
      unitPriceMismatch: false,
      netMismatch: false,
      documents: [],
    });
    const response = await get(['FINANCE']).expect(200);
    const quantityRow: unknown = expect.arrayContaining([
      { field: 'quantity', entered: 3, approved: 2, file: null, mismatch: true, fileMismatch: false },
    ]);
    expect(bodyOf(response)).toMatchObject({
      success: true,
      message: 'PURCHASE_INVOICE.RECONCILIATION_FOUND',
      data: {
        reconciliation: {
          basis: 'CURRENT',
          flags: ['OVER_APPROVED'],
          rows: quantityRow,
        },
      },
    });
  });

  it('VD-H2d returns all four flags including SELLER_NAME_DIFFERS on both CURRENT and AT_CONFIRMATION reconciliation', async () => {
    const fourFlags = ['OVER_APPROVED', 'OUTSIDE_TERM', 'NO_EXPECTED_AMOUNT', 'SELLER_NAME_DIFFERS'];
    const zero = { amount: '0', currency: 'VND' };
    reconciliationSource.mockResolvedValueOnce({
      quantity: 3,
      expectedQuantity: 2,
      unitPriceOriginal: { amount: '15.00', currency: 'USD' },
      expectedUnitPriceOriginal: null,
      net: { amount: '3840000', currency: 'VND' },
      committed: null,
      deductibleTax: zero,
      nonDeductibleTax: zero,
      issuedOn: '2026-11-02',
      serviceMonth: '2026-11',
      flags: fourFlags,
      quantityMismatch: true,
      unitPriceMismatch: false,
      netMismatch: false,
      documents: [],
    });
    const current = await get(['FINANCE']).expect(200);
    expect(bodyOf(current).data).toMatchObject({
      reconciliation: { basis: 'CURRENT', flags: fourFlags },
    });

    const rows = [
      'quantity',
      'unitPriceOriginal',
      'net',
      'deductibleTax',
      'nonDeductibleTax',
      'issuedOn',
      'serviceMonth',
    ].map((field) => ({
      field,
      entered: 'captured',
      approved: null,
      file: null,
      mismatch: false,
      fileMismatch: false,
    }));
    reconciliationSource.mockResolvedValueOnce({ snapshot: { rows, flags: fourFlags, fileSource: 'MODEL' } });
    const confirmed = await get(['FINANCE']).expect(200);
    expect(bodyOf(confirmed).data).toEqual({
      reconciliation: { rows, flags: fourFlags, fileSource: 'MODEL', fileWarnings: [], basis: 'AT_CONFIRMATION' },
    });
  });

  it('VD-S2a returns fileWarnings and net fileMismatch on reconciliation HTTP contract', async () => {
    const rows = [
      'quantity',
      'unitPriceOriginal',
      'net',
      'deductibleTax',
      'nonDeductibleTax',
      'issuedOn',
      'serviceMonth',
    ].map((field) => ({
      field,
      entered: field === 'net' ? { amount: '1500000', currency: 'VND' } : '1',
      approved: null,
      file: field === 'net' ? { amount: '1500000', currency: 'VND' } : null,
      mismatch: false,
      fileMismatch: field === 'net',
    }));
    reconciliationSource.mockResolvedValueOnce({
      snapshot: { rows, flags: [], fileSource: 'MODEL', fileWarnings: ['CREDIT_NOTE'] },
    });
    const response = await get(['FINANCE']).expect(200);
    expect(bodyOf(response).data).toEqual({
      reconciliation: {
        rows,
        flags: [],
        fileSource: 'MODEL',
        fileWarnings: ['CREDIT_NOTE'],
        basis: 'AT_CONFIRMATION',
      },
    });
  });

  it('returns only the recorded rows and flags when reconciliation was captured at confirmation', async () => {
    const rows = [
      'quantity',
      'unitPriceOriginal',
      'net',
      'deductibleTax',
      'nonDeductibleTax',
      'issuedOn',
      'serviceMonth',
    ].map((field) => ({
      field,
      entered: 'captured',
      approved: null,
      file: null,
      mismatch: false,
      fileMismatch: false,
    }));
    reconciliationSource.mockResolvedValueOnce({ snapshot: { rows, flags: ['OVER_APPROVED'] } });
    const response = await get(['FINANCE']).expect(200);
    expect(bodyOf(response).data).toEqual({
      reconciliation: {
        rows,
        flags: ['OVER_APPROVED'],
        fileSource: null,
        fileWarnings: [],
        basis: 'AT_CONFIRMATION',
      },
    });
  });
});
