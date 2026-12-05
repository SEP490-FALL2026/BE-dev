import { VendorAccountReviewRefusedError } from './vendor-account-review.errors';

describe('vendor account review refusal', () => {
  it('identifies a self-review refusal', () => {
    const error = new VendorAccountReviewRefusedError('OWN_DISCREPANCY');
    expect(error.name).toBe('VendorAccountReviewRefusedError');
    expect(error.reason).toBe('OWN_DISCREPANCY');
  });
});
