import type { DbTx, TransactionRunner } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { matchingBm10 } from '../../../../../test/support/bm10-file';
import { AskFormService } from '../../proposal/ask-form.service';
import { ProposalFormService } from '../../proposal/form/proposal-form.service';
import { ReviewExplanationFormService } from './review-explanation-form.service';

const actor = { employeeId: 'head' } as AuthenticatedPrincipal;
const lineId = 'review-line';

async function formChecker() {
  const bytes = await matchingBm10(5_000_000n);
  let inTransaction = false;
  const runner = {
    async run<T>(work: (tx: DbTx) => Promise<T>): Promise<T> {
      inTransaction = true;
      try {
        return await work({} as DbTx);
      } finally {
        inTransaction = false;
      }
    },
  } as TransactionRunner;
  const readPrefix = jest.fn(() => {
    expect(inTransaction).toBe(false);
    return Promise.resolve(bytes);
  });
  const forms = Object.assign(Object.create(ProposalFormService.prototype) as ProposalFormService, {
    storage: { readPrefix },
    facts: { reportingCurrency: jest.fn().mockResolvedValue('VND') },
    uploadedFormOf: jest.fn().mockResolvedValue({ id: 'bm10', finalObjectKey: 'bm10.xlsx', sizeBytes: bytes.length }),
  });
  return { readPrefix, service: new ReviewExplanationFormService(new AskFormService(runner, forms)) };
}

it('VD-48 requires a workbook for a positive needs amount without reading storage', async () => {
  const { service, readPrefix } = await formChecker();
  await expect(service.check(actor, { amountMinor: 5_000_000n, lineId })).rejects.toMatchObject({
    details: { problems: [{ kind: 'FORM_REQUIRED' }], truncated: false },
  });
  expect(readPrefix).not.toHaveBeenCalled();
});

it('VD-49 compares the workbook total against the requested amount outside the transaction', async () => {
  const { service } = await formChecker();
  await expect(service.check(actor, { attachmentId: 'bm10', amountMinor: 5_000_000n, lineId })).resolves.toMatchObject({
    attachmentId: 'bm10',
    linesTotalMinor: '5000000',
  });
  await expect(service.check(actor, { attachmentId: 'bm10', amountMinor: 4_000_000n, lineId })).rejects.toMatchObject({
    details: {
      problems: [{ kind: 'TOTAL_MISMATCH', row: null, column: null, expected: '4000000', actual: '5000000' }],
      truncated: false,
    },
  });
});
