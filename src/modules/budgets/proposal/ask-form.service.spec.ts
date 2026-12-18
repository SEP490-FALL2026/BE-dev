import type { DbTx, TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { ApiException } from '../../../infrastructure/http/errors/api.exception';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { BudgetAttachmentNotAttachableError } from '../attachment/budget-attachment.errors';
import { BudgetCurrencyError } from '../budget/budget.errors';
import { toBudgetApiException } from '../budget/budget.http-errors';
import { AskFormService } from './ask-form.service';
import type { ProposalFormService } from './form/proposal-form.service';

const actor = { employeeId: 'emp-1', roles: ['MANAGER'] } as unknown as AuthenticatedPrincipal;
const uploaded = { id: 'att-form', finalObjectKey: 'budget-documents/bm10.xlsx', sizeBytes: 2048 };

describe('AskFormService (SPEC §4.6)', () => {
  it('Z1-a rejects a positive review need with BM-10 in a non-VND organization just as ASK does', async () => {
    const tx = {} as DbTx;
    const runner = { run: (work: (tx: DbTx) => Promise<unknown>) => work(tx) } as TransactionRunner;
    const error = new BudgetCurrencyError('USD', 'VND');
    const forms = {
      requireVnd: jest.fn().mockRejectedValue(error),
      uploadedFormOf: jest.fn().mockResolvedValue(uploaded),
      read: jest
        .fn()
        .mockResolvedValue({
          problems: [],
          truncated: false,
          lines: [],
          linesTotalMinor: '5000000',
          formTotalMinor: '5000000',
        }),
    };
    const service = new AskFormService(runner, forms as unknown as ProposalFormService);

    await expect(service.check(actor, uploaded.id, 5_000_000n)).rejects.toBe(error);
    await expect(service.checkReviewExplanation(actor, uploaded.id, 5_000_000n, 'line-1')).rejects.toBe(error);
    const httpError = toBudgetApiException(error) as ApiException;
    expect(httpError.getStatus()).toBe(422);
    expect(httpError.getResponse()).toMatchObject({ code: 'BUDGET.CURRENCY_NOT_REPORTING' });
    expect(forms.requireVnd).toHaveBeenNthCalledWith(2, tx);
    expect(forms.uploadedFormOf).not.toHaveBeenCalled();
    expect(forms.read).not.toHaveBeenCalled();
  });

  it('checks the uploaded ADJUSTMENT_REQUEST form in tx, then reads BM-10 bytes OUTSIDE the transaction', async () => {
    const order: string[] = [];
    const runner = {
      run: jest.fn(async (work: (tx: DbTx) => Promise<unknown>) => {
        order.push('tx:start');
        const out = await work({} as DbTx);
        order.push('tx:end');
        return out;
      }),
    };
    const forms = {
      requireVnd: jest.fn(() => {
        order.push('requireVnd');
        return Promise.resolve();
      }),
      uploadedFormOf: jest.fn(() => {
        order.push('uploadedFormOf');
        return Promise.resolve(uploaded);
      }),
      read: jest.fn(() => {
        order.push('read');
        return Promise.resolve({
          problems: [],
          truncated: false,
          lines: [
            {
              row: 6,
              software: 'Figma',
              plan: 'Pro',
              seats: 2,
              monthlyPriceMinor: '500000',
              months: 12,
              amountMinor: '12000000',
              reason: 'Need seats',
            },
          ],
          linesTotalMinor: '12000000',
          formTotalMinor: '12000000',
        });
      }),
    };

    const service = new AskFormService(runner as unknown as TransactionRunner, forms as unknown as ProposalFormService);
    const result = await service.check(actor, 'att-form', 12_000_000n);

    expect(order).toEqual(['tx:start', 'requireVnd', 'uploadedFormOf', 'tx:end', 'read']);
    expect(forms.uploadedFormOf).toHaveBeenCalledWith('emp-1', 'att-form', 'ADJUSTMENT_REQUEST', expect.anything());
    expect(forms.read).toHaveBeenCalledWith(uploaded, 12_000_000n);
    expect(result).toEqual({
      ok: true,
      formLines: {
        attachmentId: 'att-form',
        linesTotalMinor: '12000000',
        lines: [expect.objectContaining({ software: 'Figma', amountMinor: '12000000' })],
      },
    });
  });

  it('throws BudgetAttachmentNotAttachableError when uploadedFormOf returns null', async () => {
    const runner = { run: jest.fn((work: (tx: DbTx) => Promise<unknown>) => work({} as DbTx)) };
    const forms = {
      requireVnd: jest.fn().mockResolvedValue(undefined),
      uploadedFormOf: jest.fn().mockResolvedValue(null),
      read: jest.fn(),
    };
    const service = new AskFormService(runner as unknown as TransactionRunner, forms as unknown as ProposalFormService);

    await expect(service.check(actor, 'att-missing', 10_000_000n)).rejects.toBeInstanceOf(
      BudgetAttachmentNotAttachableError,
    );
    expect(forms.read).not.toHaveBeenCalled();
  });

  it('returns ok=false with problems when BM-10 has TOTAL_MISMATCH or other problems', async () => {
    const runner = { run: jest.fn((work: (tx: DbTx) => Promise<unknown>) => work({} as DbTx)) };
    const forms = {
      requireVnd: jest.fn().mockResolvedValue(undefined),
      uploadedFormOf: jest.fn().mockResolvedValue(uploaded),
      read: jest.fn().mockResolvedValue({
        problems: [{ kind: 'TOTAL_MISMATCH', row: 8, column: null, expected: '20000000', actual: '18000000' }],
        truncated: false,
        lines: [],
        linesTotalMinor: '18000000',
        formTotalMinor: '18000000',
      }),
    };
    const service = new AskFormService(runner as unknown as TransactionRunner, forms as unknown as ProposalFormService);

    await expect(service.check(actor, 'att-form', 20_000_000n)).resolves.toEqual({
      ok: false,
      problems: [{ kind: 'TOTAL_MISMATCH', row: 8, column: null, expected: '20000000', actual: '18000000' }],
      truncated: false,
    });
  });
});
