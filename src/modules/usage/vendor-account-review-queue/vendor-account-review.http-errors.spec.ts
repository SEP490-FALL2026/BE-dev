import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import { VendorAccountReviewRefusedError } from '../vendor-account-review/vendor-account-review.errors';
import { toVendorAccountApiException } from './vendor-account-review.http-errors';

describe('vendor account review HTTP refusals', () => {
  it('maps self-review to the shared 403 code', () => {
    const error = toVendorAccountApiException(new VendorAccountReviewRefusedError('OWN_DISCREPANCY')) as ApiException;
    expect(error.getStatus()).toBe(403);
    expect(error.getResponse()).toMatchObject({ code: 'VENDOR_ACCOUNT_REVIEW.OWN_DISCREPANCY' });
  });
});
