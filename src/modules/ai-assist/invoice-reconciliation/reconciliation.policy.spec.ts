import type { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import type { RequestsPurchaseInvoiceReadApi } from '../../requests/public/requests-purchase-invoice-read.api';
import type { InvoiceReadingRepo } from '../invocation/invoice-reading.repo';
import type { ProviderModeService } from '../invocation/provider-mode.service';
import { emptyInvoice, mapInvoice } from '../invoice-reading/invoice-span.policy';
import { InvoiceReconciliationService } from './invoice-reconciliation.service';
import { reconciliationOf } from './reconciliation.policy';

describe('reconciliationOf', () => {
  const source = {
    quantity: 3,
    expectedQuantity: 2,
    unitPriceOriginal: { amount: '10.00', currency: 'USD' },
    expectedUnitPriceOriginal: { amount: '10.00', currency: 'USD' },
    net: { amount: '750000', currency: 'VND' },
    committed: { amount: '720000', currency: 'VND' },
    deductibleTax: { amount: '75000', currency: 'VND' },
    nonDeductibleTax: { amount: '0', currency: 'VND' },
    issuedOn: '2026-11-29',
    serviceMonth: '2026-11',
    flags: ['NO_EXPECTED_AMOUNT'],
    quantityMismatch: true,
    unitPriceMismatch: false,
    netMismatch: false,
    documents: [],
  };

  it.each([
    ['quantity', 3, 2, true],
    ['unitPriceOriginal', { amount: '10.00', currency: 'USD' }, { amount: '10.00', currency: 'USD' }, false],
    ['net', { amount: '750000', currency: 'VND' }, { amount: '720000', currency: 'VND' }, false],
    ['deductibleTax', { amount: '75000', currency: 'VND' }, null, false],
    ['nonDeductibleTax', { amount: '0', currency: 'VND' }, null, false],
    ['issuedOn', '2026-11-29', null, false],
    ['serviceMonth', '2026-11', null, false],
  ])('returns the two rule columns for %s', (field, entered, approved, mismatch) => {
    expect(reconciliationOf(source, null, []).find((row) => row.field === field)).toEqual({
      field,
      entered,
      approved,
      mismatch,
      file: null,
      fileMismatch: false,
    });
  });

  it('uses the upstream K2 threshold result even with no commitment', () => {
    expect(reconciliationOf({ ...source, committed: null, netMismatch: true }, null, [])).toContainEqual({
      field: 'net',
      entered: { amount: '750000', currency: 'VND' },
      approved: null,
      mismatch: true,
      file: null,
      fileMismatch: false,
    });
  });

  it('VD-M1l does not fail or flag fileMismatch when unitPriceOriginal is null', () => {
    const column = {
      unitPriceOriginal: { status: 'VERIFIED', value: '500000' },
      currency: { status: 'VERIFIED', value: 'VND' },
    } as const;
    const rows = reconciliationOf({ ...source, unitPriceOriginal: null, unitPriceMismatch: false }, column, []);
    expect(rows.find((row) => row.field === 'unitPriceOriginal')).toEqual({
      field: 'unitPriceOriginal',
      entered: null,
      approved: source.expectedUnitPriceOriginal,
      mismatch: false,
      file: { amount: '500000', currency: 'VND' },
      fileMismatch: false,
    });
  });

  it('flags exact file differences and ignores unverified values', () => {
    const column = {
      quantity: { status: 'VERIFIED', value: '2' },
      unitPriceOriginal: { status: 'VERIFIED', value: '10.0' },
      currency: { status: 'VERIFIED', value: 'USD' },
      netAmount: { status: 'VERIFIED', value: '750001' },
      issuedOn: { status: 'NEEDS_CHECK', value: '2026-11-28' },
      servicePeriodMonth: { status: 'VERIFIED', value: '2026-11' },
    } as const;
    const rows = reconciliationOf(source, column, []);
    expect(rows.find((row) => row.field === 'quantity')).toMatchObject({ file: 2, fileMismatch: true });
    expect(rows.find((row) => row.field === 'unitPriceOriginal')).toMatchObject({
      file: { amount: '10.0', currency: 'USD' },
      fileMismatch: false,
    });
    expect(rows.find((row) => row.field === 'net')).toMatchObject({
      file: { amount: '750001', currency: 'VND' },
      mismatch: false,
      fileMismatch: true,
    });
    expect(rows.find((row) => row.field === 'issuedOn')).toMatchObject({ file: null, fileMismatch: false });
  });

  it('does not reconcile a line total misread as unit price even when the invented amount occurs in TOTAL', () => {
    const span = (text: string) => ({ text });
    const reading = mapInvoice(
      {
        sourceText: 'USD\n2 x Masala chai 80.00\nTOTAL 160.00',
        textTruncated: false,
        pageCount: 1,
        header: {
          vendorInvoiceNumber: null,
          issuedOn: null,
          sellerName: null,
          currency: span('USD'),
          subtotal: null,
          taxTotal: null,
          total: span('160.00'),
        },
        lines: [
          {
            description: span('Masala chai'),
            quantity: span('2'),
            unitPrice: span('80.00'),
            amount: span('160.00'),
            period: null,
          },
        ],
      },
      'en',
      '2026-12-15',
    );
    expect(reading.fields.unitPriceOriginal).toEqual({ status: 'NEEDS_CHECK', value: '80', reason: 'AMBIGUOUS' });
    expect(reconciliationOf(source, reading.fields, []).find((row) => row.field === 'unitPriceOriginal')).toMatchObject(
      {
        file: null,
        fileMismatch: false,
      },
    );
  });

  it('uses the lowest attached position with a completed reading, only when both switches are on', async () => {
    const documents = [
      { documentId: 'second-read', position: 2 },
      { documentId: 'no-reading', position: 0 },
      { documentId: 'first-read', position: 1 },
    ];
    const fileWith = (value: string) => {
      const result = emptyInvoice();
      result.fields.quantity = { status: 'VERIFIED', value };
      return result;
    };
    const completedByDocumentIds = jest.fn().mockResolvedValue([
      { documentId: 'second-read', providerMode: 'MODEL', fields: fileWith('7') },
      { documentId: 'first-read', providerMode: 'MODEL', fields: fileWith('5') },
    ]);
    const getValue = jest.fn().mockResolvedValue('ON');
    const current = jest.fn().mockResolvedValue('MODEL');
    const reconciliation = new InvoiceReconciliationService(
      {
        reconciliationSource: jest.fn().mockResolvedValue({ ...source, documents }),
      } as unknown as RequestsPurchaseInvoiceReadApi,
      { completedByDocumentIds } as unknown as InvoiceReadingRepo,
      { getValue } as unknown as OperatingParametersApi,
      { current } as unknown as ProviderModeService,
    );
    expect((await reconciliation.get('invoice')).reconciliation.rows[0]).toMatchObject({ file: 5, fileMismatch: true });
    expect(current).toHaveBeenCalledWith('PURCHASE_INVOICE_RECONCILIATION', undefined);
    expect(getValue.mock.calls).toEqual([
      ['AI_ENABLED', undefined],
      ['AI_FINANCE_RECONCILIATION_ENABLED', undefined],
    ]);
    expect(completedByDocumentIds).toHaveBeenCalledWith(['no-reading', 'first-read', 'second-read'], undefined, false);
    getValue.mockResolvedValueOnce('ON').mockResolvedValueOnce('OFF');
    expect((await reconciliation.get('invoice')).reconciliation.rows[0]).toMatchObject({
      file: null,
      fileMismatch: false,
    });
    expect(completedByDocumentIds).toHaveBeenCalledTimes(1);
  });

  it('VD-28 sets fileSource from selected reading only when any rows[].file is non-null, and null for legacy snapshots', async () => {
    const documents = [{ documentId: 'doc-1', position: 1 }];
    const withVerifiedQty = emptyInvoice();
    withVerifiedQty.fields.quantity = { status: 'VERIFIED', value: '5' };
    const noVerifiedFields = emptyInvoice();

    const completedByDocumentIds = jest
      .fn()
      .mockResolvedValueOnce([{ documentId: 'doc-1', providerMode: 'MODEL', fields: withVerifiedQty }])
      .mockResolvedValueOnce([{ documentId: 'doc-1', providerMode: 'MODEL', fields: noVerifiedFields }]);
    const reconciliationSource = jest
      .fn()
      .mockResolvedValueOnce({ ...source, documents })
      .mockResolvedValueOnce({ ...source, documents })
      .mockResolvedValueOnce({
        snapshot: {
          rows: reconciliationOf(source, null, []),
          flags: [],
          fileSource: null,
        },
      });
    const service = new InvoiceReconciliationService(
      { reconciliationSource } as unknown as RequestsPurchaseInvoiceReadApi,
      { completedByDocumentIds } as unknown as InvoiceReadingRepo,
      { getValue: jest.fn().mockResolvedValue('ON') } as unknown as OperatingParametersApi,
      { current: jest.fn().mockResolvedValue('MODEL') } as unknown as ProviderModeService,
    );

    expect((await service.get('inv-1')).reconciliation).toMatchObject({ basis: 'CURRENT', fileSource: 'MODEL' });
    expect((await service.get('inv-2')).reconciliation).toMatchObject({ basis: 'CURRENT', fileSource: null });
    expect((await service.get('inv-3')).reconciliation).toMatchObject({ basis: 'AT_CONFIRMATION', fileSource: null });
  });

  it('VD-F3n3 sets file quantity to null for repaired NEEDS_CHECK quantity from VD-F3b', () => {
    const span = (text: string) => ({ text });
    const mapped = mapInvoice(
      {
        sourceText:
          'STT Tên hàng ĐVT Số lượng Đơn giá Thành tiền\n2 Khóa 40 cổng truy cập Bộ 1 2.500.000 2.500.000\nĐơn vị tiền: VND',
        textTruncated: false,
        pageCount: 1,
        header: {
          vendorInvoiceNumber: null,
          issuedOn: null,
          sellerName: null,
          currency: span('VND'),
          subtotal: null,
          taxTotal: null,
          total: null,
        },
        lines: [
          {
            description: span('Khóa 40 cổng truy cập Bộ 1'),
            quantity: span('40'),
            unitPrice: span('2.500.000'),
            amount: span('2.500.000'),
            period: null,
          },
        ],
      },
      'vi',
      '2026-12-18',
    );
    expect(mapped.fields.quantity).toEqual({ status: 'NEEDS_CHECK', value: '1', reason: 'AMBIGUOUS' });
    expect(reconciliationOf(source, mapped.fields, []).find((row) => row.field === 'quantity')).toMatchObject({
      file: null,
      fileMismatch: false,
    });
  });

  it('VD-S2a flags CREDIT_NOTE and marks net fileMismatch when creditPaper is set even if amounts match', async () => {
    const reading = { ...emptyInvoice(), creditPaper: true };
    reading.fields.netAmount = { status: 'VERIFIED', value: '1500000' };
    const service = new InvoiceReconciliationService(
      {
        reconciliationSource: jest.fn().mockResolvedValue({
          ...source,
          net: { amount: '1500000', currency: 'VND' },
          documents: [{ documentId: 'doc-s2a', position: 1 }],
        }),
      } as unknown as RequestsPurchaseInvoiceReadApi,
      {
        completedByDocumentIds: jest
          .fn()
          .mockResolvedValue([{ documentId: 'doc-s2a', providerMode: 'MODEL', fields: reading }]),
      } as unknown as InvoiceReadingRepo,
      { getValue: jest.fn().mockResolvedValue('ON') } as unknown as OperatingParametersApi,
      { current: jest.fn().mockResolvedValue('MODEL') } as unknown as ProviderModeService,
    );
    const result = (await service.get('inv-s2a')).reconciliation as {
      fileWarnings?: string[];
      fileSource: string | null;
      rows: Array<{ field: string; file: unknown; fileMismatch: boolean }>;
    };
    expect(result.fileWarnings).toEqual(['CREDIT_NOTE']);
    expect(result.fileSource).toBe('MODEL');
    expect(result.rows.find((r) => r.field === 'net')).toMatchObject({
      file: { amount: '1500000', currency: 'VND' },
      fileMismatch: true,
    });
  });

  it('VD-S2b flags CREDIT_NOTE and keeps negative VERIFIED net value on file column', async () => {
    const reading = emptyInvoice();
    reading.fields.netAmount = { status: 'VERIFIED', value: '-1500000' };
    const service = new InvoiceReconciliationService(
      {
        reconciliationSource: jest.fn().mockResolvedValue({
          ...source,
          net: { amount: '1500000', currency: 'VND' },
          documents: [{ documentId: 'doc-s2b', position: 1 }],
        }),
      } as unknown as RequestsPurchaseInvoiceReadApi,
      {
        completedByDocumentIds: jest
          .fn()
          .mockResolvedValue([{ documentId: 'doc-s2b', providerMode: 'MODEL', fields: reading }]),
      } as unknown as InvoiceReadingRepo,
      { getValue: jest.fn().mockResolvedValue('ON') } as unknown as OperatingParametersApi,
      { current: jest.fn().mockResolvedValue('MODEL') } as unknown as ProviderModeService,
    );
    const result = (await service.get('inv-s2b')).reconciliation as {
      fileWarnings?: string[];
      rows: Array<{ field: string; file: unknown; fileMismatch: boolean }>;
    };
    expect(result.fileWarnings).toEqual(['CREDIT_NOTE']);
    expect(result.rows.find((r) => r.field === 'net')).toMatchObject({
      file: { amount: '-1500000', currency: 'VND' },
      fileMismatch: true,
    });
  });

  it('VD-S2c flags SIGN_UNCERTAIN, sets net fileMismatch and non-null fileSource even when all file values are null', async () => {
    const reading = { ...emptyInvoice(), signConflict: true };
    const service = new InvoiceReconciliationService(
      {
        reconciliationSource: jest.fn().mockResolvedValue({
          ...source,
          documents: [{ documentId: 'doc-s2c', position: 1 }],
        }),
      } as unknown as RequestsPurchaseInvoiceReadApi,
      {
        completedByDocumentIds: jest
          .fn()
          .mockResolvedValue([{ documentId: 'doc-s2c', providerMode: 'MODEL', fields: reading }]),
      } as unknown as InvoiceReadingRepo,
      { getValue: jest.fn().mockResolvedValue('ON') } as unknown as OperatingParametersApi,
      { current: jest.fn().mockResolvedValue('MODEL') } as unknown as ProviderModeService,
    );
    const result = (await service.get('inv-s2c')).reconciliation as {
      fileWarnings?: string[];
      fileSource: string | null;
      rows: Array<{ field: string; file: unknown; fileMismatch: boolean }>;
    };
    expect(result.fileWarnings).toEqual(['SIGN_UNCERTAIN']);
    expect(result.fileSource).toBe('MODEL');
    expect(result.rows.find((r) => r.field === 'net')).toMatchObject({
      file: null,
      fileMismatch: true,
    });
  });

  it('VD-S2d returns empty fileWarnings and no net fileMismatch for a normal matching invoice', async () => {
    const reading = emptyInvoice();
    reading.fields.netAmount = { status: 'VERIFIED', value: '750000' };
    const service = new InvoiceReconciliationService(
      {
        reconciliationSource: jest.fn().mockResolvedValue({
          ...source,
          documents: [{ documentId: 'doc-s2d', position: 1 }],
        }),
      } as unknown as RequestsPurchaseInvoiceReadApi,
      {
        completedByDocumentIds: jest
          .fn()
          .mockResolvedValue([{ documentId: 'doc-s2d', providerMode: 'MODEL', fields: reading }]),
      } as unknown as InvoiceReadingRepo,
      { getValue: jest.fn().mockResolvedValue('ON') } as unknown as OperatingParametersApi,
      { current: jest.fn().mockResolvedValue('MODEL') } as unknown as ProviderModeService,
    );
    const result = (await service.get('inv-s2d')).reconciliation as {
      fileWarnings?: string[];
      rows: Array<{ field: string; fileMismatch: boolean }>;
    };
    expect(result.fileWarnings).toEqual([]);
    expect(result.rows.find((r) => r.field === 'net')?.fileMismatch).toBe(false);
  });

  it('VD-S2g flags CREDIT_NOTE when total is negative with NEEDS_CHECK and netAmount is empty', async () => {
    const reading = emptyInvoice();
    reading.fields.total = { status: 'NEEDS_CHECK', value: '-1500000' };
    const service = new InvoiceReconciliationService(
      {
        reconciliationSource: jest.fn().mockResolvedValue({
          ...source,
          net: { amount: '1500000', currency: 'VND' },
          documents: [{ documentId: 'doc-s2g', position: 1 }],
        }),
      } as unknown as RequestsPurchaseInvoiceReadApi,
      {
        completedByDocumentIds: jest
          .fn()
          .mockResolvedValue([{ documentId: 'doc-s2g', providerMode: 'MODEL', fields: reading }]),
      } as unknown as InvoiceReadingRepo,
      { getValue: jest.fn().mockResolvedValue('ON') } as unknown as OperatingParametersApi,
      { current: jest.fn().mockResolvedValue('MODEL') } as unknown as ProviderModeService,
    );
    const result = (await service.get('inv-s2g')).reconciliation as {
      fileWarnings?: string[];
      fileSource: string | null;
      rows: Array<{ field: string; file: unknown; fileMismatch: boolean }>;
    };
    expect(result.fileWarnings).toEqual(['CREDIT_NOTE']);
    expect(result.fileSource).toBe('MODEL');
    expect(result.rows.find((r) => r.field === 'net')).toMatchObject({
      file: null,
      fileMismatch: true,
    });
  });
});
