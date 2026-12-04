import { createHash } from 'node:crypto';
import { BUDGET_TRANSFER_PURPOSE, BUDGET_TRANSFER_STATEMENT, transferSubjectKey } from './budget-transfer.policy';

const transfer = {
  year: 2026,
  fromCostCenterId: '11111111-1111-4111-8111-111111111111',
  toCostCenterId: '22222222-2222-4222-8222-222222222222',
  amountMinor: 40_000_000n,
  transferReason: null,
  adjustmentRequestId: null,
  reason: 'Chuyển phần chưa dùng',
};

describe('what the code of a transfer confirms (budget-review-v2 R3)', () => {
  it('has the purpose and the statement of the package', () => {
    expect(BUDGET_TRANSFER_PURPOSE).toBe('BUDGET_TRANSFER');
    expect(BUDGET_TRANSFER_STATEMENT).toEqual({
      version: 'BT-EXEC-1',
      text: 'Tôi xác nhận chuyển khoản ngân sách này giữa hai phòng và chịu trách nhiệm về quyết định.',
    });
  });

  it('is the SHA-256 of the year, both Cost Centers, the amount, the transfer reason, the request and the reason, in that order', () => {
    const content = JSON.stringify([
      2026,
      transfer.fromCostCenterId,
      transfer.toCostCenterId,
      '40000000',
      null,
      null,
      'Chuyển phần chưa dùng',
    ]);

    expect(transferSubjectKey(transfer)).toBe(createHash('sha256').update(content).digest('hex'));
    expect(transferSubjectKey({ ...transfer, transferReason: undefined, adjustmentRequestId: undefined })).toBe(
      transferSubjectKey(transfer),
    );
  });

  it.each([
    ['year', { year: 2027 }],
    ['fromCostCenterId', { fromCostCenterId: transfer.toCostCenterId }],
    ['toCostCenterId', { toCostCenterId: transfer.fromCostCenterId }],
    ['amountMinor', { amountMinor: 40_000_001n }],
    ['transferReason', { transferReason: 'COST_CENTER_CHANGE' as const }],
    ['adjustmentRequestId', { adjustmentRequestId: '33333333-3333-4333-8333-333333333333' }],
    ['reason', { reason: 'Chuyển phần chưa dùng.' }],
  ])('changes when the %s changes', (_field, change) => {
    expect(transferSubjectKey({ ...transfer, ...change })).not.toBe(transferSubjectKey(transfer));
  });
});
